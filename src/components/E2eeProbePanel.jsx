import { createSignal, onMount, For, Show } from "solid-js";
import {
  detectEncodedTransform,
  checkWorkerCrypto,
  checkModuleWorkers,
  checkSdkWorker,
  runRoundTrip,
} from "../lib/e2eeProbe";

/**
 * DEV-ONLY diagnostics screen for the media-E2EE feasibility probe (Phase 0).
 * Reachable two ways, both stripped from production builds:
 *   - Settings → Diagnostics tab (dev builds only)
 *   - index.html?mode=e2ee-probe (App.jsx route, dev builds only; add
 *     &auto=1 plus &url=&key=&secret= to run headless from
 *     scripts/wkwebview-e2ee-probe.swift)
 * Delete together with src/lib/e2eeProbe.js once the feasibility doc is full.
 */
export function E2eeProbePanel() {
  const params = new URLSearchParams(window.location.search);
  const [detection, setDetection] = createSignal(null);
  const [workerCrypto, setWorkerCrypto] = createSignal(null);
  const [moduleWorkers, setModuleWorkers] = createSignal(null);
  const [sdkWorker, setSdkWorker] = createSignal(null);
  const [logs, setLogs] = createSignal([]);
  const [spike, setSpike] = createSignal(null);
  const [running, setRunning] = createSignal(false);
  const [copied, setCopied] = createSignal(false);

  const [url, setUrl] = createSignal(params.get("url") || "ws://localhost:7880");
  const [apiKey, setApiKey] = createSignal(params.get("key") || "");
  const [apiSecret, setApiSecret] = createSignal(params.get("secret") || "");
  const [room, setRoom] = createSignal(params.get("room") || "e2ee-probe");

  const log = (line) => {
    // Mirror to console.warn: the headless runner taps the console into its
    // stderr, which is the only visibility channel when a run stalls.
    console.warn(`[probe] ${line}`);
    setLogs((prev) => [...prev, line]);
  };

  /** Full payload for the copy button / headless runner. */
  const payload = () => ({
    at: new Date().toISOString(),
    detection: detection(),
    workerCrypto: workerCrypto(),
    moduleWorkers: moduleWorkers(),
    sdkWorkerInitAck: sdkWorker(),
    spike: spike(),
  });

  const postToRunner = () => {
    const json = JSON.stringify(payload());
    // Runner-agnostic channel. The Windows runner
    // (scripts/webview2-e2ee-probe.mjs) drives this page over the Chrome
    // DevTools Protocol, which has no user-content-manager handler to post
    // to, so it polls this global instead. Harmless in every other shell.
    window.__visualtalkProbeResult = json;
    // scripts/wkwebview-e2ee-probe.swift listens on this handler and prints
    // the payload to stdout; harmless everywhere else.
    const handler = window.webkit && window.webkit.messageHandlers
      ? window.webkit.messageHandlers.probe
      : null;
    if (handler) handler.postMessage(json);
  };

  const runDetection = async () => {
    setDetection(detectEncodedTransform());
    const [cryptoOk, workers, sdkWorkerAck] = await Promise.all([
      checkWorkerCrypto(),
      checkModuleWorkers(),
      checkSdkWorker(),
    ]);
    setWorkerCrypto(cryptoOk);
    setModuleWorkers(workers);
    setSdkWorker(sdkWorkerAck);
    log(`SDK worker init handshake: ${sdkWorkerAck}`);
    log("detection complete");
  };

  const runSpike = async () => {
    if (running()) return;
    if (!apiKey() || !apiSecret()) {
      log("missing LiveKit API key/secret (scripts/livekit-local.py creds)");
      return;
    }
    setRunning(true);
    setSpike(null);
    try {
      const result = await runRoundTrip({
        url: url(),
        apiKey: apiKey(),
        apiSecret: apiSecret(),
        room: room(),
        onLog: log,
      });
      setSpike(result);
      log(`spike verdict: ${result.verdict}`);
    } finally {
      setRunning(false);
      postToRunner();
    }
  };

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload(), null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      log(`copy failed: ${err}`);
    }
  };

  onMount(async () => {
    log("probe mounted");
    await runDetection();
    // Headless mode: run everything and hand the result to the runner.
    if (params.get("auto") === "1") {
      if (apiKey() && apiSecret()) await runSpike();
      postToRunner();
      // Set last: the CDP runner polls this to know the payload above is
      // final (detection-only runs set it too, spike runs set it after).
      window.__visualtalkProbeDone = true;
    }
  });

  const detectionRows = () => {
    const d = detection();
    if (!d) return [];
    return [
      ["RTCRtpScriptTransform", d.rtcRtpScriptTransform],
      ["RTCRtpSender.transform", d.senderTransform],
      ["RTCRtpReceiver.transform", d.receiverTransform],
      ["WebCrypto (window)", d.webCrypto],
      ["WebCrypto (worker)", workerCrypto()],
      ["LiveKit isScriptTransformSupported", d.sdkScriptTransformSupported],
      ["LiveKit isE2EESupported", d.sdkE2eeSupported],
      ["module worker (own ping)", moduleWorkers() ? moduleWorkers().plainModuleWorker : null],
      ["SDK worker initAck", sdkWorker()],
      ["Tauri shell", d.isTauri],
    ];
  };

  return (
    <div class="w-full h-full overflow-y-auto bg-vt-bg text-vt-text p-4 md:p-6">
      <div class="max-w-3xl mx-auto space-y-4">
        <div>
          <h2 class="text-lg font-semibold">Media-E2EE feasibility probe (dev only)</h2>
          <p class="text-xs text-vt-text-3 mt-1">
            Phase 0 of the media-E2EE evaluation: 0a detects the WebRTC Encoded
            Transform surface of this webview; 0b round-trips encrypted frames
            through the loopback LiveKit server with synthetic media. Results
            feed docs/e2ee-media-feasibility.md.
          </p>
        </div>

        <div class="bg-vt-surface rounded-lg p-4 space-y-1 font-mono text-xs">
          <p class="text-vt-text-3 mb-2">0a — Encoded Transform surface</p>
          <For each={detectionRows()}>
            {([label, value]) => (
              <div class="flex justify-between gap-4">
                <span class="text-vt-text-2">{label}</span>
                <span class={value === true ? "text-vt-success" : value === false ? "text-vt-danger" : "text-vt-text-4"}>
                  {value === null ? "…" : String(value)}
                </span>
              </div>
            )}
          </For>
          <Show when={detection()}>
            <p class="text-vt-text-4 pt-2 break-all">{detection().userAgent}</p>
          </Show>
        </div>

        <div class="bg-vt-surface rounded-lg p-4 space-y-3">
          <p class="text-vt-text-3 text-xs font-mono">0b — loopback round trip (synthetic media)</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <label class="flex flex-col gap-1 text-vt-text-3">
              LiveKit URL
              <input value={url()} onInput={(e) => setUrl(e.currentTarget.value)}
                class="bg-vt-well border border-vt-border rounded-lg px-2 py-1.5 font-mono text-vt-text-2 outline-none focus:border-blue-500" />
            </label>
            <label class="flex flex-col gap-1 text-vt-text-3">
              Room
              <input value={room()} onInput={(e) => setRoom(e.currentTarget.value)}
                class="bg-vt-well border border-vt-border rounded-lg px-2 py-1.5 font-mono text-vt-text-2 outline-none focus:border-blue-500" />
            </label>
            <label class="flex flex-col gap-1 text-vt-text-3">
              API key (docker/.env)
              <input value={apiKey()} onInput={(e) => setApiKey(e.currentTarget.value)}
                class="bg-vt-well border border-vt-border rounded-lg px-2 py-1.5 font-mono text-vt-text-2 outline-none focus:border-blue-500" />
            </label>
            <label class="flex flex-col gap-1 text-vt-text-3">
              API secret (loopback only)
              <input type="password" value={apiSecret()} onInput={(e) => setApiSecret(e.currentTarget.value)}
                class="bg-vt-well border border-vt-border rounded-lg px-2 py-1.5 font-mono text-vt-text-2 outline-none focus:border-blue-500" />
            </label>
          </div>

          <div class="flex flex-wrap gap-2">
            <button onClick={runSpike} disabled={running()}
              class="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold">
              {running() ? "Running spike…" : "Run round-trip spike"}
            </button>
            <button onClick={runDetection}
              class="px-4 py-2 rounded-lg text-vt-text-2 hover:bg-vt-inset text-xs font-medium">
              Re-run detection
            </button>
            <button onClick={copyJson}
              class="px-4 py-2 rounded-lg text-vt-text-2 hover:bg-vt-inset text-xs font-medium">
              {copied() ? "Copied!" : "Copy JSON result"}
            </button>
          </div>
          <Show when={spike()}>
            <div class="font-mono text-xs space-y-1 pt-2 border-t border-vt-border">
              <p>verdict: <span class={spike().verdict === "GO" ? "text-vt-success" : "text-vt-danger"}>{spike().verdict}</span></p>
              <p>camera frames/5s: {spike().camera.renderedFrames} ({spike().camera.videoWidth}px wide)</p>
              <p>screen frames/5s: {spike().screen.renderedFrames} ({spike().screen.videoWidth}px wide)</p>
              <p>local recorder bytes: {spike().recorderBytes}</p>
              <For each={spike().errors}>
                {(error) => <p class="text-vt-danger">! {error}</p>}
              </For>
            </div>
          </Show>
        </div>

        <div class="bg-vt-well rounded-lg p-3 font-mono text-[11px] text-vt-text-3 max-h-48 overflow-y-auto">
          <For each={logs()}>{(line) => <p>{line}</p>}</For>
        </div>
      </div>
    </div>
  );
}

export default E2eeProbePanel;

