/**
 * In-meeting whiteboard: wire shapes and the pure state helpers.
 *
 * The board travels on its own data-channel topic (`vt-whiteboard`) beside
 * `vt-chat`, `vt-file`, `vt-hand`, `vt-host-control` and `vt-recording`. There
 * is no server component: every stroke is a data-channel message, and the board
 * is empty again when the meeting ends.
 *
 * A stroke is `{ id, color, width, points: [{ x, y }] }` with points normalised
 * to 0..1 of the canvas, so the same drawing looks right on a phone and on a
 * desktop. Everything arriving on the channel is untrusted input: a participant
 * can send any JSON they like, so `normaliseStroke` clamps and caps rather than
 * trusting.
 */

export const WHITEBOARD_TOPIC = "vt-whiteboard";

/** Message types. Kept under the same `type` key as the other topics. */
export const WB_STROKE = "WB_STROKE";
export const WB_CLEAR = "WB_CLEAR";
export const WB_STATE = "WB_STATE";
export const WB_STATE_REQUEST = "WB_STATE_REQUEST";
/** Organizer → room: "the organizer is the participant who sent this packet". */
export const WB_HOST = "WB_HOST";
/** Organizer → room: the identities whose floor is open (webinar speakers). */
export const WB_SPEAKERS = "WB_SPEAKERS";

/** Bounds that keep a hostile or enormous board from eating the meeting. */
export const MAX_STROKES = 400;
export const MAX_POINTS_PER_STROKE = 1500;
export const MAX_ID_LENGTH = 64;

/** Pen colours, light-on-dark first (the board surface is white). */
export const COLOR_PALETTE = Object.freeze([
  "#111827", // near-black
  "#dc2626", // red
  "#2563eb", // blue
  "#059669", // green
]);

const DEFAULT_COLOR = COLOR_PALETTE[0];
const DEFAULT_WIDTH = 3;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** A fresh stroke id. `crypto` in the webview, the global in Node tests. */
export function makeStrokeId() {
  const c = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Validate and clamp one stroke from the wire.
 *
 * @returns {{id: string, color: string, width: number, points: Array<{x:number,y:number}>}|null}
 *   `null` when the value is not a stroke at all (dropped, not repaired).
 */
export function normaliseStroke(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  if (!id) return null;
  if (!Array.isArray(raw.points) || raw.points.length === 0) return null;

  const points = [];
  for (const point of raw.points.slice(0, MAX_POINTS_PER_STROKE)) {
    if (!point || typeof point !== "object") continue;
    const x = Number(point.x);
    const y = Number(point.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    points.push({
      x: Math.min(1, Math.max(0, x)),
      y: Math.min(1, Math.max(0, y)),
    });
  }
  if (points.length === 0) return null;

  const width = Number(raw.width);
  const color = typeof raw.color === "string" && COLOR_RE.test(raw.color) ? raw.color : DEFAULT_COLOR;

  return {
    id: id.slice(0, MAX_ID_LENGTH),
    color,
    width: Number.isFinite(width) ? Math.min(40, Math.max(1, width)) : DEFAULT_WIDTH,
    points,
  };
}

/** Strip to what crosses the wire — the sender's own drafts may carry more. */
export function strokeForWire(stroke) {
  return {
    id: stroke.id,
    color: stroke.color,
    width: stroke.width,
    points: stroke.points.map((p) => ({ x: p.x, y: p.y })),
  };
}

/**
 * Append a stroke, idempotently (the sender echoes their own stroke back
 * through the data channel) and with a bounded total.
 */
export function addStroke(strokes, stroke) {
  const clean = normaliseStroke(stroke);
  if (!clean) return strokes;
  if (strokes.some((s) => s.id === clean.id)) return strokes;
  const next = [...strokes, clean];
  return next.length > MAX_STROKES ? next.slice(next.length - MAX_STROKES) : next;
}

/** Merge a board state received from another participant. */
export function mergeStrokes(strokes, incoming) {
  let out = strokes;
  for (const raw of Array.isArray(incoming) ? incoming : []) out = addStroke(out, raw);
  return out;
}

/**
 * Who may draw on the board.
 *
 * **The organizer**, always; and, in a webinar, a speaker the organizer has
 * granted the floor to (the identities in `speakers`, learned from the
 * organizer's `WB_SPEAKERS` message — see `useWhiteboard`). Everybody else
 * watches: an ordinary attendee, a guest admitted from the waiting room, and a
 * webinar attendee who has not been let speak.
 *
 * The rule is enforced on the receiving side too: a participant's token still
 * carries `canPublishData: true` for hands and chat, so ignoring strokes from
 * anyone not in this set is what makes it a rule rather than a UI convention.
 * Never attribute the decision to a value inside the payload — the caller
 * passes the identity LiveKit says sent the packet.
 *
 * @param {string} who identity of the candidate
 * @param {{hostIdentity?: string|null, speakers?: string[]}} [state]
 */
export function canDrawFor(who, state = {}) {
  const { hostIdentity = null, speakers = [] } = state;
  if (!who) return false;
  if (hostIdentity && who === hostIdentity) return true;
  return Array.isArray(speakers) && speakers.includes(who);
}

/** Encode a whiteboard message for `publishData`. */
export function encodeWhiteboardMessage(message) {
  return new TextEncoder().encode(JSON.stringify(message));
}

/**
 * Decode a data-channel packet into a whiteboard message, or null when it is
 * not one. Never throws: the channel carries chat, files and other topics too.
 */
export function decodeWhiteboardMessage(bytes) {
  try {
    const text = typeof bytes === "string" ? bytes : new TextDecoder().decode(bytes);
    const message = JSON.parse(text);
    if (!message || typeof message !== "object" || typeof message.type !== "string") return null;
    if (!message.type.startsWith("WB_")) return null;
    return message;
  } catch {
    return null;
  }
}
