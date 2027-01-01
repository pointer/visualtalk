import { useI18n } from "../i18n/I18nProvider";

/**
 * Leave confirmation dialog.
 * Displays a modal asking the user to confirm leaving the meeting.
 */
export function LeaveConfirmDialog(props) {
  const { t } = useI18n();

  return (
    <div class="fixed inset-0 bg-black/70 flex items-center justify-center z-50 backdrop-blur-sm">
      <div class="bg-vt-inset rounded-2xl shadow-2xl p-6 max-w-sm w-full border border-vt-border-strong">
        <h3 class="text-lg font-semibold text-vt-text">{t("leaveConfirm.title")}</h3>
        <p class="text-sm text-vt-text-3 mt-2">
          {t("leaveConfirm.message")}
        </p>
        <div class="flex justify-end space-x-3 mt-6">
          <button
            onClick={props.onCancel}
            class="px-4 py-2 bg-vt-inset-3 hover:bg-vt-inset-4 rounded-xl text-sm text-vt-text transition"
          >
            {t("common.cancel")}
          </button>
          <button
            onClick={props.onConfirm}
            class="px-4 py-2 bg-red-500/90 hover:bg-red-600 rounded-xl text-sm text-vt-text transition"
          >
            {t("leaveConfirm.leave")}
          </button>
        </div>
      </div>
    </div>
  );
}
