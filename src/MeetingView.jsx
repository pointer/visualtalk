import { createSignal, createEffect, onMount, onCleanup, Show } from "solid-js";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { useMediaDevices } from "./lib/useMediaDevices";
import { useLiveKitRoom } from "./lib/useLiveKitRoom";
import { useBackgroundEffects } from "./lib/useBackgroundEffects";
import { useRecording } from "./lib/useRecording";
import { useHostControls } from "./lib/useHostControls";
import { useWhiteboard } from "./lib/useWhiteboard";
import { meetingAccessMode, parseTokenGrants } from "./lib/tokenGrants";
import { requestMediaPermissions } from "./components/Permissions";
import { PreJoinScreen } from "./components/PreJoinScreen";
import { MeetingToolbar } from "./components/MeetingToolbar";
import { LeaveConfirmDialog } from "./components/LeaveConfirmDialog";
import { RecordConfirmDialog } from "./components/RecordConfirmDialog";
import { StreamConfirmDialog } from "./components/StreamConfirmDialog";
import { RecordingBanner } from "./components/RecordingBanner";
import { RaisedHandsBar } from "./components/RaisedHandsBar";
import { ParticipantsPanel } from "./components/ParticipantsPanel";
import { SpeakInvitationDialog } from "./components/SpeakInvitationDialog";
import { Whiteboard } from "./components/Whiteboard";
import { Modal } from "./components/Modal";
import { VideoGrid } from "./components/VideoGrid";
import { ChatPanel } from "./components/ChatPanel";
import { useI18n } from "./i18n/I18nProvider";
import { IS_MOBILE, SUPPORTS_SCREEN_SHARE } from "./lib/platform";
import { IS_PRO_EDITION } from "./lib/edition";
import { useTauriEvents } from "./lib/useTauriEvents";

/**
 * MeetingView — clean orchestrator.
 * Delegates all heavy logic to composables and renders extracted UI components.
 */
export function MeetingView(props) {
  const { t, locale } = useI18n();
  const { room: roomName, token, url, identity } = props.meetingData;
  const displayName = props.meetingData.displayName || identity;
  // How this participant may take part, read from the token the invite link
  // carried (`lib/tokenGrants`): "open", "webinar" (cannot publish until the
  // organizer grants it) or "lobby" (waiting room: hidden, no media until
  // admitted). LiveKit enforces the grants; this only shapes our own UI.
  const access = meetingAccessMode(parseTokenGrants(token));
  // Turned true the moment the organizer admits us out of the waiting room.
  const [lobbyAdmitted, setLobbyAdmitted] = createSignal(false);

  // ---- UI state (owned by this component) ----
  const [preJoin, setPreJoin] = createSignal(true);
  const [isConnecting, setIsConnecting] = createSignal(false);
  const [showLeaveDialog, setShowLeaveDialog] = createSignal(false);
  const [chatOpen, setChatOpen] = createSignal(false);
  const [peopleOpen, setPeopleOpen] = createSignal(false);
  // Participant the organizer asked to remove, pending their confirmation.
  // Shape: { identity, name } or null.
  const [removeTarget, setRemoveTarget] = createSignal(null);
  const [alwaysShowPreview, setAlwaysShowPreview] = createSignal(true);
  const [e2eeActive, setE2eeActive] = createSignal(false);
  const [permissionError, setPermissionError] = createSignal("");
  // Recording consent dialog + "saved to disk" confirmation.
  const [recordDialogOpen, setRecordDialogOpen] = createSignal(false);
  const [streamDialogOpen, setStreamDialogOpen] = createSignal(false);
  // A streaming notice that arrived via the Rust push event rather than
  // through this window's own actions (second window of the same app).
  const [eventNotice, setEventNotice] = createSignal(null);
  const [recordingSaved, setRecordingSaved] = createSignal("");
  // True when a recording we were making did not survive to disk.
  const [recordingFailed, setRecordingFailed] = createSignal(false);
  let savedToastTimer = null;
  // Id of the recording we started; needed to withdraw the notice on stop.
  let activeRecordingId = null;

  // ---- Composables ----
  const media = useMediaDevices();
  const room = useLiveKitRoom();
  const bg = useBackgroundEffects();
  // `url` is this meeting's LiveKit server; server-side egress resolves its
  // credentials by it, so a room on a non-default server records on that one.
  const rec = useRecording({ serverUrl: url });

  // Cross-window contract: the Rust core pushes recording/streaming status to
  // every window of this instance (VtEvent::RecordingStatusChanged). The
  // cross-*participant* transport stays the `vt-recording` data channel; this
  // keeps the banner truthful when another window of the same app starts or
  // stops a stream.
  const events = useTauriEvents();
  events.subscribe("recording-status-changed", (payload) => {
    if (payload.status === "started" && payload.mode === "stream" && !rec.isStreaming()) {
      setEventNotice({ name: payload.started_by || "" });
    } else if (payload.status === "stopped" && payload.mode === "stream" && !rec.isStreaming()) {
      setEventNotice(null);
    } else if (payload.status === "failed") {
      console.warn("[stream] egress reported a failure:", payload.message);
    }
  });
  // Organizer-only room administration. `url` is this meeting's LiveKit server,
  // which is what lets Rust tell an organizer from a guest who happens to have
  // their own server configured (docs/decisions/0011).
  const host = useHostControls({ roomName, url, selfIdentity: identity, displayName, room });
  // Shared whiteboard (`vt-whiteboard` data channel): no backend, empty again
  // when the meeting ends.
  const board = useWhiteboard({
    lkRoom: room.lkRoom,
    // The organizer draws; in a webinar a speaker gets the pen when the
    // organizer lets them speak (see `grantSpeaker` below).
    identity: room.getLocalIdentity,
    isHost: host.isOrganizer,
  });

  // Keep the organizer's roster in step with the room while the panel is open.
  // `size` is only read to subscribe this effect to membership changes — joins,
  // leaves and disconnects are exactly the moments the list goes stale — so
  // there is no polling timer.
  createEffect(() => {
    const size = room.participants().length;
    if (peopleOpen() && host.isOrganizer() && size >= 0) void host.refreshRoster();
  });

  // Waiting-room guests are hidden from the room, so a join does not move the
  // participant count above — nothing would refresh the roster when somebody
  // starts waiting. While the People panel is open for the organizer, poll
  // gently; 5 s is far below the time it takes anyone to notice a lobby list.
  let rosterPoll = null;
  createEffect(() => {
    const shouldPoll = peopleOpen() && host.isOrganizer();
    if (shouldPoll && !rosterPoll) {
      rosterPoll = setInterval(() => void host.refreshRoster(), 5000);
    } else if (!shouldPoll && rosterPoll) {
      clearInterval(rosterPoll);
      rosterPoll = null;
    }
  });
  onCleanup(() => {
    if (rosterPoll) clearInterval(rosterPoll);
  });

  // Admitted out of the waiting room: reconnect with the fresh token the
  // organizer's client sent (`admit_participant` in Rust mints it, because the
  // waiting-room token can neither publish nor subscribe). An empty token means
  // the server-side permission was flipped without a new token.
  createEffect(() => {
    const admitted = room.admittedToken();
    if (admitted === null || admitted === undefined) return;
    room.clearAdmittedToken();
    // Only a waiting-room guest reconnects. Any participant can send data
    // messages, so an "admitted" message aimed at somebody who is not waiting
    // must not be able to knock them out of the meeting.
    if (access !== "lobby") return;
    // Already in: a second "admitted" message (a stale replay, or somebody
    // spoofing one) must not reconnect an admitted guest a second time.
    if (lobbyAdmitted()) return;
    setLobbyAdmitted(true);
    if (!admitted) return;
    void (async () => {
      setIsConnecting(true);
      try {
        await room.connectToMeeting({
          identity,
          displayName: props.meetingData.displayName,
          roomName,
          micId: media.selectedMic(),
          camId: media.selectedCam(),
          token: admitted,
          url,
        });
      } catch (err) {
        console.error("Failed to reconnect after admission:", err);
        room.setConnectionError(
          `Could not join after being admitted: ${err && err.message ? err.message : err}`
        );
      } finally {
        setIsConnecting(false);
      }
    })();
  });

  // While the local user shares, collapse this window into a floating
  // presenting bar so the captured display shows their real desktop instead of
  // an infinite self-mirror.
  createEffect(() => {
    const sharing = room.isSharingScreen();
    invoke("set_presenting_mode", { enabled: sharing }).catch((err) =>
      console.error("Failed to toggle presenting mode:", err)
    );
  });

  // ---- Lifecycle ----
  onMount(async () => {
    // Apply the persisted block list *before* connecting, so a blocked
    // participant is never audible or visible even for the first frames.
    try {
      room.setBlockedIdentities(await invoke("get_blocked_participants"));
    } catch (err) {
      console.warn("Block list unavailable:", err);
    }

    const status = await requestMediaPermissions();
    if (!status.camera || !status.microphone) {
      // Show the reason instead of leaving the user staring at a black preview.
      console.error("Media permission problem:", status);
      setPermissionError(
        status.message ||
          `Missing permission: ${!status.camera ? "camera " : ""}${!status.microphone ? "microphone" : ""}`
      );
    }
    // Enumerate first so the preview uses real selected device ids.
    await media.loadDevices();
    await room.startPreview(media.selectedMic(), media.selectedCam());
    // Backgrounds and recording are Pro features (ADR 0008): their commands are
    // compiled out of Community builds, so never call them there.
    if (IS_PRO_EDITION) {
      bg.loadSavedBackground();
      rec.checkFfmpeg();
    }
  });

  // ---- Window close ----
  // Closing the window (traffic-light button, Cmd+W, Alt+F4) destroys the
  // webview immediately. That used to discard the recorder's final
  // dataavailable chunk and skip finalize_recording entirely, so a recording
  // made right before closing simply did not exist afterwards. Intercept the
  // close, flush the recording to disk, and only then really close.
  let unlistenClose = null;
  let closing = false;

  onMount(() => {
    try {
      unlistenClose = getCurrentWindow().onCloseRequested(async (event) => {
        if (closing) return; // second pass — let the window go
        if (!rec.isRecording()) return; // nothing to flush, close normally

        event.preventDefault();
        closing = true;
        try {
          // Bounded so a wedged recorder can never trap the user in a window
          // that refuses to close.
          await Promise.race([
            stopRecordingAndNotify(),
            new Promise((resolve) => setTimeout(resolve, 8000)),
          ]);
        } catch (err) {
          console.error("[recording] flush on window close failed:", err);
        }
        // destroy() does not re-emit close-requested, so this cannot loop.
        // Requires core:window:allow-destroy in src-tauri/capabilities;
        // Tauri's onCloseRequested wrapper also falls back to destroy() for
        // any close we do not prevent, so the permission is mandatory here.
        try {
          await getCurrentWindow().destroy();
        } catch (err) {
          console.error("[meeting] window destroy denied/failed:", err);
        }
      });
    } catch (err) {
      // Non-Tauri context (plain browser dev): nothing to intercept.
      console.warn("[meeting] window close handler unavailable:", err);
    }
  });

  onCleanup(() => {
    // Last-resort teardown for unmounts that did not go through confirmLeave().
    // Nothing can be awaited here, but the order still matters a great deal:
    // stopAllStreams() kills the very tracks the recorder reads from, so it has
    // to run *after* the recorder has emitted and flushed its final chunk.
    if (rec.isRecording()) rec.stopRecording();
    media.stopWatching();
    room.stopAllStreams();
    if (room.lkRoom()) room.lkRoom().disconnect();
    if (savedToastTimer) clearTimeout(savedToastTimer);
    // onCloseRequested() resolves to the unlisten function, not to one directly.
    if (unlistenClose) {
      Promise.resolve(unlistenClose)
        .then((un) => un && un())
        .catch(() => {});
    }
  });

  // ---- Event handlers ----
  const handleDeviceChange = async (type, deviceId) => {
    if (type === "audio") media.setSelectedMic(deviceId);
    else media.setSelectedCam(deviceId);
    await room.startPreview(media.selectedMic(), media.selectedCam());
  };

  const handleJoin = async () => {
    setIsConnecting(true);
    setPreJoin(false);
    try {
      await room.connectToMeeting({
        identity,
        displayName: props.meetingData.displayName,
        roomName,
        micId: media.selectedMic(),
        camId: media.selectedCam(),
        token,
        url,
        // A webinar attendee or a waiting-room guest holds a token that cannot
        // publish; asking LiveKit to start the microphone anyway only produces
        // a permission error nobody can act on.
        canPublish: access === "open",
      });
      // Join succeeded — clear stale permission warnings.
      setPermissionError("");
      // Ask Rust whether we administer this meeting's server. Only then do the
      // host buttons appear; the commands themselves re-check every call.
      if (await host.resolveRole()) await host.refreshRoster();
    } catch (err) {
      console.error("Failed to join meeting:", err);
      // connectToMeeting sets room.connectionError() for known failure modes;
      // this catches anything that slipped through.
      if (!room.connectionError()) {
        room.setConnectionError(
          `Failed to join the meeting: ${err && err.message ? err.message : err}`
        );
      }
    } finally {
      setIsConnecting(false);
    }
  };

  // Mobile renders the meeting in place inside the single webview, so leaving
  // hands control back to the dashboard instead of closing the window (which
  // on Android/iOS would quit the app). Desktop keeps the close in leaveCall.
  const exitMeeting = async () => {
    await room.leaveCall({ keepWindowOpen: IS_MOBILE });
    if (IS_MOBILE && props.onExit) props.onExit();
  };

  const handleCloseClick = () => {
    if (preJoin()) {
      exitMeeting();
    } else {
      setShowLeaveDialog(true);
    }
  };

  const confirmLeave = async () => {
    setShowLeaveDialog(false);
    // Flush the recording while its tracks are still live: on desktop
    // leaveCall() then closes this window, and a closed window cannot finish
    // an async recorder stop.
    await stopRecordingAndNotify();
    await exitMeeting();
  };

  const toggleChat = () => setChatOpen(!chatOpen());

  // Keyboard shortcuts advertised in the toolbar tooltips: Cmd/Ctrl+M (mute),
  // Cmd/Ctrl+V (camera), Cmd/Ctrl+S (share) and Cmd/Ctrl+E (leave). Only inside
  // a live meeting, and never while typing (chat composer, inputs).
  onMount(() => {
    const onKey = (event) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;
      if (preJoin() || showLeaveDialog()) return;
      const target = event.target;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      switch (event.key.toLowerCase()) {
        case "m":
          event.preventDefault();
          room.toggleMute();
          break;
        case "v":
          event.preventDefault();
          room.toggleCamera();
          break;
        case "s":
          if (!SUPPORTS_SCREEN_SHARE) return;
          event.preventDefault();
          room.toggleScreenShare();
          break;
        case "e":
          event.preventDefault();
          handleCloseClick();
          break;
        default:
          break;
      }
    };
    document.addEventListener("keydown", onKey);
    onCleanup(() => document.removeEventListener("keydown", onKey));
  });

  // ---- People panel + host controls ----
  const togglePeople = () => {
    const next = !peopleOpen();
    setPeopleOpen(next);
    // Opening the panel is the moment to ask the server who is really here: the
    // client list has display names but not anybody else's mute state.
    if (next && host.isOrganizer()) void host.refreshRoster();
  };

  const handleMuteAll = async () => {
    await host.muteAll();
  };

  const handleToggleMute = async (identity_, muted) => {
    const result = await host.setMuted(identity_, muted);
    // Unmuting is the same grant as "Let them speak" — the floor, and with it
    // the whiteboard pen.
    if (!muted && result) board.grantSpeaker(identity_);
  };

  /**
   * Answer a raised hand.
   *
   * Sends the invitation over the data channel (always works) and asks the server
   * to unmute as a best-effort extra. The guest's microphone only opens once they
   * accept the invitation on their side — see SpeakInvitationDialog.
   */
  const handleLetThemSpeak = async (identity_) => {
    const delivered = await host.letThemSpeak(identity_);
    // The floor is open: the whiteboard pen follows it (webinar speakers).
    if (delivered) board.grantSpeaker(identity_);
  };

  /** Admit one waiting-room guest (Rust grants the rights, the guest reconnects). */
  const handleAdmit = async (identity_) => {
    await host.admit(identity_);
  };

  const confirmRemoveParticipant = async () => {
    const target = removeTarget();
    setRemoveTarget(null);
    if (!target) return;
    await host.removeParticipant(target.identity);
  };

  // ---- Recording handlers ----
  // Recording always goes through two steps: tell the person pressing the
  // button what is about to happen, then tell the room that it is happening.

  /** Surface the absolute path of a preserved recording for a few seconds. */
  const announceSavedRecording = (path) => {
    setRecordingSaved(path);
    if (savedToastTimer) clearTimeout(savedToastTimer);
    // Longer than a purely informational toast would need: there is now a
    // "show in folder" button to click, and 6s is not enough time to read a
    // long path and reach for it.
    savedToastTimer = setTimeout(() => setRecordingSaved(""), 10000);
  };

  /**
   * Stop the recorder, wait for the tail of the file to reach disk, then
   * withdraw the "being recorded" notice in everyone else's client.
   *
   * This has to run before the media tracks are stopped and before the webview
   * closes: stopAllStreams() kills the very tracks the recorder reads from, and
   * a closing window discards the recorder's final dataavailable chunk and
   * skips finalize_recording entirely — which is why recordings used to vanish.
   */
  const stopRecordingAndNotify = async () => {
    if (!rec.isRecording()) return null;
    const lkRoom = room.lkRoom();
    const mode = rec.recordingMode();

    const savedTo = await rec.stopRecording();
    // stopRecording() returns an absolute path for local recordings and an
    // egress info object for server-side ones — only a path is worth showing.
    if (typeof savedTo === "string" && savedTo) {
      announceSavedRecording(savedTo);
      setRecordingFailed(false);
    } else {
      // Nothing came back: the recording was not preserved. useRecording has
      // usually set a technical reason already; the toast falls back to the
      // localized message when it has not.
      setRecordingFailed(true);
    }

    if (lkRoom) {
      await room.broadcastRecording(false, {
        recordingId: activeRecordingId,
        mode: mode || "local",
        startedBy: identity,
        name: displayName,
      });
    }
    activeRecordingId = null;
    return savedTo;
  };

  // ── RTMP streaming (Pro organizer only, ADR 0002) ──────────────────────────
  const handleStartStream = () => setStreamDialogOpen(true);

  const confirmStartStream = async (rtmpUrl) => {
    setStreamDialogOpen(false);
    const lkRoom = room.lkRoom();
    if (!lkRoom) return;
    const info = await rec.startRtmpStream(roomName, [rtmpUrl]);
    if (!info) return; // startRtmpStream already surfaced the reason
    // Same covert-broadcast rule as recording: tell the room, and replay the
    // notice to anyone who joins mid-stream.
    await room.broadcastRecording(true, {
      recordingId: info.egress_id,
      mode: "stream",
      startedBy: identity,
      name: displayName,
    });
  };

  const handleStopStream = async () => {
    const streamId = rec.activeStreamEgressId();
    await rec.stopRtmpStream();
    if (room.lkRoom()) {
      await room.broadcastRecording(false, {
        recordingId: streamId,
        mode: "stream",
        startedBy: identity,
        name: displayName,
      });
    }
    setEventNotice(null);
  };

  // Banner truth table: recording and streaming are separate sessions that
  // can run at the same time, and the notice must name what is actually
  // happening — including a stream started by somebody else (data channel)
  // or by another window of this same app (Rust push event).
  const remoteMode = () => room.remoteRecording()?.mode || null;
  const recordingActive = () =>
    rec.isRecording() || (room.remoteRecording() !== null && remoteMode() !== "stream");
  const streamingActive = () =>
    rec.isStreaming() || remoteMode() === "stream" || eventNotice() !== null;
  const bannerActive = () => recordingActive() || streamingActive();
  const bannerMode = () =>
    recordingActive() && streamingActive()
      ? "both"
      : streamingActive()
        ? "stream"
        : "recording";

  const handleStartRecording = () => setRecordDialogOpen(true);

  const confirmStartRecording = async () => {
    setRecordDialogOpen(false);
    const lkRoom = room.lkRoom();
    if (!lkRoom) return;

    const id = await rec.startLocalRecording(lkRoom, roomName);
    if (!id) return; // startLocalRecording already surfaced the reason

    setRecordingFailed(false);
    activeRecordingId = id;
    // Inform the room. useLiveKitRoom replays this to anyone who joins later and
    // raises connectionError if the notice could not be delivered at all.
    await room.broadcastRecording(true, {
      recordingId: id,
      mode: "local",
      startedBy: identity,
      name: displayName,
    });
  };

  const handleStopRecording = () => stopRecordingAndNotify();

  // ---- Render ----
  return (
    <div class="flex flex-col h-full w-full bg-vt-surface text-vt-text select-none overflow-hidden">
      <Show when={preJoin()} fallback={
        <Show when={room.isSharingScreen()} fallback={
        /* ===== In-Meeting View ===== */
        <div class="flex flex-1 overflow-hidden">
          {/* Video Grid + Toolbar. `relative` is what lets the action bar float
              OVER the video instead of sitting in a band below it. */}
          <div class="flex-1 flex flex-col overflow-hidden bg-vt-well relative">
            <header class="px-3 sm:px-4 py-2 sm:py-4 border-b border-vt-border flex justify-between items-center bg-vt-surface/80 shrink-0">
              <h1 class="text-base sm:text-lg font-semibold tracking-wide">{t("meeting.title")}</h1>
              <div class="flex items-center gap-3">
                {/* Webinar attendee, until the organizer lets them speak: the
                    token has canPublish=false, so say what that means instead
                    of leaving a dead microphone button to explain itself. */}
                <Show when={access === "webinar" && !room.canPublishNow()}>
                  <span class="px-2 py-0.5 rounded-full border border-sky-500/40 bg-sky-500/10 text-[11px] text-vt-info-text">
                    {t("meeting.viewOnly")}
                  </span>
                </Show>
                <Show when={rec.isRecording()}>
                  <div class="flex items-center gap-1.5 px-2 py-0.5 bg-red-600/20 rounded-full border border-red-500/30">
                    <div class="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                    <span class="text-xs text-vt-danger font-medium tabular-nums">{rec.formatDuration()}</span>
                  </div>
                </Show>
                <div class="text-xs sm:text-sm text-vt-text-3">#{roomName}</div>
              </div>
              <span class="text-sm text-vt-text-3">{t("meeting.joinedAs")} {displayName}</span>
            </header>

            {/* Recording notice. Shown to every participant — including the one
                who pressed Record and anyone who joins mid-meeting — because a
                recording nobody can see is a covert recording. Deliberately not
                dismissible, so it stays up for as long as the file grows. */}
            <Show when={bannerActive()}>
              <RecordingBanner
                mode={bannerMode()}
                isSelf={rec.isRecording() || rec.isStreaming()}
                startedBy={room.remoteRecording()?.name || eventNotice()?.name}
                duration={bannerMode() === "stream" ? rec.formatStreamDuration : rec.formatDuration}
              />
            </Show>

            {/* Raised hands, always in view: a request to speak that the
                organizer has to open a panel to see is a request that gets
                missed while they are talking. */}
            <RaisedHandsBar
              hands={room.raisedHands()}
              isOrganizer={host.isOrganizer()}
              busy={host.busy}
              onLetSpeak={handleLetThemSpeak}
            />

            <main class="flex-1 overflow-hidden">
              <VideoGrid participants={room.visibleParticipants()} raisedHands={room.raisedHandTileIds()} />
            </main>

            {/* Shared whiteboard: an overlay on the stage, so the meeting keeps
                running behind it (audio, raised hands, the toolbar). */}
            <Show when={board.open()}>
              <Whiteboard
                strokes={board.strokes}
                color={board.color}
                canDraw={board.canDraw}
                onColor={board.setColor}
                onStroke={board.commitStroke}
                onClear={board.clearBoard}
                onClose={() => board.setOpen(false)}
              />
            </Show>

            {/* Action Bar — a floating translucent pill, like the bottom bars of
                the YouTube and WhatsApp mobile apps. The footer is out of flow
                and paints nothing; the visible surface is `.vt-floating-bar` on
                the bar inside `MeetingToolbar`. The bottom padding is the
                safe-area inset, not a magic 4rem: the bar has to be lifted above
                the Android navigation bar / iOS home indicator by hand.
                The bar FLOATS OVER the stage, but the tile grid reserves its
                footprint (`.vt-meeting-stage`'s bottom padding =
                `--vt-bar-lift`) so no video is hidden behind it — the stage's
                dark background is what runs behind the pill. `pnpm
                check:mobile-layout` asserts the last row of tiles ends above the
                bar. */}
            <footer class="absolute inset-x-0 bottom-0 w-full px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:px-4 sm:pb-[calc(1rem+env(safe-area-inset-bottom))] z-10">
              <MeetingToolbar
                isMuted={room.isMuted}
                isCameraOff={room.isCameraOff}
                isSharingScreen={room.isSharingScreen}
                isHandRaised={room.isHandRaised}
                chatOpen={chatOpen}
                peopleOpen={peopleOpen}
                handCount={() => room.raisedHands().length}
                e2eeActive={e2eeActive}
                isRecording={rec.isRecording}
                recordingDuration={rec.formatDuration}
                onToggleMute={room.toggleMute}
                onToggleCamera={room.toggleCamera}
                onToggleScreenShare={room.toggleScreenShare}
                onToggleHand={() => room.toggleHand(identity, displayName)}
                onToggleChat={toggleChat}
                onTogglePeople={togglePeople}
                whiteboardOpen={board.open}
                onToggleWhiteboard={board.toggle}
                canPublish={room.canPublishNow}
                onStartRecording={handleStartRecording}
                onStopRecording={handleStopRecording}
                canStream={() => host.isOrganizer()}
                isStreaming={rec.isStreaming}
                streamDuration={rec.formatStreamDuration}
                onStartStream={handleStartStream}
                onStopStream={handleStopStream}
                onLeave={handleCloseClick}
              />
            </footer>
          </div>

          {/* Chat Sidebar */}
          <Show when={chatOpen()}>
            <ChatPanel
              room={room.lkRoom()}
              onClose={toggleChat}
              displayName={displayName}
              onE2EEStatus={setE2eeActive}
              onBlocked={(list) => room.setBlockedIdentities(list)}
            />
          </Show>

          {/* People Sidebar — roster, raised hands and (organizer only) the host
              controls. Uses `participants`, not `visibleParticipants`: blocking
              somebody hides them from *my* grid, but an organizer who blocked a
              participant still has to be able to remove them. */}
          <Show when={peopleOpen()}>
            <ParticipantsPanel
              onClose={togglePeople}
              isOrganizer={host.isOrganizer()}
              participants={room.participants()}
              roster={host.roster}
              hands={room.raisedHands()}
              selfIdentity={identity}
              isMuted={room.isMuted}
              busy={host.busy}
              error={host.hostError()}
              onMuteAll={handleMuteAll}
              onToggleMute={handleToggleMute}
              onLetSpeak={handleLetThemSpeak}
              onAdmit={handleAdmit}
              onRemove={(id, name) => setRemoveTarget({ identity: id, name })}
            />
          </Show>
        </div>
        }>
          {/* ===== Presenting bar (window is collapsed to a floating pill) ===== */}
          <div class="h-full w-full flex items-center justify-center bg-vt-surface-2">
            <div class="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-vt-surface-3 border border-vt-border-strong shadow-lg">
              <svg class="w-5 h-5 text-vt-success shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
              <span class="text-sm font-medium text-vt-text whitespace-nowrap">{t("meeting.presenting")}</span>
              {/* Raised hands survive the presenter's blind spot. Presenting
                  collapses this window to a 360x72 pill and hides the grid, and
                  screen sharing is exactly when hands go up — so the count stays
                  visible here, with the names in the tooltip. Stopping the share
                  to act on them stays the organizer's decision. */}
              <Show when={room.raisedHands().length > 0}>
                <span
                  title={room.raisedHands().map((hand) => hand.name).join(", ")}
                  class="flex items-center gap-1 px-2 py-1 rounded-lg bg-yellow-500/90 text-black text-xs font-semibold whitespace-nowrap"
                >
                  <span aria-hidden="true">✋</span>
                  {room.raisedHands().length}
                </span>
              </Show>
              <button onClick={room.toggleScreenShare} class="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold whitespace-nowrap">{t("meeting.stopSharing")}</button>
            </div>
          </div>
        </Show>
      }>
        {/* ===== Pre-Join Screen ===== */}
        <PreJoinScreen
          previewVideoEnabled={room.previewVideoEnabled}
          previewAudioEnabled={room.previewAudioEnabled}
          previewStream={room.previewStream}
          devices={media.devices}
          selectedMic={media.selectedMic}
          selectedCam={media.selectedCam}
          alwaysShowPreview={alwaysShowPreview}
          isConnecting={isConnecting}
          identity={identity}
          backgroundsOpen={bg.backgroundsOpen}
          background={bg.background}
          onTogglePreviewAudio={() => room.togglePreviewAudio(media.selectedMic(), media.selectedCam())}
          onTogglePreviewVideo={() => room.togglePreviewVideo(media.selectedMic(), media.selectedCam())}
          onDeviceChange={handleDeviceChange}
          onToggleAlwaysShow={() => setAlwaysShowPreview(!alwaysShowPreview())}
          onJoin={handleJoin}
          onToggleBackgrounds={bg.toggleBackgroundsPanel}
          onSelectBackground={bg.selectBackground}
        />
      </Show>

      {/* Waiting room. A lobby guest holds a token that can neither subscribe
          nor publish, and is hidden from the room, so there is nothing to show
          them until an organizer admits them. This covers the meeting UI for
          that time — and offers the way out, because waiting forever with no
          exit is worse than being refused. */}
      <Show when={!preJoin() && access === "lobby" && !lobbyAdmitted()}>
        <div class="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-4 bg-vt-bg p-6 text-center">
          <div
            class="h-12 w-12 rounded-full border-4 border-sky-500 border-t-transparent animate-spin"
            aria-hidden="true"
          />
          <h2 class="text-lg font-semibold text-vt-text">{t("lobby.waiting")}</h2>
          <p class="max-w-sm text-sm text-vt-text-3">{t("lobby.hint")}</p>
          <button
            onClick={handleCloseClick}
            class="rounded-lg border border-vt-border-strong bg-vt-inset px-4 py-2 text-sm text-vt-text-2 transition hover:bg-vt-inset-3"
          >
            {t("lobby.leave")}
          </button>
        </div>
      </Show>

      {/* Leave Confirmation Dialog */}
      <Show when={showLeaveDialog()}>
        <LeaveConfirmDialog
          onCancel={() => setShowLeaveDialog(false)}
          onConfirm={confirmLeave}
        />
      </Show>

      {/* Recording Consent Dialog — spells out that every participant will be
          notified before the recorder actually starts. */}
      <Show when={streamDialogOpen()}>
        <StreamConfirmDialog
          onCancel={() => setStreamDialogOpen(false)}
          onStart={confirmStartStream}
        />
      </Show>

      <Show when={recordDialogOpen()}>
        <RecordConfirmDialog
          onCancel={() => setRecordDialogOpen(false)}
          onConfirm={confirmStartRecording}
        />
      </Show>

      {/* "The organizer invited you to speak" — the consent step behind a raised
          hand. Accepting is the ONLY thing that opens this microphone: a remote
          unmute that silently switches somebody's mic on would flip the OS
          indicator with no local explanation. */}
      <Show when={room.speakInvitation()}>
        <SpeakInvitationDialog
          by={room.speakInvitation()?.by}
          onAccept={() => room.respondToSpeakInvitation(true)}
          onDecline={() => room.respondToSpeakInvitation(false)}
        />
      </Show>

      {/* Removing somebody ends their meeting and revokes the token they joined
          with, so it is never one click. */}
      <Show when={removeTarget()}>
        <Modal
          title={t("host.removeTitle")}
          confirmText={t("host.remove")}
          onClose={() => setRemoveTarget(null)}
          onConfirm={confirmRemoveParticipant}
        >
          <p class="text-sm text-vt-text-2">
            {t("host.removeMessage", { name: removeTarget()?.name || "" })}
          </p>
          <p class="text-xs text-vt-text-4 mt-3">{t("host.removeHint")}</p>
        </Modal>
      </Show>

      {/* Told you were muted. Auto-dismisses: it is information, not a decision,
          and the toolbar already shows the muted state. */}
      <Show when={!preJoin() && room.mutedByOrganizer()}>
        <div class="fixed bottom-32 left-1/2 -translate-x-1/2 z-[65] w-[92%] max-w-sm">
          <div class="flex items-start gap-2 bg-vt-surface-2 text-vt-text-2 text-xs sm:text-sm px-4 py-2.5 rounded-lg shadow-xl border border-vt-border-strong">
            <span class="shrink-0 leading-5" aria-hidden="true">🔇</span>
            <div class="flex-1 leading-5">
              {room.mutedByOrganizer()?.all
                ? t("host.mutedAllNotice", { name: room.mutedByOrganizer()?.by || t("host.theOrganizer") })
                : t("host.mutedNotice", { name: room.mutedByOrganizer()?.by || t("host.theOrganizer") })}
            </div>
            <button
              onClick={room.dismissMutedNotice}
              class="shrink-0 text-vt-text-3 hover:text-vt-text text-base leading-none px-1"
            >
              ✕
            </button>
          </div>
        </div>
      </Show>

      {/* Permission / Connection Error Banner */}
      <Show when={permissionError() || room.connectionError() || media.deviceError()}>
        <div class="fixed top-3 left-1/2 -translate-x-1/2 z-[60] w-[92%] max-w-2xl bg-vt-danger-bg text-vt-danger-text text-xs sm:text-sm px-4 py-2.5 rounded-lg shadow-xl border border-red-700/60 flex items-start gap-2">
          <span class="shrink-0 leading-5">⚠️</span>
          <div class="flex-1 leading-5">
            {room.connectionError() || permissionError() || media.deviceError()}
          </div>
          <button
            onClick={() => {
              setPermissionError("");
              room.clearConnectionError();
            }}
            class="shrink-0 text-vt-danger-text hover:text-vt-text text-base leading-none px-1"
          >
            ✕
          </button>
        </div>
      </Show>

      {/* Autoplay-blocked prompt: WKWebView/Safari refuse to play remote audio
          until the page has seen a user gesture — clicking this retries it. */}
      <Show when={!preJoin() && room.audioBlocked()}>
        <div class="fixed bottom-24 left-1/2 -translate-x-1/2 z-[70] w-[92%] max-w-sm">
          <button
            type="button"
            onClick={() => room.resumeAudio()}
            class="w-full flex items-center justify-center gap-2 bg-amber-600/95 hover:bg-amber-500 text-vt-text text-xs sm:text-sm font-medium px-4 py-2.5 rounded-lg shadow-xl border border-amber-400/60"
          >
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072M18.364 5.636a9 9 0 010 12.728M9 15H5a1 1 0 01-1-1v-4a1 1 0 011-1h4l4-4v14l-4-4z" />
            </svg>
            <span>{t("meeting.audioBlocked")}</span>
            <span class="underline">{t("meeting.enableAudio")}</span>
          </button>
        </div>
      </Show>

      {/* Recording Error Toast */}
      <Show when={rec.recordingError() || recordingFailed()}>
        <div class="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-vt-danger-bg text-vt-danger-text text-sm px-4 py-2 rounded-lg shadow-lg border border-red-700/50 max-w-sm">
          <div class="flex items-start gap-2">
            <svg class="w-4 h-4 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span class="leading-5">
              {/* The technical reason wins when we have one; otherwise say plainly
                  that the recording was not preserved. */}
              {rec.recordingError() || t("recording.notPreserved")}
            </span>
          </div>
        </div>
      </Show>
      {/* Recording Saved Confirmation — positive proof the file was preserved,
          with the absolute path so the user can actually find it. The default
          folder is under ~/Library/Application Support on macOS, which nobody
          browses to, so the toast is actionable rather than informational. */}
      <Show when={recordingSaved()}>
        <div class="fixed bottom-32 left-1/2 -translate-x-1/2 z-50 bg-vt-surface-2 text-vt-text-2 text-xs px-4 py-2.5 rounded-lg shadow-lg border border-emerald-600/40 max-w-md">
          <div class="flex items-start gap-2">
            <svg class="w-4 h-4 shrink-0 mt-0.5 text-vt-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
            </svg>
            <div class="min-w-0">
              <span class="leading-5 break-all">
                {t("recording.saved")}{" "}
                <span class="text-vt-success-text">{recordingSaved()}</span>
              </span>
              <button
                onClick={() =>
                  revealItemInDir(recordingSaved()).catch((err) =>
                    console.error("Failed to reveal recording:", err)
                  )
                }
                class="mt-1.5 block text-[11px] font-medium text-vt-success-text hover:text-emerald-200 underline underline-offset-2 transition"
              >
                {t("recording.showInFolder")}
              </button>
            </div>
          </div>
        </div>
      </Show>
    </div>
  );
}

// Solid lazy() (App.jsx) resolves the module DEFAULT export; the named one
// alone rendered the meeting window as a black rectangle.
export default MeetingView;
