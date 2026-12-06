# Media E2EE feasibility — Phase 0 results

Status: **matrix complete — iOS GO, Android GO, Windows GO, macOS NO-GO today,
Linux WebKitGTK NO-GO (that engine ships without WebRTC at all).** The macOS leg
needs an upstream WebKit fix; the Linux leg needs a WebKitGTK build with
`WEB_RTC` enabled. Windows desktop was the last leg (2026-12-06) and is the only
*desktop* shell that passes today — and, unlike Android, it needs no legacy
fallback. See §2.2 and
[ADR 0014](decisions/0014-windows-media-e2ee-go.md). Companion to the battlecard
in `Business Plan/market-section.md`. Nothing here changes product behaviour: the
probe is dev-only tooling (see §5).

## 0. Why this exists

Jitsi can point at a free "E2EE calls" toggle; VisualTalk Pro's E2EE covers
chat & files while call media traverses the SFU under DTLS-SRTP. Phase 0
answers the only question that matters before any design work: **can
VisualTalk's actual webview shells run WebRTC Encoded Transform (the sole web
API for media E2EE) end-to-end today?**

## 1. Method

- `src/lib/e2eeProbe.js` + `src/components/E2eeProbePanel.jsx`:
  - **0a** static detection: `RTCRtpScriptTransform`, `RTCRtpSender/Receiver.transform`,
    window+worker WebCrypto, module-worker load, and a direct init/initAck
    handshake with the SDK's own transform worker.
  - **0b** spike: two LiveKit rooms in one webview against the loopback server
    (`scripts/livekit-local.py`), shared static key, **synthetic media**
    (canvas video + WebAudio audio, no camera/mic permission), E2EE on before
    publish; measures rendered (⇒ decrypted) frames on the receiving room for
    camera and screen-share tracks, plus local `MediaRecorder` coexistence.
- Entry points (all stripped from default builds via `PROBE_ENABLED`):
  Settings → Diagnostics tab, or `?mode=e2ee-probe` route; headless macOS runs
  use `scripts/wkwebview-e2ee-probe.swift` (real WKWebView, results on stdout)
  and Windows runs use `scripts/webview2-e2ee-probe.mjs` (Chrome DevTools
  Protocol, same stdout/stderr/exit-code contract; drives either the real Tauri
  shell or bare Edge — see §2.2).
- Authoritative bundle: **production** (`VITE_ENABLE_PROBE=1 pnpm build` +
  `pnpm preview`). The Vite dev server pre-bundles deps and breaks the SDK
  worker path independently of the engine — dev results are not comparable.
- The Linux leg needed neither bundle nor server: 0a there was measured with a
  throwaway PyGObject harness driving `WebKit2 4.1` directly (§2.1), because
  that engine exposes no `RTCPeerConnection` at all, so no bundle could change
  the answer.

## 2. Results

| Shell | 0a API surface | 0b round trip | Verdict |
| --- | --- | --- | --- |
| macOS WKWebView (headless runner, prod bundle, 2026-12-03) | **PASS** — `RTCRtpScriptTransform`, sender/receiver `.transform`, window+worker WebCrypto, module worker, SDK `isE2EESupported` all true; SDK worker init/initAck handshake **ok** | **NO-GO** — `connect()` stalls after `SignalConnected`; JS main thread stops (stall timer and 120 s watchdog never fire) | **NO-GO today** |
| Linux WebKitGTK 4.1 (PyGObject harness 2026-12-04; confirmed in the release binary 2026-12-05; Ubuntu 24.04, WebKitGTK 2.52.6) | **FAIL** — zero `RTC*` globals on `window`: no `RTCPeerConnection`, no `RTCRtpSender`/`RTCRtpReceiver`, no `RTCDataChannel`, no `RTCRtpScriptTransform`, *with* `WebKitSettings.enable-webrtc=true` + `enable-media-stream=true`. `MediaStream`, `MediaStreamTrack`, `MediaRecorder`, `MediaDevices` are present and `getUserMedia` raises a real permission request, so the settings do reach the web process | **not runnable** — no `RTCPeerConnection` means LiveKit cannot create a peer connection, so 0b was never attempted (no bundle, no loopback server needed to know the answer) | **NO-GO** — the shell has no WebRTC; see §2.1 and [ADR 0013](decisions/0013-linux-webrtc-gap.md) |
| iOS WKWebView (simulator, 2026-12-03) | **PASS** | **GO** — encrypted camera (69 frames) + screen-share (75 frames) decrypted and rendered, local MediaRecorder captured 409 KB alongside, zero errors | **GO** |
| Android System WebView (emulator, 2026-12-03) | Partial: no `RTCRtpScriptTransform` on WebView/Chrome 133, but SDK `isE2EESupported` true via legacy insertable streams; worker handshake ok | **GO** — via the legacy insertable-streams path: encrypted camera (65 frames) + screen-share (67 frames) decrypted and rendered at `ws://10.0.2.2:7880`, recorder 565 KB alongside, zero errors | **GO** |
| Windows WebView2 (**real Tauri release binary**, 2026-12-06; Evergreen runtime 156.0.4314.50, Windows 10 x64) | **PASS** — `RTCRtpScriptTransform`, sender/receiver `.transform`, window+worker WebCrypto, module worker, SDK `isScriptTransformSupported` and `isE2EESupported` all **true**; SDK worker init/initAck handshake **ok**; `isTauri` true, and the `http://tauri.localhost/` origin is a secure context (`crypto.subtle` present) | **GO** — encrypted camera (74 frames) + screen-share (74 frames) decrypted and rendered, local MediaRecorder captured 904 KB alongside, zero errors; both rooms connected and enabled E2EE on the first attempt | **GO** — the only desktop shell that passes, and (unlike Android) on the standard `RTCRtpScriptTransform` API with no legacy fallback; see §2.2 and [ADR 0014](decisions/0014-windows-media-e2ee-go.md) |
| Chrome control (Edge/Chromium 156.0.4314.50, prod bundle, 2026-12-06) | **PASS** — identical to the WebView2 row above (the Evergreen runtime and Edge are the same Chromium build here) | **GO** — camera 75 + screen 74 frames, recorder 912 KB, zero errors | n/a — control run, closes the "manual Chrome check" line |

### macOS stall signature (repro)

```
VITE_ENABLE_PROBE=1 pnpm build && pnpm preview &
python3 scripts/livekit-local.py up
swift scripts/wkwebview-e2ee-probe.swift \
  "http://localhost:4173/?mode=e2ee-probe&auto=1&url=ws://localhost:7880&key=<KEY>&secret=<SECRET>&room=e2ee-probe"
```

Console trace stops at `probe-a signal connected`; without a worker instance
the same build fails fast instead ("worker is missing"), so the stall sits in
the Encoded-Transform wiring path, not in signalling. The isolated minimal
repro ladder, the data to capture and the draft upstream reports are written up
in [webkit-macos-e2ee-stall-report.md](webkit-macos-e2ee-stall-report.md) —
still to be run on the mac.

### 2.1 Linux WebKitGTK: no WebRTC — the upstream default, not an Ubuntu quirk (2026-12-04)

Why this leg exists at all: Linux desktop is a shipped, publicly advertised
target (`pnpm linux:build`; `.deb`/`.rpm`/AppImage on `site/downloads/`), and
Tauri v2 on Linux links **webkit2gtk-4.1** (`webkit2gtk` crate 2.0.2, `wry`
0.57.0 in `src-tauri/Cargo.lock`). A `WebKit2 4.1` PyGObject harness therefore
drives the same engine, so 0a needed no Rust toolchain and no app build.

Measured on Ubuntu 24.04, `libwebkit2gtk-4.1-0` **2.52.6-0ubuntu0.24.04.2**:
`window` carries **no `RTC*` global at all**, even with `enable-webrtc=true`.
That is a different failure from macOS — there is no Encoded-Transform question
to ask, because there is no peer connection to attach a transform to. 0b is not
just NO-GO, it is not runnable, so this leg needed neither a production bundle
nor the loopback server.

Why we believe this is the build and not the harness:

- The same harness proves settings reach the web process: `enable-media-stream`
  makes `getUserMedia({audio:true})` raise a real `UserMediaPermissionRequest`,
  and `MediaStream`, `MediaStreamTrack`, `MediaRecorder`, `MediaDevices` are all
  on `window`. WebKit installs the interface under
  `[Conditional=WEB_RTC, EnabledBySetting=PeerConnectionEnabled]`, and
  `webkit_settings_set_enable_webrtc()` maps straight to
  `WebPreferences::setPeerConnectionEnabled` — we set the right flag, so the
  `Conditional` half must be off.
- Identical result on a real secure origin (`https://example.com`), not only via
  `load_html` with an `http://localhost/` base, so it is not a
  secure-context artefact.
- Implementation strings are absent from `libwebkit2gtk-4.1.so.0.21.10`:
  `createOffer`, `setLocalDescription`, `addTransceiver`, `sdpMid`,
  `generateCertificate`, `webkitRTCPeerConnection`, `nice_agent`, `webrtcbin`
  and `application/sdp` all score **zero** hits. The method is calibrated on
  the same binary: `querySelector` 10 hits, `requestAnimationFrame` 5,
  `MediaRecorder` 22, `MediaStream` 104.
- **Root cause, verified from the upstream and distro build definitions
  (2026-12-04):** WebRTC is an *experimental, off-by-default* feature of
  WebKit's GTK port, and no mainstream distribution turns it on.
  - WebKit `Source/cmake/WebKitFeatures.cmake`:
    `WEBKIT_OPTION_DEFINE(ENABLE_WEB_RTC "Toggle WebRTC support" PRIVATE OFF)`,
    `WEBKIT_OPTION_DEPEND(ENABLE_WEB_RTC ENABLE_MEDIA_STREAM)`, and
    `ENABLE_EXPERIMENTAL_FEATURES "Enable experimental features" PRIVATE OFF`.
  - WebKit `Source/cmake/OptionsGTK.cmake`:
    `WEBKIT_OPTION_DEFAULT_PORT_VALUE(ENABLE_WEB_RTC PRIVATE ${ENABLE_EXPERIMENTAL_FEATURES})`
    — the GTK default therefore inherits **OFF**. That is precisely the split we
    measured: media-stream on (WebRTC's dependency), WebRTC off.
  - **Survey of every build definition reachable from here (all fetched
    2026-12-04, none enables it):** Ubuntu `webkit2gtk` `debian/rules` for
    noble, plucky, questing and devel (Launchpad `ubuntu/+source/webkit2gtk`);
    Debian `webkit` `debian/rules` for unstable, experimental and development;
    Fedora `webkitgtk.spec` (rawhide, which also has no
    `webrtc-audio-processing` build requirement); Arch `webkit2gtk-4.1`
    PKGBUILD; and the GNOME Flatpak runtime's `gnome-build-meta`
    `elements/sdk/webkitgtk.bst`. None passes `-DENABLE_WEB_RTC=ON` or
    `-DENABLE_EXPERIMENTAL_FEATURES=ON`.
  - **So Flatpak is not a workaround** — the GNOME runtime builds WebKitGTK
    with the feature off as well. Only openSUSE is undetermined (its OBS API
    requires authentication).
  - Corroborating Ubuntu detail: noble packages only
    `libwebrtc-audio-processing1` 0.3.1, not the 1.x API modern WebKit needs for
    the WebRTC audio path, so switching the feature on is not a one-line flag.

Repro (verified 2026-12-04, exit 0). Nothing is installed and no runner script
is committed — this snippet is the artefact:

```bash
# Ubuntu 24.04 + WebKitGTK 2.52.6. The env/WEBKIT_DISABLE_DMABUF_RENDERER
# workarounds below are explained after the snippet.
env -u GTK_PATH -u GTK_EXE_PREFIX -u GTK_IM_MODULE_FILE -u GIO_MODULE_DIR -u GTK_MODULES \
  GDK_BACKEND=x11 WEBKIT_DISABLE_DMABUF_RENDERER=1 python3 - <<'PY'
import gi
gi.require_version("Gtk", "3.0")
gi.require_version("WebKit2", "4.1")
from gi.repository import Gtk, WebKit2, GLib

settings = WebKit2.Settings(enable_webrtc=True, enable_media_stream=True)
view = WebKit2.WebView.new_with_settings(settings)
view.connect("permission-request", lambda v, req: (req.allow(), True)[1])

JS = ("JSON.stringify({"
      "rtcGlobals:Object.getOwnPropertyNames(window).filter(function(n){return /^RTC/.test(n)}),"
      "peerConnection:typeof RTCPeerConnection,"
      "scriptTransform:typeof RTCRtpScriptTransform,"
      "mediaStream:typeof MediaStream,"
      "mediaRecorder:typeof MediaRecorder})")

def on_done(v, result, *_):
    print("RESULT", v.run_javascript_finish(result).get_js_value().to_json(0), flush=True)
    Gtk.main_quit()

def on_load_changed(v, event):
    if event == WebKit2.LoadEvent.FINISHED:
        v.run_javascript(JS, None, on_done, None)
    return False

view.connect("load-changed", on_load_changed)
view.load_html("<html><body>x</body></html>", "http://localhost/")
window = Gtk.Window(); window.add(view); window.set_default_size(320, 240); window.show_all()
GLib.timeout_add_seconds(30, Gtk.main_quit)
Gtk.main()
PY
# => RESULT "{\"rtcGlobals\":[],\"peerConnection\":\"undefined\",\"scriptTransform\":\"undefined\",
#            \"mediaStream\":\"function\",\"mediaRecorder\":\"function\"}"
```

Two Linux-shell gotchas any future runner (and CI) must handle:

- VS Code's snap exports `GTK_PATH`, `GTK_EXE_PREFIX`, `GTK_IM_MODULE_FILE`,
  `GIO_MODULE_DIR` and `GTK_MODULES` into every integrated terminal; a host
  GTK/WebKitGTK process then loads snap `core20` libraries and aborts with
  `symbol lookup error: …/libpthread.so.0: undefined symbol: __libc_pthread_init`.
  Unset them, or run outside the snap terminal.
- On this NVIDIA GPU (`10de:1f82`) WebKitGTK aborts during startup with
  `Could not create GBM EGL display: EGL_NOT_INITIALIZED` unless
  `WEBKIT_DISABLE_DMABUF_RENDERER=1` is set. Ubuntu carries a
  `disable-nvidia-dmabuf.patch` for this exact bug in 2.52.6-0ubuntu0.24.04.2,
  but the env var is still needed here.

**Confirmed in the real shipping shell (2026-12-05).** The toolchain later
appeared on this box (rustup, nvm-managed Node, and the GTK/WebKit dev
packages), so the Linux leg no longer rests on inference:
`pnpm exec tauri build --bundles deb` produces
`visualtalk_3.3.44_amd64.deb` (15.90 MiB — the same footprint as the published
installer), and the release binary launches on Ubuntu 24.04: window mapped,
`WebKitWebProcess`/`WebKitNetworkProcess` spawned, empty stderr. With a
probe-enabled bundle (`VITE_ENABLE_PROBE=1`, plus a throwaway `replaceState`
in the built `index.html` to reach the probe route) the 0a panel *inside that
binary* reports:

| 0a check | value in the Tauri Linux release binary |
| --- | --- |
| `RTCRtpScriptTransform`, `RTCRtpSender.transform`, `RTCRtpReceiver.transform` | false, false, false |
| `WebCrypto (window)`, `WebCrypto (worker)` | true, true |
| LiveKit `isScriptTransformSupported`, `isE2EESupported` | false, false |
| module worker (own ping), SDK worker `initAck` | ok, ok |
| Tauri shell | true |

— the same gap, in the artifact a user would install. Note `isE2EESupported`
is false here, unlike Android: WebKitGTK has neither script transforms nor the
legacy insertable-streams path. Three side findings from this run:

- **A second gate, in our own stack.** `wry` 0.57.0's `set_webview_settings()`
  enables webgl, webaudio, navigation gestures, clipboard and page cache but
  never calls `webkit_settings_set_enable_webrtc()` or
  `set_enable_media_stream()`; neither `tauri` 2.12.3 nor `tauri-runtime-wry`
  2.12.1 mentions WebRTC anywhere (checked in the vendored crate sources).
  So even a distro WebKitGTK built with `WEB_RTC=ON` would keep
  `RTCPeerConnection` hidden from a Tauri app unless the app flips the setting
  itself through `with_webview`. Both gates have to move before Linux calls
  can exist.
- **The probe crashed on exactly this shell.** `detectEncodedTransform()` read
  `RTCRtpSender` as a bare identifier, which is a `ReferenceError` where the
  constructor does not exist — the panel rendered but 0a never reported
  anything. Fixed to look the constructors up on `globalThis`; the table above
  is post-fix. A nice illustration of the point: the only shell that could
  break the probe was the one with no WebRTC at all.
- The NVIDIA/DMABUF trap listed above did **not** reproduce in the real app —
  it ran fine without `WEBKIT_DISABLE_DMABUF_RENDERER=1`; only the ad-hoc
  PyGObject harness needed it.

Consequence beyond this study: a distro WebKitGTK without WebRTC means
VisualTalk's Linux installers cannot join a call there either — on every
distribution whose packaging we checked, not only Ubuntu. Nothing in CI can
catch it: the `desktop` job in `.github/workflows/release.yml` installs
`libwebkit2gtk-4.1-dev` on `ubuntu-22.04` and runs `tauri build`, so the Linux
artifact is compiled and published without ever being launched. That is a
support-matrix and runtime-diagnostics question, recorded in
[ADR 0013](decisions/0013-linux-webrtc-gap.md) — the probe cannot answer it.

### 2.2 Windows WebView2: GO — the only desktop shell that passes, and without the legacy fallback (2026-12-06)

Why this leg was last: ADR 0012 scoped the rollout from a three-shell matrix
that never included Windows, and [ADR 0013](decisions/0013-linux-webrtc-gap.md)
left it explicitly unmeasured while predicting it would behave like the Android
row. That prediction was **half right** — Windows is GO, but it does *not* need
Android's legacy fallback.

Measured on Windows 10 x64 with WebView2 Evergreen runtime **156.0.4314.50**;
the installed Edge is the same Chromium build, which is what makes the control
row in §2 meaningful. Two runs, both against a production probe bundle
(`VITE_ENABLE_PROBE=1 pnpm build`):

| Surface | `RTCRtpScriptTransform` | sender / receiver `.transform` | WebCrypto window / worker | SDK `isScriptTransformSupported` / `isE2EESupported` | module worker / SDK `initAck` | 0b |
| --- | --- | --- | --- | --- | --- | --- |
| Real Tauri release binary (`target/release/visualtalk.exe`, origin `http://tauri.localhost/`, `isTauri` true) | true | true / true | true / true | true / true | ok / ok | **GO** — camera 74, screen 74, recorder 904 254 B, 0 errors |
| Bare Edge/Chromium 156 (control) | true | true / true | true / true | true / true | ok / ok | **GO** — camera 75, screen 74, recorder 911 675 B, 0 errors |

Re-run for reproducibility (same binary, room `e2ee-probe-confirm2`): **GO**
again — camera 63, screen 72, recorder 910 778 B, zero errors, all 0a checks
still true. Frame counts move by a few frames between runs (the 5 s measurement
window is wall-clock, not frame-locked); the verdict does not.

Four findings worth carrying into Phase 1:

1. **Windows takes the `RTCRtpScriptTransform` path, not the legacy one.**
   Android's System WebView (Chrome 133) exposed no `RTCRtpScriptTransform` and
   reached GO only through the deprecated insertable-streams fallback
   (`sender.transform`). Chromium 156 exposes *both* and the SDK's
   `isScriptTransformSupported()` returns true, so it selects the standard API.
   (WebKit's iOS shell is on the standard API too — WebKit implemented
   `RTCRtpScriptTransform` and never the Chromium legacy form; the point here is
   the *Chromium* split between 133 and 156.) Windows is therefore the least
   risky shell to ship first rather than merely an "also works" row: it reaches
   GO without depending on an API Chromium intends to remove.
2. **No second gate in our own stack.** Unlike Linux, where `wry` 0.57.0 never
   calls `webkit_settings_set_enable_webrtc()` (ADR 0013), WebView2 needs no
   setting flipped: WebRTC and Encoded Transform are on by default and `wry`
   does not have to opt in. One gate, already open.
3. **`http://tauri.localhost/` is a secure context on Windows.** `crypto.subtle`
   is present in both window and worker, which SFrame key ratcheting needs. That
   is the `*.localhost` "potentially trustworthy" rule, measured rather than
   assumed — a non-secure origin would have broken key derivation with no
   obvious error.
4. **`app.security.csp` already permits the whole path.** `worker-src 'self'
   blob:` covers the inline SDK worker and `connect-src … ws:` covers the
   loopback SFU, so reaching GO required no CSP change.

Repro (verified 2026-12-06; every run below exits 0):

```powershell
# 1. probe-enabled production bundle
$env:VITE_ENABLE_PROBE = "1"; pnpm build

# 2. loopback SFU on ws://localhost:7880
python scripts\livekit-local.py up      # docker stack — see the note below
#   …or, when Docker is unavailable, the upstream native server:
#   livekit-server.exe --dev            # key=devkey, secret=secret

# 3a. the real shipping shell
pnpm exec tauri build --no-bundle
node scripts\webview2-e2ee-probe.mjs `
  --shell src-tauri\target\release\visualtalk.exe `
  "?mode=e2ee-probe&auto=1&url=ws://localhost:7880&key=devkey&secret=secret&room=e2ee-probe-shell"

# 3b. bare-Chromium control (needs `pnpm preview` on :4173)
node scripts\webview2-e2ee-probe.mjs --edge `
  "http://localhost:4173/?mode=e2ee-probe&auto=1&url=ws://localhost:7880&key=devkey&secret=secret&room=e2ee-probe-win"
```

The runner reaches the probe route inside the *packaged* app without touching
product code. WebView2 reads extra Chromium switches from
`WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS`, so it launches the real binary with
`--remote-debugging-port`, attaches over CDP, installs a document-start
`history.replaceState` and reloads once — `App.jsx` reads `location.search`
synchronously, so the query must exist before the app module evaluates. On the
way out it needs `taskkill /PID … /T /F`: a plain `child.kill()` leaves
Chromium's renderers holding the temp profile, and the cleanup then throws EPERM
*over the result*, discarding a measurement that had already succeeded.

**Windows environment note (cost an hour here).** Docker Desktop's engine was
broken on this box: the client answered, but `dockerd` had not logged since 2023
and `/var/run/docker.sock` did not exist inside the `docker-desktop` WSL distro,
so `docker info` returned "Bad response from Docker engine" indefinitely and
`scripts/livekit-local.py` could not be used at all. The 0b leg therefore ran
against the upstream native `livekit-server` v1.13.11 (`--dev`, SHA-256 verified
against the release `checksums.txt`), which is arguably a *better* fit for this
probe: the SFU sits on real `localhost` with no container NAT in the media path.
Two caveats if you repeat it — it advertises `nodeIP` from the first
non-loopback interface (here `172.26.0.1`, the WSL vEthernet adapter), and it
logs a benign "CPU monitoring unsupported on current platform" stack trace at
startup.

### Interim mobile runs (2026-12-03, dev shells, pre-fix probe)

**iOS (WKWebView, simulator): GO (clean re-run 2026-12-03 18:02Z).** Detection
fully PASS; spike connected, E2EE enabled, encrypted camera track decrypted
and rendered (69 frames @ 640 px), encrypted screen-share track likewise
(75 frames), local MediaRecorder captured 409 KB alongside E2EE, zero errors.
The earlier "camera never received" error was a probe listener-ordering bug,
now fixed. Note the divergence: iOS WKWebView completes the same SDK path
that stalls macOS WKWebView — the macOS failure is therefore an
OS-specific WebKit defect, not a WebKit-wide limitation (upstream-bug
material, see stall signature above).

**Android (System WebView / Chrome 133, emulator): GO (2026-12-03 18:13Z).**
After the probe gained emulator loopback auto-rewrite (`localhost` →
`10.0.2.2`), the spike connected, enabled E2EE and decrypted both the camera
(65 frames) and screen-share (67 frames) tracks, with the local MediaRecorder
capturing 565 KB alongside and zero errors — through the **legacy
insertable-streams path**, since this WebView exposes no
`RTCRtpScriptTransform`. Field WebViews vary in version; the join-time
capability negotiation of [ADR 0012](decisions/0012-media-e2ee-architecture.md)
covers that at runtime, and a real-device run remains a release check, not a
feasibility question.

## 6. Final verdict (2026-12-03; Linux leg added 2026-12-04; Windows leg added 2026-12-06)

Matrix complete across all five shipping shells: **iOS GO, Android GO, Windows
GO, macOS NO-GO today** (OS-specific WebKit stall, repro in §2), **Linux
WebKitGTK NO-GO** (that build has no WebRTC at all, §2.1). Media E2EE is
therefore buildable on three of the five shells — and because Windows is the only
*desktop* one of the three, desktop media E2EE ships on Windows alone at first.
That is still exactly the partial-GO case the decision rules anticipated:
per-room capability negotiation + honest badge for degrading shells, macOS gated
on the upstream WebKit fix and Linux gated on a WebKitGTK built with `WEB_RTC` —
an off-by-default upstream feature that Debian/Ubuntu, Fedora and Arch all
currently leave off (§2.1), so an ecosystem gate rather than a code fix.

The Windows leg also improves the rollout's risk profile: it is the only desktop
shell that passes at all, and — unlike Android — it reaches GO on the standard
`RTCRtpScriptTransform` API with no legacy insertable-streams fallback
(§2.2 finding 1), so Phase 1 can be written and debugged on a desktop against
the path that has a future. The architecture, Pro
boundary, egress mutual exclusion and compliance gate are recorded in
[ADR 0012](decisions/0012-media-e2ee-architecture.md); the Linux finding and what
it means for the desktop support matrix are
[ADR 0013](decisions/0013-linux-webrtc-gap.md); the Windows measurement and the
rollout change it forces are
[ADR 0014](decisions/0014-windows-media-e2ee-go.md). The probe stays until the
macOS and Linux legs are re-verified (teardown list in §5).

## 3. Findings that survive whatever the verdicts say (Phase-1 inputs)

1. **The app must supply the transform worker.** livekit-client 2.x no longer
   spawns its SFrame worker (`new Worker('')` is commented out in the SDK
   source); `E2EEManagerOptions = { keyProvider, worker }`. Vite form used by
   the probe: `import E2EEWorker from "livekit-client/e2ee-worker?worker&inline"`
   (the package `exports` map blocks plain subpath imports; one worker
   instance per Room — the manager takes exclusive ownership).
2. **Key install order:** `keyProvider.setKey(...)` only after
   `room.setE2EEEnabled(true)`; earlier calls fail with "worker is missing".
3. **Connect semantics:** with the `e2ee` option present, `connect()` awaits
   the worker handshake; a worker that never acks presents as a silent
   connect hang, so any Phase-1 implementation needs its own readiness
   timeout and user-visible failure.
4. Egress/server-side recording cannot decrypt E2EE media (expected; the
   probe's local `MediaRecorder` on the pre-encryption stream is the pattern
   that keeps local recording viable).

## 4. Runbook for the pending legs

iOS (device or simulator, dev shell is fine for 0a; use a real device for 0b):

```bash
pnpm ios:dev          # then Settings → Diagnostics → Run round-trip spike
```

Android:

```bash
pnpm android:dev      # same Diagnostics tab; note the System WebView version
```

Feed the spike the loopback creds (`python3 scripts/livekit-local.py creds`;
phones on LAN need the `node_ip` WS URL and the docker stack's published
ports). The Chrome control is no longer a manual step: `--edge` on
`scripts/webview2-e2ee-probe.mjs` runs the same production bundle in bare
Chromium (§2.2). Paste each shell's "Copy JSON result" into §2 and update the
verdicts.

Linux (0a only — 0b is impossible until a WebKitGTK build with WebRTC is
available, §2.1). No runner is committed: the verified PyGObject snippet in
§2.1 *is* the harness. On a distro that does ship WebRTC the missing piece is a
`scripts/webkitgtk-e2ee-probe.py` analogue of the Swift runner — same
`probe`/`probeConsole` user-content-manager handler names, so
`E2eeProbePanel.postToRunner()` works unchanged — plus
`VITE_ENABLE_PROBE=1 pnpm build && pnpm preview` and a loopback SFU. Note that
`scripts/livekit-local.py` requires Docker, and that a real Tauri Linux shell
run additionally needs `cargo` and `libwebkit2gtk-4.1-dev`.

Windows (measured 2026-12-06 — re-run to re-verify after a WebView2 runtime or
`livekit-client` bump). The full repro is in §2.2; both halves are automated by
`scripts/webview2-e2ee-probe.mjs`, which needs only Node — no extra packages —
and prints the same JSON payload as the panel's "Copy JSON result":

```powershell
$env:VITE_ENABLE_PROBE = "1"; pnpm build
pnpm exec tauri build --no-bundle
node scripts\webview2-e2ee-probe.mjs --shell src-tauri\target\release\visualtalk.exe `
  "?mode=e2ee-probe&auto=1&url=ws://localhost:7880&key=<KEY>&secret=<SECRET>&room=e2ee-probe"
```

Always record the WebView2 **Evergreen runtime version** alongside the result.
Microsoft updates it outside our release cycle, so — unlike Linux's WebKitGTK,
which is frozen by the distribution — the engine under a Windows install can
change between two builds of the same app. That is an advantage for reach and a
requirement for evidence: a GO here is a statement about 156.0.4314.50, not about
"Windows" forever.

## 5. Decision rules & teardown

- **GO(shell)** = 0a pass **and** 0b verdict GO. **Partial GO** ⇒ Phase 1 must
  design per-room capability negotiation + an honest "transport-encrypted
  only" badge for degrading shells before anything ships.
- **All NO-GO** ⇒ close the media-E2EE thread; spend goes to safety-numbers
  key-verification UX and precise public labeling (battlecard stands).
- **NO-WebRTC(shell)** is a third state, worse than a degrading shell: §2.1
  measured a *shipping* desktop engine with no `RTCPeerConnection` at all, where
  calls — let alone encrypted ones — cannot work. Phase 1's capability
  announcement must therefore distinguish `no-media-e2ee` from `no-webrtc`, and
  the latter must fail loudly at join time instead of hanging inside
  `connect()` (finding 3). Tracked in
  [ADR 0013](decisions/0013-linux-webrtc-gap.md).
- Compliance gate is unchanged either way: shipping media E2EE changes the
  declared crypto characteristics ⇒ fresh ANSSI filing before Pro release
  (e2ee-pro runbook §5), export-control packet and counsel sync.
- **Teardown:** once §2 is complete, delete `src/lib/e2eeProbe.js`,
  `src/lib/e2eeProbePing.worker.js`, `src/components/E2eeProbePanel.jsx`,
  `scripts/wkwebview-e2ee-probe.swift`, `scripts/webview2-e2ee-probe.mjs`, the
  `mode=e2ee-probe` route in
  `App.jsx` and the Diagnostics tab in `SettingsPanel.jsx`; also remove the
  build-time stubs `src/lib/e2eeProbe.disabled.js`,
  `src/components/E2eeProbePanel.disabled.jsx` and the `resolve.alias` block
  in `vite.config.js` that maps the probe imports onto them. Keep this doc.
  The Linux leg added no files — §2.1 is an inline snippet on purpose — so it
  contributes nothing to this list; the Windows leg contributes exactly one, the
  CDP runner named above.
