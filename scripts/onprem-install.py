#!/usr/bin/env python3
"""Install the VisualTalk on-prem stack on this PC and get remote phones connected.

Why this exists
---------------
Zoom, Teams and Meet are plug-and-play; VisualTalk is not. A meeting needs a
LiveKit server, a way for a phone on cellular to reach it, and a guest who can
actually join — and the 2026-12-24 field test showed what "mostly installed"
looks like: the stack advertised a private address with no TLS and no TURN, the
phones never arrived and the server log stayed empty
(docs/on-prem-livekit-remote-guests.md §1). If installing the thing costs the
user an afternoon, they keep the tool they already have.

So this is the one command that does what a user will not do by hand: it checks
whether a VPN tunnel is operational, installs and configures one only when the
user agrees, installs Docker when it is missing, writes the stack's
configuration for the path it chose, starts and verifies it, installs the
desktop app, and finally spells out the steps that remain on a PHONE — because
no script can run there. It is the `init` of the appliance plan
(docs/decisions/0020-on-prem-appliance.md, P2).

The decision tree
-----------------
  1. a VPN tunnel is operational on this PC  -> Path B: use it, with the
     address IT assigned this PC (Tailscale / WireGuard / OpenVPN are probed)
  2. no VPN, the user agrees                 -> install and configure Tailscale
     (interactive default) or WireGuard (unattended default: no account, no
     browser sign-in), then Path B
  3. no VPN, the user declines               -> print the Path A (publish)
     plan from scripts/onprem-path-a-publish.py and stop: publishing is DNS +
     Caddy + port forwards + TURN, not a yes/no the script can carry alone
  4. then, for the chosen path               -> Docker (install if missing),
     docker/.env written for the path (LIVEKIT_BIND_ADDR=0.0.0.0 +
     LIVEKIT_NODE_IP=<the VPN's address>), the stack started — or RESTARTED
     when it is already running, keeping the profiles it was started with, so
     the new address reaches the server — verified with the path script, the
     three values to paste into VisualTalk printed, desktop app installed from
     the latest GitHub release, phone handout printed. When docker/.env or the
     restart cannot be done, the script prints the how-to's by-hand route
     (LIVEKIT_NODE_IP + LIVEKIT_BIND_ADDR=0.0.0.0, restart the server, ws://
     URL in the app, new invitations) instead of failing silently.

Nobody at the console (run with administrator/root rights)
----------------------------------------------------------
  * the WireGuard endpoint (the public IP phones dial) is DETECTED, not asked:
    router UPnP IGD GetExternalIPAddress first, then STUN, then HTTPS echo;
    a CGNAT or private answer is refused with the reason instead of writing a
    profile that cannot work
  * an already-running VPN's address is read from its own tooling
    (tailscale status/ip, wg show + the interface, the tun/tap interface)
  * WireGuard on Windows is started through `wireguard.exe /installtunnelservice`
    (admin), Linux/macOS through wg-quick + systemctl
  * `51820/udp` is forwarded on the router over UPnP when the router answers,
    and the inbound firewall rules for the tunnel subnet are added
    (Windows New-NetFirewallRule, Linux ufw) — `--no-firewall` skips the latter

Usage
-----
    python3 scripts/onprem-install.py plan                  # what would happen here
    python3 scripts/onprem-install.py run                   # interactive
    python3 scripts/onprem-install.py run --yes             # unattended (admin): WireGuard,
                                                            # public IP + VPN IP detected
    python3 scripts/onprem-install.py run --yes --dry-run   # every command, nothing run
    python3 scripts/onprem-install.py run --vpn wireguard --handout mobile.txt
    python3 scripts/onprem-install.py selftest              # offline logic checks, any OS
    VT_ONPREM_PLATFORM=windows python3 scripts/onprem-install.py plan   # preview another OS

Exit codes: 0 = ready (or a dry run finished), 1 = a step failed, 2 = usage.
"""

# `str | None` annotations must not break on macOS's stock Python 3.9.
from __future__ import annotations

import argparse
import contextlib
import dataclasses
import datetime
import hashlib
import importlib.util
import io
import ipaddress
import json
import os
import pathlib
import platform
import re
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

from xml.sax.saxutils import escape as xml_escape

# Python 3.9+ only. Standard library only, so there is nothing to `pip install`
# and no virtual environment is needed; but an older interpreter would fail on
# a traceback (`str.removesuffix` in repo_slug) instead of this sentence. The
# message is ASCII on purpose: it runs before the console-encoding fix below,
# and Windows consoles default to cp1252.
if sys.version_info < (3, 9):
    sys.exit(
        f"onprem-install.py needs Python 3.9 or later - you are running "
        f"{sys.version_info[0]}.{sys.version_info[1]}.{sys.version_info[2]}. "
        "Install Python 3 from https://www.python.org/downloads/ and run the "
        "command again (on Windows type `python`, not `python3`: that one is "
        "a Microsoft Store shortcut and answers \"Python was not found\"). "
        "Nothing to install with pip and no virtual environment is needed: "
        "this script uses only the standard library."
    )

# Windows consoles default to a legacy code page (cp1252), which cannot encode
# the ✓/▲/✗ markers below: on the first Windows run of this script the very
# first say(PASS, ...) raised UnicodeEncodeError before a single check ran -
# on the platform the installer exists for. Force UTF-8, and replace rather
# than raise if a console still cannot show a marker.
for _stream in (sys.stdout, sys.stderr):
    if hasattr(_stream, "reconfigure"):
        _stream.reconfigure(encoding="utf-8", errors="replace")

SELF = "python3 scripts/onprem-install.py"
REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]
SCRIPTS = REPO_ROOT / "scripts"
DOCKER_DIR = REPO_ROOT / "docker"
ENV_FILE = DOCKER_DIR / ".env"

LIVEKIT_PORT = 7880
WG_PORT = 51820
# Container names the stack is known by (scripts/livekit-local.py keeps the same
# constants). Probed with `docker ps` to decide between `up` and `restart`, and
# to keep the opt-in profiles a running stack was started with.
SERVER_CONTAINER = "visualtalk-livekit"
PROFILE_CONTAINERS = (
    ("--recording", "visualtalk-egress"),
    ("--messaging", "visualtalk-mailpit"),
    ("--issuer", "visualtalk-guest-token-issuer"),
)
WG_SERVER_ADDR = "10.44.0.1"
WG_CLIENT_ADDR = "10.44.0.2"
WG_SUBNET = "10.44.0.0/24"
WG_NETWORK = ipaddress.ip_network(WG_SUBNET)
TAILSCALE_SUBNET = "100.64.0.0/10"
CGNAT_NETWORK = ipaddress.ip_network("100.64.0.0/10")
STUN_SERVERS = (("stun.l.google.com", 19302),
                ("stun1.l.google.com", 19302),
                ("stun.cloudflare.com", 3478))
STUN_MAGIC_COOKIE = 0x2112A442
PUBLIC_IP_URLS = ("https://api.ipify.org", "https://icanhazip.com",
                  "https://ifconfig.me/ip", "https://api64.ipify.org")
WANIP_SERVICES = ("urn:schemas-upnp-org:service:WANIPConnection:1",
                  "urn:schemas-upnp-org:service:WANPPPConnection:1")
UPNP_DEVICE_ST = "urn:schemas-upnp-org:device:InternetGatewayDevice:1"

DOWNLOADS_PAGE = "https://visualtalk.app/downloads/"
APP_STORE = "https://apps.apple.com/app/id6821962299"
PLAY_STORE = "https://play.google.com/store/apps/details?id=com.katebg.visualtalk"
TAILSCALE_IOS = "https://apps.apple.com/app/tailscale/id1470499037"
TAILSCALE_ANDROID = "https://play.google.com/store/apps/details?id=com.tailscale.ipn"
WIREGUARD_ANDROID = "https://play.google.com/store/apps/details?id=com.wireguard.android"
WIREGUARD_INSTALLS = "https://www.wireguard.com/install/"

PASS, WARN, FAIL = "✓", "▲", "✗"

# The shared look (colour, wrapping, banner, publisher line). Styling is applied
# at the print boundary only and only on a terminal: piped output stays the
# plain text it always was. See scripts/cli_style.py.
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))
import cli_style  # noqa: E402  (needs SCRIPTS on sys.path first)


def say(marker: str, text: str) -> None:
    cli_style.say(marker, text)


def step(title: str) -> None:
    cli_style.step(title)


def app_version() -> str | None:
    """The app version from src-tauri/tauri.conf.json (None if unreadable)."""
    try:
        conf = json.loads((REPO_ROOT / "src-tauri" / "tauri.conf.json").read_text())
        return str(conf.get("version")) or None
    except (OSError, ValueError):
        return None


@dataclasses.dataclass
class Result:
    returncode: int
    out: str
    err: str


def have(cmd: str) -> bool:
    return shutil.which(cmd) is not None


def os_key() -> str:
    """macOS / Linux / Windows.

    VT_ONPREM_PLATFORM=windows|linux|macos overrides the detection — that is how
    `plan` is previewed for another OS and how `selftest` exercises every
    platform's choices from one machine.
    """
    override = os.environ.get("VT_ONPREM_PLATFORM", "").strip().lower()
    if override in ("macos", "linux", "windows"):
        return override
    system = platform.system().lower()
    if system == "darwin":
        return "macos"
    if system == "linux":
        return "linux"
    if system == "windows":
        return "windows"
    return system or "unknown"


def arch_key() -> str:
    machine = platform.machine().lower()
    return "arm64" if machine in ("arm64", "aarch64") else "x64"


def is_elevated() -> bool:
    """Are we already running with the rights the unattended steps need?"""
    if os_key() == "windows":
        try:
            import ctypes
            return bool(ctypes.windll.shell32.IsUserAnAdmin())
        except Exception:  # noqa: BLE001 - no ctypes.windll off Windows
            return False
    try:
        return os.geteuid() == 0
    except AttributeError:
        return False


def unattended(runner: Runner) -> bool:
    """--yes, or no terminal to ask (a service, a scheduled task, a pipe)."""
    return bool(runner.yes) or not sys.stdin or not sys.stdin.isatty()


def default_vpn_choice(runner: Runner) -> str:
    """Interactive: Tailscale first (it is the easier tunnel).

    Unattended: WireGuard — the only one that installs and comes up with no
    account and no browser sign-in, which is the whole point of an unattended
    run. `--vpn tailscale` still forces Tailscale.
    """
    return "wireguard" if unattended(runner) else "tailscale"


class Runner:
    """One door for every command: probes always run, mutations obey --dry-run."""

    def __init__(self, dry_run: bool = False, yes: bool = False):
        self.dry_run = dry_run
        self.yes = yes

    def probe(self, argv: list[str], *, stdin_text: str | None = None,
              timeout: float = 20) -> Result:
        """A read-only question. Never gated by --dry-run."""
        try:
            proc = subprocess.run(
                argv, capture_output=True, text=True, input=stdin_text, timeout=timeout
            )
            return Result(proc.returncode, proc.stdout or "", proc.stderr or "")
        except (OSError, subprocess.SubprocessError) as error:
            return Result(127, "", str(error))

    def mutate(self, argv, *, sudo: bool = False, timeout: float | None = None) -> int:
        """A state change. Printed and skipped under --dry-run."""
        if sudo and is_elevated():
            sudo = False  # already root: `sudo` is unnecessary and often absent
        shown = ("sudo " if sudo else "") + (argv if isinstance(argv, str) else " ".join(argv))
        if self.dry_run:
            cli_style.echo(shown, dry_run=True)
            return 0
        cli_style.echo(shown)
        command: list[str] = ["sh", "-c", argv] if isinstance(argv, str) else list(argv)
        if sudo:
            command = ["sudo"] + command
        try:
            return subprocess.run(command, text=True, timeout=timeout).returncode
        except subprocess.TimeoutExpired:
            cli_style.note(f"(timed out after {timeout:.0f}s)")
            return 124


def confirm(runner: Runner, question: str, default: bool = True) -> bool:
    if runner.yes:
        cli_style.say("?", f"{question} -> {'yes' if default else 'no'} (--yes)")
        return default
    if not sys.stdin or not sys.stdin.isatty():
        cli_style.say("?", f"{question} -> {'yes' if default else 'no'} "
                           "(no terminal, taking the default)")
        return default
    suffix = "[Y/n]" if default else "[y/N]"
    prompt = f"  {cli_style.marker('?')} {question} {cli_style.paint(suffix, cli_style.DIM)} "
    while True:
        answer = input(prompt).strip().lower()
        if not answer:
            return default
        if answer in ("y", "yes"):
            return True
        if answer in ("n", "no"):
            return False


def choose(runner: Runner, question: str, options: list[tuple[str, str]], default: str) -> str:
    cli_style.say("?", question)
    for index, (key, description) in enumerate(options, start=1):
        chosen = key == default
        name = cli_style.paint(f"{key:<10}", cli_style.BOLD) if chosen else f"{key:<10}"
        star = cli_style.paint("*", cli_style.BOLD, cli_style.CYAN) if chosen else " "
        print(f"    {star} {index}. {name} {description}")
    if runner.yes or not sys.stdin or not sys.stdin.isatty():
        cli_style.note(f"-> {default} (default)")
        return default
    keys = [key for key, _ in options]
    while True:
        answer = input(f"    {cli_style.paint('choose', cli_style.BOLD)} a number or name "
                       f"{cli_style.paint('(Enter = default)', cli_style.DIM)} ").strip().lower()
        if not answer:
            return default
        if answer.isdigit() and 1 <= int(answer) <= len(options):
            return keys[int(answer) - 1]
        if answer in keys:
            return answer


# ── VPN detection ───────────────────────────────────────────────────────────
# The question: can a phone reach this PC over a tunnel RIGHT NOW? Evidence,
# cheapest first: Tailscale CLI state, WireGuard interfaces, an OpenVPN process,
# then (Linux only) a tunnel-named interface. macOS always has utun* for system
# tunnels, so a generic utun proves nothing there and is not trusted.

@dataclasses.dataclass
class Vpn:
    name: str
    address: str | None
    connected: bool
    detail: str


def tailscale_cli() -> str | None:
    found = shutil.which("tailscale")
    if found:
        return found
    for candidate in ("/Applications/Tailscale.app/Contents/MacOS/Tailscale",
                      r"C:\Program Files\Tailscale\tailscale.exe"):
        if pathlib.Path(candidate).is_file():
            return candidate
    return None


def wireguard_cli() -> str | None:
    """`wg` on PATH, else the copy the WireGuard app installs on Windows.

    The Windows installer does NOT put wg.exe on PATH, so `shutil.which("wg")`
    alone would miss a PC whose WireGuard app is installed and its tunnel up.
    """
    found = shutil.which("wg")
    if found:
        return found
    if os_key() == "windows":
        for candidate in (r"C:\Program Files\WireGuard\wg.exe",
                          r"C:\Program Files (x86)\WireGuard\wg.exe"):
            if pathlib.Path(candidate).is_file():
                return candidate
    return None


def wireguard_windows_exe() -> str | None:
    """The WireGuard for Windows manager — `/installtunnelservice` starts a tunnel."""
    if os_key() != "windows":
        return None
    found = shutil.which("wireguard") or shutil.which("wireguard.exe")
    if found:
        return found
    for candidate in (r"C:\Program Files\WireGuard\wireguard.exe",
                      r"C:\Program Files (x86)\WireGuard\wireguard.exe"):
        if pathlib.Path(candidate).is_file():
            return candidate
    return None


def interface_ipv4(runner: Runner, iface: str) -> str | None:
    key = os_key()
    if key == "windows":
        res = runner.probe(["powershell", "-NoProfile", "-Command",
                            f"(Get-NetIPAddress -InterfaceAlias '{iface}' -AddressFamily IPv4"
                            " | Select-Object -First 1).IPAddress"])
        match = re.search(r"\d{1,3}(?:\.\d{1,3}){3}", res.out)
        return match.group(0) if match else None
    if key == "linux":
        res = runner.probe(["ip", "-4", "-o", "addr", "show", "dev", iface])
    else:
        res = runner.probe(["ifconfig", iface])
    match = re.search(r"inet (?:addr:)?(\d{1,3}(?:\.\d{1,3}){3})", res.out)
    return match.group(1) if match else None


def list_interfaces(runner: Runner) -> list[str]:
    key = os_key()
    if key == "linux":
        net = pathlib.Path("/sys/class/net")
        return sorted(p.name for p in net.iterdir()) if net.is_dir() else []
    if key == "macos":
        return runner.probe(["ifconfig", "-l"]).out.split()
    if key == "windows":
        res = runner.probe(["powershell", "-NoProfile", "-Command",
                            "Get-NetAdapter | Select-Object -ExpandProperty Name"])
        return [line.strip() for line in res.out.splitlines() if line.strip()]
    return []


def openvpn_running(runner: Runner) -> bool:
    if os_key() == "windows":
        return "openvpn.exe" in runner.probe(["tasklist"]).out.lower()
    return runner.probe(["pgrep", "-x", "openvpn"]).returncode == 0


def wireguard_interfaces(runner: Runner) -> list[str]:
    """Interfaces `wg show interfaces` reports ([] when wg is absent or idle)."""
    wg = wireguard_cli()
    if not wg:
        return []
    res = runner.probe([wg, "show", "interfaces"])
    return [name for name in res.out.split() if name] if res.returncode == 0 else []


def wireguard_interface(runner: Runner) -> tuple[str, str | None] | None:
    """The tunnel to use: the one carrying 10.44.0.0/24, else the first `wg` lists."""
    candidates = [(name, interface_ipv4(runner, name)) for name in wireguard_interfaces(runner)]
    if not candidates:
        return None
    for name, address in candidates:
        if address and _in_wg_subnet(address):
            return name, address
    return candidates[0]


def _in_wg_subnet(address: str) -> bool:
    try:
        return ipaddress.ip_address(address) in WG_NETWORK
    except ValueError:
        return False


def wait_for_wireguard_interface(runner: Runner, seconds: float = 12.0) -> tuple[str, str | None] | None:
    """Poll for the tunnel interface while the WireGuard service brings it up."""
    deadline = time.monotonic() + seconds
    while True:
        found = wireguard_interface(runner)
        if found or time.monotonic() >= deadline:
            return found
        time.sleep(1)


def _probe_tailscale(runner: Runner) -> tuple[Vpn | None, list[str]]:
    notes: list[str] = []
    cli = tailscale_cli()
    if cli:
        res = runner.probe([cli, "status", "--json"], timeout=10)
        try:
            status = json.loads(res.out) if res.out.strip() else {}
        except ValueError:
            status = {}
        state = str(status.get("BackendState", ""))
        if res.returncode == 0 and state == "Running":
            ips = [ip for ip in (status.get("TailscaleIPs") or []) if ":" not in ip]
            address = ips[0] if ips else None
            if not address:
                # Some builds omit the field but still answer `tailscale ip -4`.
                fallback = runner.probe([cli, "ip", "-4"], timeout=5).out.strip()
                candidate = fallback.splitlines()[0] if fallback else ""
                if classify_ipv4(candidate) != "invalid":
                    address = candidate
            return Vpn("tailscale", address, True,
                       f"Tailscale is connected ({address or 'no IPv4 address'})"), notes
        notes.append(f"Tailscale is installed but not connected (state: {state or 'unknown'})")
    return None, notes


def _probe_wireguard(runner: Runner) -> tuple[Vpn | None, list[str]]:
    notes: list[str] = []
    if wireguard_cli():
        found = wireguard_interface(runner)
        if found:
            iface, address = found
            return Vpn("wireguard", address, True,
                       f"WireGuard tunnel {iface} is up" + (f" at {address}" if address else "")), notes
        notes.append("wireguard-tools present, but no WireGuard interface is up")
    return None, notes


def _probe_openvpn(runner: Runner) -> tuple[Vpn | None, list[str]]:
    if not openvpn_running(runner):
        return None, []
    tunnels = [name for name in list_interfaces(runner) if name.startswith(("tun", "tap"))]
    address = interface_ipv4(runner, tunnels[0]) if tunnels else None
    detail = "OpenVPN is running"
    if tunnels:
        detail += f" ({tunnels[0]} = {address or 'no IPv4'})"
    return Vpn("openvpn", address, True, detail), []


def _probe_linux_tunnel(runner: Runner) -> tuple[Vpn | None, list[str]]:
    if os_key() != "linux":
        return None, []
    tunnels = [name for name in list_interfaces(runner)
               if name.startswith(("wg", "tun", "tap", "tailscale"))]
    if not tunnels:
        return None, []
    address = interface_ipv4(runner, tunnels[0])
    return Vpn("tunnel", address, True,
               f"tunnel interface {tunnels[0]}" + (f" at {address}" if address else "")), []


VPN_PROBES = (_probe_tailscale, _probe_wireguard, _probe_openvpn, _probe_linux_tunnel)


def detect_vpn(runner: Runner, prefer: str | None = None) -> tuple[Vpn | None, list[str]]:
    """Return (best evidence, notes). Notes explain VPNs present but idle.

    `prefer="wireguard"` probes WireGuard before Tailscale. The default order is
    Tailscale-first because that is the wizard's default tunnel — but a customer
    on `--vpn wireguard` must never silently land on a Tailscale tunnel that
    happens to be running on the same PC.
    """
    probes = list(VPN_PROBES)
    if prefer == "wireguard":
        probes.remove(_probe_wireguard)
        probes.insert(0, _probe_wireguard)
    notes: list[str] = []
    for probe in probes:
        vpn, probe_notes = probe(runner)
        notes.extend(probe_notes)
        if vpn is not None:
            return vpn, notes
    return None, notes


# ── VPN install / configure ─────────────────────────────────────────────────

WG_SERVER_TEMPLATE = """\
# VisualTalk Path B — WireGuard server (generated by scripts/onprem-install.py)
[Interface]
Address = {server_addr}/24
ListenPort = {port}
PrivateKey = {server_private}

[Peer]
# the phone — more guests: scripts/onprem-wireguard.py add --name guest-2
PublicKey = {client_public}
AllowedIPs = {client_addr}/32
"""

# The phone profile template lives in scripts/onprem-wireguard.py (the peer
# store): one source of truth for the client conf, so the wizard and
# `add --name guest-N` can never drift apart.


def write_text(runner: Runner, path: pathlib.Path, text: str, mode: int | None = 0o600,
               sudo: bool = False) -> None:
    if runner.dry_run:
        cli_style.note(f"would write: {path}")
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    if sudo:
        # /etc/wireguard is root-owned: stage the file, then install it with sudo.
        staged = pathlib.Path(f"{path}.tmp")
        staged.write_text(text, encoding="utf-8")
        runner.mutate(["install", "-m", oct(mode or 0o600)[2:], str(staged), str(path)], sudo=True)
        staged.unlink(missing_ok=True)
        return
    path.write_text(text, encoding="utf-8")
    if mode is not None:
        os.chmod(path, mode)


# ── the public address (WAN) ────────────────────────────────────────────────
# Nobody is at the console to type it, so the address phones dial must be
# discovered. Local and cheap first: the router's own answer (UPnP IGD
# GetExternalIPAddress — no internet needed), then STUN (UDP: what the internet
# sees), then HTTPS echo services. The answer is classified before it is used:
# a CGNAT (100.64.0.0/10) or private address cannot be dialled from a phone on
# cellular and is refused explicitly instead of writing a dead WireGuard
# profile that only fails at join time.

def classify_ipv4(value: str) -> str:
    """'public' | 'private' | 'cgnat' | 'loopback' | 'reserved' | 'invalid'."""
    try:
        address = ipaddress.IPv4Address((value or "").strip())
    except (AttributeError, ValueError):
        return "invalid"
    if address.is_loopback:
        return "loopback"
    if address in CGNAT_NETWORK:
        return "cgnat"
    if address.is_private or address.is_link_local:
        return "private"
    if address.is_multicast or address.is_reserved or address.is_unspecified:
        return "reserved"
    return "public"


def local_ipv4() -> str | None:
    """This PC's address on its default route. connect() on UDP sends nothing."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.connect(("192.0.2.1", 9))  # TEST-NET-1: never actually contacted
        address = sock.getsockname()[0]
    except OSError:
        return None
    finally:
        sock.close()
    return address if classify_ipv4(address) != "invalid" else None


def build_stun_binding_request() -> tuple[bytes, bytes]:
    """A 20-byte STUN Binding Request plus its transaction id."""
    transaction = os.urandom(12)
    header = struct.pack("!HHI", 0x0001, 0, STUN_MAGIC_COOKIE)
    return header + transaction, transaction


def parse_stun_mapped_ipv4(packet: bytes, transaction: bytes | None = None) -> str | None:
    """The IPv4 from a Binding Success response (XOR-MAPPED-ADDRESS, else MAPPED-ADDRESS)."""
    if len(packet) < 20:
        return None
    kind, length, cookie = struct.unpack("!HHI", packet[:8])
    if cookie != STUN_MAGIC_COOKIE or kind != 0x0101:
        return None
    if transaction is not None and packet[8:20] != transaction:
        return None
    body = packet[20:20 + length]
    found: str | None = None
    position = 0
    while position + 4 <= len(body):
        attribute_type, attribute_length = struct.unpack("!HH", body[position:position + 4])
        value = body[position + 4:position + 4 + attribute_length]
        if attribute_type == 0x0020 and len(value) >= 8 and value[1] == 0x01:
            raw = struct.unpack("!I", value[4:8])[0]
            found = str(ipaddress.IPv4Address(raw ^ STUN_MAGIC_COOKIE))
        elif attribute_type == 0x0001 and len(value) >= 8 and value[1] == 0x01 and found is None:
            found = str(ipaddress.IPv4Address(value[4:8]))
        position += 4 + attribute_length + ((4 - attribute_length % 4) % 4)
    return found


def stun_public_ip() -> tuple[str | None, str]:
    for host, port in STUN_SERVERS:
        request, transaction = build_stun_binding_request()
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.settimeout(2.0)
        try:
            sock.sendto(request, (host, port))
            data, _ = sock.recvfrom(512)
        except OSError:
            continue
        finally:
            sock.close()
        address = parse_stun_mapped_ipv4(data, transaction)
        if address:
            return address, f"STUN {host}"
    return None, ""


def http_public_ip() -> tuple[str | None, str]:
    """Last resort: an HTTPS echo service (needs outbound 443)."""
    for url in PUBLIC_IP_URLS:
        request = urllib.request.Request(
            url, headers={"User-Agent": "visualtalk-onprem-install/1.0"})
        try:
            with urllib.request.urlopen(request, timeout=6) as response:
                text = response.read(64).decode("utf-8", "replace")
        except (OSError, ValueError):
            continue
        for token in text.split():
            if classify_ipv4(token) != "invalid":
                return token, url.split("://", 1)[-1]
    return None, ""


@dataclasses.dataclass
class UpnpGateway:
    control_url: str
    service_type: str


def upnp_gateway(timeout: float = 2.0) -> UpnpGateway | None:
    """SSDP-discover the router's IGD and read its WAN connection control URL."""
    message = ("M-SEARCH * HTTP/1.1\r\n"
               "HOST: 239.255.255.250:1900\r\n"
               "MAN: \"ssdp:discover\"\r\n"
               "MX: 2\r\n"
               f"ST: {UPNP_DEVICE_ST}\r\n\r\n").encode()
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.settimeout(timeout)
    locations: list[str] = []
    try:
        sock.sendto(message, ("239.255.255.250", 1900))
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            try:
                data, _ = sock.recvfrom(2048)
            except socket.timeout:
                break
            for line in data.decode("utf-8", "replace").splitlines():
                if line.lower().startswith("location:"):
                    locations.append(line.split(":", 1)[1].strip())
    except OSError:
        return None
    finally:
        sock.close()
    for location in locations[:5]:
        try:
            with urllib.request.urlopen(location, timeout=2) as response:
                description = response.read(65536)
            root = ET.fromstring(description)
        except (OSError, ValueError, ET.ParseError):
            continue
        for node in root.iter():
            if not node.tag.endswith("service"):
                continue
            service_type = control_url = ""
            for child in node:
                if child.tag.endswith("serviceType"):
                    service_type = (child.text or "").strip()
                elif child.tag.endswith("controlURL"):
                    control_url = (child.text or "").strip()
            if service_type in WANIP_SERVICES and control_url:
                return UpnpGateway(urllib.parse.urljoin(location, control_url), service_type)
    return None


def upnp_soap(gateway: UpnpGateway, action: str,
              arguments: list[tuple[str, str]], timeout: float = 4.0) -> bytes | None:
    payload = "".join(f"<{name}>{xml_escape(value)}</{name}>" for name, value in arguments)
    envelope = ('<?xml version="1.0"?>'
                '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" '
                's:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">'
                f'<s:Body><u:{action} xmlns:u="{gateway.service_type}">{payload}</u:{action}>'
                "</s:Body></s:Envelope>")
    request = urllib.request.Request(
        gateway.control_url, data=envelope.encode("utf-8"), method="POST",
        headers={"Content-Type": 'text/xml; charset="utf-8"',
                 "SOAPAction": f'"{gateway.service_type}#{action}"'})
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return response.read()
    except (OSError, ValueError):
        return None


def upnp_external_ip(gateway: UpnpGateway) -> str | None:
    body = upnp_soap(gateway, "GetExternalIPAddress", [])
    if not body:
        return None
    match = re.search(rb"<NewExternalIPAddress>([^<]+)</NewExternalIPAddress>", body)
    if not match:
        return None
    address = match.group(1).decode("ascii", "replace").strip()
    return address if classify_ipv4(address) != "invalid" else None


def upnp_add_port_mapping(gateway: UpnpGateway, external_port: int,
                          internal_client: str, internal_port: int,
                          protocol: str = "UDP",
                          description: str = "VisualTalk") -> bool:
    body = upnp_soap(gateway, "AddPortMapping", [
        ("NewRemoteHost", ""),
        ("NewExternalPort", str(external_port)),
        ("NewProtocol", protocol),
        ("NewInternalPort", str(internal_port)),
        ("NewInternalClient", internal_client),
        ("NewEnabled", "1"),
        ("NewPortMappingDescription", description),
        ("NewLeaseDuration", "0"),
    ])
    return bool(body)


def detect_public_ip() -> tuple[str | None, str]:
    """(address, how). Router first (UPnP, local), then STUN, then HTTPS echo."""
    gateway = upnp_gateway()
    if gateway is not None:
        address = upnp_external_ip(gateway)
        if address:
            return address, "router UPnP"
    address, how = stun_public_ip()
    if address:
        return address, how
    address, how = http_public_ip()
    if address:
        return address, how
    return None, ""


def public_ip(runner: Runner | None = None) -> str | None:
    """Best-effort WAN address for a WireGuard endpoint; None when unknowable."""
    return detect_public_ip()[0]


def resolve_wireguard_endpoint(runner: Runner, endpoint: str | None) -> str | None:
    """--endpoint wins; otherwise detect the public IPv4 and refuse unusable shapes."""
    if endpoint:
        return endpoint
    address, how = detect_public_ip()
    if not address:
        say(FAIL, "no public IP detected — no router UPnP answer, STUN blocked, HTTPS echoes unreachable")
        say(FAIL, "pass --endpoint <public-IP-or-host>, or use --vpn tailscale (needs no port forward)")
        return None
    kind = classify_ipv4(address)
    if kind == "cgnat":
        say(FAIL, f"detected public address {address} is carrier-grade NAT (100.64.0.0/10, {how})")
        say(FAIL, "WireGuard cannot be dialled from cellular behind CGNAT: use --vpn tailscale, "
                  "publish the server (Path A), or a VPS relay")
        return None
    if kind != "public":
        say(FAIL, f"detected {address} is a {kind} address ({how}) — not reachable from a phone")
        return None
    say(PASS, f"public IP detected automatically: {address} ({how})")
    return address


def install_tailscale(runner: Runner) -> bool:
    key = os_key()
    if key == "macos":
        if not have("brew"):
            say(FAIL, "Homebrew is required to install Tailscale on macOS: https://brew.sh")
            return False
        if runner.mutate(["brew", "install", "tailscale"]) != 0:
            return False
        runner.mutate(["brew", "services", "start", "tailscale"], sudo=True)
        return True
    if key == "linux":
        return runner.mutate("curl -fsSL https://tailscale.com/install.sh | sh", sudo=True) == 0
    if key == "windows":
        return runner.mutate(["winget", "install", "-e", "--id", "Tailscale.Tailscale",
                              "--accept-source-agreements",
                              "--accept-package-agreements"]) == 0
    say(FAIL, f"no Tailscale recipe for {key}")
    return False


def tailscale_up(runner: Runner) -> None:
    cli = tailscale_cli() or "tailscale"
    say(WARN, "Tailscale needs a one-time browser sign-in: the command below prints a URL;")
    say(WARN, "open it on any device, approve this PC, and this step returns by itself.")
    runner.mutate([cli, "up"], sudo=(os_key() != "windows"), timeout=600)


def install_wireguard_tools(runner: Runner) -> bool:
    key = os_key()
    if key == "linux":
        if have("apt-get"):
            runner.mutate(["apt-get", "update"], sudo=True)
            return runner.mutate(["apt-get", "install", "-y", "wireguard"], sudo=True) == 0
        if have("dnf"):
            return runner.mutate(["dnf", "install", "-y", "wireguard-tools"], sudo=True) == 0
        if have("pacman"):
            return runner.mutate(["pacman", "-S", "--noconfirm", "wireguard-tools"], sudo=True) == 0
        say(FAIL, "no known package manager (apt-get/dnf/pacman) — install wireguard-tools yourself")
        return False
    if key == "macos":
        if not have("brew"):
            say(FAIL, "Homebrew is required to install WireGuard tools on macOS: https://brew.sh")
            return False
        return runner.mutate(["brew", "install", "wireguard-tools", "wireguard-go"]) == 0
    if key == "windows":
        return runner.mutate(["winget", "install", "-e", "--id", "WireGuard.WireGuard",
                              "--accept-source-agreements",
                              "--accept-package-agreements"]) == 0
    say(FAIL, f"no WireGuard recipe for {key}")
    return False


def wg_keypair(runner: Runner) -> tuple[str, str]:
    """(private, public). Placeholders under --dry-run, where wg never runs."""
    if runner.dry_run:
        return "<private-key>", "<public-key>"
    private = runner.probe(["wg", "genkey"]).out.strip()
    public = runner.probe(["wg", "pubkey"], stdin_text=private).out.strip()
    return private, public


def load_wireguard_module():
    """The peer store (scripts/onprem-wireguard.py) — one source of truth for the conf shapes."""
    path = SCRIPTS / "onprem-wireguard.py"
    spec = importlib.util.spec_from_file_location("vt_onprem_wireguard", path)
    if spec is None or spec.loader is None:
        return None
    module = importlib.util.module_from_spec(spec)
    # Register before exec: dataclasses (and other introspection) look the module
    # up in sys.modules, which importlib does not do for us.
    sys.modules.setdefault("vt_onprem_wireguard", module)
    spec.loader.exec_module(module)
    return module


def configure_wireguard(runner: Runner, endpoint: str | None,
                        out_dir: pathlib.Path) -> Vpn | None:
    """Generate server + first phone profile, record the peer store, bring the tunnel up.

    Never regenerates keys over a live tunnel. Two phones sharing one profile
    share a public key, and WireGuard keeps a single endpoint per key — so a
    rewrite of wg0.conf both breaks the live tunnel and invalidates every
    profile already handed out.
    """
    existing = wireguard_interface(runner)
    if existing:
        iface, address = existing
        say(PASS, f"WireGuard tunnel {iface} is already up — reusing it (no keys regenerated)")
        return Vpn("wireguard", address or WG_SERVER_ADDR, True,
                   f"WireGuard tunnel {iface} is up" + (f" at {address}" if address else ""))

    module = load_wireguard_module()
    if module is None:
        say(FAIL, f"could not load {SCRIPTS / 'onprem-wireguard.py'}")
        return None

    key = os_key()
    server_private, server_public = wg_keypair(runner)
    client_private, client_public = wg_keypair(runner)
    server_conf = WG_SERVER_TEMPLATE.format(
        server_addr=WG_SERVER_ADDR, port=WG_PORT, server_private=server_private,
        client_public=client_public, client_addr=WG_CLIENT_ADDR)
    endpoint_host = resolve_wireguard_endpoint(runner, endpoint)
    if endpoint_host is None:
        return None
    client_conf = module.render_client_conf(
        name=module.FIRST_PEER_NAME, client_private=client_private,
        client_addr=WG_CLIENT_ADDR, server_public=server_public,
        endpoint=endpoint_host, port=WG_PORT)

    if key == "linux":
        conf_dir = pathlib.Path("/etc/wireguard")
    elif key == "macos":
        prefix = runner.probe(["brew", "--prefix"]).out.strip() or "/usr/local"
        conf_dir = pathlib.Path(prefix) / "etc" / "wireguard"
    else:
        conf_dir = out_dir / "wireguard"
    server_conf_path = conf_dir / "wg0.conf"

    write_text(runner, server_conf_path, server_conf, sudo=(key == "linux"))
    write_text(runner, out_dir / "wireguard" / "wg-client.conf", client_conf)

    # The peer store is what makes a second guest possible. It carries public
    # keys only; the server private key stays in wg0.conf, each guest's private
    # key in its own profile.
    store = module.Store(out=out_dir, endpoint=endpoint_host, port=WG_PORT,
                         server_public_key=server_public, conf=str(server_conf_path))
    store.peers.append({"name": module.FIRST_PEER_NAME, "address": WG_CLIENT_ADDR,
                        "public_key": client_public,
                        "created": datetime.date.today().isoformat()})
    if runner.dry_run:
        cli_style.note(f"would write: {module.store_path(out_dir)} (peer {module.FIRST_PEER_NAME})")
    else:
        module.save_store(store)

    if key in ("linux", "macos"):
        runner.mutate(["wg-quick", "up", "wg0"], sudo=True)
        if key == "linux":
            runner.mutate(["systemctl", "enable", "wg-quick@wg0"], sudo=True)
        if not runner.dry_run and wireguard_interface(runner) is None:
            say(FAIL, "wg-quick up wg0 did not bring the interface up — see the output above")
            return Vpn("wireguard", WG_SERVER_ADDR, False, "wg0 is not up")
        vpn = Vpn("wireguard", WG_SERVER_ADDR, True, f"WireGuard tunnel wg0 at {WG_SERVER_ADDR}")
    elif key == "windows":
        exe = wireguard_windows_exe()
        if exe and is_elevated():
            # `wireguard.exe /installtunnelservice` is what the app's Activate does:
            # run as administrator, nobody has to click anything.
            runner.mutate([exe, "/installtunnelservice", str(server_conf_path)])
            if runner.dry_run:
                return Vpn("wireguard", WG_SERVER_ADDR, True, "WireGuard would be configured (dry run)")
            found = wait_for_wireguard_interface(runner)
            if not found:
                say(WARN, "the WireGuard service did not bring an interface up — open the WireGuard "
                          f"app, import {server_conf_path}, activate it, then re-run")
                return Vpn("wireguard", WG_SERVER_ADDR, False,
                           "WireGuard config written — activate the tunnel in the WireGuard app, then re-run")
            iface, tunnel_address = found
            vpn = Vpn("wireguard", tunnel_address or WG_SERVER_ADDR, True,
                      f"WireGuard tunnel {iface} up" + (f" at {tunnel_address}" if tunnel_address else ""))
        else:
            if runner.dry_run:
                return Vpn("wireguard", WG_SERVER_ADDR, True, "WireGuard would be configured (dry run)")
            say(WARN, "Windows: open the WireGuard app, Add tunnel, import "
                      f"{server_conf_path}, then activate it (run this script as administrator and it "
                      "starts the tunnel for you). The wizard stops there on purpose: docker/.env must "
                      "not point at a tunnel that is not up yet.")
            return Vpn("wireguard", WG_SERVER_ADDR, False,
                       "WireGuard config written — activate the tunnel in the WireGuard app, then re-run")
    else:
        return Vpn("wireguard", WG_SERVER_ADDR, False, f"no WireGuard recipe for {key}")

    say(PASS, f"WireGuard server address {WG_SERVER_ADDR}; phone profile: "
              f"{out_dir / 'wireguard' / 'wg-client.conf'}")
    say(PASS, "extra guests: python3 scripts/onprem-wireguard.py add --name guest-2")
    return vpn



def ensure_vpn(runner: Runner, choice: str, endpoint: str | None,
               out_dir: pathlib.Path) -> Vpn | None:
    """Install/start the chosen VPN and return its evidence, or None on failure."""
    if choice == "tailscale":
        if tailscale_cli() is None:
            say(WARN, "Tailscale is not installed — installing it now.")
            if not install_tailscale(runner):
                return None
            if runner.dry_run:
                tailscale_up(runner)
                return Vpn("tailscale", "<tailscale-ip>", True,
                           "Tailscale would be installed and connected (dry run)")
        vpn, notes = detect_vpn(runner)
        if vpn and vpn.name == "tailscale" and vpn.connected:
            return vpn
        for note in notes:
            say(WARN, note)
        tailscale_up(runner)
        vpn, _ = detect_vpn(runner)
        if vpn and vpn.name == "tailscale" and vpn.connected:
            return vpn
        say(FAIL, "Tailscale is still not connected — run 'tailscale up' yourself, then re-run.")
        return None

    if choice == "wireguard":
        if wireguard_cli() is None:
            say(WARN, "WireGuard tools are not installed — installing them now.")
            if not install_wireguard_tools(runner):
                return None
        existing, _ = detect_vpn(runner, prefer="wireguard")
        if existing and existing.name == "wireguard" and existing.connected:
            say(PASS, f"{existing.detail} — reusing it")
            return existing
        return configure_wireguard(runner, endpoint, out_dir)

    return None


# ── network finishing: the router forward + the firewall ────────────────────

def ensure_upnp_wireguard_forward(runner: Runner) -> None:
    """Ask the router (UPnP IGD) to forward 51820/udp to this PC; else print the manual step."""
    gateway = upnp_gateway()
    client = local_ipv4()
    if gateway is None:
        say(WARN, f"router: no UPnP answer — forward {WG_PORT}/udp to this PC (WireGuard has no "
                  "NAT traversal) so phones can reach it")
        return
    if not client:
        say(WARN, f"router: UPnP gateway found, but this PC's LAN address is unknown — forward "
                  f"{WG_PORT}/udp to this PC by hand")
        return
    if runner.dry_run:
        print(f"    would ask the router (UPnP) to forward {WG_PORT}/udp to {client}")
        return
    if upnp_add_port_mapping(gateway, WG_PORT, client, WG_PORT, "UDP", "VisualTalk WireGuard"):
        say(PASS, f"router: {WG_PORT}/udp forwarded to {client} via UPnP")
    else:
        say(WARN, f"router: UPnP refused the {WG_PORT}/udp mapping — forward it to {client} by hand")


def firewall_scope(vpn: Vpn | None) -> str | None:
    """The subnet allowed to reach the three ports: the tunnel's own address range."""
    if vpn and vpn.name == "tailscale":
        return TAILSCALE_SUBNET
    if vpn and vpn.name == "wireguard":
        return WG_SUBNET
    if vpn and vpn.address:
        try:
            return str(ipaddress.ip_network(f"{vpn.address}/24", strict=False))
        except ValueError:
            return None
    return None


def apply_firewall(runner: Runner, vpn: Vpn | None) -> None:
    """Open 7880/tcp, 7881/tcp and 7882/udp to the tunnel's subnet when we can (admin)."""
    scope = firewall_scope(vpn)
    if not scope:
        return
    key = os_key()
    if key == "windows":
        if not is_elevated():
            say(WARN, "Windows firewall: not administrator — the allow rules for "
                      f"{scope} are printed at the end for an elevated PowerShell")
            return
        for proto, ports in (("TCP", "7880,7881"), ("UDP", "7882")):
            display = f"VisualTalk {ports}/{proto}"
            script = ("if (-not (Get-NetFirewallRule -DisplayName '" + display
                      + "' -ErrorAction SilentlyContinue)) { New-NetFirewallRule -DisplayName '"
                      + display + "' -Direction Inbound -Action Allow -Protocol " + proto
                      + " -LocalPort " + ports + " -RemoteAddress " + scope
                      + " -Profile Any | Out-Null }")
            runner.mutate(["powershell", "-NoProfile", "-Command", script])
        say(PASS, f"Windows firewall: inbound allow rules for {scope} ensured "
                  "(7880/tcp, 7881/tcp, 7882/udp)")
        return
    if key == "linux" and is_elevated() and have("ufw"):
        if "Status: active" in runner.probe(["ufw", "status"]).out:
            for proto, port in (("tcp", "7880"), ("tcp", "7881"), ("udp", "7882")):
                runner.mutate(["ufw", "allow", "from", scope, "to", "any", "port", port, "proto", proto])
            say(PASS, f"ufw: allowed {scope} -> 7880/tcp, 7881/tcp, 7882/udp")
            return
    say(WARN, f"firewall: allow 7880/tcp, 7881/tcp, 7882/udp from {scope} (not automated here)")


# ── Docker ──────────────────────────────────────────────────────────────────

DOCKER_CANDIDATES = (
    r"C:\Program Files\Docker\Docker\resources\bin\docker.exe",
    "/Applications/Docker.app/Contents/Resources/bin/docker",
    "/usr/local/bin/docker",
    "/opt/homebrew/bin/docker",
    "/usr/bin/docker",
)


def docker_exe() -> str | None:
    """`docker` from PATH, or from where its installer puts it.

    A fresh Docker Desktop install is NOT on the PATH of the process that just
    installed it: the installer writes the machine PATH, and a running process
    keeps the environment it started with. So look the binary up by path too —
    cmd_run then adds its directory to PATH so the child processes (docker
    compose, livekit-local.py) find it as well.
    """
    found = shutil.which("docker")
    if found:
        # Docker Desktop ships a bash shim named `docker` (no extension) next to
        # docker.exe, and shutil.which can return the shim; CreateProcess then
        # fails with WinError 193 ("%1 is not a valid Win32 application"), which
        # made this installer report Docker as missing on a Windows machine
        # where the daemon was running. Prefer the .exe when the match has no
        # suffix.
        if os.name == "nt" and not pathlib.Path(found).suffix:
            with_exe = pathlib.Path(found).with_suffix(".exe")
            if with_exe.is_file():
                return str(with_exe)
        return found
    for candidate in DOCKER_CANDIDATES:
        if pathlib.Path(candidate).is_file():
            return candidate
    return None


def docker_compose_ok(runner: Runner) -> bool:
    exe = docker_exe()
    return exe is not None and runner.probe([exe, "compose", "version"]).returncode == 0


def docker_daemon_ok(runner: Runner) -> bool:
    exe = docker_exe()
    return exe is not None and runner.probe([exe, "info"], timeout=10).returncode == 0


def install_docker(runner: Runner) -> bool:
    key = os_key()
    if key == "linux":
        script = "curl -fsSL https://get.docker.com -o /tmp/get-docker.sh && sh /tmp/get-docker.sh"
        if runner.mutate(script, sudo=True) != 0:
            return False
        runner.mutate(["systemctl", "enable", "--now", "docker"], sudo=True)
        user = os.environ.get("USER") or os.environ.get("LOGNAME") or ""
        if user:
            runner.mutate(["usermod", "-aG", "docker", user], sudo=True)
            say(WARN, f"added {user} to the docker group — log out and back in (or run "
                      "'newgrp docker') if docker reports permission denied")
        return True
    if key == "macos":
        if not have("brew"):
            say(FAIL, "Homebrew is required to install Docker on macOS: https://brew.sh")
            return False
        if runner.mutate(["brew", "install", "--cask", "docker"]) != 0:
            return False
        runner.mutate(["open", "-a", "Docker"])
        return True
    if key == "windows":
        return runner.mutate(["winget", "install", "-e", "--id", "Docker.DockerDesktop",
                              "--accept-source-agreements",
                              "--accept-package-agreements"]) == 0
    say(FAIL, f"no Docker recipe for {key}")
    return False


def wait_for_docker(runner: Runner, seconds: int = 180) -> bool:
    if runner.dry_run or docker_daemon_ok(runner):
        return True
    say(WARN, "waiting for the Docker daemon (open Docker Desktop if that is how it starts) ...")
    for _ in range(max(1, seconds // 3)):
        time.sleep(3)
        if docker_daemon_ok(runner):
            return True
    return False


# ── docker/.env + the stack ─────────────────────────────────────────────────

def load_livekit_local():
    """The stack's own helper — its ensure_env() creates docker/.env with fresh keys."""
    path = SCRIPTS / "livekit-local.py"
    spec = importlib.util.spec_from_file_location("vt_livekit_local", path)
    if spec is None or spec.loader is None:
        return None
    module = importlib.util.module_from_spec(spec)
    # Register before exec: dataclasses (and other introspection) look the module
    # up in sys.modules, which importlib does not do for us.
    sys.modules.setdefault("vt_livekit_local", module)
    spec.loader.exec_module(module)
    return module


def read_env(path: pathlib.Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.is_file():
        return values
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, _, value = line.partition("=")
            values[key.strip()] = value.strip()
    return values


def set_env_value(path: pathlib.Path, key: str, value: str) -> None:
    lines = path.read_text(encoding="utf-8").splitlines() if path.is_file() else []
    for index, line in enumerate(lines):
        if line.startswith(f"{key}="):
            lines[index] = f"{key}={value}"
            break
    else:
        lines.append(f"{key}={value}")
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def prepare_env(runner: Runner, updates: dict[str, str]) -> bool:
    """Create docker/.env (fresh keys) when missing, then apply the path's values.

    False when the file could not be written, so the caller can print the
    by-hand instructions from the how-to instead of claiming it worked.
    """
    if not ENV_FILE.is_file():
        if runner.dry_run:
            cli_style.note(f"would create {ENV_FILE} "
                           "(livekit-local.py ensure_env: fresh API key pair)")
        else:
            module = load_livekit_local()
            if module is None:
                say(FAIL, f"could not load {SCRIPTS / 'livekit-local.py'}")
                return False
            try:
                module.ensure_env()
            except (OSError, SystemExit) as error:
                say(FAIL, f"could not create {ENV_FILE}: {error}")
                return False
    for key, value in updates.items():
        if runner.dry_run:
            cli_style.note(f"would set {key}={value} in {ENV_FILE}")
        else:
            try:
                set_env_value(ENV_FILE, key, value)
            except OSError as error:
                say(FAIL, f"could not write {key} to {ENV_FILE}: {error}")
                return False
    applied = ", ".join(f"{key}={value}" for key, value in updates.items())
    say(PASS, f"docker/.env configured: {applied}")
    return True


def docker_container_names(runner: Runner) -> list[str]:
    """Names of the containers Docker is running right now (empty on any error)."""
    result = runner.probe(["docker", "ps", "--format", "{{.Names}}"])
    if result.returncode != 0:
        return []
    return [line.strip() for line in result.out.splitlines() if line.strip()]


def stack_plan(names: list[str]) -> tuple[str, list[str]]:
    """`restart` when the stack is already up, `up` when it is not — plus the
    profiles it was started with.

    `restart` (livekit-local.py) is `up --force-recreate`, which is what makes a
    changed LIVEKIT_NODE_IP / LIVEKIT_BIND_ADDR reach the running server: the
    how-to's own by-hand route says "restart the server" for exactly that
    reason. And because both verbs pass `--remove-orphans`, naming only the
    default services would DELETE a running egress / mailpit / issuer container:
    someone who followed the how-to (`up --recording`) and then ran this wizard
    would lose recording. Re-apply whatever is running.
    """
    verb = "restart" if SERVER_CONTAINER in names else "up"
    return verb, [flag for flag, container in PROFILE_CONTAINERS if container in names]


def start_stack(runner: Runner, verb: str, profiles: list[str]) -> int:
    argv = [sys.executable, str(SCRIPTS / "livekit-local.py"), verb, *profiles]
    return runner.mutate(argv, timeout=600)


def manual_vpn_setup_lines(address: str, port: int) -> list[str]:
    """The how-to list, as steps, for when the script could not do it.

    Same four steps as the guide's list under "Already running a VPN on the
    server computer? Then install nothing." (docker/.env keys → restart the
    server → ws://<address>:7880 in the app, new invitations → the guest's phone
    on the same VPN), so a user who is sent here finds the same route on the page.
    """
    return [
        "do it by hand instead:",
        "  1. in docker/.env, set:",
        "        LIVEKIT_BIND_ADDR=0.0.0.0",
        f"        LIVEKIT_NODE_IP={address}",
        "  2. restart the server:  python3 scripts/livekit-local.py restart",
        f"  3. in VisualTalk: Settings -> Servers -> Add Server, URL ws://{address}:{port}",
        "     (paste the block printed here, or run: python3 scripts/livekit-local.py creds --copy)",
        "  4. create NEW invitations - links already sent keep the old address",
        "  the guest's phone must be on the same VPN, switched on before the invitation",
    ]


def print_manual_vpn_setup(address: str, port: int) -> None:
    print()
    lines = manual_vpn_setup_lines(address, port)
    if cli_style.styled():
        cli_style.title(lines[0].rstrip(":"))
        for line in lines[1:]:
            print(f"  {line}")
    else:
        for line in lines:
            print(f"  {line}")


def run_path_script(runner: Runner, script: str, *arguments: str) -> int:
    argv = [sys.executable, str(SCRIPTS / script), *arguments]
    if runner.dry_run:
        cli_style.echo(" ".join(argv), dry_run=True)
        return 0
    cli_style.echo(" ".join(argv))
    print()
    return subprocess.run(argv, text=True).returncode


# ── the VisualTalk desktop app ──────────────────────────────────────────────

@dataclasses.dataclass
class Asset:
    name: str
    url: str
    size: int
    digest: str


def repo_slug() -> str:
    res = subprocess.run(["git", "config", "--get", "remote.origin.url"],
                         capture_output=True, text=True, cwd=REPO_ROOT)
    url = (res.stdout or "").strip()
    if url:
        parts = url.replace(":", "/").rstrip("/").split("/")
        if len(parts) >= 2:
            return f"{parts[-2]}/{parts[-1].removesuffix('.git')}"
    return "pointer/visualtalk"


def latest_assets() -> list[Asset] | None:
    url = f"https://api.github.com/repos/{repo_slug()}/releases/latest"
    request = urllib.request.Request(url, headers={
        "Accept": "application/vnd.github+json",
        "User-Agent": "visualtalk-onprem-install",
    })
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            data = json.loads(response.read().decode())
    except (OSError, ValueError):
        return None
    return [Asset(str(a.get("name", "")), str(a.get("browser_download_url", "")),
                  int(a.get("size") or 0), str(a.get("digest") or ""))
            for a in data.get("assets", [])]


def pick_asset(assets: list[Asset]) -> Asset | None:
    def first(predicate):
        return next((asset for asset in assets if predicate(asset.name)), None)

    key = os_key()
    if key == "macos":
        wanted = "aarch64" if arch_key() == "arm64" else "x64"
        return first(lambda name: name.endswith(".dmg") and wanted in name)
    if key == "windows":
        return first(lambda name: name.endswith(".msi")) or first(
            lambda name: name.endswith("-setup.exe"))
    if key == "linux":
        if have("dpkg"):
            deb = first(lambda name: name.endswith(".deb"))
            if deb:
                return deb
        if have("rpm"):
            rpm = first(lambda name: name.endswith(".rpm"))
            if rpm:
                return rpm
        return first(lambda name: name.endswith(".AppImage"))
    return None


def app_installed(runner: Runner) -> bool:
    key = os_key()
    if key == "macos":
        return any(pathlib.Path(base, "VisualTalk.app").exists()
                   for base in ("/Applications", str(pathlib.Path.home() / "Applications")))
    if key == "windows":
        roots = [os.environ.get("PROGRAMFILES", r"C:\Program Files"),
                 os.environ.get("LOCALAPPDATA", "")]
        return any((pathlib.Path(root) / "VisualTalk").exists() for root in roots if root)
    return (have("visualtalk")
            or runner.probe(["dpkg", "-s", "visualtalk"]).returncode == 0
            or runner.probe(["rpm", "-q", "visualtalk"]).returncode == 0)


def sha256_of(path: pathlib.Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download_asset(asset: Asset, dest_dir: pathlib.Path) -> pathlib.Path | None:
    dest = dest_dir / asset.name
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.is_file() and asset.size and dest.stat().st_size == asset.size:
        cli_style.note(f"{asset.name} already in {dest_dir}")
        return dest
    cli_style.note(f"downloading {asset.name} ({asset.size / 1048576:.1f} MiB) ...")
    request = urllib.request.Request(asset.url,
                                     headers={"User-Agent": "visualtalk-onprem-install"})
    try:
        with urllib.request.urlopen(request, timeout=180) as response, dest.open("wb") as handle:
            shutil.copyfileobj(response, handle)
    except OSError as error:
        say(FAIL, f"download failed: {error}")
        return None
    if asset.digest.startswith("sha256:") and sha256_of(dest) != asset.digest.split(":", 1)[1]:
        say(FAIL, f"checksum mismatch for {asset.name} — delete {dest} and retry")
        return None
    return dest


def install_app_asset(runner: Runner, path: pathlib.Path) -> bool:
    key = os_key()
    if key == "macos":
        if runner.dry_run:
            cli_style.echo(f"hdiutil attach -nobrowse -readonly {path}", dry_run=True)
            cli_style.echo("ditto <volume>/VisualTalk.app /Applications/VisualTalk.app",
                           dry_run=True)
            cli_style.echo("hdiutil detach <volume>", dry_run=True)
            return True
        attach = runner.probe(["hdiutil", "attach", "-nobrowse", "-readonly", str(path)], timeout=120)
        match = re.search(r"(/Volumes/.+)$", attach.out, re.MULTILINE)
        if attach.returncode != 0 or not match:
            say(FAIL, f"could not mount {path.name}")
            return False
        volume = match.group(1).strip()
        code = runner.mutate(["ditto", f"{volume}/VisualTalk.app", "/Applications/VisualTalk.app"])
        runner.mutate(["hdiutil", "detach", volume])
        return code == 0
    if key == "linux":
        if path.name.endswith(".deb"):
            return runner.mutate(["apt-get", "install", "-y", str(path)], sudo=True) == 0
        if path.name.endswith(".rpm"):
            return runner.mutate(["rpm", "-i", str(path)], sudo=True) == 0
        target = pathlib.Path.home() / ".local" / "bin" / "visualtalk"
        if runner.dry_run:
            cli_style.note(f"would copy {path} -> {target} (chmod +x)")
            return True
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, target)
        os.chmod(target, 0o755)
        return True
    if key == "windows":
        if path.name.endswith(".msi"):
            return runner.mutate(["msiexec", "/i", str(path), "/qb"], timeout=600) == 0
        return runner.mutate([str(path), "/S"], timeout=600) == 0
    return False


def install_desktop_app(runner: Runner) -> bool:
    if app_installed(runner):
        say(PASS, "VisualTalk desktop app is already installed")
        return True
    if runner.dry_run:
        cli_style.note("would download the latest GitHub release asset for this OS "
                       "and install it")
        return True
    assets = latest_assets()
    if not assets:
        say(WARN, f"could not read the latest release — install the app by hand from {DOWNLOADS_PAGE}")
        return False
    asset = pick_asset(assets)
    if asset is None:
        say(WARN, f"no release asset matches {os_key()}/{arch_key()} — see {DOWNLOADS_PAGE}")
        return False
    downloads = pathlib.Path.home() / "Downloads"
    if not downloads.is_dir():
        downloads = pathlib.Path(tempfile.gettempdir())
    path = download_asset(asset, downloads)
    if path is None:
        return False
    say(PASS, f"{asset.name} downloaded to {downloads}")
    if not install_app_asset(runner, path):
        say(FAIL, f"could not install {asset.name} — run it by hand from {downloads}")
        return False
    say(PASS, "VisualTalk desktop app installed")
    return True


# ── the phone handout ───────────────────────────────────────────────────────

def tailscale_address_warning(address: str | None) -> str | None:
    """Tailscale's 100.64.0.0/10 is not RFC 1918 — the app will not call it local."""
    if not address:
        return None
    try:
        inside = ipaddress.ip_address(address) in ipaddress.ip_network(TAILSCALE_SUBNET)
    except ValueError:
        return None
    if not inside:
        return None
    return ("Tailscale hands out 100.64.0.0/10 addresses, which the app does NOT treat as a "
            "local network address (it warns only for RFC 1918). If a phone refuses the ws:// "
            "URL, use WireGuard (10.44.0.x) or Path A (wss://)")


def print_guest_qr(vpn: Vpn | None, out_dir: pathlib.Path, dry_run: bool) -> None:
    """Print the guest's WireGuard profile as a terminal QR when we can.

    The handout says "import your profile" and names a .conf file; a QR turns
    that into one scan from the phone. Only WireGuard has a profile to import
    (Tailscale is a sign-in), ansiutf8 art is only readable on a terminal, and
    without `qrencode` the handout's own command remains the path.
    """
    if vpn is None or vpn.name != "wireguard":
        return
    profile = out_dir / "wireguard" / "wg-client.conf"
    if dry_run:
        cli_style.note(f"would print the guest QR from {profile} (qrencode -t ansiutf8)")
        return
    if not profile.is_file():
        cli_style.note("no guest profile yet - create one with: "
                       "python3 scripts/onprem-wireguard.py add --name phone")
        return
    qrencode = shutil.which("qrencode")
    if qrencode is None:
        cli_style.note("qrencode is not installed - then: qrencode -t ansiutf8 < "
                       f"{profile}   (brew install qrencode / apt-get install -y qrencode)")
        return
    if not cli_style.styled():
        cli_style.note(f"guest QR skipped on a pipe - run: qrencode -t ansiutf8 < {profile}")
        return
    with open(profile, "rb") as handle:
        subprocess.run([qrencode, "-t", "ansiutf8"], stdin=handle, check=False)
    say(PASS, "scan the QR above with the WireGuard app (one profile = one phone)")


def phone_steps(vpn: Vpn | None, server_url: str, out_dir: pathlib.Path) -> list[str]:
    """The handout a guest needs. Numbered once, so extra VPN steps cannot collide."""
    if vpn is None:
        return ["Path A: nothing to install on the phone — the server is public (wss://)."]
    blocks: list[list[str]] = []
    if vpn.name == "tailscale":
        blocks.append([
            "Install Tailscale:",
            f"     iPhone/iPad : {TAILSCALE_IOS}",
            f"     Android     : {TAILSCALE_ANDROID}",
            "   Sign in with the same account as this PC, then switch the VPN ON.",
        ])
    elif vpn.name == "wireguard":
        blocks.append([
            "Install the WireGuard app:",
            f"     Android     : {WIREGUARD_ANDROID}",
            f"     iPhone/iPad : 'WireGuard' on the App Store ({WIREGUARD_INSTALLS})",
        ])
        blocks.append([
            f"Import YOUR profile: {out_dir / 'wireguard' / 'wg-client.conf'}",
            "     (send the file to the phone, or show its QR — "
            "python3 scripts/onprem-wireguard.py qr --name phone — then switch it ON.)",
            "     One profile = one device: a second guest needs "
            "'onprem-wireguard.py add --name guest-2'.",
        ])
    else:
        blocks.append([f"Switch the existing VPN tunnel ({vpn.name}) ON on the phone."])
    blocks.append([
        "Install VisualTalk:",
        f"     iPhone/iPad : {APP_STORE}",
        f"     Android     : {PLAY_STORE}  (closed test: an organizer invite is needed)",
    ])
    blocks.append([
        f"With the VPN ON, tap the invitation link (server: {server_url}).",
        "   Support sentence: \"Turn on the company VPN before tapping the invitation.\"",
    ])
    blocks.append([
        "Check on the server:  python3 scripts/livekit-local.py logs livekit",
        "   look for: starting RTC session  ->  participant active, connectionType: udp",
    ])
    lines = ["Do this on the phone BEFORE tapping the invitation:"]
    for number, block in enumerate(blocks, start=1):
        lines.append(f"  {number}. {block[0]}")
        lines.extend(f"  {line}" for line in block[1:])
    return lines


# ── the wizard ──────────────────────────────────────────────────────────────

def resolve_path(runner: Runner, args, out_dir: pathlib.Path) -> tuple[str, Vpn | None]:
    """Decide, and if the user agrees bring up the VPN.

    Returns ('B', vpn) when the tunnel is ready, ('A', None) to fall through to
    Path A, or ('RETRY', None) when the operator has to finish the tunnel and
    re-run — Windows: the WireGuard app owns activation, and docker/.env must
    not be pointed at a tunnel that is not up yet.
    """
    if args.vpn == "none":
        return "A", None
    prefer = args.vpn if args.vpn in ("tailscale", "wireguard") else None
    detected, notes = detect_vpn(runner, prefer=prefer)
    for note in notes:
        say(WARN, note)
    if detected and detected.connected and args.vpn in ("auto", detected.name):
        say(PASS, f"{detected.detail} — using Path B (scripts/onprem-path-b-vpn.py)")
        if detected.address:
            say(PASS, f"{detected.name} assigned this PC {detected.address} — LIVEKIT_NODE_IP will use it")
        return "B", detected

    if args.vpn in ("tailscale", "wireguard"):
        choice = args.vpn
    else:
        say(WARN, "no operational VPN tunnel found on this PC")
        if not confirm(runner, "Install and configure an open-source VPN for the phones?", True):
            return "A", None
        default_choice = default_vpn_choice(runner)
        if default_choice == "wireguard" and unattended(runner):
            say(WARN, "unattended run: defaulting to WireGuard — the only tunnel that installs and "
                      "comes up without an account or a browser sign-in")
        choice = choose(runner, "Which VPN?", [
            ("tailscale", "mesh VPN, no router setup, apps for iOS/Android (free personal tier)"),
            ("wireguard", "pure open-source tunnel — needs a public IP + one UDP port forward"),
        ], default_choice)

    vpn = ensure_vpn(runner, choice, args.endpoint, out_dir)
    if vpn is None:
        say(FAIL, f"could not bring up {choice}")
        return "A", None
    if not vpn.connected:
        say(WARN, vpn.detail)
        say(WARN, "bring the tunnel up, then re-run this command — nothing else was changed")
        return "RETRY", None
    say(PASS, f"{vpn.detail} — using Path B (scripts/onprem-path-b-vpn.py)")
    if vpn.address:
        say(PASS, f"{vpn.name} assigned this PC {vpn.address} — LIVEKIT_NODE_IP will use it")
    return "B", vpn


def print_summary(vpn: Vpn | None, address: str, server_url: str,
                  phone_lines: list[str]) -> None:
    values = read_env(ENV_FILE)
    key = values.get("LIVEKIT_API_KEY")
    # Styled: a boxed summary, then the credentials as PLAIN lines below it —
    # the block is payload (people select and paste it), never decoration.
    boxed = cli_style.panel("Ready", [
        cli_style.kv("LiveKit server", server_url),
        cli_style.kv("VisualTalk", "Settings -> Servers -> Add Server"),
    ])
    if not boxed:
        step("ready")
        say(PASS, f"LiveKit server: {server_url}")
    if key:
        # The same three-line block `livekit-local.py creds` prints, with the
        # VPN address as the URL: the app's server URL ends up inside every
        # invitation, so ws://localhost would mint links no phone can open.
        if boxed:
            cli_style.note("paste this block into any field of the Add a server dialog:",
                           indent=2)
            indent = 4
            print(f"{' ' * indent}LIVEKIT_URL={server_url}")
            print(f"{' ' * indent}LIVEKIT_API_KEY={key}")
            print(f"{' ' * indent}LIVEKIT_API_SECRET={values.get('LIVEKIT_API_SECRET', '')}")
            cli_style.note("the same block as: python3 scripts/livekit-local.py creds --copy",
                           indent=2)
        else:
            say(PASS, "VisualTalk -> Settings -> Servers -> Add Server; paste this block into any field:")
            print(f"      LIVEKIT_URL={server_url}")
            print(f"      LIVEKIT_API_KEY={key}")
            print(f"      LIVEKIT_API_SECRET={values.get('LIVEKIT_API_SECRET', '')}")
            print("      (the same block as: python3 scripts/livekit-local.py creds --copy)")
    else:
        say(WARN, "no docker/.env yet — the API key/secret appear after the first 'up'")
    warning = tailscale_address_warning(address)
    if warning:
        say(WARN, warning)
    if vpn:
        say(WARN, "the amber \"only guests on your local network\" notice is expected on a "
                  "private URL — the VPN is what makes that sentence true")
    if os_key() == "windows":
        scope = "10.44.0.0/24" if (vpn and vpn.name == "wireguard") else "100.64.0.0/10"
        if is_elevated():
            say(PASS, f"Windows firewall: inbound allow rules for {scope} are in place")
        else:
            say(WARN, "Windows: Docker Desktop's inbound rules ship disabled + Public-only, so a "
                      "phone is dropped at the host. In an elevated PowerShell:")
            for proto, ports in (("TCP", "7880,7881"), ("UDP", "7882")):
                print(f"      New-NetFirewallRule -DisplayName \"VisualTalk {ports}/{proto}\" "
                      f"-Direction Inbound -Action Allow -Protocol {proto} -LocalPort {ports} "
                      f"-RemoteAddress {scope} -Profile Any")
    print()
    print("PHONE — send this to every guest (no script can run on their phone):")
    for line in phone_lines:
        print(f"  {line}")



def cmd_run(args) -> int:
    runner = Runner(dry_run=args.dry_run, yes=args.yes)
    out_dir = pathlib.Path(args.out)
    cli_style.banner(
        "VisualTalk", "on-prem installer", version=app_version(),
        blurb=(
            "Preview — nothing will be changed (same as: run --dry-run --yes)."
            if runner.dry_run else
            "Sets up a LiveKit server on this computer so guests on mobile data "
            "can join: VPN (or WireGuard/Tailscale), Docker, the server, the "
            "desktop app and the phone handout. Nothing changes without being "
            "named — preview with: python3 scripts/onprem-install.py plan",
        ))

    step("1/6 this machine")
    say(PASS, f"{os_key()} / {arch_key()} / python {platform.python_version()}")

    step("2/6 VPN")
    mode, vpn = resolve_path(runner, args, out_dir)
    if mode == "RETRY":
        return 1
    if mode == "A":
        say(WARN, "continuing without a VPN — that is the Path A (publish) shape:")
        run_path_script(runner, "onprem-path-a-publish.py", "plan")
        print()
        print("Finish Path A with:")
        print("  python3 scripts/onprem-path-a-publish.py artifacts --host <your-hostname>")
        return 0

    # Network finishing: UPnP forward for WireGuard, then the firewall rules
    # (both only do anything when this machine can actually do it — admin).
    if vpn and vpn.name == "wireguard":
        ensure_upnp_wireguard_forward(runner)
    if args.no_firewall:
        say(WARN, "--no-firewall: firewall rules left as they are")
    else:
        apply_firewall(runner, vpn)

    step("3/6 Docker")
    if docker_compose_ok(runner):
        say(PASS, "docker and the compose plugin are present")
    else:
        say(WARN, "docker (or its compose plugin) is missing — installing it now")
        if not install_docker(runner):
            say(FAIL, "could not install Docker — see https://docs.docker.com/get-docker/, then re-run")
            return 1
    if not wait_for_docker(runner):
        say(FAIL, "the Docker daemon is not answering — start Docker Desktop (or "
                  "'sudo systemctl start docker') and re-run")
        return 1
    exe = docker_exe()
    if exe and shutil.which("docker") is None:
        # Just installed: the machine PATH is updated, this process's is not.
        os.environ["PATH"] = f"{pathlib.Path(exe).parent}{os.pathsep}{os.environ.get('PATH', '')}"
        say(WARN, f"docker lives at {exe} — added its directory to PATH for this run")

    step("4/6 stack (Path B — private URL)")
    address = args.address or (vpn.address if vpn else None)
    if not address:
        say(FAIL, "no VPN address to configure — pass --address <this PC's VPN address>")
        return 1
    verb, profiles = stack_plan(docker_container_names(runner))
    if not prepare_env(runner, {
        "LIVEKIT_BIND_ADDR": "0.0.0.0",
        "LIVEKIT_NODE_IP": address,
        "LIVEKIT_PORT": str(args.port),
    }):
        say(FAIL, "docker/.env could not be configured from here")
        print_manual_vpn_setup(address, args.port)
        return 1
    if verb == "restart":
        say(PASS, "the stack is already running — restarting it so the new address is used")
    if profiles:
        say(PASS, f"keeping the profiles the stack was started with: {' '.join(profiles)}")
    if start_stack(runner, verb, profiles) != 0:
        say(FAIL, "the stack did not start — see the docker output above")
        print_manual_vpn_setup(address, args.port)
        return 1
    server_url = f"ws://{address}:{args.port}"
    if run_path_script(runner, "onprem-path-b-vpn.py", "check", server_url) != 0 and not runner.dry_run:
        say(WARN, "the Path B check did not pass — fix what it names before inviting anyone")

    step("5/6 VisualTalk desktop app")
    if args.no_app:
        say(WARN, "--no-app: skipped")
    else:
        install_desktop_app(runner)

    step("6/6 phone")
    phone_lines = phone_steps(vpn, server_url, out_dir)
    print_summary(vpn, address, server_url, phone_lines)
    print_guest_qr(vpn, out_dir, runner.dry_run)
    if args.handout:
        path = pathlib.Path(args.handout)
        if runner.dry_run:
            cli_style.note(f"would write handout: {path}")
        else:
            path.write_text("\n".join(phone_lines) + "\n", encoding="utf-8")
            say(PASS, f"handout written to {path}")
    print()
    if runner.dry_run:
        print(cli_style.paint("DRY RUN: nothing was changed.", cli_style.BOLD, cli_style.YELLOW))
    else:
        print(cli_style.paint(
            "READY: start a meeting in VisualTalk (Settings -> Servers must hold the URL above).",
            cli_style.BOLD, cli_style.GREEN))
    return 0


def cmd_plan(args) -> int:
    args.dry_run = True
    args.yes = True
    if not cli_style.styled():
        print("PLAN — nothing will be changed (same as: run --dry-run --yes)\n")
    return cmd_run(args)


def cmd_app(args) -> int:
    """Install (or confirm) only the VisualTalk desktop app — no VPN, no Docker.

    The full `run` already installs the app as its last step; this is the same
    step on its own, for a machine whose server is already set up, and for the
    agent runbook (site/agent/visualtalk-agent.md), which needs the app on disk
    before it can write the server into the app's settings.
    """
    runner = Runner(dry_run=args.dry_run, yes=True)
    cli_style.banner(
        "VisualTalk", "desktop app only", version=app_version(),
        blurb=("Preview — nothing will be changed."
               if runner.dry_run else
               "Installs the latest VisualTalk desktop release for this OS. "
               "No VPN, no Docker, no server changes."))
    ok = install_desktop_app(runner)
    return 0 if ok else 1


def cmd_selftest(_args) -> int:
    """Offline checks of the installer's own logic — run this on the target OS."""
    failures: list[str] = []

    def check(name: str, condition: bool) -> None:
        print(f"  {'✓' if condition else '✗'} {name}")
        if not condition:
            failures.append(name)

    with tempfile.TemporaryDirectory() as tmp:
        env = pathlib.Path(tmp) / ".env"
        env.write_text("# comment\nLIVEKIT_NODE_IP=127.0.0.1\nLIVEKIT_PORT=7880\n", encoding="utf-8")
        set_env_value(env, "LIVEKIT_NODE_IP", "10.44.0.1")
        set_env_value(env, "LIVEKIT_BIND_ADDR", "0.0.0.0")
        text = env.read_text(encoding="utf-8")
        check("env: replace keeps the comments", "LIVEKIT_NODE_IP=10.44.0.1" in text
              and "# comment" in text and "127.0.0.1" not in text)
        check("env: append adds a new key", "LIVEKIT_BIND_ADDR=0.0.0.0" in text)
        check("env: read_env round-trips", read_env(env).get("LIVEKIT_PORT") == "7880")

    # ── the by-hand route the script falls back to, and what the stack gets ──
    check("stack: a running server is restarted, not started",
          stack_plan([SERVER_CONTAINER])[0] == "restart")
    check("stack: nothing running gets `up`", stack_plan([])[0] == "up")
    check("stack: profiles that are running are kept",
          stack_plan([SERVER_CONTAINER, "visualtalk-egress"])[1] == ["--recording"]
          and stack_plan([SERVER_CONTAINER, "visualtalk-egress",
                          "visualtalk-mailpit"])[1] == ["--recording", "--messaging"])

    class DockerRunner:
        """Only `docker ps` answers: one running stack with recording."""

        def probe(self, argv, **_kwargs):
            if argv[:2] == ["docker", "ps"]:
                return Result(0, "visualtalk-livekit\nvisualtalk-egress\n", "")
            return Result(1, "", "")

    check("docker: ps output decides restart and keeps the recording profile",
          stack_plan(docker_container_names(DockerRunner())) == ("restart", ["--recording"]))

    manual = "\n".join(manual_vpn_setup_lines("10.44.0.1", 7880))
    check("fallback: the by-hand route names both env keys, the restart and the app URL",
          "LIVEKIT_NODE_IP=10.44.0.1" in manual and "LIVEKIT_BIND_ADDR=0.0.0.0" in manual
          and "livekit-local.py restart" in manual and "ws://10.44.0.1:7880" in manual)

    local = load_livekit_local()
    answers = lambda _host: True
    check("creds: a loopback stack prints localhost",
          local is not None and local.creds_url_host({}) == "localhost"
          and local.creds_url_host({"LIVEKIT_NODE_IP": "127.0.0.1"},
                                   reachable=answers) == "localhost")
    check("creds: a published stack prints the advertised address it answers on",
          local is not None
          and local.creds_url_host({"LIVEKIT_BIND_ADDR": "0.0.0.0",
                                    "LIVEKIT_NODE_IP": "10.44.0.1"},
                                   reachable=answers) == "10.44.0.1"
          and local.creds_url_host({"LIVEKIT_BIND_ADDR": "0.0.0.0",
                                    "LIVEKIT_NODE_IP": "100.90.200.50"},
                                   reachable=answers) == "100.90.200.50")
    stale = io.StringIO()
    stale_host = None
    if local is not None:
        with contextlib.redirect_stderr(stale):
            stale_host = local.creds_url_host(
                {"LIVEKIT_BIND_ADDR": "0.0.0.0", "LIVEKIT_NODE_IP": "172.16.0.14"},
                reachable=lambda _host: False)
    check("creds: an address that does not answer falls back to localhost, with a warning",
          stale_host == "localhost" and "172.16.0.14" in stale.getvalue())

    # ── the terminal look: plain when piped, styled only on a terminal ──────
    check("style: a pipe / StringIO is not styled", cli_style.styled(io.StringIO()) is False)
    plain_buffer = io.StringIO()
    with contextlib.redirect_stdout(plain_buffer):
        cli_style.say("✓", "hello")
    check("style: plain say() is byte-identical to the old print",
          plain_buffer.getvalue() == "  ✓ hello\n")

    previous_override = cli_style._override
    coloured_buffer = io.StringIO()
    try:
        cli_style.enable()
        with contextlib.redirect_stdout(coloured_buffer):
            cli_style.say("✓", "hello")
    finally:
        cli_style._override = previous_override
    coloured = coloured_buffer.getvalue()
    check("style: a terminal gets ANSI, and strip_ansi() gives the plain text back",
          "\033[" in coloured and cli_style.strip_ansi(coloured) == "  ✓ hello\n")

    # long text wraps under its own gutter instead of running off the screen
    wrapped_lines = cli_style.wrap("a " * 60, 30)
    check("style: wrap() breaks at the limit", len(wrapped_lines) > 1
          and all(len(line) <= 30 for line in wrapped_lines))

    class AsciiStream(io.StringIO):
        encoding = "ascii"

    previous_override = cli_style._override
    try:
        cli_style.enable()
        ascii_marker = cli_style.marker("✓", stream=AsciiStream())
    finally:
        cli_style._override = previous_override
    check("style: a console that cannot encode ✓ gets the ASCII fallback",
          "[ok]" in cli_style.strip_ansi(ascii_marker))

    previous_no_color = os.environ.get("NO_COLOR")
    previous_override = cli_style._override
    try:
        os.environ["NO_COLOR"] = "1"
        cli_style._override = None
        no_color = cli_style.styled(sys.stdout)
    finally:
        cli_style._override = previous_override
        if previous_no_color is None:
            os.environ.pop("NO_COLOR", None)
        else:
            os.environ["NO_COLOR"] = previous_no_color
    check("style: NO_COLOR=1 turns styling off", no_color is False)

    check("style: the publisher line carries no legal-form suffix",
          "SASU" not in cli_style.PUBLISHER_LINE and "Miradata" in cli_style.PUBLISHER_LINE)
    site_index = REPO_ROOT / "site" / "index.html"
    if site_index.is_file():
        site_text = re.sub(r"<[^>]+>", "", site_index.read_text(encoding="utf-8"))
        check("style: the publisher line matches the site footer",
              cli_style.PUBLISHER_LINE in site_text)
    payload = "\n".join(phone_steps(Vpn("tailscale", "100.64.1.9", True, "selftest"),
                                    "ws://100.64.1.9:7880", pathlib.Path("out")))
    payload += "\n".join(manual_vpn_setup_lines("10.44.0.1", 7880))
    check("style: payloads (handout, by-hand steps) never carry escape codes",
          "\033" not in payload)

    assets = [
        Asset("visualtalk_3.4.3_aarch64.dmg", "u", 1, ""),
        Asset("visualtalk_3.4.3_x64.dmg", "u", 1, ""),
        Asset("visualtalk_3.4.3_x64_en-US.msi", "u", 1, ""),
        Asset("visualtalk_3.4.3_x64-setup.exe", "u", 1, ""),
        Asset("visualtalk_3.4.3_amd64.deb", "u", 1, ""),
        Asset("visualtalk-3.4.3-1.x86_64.rpm", "u", 1, ""),
        Asset("visualtalk_3.4.3_amd64.AppImage", "u", 1, ""),
    ]
    previous = os.environ.get("VT_ONPREM_PLATFORM")
    try:
        os.environ["VT_ONPREM_PLATFORM"] = "windows"
        picked = pick_asset(assets)
        check("asset: windows picks the .msi", picked is not None and picked.name.endswith(".msi"))
        os.environ["VT_ONPREM_PLATFORM"] = "linux"
        picked = pick_asset(assets)
        check("asset: linux picks a package",
              picked is not None and picked.name.endswith((".deb", ".rpm", ".AppImage")))
        os.environ["VT_ONPREM_PLATFORM"] = "macos"
        picked = pick_asset(assets)
        check("asset: macos picks a .dmg", picked is not None and picked.name.endswith(".dmg"))
    finally:
        if previous is None:
            os.environ.pop("VT_ONPREM_PLATFORM", None)
        else:
            os.environ["VT_ONPREM_PLATFORM"] = previous
    check("asset: the server zip is never picked",
          pick_asset([Asset("visualtalk-server-3.4.3.zip", "u", 1, "")]) is None)

    check("tailscale: 100.64/10 raises the warning",
          tailscale_address_warning("100.64.1.9") is not None)
    check("tailscale: RFC 1918 is quiet", tailscale_address_warning("10.44.0.1") is None)

    joined = "\n".join(phone_steps(Vpn("tailscale", "100.64.1.9", True, "selftest"),
                                   "ws://100.64.1.9:7880", pathlib.Path("out")))
    check("handout: VPN + app links present",
          "id1470499037" in joined and "id6821962299" in joined
          and "com.tailscale.ipn" in joined and "com.katebg.visualtalk" in joined)
    wireguard_lines = "\n".join(phone_steps(Vpn("wireguard", "10.44.0.1", True, "selftest"),
                                            "ws://10.44.0.1:7880", pathlib.Path("out")))
    check("handout: wireguard names the phone profile", "wg-client.conf" in wireguard_lines)

    class FakeRunner:
        """Only the tailscale probe answers — nothing is really executed."""

        def probe(self, argv, **_kwargs):
            if argv[0].endswith("tailscale"):
                return Result(0, json.dumps({"BackendState": "Running",
                                             "TailscaleIPs": ["100.64.0.9", "fd7a::1"]}), "")
            return Result(1, "", "")

    original_cli = tailscale_cli
    globals()["tailscale_cli"] = lambda: "/usr/bin/tailscale"
    try:
        detected, _ = detect_vpn(FakeRunner())
    finally:
        globals()["tailscale_cli"] = original_cli
    check("vpn: Tailscale Running is detected with its IPv4",
          detected is not None and detected.name == "tailscale"
          and detected.address == "100.64.0.9")

    numbers = [int(match.group(1)) for match in
               (re.match(r"  (\d+)\. ", line) for line in wireguard_lines.splitlines()) if match]
    check("handout: numbering is sequential (no two steps numbered 2)",
          numbers == list(range(1, len(numbers) + 1)) and len(numbers) >= 4)

    # ── the WireGuard-only path: preference, no key clobber, peer store ──────
    class BothRunner:
        """Tailscale Running AND a WireGuard interface on 10.44.0.1; records mutations."""

        dry_run = False

        def __init__(self):
            self.mutated: list = []

        def probe(self, argv, **_kwargs):
            joined = " ".join(argv)
            if argv[0].endswith("tailscale"):
                return Result(0, json.dumps({"BackendState": "Running",
                                             "TailscaleIPs": ["100.64.0.9"]}), "")
            if argv[0].endswith("wg") and "show interfaces" in joined:
                return Result(0, "wg0\n", "")
            if argv[0] == "ifconfig" and argv[-1] == "wg0":
                return Result(0, "\tinet 10.44.0.1 netmask 0xffffff00\n", "")
            return Result(1, "", "")

        def mutate(self, argv, **_kwargs):
            self.mutated.append(argv)
            return 0

    class FreshRunner:
        """No tunnel yet: wg answers genkey/pubkey, and the interface appears after `up`."""

        dry_run = False

        def __init__(self, prefix: str):
            self.prefix = prefix
            self.mutated: list = []

        def probe(self, argv, **_kwargs):
            joined = " ".join(argv)
            if argv[0].endswith("wg") and "genkey" in argv:
                return Result(0, "PRIVATEKEY\n", "")
            if argv[0].endswith("wg") and "pubkey" in argv:
                return Result(0, "PUBLICKEY\n", "")
            if argv[0].endswith("wg") and "show interfaces" in joined:
                return Result(0, "wg0\n" if self.mutated else "", "")
            if argv[0] == "ifconfig" and argv[-1] == "wg0" and self.mutated:
                return Result(0, "\tinet 10.44.0.1 netmask 0xffffff00\n", "")
            if argv[0] == "brew" and "--prefix" in argv:
                return Result(0, self.prefix + "\n", "")
            return Result(1, "", "")

        def mutate(self, argv, **_kwargs):
            self.mutated.append(argv)
            return 0

    previous_platform = os.environ.get("VT_ONPREM_PLATFORM")
    os.environ["VT_ONPREM_PLATFORM"] = "macos"
    original_which = shutil.which
    try:
        shutil.which = lambda name, *_a, **_k: ("/usr/bin/wg" if name == "wg"
                                                else original_which(name))
        globals()["tailscale_cli"] = lambda: "/usr/bin/tailscale"
        auto_vpn, _ = detect_vpn(BothRunner())
        wg_vpn, _ = detect_vpn(BothRunner(), prefer="wireguard")
        check("vpn: --vpn auto keeps Tailscale first",
              auto_vpn is not None and auto_vpn.name == "tailscale")
        check("vpn: --vpn wireguard resolves to the WireGuard tunnel, not Tailscale",
              wg_vpn is not None and wg_vpn.name == "wireguard"
              and wg_vpn.address == "10.44.0.1")

        with tempfile.TemporaryDirectory() as tmp:
            runner = BothRunner()
            out_dir = pathlib.Path(tmp) / "out"
            with contextlib.redirect_stdout(io.StringIO()):
                reused = configure_wireguard(runner, "203.0.113.5", out_dir)
            check("wireguard: an existing tunnel is reused — no key regeneration, no writes",
                  reused is not None and reused.connected and reused.name == "wireguard"
                  and reused.address == "10.44.0.1" and runner.mutated == []
                  and not out_dir.exists())

        with tempfile.TemporaryDirectory() as tmp:
            runner = FreshRunner(tmp)
            out_dir = pathlib.Path(tmp) / "out"
            with contextlib.redirect_stdout(io.StringIO()):
                first = configure_wireguard(runner, "203.0.113.5", out_dir)
            module = load_wireguard_module()
            store = module.load_store(out_dir)
            server_conf = pathlib.Path(tmp) / "etc" / "wireguard" / "wg0.conf"
            client_conf = out_dir / "wireguard" / "wg-client.conf"
            check("wireguard: the first run records the peer store and writes both profiles",
                  first is not None and first.connected
                  and [peer["name"] for peer in store.peers] == ["phone"]
                  and store.peers[0]["address"] == "10.44.0.2"
                  and store.endpoint == "203.0.113.5"
                  and server_conf.is_file()
                  and "AllowedIPs = 10.44.0.2/32" in server_conf.read_text(encoding="utf-8")
                  and client_conf.is_file()
                  and "Endpoint = 203.0.113.5:51820" in client_conf.read_text(encoding="utf-8"))
            check("wireguard: the store holds public keys only, never the private key",
                  "PRIVATEKEY" not in module.store_path(out_dir).read_text(encoding="utf-8"))
    finally:
        shutil.which = original_which
        globals()["tailscale_cli"] = original_cli
        if previous_platform is None:
            os.environ.pop("VT_ONPREM_PLATFORM", None)
        else:
            os.environ["VT_ONPREM_PLATFORM"] = previous_platform

    # ── automatic address detection + unattended defaults ────────────────
    check("ip: 8.8.8.8 is public", classify_ipv4("8.8.8.8") == "public")
    check("ip: 192.168.1.20 is private", classify_ipv4("192.168.1.20") == "private")
    check("ip: 100.72.180.126 is CGNAT", classify_ipv4("100.72.180.126") == "cgnat")
    check("ip: 127.0.0.1 is loopback", classify_ipv4("127.0.0.1") == "loopback")
    check("ip: junk is invalid", classify_ipv4("not-an-ip") == "invalid")

    transaction = b"0123456789ab"
    mapped = ipaddress.IPv4Address("8.8.8.8")
    attribute = struct.pack("!HH", 0x0020, 8) + struct.pack(
        "!BBHI", 0, 0x01, 51820 ^ (STUN_MAGIC_COOKIE >> 16), int(mapped) ^ STUN_MAGIC_COOKIE)
    packet = struct.pack("!HHI", 0x0101, len(attribute), STUN_MAGIC_COOKIE) + transaction + attribute
    check("stun: XOR-MAPPED-ADDRESS is decoded",
          parse_stun_mapped_ipv4(packet, transaction) == "8.8.8.8")
    check("stun: a foreign transaction id is ignored",
          parse_stun_mapped_ipv4(packet, b"xxxxxxxxxxxx") is None)
    check("stun: a truncated packet is refused", parse_stun_mapped_ipv4(b"\x01\x01\x00") is None)

    class IdleRunner:
        """No command runs; used for the pure/patched checks below."""
        dry_run = True

        def __init__(self):
            self.mutated: list = []

        def probe(self, argv, **_kwargs):
            return Result(1, "", "")

        def mutate(self, argv, **_kwargs):
            self.mutated.append(argv)
            return 0

    check("unattended: --yes defaults to WireGuard (no browser sign-in)",
          default_vpn_choice(Runner(yes=True)) == "wireguard")

    original_detect = globals()["detect_public_ip"]
    try:
        globals()["detect_public_ip"] = lambda: ("100.72.180.126", "selftest")
        with contextlib.redirect_stdout(io.StringIO()):
            refused_cgnat = resolve_wireguard_endpoint(IdleRunner(), None)
        globals()["detect_public_ip"] = lambda: (None, "")
        with contextlib.redirect_stdout(io.StringIO()):
            refused_unknown = resolve_wireguard_endpoint(IdleRunner(), None)
        globals()["detect_public_ip"] = lambda: ("8.8.8.8", "selftest")
        with contextlib.redirect_stdout(io.StringIO()):
            detected = resolve_wireguard_endpoint(IdleRunner(), None)
    finally:
        globals()["detect_public_ip"] = original_detect
    check("endpoint: CGNAT address refused", refused_cgnat is None)
    check("endpoint: no detection refused", refused_unknown is None)
    check("endpoint: public address auto-detected", detected == "8.8.8.8")

    with contextlib.redirect_stdout(io.StringIO()):
        explicit = resolve_wireguard_endpoint(IdleRunner(), "vpn.example.com")
    check("endpoint: explicit --endpoint wins", explicit == "vpn.example.com")

    # no detector answer -> no WireGuard profile is written at all
    original_which2 = shutil.which
    previous_platform2 = os.environ.get("VT_ONPREM_PLATFORM")
    os.environ["VT_ONPREM_PLATFORM"] = "macos"
    shutil.which = lambda name, *_a, **_k: ("/usr/bin/wg" if name == "wg" else original_which2(name))
    try:
        with tempfile.TemporaryDirectory() as tmp:
            runner = FreshRunner(tmp)
            out_dir = pathlib.Path(tmp) / "out"
            globals()["detect_public_ip"] = lambda: (None, "")
            try:
                with contextlib.redirect_stdout(io.StringIO()):
                    blocked = configure_wireguard(runner, None, out_dir)
            finally:
                globals()["detect_public_ip"] = original_detect
            check("wireguard: no detectable public IP -> nothing written",
                  blocked is None and not out_dir.exists() and runner.mutated == [])
    finally:
        shutil.which = original_which2
        globals()["detect_public_ip"] = original_detect
        if previous_platform2 is None:
            os.environ.pop("VT_ONPREM_PLATFORM", None)
        else:
            os.environ["VT_ONPREM_PLATFORM"] = previous_platform2

    # firewall automation: an elevated Windows run adds the scoped allow rules
    original_elevated = globals()["is_elevated"]
    previous_platform3 = os.environ.get("VT_ONPREM_PLATFORM")
    os.environ["VT_ONPREM_PLATFORM"] = "windows"
    globals()["is_elevated"] = lambda: True
    firewall_runner = IdleRunner()
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            apply_firewall(firewall_runner, Vpn("wireguard", "10.44.0.1", True, "selftest"))
    finally:
        globals()["is_elevated"] = original_elevated
        if previous_platform3 is None:
            os.environ.pop("VT_ONPREM_PLATFORM", None)
        else:
            os.environ["VT_ONPREM_PLATFORM"] = previous_platform3
    joined_firewall = " ".join(" ".join(argv) for argv in firewall_runner.mutated)
    check("firewall: elevated Windows adds both New-NetFirewallRule commands",
          len(firewall_runner.mutated) == 2
          and "New-NetFirewallRule" in joined_firewall
          and "10.44.0.0/24" in joined_firewall
          and "7882" in joined_firewall)
    check("firewall: scope is the tunnel's own subnet",
          firewall_scope(Vpn("tailscale", "100.64.1.9", True, "t")) == "100.64.0.0/10"
          and firewall_scope(Vpn("wireguard", "10.44.0.1", True, "w")) == "10.44.0.0/24")

    print()
    if failures:
        print(f"SELFTEST FAILED: {len(failures)} check(s): {', '.join(failures)}")
        return 1
    print("SELFTEST OK")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Install the VisualTalk on-prem stack on this PC and get remote phones connected.",
        epilog=(
            "examples:\n"
            "  python3 scripts/onprem-install.py plan        what would happen here, nothing changed\n"
            "  python3 scripts/onprem-install.py run         do it (interactive)\n"
            "  python3 scripts/onprem-install.py run --yes   unattended (administrator): WireGuard,\n"
            "                                                public IP + VPN IP detected\n"
            "  python3 scripts/onprem-install.py selftest    offline checks, safe on any machine\n"
            "\n"
            "--no-color (or NO_COLOR=1) prints the plain text a pipe or a log gets.\n"
            "\n"
            + cli_style.PUBLISHER_LINE + " · " + cli_style.SUPPORT_EMAIL + "\n"
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--yes", action="store_true",
                        help="take the default answer to every question; unattended with no VPN "
                             "running, that default is WireGuard (Tailscale needs a browser sign-in)")
    common.add_argument("--dry-run", action="store_true",
                        help="print every command instead of running it")
    common.add_argument("--vpn", choices=("auto", "tailscale", "wireguard", "none"), default="auto",
                        help="auto = use an operational tunnel; tailscale|wireguard = install one; "
                             "none = Path A (publish)")
    common.add_argument("--address", default=None,
                        help="this PC's VPN address (default: detected from the running tunnel)")
    common.add_argument("--endpoint", default=None,
                        help="WireGuard only: the public IP/host phones dial "
                             "(default: detected — router UPnP, then STUN, then HTTPS echo)")
    common.add_argument("--no-firewall", action="store_true",
                        help="do not add the inbound firewall allow rules for the tunnel subnet")
    common.add_argument("--port", type=int, default=LIVEKIT_PORT,
                        help=f"LiveKit signalling port (default {LIVEKIT_PORT})")
    common.add_argument("--out", default=str(REPO_ROOT / "onprem-artifacts"),
                        help="directory for generated files (default ./onprem-artifacts)")
    common.add_argument("--handout", default=None,
                        help="also write the phone instructions to this file")
    common.add_argument("--no-app", action="store_true",
                        help="do not install the VisualTalk desktop app")

    sub = parser.add_subparsers(dest="command")
    sub.add_parser("plan", parents=[common], help="print what would happen on this machine (no changes)")
    sub.add_parser("run", parents=[common], help="do it")
    sub.add_parser("selftest", help="offline checks of the installer's own logic (safe to run anywhere)")
    app_p = sub.add_parser(
        "app", help="install or update only the VisualTalk desktop app (no VPN, no Docker)")
    app_p.add_argument("--dry-run", action="store_true",
                       help="print what would happen, change nothing")
    return parser


def main() -> int:
    cli_style.honor_argv()
    parser = build_parser()
    args = parser.parse_args()
    if args.command == "plan":
        code = cmd_plan(args)
    elif args.command == "run":
        code = cmd_run(args)
    elif args.command == "selftest":
        return cmd_selftest(args)
    elif args.command == "app":
        code = cmd_app(args)
    else:
        parser.print_help()
        return 2
    cli_style.footer()
    return code


if __name__ == "__main__":
    sys.exit(main())
