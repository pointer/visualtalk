# Field trial runbook — one Windows host, Android guests

**Purpose.** Install VisualTalk Community Edition (CE) and the self-hosted LiveKit
stack on a Windows laptop, then run a short trial with two to four Android phones
at a small firm. This is a *procedure*, not a release document: nothing here
changes the app, and every command is one that exists in this repository or on
the machine.

**Read with**

- `docker/README.md` — what the stack does, LAN/host networking, all tunables.
- `docs/handover/2026-11-16-invite-system-test-plan.md` — the invite test matrix
  (link parsing, one-link-per-guest, issuer mode).
- `docs/play-tester-feedback-kit.md` — how to capture what testers actually say.

---

## 0. Why the dry run stalled — fix these first

The 2026-12-12 remote session used `cloud.livekit.io` as the server URL and the
Windows guest stopped at the join step. Five facts from the code explain that
class of failure; each becomes a rule below.

| Fact (source) | Consequence | Rule for the trial |
| --- | --- | --- |
| `cloud.livekit.io` is the LiveKit **dashboard**, not a media server. | The app opens a WebSocket at `<url>/rtc`; the dashboard does not serve it. | LiveKit Cloud's real URL is `wss://<project>.livekit.cloud` (Project → Settings → Keys). Self-hosted LAN is `ws://<LAN-IP>:7880`. |
| The URL saved in **Settings → LiveKit** is copied verbatim into every invite link: `visualtalk://join?url=…` (`commands/invites.rs`, `parse_invite_link`). | A host who saves `127.0.0.1` or a wrong host breaks **every guest**, not just him. | Save the address **the guests use**, even on the host machine. |
| Token signing is local Rust (`src-tauri/src/token.rs`). A direct invite is generated instantly. | A spinner is **never** "the PC is slow" or "Windows throttling". | A spin means a network wait: `Room.connect` gives up after **15 s** (`websocketTimeout` in livekit-client), redeeming an issuer invite after **20 s** (`invites.rs`). |
| Guests need **no credentials**; the invite carries their token and the URL. | Asking a guest to fill Settings is the original mistake. | Guests only paste the link and type a name. Only the organizer configures LiveKit. |
| There is **no Microsoft Store package**. Desktop CE ships as an unsigned NSIS `.exe` / `.msi` from GitHub Releases. | SmartScreen shows "unknown publisher"; corporate EDR may flag it. | Warn the firm in advance (see §12). The join stall is a URL/network problem, not SmartScreen. |

**One-line diagnosis of the dry run:** the invite link carried a URL that was
not a LiveKit server (and/or the issuer URL was loopback), so the guest's
`Room.connect` timed out on an address that could never work from his machine.

---

## 1. Target setup

```
            firm LAN / phone hotspot (no client isolation!)
   ┌───────────────────────┐        ┌──────────────────────────┐
   │ Windows laptop        │        │ Android phone 1..4       │
   │  VisualTalk (host)    │        │  VisualTalk (guest)      │
   │  ws://<LAN-IP>:7880   │◀──────▶│  uses the invite's URL   │
   │                       │        │  no credentials needed   │
   │  Docker Desktop       │        └──────────────────────────┘
   │   livekit + redis     │
   │   token-issuer (opt.) │
   └───────────────────────┘
```

| Thing | Value used in every command below |
| --- | --- |
| Host machine | Your own Windows 10/11 laptop with admin rights |
| Stack location | `C:\vt\visualtalk-server-3.4.0\` (unzipped bundle) |
| LAN IP | the Wi-Fi/Ethernet IPv4, e.g. `192.168.1.42` (**never** `127.0.0.1`, `172.x` WSL, or a VPN adapter) |
| Signalling | `ws://<LAN-IP>:7880` |
| ICE fallback | TCP 7881, UDP 7882 |
| Guest issuer (optional) | `http://<LAN-IP>:7883/v1/token` |
| Desktop app | 3.4.0 CE, Windows x64 |
| Android app | **no public Play listing** — closed-testing 3.3.43 (tester opt-in) or a locally built 3.4.0 APK, see §6 |

> All `bash` blocks below run in **Git Bash** on Windows. If `python` is not on
> PATH, use `py -3` instead.

---

## 2. Decisions before you book the visit

1. **Bring your own Windows laptop.** Installing Docker Desktop on a firm
   machine needs admin rights and often a security exception. Assume you cannot.
2. **LAN, not internet.** The shipped stack has no TURN and no TLS termination;
   multi-network use is explicitly out of scope (`docker/README.md` §Security).
3. **One link or one per guest?** Enable the issuer (`--issuer`) if more than one
   phone will use the same link. A direct link admits exactly **one** guest;
   sharing it makes LiveKit disconnect the earlier one (`DUPLICATE_IDENTITY`).
4. **Which Android build, and how does it get on the phone?** There is **no
   public Play listing** — Play production access was denied on 2026-12-09, so
   the only store path is **Closed testing (Alpha), 3.3.43**, for Google accounts
   you add as testers in advance (opt-in link). That build **predates** the
   organizer tools (3.3.44 was never uploaded to Play), so host controls stay on
   the desktop for this trial. If the phones must show them, side-load a locally
   built 3.4.0 APK (§6). Check the firm's phones for an MDM/work profile that
   blocks installs before promising anything.
5. **Who is the organizer?** Host controls require the API key/secret **for the
   server this meeting runs on** (`hostcontrols.rs`). You hold them; guests never do.

### Ask the firm beforehand (email, 5 lines)

- Is the guest Wi-Fi isolated per client (AP isolation) or on a VLAN that blocks
  device-to-device traffic? If yes, can we use a phone hotspot instead?
- May a visitor run an unsigned installer and Docker Desktop, or should I bring
  my own laptop and use your Wi-Fi only?
- Which Windows version, and are the phones Android 9+ / iOS? Any MDM that blocks
  installs or camera/microphone?
- Is outbound UDP allowed on the Wi-Fi? (Affects cloud fallback.)
- 45 minutes with 2–4 people, one phone each: acceptable?

**To send instead of this section:** `docs/field-trial-it-memo.fr.md` — a one-page
French memo with the same six questions, no jargon.

---

## 3. Pre-flight at home (do not skip)

The stack's "verified configuration" in `docker/README.md` is **macOS only**.
A Windows dry run is part of the preparation, not the trial.

**Short numbered version of §3–§5:** `docs/field-trial-setup-windows.md`
(Steps 0–12, one action per step).

- [ ] Download `visualtalk-server-3.4.0.zip` and the Windows installer from
  `https://visualtalk.app/downloads/`; check the SHA-256 against
  `SHA256SUMS.txt` on that page.
- [ ] Install **Docker Desktop** (WSL 2 backend) on the Windows laptop; enable
  WSL 2 and virtualization; reboot. Confirm `docker compose version` works.
- [ ] Install **Python 3** and **Git for Windows** (Git Bash provides `openssl`,
  which the stack wrapper needs on first run).
- [ ] Pre-pull images so the trial does not depend on the firm's bandwidth:
  ```bash
  cd /c/vt/visualtalk-server-3.4.0
  python scripts/livekit-local.py creds        # creates docker/.env + recordings/
  docker compose -f docker/docker-compose.yml pull
  docker compose -f docker/docker-compose.yml --profile issuer build token-issuer
  ```
- [ ] Dry run on the Windows laptop itself: stack up, one meeting, one phone.
- [ ] Android: add every tester's Google account to Closed testing (D-3) **or**
  build the side-load APK (§6). Confirm one phone can install and join.
- [ ] Print or keep §9 (verification) and §10 (troubleshooting) offline. Firm
  Wi-Fi may not let you reach this repo.

---

## 4. Windows host — the self-hosted stack

### 4.1 Unpack

```bash
mkdir -p /c/vt && cd /c/vt
unzip visualtalk-server-3.4.0.zip
cd visualtalk-server-3.4.0
```

The bundle is allowlist-built: `docker/`, `scripts/livekit-local.py`, the guest
issuer package and a standalone README. It contains no images and no credentials.

### 4.2 Find the LAN IP

PowerShell:

```powershell
Get-NetIPAddress -AddressFamily IPv4 |
  Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
  Format-Table InterfaceAlias, IPAddress
```

Pick the Wi-Fi/Ethernet address that carries the default route. Ignore
`vEthernet (WSL)`, Docker's `172.x`, Hyper-V and VPN adapters. Confirm it answers
from a phone browser later — that is the real test.

### 4.3 Edit `docker/.env`

`creds` creates the file with a fresh random key pair. Change **only** these
lines (the file documents every knob inline):

```bash
LIVEKIT_BIND_ADDR=0.0.0.0          # publish on every Windows interface
LIVEKIT_NODE_IP=192.168.1.42       # <-- the address phones connect to
TOKEN_ISSUER_BIND_ADDR=0.0.0.0     # only if you use --issuer
```

Rules the wrapper enforces, so you do not discover them later: the secret must be
≥ 32 characters, and credentials may not contain `:` or `#`. Leaving
`LIVEKIT_NODE_IP=127.0.0.1` while binding `0.0.0.0` is refused outright — that
combination is the documented cause of "stuck on connecting".

### 4.4 Start and read credentials

```bash
python scripts/livekit-local.py up --issuer
python scripts/livekit-local.py creds --issuer
python scripts/livekit-local.py status
```

`up --issuer` builds and starts `token-issuer` too. Without it, each invitation
admits exactly one guest — fine for a controlled one-phone demo, not for a table
of testers. For later edits to `.env` or the YAML configs use `restart --issuer`;
`up` skips unchanged containers. Never `down` during a meeting.

### 4.5 Windows Firewall

Run PowerShell **as administrator**. First make the Wi-Fi profile private (a
"Public" profile silently blocks inbound LAN traffic):

```powershell
Get-NetConnectionProfile
Set-NetConnectionProfile -InterfaceAlias "Wi-Fi" -NetworkCategory Private

New-NetFirewallRule -DisplayName "VisualTalk LiveKit signal TCP 7880" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 7880 -Profile Private
New-NetFirewallRule -DisplayName "VisualTalk LiveKit ICE TCP 7881"  -Direction Inbound -Action Allow -Protocol TCP -LocalPort 7881 -Profile Private
New-NetFirewallRule -DisplayName "VisualTalk LiveKit ICE UDP 7882"  -Direction Inbound -Action Allow -Protocol UDP -LocalPort 7882 -Profile Private
New-NetFirewallRule -DisplayName "VisualTalk issuer TCP 7883"       -Direction Inbound -Action Allow -Protocol TCP -LocalPort 7883 -Profile Private
```

If Docker Desktop asks to allow its backend, allow it on **Private** networks
only. Do not open mailpit (1025/8025) — it is loopback-only on purpose, and its
messages contain bearer invite links.

### 4.6 Verify before the app is involved

From the Windows host:

```powershell
curl.exe http://127.0.0.1:7880            # LiveKit answers
curl.exe http://192.168.1.42:7880         # the 0.0.0.0 bind is real
curl.exe http://192.168.1.42:7883/health  # {"status":"ok"} (issuer only)
```

From a phone browser on the same Wi-Fi: open `http://192.168.1.42:7880` and
`http://192.168.1.42:7883/health`. **If the phone cannot load those two URLs,
the meeting cannot work — fix networking before touching the app.**

Optional, if the `lk` CLI is installed on Windows: prove signalling + media with
`lk room join --url ws://192.168.1.42:7880 --api-key <key> --api-secret <secret>
--identity echo --room testroom --publish-demo`. If that works and the app does
not, the app's settings are wrong.

### 4.7 What to keep for the debrief

```bash
python scripts/livekit-local.py status
python scripts/livekit-local.py logs livekit | tail -50
```

---

## 5. Windows host — the app

### 5.1 Install

Use the release page's Windows asset: `visualtalk_3.4.0_x64-setup.exe` (NSIS,
per-user) or `visualtalk_3.4.0_x64_en-US.msi` (MSI, easier for managed machines).
Both are **unsigned**: SmartScreen says "Windows protected your PC" → *More info*
→ *Run anyway*. Accept the EULA at first launch.

WebView2 is required. The installer's bootstrapper downloads it once if it is
missing, so the first install needs internet. On a locked-down machine, install
the Evergreen WebView2 Runtime first, then re-run the installer.

### 5.2 Settings → LiveKit (the values that decide the whole trial)

| Field | Value | Why |
| --- | --- | --- |
| LiveKit Server URL | `ws://192.168.1.42:7880` | **The LAN IP, not `127.0.0.1`.** This exact string goes into every invite link. |
| API Key / API Secret | from `creds` | Signs host and guest tokens locally. Never share with guests. |
| Your Identity / Name | your name | Becomes the host's identity and tile label. |
| Guest token issuer URL (optional) | `http://192.168.1.42:7883/v1/token` | Only with `--issuer`. Enables one link for many guests. |

Save. The secret field stays empty on the next visit with a "leave blank to keep"
hint — that is correct, not data loss.

**The one rule that prevents a repeat of the dry run:** open *Copy a single-guest
invite* and read the link. It must contain `url=ws%3A%2F%2F192.168.1.42%3A7880`
(percent-encoded `ws://192.168.1.42:7880`). If it contains `127.0.0.1` or
`cloud.livekit.io`, fix Settings and regenerate the invite before sending it to
anyone.

### 5.3 Start a meeting

Home → **New Meeting**. The meeting window opens at the pre-join screen; camera
and microphone prompts appear. Join. The tile grid is the meeting.

### 5.4 Host controls to demonstrate (desktop only)

Toolbar → **People**: Participants panel with **Mute all**, **Let them speak**,
**Remove**, and the raised-hand queue. Removing a guest also revokes the invite
token they used (`revoke_token_ts`). Screen sharing lives on the toolbar.
**Recording and streaming are Pro-only** (ADR 0008): the CE toolbar has no Record
button, and server-side egress has no UI — do not promise recording.

---

## 6. Android guests

### 6.1 Getting the app onto the phones (decide before the visit)

There is **no public Play listing**: production access was denied 2026-12-09 and
no production release exists. Two workable paths:

**A. Play closed testing (no build; version 3.3.43).**

1. Play Console → Testing → Closed testing → Testers → create/upload an email
   list containing **every Google account that will install the app**.
2. Send each tester the **opt-in link**; they choose *Become a tester* and install.
3. Do this **at least three days ahead** — propagation can take hours and an
   account added on the day may still see nothing.

Caveats: a managed work profile / MDM can block installs; the tester must use the
account you added; **3.3.43 predates the organizer tools** (People / Mute all /
Let them speak / Remove shipped in 3.3.44, never uploaded to Play), so those stay
on the desktop. Side-loading 3.4.0 is the only way to show them on a phone.

**B. Side-load a locally built 3.4.0 APK (needs the build Mac).**

```bash
pnpm android:build      # `tauri android build --apk`: signed release
find src-tauri/gen/android/app/build/outputs -name '*.apk' -newermt '-1 hour'
```

Requires `src-tauri/gen/android/keystore.properties` (restored 2026-12-08); the
build prints the APK path. Copy it to the phone, allow *Install unknown apps*,
install. Play Protect may warn. Never upload this APK to Play — it is signed with
the Play *upload* key.

### 6.2 Joining (same for either path)

1. Connect to the same Wi-Fi as the Windows host. Turn **off** any VPN and any
   "private DNS" that blocks local names.
2. **Do not configure Settings → LiveKit.** A guest needs no credentials; the
   invite carries the URL and their token.
3. Open the app → **Join Meeting** → paste the link → type a display name →
   **Join Now** → allow camera and microphone.
4. Expected: 2–5 s to the meeting, own tile, host tile, audio both ways.

Tapping a `visualtalk://` link from Gmail or a chat app may not work depending on
the app; copy the link and paste it into the Join dialog. That path is always
supported.

---

## 7. Invitations

| Mode | When | Link lifetime |
| --- | --- | --- |
| Direct (no issuer) | one guest, one link | instant invite: **24 h**; scheduled: through the meeting + 2 h (min 24 h, max 30 days) |
| Issuer (`--issuer` + issuer URL) | one link for several phones | same, but each redemption gets a fresh `guest-<uuid>` identity |

- Copy the link with **Copy a single-guest invite** and send it by your own
  channel (email, chat). The app's own email button needs SMTP configured;
  mailpit, when running, is a **sink** — it does not deliver to real inboxes.
- Never send one direct link to two people: the second join disconnects the
  first (`DUPLICATE_IDENTITY`) and the room looks like it holds one guest.
- A link is a bearer credential: whoever holds it can join until it expires.
  Send it when the person is ready, not a day early.

---

## 8. Onsite run sheet (45 minutes)

| Time | Action | Done when |
| --- | --- | --- |
| T-60 min | Arrive, ask for Wi-Fi, connect laptop and one phone. If Wi-Fi is guest-isolated, switch to a phone hotspot **now**. | Phone loads `http://<LAN-IP>:7880` |
| T-45 | Set the Wi-Fi profile to Private; start the stack (`up --issuer` if not already running) | `status` shows livekit + redis healthy (and issuer) |
| T-40 | Read `creds`; open the app; re-read the LAN IP if the network changed and save it in Settings | Invite link contains the LAN IP |
| T-35 | Two-minute self-test: host joins, one phone joins, audio both ways | Two tiles, two-way audio |
| T-30 | Install the app on the guests' phones (closed-test opt-in link or side-loaded APK) | App opens, camera prompt appears |
| T-25 | Organizer starts the meeting; copy the invite (issuer link if several phones) | Room open |
| T-20 | Guests paste the link, type names, join | All phones show the host and each other |
| T-10 | Demo (on the laptop): mute/unmute, chat, raise hand, screen share, **People → Mute all**, **Let them speak**, **Remove** | Each control visibly works |
| T+0 | Hand over: let testers drive. Watch, do not rescue too quickly | Tester completes a join unaided |
| T+15 | Capture feedback (one sentence each), ask the two questions in §13 | Notes recorded |
| T+20 | End the meeting, `status` + logs saved | Evidence folder complete |

**Stop rules.** If the phone cannot reach the server after 10 minutes of
diagnosis, switch to the fallback (§11) instead of debugging in front of the
firm. Do not hand out an API secret to make something work. Do not promise
server-side recording, internet access, or an app-store listing you cannot show.

---

## 9. Verification checklist (run before inviting anyone)

| # | Check | Command / place | Expected |
| --- | --- | --- | --- |
| V1 | Containers healthy | `python scripts/livekit-local.py status` | livekit + redis healthy; issuer healthy if enabled |
| V2 | Local signal | `curl http://127.0.0.1:7880` | HTTP 200 |
| V3 | LAN bind | `curl http://<LAN-IP>:7880` from the host | HTTP 200 |
| V4 | Phone reach | phone browser → `http://<LAN-IP>:7880` | loads (not a timeout) |
| V5 | Issuer health | phone browser → `http://<LAN-IP>:7883/health` | `{"status":"ok"}` |
| V6 | Link carries LAN URL | copy an invite; look at `url=` | percent-encoded `ws://<LAN-IP>:7880` |
| V7 | Host signs locally | click **New Meeting** | meeting window opens quickly; no spinner |
| V8 | Guest path | second device joins the link | tile appears < 5 s |
| V9 | Duplicate identity avoided | two phones on an issuer link | two distinct guest tiles |
| V10 | Audio both ways | speak each way | level meters move, sound heard |
| V11 | Video both ways | camera on both | both tiles show video |

---

## 10. Troubleshooting

| Symptom | Most likely cause | Fix |
| --- | --- | --- |
| Join dialog button says **Connecting…** and never returns | Issuer-backed invite whose issuer is unreachable → 20 s HTTP timeout; or a bad `url=` in the link | On the guest device open `http://<LAN-IP>:7883/health`; fix the issuer URL in Settings and **regenerate** the invite |
| Meeting window opens, then sits on "connecting"/blank tiles for ~15 s and errors | `Room.connect` websocket timeout: the URL in the link is wrong or unreachable from the guest | Decode the link's `url=`; it must be `ws://<LAN-IP>:7880`. Regenerate after fixing Settings |
| Link contains `127.0.0.1` or `cloud.livekit.io` | Settings were saved with a loopback/dashboard host — the dry-run failure | Save `ws://<LAN-IP>:7880` (or `wss://<project>.livekit.cloud`), then regenerate every invite |
| Phone cannot load `http://<LAN-IP>:7880` at all | AP/client isolation, guest VLAN, wrong IP, or Public firewall profile | Switch to a phone hotspot; or set the Wi-Fi profile to Private; or use the cloud fallback |
| Host works, phone hangs | `LIVEKIT_NODE_IP` still `127.0.0.1`, or UDP 7882 blocked | Set `LIVEKIT_NODE_IP=<LAN IP>`, `LIVEKIT_BIND_ADDR=0.0.0.0`, `restart`; add the firewall rules (§4.5) |
| Video works, audio one-way or silent | UDP 7882 dropped; muxed-port NAT quirk | Allow UDP 7882 inbound; retry; as a last resort `up --host` (Docker Desktop ≥ 4.34 with host networking) |
| Second guest joins and the first disappears | The same **direct** link was used twice (`DUPLICATE_IDENTITY`) | Use the issuer (one shared link) or send one direct link per guest |
| Two tiles carry the same name | Display-name labels, not identities | Not a bug; identities are distinct. Rename in the pre-join name field |
| "Unknown publisher", install blocked | Unsigned installer (by design) | *More info → Run anyway*; or pre-clear with the firm's IT; the SHA-256 is on `/downloads/` |
| App opens blank / never renders | WebView2 missing or blocked | Install the Evergreen WebView2 Runtime, then restart the app |
| Camera black on Windows | Windows privacy setting or another app holds the camera | Settings → Privacy → Camera → allow desktop apps; close Teams/Zoom; reload |
| Chat/files arrive; media does not | Media path blocked while signalling (TCP 7880) works | Firewall UDP 7882; then TCP 7881 fallback; then hotspot |
| Record button is missing | CE does not include recording — it is Pro-only (ADR 0008) | Nothing to fix in CE; do not promise recording |
| Guest sees "invalid invitation" | Link truncated by the mail client, or expired | Resend the full link as plain text; instant invites last 24 h |

### Diagnose in this order (never skip a step)

1. Phone browser → `http://<LAN-IP>:7880` (network).
2. Phone browser → `http://<LAN-IP>:7883/health` (issuer).
3. Decode the invite's `url=` (link correctness).
4. `lk room join --publish-demo` from the host (server + media).
5. Only then suspect the app.

---

## 11. Fallbacks

| Fallback | When | What changes |
| --- | --- | --- |
| **Phone hotspot** | Firm Wi-Fi isolates clients | Windows + phones on the hotspot; re-read the LAN IP; set the profile to Private |
| **LiveKit Cloud** | No usable LAN, internet available | Settings URL `wss://<project>.livekit.cloud` + that project's key/secret; no firewall rules; **regenerate invites** |
| **Mac as host** | The Windows stack misbehaves | The documented, verified configuration (`docker/README.md` §Verified) with the same Settings rules |
| **One phone, one guest** | Issuer unavailable | Direct invite (24 h) to a single tester; no shared link |

Any fallback changes the URL in Settings — **old invite links keep the old,
broken URL**. Regenerate them.

---

## 12. What to disclose to the firm (honesty list)

Say these before they test; none of them is a surprise to discover later.

- **Unsigned binaries.** Windows will warn "unknown publisher". There is no
  Microsoft Store package and no paid code-signing certificate yet. (A Store
  account is in verification, but no MSIX listing exists — it changes nothing
  for this trial.)
- **Community Edition only.** The Pro edition (encrypted chat and files) is not
  released; this trial tests the free edition.
- **Your server, your LAN.** The Windows laptop *is* the video server; nothing
  is uploaded to VisualTalk. If the laptop sleeps, closes or leaves the network,
  the meeting ends. There is no TURN relay, so it will not cross networks.
- **Different app versions.** Desktop is 3.4.0. Android is either closed-test
  **3.3.43** or a side-loaded 3.4.0 APK — there is **no public Play listing**, so
  "search for it on Play" will fail. 3.3.43 has no organizer tools; say which
  build they are getting.
- **No recording in this trial.** Recording and streaming are Pro features
  (ADR 0008); the CE toolbar has no Record button, and server-side egress has no
  UI. Do not offer to record the meeting.
- **Data handling.** Chat/files are not end-to-end encrypted in CE; they pass
  through your own LiveKit server, which you control. Say what you will do with
  the chat history and delete it after the debrief if asked.
- **What you are asking from them.** 45 minutes, one phone each, and one honest
  sentence about what broke or felt wrong.

---

## 13. Evidence to capture

Per `docs/play-tester-feedback-kit.md`, plus the technical facts that make a
report actionable:

- [ ] App versions on every device (desktop: Settings; Android: app info screen
  or the installed APK name).
- [ ] Screenshot of the working tile grid and of any failure state.
- [ ] `python scripts/livekit-local.py status` output at the end.
- [ ] `python scripts/livekit-local.py logs livekit | tail -100` saved to a file.
- [ ] The invite link used, **with the token redacted** (keep `url=`, `room=`,
  drop `token=`), so a report can be reproduced without leaking a credential.
- [ ] One sentence per tester: what they expected, what happened.
- [ ] The two questions: "Would you use this for a real 30-minute meeting?"
  and "What stopped you?" — verbatim answers, not paraphrases.

---

## Appendix — printable TODO

**D-7 (at home)**

- [ ] Confirm the visit: date, people, phones, Wi-Fi policy (§2 questions).
- [ ] Download app + server zip; verify SHA-256.
- [ ] Install Docker Desktop, Python 3, Git for Windows on the Windows laptop.
- [ ] Pre-pull images; pre-build `token-issuer`.
- [ ] Android install path ready: tester accounts added to Closed testing **or**
  a signed 3.4.0 APK built and copied to the phones.
- [ ] Dry run stack + app + one phone on that laptop.

**D-1**

- [ ] `python scripts/livekit-local.py up --issuer` and leave it running.
- [ ] Test the phone on the laptop's own network; note the LAN IP.
- [ ] Charge phones/laptop; pack a USB-C cable and a 4G hotspot phone.
- [ ] Print §9 and §10.
- [ ] Prepare one honest one-page summary of what the app is.

**Day of**

- [ ] New network → new LAN IP → update `docker/.env`, `restart --issuer`, and
  **Settings → LiveKit URL**, then regenerate invites.
- [ ] Firewall rules for the new profile.
- [ ] Run V1–V11 with your own phone before the firm's people join.
- [ ] Capture evidence (§13).

**After**

- [ ] `down` the stack; `docker/recordings/` should be empty (nothing records in CE).
- [ ] Turn note into the feedback log; file a repo issue per real defect with the
  redacted link and logs.
- [ ] If the URL/issuer mistake recurs, extend this runbook rather than relying
  on memory.