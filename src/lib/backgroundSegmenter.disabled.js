/**
 * Community Edition stub for `backgroundSegmenter.js`.
 *
 * `vite.config.js` aliases the real module to this file unless the build is the
 * Pro edition, exactly as it does for the media-E2EE probe. That keeps Google's
 * MediaPipe vision runtime (and its ~14 MB of WebAssembly) out of every
 * Community binary, in line with ADR 0008 (backgrounds are a Pro feature) and
 * ADR 0018 (the segmentation dependency).
 */

/** No blur in Community Edition: the picker is hidden too (ADR 0008). */
export function startBackgroundBlurPreview() {
  return () => {};
}
