import { createEffect, createSignal, onCleanup } from "solid-js";
import { RoomEvent } from "livekit-client";
import {
  COLOR_PALETTE,
  WB_CLEAR,
  WB_STATE,
  WB_STATE_REQUEST,
  WB_STROKE,
  WHITEBOARD_TOPIC,
  addStroke,
  decodeWhiteboardMessage,
  encodeWhiteboardMessage,
  mergeStrokes,
  normaliseStroke,
  strokeForWire,
} from "./whiteboard.js";

/**
 * The in-meeting whiteboard's transport and state.
 *
 * One data-channel topic (`vt-whiteboard`), no server: the board lives in the
 * participants' clients for the length of the meeting. A late joiner asks for
 * the current board (`WB_STATE_REQUEST`) and the first participant who has
 * strokes answers them privately (`WB_STATE` to that identity).
 *
 * Anonymous by design — anyone in the room may draw and anyone may clear it,
 * which matches how a shared physical board works and avoids a second
 * permission model on top of LiveKit's. A participant who should not draw
 * should not be in the room (or arrives as a webinar attendee, whose token has
 * `canPublishData` for hands and chat but is not given the board in the UI).
 *
 * @param {Object} options
 * @param {Function} options.lkRoom accessor for the live `Room` (null before join)
 */
export function useWhiteboard(options = {}) {
  const { lkRoom } = options;

  const [open, setOpen] = createSignal(false);
  const [strokes, setStrokes] = createSignal([]);
  const [color, setColor] = createSignal(COLOR_PALETTE[0]);

  /** Send one message; `destinationIdentities` limits it to those people. */
  const publish = async (message, destinationIdentities) => {
    const room = lkRoom();
    if (!room || !room.localParticipant) return false;
    const payload = encodeWhiteboardMessage(message);
    const sendOptions = { reliable: true, topic: WHITEBOARD_TOPIC };
    if (destinationIdentities && destinationIdentities.length > 0) {
      sendOptions.destinationIdentities = destinationIdentities;
    }
    try {
      await room.localParticipant.publishData(payload, sendOptions);
      return true;
    } catch (err) {
      console.warn("[whiteboard] could not send:", err);
      return false;
    }
  };

  /** Ask whoever is drawing for the current board (sent when ours opens). */
  const requestState = () => publish({ type: WB_STATE_REQUEST });

  const handleData = (payload, participant) => {
    const message = decodeWhiteboardMessage(payload);
    if (!message) return;
    if (message.type === WB_STROKE) {
      setStrokes((prev) => addStroke(prev, message.stroke));
      return;
    }
    if (message.type === WB_CLEAR) {
      setStrokes([]);
      return;
    }
    if (message.type === WB_STATE) {
      setStrokes((prev) => mergeStrokes(prev, message.strokes));
      return;
    }
    if (message.type === WB_STATE_REQUEST) {
      const current = strokes();
      const who = participant && participant.identity;
      if (who && current.length > 0) {
        void publish(
          { type: WB_STATE, strokes: current.map(strokeForWire) },
          [who]
        );
      }
    }
  };

  /** Same as `addStroke` for each, but keeps the existing order first. */
  // Attach to whichever Room object is current. `lkRoom()` changes identity on
  // every join, so this is how a second meeting starts with an empty board.
  let attachedRoom = null;
  const detach = () => {
    if (!attachedRoom) return;
    attachedRoom.off(RoomEvent.DataReceived, handleData);
    attachedRoom = null;
  };

  createEffect(() => {
    const room = lkRoom();
    if (room === attachedRoom) return;
    detach();
    setStrokes([]);
    setOpen(false);
    if (!room) return;
    attachedRoom = room;
    room.on(RoomEvent.DataReceived, handleData);
  });
  onCleanup(detach);

  /** Add our own stroke locally and tell the room about it. */
  const commitStroke = (raw) => {
    const stroke = normaliseStroke(raw);
    if (!stroke) return null;
    setStrokes((prev) => addStroke(prev, stroke));
    void publish({ type: WB_STROKE, stroke: strokeForWire(stroke) });
    return stroke;
  };

  /** Wipe the board for everybody. */
  const clearBoard = () => {
    setStrokes([]);
    void publish({ type: WB_CLEAR });
  };

  /** Open or close the board; opening asks the room for what is already drawn. */
  const toggle = () => {
    const next = !open();
    setOpen(next);
    if (next) void requestState();
  };

  return {
    open,
    setOpen,
    toggle,
    strokes,
    color,
    setColor,
    commitStroke,
    clearBoard,
    requestState,
  };
}
