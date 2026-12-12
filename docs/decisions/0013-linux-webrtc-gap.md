# 0013: Linux desktop — WebKitGTK ships without WebRTC (off by default upstream), so no calls and no media E2EE there

- Date: 2026-12-04
- Status: accepted (verification items in Decision 3 are open)

## Context

ADR 0012 scoped media E2EE from Phase 0's three-shell matrix (iOS GO, Android
GO, macOS NO-GO). **Linux desktop was never in that matrix**, although it ships:
`pnpm linux:build` / `release:linux`, `.deb`/`.rpm`/AppImage linked from
`site/downloads/`, and `Guidance.md` lists Linux among the targets that must not
break.

Measuring the Phase 0 **0a** leg on this platform (Ubuntu 24.04,
`libwebkit2gtk-4.1-0` **2.52.6-0ubuntu0.24.04.2** — the engine Tauri v2 links on
Linux via the `webkit2gtk` 2.0.2 crate and `wry` 0.57.0) found something that
precedes E2EE entirely: **that WebKitGTK exposes no WebRTC at all.**

- `window` has zero `RTC*` globals — no `RTCPeerConnection`, `RTCRtpSender`,
  `RTCRtpReceiver`, `RTCDataChannel`, `RTCRtpScriptTransform` — with
  `WebKitSettings.enable-webrtc=true` and `enable-media-stream=true`, on both a
  `load_html` page and a real secure origin.
- The settings demonstrably reach the web process: `MediaStream`,
  `MediaStreamTrack`, `MediaRecorder` and `MediaDevices` are present, and
  `getUserMedia({audio:true})` raises a real `UserMediaPermissionRequest`.
- WebKit installs the interface under
  `[Conditional=WEB_RTC, EnabledBySetting=PeerConnectionEnabled]`, and
  `webkit_settings_set_enable_webrtc()` maps straight to
  `WebPreferences::setPeerConnectionEnabled`. The flag we set is the right one,
  so the *compile-time* `WEB_RTC` half is off. Corroborating: `createOffer`,
  `setLocalDescription`, `addTransceiver`, `sdpMid`, `generateCertificate`,
  `nice_agent`, `webrtcbin` and `application/sdp` have zero hits in
  `libwebkit2gtk-4.1.so.0.21.10`.
- **Root cause, verified 2026-12-04 from the build definitions** — this is not
  an Ubuntu quirk. WebRTC is an experimental, off-by-default feature of WebKit's
  GTK port: `WebKitFeatures.cmake` has
  `WEBKIT_OPTION_DEFINE(ENABLE_WEB_RTC "Toggle WebRTC support" PRIVATE OFF)` and
  `ENABLE_EXPERIMENTAL_FEATURES … PRIVATE OFF`; `OptionsGTK.cmake` sets
  `WEBKIT_OPTION_DEFAULT_PORT_VALUE(ENABLE_WEB_RTC PRIVATE ${ENABLE_EXPERIMENTAL_FEATURES})`.
  It also declares `WEBKIT_OPTION_DEPEND(ENABLE_WEB_RTC ENABLE_MEDIA_STREAM)`,
  which matches the measured split exactly (media-stream on, WebRTC off).
- **No distribution we could check turns it on.** Fetched and grepped
  2026-12-04: Ubuntu `webkit2gtk` `debian/rules` for noble, plucky, questing
  and devel; Debian `webkit` `debian/rules` for unstable, experimental and
  development; Fedora `webkitgtk.spec` (rawhide); Arch `webkit2gtk-4.1`
  PKGBUILD; and the GNOME Flatpak runtime's `gnome-build-meta`
  `elements/sdk/webkitgtk.bst` (`cmake-local: -DPORT=GTK
  -DENABLE_SPEECH_SYNTHESIS=OFF -DUSE_GTK4=ON -DUSE_LIBBACKTRACE=OFF`). None
  passes `-DENABLE_WEB_RTC=ON` or `-DENABLE_EXPERIMENTAL_FEATURES=ON`, and
  Fedora carries no `webrtc-audio-processing` build requirement. Ubuntu noble
  also packages only `libwebrtc-audio-processing1` 0.3.1, not the 1.x API
  modern WebKit needs, so enabling it is not a one-line flag downstream either.
- **Only openSUSE is undetermined** (its OBS API requires authentication).
  Note that the Flatpak route is *not* a workaround: the GNOME runtime builds
  WebKitGTK from `gnome-build-meta` with the feature off, so repackaging helps
  only if we build WebKitGTK ourselves.
- **Re-checked 2026-12-12 against `master`** (this ADR's survey was 2026-12-04):
  `gnome-build-meta` builds `webkitgtk.bst` **2.54.4** with
  `-DPORT=GTK -DENABLE_SPEECH_SYNTHESIS=OFF -DUSE_GTK4=ON -DUSE_LIBBACKTRACE=OFF`
  and no `ENABLE_WEB_RTC` / `ENABLE_EXPERIMENTAL_FEATURES`; upstream still
  defaults both **OFF** (`WebKitFeatures.cmake`), and `OptionsGTK.cmake` maps
  `ENABLE_WEB_RTC` to `${ENABLE_EXPERIMENTAL_FEATURES}`. A Flatpak on the GNOME
  runtime is portable across distros, but still cannot place a call. Wails apps
  link the same WebKitGTK, so the limit is not Tauri-specific.
- **2.56 does not currently change this.** The 2.55.x development line is what
  becomes 2.56, and `WebKitGTK 2.55.1`'s NEWS has **no** WebRTC default change
  (checked 2026-12-12). The July 2026 `[WPE][GTK] Enable libwebrtc` commit
  (7fdd66f7, bug 319100) only switches the backend used **when
  `ENABLE_WEB_RTC` is already ON**; it does not flip the default. Master still
  has `ENABLE_WEB_RTC PRIVATE ${ENABLE_EXPERIMENTAL_FEATURES}` with
  experimental features OFF. Open WebRTC bugs also still block a support claim
  (e.g. 214811 `getUserMedia` crash; 319889 remote media decoded but never
  rendered). Revisit only when the NEWS entry itself says enabled by default
  **and** the GNOME runtime ships that version; then re-run the §2.1 probe.
- **Confirmed in the real shipping shell (2026-12-05).** With the toolchain now
  on this box, `pnpm exec tauri build --bundles deb` produced
  `visualtalk_3.3.44_amd64.deb` and the release binary launched on Ubuntu
  24.04; the probe inside that binary reports `RTCRtpScriptTransform`,
  `RTCRtpSender.transform` and `RTCRtpReceiver.transform` all false while
  WebCrypto and the SDK worker handshake are fine (feasibility §2.1).
  Verification item (a) is therefore closed by measurement, not inference.
- **A second gate sits in our own stack.** `wry` 0.57.0 never calls
  `webkit_settings_set_enable_webrtc()` or `set_enable_media_stream()`, and
  neither `tauri` 2.12.3 nor `tauri-runtime-wry` 2.12.1 mentions WebRTC. Even a
  distro WebKitGTK built with `WEB_RTC=ON` would leave `RTCPeerConnection`
  hidden from a Tauri app unless the app flips the setting itself via
  `with_webview`.

Repro, evidence and the two Linux-shell environment traps (VS Code snap
`GTK_PATH`/`GIO_MODULE_DIR` pollution; `WEBKIT_DISABLE_DMABUF_RENDERER=1` on
NVIDIA) are in `docs/e2ee-media-feasibility.md` §2.1.

The gap is not hypothetical: `livekit-client` cannot create a peer connection in
that shell, so VisualTalk's Linux installers can neither join nor host a call on
any distribution whose packaging we checked — a correctness problem that is
independent of, and larger than, media E2EE. Nothing in CI catches it either:
the `desktop` job in `.github/workflows/release.yml` installs
`libwebkit2gtk-4.1-dev` on `ubuntu-22.04` and runs `tauri build`, so the Linux
artifact is compiled and published without ever being launched.

## Decision

1. **Media E2EE on Linux desktop is NO-GO and out of Phase 1 scope.** ADR 0012's
   rollout (iOS + Android first, macOS gated on the upstream WebKit fix) is
   unchanged; Linux joins macOS as a gated platform for a different reason — a
   distribution build choice, not an OS defect we can report upstream.
2. **Capability negotiation (ADR 0012 §3) models three states, not two:**
   `media-e2ee`, `transport-only` (WebRTC without Encoded Transform), and
   `no-webrtc`. `no-webrtc` is not a badge: it is a hard, early, user-visible
   failure at join time that names the distro and WebKitGTK version, because
   the observed alternative is a silent `connect()` hang (feasibility doc §3
   finding 3).
3. **Nothing user-facing changes yet, but the evidence is now measured, not
   inferred.** Verification item (a) closed on 2026-12-05: the real Tauri Linux
   release binary on Ubuntu 24.04 shows the same zero-`RTC*` surface
   (feasibility §2.1). Still open before any support-matrix statement:
   (b′) openSUSE, the one distribution not yet checked (OBS API needs auth);
   (c) check support history for Linux call failures, which would corroborate
   the packaging evidence with field reports.
4. **The Phase 0 probe stays until macOS *and* Linux are re-verified.** The
   Linux leg needs no committed runner today — §2.1's PyGObject snippet is the
   harness — and `scripts/webkitgtk-e2ee-probe.py` is only worth writing once a
   WebRTC-capable WebKitGTK is in hand.

## Consequences

- Phase 1's join-time announcement payload and the organizer's room-encryption
  view must carry the third state; ADR 0012 §3's "honest badge for degrading
  shells" is not sufficient for a shell that cannot call at all.
- Follow-up, deliberately **not** part of this change and needing its own
  decision: an early `typeof RTCPeerConnection === "undefined"` check in the
  join path (`src/lib/useLiveKitRoom.js` / `src/lib/errors.js`) with a
  diagnostic naming the WebKitGTK version, plus a Linux requirement note in
  SUPPORT.md and on the downloads page.
- Mitigations, in increasing cost, now that the cheap ones are closed off by
  the survey: **document Linux desktop as server-hosting only** and stop
  advertising the Linux client for calls (cheapest, and honest); **build our
  own `WEB_RTC=ON` WebKitGTK** into a Flatpak or AppImage — a multi-hour build
  per release, the LGPL "users can relink" obligation we currently discharge by
  dynamic linking (`THIRD_PARTY_NOTICES.md` §8), and a permanent maintenance
  burden; or **push upstream** to graduate `ENABLE_WEB_RTC` out of experimental
  on the GTK port — long horizon, but the only fix that helps every Tauri app
  rather than just ours. Shipping the client as-is and hoping is not an option.
- If a WebRTC-capable WebKitGTK ever becomes available, the app-side half of
  the fix is small and ours: flip `enable-webrtc`/`enable-media-stream` on the
  webview's `WebKitSettings` through Tauri's `with_webview`, or carry the same
  change upstream into `wry` so every Tauri app benefits. Until then that code
  would be dead weight, so it stays out.
- Compliance is untouched — no crypto characteristic changed, so ADR 0012's
  ANSSI filing and export-control gate stand exactly as written.
- The battlecard claim is unaffected: media E2EE remains unbuilt, so "Jitsi has
  a free E2EE-calls toggle" still stands as the sharpest gap. If the real-shell
  repro (a) confirms what the packaging evidence already implies — that Linux
  desktop cannot place a call on any mainstream distribution — that outranks
  the comparison and should be triaged as a release blocker in its own right.
- Windows (WebView2/Chromium) was still unmeasured when this ADR was written,
  and was expected to behave like the Android WebView row (Encoded Transform via
  insertable streams). **Measured 2026-12-06: GO** — and on the standard
  `RTCRtpScriptTransform` path rather than the legacy fallback, so the prediction
  was half right. ADR 0012's rollout did not depend on it, but now includes it:
  see [ADR 0014](0014-windows-media-e2ee-go.md) and feasibility §2.2. Windows is
  therefore the one desktop shell where media E2EE can ship today, which makes
  this ADR's Linux gap sharper rather than softer.
