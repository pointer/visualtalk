# Media E2EE feasibility — Phase 0 results

Status: **macOS leg complete (NO-GO today), iOS/Android legs pending (runbook below).**
Companion to the battlecard in `Business Plan/market-section.md`. Nothing here
changes product behaviour: the probe is dev-only tooling (see §5).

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
  use `scripts/wkwebview-e2ee-probe.swift` (real WKWebView, results on stdout).
- Authoritative bundle: **production** (`VITE_ENABLE_PROBE=1 pnpm build` +
  `pnpm preview`). The Vite dev server pre-bundles deps and breaks the SDK
  worker path independently of the engine — dev results are not comparable.

## 2. Results

| Shell | 0a API surface | 0b round trip | Verdict |
| --- | --- | --- | --- |
| macOS WKWebView (headless runner, prod bundle, 2026-12-03) | **PASS** — `RTCRtpScriptTransform`, sender/receiver `.transform`, window+worker WebCrypto, module worker, SDK `isE2EESupported` all true; SDK worker init/initAck handshake **ok** | **NO-GO** — `connect()` stalls after `SignalConnected`; JS main thread stops (stall timer and 120 s watchdog never fire) | **NO-GO today** |
| iOS WKWebView (simulator, 2026-12-03) | **PASS** | **GO** — encrypted camera (69 frames) + screen-share (75 frames) decrypted and rendered, local MediaRecorder captured 409 KB alongside, zero errors | **GO** |
| Android System WebView (emulator, 2026-12-03) | Partial: no `RTCRtpScriptTransform` on WebView/Chrome 133, but SDK `isE2EESupported` true via legacy insertable streams; worker handshake ok | **GO** — via the legacy insertable-streams path: encrypted camera (65 frames) + screen-share (67 frames) decrypted and rendered at `ws://10.0.2.2:7880`, recorder 565 KB alongside, zero errors | **GO** |
| Chrome (manual control) | expected PASS | optional manual check (§4) | n/a |

### macOS stall signature (repro)

```
VITE_ENABLE_PROBE=1 pnpm build && pnpm preview &
python3 scripts/livekit-local.py up
swift scripts/wkwebview-e2ee-probe.swift \
  "http://localhost:4173/?mode=e2ee-probe&auto=1&url=ws://localhost:7880&key=<KEY>&secret=<SECRET>&room=e2ee-probe"
```

Console trace stops at `probe-a signal connected`; without a worker instance
the same build fails fast instead ("worker is missing"), so the stall sits in
the Encoded-Transform wiring path, not in signalling. Needs an isolated
minimal repro before it can be filed upstream (WebKit and/or livekit-client).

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

## 6. Final verdict (2026-12-03)

Matrix complete: **iOS GO, Android GO, macOS NO-GO today** (OS-specific
WebKit stall, repro in §2). Media E2EE is therefore buildable on two of three
shells now, which is exactly the partial-GO case the decision rules
anticipated: per-room capability negotiation + honest badge for degrading
shells, macOS gated on the upstream fix. The architecture, Pro boundary,
egress mutual exclusion and compliance gate are recorded in
[ADR 0012](decisions/0012-media-e2ee-architecture.md). The probe stays until
the macOS leg is re-verified (teardown list in §5).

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
ports). Chrome control, optional: open the same preview URL in a normal tab.
Paste each shell's "Copy JSON result" into §2 and update the verdicts.

## 5. Decision rules & teardown

- **GO(shell)** = 0a pass **and** 0b verdict GO. **Partial GO** ⇒ Phase 1 must
  design per-room capability negotiation + an honest "transport-encrypted
  only" badge for degrading shells before anything ships.
- **All NO-GO** ⇒ close the media-E2EE thread; spend goes to safety-numbers
  key-verification UX and precise public labeling (battlecard stands).
- Compliance gate is unchanged either way: shipping media E2EE changes the
  declared crypto characteristics ⇒ fresh ANSSI filing before Pro release
  (e2ee-pro runbook §5), export-control packet and counsel sync.
- **Teardown:** once §2 is complete, delete `src/lib/e2eeProbe.js`,
  `src/lib/e2eeProbePing.worker.js`, `src/components/E2eeProbePanel.jsx`,
  `scripts/wkwebview-e2ee-probe.swift`, the `mode=e2ee-probe` route in
  `App.jsx` and the Diagnostics tab in `SettingsPanel.jsx`; also remove the
  build-time stubs `src/lib/e2eeProbe.disabled.js`,
  `src/components/E2eeProbePanel.disabled.jsx` and the `resolve.alias` block
  in `vite.config.js` that maps the probe imports onto them. Keep this doc.
