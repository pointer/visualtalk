import { createSignal, Show } from "solid-js";
import { useI18n } from "../i18n/I18nProvider";
import { InviteQrDialog } from "./InviteQrDialog";

/**
 * Desktop/Pro drill-down for a scheduled meeting: every persisted field plus
 * the meeting's actions in one place. Opened by single-clicking a row.
 *
 * Props:
 *   meeting          — ScheduledMeeting
 *   onStart          — (meeting) => void
 *   onDelete         — (meeting) => void
 *   onCopyInvite     — (meeting) => void
 *   onCopyRoom       — (meeting) => void
 *   onAddToCalendar  — (meeting) => void
 *   onEdit           — (meeting) => void
 *   onClose          — () => void
 */
export function MeetingDetailModal(props) {
  const { t, locale } = useI18n();
  const m = () => props.meeting;
  const [showQr, setShowQr] = createSignal(false);

  const fullWhen = () => {
    const d = new Date(m().start_time);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString(locale(), {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  };

  const created = () => {
    const d = new Date(m().created_at);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString(locale(), {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  };

  const isUpcoming = () => new Date(m().start_time).getTime() >= Date.now();

  const action =
    "px-3 py-1.5 text-xs font-semibold rounded-md border border-vt-border-strong text-vt-text-2 hover:bg-vt-inset-hover transition";

  return (
    <div
      class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={props.onClose}
    >
      <div
        class="bg-vt-surface-2 w-full max-w-md rounded-2xl border border-vt-border-soft shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div class="px-6 py-4 border-b border-vt-border-soft flex items-center justify-between gap-3">
          <div class="min-w-0">
            <h3 class="text-lg font-semibold text-vt-text truncate">{m().title}</h3>
            <span
              class={`text-[11px] font-semibold ${isUpcoming() ? "text-vt-accent" : "text-vt-text-4"}`}
            >
              {isUpcoming() ? t("meetings.upcoming") : t("meetings.past")}
            </span>
          </div>
          <button onClick={props.onClose} class="text-vt-text-3 hover:text-vt-text transition shrink-0">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        <div class="p-6 flex flex-col space-y-3 text-sm">
          <div class="flex justify-between gap-4">
            <span class="text-vt-text-3 shrink-0">{t("meetings.when")}</span>
            <span class="text-vt-text text-right">{fullWhen()}</span>
          </div>
          <div class="flex justify-between gap-4">
            <span class="text-vt-text-3 shrink-0">{t("meetings.room")}</span>
            <span class="text-vt-text font-mono">#{m().room_id}</span>
          </div>
          <div class="flex justify-between gap-4">
            <span class="text-vt-text-3 shrink-0">{t("meetings.duration")}</span>
            <span class="text-vt-text">{m().duration_minutes} min</span>
          </div>
          <Show when={m().server_name}>
            <div class="flex justify-between gap-4">
              <span class="text-vt-text-3 shrink-0">{t("meetings.server")}</span>
              <span class="text-vt-text text-right">{m().server_name}</span>
            </div>
          </Show>
          <Show when={m().invite_link}>
            <div class="flex justify-between gap-4">
              <span class="text-vt-text-3 shrink-0">{t("meetings.inviteLink")}</span>
              <span class="text-vt-text text-right break-all font-mono text-xs">{m().invite_link}</span>
            </div>
          </Show>
          <div class="flex justify-between gap-4">
            <span class="text-vt-text-3 shrink-0">{t("meetings.created")}</span>
            <span class="text-vt-text text-right">{created()}</span>
          </div>
        </div>

        <div class="px-6 py-4 bg-vt-surface-2 border-t border-vt-border-soft flex flex-wrap justify-end gap-2">
          <button onClick={() => props.onEdit(m())} class={action}>{t("meetings.edit")}</button>
          <button onClick={() => props.onAddToCalendar(m())} class={action}>{t("meetings.addToCalendar")}</button>
          <button onClick={() => props.onCopyRoom(m())} class={action}>{t("meetings.copyRoomCode")}</button>
          <button onClick={() => props.onCopyInvite(m())} class={action}>{t("meetings.copyInvite")}</button>
          <button onClick={() => setShowQr(true)} class={action}>{t("qr.show")}</button>
          <button onClick={() => props.onStart(m())} class="px-3 py-1.5 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-500 text-white transition">{t("common.start")}</button>
          <button onClick={() => props.onDelete(m())} class="px-3 py-1.5 text-xs font-semibold rounded-md text-vt-danger border border-vt-danger-border hover:bg-red-500/20 transition">{t("meetings.delete")}</button>
        </div>
      </div>

      <Show when={showQr()}>
        <InviteQrDialog
          room={m().room_id}
          serverId={m().server_id}
          onClose={() => setShowQr(false)}
        />
      </Show>
    </div>
  );
}