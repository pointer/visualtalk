# Local LiveKit stack for VisualTalk

A self-hosted LiveKit server (+ optional Egress recorder) that runs entirely on
your machine in Docker. VisualTalk is bring-your-own-server: it ships no default
server and no embedded credentials, so this stack is what you point it at during
development.

Everything here is loopback-only by default, nothing is committed to git
(`docker/.env`, `docker/recordings/`), and no cloud service is involved — the
server is configured with no public STUN servers and `use_external_ip: false`.

```
┌─ your machine ────────────────────────────────────────────────────────────┐
│  VisualTalk (Tauri)                                                       │
│    │ ws://127.0.0.1:7880  (signalling)                                    │
│    │ udp://127.0.0.1:7882 (media, single muxed port)                      │
│    ▼                                                                      │
│  ┌─ docker network "visualtalk-livekit" ───────────────────────────────┐  │
│  │  livekit (server)  ◀── redis (room state + PSRPC job dispatch)      │  │
│  │      ▲                   ▲                                          │  │
│  │      │ ws://livekit:7880 │ redis:6379                               │  │
│  │  egress (recorder, opt-in via the "recording" profile)              │  │
│  │  mailpit (SMTP sink, opt-in via the "messaging" profile)            │  │
│  │      ▲ SMTP :1025 from the app, loopback only, STARTTLS             │  │
│  │  token-issuer (guest tokens, opt-in via the "issuer" profile)       │  │
│  │      ▲ HTTP :7883 from the guest app, loopback only                 │  │
│  └─────────────────────────────────────────────┬───────────────────────┘  │
│                                                ▼                          │
│                              docker/recordings/<room>-<timestamp>.mp4     │
└───────────────────────────────────────────────────────────────────────────┘
```

---

## Quick start

```bash
python3 scripts/livekit-local.py up --recording     # start server + redis + egress
python3 scripts/livekit-local.py creds              # print what to paste into the app
python3 scripts/livekit-local.py smoke --recording  # optional: prove it end to end
```

On the first run the script creates `docker/.env` from `docker/.env.example`
with a **fresh random API key pair** (mode `600`), creates `docker/recordings/`,
builds the services, and waits for the healthchecks. Use the printed values in
**VisualTalk ▸ Settings ▸ Servers** (press **Add Server**):

| Field | Default value |
| --- | --- |
| URL | `ws://127.0.0.1:7880` |
| API key | `devkey` (or the generated `vt-xxxxxxxx`) |
| API secret | the generated secret (≥ 32 chars) |

The app stores the LiveKit credentials in its Tauri store (`livekit.json` in
the app config directory). Rust uses those credentials to sign a separate,
short-lived guest token for each attendee. The invite link carries that signed
participant token, not the API secret; each link is for one guest and expires
after 24 hours for instant invites. Scheduled guest links remain valid through
the meeting and two hours afterward, with a 24-hour minimum and a 30-day
maximum. Use the attendee email list in Schedule to create distinct links. Do
not send one guest's link to a group. Environment variables are deliberately
not consulted by the app (see
`src-tauri/src/egress.rs::resolve_credentials`).

> **Guests who are not on this network cannot use these URLs.** This stack
> advertises a private address and has no TURN, so it only serves clients on the
> same LAN. For remote phone users, see
> `docs/on-prem-livekit-remote-guests.md` — either publish the server properly
> (DNS + TLS + port forwards + TURN) or put the phones on a VPN and keep
> everything private.

Without recording (signalling + media only, ~no compositor overhead):

```bash
python3 scripts/livekit-local.py up
```

### Requirements

- Docker Engine with the **Compose v2 plugin** (`docker compose version`),
  running. The wrapper rejects standalone `docker-compose` v1.
  `compose.host.yml` additionally needs Compose ≥ 2.24.4 for its `!reset` tags
  (verified here with v5.0.2, and on Windows with Docker Desktop 4.103.0 /
  Compose v5.8.1). A current Docker Desktop is the easy way to get there: the
  4.19.0 (2023) build that was still installed on the Windows test machine
  shipped Compose v2.17.3 **and** could no longer boot its VM at all under WSL
  2.6.3 — its `wsl-bootstrap` looks for `/c/Program Files/...`, and that mount
  does not exist in the distro any more.
- Python 3. On Windows that is `python` (or `py -3`), **not** `python3`: the
  `python3` name is a Microsoft Store stub that prints "Python was not found"
  instead of running anything. Every command in this file is written as
  `python3 ...`; substitute `python ...` on Windows.
- `openssl` (first run only, and only for `--messaging`: it generates the mail
  sink's STARTTLS certificate). Not preinstalled on Windows — `winget search
  openssl`, or use the `openssl.exe` that ships with Git for Windows
  (`C:\Program Files\Git\usr\bin`).
- Optional: the **`lk` CLI** — used by `smoke` and by the recording table in
  `status`. Both degrade gracefully without it. macOS:
  `brew install livekit/tap/livekit-cli`. Windows/Linux: download
  `lk_<version>_windows_amd64.zip` from the
  [livekit-cli releases](https://github.com/livekit/livekit-cli/releases) and
  put `lk` on `PATH` (verified with v3.0.2).
- Optional: `ffprobe` (ffmpeg) — `smoke` uses it to describe the recording.
  Without it the recording is still verified to exist and be non-empty.

---

## Files in this directory

| File | Purpose |
| --- | --- |
| `docker-compose.yml` | The stack: `livekit` and `redis`, plus `egress` behind the `recording` profile and `mailpit` behind `messaging`. Bridge networking, ports bound to `127.0.0.1`. |
| `compose.host.yml` | Optional override: host networking + the full UDP range (see [Networking](#networking)). |
| `Dockerfile` | Builds `visualtalk/livekit-server:<version>-local`: the official release binary in a minimal non-root Alpine runtime, with `livekit.yaml` baked in. Can build from source instead. |
| `livekit.yaml` | Server config: port, logging, `rtc` (TCP port, **mDNS**, no STUN), room defaults. Bind-mounted read-only, so edits need only a restart. |
| `egress.yaml` | Recorder config: redis, logging, CPU admission costs, compositor choice (`enable_template_sdk`). Bind-mounted read-only. |
| `.env.example` | Documented template for every tunable. **This is the file you commit.** |
| `.env` | Your real values, including credentials. **Git-ignored, never commit.** |
| `recordings/` | Egress output. **Git-ignored.** |
| `mailpit/` | Self-signed STARTTLS certificate for the mail sink, generated by `livekit-local.py up --messaging`. **Git-ignored** (it contains a private key). |
| `README.md` | This file. |

Credentials and every tunable live in `.env`; nothing secret is baked into the
image, the configs, or compose. `livekit-server` refuses to start without a key
pair, so a misconfigured container fails loudly instead of serving media under a
well-known dev secret.

---

## What runs

| Service | Image | Container | Ports on host | Notes |
| --- | --- | --- | --- | --- |
| `livekit` | `visualtalk/livekit-server:v1.13.10-local` (built locally) | `visualtalk-livekit` | `7880/tcp` HTTP API + WebSocket signalling, `7881/tcp` ICE/TCP fallback, `7882/udp` ICE/UDP (muxed) | Runs as uid 10001 (non-root), has a healthcheck. All bound to `LIVEKIT_BIND_ADDR` (`127.0.0.1` by default). |
| `redis` | `redis:7-alpine` | `visualtalk-livekit-redis` | none | Room state for the server **and** the PSRPC channel egress receives jobs on. Ephemeral (`--save "" --appendonly no`): local room state must not survive a rebuild. |
| `egress` | `livekit/egress:v1.15.0` | `visualtalk-egress` | none | Opt-in via the `recording` compose profile. Writes to the bind-mounted `/recordings`. Runs as uid 1001. `cap_add: [SYS_ADMIN]` + `shm_size: 1gb` are only needed for the Chrome-based paths. |
| `mailpit` | `axllent/mailpit:v1.33.1` | `visualtalk-mailpit` | `1025/tcp` SMTP (STARTTLS), `8025/tcp` web UI | Opt-in via the `messaging` compose profile. Catches the app's invitation emails; see [Invitations](#invitations-mailpit-smtp-sink-opt-in). No healthcheck — the image is a static binary with no shell, so the wrapper polls the published port. |
| `token-issuer` | `visualtalk/guest-token-issuer:local` (built from `packages/guest-token-issuer`) | `visualtalk-guest-token-issuer` | `7883/tcp` HTTP | Opt-in via the `issuer` compose profile. Exchanges an invitation capability for a short-lived participant token so one link can serve a group; see [Guest token issuer](#guest-token-issuer-shareable-invite-links-opt-in). Runs as the image's non-root `node` user, has a healthcheck. |

A single muxed UDP port (7882) is used because Docker's bridge networking cannot
publish the 50000–60000 range LiveKit uses by default. Host networking
(`--host`) removes that constraint.

All services use `restart: unless-stopped`, so the stack comes back with
Docker after a reboot, and container logs are capped (`json-file`, 10 MB × 3
files) so a long `debug` logging session cannot fill your disk. `livekit` and
`redis` have healthchecks (and compose waits on them: egress only starts once
both are healthy); `egress` itself has none — use `status`, which also lists
egress jobs and the files on disk, or `logs egress`.

---

## Day-to-day commands

The wrapper is the recommended entry point (`python3 scripts/livekit-local.py --help`
for the full text). Raw `docker compose` equivalents are shown for reference —
run them from `docker/`, and remember compose needs `LIVEKIT_API_KEY` /
`LIVEKIT_API_SECRET` in the environment or in `docker/.env`.

| Task | Wrapper | Raw compose (from `docker/`) |
| --- | --- | --- |
| Start (no recording) | `up` | `docker compose up -d` |
| Start + egress | `up --recording` | `docker compose --profile recording up -d` |
| Start + mail sink | `up --messaging` | `docker compose --profile messaging up -d` |
| Start + guest token issuer | `up --issuer` | `docker compose --profile issuer up -d` |
| Guest token issuer URL | `creds --issuer` | see [Guest token issuer](#guest-token-issuer-shareable-invite-links-opt-in) |
| Invitation email settings | `creds --messaging` | see [Invitations](#invitations-mailpit-smtp-sink-opt-in) |
| Stop & remove | `down` | `docker compose --profile recording --profile messaging --profile issuer down --remove-orphans` |
| Apply config/`.env` edits | `restart --recording` | `docker compose --profile recording up -d --force-recreate` |
| Rebuild the server image | `docker compose build livekit`, then `restart --recording` | same |
| Container states + recordings | `status` | `docker compose ps` |
| Logs | `logs -f egress` | `docker compose logs -f egress` |
| Print app credentials | `creds` | `grep -E 'LIVEKIT_(API_KEY\|API_SECRET\|PORT)' .env` |
| End-to-end test | `smoke --recording` | see [Verifying](#verifying-a-recording) |
| Host networking | `up --host --recording` | `docker compose -f docker-compose.yml -f compose.host.yml --profile recording up -d` |

Notes:

- `restart` is what picks up edits to `livekit.yaml`, `egress.yaml`, `.env` and
  `docker-compose.yml`. Both YAML configs are bind-mounted read-only, so a
  restart is enough — no rebuild needed. **The Dockerfile is the exception**:
  rebuild first, then restart (compose only recreates a container when the image
  ID actually changed, which is also how a stale image keeps running after an
  edit).
- `down` stops and removes **every** service, whichever profiles it was started
  with (compose only touches services whose profile is selected, so the wrapper
  selects all three), and it never touches `docker/recordings/`; `creds` and
  `status` start nothing, and both will create `docker/.env` (with a random key
  pair) and `docker/recordings/` on a fresh clone.
- `creds` prints `LIVEKIT_URL` with the address the server advertises once the
  stack is published (`LIVEKIT_BIND_ADDR` and `LIVEKIT_NODE_IP` both
  non-loopback) **and the server answers on it** — the app's server URL is
  copied into every invitation it mints, so `localhost` there is a link no phone
  can open. Loopback stacks, and an address that does not answer from this
  computer (a stale `LIVEKIT_NODE_IP` from another network), print
  `ws://localhost:<port>`; the stale case adds a warning naming the address.
- The wrapper validates `.env` before starting: empty credentials, a secret
  shorter than 32 characters, `:`/`#` inside a credential (they are parsed as
  YAML `key: secret`), and the "exposed to the LAN but advertising 127.0.0.1"
  combination are all rejected with an explanation instead of failing later in
  obscure ways.

---

## Configuration

`.env.example` documents every variable inline; this is the short version.

| Variable | Default | Meaning |
| --- | --- | --- |
| `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` | `devkey` / placeholder | The only credentials the server accepts. Use the same pair in the app's LiveKit settings. Secret must be ≥ 32 chars; neither may contain `:` or `#`. |
| `LIVEKIT_VERSION` | `v1.13.10` | Server version. One knob for the source tag, the upstream release image, the OCI label and the local image tag (`…-local`). |
| `EGRESS_VERSION` | `v1.15.0` | Recorder image tag. Pinned: a floating tag would silently swap the recording pipeline. |
| `REDIS_VERSION` | `7-alpine` | Redis image tag. |
| `LIVEKIT_BIND_ADDR` | `127.0.0.1` | Host address the published ports bind to. `0.0.0.0` exposes the server to your LAN — then `LIVEKIT_NODE_IP` must be a real LAN address. |
| `LIVEKIT_NODE_IP` | `127.0.0.1` | **The IP advertised to clients as a WebRTC ICE candidate.** Must be reachable *from the client*. The single most common source of "stuck on connecting". |
| `LIVEKIT_PORT` / `LIVEKIT_RTC_TCP_PORT` / `LIVEKIT_UDP_PORT` | `7880` / `7881` / `7882` | Host-side port mappings. `LIVEKIT_UDP_PORT` is also what the container listens on (bridge mode needs one muxed port). |
| `LIVEKIT_LOG_LEVEL` | `info` | Set `debug` to see ICE negotiation on the server side. |
| `LIVEKIT_RECORDINGS_DIR` | `./recordings` | Host directory mounted at `/recordings` in the egress container. Relative paths resolve against `docker/`, exactly like compose does. |

Two deliberate design points in `livekit.yaml`:

- `node_ip` / `udp_port` are **not** in the config file. A `node_ip` present
  there takes precedence over both the `--node-ip` flag and the `NODE_IP`
  environment variable in livekit-server 1.13.x, which would make the `.env`
  knob silently ineffective. Compose supplies them, so one source of truth.
- `stun_servers: []` and `use_external_ip: false`: no outbound dependency, host
  candidates only. Correct for local development; change it if you ever expose
  the server to the internet.

---

## Recording (Egress)

### How a recording job is issued

`src-tauri/src/egress.rs` exposes three Tauri commands — `start_room_egress`,
`stop_egress`, `list_egress` — via the official `livekit-api` crate's
`EgressClient`, which mints a short-lived server token per request.
`src/lib/useRecording.js` wraps them (`startEgressRecording`,
`stopEgressRecording`, `startRecording(…, mode: "egress")`). A file recording is
a **room composite** with:

> ⚠️ **Nothing in the shipped UI calls that wrapper yet** — see
> [Not yet reachable from the app UI](#not-yet-reachable-from-the-app-ui). The
> payload below is what `egress.rs` builds and what `smoke --recording` sends,
> not what the Record button does today.

```jsonc
{
  "room_name": "<room>",
  "layout": "grid",                 // RoomCompositeOptions.layout
  "file_outputs": [{
    "filepath": "/recordings/<room>-<unix timestamp>.mp4",
    "file_type": "MP4"              // MP4 or OGG
  }]
}
```

`/recordings/...` is a path **inside the egress container** — the bind-mounted
`LIVEKIT_RECORDINGS_DIR` — so the file lands in
`docker/recordings/<room>-<timestamp>.mp4` on your machine. The JS wrapper passes
`file_config: null` unless a caller overrides it, so the Rust command builds
exactly that path.

RTMP streaming uses the same command with `output_type: "stream"`, a list of
`urls` and a preset (`FULL_HD_1080` default → `H264_1080P_30`, `HD_720` →
`H264_720P_30`). Streaming needs egress too, so start the stack with
`--recording`. Like file recording, this is reachable only from code — see
[Not yet reachable from the app UI](#not-yet-reachable-from-the-app-ui).

Egress jobs reach the recorder over **redis (PSRPC)**, not HTTP: egress must
share the redis instance the server uses (`redis:6379` in `egress.yaml`,
`REDIS_HOST` for the server). That is why redis is always part of the stack.

### Not yet reachable from the app UI

The egress commands above are implemented in Rust and wrapped in JS, but **no UI
control invokes them**. Pressing Record in a meeting takes the client-side path:

- `MeetingToolbar.jsx:155` → `handleStartRecording` (`MeetingView.jsx:246`) →
  the consent dialog → `confirmStartRecording`, which calls
  `rec.startLocalRecording(lkRoom, roomName)` (`MeetingView.jsx:253`) and
  broadcasts `mode: "local"` (`MeetingView.jsx:262`). That is a **MediaRecorder**
  capture inside the webview, transcoded by ffmpeg into the app's own recordings
  directory. It never touches this stack's egress container.
- `useRecording.js:353` defines `startRecording(room, roomName, mode = "local")`
  with an `"egress"` branch, and exports `startEgressRecording`,
  `stopEgressRecording`, `startRtmpStream` and `streamToRtmp` (`:377-381`) — none
  of them has a caller anywhere in `src/`. There is no recording-mode setting
  either: `LiveKitSettings` is only `url` / `api_key` / `api_secret` / `identity`
  (`commands.rs:12-17`), and `settings.rs` has no such field.
- Even if a job were started, its output would be invisible to the app: egress
  writes to `docker/recordings/`, while `get_local_recordings`
  (`recording.rs:299`) lists only the app's own recording directory, and the
  "saved to" toast requires a string path (`MeetingView.jsx:224`) whereas the
  command returns an `EgressInfo` object. The stop side is already mode-aware
  (`MeetingView.jsx:216-232`), so it needs less work than the start side.

So today the recorder is exercised by the smoke test, or by hand with the same
`lk` call `_smoke_record()` in `scripts/livekit-local.py` makes:

```bash
KEY="$(grep '^LIVEKIT_API_KEY=' docker/.env | cut -d= -f2-)"
SECRET="$(grep '^LIVEKIT_API_SECRET=' docker/.env | cut -d= -f2-)"

lk egress start --type room-composite --url http://127.0.0.1:7880 \
  --api-key "$KEY" --api-secret "$SECRET" \
  '{"room_name":"my-room","layout":"grid","file_outputs":[{"filepath":"/recordings/my-room-1.mp4","file_type":"MP4"}]}'

lk egress stop --id EG_xxxxxxxxxx --url http://127.0.0.1:7880 \
  --api-key "$KEY" --api-secret "$SECRET"
```

(`python3 scripts/livekit-local.py creds` prints the same two values. The secret is
`openssl rand -hex 32`, so it contains no characters that need shell quoting.)

There is no devtools shortcut: `withGlobalTauri` is not set in
`src-tauri/tauri.conf.json`, so `window.__TAURI__.core.invoke(…)` from a webview
console will not work.

### Which compositor renders your recording

`egress.yaml` sets `enable_template_sdk: true`, routing room composites that use
a **default layout** (`grid`, `speaker` — exactly what `egress.rs` asks for)
through GStreamer + the Go SDK instead of headless Chrome:

| | SDK compositor (default here) | Headless Chrome |
| --- | --- | --- |
| Memory | ~200 MB | ~1.5 GB reserved (`shm_size: 1gb` + renderer) |
| CPU (observed, 1–2 participants) | ~0.4 core | several cores |
| Startup | no page load / template fetch | loads a template page |
| ICE behaviour | plain Go client | Chromium obfuscates host candidates into mDNS |
| Used when | default layouts | `enable_template_sdk: false`, custom template URLs, web egress |

Both paths are verified working with this configuration. If you switch to Chrome
(`enable_template_sdk: false`), keep `rtc.use_mdns: true` in `livekit.yaml` (see
[mDNS](#why-rtcuse_mdns-true-matters)) and keep `cap_add: [SYS_ADMIN]`: since
egress v1.7.6 Chrome switches kernel namespaces and fails with "chrome failed to
start" without it. `enable_chrome_sandbox` stays `false` because enabling it
additionally requires upstream's seccomp profile.

`cpu_cost` keeps admission conservative (`max_cpu_utilization: 0.8`,
`room_composite_cpu_cost: 4`): a laptop can realistically run one room composite
at a time, and extra requests should queue rather than thrash the machine.

### Verifying a recording

```bash
python3 scripts/livekit-local.py smoke --recording
```

publishes a demo participant with the `lk` CLI into a throwaway room
(`vt-smoke-<timestamp>`), asserts `smoke-pub` actually joined, starts a room
composite with the payload `src-tauri/src/egress.rs` builds, records for 20 s,
stops the job, then waits for `docker/recordings/smoke-<timestamp>.mp4` and
prints its streams. Run without `--recording` (or with egress stopped) it
verifies signalling + media only, and says so. A healthy run ends with:

```
[livekit] 2/3 verifying the participant joined and is active
    smoke-pub (ACTIVE)	 tracks: 1
[livekit] 3/3 recording the room (grid layout) to /recordings/smoke-1792321465.mp4
[livekit]     EG_K4ecoQ9gZNbQ started - recording for 20s
[livekit] recording OK: .../docker/recordings/smoke-1792321465.mp4 (6.0M)
    codec_name=aac
    codec_name=h264
    width=1280
    height=720
    duration=19.833333
[livekit] smoke test passed (signalling + media + recording)
```

It cleans up after itself — the publisher is killed and the throwaway room is
deleted — but deliberately leaves the `.mp4` behind so you can play it. On
failure it prints the egress job state and the last error lines from the
container log before exiting non-zero.

Manual equivalents:

```bash
ffprobe -v error -show_streams -show_format docker/recordings/<file>.mp4
python3 scripts/livekit-local.py status        # egress job states + files on disk
lk egress list --url http://127.0.0.1:7880 --api-key <key> --api-secret <secret>
```

Egress also drops a metadata sidecar next to each recording —
`docker/recordings/<egressID>.json`:

```json
{"egress_id":"EG_K4ecoQ9gZNbQ","room_id":"RM_VUmeydhDehNe",
 "room_name":"vt-smoke-1792321455","started_at":1792321465757462512,
 "ended_at":1792321485906366174,
 "files":[{"filename":"/recordings/smoke-1792321465.mp4",
           "location":"/recordings/smoke-1792321465.mp4"}]}
```

That is what egress believes it produced (`*_at` are nanoseconds since the
epoch), so it is the quickest way to correlate a job with the file on disk — and
an `EG_*.json` whose listed `.mp4` is missing or 0 bytes means the media never
flowed even though the job was accepted.

`EGRESS_COMPLETE` with a non-empty `.mp4` is success. `EGRESS_FAILED` /
`EGRESS_ABORTED`, or a 0-byte file, means media never flowed — start with
[Troubleshooting](#troubleshooting).

---

## Guest token issuer (shareable invite links, opt-in)

A fourth service, `token-issuer`, sits behind the **`issuer`** compose profile. It
is built from [`packages/guest-token-issuer`](../packages/guest-token-issuer) in
this repository and exists to make **one invitation link usable by a whole
group** — see
[`docs/decisions/0006-optional-guest-token-issuer.md`](../docs/decisions/0006-optional-guest-token-issuer.md).

Why it matters: a LiveKit server allows exactly **one connection per identity**.
The app's default invitations each carry a pre-signed participant token, so a
link two people use gives them the *same* identity and the server disconnects the
earlier one (`DUPLICATE_IDENTITY`) — the meeting looks like it only ever holds
the organizer plus whoever joined last. The issuer hands out a **capability**
instead: each guest redeems it at join time for their own short-lived token and a
fresh `guest-<uuid>` identity.

```bash
python3 scripts/livekit-local.py up --issuer     # builds + starts the issuer
python3 scripts/livekit-local.py creds --issuer  # print the URL to paste again
curl -s http://127.0.0.1:7883/health             # -> {"status":"ok"}
# stop ONLY the issuer, leaving a running LiveKit stack alone:
docker compose -f docker/docker-compose.yml --profile issuer stop token-issuer
docker compose -f docker/docker-compose.yml --profile issuer rm -f token-issuer
```

Paste the printed URL into **VisualTalk ▸ Settings ▸ Servers ▸ Guest token
issuer URL**. Leave that field empty to keep the default per-guest links: the app
chooses the invite format from that one field, and both link shapes stay
readable by `parse_invite_link`.

| Tunable (`docker/.env`) | Default | Notes |
| --- | --- | --- |
| `TOKEN_ISSUER_PORT` | `7883` | Host port; the container listens on 8080. |
| `TOKEN_ISSUER_BIND_ADDR` | `127.0.0.1` | Widen to `0.0.0.0` only for LAN guests — see the HTTPS rule below. |
| `TOKEN_ISSUER_MAX_TOKENS_PER_INVITE` | `50` | Participants one invitation may admit, matching the app's invitee cap. |
| `TOKEN_ISSUER_RATE_LIMIT_PER_MINUTE` | `30` | Requests per minute per source address. |

**Interface.** `GET /health`, and `POST /v1/token` with
`{"invite": "<capability>", "display_name": "…"}` →
`{"token": "<LiveKit JWT>", "identity": "guest-…"}`. Errors: `400` bad display
name, `401` invalid or expired capability, `403` invitation at its participant
limit, `413` body over 8 KB, `415` non-JSON body, `429` rate limited. The minted
token never outlives the capability that produced it.

**Reaching it from other devices.** The capability is signed with your LiveKit
API secret and the response is a working participant token, so the app requires
HTTPS for any issuer that is not loopback, `localhost`, or a private-range
address (`validate_token_issuer_url` in `src-tauri/src/commands/invites.rs`).
For phones on the same Wi-Fi, set `TOKEN_ISSUER_BIND_ADDR=0.0.0.0` and use
`http://<your LAN IP>:7883/v1/token`. For guests on the internet, put the
container behind a TLS-terminating reverse proxy and hand out that HTTPS URL —
never publish 7883 directly.

The participant cap and rate limit are per-process counters, so run one instance
— or move that state into Redis (already on this network) before scaling it.

---

## Invitations (mailpit SMTP sink, opt-in)

A third service, `mailpit`, sits behind the **`messaging`** compose profile. It
catches the invitation emails VisualTalk sends, so the SMTP path in
`src-tauri/src/commands/messaging.rs` can be exercised without a real mailbox or
a paid provider — per
[`docs/decisions/0005-provider-backed-invites.md`](../docs/decisions/0005-provider-backed-invites.md)
delivery belongs to the organizer's own service, and this container is the local
stand-in for it.

```bash
python3 scripts/livekit-local.py up --messaging     # + the mailpit container
python3 scripts/livekit-local.py creds --messaging  # print the Settings values again
open http://127.0.0.1:8025                          # every message the app sent
# stop ONLY mailpit, leaving a running LiveKit stack alone:
docker compose -f docker/docker-compose.yml --profile messaging stop mailpit
docker compose -f docker/docker-compose.yml --profile messaging rm -f mailpit
```

Use that scoped teardown rather than `down` when you are in a meeting — `down`
stops livekit, redis and egress too.

### The one-time certificate step

The app's SMTP transport is **STARTTLS-required**: `messaging.rs` builds it with
lettre's `starttls_relay`, which sets `Tls::Required`, so a plaintext sink is
refused outright and the certificate is validated against the host you type in
Settings. `up --messaging` therefore generates a self-signed certificate into
`docker/mailpit/` (git-ignored; 825 days, which is Apple's maximum for trusted
leaf certificates; `SAN = DNS:localhost, DNS:mailpit, IP:127.0.0.1`) and prints
the command to trust it. Nothing is ever added to your trust store automatically.

| OS | Command |
| --- | --- |
| macOS | `security add-trusted-cert -r trustRoot -p ssl -k ~/Library/Keychains/login.keychain-db docker/mailpit/localhost.crt` |
| Linux | `sudo cp docker/mailpit/localhost.crt /usr/local/share/ca-certificates/visualtalk-mailpit.crt && sudo update-ca-certificates` |
| Windows | `certutil -user -addstore Root docker\mailpit\localhost.crt` |

Skip that step and every send fails with a certificate error, which is the app
behaving correctly rather than a bug.

### What to paste into Settings → Invitation delivery

| Field | Value |
| --- | --- |
| SMTP server | `localhost` |
| Port | `1025` |
| Security | STARTTLS |
| Username / password | `dev` / `dev` — the sink requires auth so the app's credential path is genuinely exercised; it protects nothing |
| From address / name | `dev@visualtalk.local` / `VisualTalk` |

Then schedule a meeting with a guest address, press **Send email** on that
guest's row, and read the message at <http://127.0.0.1:8025>. Check the three
things that matter: exactly one recipient, that guest's own `visualtalk://join?…`
link in the body, and no API secret anywhere in the message.

| Tunable (`docker/.env`) | Default | Notes |
| --- | --- | --- |
| `MAILPIT_VERSION` | `v1.33.1` | Pinned like the other images; multi-arch (`linux/amd64`, `linux/arm64`). |
| `MAILPIT_SMTP_PORT` | `1025` | Host port for SMTP; the container listens on 1025. |
| `MAILPIT_UI_PORT` | `8025` | Host port for the web UI. |
| `MAILPIT_BIND_ADDR` | `127.0.0.1` | **Do not widen.** The sink accepts mail from anything that can reach it and displays every message — invitation links are bearer credentials. |
| `MAILPIT_SMTP_AUTH` | `dev:dev` | The `username:password` pair the sink requires. |

Not covered by this sink: **SMS**. `send_sms` posts to Twilio's API over HTTPS,
so exercising it needs a real Twilio account — the app has no configurable
endpoint to point at a stub.

---

## Networking

### Default: bridge networking, loopback only

`LIVEKIT_BIND_ADDR=127.0.0.1`, `LIVEKIT_NODE_IP=127.0.0.1`, single muxed UDP port
7882. Clients on this machine connect to `ws://127.0.0.1:7880` and send/receive
media to `127.0.0.1:7882`. Nothing is reachable from outside the machine.

### LAN mode (phones/tablets joining a meeting)

In `docker/.env`:

```bash
LIVEKIT_BIND_ADDR=0.0.0.0                 # publish on all interfaces
LIVEKIT_NODE_IP=<this machine's LAN IP>   # what clients will connect to
```

```bash
ipconfig getifaddr en0                     # macOS
hostname -I | awk '{print $1}'             # Linux
```

Then `restart` and use `ws://<LAN IP>:7880` in the app on the other device, with
the same API key/secret. Leave `LIVEKIT_NODE_IP=127.0.0.1` in this mode and
remote clients will hang on "connecting": they receive `127.0.0.1` as the ICE
candidate and try to reach *their own* loopback. `scripts/livekit-local.py up`
refuses that combination outright.

`LIVEKIT_NODE_IP` is an **advertisement**, not a bind address: the server listens
on every interface in the container regardless, and Docker forwards from the host
port. It must be the address that is reachable *from the client's point of view*.
Leaving it empty lets livekit-server auto-detect an interface, which on a laptop
with VPN/Docker/bridge adapters frequently picks the wrong one (e.g.
`192.168.252.1`).

### Host networking

```bash
python3 scripts/livekit-local.py up --host --recording
# or: docker compose -f docker-compose.yml -f compose.host.yml --profile recording up -d
```

`compose.host.yml` puts livekit, redis and egress on the host network: no NAT,
the full `50000-60000` UDP range instead of one muxed port, and redis re-bound to
`127.0.0.1` (host networking would otherwise expose it on every interface).
`LIVEKIT_NODE_IP` becomes mandatory and is enforced with a descriptive error.

Requirements: Linux, or Docker Desktop ≥ 4.34 with host networking enabled
(Settings ▸ Resources ▸ Network); Compose ≥ 2.24.4 for the `!reset` tags.
Nothing is "published" in this mode — the processes bind the host's own
interfaces — so open `7880/tcp`, `7881/tcp` and the UDP range in your firewall,
and remember the server is then reachable from your whole LAN.

**On Windows this fails silently unless that feature is on**, which is worth
spelling out because nothing reports an error. Measured on Docker Desktop
4.103.0 with host networking left disabled: `up --host` recreated every
container, all of them reported healthy, the server answered
`wget -qO- http://127.0.0.1:7880/` → `OK` *from inside its own container*, and
`docker ps` showed no published ports — while `127.0.0.1:7880` and every Windows
interface refused connections, because `network_mode: host` means the WSL2 VM's
network namespace, not Windows. The wrapper now prints that warning when you
pass `--host` on Windows/macOS. If you need phones to join from a Windows
machine, enable host networking in Docker Desktop's settings first and confirm
the port answers from Windows; otherwise stay in bridge mode with
`LIVEKIT_BIND_ADDR=0.0.0.0`.

### Why `rtc.use_mdns: true` matters

This is the root cause of the "recording fails / file is empty" class of bug, so
it is worth spelling out.

A browser (and headless Chrome, which egress uses for templates and web egress)
**obfuscates its host ICE candidates** as `<uuid>.local` mDNS names for privacy
reasons. Resolving those requires mDNS; the server does it only when
`rtc.use_mdns: true`. Without it the server simply drops the candidate, and a
client that cannot reach the advertised `NODE_IP` has no working candidate pair
left. Symptoms in the egress logs: no "Found valid candidate pair", then
"Start signal not received", an aborted egress, and a missing or 0-byte file.

It also explains why the default bridge configuration works despite
`NODE_IP=127.0.0.1`. The server advertises only `127.0.0.1` as its candidate,
which egress (inside the `visualtalk-livekit` network) cannot reach — but media
still flows because the server is the one initiating ICE checks toward egress's
bridge-network candidate. With debug logging:

```
level=debug msg="Found valid candidate pair" local="iceufrag:<…> udp4 host 172.18.0.4:56361" remote="udp4 prflx 172.18.0.3:7882"
```

The practical rule: keep `use_mdns: true`, and set `LIVEKIT_NODE_IP` to something
the *client* can reach. mDNS is enabled here so the Chrome-based paths work too,
not because the SDK compositor needs it.

---

## The server image

`docker/Dockerfile` produces `visualtalk/livekit-server:<LIVEKIT_VERSION>-local`.
The `-local` suffix keeps it distinct from upstream `livekit/livekit-server` tags
so a stale local image can never be mistaken for an official one; the build
label (`org.opencontainers.image.version`) carries the plain version.

By default it copies the official release binary out of
`livekit/livekit-server:${LIVEKIT_VERSION}` (that build argument is *derived* from
`LIVEKIT_VERSION`, so the release binary and a source build of the same version
cannot drift apart) into a minimal Alpine runtime. Alpine's minimal base ships no
CA bundle, so `ca-certificates` is installed explicitly — the server needs it for
outbound TLS (webhooks, TURN over TLS) and for autocert should you ever enable
TLS on its HTTP router. `livekit.yaml` is also baked in as a fallback, though
compose bind-mounts the repo copy over it.

Auditable source build, if you prefer to see what runs — select the other binary
stage:

```bash
cd docker
docker compose build --build-arg BINARY_STAGE=build-from-source livekit
python3 scripts/livekit-local.py restart --recording
docker compose exec livekit livekit-server --version
docker image inspect visualtalk/livekit-server:v1.13.10-local \
  --format '{{index .Config.Labels "dev.visualtalk.binary-stage"}}'   # -> build-from-source
```

That stage clones the pinned tag from the public GitHub repo and builds with Go
(`golang:1.26-alpine`, `CGO_ENABLED=0`, `-trimpath`, `-ldflags="-s -w"`), then
runs `--version` as a build-time sanity check. The first build downloads the
toolchain and modules; afterwards the source layer is cached, so editing only the
YAML files does not retrigger it. The `dev.visualtalk.binary-stage` label records
which stage supplied the binary, so an audited build is distinguishable from an
upstream one at a glance.

Other runtime details: Alpine 3.24 base, `USER livekit` (uid/gid 10001 — every
port is > 1024, so no privilege is needed), a `HEALTHCHECK` using busybox `wget`
against `http://127.0.0.1:7880/`, env defaults that make the image runnable
standalone (`NODE_IP=127.0.0.1`, `UDP_PORT=7882`, `LIVEKIT_LOGGING_LEVEL=info`),
and `ENTRYPOINT ["/usr/local/bin/livekit-server"]` with
`CMD ["--config", "/etc/livekit.yaml"]`.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| App hangs on "connecting"; participant never appears | `LIVEKIT_NODE_IP` is not reachable *from the client* (classic: left at `127.0.0.1` while a phone joins), or `LIVEKIT_BIND_ADDR` is still loopback | Set `NODE_IP` to a client-reachable IP; for LAN devices also `LIVEKIT_BIND_ADDR=0.0.0.0`; allow UDP `7882` (or the range in host mode) through the firewall; `restart` |
| Recording never appears; `EGRESS_ABORTED` / `EGRESS_FAILED`; egress logs "Start signal not received" | Media never reached egress — ICE failure. Usually `rtc.use_mdns: false`, or an unreachable `NODE_IP` in host mode | Keep `use_mdns: true` in `livekit.yaml`; see [mDNS](#why-rtcuse_mdns-true-matters). Then set `LIVEKIT_LOG_LEVEL=debug` and `logging.level: debug` in `egress.yaml` and look for "Found valid candidate pair" |
| Recording file is 0 bytes | Same as above: the job started, media never flowed, the pipeline finalised an empty file | Same fix; check what the participant actually published with `lk room participants list <room> --url http://127.0.0.1:7880 --api-key <key> --api-secret <secret>` (the `tracks:` count) |
| `error="Local upload failed ... no such file or directory"` | The host `recordings/` directory was deleted or recreated while the stack was running — the container still holds the old inode | `restart` (or `down` + `up`). Never delete the directory while the stack is up; delete *files* inside it instead |
| Permission denied writing `/recordings` (Linux) | The egress container runs as uid 1001 and the host directory is not writable by it | `sudo chown -R 1001:0 docker/recordings`. `up`/`creds`/`status` detect the mismatch and print this exact command as a warning, but cannot fix an existing directory they do not own |
| `chrome failed to start` | `cap_add: [SYS_ADMIN]` missing (egress ≥ v1.7.6 needs it for Chrome's namespace switch), or `enable_chrome_sandbox: true` without upstream's seccomp profile | Restore the capability; keep the sandbox disabled |
| `failed to load template ... unexpected token '{'` | `template_port` (7980) is served by an unrelated process — only possible in host networking, where everything shares the host's ports | Move the other process, or change `template_port` in `egress.yaml` |
| `egress` container does not exist | The service is behind the `recording` compose profile | `up --recording` (or `--profile recording`) |
| Egress is healthy but never receives jobs | Egress and the server are using different redis instances | `egress.yaml: redis.address` and the server's `REDIS_HOST` must match (`redis:6379` in bridge mode) |
| Server exits: `must provide api key` / `invalid keys` | `LIVEKIT_KEYS` empty — `.env` missing or credentials blank | `up` regenerates a `.env` with a random pair; `creds` shows what is expected |
| `token signature is invalid` / `401 Unauthorized` from `lk`, the app or `smoke`, even right after a recreate | A `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` **exported in your shell** — compose interpolation prefers the environment over `docker/.env`, so the server starts with different credentials than `creds` prints. Looks exactly like a stale container, and recreating does not help. | `unset LIVEKIT_API_KEY LIVEKIT_API_SECRET` (or fix the export in your shell rc), then `restart --recording`. Going through this wrapper is immune: it loads `docker/.env` into its own environment before calling compose, so the file wins |
| `secret must be at least 32 characters` in the server log — but the server keeps running | A placeholder or short secret. livekit-server **logs** this and starts anyway (verified: healthy and serving with an 8-character secret), so do not wait for a failure | `up`, `restart` and `smoke` now refuse to start with such a `.env`. Delete `docker/.env` and re-run to generate a proper random pair |
| `Port 7880 is already in use` | Another process, or a second copy of this stack | Change `LIVEKIT_PORT` **and** the URL in the app, or stop the other process |
| Config edits have no effect | The container was not recreated — `up` skips unchanged containers | Use `restart`; after editing `Dockerfile`, run `docker compose build livekit` first |
| Missing CA bundle / outbound TLS fails (webhooks, TURN over TLS) | Alpine's minimal runtime ships no `/etc/ssl/certs/ca-certificates.crt` | Rebuild the image; the Dockerfile installs `ca-certificates` for exactly this reason |
| `!reset` unknown tag / `docker compose: not found` | Compose v1, or v2 older than 2.24.4 | Upgrade to Compose v2 ≥ 2.24.4 (only needed for `compose.host.yml`) |
| Recording stalls with "max cpu utilization reached" | Egress CPU admission refused the job | Finish the running recording first, or lower `room_composite_cpu_cost` / raise `max_cpu_utilization` in `egress.yaml` |
| `python3` prints "Python was not found" (Windows) | `python3` is the Microsoft Store app-execution alias, not an interpreter | Use `python scripts\livekit-local.py …` (or `py -3`), or disable the alias in Settings ▸ Apps ▸ Advanced app settings ▸ App execution aliases |
| `'docker' was not found on PATH` (Windows) | Docker Desktop is not installed, or this shell was opened before the installer added its `bin` directory to the machine `PATH` | Open a **new** shell; if that does not help, add `C:\Program Files\Docker\Docker\resources\bin` to `PATH`. The wrapper now says this instead of raising `FileNotFoundError` |
| Docker Desktop: "Docker Desktop is unable to start", `getting list of WSL2 integrated distros: context deadline exceeded` | Docker Desktop waits on your **default WSL distro** when "integrate with default WSL distro" is on, and that distro is slow or broken. On the test machine `wsl -d Ubuntu-22.04 -- echo ok` took 43 s and reported "Failed to start the systemd user session" | Either fix the distro, or turn off Settings ▸ Resources ▸ WSL Integration ▸ "Enable integration with my default WSL distro" (`EnableIntegrationWithDefaultWslDistro: false` in `%APPDATA%\Docker\settings-store.json`). The stack does not need it — it only exposes the `docker` CLI *inside* your distros |
| `smoke` fails at 1/3 with `could not establish signal connection` — the first time only | The first join after `up` can exceed lk's 5 s connect timeout while the server warms up; lk's own retry then meets the ghost participant ("a participant with the same identity is already in the room"). Warm joins take ~0.4 s | Re-run `smoke`. The wrapper now deletes the room and retries once on this specific error |
| Containers are healthy in `--host` mode but nothing connects (Windows/macOS) | `network_mode: host` is the VM's namespace, not the host's, unless Docker Desktop's host networking feature is enabled | See [Host networking](#host-networking); use bridge mode |
| Permission denied writing `/recordings` (Windows) | It does not happen: Docker Desktop mounts Windows directories `drwxrwxrwx`, so egress (uid 1001) can write without any `chown` | Nothing to do — the `chown 1001` fix is Linux-only |

### Debugging

```bash
python3 scripts/livekit-local.py logs -f livekit     # or egress / redis
docker compose logs --since 10m egress | grep -i 'candidate\|ice\|egress\|error'
lk room join --url ws://127.0.0.1:7880 --api-key <key> --api-secret <secret> \
  --identity echo --room testroom --publish-demo
lk egress list --url http://127.0.0.1:7880 --api-key <key> --api-secret <secret>
```

`lk room join --publish-demo` is the fastest way to separate a signalling problem
from a media problem: if that works but the app does not, compare the URL and
credentials in **Settings ▸ Servers** with `creds`. For ICE detail set
`LIVEKIT_LOG_LEVEL=debug` *and* `logging.level: debug` in `egress.yaml` (adding
`pion_level: debug` shows individual candidates).

---

## Security

- **Loopback by default.** Ports bind to `127.0.0.1`; redis and egress are not
  published at all. Nothing leaves the machine, and the server runs with no STUN
  servers and `use_external_ip: false`.
- **No credentials in git.** `.gitignore` covers `.env*` (so `docker/.env` is
  never committed), `docker/recordings/` and `docker/mailpit/` (the sink's
  private key); `.env.example` is the placeholder
  template that *is* meant to be committed. `up` generates a random key pair with
  `chmod 600`. The `devkey` /
  `devsecret…` values in `.env.example` are placeholders — replace them before
  binding to anything other than loopback.
- **`chmod 600` does nothing on Windows.** `os.chmod` there only toggles the
  read-only bit, so `docker/.env` (the API secret) and `docker/mailpit/localhost.key`
  keep the ACLs they inherited from their folder. Measured during the Windows
  install test: with the bundle unzipped under `C:\_dev`, `icacls docker\.env`
  reported `BUILTIN\Users:(I)(RX)` and `NT AUTHORITY\Authenticated Users:(I)(M)`
  — every local user could read the secret — while the same file under
  `C:\Users\<you>` inherited only `SYSTEM`, `Administrators` and that user. So:
  keep the bundle inside your own profile, or lock the file down with
  `icacls docker\.env /inheritance:r /grant:r "%USERNAME%:F"`. The wrapper prints
  exactly that command when it creates either file on Windows.
- **The mail sink is an open relay on purpose.** `mailpit` (opt-in, `messaging`
  profile) accepts mail from anything that can reach its SMTP port and displays
  every message in its web UI — invitation links are bearer credentials, so both
  ports stay on `127.0.0.1`. Never widen `MAILPIT_BIND_ADDR`, and never point a
  real mail client at it.
- **Exposing this beyond your LAN is out of scope.** There is no TLS termination
  for media, no TURN server, and one permissive API key. For real multi-network
  use, put it behind a reverse proxy with TLS, add a `turn:` block to
  `livekit.yaml`, and scope the API key down.
- **Recordings are unencrypted** in `docker/recordings/` and contain everything
  participants published. They are git-ignored; handle them like any meeting
  recording.
- Both containers run as non-root (server uid 10001, egress uid 1001) and both
  config files are mounted read-only. The only privileged knob is egress's
  `SYS_ADMIN` capability, which Chrome requires.

---

## Verified configuration

Validated end to end on macOS 27.0.1 (Apple Silicon, arm64) with Docker Compose
v5.0.2:

| Component | Version | Source |
| --- | --- | --- |
| livekit-server | `v1.13.10` | image `visualtalk/livekit-server:v1.13.10-local`, label `dev.visualtalk.binary-stage=upstream-image`; `livekit-server --version` inside the container reports `1.13.10` |
| egress | `v1.15.0` | image `livekit/egress:v1.15.0` (revision `171423b`) |
| redis | `7-alpine` | upstream image |
| guest-token-issuer | built locally from `packages/guest-token-issuer` (`node:24-alpine`, `livekit-server-sdk` 2.19.3) | image `visualtalk/guest-token-issuer:local`, built by the `issuer` compose profile |

What was verified against a running stack:

- `up --recording` → all healthchecks green; an `lk`-published participant
  reaches `ACTIVE` (signalling + media over the muxed UDP port).
- Room composite using `egress.rs`'s exact payload (`layout=grid`, `MP4`,
  `/recordings/<room>-<unix ts>.mp4`) produces a playable `h264 1280x720 + aac`
  file whose duration matches the recording window (19.8 s for a 20 s window) —
  with **one** participant (6.0 MB) and with **two** (8.5 MB / 24.8 s), i.e. the
  grid layout composites both.
- `smoke --recording` passes end to end and cleans up after itself.
- Both compositor paths work: `enable_template_sdk: true` (default) and `false`
  (headless Chrome). The SDK path is markedly lighter; the Chrome path
  additionally requires `rtc.use_mdns: true`, `cap_add: [SYS_ADMIN]` and a free
  `template_port`.
- Bridge networking with `NODE_IP=127.0.0.1`: media reaches egress over the
  compose network (server-initiated ICE toward egress's `prflx` candidate).
- **Not verified — and not currently possible:** the app UI triggering egress
  (see [Not yet reachable from the app UI](#not-yet-reachable-from-the-app-ui)).
  What was verified is the server + recorder half, driven by `smoke --recording`
  and `lk egress start`.
- Guest token issuer (`up --issuer`), verified live against this stack: the image
  built from `packages/guest-token-issuer`, the container reported healthy, and
  `GET /health` returned `{"status":"ok"}`. One shared capability redeemed twice
  returned two distinct `guest-<uuid>` identities whose HS256 tokens verified
  against the stack's own API secret, carried `video.room` = the invited room and
  `roomJoin: true`, and were capped at the capability's remaining life (3600 s,
  not the 24 h maximum). Both guests then held **open** signalling connections to
  `ws://127.0.0.1:7880/rtc` simultaneously, while a second connection reusing the
  *same* token closed the first — reproducing the duplicate-identity kick and
  then disproving it. A tampered capability was rejected `401`, an empty display
  name `400`, a capability for another room minted a token scoped to *that* room,
  and 40 rapid requests gave 26 accepted + 14 `429` under the 30/min limit.
- **The `messaging` profile is verified now — on Windows.** It had never been
  started anywhere before: the macOS session confirmed the image exists and is
  multi-arch, that the service resolves under
  `docker compose --profile messaging config`, and that certificate generation
  works, but **no container was started and no mail was sent** because the Docker
  daemon was not running. See the Windows leg below for what has since been
  proven end to end, and for the one step that still needs a human.

### Windows leg (2026-12-26)

Windows 11 (10.0.26200), Docker Desktop **4.103.0** (Engine 29.10.2, Compose
**v5.8.1**), WSL 2.6.3.0 / kernel 6.6.87.2, Python 3.12.0 (`python`, not
`python3`), `lk` 3.0.2 from the GitHub release zip, `openssl` from msys2, no
`ffprobe`. Tested from the **release artifact**, not the repository:
`python scripts/package-server-stack.py` → `visualtalk-server-3.3.44.zip`
(14 entries), unzipped into a clean directory and driven only by its own README.

What passed:

- `up` on a clean slate: `docker/.env` created with a fresh random pair
  (`vt-…` / 32 chars), `docker/recordings/` created, the server image built from
  the bundled `Dockerfile` (90 MB), redis pulled, both containers **healthy** in
  ~11 min cold (network-bound). `creds` and `status` correct.
- Server: `livekit-server --version` → `1.13.10`; `HTTP GET /` on
  `127.0.0.1:7880` → `200 OK`; `7880`/`7881` reachable from Windows; logs show
  `using explicit node IP for NAT1To1Ips {V4: 127.0.0.1}` and
  `rtc.portUDP {Start:7882}`.
- `up --recording` + `smoke --recording`: participant `ACTIVE` with 1 track
  (signalling **and** media over the muxed UDP port through Docker Desktop's
  gvisor networking), egress `egress_active` → `egress_complete` with no error,
  and an MP4 written to the Windows bind mount. Parsed the file's boxes (no
  ffprobe on Windows): `avc1` **1280x720** + `mp4a`, brands `mp42/mp41/isom/iso2`,
  **24.23 s**, 8.50 MiB; a second run gave 6.0 MiB. Same shape as the macOS leg.

- `/recordings` bind mount: appears inside egress as `drwxrwxrwx` and uid 1001
  writes to it — **no `chown 1001` needed on Windows** (that fix is Linux-only).
- `up --issuer`: image built from the bundle's own `package.json` /
  `pnpm-lock.yaml` / `pnpm-workspace.yaml`, container healthy, `GET /health` →
  `{"status":"ok"}`. One shared capability redeemed twice → two distinct
  `guest-<uuid>` identities; both HS256 tokens verified against the stack's own
  API secret with `video.room` = the invited room, `roomJoin`, `canPublish`,
  `canSubscribe` and `canPublishData` all true, and TTL capped at the
  capability's remaining 3599 s (not the 24 h maximum). Tampered capability →
  `401`, blank display name → `400`, a capability for another room → a token
  scoped to *that* room. A redeemed token then opened a real signalling
  WebSocket: `101 Switching Protocols` in 387 ms and a binary JoinResponse of
  640 bytes.
- `up --messaging` (**first time this profile has ever run, on any platform**):
  certificate generated by msys2's `openssl` — `CN=localhost`, SAN
  `DNS:localhost, DNS:mailpit, IP:127.0.0.1`, 825 days; mailpit healthy on
  `127.0.0.1:1025`/`8025`; a Python `smtplib` client negotiated **required
  STARTTLS** (TLS 1.3, `TLS_AES_128_GCM_SHA256`) validating that certificate by
  CA file, authenticated as `dev:dev`, sent an invitation-shaped mail, and
  mailpit's API returned it with the `visualtalk://join` link intact in the body.
- `restart --recording` behaves as documented and `compose.host.yml` resolves
  cleanly with Compose v5.8.1 (`network_mode: host` × 3, `!reset` accepted).
  `down` did **not** behave as documented at first — see finding 9 — and was
  re-verified after the fix: every container and the network removed.
- **Verified by the owner later the same day, after the rebase:** invitations
  sent from the app through a real provider (Gmail SMTP), and the QR handoff
  (ADR 0019) working on a phone. The mailpit sink remains the loopback-only path
  for automated tests; if you switch back to it, the one-time OS trust step
  (`certutil -user -addstore Root docker\mailpit\localhost.crt`) is still yours
  to approve — the automated test validated the chain by CA file instead.
- **Not verified on Windows:** the Chrome compositor path
  (`enable_template_sdk: false`) and same-Wi-Fi LAN joining. **Phone joining
  over a tailnet is verified** — an iPhone on cellular joined this stack on
  2026-12-26; see [On-prem LiveKit with remote mobile
  guests](on-prem-livekit-remote-guests.md) §7 for the log line and its three
  prerequisites (tailnet-scoped firewall rule, ADR 0021 in the phone's build,
  invites re-minted after the URL change).

What failed, and what changed because of it:

| # | Finding | Status |
| --- | --- | --- |
| 1 | `scripts/package-server-stack.py` died with `UnicodeEncodeError: 'charmap' codec can't encode '\u2713'` on a cp1252 console — *after* writing the zip, so the checksum line was lost and packaging exited 1 | **Fixed**: stdout/stderr reconfigure to UTF-8 with `errors="replace"` |
| 2 | With `docker` absent from `PATH` the wrapper raised a bare `FileNotFoundError` traceback out of `subprocess.run` | **Fixed**: one clear message naming the tool and how to install it, for `docker`, `lk` and `openssl` |
| 3 | The first `smoke` after `up` failed: lk's join exceeded its 5 s connect timeout, the server logged `request canceled`, and lk's retry hit `a participant with the same identity is already in the room` | **Fixed**: `smoke` deletes the room and retries once on that exact error |
| 4 | `--host` leaves a healthy-looking but unreachable stack (the VM's network namespace) | **Fixed**: `up`/`restart` warn on Windows and macOS; see [Host networking](#host-networking) |
| 5 | `chmod 600` on `docker/.env` and the mailpit key is a no-op on Windows; measured `BUILTIN\Users:(I)(RX)` plus `Authenticated Users:(I)(M)` for a bundle unzipped under `C:\_dev` | **Mitigated**: the wrapper prints the exact `icacls` command and explains the inheritance; see [Security](#security). Deliberately not "fixed" in code — rewriting a user's ACLs silently is worse than warning |
| 6 | Every documented command is `python3 …`, which does not exist on stock Windows | **Fixed in docs** (Requirements above, and the bundle README) |
| 7 | Environment blocker, not ours: Docker Desktop 4.19.0 (2023) could not boot its VM under WSL 2.6.3 (`wsl-bootstrap` looks for `/c/…`, which no longer exists in the distro). Upgrading to 4.103.0 fixed that; Docker Desktop then still refused to start until `EnableIntegrationWithDefaultWslDistro` was set `false`, because the broken default distro took 43 s to answer | Documented in [Troubleshooting](#troubleshooting) |
| 8 | Observation, **not** Windows-specific: building the optional issuer also installs the *root* project's dependencies — `/app/node_modules` ends up 86.4 MB / 30 packages including `solid-js`, `livekit-client`, `rxjs` and `@tauri-apps/*`, none of which the issuer uses. `--filter=!visualtalk` changes nothing (measured: byte-identical result). `pnpm --filter=@visualtalk/guest-token-issuer deploy --prod <dir>` yields **8.5 MB / 6 packages** with `server.js` importing fine | **Open follow-up**: needs a Dockerfile restructure (deploy layout plus a new `CMD`), so it was not smuggled into an install test |
| 9 | `down` stopped only livekit + redis: egress, mailpit and token-issuer kept running (one of them holding the API secret), and the network then failed to be removed — "Resource is still in use". The `down` subcommand had no profile flags, unlike `restart` | **Fixed**: `down` now selects every profile and passes `--remove-orphans`. Verified: all five containers and the network gone, nothing left running |
| 10 | The docs promised the wrapper "validates `.env` before starting" (empty credentials, a secret under 32 characters, `:`/`#` inside a credential, LAN-exposed while advertising `127.0.0.1`). **No such code existed.** And a short secret turns out not to be fatal: livekit-server 1.13.10 logged `secret is too short, should be at least 32 characters for security` with a stack trace, then started, passed its healthcheck and served media under `LIVEKIT_KEYS=vt-h7y136el: tooshort` | **Fixed**: `validate_env()` now runs in `up`, `restart` and `smoke`. All three documented rejections were verified, then the good path re-verified with a full `smoke --recording` |
| 11 | The README claimed "`creds` and `status` … will create `docker/.env` … on a fresh clone". Neither called `ensure_env()`: `creds` died with "docker/.env missing - run 'up' first", and `status` failed even earlier because compose cannot interpolate `${LIVEKIT_API_KEY:?…}` without the file | **Fixed**: both call `ensure_env()`. Verified against a simulated fresh clone — `creds` generated a pair, created `docker/recordings/`, and `status` printed an empty table |
| 12 | The meeting window opened **blank and later hung the host** (Windows event log: "Application Hang", `visualtalk.exe`): `open_meeting_window` is a *synchronous* Tauri command, so WebView2 built its controller on a worker thread and never finished — the page sat at `about:blank`, seen through WebView2 remote debugging. WKWebView on macOS tolerates it, so no other leg ever saw this | **Fixed** (`a808972`): creation hops to the main thread via `run_on_main_thread`, and the screen-share presenting-frame overlay gets the same hop. Verified live: the pre-join screen renders with a `video:live` 640×480 camera preview and the main window stays responsive |
| 13 | The new upstream `scripts/onprem-install.py` crashed on Windows at step 1/6 (`UnicodeEncodeError` on `✓` in cp1252), `onprem-path-a-publish.py` mid-plan on `→`, and `docker_exe()` resolved Docker Desktop's extensionless bash shim so `CreateProcess` failed with WinError 193 — the installer then offered to install Docker over a running daemon | **Fixed** (`020ad96`): UTF-8 console guard in all three on-prem scripts; prefer `docker.exe` when the match has no suffix. `plan`, `run --vpn none` (Path A runbook), `onprem-path-b-vpn.py check` (correctly rejects loopback and names the LAN address) and `selftest` (11/11) all pass on Windows. A real `run` is deferred — see below |

Two more things worth knowing, no action taken: egress is a **2.5 GB** image, so
the first `up --recording` on a home connection is a long wait that the docs
should set expectations for; and under WSL2 the server logs
`UDP receive buffer is too small for a production set-up (current 425984,
suggested 5000000)` — harmless for a loopback stack, relevant if anyone ever
sizes a production Windows host.

---

## Testing RTMP streaming locally

Pro streaming (ADR 0002) sends the room composite to any RTMP ingest. To test
without a provider, run the host-side sink — ffmpeg is already a Pro
dependency, so no new container or service is needed:

    scripts/rtmp-sink.sh            # discard what arrives (watch the log)
    scripts/rtmp-sink.sh out.flv    # keep the stream as an .flv

Then, in a meeting as the Pro organizer: **Stream** → paste
`rtmp://127.0.0.1:1935/vt/test` when the Egress worker runs on the host, or
`rtmp://host.docker.internal:1935/vt/test` when it runs inside Docker (on
Linux add `--add-host=host.docker.internal:host-gateway` to the egress
service). Every participant sees the "being streamed" banner while the sink
receives packets; the same toolbar button stops the stream.

## Cleanup

```bash
python3 scripts/livekit-local.py down                    # stop and remove every container, all profiles
cd docker && docker compose --profile recording down -v   # ...and the redis volume
rm -rf docker/recordings/*                            # recordings are never removed for you
docker rmi visualtalk/livekit-server:v1.13.10-local   # the built server image
```

Related docs: the repository [`README.md`](../README.md) (what VisualTalk is,
how to run the app) and `scripts/livekit-local.py --help`.

## Phones stop connecting after a network change

`LIVEKIT_NODE_IP` in `docker/.env` (and the LiveKit URL in the app's Settings)
still name the previous LAN address, so phones are told to send media to an IP
that no longer exists. Update both to `ipconfig getifaddr en0`,
`python3 scripts/livekit-local.py restart --recording`, and schedule a fresh
meeting — invite links embed the URL they were created with.
