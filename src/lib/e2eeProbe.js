/**
 * DEV-ONLY feasibility probe for media E2EE (WebRTC Encoded Transform +
 * LiveKit client E2EE) — Phase 0 of the media-E2EE evaluation.
 *
 * It answers, per webview shell, two questions:
 *   0a: does this engine expose the Encoded Transform API surface at all
 *       (RTCRtpScriptTransform, sender/receiver `.transform`, worker WebCrypto)?
 *   0b: does the LiveKit SDK's SFrame path actually round-trip encrypted
 *       frames through a loopback server on this engine (camera-like track,
 *       screen-share track, and local MediaRecorder coexistence)?
 *
 * The spike publishes SYNTHETIC media (canvas + WebAudio) so no camera or
 * microphone permission is involved and the frame flow is deterministic.
 *
 * This module is disposable. Once docs/e2ee-media-feasibility.md holds
 * results for every shell, delete this file, components/E2eeProbePanel.jsx,
 * the `mode=e2ee-probe` route in App.jsx and the Diagnostics tab in
 * SettingsPanel.jsx.
 *
 * The JWT helper below signs tokens for the LOOPBACK dev server only
 * (docker/. credentials, never committed); production token minting stays
 * in Rust by design (AGENTS.md non-negotiables).
 */
import {
  Room,
  RoomEvent,
  Track,
  ExternalE2EEKeyProvider,
  isE2EESupported,
  isScriptTransformSupported,
} from "livekit-client";
// The SDK ships its SFrame transform worker as a separate export and expects
// the APP to hand in the Worker instance (E2EEManagerOptions.worker) — the
// manager no longer spawns one itself. Inline form avoids asset-emission
// differences between dev server and production bundle.
import E2EEWorker from "livekit-client/e2ee-worker?worker&inline";

/**
 * The probe ships in dev builds, and in any build explicitly requested via
 * VITE_ENABLE_PROBE=1 (used to test the production bundle via `vite preview`).
 * Default production builds dead-code-eliminate all of it.
 */
export const PROBE_ENABLED =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_PROBE === "1";

/** Shared spike key — meaningless outside this probe. */
export const PROBE_KEY = "visualtalk-e2ee-probe-key-0001";

/** 0a: static API surface of this engine. */
export function detectEncodedTransform() {
  // Look the RTC constructors up on globalThis, never as bare identifiers:
  // on a shell with no WebRTC at all (Linux WebKitGTK, feasibility doc §2.1)
  // the names do not exist, and a bare reference throws ReferenceError before
  // we can report anything — which is exactly the shell this probe exists to
  // measure. (Found 2026-12-05: the panel rendered but 0a crashed in the
  // real Tauri Linux shell.)
  const proto = (name) => {
    const ctor = globalThis[name];
    return typeof ctor === "function" && ctor.prototype ? ctor.prototype : null;
  };
  const sender = proto("RTCRtpSender");
  const receiver = proto("RTCRtpReceiver");
  return {
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
    isTauri: typeof window !== "undefined" && !!window.__TAURI_INTERNALS__,
    rtcRtpScriptTransform: typeof globalThis.RTCRtpScriptTransform === "function",
    senderTransform: !!sender && "transform" in sender,
    receiverTransform: !!receiver && "transform" in receiver,
    webCrypto: typeof crypto !== "undefined" && !!crypto.subtle,
    sdkScriptTransformSupported: safeCall(isScriptTransformSupported),
    sdkE2eeSupported: safeCall(isE2EESupported),
  };
}

function safeCall(fn) {
  try {
    return !!fn();
  } catch {
    return false;
  }
}

/** 0a: WebCrypto inside a Worker (the SFrame transform runs there). */
export function checkWorkerCrypto() {
  return new Promise((resolve) => {
    try {
      const source =
        "self.onmessage=async()=>{try{await crypto.subtle.generateKey({name:'AES-GCM',length:128},true,['encrypt','decrypt']);self.postMessage(true)}catch(e){self.postMessage(false)}};";
      const worker = new Worker(URL.createObjectURL(new Blob([source])));
      const timer = setTimeout(() => {
        worker.terminate();
        resolve(false);
      }, 3000);
      worker.onmessage = (event) => {
        clearTimeout(timer);
        worker.terminate();
        resolve(event.data === true);
      };
      worker.onerror = () => {
        clearTimeout(timer);
        worker.terminate();
        resolve(false);
      };
      worker.postMessage(null);
    } catch {
      resolve(false);
    }
  });
}

/**
 * 0a-extra: can this engine load MODULE workers at all? LiveKit's
 * "worker is not ready" is silent about why its transform worker failed, so
 * the probe measures the engine capability with its own ping worker; the
 * SDK-worker half of the question is answered by the 0b connect retries
 * (dev bundles pre-package deps, where worker chunks are a known artifact —
 * the production bundle is the authoritative test).
 */
export function checkModuleWorkers() {
  return new Promise((resolve) => {
    const result = { plainModuleWorker: null };
    try {
      const worker = new Worker(new URL("./e2eeProbePing.worker.js", import.meta.url), {
        type: "module",
      });
      const timer = setTimeout(() => {
        if (result.plainModuleWorker === null) result.plainModuleWorker = "timeout";
        worker.terminate();
        resolve(result);
      }, 3000);
      worker.onmessage = () => {
        clearTimeout(timer);
        if (result.plainModuleWorker === null) result.plainModuleWorker = "ok";
        worker.terminate();
        resolve(result);
      };
      worker.onerror = (event) => {
        clearTimeout(timer);
        if (result.plainModuleWorker === null) {
          result.plainModuleWorker = `error: ${event.message || "worker load failed"}`;
        }
        worker.terminate();
        resolve(result);
      };
      worker.postMessage("ping");
    } catch (err) {
      result.plainModuleWorker = `throw: ${err && err.message ? err.message : err}`;
      resolve(result);
    }
  });
}

/**
 * 0a-extra: does the SDK's own transform worker answer its init handshake in
 * this engine/bundle? LiveKit's manager awaits the worker's initAck before
 * it lets connect() finish, and a worker that boots but never acks shows up
 * as a silent connect() hang — so the probe asks the worker directly.
 */
export function checkSdkWorker() {
  return new Promise((resolve) => {
    try {
      const worker = new E2EEWorker();
      const seen = [];
      const finish = (value) => {
        worker.terminate();
        resolve(value);
      };
      const timer = setTimeout(() => {
        finish(`timeout (no initAck); seen: ${seen.slice(0, 6).join(" | ") || "nothing"}`);
      }, 4000);
      worker.onmessage = (event) => {
        const data = event.data || {};
        const text = data.data && data.data.msg ? ` ${data.data.msg}` : "";
        seen.push(`${data.kind}${text}`);
        if (data.kind === "initAck") {
          clearTimeout(timer);
          finish(`ok (initAck; also saw: ${seen.slice(0, 4).join(" | ")})`);
        }
      };
      worker.onerror = (event) => {
        clearTimeout(timer);
        finish(`error: ${event.message || "worker load failed"}; seen: ${seen.slice(0, 4).join(" | ")}`);
      };
      worker.postMessage({
        kind: "init",
        data: {
          keyProviderOptions: {
            sharedKey: true,
            ratchetSalt: "LKFrameEncryptionKey",
            ratchetWindowSize: 0,
            failureTolerance: 10,
            keyringSize: 10,
            keySize: 128,
          },
          loglevel: "debug",
        },
      });
    } catch (err) {
      resolve(`throw: ${err && err.message ? err.message : err}`);
    }
  });
}

const b64url = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/**
 * Mint a LiveKit join token for the loopback dev server (HS256, WebCrypto).
 * Dev-only: the secret comes from docker/.env and never ships.
 */
export async function mintLoopbackToken({ apiKey, apiSecret, identity, room }) {
  const enc = new TextEncoder();
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const payload = b64url(
    enc.encode(
      JSON.stringify({
        iss: apiKey,
        sub: identity,
        iat: now - 5,
        nbf: now - 5,
        exp: now + 3600,
        video: {
          room,
          roomJoin: true,
          canPublish: true,
          canSubscribe: true,
          canPublishData: true,
        },
      })
    )
  );
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(apiSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = b64url(
    await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(`${header}.${payload}`))
  );
  return `${header}.${payload}.${signature}`;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The Android emulator's `localhost` is the emulator itself; the host's
 * loopback server lives at 10.0.2.2. Rewrite silently (and log it) so a
 * probe run on the emulator can never fail with "Failed to fetch" again.
 * Real devices keep whatever the operator typed (LAN IP or adb reverse).
 */
const ANDROID_EMULATOR_UA = /sdk_gphone|Emulator|goldfish|ranchu/i;
export function normalizeLoopbackUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const isLoopback = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    const isAndroidEmulator =
      /Android/.test(navigator.userAgent) && ANDROID_EMULATOR_UA.test(navigator.userAgent);
    if (isLoopback && isAndroidEmulator) {
      parsed.hostname = "10.0.2.2";
      return { url: parsed.toString(), rewritten: true };
    }
  } catch {
    // not a URL we can parse — hand it back untouched
  }
  return { url: rawUrl, rewritten: false };
}

/** Count rendered frames on a video element for `ms` milliseconds. */
function countRenderedFrames(video, ms) {
  return new Promise((resolve) => {
    let frames = 0;
    let stopped = false;
    const bump = () => {
      frames += 1;
      if (!stopped && typeof video.requestVideoFrameCallback === "function") {
        video.requestVideoFrameCallback(bump);
      }
    };
    if (typeof video.requestVideoFrameCallback === "function") {
      video.requestVideoFrameCallback(bump);
    }
    setTimeout(() => {
      stopped = true;
      resolve(frames);
    }, ms);
  });
}


/** Animated canvas → MediaStream video track (no camera permission). */
function syntheticVideoTrack(label) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext("2d");
  let tick = 0;
  const timer = setInterval(() => {
    tick += 1;
    ctx.fillStyle = tick % 2 ? "#1d4ed8" : "#0f172a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.font = "48px monospace";
    ctx.fillText(`${label} ${tick}`, 24, 96);
  }, 66); // ~15 fps
  const stream = canvas.captureStream(15);
  const track = stream.getVideoTracks()[0];
  track._stopProbe = () => {
    clearInterval(timer);
    track.stop();
  };
  return track;
}

/** Oscillator → MediaStream audio track (no microphone permission). */
function syntheticAudioTrack() {
  const context = new AudioContext();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  gain.gain.value = 0.001; // audible to the pipeline, not to the room
  const destination = context.createMediaStreamDestination();
  oscillator.connect(gain).connect(destination);
  oscillator.start();
  context.resume().catch(() => {}); // headless shells may refuse; silence is fine
  const track = destination.stream.getAudioTracks()[0];
  track._stopProbe = () => {
    track.stop();
    oscillator.stop();
    context.close().catch(() => {});
  };
  return track;
}

function hiddenVideo() {
  const video = document.createElement("video");
  video.autoplay = true;
  video.playsInline = true;
  video.muted = true;
  video.style.cssText = "position:fixed;left:-9999px;top:0;width:2px;height:2px;";
  document.body.appendChild(video);
  return video;
}

/**
 * 0b: encrypted round trip inside ONE webview (sender + receiver transforms
 * of this engine), against the loopback LiveKit server.
 *
 * Room A publishes synthetic camera + microphone + screen-share tracks with
 * E2EE on; room B (same key, subscribed after A published = the late-joiner
 * path) must render decrypted frames. A local MediaRecorder runs on A's
 * pre-encryption stream to prove local recording coexists with media E2EE.
 */
export async function runRoundTrip({ url, apiKey, apiSecret, room = "e2ee-probe", onLog = () => {} }) {
  // Watchdog: whatever happens, the probe must post a result (the headless
  // runner and the on-screen UI both wait on it).
  const watchdog = sleep(120000).then(() => {
    const timeout = new Error("spike watchdog: no result within 120s");
    timeout.probeTimeout = true;
    throw timeout;
  });
  try {
    return await Promise.race([runRoundTripInner({ url, apiKey, apiSecret, room, onLog }), watchdog]);
  } catch (err) {
    if (err && err.probeTimeout) {
      onLog("watchdog fired — returning NO-GO");
      return {
        url,
        room,
        connected: false,
        e2eeEnabled: false,
        camera: { renderedFrames: 0, videoWidth: 0 },
        screen: { renderedFrames: 0, videoWidth: 0 },
        recorderBytes: 0,
        errors: [err.message],
        verdict: "NO-GO",
      };
    }
    throw err;
  }
}

async function runRoundTripInner({ url, apiKey, apiSecret, room = "e2ee-probe", onLog = () => {} }) {
  const errors = [];
  const log = (line) => onLog(line);
  const normalized = normalizeLoopbackUrl(url);
  if (normalized.rewritten) {
    log(`Android emulator detected — rewrote loopback URL to ${normalized.url}`);
  }
  url = normalized.url;
  const result = {
    url,
    room,
    connected: false,
    e2eeEnabled: false,
    camera: { renderedFrames: 0, videoWidth: 0 },
    screen: { renderedFrames: 0, videoWidth: 0 },
    recorderBytes: 0,
    errors,
  };

  const tokens = {};
  const videos = [];
  const rooms = [];
  const tracks = [];
  let recorder = null;

  const cleanup = () => {
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // already stopped
      }
    }
    tracks.forEach((track) => track._stopProbe && track._stopProbe());
    videos.forEach((video) => video.remove());
    rooms.forEach((r) => r.disconnect().catch(() => {}));
  };

  try {
    for (const identity of ["probe-a", "probe-b"]) {
      tokens[identity] = await mintLoopbackToken({ apiKey, apiSecret, identity, room });
    }
    log("tokens minted for probe-a / probe-b");

    const makeRoom = async (identity) => {
      // The key is installed AFTER setE2EEEnabled(): the SDK's transform
      // worker only exists once the manager is up, and setKey before that
      // fails with "worker is missing".
      const keyProvider = new ExternalE2EEKeyProvider();
      // One worker per room: the manager takes exclusive ownership of
      // onmessage/onerror.
      const lkRoom = new Room({
        e2ee: { keyProvider, worker: new E2EEWorker() },
      });
      rooms.push(lkRoom);
      // Phase-0 instrumentation: separate a signal-level hang from a
      // post-signal (E2EE setup) hang inside connect().
      lkRoom.on(RoomEvent.SignalConnected, () => log(`${identity} signal connected`));
      lkRoom.on(RoomEvent.Connected, () => log(`${identity} RoomEvent.Connected`));
      const stallTimer = setTimeout(
        () => log(`${identity}: still inside connect() after 10s`),
        10000
      );
      // With the e2ee option present, connect() awaits the transform worker;
      // retry while it boots instead of failing the whole spike. Bounded:
      // each failed attempt waits out the SDK's internal timeout, so too
      // many retries would outlive the headless runner's deadline.
      log(`${identity} connecting…`);
      for (let attempt = 1; ; attempt += 1) {
        try {
          await lkRoom.connect(url, tokens[identity]);
          clearTimeout(stallTimer);
          log(`${identity} connected (attempt ${attempt})`);
          break;
        } catch (err) {
          clearTimeout(stallTimer);
          const msg = err && err.message ? err.message : String(err);
          if (!/worker is not ready/i.test(msg) || attempt >= 6) throw err;
          log(`${identity}: E2EE worker not ready yet, retrying connect (${attempt})`);
          await sleep(300);
        }
      }
      return { lkRoom, keyProvider };
    };

    const a = await makeRoom("probe-a");
    const b = await makeRoom("probe-b");
    const roomA = a.lkRoom;
    const roomB = b.lkRoom;
    result.connected = true;

    // Attach decrypted video on B as soon as it subscribes. Registered BEFORE
    // A publishes: auto-subscription can complete within milliseconds, and a
    // listener registered after the fact silently misses the first tracks
    // (the camera miss in the 2026-12-03 iOS run was exactly this bug).
    const attached = { camera: null, screen: null };
    const attachVideo = (track, publication) => {
      if (track.kind !== Track.Kind.Video) return;
      const slot = publication.source === Track.Source.ScreenShare ? "screen" : "camera";
      if (attached[slot]) return;
      const video = hiddenVideo();
      videos.push(video);
      track.attach(video);
      video.play().catch(() => {});
      attached[slot] = video;
      log(`room B attached ${slot} track`);
    };
    roomB.on(RoomEvent.TrackSubscribed, attachVideo);

    // The SDK's transform worker boots asynchronously; setE2EEEnabled throws
    // "worker is not ready" until it signals ready, so retry for up to 10 s.
    const enableE2EE = async (lkRoom, identity) => {
      for (let attempt = 1; attempt <= 40; attempt += 1) {
        try {
          await lkRoom.setE2EEEnabled(true);
          log(`${identity} E2EE enabled (worker ready, attempt ${attempt})`);
          return;
        } catch (err) {
          const msg = err && err.message ? err.message : String(err);
          if (!/worker is not ready/i.test(msg)) throw err;
          await sleep(250);
        }
      }
      throw new Error(`${identity}: E2EE worker never became ready within 10s`);
    };
    await enableE2EE(roomA, "probe-a");
    await enableE2EE(roomB, "probe-b");
    await a.keyProvider.setKey(PROBE_KEY);
    await b.keyProvider.setKey(PROBE_KEY);
    result.e2eeEnabled = true;
    log("shared spike key installed on both rooms");

    // Publish synthetic media from A *after* E2EE is on, so every track is
    // encrypted from its first frame.
    const cameraTrack = syntheticVideoTrack("cam");
    const audioTrack = syntheticAudioTrack();
    const screenTrack = syntheticVideoTrack("scr");
    tracks.push(cameraTrack, audioTrack, screenTrack);

    // Local recording coexistence: record the PRE-encryption local stream.
    const recorderChunks = [];
    recorder = new MediaRecorder(new MediaStream([cameraTrack.clone()]));
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size) recorderChunks.push(event.data.size);
    };
    recorder.start(500);

    await roomA.localParticipant.publishTrack(cameraTrack, { source: Track.Source.Camera });
    await roomA.localParticipant.publishTrack(audioTrack, { source: Track.Source.Microphone });
    log("camera + audio published (encrypted)");
    await sleep(1500);
    await roomA.localParticipant.publishTrack(screenTrack, { source: Track.Source.ScreenShare });
    log("screen-share published (encrypted)");

    // Belt and braces: pick up anything B subscribed to before the listener
    // existed (re-subscribes, reconnects, future SDK timing changes).
    for (const participant of roomB.remoteParticipants.values()) {
      for (const publication of participant.trackPublications.values()) {
        if (publication.isSubscribed && publication.track) {
          attachVideo(publication.track, publication);
        }
      }
    }

    // Wait for both slots, then measure for 5 s.
    for (let i = 0; i < 20 && (!attached.camera || !attached.screen); i += 1) {
      await sleep(500);
    }
    if (!attached.camera) errors.push("room B never received the camera track");
    if (!attached.screen) errors.push("room B never received the screen-share track");

    const measurements = await Promise.all([
      attached.camera ? countRenderedFrames(attached.camera, 5000) : Promise.resolve(0),
      attached.screen ? countRenderedFrames(attached.screen, 5000) : Promise.resolve(0),
    ]);
    result.camera.renderedFrames = measurements[0];
    result.camera.videoWidth = attached.camera ? attached.camera.videoWidth : 0;
    result.screen.renderedFrames = measurements[1];
    result.screen.videoWidth = attached.screen ? attached.screen.videoWidth : 0;
    log(
      `rendered frames in 5s — camera: ${result.camera.renderedFrames}, screen: ${result.screen.renderedFrames}`
    );

    if (recorder.state !== "inactive") recorder.stop();
    await sleep(300);
    result.recorderBytes = recorderChunks.reduce((sum, size) => sum + size, 0);
    log(`local MediaRecorder captured ${result.recorderBytes} bytes alongside E2EE`);

    if (result.camera.renderedFrames === 0 && attached.camera) {
      errors.push("camera track arrived but rendered no decrypted frames");
    }
    if (result.screen.renderedFrames === 0 && attached.screen) {
      errors.push("screen-share track arrived but rendered no decrypted frames");
    }
    if (result.recorderBytes === 0) {
      errors.push("local MediaRecorder captured nothing");
    }
  } catch (err) {
    errors.push(err && err.message ? err.message : String(err));
    log(`spike failed: ${errors[errors.length - 1]}`);
  } finally {
    cleanup();
  }

  result.verdict =
    result.connected &&
    result.e2eeEnabled &&
    result.camera.renderedFrames > 0 &&
    result.screen.renderedFrames > 0 &&
    result.recorderBytes > 0 &&
    errors.length === 0
      ? "GO"
      : "NO-GO";
  return result;
}

