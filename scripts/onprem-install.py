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
  1. a VPN tunnel is operational on this PC  -> Path B: use
     scripts/onprem-path-b-vpn.py (private URL, nothing published)
  2. no VPN, the user agrees                 -> install and configure Tailscale
     (default) or WireGuard, then Path B
  3. no VPN, the user declines               -> print the Path A (publish)
     plan from scripts/onprem-path-a-publish.py and stop: publishing is DNS +
     Caddy + port forwards + TURN, not a yes/no the script can carry alone
  4. then, for the chosen path               -> Docker (install if missing),
     docker/.env written for the path, stack started via
     scripts/livekit-local.py, verified with the path script, desktop app
     installed from the latest GitHub release, phone handout printed

Usage
-----
    python3 scripts/onprem-install.py plan                  # what would happen here
    python3 scripts/onprem-install.py run                   # interactive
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
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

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
WG_SERVER_ADDR = "10.44.0.1"
WG_CLIENT_ADDR = "10.44.0.2"
WG_SUBNET = "10.44.0.0/24"
WG_NETWORK = ipaddress.ip_network(WG_SUBNET)
TAILSCALE_SUBNET = "100.64.0.0/10"

DOWNLOADS_PAGE = "https://visualtalk.app/downloads/"
APP_STORE = "https://apps.apple.com/app/id6821962299"
PLAY_STORE = "https://play.google.com/store/apps/details?id=com.katebg.visualtalk"
TAILSCALE_IOS = "https://apps.apple.com/app/tailscale/id1470499037"
TAILSCALE_ANDROID = "https://play.google.com/store/apps/details?id=com.tailscale.ipn"
WIREGUARD_ANDROID = "https://play.google.com/store/apps/details?id=com.wireguard.android"
WIREGUARD_INSTALLS = "https://www.wireguard.com/install/"

PASS, WARN, FAIL = "✓", "▲", "✗"


def say(marker: str, text: str) -> None:
    print(f"  {marker} {text}")


def step(title: str) -> None:
    print(f"\n== {title}")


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
        shown = ("sudo " if sudo else "") + (argv if isinstance(argv, str) else " ".join(argv))
        if self.dry_run:
            print(f"    would run: {shown}")
            return 0
        print(f"    $ {shown}")
        command: list[str] = ["sh", "-c", argv] if isinstance(argv, str) else list(argv)
        if sudo:
            command = ["sudo"] + command
        try:
            return subprocess.run(command, text=True, timeout=timeout).returncode
        except subprocess.TimeoutExpired:
            print(f"    (timed out after {timeout:.0f}s)")
            return 124


def confirm(runner: Runner, question: str, default: bool = True) -> bool:
    if runner.yes:
        print(f"  ? {question} -> {'yes' if default else 'no'} (--yes)")
        return default
    if not sys.stdin or not sys.stdin.isatty():
        print(f"  ? {question} -> {'yes' if default else 'no'} (no terminal, taking the default)")
        return default
    suffix = "[Y/n]" if default else "[y/N]"
    while True:
        answer = input(f"  ? {question} {suffix} ").strip().lower()
        if not answer:
            return default
        if answer in ("y", "yes"):
            return True
        if answer in ("n", "no"):
            return False


def choose(runner: Runner, question: str, options: list[tuple[str, str]], default: str) -> str:
    print(f"  ? {question}")
    for index, (key, description) in enumerate(options, start=1):
        marker = "*" if key == default else " "
        print(f"    {marker} {index}. {key:<10} {description}")
    if runner.yes or not sys.stdin or not sys.stdin.isatty():
        print(f"    -> {default} (default)")
        return default
    keys = [key for key, _ in options]
    while True:
        answer = input("    choose a number or name (Enter = default) ").strip().lower()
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
    wg = shutil.which("wg")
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
            return Vpn("tailscale", address, True,
                       f"Tailscale is connected ({address or 'no IPv4 address'})"), notes
        notes.append(f"Tailscale is installed but not connected (state: {state or 'unknown'})")
    return None, notes


def _probe_wireguard(runner: Runner) -> tuple[Vpn | None, list[str]]:
    notes: list[str] = []
    if shutil.which("wg"):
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
        print(f"    would write: {path}")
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


def public_ip(runner: Runner) -> str | None:
    """Best-effort WAN address for a WireGuard endpoint; None when offline."""
    try:
        with urllib.request.urlopen("https://api.ipify.org", timeout=8) as response:
            text = response.read().decode().strip()
    except (OSError, ValueError):
        return None
    return text if re.fullmatch(r"\d{1,3}(?:\.\d{1,3}){3}", text) else None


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
    endpoint_host = endpoint or public_ip(runner) or "<this-PC-public-IP>"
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
        print(f"    would write: {module.store_path(out_dir)} (peer {module.FIRST_PEER_NAME})")
    else:
        module.save_store(store)

    if key in ("linux", "macos"):
        runner.mutate(["wg-quick", "up", "wg0"], sudo=True)
        if key == "linux":
            runner.mutate(["systemctl", "enable", "wg-quick@wg0"], sudo=True)
        if not runner.dry_run and wireguard_interface(runner) is None:
            say(FAIL, "wg-quick up wg0 did not bring the interface up — see the output above")
            return Vpn("wireguard", WG_SERVER_ADDR, False, "wg0 is not up")
        say(WARN, f"Router: forward {WG_PORT}/udp to this PC (WireGuard has no NAT traversal) "
                  f"so phones can reach {endpoint_host}:{WG_PORT}.")
        say(PASS, f"WireGuard server address {WG_SERVER_ADDR}; phone profile: "
                  f"{out_dir / 'wireguard' / 'wg-client.conf'}")
        say(PASS, "extra guests: python3 scripts/onprem-wireguard.py add --name guest-2")
        return Vpn("wireguard", WG_SERVER_ADDR, True, f"WireGuard tunnel wg0 at {WG_SERVER_ADDR}")

    say(WARN, "Windows: open the WireGuard app, Add tunnel, import "
              f"{server_conf_path}, then activate it. The wizard stops there on purpose: "
              "docker/.env must not point at a tunnel that is not up yet.")
    if runner.dry_run:
        return Vpn("wireguard", WG_SERVER_ADDR, True, "WireGuard would be configured (dry run)")
    return Vpn("wireguard", WG_SERVER_ADDR, False,
               "WireGuard config written — activate the tunnel in the WireGuard app, then re-run")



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
        if shutil.which("wg") is None:
            say(WARN, "WireGuard tools are not installed — installing them now.")
            if not install_wireguard_tools(runner):
                return None
        existing, _ = detect_vpn(runner, prefer="wireguard")
        if existing and existing.name == "wireguard" and existing.connected:
            say(PASS, f"{existing.detail} — reusing it")
            return existing
        return configure_wireguard(runner, endpoint, out_dir)

    return None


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


def prepare_env(runner: Runner, updates: dict[str, str]) -> None:
    """Create docker/.env (fresh keys) when missing, then apply the path's values."""
    if not ENV_FILE.is_file():
        if runner.dry_run:
            print(f"    would create {ENV_FILE} (livekit-local.py ensure_env: fresh API key pair)")
        else:
            module = load_livekit_local()
            if module is None:
                say(FAIL, f"could not load {SCRIPTS / 'livekit-local.py'}")
                return
            module.ensure_env()
    for key, value in updates.items():
        if runner.dry_run:
            print(f"    would set {key}={value} in {ENV_FILE}")
        else:
            set_env_value(ENV_FILE, key, value)
    applied = ", ".join(f"{key}={value}" for key, value in updates.items())
    say(PASS, f"docker/.env configured: {applied}")


def start_stack(runner: Runner) -> int:
    return runner.mutate([sys.executable, str(SCRIPTS / "livekit-local.py"), "up"], timeout=600)


def run_path_script(runner: Runner, script: str, *arguments: str) -> int:
    argv = [sys.executable, str(SCRIPTS / script), *arguments]
    if runner.dry_run:
        print(f"    would run: {' '.join(argv)}")
        return 0
    print(f"    $ {' '.join(argv)}")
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
        print(f"    {asset.name} already in {dest_dir}")
        return dest
    print(f"    downloading {asset.name} ({asset.size / 1048576:.1f} MiB) ...")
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
            print(f"    would run: hdiutil attach -nobrowse -readonly {path}")
            print("    would run: ditto <volume>/VisualTalk.app /Applications/VisualTalk.app")
            print("    would run: hdiutil detach <volume>")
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
            print(f"    would copy {path} -> {target} (chmod +x)")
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
        print("    would download the latest GitHub release asset for this OS and install it")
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
        return "B", detected

    if args.vpn in ("tailscale", "wireguard"):
        choice = args.vpn
    else:
        say(WARN, "no operational VPN tunnel found on this PC")
        if not confirm(runner, "Install and configure an open-source VPN for the phones?", True):
            return "A", None
        choice = choose(runner, "Which VPN?", [
            ("tailscale", "mesh VPN, no router setup, apps for iOS/Android (free personal tier)"),
            ("wireguard", "pure open-source tunnel — needs a public IP + one UDP port forward"),
        ], "tailscale")

    vpn = ensure_vpn(runner, choice, args.endpoint, out_dir)
    if vpn is None:
        say(FAIL, f"could not bring up {choice}")
        return "A", None
    if not vpn.connected:
        say(WARN, vpn.detail)
        say(WARN, "bring the tunnel up, then re-run this command — nothing else was changed")
        return "RETRY", None
    say(PASS, f"{vpn.detail} — using Path B (scripts/onprem-path-b-vpn.py)")
    return "B", vpn


def print_summary(vpn: Vpn | None, address: str, server_url: str,
                  phone_lines: list[str]) -> None:
    values = read_env(ENV_FILE)
    step("ready")
    say(PASS, f"LiveKit server: {server_url}")
    if values.get("LIVEKIT_API_KEY"):
        say(PASS, f"Settings -> LiveKit: URL {server_url}")
        print(f"      API key    : {values.get('LIVEKIT_API_KEY')}")
        print(f"      API secret : {values.get('LIVEKIT_API_SECRET', '')}")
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
    prepare_env(runner, {
        "LIVEKIT_BIND_ADDR": "0.0.0.0",
        "LIVEKIT_NODE_IP": address,
        "LIVEKIT_PORT": str(args.port),
    })
    if start_stack(runner) != 0:
        say(FAIL, "the stack did not start — see the docker output above")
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
    if args.handout:
        path = pathlib.Path(args.handout)
        if runner.dry_run:
            print(f"    would write handout: {path}")
        else:
            path.write_text("\n".join(phone_lines) + "\n", encoding="utf-8")
            say(PASS, f"handout written to {path}")
    print()
    if runner.dry_run:
        print("DRY RUN: nothing was changed.")
    else:
        print("READY: start a meeting in VisualTalk (Settings -> LiveKit must match the URL above).")
    return 0


def cmd_plan(args) -> int:
    args.dry_run = True
    args.yes = True
    print("PLAN — nothing will be changed (same as: run --dry-run --yes)\n")
    return cmd_run(args)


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

    print()
    if failures:
        print(f"SELFTEST FAILED: {len(failures)} check(s): {', '.join(failures)}")
        return 1
    print("SELFTEST OK")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Install the VisualTalk on-prem stack on this PC and get remote phones connected.",
    )
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--yes", action="store_true",
                        help="take the default answer to every question")
    common.add_argument("--dry-run", action="store_true",
                        help="print every command instead of running it")
    common.add_argument("--vpn", choices=("auto", "tailscale", "wireguard", "none"), default="auto",
                        help="auto = use an operational tunnel; tailscale|wireguard = install one; "
                             "none = Path A (publish)")
    common.add_argument("--address", default=None,
                        help="this PC's VPN address (default: detected once the tunnel is up)")
    common.add_argument("--endpoint", default=None,
                        help="WireGuard only: the public IP/host phones dial (default: detected)")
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
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    if args.command == "plan":
        return cmd_plan(args)
    if args.command == "run":
        return cmd_run(args)
    if args.command == "selftest":
        return cmd_selftest(args)
    parser.print_help()
    return 2


if __name__ == "__main__":
    sys.exit(main())
