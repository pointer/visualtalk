/**
 * CSS previews for the pre-join "background" picker (Pro edition).
 *
 * Only the *colour* backdrop is a CSS effect. Blur deliberately is not: a
 * whole-frame CSS `blur()` blurs the participant too, which is not what
 * "background blur" means. Blur is painted frame by frame by
 * `backgroundSegmenter.js` (sharp person over a blurred backdrop) on the same
 * canvas the WKWebView mirror uses, so this module clears any CSS effect for it.
 *
 * WHICH ELEMENT MATTERS. On macOS and iOS the app cannot rely on the native
 * <video> layer: WKWebView decodes frames but never composites them, so
 * `canvasVideoFallback.js` mirrors every frame into a <canvas> and the <video>
 * itself is kept at `opacity: 0`. Styling that invisible <video> therefore
 * produces nothing on screen — which is why the colour backdrop looked dead on
 * a macOS desktop or iOS build. Callers pass every painted surface and this
 * module styles them all.
 */

/**
 * Inline styles for the selected background. Always returns every key, with an
 * empty string meaning "no effect", so applying it also *clears* a previous
 * selection instead of leaving stale styling behind.
 *
 * @param {{ enabled: boolean, kind: { type: string, value?: string } } | null | undefined} settings
 * @returns {{ backgroundColor: string }}
 */
export function previewEffectStyles(settings) {
  const kind = settings && settings.enabled ? settings.kind : null;

  if (kind && kind.type === "color" && kind.value) {
    return { backgroundColor: kind.value };
  }

  // `none`, a disabled selection, `blur` (painted by the segmenter) and an
  // unsupported kind (`image` has no picker button yet) all mean "leave the
  // camera picture alone".
  return { backgroundColor: "" };
}

/**
 * True when two selections are the same choice, so echoing Rust's stored value
 * back does not have to churn the signal. Every churn re-runs the preview
 * effects, which restarts the renderer — expensive for an unchanged answer.
 *
 * @param {{ enabled: boolean, kind: { type: string, value?: string, path?: string } } | null | undefined} a
 * @param {{ enabled: boolean, kind: { type: string, value?: string, path?: string } } | null | undefined} b
 */
export function sameBackground(a, b) {
  if (!a || !b || a.enabled !== b.enabled) return false;
  const left = a.kind || {};
  const right = b.kind || {};
  if (left.type !== right.type) return false;
  return (left.value ?? "") === (right.value ?? "") && (left.path ?? "") === (right.path ?? "");
}

/**
 * Apply (or clear) the CSS preview effect on each painted surface. Missing
 * elements are skipped — either may be absent while the preview is set up.
 *
 * @param {{ enabled: boolean, kind: object } | null | undefined} settings
 * @param {Array<HTMLElement | null | undefined>} elements
 */
export function applyPreviewEffect(settings, elements) {
  const styles = previewEffectStyles(settings);
  for (const el of elements || []) {
    if (!el || !el.style) continue;
    el.style.backgroundColor = styles.backgroundColor;
  }
}
