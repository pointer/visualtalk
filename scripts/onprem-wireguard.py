#!/usr/bin/env python3
"""Path B — per-guest WireGuard peers (docs/on-prem-livekit-remote-guests.md §6).

Why this exists
---------------
The on-prem wizard (`scripts/onprem-install.py run --vpn wireguard`) writes ONE
phone profile: the server config carries a single hardcoded `[Peer]` and the
client address is always 10.44.0.2. Two phones importing the same file share
one public key, and WireGuard keeps one endpoint per key — they fight over it
and the traffic flaps. This script is the missing half: a small peer store next
to the server config, so a second guest is one command, a revocation is one
command, and a profile can be handed over as a QR code instead of a file.

How it works
------------
    onprem-artifacts/wireguard/
        peers.json          the store — name, address, PUBLIC key. No secrets.
        wg-client.conf      the first peer ("phone") — the wizard's old name
        peers/<name>.conf   one profile per extra guest (private key lives here)

The server config itself usually lives outside the repo (/etc/wireguard/wg0.conf
on Linux, $(brew --prefix)/etc/wireguard/wg0.conf on macOS); its path is
recorded in peers.json when the wizard writes it and can be overridden with
--conf.

`add` allocates the lowest free /32 in 10.44.0.0/24 (starting at .2; .1 is the
server), generates a key pair with `wg genkey` / `wg pubkey`, rewrites the
`[Peer]` sections of wg0.conf from the store — everything above the first
`[Peer]`, i.e. the `[Interface]` block and the server private key, is preserved
byte for byte — writes the guest profile, then applies the delta with
`wg syncconf` so a live meeting is not dropped. `revoke` is the same walk in
reverse. On Windows the tunnel is owned by the WireGuard app, so the script
rewrites the files and tells the operator to toggle the tunnel in the app.

`qr` renders a profile for the WireGuard app's scan feature (iOS and Android
both import from QR — docs/decisions/0023). It shells out to `qrencode` when it
is on PATH and prints the commands otherwise; no Python QR dependency is added.

Usage
-----
    python3 scripts/onprem-wireguard.py plan
    python3 scripts/onprem-wireguard.py list    [--out DIR]
    python3 scripts/onprem-wireguard.py add     --name guest-2 [--endpoint HOST] [--dry-run]
    python3 scripts/onprem-wireguard.py revoke  --name guest-2 [--dry-run]
    python3 scripts/onprem-wireguard.py qr      --name guest-2 [--png FILE]
    python3 scripts/onprem-wireguard.py selftest

Exit codes: 0 = ok, 1 = failure, 2 = usage.
"""

# `str | None` annotations must not break on macOS's stock Python 3.9.
from __future__ import annotations

import argparse
import contextlib
import dataclasses
import datetime
import io
import ipaddress
import json
import os
import pathlib
import platform
import re
import shlex
import shutil
import subprocess
import sys
import tempfile

# Python 3.9+ only. Standard library only, so there is nothing to `pip install`
# and no virtual environment is needed; but an older interpreter would fail on
# a traceback instead of this sentence. ASCII on purpose: it runs before the
# console-encoding fix below, and Windows consoles default to cp1252.
if sys.version_info < (3, 9):
    sys.exit(
        f"onprem-wireguard.py needs Python 3.9 or later - you are running "
        f"{sys.version_info[0]}.{sys.version_info[1]}.{sys.version_info[2]}. "
        "Install Python 3 from https://www.python.org/downloads/ and run the "
        "command again (on Windows type `python`, not `python3`: that one is "
        "a Microsoft Store shortcut and answers \"Python was not found\"). "
        "Nothing to install with pip and no virtual environment is needed: "
        "this script uses only the standard library."
    )

SELF = "python3 scripts/onprem-wireguard.py"
REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]

WG_PORT = 51820
WG_SERVER_ADDR = "10.44.0.1"          # this PC, inside the tunnel
WG_SUBNET = ipaddress.ip_network("10.44.0.0/24")
FIRST_PEER_NAME = "phone"             # the wizard's single profile
NAME_RE = re.compile(r"[a-z0-9][a-z0-9-]{0,30}")

PASS, WARN, FAIL = "✓", "▲", "✗"

# The shared terminal look (scripts/cli_style.py): colour, wrapping and the
# publisher line — on a terminal only. A pipe, a redirect or --no-color keeps
# the plain text this script has always printed.
if str(REPO_ROOT / "scripts") not in sys.path:
    sys.path.insert(0, str(REPO_ROOT / "scripts"))
import cli_style  # noqa: E402  (needs scripts/ on sys.path first)

# Same guard as onprem-install.py: Windows consoles default to cp1252 and
# cannot encode the markers above.
for _stream in (sys.stdout, sys.stderr):
    if hasattr(_stream, "reconfigure"):
        _stream.reconfigure(encoding="utf-8", errors="replace")


def say(marker: str, text: str) -> None:
    cli_style.say(marker, text)


def os_key() -> str:
    override = os.environ.get("VT_ONPREM_PLATFORM", "").strip().lower()
    if override in ("macos", "linux", "windows"):
        return override
    system = platform.system().lower()
    if system == "darwin":
        return "macos"
    if system == "windows":
        return "windows"
    return system or "unknown"


# ── templates ───────────────────────────────────────────────────────────────
# The client template is the same shape scripts/onprem-install.py writes, with
# the peer name in a comment so a guest can tell two profiles apart.

WG_CLIENT_TEMPLATE = """\
# VisualTalk Path B — WireGuard profile for a phone (import into the WireGuard app)
# peer: {name}
[Interface]
PrivateKey = {client_private}
Address = {client_addr}/24

[Peer]
PublicKey = {server_public}
Endpoint = {endpoint}:{port}
AllowedIPs = {subnet}
PersistentKeepalive = 25
"""

PEER_BLOCK_TEMPLATE = """
[Peer]
# {name} — added {created}
PublicKey = {public_key}
AllowedIPs = {address}/32
"""

SERVER_HEADER_COMMENT = "# VisualTalk Path B — WireGuard server (generated by scripts/onprem-install.py)"


# ── the store ───────────────────────────────────────────────────────────────

@dataclasses.dataclass
class Store:
    """peers.json: where the server config is, and which guests exist.

    Only PUBLIC keys live here. Each guest's private key is written to its own
    profile file (mode 600) and nowhere else.
    """

    out: pathlib.Path
    endpoint: str | None = None
    port: int = WG_PORT
    server_public_key: str | None = None
    conf: str | None = None
    peers: list[dict] = dataclasses.field(default_factory=list)


def wg_dir(out: pathlib.Path) -> pathlib.Path:
    return out / "wireguard"


def store_path(out: pathlib.Path) -> pathlib.Path:
    return wg_dir(out) / "peers.json"


def peer_conf_path(out: pathlib.Path, name: str) -> pathlib.Path:
    """The first peer keeps the wizard's historical filename."""
    if name == FIRST_PEER_NAME:
        return wg_dir(out) / "wg-client.conf"
    return wg_dir(out) / "peers" / f"{name}.conf"


def load_store(out: pathlib.Path) -> Store:
    store = Store(out=out)
    path = store_path(out)
    if not path.is_file():
        return store
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return store
    if not isinstance(data, dict):
        return store
    server = data.get("server") if isinstance(data.get("server"), dict) else {}
    store.endpoint = server.get("endpoint") or None
    store.port = int(server.get("port") or WG_PORT)
    store.server_public_key = server.get("public_key") or None
    store.conf = server.get("conf") or None
    for peer in data.get("peers") or []:
        if (isinstance(peer, dict) and peer.get("name") and peer.get("address")
                and peer.get("public_key")):
            store.peers.append({key: str(peer.get(key) or "")
                                for key in ("name", "address", "public_key", "created")})
    return store


def save_store(store: Store) -> None:
    path = store_path(store.out)
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "comment": "VisualTalk Path B WireGuard peers — PUBLIC keys only. "
                   "Private keys stay in each profile file; the server key stays in wg0.conf.",
        "server": {
            "address": f"{WG_SERVER_ADDR}/24",
            "port": store.port,
            "endpoint": store.endpoint,
            "public_key": store.server_public_key,
            "conf": store.conf,
        },
        "peers": store.peers,
    }
    path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")


def default_server_conf(out: pathlib.Path) -> pathlib.Path:
    """Where the wizard puts wg0.conf on this OS (used when the store is silent)."""
    key = os_key()
    candidates: list[pathlib.Path] = []
    if key == "linux":
        candidates.append(pathlib.Path("/etc/wireguard/wg0.conf"))
    elif key == "macos":
        candidates += [pathlib.Path("/opt/homebrew/etc/wireguard/wg0.conf"),
                       pathlib.Path("/usr/local/etc/wireguard/wg0.conf")]
    candidates.append(wg_dir(out) / "wg0.conf")
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    return candidates[0]


def resolve_server_conf(out: pathlib.Path, store: Store, override: str | None) -> pathlib.Path:
    if override:
        return pathlib.Path(override)
    if store.conf:
        return pathlib.Path(store.conf)
    return default_server_conf(out)


# ── pure helpers (the selftest exercises these without a tunnel) ────────────

def allocate_address(peers: list[dict]) -> str:
    """Lowest free /32 in 10.44.0.0/24: .1 is the server, .2 belongs to the first guest."""
    used = {str(peer.get("address") or "") for peer in peers}
    for host in range(2, 255):  # .255 is the broadcast address
        address = f"10.44.0.{host}"
        if address not in used:
            return address
    raise ValueError("10.44.0.0/24 is full — 253 guests is the ceiling of this subnet")


def interface_value(text: str, key: str) -> str | None:
    """A key from the [Interface] block — everything before the first [Peer]."""
    head = text.split("[Peer]", 1)[0]
    match = re.search(rf"(?im)^{re.escape(key)}\s*=\s*(.+)$", head)
    return match.group(1).strip() if match else None


def rewrite_server_conf(text: str, peers: list[dict]) -> str:
    """Regenerate every [Peer] section from the store.

    The [Interface] block — and therefore the server private key — is kept byte
    for byte: losing it would invalidate every profile already handed out.
    """
    head = text.split("[Peer]", 1)[0].rstrip("\n") + "\n"
    return head + "".join(
        PEER_BLOCK_TEMPLATE.format(name=peer["name"], created=peer.get("created") or "",
                                   public_key=peer["public_key"], address=peer["address"])
        for peer in peers)


def render_client_conf(*, name: str, client_private: str, client_addr: str,
                       server_public: str, endpoint: str, port: int = WG_PORT) -> str:
    return WG_CLIENT_TEMPLATE.format(
        name=name, client_private=client_private, client_addr=client_addr,
        server_public=server_public, endpoint=endpoint, port=port, subnet=str(WG_SUBNET))


# ── wg / qrencode plumbing ──────────────────────────────────────────────────

def wg_binary() -> str | None:
    return shutil.which("wg")


def genkeypair(wg: str) -> tuple[str, str]:
    """(private, public). Raises RuntimeError when wg refuses (never invent a key)."""
    try:
        private = subprocess.run([wg, "genkey"], capture_output=True, text=True,
                                 timeout=20, check=True).stdout.strip()
        public = subprocess.run([wg, "pubkey"], input=private, capture_output=True, text=True,
                                timeout=20, check=True).stdout.strip()
    except (OSError, subprocess.SubprocessError) as error:
        raise RuntimeError(f"wg genkey/pubkey failed: {error}") from error
    if not private or not public:
        raise RuntimeError("wg genkey/pubkey returned an empty key")
    return private, public


def pubkey_of(wg: str, private: str) -> str:
    try:
        return subprocess.run([wg, "pubkey"], input=private, capture_output=True, text=True,
                              timeout=20, check=True).stdout.strip()
    except (OSError, subprocess.SubprocessError) as error:
        raise RuntimeError(f"wg pubkey failed: {error}") from error


def apply_tunnel(conf: pathlib.Path, dry_run: bool) -> int:
    """Apply wg0.conf without dropping live sessions (unix only).

    `wg syncconf` reconciles the peer set — adds and removals — while keeping
    the sessions of unchanged peers, so a revoke does not end a running meeting.
    Windows tunnels are owned by the WireGuard app: there the operator toggles
    the tunnel and the app re-reads the file.
    """
    if os_key() == "windows":
        say(WARN, "Windows: toggle the tunnel off and on in the WireGuard app — it re-reads "
                  "wg0.conf on activation (no wg syncconf there).")
        return 0
    if dry_run:
        print(f"    would run: sudo wg-quick strip {shlex.quote(str(conf))} | "
              f"wg syncconf wg0 /dev/stdin")
        return 0
    argv = ["sh", "-c",
            f"wg-quick strip {shlex.quote(str(conf))} > /tmp/vt-wg-sync.conf && "
            f"wg syncconf wg0 /tmp/vt-wg-sync.conf; rc=$?; rm -f /tmp/vt-wg-sync.conf; exit $rc"]
    print(f"    $ sudo wg syncconf wg0 < wg-quick strip {conf}")
    try:
        completed = subprocess.run(["sudo"] + argv, text=True, timeout=60)
    except (OSError, subprocess.SubprocessError) as error:
        say(FAIL, f"could not apply the tunnel: {error}")
        return 1
    if completed.returncode != 0:
        say(WARN, "wg syncconf did not apply — restart the tunnel by hand: "
                  f"sudo wg-quick down wg0 && sudo wg-quick up wg0 (drops the meeting)")
    return completed.returncode


def write_private(path: pathlib.Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass


# ── commands ────────────────────────────────────────────────────────────────

def cmd_list(args) -> int:
    out = pathlib.Path(args.out)
    store = load_store(out)
    if not store.peers:
        say(WARN, f"no peers in {store_path(out)} — run the wizard "
                  "(onprem-install.py run --vpn wireguard) first, or add one")
        return 1
    print(f"WireGuard peers ({len(store.peers)}) — endpoint "
          f"{store.endpoint or 'unknown'}:{store.port}\n")
    for peer in store.peers:
        print(f"  {peer['name']:<16} {peer['address']:<12} added {peer.get('created') or '?'}"
              f"   profile {peer_conf_path(out, peer['name'])}")
    return 0


def cmd_add(args) -> int:
    out = pathlib.Path(args.out)
    store = load_store(out)
    name = (args.name or "").strip().lower()
    if not NAME_RE.fullmatch(name):
        say(FAIL, f"invalid peer name {args.name!r} — lowercase letters, digits and hyphens only")
        return 2
    if any(peer["name"] == name for peer in store.peers):
        say(FAIL, f"peer {name!r} already exists — revoke it first, or pick another name")
        return 1

    conf = resolve_server_conf(out, store, args.conf)
    if not conf.is_file():
        say(FAIL, f"no server config at {conf} — run "
                  "'python3 scripts/onprem-install.py run --vpn wireguard' first (or pass --conf)")
        return 1
    text = conf.read_text(encoding="utf-8")
    server_private = interface_value(text, "PrivateKey")
    if not server_private:
        say(FAIL, f"{conf} has no [Interface] PrivateKey — is it a WireGuard server config?")
        return 1
    endpoint = (args.endpoint or store.endpoint or "").strip()
    if not endpoint:
        say(FAIL, "no endpoint known — pass --endpoint <the public IP/host phones dial>")
        return 1

    address = allocate_address(store.peers)
    created = datetime.date.today().isoformat()
    wg = wg_binary()
    if args.dry_run:
        client_private, client_public = "<peer-private-key>", "<peer-public-key>"
        server_public = store.server_public_key or "<server-public-key>"
        print(f"    would generate a keypair for {name} (wg genkey / wg pubkey)")
    elif wg is None:
        say(FAIL, "wireguard-tools is not installed — the wizard installs it "
                  "('onprem-install.py run --vpn wireguard'); re-run after that")
        return 1
    else:
        try:
            client_private, client_public = genkeypair(wg)
            server_public = store.server_public_key or pubkey_of(wg, server_private)
        except RuntimeError as error:
            say(FAIL, str(error))
            return 1

    profile = peer_conf_path(out, name)
    client_text = render_client_conf(name=name, client_private=client_private,
                                     client_addr=address, server_public=server_public,
                                     endpoint=endpoint, port=store.port)
    store.peers.append({"name": name, "address": address, "public_key": client_public,
                        "created": created})
    store.endpoint = endpoint
    store.server_public_key = server_public
    store.conf = str(conf)
    if args.dry_run:
        print(f"    would write: {profile} (mode 600)")
        print(f"    would rewrite: {conf} (peer {name} -> {address}/32)")
        print(f"    would update: {store_path(out)}")
    else:
        write_private(profile, client_text)
        conf.write_text(rewrite_server_conf(text, store.peers), encoding="utf-8")
        save_store(store)
    apply_tunnel(conf, args.dry_run)
    say(PASS, f"peer {name} — {address}/32, profile {profile}")
    print(f"    hand over with:  {SELF} qr --name {name} --out {shlex.quote(str(out))}")
    return 0


def cmd_revoke(args) -> int:
    out = pathlib.Path(args.out)
    store = load_store(out)
    name = (args.name or "").strip().lower()
    if not any(peer["name"] == name for peer in store.peers):
        say(FAIL, f"no peer named {name!r} in {store_path(out)}")
        return 1

    conf = resolve_server_conf(out, store, args.conf)
    if not conf.is_file():
        say(FAIL, f"no server config at {conf} — pass --conf <path to wg0.conf>")
        return 1
    text = conf.read_text(encoding="utf-8")
    store.peers = [peer for peer in store.peers if peer["name"] != name]
    profile = peer_conf_path(out, name)
    if args.dry_run:
        print(f"    would rewrite: {conf} (peer {name} removed)")
        print(f"    would delete: {profile}")
        print(f"    would update: {store_path(out)}")
    else:
        conf.write_text(rewrite_server_conf(text, store.peers), encoding="utf-8")
        save_store(store)
        try:
            profile.unlink()
        except FileNotFoundError:
            pass
    apply_tunnel(conf, args.dry_run)
    say(PASS, f"peer {name} revoked — its key is gone from the server and its profile deleted")
    return 0


def cmd_qr(args) -> int:
    out = pathlib.Path(args.out)
    name = (args.name or "").strip().lower()
    profile = peer_conf_path(out, name)
    if not profile.is_file():
        say(FAIL, f"no profile at {profile} — 'list' shows the peers that exist")
        return 1
    qrencode = shutil.which("qrencode")
    if qrencode is None:
        say(WARN, "qrencode is not installed — the WireGuard app scans a QR of the profile text:")
        print("      brew install qrencode            # macOS")
        print("      apt-get install -y qrencode      # Debian/Ubuntu, dnf install qrencode")
        print(f"      then: {SELF} qr --name {name}")
        print(f"      or open {profile} with any QR generator")
        return 1
    with open(profile, "rb") as handle:
        if args.png:
            completed = subprocess.run([qrencode, "-t", "png", "-o", args.png],
                                       stdin=handle, check=False)
            if completed.returncode != 0:
                say(FAIL, f"qrencode could not write {args.png}")
                return 1
            say(PASS, f"QR written to {args.png} (profile: {profile})")
            return 0
        subprocess.run([qrencode, "-t", "ansiutf8"], stdin=handle, check=False)
    say(PASS, f"scan the QR above with the WireGuard app (profile: {profile})")
    return 0


PLAN_STEPS = (
    ("Forward the tunnel port",
     "router: 51820/udp -> this PC (WireGuard has no NAT traversal). A CGNAT office cannot "
     "use this shape — that is Path A (publish) or a VPS relay (ADR 0020).",
     "a phone on cellular with the profile ON reaches the server"),
    ("One profile per guest",
     f"{SELF} add --name guest-2      then: {SELF} qr --name guest-2",
     f"{SELF} list — the address assigned to each guest"),
    ("Revoke when the guest is done",
     f"{SELF} revoke --name guest-2   — wg syncconf, so a running meeting is not dropped",
     f"{SELF} list no longer names the guest; its profile file is gone"),
    ("Keep Settings -> LiveKit at the private URL",
     f"ws://{WG_SERVER_ADDR}:7880 — re-mint invitations only if that address changed",
     f"python3 scripts/onprem-path-b-vpn.py check ws://{WG_SERVER_ADDR}:7880"),
    ("Verify from a phone",
     "phone on cellular, WireGuard ON -> join -> the server log shows a session and "
     "`connectionType: udp`",
     "python3 scripts/livekit-local.py logs livekit"),
)


def cmd_plan(_args) -> int:
    if cli_style.styled():
        cli_style.banner(
            "VisualTalk", "WireGuard peers",
            blurb=("Per-guest WireGuard peers — docs/on-prem-livekit-remote-guests.md §6",))
    else:
        print("WireGuard only — per-guest peers (docs/on-prem-livekit-remote-guests.md §6)\n")
    for number, (title, what, check) in enumerate(PLAN_STEPS, start=1):
        print(f"  {number}. {title}")
        print(f"     {what}")
        print(f"     check: {check}")
    print()
    print("One profile = one device. Two phones importing the same file share a public key,")
    print("and WireGuard keeps one endpoint per key — the tunnel flaps between them.")
    print()
    print("Windows: the WireGuard app owns the tunnel; after add/revoke toggle it off and on.")
    return 0


# ── selftest ────────────────────────────────────────────────────────────────

def cmd_selftest(_args) -> int:
    """Offline checks: pure helpers plus an add/revoke round trip in a temp dir."""
    failures: list[str] = []

    def check(name: str, condition: bool) -> None:
        print(f"  {'✓' if condition else '✗'} {name}")
        if not condition:
            failures.append(name)

    check("address: the first guest gets 10.44.0.2", allocate_address([]) == "10.44.0.2")
    check("address: the lowest free /32 is taken",
          allocate_address([{"address": "10.44.0.2"}]) == "10.44.0.3")
    check("address: a gap in the middle is filled",
          allocate_address([{"address": "10.44.0.2"}, {"address": "10.44.0.4"}]) == "10.44.0.3")
    try:
        allocate_address([{"address": f"10.44.0.{host}"} for host in range(2, 255)])
        full_raises = False
    except ValueError:
        full_raises = True
    check("address: a full subnet raises instead of handing out .1 or .255", full_raises)

    server = ("# header\n[Interface]\nAddress = 10.44.0.1/24\nListenPort = 51820\n"
              "PrivateKey = SERVER_PRIVATE\n\n[Peer]\n# old\nPublicKey = OLDPUB\n"
              "AllowedIPs = 10.44.0.2/32\n")
    peers = [
        {"name": "phone", "address": "10.44.0.2", "public_key": "PUB1", "created": "2026-12-29"},
        {"name": "guest-2", "address": "10.44.0.3", "public_key": "PUB2", "created": "2026-12-29"},
    ]
    rewritten = rewrite_server_conf(server, peers)
    check("conf: the [Interface] block and the server key survive a rewrite",
          rewritten.startswith("# header") and rewritten.count("[Interface]") == 1
          and "PrivateKey = SERVER_PRIVATE" in rewritten)
    check("conf: the peer list is regenerated from the store",
          "OLDPUB" not in rewritten and "PUB1" in rewritten and "PUB2" in rewritten
          and rewritten.count("[Peer]") == 2)
    after_revoke = rewrite_server_conf(rewritten, peers[:1])
    check("conf: a revoke removes exactly that one peer",
          after_revoke.count("[Peer]") == 1 and "PUB2" not in after_revoke
          and "PUB1" in after_revoke)
    check("conf: PrivateKey is read from [Interface], not from a peer block",
          interface_value(rewritten, "PrivateKey") == "SERVER_PRIVATE")

    client = render_client_conf(name="guest-2", client_private="PRIV2", client_addr="10.44.0.3",
                                server_public="SPUB", endpoint="203.0.113.5")
    check("client: split tunnel, endpoint and keepalive",
          "Address = 10.44.0.3/24" in client and "Endpoint = 203.0.113.5:51820" in client
          and "AllowedIPs = 10.44.0.0/24" in client
          and "PersistentKeepalive = 25" in client and "# peer: guest-2" in client)

    with tempfile.TemporaryDirectory() as tmp:
        out = pathlib.Path(tmp) / "out"
        conf = pathlib.Path(tmp) / "wg0.conf"
        conf.write_text(server, encoding="utf-8")
        save_store(Store(out=out, endpoint="203.0.113.5", server_public_key="SPUB",
                         conf=str(conf)))
        original = (wg_binary, genkeypair, apply_tunnel)
        keys = iter([("PRIV2", "PUB2"), ("PRIV3", "PUB3")])
        globals()["wg_binary"] = lambda: "/usr/bin/wg"
        globals()["genkeypair"] = lambda wg: next(keys)
        globals()["apply_tunnel"] = lambda conf_path, dry_run: 0
        quiet = contextlib.redirect_stdout(io.StringIO())
        _selftest_round_trip(check, out, conf, quiet)
        globals()["wg_binary"], globals()["genkeypair"], globals()["apply_tunnel"] = original

    print()
    if failures:
        print(f"SELFTEST FAILED: {len(failures)} check(s): {', '.join(failures)}")
        return 1
    print("SELFTEST OK")
    return 0


def _selftest_round_trip(check, out: pathlib.Path, conf: pathlib.Path, quiet) -> None:
    """add -> assert -> duplicate -> invalid name -> revoke -> assert, on temp files."""
    def namespace(**overrides) -> argparse.Namespace:
        base = {"out": str(out), "name": None, "endpoint": None, "conf": None,
                "dry_run": False, "png": None}
        base.update(overrides)
        return argparse.Namespace(**base)

    with quiet:
        added_rc = cmd_add(namespace(name="guest-2"))
    stored = load_store(out)
    profile = peer_conf_path(out, "guest-2")
    check("add: stores the peer with the next free address and writes its profile",
          added_rc == 0 and [peer["name"] for peer in stored.peers] == ["guest-2"]
          and stored.peers[0]["address"] == "10.44.0.2"
          and profile.is_file()
          and "PRIV2" in profile.read_text(encoding="utf-8")
          and "PUB2" in conf.read_text(encoding="utf-8")
          and "SERVER_PRIVATE" in conf.read_text(encoding="utf-8"))
    check("add: the private key stays out of the store (public keys only)",
          "PRIV2" not in store_path(out).read_text(encoding="utf-8")
          and "PUB2" in store_path(out).read_text(encoding="utf-8"))
    with quiet:
        duplicate_rc = cmd_add(namespace(name="guest-2"))
    check("add: a duplicate name is refused", duplicate_rc == 1)
    with quiet:
        bad_rc = cmd_add(namespace(name="Bad Name!"))
    check("add: an invalid name is refused", bad_rc == 2)
    with quiet:
        revoked_rc = cmd_revoke(namespace(name="guest-2"))
    check("revoke: peer gone from store and server conf, profile deleted, key intact",
          revoked_rc == 0 and load_store(out).peers == []
          and "PUB2" not in conf.read_text(encoding="utf-8")
          and "SERVER_PRIVATE" in conf.read_text(encoding="utf-8")
          and not profile.exists())
    with quiet:
        missing_rc = cmd_revoke(namespace(name="nobody"))
    check("revoke: an unknown name fails", missing_rc == 1)


# ── CLI ─────────────────────────────────────────────────────────────────────

def build_parser() -> argparse.ArgumentParser:
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--out", default=str(REPO_ROOT / "onprem-artifacts"),
                        help="directory holding wireguard/ (default ./onprem-artifacts)")
    common.add_argument("--conf", default=None,
                        help="path to the server wg0.conf (default: recorded in peers.json)")
    common.add_argument("--name", default=None, help="guest name, e.g. guest-2")
    common.add_argument("--endpoint", default=None,
                        help="the public IP/host phones dial (default: recorded in peers.json)")
    common.add_argument("--dry-run", action="store_true", help="print, change nothing")
    common.add_argument("--png", default=None,
                        help="qr only: write a PNG here instead of printing to the terminal")

    parser = argparse.ArgumentParser(
        description="WireGuard-only Path B — per-guest peers for the on-prem stack.")
    sub = parser.add_subparsers(dest="command")
    sub.add_parser("plan", parents=[common], help="print the runbook steps")
    sub.add_parser("list", parents=[common], help="show the guests in the store")
    sub.add_parser("add", parents=[common], help="add a guest peer (+ profile)")
    sub.add_parser("revoke", parents=[common], help="remove a guest peer (+ profile)")
    sub.add_parser("qr", parents=[common], help="render a guest profile as a QR code")
    sub.add_parser("selftest", help="offline checks of the peer store logic")
    return parser


def main() -> int:
    cli_style.honor_argv()
    parser = build_parser()
    args = parser.parse_args()
    if args.command == "plan":
        code = cmd_plan(args)
    elif args.command == "list":
        code = cmd_list(args)
    elif args.command == "add":
        if not args.name:
            parser.error("add needs --name <guest>")
        code = cmd_add(args)
    elif args.command == "revoke":
        if not args.name:
            parser.error("revoke needs --name <guest>")
        code = cmd_revoke(args)
    elif args.command == "qr":
        if not args.name:
            parser.error("qr needs --name <guest>")
        code = cmd_qr(args)
    elif args.command == "selftest":
        return cmd_selftest(args)
    else:
        parser.print_help()
        return 2
    if args.command != "qr":      # qr prints its own art; keep it clean
        cli_style.footer()
    return code


if __name__ == "__main__":
    sys.exit(main())
