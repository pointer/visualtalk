import { onCleanup, onMount } from "solid-js";
import { useI18n } from "../i18n/I18nProvider";

export function Modal(props) {
  const { t } = useI18n();

  // Escape is the standard way out of a modal everywhere in the app.
  const onKey = (event) => {
    if (event.key === "Escape") props.onClose?.();
  };
  onMount(() => document.addEventListener("keydown", onKey));
  onCleanup(() => document.removeEventListener("keydown", onKey));

  return (
    <div class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div class="bg-vt-surface-2 w-full max-w-md rounded-2xl border border-vt-border-soft shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
        <div class="px-6 py-4 border-b border-vt-border-soft flex items-center justify-between">
          <h3 class="text-lg font-semibold text-vt-text">{props.title}</h3>
          <button
            onClick={props.onClose}
            class="text-vt-text-3 hover:text-vt-text transition"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div class="p-6">
          {props.children}
        </div>
        <div class="px-6 py-4 bg-vt-surface-2 border-t border-vt-border-soft flex justify-end space-x-3">
          <button
            onClick={props.onClose}
            class="px-4 py-2 text-sm font-medium text-vt-text-3 hover:text-vt-text transition"
          >
            {t("common.cancel")}
          </button>
          <button
            onClick={props.onConfirm}
            class="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition shadow-md"
          >
            {props.confirmText || t("common.confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
