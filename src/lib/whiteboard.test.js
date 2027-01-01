import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COLOR_PALETTE,
  MAX_POINTS_PER_STROKE,
  MAX_STROKES,
  WB_STROKE,
  addStroke,
  decodeWhiteboardMessage,
  encodeWhiteboardMessage,
  mergeStrokes,
  normaliseStroke,
  participantCanDraw,
  strokeForWire,
} from "./whiteboard.js";

const stroke = (id, points = [{ x: 0.1, y: 0.2 }]) => ({
  id,
  color: "#2563eb",
  width: 3,
  points,
});

test("a stroke survives the wire round-trip", () => {
  const raw = stroke("s1", [
    { x: 0.1, y: 0.2 },
    { x: 0.5, y: 0.6 },
  ]);
  const wire = decodeWhiteboardMessage(
    encodeWhiteboardMessage({ type: WB_STROKE, stroke: raw })
  );
  assert.equal(wire.type, WB_STROKE);
  assert.deepEqual(normaliseStroke(wire.stroke), raw);
  assert.deepEqual(strokeForWire(raw), raw);
});

test("points are clamped into the canvas and non-numbers are dropped", () => {
  const cleaned = normaliseStroke({
    id: "s2",
    color: "#ff0000",
    width: 5,
    points: [
      { x: -3, y: 1.5 },
      { x: "nope", y: 0.5 },
      { x: 0.5, y: "nope" },
      { x: 0.25, y: 0.75 },
    ],
  });
  assert.deepEqual(cleaned.points, [
    { x: 0, y: 1 },
    { x: 0.25, y: 0.75 },
  ]);
});

test("garbage is dropped rather than repaired", () => {
  for (const bad of [
    null,
    undefined,
    42,
    "stroke",
    {},
    { id: "", points: [{ x: 0, y: 0 }] },
    { id: "x" },
    { id: "x", points: [] },
    { id: "x", points: [{ x: "a", y: "b" }] },
  ]) {
    assert.equal(normaliseStroke(bad), null, `input: ${JSON.stringify(bad)}`);
  }
  // Bounded: an absurd point list is truncated, not rejected.
  const huge = {
    id: "big",
    points: Array.from({ length: MAX_POINTS_PER_STROKE + 500 }, () => ({ x: 0.5, y: 0.5 })),
  };
  assert.equal(normaliseStroke(huge).points.length, MAX_POINTS_PER_STROKE);
  // A bad colour falls back, an absurd width is clamped.
  const odd = normaliseStroke({ id: "c", color: "url(javascript:1)", width: 999, points: [{ x: 1, y: 1 }] });
  assert.equal(odd.color, COLOR_PALETTE[0]);
  assert.equal(odd.width, 40);
  assert.equal(normaliseStroke({ id: "w", width: -5, points: [{ x: 1, y: 1 }] }).width, 1);
});

test("addStroke is idempotent by id and keeps the board bounded", () => {
  let board = [];
  board = addStroke(board, stroke("a"));
  board = addStroke(board, stroke("a"));
  assert.equal(board.length, 1, "the sender's own echo must not duplicate");

  board = addStroke(board, stroke("b"));
  assert.equal(board.length, 2);

  let full = [];
  for (let i = 0; i < MAX_STROKES + 5; i += 1) full = addStroke(full, stroke(`s${i}`));
  assert.equal(full.length, MAX_STROKES);
  assert.equal(full[full.length - 1].id, `s${MAX_STROKES + 4}`);
  assert.equal(full[0].id, "s5", "the oldest strokes are the ones dropped");
});

test("mergeStrokes folds a received board in without duplicating ids", () => {
  const merged = mergeStrokes([stroke("a")], [stroke("a"), stroke("b"), null, { id: "bad" }]);
  assert.deepEqual(
    merged.map((s) => s.id),
    ["a", "b"]
  );
  assert.deepEqual(mergeStrokes([stroke("a")], null).map((s) => s.id), ["a"]);
});

test("drawing is restricted to speakers (canPublish), not to view-only attendees", () => {
  // A webinar attendee: token cannot publish → may watch, may not draw.
  assert.equal(participantCanDraw({ permissions: { canPublish: false } }), false);
  // A speaker (organizer, or an attendee the organizer let speak).
  assert.equal(participantCanDraw({ permissions: { canPublish: true } }), true);
  // Unknown / missing permission block (our own echo, older servers): allowed.
  assert.equal(participantCanDraw({}), true);
  assert.equal(participantCanDraw(null), true);
  assert.equal(participantCanDraw(undefined), true);
  // Only an explicit `false` blocks — a numeric 0 or a string is not a LiveKit
  // permission and must not silently freeze the board.
  assert.equal(participantCanDraw({ permissions: { canPublish: 0 } }), true);
});

test("the decoder ignores every other topic's packets", () => {
  const enc = (obj) => new TextEncoder().encode(JSON.stringify(obj));
  assert.equal(decodeWhiteboardMessage(enc({ type: "RAISE_HAND" })), null);
  assert.equal(decodeWhiteboardMessage(enc({ type: "MUTE_ALL" })), null);
  assert.equal(decodeWhiteboardMessage(enc({ nope: true })), null);
  assert.equal(decodeWhiteboardMessage(new TextEncoder().encode("not json")), null);
  assert.deepEqual(decodeWhiteboardMessage(enc({ type: "WB_CLEAR" })), { type: "WB_CLEAR" });
});
