import { createEffect, createSignal, onMount, Show } from "solid-js";
import { SettingsPanel } from "./components/SettingsPanel";
import { NotesTab } from "./components/NotesTab";
import { HomeTab } from "./components/HomeTab";
import { MeetingsTab } from "./components/MeetingsTab";
import { FirstRunScreen } from "./components/FirstRunScreen";
import { useI18n } from "./i18n/I18nProvider";
import { pendingInviteLink } from "./lib/deepLink";
import { requestJoinDialog } from "./lib/joinIntent";
import { invoke } from "./lib/ipc";

/**
 * Main-window shell: sidebar + bottom tab bar and tab routing only.
 * Every feature lives in its own component (HomeTab, MeetingsTab, NotesTab,
 * SettingsPanel) and owns its own backend state / event subscriptions.
 */
export function MainWindow(props) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = createSignal("home");

  // An invite link clicked in another app is handled by the Join dialog, which
  // lives on the Home tab — so bring the guest there first.
  createEffect(() => {
    if (pendingInviteLink()) setActiveTab("home");
  });

  // First-run screen (see FirstRunScreen.jsx): shown until dismissed, once.
  // `onboarding_dismissed` lives on AppData in Rust so a Settings save cannot
  // reset it; a failed read just leaves the screen hidden rather than blocking
  // the window.
  const [showFirstRun, setShowFirstRun] = createSignal(false);

  onMount(async () => {
    try {
      if (!(await invoke("get_onboarding_dismissed"))) setShowFirstRun(true);
    } catch (err) {
      console.error("Failed to read onboarding state:", err);
    }
  });

  const dismissFirstRun = async () => {
    setShowFirstRun(false);
    try {
      await invoke("dismiss_onboarding");
    } catch (err) {
      console.error("Failed to save onboarding state:", err);
    }
  };

  return (
    <div class="flex h-full bg-vt-bg text-vt-text select-none overflow-hidden">
      {/* Sidebar */}
      <aside class="hidden md:flex w-16 bg-vt-surface-2 flex-col items-center justify-between py-5 border-r border-vt-border-soft/40 shrink-0">
        <div class="flex flex-col items-center space-y-5">
          <button
            onClick={() => setActiveTab("home")}
            class={`flex items-center justify-center w-14 h-14 rounded-xl transition focus:outline-none border ${activeTab() === "home"
              ? "border-blue-500 bg-blue-600/20 text-vt-accent"
              : "border-transparent text-vt-text-3 hover:text-vt-text hover:bg-vt-inset"
              }`}
          >
            <svg
              class="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 00-1-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
              />
            </svg>
          </button>

          <button
            onClick={() => setActiveTab("meetings")}
            class={`flex flex-col items-center justify-center w-14 h-14 rounded-xl transition group focus:outline-none border ${activeTab() === "meetings"
              ? "text-vt-accent"
              : "text-vt-text-3 hover:text-vt-text"
              }`}
          >
            <div
              class={`p-1.5 rounded-xl mb-0.5 transition ${activeTab() === "meetings"
                ? "bg-blue-600/20 text-vt-accent"
                : "text-vt-text-3 group-hover:bg-vt-inset"
                }`}
            >
              <svg
                class="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
            </div>
            <span class="text-[9px] font-medium">{t("sidebar.meetings")}</span>
          </button>
        </div>

        <div class="flex flex-col items-center">
          <button
            onClick={() => setActiveTab("settings")}
            class={`p-2 rounded-xl transition focus:outline-none ${activeTab() === "settings"
              ? "bg-blue-600/20 text-vt-accent"
              : "text-vt-text-3 hover:text-vt-text hover:bg-vt-inset"
              }`}
          >
            <svg
              class="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
              />
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main class="flex-1 flex flex-col overflow-y-auto bg-vt-bg pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-0">
        <Show
          when={activeTab() === "settings"}
          fallback={
            <Show
              when={activeTab() === "notes"}
              fallback={
                <Show
                  when={activeTab() === "meetings"}
                  fallback={
                    <HomeTab onJoinMeeting={props.onJoinMeeting} onNavigate={setActiveTab} />
                  }
                >
                  <MeetingsTab onJoinMeeting={props.onJoinMeeting} />
                </Show>
              }
            >
              <NotesTab onSaveComplete={() => setActiveTab("home")} />
            </Show>
          }
        >
          <SettingsPanel />
        </Show>
      </main>

      {/* ===== BOTTOM TAB BAR (mobile) — floating translucent pill =====
          Inset from the screen edges so the tab content stays visible behind it,
          the way the YouTube / WhatsApp mobile bars do. The wrapper keeps the
          safe-area inset and stays `pointer-events-none` so taps that land in
          the margins still reach the content underneath; only the pill itself
          takes input. `.vt-floating-bar` (App.css) paints the blurred surface. */}
      <div class="tabbar md:hidden fixed inset-x-0 bottom-0 z-50 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pointer-events-none">
        <div class="vt-floating-bar pointer-events-auto mx-auto max-w-sm flex justify-around items-center gap-1 rounded-full p-1.5">
          <button
            onClick={() => setActiveTab("home")}
            class={`flex flex-1 flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-full transition ${activeTab() === "home"
              ? "bg-blue-500/20 text-vt-accent"
              : "text-vt-text-3"
              }`}
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 00-1-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
            <span class="tlabel text-[10px] font-medium leading-none">{t("sidebar.home")}</span>
          </button>
          <button
            onClick={() => setActiveTab("meetings")}
            class={`flex flex-1 flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-full transition ${activeTab() === "meetings"
              ? "bg-blue-500/20 text-vt-accent"
              : "text-vt-text-3"
              }`}
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
            <span class="tlabel text-[10px] font-medium leading-none">{t("sidebar.meetings")}</span>
          </button>
          <button
            onClick={() => setActiveTab("settings")}
            class={`flex flex-1 flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-full transition ${activeTab() === "settings"
              ? "bg-blue-500/20 text-vt-accent"
              : "text-vt-text-3"
              }`}
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /></svg>
            <span class="tlabel text-[10px] font-medium leading-none">{t("sidebar.settings")}</span>
          </button>
        </div>
      </div>

      <Show when={showFirstRun()}>
        <FirstRunScreen
          onJoin={() => {
            dismissFirstRun();
            setActiveTab("home");
            requestJoinDialog();
          }}
          onServer={() => {
            dismissFirstRun();
            setActiveTab("settings");
          }}
          onDismiss={dismissFirstRun}
        />
      </Show>
    </div>
  );
}
