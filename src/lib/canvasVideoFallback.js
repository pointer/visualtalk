import { IS_IOS } from "./platform";

/**
 * WKWebView sometimes decodes camera/WebRTC frames perfectly
 * (readyState 4, currentTime advancing, drawImage() returns real pixels) but
 * never composites the native <video> layer on screen — the tile stays black.
 * Mirroring frames into a <canvas> uses the regular paint path, which renders
 * reliably. Observed on Tauri desktop on macOS and in the Tauri iOS shell
 * (there every tile, local preview included, stays black while audio and
 * track stats look healthy); Android and plain browsers keep the native (and
 * cheaper) <video> path.
 */
const IN_TAURI_SHELL =
  typeof window !== "undefined" && !!window.__TAURI_INTERNALS__;

export const IS_WKWEBVIEW_MAC =
  IN_TAURI_SHELL
  && typeof navigator !== "undefined"
  && /Mac OS X|Macintosh/.test(navigator.userAgent)
  && !/iPhone|iPad|iPod/.test(navigator.userAgent);

/** True inside the iOS WKWebView shell, where the same compositing bug bites. */
export const IS_WKWEBVIEW_IOS = IN_TAURI_SHELL && IS_IOS;

/** True when tiles must mirror frames into a <canvas> to become visible. */
export const USE_CANVAS_VIDEO = IS_WKWEBVIEW_MAC || IS_WKWEBVIEW_IOS;

/**
 * One marker for "the loop currently painting this element", shared by every
 * painter in the app (`startCanvasVideo` here, the background-blur renderer in
 * `backgroundSegmenter.js`). Whichever starts last owns the canvas and stops the
 * previous owner.
 *
 * Two painters on one canvas is not cosmetic: they interleave frames, so the
 * plain mirror can repaint a sharp picture over the blurred composite (or the
 * reverse) and the preview ends up sharp with nothing in the console to explain
 * it. It also happens across a hot reload, where an old module's loop keeps
 * running — hence a property on the element (`Symbol.for`, so separate module
 * copies agree) rather than a variable in module scope.
 */
export const PREVIEW_PAINTER = Symbol.for("visualtalk.preview-painter");

/**
 * Continuously draws `video` frames into `canvas` (cover by default,
 * `contain` for screen shares, optional horizontal mirror for selfies).
 * Returns a stop function. Prefers requestVideoFrameCallback so we only
 * repaint when a new frame actually arrives.
 */
export function startCanvasVideo(video, canvas, { mirror = false, contain = false } = {}) {
  if (!video || !canvas) return () => {};
  canvas[PREVIEW_PAINTER]?.();
  let stopped = false;
  let rafId = 0;
  let vfcId = 0;

  const draw = () => {
    if (stopped) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (vw > 0 && vh > 0 && canvas.clientWidth > 0 && canvas.clientHeight > 0) {
      // Cap the pixel ratio: on 3x phones the mirror canvas would otherwise
      // cost ~9x the CSS-pixel fill rate per frame for no visible gain.
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const ch = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== cw) canvas.width = cw;
      if (canvas.height !== ch) canvas.height = ch;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const scale = contain
          ? Math.min(cw / vw, ch / vh)
          : Math.max(cw / vw, ch / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        const dx = (cw - dw) / 2;
        const dy = (ch - dh) / 2;
        ctx.clearRect(0, 0, cw, ch);
        ctx.save();
        if (mirror) {
          ctx.translate(cw, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, dx, dy, dw, dh);
        ctx.restore();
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
    if (canvas[PREVIEW_PAINTER] === stop) delete canvas[PREVIEW_PAINTER];
  }

  canvas[PREVIEW_PAINTER] = stop;
  return stop;
}
