import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EDGE_HIGH,
  EDGE_LOW,
  averageLuminance,
  coverRect,
  maskAlpha,
  maskCoverage,
  maskPeak,
  neighbourDetail,
} from "./backgroundMath.js";

/** Build an RGBA buffer the way `CanvasRenderingContext2D` does. */
const rgba = (pixels) => new Uint8ClampedArray(pixels * 4);

test("a confident person pixel is fully opaque, background fully transparent", () => {
  const out = maskAlpha(new Float32Array([0.95, 0.05, 0.0, 1.0]), rgba(4));

  assert.equal(out[3], 255);
  assert.equal(out[7], 0);
  assert.equal(out[11], 0);
  assert.equal(out[15], 255);
  // The RGB channels stay white: the buffer is only used as an alpha mask.
  assert.deepEqual([out[0], out[1], out[2]], [255, 255, 255]);
});

test("the uncertain middle is a ramp, and the cut edge is where it is documented", () => {
  // Just below/above the ramp stays hard; the midpoint is half transparent.
  assert.equal(maskAlpha(new Float32Array([EDGE_LOW - 0.01]), rgba(1))[3], 0);
  assert.equal(maskAlpha(new Float32Array([EDGE_HIGH + 0.01]), rgba(1))[3], 255);
  const mid = maskAlpha(new Float32Array([(EDGE_LOW + EDGE_HIGH) / 2]), rgba(1))[3];
  assert.ok(mid > 100 && mid < 160, `expected ~128, got ${mid}`);
});

test("a shorter confidence mask does not overrun the RGBA buffer", () => {
  // MediaPipe returns one value per mask pixel; the buffer is sized to match.
  const out = maskAlpha(new Float32Array([1, 1]), rgba(2));
  assert.equal(out.length, 8);
  assert.deepEqual([...out], [255, 255, 255, 255, 255, 255, 255, 255]);
});

test("cover crops the overflowing side and centres the frame", () => {
  // 16:9 camera into a 4:3 box: the sides overflow by 133.3 px each.
  const rect = coverRect(1920, 1080, 800, 600);
  assert.equal(rect.dy, 0);
  assert.equal(rect.dh, 600);
  assert.equal(rect.dw, 1066.6666666666667);
  assert.equal(rect.dx, -133.33333333333337);
});

test("coverage separates a real mask from a broken one", () => {
  // A webcam frame is a mix; a mask that is all-person (or all-background) has
  // come back wrong and would leave the picture sharp instead of blurred.
  const mixed = new Float32Array(10);
  mixed.fill(0.9, 0, 3); // three person pixels
  mixed.fill(0.1, 3); // seven background pixels
  assert.equal(maskCoverage(mixed), 0.3);

  assert.equal(maskCoverage(new Float32Array(16).fill(1)), 1);
  assert.equal(maskCoverage(new Float32Array(16)), 0);
  assert.equal(maskCoverage(null), 0);
});

test("brightness and peak expose a black camera and a dead mask", () => {
  // A black frame from the camera: MediaPipe would return an empty mask, and the
  // blame belongs to capture, not to the delegate.
  assert.equal(averageLuminance(new Uint8ClampedArray(16)), 0);
  const grey = new Uint8ClampedArray(8).fill(120);
  assert.equal(averageLuminance(grey), 120);
  assert.equal(averageLuminance(null), 0);

  // A dead mask has no data at all; an empty room still has small confidences.
  assert.equal(maskPeak(new Float32Array(8)), 0);
  assert.ok(Math.abs(maskPeak(new Float32Array([0.02, 0.4, 0.1])) - 0.4) < 1e-6);
  assert.equal(maskPeak(null), 0);
});

test("detail separates a blurred surface from a sharp one", () => {
  // Two pixels wide, three tall: a hard edge has high neighbour detail, a flat
  // fill has none. This is the comparison the diagnostics line reports.
  const sharp = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 255, 255, 255, 255, 255]);
  const flat = new Uint8ClampedArray(16).fill(128);
  assert.equal(neighbourDetail(sharp, 2, 2), 255);
  assert.equal(neighbourDetail(flat, 2, 2), 0);
  assert.equal(neighbourDetail(sharp, 1, 2), 0); // no horizontal neighbour
  assert.equal(neighbourDetail(null, 2, 2), 0);
});

test("a camera with no frames yet maps to the whole box", () => {
  assert.deepEqual(coverRect(0, 0, 640, 480), { dx: 0, dy: 0, dw: 640, dh: 480 });
});
