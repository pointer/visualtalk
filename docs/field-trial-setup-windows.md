# Windows setup — 13 steps

For **our** laptop, before the visit. One action per step. Run `bash` blocks in
**Git Bash**; `powershell` blocks in PowerShell. Replace `192.168.1.42` with the
real LAN IP. (What to ask the firm's IT is in `field-trial-it-memo.fr.md`.)

## Before Step 0 — 6 checks

- Windows 10 21H2+ or Windows 11, 64-bit, **8 GB RAM**, **5 GB free** disk.
- Virtualization **enabled** (Task Manager → Performance → CPU → *Virtualization: Enabled*).
- You are the laptop's **administrator**.
- Laptop on power, **Sleep = Never while plugged in** — this laptop is the server.
- Clock set automatically (Settings → Time & language → *Sync now*). Tokens expire;
  a wrong clock rejects them.
- **Pause Windows Update** for the trip (Settings → Windows Update → *Pause for 7 days*),
  or a reboot can end the meeting.
- **Whose PC?** If it is the firm's, you need local admin to install Docker and
  WebView2. If they will not grant it, run the server on our laptop and use
  theirs as a guest only (installer + WebView2, no Docker, no Python). After a
  borrowed-PC test: uninstall the app and delete
  `%APPDATA%\com.katebg.visualtalk` — it holds the LiveKit API key/secret.

---

**Step 0 — Install Docker Desktop**

Download *Docker Desktop for Windows* from docker.com. During setup tick **Use
WSL 2 instead of Hyper-V**, accept the WSL 2 update if it asks, then reboot.
Installation needs admin rights and accepting Docker's licence.

**Step 1 — Start Docker Desktop**

First start: right-click → **Run as administrator** (needed once for WSL 2
networking). Wait until the whale icon says **Engine running**. Normal starts
afterwards do not need admin. Before the trip: Docker Desktop → Settings →
*Software updates* → turn off automatic updates (an update must not restart the
engine during a meeting).

**Step 2 — Install Python 3.13**

python.org → *Windows installer (64-bit)*. Tick **Add python.exe to PATH**.
Check in Git Bash:

```bash
python --version        # Python 3.13.x
```

If `python` opens the Microsoft Store, disable the alias in *Settings → Apps →
App execution aliases* (both Python entries), or use `py -3` instead of `python`.

**Step 3 — Install Git for Windows**

git-scm.com → 64-bit installer, defaults are fine. This gives you **Git Bash**
(used for the `bash` blocks below). `openssl` comes with it too, but is only
needed for the optional mail sink (`--messaging`), which we do not use.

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

If `unzip` is missing: right-click the zip → **Extract All** to `C:\vt`.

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
`Get-NetConnectionProfile`. If Windows asks to allow **Docker Desktop**, tick
**Private networks** only.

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

**Phone checklist (before the meeting):** charged, **VPN off**, battery saver
**off** for VisualTalk, screen timeout ≥ 10 minutes, same Wi-Fi as the laptop.

**Step 12 — Run the meeting**

App → **New Meeting** → **Copy a single-guest invite**. The link must contain
`url=ws%3A%2F%2F192.168.1.42%3A7880`. Phone → **Join Meeting** → paste the link →
name → **Join Now**.

---

## Not needed — do not install

- **ffmpeg** — only Pro recording uses it; CE has no Record button at all.
- **ffprobe** — only used by the optional `smoke` test.
- **openssl** — only for the optional mail sink (`--messaging`).
- **Node.js / pnpm** — not needed to run the stack; Docker builds the issuer image.
- **Android SDK / adb** — only if you side-load the APK from the Mac.
- **`lk` CLI** — optional test tool, not required.
- **Rust / Cargo / MSVC Build Tools** — only needed to compile from source; the
  release installer already contains the binary.
- Any account, cloud subscription, or Microsoft Store app.

## If it fails (3 causes first, in order)

1. **Docker is not running** → Step 1.
2. **Phone cannot open `http://<IP>:7880`** → Wi-Fi isolates clients → use a phone
   hotspot, or re-check Step 9.
3. **"Connecting…" forever** → the link contains `127.0.0.1` or
   `cloud.livekit.io` → fix Step 10, then copy a **new** invite.

### Less common

- **Wi-Fi has a captive portal** (login page) → finish it, or use the hotspot.
- **Port 7880 already used** → `netstat -ano | findstr :7880`; stop that app or
  change `LIVEKIT_PORT` (and the URL in Settings).
- **App does not start, missing DLL** → install *Microsoft Visual C++
  2015–2022 Redistributable (x64)*, then restart the app.
- **New network, new IP** → update `docker/.env`, `restart --issuer`, Settings →
  LiveKit, and copy new invites. Old links keep the old IP.
- **Phone sleeps mid-meeting** → battery saver; see the phone checklist.

## Everyday commands

```bash
python scripts/livekit-local.py status        # what is running
python scripts/livekit-local.py restart --issuer   # after editing .env
python scripts/livekit-local.py down          # stop everything
```