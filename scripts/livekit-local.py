#!/usr/bin/env python3
"""
livekit-local.py — Python management script for VisualTalk's self-hosted LiveKit stack.

Usage:
    python3 scripts/livekit-local.py up [--recording] [--messaging] [--issuer] [--host]
    python3 scripts/livekit-local.py restart [--recording] [--messaging] [--issuer] [--host]
    python3 scripts/livekit-local.py smoke [--recording]            (alias: test)
    python3 scripts/livekit-local.py down
    python3 scripts/livekit-local.py status
    python3 scripts/livekit-local.py logs [-f] [service]
    python3 scripts/livekit-local.py creds [--copy] [-m] [-i]

    -r/--recording   also start the egress container (server-side recording)
    -m/--messaging   also start the local mailpit SMTP sink (invitation emails)
    -i/--issuer      also start the guest token issuer (shareable invite links)
    --host           host networking: Linux only (inert on macOS, wrong namespace on Windows)

`creds --copy` (`-c`) prints the LIVEKIT_URL / API_KEY / API_SECRET block exactly as
`creds` does and additionally puts the same three lines on the clipboard: paste them
into any field of VisualTalk's Settings -> Servers -> Add Server dialog and it fills
the URL, API key and API secret in one go. It needs a clipboard helper (pbcopy on
macOS, clip on Windows, wl-copy / xclip / xsel on Linux); without one it prints a
warning and the three lines stay on screen to copy by hand. `creds -m` prints the
Settings -> Invitations values for the mail sink; `creds -i` prints the guest token
issuer URL (Settings -> Servers -> Guest token issuer URL).
"""

import sys
import os
import argparse
import subprocess
import secrets
import string
import time
import json
import re
import shutil
import socket

# Python 3.9+ only. Standard library only, so there is nothing to `pip install`
# and no virtual environment is needed; but an older interpreter would fail
# with a traceback (`subprocess.run(..., text=True)`, `str.removesuffix`)
# instead of this sentence. Message is ASCII on purpose: it runs before any
# console-encoding fix, and Windows consoles default to cp1252.
if sys.version_info < (3, 9):
    sys.exit(
        f"livekit-local.py needs Python 3.9 or later - you are running "
        f"{sys.version_info[0]}.{sys.version_info[1]}.{sys.version_info[2]}. "
        "Install Python 3 from https://www.python.org/downloads/ and run the "
        "command again (on Windows type `python`, not `python3`: that one is "
        "a Microsoft Store shortcut and answers \"Python was not found\"). "
        "Nothing to install with pip and no virtual environment is needed: "
        "this script uses only the standard library."
    )

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCKER_DIR = os.path.join(REPO_ROOT, "docker")
ENV_FILE = os.path.join(DOCKER_DIR, ".env")
ENV_EXAMPLE = os.path.join(DOCKER_DIR, ".env.example")
RECORDINGS_DIR = os.path.join(DOCKER_DIR, "recordings")
SERVER_CONTAINER = "visualtalk-livekit"
EGRESS_CONTAINER = "visualtalk-egress"
# Local SMTP sink (mailpit) for VisualTalk's invitation emails - opt-in via the
# "messaging" compose profile. Its STARTTLS certificate lives here, git-ignored.
MAILPIT_CONTAINER = "visualtalk-mailpit"
MAILPIT_DIR = os.path.join(DOCKER_DIR, "mailpit")
MAILPIT_CERT = os.path.join(MAILPIT_DIR, "localhost.crt")
MAILPIT_KEY = os.path.join(MAILPIT_DIR, "localhost.key")
# Guest token issuer (ADR 0006): one shared invite link, one identity per guest.
ISSUER_CONTAINER = "visualtalk-guest-token-issuer"
# How the docs and these messages tell the user to invoke us.
SELF = "python3 scripts/livekit-local.py"

# The shared terminal look (scripts/cli_style.py). Optional on purpose: the
# self-hosted zip ships both files, but a lone copy of this script must still
# run — it simply keeps the plain `[livekit]` lines it always printed.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    import cli_style as STYLE
except ImportError:  # pragma: no cover - only when copied out of the repo/zip
    STYLE = None


def app_version():
    """The app version from package.json when it sits next to us (else None)."""
    if STYLE is None:
        return None
    try:
        with open(os.path.join(REPO_ROOT, "package.json"), "r") as handle:
            return json.load(handle).get("version")
    except (OSError, ValueError):
        return None


def log(msg):
    if STYLE is not None and STYLE.styled(sys.stdout):
        if msg.startswith("    "):
            STYLE.note(msg.strip())
        else:
            STYLE.say("·", msg)
    else:
        print(f"[livekit] {msg}")


def warn(msg):
    if STYLE is not None and STYLE.styled(sys.stderr):
        STYLE.say("▲", msg, stream=sys.stderr)
    else:
        print(f"[livekit] WARN: {msg}", file=sys.stderr)


def style_banner(subtitle, blurb=()):
    """The header a terminal run opens with (nothing when piped/plain)."""
    if STYLE is not None:
        STYLE.banner("VisualTalk", subtitle, version=app_version(), blurb=blurb)


_footer_printed = False


def style_footer():
    """The publisher line a terminal run closes with (nothing when plain)."""
    global _footer_printed
    if STYLE is None or _footer_printed:
        return
    _footer_printed = True
    STYLE.footer()

def clipboard_argv():
    """The command that copies stdin to the system clipboard, or None.

    Stdlib only, no new dependency: every desktop OS ships one. Windows has
    clip.exe in System32 even though `clip` is a cmd builtin, so it needs no
    PATH lookup; Linux needs a Wayland or X11 helper on PATH.
    """
    if sys.platform == "darwin":
        return ["pbcopy"]
    if os.name == "nt":
        return ["clip"]
    for argv in (["wl-copy"], ["xclip", "-selection", "clipboard"],
                 ["xsel", "--clipboard", "--input"]):
        if shutil.which(argv[0]):
            return argv
    return None

def copy_to_clipboard(text):
    """Copy `text` to the system clipboard; True when a helper accepted it.

    Headless sessions (SSH, no DISPLAY / WAYLAND_DISPLAY) have no helper or
    the helper exits non-zero - the caller then points at the printed lines.
    """
    argv = clipboard_argv()
    if argv is None:
        return False
    try:
        done = subprocess.run(argv, input=text, text=True, capture_output=True)
    except OSError:
        return False
    return done.returncode == 0
def die(msg):
    if STYLE is not None and STYLE.styled(sys.stderr):
        STYLE.say("✗", msg, stream=sys.stderr)
    else:
        print(f"[livekit] ERROR: {msg}", file=sys.stderr)
    sys.exit(1)

def install_hint(tool):
    """How to get a missing external tool, per platform.

    Every one of these was hit on the Windows leg of the on-prem install test:
    a stock Windows install has no docker on PATH, no openssl, no lk, and
    `python3` is a Store stub. Naming only brew/apt left Windows users with a
    dead end.
    """
    if tool == "docker":
        return ("Install Docker Desktop (macOS/Windows) or docker.io plus the "
                "compose plugin (Linux), then open a NEW shell: on Windows the "
                r"installer adds C:\Program Files\Docker\Docker\resources\bin to "
                "the machine PATH, which shells opened before it never see.")
    if tool == "lk":
        return ("macOS: brew install livekit/tap/livekit-cli. Windows/Linux: "
                "download lk_<version>_<os>_<arch>.zip from "
                "https://github.com/livekit/livekit-cli/releases and put lk on PATH.")
    if tool == "openssl":
        return ("macOS: brew install openssl. Debian/Ubuntu: apt install openssl. "
                "Windows: winget search openssl, or add the openssl.exe that ships "
                r"with Git for Windows (C:\Program Files\Git\usr\bin) to PATH.")
    return "Install it, then try again."

def protect_private_file(path):
    """Best-effort 0600 for a file holding a secret.

    On Windows os.chmod only flips the read-only bit: the file keeps the ACLs it
    inherited from its folder. Measured during the install test - a bundle
    unzipped under C:\\_dev left docker\\.env (the API secret) readable by
    BUILTIN\\Users and writable by NT AUTHORITY\\Authenticated Users, while the
    same file under the user's profile was private. Say so instead of letting
    the chmod imply a protection that did not happen.
    """
    os.chmod(path, 0o600)
    if sys.platform == "win32":
        rel = os.path.relpath(path, REPO_ROOT)
        warn(f"{rel}: chmod 600 does not restrict access on Windows - the file keeps")
        warn("the ACLs of the folder it was created in. Keep this bundle inside your")
        warn("own user profile, or lock the file to your account with:")
        warn(f'    icacls "{path}" /inheritance:r /grant:r "%USERNAME%:F"')

def warn_host_mode(args):
    """Host networking behaves very differently outside Linux.

    Verified on Docker Desktop for Windows 4.103.0: with `network_mode: host`
    every container reports healthy and the server answers inside the WSL2 VM,
    but nothing is reachable from Windows (127.0.0.1 or any Windows interface) or
    from the LAN - the namespace is the VM's. The wrapper would otherwise print
    credentials for a server nobody can reach.
    """
    if not getattr(args, "host", False):
        return
    if sys.platform == "win32":
        warn("--host puts the containers in the WSL2 VM's network namespace, not")
        warn("Windows: the stack reports healthy while the server stays unreachable")
        warn("from Windows and from phones on your Wi-Fi. Use bridge mode (drop")
        warn("--host) unless Docker Desktop's host networking feature is enabled")
        warn("and you have verified the port answers from Windows.")
    elif sys.platform == "darwin":
        warn("--host is a Linux feature: Docker Desktop runs containers in a VM, so")
        warn("host networking does not expose ports to the Mac or to your LAN.")

def run_cmd(cmd, check=True, capture_output=False, text=True):
    try:
        return subprocess.run(cmd, check=check, capture_output=capture_output, text=text)
    except FileNotFoundError:
        # Without this, a missing docker CLI surfaced as a bare Windows
        # FileNotFoundError traceback from deep inside cmd_up.
        die(f"'{cmd[0]}' was not found on PATH. {install_hint(cmd[0])}")
    except subprocess.CalledProcessError as e:
        if check: die(f"Command failed: {' '.join(cmd)}\n{e.stderr or ''}")
        return e

def ensure_env():
    os.makedirs(RECORDINGS_DIR, exist_ok=True)
    if not os.path.exists(ENV_FILE):
        log("creating docker/.env with a fresh API key pair...")
        key = "vt-" + "".join(secrets.choice(string.ascii_lowercase + string.digits) for _ in range(8))
        secret = "".join(secrets.choice(string.ascii_letters + string.digits) for _ in range(32))
        with open(ENV_EXAMPLE, "r") as f: content = f.read()
        content = content.replace("LIVEKIT_API_KEY=devkey", f"LIVEKIT_API_KEY={key}")
        content = content.replace("LIVEKIT_API_SECRET=devsecretdevsecretdevsecretdevsec", f"LIVEKIT_API_SECRET={secret}")
        with open(ENV_FILE, "w") as f: f.write(content)
        protect_private_file(ENV_FILE)


def ensure_mailpit_cert():
    """Create the self-signed STARTTLS certificate the mail sink needs.

    VisualTalk's SMTP transport is STARTTLS-*required* (lettre's
    `starttls_relay` sets `Tls::Required`) and validates the certificate
    against the host in Settings -> Invitations, so mailpit cannot serve
    without one. 825 days is Apple's maximum for trusted leaf certificates;
    the SAN matters more than the CN - macOS ignores a CN-only certificate.

    Returns True when a new certificate was generated.
    """
    os.makedirs(MAILPIT_DIR, exist_ok=True)
    if os.path.exists(MAILPIT_CERT) and os.path.exists(MAILPIT_KEY):
        return False
    if not shutil.which("openssl"):
        die("openssl not found, but the mail sink needs a STARTTLS certificate. "
            + install_hint("openssl"))
    log("generating a self-signed STARTTLS certificate in docker/mailpit/ ...")
    # capture_output: openssl prints key-generation progress dots to stderr,
    # which would otherwise bury the message below. run_cmd still surfaces
    # stderr if the command fails.
    run_cmd(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes",
             "-keyout", MAILPIT_KEY, "-out", MAILPIT_CERT,
             "-days", "825", "-subj", "/CN=localhost",
             "-addext", "subjectAltName=DNS:localhost,DNS:mailpit,IP:127.0.0.1"],
            capture_output=True)
    protect_private_file(MAILPIT_KEY)
    return True


def wait_port(host, port, limit=30):
    """Block until something accepts TCP connections on host:port."""
    for _ in range(limit):
        if _port_open(host, int(port)):
            return True
        time.sleep(1)
    return False


def cmd_messaging_creds(args):
    """Print what to paste into Settings -> Invitations for the local sink.

    Deliberately never touches the OS trust store: adding a certificate is the
    user's decision, so the command is printed instead of run.
    """
    vals = read_env()
    smtp_port = vals.get("MAILPIT_SMTP_PORT", "1025")
    ui_port = vals.get("MAILPIT_UI_PORT", "8025")
    user, _, password = vals.get("MAILPIT_SMTP_AUTH", "dev:dev").partition(":")
    cert_rel = os.path.relpath(MAILPIT_CERT, REPO_ROOT)

    log("Invitation email settings for the local mail sink (Settings -> Invitations):")
    print("  SMTP server:      localhost")
    print(f"  SMTP port:        {smtp_port}")
    print("  Security:         STARTTLS")
    print(f"  Username:         {user}")
    print(f"  Password:         {password or '(empty)'}")
    print("  From address:     dev@visualtalk.local")
    print("  From name:        VisualTalk")
    print(f"  Read the mail:    http://127.0.0.1:{ui_port}")
    log("One-time step: that certificate is self-signed, and the app requires")
    log("STARTTLS, so the OS must trust it or every send fails validation:")
    if not os.path.exists(MAILPIT_CERT):
        warn(f"{os.path.relpath(MAILPIT_CERT, REPO_ROOT)} does not exist yet - "
             f"start the stack once with: {SELF} up --messaging")
    print("  macOS:    security add-trusted-cert -r trustRoot -p ssl \\")
    print(f"              -k ~/Library/Keychains/login.keychain-db {cert_rel}")
    print(f"  Linux:    sudo cp {cert_rel} /usr/local/share/ca-certificates/visualtalk-mailpit.crt")
    print("              && sudo update-ca-certificates")
    print(f"  Windows:  certutil -user -addstore Root {cert_rel.replace('/', os.sep)}")
    log(f"Re-run this any time with: {SELF} creds --messaging")


def cmd_issuer_creds(args):
    """Print the guest-token-issuer URL (Settings -> Servers -> Guest token issuer URL)."""
    vals = read_env()
    port = vals.get("TOKEN_ISSUER_PORT", "7883")
    bind = vals.get("TOKEN_ISSUER_BIND_ADDR", "127.0.0.1")
    node_ip = vals.get("LIVEKIT_NODE_IP", "127.0.0.1")
    log("Guest token issuer (Settings -> Servers -> Guest token issuer URL):")
    print(f"  this machine:     http://127.0.0.1:{port}/v1/token")
    if node_ip not in ("127.0.0.1", "localhost"):
        print(f"  LAN (phones):     http://{node_ip}:{port}/v1/token")
    if bind == "127.0.0.1":
        log("NOTE: bound to loopback - guests on other devices cannot reach it.")
        log("      set TOKEN_ISSUER_BIND_ADDR=0.0.0.0 in docker/.env, then restart.")
    log("Guests beyond this machine/network need an HTTPS URL: the app rejects")
    log("http:// issuers that are not loopback or private-range addresses.")
    log(f"Re-run this any time with: {SELF} creds --issuer")


def validate_env(vals):
    """Refuse to start with a docker/.env that the server would only grumble about.

    The docs have always promised this check; it did not exist. It matters
    because a short secret is not fatal: measured on Windows, an 8-character
    LIVEKIT_API_SECRET made livekit-server 1.13.10 log "secret is too short,
    should be at least 32 characters for security" with a stack trace - and then
    start anyway, pass its healthcheck and serve media under that secret.

    `:` or `#` inside a credential is worse than weak: LIVEKIT_KEYS is parsed as
    YAML "key: secret", so the server ends up with a different pair than `creds`
    prints and every token fails with "signature is invalid", which looks like a
    stale container.
    """
    key = vals.get("LIVEKIT_API_KEY", "")
    secret = vals.get("LIVEKIT_API_SECRET", "")
    problems = []
    if not key.strip():
        problems.append("LIVEKIT_API_KEY is empty")
    if not secret.strip():
        problems.append("LIVEKIT_API_SECRET is empty")
    elif len(secret) < 32:
        problems.append(
            f"LIVEKIT_API_SECRET is {len(secret)} characters, and livekit-server wants at "
            "least 32. It only logs an error and starts anyway, so nothing else stops you")
    for name, value in (("LIVEKIT_API_KEY", key), ("LIVEKIT_API_SECRET", secret)):
        for ch in (":", "#"):
            if ch in value:
                problems.append(
                    f"{name} contains {ch!r}. Credentials are parsed as YAML \"key: secret\", "
                    "so the server would use a different pair than `creds` prints")
    bind = vals.get("LIVEKIT_BIND_ADDR", "127.0.0.1").strip()
    node_ip = vals.get("LIVEKIT_NODE_IP", "127.0.0.1").strip()
    if bind not in ("127.0.0.1", "localhost", ""):
        if node_ip in ("127.0.0.1", "localhost"):
            problems.append(
                f"LIVEKIT_BIND_ADDR={bind} exposes the server to the network while "
                f"LIVEKIT_NODE_IP={node_ip} tells every client to send media to its OWN "
                "loopback. Set LIVEKIT_NODE_IP to this machine's LAN address")
        elif not node_ip:
            warn("LIVEKIT_BIND_ADDR is not loopback and LIVEKIT_NODE_IP is empty, so the "
                 "server auto-detects an interface - on a machine with VPN/Docker/bridge "
                 "adapters that is often the wrong one. Set it explicitly.")
    if problems:
        die("docker/.env is not usable:\n  - " + "\n  - ".join(problems) +
            "\nFix those values, or delete docker/.env and re-run to generate a fresh "
            f"random pair. {SELF} creds prints what the app needs.")


def cmd_up(args):
    style_banner("local LiveKit stack",
                 ("Starts the LiveKit server on this computer. `creds` prints the "
                  "three values the app needs — paste them into Settings -> Servers.",))
    warn_host_mode(args)
    ensure_env()
    validate_env(read_env())
    if getattr(args, "messaging", False):
        # Must exist before compose mounts it read-only into the sink.
        ensure_mailpit_cert()
    log("starting local LiveKit stack...")
    run_cmd(build_compose_cmd(args, ["up", "-d", "--remove-orphans"]))
    log("waiting for healthy state...")
    for _ in range(30):
        res = run_cmd(["docker", "inspect", "-f", "{{.State.Health.Status}}", "visualtalk-livekit"], check=False, capture_output=True)
        if res.returncode == 0 and res.stdout.strip() == "healthy": break
        time.sleep(1)
    if getattr(args, "messaging", False):
        vals = read_env()
        if not wait_port("127.0.0.1", vals.get("MAILPIT_SMTP_PORT", "1025")):
            warn(f"{MAILPIT_CONTAINER} is not accepting SMTP connections - see: {SELF} logs mailpit")
        cmd_messaging_creds(args)
    if getattr(args, "issuer", False):
        # First run builds the image from packages/guest-token-issuer, so allow
        # longer than the prebuilt images need.
        if not wait_healthy(ISSUER_CONTAINER, limit=240):
            warn(f"{ISSUER_CONTAINER} did not report healthy - see: {SELF} logs token-issuer")
        cmd_issuer_creds(args)
    style_footer()


def cmd_down(args):
    # Teardown takes the WHOLE stack with it, whatever it was started with.
    # Compose only stops services whose profile is selected, so a plain `down`
    # used to leave egress, mailpit and token-issuer running - observed on the
    # Windows install test: three containers still up, the API secret still in
    # one of them, and the network then refused to be removed ("Resource is
    # still in use"). Selecting every profile is safe: a service that was never
    # started simply has no container to remove.
    for profile in ("recording", "messaging", "issuer"):
        setattr(args, profile, True)
    run_cmd(build_compose_cmd(args, ["down", "--remove-orphans"]))


def wait_healthy(name, limit=120):
    """Block until the container reports healthy, or running if it has no probe."""
    for _ in range(limit):
        res = run_cmd(["docker", "inspect", "-f",
                       "{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}",
                       name], check=False, capture_output=True)
        if res.returncode == 0 and res.stdout.strip() in ("healthy", "running"):
            return True
        time.sleep(1)
    return False


def cmd_restart(args):
    style_banner("local LiveKit stack",
                 ("Recreates the containers so docker/.env and the compose files "
                  "take effect (the address in LIVEKIT_NODE_IP is what clients "
                  "are told to use).",))
    warn_host_mode(args)
    ensure_env()
    validate_env(read_env())
    if getattr(args, "messaging", False):
        ensure_mailpit_cert()
    log("recreating containers (picks up docker/*.yaml and docker/.env edits)")
    run_cmd(build_compose_cmd(args, ["up", "-d", "--force-recreate", "--remove-orphans"]))
    log("waiting for healthy state...")
    if not wait_healthy(SERVER_CONTAINER):
        warn(f"{SERVER_CONTAINER} did not report healthy in time - see: {SELF} logs livekit")
    run_cmd(build_compose_cmd(args, ["ps"]))
    cmd_creds(args)


def cmd_status(args):
    # ensure_env: the README promises `status` and `creds` work on a fresh clone,
    # and compose cannot even interpolate docker-compose.yml without the key pair
    # (${LIVEKIT_API_KEY:?missing ...}), so `ps` used to fail before printing
    # anything. Creating the file is idempotent.
    ensure_env()
    run_cmd(build_compose_cmd(args, ["ps"]))


def cmd_logs(args):
    cmd = build_compose_cmd(args, ["logs"])
    if getattr(args, "follow", False): cmd.append("-f")
    if getattr(args, "service", None): cmd.append(args.service)
    run_cmd(cmd)


def read_env():
    if not os.path.exists(ENV_FILE):
        die("docker/.env missing - run 'up' first")
    vals = {}
    with open(ENV_FILE) as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                vals[k] = v
    return vals


def load_env():
    """Export docker/.env into this process before invoking compose.

    Compose interpolation prefers the SHELL environment over the .env file, so a
    LIVEKIT_API_SECRET already exported in the user's shell silently wins for the
    server, while read_env() - which `creds` and `smoke` use - keeps reading the
    file. The two then disagree and every token the CLI mints fails with
    "signature is invalid", which looks exactly like a stale container.

    The removed .sh wrapper avoided this by sourcing the file
    (`set -a; . docker/.env; set +a`); this is the equivalent, and it keeps
    docker/.env the single source of truth the docs promise.
    """
    if not os.path.exists(ENV_FILE):
        return
    for k, v in read_env().items():
        os.environ[k] = v


def creds_url_host(vals, port=7880, reachable=None):
    """The host to print in LIVEKIT_URL, warning when the address is stale.

    The printed block is pasted into the app's Add a server dialog, and the
    app's server URL is embedded in every invitation it mints: ws://localhost
    would produce links no phone can open. Once the stack is published for
    remote guests - `LIVEKIT_BIND_ADDR=0.0.0.0` plus `LIVEKIT_NODE_IP=<the VPN
    address>`, which scripts/onprem-install.py writes and the how-to tells you
    to write by hand - the address the server advertises is the one the app
    must use. Loopback-only stacks (the default) keep printing localhost.

    The advertised address is only printed when the server actually answers
    there: `docker/.env` outlives the network it was written for (a Wi-Fi or
    VPN address from another place, measured on 2026-12-31 - `creds` printed
    172.16.0.14, which this computer could not reach at all), and a URL that
    times out is worse than localhost plus a sentence saying why.
    """
    loopback = ("", "127.0.0.1", "localhost")
    bind = (vals.get("LIVEKIT_BIND_ADDR") or "127.0.0.1").strip()
    node = (vals.get("LIVEKIT_NODE_IP") or "127.0.0.1").strip()
    if bind in loopback or node in loopback:
        return "localhost"
    probe = reachable or (lambda host: _port_open(host, int(port)))
    if probe(node):
        return node
    warn(f"LIVEKIT_NODE_IP={node} does not answer from this computer (the stack is "
         f"stopped, or that address belongs to another network) - printing "
         f"ws://localhost:{port}; fix LIVEKIT_NODE_IP and restart before inviting "
         "phones: their invitations copy this URL")
    return "localhost"


def cmd_creds(args):
    # Same reason as cmd_status: on a fresh clone there is nothing to read yet,
    # and the documented behaviour is that asking for the credentials creates
    # them rather than telling you to run `up` first.
    ensure_env()
    vals = read_env()
    port = vals.get("LIVEKIT_PORT", "7880")
    # Print exactly the three values VisualTalk asks for, in docker/.env's own
    # NAME=value form (the how-to shows this block verbatim). The earlier
    # "url (this machine) / url (android emulator) / LIVEKIT_NODE_IP" listing
    # gave a lay user four values to choose from plus a loopback warning on
    # every default run - field feedback 2026-12-30: confusing, and the answer
    # to "which URL for a phone" belongs in the guide, not in this output.
    # No NODE_IP/bind checks here: validate_env() in `up` and the `smoke`
    # reachability probe still enforce them.
    host = creds_url_host(vals, port)
    lines = [
        "docker/.env:",
        f"LIVEKIT_URL=ws://{host}:{port}",
        f"LIVEKIT_API_KEY={vals.get('LIVEKIT_API_KEY')}",
        f"LIVEKIT_API_SECRET={vals.get('LIVEKIT_API_SECRET')}",
    ]
    for line in lines:
        print(line)
    # --copy: the same block goes to the clipboard, because the Add a server
    # dialog accepts it pasted into any field (it fills URL, key and secret).
    # Stdout is unchanged so the documented sample still matches.
    if getattr(args, "copy", False):
        if copy_to_clipboard("\n".join(lines) + "\n"):
            log("copied the block to the clipboard - paste it into the Add a server dialog")
        else:
            warn("no clipboard available here - select the three lines above and copy them")
    if getattr(args, "messaging", False):
        print()
        cmd_messaging_creds(args)
    if getattr(args, "issuer", False):
        print()
        cmd_issuer_creds(args)


APP_BUNDLE_ID = "com.katebg.visualtalk"
APP_BUNDLE_ID_PRO = "com.katebg.visualtalk.pro"
APP_STORE_FILE = "livekit.json"


def app_data_dir(bundle_id):
    """The app's data directory for this OS — where tauri-plugin-store resolves
    `livekit.json` to (BaseDirectory::AppData, verified on macOS 2027-01-02)."""
    if sys.platform == "darwin":
        return os.path.expanduser(f"~/Library/Application Support/{bundle_id}")
    if sys.platform.startswith("win"):
        base = os.environ.get("APPDATA") or os.path.expanduser("~")
        return os.path.join(base, bundle_id)
    base = os.environ.get("XDG_DATA_HOME") or os.path.expanduser("~/.local/share")
    return os.path.join(base, bundle_id)


def app_is_running():
    """True when a VisualTalk process is up.

    The app owns `livekit.json` and rewrites it wholesale when the Settings
    dialog saves, so a record written while it runs is lost — and the app's own
    in-memory book would not contain what we just wrote.
    """
    try:
        if sys.platform.startswith("win"):
            out = subprocess.run(["tasklist"], capture_output=True, text=True).stdout
            return "visualtalk" in out.lower()
        out = subprocess.run(["pgrep", "-fl", "VisualTalk"], capture_output=True, text=True)
        return any("visualtalk" in line.lower() and "livekit-local" not in line.lower()
                   for line in out.stdout.splitlines())
    except OSError:
        return False


def cmd_connect(args):
    """Write the local server into the app's server book (Settings → Servers).

    The dialog and the clipboard paste stay the supported route; this is the
    scripted one, for an agent or a terminal-only session, and it is idempotent:
    a server with the same URL is updated in place, every other record in
    `livekit.json` (and any other key in the file) is left alone, and an
    existing default server stays the default.
    """
    ensure_env()
    vals = read_env()
    port = vals.get("LIVEKIT_PORT", "7880")
    url = f"ws://{creds_url_host(vals, port)}:{port}"
    api_key = (vals.get("LIVEKIT_API_KEY") or "").strip()
    api_secret = (vals.get("LIVEKIT_API_SECRET") or "").strip()
    if not api_key or not api_secret:
        die("docker/.env has no LIVEKIT_API_KEY / LIVEKIT_API_SECRET - run 'up' first")

    bundle = APP_BUNDLE_ID_PRO if getattr(args, "pro", False) else APP_BUNDLE_ID
    directory = os.path.expanduser(args.app_dir or app_data_dir(bundle))
    path = os.path.join(directory, APP_STORE_FILE)

    book = {}
    if os.path.exists(path):
        try:
            with open(path, encoding="utf-8") as handle:
                book = json.load(handle)
            if not isinstance(book, dict):
                die(f"{path} is not a JSON object - fix or remove it first")
        except json.JSONDecodeError as err:
            die(f"{path} is not valid JSON ({err}) - fix or remove it first")

    servers = book.setdefault("server_book", {}).setdefault("servers", [])
    existing = next((s for s in servers if isinstance(s, dict) and s.get("url") == url), None)
    server_id = (existing or {}).get("id") or f"srv-{os.urandom(4).hex()}"
    record = {
        "id": server_id,
        "name": getattr(args, "name", None) or "Local server",
        "url": url,
        "api_key": api_key,
        "api_secret": api_secret,
        "token_issuer_url": (existing or {}).get("token_issuer_url", ""),
    }
    action = "updated" if existing else "added"
    if getattr(args, "dry_run", False):
        print(f"would {'update' if existing else 'add'} server {server_id} in {path}")
        print(f"url: {url}  (api_key set, api_secret stored, never printed)")
        return
    if app_is_running():
        die("VisualTalk is running - quit it and run this again (the app rewrites "
            f"{os.path.basename(path)} when its Settings dialog saves)")
    if existing:
        existing.update(record)
    else:
        servers.append(record)
    book["server_book"].setdefault("identity", "")
    known = {s.get("id") for s in servers if isinstance(s, dict)}
    if book["server_book"].get("default_server_id") not in known:
        book["server_book"]["default_server_id"] = server_id

    os.makedirs(directory, exist_ok=True)
    os.chmod(directory, 0o700)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as handle:
        json.dump(book, handle, indent=2)
        handle.write("\n")
    os.chmod(tmp, 0o600)  # it holds the API secret
    os.replace(tmp, path)
    print(f"{action} server {server_id} in {path}")
    print(f"url: {url}   api_key: {api_key}   api_secret: stored, not printed")
    print("Now open VisualTalk -> Settings -> Servers -> Test connection: it should "
          "answer Connection OK.")


def _docker_capture(args):
    """subprocess.run(['docker'] + args, capture_output=True, text=True).

    One place for the direct (non-compose) docker calls, so a missing CLI is a
    readable message instead of a FileNotFoundError from inside a failure path.
    """
    try:
        return subprocess.run(["docker"] + args, capture_output=True, text=True)
    except FileNotFoundError:
        die(f"'docker' was not found on PATH. {install_hint('docker')}")


def _lk(lk_args):
    """Run the `lk` CLI; returns (returncode, combined output)."""
    try:
        res = subprocess.run(["lk"] + lk_args, capture_output=True, text=True)
    except FileNotFoundError:
        die(f"the 'lk' CLI was not found on PATH. {install_hint('lk')}")
    return res.returncode, (res.stdout or "") + (res.stderr or "")


def _running_containers():
    res = _docker_capture(["ps", "--format", "{{.Names}}"])
    return res.stdout.split()


def _port_open(host, port, timeout=3):
    try:
        with socket.create_connection((host, int(port)), timeout=timeout):
            return True
    except OSError:
        return False


def cmd_smoke(args):
    """End-to-end check: publish a demo participant, then record the room.

    Ported from the removed .sh wrapper. The throwaway room is deleted and the
    publisher killed in the finally block - the Python equivalent of the shell
    script's EXIT trap, which also has to run on the failure paths.
    """
    ensure_env()
    vals = read_env()
    validate_env(vals)
    if shutil.which("lk") is None:
        die("the 'lk' CLI is required for the smoke test. " + install_hint("lk"))
    if SERVER_CONTAINER not in _running_containers():
        die(f"the server is not running - start it with: {SELF} up --recording")

    key = vals.get("LIVEKIT_API_KEY", "")
    secret = vals.get("LIVEKIT_API_SECRET", "")
    node_ip = vals.get("LIVEKIT_NODE_IP", "127.0.0.1")
    port = vals.get("LIVEKIT_PORT", "7880")

    # LIVEKIT_NODE_IP is what the server ADVERTISES to clients as its media (ICE)
    # candidate - not necessarily an address this machine can reach. Emulator
    # setups set it to 10.0.2.2, LAN setups to a Wi-Fi IP. The lk CLI runs here,
    # so connect over an address that actually answers, and be explicit about
    # which half of the test that leaves unverifiable.
    addr = node_ip
    media_verifiable = _port_open(node_ip, port)
    if not media_verifiable:
        if not _port_open("127.0.0.1", port):
            die(f"cannot reach the server at {node_ip}:{port} or 127.0.0.1:{port} - "
                f"is it running? ({SELF} status)")
        addr = "127.0.0.1"
        warn(f"LIVEKIT_NODE_IP={node_ip} is not reachable from this machine (it is the")
        warn("address advertised to clients, e.g. an emulator's 10.0.2.2). Signalling")
        warn("will be tested over 127.0.0.1. Media may still flow - the server opens")
        warn("ICE toward the publisher - but if a media step below fails, this is why.")
    ws, http = f"ws://{addr}:{port}", f"http://{addr}:{port}"
    room = f"vt-smoke-{int(time.time())}"
    pub = None
    try:
        log(f"1/3 publishing a demo participant into '{room}' via {ws}")
        # Two attempts. The FIRST join after `up` can exceed the client's 5 s
        # connect timeout while the server warms up: reproduced on Windows, where
        # lk gave up ("could not establish signal connection"), the server logged
        # "request canceled", and lk's own retry then met the ghost of the first
        # attempt ("a participant with the same identity is already in the room")
        # - which surfaced as an unexplained publisher failure. The same join
        # takes ~0.4 s warm, so clearing the room and retrying once is enough.
        for attempt in (1, 2):
            pub = subprocess.Popen(
                ["lk", "room", "join", "--url", ws, "--api-key", key, "--api-secret", secret,
                 "--identity", "smoke-pub", "--room", room, "--publish-demo"],
                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
            time.sleep(10)
            if pub.poll() is None:
                break
            raw = (pub.communicate()[0] or "").strip()
            # Recognised failure: name the cause instead of dumping lk's Go stack
            # trace. The usual reason is a container that predates the current
            # docker/.env, so it still holds the old key pair.
            if "signature is invalid" in raw or "unauthorized" in raw:
                die("the server rejected these credentials. The running container was "
                    "most likely started before docker/.env last changed, so it still "
                    "holds the old key pair - fix with: "
                    f"{SELF} restart --recording")
            if attempt == 1 and "could not establish signal connection" in raw:
                warn("the publisher's first join timed out - this happens once after a")
                warn("fresh `up`, while the server warms up. Deleting the room (which")
                warn("still holds that attempt's participant) and retrying.")
                _lk(["room", "delete", room, "--url", http,
                     "--api-key", key, "--api-secret", secret])
                time.sleep(3)
                continue
            for line in raw.splitlines()[-12:]:
                print(f"    {line}")
            die("the demo publisher exited early - see its output above")

        log("2/3 verifying the participant joined and is active")
        _, out = _lk(["room", "participants", "list", room, "--url", http,
                      "--api-key", key, "--api-secret", secret])
        for line in out.splitlines():
            if "Using api-key" not in line:
                print(f"    {line}")
        if "smoke-pub" not in out:
            die("smoke-pub is not in the room - signalling or media failed")

        passed = ("signalling + media" if media_verifiable
                  else "signalling only - media NOT verified, see the warning above")
        if EGRESS_CONTAINER not in _running_containers():
            if getattr(args, "recording", False):
                die(f"--recording was requested but egress is not running - "
                    f"start it with: {SELF} up --recording")
            warn(f"3/3 skipped: egress is not running (start it with: {SELF} up --recording)")
            log(f"smoke test passed ({passed})")
            return

        _smoke_record(room, http, key, secret, vals)
    finally:
        if pub is not None and pub.poll() is None:
            pub.kill()
            pub.wait()
        # Best effort: a leftover throwaway room would confuse the next run.
        _lk(["room", "delete", room, "--url", http,
             "--api-key", key, "--api-secret", secret])


def _smoke_record(room, http, key, secret, vals):
    """Step 3/3: start a room composite, record 20 s, then verify the file."""
    rec_dir = vals.get("LIVEKIT_RECORDINGS_DIR", "./recordings")
    if not os.path.isabs(rec_dir):
        rec_dir = os.path.join(DOCKER_DIR, os.path.relpath(rec_dir, "."))
    name = f"smoke-{int(time.time())}.mp4"
    host_file = os.path.join(rec_dir, name)
    log(f"3/3 recording the room (grid layout) to /recordings/{name}")
    payload = json.dumps({"room_name": room, "layout": "grid",
                          "file_outputs": [{"filepath": f"/recordings/{name}",
                                            "file_type": "MP4"}]})
    rc, out = _lk(["egress", "start", "--type", "room-composite", "--url", http,
                   "--api-key", key, "--api-secret", secret, payload])
    if rc != 0:
        die(f"lk egress start failed: {out}")
    m = re.search(r"EG_[A-Za-z0-9]*", out)
    if not m:
        die(f"no egress ID in the response: {out}")
    egress_id = m.group(0)
    log(f"    {egress_id} started - recording for 20s")
    time.sleep(20)
    _lk(["egress", "stop", "--id", egress_id, "--url", http,
         "--api-key", key, "--api-secret", secret])
    log("    waiting for the file to be finalised")
    for _ in range(40):
        if os.path.exists(host_file) and os.path.getsize(host_file) > 0:
            break
        time.sleep(1)

    if os.path.exists(host_file) and os.path.getsize(host_file) > 0:
        log(f"recording OK: {host_file} ({os.path.getsize(host_file) / 1048576:.1f}M)")
        if shutil.which("ffprobe"):
            res = subprocess.run(
                ["ffprobe", "-v", "error",
                 "-show_entries", "stream=codec_name,width,height",
                 "-show_entries", "format=duration",
                 "-of", "default=noprint_wrappers=1", host_file],
                capture_output=True, text=True)
            for line in res.stdout.splitlines():
                print(f"    {line}")
        log("smoke test passed (signalling + media + recording)")
        return

    warn(f"no recording appeared at {host_file}")
    _, out = _lk(["egress", "list", "--url", http, "--api-key", key, "--api-secret", secret])
    for line in out.splitlines():
        if egress_id in line:
            print(f"    {line}")
    res = _docker_capture(["logs", "--tail", "80", EGRESS_CONTAINER])
    for line in [l for l in (res.stdout + res.stderr).splitlines()
                 if re.search(r"error|abort|failed", l, re.I)][-6:]:
        print(f"    {line}")
    warn("common causes:")
    warn("  1. egress could not negotiate media with the server - rtc.use_mdns must")
    warn("     stay 'true' in docker/livekit.yaml (Chrome hides its host candidate otherwise)")
    warn("  2. docker/recordings was deleted while the stack was running (stale inode) -")
    warn(f"     fix with: {SELF} restart --recording")
    die(f"smoke test FAILED at the recording step - full logs: {SELF} logs egress")


def main():
    if STYLE is not None:
        STYLE.honor_argv()
    parser = argparse.ArgumentParser(
        description="Manage VisualTalk's local LiveKit stack (docker/): start, restart, "
                    "stop, read the logs, and print the values the app needs.",
        epilog=("examples:\n"
                "  python3 scripts/livekit-local.py up --recording      # server + redis + egress\n"
                "  python3 scripts/livekit-local.py creds --copy        # the three values, also"
                " on the clipboard\n"
                "  python3 scripts/livekit-local.py restart --recording # after a docker/.env edit\n"
                "\n"
                "creds --copy puts the same LIVEKIT_URL / API_KEY / API_SECRET block on the\n"
                "clipboard: paste it into any field of VisualTalk's Settings -> Servers ->\n"
                "Add Server dialog and it fills the URL, API key and API secret in one go. It\n"
                "needs a clipboard helper (pbcopy, clip, wl-copy, xclip or xsel); without one it\n"
                "prints a warning and the three lines stay on screen to copy by hand.\n"
                "\n"
                "connect writes the same server into the app's own settings file (Settings\n"
                "-> Servers) instead of the clipboard: for scripts and agents, and it\n"
                "needs VisualTalk closed. It prints the URL and the key, never the secret.\n"
                "\n"
                "--no-color (or NO_COLOR=1) prints the plain text a pipe or a log gets.\n\n"
                + (STYLE.PUBLISHER_LINE + " · " + STYLE.SUPPORT_EMAIL if STYLE else "")),
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    subparsers = parser.add_subparsers(dest="command")
    recording_help = "also start the egress container (server-side recording)"
    messaging_help = "also start the local mailpit SMTP sink for invitation emails"
    issuer_help = "also start the guest token issuer (shareable invite links)"
    host_help = ("host networking: Linux only — inert on macOS, and on Windows it is the "
                 "WSL2 VM's network namespace")

    up_p = subparsers.add_parser(
        "up", help="start the stack (LiveKit server + redis); the flags add the profiles",
        description="Start the stack from docker/docker-compose.yml and wait until healthy.")
    up_p.add_argument("-r", "--recording", action="store_true", help=recording_help)
    up_p.add_argument("-m", "--messaging", action="store_true", help=messaging_help)
    up_p.add_argument("-i", "--issuer", action="store_true", help=issuer_help)
    up_p.add_argument("--host", action="store_true", help=host_help)
    # Same profile flags as `up`: restart recreates whatever the stack was started
    # with, so it has to be able to name the same profiles.
    restart_p = subparsers.add_parser(
        "restart",
        help="re-create the containers so docker/.env and docker/*.yaml edits take effect",
        description="Re-create the containers, then print the credentials.")
    restart_p.add_argument("-r", "--recording", action="store_true", help=recording_help)
    restart_p.add_argument("-m", "--messaging", action="store_true", help=messaging_help)
    restart_p.add_argument("-i", "--issuer", action="store_true", help=issuer_help)
    restart_p.add_argument("--host", action="store_true", help=host_help)
    smoke_p = subparsers.add_parser(
        "smoke", aliases=["test"],
        help="end-to-end check: join a throwaway room (--recording also records 20 s)",
        description="Walk signalling, media and (with --recording) a short recording.")
    smoke_p.add_argument("-r", "--recording", action="store_true",
                         help="fail instead of skipping when egress is not running")
    smoke_p.add_argument("--host", action="store_true", help=host_help)
    down_p = subparsers.add_parser(
        "down", help="stop and remove every container (docker/recordings is kept)",
        description="Take the whole stack down, whatever profiles it was started with.")
    # `down` always tears down every profile (see cmd_down); --host is here
    # because it changes which compose files describe the stack.
    down_p.add_argument("--host", action="store_true", help=host_help)
    subparsers.add_parser("status", help="show the container states (docker compose ps)")
    logs_p = subparsers.add_parser(
        "logs", help="show the logs; -f follows, a service name narrows them",
        description="Show container logs (docker compose logs).")
    logs_p.add_argument("-f", "--follow", action="store_true", help="keep streaming new lines")
    logs_p.add_argument("service", nargs="?",
                        help="service name: livekit (default), egress, redis, mailpit, "
                             "token-issuer")
    creds_p = subparsers.add_parser(
        "creds",
        help="print the URL, API key and API secret for the app; --copy also copies them",
        description="Print the three values VisualTalk asks for (Settings -> Servers -> "
                    "Add Server). --copy additionally puts the same block on the clipboard.")
    creds_p.add_argument("-m", "--messaging", action="store_true",
                         help="also print the Settings -> Invitations values for the mail sink")
    creds_p.add_argument("-i", "--issuer", action="store_true",
                         help="also print the guest token issuer URL (Settings -> Servers -> "
                              "Guest token issuer URL)")
    creds_p.add_argument("-c", "--copy", action="store_true",
                         help="after printing, also copy the LIVEKIT_URL / API_KEY / "
                              "API_SECRET block to the clipboard — paste it into any field of "
                              "the Add a server dialog and it fills the URL, key and secret; "
                              "warns (exit 0) when no clipboard helper is available")
    connect_p = subparsers.add_parser(
        "connect",
        help="write this server into VisualTalk's own settings (the app must be closed)",
        description="Add or update the local server in VisualTalk's server book "
                    "(Settings -> Servers), so the app is configured without the dialog. "
                    "Idempotent: the same URL is updated in place, other servers and "
                    "other keys in livekit.json are left alone, an existing default stays "
                    "the default. The app must be closed - it rewrites livekit.json when "
                    "its settings save.")
    connect_p.add_argument("--pro", action="store_true",
                           help="target a VisualTalk Pro build (com.katebg.visualtalk.pro)")
    connect_p.add_argument("--app-dir", metavar="DIR",
                           help="override the app data directory (default: this platform's "
                                "directory for the app identifier)")
    connect_p.add_argument("--name",
                           help='name the server shows in the app (default: "Local server")')
    connect_p.add_argument("--dry-run", action="store_true",
                           help="print the file and the record that would be written, change nothing")

    args, extra = parser.parse_known_args()
    if args.command == "up": cmd_up(args)
    elif args.command == "restart": cmd_restart(args)
    elif args.command in ("smoke", "test"): cmd_smoke(args)
    elif args.command == "down": cmd_down(args)
    elif args.command == "status": cmd_status(args)
    elif args.command == "logs": cmd_logs(args)
    elif args.command == "creds": cmd_creds(args)
    elif args.command == "connect": cmd_connect(args)
    else:
        parser.print_help()
        sys.exit(1)
    if args.command != "logs":
        style_footer()   # idempotent: `up`/`restart` already print it


def build_compose_cmd(args, extra_docker_args=None):
    # Every compose invocation must see docker/.env as the authority - see
    # load_env(). Without this a shell-exported LIVEKIT_* variable quietly
    # configures the server with credentials the rest of this script disagrees
    # with.
    load_env()
    cmd = ["docker", "compose", "-f", os.path.join(DOCKER_DIR, "docker-compose.yml")]
    if getattr(args, "host", False): cmd.extend(["-f", os.path.join(DOCKER_DIR, "compose.host.yml")])
    if getattr(args, "recording", False): cmd.extend(["--profile", "recording"])
    if getattr(args, "messaging", False): cmd.extend(["--profile", "messaging"])
    if getattr(args, "issuer", False): cmd.extend(["--profile", "issuer"])
    if extra_docker_args: cmd.extend(extra_docker_args)
    return cmd


# Defined last on purpose: every helper above must exist before the entry point
# runs. The .sh-to-.py migration originally placed this block above
# build_compose_cmd, which made `up` die with NameError on first use.
if __name__ == "__main__":
    main()
