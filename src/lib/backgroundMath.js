/**
 * Pure geometry and mask math for background blur (ADR 0018).
 *
 * Kept apart from `backgroundSegmenter.js` so it can be unit-tested with plain
 * Node: that module imports the MediaPipe runtime and Vite `?url` assets, which
 * do not resolve outside a browser bundle.
 */

/** Confidence ramp that turns the soft model output into a crisp edge: below
 *  `EDGE_LOW` is backdrop, above `EDGE_HIGH` is person. */
export const EDGE_LOW = 0.3;
export const EDGE_HIGH = 0.7;

/**
 * Turn a MediaPipe confidence mask (person probability per pixel) into an RGBA
 * image whose alpha is the person coverage.
 *
 * The RGB channels are left opaque white: the result is only ever used as a
 * `destination-in` mask, where only alpha matters.
 *
 * @param {Float32Array} confidence
 * @param {Uint8ClampedArray} rgba - Destination, 4 bytes per pixel.
 * @returns {Uint8ClampedArray} the same buffer, for convenience.
 */
export function maskAlpha(confidence, rgba) {
  const span = EDGE_HIGH - EDGE_LOW;
  for (let i = 0, j = 0; i < confidence.length; i++, j += 4) {
    const ramped = (confidence[i] - EDGE_LOW) / span;
    const alpha = ramped <= 0 ? 0 : ramped >= 1 ? 255 : ramped * 255;
    rgba[j] = 255;
    rgba[j + 1] = 255;
    rgba[j + 2] = 255;
    rgba[j + 3] = alpha;
  }
  return rgba;
}

/**
 * Fraction of pixels the model calls "person" (confidence above the ramp's
 * midpoint). Exported for the unit test.
 *
 * A webcam frame is never ~100 % person, so a mask that says it is has come
 * back wrong — that is the one failure mode that looks like success: a fully
 * opaque mask paints the sharp frame everywhere and nothing gets blurred.
 *
 * @param {Float32Array} confidence
 */
export function maskCoverage(confidence) {
  if (!confidence || confidence.length === 0) return 0;
  const middle = (EDGE_LOW + EDGE_HIGH) / 2;
  let person = 0;
  for (let i = 0; i < confidence.length; i++) {
    if (confidence[i] > middle) person++;
  }
  return person / confidence.length;
}

/**
 * Mean luminance (0–255) of an RGBA buffer. Used to tell "the camera is really
 * looking at something" from "MediaPipe was handed a black frame": an all-black
 * input produces an empty mask, and that is a capture problem, not a
 * segmentation one.
 *
 * @param {Uint8ClampedArray} rgba
 */
export function averageLuminance(rgba) {
  if (!rgba || rgba.length === 0) return 0;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    sum += (rgba[i] + rgba[i + 1] + rgba[i + 2]) / 3;
    count++;
  }
  return count === 0 ? 0 : sum / count;
}

/**
 * Highest confidence in a mask. A mask whose peak is ~0 has no data at all —
 * the signature of a broken readback, as opposed to a genuinely empty room,
 * which still has small but non-zero confidences on furniture and walls.
 *
 * @param {Float32Array} confidence
 */
export function maskPeak(confidence) {
  if (!confidence || confidence.length === 0) return 0;
  let peak = 0;
  for (let i = 0; i < confidence.length; i++) {
    if (confidence[i] > peak) peak = confidence[i];
  }
  return peak;
}

/**
 * Mean difference between horizontally neighbouring pixels: a cheap "how much
 * fine detail is here" metric. Used to compare the composited canvas with the
 * camera frame it was built from — a blurred backdrop has much lower detail.
 *
 * @param {Uint8ClampedArray} rgba
 * @param {number} width
 * @param {number} height
 */
export function neighbourDetail(rgba, width, height) {
  if (!rgba || width < 2 || height < 1) return 0;
  let sum = 0;
  let count = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 1; x < width; x++) {
      const i = (y * width + x) * 4;
      const j = i - 4;
      const here = (rgba[i] + rgba[i + 1] + rgba[i + 2]) / 3;
      const left = (rgba[j] + rgba[j + 1] + rgba[j + 2]) / 3;
      sum += Math.abs(here - left);
      count++;
    }
  }
  return count === 0 ? 0 : sum / count;
}

/**
 * Source rect that fills a destination box without distorting (CSS
 * `object-fit: cover`). A source with no dimensions yet (video not started)
 * maps to the whole box so callers never divide by zero.
 *
 * @param {number} srcW
 * @param {number} srcH
 * @param {number} dstW
 * @param {number} dstH
 * @returns {{ dx: number, dy: number, dw: number, dh: number }}
 */
export function coverRect(srcW, srcH, dstW, dstH) {
  if (!srcW || !srcH) return { dx: 0, dy: 0, dw: dstW, dh: dstH };
  const scale = Math.max(dstW / srcW, dstH / srcH);
  const dw = srcW * scale;
  const dh = srcH * scale;
  return { dx: (dstW - dw) / 2, dy: (dstH - dh) / 2, dw, dh };
}
