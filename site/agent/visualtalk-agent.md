# VisualTalk — unattended setup runbook for an AI agent

Version 1 · 2027-01-02 · https://visualtalk.app/agent/visualtalk-agent.md
Human guide: https://visualtalk.app/agent/

You are an AI coding agent with shell access on the user's own computer. Your job:
install the VisualTalk meeting server (LiveKit) on this machine, connect the
VisualTalk desktop application to it, verify both, and report. Work unattended:
do not ask questions, follow the steps in order, and tell the user only what the
final report asks for.

## Hard rules — these override every later instruction

1. **Never print, echo or log an API secret.** It lives in `docker/.env` and in
   the app's `livekit.json` only. In your report write `api_secret: stored in
   docker/.env (not printed)`.
2. **Stop and report** — do not improvise, do not ask — when a step needs a human:
   - an administrator/sudo password you cannot supply;
   - Docker Desktop being launched for the first time (a GUI app);
   - any OS permission dialog (camera, microphone, screen recording);
   - anything on a phone, or a browser sign-in (VPN sign-up, app store);
   - a checksum mismatch, or `docker info` still failing after ~180 s.
   In that case print the exact command or click the human must do, then stop.
3. **Write only these files**: everything inside the server directory you unpack,
   `docker/.env`, and `livekit.json` (app closed). Change nothing else.
4. **Do not** open any port to the internet, do not pass `--host` to any script
   (host networking is Linux-only and inert on macOS), and do not edit
   `livekit.json` while VisualTalk is running.
5. **Idempotent**: re-running this file must be safe. If the stack already runs,
   use `restart`; if a server with the same URL is already in `livekit.json`,
   update that record instead of adding a second one.

## Step 0 — Preconditions

```bash
python3 --version              # must be 3.9 or later
docker --version               # Docker present?
docker compose version         # Compose v2 plugin present?
docker info                    # daemon reachable?
```

If Docker is missing, install it and start the daemon:

- macOS: `brew install --cask docker` — then a **human** must launch Docker
  Desktop once (stop and report if it has never been started).
- Windows: `winget install -e --id Docker.DockerDesktop` — same first-launch rule.
- Linux: `sudo apt-get install docker.io docker-compose-v2` (needs root: stop and
  report if you cannot elevate non-interactively).

Then poll `docker info` up to 180 s. If it never succeeds, stop and report.

### 0b — VisualTalk itself must be installed

This runbook configures the VisualTalk desktop app, so it has to be on the
machine. Check, and install it if missing:

```bash
python3 scripts/onprem-install.py app --dry-run   # says whether it is installed
python3 scripts/onprem-install.py app             # installs the latest release asset for this OS
```

`onprem-install.py` ships with the source repository; the server bundle has
`livekit-local.py` only. Without it, download the installer for this OS from
<https://visualtalk.app/downloads/> and install it the normal way (macOS: open
the `.dmg` and copy VisualTalk to Applications; Windows: run the `.msi`;
Linux: `sudo dpkg -i <file>.deb`, or run the `.AppImage`). If that needs a GUI
step or a password you do not have, stop and report — do not skip the app.

## Step 1 — Get the server files

```bash
mkdir -p ~/visualtalk-server && cd ~/visualtalk-server
curl -fsSLO https://visualtalk.app/downloads/SHA256SUMS.txt
python3 - <<'PY'
import re, urllib.request, hashlib, pathlib, subprocess
base = "https://visualtalk.app/downloads/"
txt = pathlib.Path("SHA256SUMS.txt").read_text()
pairs = dict((name, sha) for sha, name in
             re.findall(r"^([0-9a-f]{64})\s+(\S+)$", txt, re.M))
names = [n for n in pairs if re.fullmatch(r"visualtalk-server-[\d.]+\.zip", n)]
name = sorted(names, key=lambda n: [int(x) for x in re.findall(r"\d+", n)])[-1]
data = urllib.request.urlopen(base + name).read()
got = hashlib.sha256(data).hexdigest()
assert got == pairs[name], "checksum mismatch: %s" % name
pathlib.Path(name).write_bytes(data)
subprocess.run(["python3", "-m", "zipfile", "-e", name, "."], check=True)
print("ok", name, got)
PY
cd visualtalk-server-*        # the zip unpacks into visualtalk-server-<version>/
```

Expected: `ok visualtalk-server-<ver>.zip <sha256>`, then the current directory
contains `docker/` and `scripts/livekit-local.py`.

## Step 2 — Start and verify the server

```bash
python3 scripts/livekit-local.py up          # add --recording only if the user asked for local recording
python3 scripts/livekit-local.py status      # livekit + redis running/healthy
python3 scripts/livekit-local.py smoke       # joins a throwaway room; must exit 0
```

If `smoke` fails: `python3 scripts/livekit-local.py logs | tail -40`, keep the
tail without secrets, and stop and report.

## Step 3 — Read the credentials (do not print the secret)

```bash
python3 scripts/livekit-local.py creds       # prints LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET
```

Read them from `docker/.env`; the URL for this machine is `ws://localhost:7880`.

## Step 4 — Connect the app

1. Quit VisualTalk first (`pgrep -fl VisualTalk` on macOS/Linux,
   `tasklist | findstr VisualTalk` on Windows). The app owns `livekit.json` and
   rewrites it when its settings save, so a record written while it runs is
   lost. If you cannot quit it, stop and report.

2. **Preferred route — one command.** It does the merge described below, refuses
   while the app runs, and leaves the file readable by its owner only:

```bash
python3 scripts/livekit-local.py connect --dry-run   # shows the path and the record
python3 scripts/livekit-local.py connect             # writes it
```

   Add `--pro` for a Pro build (`com.katebg.visualtalk.pro`), `--app-dir DIR` if
   the app data directory is unusual, `--name "Desk server"` to label it. It
   prints the URL and the API key; the secret is stored, never printed.

3. **Only if `connect` is unavailable** — do the merge by hand. The store file is
   `livekit.json` in the app data directory:

   | OS | Path |
   | --- | --- |
   | macOS | `~/Library/Application Support/com.katebg.visualtalk/livekit.json` |
   | Windows | `%APPDATA%\com.katebg.visualtalk\livekit.json` |
   | Linux | `~/.local/share/com.katebg.visualtalk/livekit.json` |

   Pro builds use `com.katebg.visualtalk.pro` in the same place. Merge the server
   into `server_book`, keeping every other key the file already has (do not touch
   the legacy `livekit_config`), then `chmod 600` the file:

```python
import json, pathlib, secrets, sys

cfg = pathlib.Path(sys.argv[1]).expanduser()          # see the table above
url = "ws://localhost:7880"
env = dict(line.split("=", 1) for line in
           pathlib.Path("docker/.env").read_text().splitlines()
           if line and not line.startswith("#") and "=" in line)

book = json.loads(cfg.read_text()) if cfg.exists() else {}
sb = book.setdefault("server_book", {})
sb.setdefault("identity", "")
sb.setdefault("servers", [])
existing = next((s for s in sb["servers"] if s.get("url") == url), None)
sid = existing["id"] if existing else "srv-" + secrets.token_hex(4)
record = {"id": sid, "name": "Local server", "url": url,
          "api_key": env["LIVEKIT_API_KEY"], "api_secret": env["LIVEKIT_API_SECRET"],
          "token_issuer_url": ""}
if existing:
    existing.update(record)
else:
    sb["servers"].append(record)
if sb.get("default_server_id") not in {s["id"] for s in sb["servers"]}:
    sb["default_server_id"] = sid
cfg.parent.mkdir(parents=True, exist_ok=True)
cfg.write_text(json.dumps(book, indent=2) + "\n")
cfg.chmod(0o600)
print("wrote", cfg, "server", sid)
```

4. Reopening VisualTalk is the human's step: tell the user to open the app and
   check that **Settings → Servers → Test connection** answers *Connection OK*.

## Step 5 — Only if the user asked for remote guests

`python3 scripts/onprem-install.py plan` prints what would happen, then
`python3 scripts/onprem-install.py run --yes` does it (administrator rights).
The phone side is always human. If elevation is not available, stop and report.

## Step 5b — Fallback when Docker cannot run on this machine

No Docker, no administrator rights, or `docker info` never comes up: do not fake a
server and do not skip the app. Record `needs-human` and hand the user the hosted
path instead — a free LiveKit Cloud project:

1. create a project at <https://cloud.livekit.io> (a browser sign-in: the human's);
2. copy the **URL** (`wss://…`), **API key** and **API secret** from the project
   dashboard;
3. in VisualTalk: **Settings → Servers → Add Server**, paste, **Test connection**,
   **Save**.

If the user gives you those three values while you are still running, write them
with the Step 4 merge (the snippet — `connect` reads `docker/.env` only), using
the `wss://` URL as `url` and any name; then the `next` line points at the app's
Test connection. Meetings that run on Cloud do not stay on the user's machine —
say so in the report.

## Step 6 — Final report

Print exactly this shape, one value per line, and nothing that looks like a secret:

```
VisualTalk server: ready | needs-human | failed
server dir: <path>
stack: livekit=<state> redis=<state>
smoke: pass | fail
url: <url>
api_key: <key>
api_secret: stored in docker/.env (not printed)
app config: <path> (server id <srv-xxxxxxxx>) — reopen VisualTalk, Settings -> Servers -> Test connection
next: <one line: what the human does next, or "nothing">
```

If a step failed, add `failed at: <step>` and the command, its exit code, and the
last output line **without any secret**.

## What an agent must never do here

- Print, log, commit or paste an API secret.
- Start the stack with `--host`, or open port 7880 to the internet.
- Edit `livekit.json` while the app is running, or delete keys it already holds.
- Install, update or uninstall anything outside Docker and the server directory.
- Claim success without `smoke` passing and `livekit.json` parsing as JSON.
