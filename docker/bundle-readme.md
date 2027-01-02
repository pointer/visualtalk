# VisualTalk Server Stack {{VERSION}}

The self-hosted real-time stack that VisualTalk connects to: a loopback-only
LiveKit server, redis and an optional Egress recorder. VisualTalk is
bring-your-own-server; this bundle is that server, ready to run.

**In a hurry, or using an AI agent?** `visualtalk-agent.md` sits next to this
file (the same runbook as <https://visualtalk.app/agent/visualtalk-agent.md>).
Hand it to your agent and it runs the steps end to end; the command it uses to
configure the app is `python3 scripts/livekit-local.py connect`.

## Requirements

- [Docker](https://www.docker.com/products/docker-desktop/) with the **Compose v2
  plugin** (`docker compose version`) — [docker.io](https://docs.docker.com/engine/install/)
  plus the [Compose v2 plugin](https://docs.docker.com/compose/install/linux/) on
  Linux. Docker Desktop on macOS/Windows. Use a current
  Docker Desktop: LAN mode needs Compose ≥ 2.24.4, and a 2023-era release may
  not start at all on a current Windows.
- [Python 3.9 or later](https://www.python.org/downloads/), standard library only:
  there is nothing to
  `pip install` and **no virtual environment is needed** (`python3 -m venv` is
  not a step). An older interpreter stops with one line naming the version
  instead of a traceback. **On Windows type `python` wherever these
  instructions say `python3`** — `python3` there is a Microsoft Store
  shortcut, not Python, and it answers "Python was not found". Open a new
  terminal after installing Docker so that `docker` is on your `PATH`.
- Optional: the `lk` CLI and `ffprobe`, used by the `smoke` end-to-end check.
  `lk` on Windows/Linux: download `lk_<version>_windows_amd64.zip` from the
  [livekit-cli releases](https://github.com/livekit/livekit-cli/releases) and put
  `lk.exe` somewhere on your `PATH`.
- Optional: `openssl` — only for the invitation mail sink (`up --messaging`),
  which needs a self-signed certificate. Not preinstalled on Windows:
  `winget search openssl`, or use the one that ships with Git for Windows.

Nothing here phones home. Container **images** are not included: redis and the
LiveKit egress image are pulled from Docker Hub, and the LiveKit server image is
**built from source** by the included `Dockerfile` (pinned tag, auditable build).
The recorder image is about **2.5 GB**, so the first `up --recording` is the slow
part of the install — drop `--recording` if you do not need server-side recording.

## Quick start

```bash
cd visualtalk-server-{{VERSION}}
python3 scripts/livekit-local.py up --recording   # server + redis + egress
python3 scripts/livekit-local.py creds --copy     # prints the three values and copies the block
```

Then in VisualTalk: **Settings → Servers** → **Add Server** and paste the block
into any field of the dialog — it fills URL, API key and API secret in one go
(pasting the three values one by one works too). The stack writes its own
`docker/.env` with a random key pair on first run and never commits or
transmits it. On macOS and Linux that file is readable only by you; **on
Windows its protection comes from the folder it sits in**, so keep the bundle
inside your own user folder, or lock the file to your account
with `icacls docker\.env /inheritance:r /grant:r "%USERNAME%:F"`.

Without recording (signalling + media only): `python3 scripts/livekit-local.py up`.

Phones/tablets on your Wi-Fi: set `LIVEKIT_BIND_ADDR=0.0.0.0` and
`LIVEKIT_NODE_IP=<this machine's LAN IP>` in `docker/.env`, then
`python3 scripts/livekit-local.py restart`. `creds` then prints
`ws://<that IP>:7880` as the address, because the app's server address ends up
inside every invitation it creates — `ws://localhost` would be a link no phone
can open.

Prove it end to end: `python3 scripts/livekit-local.py smoke --recording`.

## Connecting the app to this server — in plain words

Think of it like this: the **address** is the server's phone number, the
**API key** is a membership-card number, and the **API secret** is the PIN for
that card. When the server starts for the first time it creates the card and
the PIN by itself and writes them into its own notebook — a file called
`docker/.env`. Everything the app will ever ask you for is already written
there; your job is only to copy three values.

**Step 1 — ask the notebook out loud.** In this folder, run:

```bash
python3 scripts/livekit-local.py creds --copy
```

It prints exactly what to paste and also puts the same block on your clipboard,
for example:

```
docker/.env:
LIVEKIT_URL=ws://localhost:7880
LIVEKIT_API_KEY=vt-xxxxxxxx
LIVEKIT_API_SECRET=<a long scrambled string>
```

Prefer no commands at all? Open the `docker` folder and open the file named
`.env` in any text editor (TextEdit, Notepad). It is a hidden file: on a Mac
press Cmd+Shift+. (Command + Shift + period) in Finder once to reveal hidden
files; on Windows tick View → "Hidden items". The values sit after the `=` on
the lines starting `LIVEKIT_API_KEY=` and `LIVEKIT_API_SECRET=`.

**Step 2 — pick the address that matches where the app runs.**

| The app runs on… | Paste this address |
| --- | --- |
| The same computer as the server | `ws://localhost:7880` (same as `ws://127.0.0.1:7880` — both mean "this computer") |
| An Android emulator on the server computer | `ws://10.0.2.2:7880` |
| A phone or tablet on your home Wi-Fi | `ws://<the server computer's Wi-Fi address>:7880`, e.g. `ws://192.168.1.20:7880`. Find it — Mac: System Settings → Wi-Fi → Details… → IP Address. Windows: Settings → Network & Internet → your connection → IPv4 address. In `docker/.env` set `LIVEKIT_BIND_ADDR=0.0.0.0` and `LIVEKIT_NODE_IP=<that address>`, then `python3 scripts/livekit-local.py restart`. |

**Step 3 — paste into the app.** In VisualTalk: **Settings → Servers** → **Add
Server**. Paste the block from Step 1 into any box: it fills the address, API
key and API secret together (or fill the three boxes one by one), then press
**Save**. No account, no cloud, nothing leaves your home. The secret is a
password: never paste it into chats, screenshots or emails.

**If it misbehaves (plain-words fixes):**

- On Windows, `python3 scripts\livekit-local.py …` says "Python was not found" →
  use `python` instead of `python3`.
- `livekit-local.py needs Python 3.9 or later - you are running …` → install a
  current Python 3 from <https://www.python.org/downloads/> and open a new
  terminal (macOS's built-in `python3` is already 3.9, so this is an old
  distro or an old Windows install). Do not reach for `pip` or a virtual
  environment: the message already says why there is nothing to install.
- `'docker' was not found on PATH` → Docker Desktop is not running, or this
  terminal was opened before you installed it. Start Docker Desktop, then open a
  new terminal.
- The phone spins on "Connecting…" forever → you pasted the "this computer"
  address; a phone needs the Wi-Fi address from the table above.
- "Unauthorized" or an auth error → the key or secret was retyped by hand and
  has a typo; copy-paste instead. Neither value contains spaces.
- It worked yesterday but not today → the server is asleep: run
  `python3 scripts/livekit-local.py up` again. The address and the credentials
  never change unless you delete `docker/.env`.
- A guest on mobile data cannot join, or the app warns the link is local-only →
  that is expected from outside your network: put this computer and the guest's
  phone on the same VPN (see "Guests away from your Wi-Fi" above) and switch it
  on before tapping the invitation.

## Guests away from your Wi-Fi (remote phones)

This stack advertises a **private** address, so a phone on mobile data cannot
reach it — and VisualTalk includes no VPN. For a remote guest both ends must
join the same private network first; pick one:

- **WireGuard (no account, one profile per phone).** Create a tunnel with
  `10.44.0.1/24` and `ListenPort = 51820`, one peer per phone (`10.44.0.2`,
  `.3`, …), forward `51820/udp` on the router, and set
  `LIVEKIT_BIND_ADDR=0.0.0.0` / `LIVEKIT_NODE_IP=10.44.0.1` in `docker/.env`.
  Each phone imports its own profile in the WireGuard app and switches it on.
  Server address: `ws://10.44.0.1:7880` (the app will call that a local address
  — it is; the warning is about the address, not the tunnel).
- **Tailscale (fallback — no router setup).** Use it when you cannot forward a
  port on your router, or your connection is behind CGNAT. Install Tailscale on
  this computer and sign in; note its `100.x.y.z` address. Set
  `LIVEKIT_BIND_ADDR=0.0.0.0` and `LIVEKIT_NODE_IP=<that 100.x address>` in
  `docker/.env`. The guest installs Tailscale on the phone, signs in with the
  **same account**, switches it on, and only then taps the invitation. Server
  address in the app: `ws://<100.x address>:7880`.

Either way, once the tunnel address is in `docker/.env`:
`python3 scripts/livekit-local.py restart` (the server must be restarted to use
it) and then `python3 scripts/livekit-local.py creds --copy` — it prints and
copies that address as `LIVEKIT_URL`, ready to paste into **Add a server**.
- **Publishing instead:** a public hostname, a certificate, a reverse proxy and
  a TURN relay — see `docs/on-prem-livekit-remote-guests.md` in the repository.

Invitations carry the server address inside them: after any change above, create
**new** invitations. iPhone and iPad need VisualTalk 3.4.4 or later to join a
`ws://` tunnel address; the current Android build accepts only `wss://`.

The helper scripts that automate all of this — reading a running VPN's address
(or installing WireGuard), writing `docker/.env`, restarting the server, the
WireGuard peer list — live in the source repository, not in this zip:
`python3 scripts/onprem-install.py run --yes` (administrator) and
`scripts/onprem-wireguard.py`.

## What is in the box

| Path | Purpose |
| --- | --- |
| `docker/docker-compose.yml` | livekit + redis, plus `recording`, `messaging` and `issuer` profiles |
| `docker/compose.host.yml` | host-networking overlay for LAN use |
| `docker/livekit.yaml`, `docker/egress.yaml` | server and recorder configuration |
| `docker/Dockerfile` | auditable source build of the pinned LiveKit server |
| `docker/.env.example` | every tunable, with defaults and comments |
| `scripts/livekit-local.py` | up / down / restart / status / logs / creds / smoke |
| `scripts/cli_style.py` | the shared terminal look `livekit-local.py` imports (colour, wrapping, the publisher line) — standard library only |
| `packages/guest-token-issuer/` | source of the optional guest-token issuer used by the `issuer` profile |
| `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` | what that container's image build needs; not used by anything else here |
| `README.md` | this file |

Recordings land in `docker/recordings/` on this machine and nowhere else.

## Sharing one invite link (issuer profile)

By default VisualTalk signs a **separate invite link for each guest**, and a link
admits exactly one person. If two guests use the same link they share one
identity, and the meeting server keeps only the newest connection — everyone else
is dropped.

`--issuer` starts one extra container that lets you share a **single** link with a
whole group instead. Each guest who opens it is given their own pass when they
join, so nobody shares an identity:

```bash
python3 scripts/livekit-local.py up --issuer
python3 scripts/livekit-local.py creds --issuer   # prints the URL to paste
```

Paste that URL into VisualTalk ▸ Settings ▸ LiveKit ▸ **Guest token issuer URL**.
Leave the field empty to keep one link per guest.

Your guests have to be able to reach that address:

- **Only this computer** — the default `http://127.0.0.1:7883/v1/token` is fine.
- **Phones and tablets on your Wi-Fi** — set `TOKEN_ISSUER_BIND_ADDR=0.0.0.0` in
  `docker/.env`, run `restart --issuer`, and use this computer's Wi-Fi address
  (`creds --issuer` prints it).
- **Guests anywhere else** — put the container behind an HTTPS reverse proxy and
  hand out that `https://…/v1/token` address. The app refuses a plain `http://`
  issuer that is not on this machine or your local network, because the link and
  the pass it returns would otherwise travel unencrypted.

The issuer holds your LiveKit API key and secret so it can sign passes. Keep it
on your own machine or your own server; it is not operated by VisualTalk.

## Privacy and support

The stack is loopback-only by default and holds no accounts, analytics or
telemetry. VisualTalk's privacy policy: <https://visualtalk.app/privacy>.
Support: support@visualtalk.app. The LiveKit server is Apache-2.0; everything else
here ships under the same terms as the VisualTalk Community Edition.
