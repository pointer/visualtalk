import { createEffect, createSignal, onCleanup } from "solid-js";
import { RoomEvent } from "livekit-client";
import {
  COLOR_PALETTE,
  WB_CLEAR,
  WB_HOST,
  WB_SPEAKERS,
  WB_STATE,
  WB_STATE_REQUEST,
  WB_STROKE,
  WHITEBOARD_TOPIC,
  addStroke,
  canDrawFor,
  decodeWhiteboardMessage,
  encodeWhiteboardMessage,
  mergeStrokes,
  normaliseStroke,
  strokeForWire,
} from "./whiteboard.js";

/**
 * The in-meeting whiteboard's transport, state and drawing rights.
 *
 * One data-channel topic (`vt-whiteboard`), no server: the board lives in the
 * participants' clients for the length of the meeting. A late joiner asks for
 * the current board (`WB_STATE_REQUEST`) and the first participant who has
 * strokes answers them privately (`WB_STATE` to that identity).
 *
 * **Who draws: the organizer, always; and in a webinar a speaker the organizer
 * has let speak** (`grantSpeaker`). Everybody else watches — an ordinary
 * attendee, a guest admitted from the waiting room, a webinar attendee whose
 * hand is still up.
 *
 * Clients cannot look up the organizer in LiveKit (the credential that makes
 * somebody the organizer lives on that organizer's own device), so the board
 * carries it: the organizer announces itself with `WB_HOST` — attributed to the
 * **packet sender**, never to a value inside the message — and publishes the
 * current speaker list with `WB_SPEAKERS`, on connect, to every newcomer and
 * whenever the list changes. A stroke or a clear from anybody outside that set
 * is ignored on receipt, which is what makes the rule hold against a modified
 * client: a view-only token still carries `canPublishData` for hands and chat.
 *
 * @param {Object} options
 * @param {Function} options.lkRoom accessor for the live `Room` (null before join)
 * @param {Function} [options.identity] accessor: our own LiveKit identity
 * @param {Function} [options.isHost] accessor: does this app administer the
 *   meeting? Pass `host.isOrganizer` — Rust decides, we only mirror it.
 */
export function useWhiteboard(options = {}) {
  const { lkRoom, identity, isHost } = options;

  const [open, setOpen] = createSignal(false);
  const [strokes, setStrokes] = createSignal([]);
  const [color, setColor] = createSignal(COLOR_PALETTE[0]);
  // The organizer's identity, as announced over the board topic. Null until an
  // organizer has spoken (or for ever, if there is none in the room).
  const [hostIdentity, setHostIdentity] = createSignal(null);
  // Identities the organizer granted the floor to (webinar speakers).
  const [speakers, setSpeakers] = createSignal([]);

  const me = () => (typeof identity === "function" ? identity() : identity) || null;
  const weAreHost = () => (typeof isHost === "function" ? !!isHost() : false);

  /** May the local user draw right now? */
  const drawingAllowed = () =>
    weAreHost() || canDrawFor(me(), { hostIdentity: hostIdentity(), speakers: speakers() });

  /** May the participant who sent this packet draw? */
  const senderMayDraw = (sender) =>
    canDrawFor(sender, { hostIdentity: hostIdentity(), speakers: speakers() });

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

  /**
   * Organizer → room: this identity is the organizer, and these are the
   * speakers it has granted the floor. Sent on attach, to every newcomer and
   * whenever the speaker list changes.
   */
  const announceHostState = (destinationIdentities) => {
    if (!weAreHost()) return;
    void publish({ type: WB_HOST }, destinationIdentities);
    void publish({ type: WB_SPEAKERS, identities: speakers() }, destinationIdentities);
  };

  const handleData = (payload, participant) => {
    const message = decodeWhiteboardMessage(payload);
    if (!message) return;
    // Who sent this packet, per LiveKit — never a value from the payload.
    const sender = participant && participant.identity ? participant.identity : null;
    if (message.type === WB_HOST) {
      if (sender) setHostIdentity(sender);
      return;
    }
    if (message.type === WB_SPEAKERS) {
      // Only the organizer may say who has the pen.
      if (sender && sender === hostIdentity()) {
        const list = Array.isArray(message.identities)
          ? message.identities.filter((who) => typeof who === "string" && who)
          : [];
        setSpeakers(list);
      }
      return;
    }
    if (message.type === WB_STROKE) {
      if (!senderMayDraw(sender)) return;
      setStrokes((prev) => addStroke(prev, message.stroke));
      return;
    }
    if (message.type === WB_CLEAR) {
      if (!senderMayDraw(sender)) return;
      setStrokes([]);
      return;
    }
    if (message.type === WB_STATE) {
      setStrokes((prev) => mergeStrokes(prev, message.strokes));
      return;
    }
    if (message.type === WB_STATE_REQUEST) {
      const current = strokes();
      const who = sender;
      if (who && current.length > 0) {
        void publish(
          { type: WB_STATE, strokes: current.map(strokeForWire) },
          [who]
        );
      }
      // A newcomer also needs to know who is allowed to draw.
      if (who && weAreHost()) announceHostState([who]);
    }
  };

  /** A newcomer gets the role information, not just the drawing. */
  const handleParticipantConnected = (participant) => {
    if (!weAreHost()) return;
    const who = participant && participant.identity;
    if (who) announceHostState([who]);
  };

  // Attach to whichever Room object is current. `lkRoom()` changes identity on
  // every join, so this is how a second meeting starts with an empty board.
  let attachedRoom = null;
  const detach = () => {
    if (!attachedRoom) return;
    attachedRoom.off(RoomEvent.DataReceived, handleData);
    attachedRoom.off(RoomEvent.ParticipantConnected, handleParticipantConnected);
    attachedRoom = null;
  };

  createEffect(() => {
    const room = lkRoom();
    if (room === attachedRoom) return;
    detach();
    setStrokes([]);
    setOpen(false);
    setHostIdentity(null);
    setSpeakers([]);
    if (!room) return;
    attachedRoom = room;
    room.on(RoomEvent.DataReceived, handleData);
    room.on(RoomEvent.ParticipantConnected, handleParticipantConnected);
  });
  onCleanup(detach);

  // The organizer role is resolved *after* the room connects (Rust answers
  // `get_meeting_role`), and the speaker list changes when the organizer lets
  // somebody speak — announcing from an effect covers both: it runs again when
  // `weAreHost()` or `speakers()` changes.
  createEffect(() => {
    if (lkRoom() && weAreHost()) announceHostState();
  });

  /**
   * The organizer granted `who` the floor (webinar "Let them speak"): they get
   * the pen with it. Only the organizer's client can do this — a guest calling
   * it changes nothing anywhere else.
   */
  const grantSpeaker = (who) => {
    if (!weAreHost() || !who) return;
    setSpeakers((prev) => (prev.includes(who) ? prev : [...prev, who]));
  };

  /** Add our own stroke locally and tell the room about it. */
  const commitStroke = (raw) => {
    // Organizer (and a webinar speaker once granted) only: everybody else may
    // watch the board, but their strokes never reach the room.
    if (!drawingAllowed()) return null;
    const stroke = normaliseStroke(raw);
    if (!stroke) return null;
    setStrokes((prev) => addStroke(prev, stroke));
    void publish({ type: WB_STROKE, stroke: strokeForWire(stroke) });
    return stroke;
  };

  /** Wipe the board for everybody. */
  const clearBoard = () => {
    if (!drawingAllowed()) return;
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
    /** May the local user draw? Organizer, or a speaker the organizer let speak. */
    canDraw: drawingAllowed,
    commitStroke,
    clearBoard,
    requestState,
    /** Organizer only: let `who` draw (they were just given the floor). */
    grantSpeaker,
  };
}
