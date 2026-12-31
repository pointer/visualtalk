#!/usr/bin/env python3
"""Path B — reach the on-prem server through a VPN / mesh (docs/on-prem-livekit-remote-guests.md §6).

Why this exists
---------------
When the audience is staff and a VPN already exists, Path B is the smaller shape:
nothing is published, there is no certificate to renew, no TURN to size, and the
attack surface stays inside the VPN. §6 of the document is the runbook; this
script is that runbook as a command:

* `plan`  — the §6 steps, the support sentence and the policy note, plus the two
            docker/.env knobs the repo stack needs before a phone can arrive at
            all (LIVEKIT_BIND_ADDR and LIVEKIT_NODE_IP are loopback by default,
            so the stack is invisible to the VPN until they are set).
* `check` — proves the private endpoint answers from this machine (name → shape
            → transport → optional TLS → WebSocket upgrade to /rtc → ICE-TCP)
            and flags a loopback bind or a loopback advertised address.

What no script can prove is the phone's end of the VPN: §6 step 4 is a join from
cellular with the VPN on, and the server log line `connectionType: udp`.

Usage
-----
    python3 scripts/onprem-path-b-vpn.py plan
    python3 scripts/onprem-path-b-vpn.py check ws://172.16.0.14:7880

Exit codes: 0 = everything checkable passed, 1 = a hard failure, 2 = usage.
"""

# `str | None` annotations must not break on macOS's stock Python 3.9.
from __future__ import annotations

import argparse
import base64
import dataclasses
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
        f"onprem-path-b-vpn.py needs Python 3.9 or later - you are running "
        f"{sys.version_info[0]}.{sys.version_info[1]}.{sys.version_info[2]}. "
        "Install Python 3 from https://www.python.org/downloads/ and run the "
        "command again (on Windows type `python`, not `python3`: that one is "
        "a Microsoft Store shortcut and answers \"Python was not found\"). "
        "Nothing to install with pip and no virtual environment is needed: "
        "this script uses only the standard library."
    )

SELF = "python3 scripts/onprem-path-b-vpn.py"
REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
DOCKER_ENV = REPO_ROOT / "docker" / ".env"

TIMEOUT = 5.0  # seconds — same budget as the Rust preflight
MEDIA_TCP_PORT = 7881  # LiveKit's ICE-TCP port: media over TCP when UDP is blocked
EXAMPLE_HOST = "172.16.0.14"  # the placeholder the runbook uses (RFC 1918)
# CGNAT shared address space, which is the range Tailscale hands out. It is not
# RFC 1918, but it is a VPN overlay address all the same: the Path B shape.
TAILSCALE_SUBNET = ipaddress.ip_network("100.64.0.0/10")

# Windows consoles default to a legacy code page (cp1252), which cannot encode
# the arrows and markers this script prints. Force UTF-8, replacing rather than
# raising if a console still cannot show a character. Same guard as
# onprem-install.py.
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
        raise ValueError(f"not a URL: {raw!r} (expected ws://172.16.0.x:7880)")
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


def probe_websocket(sock: socket.socket, authority: str) -> Check:
    """Send a real upgrade: any HTTP answer proves the server answers; silence proves it does not."""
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
                     f"no HTTP answer ({describe(error)}) — something answered the TCP "
                     "connection but never the upgrade; is this LiveKit's port?")
    if not data:
        return Check(FAIL, "websocket", "the connection closed with no HTTP answer")
    status_line = data.split(b"\r\n", 1)[0].decode("latin-1").strip()
    if not status_line.startswith("HTTP/"):
        return Check(FAIL, "websocket",
                     f"not an HTTP answer ({status_line!r}) — something else is on this port")
    # 101 (accepted) or any 4xx (no token) both prove the request reached the
    # server; only a timeout or an empty answer means it was dropped.
    return Check(PASS, "websocket", f"/rtc answered: {status_line}")


def probe_tls(sock: socket.socket, host: str) -> tuple[ssl.SSLSocket | None, Check]:
    """Only used when the URL is wss:// — Path B's documented shape is ws://."""
    try:
        tls = ssl.create_default_context().wrap_socket(sock, server_hostname=host)
    except ssl.SSLError as error:
        return None, Check(FAIL, "tls",
                           f"handshake failed: {error} — a private server normally uses ws:// "
                           "here; the app would reject this certificate too")
    return tls, Check(PASS, "tls", "a certificate was presented and verified")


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
        return Check(WARN, "media (tcp)",
                     f"{host}:{MEDIA_TCP_PORT} refused: {describe(error)} — fine if UDP 7882 "
                     "crosses the VPN, a gap if the tunnel blocks UDP too")


def shape_check(target: Target, address: str) -> Check:
    """Path B is the private-address shape: loopback can never serve a phone, public is Path A."""
    ip = ipaddress.ip_address(address)
    if ip.is_loopback:
        return Check(FAIL, "shape",
                     f"loopback ({address}): a phone can never reach it — use the server's LAN "
                     f"address, e.g. ws://{EXAMPLE_HOST}:7880")
    if ip in TAILSCALE_SUBNET:
        return Check(PASS, "shape",
                     f"VPN overlay address ({address}, 100.64.0.0/10 — Tailscale's range) — the "
                     "Path B shape: reachable only inside the tailnet")
    if ip.is_private or ip.is_link_local:
        if target.host.rstrip(".").lower().endswith(".local"):
            return Check(WARN, "shape",
                         f"private address ({address}) behind an mDNS name ({target.host}) — "
                         "phones across a VPN usually cannot resolve .local; put the IP in the "
                         "invitation")
        return Check(PASS, "shape",
                     f"private address ({address}) — the Path B shape: reachable only through "
                     "the VPN (or the LAN)")
    return Check(FAIL, "shape",
                 f"public address ({address}): that is the Path A shape — see "
                 "scripts/onprem-path-a-publish.py")


def is_loopback_value(value: str) -> bool:
    try:
        return ipaddress.ip_address(value.strip()).is_loopback
    except ValueError:
        return value.strip().lower() == "localhost"


def repo_knob_checks(target: Target) -> list[Check]:
    """Advisory rows from this repo's docker/.env — only meaningful on the server itself.

    Both knobs default to loopback, so a stack left on the defaults answers this
    machine and nothing else: LIVEKIT_BIND_ADDR=127.0.0.1 publishes the ports
    loopback-only, and LIVEKIT_NODE_IP=127.0.0.1 advertises each guest's own
    device as its media address (docker/.env.example, §2 "Networking").
    """
    values = read_env_file(DOCKER_ENV)
    if values is None:
        return []
    checks: list[Check] = []
    node_ip = values.get("LIVEKIT_NODE_IP", "127.0.0.1")
    bind = values.get("LIVEKIT_BIND_ADDR", "127.0.0.1")

    if is_loopback_value(node_ip):
        checks.append(Check(WARN, "advertised",
                            f"LIVEKIT_NODE_IP={node_ip} in docker/.env — the server would "
                            "advertise each guest's own loopback as its media address; on the "
                            "server set this machine's LAN address and restart"))
    elif node_ip == target.host:
        checks.append(Check(PASS, "advertised",
                            f"LIVEKIT_NODE_IP={node_ip} — the same address this check used"))
    else:
        checks.append(Check(WARN, "advertised",
                            f"LIVEKIT_NODE_IP={node_ip} — media is sent to THAT address, so the "
                            f"VPN must route it too (you checked {target.host})"))

    if is_loopback_value(bind):
        checks.append(Check(WARN, "bind",
                            f"LIVEKIT_BIND_ADDR={bind} in docker/.env — the stack publishes its "
                            "ports loopback-only, so a phone on the VPN cannot reach it; on the "
                            "server set LIVEKIT_BIND_ADDR=0.0.0.0 and restart"))
    else:
        checks.append(Check(PASS, "bind", f"LIVEKIT_BIND_ADDR={bind}"))
    return checks


def run_ladder(target: Target) -> list[Check]:
    """Name → shape → transport → (TLS) → WebSocket upgrade → ICE-TCP, plus the .env knobs."""
    checks: list[Check] = []

    # 1 — NAME
    address, error = probe_name(target.host, target.port)
    if error is not None:
        checks.append(Check(FAIL, "name", f"{target.host} does not resolve: {error}"))
        checks.extend(repo_knob_checks(target))
        return checks
    if address is None:
        checks.append(Check(FAIL, "name", f"{target.host} resolved to no address"))
        checks.extend(repo_knob_checks(target))
        return checks
    checks.append(Check(PASS, "name", f"{target.host} → {address}:{target.port}"))

    # 2 — SHAPE
    checks.append(shape_check(target, address))

    # 3 — TRANSPORT (TCP): the request has to survive the tunnel first
    try:
        sock = socket.create_connection((target.host, target.port), timeout=TIMEOUT)
    except OSError as error:
        checks.append(Check(FAIL, "transport",
                            f"{target.host}:{target.port} no answer: {describe(error)} — the "
                            "VPN is off, its profile does not route the LiveKit subnet (§6 "
                            "step 2), or the server is not listening on that address "
                            "(LIVEKIT_BIND_ADDR)"))
        checks.extend(repo_knob_checks(target))
        return checks
    sock.settimeout(TIMEOUT)
    checks.append(Check(PASS, "transport", f"{target.host}:{target.port} accepted a connection"))

    # 4 — TLS (only if the URL is wss://; Path B's documented shape is ws:// inside the VPN)
    stream: socket.socket = sock
    if target.is_tls:
        tls, tls_check = probe_tls(sock, target.host)
        checks.append(tls_check)
        if tls is None:
            checks.extend(repo_knob_checks(target))
            return checks
        stream = tls
    else:
        checks.append(Check(PASS, "tls",
                            "not used — ws:// inside the VPN is the Path B shape (§6 step 3); "
                            "the tunnel carries it"))

    # 5 — WEBSOCKET UPGRADE
    checks.append(probe_websocket(stream, target.authority()))
    stream.close()

    # 6 — MEDIA (TCP)
    checks.append(probe_media_tcp(target.host))

    checks.extend(repo_knob_checks(target))
    return checks


NEXT_STEPS = {
    "shape": f"use the private URL — ws://{EXAMPLE_HOST}:7880 (Path A is the public shape)",
    "transport": "VPN: connect it and route the LiveKit subnet; server: LIVEKIT_BIND_ADDR=0.0.0.0",
    "tls": "TLS: a private server normally uses ws:// here — fix the certificate or drop the s",
    "websocket": "server: /rtc did not answer — is this actually LiveKit's port?",
    "media (tcp)": "media: check 7881/tcp arrives through the VPN (UDP 7882 may still work)",
}

FOOTER = (
    "NOT PROBED: UDP media and the phone's end of the VPN. The test that proves the path\n"
    "is §6 step 4 — a phone on cellular WITH THE VPN ON joins, and the server log shows a\n"
    "session:\n"
    "    python3 scripts/livekit-local.py logs livekit\n"
    "    look for: starting RTC session  →  participant active, connectionType: udp"
)


def cmd_check(args) -> int:
    try:
        target = parse_target(args.url)
    except ValueError as error:
        print(cli_style.paint(f"✗ {error}", cli_style.BOLD, cli_style.RED),
              file=sys.stderr)
        return 2
    heading = (f"Path B pre-flight for {target.scheme}://{target.host}:{target.port} "
               "(private shape)")
    if cli_style.styled():
        cli_style.title(heading)
    else:
        print(f"{heading}\n")
    checks = run_ladder(target)
    for check in checks:
        cli_style.row(GLYPH[check.status], check.label, check.detail)
    print()
    failed = [check for check in checks if check.status == FAIL]
    if failed:
        first = failed[0]
        if first.label == "shape":
            print(cli_style.paint("VERDICT: not the Path B shape — this is not a private "
                                  "address.", cli_style.BOLD, cli_style.RED))
        else:
            print(cli_style.paint(f'VERDICT: not reachable — fix "{first.label}" first.',
                                  cli_style.BOLD, cli_style.RED))
        step = NEXT_STEPS.get(first.label)
        if step:
            print(cli_style.paint(f"NEXT:    {step}", cli_style.BOLD, cli_style.CYAN))
    else:
        print(cli_style.paint("VERDICT: the private endpoint answers from here.",
                              cli_style.BOLD, cli_style.GREEN))
    print(FOOTER)
    return 1 if failed else 0


# §6 of the runbook, one tuple per step: (title, what to do, the check that proves it).
PLAN_STEPS = (
    ("Issue VPN profiles",
     "WireGuard, Tailscale or OpenVPN — to the phones",
     "the phone shows the tunnel as connected"),
    ("Route the LiveKit subnet",
     "many corporate mobile clients route only specific \"internal\" ranges by default — "
     "the profile must cover the server's subnet",
     "from the phone on cellular with the VPN on, the join in step 4 is the proof"),
    ("Keep Settings → LiveKit at the private URL",
     f"ws://{EXAMPLE_HOST}:7880 — re-mint invitations only if that address changed "
     "(links are locked to their location)",
     f"{SELF} check ws://{EXAMPLE_HOST}:7880 from a machine on the VPN"),
    ("Verify",
     "phone on cellular, with the VPN on → join → the server log shows a session and "
     "`connectionType: udp`",
     "python3 scripts/livekit-local.py logs livekit"),
    ("Give support one sentence",
     "\"Turn on the company VPN before tapping the invitation.\"",
     "—"),
)

REPO_NOTE = (
    "If the server is this repo's docker stack (docker/README.md), two docker/.env knobs\n"
    "are loopback by default and must change ON THE SERVER before a phone can arrive:\n"
    "    LIVEKIT_BIND_ADDR=0.0.0.0      # default 127.0.0.1 publishes the ports loopback-only\n"
    "    LIVEKIT_NODE_IP=<this machine's LAN address — the one the VPN routes>\n"
    "then restart:  python3 scripts/livekit-local.py restart\n"
    "(add --host on Linux / Docker Desktop host networking for the full UDP range)"
)

POLICY_NOTE = (
    "Policy note: nothing is published, no certificate to renew, no TURN to size, and the\n"
    "attack surface stays inside the VPN.\n"
    "\n"
    "The amber \"only guests on your local network\" notice is EXPECTED with a private URL —\n"
    "the VPN is what makes that sentence true."
)


def cmd_plan(_args) -> int:
    if cli_style.styled():
        cli_style.banner("VisualTalk", "Path B — VPN / mesh",
                         blurb=("docs/on-prem-livekit-remote-guests.md §6",))
    else:
        print("Path B — VPN / mesh (docs/on-prem-livekit-remote-guests.md §6)\n")
    for number, (title, what, check) in enumerate(PLAN_STEPS, start=1):
        print(f"  {number}. {title}")
        print(f"     {what}")
        print(f"     check: {check}")
    print()
    print(REPO_NOTE)
    print()
    print(POLICY_NOTE)
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Path B of docs/on-prem-livekit-remote-guests.md: reach an on-prem "
                    "LiveKit server through a VPN / mesh.",
    )
    sub = parser.add_subparsers(dest="command")

    sub.add_parser("plan", help="print the §6 steps, the support sentence and the policy note")

    check = sub.add_parser("check", help="prove the private endpoint answers and the advertised address fits")
    check.add_argument("url", help=f"ws://{EXAMPLE_HOST}:7880")

    cli_style.honor_argv()
    args = parser.parse_args()
    if args.command == "plan":
        code = cmd_plan(args)
    elif args.command == "check":
        code = cmd_check(args)
    else:
        parser.print_help()
        return 2
    cli_style.footer()
    return code


if __name__ == "__main__":
    sys.exit(main())
