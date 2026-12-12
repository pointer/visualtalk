# Windows setup — 13 steps

For **our** laptop, before the visit. One action per step. Run `bash` blocks in
**Git Bash**; `powershell` blocks in PowerShell. Replace `192.168.1.42` with the
real LAN IP. (What to ask the firm's IT is in `field-trial-it-memo.fr.md`.)

---

**Step 0 — Install Docker Desktop**

Download *Docker Desktop for Windows* from docker.com. During setup tick **Use
WSL 2 instead of Hyper-V**, then reboot. Installation needs admin rights.

**Step 1 — Start Docker Desktop**

First start: right-click → **Run as administrator** (needed once for WSL 2
networking). Wait until the whale icon says **Engine running**. Normal starts
afterwards do not need admin.

**Step 2 — Install Python 3.13**

python.org → *Windows installer (64-bit)*. Tick **Add python.exe to PATH**.
Check in Git Bash:

```bash
python --version        # Python 3.13.x
```

**Step 3 — Install Git for Windows**

git-scm.com → 64-bit installer, defaults are fine. This gives you **Git Bash**
and `openssl` (Step 6 needs it).

**Step 4 — Download two files**

From `https://visualtalk.app/downloads/`:

- `visualtalk-server-3.4.0.zip`
- `visualtalk_3.4.0_x64-setup.exe`

**Step 5 — Unzip**

```bash
mkdir -p /c/vt && cd /c/vt
unzip visualtalk-server-3.4.0.zip
cd visualtalk-server-3.4.0
```

**Step 6 — Create the config file**

```bash
python scripts/livekit-local.py creds
```

It creates `docker/.env` with random keys, and `docker/recordings/`.

**Step 7 — Edit `docker/.env` (3 lines only)**

Open with Notepad and set:

```bash
LIVEKIT_BIND_ADDR=0.0.0.0
LIVEKIT_NODE_IP=192.168.1.42
TOKEN_ISSUER_BIND_ADDR=0.0.0.0
```

LAN IP: PowerShell `ipconfig` → IPv4 of the Wi-Fi/Ethernet adapter (not `172.x`,
not a VPN).

**Step 8 — Start the server**

```bash
python scripts/livekit-local.py up --issuer
python scripts/livekit-local.py status
```

First run builds an image: 5–10 minutes. Expected: `livekit`, `redis`,
`visualtalk-guest-token-issuer` all **healthy**.

**Step 9 — Open the firewall (PowerShell as administrator)**

```powershell
Get-NetConnectionProfile
Set-NetConnectionProfile -InterfaceAlias "Wi-Fi" -NetworkCategory Private

New-NetFirewallRule -DisplayName "VT 7880" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 7880 -Profile Private
New-NetFirewallRule -DisplayName "VT 7881" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 7881 -Profile Private
New-NetFirewallRule -DisplayName "VT 7882" -Direction Inbound -Action Allow -Protocol UDP -LocalPort 7882 -Profile Private
New-NetFirewallRule -DisplayName "VT 7883" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 7883 -Profile Private
```

If the adapter is not called `Wi-Fi`, use the name printed by
`Get-NetConnectionProfile`.

**Step 10 — Install the app and fill Settings**

Run the setup `.exe` → SmartScreen: **More info → Run anyway**. Then
**Settings → LiveKit**:

| Field | Value |
| --- | --- |
| LiveKit Server URL | `ws://192.168.1.42:7880` |
| API Key / API Secret | the two values from `creds` |
| Your Identity / Name | your name |
| Guest token issuer URL | `http://192.168.1.42:7883/v1/token` |

**Step 11 — Test from a phone (the only real test)**

Phone on the same Wi-Fi, browser:

- `http://192.168.1.42:7880` → the page answers
- `http://192.168.1.42:7883/health` → `{"status":"ok"}`

Both OK → the meeting will work. One fails → see *If it fails* below.

**Step 12 — Run the meeting**

App → **New Meeting** → **Copy a single-guest invite**. The link must contain
`url=ws%3A%2F%2F192.168.1.42%3A7880`. Phone → **Join Meeting** → paste the link →
name → **Join Now**.

---

## If it fails (only 3 causes, in order)

1. **Docker is not running** → Step 1.
2. **Phone cannot open `http://<IP>:7880`** → Wi-Fi isolates clients → use a phone
   hotspot, or re-check Step 9.
3. **"Connecting…" forever** → the link contains `127.0.0.1` or
   `cloud.livekit.io` → fix Step 10, then copy a **new** invite.

## Everyday commands

```bash
python scripts/livekit-local.py status        # what is running
python scripts/livekit-local.py restart --issuer   # after editing .env
python scripts/livekit-local.py down          # stop everything
```