import { useI18n } from "../i18n/I18nProvider";

/**
 * First-run screen — the one thing a fresh install has to say.
 *
 * A closed-test tester could not tell what the app was for ("rough and
 * unfinished", docs/feature-gap-mirotalk-lk.md): VisualTalk ships no server and
 * no account, so until someone says so the window looks like a call app that
 * cannot call. Three doors, no terminal knowledge assumed: open an invitation,
 * set up a server, or skip. Shown once — `onboarding_dismissed` lives on
 * `AppData` and is only written by `dismiss_onboarding`.
 */
export function FirstRunScreen(props) {
  const { t } = useI18n();
  return (
    <div class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="firstrun-title"
        class="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-vt-border-soft bg-vt-surface-2 p-6 shadow-2xl"
      >
        <h2 id="firstrun-title" class="text-xl font-semibold text-vt-text">
          {t("onboarding.title")}
        </h2>
        <p class="text-sm leading-relaxed text-vt-text-3">{t("onboarding.body")}</p>

        <div class="flex flex-col gap-2 pt-1">
          <button
            type="button"
            onClick={props.onJoin}
            class="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-blue-500"
          >
            {t("onboarding.join")}
          </button>
          <button
            type="button"
            onClick={props.onServer}
            class="rounded-lg border border-vt-border-strong px-4 py-2.5 text-sm font-medium text-vt-text transition hover:bg-vt-inset-hover"
          >
            {t("onboarding.server")}
          </button>
          <button
            type="button"
            onClick={props.onDismiss}
            class="self-center px-2 py-1 text-xs text-vt-text-3 transition hover:text-vt-text"
          >
            {t("onboarding.skip")}
          </button>
        </div>
      </div>
    </div>
  );
}
