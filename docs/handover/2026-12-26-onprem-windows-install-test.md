# VisualTalk — on-prem install test, Windows leg (run 2026-12-26)

The macOS leg of the self-hosted server stack was verified earlier (see
`docker/README.md` ▸ Verified configuration). This is the Windows leg: the same
install a customer would do, driven from the **release artifact** rather than the
repository, on a machine that had never run the stack.

Test host: Windows 11 (10.0.26200), WSL 2.6.3.0 / kernel 6.6.87.2, Python
3.12.0, 8 cores / 31.6 GB, Docker Desktop 4.103.0 after the upgrade below.
Result: **the stack works on Windows** — signalling, media, recording, the
guest-token issuer and (for the first time anywhere) the mail sink. Eleven
findings: nine fixed in code or docs, one mitigated with a warning (Windows
ACLs), one left open (the issuer image carries the app's UI dependencies). The
full table with evidence is in `docker/README.md` ▸ Verified configuration ▸
Windows leg.

## What was run

```
python scripts/package-server-stack.py            # -> visualtalk-server-3.3.44.zip
Expand-Archive ... C:\_dev\onprem-win-test        # clean directory, outside the repo
python scripts/livekit-local.py up                # first run: .env + build + healthchecks
python scripts/livekit-local.py creds / status
python scripts/livekit-local.py up --recording    # egress (2.5 GB image)
python scripts/livekit-local.py smoke --recording # failed once cold, then passed
python scripts/livekit-local.py up --issuer       # build + health + functional checks
python scripts/livekit-local.py up --messaging    # first ever run of this profile
python scripts/livekit-local.py restart --host    # LAN mode: healthy but unreachable
python scripts/livekit-local.py restart / down
```

Evidence for every bullet lives in `docker/README.md` ▸ Verified configuration ▸
Windows leg, including the recording's parsed boxes (`avc1` 1280x720 + `mp4a`,
24.23 s) and the issuer's token claims.

## Changes to this machine (outside the repo)

Done to get a daemon at all; revert if unwanted.

1. **Docker Desktop 4.19.0 (2023) → 4.103.0**, via
   `winget install --id Docker.DockerDesktop -e --silent --force`. The old build
   could no longer start its VM: `wsl-bootstrap` was launched with
   `--base-image /c/Program Files/...` and neither `/c` nor `/mnt/c` exists in the
   `docker-desktop` distro under WSL 2.6.3, so `dockerLifecycleServer` never
   appeared. Engine 29.10.2 / Compose v5.8.1 now (the repo needs ≥ 2.24.4 for
   `compose.host.yml`).
2. `%APPDATA%\Docker\settings-store.json`: `EnableIntegrationWithDefaultWslDistro`
   `true` → **`false`**, and `MemoryMiB` 2048 → **8192**, `SwapMiB` 1024 →
   **2048**. After the upgrade Docker Desktop still failed with
   `getting list of WSL2 integrated distros: context deadline exceeded`, because
   the default distro (Ubuntu-22.04) takes **43 s** to answer and reports
   "Failed to start the systemd user session". Integration is not needed to run
   containers. Backup: `settings-store.json.bak-onprem-test`.
   **Ubuntu-22.04's broken systemd user session is still broken** — unrelated to
   this repo, but it will bite anything else that waits on that distro.
3. Installed nothing else system-wide. `lk.exe` 3.0.2 was downloaded to
   `C:\_dev\onprem-win-test\tools` (test directory, not the repo) and used only
   for the session; `docker` was already added to the machine `PATH` by the
   Docker Desktop installer.

## Repo changes

- `scripts/package-server-stack.py` — reconfigure stdout/stderr to UTF-8 so the
  `✓`/`❌` markers do not crash a cp1252 console *after* the zip was written
  (the checksum line was being lost and the step exited 1).
- `scripts/livekit-local.py` — missing `docker`/`lk`/`openssl` now produce one
  readable message with per-platform install hints instead of a
  `FileNotFoundError` traceback; `smoke` retries the publisher once after the
  cold-start signal timeout; `up`/`restart` warn that `--host` is the VM's
  namespace on Windows/macOS; files holding secrets print the `icacls` command
  because `chmod 600` is a no-op on Windows; `down` now selects every compose
  profile (it used to leave egress/mailpit/token-issuer running); and the
  `.env` validation the README always claimed exists is now actually
  implemented (`validate_env()`, called from `up`, `restart` and `smoke`), and
  `creds`/`status` create `docker/.env` on a fresh clone as documented.
- `docker/README.md`, `docker/bundle-readme.md` — Windows requirements
  (`python`, not `python3`; where to get `openssl`/`lk`), the host-networking
  trap, the `.env` ACL reality, six new Troubleshooting rows, and the Windows
  leg under Verified configuration.

No app code, no Rust, no lockfiles touched.

## Later the same day: rebase to 3.4.3, QR, Gmail, the blank window, the installer

The owner configured **Gmail SMTP** in Settings → Invitations instead of the
mailpit sink, sent real invitations, and confirmed the **QR handoff works on a
phone** — both after rebasing this branch onto `origin/main` (119 commits,
v3.4.0–v3.4.3; our work replayed cleanly as `8a7c6dd`). Two more defects came
out of that session and are committed on top:

- `a808972` — the **blank, then hanging, meeting window on Windows** (finding 12).
  Root-caused with WebView2 remote debugging (`--remote-debugging-port=9222` plus
  a ~90-line stdlib CDP client, `C:\_dev\cdp-eval.py`, which can also click
  buttons in a window whose own devtools cannot open): the meeting webview sat at
  `about:blank` because `open_meeting_window` is a synchronous Tauri command and
  therefore ran on a worker thread. Fixed by hopping to the main thread, for the
  meeting window and for the screen-share presenting-frame overlay.
- `020ad96` — the new upstream **`scripts/onprem-install.py` was unrunnable on
  Windows** (finding 13): cp1252 console crash on its own markers, and a Docker
  false-negative from Docker Desktop's extensionless `docker` shim.

The owner then ran the wizard for real (`run --yes --no-app`, Tailscale Path B,
`100.72.180.126`) and took an iPhone onto the tailnet. Two blockers surfaced, in
order:

- **Windows Firewall** dropped the phone's inbound signalling: the only
  `com.docker.backend` inbound rules ship disabled and Public-only, while the
  Tailscale adapter sits on the Private profile. Added two enabled inbound
  allow rules scoped to `100.64.0.0/10` (TCP 7880+7881, UDP 7882). The wizard
  warns about this but cannot do it unattended.
- **iOS App Transport Security**, which no firewall rule can fix: neither
  `Info.plist` nor `Info-pro.plist` sets any `NSAppTransportSecurity` key, so the
  iPhone app refuses cleartext `ws://` to any non-localhost host — LAN and
  tailnet alike — with the generic "Load failed". `docs/on-prem-livekit-remote-guests.md`
  §6 presents `ws://` inside the VPN as the Path B shape, which is true for
  Android and desktop and false for iOS. This is a security-posture decision
  (blanket `NSAllowsArbitraryLoads`, `NSAllowsLocalNetworking` for LAN only, or
  wss-only iOS), so it is parked here rather than decided in passing; note that
  ATS exception domains cannot be IP addresses, and self-signed `wss://` fails
  ATS trust too, so Path A needs a real CA certificate to be the iOS-clean route.
  **Decided the same evening (owner): ship `NSAllowsArbitraryLoads`** in both
  plists — [ADR 0021](../decisions/0021-ios-cleartext-self-hosted-servers.md).
  Consequence to remember: the key only reaches a phone in a **new iOS build**
  (development install or TestFlight) from a tree containing the ADR, so the
  field-test iPhone stays broken until the app is rebuilt on the Mac. The ADR
  also names the mirror-image gap on Android: release builds ship no cleartext
  exception either, so a Play-build phone fails Path B the same way until a
  `network_security_config.xml` lands.

**20:48 — it worked.** With Tailscale installed on the Mac (so the iOS dev
webview had a routable `TAURI_DEV_HOST`) and the iPhone on 5G with the VPN on,
room-6176 carried two-way video between the Windows desktop app and the phone.
The server log records the proof line: `participant active`,
`connectionType: udp`, `clientInfo os=iOS 18.7 / iPhone / WKWebView`, selected
server candidate `udp4 host 100.72.180.126:7882`, connect 267 ms. That is ADR
0020's real-network spike and the last unproven row of the on-prem matrix;
recorded in `docs/on-prem-livekit-remote-guests.md` §7 and in ADR 0020 itself.
Still open afterwards: release-Android cleartext parity (the ADR 0021
follow-up), same-Wi-Fi LAN joining, the Chrome compositor path on Windows, and
a store/TestFlight iOS upload that carries 0021 — the phone in this test ran a
development build from the Mac.

The installer was then validated **without mutating anything**: `plan`,
`run --vpn none` (prints the Path A publish runbook), `onprem-path-b-vpn.py
check` against the live loopback stack (correctly verdicts "not the Path B
shape" and names the LAN address), `selftest` 11/11, and the
`VT_ONPREM_PLATFORM=macos` preview. A real `run` is deliberately deferred:

- its step 5/6 installs the desktop app **from the latest GitHub release
  (3.4.3), which does not contain `a808972`** — running it today would reinstall
  the blank-window bug on this PC;
- the Tailscale branch needs the owner's browser sign-in;
- Docker Desktop's engine **auto-pauses after 5 min idle** and woke in up to
  106 s here, longer than the installer's 10 s daemon probe. `wait_for_docker`
  retries for 180 s so a real run survives it, but expect the first probe after
  idle to look like a failure. Disabling auto-pause in Docker Desktop's settings
  removes the wart for day-to-day use.

## Still open

1. **The issuer image ships the app's UI dependencies.** Building
   `visualtalk/guest-token-issuer:local` installs the *root* workspace project as
   well, so `/app/node_modules` is 86.4 MB / 30 packages and contains `solid-js`,
   `livekit-client`, `rxjs`, `@tauri-apps/plugin-*` — none of which the issuer
   imports (it needs only `livekit-server-sdk`). Measured in-container:
   `--filter=!visualtalk` changes nothing (identical result), while
   `pnpm --filter=@visualtalk/guest-token-issuer deploy --prod /tmp/deploy` gives
   **8.5 MB / 6 packages** with `src/server.js` importing cleanly. Fixing it
   means restructuring `packages/guest-token-issuer/Dockerfile` around
   `pnpm deploy` (new layout + new `CMD`) and re-verifying the `issuer` profile,
   so it was deliberately left out of this session. Not Windows-specific — it
   affects every platform, and it is worth doing for a bundle whose pitch is a
   minimal auditable footprint.
2. **Mailpit-from-app remains unexercised; the real-provider path is proven.**
   The certificate was added to the user Root store during this session
   (`certutil -user -addstore Root docker\mailpit\localhost.crt` succeeded) and a
   native SChannel SMTP send validated it, but the owner then configured **Gmail**
   in Settings → Invitations and sent real invitations through that. So the
   app→mailpit hop specifically (lettre + SChannel against the self-signed cert)
   is still the one link never clicked end to end.
3. **Not exercised on Windows:** the Chrome compositor path
   (`enable_template_sdk: false`), the app UI itself, and LAN/phone joining. The
   last one is blocked by the host-networking question below.
4. **`--host` on Windows is unproven rather than disproven.** Docker Desktop's
   host networking feature was disabled on this machine, and with it off the mode
   is silently useless (containers healthy, server answering inside the VM,
   nothing reachable from Windows). Whether enabling
   Settings ▸ Resources ▸ Network ▸ host networking makes LAN mode actually work
   on Windows is the natural next test. It needs a second device on the LAN: this
   host does have Wi-Fi (`172.16.0.12`, adapter "Wi-Fi 3") alongside the
   vEthernet/VirtualBox/VMware adapters, so a phone on that network could be used
   — but try **bridge** mode first (`LIVEKIT_BIND_ADDR=0.0.0.0` plus
   `LIVEKIT_NODE_IP=172.16.0.12`), since `--host` exposes nothing to Windows at
   all and bridge mode is what the app on the same machine already uses.
5. **Root cause of the cold-start join timeout was not isolated.** The retry now
   masks a reproducible symptom: the first `lk room join` after `up` exceeded the
   client's 5 s connect timeout, and a *later* join into a brand-new room took
   387 ms. If it matters, capture it with `LIVEKIT_LOG_LEVEL=debug` and
   `pion_level: debug` on a fresh `up`.

## Left on this machine

- `C:\_dev\onprem-win-test\` — the unzipped bundle, its generated `docker/.env`
  (a throwaway loopback key pair), three test recordings, `lk.exe`, and the
  throwaway probe scripts (`mp4info.py`, `issuer-check.py`, `mail-check.py`,
  `ws-check.py`, `pnpm-probe*.sh`). **Deleted** at the end of this session, along
  with every container (`down` → zero containers, network removed); nothing in
  the repo referenced it. Recreate it from the zip to repeat the run.
- **Still present:** the pulled/built images in Docker Desktop —
  `livekit/egress:v1.15.0` (2.5 GB), `visualtalk/livekit-server:v1.13.10-local`
  (90 MB), `visualtalk/guest-token-issuer:local` (367 MB), `redis:7-alpine`
  (39.6 MB), `axllent/mailpit:v1.33.1` (36.1 MB). ~3.2 GB; keep them to make the
  next run fast, or `docker rmi` them to reclaim the space. Docker Desktop itself
  was left running.
- `product-release/visualtalk-server-3.3.44.zip` (git-ignored) — rebuilt with the
  fixed packaging script; regenerate before any release. Note it predates the
  rebase: after a release cut, rebuild it from the current tree.
- **Debug affordances still live on this box.** The running app session was
  started with `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--enable-logging
  --log-file=C:\_dev\webview2-console.log --remote-debugging-port=9222`; the port
  is loopback-only but it *is* a debugger attached to the app, so relaunch the
  app from a plain terminal (without that variable) once debugging is done.
  Helpers in `C:\_dev\`: `cdp-eval.py` (inspect/click any window over CDP),
  `mint-token.py` (mints a participant token + `visualtalk://join` deep link),
  `probe-docker.py`, `scan-cp1252.py`, plus the `vt-desktop*.log` and
  `webview2-console.log` captures.
