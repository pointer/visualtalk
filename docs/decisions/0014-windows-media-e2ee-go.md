# 0014: Windows desktop is the first media-E2EE desktop shell — WebView2 measured GO on the standard transform path

- Date: 2026-12-06
- Status: accepted (amends the rollout in [0012](0012-media-e2ee-architecture.md) §5)

## Context

ADR 0012 scoped media E2EE from a Phase 0 matrix covering iOS, Android and
macOS, but **never Windows desktop** — even though Windows ships (`pnpm
win:build` / `release:win`, MSI+NSIS on `site/downloads/`) and is the largest
desktop install base. [ADR 0013](0013-linux-webrtc-gap.md) left that gap
explicit, predicting Windows would "behave like the Android WebView row (Encoded
Transform via insertable streams)" while noting ADR 0012's rollout did not
depend on it.

The Windows leg is now measured ([feasibility §2.2](../e2ee-media-feasibility.md))
on WebView2 Evergreen runtime **156.0.4314.50**, Windows 10 x64 — inside the real
Tauri release binary (`target/release/visualtalk.exe`, origin
`http://tauri.localhost/`, probe reporting `isTauri: true`) and in bare
Edge/Chromium 156 as a control, with the shell leg then repeated once to confirm
reproducibility. Every run used a production probe bundle
(`VITE_ENABLE_PROBE=1 pnpm build`), driven by the new
`scripts/webview2-e2ee-probe.mjs` over the Chrome DevTools Protocol.

All three runs are **GO on 0a and 0b**:

- **0a:** `RTCRtpScriptTransform`, `RTCRtpSender.transform`,
  `RTCRtpReceiver.transform`, WebCrypto in window *and* worker, module workers,
  and LiveKit's `isScriptTransformSupported()` / `isE2EESupported()` are all
  true; the SDK's transform worker answers its `init`/`initAck` handshake.
- **0b:** two rooms in one webview against a loopback LiveKit server, shared
  static key, synthetic media — encrypted camera and screen-share tracks
  decrypted and rendered (74 and 74 frames in 5 s in the real shell; 75 and 74
  in the control), local `MediaRecorder` captured ~904 KB alongside, zero errors.
  Both rooms connected and enabled E2EE on the first attempt.

Two results sharpen or contradict earlier assumptions:

1. **Windows is not the Android row.** Android's System WebView (Chrome 133)
   exposed no `RTCRtpScriptTransform` and reached GO only via the deprecated
   insertable-streams fallback. Chromium 156 exposes both and the SDK selects the
   standard API, so Windows reaches GO without depending on an API Chromium
   intends to remove. (WebKit's iOS shell is on the standard API as well — WebKit
   implemented `RTCRtpScriptTransform` and never the Chromium legacy form — so
   the split that matters here is between Chromium 133 and Chromium 156.)
2. **There is no second gate in our own stack** — unlike Linux, where `wry`
   0.57.0 never enables WebRTC on `WebKitSettings` (ADR 0013). WebView2 needs
   nothing flipped, and `app.security.csp` already permits the inline worker
   (`worker-src 'self' blob:`) and the loopback SFU (`connect-src … ws:`).
   `http://tauri.localhost/` is a secure context — `crypto.subtle` is present in
   window and worker — which SFrame key ratcheting requires.

## Decision

1. **Windows desktop joins the media-E2EE rollout, and goes first among desktop
   shells.** ADR 0012 §5's "iOS + Android first; macOS gated on the upstream
   WebKit fix" becomes: iOS, Android **and Windows** first; macOS still gated on
   the WebKit stall fix; Linux still NO-GO per ADR 0013.
2. **Phase 1 implements against `RTCRtpScriptTransform`, with the legacy
   insertable-streams path as the Android fallback** — not the reverse. Windows
   is the only *desktop* shell where that path can be exercised end-to-end today
   (iOS has the same API but is mobile; macOS WebKit exposes it yet stalls inside
   `connect()`), so it is where the implementation gets built and debugged.
3. **Capability negotiation (ADR 0012 §3, ADR 0013 §2) is unchanged and still
   mandatory.** A GO on runtime 156.0.4314.50 is evidence about *that* runtime:
   WebView2 is Evergreen, updated by Microsoft outside our release cycle, so the
   engine under a given install can move between two builds of the same app. The
   join-time announcement — never a build-time assumption — decides whether a
   room encrypts media.
4. **The Windows leg is re-verified at each `livekit-client` or WebView2 major
   bump** using the committed runner (repro in feasibility §2.2), and the runtime
   version is recorded with every result.

## Consequences

- Pro's desktop claim becomes reachable sooner: Windows is the one desktop shell
  that can ship media E2EE at Phase 1, so "E2EE calls, chat and files" can lead
  with Windows while macOS and Linux stay badged transport-encrypted only. This
  does **not** close the battlecard gap on its own — Jitsi's toggle is
  cross-platform — but it removes "no desktop can do it at all" from the list of
  objections.
- **Mixed-platform rooms become a live case, not a mobile-only one.** A Windows
  Pro client sharing a room with a Linux or macOS client must land on
  transport-encrypted with the honest badge (ADR 0012 §3). Testing that pairing
  moves up the Phase 1 test plan, and ADR 0013's three-state announcement
  (`media-e2ee` / `transport-only` / `no-webrtc`) is what makes it expressible.
- Rollout *ordering* remains a product decision this ADR does not make: shipping
  Windows first is now possible earlier, not necessarily preferable to shipping
  iOS + Android + Windows in one wave. ADR 0012's plan is unchanged except for
  the added platform.
- **Compliance is untouched.** No crypto characteristic changed — media E2EE is
  still unbuilt — so ADR 0012's ANSSI filing, export-control packet and counsel
  gate stand exactly as written, and are triggered by the Phase 1
  implementation, not by this measurement.
- Dev-tooling debt, all disposable with the probe: one new file
  (`scripts/webview2-e2ee-probe.mjs`, zero-dependency Node) on the teardown list
  in feasibility §5, and a runner-agnostic channel in
  `E2eeProbePanel.postToRunner()` — the payload is now also published on
  `window.__visualtalkProbeResult` with a `__visualtalkProbeDone` latch, because
  CDP has no `webkit.messageHandlers` equivalent to post to.
- Loopback-SFU note for future Windows runs: `scripts/livekit-local.py` requires
  Docker, and Docker Desktop's engine was broken on the measuring box (`dockerd`
  absent from the `docker-desktop` WSL distro, `docker info` → "Bad response from
  Docker engine"). The 0b leg instead used the upstream native `livekit-server`
  v1.13.11 in `--dev` mode, SHA-256 verified against the release checksums. That
  is a test-environment workaround, not a product decision; the docker stack
  remains the documented local setup.