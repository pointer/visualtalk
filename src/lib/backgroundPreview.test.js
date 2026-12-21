import assert from "node:assert/strict";
import { test } from "node:test";
import { applyPreviewEffect, previewEffectStyles, sameBackground } from "./backgroundPreview.js";

/** Minimal stand-in for a DOM element: only `style` is read. */
const surface = () => ({ style: { backgroundColor: "" } });

const BLUR = { enabled: true, kind: { type: "blur" } };
const NONE = { enabled: false, kind: { type: "none" } };
const BLUE = { enabled: true, kind: { type: "color", value: "#2563eb" } };

test("blur is painted by the segmenter, not by a CSS effect", () => {
  // A CSS blur() covered the participant as well; `backgroundSegmenter.js`
  // paints sharp-person-over-blurred-backdrop instead, so this module must not
  // add a filter that would stack on top of it.
  assert.deepEqual(previewEffectStyles(BLUR), { backgroundColor: "" });

  const canvas = surface();
  canvas.style.backgroundColor = "#123456";
  applyPreviewEffect(BLUR, [canvas]);
  assert.equal(canvas.style.backgroundColor, "");
});

test("selecting None clears a previous effect instead of leaving it on", () => {
  const video = surface();
  applyPreviewEffect(BLUE, [video]);
  assert.equal(video.style.backgroundColor, "#2563eb");

  applyPreviewEffect(NONE, [video]);
  assert.equal(video.style.backgroundColor, "");
});

test("a disabled selection shows the raw camera picture", () => {
  // Rust can hold `{ enabled: false, kind: { type: "color", ... } }`; disabled wins.
  assert.deepEqual(previewEffectStyles({ enabled: false, kind: { type: "color", value: "#fff" } }), {
    backgroundColor: "",
  });
});

test("the colour option paints every painted surface", () => {
  // On macOS/iOS the visible surface is the canvas mirror, so a style set only
  // on the opacity-0 <video> is invisible.
  const video = surface();
  const canvas = surface();
  applyPreviewEffect(BLUE, [video, canvas]);

  assert.equal(video.style.backgroundColor, "#2563eb");
  assert.equal(canvas.style.backgroundColor, "#2563eb");
});

test("an unchanged selection is not re-applied", () => {
  // Rust echoes the stored settings back after every write. Re-assigning an
  // identical value would re-run the preview effects and restart the renderer.
  assert.equal(sameBackground(BLUR, { enabled: true, kind: { type: "blur" } }), true);
  assert.equal(sameBackground(BLUE, { enabled: true, kind: { type: "color", value: "#2563eb" } }), true);
  assert.equal(sameBackground(BLUE, { enabled: true, kind: { type: "color", value: "#ff0000" } }), false);
  assert.equal(sameBackground(BLUR, { enabled: false, kind: { type: "blur" } }), false);
  assert.equal(sameBackground(BLUR, BLUE), false);
  assert.equal(sameBackground(null, BLUR), false);
});

test("unsupported kinds and missing targets are tolerated", () => {
  // `BackgroundKind::Image` exists in Rust but has no picker button yet.
  assert.deepEqual(previewEffectStyles({ enabled: true, kind: { type: "image", path: "/x.png" } }), {
    backgroundColor: "",
  });

  assert.doesNotThrow(() => applyPreviewEffect(BLUR, [null, undefined, {}, surface()]));
  assert.doesNotThrow(() => applyPreviewEffect(null, []));
  assert.doesNotThrow(() => applyPreviewEffect(BLUR, null));
});
