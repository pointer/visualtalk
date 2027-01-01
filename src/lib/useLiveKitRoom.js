import { createSignal } from "solid-js";
import { Room, RoomEvent, Track, supportsAudioOutputSelection } from "livekit-client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { describeMediaError } from "../components/Permissions";
import { SUPPORTS_SCREEN_SHARE } from "./platform";
import { useI18n } from "../i18n/I18nProvider";
import {
  localParticipantTileName,
  normalizeDisplayName,
  remoteParticipantTileName,
} from "./participantNames";
import { describeDisconnect } from "./disconnectReasons";

/**
 * Composable for LiveKit Room lifecycle, participants, and meeting actions.
 * Owns all Room-related state and all in-meeting toggle actions.
 */
export function useLiveKitRoom() {
  // Alert text for the self-window share guard below; the composable is only
  // ever instantiated inside MeetingView, i.e. under the I18nProvider.
  const { t } = useI18n();

  // ---- Room & participant signals ----
  const [lkRoom, setLkRoom] = createSignal(null);
  const [participants, setParticipants] = createSignal([]);
  const [localStream, setLocalStream] = createSignal(null);
  const [previewStream, setPreviewStream] = createSignal(null);

  // ---- Coalesced participant writes (join-burst debounce) ----
  // A single joiner fires ParticipantConnected + TrackSubscribed(video) +
  // TrackSubscribed(audio) within milliseconds, and a join burst multiplies
  // that across every tile in VideoGrid. Instead of re-rendering the grid per
  // event, LiveKit handlers queue their updaters here; the queue is flushed as
  // ONE signal write per 100ms window. Updaters must be pure `(prev) => next`
  // functions (all existing call sites already are).
  const PARTICIPANT_COALESCE_MS = 100;
  let participantQueue = [];
  let participantFlushTimer = null;

  const clearParticipantTimer = () => {
    if (participantFlushTimer !== null) {
      clearTimeout(participantFlushTimer);
      participantFlushTimer = null;
    }
  };

  /** Queue an updater; applied together with the current burst on flush. */
  const updateParticipants = (updater) => {
    participantQueue.push(updater);
    if (participantFlushTimer !== null) return;
    participantFlushTimer = setTimeout(() => {
      participantFlushTimer = null;
      flushParticipants();
    }, PARTICIPANT_COALESCE_MS);
  };

  /** Apply everything queued in a single write (no-op when empty). */
  const flushParticipants = () => {
    clearParticipantTimer();
    if (participantQueue.length === 0) return;
    const queue = participantQueue;
    participantQueue = [];
    setParticipants((prev) => queue.reduce((acc, fn) => fn(acc), prev));
  };

  /** Hard reset (room connect/leave): drop queued updaters, write `next`. */
  const resetParticipants = (next) => {
    clearParticipantTimer();
    participantQueue = [];
    setParticipants(next);
  };

  // ---- Preview toggle signals ----
  const [previewAudioEnabled, setPreviewAudioEnabled] = createSignal(true);
  const [previewVideoEnabled, setPreviewVideoEnabled] = createSignal(true);

  // ---- In-meeting state signals ----
  const [isMuted, setIsMuted] = createSignal(false);
  const [isCameraOff, setIsCameraOff] = createSignal(false);
  // Whether the token this meeting connected with lets us publish at all.
  // False for a webinar attendee; it flips to true when the organizer grants
  // the right (LiveKit pushes the permission change to us — see
  // RoomEvent.ParticipantPermissionsChanged below).
  const [canPublishNow, setCanPublishNow] = createSignal(true);
  // Set when the organizer admits us out of a waiting room: the token to
  // reconnect with (see hostcontrols::admit_participant in Rust). MeetingView
  // reacts to it by reconnecting; nothing connects on its own here.
  const [admittedToken, setAdmittedToken] = createSignal(null);
  const [isSharingScreen, setIsSharingScreen] = createSignal(false);
  const [isHandRaised, setIsHandRaised] = createSignal(false);
  // Raised hands as a FIFO queue of { identity, tileId, name, at } — not a bare
  // list of ids. The order matters because a hand is a request to speak: the
  // organizer needs to see who has been waiting longest, and `at` is what keeps
  // the queue stable when notices are replayed to a late joiner.
  const [raisedHands, setRaisedHands] = createSignal([]);

  // ---- Host controls (organizer → participant) ----
  // `speakInvitation` is set when the organizer invites *this* user to speak;
  // `mutedByOrganizer` when they were muted by someone else. Both are rendered by
  // MeetingView. Neither is a permission: the microphone only ever opens after
  // the local user accepts, because a mic that turns itself on is a surprise the
  // OS indicator cannot explain.
  const [speakInvitation, setSpeakInvitation] = createSignal(null);
  const [mutedByOrganizer, setMutedByOrganizer] = createSignal(null);

  // Hands and host controls each get their own topic, alongside vt-recording and
  // vt-display-name, so a future consumer can filter instead of parsing every
  // packet the room sends.
  const HAND_TOPIC = "vt-hand";
  const HOST_CONTROL_TOPIC = "vt-host-control";

  // This user's LiveKit identity for the current meeting, captured on connect.
  // Needed after the room object is gone from scope (e.g. lowering our own hand
  // from the toolbar) and to tell our own tile apart in the hand queue.
  let localIdentity = null;

  // The Room object that owns this session. A waiting-room guest reconnects
  // with a fresh token after being admitted, which builds a *new* Room while
  // the lobby connection is still open. LiveKit keeps one connection per
  // identity, so it drops the earlier one — and that drop arrives as
  // RoomEvent.Disconnected on the superseded Room. Unguarded it wrote the
  // "duplicate identity" banner into the session that had just joined fine,
  // and wiped its audio, raised hands and recording notices on the way. Events
  // from any Room other than this one are stale and must be ignored.
  let liveRoom = null;

  /** The tile id VideoGrid uses for a given LiveKit identity. */
  const tileIdForIdentity = (identity) =>
    identity && identity === localIdentity ? "local" : identity;

  /** Tile ids of everyone with a hand up — what VideoGrid compares against. */
  const raisedHandTileIds = () => raisedHands().map((hand) => hand.tileId);

  /** Add a hand to the queue, keeping it sorted by raise time (idempotent). */
  const addRaisedHand = (identity, name, at) => {
    if (!identity) return;
    setRaisedHands((prev) => {
      if (prev.some((hand) => hand.identity === identity)) return prev;
      return [...prev, {
        identity,
        tileId: tileIdForIdentity(identity),
        name: name || identity,
        at: at || Date.now(),
      }].sort((a, b) => (a.at || 0) - (b.at || 0));
    });
  };

  const removeRaisedHand = (identity) => {
    if (!identity) return;
    setRaisedHands((prev) => prev.filter((hand) => hand.identity !== identity));
  };

  // ---- Recording notice ----
  // Recording is only legitimate if everyone in the room can see that it is
  // happening. `remoteRecording` is the notice for *this* user: it is set when
  // somebody else starts recording, and MeetingView renders a banner from it.
  // Shape: { startedBy, name, recordingId, mode, at } or null.
  const [remoteRecording, setRemoteRecording] = createSignal(null);
  // Remote recordings keyed by recordingId. Two participants can record at
  // once, so one of them stopping must not clear the other's notice.
  let remoteRecordings = new Map();
  // Our own active announcement, replayed to everyone who joins mid-recording
  // so a late joiner is never recorded without being told.
  let activeRecordingNotices = new Map();
  const RECORDING_TOPIC = "vt-recording";

  /** Surface the most recent live remote notice, or null when nobody records. */
  const refreshRemoteRecording = () => {
    let latest = null;
    for (const notice of remoteRecordings.values()) {
      if (!latest || (notice.at || 0) > (latest.at || 0)) latest = notice;
    }
    setRemoteRecording(latest);
  };

  /** Forget every remote notice owned by a participant (they left). */
  const dropRemoteRecordingsFor = (identity) => {
    if (!identity) return;
    for (const [key, notice] of [...remoteRecordings.entries()]) {
      if (notice.startedBy === identity) remoteRecordings.delete(key);
    }
    refreshRemoteRecording();
  };

  // Visible error for join/connection failures (rendered as a banner in MeetingView).
  const [connectionError, setConnectionError] = createSignal("");

  // Track current room name so leaveCall can emit the meeting-ended event.
  const [currentRoom, setCurrentRoom] = createSignal(null);

  // ---- Remote audio playback ----
  // LiveKit does NOT play remote audio by itself: every subscribed audio track
  // has to be attached to an <audio> element by us, otherwise the meeting is
  // completely silent even though the tracks arrive fine. The elements are
  // hidden (they take no part in the layout) and are removed again as soon as
  // the track goes away. Keyed by track.sid → { track, element, identity }.
  const attachedAudioElements = new Map();
  // True while the webview refuses to play audio (autoplay policy). Surfaced in
  // MeetingView as a "tap to enable sound" prompt.
  const [audioBlocked, setAudioBlocked] = createSignal(false);
  let audioGestureHandler = null;
  // Speaker chosen in Settings → Audio/Video (empty = system default).
  let preferredSpeakerId = "";
  // WebKit exposes setSinkId() on media elements but only lets it run inside a
  // user gesture, and LiveKit's switchActiveDevice() refuses Safari-based
  // engines entirely — so speaker routing is applied per <audio> element and,
  // when the webview demands a gesture, retried from the next click/keypress.
  let sinkGestureHandler = null;
  let sinkWarned = false;

  const removeSinkGestureHandler = () => {
    if (!sinkGestureHandler) return;
    document.removeEventListener("pointerdown", sinkGestureHandler);
    document.removeEventListener("keydown", sinkGestureHandler);
    sinkGestureHandler = null;
  };

  // Best-effort speaker routing for one element. A NotAllowedError means the
  // webview wants a user gesture first — the retry is deferred to one.
  const applySinkId = (element) => {
    if (!preferredSpeakerId || !element || typeof element.setSinkId !== "function") return;
    element.setSinkId(preferredSpeakerId).catch((err) => {
      if (err && err.name === "NotAllowedError") {
        requestSinkUnlock();
        return;
      }
      if (!sinkWarned) {
        sinkWarned = true;
        console.warn("[audio] setSinkId failed, keeping the default output:", err);
      }
    });
  };

  const applySinkToAllAttached = () => {
    for (const { element } of attachedAudioElements.values()) applySinkId(element);
  };

  // One-shot gesture listener that retries the speaker switch from inside a
  // real user gesture (the only context WebKit allows it in).
  const requestSinkUnlock = () => {
    if (sinkGestureHandler || typeof document === "undefined") return;
    sinkGestureHandler = () => {
      removeSinkGestureHandler();
      applySinkToAllAttached();
    };
    document.addEventListener("pointerdown", sinkGestureHandler);
    document.addEventListener("keydown", sinkGestureHandler);
  };

  // ---- Autoplay unlock helpers (Safari/WKWebView need a user gesture) ----
  const removeAudioGestureHandler = () => {
    if (!audioGestureHandler) return;
    document.removeEventListener("pointerdown", audioGestureHandler);
    document.removeEventListener("keydown", audioGestureHandler);
    audioGestureHandler = null;
  };

  // Re-try playback from inside a real user gesture and clear the prompt.
  const resumeAudio = async () => {
    const room = lkRoom();
    if (!room) return false;
    try {
      await room.startAudio();
      setAudioBlocked(false);
      removeAudioGestureHandler();
      // We are inside a user gesture here — the one context WebKit also allows
      // a speaker switch in, so retry routing while the opportunity is open.
      applySinkToAllAttached();
      return true;
    } catch (err) {
      console.warn("[audio] startAudio() was refused — still waiting for a user gesture:", err);
      setAudioBlocked(true);
      requestAudioUnlock();
      return false;
    }
  };

  // Any click/keypress unlocks audio once the webview is ready for it.
  const requestAudioUnlock = () => {
    if (audioGestureHandler || typeof document === "undefined") return;
    audioGestureHandler = () => {
      resumeAudio();
    };
    document.addEventListener("pointerdown", audioGestureHandler);
    document.addEventListener("keydown", audioGestureHandler);
  };

  // LiveKit also reports "playback blocked" when its helper AudioContext stays
  // suspended (or is unsupported) although the <audio> elements play fine, so
  // only trust that signal when a real element is actually paused.
  const audioReallyBlocked = (room) => {
    if (!room || room.canPlaybackAudio) return false;
    const entries = [...attachedAudioElements.values()];
    // Nothing attached yet → nothing can make sound, treat it as blocked.
    if (entries.length === 0) return true;
    return entries.some(({ element }) => element.paused);
  };

  // ---- Attach one remote audio track so it is actually audible ----
  const attachRemoteAudio = (track, participant) => {
    if (!track || track.kind !== Track.Kind.Audio) return;
    if (attachedAudioElements.has(track.sid)) return; // already playing
    try {
      // track.attach() creates (or recycles) an <audio> element, wires the
      // MediaStream into it and calls play().
      const element = track.attach();
      element.autoplay = true;
      element.muted = false; // recycled elements may still be muted
      element.volume = 1;
      element.hidden = true;
      element.setAttribute("data-visualtalk-audio", track.sid);
      // Keep it in the document: WebKit plays elements that are part of the DOM
      // tree far more reliably than detached ones.
      if (!element.parentElement) document.body.appendChild(element);

      // Once this element makes sound, audio is clearly not blocked — clears a
      // stale prompt produced by the AudioContext heuristic above.
      const onPlaying = () => {
        if (audioBlocked()) {
          setAudioBlocked(false);
          removeAudioGestureHandler();
        }
      };
      element.addEventListener("playing", onPlaying);

      attachedAudioElements.set(track.sid, {
        track,
        element,
        onPlaying,
        identity: participant ? participant.identity : null,
      });

      // Route to the speaker picked in Settings (best effort — see applySinkId:
      // WebKit needs a user gesture, engines without setSinkId keep the default).
      applySinkId(element);
    } catch (err) {
      console.error("[audio] Failed to attach remote audio track:", err);
    }
  };

  // ---- Detach helpers ----
  const detachRemoteAudio = (track) => {
    const entry = track ? attachedAudioElements.get(track.sid) : null;
    if (!entry) return;
    attachedAudioElements.delete(entry.track.sid);
    try {
      entry.element.removeEventListener("playing", entry.onPlaying);
      entry.track.detach(entry.element);
    } catch {
      // The track is already gone — the element is cleaned up regardless.
    }
    entry.element.remove();
  };

  const detachParticipantAudio = (identity) => {
    if (!identity) return;
    for (const entry of [...attachedAudioElements.values()]) {
      if (entry.identity === identity) detachRemoteAudio(entry.track);
    }
  };

  // ---- Local block list (UGC moderation) ----
  // Identities this user has blocked, loaded from persisted settings. Blocking
  // is a client-side filter: it hides the participant's tiles, keeps their audio
  // unattached, and ChatPanel drops their messages. It cannot remove them from
  // the room — only the meeting organizer holds that authority on the LiveKit
  // server.
  const [blockedIdentities, setBlockedIdentitiesSignal] = createSignal([]);

  const isBlockedIdentity = (identity) =>
    !!identity && blockedIdentities().includes(identity);

  /**
   * Apply a new block list, silencing anyone newly blocked straight away.
   *
   * Only the newly added identities are detached: re-running it for the whole
   * list would touch participants who are already silent.
   */
  const setBlockedIdentities = (identities) => {
    const next = Array.isArray(identities) ? identities : [];
    const previous = blockedIdentities();
    setBlockedIdentitiesSignal(next);
    for (const id of next) {
      if (!previous.includes(id)) detachParticipantAudio(id);
    }
  };

  /**
   * Participants to render, with blocked ones removed.
   *
   * Screen-share tiles are keyed `${identity}-screen`, so a blocked user's
   * camera and their shared screen disappear together rather than leaving an
   * orphaned screen tile.
   */
  const visibleParticipants = () =>
    participants().filter((p) => {
      if (p.isLocal) return true;
      const identity = p.isScreen ? String(p.id).replace(/-screen$/, "") : p.id;
      return !isBlockedIdentity(identity);
    });

  const detachAllAudio = () => {
    for (const entry of [...attachedAudioElements.values()]) detachRemoteAudio(entry.track);
    attachedAudioElements.clear();
    setAudioBlocked(false);
    removeAudioGestureHandler();
    removeSinkGestureHandler();
  };

  // ---- Preview: get a local MediaStream for the pre-join video preview ----
  const startPreview = async (micId, camId) => {
    try {
      const existing = previewStream();
      if (existing) existing.getTracks().forEach((t) => t.stop());

      const constraints = {
        video: previewVideoEnabled() && camId
          ? { deviceId: { exact: camId } }
          : previewVideoEnabled(),
        audio: previewAudioEnabled() && micId
          ? { deviceId: { exact: micId } }
          : previewAudioEnabled(),
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      setPreviewStream(stream);
    } catch (err) {
      console.error("Failed to start preview:", err);
    }
  };

  // ---- Toggle preview audio (pre-join only) ----
  const togglePreviewAudio = async (micId, camId) => {
    const newState = !previewAudioEnabled();
    setPreviewAudioEnabled(newState);
    await startPreview(micId, camId);
  };

  // ---- Toggle preview video (pre-join only) ----
  const togglePreviewVideo = async (micId, camId) => {
    const newState = !previewVideoEnabled();
    setPreviewVideoEnabled(newState);
    await startPreview(micId, camId);
  };

  // ---- Connect to LiveKit meeting ----
  const connectToMeeting = async ({
    identity,
    displayName,
    roomName,
    micId,
    camId,
    token: providedToken,
    url: providedUrl,
    // False for a webinar attendee or a waiting-room guest: their token has
    // canPublish=false, and asking LiveKit to publish anyway only produces a
    // permission error the user cannot act on.
    canPublish = true,
  }) => {
    setConnectionError("");
    setCanPublishNow(canPublish !== false);
    // Store room name for the meeting-ended event on leave.
    setCurrentRoom(roomName);
    // A fresh meeting starts with an empty hand queue and no pending prompts:
    // these all outlive a single connection otherwise, and a stale "the
    // organizer invited you to speak" from a previous room is worse than none.
    localIdentity = identity || null;
    setRaisedHands([]);
    setIsHandRaised(false);
    setSpeakInvitation(null);
    setMutedByOrganizer(null);
    setAdmittedToken(null);
    // Fresh meeting: no stale recording notices from a previous room.
    remoteRecordings.clear();
    refreshRemoteRecording();
    activeRecordingNotices.clear();
    const remoteDisplayNames = new Map();
    // Stop preview stream
    const pStream = previewStream();
    if (pStream) pStream.getTracks().forEach((t) => t.stop());
    setPreviewStream(null);

    // Reserve the local tile immediately. The video track itself is attached
    // when LiveKit publishes it (LocalTrackPublished). Opening the camera a
    // second time here (raw getUserMedia + LiveKit's own capture) starves the
    // first consumer on macOS WebKit and renders a black local tile, so the
    // published LiveKit track is the single source of truth for the tile.
    setLocalStream(null);
    const localName = localParticipantTileName(displayName);
    resetParticipants([{ id: "local", name: localName, isLocal: true, videoTrack: null }]);

    // Resolve LiveKit server URL + token:
    //   1) get_meeting_session — Rust mints the token from the server saved in
    //      Settings → Servers (the single source of truth)
    //   2) token/url passed down from the main window via query params
    //      (host flow / invite deep links)
    let LIVEKIT_URL = providedUrl || null;
    let token = providedToken || null;
    try {
      const session = await invoke("get_meeting_session", { room: roomName });
      LIVEKIT_URL = LIVEKIT_URL || session.livekit_url;
      token = token || session.token;
    } catch (err) {
      if (!token) {
        const msg = `Could not obtain a LiveKit token: ${err && err.message ? err.message : err}`;
        console.error("[connectToMeeting]", msg);
        setConnectionError(msg);
        throw new Error(msg);
      }
    }
    if (!LIVEKIT_URL) {
      const msg = "No meeting server URL configured (set it in Settings → Servers).";
      setConnectionError(msg);
      throw new Error(msg);
    }

    // One connection per identity. Reconnecting (waiting-room admission) must
    // close the connection we are replacing *before* the new one joins:
    // LiveKit disconnects the earlier of two connections presenting the same
    // identity, so leaving the lobby connection up got this very session kicked
    // with DUPLICATE_IDENTITY right after a successful admission, and its
    // teardown events landed in the room that had just joined. Detach its
    // listeners first so nothing it still emits can touch the new session.
    const previous = lkRoom();
    if (previous) {
      liveRoom = null;
      detachAllAudio();
      try {
        previous.removeAllListeners();
      } catch (err) {
        console.warn("[connectToMeeting] could not detach the previous room:", err);
      }
      try {
        await previous.disconnect();
      } catch (err) {
        console.warn("[connectToMeeting] could not close the previous connection:", err);
      }
    }

    // Create Room and wire event handlers
    const newRoom = new Room();
    liveRoom = newRoom;
    setLkRoom(newRoom);
    const getRemoteParticipantName = (participant) =>
      remoteDisplayNames.get(participant.identity) ||
      remoteParticipantTileName(participant.name, participant.identity);
    const displayNameToAnnounce = normalizeDisplayName(displayName);
    const announceDisplayName = async () => {
      if (!displayNameToAnnounce || !newRoom.localParticipant.identity) return;
      try {
        await newRoom.localParticipant.publishData(
          new TextEncoder().encode(
            JSON.stringify({
              type: "PARTICIPANT_DISPLAY_NAME",
              name: displayNameToAnnounce,
            })
          ),
          { reliable: true, topic: "vt-display-name" }
        );
      } catch (err) {
        console.error("[connectToMeeting] could not announce display name:", err);
      }
    };

    // ---- Remote tracks subscribed ----
    newRoom.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
      const isScreen = publication.source === Track.Source.ScreenShare;
      const id = isScreen ? `${participant.identity}-screen` : participant.identity;
      const name = isScreen
        ? `${getRemoteParticipantName(participant)}'s Screen`
        : getRemoteParticipantName(participant);

      if (track.kind === Track.Kind.Video) {
        // UPSERT: ParticipantConnected may have already added this identity —
        // pushing again would render a duplicate black tile.
        updateParticipants((prev) => {
          const entry = { id, name, isLocal: false, isScreen, videoTrack: track };
          return prev.some((p) => p.id === id)
            ? prev.map((p) => (p.id === id ? { ...p, ...entry } : p))
            : [...prev, entry];
        });
      } else if (track.kind === Track.Kind.Audio) {
        // CRITICAL: without this attach() call the remote voice is never routed
        // to an <audio> element and the meeting stays silent.
        // Skipped for a blocked participant — otherwise blocking would hide their
        // tile while their voice kept playing, which is worse than either
        // behaviour on its own. Tile bookkeeping below still runs so the raw
        // participant list stays complete; `visibleParticipants` does the hiding.
        if (!isBlockedIdentity(participant.identity)) {
          attachRemoteAudio(track, participant);
        }
        updateParticipants((prev) => {
          if (prev.some((p) => p.id === id)) {
            return prev.map((p) => (p.id === id ? { ...p, audioTrack: track } : p));
          }
          // Shared-screen audio arriving before the video track must not create
          // an empty tile — the <audio> element above plays it anyway.
          if (isScreen) return prev;
          return [...prev, { id, name, isLocal: false, audioTrack: track }];
        });
      }
    });

    // ---- Remote track unsubscribed ----
    newRoom.on(RoomEvent.TrackUnsubscribed, (track, publication, participant) => {
      // Stop playing (and drop) the <audio> element of a track that went away.
      if (track.kind === Track.Kind.Audio) detachRemoteAudio(track);

      if (publication.source === Track.Source.ScreenShare) {
        updateParticipants((prev) =>
          prev.filter((p) => p.id !== `${participant.identity}-screen`)
        );
      } else {
        // Only clear the kind that actually unsubscribed — clearing both made a
        // participant's video vanish whenever their mic track was republished.
        updateParticipants((prev) =>
          prev.map((p) =>
            p.id === participant.identity
              ? {
                  ...p,
                  videoTrack: track.kind === Track.Kind.Video ? null : p.videoTrack,
                  audioTrack: track.kind === Track.Kind.Audio ? null : p.audioTrack,
                }
              : p
          )
        );
      }
    });

    /**
     * Give a remote participant a tile, and bring them up to date on the state
     * that is otherwise only sent when somebody joins.
     *
     * Called from `ParticipantConnected` **and** from the seed loop after
     * `connect()` — see the comment there for why the seed is mandatory:
     * livekit-client documents that `ParticipantConnected` "will not emit events
     * for participants that are already in the room".
     */
    const registerRemoteParticipant = (participant, { announce = true } = {}) => {
      if (!participant || !participant.identity) return;
      updateParticipants((prev) => {
        if (prev.find((p) => p.id === participant.identity)) return prev;
        return [
          ...prev,
          {
            id: participant.identity,
            name: getRemoteParticipantName(participant),
            isLocal: false,
            videoTrack: null,
            audioTrack: null,
          },
        ];
      });
      // Someone who joins mid-recording has to be told too — otherwise they
      // are recorded from the first second without ever seeing a notice.
      replayRecordingNoticesTo(participant);
      // Re-send our display label so a late joiner learns it immediately.
      if (announce) void announceDisplayName();
      // Same for a raised hand: hands are fire-and-forget broadcasts, so an
      // organizer joining *after* somebody raised theirs would never learn about
      // it. Re-announcing to the newcomer covers both directions — a guest whose
      // hand went up before the organizer arrived, and our own hand being seen
      // by whoever just walked in.
      if (isHandRaised()) void publishHand(true, [participant.identity]);
    };

    // ---- Participant connected ----
    newRoom.on(RoomEvent.ParticipantConnected, (participant) =>
      registerRemoteParticipant(participant)
    );

    // ---- Participant disconnected ----
    newRoom.on(RoomEvent.ParticipantDisconnected, (participant) => {
      // Their <audio> elements must go, otherwise a stale voice keeps playing.
      remoteDisplayNames.delete(participant.identity);
      detachParticipantAudio(participant.identity);
      updateParticipants((prev) =>
        prev.filter(
          (p) =>
            p.id !== participant.identity &&
            p.id !== `${participant.identity}-screen`
        )
      );
      removeRaisedHand(participant.identity);
      // Their recorder is gone, so the "being recorded" banner must go with it
      // instead of staying up for the rest of the meeting.
      dropRemoteRecordingsFor(participant.identity);
    });

    // ---- Local track published (camera or screen share) ----
    // NOTE: LiveKit passes (publication, participant) — the media track lives
    // on publication.track, not on the second argument.
    newRoom.on(RoomEvent.LocalTrackPublished, (publication) => {
      if (publication.kind !== Track.Kind.Video) return;
      if (publication.source === Track.Source.ScreenShare) {
        setIsSharingScreen(true);
        updateParticipants((prev) => [
          ...prev.filter((p) => p.id !== "local-screen"),
          {
            id: "local-screen",
            name: "Your Screen",
            isLocal: true,
            isScreen: true,
            videoTrack: publication.track,
          },
        ]);
        // Refuse a capture of our own window before participants see the
        // collapsed presenting bar as the whole "screen share".
        guardOwnWindowShare(publication.track);
      } else if (publication.source === Track.Source.Camera) {
        setIsCameraOff(false);
        updateParticipants((prev) => {
          const entry = {
            id: "local",
            name: localName,
            isLocal: true,
            videoTrack: publication.track,
          };
          return prev.some((p) => p.id === "local")
            ? prev.map((p) => (p.id === "local" ? { ...p, ...entry } : p))
            : [...prev, entry];
        });
      }
    });

    // ---- Local track unpublished ----
    newRoom.on(RoomEvent.LocalTrackUnpublished, (publication) => {
      if (publication.kind === Track.Kind.Video && publication.source === Track.Source.ScreenShare) {
        setIsSharingScreen(false);
        updateParticipants((prev) => prev.filter((p) => p.id !== "local-screen"));
      } else if (publication.source === Track.Source.Camera) {
        updateParticipants((prev) =>
          prev.map((p) => (p.id === "local" ? { ...p, videoTrack: null } : p))
        );
      }
    });

    // ---- Subscription failures must be visible, not a silent black tile ----
    newRoom.on(RoomEvent.TrackSubscriptionFailed, (trackSid, participant, reason) => {
      const who = participant && (participant.name || participant.identity) ? participant.name || participant.identity : "A participant";
      const msg = `Could not subscribe to ${who}'s media track (${trackSid}): ${reason || "unknown reason"}`;
      console.error("[connectToMeeting]", msg);
      setConnectionError(msg);
    });

    // ---- Audio playback blocked by the webview's autoplay policy ----
    // LiveKit emits this when an <audio> element's play() was refused. The Join
    // click normally satisfies the policy, but WKWebView/iOS can still refuse;
    // MeetingView then shows a "tap to enable sound" prompt.
    newRoom.on(RoomEvent.AudioPlaybackStatusChanged, () => {
      const blocked = audioReallyBlocked(newRoom);
      setAudioBlocked(blocked);
      if (blocked) requestAudioUnlock();
      else removeAudioGestureHandler();
    });

    // ---- Keep our mic button in sync with the real track state ----
    // (covers host-mute, device swaps and failed re-publishes)
    newRoom.on(RoomEvent.TrackMuted, (publication, participant) => {
      if (participant && participant.isLocal && publication.kind === Track.Kind.Audio) {
        setIsMuted(true);
      }
    });
    newRoom.on(RoomEvent.TrackUnmuted, (publication, participant) => {
      if (participant && participant.isLocal && publication.kind === Track.Kind.Audio) {
        setIsMuted(false);
      }
    });

    // ---- The organizer granted (or took back) our right to publish ----
    // A webinar attendee joins with canPublish=false; when the organizer lets
    // them speak, LiveKit pushes the new permission block to us. Keeping the
    // signal in step with the server is what makes the microphone button appear
    // at the right moment — and disappear again if the right is withdrawn.
    newRoom.on(RoomEvent.ParticipantPermissionsChanged, (first, second) => {
      const participant = first && first.isLocal !== undefined ? first : second;
      if (!participant || !participant.isLocal) return;
      const permissions = participant.permissions || {};
      setCanPublishNow(!!permissions.canPublish);
    });

    // ---- Mic/camera lost mid-meeting (unplugged, denied, busy) ----
    newRoom.on(RoomEvent.MediaDevicesError, (error) => {
      console.error("[connectToMeeting] media device error:", error);
      setConnectionError(describeMediaError(error));
    });

    // ---- Raise hand + recording notices: listen for remote signals ----
    newRoom.on(RoomEvent.DataReceived, (payload, participant) => {
      try {
        const data = JSON.parse(new TextDecoder().decode(payload));
        if (data.type === "PARTICIPANT_DISPLAY_NAME" && participant?.identity) {
          const name = normalizeDisplayName(data.name);
          if (name) {
            // Attribute the untrusted display label to LiveKit's packet sender,
            // never to an identity claimed inside the message.
            remoteDisplayNames.set(participant.identity, name);
            updateParticipants((prev) =>
              prev.map((entry) =>
                entry.id === participant.identity
                  ? { ...entry, name }
                  : entry.id === `${participant.identity}-screen`
                    ? { ...entry, name: `${name}'s Screen` }
                    : entry
              )
            );
          }
        }
        // ---- Raised hands ----
        // Attribute to LiveKit's packet sender, never to an identity claimed
        // inside the payload: otherwise any guest could raise — or lower —
        // somebody else's hand. Same rule as the display-name branch above.
        if (data.type === "RAISE_HAND") {
          const who = participant?.identity;
          addRaisedHand(who, getRemoteParticipantName(participant), data.at || Date.now());
        }
        if (data.type === "LOWER_HAND") {
          removeRaisedHand(participant?.identity);
        }

        // ---- Host controls addressed to us ----
        // The organizer's client is the only sender, but the payload is still
        // untrusted input: it can only ever ask us to *offer* the user something.
        // Accepting a speak invitation is what opens the microphone, and that
        // needs a local tap.
        if (data.type === "YOU_MAY_SPEAK") {
          setSpeakInvitation({
            by: data.byName || data.by || "",
            at: data.at || Date.now(),
          });
        }
        if (data.type === "YOU_ARE_MUTED" || data.type === "MUTE_ALL") {
          setMutedByOrganizer({
            by: data.byName || data.by || "",
            all: data.type === "MUTE_ALL",
            at: data.at || Date.now(),
          });
        }
        // ---- Admitted out of the waiting room ----
        // The organizer admits us with a fresh token (`admit_participant` in
        // Rust, whose grants are the ones our waiting-room token lacked);
        // MeetingView reconnects with it. An empty string means "admitted,
        // nothing to reconnect with" — a server-side permission flip.
        if (data.type === "YOU_ARE_ADMITTED") {
          setAdmittedToken(typeof data.token === "string" ? data.token : "");
        }

        // A recording notice from somebody else. This is what makes the
        // recording visible to participants who did not press Record.
        const senderIdentity =
          data.startedBy || (participant && participant.identity) || "unknown";

        if (data.type === "RECORDING_STARTED") {
          const id = data.recordingId || senderIdentity;
          remoteRecordings.set(id, {
            recordingId: id,
            startedBy: senderIdentity,
            name:
              data.name ||
              (participant && participant.name) ||
              senderIdentity,
            mode: data.mode || "local",
            at: data.at || Date.now(),
          });
          refreshRemoteRecording();
        }

        if (data.type === "RECORDING_STOPPED") {
          if (data.recordingId) {
            remoteRecordings.delete(data.recordingId);
          } else {
            // No id in the notice — drop everything that sender owns.
            for (const [key, notice] of [...remoteRecordings.entries()]) {
              if (notice.startedBy === senderIdentity) remoteRecordings.delete(key);
            }
          }
          refreshRemoteRecording();
        }
      } catch (e) {
        // Non-JSON data packets are handled by ChatPanel
      }
    });

    // ---- Connection lost (kick / network drop) must be visible ----
    newRoom.on(RoomEvent.Disconnected, (reason) => {
      // A superseded connection disconnecting is expected (the lobby Room is
      // closed on purpose when we reconnect after admission). It must neither
      // raise the duplicate-identity banner nor wipe the live session's audio,
      // hands and recording notices.
      if (newRoom !== liveRoom) return;
      // No room, no remote voices: drop every attached <audio> element.
      detachAllAudio();
      // And no meeting, no recording to announce or be warned about.
      remoteRecordings.clear();
      refreshRemoteRecording();
      activeRecordingNotices.clear();
      // No meeting, no queue and nothing left to answer — including when the
      // reason is that the organizer removed us.
      setRaisedHands([]);
      setIsHandRaised(false);
      setSpeakInvitation(null);
      setMutedByOrganizer(null);
      // `reason` is LiveKit's numeric DisconnectReason; describeDisconnect maps
      // it to words and adds the shared-identity guidance, which is the one
      // cause a user can actually act on (one invite link used by several
      // people, or the same profile open on two devices).
      setConnectionError(describeDisconnect(reason));
    });

    // ---- Connect ----
    try {
      await newRoom.connect(LIVEKIT_URL, token);
      // The token decides who we are, not the identity we were handed: prefer
      // LiveKit's own value so the hand queue maps to the right tile.
      localIdentity = newRoom.localParticipant?.identity || localIdentity;
      await announceDisplayName();
      // Everyone who was already in the room. livekit-client only emits
      // `ParticipantConnected` for people who join *after* us — its own docs:
      // "It will not emit events for participants that are already in the room".
      // Without this loop a client that joins after somebody who publishes
      // nothing (a view-only webinar attendee, a guest with camera and mic off)
      // never gets a tile for them, because the only other thing that creates a
      // tile is a published track arriving. Reported from a three-device webinar
      // test: the Android attendee saw only itself and the organizer, the iPhone
      // attendee saw all three.
      for (const participant of newRoom.remoteParticipants.values()) {
        registerRemoteParticipant(participant, { announce: false });
      }
    } catch (err) {
      const msg = `Failed to connect to the LiveKit server (${LIVEKIT_URL}): ${err && err.message ? err.message : err}`;
      console.error("[connectToMeeting]", msg);
      setConnectionError(msg);
      throw err;
    }

    // Publish local tracks individually — a camera failure must not abort audio.
    // Honor the devices selected in Settings/pre-join first: point LiveKit's
    // capture at them before publishing (single capture, correct device).
    // Each device is switched independently: a stale camera id used to throw
    // and skip the microphone switch as well.
    const selectCaptureDevice = async (kind, deviceId) => {
      if (!deviceId) return;
      try {
        await newRoom.switchActiveDevice(kind, deviceId, true);
      } catch (err) {
        // An unplugged/unknown device must not cost us the whole mic or camera —
        // LiveKit restores the previous default when the switch fails.
        console.warn(`[media] ${kind} "${deviceId}" unavailable, keeping the default device:`, err);
      }
    };
    await selectCaptureDevice("videoinput", camId);
    await selectCaptureDevice("audioinput", micId);

    // Remember the speaker chosen in Settings → Audio/Video. LiveKit's own
    // device switch only runs where LiveKit supports sink selection
    // (Chrome/Edge); on Safari-based engines it throws "does not support it",
    // so there every attached <audio> element is routed by applySinkId().
    try {
      const speaker = await invoke("get_preferred_speaker");
      preferredSpeakerId = speaker && speaker.id ? speaker.id : "";
      if (preferredSpeakerId && supportsAudioOutputSelection()) {
        await newRoom.switchActiveDevice("audiooutput", preferredSpeakerId, false);
      }
    } catch (err) {
      console.warn("[audio] Could not apply the preferred speaker:", err);
    }

    if (canPublish === false) {
      // View-only or waiting-room token: publish nothing, and say so in the
      // state the toolbar reads instead of letting the buttons lie.
      setIsCameraOff(true);
      setIsMuted(true);
    } else {
      try {
        await newRoom.localParticipant.setCameraEnabled(!isCameraOff());
      } catch (err) {
        console.error("setCameraEnabled failed:", err);
        setIsCameraOff(true);
        setConnectionError(`Your video could not be published: ${describeMediaError(err)}`);
      }
      try {
        await newRoom.localParticipant.setMicrophoneEnabled(!isMuted());
      } catch (err) {
        console.error("setMicrophoneEnabled failed:", err);
        setIsMuted(true);
        // This used to fail silently: the toolbar showed a muted mic and nobody
        // could hear you, with no clue why.
        setConnectionError(`Your microphone could not be started: ${describeMediaError(err)}`);
      }
    }

    // Start remote audio playback. Safari/WKWebView can refuse until the page
    // has seen a user gesture — resumeAudio() then installs a one-shot
    // click/keypress unlock and MeetingView shows the "enable sound" prompt.
    await resumeAudio();

    return newRoom;
  };

  // ---- Leave call: disconnect, stop streams, close window ----
  // `keepWindowOpen` is for the mobile shells (Android/iOS): Tauri has a single
  // Activity there, so the meeting renders in place inside the one webview and
  // closing "the window" would quit the app. The caller switches back to the
  // dashboard itself instead.
  const leaveCall = async ({ keepWindowOpen = false } = {}) => {
    if (lkRoom()) lkRoom().disconnect().catch(() => {});
    detachAllAudio();
    // Apply (then drop) any still-queued participant updates deterministically —
    // the window closes right after this call, so a pending flush timer would
    // never fire and must not leave the queue dangling.
    flushParticipants();
    // Clear recording notices deterministically — the Disconnected handler may
    // never run because the window closes right after this call.
    remoteRecordings.clear();
    refreshRemoteRecording();
    activeRecordingNotices.clear();
    const stream = localStream();
    if (stream) stream.getTracks().forEach((t) => t.stop());
    const pStream = previewStream();
    if (pStream) pStream.getTracks().forEach((t) => t.stop());

    // Notify the main window that this meeting has ended, so it can
    // update its state without polling.  If this invoke fails (IPC already
    // torn down) or the window is force-quit/crashes before it runs, the
    // native `Destroyed` hook registered in Rust (`window.rs`) emits the
    // `meeting-ended` event instead — exactly one of the two paths fires.
    const room = currentRoom();
    if (room) {
      try {
        await invoke("notify_meeting_ended", { room });
      } catch (err) {
        console.warn("[leaveCall] Failed to emit meeting-ended event:", err);
      }
    }

    if (!keepWindowOpen) getCurrentWindow().close();
  };

  // ---- Stop all streams (for cleanup without closing window) ----
  const stopAllStreams = () => {
    detachAllAudio();
    const stream = localStream();
    if (stream) stream.getTracks().forEach((t) => t.stop());
    const pStream = previewStream();
    if (pStream) pStream.getTracks().forEach((t) => t.stop());
  };

  // ---- In-meeting: Toggle mute ----
  const toggleMute = async () => {
    const room = lkRoom();
    if (!room) return;
    const newMutedState = !isMuted();
    try {
      await room.localParticipant.setMicrophoneEnabled(!newMutedState);
      setIsMuted(newMutedState);
      // Unmuting is also a chance to get blocked audio moving again.
      if (!newMutedState && audioBlocked()) await resumeAudio();
      // Taking the microphone yourself answers your own raised hand — the
      // organizer's queue should not keep showing a request you already made
      // good on.
      if (!newMutedState) await lowerOwnHand();
    } catch (err) {
      console.error("Failed to toggle microphone:", err);
      setConnectionError(
        `Your microphone could not be ${newMutedState ? "muted" : "restarted"}: ${describeMediaError(err)}`
      );
    }
  };

  // ---- In-meeting: Toggle camera ----
  // The LocalTrackPublished/LocalTrackUnpublished handlers keep the local tile
  // in sync, so no extra getUserMedia capture is needed here (a second capture
  // of the same camera starves the published one on macOS WebKit).
  const toggleCamera = async () => {
    if (!lkRoom()) return;
    const enable = isCameraOff();
    try {
      await lkRoom().localParticipant.setCameraEnabled(enable);
      setIsCameraOff(!enable);
    } catch (err) {
      console.error("Failed to toggle camera:", err);
      setConnectionError(
        `Your video could not be ${enable ? "restored" : "stopped"}: ${describeMediaError(err)}`
      );
    }
  };

  // ---- In-meeting: Toggle screen share ----
  // The capture picker happily offers VisualTalk's own meeting window as a
  // source (on macOS it is even the one source that works without the Screen
  // Recording permission the whole display needs). Publishing it is a trap:
  // `enter_presenting` (src-tauri/src/window.rs) collapses that very window
  // into the 360x72 presenting bar the moment the share goes live, so every
  // participant ends up watching the "You're presenting / Stop sharing" pill
  // and nothing else. Detect and refuse that capture instead.
  // Keep in sync with BAR_W / BAR_H in src-tauri/src/window.rs.
  const PRESENTING_BAR_W = 360;
  const PRESENTING_BAR_H = 72;
  const PRESENTING_FRAME_TITLE = "VisualTalk presenting frame";

  /** Non-null when `mediaTrack` captures one of our own windows. */
  const ownWindowCapture = (mediaTrack) => {
    if (!mediaTrack) return null;
    const label = mediaTrack.label || "";
    const meetingTitle = `VisualTalk - ${currentRoom() || ""}`;
    if (label && (label === meetingTitle || label === PRESENTING_FRAME_TITLE)) {
      return "title";
    }
    // Opaque labels (some WebKit builds): once presenting mode has run, the bar
    // is the only surface that is exactly 360x72 logical pixels on this
    // display, so compare the live capture size against it in device pixels.
    const dpr =
      typeof window !== "undefined" && window.devicePixelRatio
        ? window.devicePixelRatio
        : 1;
    const settings =
      typeof mediaTrack.getSettings === "function" ? mediaTrack.getSettings() : null;
    if (
      settings &&
      settings.width &&
      settings.height &&
      Math.abs(settings.width - PRESENTING_BAR_W * dpr) <= 2 &&
      Math.abs(settings.height - PRESENTING_BAR_H * dpr) <= 2
    ) {
      return "size";
    }
    return null;
  };

  /** Stop a self-window share and tell the presenter what to pick instead. */
  const abortOwnWindowShare = () => {
    const room = lkRoom();
    if (!room || !isSharingScreen()) return;
    console.warn("[screen-share] stopped: the capture source is VisualTalk's own window");
    room.localParticipant.setScreenShareEnabled(false).catch((err) => {
      console.error("Failed to stop the self-window screen share:", err);
    });
    alert(t("meeting.selfShareStopped"));
  };

  /**
   * Check a freshly published screen-share track for self-window capture.
   * The size probe runs a beat later because the window only collapses into
   * the bar after presenting mode kicks in.
   */
  const guardOwnWindowShare = (localTrack) => {
    const mediaTrack = localTrack && (localTrack.mediaStreamTrack || localTrack);
    if (ownWindowCapture(mediaTrack) === "title") {
      abortOwnWindowShare();
      return;
    }
    setTimeout(() => {
      if (ownWindowCapture(mediaTrack)) abortOwnWindowShare();
    }, 800);
  };

  const toggleScreenShare = async () => {
    if (!lkRoom()) return;
    // getDisplayMedia does not exist in mobile webviews, so this can only ever
    // reject there — the toolbar hides the button (see lib/platform.js) and we
    // no-op as a second line of defence for any future caller.
    if (!SUPPORTS_SCREEN_SHARE) return;
    if (isSharingScreen()) {
      await lkRoom().localParticipant.setScreenShareEnabled(false);
    } else {
      try {
        await lkRoom().localParticipant.setScreenShareEnabled(true);
      } catch (err) {
        console.error("Failed to start screen share:", err);
        alert("Screen sharing was cancelled or failed.");
      }
    }
  };

  // ---- In-meeting: Raise hand ----
  // A raised hand is a request to speak, so it is the organizer's queue, not a
  // decoration: it has to survive a late join, show who asked first, and be
  // answerable with one click.

  /** Broadcast our own hand state, optionally to specific participants only. */
  const publishHand = (raised, destinationIdentities) => {
    const room = lkRoom();
    if (!room || !room.localParticipant) return Promise.resolve(false);
    const options = { reliable: true, topic: HAND_TOPIC };
    if (destinationIdentities && destinationIdentities.length > 0) {
      options.destinationIdentities = destinationIdentities;
    }
    const payload = new TextEncoder().encode(
      JSON.stringify({ type: raised ? "RAISE_HAND" : "LOWER_HAND", at: Date.now() })
    );
    return room.localParticipant
      .publishData(payload, options)
      .then(() => true)
      .catch((err) => {
        // Not fatal — the hand is cosmetic — but it must not be silent either:
        // a hand nobody else can see looks like a stuck button.
        console.warn("[hands] could not announce hand state:", err);
        return false;
      });
  };

  /** Lower our own hand, locally and in everybody else's queue. */
  const lowerOwnHand = async () => {
    if (!isHandRaised()) return;
    setIsHandRaised(false);
    removeRaisedHand(localIdentity);
    await publishHand(false);
  };

  /**
   * Raise or lower this user's hand.
   *
   * @param {string} [identity] LiveKit identity; falls back to the one this
   *   meeting connected with. Kept for the existing call sites.
   * @param {string} [name] Display label for our own entry in the queue.
   */
  const toggleHand = async (identity, name) => {
    if (!lkRoom()) return;
    const who = localIdentity || identity;
    const newState = !isHandRaised();
    setIsHandRaised(newState);
    if (newState) addRaisedHand(who, name, Date.now());
    else removeRaisedHand(who);
    await publishHand(newState);
  };

  // ---- In-meeting: host control messages ----

  /**
   * Send an organizer control message to specific participants.
   *
   * This is the cooperative half of a host action: the LiveKit server enforces
   * the mute, but only this message makes the guest's own device and UI agree —
   * and for an *un*mute it is the only half that reliably works, because remote
   * unmute needs `room.enable_remote_unmute` on the server and a guest who joined
   * with the microphone off has no audio track to unmute at all.
   *
   * @param {string} type e.g. "YOU_MAY_SPEAK" | "YOU_ARE_MUTED" | "MUTE_ALL"
   * @param {string[]} destinationIdentities empty/absent = the whole room
   * @param {Object} [extra] merged into the payload (`by`, `byName`, …)
   * @returns {Promise<boolean>} whether the message was delivered
   */
  const sendHostControl = (type, destinationIdentities, extra = {}) => {
    const room = lkRoom();
    if (!room || !room.localParticipant) return Promise.resolve(false);
    const options = { reliable: true, topic: HOST_CONTROL_TOPIC };
    if (destinationIdentities && destinationIdentities.length > 0) {
      options.destinationIdentities = destinationIdentities;
    }
    const payload = new TextEncoder().encode(
      JSON.stringify({ type, at: Date.now(), ...extra })
    );
    return room.localParticipant
      .publishData(payload, options)
      .then(() => true)
      .catch((err) => {
        console.error("[host] control message not delivered:", err);
        return false;
      });
  };

  /** Tell one participant the organizer has opened the floor to them. */
  const inviteToSpeak = (identity, { by, byName } = {}) =>
    sendHostControl("YOU_MAY_SPEAK", [identity], { by, byName });

  /** Tell the whole room it was muted (or one participant, when `to` is set). */
  const notifyMuted = ({ to, by, byName } = {}) =>
    sendHostControl(to && to.length > 0 ? "YOU_ARE_MUTED" : "MUTE_ALL", to, { by, byName });

  /**
   * Answer a speak invitation. Accepting is the only path that opens the
   * microphone — an organizer cannot switch somebody's mic on silently.
   *
   * @param {boolean} accept
   * @returns {Promise<boolean>} true when the microphone is actually live
   */
  const respondToSpeakInvitation = async (accept) => {
    setSpeakInvitation(null);
    if (!accept) return false;
    const room = lkRoom();
    if (!room) return false;
    // A webinar attendee's token cannot publish until the organizer grants it
    // (`set_participant_can_publish`). That grant is a separate server message
    // and can land a moment after the invitation, so give it a short grace
    // window instead of failing on the first attempt.
    if (!canPublishNow()) {
      const deadline = Date.now() + 1500;
      while (Date.now() < deadline && !canPublishNow()) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      if (!canPublishNow()) {
        setConnectionError(
          "The organizer has not opened the floor to you yet — ask them to press “Let them speak” again."
        );
        return false;
      }
    }
    try {
      await room.localParticipant.setMicrophoneEnabled(true);
      setIsMuted(false);
      // Unmuting is also the chance to get blocked playback moving again.
      if (audioBlocked()) await resumeAudio();
      // Speaking is what the hand was asking for, so it comes down.
      await lowerOwnHand();
      return true;
    } catch (err) {
      console.error("setMicrophoneEnabled failed:", err);
      setIsMuted(true);
      setConnectionError(`Your microphone could not be started: ${describeMediaError(err)}`);
      return false;
    }
  };

  const dismissMutedNotice = () => setMutedByOrganizer(null);

  // ---- In-meeting: recording notice ----
  // Recording a call that nobody knows about is covert recording. Whoever
  // starts it broadcasts a notice on the data channel; every client renders it
  // as a banner, and it is replayed to anyone who joins later so that "I wasn't
  // in the room when it started" can never happen.

  /** Publish one notice, optionally addressed to specific participants only. */
  const publishRecordingNotice = (notice, destinationIdentities) => {
    const room = lkRoom();
    if (!room || !room.localParticipant) return Promise.resolve(false);

    const options = { reliable: true, topic: RECORDING_TOPIC };
    if (destinationIdentities && destinationIdentities.length > 0) {
      options.destinationIdentities = destinationIdentities;
    }

    return room.localParticipant
      .publishData(new TextEncoder().encode(JSON.stringify(notice)), options)
      .then(() => true)
      .catch((err) => {
        // The notice is mandatory, so a failed publish must be loud: a
        // recording that could not be announced must not look like one that was.
        console.error("[recording] could not notify participants:", err);
        setConnectionError(
          "The other participants could not be told that this meeting is being recorded. " +
          "Check your connection and stop the recording, or tell them yourself."
        );
        return false;
      });
  };

  /**
   * Announce that recording started (active=true) or stopped (active=false).
   *
   * @param {boolean} active
   * @param {{recordingId?: string|null, mode?: string, startedBy?: string, name?: string}} meta
   * @returns {Promise<boolean>} whether the notice was delivered to the room
   */
  const broadcastRecording = async (active, meta = {}) => {
    const startedBy = meta.startedBy || "unknown";
    const recordingId = meta.recordingId || null;
    const key = recordingId || "default";

    const notice = {
      type: active ? "RECORDING_STARTED" : "RECORDING_STOPPED",
      recordingId,
      startedBy,
      name: meta.name || startedBy,
      mode: meta.mode || "local",
      at: Date.now(),
    };

    if (active) activeRecordingNotices.set(key, notice);
    else activeRecordingNotices.delete(key);

    return publishRecordingNotice(notice);
  };

  /**
   * Re-send every live recording notice to one participant. Called on
   * ParticipantConnected so a late joiner is informed immediately.
   */
  const replayRecordingNoticesTo = (participant) => {
    const identity = participant && participant.identity;
    if (!identity || activeRecordingNotices.size === 0) return;
    for (const notice of activeRecordingNotices.values()) {
      publishRecordingNotice(notice, [identity]);
    }
  };

  return {
    // Signals
    lkRoom,
    participants,
    localStream,
    previewStream,
    previewAudioEnabled,
    setPreviewAudioEnabled,
    previewVideoEnabled,
    setPreviewVideoEnabled,
    isMuted,
    isCameraOff,
    /** Whether the token lets us publish; false for a webinar attendee until granted. */
    canPublishNow,
    /** Token to reconnect with after being admitted out of a waiting room (null otherwise). */
    admittedToken,
    clearAdmittedToken: () => setAdmittedToken(null),
    isSharingScreen,
    isHandRaised,
    raisedHands,
    /** Tile ids with a hand up — what VideoGrid compares `participant.id` to. */
    raisedHandTileIds,
    /** This user's LiveKit identity for the current meeting (null before join). */
    getLocalIdentity: () => localIdentity,
    // Organizer → this user prompts (see the host-control notes above)
    speakInvitation,
    mutedByOrganizer,
    // Recording notice from another participant (null when nobody records)
    remoteRecording,
    connectionError,
    setConnectionError,
    clearConnectionError: () => setConnectionError(""),
    // Remote audio playback (true while the webview blocks autoplay)
    audioBlocked,
    resumeAudio,
    // Actions
    startPreview,
    connectToMeeting,
    leaveCall,
    stopAllStreams,
    toggleMute,
    toggleCamera,
    toggleScreenShare,
    toggleHand,
    lowerOwnHand,
    // Host-control messages (organizer side) and their answers (participant side)
    sendHostControl,
    inviteToSpeak,
    notifyMuted,
    respondToSpeakInvitation,
    dismissMutedNotice,
    broadcastRecording,
    togglePreviewAudio,
    togglePreviewVideo,
    // Local block list (UGC moderation)
    blockedIdentities,
    setBlockedIdentities,
    visibleParticipants,
  };
}
