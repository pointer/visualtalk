import { useI18n } from "../i18n/I18nProvider";

/**
 * "The organizer invited you to speak" — the consent prompt behind a raised hand.
 *
 * This dialog is the reason a remote unmute can never be silent. An organizer
 * opening somebody's microphone without a tap on their side would flip the OS
 * microphone indicator on with no local explanation, so the invitation is an
 * *offer*: the participant accepts and their own client calls
 * `setMicrophoneEnabled(true)`, or declines and nothing changes.
 *
 * It also covers the case the server API cannot: a participant who joined with
 * the microphone off never published an audio track, so there is no track SID for
 * `MutePublishedTrack` to act on — the data-channel invitation is the only way to
 * reach them.
 *
 * @param {string}   [props.by]     display name of the organizer who invited us
 * @param {Function} props.onAccept
 * @param {Function} props.onDecline
 */
export function SpeakInvitationDialog(props) {
  const { t } = useI18n();

  return (
    <div class="fixed inset-0 bg-black/70 flex items-center justify-center z-[80] backdrop-blur-sm p-4">
      <div
        role="alertdialog"
        aria-live="assertive"
        class="bg-vt-inset rounded-2xl shadow-2xl p-6 max-w-sm w-full border border-vt-border-strong"
      >
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 shrink-0 rounded-full bg-yellow-600/20 border border-yellow-500/40 flex items-center justify-center text-lg">
            ✋
          </div>
          <h3 class="text-lg font-semibold text-vt-text">{t("host.speakInviteTitle")}</h3>
        </div>

        <p class="text-sm text-vt-text-2 mt-4">
          {props.by
            ? t("host.speakInviteMessageNamed", { name: props.by })
            : t("host.speakInviteMessage")}
        </p>
        <p class="text-xs text-vt-text-4 mt-2">{t("host.speakInviteHint")}</p>

        <div class="flex justify-end space-x-3 mt-6">
          <button
            onClick={props.onDecline}
            class="px-4 py-2 bg-vt-inset-3 hover:bg-vt-inset-4 rounded-xl text-sm text-vt-text transition"
          >
            {t("host.speakInviteDecline")}
          </button>
          <button
            onClick={props.onAccept}
            class="px-4 py-2 bg-yellow-600 hover:bg-yellow-500 rounded-xl text-sm font-medium text-white transition"
          >
            {t("host.speakInviteAccept")}
          </button>
        </div>
      </div>
    </div>
  );
}
