import { createSignal, onMount, onCleanup, For, Show } from 'solid-js';
import { invoke } from '../lib/ipc';
import { useI18n } from '../i18n/I18nProvider';
import { getVersion } from "@tauri-apps/api/app";
import { openUrl } from "@tauri-apps/plugin-opener";
import { requestMediaPermissions } from "./Permissions";
import { LicenseScreen } from "./LicenseScreen";
import { IS_PRO_EDITION } from "../lib/edition";
import { AiSection } from "./settings/AiSection";
import { RecordingsSection } from "./settings/RecordingsSection";
import { MessagingSection } from "./settings/MessagingSection";
import { ContactsSection } from "./settings/ContactsSection";
import { ServersSection } from "./settings/ServersSection";
import E2eeProbePanel from "./E2eeProbePanel";
import { PROBE_ENABLED } from "../lib/e2eeProbe";

// The public site: setup guide, downloads, privacy policy. Same origin the
// invite links use (HomeTab builds https://visualtalk.app/j/?room=…). Shown in
// Settings → About so the app is never a dead end for someone who installed it
// and does not know what a "bring your own server" client needs. Opened through
// the opener plugin — the webview never navigates away from the app.
const WEBSITE_URL = "https://visualtalk.app";

export function SettingsPanel(props) {
  const { t, locale, changeLocale, availableLocales } = useI18n();
  const [activeSection, setActiveSection] = createSignal("profile");
  const [showLicenseModal, setShowLicenseModal] = createSignal(false);

  // Audio/Video Settings
  const [audioInputs, setAudioInputs] = createSignal([]);
  const [videoInputs, setVideoInputs] = createSignal([]);
  const [audioOutputs, setAudioOutputs] = createSignal([]);
  const [deviceError, setDeviceError] = createSignal("");

  const [selectedMic, setSelectedMic] = createSignal("");
  const [selectedCamera, setSelectedCamera] = createSignal("");
  const [selectedSpeaker, setSelectedSpeaker] = createSignal("");

  // Meeting Settings
  const [profile, setProfile] = createSignal({
    identity: "",
    display_name: "",
    email: "",
    pmi: "",
    report_email: "",
  });

  const [settings, setSettings] = createSignal({
    start_with_video: true,
    use_pmi: false,
    always_show_preview: true,
    mute_on_join: false,
    // Present from the first render on purpose: `update_user_settings` sends the
    // whole object, and a save fired before onMount lands would otherwise
    // serialize without these keys and let serde reset them to defaults.
    recordings_dir: null,
    demo_mode: false,
  });

  // ── Support & demo ──
  // `support` is the publisher's address (Settings → About); `organizer` is
  // where in-meeting abuse reports go. Kept separate on purpose: the licensor
  // never sees meeting content and so cannot moderate it.
  const [supportEmail, setSupportEmail] = createSignal("");
  const [demoAvailable, setDemoAvailable] = createSignal(false);
  const [blocked, setBlocked] = createSignal([]);
  // Read from the bundle rather than hardcoded: the About box used to claim
  // "1.0.0" and a build date of "August 31, 2024" while the app was actually
  // 3.3.42, which is exactly the kind of thing an App Reviewer notices.
  const [appVersion, setAppVersion] = createSignal("");

  // Enumerate media devices through the webview (the only source WKWebView
  // exposes) and sync them into the Rust DeviceManager via `set_devices`, so
  // the rest of the app can use them. The Rust side cannot enumerate hardware
  // on its own — without this call the lists below stay empty forever.
  let deviceChangeListener = null;
  const loadDevicesFromBrowser = async () => {
    try {
      const status = await requestMediaPermissions();
      if (!status.camera && !status.microphone) {
        setDeviceError(
          status.message || "Camera and microphone permission is required to list devices."
        );
      } else {
        setDeviceError("");
      }

      const all = await navigator.mediaDevices.enumerateDevices();
      const toRust = (d) => ({
        id: d.deviceId,
        label: d.label || `${d.kind} (${(d.deviceId || "").slice(0, 6)})`,
        kind: d.kind,
        group_id: d.groupId || null,
      });
      const mics = all.filter((d) => d.kind === "audioinput").map(toRust);
      const cameras = all.filter((d) => d.kind === "videoinput").map(toRust);
      const speakers = all.filter((d) => d.kind === "audiooutput").map(toRust);

      setAudioInputs(mics);
      setVideoInputs(cameras);
      setAudioOutputs(speakers);

      // Keep the Rust DeviceManager in sync (preferred devices etc.).
      try {
        await invoke("set_devices", { devices: [...mics, ...cameras, ...speakers] });
      } catch (err) {
        console.warn("Rust device sync failed:", err);
      }

      // Preselect the saved preferred device, else the first one.
      try {
        const [pm, pc, ps] = await Promise.all([
          invoke("get_preferred_mic"),
          invoke("get_preferred_camera"),
          invoke("get_preferred_speaker"),
        ]);
        setSelectedMic(pm && pm.id ? pm.id : mics.length > 0 ? mics[0].id : "");
        setSelectedCamera(pc && pc.id ? pc.id : cameras.length > 0 ? cameras[0].id : "");
        setSelectedSpeaker(ps && ps.id ? ps.id : speakers.length > 0 ? speakers[0].id : "");
      } catch {
        if (mics.length > 0) setSelectedMic(mics[0].id);
        if (cameras.length > 0) setSelectedCamera(cameras[0].id);
        if (speakers.length > 0) setSelectedSpeaker(speakers[0].id);
      }

      // Refresh automatically when devices are plugged/unplugged.
      if (!deviceChangeListener && navigator.mediaDevices?.addEventListener) {
        deviceChangeListener = () => loadDevicesFromBrowser();
        navigator.mediaDevices.addEventListener("devicechange", deviceChangeListener);
      }
    } catch (err) {
      console.error("Failed to enumerate devices:", err);
      setDeviceError(`Failed to enumerate devices: ${err && err.message ? err.message : err}`);
    }
  };

  onCleanup(() => {
    if (deviceChangeListener && navigator.mediaDevices?.removeEventListener) {
      navigator.mediaDevices.removeEventListener("devicechange", deviceChangeListener);
      deviceChangeListener = null;
    }
  });

  const unblockParticipant = async (identity) => {
    try {
      setBlocked(await invoke("set_participant_blocked", { identity, blocked: false }));
    } catch (err) {
      console.error("Failed to unblock participant:", err);
    }
  };

  // Load all settings on mount
  onMount(async () => {
    try {
      // Load devices via the browser API + sync into Rust.
      await loadDevicesFromBrowser();

      // Load profile and settings
      const prof = await invoke("get_user_profile");
      setProfile(prof);

      const sett = await invoke("get_user_settings");
      setSettings(sett);

      // Support contact, demo availability and the block list. Each is
      // independently non-fatal: if one fails the rest of Settings must still
      // render, so these are caught rather than allowed to reject the whole
      // onMount.
      const contact = await invoke("get_report_contact").catch(() => null);
      if (contact) setSupportEmail(contact.support || "");

      setDemoAvailable(await invoke("get_demo_available").catch(() => false));
      setBlocked(await invoke("get_blocked_participants").catch(() => []));
      setAppVersion(await getVersion().catch(() => ""));

    } catch (err) {
      console.error("Failed to load settings:", err);
    }
  });

  // Save device preferences
  const saveDevicePreferences = async () => {
    try {
      await invoke("set_device_preferences", {
        preferences: {
          preferred_mic_id: selectedMic(),
          preferred_camera_id: selectedCamera(),
          preferred_speaker_id: selectedSpeaker(),
        },
      });
      alert(t("settings.devicePrefsSaved"));
    } catch (err) {
      console.error("Failed to save device preferences:", err);
      alert(t("settings.devicePrefsFailed"));
    }
  };

  // Update profile
  const updateProfile = async () => {
    try {
      await invoke("update_user_profile", { profile: profile() });
      alert(t("settings.profileUpdated"));
    } catch (err) {
      console.error("Failed to update profile:", err);
      alert(t("settings.profileFailed"));
    }
  };

  // Compose a mailto. Shared by the About-box support contact and the
  // in-meeting abuse report so both encode identically and fail the same way.
  const sendMail = async (to, subject, body) => {
    const target = (to || "").trim();
    if (!target) {
      alert(t("settings.reportEmailMissing"));
      return false;
    }
    try {
      await openUrl(
        `mailto:${encodeURIComponent(target)}` +
        `?subject=${encodeURIComponent(subject)}` +
        `&body=${encodeURIComponent(body)}`
      );
      return true;
    } catch (err) {
      console.error("Failed to open email client:", err);
      alert(t("settings.reportEmailFailed"));
      return false;
    }
  };

  // Settings → About: reach the publisher. This is the *developer's* address,
  // and deliberately not the destination for in-meeting abuse reports — those go
  // to the meeting organizer, because the publisher never sees meeting content
  // and so cannot moderate it.
  const openSupportEmail = () =>
    sendMail(
      supportEmail(),
      "VisualTalk support request",
      `${t("settings.supportBodyPrompt")}\n\n` +
      `App: VisualTalk\n` +
      `Identity: ${profile().identity || ""}\n`
    );

  // Settings → About: open visualtalk.app in the system browser. Failure is
  // quiet-ish (log + alert) but said out loud, like the mailto path above.
  const openWebsite = async () => {
    try {
      await openUrl(WEBSITE_URL);
    } catch (err) {
      console.error("Failed to open website:", err);
      alert(t("settings.websiteFailed"));
    }
  };

  // The organizer address that in-meeting reports are sent to. An empty
  // `report_email` means "use my profile email"; Rust resolves the same way in
  // `UserProfile::effective_report_email`, and this mirrors it for display.
  const organizerEmail = () =>
    (profile().report_email || "").trim() || (profile().email || "").trim();

  // Update settings
  const updateSettings = async () => {
    try {
      await invoke("update_user_settings", { settings: settings() });
      alert("Settings updated successfully!");
    } catch (err) {
      console.error("Failed to update settings:", err);
      alert("Failed to update settings");
    }
  };

  const toggleSetting = (key) => {
    setSettings({ ...settings(), [key]: !settings()[key] });
  };

  // Refs for the section nav buttons, used to keep the active tab visible
  // inside the horizontally scrollable strip on small screens.
  const sectionNavRefs = {};
  const selectSection = (id) => {
    setActiveSection(id);
    if (window.innerWidth < 768) {
      const el = sectionNavRefs[id];
      if (el && el.scrollIntoView) {
        el.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      }
    }
  };

  return (
    <div class="w-full h-full bg-vt-bg text-vt-text overflow-hidden flex flex-col md:flex-row">
      {/* Sidebar Navigation: vertical sidebar on desktop, horizontal tab strip on mobile */}
      <aside class="shrink-0 w-full md:w-56 md:h-full border-b md:border-b-0 md:border-r border-vt-border-soft/40 bg-vt-surface md:overflow-y-auto">
        <div class="p-2 md:p-4 md:flex md:h-full md:flex-col">
          <h2 class="hidden md:block text-sm font-semibold text-vt-text-2 uppercase tracking-wider mb-4">
            {t("sidebar.settings")}
          </h2>

          <nav class="flex md:flex-col gap-1 overflow-x-auto no-scrollbar">
            {[
              { id: "profile", label: t("settings.profile"), icon: "👤" },
              { id: "audio-video", label: t("settings.audioVideo"), icon: "🎤" },
              { id: "meeting", label: t("settings.meeting"), icon: "📹" },
              { id: "contacts", label: t("settings.contacts.tab"), icon: "📒" },
              { id: "servers", label: t("settings.servers.tab"), icon: "⏚" },
              { id: "messaging", label: t("settings.messaging.tab"), icon: "✉️" },
              // Recording and the AI assistant are Pro features (ADR 0008):
              // their screens would be empty in a Community build.
              ...(IS_PRO_EDITION
                ? [
                    { id: "recordings", label: "Recordings", icon: "⏺" },
                    { id: "ai", label: "AI Assistant", icon: "✨" },
                  ]
                : []),
              { id: "about", label: t("settings.about"), icon: "ℹ️" },
              // Dev-only feasibility probe (Phase 0 of the media-E2EE
              // evaluation); dead-code-eliminated from production builds.
              ...(PROBE_ENABLED
                ? [{ id: "diagnostics", label: "Diagnostics", icon: "🧪" }]
                : []),
            ].map((section) => (
              <button
                ref={(el) => (sectionNavRefs[section.id] = el)}
                onClick={() => selectSection(section.id)}
                class={`shrink-0 whitespace-nowrap flex items-center gap-2 md:gap-3 px-3 py-2 md:w-full md:px-4 md:py-3 rounded-lg text-sm font-medium transition ${activeSection() === section.id
                  ? "bg-blue-600/20 text-vt-accent md:border-l-2 md:border-blue-600"
                  : "text-vt-text-3 hover:text-vt-text hover:bg-vt-inset/40"
                  }`}
              >
                <span>{section.icon}</span>
                <span>{section.label}</span>
              </button>
            ))}
          </nav>

          {/* Version at the foot of the settings menu (desktop sidebar; the
              horizontal mobile strip has no bottom). */}
          <Show when={appVersion()}>
            <p class="hidden md:block mt-auto pt-4 px-1 text-[11px] text-vt-text-4">
              {appVersion()}
            </p>
          </Show>
        </div>
      </aside>

      {/* Main Settings Content */}
      <main class="flex-1 overflow-y-auto">
        <div class="max-w-3xl mx-auto p-4 md:p-6 space-y-4 md:space-y-6">
          {/* Community builds: say plainly what the paid edition adds (ADR 0008). */}
          <Show when={!IS_PRO_EDITION}>
            <div class="rounded-lg border border-vt-info-border bg-vt-info-bg px-4 py-3">
              <p class="text-sm font-medium text-vt-accent">{t("settings.pro.upsellTitle")}</p>
              <p class="mt-1 text-xs leading-5 text-vt-text-3">{t("settings.pro.upsellBody")}</p>
            </div>
          </Show>
          {/* Audio & Video Settings */}
          <Show when={activeSection() === "audio-video"}>
            <div class="space-y-6">
              <div>
                <h3 class="text-lg font-semibold mb-3 md:mb-4">{t("settings.audioVideo")}</h3>

                <Show when={deviceError()}>
                  <div class="mb-4 bg-vt-danger-bg border border-red-800/60 text-vt-danger-text text-xs rounded-lg px-3 py-2.5 flex items-start justify-between gap-2">
                    <span class="flex-1 leading-5">{deviceError()}</span>
                    <button
                      onClick={() => loadDevicesFromBrowser()}
                      class="shrink-0 underline hover:text-vt-text"
                    >
                      Retry
                    </button>
                  </div>
                </Show>

                {/* Microphone Selection */}
                <div class="bg-vt-surface rounded-lg p-4 mb-4">
                  <label class="block text-sm font-medium text-vt-text-2 mb-2">
                    📋 Microphone
                  </label>
                  <Show when={audioInputs().length > 0} fallback={<p class="text-vt-text-4">{t("settings.noMicrophones")}</p>}>
                    <select
                      value={selectedMic()}
                      onChange={(e) => setSelectedMic(e.target.value)}
                      class="w-full bg-vt-inset text-vt-text px-4 py-2 rounded border border-vt-border-strong hover:border-vt-border-hover focus:outline-none focus:border-blue-600 transition"
                    >
                      <For each={audioInputs()}>
                        {(mic) => <option value={mic.id}>{mic.label}</option>}
                      </For>
                    </select>
                  </Show>
                </div>

                {/* Camera Selection */}
                <div class="bg-vt-surface rounded-lg p-4 mb-4">
                  <label class="block text-sm font-medium text-vt-text-2 mb-2">
                    📷 Camera
                  </label>
                  <Show when={videoInputs().length > 0} fallback={<p class="text-vt-text-4">{t("settings.noCameras")}</p>}>
                    <select
                      value={selectedCamera()}
                      onChange={(e) => setSelectedCamera(e.target.value)}
                      class="w-full bg-vt-inset text-vt-text px-4 py-2 rounded border border-vt-border-strong hover:border-vt-border-hover focus:outline-none focus:border-blue-600 transition"
                    >
                      <For each={videoInputs()}>
                        {(cam) => <option value={cam.id}>{cam.label}</option>}
                      </For>
                    </select>
                  </Show>
                </div>

                {/* Speaker Selection */}
                <div class="bg-vt-surface rounded-lg p-4 mb-4">
                  <label class="block text-sm font-medium text-vt-text-2 mb-2">
                    🔊 Speaker
                  </label>
                  <Show when={audioOutputs().length > 0} fallback={<p class="text-vt-text-4">{t("settings.noSpeakers")}</p>}>
                    <select
                      value={selectedSpeaker()}
                      onChange={(e) => setSelectedSpeaker(e.target.value)}
                      class="w-full bg-vt-inset text-vt-text px-4 py-2 rounded border border-vt-border-strong hover:border-vt-border-hover focus:outline-none focus:border-blue-600 transition"
                    >
                      <For each={audioOutputs()}>
                        {(speaker) => <option value={speaker.id}>{speaker.label}</option>}
                      </For>
                    </select>
                  </Show>
                </div>

                <button
                  onClick={saveDevicePreferences}
                  class="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition"
                >
                  {t("settings.saveDevicePrefs")}
                </button>
              </div>
            </div>
          </Show>

          {/* Meeting Settings */}
          <Show when={activeSection() === "meeting"}>
            <div class="space-y-6">
              <div>
                <h3 class="text-lg font-semibold mb-3 md:mb-4">{t("settings.meetingPreferences")}</h3>

                <div class="space-y-3">
                  {/* Start with Video */}
                  <div class="bg-vt-surface rounded-lg p-4 flex items-center justify-between gap-4">
                    <div class="min-w-0 flex-1">
                      <p class="font-medium">{t("settings.startWithVideoLabel")}</p>
                      <p class="text-sm text-vt-text-3">{t("settings.startWithVideoHint")}</p>
                    </div>
                    <button
                      onClick={() => toggleSetting("start_with_video")}
                      class={`relative shrink-0 w-12 h-7 rounded-full transition ${settings().start_with_video
                        ? "bg-blue-600"
                        : "bg-vt-inset-3"
                        }`}
                    >
                      <div
                        class={`absolute top-1 w-5 h-5 bg-white rounded-full transition ${settings().start_with_video ? "left-6" : "left-1"
                          }`}
                      />
                    </button>
                  </div>

                  {/* Use PMI */}
                  <div class="bg-vt-surface rounded-lg p-4 flex items-center justify-between gap-4">
                    <div class="min-w-0 flex-1">
                      <p class="font-medium">{t("settings.usePmiLabel")}</p>
                      <p class="text-sm text-vt-text-3">{t("settings.usePmiHint")}</p>
                    </div>
                    <button
                      onClick={() => toggleSetting("use_pmi")}
                      class={`relative shrink-0 w-12 h-7 rounded-full transition ${settings().use_pmi
                        ? "bg-blue-600"
                        : "bg-vt-inset-3"
                        }`}
                    >
                      <div
                        class={`absolute top-1 w-5 h-5 bg-white rounded-full transition ${settings().use_pmi ? "left-6" : "left-1"
                          }`}
                      />
                    </button>
                  </div>

                  {/* Mute on Join */}
                  <div class="bg-vt-surface rounded-lg p-4 flex items-center justify-between gap-4">
                    <div class="min-w-0 flex-1">
                      <p class="font-medium">{t("settings.muteOnJoin")}</p>
                      <p class="text-sm text-vt-text-3">{t("settings.muteOnJoinHint")}</p>
                    </div>
                    <button
                      onClick={() => toggleSetting("mute_on_join")}
                      class={`relative shrink-0 w-12 h-7 rounded-full transition ${settings().mute_on_join
                        ? "bg-blue-600"
                        : "bg-vt-inset-3"
                        }`}
                    >
                      <div
                        class={`absolute top-1 w-5 h-5 bg-white rounded-full transition ${settings().mute_on_join ? "left-6" : "left-1"
                          }`}
                      />
                    </button>
                  </div>

                  {/* Always Show Preview */}
                  <div class="bg-vt-surface rounded-lg p-4 flex items-center justify-between gap-4">
                    <div class="min-w-0 flex-1">
                      <p class="font-medium">{t("settings.showPreviewLabel")}</p>
                      <p class="text-sm text-vt-text-3">{t("settings.showPreviewHint")}</p>
                    </div>
                    <button
                      onClick={() => toggleSetting("always_show_preview")}
                      class={`relative shrink-0 w-12 h-7 rounded-full transition ${settings().always_show_preview
                        ? "bg-blue-600"
                        : "bg-vt-inset-3"
                        }`}
                    >
                      <div
                        class={`absolute top-1 w-5 h-5 bg-white rounded-full transition ${settings().always_show_preview ? "left-6" : "left-1"
                          }`}
                      />
                    </button>
                  </div>
                </div>

                <button
                  onClick={updateSettings}
                  class="w-full mt-6 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition"
                >
                  {t("settings.saveMeetingPreferences")}
                </button>
              </div>
            </div>
          </Show>

          {/* Profile Settings */}
          <Show when={activeSection() === "profile"}>
            <div class="space-y-6">
              <div>
                <h3 class="text-lg font-semibold mb-3 md:mb-4">{t("settings.profileSettings")}</h3>

                <div class="space-y-4">
                  {/* Display Name */}
                  <div class="bg-vt-surface rounded-lg p-4">
                    <label class="block text-sm font-medium text-vt-text-2 mb-2">
                      {t("settings.displayName")}
                    </label>
                    <input
                      type="text"
                      value={profile().display_name}
                      onInput={(e) =>
                        setProfile({ ...profile(), display_name: e.target.value })
                      }
                      class="w-full bg-vt-inset text-vt-text px-4 py-2 rounded border border-vt-border-strong hover:border-vt-border-hover focus:outline-none focus:border-blue-600 transition"
                      placeholder={t("settings.displayNamePlaceholder")}
                    />
                  </div>

                  {/* Email */}
                  <div class="bg-vt-surface rounded-lg p-4">
                    <label class="block text-sm font-medium text-vt-text-2 mb-2">
                      {t("settings.email")}
                    </label>
                    <input
                      type="email"
                      value={profile().email}
                      onInput={(e) =>
                        setProfile({ ...profile(), email: e.target.value })
                      }
                      class="w-full bg-vt-inset text-vt-text px-4 py-2 rounded border border-vt-border-strong hover:border-vt-border-hover focus:outline-none focus:border-blue-600 transition"
                      placeholder={t("settings.emailPlaceholder")}
                    />
                  </div>

                  {/* PMI */}
                  <div class="bg-vt-surface rounded-lg p-4">
                    <label class="block text-sm font-medium text-vt-text-2 mb-2">
                      {t("settings.pmiLabel")}
                    </label>
                    <input
                      type="text"
                      value={profile().pmi}
                      onInput={(e) =>
                        setProfile({ ...profile(), pmi: e.target.value })
                      }
                      class="w-full bg-vt-inset text-vt-text px-4 py-2 rounded border border-vt-border-strong hover:border-vt-border-hover focus:outline-none focus:border-blue-600 transition"
                      placeholder={t("settings.pmiPlaceholder")}
                    />
                  </div>

                  {/* Identity */}
                  <div class="bg-vt-surface rounded-lg p-4">
                    <label class="block text-sm font-medium text-vt-text-2 mb-2">
                      {t("settings.identityLabel")}
                    </label>
                    <input
                      type="text"
                      value={profile().identity}
                      onInput={(e) =>
                        setProfile({ ...profile(), identity: e.target.value })
                      }
                      class="w-full bg-vt-inset text-vt-text px-4 py-2 rounded border border-vt-border-strong hover:border-vt-border-hover focus:outline-none focus:border-blue-600 transition"
                      placeholder={t("settings.identityPlaceholder")}
                    />
                  </div>

                  {/* Report Email — where reports about *your* meetings are sent.
                      As the organizer you chose the LiveKit server and own what
                      happens on it, so in-meeting "Report" actions route to you,
                      not to the app publisher (the publisher never sees meeting
                      content and cannot moderate it). Blank means "use my Email
                      above"; set it to redirect reports to a moderation alias.
                      Required for UGC apps under App Store Review Guideline 1.2. */}
                  <div class="bg-vt-surface rounded-lg p-4">
                    <label class="block text-sm font-medium text-vt-text-2 mb-2">
                      {t("settings.reportEmailLabel")}
                    </label>
                    <input
                      type="email"
                      value={profile().report_email}
                      onInput={(e) =>
                        setProfile({ ...profile(), report_email: e.target.value })
                      }
                      class="w-full bg-vt-inset text-vt-text px-4 py-2 rounded border border-vt-border-strong hover:border-vt-border-hover focus:outline-none focus:border-blue-600 transition"
                      placeholder={profile().email || "you@example.com"}
                    />
                    <p class="mt-2 text-xs text-vt-text-4">
                      {t("settings.reportEmailHint")}{" "}
                      <Show when={organizerEmail()}>
                        <span class="text-vt-text-3">{organizerEmail()}</span>
                      </Show>
                      <Show when={!organizerEmail()}>
                        <span class="text-vt-warn">{t("settings.reportEmailUnset")}</span>
                      </Show>
                    </p>
                  </div>

                  {/* Blocked participants — the other half of Guideline 1.2.
                      Blocking is local: it hides that person's chat, files and
                      video for you, and cannot remove them from the room (only
                      the organizer can do that on the LiveKit server). */}
                  <Show when={blocked().length > 0}>
                    <div class="bg-vt-surface rounded-lg p-4">
                      <label class="block text-sm font-medium text-vt-text-2 mb-2">
                        {t("settings.blockedTitle")}
                      </label>
                      <p class="mb-3 text-xs text-vt-text-4">{t("settings.blockedHint")}</p>
                      <div class="space-y-2">
                        <For each={blocked()}>
                          {(identity) => (
                            <div class="flex items-center justify-between gap-2 bg-vt-well rounded px-3 py-2">
                              <span class="text-sm text-vt-text-2 truncate">{identity}</span>
                              <button
                                onClick={() => unblockParticipant(identity)}
                                class="shrink-0 text-xs text-vt-accent hover:text-vt-accent transition"
                              >
                                {t("settings.unblock")}
                              </button>
                            </div>
                          )}
                        </For>
                      </div>
                    </div>
                  </Show>
                </div>

                <button
                  onClick={updateProfile}
                  class="w-full mt-6 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition"
                >
                  {t("settings.saveProfile")}
                </button>
              </div>
            </div>
          </Show>

          {/* Contacts */}
          <Show when={activeSection() === "contacts"}>
            <ContactsSection />
          </Show>

          <Show when={activeSection() === "servers"}>
            <div class="flex flex-col gap-4">
              <ServersSection />

              {/* Demo mode. Only rendered in builds compiled with
                  VISUALTALK_DEMO_*, so a normal install never shows a switch
                  that would do nothing. Lets App Review exercise a real meeting
                  with no server configured — see src-tauri/src/demo.rs for why
                  those credentials must be rotated after review. */}
              <Show when={demoAvailable()}>
                <div class="w-full max-w-2xl rounded-2xl border border-vt-border bg-vt-surface-2 p-4">
                  <label class="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!settings().demo_mode}
                      onChange={async (e) => {
                        const prev = settings();
                        const next = { ...prev, demo_mode: e.currentTarget.checked };
                        setSettings(next);
                        try {
                          await invoke("update_user_settings", { settings: next });
                        } catch (err) {
                          console.error("Failed to save demo mode:", err);
                          setSettings(prev);
                        }
                      }}
                      class="mt-1 w-4 h-4 accent-blue-600"
                    />
                    <span>
                      <span class="block text-sm text-vt-text-2">{t("settings.demoMode")}</span>
                      <span class="block text-xs text-vt-text-4 mt-0.5">
                        {t("settings.demoModeHint")}
                      </span>
                    </span>
                  </label>
                </div>
              </Show>
            </div>
          </Show>

          <Show when={IS_PRO_EDITION && activeSection() === "ai"}>
            <AiSection />
          </Show>

          <Show when={activeSection() === "messaging"}>
            <MessagingSection />
          </Show>

          <Show when={PROBE_ENABLED && activeSection() === "diagnostics"}>
            <E2eeProbePanel />
          </Show>

          <Show when={IS_PRO_EDITION && activeSection() === "recordings"}>
            <RecordingsSection />
          </Show>

          {/* About */}
          <Show when={activeSection() === "about"}>
            <div class="space-y-6">
              <div>
                <h3 class="text-lg font-semibold mb-3 md:mb-4">{t("settings.aboutTitle")}</h3>

                <div class="bg-vt-surface rounded-lg p-6 space-y-4">
                  <div>
                    <p class="text-sm text-vt-text-3">{t("settings.appVersion")}</p>
                    <p class="text-lg font-medium">{appVersion() || "—"}</p>
                  </div>

                  {/* Publisher — who builds and ships this app. Same name as the
                      EULA/PRIVACY "Licensor" and the site footer; the store
                      seller name is a console field until the org migration. */}
                  <div>
                    <p class="text-sm text-vt-text-3">{t("settings.publisher")}</p>
                    <p class="text-lg font-medium">{t("settings.publisherValue")}</p>
                  </div>

                  {/* Language Selector */}
                  <div class="space-y-2">
                    <p class="text-xs font-semibold text-vt-text-4 uppercase tracking-wider">{t("settings.language")}</p>
                    <select
                      value={locale()}
                      onChange={(e) => changeLocale(e.currentTarget.value)}
                      class="w-full bg-vt-well border border-vt-border rounded-lg p-3 text-vt-text outline-none focus:border-blue-500 transition-colors cursor-pointer"
                    >
                      <For each={availableLocales}>
                        {(loc) => (
                          <option value={loc.code}>{loc.nativeName} ({loc.name})</option>
                        )}
                      </For>
                    </select>
                  </div>



                  {/* Website — the only place in the app that links out to the
                      public site. A fresh install has no meeting server and
                      says so only under Settings → Servers, so the setup guide
                      has to be one tap away from the About box too. */}
                  <div class="pt-4 border-t border-vt-border-strong">
                    <button
                      onClick={openWebsite}
                      class="w-full flex items-center justify-between px-4 py-3 bg-vt-well hover:bg-vt-surface-hover border border-vt-border rounded-lg transition-colors"
                    >
                      <div class="flex items-center gap-3 min-w-0">
                        <svg class="w-5 h-5 shrink-0 text-vt-text-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <circle cx="12" cy="12" r="9" stroke-width="2" />
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12h18M12 3c2.4 2.4 3.75 5.4 3.75 9s-1.35 6.6-3.75 9c-2.4-2.4-3.75-5.4-3.75-9S9.6 5.4 12 3z" />
                        </svg>
                        <div class="text-left min-w-0">
                          <p class="text-sm font-medium text-vt-text">{t("settings.website")}</p>
                          <p class="text-xs text-vt-text-4 truncate">visualtalk.app</p>
                        </div>
                      </div>
                      <svg class="w-4 h-4 shrink-0 text-vt-text-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                    <p class="mt-2 text-xs text-vt-text-disabled">{t("settings.websiteHint")}</p>
                  </div>

                  {/* Contact Support — the publisher's address, so users can
                      reach whoever builds VisualTalk. Distinct from in-meeting
                      abuse reports, which go to the meeting organizer
                      (Settings → Profile) because the publisher never sees
                      meeting content and cannot moderate it. -->}
                  <div class="pt-2">
                    <button
                      onClick={openSupportEmail}
                      class="w-full flex items-center justify-between px-4 py-3 bg-vt-well hover:bg-vt-surface-hover border border-vt-border rounded-lg transition-colors"
                    >
                      <div class="flex items-center gap-3 min-w-0">
                        <svg class="w-5 h-5 shrink-0 text-vt-text-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                        <div class="text-left min-w-0">
                          <p class="text-sm font-medium text-vt-text">{t("settings.contactSupport")}</p>
                          <p class="text-xs text-vt-text-4 truncate">
                            {supportEmail() || t("settings.reportEmailMissing")}
                          </p>
                        </div>
                      </div>
                      <svg class="w-4 h-4 shrink-0 text-vt-text-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                    <p class="mt-2 text-xs text-vt-text-disabled">{t("settings.supportVsReport")}</p>
                  </div>

                  {/* License Button */}
                  <div class="pt-4 border-t border-vt-border-strong">
                    <button
                      onClick={() => setShowLicenseModal(true)}
                      class="w-full flex items-center justify-between px-4 py-3 bg-vt-well hover:bg-vt-surface-hover border border-vt-border rounded-lg transition-colors"
                    >
                      <div class="flex items-center gap-3">
                        <svg class="w-5 h-5 text-vt-text-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <div class="text-left">
                          <p class="text-sm font-medium text-vt-text">{t("settings.licenseAgreement")}</p>
                          <p class="text-xs text-vt-text-4">{t("settings.licenseDesc")}</p>
                        </div>
                      </div>
                      <svg class="w-4 h-4 text-vt-text-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* License Modal */}
            <Show when={showLicenseModal()}>
              <div class="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm">
                <div class="bg-vt-surface-2 border border-vt-border rounded-2xl w-full max-w-2xl mx-4 max-h-[80vh] overflow-hidden shadow-2xl">
                  <div class="flex items-center justify-between px-6 py-4 border-b border-vt-border">
                    <h2 class="text-lg font-semibold">{t("settings.licenseModalTitle")}</h2>
                    <button
                      onClick={() => setShowLicenseModal(false)}
                      class="p-1.5 hover:bg-vt-inset rounded-lg transition-colors"
                    >
                      <svg class="w-5 h-5 text-vt-text-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  <div class="p-6 overflow-y-auto max-h-[calc(80vh-4rem)]">
                    <LicenseScreen version={appVersion() || undefined} />
                  </div>
                </div>
              </div>
            </Show>
          </Show>
        </div>
      </main>
    </div>
  );
}
