/**
 * Background blur for the pre-join camera preview (Pro edition).
 *
 * "Blur" has to keep *you* sharp and soften only what is behind you, which no
 * CSS filter can do: something has to decide, per pixel, which part of the
 * frame is a person. This module runs Google's MediaPipe **selfie segmenter**
 * inside the webview, composites a blurred copy of the frame as the backdrop
 * and paints your segmentation mask on top, so the person survives untouched.
 *
 * Why a bundled ML runtime is an acceptable cost here (ADR 0018): it is the
 * only way to get the effect working offline on every platform, it is
 * Apache-2.0, and it ships **Pro-only** — `backgroundSegmenter.disabled.js`
 * replaces this module in Community builds (vite.config.js alias), so a CE
 * binary contains neither the code nor the ~14 MB WebAssembly.
 *
 * Model provenance (do not hand-edit the .tflite):
 *   selfie_segmenter.tflite (float16), Apache-2.0, MediaPipe model card
 *   https://storage.googleapis.com/mediapipe-models/image_segmenter/
 *     selfie_segmenter/float16/latest/selfie_segmenter.tflite
 *   sha256 191ac9529ae506ee0beefa6b2c945a172dab9d07d1e802a290a4e4038226658b
 *
 * The WASM comes from the `@mediapipe/tasks-vision` package through `?url`
 * imports, so Vite fingerprints it and it is fetched only when the user
 * actually selects Blur (this whole module is imported dynamically).
 */

import { ImageSegmenter } from "@mediapipe/tasks-vision";
import modelUrl from "../assets/mediapipe/selfie_segmenter.tflite?url";
import wasmBinaryUrl from "@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url";
import wasmLoaderUrl from "@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url";
import {
  averageLuminance,
  coverRect,
  maskAlpha,
  maskCoverage,
  maskPeak,
  neighbourDetail,
} from "./backgroundMath";
import { PREVIEW_PAINTER } from "./canvasVideoFallback";

/**
 * Backdrop blur strength, in pixels **at a 768-px-wide preview** (it scales with
 * the canvas). Bigger = blurrier. Ignored when the engine has no
 * `ctx.filter`, where the downscale fallback below is used instead.
 */
const BLUR_PX = 26;

/**
 * Fallback blur for engines without `ctx.filter` (WebKit — Safari and WKWebView —
 * has no `CanvasRenderingContext2D.filter`): the frame is painted into a canvas
 * this much smaller and scaled back up. **Bigger divisor = smaller backdrop =
 * more blur**, and it must be large to be unmistakable: at 30 the backdrop of a
 * 1536-px canvas is 51 px wide. 30 was tuned on a real camera on 2026-12-21
 * (corner detail 0.1/1.4 vs 0.4/2.4 for the sharp frame).
 */
const BLUR_DIVISOR = 30;

/** Does this engine support `ctx.filter` (Safari/WebKit 18+, Chromium 52+)? */
const SUPPORTS_CANVAS_FILTER = (() => {
  try {
    return typeof document.createElement("canvas").getContext("2d").filter === "string";
  } catch {
    return false;
  }
})();

/** Mask refresh rate: ~15 Hz. A person does not move at 30 fps, and this is the
 *  expensive half of the pipeline. */
const SEGMENT_INTERVAL_MS = 66;

/** Same cap as the canvas mirror: a 3x phone must not pay 9x the fill rate. */
const MAX_DPR = 2;

/** Widest frame handed to the model. The model resizes internally anyway; this
 *  only bounds the canvas we copy the camera into. */
const SOURCE_MAX_WIDTH = 640;

/** Size of the thumbnail used to check that the camera is not black. */
const PROBE_SIZE = 16;

/** Resolution of the backdrop-detail comparison in the one-shot diagnostics. */
const DETAIL_SIZE = 64;

/** If the model is loaded but no mask has arrived this long after the first
 *  frame, the backend is not working — try the other delegate, then say so.
 *  Generous on purpose: the first load pulls ~14 MB of WebAssembly. */
const MASK_TIMEOUT_MS = 8000;

/**
 * Delegates to try, in order. **CPU first, on purpose.** It keeps the mask in a
 * plain `Float32Array`, so reading it cannot lie. With the GPU delegate the mask
 * lives in a WebGL texture that has to be read back through the canvas; in some
 * WebKit builds that readback comes back as garbage (all ones), which paints the
 * *sharp* frame everywhere — a "background blur" that looks like it works and
 * blurs nothing. GPU stays as the fallback for devices where CPU cannot build.
 */
const DELEGATES = ["CPU", "GPU"];

/**
 * Marks the canvas currently being painted by a renderer. Shared with the plain
 * WKWebView mirror (`canvasVideoFallback.js`) so *any* painter starting on this
 * element stops the previous one — a stale mirror loop repainting sharp frames
 * over the composite is the "blur works but the preview is sharp" report.
 */
const STOP_KEY = PREVIEW_PAINTER;

/**
 * The renderer that currently owns the shared `ImageSegmenter`. MediaPipe's
 * VIDEO mode is single-consumer: two loops calling `segmentForVideo` on the
 * same instance starve one of them, and that one paints plain frames on top of
 * the other's composite. Only one renderer may exist at a time.
 */
let activeStop = null;

/** Probe once: without WebGL2 the GPU delegate is pointless, so skip it. */
function delegatesToTry() {
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2");
    if (!gl) return [DELEGATES[0]];
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return DELEGATES.slice();
  } catch {
    return [DELEGATES[0]];
  }
}

/** delegate -> Promise<ImageSegmenter>; a rejected attempt is not cached. */
const segmenters = new Map();

function getSegmenter(delegate) {
  if (!segmenters.has(delegate)) {
    const fileset = { wasmLoaderPath: wasmLoaderUrl, wasmBinaryPath: wasmBinaryUrl };
    const created = ImageSegmenter.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: modelUrl, delegate },
      runningMode: "VIDEO",
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    }).catch((error) => {
      // Retryable: the asset server or the GPU may recover later.
      segmenters.delete(delegate);
      throw error;
    });
    segmenters.set(delegate, created);
  }
  return segmenters.get(delegate);
}

/**
 * Paint the preview with the person kept sharp over a blurred backdrop.
 *
 * Returns a stop function. Until the model is ready (the first selection costs
 * a second or two) the plain camera picture is drawn, so the preview never
 * freezes or shows a fully blurred face while loading.
 *
 * @param {HTMLVideoElement} video
 * @param {HTMLCanvasElement} canvas
 * @param {{ onError?: (error: unknown) => void }} [options]
 */
export function startBackgroundBlurPreview(video, canvas, { onError } = {}) {
  if (!video || !canvas) return () => {};
  const ctx = canvas.getContext("2d");
  const backdrop = document.createElement("canvas");
  const person = document.createElement("canvas");
  const mask = document.createElement("canvas");
  // The model's input is a canvas we draw into, never the <video> itself: see
  // `segmentNow`. `probe` is a 16x16 thumbnail used to notice a black camera.
  const source = document.createElement("canvas");
  const probe = document.createElement("canvas");
  probe.width = PROBE_SIZE;
  probe.height = PROBE_SIZE;
  const detail = document.createElement("canvas");
  detail.width = DETAIL_SIZE;
  detail.height = DETAIL_SIZE;
  const backdropCtx = backdrop.getContext("2d");
  const personCtx = person.getContext("2d");
  const maskCtx = mask.getContext("2d");
  const sourceCtx = source.getContext("2d", { willReadFrequently: true });
  const probeCtx = probe.getContext("2d", { willReadFrequently: true });
  const detailCtx = detail.getContext("2d", { willReadFrequently: true });
  if (!ctx || !backdropCtx || !personCtx || !maskCtx || !sourceCtx || !probeCtx || !detailCtx) {
    return () => {};
  }

  // One painter per canvas, and one owner for the shared segmenter. Anything
  // still running is stale (a second effect run, a hot reload, a remount) and
  // must go first, otherwise it keeps overwriting the composite with plain
  // frames — that is exactly the "nothing is blurred" report.
  const stale = new Set([canvas[STOP_KEY], activeStop].filter(Boolean));
  for (const stopStale of stale) {
    console.warn("[background] stopping a renderer that was still running");
    try {
      stopStale();
    } catch {
      // A stop function that throws must not prevent the new renderer.
    }
  }

  let stopped = false;
  let maskImage = null;
  let hasMask = false;
  let lastSegmentAt = -Infinity;
  let rafId = 0;
  let vfcId = 0;
  // Delegate state machine: GPU → CPU → report. Any failure at creation *or*
  // inference demotes the delegate, because a backend that builds but cannot
  // segment is exactly the "nothing is blurred" case.
  const candidates = delegatesToTry();
  let delegate = candidates[0];
  let segmenter = null;
  const rejected = new Set();
  let troubleReported = false;
  let firstFrameAt = 0;
  let diagnosticsLogged = false;
  let paintFailureLogged = false;

  const report = (message, error) => {
    if (troubleReported) return;
    troubleReported = true;
    console.error(`[background] ${message}`, error || "");
    onError?.(error || new Error(message));
  };

  /** Drop the current delegate; try the next one or give up visibly. */
  const loseDelegate = (reason, error) => {
    if (stopped || troubleReported) return;
    rejected.add(delegate);
    segmenter = null;
    hasMask = false;
    const next = candidates.find((candidate) => !rejected.has(candidate));
    if (next) {
      console.warn(`[background] ${delegate} delegate ${reason}; trying ${next}`, error || "");
      useDelegate(next);
      return;
    }
    report(`background blur unavailable (${delegate} ${reason})`, error);
  };

  function useDelegate(name) {
    delegate = name;
    firstFrameAt = 0;
    getSegmenter(name)
      .then((created) => {
        if (stopped) return;
        segmenter = created;
        console.info(`[background] segmenter ready (delegate=${name})`);
      })
      .catch((error) => {
        if (stopped) return;
        loseDelegate("could not be created", error);
      });
  }

  useDelegate(candidates[0]);

  /** Keep the canvas backing store in step with its CSS box. */
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    return canvas.clientWidth > 0 && canvas.clientHeight > 0;
  };

  const drawCover = (context, width, height) => {
    const { dx, dy, dw, dh } = coverRect(video.videoWidth, video.videoHeight, width, height);
    context.drawImage(video, dx, dy, dw, dh);
  };

  const paintPlain = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawCover(ctx, canvas.width, canvas.height);
  };

  const paintBlurred = () => {
    const width = canvas.width;
    const height = canvas.height;

    // 1. Sharp frame first. The blurred copy in step 2 has a soft border; drawing
    //    it over the same picture makes that border fade into the picture itself
    //    instead of into transparency.
    drawCover(ctx, width, height);

    // 2. Blurred backdrop on top: a real Gaussian where the engine has
    //    `ctx.filter`, else the downscale round-trip (older WebKit).
    ctx.imageSmoothingEnabled = true;
    if (SUPPORTS_CANVAS_FILTER) {
      const px = Math.max(2, Math.round((BLUR_PX * width) / 768));
      ctx.save();
      ctx.filter = `blur(${px}px)`;
      drawCover(ctx, width, height);
      ctx.restore();
    } else {
      const bw = Math.max(1, Math.round(width / BLUR_DIVISOR));
      const bh = Math.max(1, Math.round(height / BLUR_DIVISOR));
      if (backdrop.width !== bw) backdrop.width = bw;
      if (backdrop.height !== bh) backdrop.height = bh;
      backdropCtx.clearRect(0, 0, bw, bh);
      drawCover(backdropCtx, bw, bh);
      ctx.drawImage(backdrop, 0, 0, width, height);
    }

    // 3. The person: the sharp frame, cut out with the mask, laid on top.
    if (person.width !== canvas.width) person.width = canvas.width;
    if (person.height !== canvas.height) person.height = canvas.height;
    personCtx.globalCompositeOperation = "source-over";
    personCtx.clearRect(0, 0, person.width, person.height);
    drawCover(personCtx, person.width, person.height);
    personCtx.globalCompositeOperation = "destination-in";
    personCtx.imageSmoothingEnabled = true;
    personCtx.drawImage(mask, 0, 0, person.width, person.height);
    personCtx.globalCompositeOperation = "source-over";
    ctx.drawImage(person, 0, 0);
  };

  const segmentNow = (now) => {
    if (!segmenter || now - lastSegmentAt < SEGMENT_INTERVAL_MS) return;
    lastSegmentAt = now;

    // Hand the model a canvas we drew ourselves. `drawImage(video → canvas)` is
    // the one camera path this app has always been able to trust — it is what
    // paints the preview on WKWebView — whereas giving MediaPipe the raw
    // <video> has been observed to segment a black frame in the Tauri webview
    // (first mask correct, then "person 0 %" forever).
    const width = Math.min(video.videoWidth, SOURCE_MAX_WIDTH);
    const height = Math.max(1, Math.round((width * video.videoHeight) / video.videoWidth));
    if (source.width !== width) source.width = width;
    if (source.height !== height) source.height = height;
    sourceCtx.drawImage(video, 0, 0, width, height);

    // Is there a picture at all? A black input is a camera problem, and blaming
    // the delegate for it would be wrong.
    probeCtx.drawImage(source, 0, 0, PROBE_SIZE, PROBE_SIZE);
    const brightness = Math.round(
      averageLuminance(probeCtx.getImageData(0, 0, PROBE_SIZE, PROBE_SIZE).data)
    );

    try {
      segmenter.segmentForVideo(source, now, (result) => {
        const confidence = result.confidenceMasks && result.confidenceMasks[0];
        if (!confidence) return;
        if (mask.width !== confidence.width || mask.height !== confidence.height) {
          mask.width = confidence.width;
          mask.height = confidence.height;
          maskImage = maskCtx.createImageData(confidence.width, confidence.height);
        }
        // One read of the mask: it is reused for the checks and for the RGBA
        // conversion, and on a GPU delegate each read is a transfer.
        const values = confidence.getAsFloat32Array();
        const person = Math.round(maskCoverage(values) * 100);
        const peak = maskPeak(values);
        maskAlpha(values, maskImage.data);
        maskCtx.putImageData(maskImage, 0, 0);
        if (!hasMask) {
          console.info(
            `[background] first mask ${confidence.width}x${confidence.height}, person ${person}%, peak ${peak.toFixed(2)}, input ${brightness}/255`
          );
        }
        hasMask = true;
        // An all-zero mask is NOT an error: it means nobody is in frame, and the
        // honest result is a fully blurred picture. Only hard failures (no mask
        // at all, or a throwing delegate) demote — see `loseDelegate`.
        result.close?.();
      });
    } catch (error) {
      // A delegate that throws on every frame never produces a mask; demote it
      // instead of silently painting the plain picture for the whole session.
      loseDelegate("failed during inference", error);
    }
  };

  /**
   * One-shot report of what is actually on screen, taken a moment after the
   * composite starts: the canvas' own size and computed visibility next to the
   * camera frame's, plus a detail metric for both. "The mask is right but the
   * preview is sharp" is otherwise unattributable from a bug report.
   */
  const logDiagnostics = () => {
    if (diagnosticsLogged) return;
    diagnosticsLogged = true;
    try {
      const canvasStyle = getComputedStyle(canvas);
      const videoStyle = getComputedStyle(video);
      // A reference of the same size, built from the camera frame with the same
      // cover crop: corner-to-corner comparison is only meaningful like this.
      const reference = document.createElement("canvas");
      reference.width = canvas.width;
      reference.height = canvas.height;
      const referenceCtx = reference.getContext("2d");
      const rect = coverRect(source.width, source.height, reference.width, reference.height);
      referenceCtx.drawImage(source, rect.dx, rect.dy, rect.dw, rect.dh);

      const patchW = Math.max(2, Math.round(canvas.width * 0.18));
      const patchH = Math.max(2, Math.round(canvas.height * 0.35));
      const detail = (image, x) => {
        detailCtx.drawImage(image, x, 0, patchW, patchH, 0, 0, DETAIL_SIZE, DETAIL_SIZE);
        return neighbourDetail(
          detailCtx.getImageData(0, 0, DETAIL_SIZE, DETAIL_SIZE).data,
          DETAIL_SIZE,
          DETAIL_SIZE
        );
      };
      // Top corners are backdrop on any normal call; the person sits lower.
      const corners = [0, canvas.width - patchW];
      const shown = corners.map((x) => detail(canvas, x).toFixed(1)).join("/");
      const sharp = corners.map((x) => detail(reference, x).toFixed(1)).join("/");
      const mode = SUPPORTS_CANVAS_FILTER
        ? `gaussian(${Math.max(2, Math.round((BLUR_PX * canvas.width) / 768))}px)`
        : `downscale(x${BLUR_DIVISOR})`;
      console.info(
        `[background] diagnostics: canvas ${canvas.width}x${canvas.height} ` +
          `(css ${canvas.clientWidth}x${canvas.clientHeight}, display=${canvasStyle.display}, ` +
          `opacity=${canvasStyle.opacity}, connected=${canvas.isConnected}), ` +
          `video opacity=${videoStyle.opacity}, blur=${mode}, ` +
          `corner detail canvas=${shown} source=${sharp}`
      );
    } catch (error) {
      console.warn("[background] diagnostics unavailable:", error);
    }
  };

  const draw = () => {
    if (stopped) return;
    try {
      if (resize() && video.videoWidth > 0) {
        const now = performance.now();
        if (!firstFrameAt) firstFrameAt = now;
        segmentNow(now);
        if (hasMask) {
          paintBlurred();
          if (now - firstFrameAt > 1500) logDiagnostics();
        } else {
          paintPlain();
          // Loaded but silent, or stuck loading: the delegate is not working.
          if (now - firstFrameAt > MASK_TIMEOUT_MS) {
            loseDelegate(segmenter ? "produced no mask" : "never finished loading");
          }
        }
      }
    } catch (error) {
      // Never let a throwing paint freeze the preview: log once, keep the loop
      // alive so the next frame can recover.
      if (!paintFailureLogged) {
        paintFailureLogged = true;
        console.error("[background] painting failed:", error);
      }
    }
    schedule();
  };

  const schedule = () => {
    if (stopped) return;
    if (typeof video.requestVideoFrameCallback === "function") {
      vfcId = video.requestVideoFrameCallback(() => draw());
    } else {
      rafId = requestAnimationFrame(() => draw());
    }
  };

  schedule();

  function stop() {
    stopped = true;
    if (vfcId && typeof video.cancelVideoFrameCallback === "function") {
      video.cancelVideoFrameCallback(vfcId);
      vfcId = 0;
    }
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    // Only release what we still own.
    if (canvas[STOP_KEY] === stop) delete canvas[STOP_KEY];
    if (activeStop === stop) activeStop = null;
  }

  canvas[STOP_KEY] = stop;
  activeStop = stop;
  return stop;
}
