import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../i18n/I18nProvider";

/**
 * The meeting's invitation as a QR code, drawn from the Rust renderer.
 *
 * A guest's phone cannot scan a code on its own screen, so this dialog exists
 * for the two cases that do work: the organizer's screen scanned by someone
 * else's camera, and a code photographed or screenshotted out of the invitation
 * email (ADR 0019).
 *
 * The credential is minted by `create_qr_invite`, i.e. fresh and short-lived
 * (one hour) rather than the 24-hour link the Copy action hands out — a picture
 * of a code is easy to keep and forward. It is rendered by `invite_qr_png`,
 * never by the webview, so the frontend gains no QR dependency.
 *
 * Props:
 *   room     — room code the invitation is minted for
 *   serverId — configured server the meeting runs on (empty/absent = default)
 *   onClose  — () => void
 */
export function InviteQrDialog(props) {
  const { t } = useI18n();
  const [qr, setQr] = createSignal(null);
  const [error, setError] = createSignal("");
  const [loading, setLoading] = createSignal(true);
  const [copied, setCopied] = createSignal(false);

  let cancelled = false;
  onCleanup(() => {
    cancelled = true;
  });

  const load = async (room, serverId) => {
    setLoading(true);
    setError("");
    setQr(null);
    try {
      const invite = await invoke("create_qr_invite", { room, serverId: serverId || null });
      const png = await invoke("invite_qr_png", { inviteLink: invite.invite_link });
      if (!cancelled) setQr({ ...invite, png });
    } catch (err) {
      if (!cancelled) setError(err.toString().replace("Error: ", ""));
    } finally {
      if (!cancelled) setLoading(false);
    }
  };

  // Only `props.room` / `props.serverId` are tracked; the awaits happen inside
  // `load`.
  createEffect(() => {
    const room = props.room;
    const serverId = props.serverId;
    if (room) load(room, serverId);
  });

  const copyLink = async () => {
    const link = qr()?.invite_link;
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy invite link:", err);
    }
  };

  return (
    <div
      class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={(event) => {
        // The meeting detail panel opens this dialog from inside its own
        // click-to-close overlay: without this, closing the code would close
        // the panel behind it too.
        event.stopPropagation();
        props.onClose();
      }}
    >
      <div
        class="bg-vt-surface-2 w-full max-w-sm rounded-2xl border border-vt-border-soft shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div class="px-5 py-3 border-b border-vt-border-soft flex items-center justify-between gap-3">
          <h3 class="text-base font-semibold text-vt-text">{t("qr.title")}</h3>
          <button onClick={props.onClose} class="text-vt-text-3 hover:text-vt-text transition">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        <div class="p-5 flex flex-col items-center gap-3">
          <Show when={loading()}>
            <div class="h-56 flex items-center justify-center text-sm text-vt-text-3">
              {t("joinMeeting.validating")}
            </div>
          </Show>

          <Show when={error()}>
            <p class="text-xs text-vt-danger bg-red-500/10 p-2 rounded-lg w-full">{error()}</p>
          </Show>

          <Show when={qr()}>
            <img
              src={qr().png}
              alt={t("qr.title")}
              width="256"
              height="256"
              class="w-56 h-56 rounded-lg bg-white p-1 [image-rendering:pixelated]"
            />
            <p class="text-xs text-vt-text-3 text-center">
              {t("qr.hint", { minutes: Math.round(qr().expires_in_seconds / 60) })}
            </p>
            <Show when={qr().shared_link}>
              <p class="text-xs text-vt-text-4 text-center">{t("qr.shared")}</p>
            </Show>
            <Show when={qr().local_network_only}>
              <p class="text-xs text-vt-warn bg-amber-500/10 p-2 rounded-lg text-center">
                {t("invite.localOnly")}
              </p>
            </Show>
          </Show>
        </div>

        <div class="px-5 py-3 bg-vt-surface-2 border-t border-vt-border-soft flex justify-end gap-2">
          <button
            onClick={copyLink}
            disabled={!qr()}
            class="px-3 py-1.5 text-xs font-semibold rounded-md border border-vt-border-strong text-vt-text-2 hover:bg-vt-inset-hover disabled:opacity-50 transition"
          >
            {copied() ? t("common.copied") : t("qr.copyLink")}
          </button>
          <button
            onClick={props.onClose}
            class="px-3 py-1.5 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-500 text-white transition"
          >
            {t("common.done")}
          </button>
        </div>
      </div>
    </div>
  );
}
