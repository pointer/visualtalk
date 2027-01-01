import { createSignal } from 'solid-js';
import { useI18n } from '../i18n/I18nProvider';

/**
 * Confirmation + destination input before an RTMP stream starts.
 *
 * A stream is a broadcast, so the same covert-capture rule as recording
 * applies: the dialog states the notice every participant will see, and the
 * destination URL is typed here, at the moment of the decision, not buried in
 * a settings screen.
 */
export function StreamConfirmDialog(props) {
    const { t } = useI18n();
    const [url, setUrl] = createSignal("");
    const valid = () => /^rtmps?:\/\/\S+$/i.test(url().trim());

    const points = [
        t("streamConfirm.pointNotify"),
        t("streamConfirm.pointLateJoiners"),
        t("streamConfirm.pointDestination"),
    ];

    return (
        <div class="fixed inset-0 bg-black/70 flex items-center justify-center z-50 backdrop-blur-sm">
            <div class="bg-vt-inset rounded-2xl shadow-2xl p-6 max-w-md w-full border border-vt-border-strong">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 shrink-0 rounded-full bg-red-600/20 border border-red-500/40 flex items-center justify-center">
                        <svg class="w-5 h-5 text-vt-danger" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.9 8.9a4.5 4.5 0 000 6.2M5.6 5.6a9 9 0 000 12.8M15.1 8.9a4.5 4.5 0 010 6.2M18.4 5.6a9 9 0 010 12.8M12 12h.01" />
                        </svg>
                    </div>
                    <h3 class="text-lg font-semibold text-vt-text">{t("streamConfirm.title")}</h3>
                </div>

                <p class="text-sm text-vt-text-2 mt-4">{t("streamConfirm.message")}</p>

                <ul class="mt-3 space-y-2">
                    {points.map((point) => (
                        <li class="flex items-start gap-2 text-xs text-vt-text-3 leading-5">
                            <span class="mt-1.5 w-1.5 h-1.5 shrink-0 rounded-full bg-red-500/70" />
                            <span>{point}</span>
                        </li>
                    ))}
                </ul>

                <label for="stream-rtmp-url" class="block mt-4 text-xs font-medium text-vt-text-2">
                    {t("streamConfirm.urlLabel")}
                </label>
                <input
                    id="stream-rtmp-url"
                    type="text"
                    value={url()}
                    onInput={(event) => setUrl(event.currentTarget.value)}
                    placeholder={t("streamConfirm.urlPlaceholder")}
                    class="mt-1 w-full rounded-xl border border-vt-border-strong bg-vt-surface-2 px-3 py-2 font-mono text-sm text-vt-text placeholder-vt-text-4 focus:border-red-500 focus:outline-none"
                />

                <div class="flex justify-end space-x-3 mt-6">
                    <button
                        onClick={props.onCancel}
                        class="px-4 py-2 bg-vt-inset-3 hover:bg-vt-inset-4 rounded-xl text-sm text-vt-text transition"
                    >
                        {t("common.cancel")}
                    </button>
                    <button
                        onClick={() => props.onStart(url().trim())}
                        disabled={!valid()}
                        class="px-4 py-2 bg-red-500/90 hover:bg-red-600 rounded-xl text-sm font-medium text-vt-text transition disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {t("streamConfirm.start")}
                    </button>
                </div>
            </div>
        </div>
    );
}
