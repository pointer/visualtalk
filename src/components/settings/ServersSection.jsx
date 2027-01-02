import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { invoke } from "../../lib/ipc";
import { useI18n } from "../../i18n/I18nProvider";
import { errorMessage } from "../../lib/errors";
import { parseServerCredentials } from "../../lib/serverCredentials";
import { Modal } from "../Modal";

const EMPTY_DRAFT = {
  id: null,
  name: "",
  url: "",
  api_key: "",
  api_secret: "",
  token_issuer_url: "",
  api_secret_configured: false,
};

/**
 * Settings → Servers.
 *
 * The organizer's own LiveKit deployments: add, edit, remove and choose the
 * default. Everything that needs credentials (starting a meeting, invitations,
 * recording, host controls) resolves through the server chosen here or on the
 * meeting itself — Rust owns the store, and the API secret never comes back to
 * this screen (only whether one is saved).
 */
export function ServersSection() {
  const { t } = useI18n();
  const [book, setBook] = createSignal(null);
  const [draft, setDraft] = createSignal(null);
  // Why the last Save in the add/edit dialog was refused — shown inside the
  // dialog, since the page-level status line sits behind its overlay.
  const [draftError, setDraftError] = createSignal("");
  const [identity, setIdentity] = createSignal("");
  const [status, setStatus] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  // Server waiting for the delete confirmation (in-app modal, not a native
  // `confirm()`: those look out of place and differ per webview).
  const [pendingDelete, setPendingDelete] = createSignal(null);
  // "Test connection" outcome inside the dialog: null | { ok, message }.
  const [testing, setTesting] = createSignal(false);
  const [testResult, setTestResult] = createSignal(null);
  // Set when a pasted `docker/.env` block filled the credential fields (see
  // onDialogPaste); cleared on the next manual edit or when the dialog closes.
  const [pastedFromClipboard, setPastedFromClipboard] = createSignal(false);
  // Undo offer after a delete (the removed profile is kept in Rust).
  const [undoAvailable, setUndoAvailable] = createSignal(false);
  let undoTimer = null;

  const servers = () => book()?.servers ?? [];
  // The server the dropdown shows — the default one, or the first when the
  // saved default id is stale. Edit and Delete act on it.
  const selected = () =>
    servers().find((s) => s.id === (book()?.default_server_id || "")) || servers()[0] || null;

  const applyBook = (next) => {
    setBook(next);
    setIdentity(next?.identity ?? "");
  };

  const flash = (message) => {
    setStatus(`✅ ${message}`);
    setTimeout(() => setStatus(""), 3000);
  };

  onMount(async () => {
    try {
      applyBook(await invoke("list_servers"));
    } catch (err) {
      console.error("Failed to load meeting servers:", err);
      setStatus(`❌ ${errorMessage(err)}`);
    }
  });

  // Escape closes the add/edit dialog (the delete confirmation is a `Modal`,
  // which handles Escape itself).
  const onKeyDown = (event) => {
    if (event.key === "Escape" && draft()) closeDraft();
  };
  onMount(() => document.addEventListener("keydown", onKeyDown));
  onCleanup(() => document.removeEventListener("keydown", onKeyDown));
  onCleanup(() => clearTimeout(undoTimer));

  const startAdd = () => {
    setDraftError("");
    setTestResult(null);
    setPastedFromClipboard(false);
    setDraft({ ...EMPTY_DRAFT });
  };

  const startEdit = (server) => {
    setDraftError("");
    setTestResult(null);
    setPastedFromClipboard(false);
    setDraft({
      id: server.id,
      name: server.name,
      url: server.url,
      api_key: server.api_key,
      api_secret: "",
      token_issuer_url: server.token_issuer_url || "",
      api_secret_configured: server.api_secret_configured,
    });
  };

  const closeDraft = () => {
    setDraftError("");
    setTestResult(null);
    setPastedFromClipboard(false);
    setDraft(null);
  };

  // Ask Rust to try the credentials typed in the dialog against the server,
  // without saving them: catches a wrong URL, key or secret here rather than in
  // a failed meeting later. A blank secret on an existing server uses the
  // stored one.
  const testServer = async () => {
    const d = draft();
    if (!d || testing()) return;
    setTesting(true);
    setTestResult(null);
    try {
      await invoke("test_server", {
        server: {
          id: d.id,
          name: d.name,
          url: d.url,
          api_key: d.api_key,
          api_secret: d.api_secret,
          token_issuer_url: d.token_issuer_url,
        },
      });
      setTestResult({ ok: true, message: t("settings.servers.testOk") });
    } catch (err) {
      setTestResult({ ok: false, message: errorMessage(err) });
    } finally {
      setTesting(false);
    }
  };

  const scheduleUndo = () => {
    clearTimeout(undoTimer);
    setUndoAvailable(true);
    undoTimer = setTimeout(() => setUndoAvailable(false), 8000);
  };

  const undoDelete = async () => {
    if (busy()) return;
    clearTimeout(undoTimer);
    setUndoAvailable(false);
    setBusy(true);
    try {
      applyBook(await invoke("restore_server"));
      flash(t("settings.servers.restored"));
    } catch (err) {
      setStatus(`❌ ${errorMessage(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const updateDraft = (field, value) => {
    setPastedFromClipboard(false);
    setDraft({ ...draft(), [field]: value });
  };

  // `creds --copy` in the setup script puts a `docker/.env` block on the
  // clipboard; pasting it into ANY field fills URL, key and secret in one go.
  // Handled here instead of letting the paste land in the focused input:
  // single-line inputs drop the line breaks, so the block would arrive
  // concatenated. Text without the block's keys is left to the input's own
  // paste.
  // One-click version of the paste handler below. `livekit-local.py creds
  // --copy` puts the LIVEKIT_URL / API_KEY / API_SECRET block on the clipboard,
  // and a first-time user has no way to know that pasting into "Name" works —
  // so the dialog offers the read itself. macOS may ask for paste approval the
  // first time; a refusal is a plain message, not a dead button.
  const pasteFromClipboard = async () => {
    const d = draft();
    if (!d) return;
    let text = "";
    try {
      text = await navigator.clipboard.readText();
    } catch (err) {
      console.error("Clipboard read failed:", err);
      setDraftError(t("settings.servers.clipboardUnavailable"));
      return;
    }
    const parsed = parseServerCredentials(text ?? "");
    if (!parsed) {
      setDraftError(t("settings.servers.clipboardNoBlock"));
      return;
    }
    setDraft({
      ...d,
      url: parsed.url ?? d.url,
      api_key: parsed.api_key ?? d.api_key,
      api_secret: parsed.api_secret ?? d.api_secret,
    });
    setDraftError("");
    setTestResult(null);
    setPastedFromClipboard(true);
  };

  const onDialogPaste = (event) => {
    const d = draft();
    if (!d) return;
    const parsed = parseServerCredentials(event.clipboardData?.getData("text") ?? "");
    if (!parsed) return;
    event.preventDefault();
    setDraft({
      ...d,
      url: parsed.url ?? d.url,
      api_key: parsed.api_key ?? d.api_key,
      api_secret: parsed.api_secret ?? d.api_secret,
    });
    setDraftError("");
    setTestResult(null);
    setPastedFromClipboard(true);
  };

  const saveServer = async (event) => {
    event.preventDefault();
    if (busy()) return;
    const d = draft();
    if (!d) return;
    setBusy(true);
    setDraftError("");
    try {
      const beforeIds = new Set(servers().map((s) => s.id));
      let next = await invoke("save_server", {
        server: {
          id: d.id,
          name: d.name,
          url: d.url,
          api_key: d.api_key,
          api_secret: d.api_secret,
          token_issuer_url: d.token_issuer_url,
        },
      });
      // A server the user just added becomes the selected (default) one, so it
      // shows up in the picker straight away instead of hiding behind the old
      // default.
      const addedId = d.id ? null : next.servers.find((s) => !beforeIds.has(s.id))?.id;
      if (addedId && next.default_server_id !== addedId) {
        next = await invoke("set_default_server", { serverId: addedId });
      }
      applyBook(next);
      setDraft(null);
      flash(t("settings.servers.saved"));
    } catch (err) {
      setDraftError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const removeServer = (server) => {
    if (busy()) return;
    setPendingDelete(server);
  };

  const confirmDelete = async () => {
    const server = pendingDelete();
    if (!server || busy()) return;
    setPendingDelete(null);
    setBusy(true);
    try {
      applyBook(await invoke("delete_server", { serverId: server.id }));
      if (draft()?.id === server.id) closeDraft();
      flash(t("settings.servers.deleted"));
      scheduleUndo();
    } catch (err) {
      setStatus(`❌ ${errorMessage(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const makeDefault = async (serverId) => {
    if (busy() || !serverId) return;
    setBusy(true);
    try {
      applyBook(await invoke("set_default_server", { serverId }));
      flash(t("settings.servers.defaultSaved"));
    } catch (err) {
      setStatus(`❌ ${errorMessage(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const saveIdentity = async (event) => {
    event.preventDefault();
    if (busy()) return;
    setBusy(true);
    try {
      applyBook(await invoke("set_server_identity", { identity: identity() }));
      flash(t("settings.servers.identitySaved"));
    } catch (err) {
      setStatus(`❌ ${errorMessage(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const field =
    "bg-vt-well border border-vt-border rounded-lg p-3 outline-none focus:border-blue-500 transition-colors";
  const actionButton =
    "rounded-md border border-vt-border-strong px-3 py-1.5 text-xs font-medium text-vt-text transition hover:bg-vt-inset-hover disabled:cursor-not-allowed disabled:opacity-50";
  // `ml-auto` pins Delete to the right end of the action row, away from
  // Add Server and Edit.
  const deleteButton =
    "ml-auto rounded-md border border-vt-danger-border px-3 py-1.5 text-xs font-medium text-vt-danger transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div class="w-full max-w-2xl bg-vt-surface-2 rounded-2xl p-4 sm:p-6 shadow-xl border border-vt-border">
      <h2 class="text-2xl font-bold mb-2 text-center">{t("settings.servers.title")}</h2>
      <p class="text-xs text-vt-text-4 text-center mb-6">{t("settings.servers.intro")}</p>

      {/* Selected server — the same native <select> the Audio & Video pickers
          use, so choosing a server looks like choosing a microphone. Choosing
          one makes it the default; Edit and Delete act on it. */}
      <div class="bg-vt-surface rounded-lg p-4 mb-3">
        <label for="default-meeting-server" class="block text-sm font-medium text-vt-text-2 mb-2">
          ⏚ {t("settings.servers.picker")}
        </label>
        <Show
          when={servers().length > 0}
          fallback={<p class="text-vt-text-4">{t("settings.servers.none")}</p>}
        >
          <select
            id="default-meeting-server"
            value={book()?.default_server_id || ""}
            onChange={(e) => makeDefault(e.currentTarget.value)}
            disabled={busy()}
            class="w-full bg-vt-inset text-vt-text px-4 py-2 rounded border border-vt-border-strong hover:border-vt-border-hover focus:outline-none focus:border-blue-600 transition"
          >
            <For each={servers()}>
              {(server) => <option value={server.id}>{server.name}</option>}
            </For>
          </select>
        </Show>
      </div>

      {/* Actions for the selected server, in order: Add Server, Edit, Delete. */}
      <div class="mb-4 flex flex-wrap items-center gap-2">
        <button type="button" class={actionButton} onClick={startAdd}>
          {t("settings.servers.add")}
        </button>
        <Show when={selected()}>
          <button
            type="button"
            class={actionButton}
            disabled={busy()}
            onClick={() => startEdit(selected())}
          >
            {t("settings.servers.edit")}
          </button>
          <button
            type="button"
            class={deleteButton}
            disabled={busy()}
            onClick={() => removeServer(selected())}
          >
            {t("settings.servers.remove")}
          </button>
        </Show>
      </div>

      {/* Add / edit dialog */}
      <Show when={draft()}>
        <div
          class="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={closeDraft}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="server-dialog-title"
            class="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-vt-border-soft bg-vt-surface-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div class="flex shrink-0 items-center justify-between border-b border-vt-border-soft px-6 py-4">
              <h3 id="server-dialog-title" class="text-lg font-semibold text-vt-text">
                {draft().id ? t("settings.servers.editTitle") : t("settings.servers.addTitle")}
              </h3>
              <button
                type="button"
                aria-label={t("common.close")}
                onClick={closeDraft}
                class="shrink-0 text-vt-text-3 transition hover:text-vt-text"
              >
                <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={saveServer} onPaste={onDialogPaste} class="flex min-h-0 flex-1 flex-col">
              <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-6">
                <button
                  type="button"
                  onClick={pasteFromClipboard}
                  class="self-start rounded-lg border border-vt-border-soft px-3 py-1.5 text-sm text-vt-text-3 transition hover:text-vt-text"
                >
                  {t("settings.servers.pasteFromClipboard")}
                </button>

                <div class="flex flex-col gap-1">
                  <label class="text-sm text-vt-text-3">{t("settings.servers.name")}</label>
                  <input
                    type="text"
                    autofocus
                    value={draft().name}
                    onInput={(e) => updateDraft("name", e.currentTarget.value)}
                    class={field}
                    placeholder={t("settings.servers.namePlaceholder")}
                  />
                </div>

                <div class="flex flex-col gap-1">
                  <label class="text-sm text-vt-text-3">{t("settings.livekitUrl")}</label>
                  <input
                    type="url"
                    value={draft().url}
                    onInput={(e) => updateDraft("url", e.currentTarget.value)}
                    class={field}
                    placeholder="wss://your-project.livekit.cloud"
                    required
                  />
                </div>

                <div class="flex flex-col gap-1">
                  <label class="text-sm text-vt-text-3">{t("settings.apiKey")}</label>
                  <input
                    type="text"
                    value={draft().api_key}
                    onInput={(e) => updateDraft("api_key", e.currentTarget.value)}
                    class={`${field} font-mono text-sm`}
                    placeholder="API..."
                    required
                  />
                </div>

                <div class="flex flex-col gap-1">
                  <label class="text-sm text-vt-text-3">{t("settings.apiSecret")}</label>
                  <input
                    type="password"
                    value={draft().api_secret}
                    onInput={(e) => updateDraft("api_secret", e.currentTarget.value)}
                    class={`${field} font-mono text-sm`}
                    placeholder={
                      draft().api_secret_configured
                        ? t("settings.apiSecretStoredPlaceholder")
                        : "••••••••••••"
                    }
                    required={!draft().api_secret_configured}
                  />
                  <Show when={draft().api_secret_configured}>
                    <p class="text-xs text-vt-text-4">{t("settings.apiSecretStoredHint")}</p>
                  </Show>
                </div>

                <div class="flex flex-col gap-1">
                  <label class="text-sm text-vt-text-3">{t("settings.tokenIssuerUrl")}</label>
                  <input
                    type="url"
                    value={draft().token_issuer_url}
                    onInput={(e) => updateDraft("token_issuer_url", e.currentTarget.value)}
                    class={`${field} font-mono text-sm`}
                    placeholder="https://meetings.example.com/v1/token"
                  />
                  <p class="text-xs text-vt-text-4">{t("settings.tokenIssuerHint")}</p>
                </div>

                <Show when={pastedFromClipboard()}>
                  <p role="status" class="text-xs text-vt-text-3">
                    {t("settings.servers.pastedFromClipboard")}
                  </p>
                </Show>

                <Show when={testResult()}>
                  <p
                    role="status"
                    class={`text-xs ${testResult().ok ? "text-vt-success" : "text-vt-danger"}`}
                  >
                    {testResult().message}
                  </p>
                </Show>

                <Show when={draftError()}>
                  <p role="alert" class="text-xs text-vt-danger">
                    {draftError()}
                  </p>
                </Show>
              </div>

              <div class="flex shrink-0 items-center justify-between gap-2 border-t border-vt-border-soft bg-vt-surface-2 px-6 py-4">
                <button
                  type="button"
                  onClick={testServer}
                  disabled={busy() || testing()}
                  class="rounded-md border border-vt-border-strong px-3 py-2 text-sm font-medium text-vt-text transition hover:bg-vt-inset-hover disabled:opacity-50"
                >
                  {testing() ? t("settings.servers.testing") : t("settings.servers.test")}
                </button>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closeDraft}
                    class="px-4 py-2 text-sm font-medium text-vt-text-3 transition hover:text-vt-text"
                  >
                    {t("common.cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={busy()}
                    class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
                  >
                    {busy() ? t("settings.saving") : t("settings.servers.save")}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </Show>

      {/* Host identity: signed into the host token of every meeting you start. */}
      <form onSubmit={saveIdentity} class="mt-6 flex flex-col gap-2 border-t border-vt-border pt-4">
        <label class="text-sm text-vt-text-3">{t("settings.yourIdentity")}</label>
        <div class="flex gap-2">
          <input
            type="text"
            value={identity()}
            onInput={(e) => setIdentity(e.currentTarget.value)}
            class={`${field} flex-1`}
            placeholder="e.g. John Doe"
          />
          <button
            type="submit"
            disabled={busy()}
            class="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
          >
            {t("settings.servers.save")}
          </button>
        </div>
        <p class="text-xs text-vt-text-4">{t("settings.servers.identityHint")}</p>
      </form>

      <Show when={status()}>
        <div
          class={`mt-4 text-center text-sm ${status().startsWith("❌") ? "text-vt-danger" : "text-vt-success"}`}
        >
          {status()}
        </div>
      </Show>

      <Show when={undoAvailable()}>
        <div class="mt-2 flex justify-center">
          <button
            type="button"
            onClick={undoDelete}
            disabled={busy()}
            class="rounded-md border border-vt-border-strong px-3 py-1.5 text-xs font-medium text-vt-text transition hover:bg-vt-inset-hover disabled:opacity-50"
          >
            {t("settings.servers.undo")}
          </button>
        </div>
      </Show>

      <Show when={pendingDelete()}>
        <Modal
          title={t("settings.servers.removeTitle")}
          confirmText={t("settings.servers.remove")}
          onClose={() => setPendingDelete(null)}
          onConfirm={confirmDelete}
        >
          <p class="text-sm text-vt-text-2">{t("settings.servers.removeConfirm")}</p>
          <p class="mt-2 break-all font-mono text-xs text-vt-text-3">{pendingDelete().name}</p>
        </Modal>
      </Show>
    </div>
  );
}
