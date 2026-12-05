# macOS WebKit media-E2EE stall — upstream bug package

Status: **draft prepared on Ubuntu 2026-12-05. Every step below must run on the
mac** — nothing here was executed, and nothing here changes product behaviour.
Companion to `docs/e2ee-media-feasibility.md` §2 ("macOS stall signature"),
which gates macOS in [ADR 0012](decisions/0012-media-e2ee-architecture.md) §5.

## 1. Facts to preserve (measured 2026-12-03, production bundle, headless WKWebView)

- **0a PASS**: `RTCRtpScriptTransform`, sender/receiver `.transform`,
  window+worker WebCrypto, module worker, SDK `isE2EESupported` all true, and
  the SDK's own transform worker answers `init` → `initAck` when probed
  standalone.
- **0b stalls**: with `new Room({ e2ee: { keyProvider, worker: new E2EEWorker() } })`,
  `connect()` emits `RoomEvent.SignalConnected` and then nothing happens. The
  probe's own 10 s stall timer and its 120 s watchdog **never fire** — so the
  JS main thread's timer/microtask queue stops, it is not merely a pending
  promise.
- **Not signalling**: the same build without a worker instance fails fast with
  "worker is missing", which proves WS, JWT, TLS, the page and the SDK boot are
  all healthy. The stall sits in the Encoded-Transform wiring path.
- **Not WebKit-wide**: iOS WKWebView runs the identical SDK path to completion
  and decrypts frames (feasibility §2). So this is macOS-specific, which is what
  makes it fileable upstream rather than a design limitation.

## 2. Hypotheses the ladder below has to discriminate

| # | Hypothesis | Would be proven by |
| --- | --- | --- |
| H1 | macOS WebKit bug: constructing/attaching an `RTCRtpScriptTransform` stalls the web process | L4 or L5 reproduces with no LiveKit and no network involved |
| H2 | livekit-client bug: the E2EE manager awaits a worker message macOS never delivers and blocks on it | L2 stalls while L4/L5 pass |
| H3 | Worker-instance interaction: `?worker&inline` (blob/data URL) behaves differently for the *second* instance a Room creates | L2 stalls; swapping to a non-inline `?worker` build fixes it |
| H4 | Headless/GPU-process interaction: transform attachment pulls in an accelerated path that hangs without a real window | a normal (non-headless) window or `WEBKIT_DISABLE_COMPOSITING_MODE=1` changes the outcome |

0a's successful standalone `initAck` weakens H3 but does not exclude it — the
Room creates its own worker instance, and the manager takes exclusive ownership
of `onmessage`/`onerror`.

## 3. Repro ladder (run on the mac, in order, stop at the first stall)

The goal is to hand upstream the highest rung that still fails and contains
**no VisualTalk, no LiveKit and no server** — that is the only repro a WebKit
reviewer will run.

- **L0 — engine sanity.** `VITE_ENABLE_PROBE=1 pnpm build && pnpm preview`, open
  `?mode=e2ee-probe` *without* `auto=1`, confirm 0a still PASSes. Rules out
  OS/machine drift since 2026-12-03.
- **L1 — the probe as documented.** The exact command in feasibility §2. Expect
  the stall; collect everything in §4.
- **L2 — one room, connect only.** A page that builds the `Room` with the
  `e2ee` option and calls `connect()` against the loopback server — no publish,
  no second room, no `MediaRecorder`. If this stalls, the bug is in the
  connect/worker handshake rather than in transforms or publishing.
- **L3 — one room, publish, no receiver.** L2 plus `setE2EEEnabled(true)` then
  `publishTrack(canvasTrack)`.
- **L4 — raw WebKit, no SDK.** Two `RTCPeerConnection`s in one page wired
  through a trivial local signalling shim, `sender.transform = new
  RTCRtpScriptTransform(worker, { operation: "encode" })` with a matching
  receiver transform, pushing a `canvas.captureStream()` track. Self-contained
  single HTML file.
- **L5 — raw WebKit, no media.** L4 reduced to `addTransceiver("audio")`, or to
  merely constructing an `RTCRtpScriptTransform` and dropping it. Finds whether
  construction alone is enough to hang.

Routing: **L4/L5 fail ⇒ WebKit bug** (file §5 with that rung attached).
**L4/L5 pass but L2 fails ⇒ livekit-client issue** (file §6 with L2).
**Only L1/L3 fail ⇒ publish×transform interaction** (file against WebKit with
L3, noting the SDK path in a comment).

## 4. Data to capture at every rung

- The headless runner's full stdout/stderr:
  `swift scripts/wkwebview-e2ee-probe.swift "<probe-url>"` (it mirrors
  `console.error`/`console.warn` to stderr, which is the only visibility
  channel once the page stalls).
- **`sample` the stalled web process** — the single most valuable artefact,
  because it shows where the main thread actually sits:
  `pgrep -f WebContent | xargs -I{} sample {} 5 -file /tmp/webcontent-{}.txt`.
  Do the same for `WebKit.Networking` and, if present, the GPU process. Add a
  `spindump` of the same window for kernel-level blocking.
- WebKit remote inspector (Safari ▸ Develop ▸ the machine ▸ the probe page):
  console output plus the Timelines/JavaScript profile, and explicitly note
  whether timers fire there (in the probe run they did not).
- `log stream --level debug --predicate 'process CONTAINS "WebKit"'` captured
  across the stall.
- Environment: `sw_vers`, the Safari/WebKit version, and whether the same build
  stalls in Safari Technology Preview and on another macOS release — that is
  the regression window a WebKit reviewer asks for first.
- Variations worth one run each, because each maps to a hypothesis: a real
  (non-headless) window, `WEBKIT_DISABLE_COMPOSITING_MODE=1`, a `?worker`
  (non-inline) build of the SDK worker, and eager worker creation before
  `new Room(...)`.

## 5. Draft — WebKit bug (bugs.webkit.org)

- **Component:** WebRTC (fall back to "New Bugs" if the component list has
  moved).
- **Title:** `macOS: attaching RTCRtpScriptTransform stops the web process main thread (JS timers never fire); identical code works on iOS`
- **Body skeleton:**
  - *Summary:* one paragraph — attaching an Encoded Transform to an
    `RTCPeerConnection` sender/receiver on macOS WebKit leaves the web process
    unresponsive: pending `setTimeout`s never run, so no JS-level watchdog can
    even report the failure. The same page on iOS WKWebView completes and
    decrypts frames.
  - *Repro:* the L4 (or L5) rung as a **single self-contained HTML file**, plus
    the exact steps. No Tauri, no LiveKit, no server — upstream will not run
    those.
  - *Expected:* the transform is attached, frames flow through the worker, or
    an error is thrown.
  - *Actual:* `signalConnected`-equivalent point reached, then total silence;
    `sample` output attached showing the main thread stack.
  - *Environment:* macOS build, WebKit version, machine, plus STP and the
    second macOS version tested.
  - *Regression window:* the earliest macOS/WebKit version tested and whether
    it also stalls.
  - *Notes:* iOS passes (so not a WebKit-wide limitation); a standalone worker
    of the same code answers `init` → `initAck`, so worker *loading* is fine —
    the hang is in the attach/handoff path.
  - *Attachments:* `sample`/`spindump` text, the runner's stderr trace, the
    repro HTML.

## 6. Draft — livekit-client issue (GitHub)

- **Title:** `E2EE: connect() never settles after SignalConnected on macOS WKWebView when a worker is supplied — no timeout, no error`
- **Body skeleton:**
  - Versions: `livekit-client` ^2.22.3, Vite **production** bundle, worker via
    `import E2EEWorker from "livekit-client/e2ee-worker?worker&inline"`, one
    instance per `Room`, `ExternalE2EEKeyProvider` with a shared key.
  - Sequence: `new Room({e2ee})` → `connect()` → `RoomEvent.SignalConnected`
    → nothing. Removing the worker makes the same build fail fast with
    "worker is missing".
  - Environment: macOS WKWebView (headless and windowed); **iOS WKWebView and
    Android System WebView complete the identical code path**, including
    encrypted camera and screen-share round trips.
  - Asks: (1) is a macOS-specific await in the E2EE manager known?
    (2) can `connect()`/`setE2EEEnabled()` expose a readiness **timeout** and a
    typed error, so applications can fail visibly instead of hanging
    (feasibility §3 finding 3 — we now need our own timeout regardless)?
  - Attach the L2 rung and the runner's stderr trace.

## 7. Exit criteria

This document can be closed when it records **a filed WebKit bug number and/or
a livekit-client issue number**, plus one of:

- a workaround that flips the macOS row in feasibility §2 to GO — re-run the
  probe headlessly and paste the "Copy JSON result" payload into the doc; or
- a WebKit release that fixes it, re-verified with the same probe run.

Until then ADR 0012 §5 keeps macOS gated, ADR 0013 keeps the probe alive, and
the teardown list in feasibility §5 stays unexecuted.

## 8. Hygiene

Mint a **throwaway** API key pair for any repro that leaves this machine
(`python3 scripts/livekit-local.py up` generates one into the git-ignored
`docker/.env`). Even though it only ever signs loopback tokens, do not paste
`docker/.env` values into a public bug report — regenerate instead, and scrub
runner logs for the `key=`/`secret=` query parameters of the probe URL before
attaching them.

