#!/usr/bin/env python3
"""Path A — publish an on-prem LiveKit server (docs/on-prem-livekit-remote-guests.md §5, §11).

Why this exists
---------------
The 2026-12-24 incident: an office LiveKit stack advertised a private address
with no TLS and no TURN, the remote guests never arrived, the server log stayed
empty, and nothing said why. §5 of the document is the runbook that fixes that
shape of deployment, and §11 holds the reference artifacts it points at. This
script is the runbook as a command:

* `plan`      — the §5 steps, each with the check that proves it.
* `artifacts` — writes the §11 reference files for your hostname (Caddyfile,
                livekit.yaml delta, port plan) so nothing is retyped by hand.
* `check`     — the N-T-P-T ladder against the public name: DNS → TCP → TLS
                (with certificate expiry) → WebSocket upgrade to /rtc → ICE-TCP.
                The same ladder as `cargo run --example livekit_preflight`, plus
                the two Path-A guards it leaves to the reader: `wss://` is not
                optional, and a private address is a failure, not a warning.

What `check` cannot prove — UDP media (7882), TURN, hairpin NAT — is stated on
its own line, because only §7's join test from a phone on cellular proves them.

Usage
-----
    python3 scripts/onprem-path-a-publish.py plan
    python3 scripts/onprem-path-a-publish.py artifacts --host livekit.example.com
    python3 scripts/onprem-path-a-publish.py check wss://livekit.example.com

Exit codes: 0 = everything checkable passed, 1 = a hard failure, 2 = usage.
"""

# `str | None` annotations must not break on macOS's stock Python 3.9.
from __future__ import annotations

import argparse
import base64
import dataclasses
import datetime as dt
import ipaddress
import pathlib
import socket
import ssl
import sys

# Python 3.9+ only. Standard library only, so there is nothing to `pip install`
# and no virtual environment is needed; but an older interpreter would fail on
# a traceback instead of this sentence. ASCII on purpose: Windows consoles
# default to cp1252.
if sys.version_info < (3, 9):
    sys.exit(
        f"onprem-path-a-publish.py needs Python 3.9 or later - you are running "
        f"{sys.version_info[0]}.{sys.version_info[1]}.{sys.version_info[2]}. "
        "Install Python 3 from https://www.python.org/downloads/ and run the "
        "command again (on Windows type `python`, not `python3`: that one is "
        "a Microsoft Store shortcut and answers \"Python was not found\"). "
        "Nothing to install with pip and no virtual environment is needed: "
        "this script uses only the standard library."
    )

SELF = "python3 scripts/onprem-path-a-publish.py"
REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
DOCKER_ENV = REPO_ROOT / "docker" / ".env"

TIMEOUT = 5.0  # seconds — same budget as the Rust preflight
MEDIA_TCP_PORT = 7881  # LiveKit's ICE-TCP port: media over TCP when UDP is blocked
CERT_WARN_DAYS = 14  # a lapsed certificate is a silent outage (ADR 0020): renew before this
PLACEHOLDER_HOST = "livekit.example.com"
DEVKEY = "devkey"
DEVSECRET = "devsecretdevsecretdevsecretdevsec"

# Windows consoles default to a legacy code page (cp1252), which cannot encode
# the arrows and markers this script prints: on Windows the first run died with
# UnicodeEncodeError mid-plan. Force UTF-8, replacing rather than raising if a
# console still cannot show a character. Same guard as onprem-install.py.
for _stream in (sys.stdout, sys.stderr):
    if hasattr(_stream, "reconfigure"):
        _stream.reconfigure(encoding="utf-8", errors="replace")

PASS, WARN, FAIL = "pass", "warn", "fail"
GLYPH = {PASS: "✓", WARN: "▲", FAIL: "✗"}

# The shared terminal look (scripts/cli_style.py): colour, wrapping and the
# publisher line — on a terminal only. A pipe, a redirect or --no-color keeps
# the plain text this script has always printed.
if str(REPO_ROOT / "scripts") not in sys.path:
    sys.path.insert(0, str(REPO_ROOT / "scripts"))
import cli_style  # noqa: E402  (needs scripts/ on sys.path first)

# Sec-WebSocket-Key must be base64 of 16 bytes — the same constant the Rust example sends.
WS_KEY = base64.b64encode(bytes([7]) * 16).decode("ascii")


@dataclasses.dataclass
class Check:
    status: str
    label: str
    detail: str


@dataclasses.dataclass
class Target:
    scheme: str
    host: str
    port: int

    @property
    def is_tls(self) -> bool:
        return self.scheme == "wss"

    def authority(self) -> str:
        """host:port for the Host header, port omitted when it is the scheme default."""
        default = 443 if self.is_tls else 7880
        return self.host if self.port == default else f"{self.host}:{self.port}"


def parse_target(raw: str) -> Target:
    raw = raw.strip()
    scheme, sep, rest = raw.partition("://")
    if not sep or not rest:
        raise ValueError(f"not a URL: {raw!r} (expected wss://host[:port])")
    scheme = scheme.lower()
    if scheme not in ("ws", "wss"):
        raise ValueError(f"expected ws:// or wss://, got {scheme}://")
    hostport = rest.split("/", 1)[0]
    if not hostport or any(char.isspace() for char in hostport):
        raise ValueError(f"the URL has no usable host: {raw!r}")
    if hostport.startswith("["):  # IPv6 literal
        host, _, tail = hostport[1:].partition("]")
        port_text = tail[1:] if tail.startswith(":") else ""
    else:
        host, _, port_text = hostport.partition(":")
    if not host:
        raise ValueError(f"the URL has no host: {raw!r}")
    default = 443 if scheme == "wss" else 7880
    if not port_text:
        return Target(scheme, host, default)
    if not port_text.isdigit() or not 0 < int(port_text) < 65536:
        raise ValueError(f"not a port: {port_text!r}")
    return Target(scheme, host, int(port_text))


def classify_address(value: str) -> str:
    """'local' for loopback / RFC 1918 / link-local, 'public' otherwise, 'name' if not an IP."""
    try:
        address = ipaddress.ip_address(value)
    except ValueError:
        return "name"
    if address.is_loopback or address.is_private or address.is_link_local:
        return "local"
    return "public"


def name_is_local(host: str) -> bool:
    """The app's own rule — src-tauri/src/commands/invites.rs::is_local_network_url."""
    host = host.rstrip(".").lower()
    return host == "localhost" or host.endswith(".local")


def describe(error: OSError) -> str:
    return error.strerror or str(error)


def read_env_file(path: pathlib.Path) -> dict[str, str] | None:
    if not path.is_file():
        return None
    values: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, _, value = line.partition("=")
            values[key.strip()] = value.strip()
    return values


def probe_name(host: str, port: int) -> tuple[str | None, OSError | None]:
    """Return (first resolved address, error)."""
    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except OSError as error:
        return None, error
    if not infos:
        return None, None
    return infos[0][4][0], None


def days_until_expiry(cert: dict) -> int | None:
    not_after = cert.get("notAfter")
    if not not_after:
        return None
    expires = dt.datetime.fromtimestamp(ssl.cert_time_to_seconds(not_after), tz=dt.timezone.utc)
    return (expires - dt.datetime.now(dt.timezone.utc)).days


def probe_tls(sock: socket.socket, host: str) -> tuple[ssl.SSLSocket | None, Check]:
    """A real verifying TLS handshake, then the certificate's days remaining."""
    try:
        tls = ssl.create_default_context().wrap_socket(sock, server_hostname=host)
    except ssl.SSLError as error:
        return None, Check(FAIL, "tls",
                           f"handshake failed: {error} — expired, self-signed, or the wrong name")
    days = days_until_expiry(tls.getpeercert() or {})
    if days is None:
        return tls, Check(PASS, "tls", "a certificate was presented")
    if days <= CERT_WARN_DAYS:
        return tls, Check(WARN, "tls",
                          f"a certificate was presented, {days} day(s) until expiry — renew now: "
                          "a lapsed certificate is a silent outage")
    return tls, Check(PASS, "tls", f"a certificate was presented, {days} days until expiry")


def probe_websocket(sock: socket.socket, authority: str) -> Check:
    """Send a real upgrade: any HTTP answer proves the proxy forwards; silence proves it does not."""
    request = (
        "GET /rtc HTTP/1.1\r\n"
        f"Host: {authority}\r\n"
        "Connection: Upgrade\r\n"
        "Upgrade: websocket\r\n"
        "Sec-WebSocket-Version: 13\r\n"
        f"Sec-WebSocket-Key: {WS_KEY}\r\n\r\n"
    )
    try:
        sock.sendall(request.encode("ascii"))
        data = sock.recv(512)
    except OSError as error:
        return Check(FAIL, "websocket",
                     f"no HTTP answer ({describe(error)}) — the proxy is not forwarding the "
                     "WebSocket upgrade, or its read timeout is too short")
    if not data:
        return Check(FAIL, "websocket", "the connection closed with no HTTP answer")
    status_line = data.split(b"\r\n", 1)[0].decode("latin-1").strip()
    if not status_line.startswith("HTTP/"):
        return Check(FAIL, "websocket",
                     f"not an HTTP answer ({status_line!r}) — something else is on this port")
    # 101 (accepted) or any 4xx (no token) both prove the upgrade reached the
    # server; only a timeout or an empty answer means the proxy dropped it.
    return Check(PASS, "websocket", f"/rtc answered: {status_line}")


def probe_media_tcp(host: str) -> Check:
    try:
        address, error = probe_name(host, MEDIA_TCP_PORT)
        if error is not None or address is None:
            reason = describe(error) if error else "no address"
            return Check(FAIL, "media (tcp)", f"media host does not resolve: {reason}")
        with socket.create_connection((address, MEDIA_TCP_PORT), timeout=TIMEOUT):
            pass
        return Check(PASS, "media (tcp)", f"{host}:{MEDIA_TCP_PORT} reachable")
    except OSError as error:
        # Advisory, not a failure: a server with TURN enabled carries media over
        # 443 and never exposes this port. Without TURN, a guest whose network
        # blocks UDP joins and then sees no media.
        return Check(WARN, "media (tcp)",
                     f"{host}:{MEDIA_TCP_PORT} refused: {describe(error)} — fine if TURN is "
                     "enabled, a gap if it is not (guests on UDP-blocking networks then join "
                     "with no media)")


def probe_devkey() -> Check | None:
    """Advisory, from this repo's docker/.env: the development pair must not be published."""
    values = read_env_file(DOCKER_ENV)
    if values is None:
        return None
    if values.get("LIVEKIT_API_KEY") == DEVKEY or values.get("LIVEKIT_API_SECRET") == DEVSECRET:
        return Check(WARN, "devkey",
                     "this repo's docker/.env still carries the development key pair — a "
                     "published server must never keep it (§9 After, §10)")
    return None


def run_ladder(target: Target) -> list[Check]:
    """Steps 1–5 of the N-T-P-T ladder, strictly Path A: public name, wss://."""
    checks: list[Check] = []

    # 1 — NAME
    address, error = probe_name(target.host, target.port)
    if error is not None:
        checks.append(Check(FAIL, "name", f"{target.host} does not resolve: {error}"))
        return checks
    if address is None:
        checks.append(Check(FAIL, "name", f"{target.host} resolved to no address"))
        return checks

    # A private name is the failure this document exists for: everything below
    # can be green and no guest outside the LAN will ever arrive. Hard failure
    # here — the Rust tool, which also serves LAN shapes, only warns.
    if classify_address(address) == "local" or name_is_local(target.host):
        checks.append(Check(FAIL, "reachability",
                            f"private address ({address}): only guests on this network can "
                            "join, however green the rest is — Path A needs the public IP "
                            "behind the name"))
    checks.append(Check(PASS, "name", f"{target.host} → {address}:{target.port}"))

    # 2 — TRANSPORT (TCP)
    try:
        sock = socket.create_connection((target.host, target.port), timeout=TIMEOUT)
    except OSError as error:
        checks.append(Check(FAIL, "transport",
                            f"{target.host}:{target.port} refused: {describe(error)} — port "
                            "forward, firewall, or the proxy is not listening"))
        return checks
    sock.settimeout(TIMEOUT)
    checks.append(Check(PASS, "transport", f"{target.host}:{target.port} accepted a connection"))

    # 3 — TLS (wss only: §5 step 6 and §10 make cleartext a non-option for a public name)
    stream: socket.socket = sock
    if target.is_tls:
        tls, tls_check = probe_tls(sock, target.host)
        checks.append(tls_check)
        if tls is None:
            return checks
        stream = tls
    else:
        checks.append(Check(FAIL, "tls",
                            "ws:// — cleartext; Android blocks it in release builds and iOS ATS "
                            "blocks it for hostnames. Use wss:// behind the proxy"))

    # 4 — WEBSOCKET UPGRADE (does the proxy forward upgrades to /rtc?)
    checks.append(probe_websocket(stream, target.authority()))
    stream.close()

    # 5 — MEDIA (TCP): the ICE-TCP port that saves a guest whose network blocks UDP
    checks.append(probe_media_tcp(target.host))
    return checks


NEXT_STEPS = {
    "reachability": "the address is private: point the A record at the public IP (or Path B "
                    "is the shape you want)",
    "name": "DNS: add the A record, then wait for it to propagate",
    "transport": "TCP: port forward 443, open the firewall, start the proxy",
    "tls": "TLS: issue or renew the certificate, and use the name it covers",
    "websocket": "proxy: forward the Upgrade/Connection headers and raise the read timeout",
    "media (tcp)": "media: forward 7881/tcp and 7882/udp to the server",
}

NOT_PROBED = ("NOT PROBED: UDP media (7882), TURN and hairpin NAT — only a join from a phone "
              "on cellular (§7 row 6), then again on the office Wi-Fi (row 7), proves them.")


def cmd_check(args) -> int:
    try:
        target = parse_target(args.url)
    except ValueError as error:
        print(cli_style.paint(f"✗ {error}", cli_style.BOLD, cli_style.RED),
              file=sys.stderr)
        return 2
    heading = (f"Path A pre-flight for {target.scheme}://{target.host}:{target.port} "
               "(N-T-P-T)")
    if cli_style.styled():
        cli_style.title(heading)
    else:
        print(f"{heading}\n")
    checks = run_ladder(target)
    devkey = probe_devkey()
    if devkey:
        checks.append(devkey)
    for check in checks:
        cli_style.row(GLYPH[check.status], check.label, check.detail)
    print()
    failed = [check for check in checks if check.status == FAIL]
    if failed:
        first = failed[0]
        if first.label == "reachability":
            print(cli_style.paint("VERDICT: not reachable by remote guests — the address "
                                  "is private.", cli_style.BOLD, cli_style.RED))
        else:
            print(cli_style.paint(f'VERDICT: not reachable — fix "{first.label}" first.',
                                  cli_style.BOLD, cli_style.RED))
        step = NEXT_STEPS.get(first.label)
        if step:
            print(cli_style.paint(f"NEXT:    {step}", cli_style.BOLD, cli_style.CYAN))
    else:
        print(cli_style.paint("VERDICT: signalling looks reachable from here.",
                              cli_style.BOLD, cli_style.GREEN))
    print(NOT_PROBED)
    return 1 if failed else 0


# §5 of the runbook, one tuple per step: (title, what to do, the check that proves it).
PLAN_STEPS = (
    ("Name",
     f"A record {PLACEHOLDER_HOST} → the public IP",
     f"dig +short {PLACEHOLDER_HOST} returns it"),
    ("Certificate / TLS termination",
     "Caddy or nginx in front, proxying the WebSocket upgrade for /rtc to "
     "127.0.0.1:7880 — with the Upgrade/Connection headers and a long read timeout "
     "(an hour, not 60 s: a meeting is one long-lived socket)",
     f"curl -sI https://{PLACEHOLDER_HOST}/rtc answers — any HTTP status proves "
     "DNS + TLS + proxy"),
    ("Ports",
     "forward inbound 443/tcp (proxy), 7881/tcp (ICE-TCP), 7882/udp (muxed media); if "
     "you would rather forward a UDP range, prefer TURN on 443",
     "the check below covers 443 and 7881; 7882/udp is media (see NOT PROBED)"),
    ("Advertise the public address",
     "use_external_ip: true in the LiveKit config — the repo's docker/livekit.yaml sets "
     "it to false on purpose, it is a dev loop. Caveat: office clients then reach the "
     "public name too, so hairpin NAT must work (§8)",
     "a guest session's ICE candidate is the public IP, not 172.16.0.x"),
    ("Turn relay",
     "enable TURN (LiveKit's built-in, or coturn), reachable on 443/tcp with TLS — the "
     "step most often skipped; this is what rescues phones behind CGNAT",
     "a phone on cellular joins with media (§7 row 6)"),
    ("App settings",
     f"Settings → LiveKit: wss://{PLACEHOLDER_HOST} plus the server's API key/secret — "
     "wss:// is not optional (§10)",
     "the amber 'only guests on your local network' notice is gone"),
    ("Re-mint invitations",
     "every previously issued link carried the old URL and is permanently dead",
     f"new links carry wss://{PLACEHOLDER_HOST}"),
    ("Verify from cellular",
     "not from the office — then join again on the office Wi-Fi, which is the row "
     "people skip (hairpin NAT, §7 row 7)",
     f"{SELF} check wss://{PLACEHOLDER_HOST}"),
)

PLAN_FOOTER = (
    "Never expose this repository's docker/ stack as-is: it uses devkey, has no TURN,\n"
    "no TLS, and auto_create rooms. It is a development loop (§5, §10)."
)


def cmd_plan(_args) -> int:
    if cli_style.styled():
        cli_style.banner("VisualTalk", "Path A — publish the server",
                         blurb=("docs/on-prem-livekit-remote-guests.md §5",))
    else:
        print("Path A — publish the server (docs/on-prem-livekit-remote-guests.md §5)\n")
    for number, (title, what, check) in enumerate(PLAN_STEPS, start=1):
        print(f"  {number}. {title}")
        print(f"     {what}")
        print(f"     check: {check}")
    print()
    print(PLAN_FOOTER)
    print()
    print(f"Artifacts for your hostname: {SELF} artifacts --host {PLACEHOLDER_HOST}")
    return 0


# §11 reference artifacts, verbatim — __HOST__ is replaced with --host.
CADDYFILE = (
    "__HOST__ {\n"
    "\t# `/rtc` is LiveKit's WebSocket endpoint. Media never crosses the proxy.\n"
    "\treverse_proxy 127.0.0.1:7880 {\n"
    "\t\ttransport http {\n"
    "\t\t\tread_timeout 1h\n"
    "\t\t\twrite_timeout 1h\n"
    "\t\t}\n"
    "\t}\n"
    "}\n"
)

LIVEKIT_DELTA = """# Path A delta — docs/on-prem-livekit-remote-guests.md §11.
# Apply on top of your deployment's livekit.yaml: the same keys this repo uses in
# docker/livekit.yaml, which keeps use_external_ip: false on purpose (a dev loop).
rtc:
  tcp_port: 7881         # ICE-TCP fallback — must be forwarded
  udp_port: 7882         # one muxed media port instead of a 10 000-port range
  use_external_ip: true  # advertise the public address, discovered via STUN

# TURN — enable it for carrier-grade NAT. The block lives under `rtc.turn` in
# current releases, but its keys have moved between versions: follow the TURN
# page of the LiveKit self-hosting docs for the version you run (this repo pins
# v1.13.10 in docker/.env). The preflight cannot see TURN — the join test from a
# phone on cellular is what proves it.
"""

PORTS = """Path A — ports to forward (docs/on-prem-livekit-remote-guests.md §11)

  Port         Proto    Purpose
  443          tcp      wss:// signalling through the proxy
  80           tcp      ACME HTTP-01 challenge (certificate issue/renew)
  7881         tcp      ICE-TCP media fallback
  7882         udp      muxed media (or the UDP range you configured)
  3478 / 5349  udp/tcp  TURN, if enabled (plain and over TLS)

  Forwarding only 7880 is the worst outcome: door ① opens, guests join, and media
  fails — which reads as "the app is broken" rather than "the network is
  half-open" (§10).
"""

README = """Path A artifacts for __HOST__
Generated by scripts/onprem-path-a-publish.py (docs/on-prem-livekit-remote-guests.md §11).

  Caddyfile           → /etc/caddy/Caddyfile (Caddy obtains and renews the certificate
                        itself; ports 80 and 443 must be free and forwarded)
  livekit.delta.yaml  → merge into your deployment's livekit.yaml
  PORTS.txt           → the forwards the router needs

Still to do by hand:
  * enable TURN (rtc.turn — see the comment in livekit.delta.yaml)
  * Settings → LiveKit: wss://__HOST__ plus the server's API key/secret
  * re-mint every invitation already sent (links carry the old URL)
  * verify from a phone on cellular:
      python3 scripts/onprem-path-a-publish.py check wss://__HOST__
"""


def validate_public_host(host: str) -> str:
    """Return an error message, or '' when the host is usable in a Path A artifact."""
    host = host.strip()
    if not host:
        return "the host is empty"
    if "://" in host:
        return "pass the host name only, not a URL"
    if "/" in host or any(char.isspace() for char in host):
        return "the host contains a path or whitespace"
    if classify_address(host) == "local" or name_is_local(host):
        return "Path A needs a public name — a private/loopback address is the Path B shape"
    return ""


def cmd_artifacts(args) -> int:
    host = args.host.strip()
    problem = validate_public_host(host)
    if problem:
        print(cli_style.paint(f"✗ {problem}", cli_style.BOLD, cli_style.RED),
              file=sys.stderr)
        return 2
    out = pathlib.Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    files = {
        "Caddyfile": CADDYFILE.replace("__HOST__", host),
        "livekit.delta.yaml": LIVEKIT_DELTA,
        "PORTS.txt": PORTS,
        "README.txt": README.replace("__HOST__", host),
    }
    for name, content in files.items():
        path = out / name
        path.write_text(content, encoding="utf-8")
        print(cli_style.paint(f"✓ {path}", cli_style.BOLD, cli_style.GREEN))
    print()
    print(f"Next: merge livekit.delta.yaml, then {SELF} check wss://{host}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Path A of docs/on-prem-livekit-remote-guests.md: publish an on-prem LiveKit server.",
    )
    sub = parser.add_subparsers(dest="command")

    sub.add_parser("plan", help="print the §5 steps and the check that proves each")

    artifacts = sub.add_parser("artifacts", help="write the §11 reference files for a hostname")
    artifacts.add_argument("--host", default=PLACEHOLDER_HOST,
                           help=f"the public name the certificate covers (default: {PLACEHOLDER_HOST})")
    artifacts.add_argument("--out", default="onprem-artifacts",
                           help="output directory (default: ./onprem-artifacts)")

    check = sub.add_parser("check", help="walk the N-T-P-T ladder against the public name")
    check.add_argument("url", help="wss://livekit.example.com")

    cli_style.honor_argv()
    args = parser.parse_args()
    if args.command == "plan":
        code = cmd_plan(args)
    elif args.command == "artifacts":
        code = cmd_artifacts(args)
    elif args.command == "check":
        code = cmd_check(args)
    else:
        parser.print_help()
        return 2
    cli_style.footer()
    return code


if __name__ == "__main__":
    sys.exit(main())

