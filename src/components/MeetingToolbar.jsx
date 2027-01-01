import { Show } from "solid-js";
import { useI18n } from "../i18n/I18nProvider";
import { IS_MOBILE, SUPPORTS_SCREEN_SHARE } from "../lib/platform";
import { IS_PRO_EDITION } from "../lib/edition";

/**
 * Meeting action toolbar: Mute, Camera, Screen Share, Raise Hand, Chat, People,
 * Record, Stream, Leave. All state props are SolidJS signal accessors.
 *
 * Screen Share is desktop-only (see lib/platform.js), Record/Stream are Pro
 * only (ADR 0002/0008) and Stream additionally needs the organizer role — so
 * the number of cells on screen ranges from 6 (Community, mobile) to 9.
 */
// Tailwind's scanner only sees whole class names in the source, hence a lookup
// table of literals instead of an interpolated `grid-cols-${count}`. The cell
// count MUST follow the rendered buttons: a fixed 8/9-column grid squeezed the
// Community mobile toolbar into the first 6 of 8 columns, truncating every
// label ("Mus…", "Participa…") and leaving a dead quarter on the right.
const GRID_COLS = {
  6: "grid-cols-6",
  7: "grid-cols-7",
  8: "grid-cols-8",
  9: "grid-cols-9",
  10: "grid-cols-10",
};
// mute, camera, raise hand, chat, people, whiteboard, leave
const ALWAYS_VISIBLE = 7;

// Keyboard hints carried by the buttons' tooltips (they used to be listed in
// Settings → About): Mute, Camera, Share, Leave. macOS uses Cmd, other desktop
// platforms Ctrl. Touch devices have no keyboard, so they get no hint.
const SHORTCUT_MODIFIER = IS_MOBILE
  ? null
  : /Mac|iPhone|iPad|iPod/.test(navigator.userAgent)
    ? "Cmd"
    : "Ctrl";
const withShortcut = (label, key) =>
  SHORTCUT_MODIFIER ? `${label} (${SHORTCUT_MODIFIER}+${key})` : label;

export function MeetingToolbar(props) {
  const { t } = useI18n();
  // A webinar attendee's token cannot publish: mute/camera/screen-share stay
  // visible (the toolbar must not reshuffle mid-meeting if the organizer later
  // grants the right) but do nothing until it does.
  const canPublish = () => (props.canPublish ? props.canPublish() : true);
  const buttonCount = () =>
    ALWAYS_VISIBLE +
    (SUPPORTS_SCREEN_SHARE ? 1 : 0) +
    (IS_PRO_EDITION ? 1 : 0) +
    (IS_PRO_EDITION && props.canStream?.() ? 1 : 0);
  const gridCols = () => GRID_COLS[buttonCount()] || GRID_COLS[10];
  return (
    /* The bar IS the pill: `.vt-floating-bar` (App.css) paints the translucent,
       blurred surface (theme-aware since 2027-01-01 — light pill on a light
       system), and the utilities here give it its inset, rounded shape. The
       opaque full-bleed band it used to sit on is gone, so on a phone it reads
       like the bottom bar of YouTube / WhatsApp. */
    <div class={`vt-floating-bar max-w-lg mx-auto grid ${gridCols()} gap-x-0.5 justify-items-center items-start rounded-[28px] px-1 py-2 leading-tight sm:px-3 sm:py-2.5`}>

      {/* 1. Mute */}
      <button
        onClick={() => canPublish() && props.onToggleMute()}
        title={withShortcut(props.isMuted() ? t("toolbar.unmute") : t("toolbar.mute"), "M")}
        class="flex flex-col items-center w-full !bg-transparent group border-none outline-none shadow-none p-0 select-none"
      >
        <div class={`w-10 h-10 sm:w-12 sm:h-12 rounded-[14px] sm:rounded-[18px] flex items-center justify-center mb-1 shadow-md transition-all duration-200 active:scale-95 ${
          props.isMuted()
            ? "bg-red-500 text-white"
            : "bg-vt-chip text-vt-text group-hover:bg-vt-chip-hover"
        }`}>
          {props.isMuted() ? (
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
            </svg>
          ) : (
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          )}
        </div>
        <span class={`text-[9px] sm:text-[10px] font-medium tracking-wide truncate w-full text-center ${
          props.isMuted() ? "text-vt-danger" : "text-vt-text-3"
        }`}>
          {props.isMuted() ? t("toolbar.unmute") : t("toolbar.mute")}
        </span>
      </button>

      {/* 2. Camera */}
      <button
        onClick={() => canPublish() && props.onToggleCamera()}
        title={withShortcut(props.isCameraOff() ? t("toolbar.startVideo") : t("toolbar.stopVideo"), "V")}
        class="flex flex-col items-center w-full !bg-transparent group border-none outline-none shadow-none p-0 select-none"
      >
        <div class={`w-10 h-10 sm:w-12 sm:h-12 rounded-[14px] sm:rounded-[18px] flex items-center justify-center mb-1 shadow-md transition-all duration-200 active:scale-95 ${
          props.isCameraOff()
            ? "bg-red-500 text-white"
            : "bg-vt-chip text-vt-text group-hover:bg-vt-chip-hover"
        }`}>
          {props.isCameraOff() ? (
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
            </svg>
          ) : (
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          )}
        </div>
        <span class={`text-[9px] sm:text-[10px] font-medium tracking-wide truncate w-full text-center ${
          props.isCameraOff() ? "text-vt-danger" : "text-vt-text-3"
        }`}>
          {props.isCameraOff() ? t("toolbar.startVideo") : t("toolbar.stopVideo")}
        </span>
      </button>

      {/* 3. Screen Share — desktop only, hidden on mobile webviews */}
      <Show when={SUPPORTS_SCREEN_SHARE}>
        <button
          onClick={() => canPublish() && props.onToggleScreenShare()}
          title={withShortcut(props.isSharingScreen() ? t("toolbar.stopShare") : t("toolbar.share"), "S")}
          class="flex flex-col items-center w-full !bg-transparent group border-none outline-none shadow-none p-0 select-none"
        >
          <div class={`w-10 h-10 sm:w-12 sm:h-12 rounded-[14px] sm:rounded-[18px] flex items-center justify-center mb-1 shadow-md transition-all duration-200 active:scale-95 ${
            props.isSharingScreen()
              ? "bg-green-600 text-white"
              : "bg-vt-chip text-vt-text group-hover:bg-vt-chip-hover"
          }`}>
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <span class={`text-[9px] sm:text-[10px] font-medium tracking-wide truncate w-full text-center ${
            props.isSharingScreen() ? "text-vt-success" : "text-vt-text-3"
          }`}>
            {props.isSharingScreen() ? t("toolbar.stopShare") : t("toolbar.share")}
          </span>
        </button>
      </Show>

      {/* 4. Raise Hand */}
      <button
        onClick={props.onToggleHand}
        title={props.isHandRaised() ? t("toolbar.lowerHand") : t("toolbar.raiseHand")}
        class="flex flex-col items-center w-full !bg-transparent group border-none outline-none shadow-none p-0 select-none"
      >
        <div class={`w-10 h-10 sm:w-12 sm:h-12 rounded-[14px] sm:rounded-[18px] flex items-center justify-center mb-1 shadow-md transition-all duration-200 active:scale-95 ${
          props.isHandRaised()
            ? "bg-yellow-500 text-white"
            : "bg-vt-chip text-vt-text group-hover:bg-vt-chip-hover"
        }`}>
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 11.5V14m0-2.5v-6a1.5 1.5 0 113 0m-3 6a1.5 1.5 0 00-3 0v2a7.5 7.5 0 0015 0v-5a1.5 1.5 0 00-3 0m-6-3V11m0-5.5v-1a1.5 1.5 0 013 0v1m0 0V11m0-5.5a1.5 1.5 0 013 0v3m0 0V11" />
          </svg>
        </div>
        <span class={`text-[9px] sm:text-[10px] font-medium tracking-wide truncate w-full text-center ${
          props.isHandRaised() ? "text-vt-warn" : "text-vt-text-3"
        }`}>
          {props.isHandRaised() ? t("toolbar.lowerHand") : t("toolbar.raiseHand")}
        </span>
      </button>

      {/* 5. Chat */}
      <button
        onClick={props.onToggleChat}
        title={t("toolbar.chat")}
        class="flex flex-col items-center w-full !bg-transparent group border-none outline-none shadow-none p-0 relative select-none"
      >
        <div class={`w-10 h-10 sm:w-12 sm:h-12 rounded-[14px] sm:rounded-[18px] flex items-center justify-center mb-1 shadow-md transition-all duration-200 active:scale-95 ${
          props.chatOpen()
            ? "bg-blue-600 text-white"
            : "bg-vt-chip text-vt-text group-hover:bg-vt-chip-hover"
        }`}>
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          {/* E2EE lock badge */}
          <Show when={props.e2eeActive?.()}>
            <div class="absolute -top-0.5 -right-0.5 w-4 h-4 bg-emerald-500 rounded-full flex items-center justify-center shadow-sm">
              <svg class="w-2.5 h-2.5 text-vt-text" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
          </Show>
        </div>
        <span class="text-[9px] sm:text-[10px] font-medium tracking-wide text-vt-text-3 text-center truncate w-full">
          {t("toolbar.chat")}
        </span>
      </button>

      {/* 6. People — roster + raised hands + host controls.
          The badge is the whole point of putting it here: a raised hand is a
          request to speak, and the organizer has to see it without opening
          anything. Shown to guests too (read-only roster). */}
      <button
        onClick={props.onTogglePeople}
        title={t("toolbar.people")}
        class="flex flex-col items-center w-full !bg-transparent group border-none outline-none shadow-none p-0 relative select-none"
      >
        <div class={`w-10 h-10 sm:w-12 sm:h-12 rounded-[14px] sm:rounded-[18px] flex items-center justify-center mb-1 shadow-md transition-all duration-200 active:scale-95 ${
          props.peopleOpen()
            ? "bg-blue-600 text-white"
            : "bg-vt-chip text-vt-text group-hover:bg-vt-chip-hover"
        }`}>
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 10-4-4 4 4 0 004 4zm6-4a3 3 0 11-3-3" />
          </svg>
          {/* Raised-hand count */}
          <Show when={props.handCount?.() > 0}>
            <div class="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 bg-yellow-500 rounded-full flex items-center justify-center shadow-sm">
              <span class="text-[9px] font-bold text-black tabular-nums leading-none">
                {props.handCount()}
              </span>
            </div>
          </Show>
        </div>
        <span class={`text-[9px] sm:text-[10px] font-medium tracking-wide text-center truncate w-full ${
          props.handCount?.() > 0 ? "text-vt-warn" : "text-vt-text-3"
        }`}>
          {t("toolbar.people")}
        </span>
      </button>

      {/* 7. Whiteboard — shared canvas over the stage, no backend: strokes are
          data-channel messages (`vt-whiteboard`). Open to everybody in the
          room, paid or not (like chat and raised hands). */}
      <button
        onClick={props.onToggleWhiteboard}
        title={t("toolbar.whiteboard")}
        class="flex flex-col items-center w-full !bg-transparent group border-none outline-none shadow-none p-0 relative select-none"
      >
        <div class={`w-10 h-10 sm:w-12 sm:h-12 rounded-[14px] sm:rounded-[18px] flex items-center justify-center mb-1 shadow-md transition-all duration-200 active:scale-95 ${
          props.whiteboardOpen?.()
            ? "bg-blue-600 text-white"
            : "bg-vt-chip text-vt-text group-hover:bg-vt-chip-hover"
        }`}>
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.5L14.732 5.5z" />
          </svg>
        </div>
        <span class="text-[9px] sm:text-[10px] font-medium tracking-wide text-vt-text-3 text-center truncate w-full">
          {t("toolbar.whiteboard")}
        </span>
      </button>

      {/* 8. Record — Pro only (ADR 0008) */}
      <Show when={IS_PRO_EDITION}>
        <button
          // SolidJS binds event handlers once at render — a bare
          // `props.isRecording() ? onStop : onStart` ternary would freeze the
          // click behaviour to whatever the state was when the toolbar first
          // rendered (not recording → always re-open the start dialog). Read
          // the signal inside a closure so the choice is made at click time.
          onClick={() =>
            props.isRecording() ? props.onStopRecording() : props.onStartRecording()
          }
          title={t("toolbar.record")}
          class="flex flex-col items-center w-full !bg-transparent group border-none outline-none shadow-none p-0 relative select-none"
        >
          <div class={`w-10 h-10 sm:w-12 sm:h-12 rounded-[14px] sm:rounded-[18px] flex items-center justify-center mb-1 shadow-md transition-all duration-200 active:scale-95 ${
            props.isRecording()
              ? "bg-red-600 text-white animate-pulse"
              : "bg-vt-chip text-vt-text group-hover:bg-vt-chip-hover"
          }`}>
            {props.isRecording() ? (
              /* Stop icon (square) */
              <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <rect x="6" y="6" width="12" height="12" rx="1" />
              </svg>
            ) : (
              /* Record icon (circle) */
              <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="6" />
              </svg>
            )}
          </div>
          <Show when={props.isRecording()} fallback={
            <span class="text-[9px] sm:text-[10px] font-medium tracking-wide text-vt-text-3 text-center truncate w-full">
              {t("toolbar.record")}
            </span>
          }>
            <span class="text-[9px] sm:text-[10px] font-medium tracking-wide text-vt-danger text-center truncate w-full tabular-nums">
              {props.recordingDuration?.() || "00:00"}
            </span>
          </Show>
        </button>
      </Show>

      {/* 8. Stream — Pro organizer only (ADR 0002): RTMP broadcast of the
          room through LiveKit Egress. Guests and Community builds never see
          the button; the banner still reaches every participant. */}
      <Show when={IS_PRO_EDITION && props.canStream?.()}>
        <button
          onClick={() => (props.isStreaming() ? props.onStopStream() : props.onStartStream())}
          title={t("toolbar.stream")}
          class="flex flex-col items-center w-full !bg-transparent group border-none outline-none shadow-none p-0 relative select-none"
        >
          <div class={`w-10 h-10 sm:w-12 sm:h-12 rounded-[14px] sm:rounded-[18px] flex items-center justify-center mb-1 shadow-md transition-all duration-200 active:scale-95 ${
            props.isStreaming()
              ? "bg-red-600 text-white animate-pulse"
              : "bg-vt-chip text-vt-text group-hover:bg-vt-chip-hover"
          }`}>
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.9 8.9a4.5 4.5 0 000 6.2M5.6 5.6a9 9 0 000 12.8M15.1 8.9a4.5 4.5 0 010 6.2M18.4 5.6a9 9 0 010 12.8M12 12h.01" />
            </svg>
          </div>
          <Show when={props.isStreaming()} fallback={
            <span class="text-[9px] sm:text-[10px] font-medium tracking-wide text-vt-text-3 text-center truncate w-full">
              {t("toolbar.stream")}
            </span>
          }>
            <span class="text-[9px] sm:text-[10px] font-medium tracking-wide text-vt-danger text-center truncate w-full tabular-nums">
              {props.streamDuration?.() || "00:00"}
            </span>
          </Show>
        </button>
      </Show>

      {/* 9. Leave */}
      <button
        onClick={props.onLeave}
        title={withShortcut(t("toolbar.leave"), "E")}
        class="flex flex-col items-center w-full !bg-transparent group border-none outline-none shadow-none p-0 select-none"
      >
        <div class="w-10 h-10 sm:w-12 sm:h-12 rounded-[14px] sm:rounded-[18px] bg-red-600 hover:bg-red-700 text-white flex items-center justify-center mb-1 shadow-md transition-all duration-200 active:scale-95">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
        </div>
        <span class="text-[9px] sm:text-[10px] font-medium tracking-wide text-vt-danger text-center truncate w-full">
          {t("toolbar.leave")}
        </span>
      </button>

    </div>
  );
}
