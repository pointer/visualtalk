import { createEffect, createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import { invoke } from '@tauri-apps/api/core';
import { useI18n } from '../i18n/I18nProvider';
import { FloatingField } from './FloatingField';
import { Modal } from './Modal';
import { errorMessage } from '../lib/errors';
import { parseContactFile } from '../lib/contactImport';
import { contactsCsvFilename, contactsToCsv } from '../lib/contactExport';
import {
    filterRows,
    isAnySelected,
    isEverySelected,
    pruneSelection,
    toggleAll,
    toggleId,
} from '../lib/contactSelection';

/**
 * The saved-contacts list with two faces:
 *
 *  - `mode="pick"` (Schedule dialog): a tick-box in front of every contact.
 *    The checked contacts are reported upward through `onSelectionChange`
 *    and merged into `normalize_invitees` at schedule time.
 *  - `mode="manage"` (Settings → Contacts): a check-box per row selects it for
 *    the bulk actions (delete selected, delete all), and every row can be
 *    edited or deleted on its own.
 *
 * Both modes share the add form, the filter box and the same Rust commands;
 * every mutation applies the list the command returns, so the UI never drifts
 * from settings.json. A contact without an address for the current delivery
 * method (email on desktop, phone on mobile) cannot be ticked in pick mode.
 */
export function SavedContacts(props) {
    const { t } = useI18n();
    const [contacts, setContacts] = createSignal([]);
    // Row selection. In pick mode these are the invitations; in manage mode
    // they are the rows "Delete selected" acts on.
    const [checked, setChecked] = createSignal([]);
    const [marked, setMarked] = createSignal([]);
    // Long address books need a way in: the filter narrows what is listed and
    // what "Select all" acts on, never what is saved.
    const [query, setQuery] = createSignal("");
    // Destructive action awaiting confirmation:
    // null | { kind: "selected" | "all", ids: string[], count: number }
    const [pending, setPending] = createSignal(null);
    const [exported, setExported] = createSignal("");
    const [error, setError] = createSignal("");
    const [draft, setDraft] = createSignal({ name: "", email: "", phone: "" });
    // The add/edit form lives in a dialog: null | { mode: "add" | "edit", id? }.
    // Its errors are shown inside it, since the page-level error line sits
    // behind the overlay, and `busy` keeps a double click from sending twice.
    const [dialog, setDialog] = createSignal(null);
    const [dialogError, setDialogError] = createSignal("");
    const [busy, setBusy] = createSignal(false);
    // Undo offer after deleting one contact: null | { name, email, phone }.
    const [undoContact, setUndoContact] = createSignal(null);
    let undoTimer = null;
    const [report, setReport] = createSignal(null);
    // null = "auto": manage mode opens expanded (you came here to see the
    // list); pick mode folds long lists so the schedule form stays short. A
    // manual toggle sticks until the panel is closed again.
    const [folded, setFolded] = createSignal(null);
    const isFolded = () => {
        const choice = folded();
        if (choice !== null) return choice;
        return manage() ? false : rows().length > 8;
    };

    // One-off invitees picked during this session: ticked like saved contacts
    // but badged "not saved" until promoted with the star button.
    const [adhoc, setAdhoc] = createSignal([]);
    let adhocSeq = 0;

    const rows = () => [
        ...contacts().map((contact) => ({ ...contact, saved: true })),
        ...adhoc(),
    ];

    const load = async () => {
        try {
            setContacts(await invoke("get_contacts"));
        } catch (err) {
            setError(errorMessage(err));
        }
    };
    onMount(load);

    // Escape closes the add/edit dialog (the delete confirmation is a `Modal`,
    // which handles Escape itself).
    onMount(() => {
        const onKey = (event) => {
            if (event.key === "Escape" && dialog()) closeDialog();
        };
        document.addEventListener("keydown", onKey);
        onCleanup(() => document.removeEventListener("keydown", onKey));
    });
    onCleanup(() => clearTimeout(undoTimer));

    const manage = () => props.mode === "manage";
    const addressFor = (contact) =>
        props.deliveryMethod === "sms" ? contact.phone : contact.email;
    const missingLabel = () =>
        props.deliveryMethod === "sms" ? t("contacts.missingPhone") : t("contacts.missingEmail");

    const reportSelection = (ids) => {
        props.onSelectionChange?.(rows().filter((row) => ids.includes(row.id)));
    };

    // The ids the row check-boxes currently hold: ticks to invite in pick mode,
    // rows to delete in manage mode.
    const selection = () => (manage() ? marked() : checked());
    const setSelection = (ids) => {
        if (manage()) {
            setMarked(ids);
            return;
        }
        setChecked(ids);
        reportSelection(ids);
    };

    // Apply the list a command returned, drop selections whose row is gone and
    // re-report the selection so the Schedule dialog never sends a stale one.
    const apply = (list) => {
        setContacts(list);
        const stillTicked = pruneSelection(checked(), rows());
        setChecked(stillTicked);
        setMarked(pruneSelection(marked(), rows()));
        reportSelection(stillTicked);
    };

    // ── Filter & selection (the rules live in lib/contactSelection.js) ──
    // Only what is on screen is listed and selectable — "Select all" must never
    // reach past the filter the user typed. A pick-mode row without an address
    // for the current delivery method stays unselectable.
    const visibleRows = () => filterRows(rows(), query());
    const canSelect = (row) => (manage() ? row.saved : Boolean(addressFor(row)));
    const selectableRows = () => visibleRows().filter(canSelect);
    const selectableIds = () => selectableRows().map((row) => row.id);
    const isSelected = (id) => selection().includes(id);
    const selectedCount = () => selection().length;
    const allVisibleSelected = () => isEverySelected(selection(), selectableIds());
    const someVisibleSelected = () => isAnySelected(selection(), selectableIds());

    const toggle = (id) => setSelection(toggleId(selection(), id));

    // Header box: select every selectable row on screen, or clear just those.
    const toggleAllVisible = () => setSelection(toggleAll(selection(), selectableIds()));
    const clearSelection = () => setSelection([]);

    // `indeterminate` is a DOM property with no attribute form, so it is set on
    // the element. Reading `isFolded()` keeps it correct after a re-expand.
    let selectAllBox;
    createEffect(() => {
        isFolded();
        if (selectAllBox) selectAllBox.indeterminate = someVisibleSelected() && !allVisibleSelected();
    });

    const openAdd = () => {
        setDraft({ name: "", email: "", phone: "" });
        setDialogError("");
        setDialog({ mode: "add" });
    };

    const startEdit = (contact) => {
        setDraft({ name: contact.name, email: contact.email, phone: contact.phone });
        setDialogError("");
        setDialog({ mode: "edit", id: contact.id });
    };

    const closeDialog = () => {
        setDialog(null);
        setDialogError("");
    };

    const submitDialog = async () => {
        const current = dialog();
        if (!current || busy()) return;
        setDialogError("");
        setBusy(true);
        try {
            if (current.mode === "edit") {
                apply(await invoke("update_contact", {
                    id: current.id,
                    name: draft().name,
                    email: draft().email,
                    phone: draft().phone,
                }));
                closeDialog();
                return;
            }
            const before = new Set(contacts().map((contact) => contact.id));
            const list = await invoke("add_contact", {
                name: draft().name,
                email: draft().email,
                phone: draft().phone,
            });
            apply(list);
            // In pick mode the new contact is ticked straight away: it was added
            // to be invited, and it would otherwise sit unticked in a long list.
            const added = list.find((contact) => !before.has(contact.id));
            if (!manage() && added) {
                const next = [...checked(), added.id];
                setChecked(next);
                reportSelection(next);
            }
            setDraft({ name: "", email: "", phone: "" });
            closeDialog();
        } catch (err) {
            setDialogError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };

    const remove = async (id) => {
        setError("");
        const victim = rows().find((row) => row.id === id);
        try {
            apply(await invoke("remove_contact", { id }));
            // Offer an Undo instead of a confirmation: the row is gone at once
            // and can be re-added from the copy held here for a few seconds.
            if (victim) {
                clearTimeout(undoTimer);
                setUndoContact({ name: victim.name, email: victim.email, phone: victim.phone });
                undoTimer = setTimeout(() => setUndoContact(null), 8000);
            }
        } catch (err) {
            setError(errorMessage(err));
        }
    };

    const undoRemove = async () => {
        const contact = undoContact();
        if (!contact || busy()) return;
        clearTimeout(undoTimer);
        setUndoContact(null);
        setError("");
        setBusy(true);
        try {
            apply(await invoke("add_contact", {
                name: contact.name,
                email: contact.email,
                phone: contact.phone,
            }));
        } catch (err) {
            setError(errorMessage(err));
        } finally {
            setBusy(false);
        }
    };

    // ── Bulk actions (manage mode) ──
    // Both destructive paths ask first: the address book is local-only, so a
    // deleted row is gone with no server copy to restore from.
    const requestDeleteSelected = () => {
        setError("");
        setPending({ kind: "selected", ids: marked(), count: marked().length });
    };

    const requestDeleteAll = () => {
        setError("");
        setPending({ kind: "all", ids: [], count: contacts().length });
    };

    const confirmDelete = async () => {
        const action = pending();
        if (!action) return;
        setPending(null);
        setError("");
        setExported("");
        try {
            apply(
                action.kind === "all"
                    ? await invoke("remove_all_contacts")
                    : await invoke("remove_contacts", { ids: action.ids }),
            );
        } catch (err) {
            setError(errorMessage(err));
        }
    };

    // Export the whole address book (not just the filtered rows) so the file is
    // a usable backup; `contactsToCsv` writes a header `import_contacts` reads.
    const exportCsv = async () => {
        setError("");
        setExported("");
        if (!contacts().length) {
            setError(t("contacts.exportEmpty"));
            return;
        }
        try {
            const path = await invoke("save_download", {
                filename: contactsCsvFilename(),
                data: Array.from(new TextEncoder().encode(contactsToCsv(contacts()))),
            });
            setExported(path);
        } catch (err) {
            setError(errorMessage(err));
        }
    };

    // Bulk import (CSV / vCard): the file is parsed in the webview, then Rust
    // validates, normalises and dedupes; the list is re-read from the store.
    const handleImportFile = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setError("");
        setReport(null);
        try {
            const text = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result || ""));
                reader.onerror = () => reject(reader.error);
                reader.readAsText(file);
            });
            const drafts = parseContactFile(text, file.name);
            if (!drafts.length) {
                setError(t("contacts.importEmpty"));
                return;
            }
            setReport(await invoke("import_contacts", { drafts }));
            await load();
        } catch (err) {
            setError(errorMessage(err));
        }
    };

    // Fold validated addresses into the ticked selection: an existing saved or
    // ad-hoc row is ticked, an unknown address becomes a ticked ad-hoc row.
    const absorbAddresses = (addresses) => {
        const nextAdhoc = [...adhoc()];
        const nextChecked = [...checked()];
        for (const address of addresses) {
            const match = rows().find((row) =>
                props.deliveryMethod === "sms"
                    ? row.phone === address
                    : row.email.toLowerCase() === address.toLowerCase(),
            );
            if (match) {
                if (!nextChecked.includes(match.id)) nextChecked.push(match.id);
                continue;
            }
            adhocSeq += 1;
            const id = `adhoc-${adhocSeq}`;
            nextAdhoc.push(
                props.deliveryMethod === "sms"
                    ? { id, name: "", email: "", phone: address, saved: false }
                    : { id, name: "", email: address, phone: "", saved: false },
            );
            nextChecked.push(id);
        }
        setAdhoc(nextAdhoc);
        setChecked(nextChecked);
        reportSelection(nextChecked);
    };

    const supportsContactPicker = () =>
        typeof navigator !== "undefined" &&
        typeof navigator.contacts?.select === "function" &&
        typeof navigator.contacts?.getProperties === "function";

    const handleChooseContacts = async () => {
        setError("");
        try {
            const picker = navigator.contacts;
            const property = props.deliveryMethod === "sms" ? "tel" : "email";
            const properties = await picker.getProperties();
            if (!properties.includes(property)) {
                setError(t("schedule.contactsNoRecipients"));
                return;
            }
            const picked = await picker.select([property], { multiple: true });
            if (!picked.length) return;
            const addresses = await invoke("normalize_invitees", {
                rawRecipients: "",
                contacts: picked,
                deliveryMethod: props.deliveryMethod,
            });
            absorbAddresses(addresses);
        } catch (err) {
            if (err?.name === "AbortError") return;
            setError(err?.toString?.().replace(/^Error: /, "") || t("schedule.contactsPickerFailed"));
        }
    };

    const removeAdhoc = (id) => {
        setAdhoc(adhoc().filter((row) => row.id !== id));
        const next = checked().filter((tick) => tick !== id);
        setChecked(next);
        reportSelection(next);
    };

    // Promote a one-off address into the saved list, keeping it ticked.
    const saveAdhoc = async (row) => {
        setError("");
        try {
            const list = await invoke("add_contact", { name: "", email: row.email, phone: row.phone });
            removeAdhoc(row.id);
            apply(list);
            const promoted = list.find((contact) =>
                props.deliveryMethod === "sms"
                    ? contact.phone === row.phone
                    : contact.email.toLowerCase() === row.email.toLowerCase(),
            );
            if (promoted) {
                const next = [...checked(), promoted.id];
                setChecked(next);
                reportSelection(next);
            }
        } catch (err) {
            setError(errorMessage(err));
        }
    };

    const field = (key) => (value) => setDraft({ ...draft(), [key]: value });

    return (
        <div class="space-y-3">
            <Show when={!manage()}>
                <p class="text-xs text-vt-text-4">{t("contacts.pickHint")}</p>
            </Show>

            <Show
                when={contacts().length > 0}
                fallback={<p class="text-sm text-vt-text-4">{t("contacts.empty")}</p>}
            >
                <button
                    type="button"
                    onClick={() => setFolded(!isFolded())}
                    aria-expanded={!isFolded()}
                    class="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left text-xs font-semibold uppercase tracking-wider text-vt-text-3 transition hover:text-vt-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500"
                >
                    <span aria-hidden="true">{isFolded() ? "▸" : "▾"}</span>
                    {t("contacts.listTitle", { count: rows().length })}
                </button>
                <Show when={!isFolded()}>
                {/* Filter + per-view selection. Typing narrows the list and
                    limits "Select all" to what is on screen; nothing is ever
                    deleted by the filter itself. */}
                <div class="mt-2 flex flex-wrap items-center gap-2">
                    <input
                        type="search"
                        value={query()}
                        onInput={(event) => setQuery(event.currentTarget.value)}
                        placeholder={t("contacts.search")}
                        aria-label={t("contacts.search")}
                        class="min-w-0 flex-1 rounded-md border border-vt-border-strong bg-vt-well px-3 py-1.5 text-sm text-vt-text placeholder-vt-text-4 focus:border-blue-500 focus:outline-none"
                    />
                    <Show when={selectedCount() > 0}>
                        <span class="text-xs text-vt-text-3">
                            {t("contacts.selectedCount", { count: selectedCount() })}
                        </span>
                        <button
                            type="button"
                            onClick={clearSelection}
                            class="rounded-md px-2 py-1 text-xs font-medium text-vt-text-3 transition hover:bg-vt-inset hover:text-vt-text"
                        >
                            {t("contacts.clearSelection")}
                        </button>
                    </Show>
                </div>
                <label class="mt-1.5 flex cursor-pointer items-center gap-2 px-3 text-xs font-medium text-vt-text-3">
                    <input
                        ref={selectAllBox}
                        type="checkbox"
                        class="h-4 w-4 shrink-0 accent-blue-600 disabled:opacity-40"
                        checked={allVisibleSelected()}
                        disabled={selectableRows().length === 0}
                        onChange={toggleAllVisible}
                    />
                    {t("contacts.selectAll")}
                </label>
                <ul class="mt-1.5 space-y-1.5">
                    <For each={visibleRows()}>
                        {(contact) => (
                            <li class="flex items-center gap-2 rounded-md border border-vt-border bg-vt-well px-3 py-2 text-sm text-vt-text-2">
                                <input
                                    type="checkbox"
                                    class="h-4 w-4 shrink-0 accent-blue-600 disabled:opacity-40"
                                    checked={isSelected(contact.id)}
                                    disabled={!canSelect(contact)}
                                    title={canSelect(contact) ? undefined : missingLabel()}
                                    onChange={() => toggle(contact.id)}
                                    aria-label={t("contacts.selectRow", {
                                        name:
                                            contact.name ||
                                            addressFor(contact) ||
                                            contact.email ||
                                            contact.phone,
                                    })}
                                />
                                <span class="min-w-0 flex-1 truncate">
                                    <span class="font-medium">
                                        {contact.name || addressFor(contact) || contact.email || contact.phone}
                                    </span>
                                    <span class="ml-2 text-xs text-vt-text-4">
                                        {addressFor(contact) || missingLabel()}
                                        <Show when={manage()}>
                                            {" · "}{contact.email || "—"}{" · "}{contact.phone || "—"}
                                        </Show>
                                    </span>
                                </span>
                                <Show when={!contact.saved}>
                                    <span class="shrink-0 rounded bg-vt-inset px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-vt-text-3">
                                        {t("contacts.notSaved")}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => saveAdhoc(contact)}
                                        aria-label={t("contacts.saveToContacts")}
                                        title={t("contacts.saveToContacts")}
                                        class="shrink-0 rounded px-2 py-1 text-xs text-vt-text-3 transition hover:bg-vt-inset hover:text-vt-text"
                                    >
                                        ★
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => removeAdhoc(contact.id)}
                                        aria-label={t("contacts.delete")}
                                        class="shrink-0 rounded px-2 py-1 text-xs text-vt-text-3 transition hover:bg-vt-inset hover:text-vt-danger"
                                    >
                                        ✕
                                    </button>
                                </Show>
                                <Show when={manage()}>
                                    <button
                                        type="button"
                                        onClick={() => startEdit(contact)}
                                        class="shrink-0 rounded px-2 py-1 text-xs text-vt-text-3 transition hover:bg-vt-inset hover:text-vt-text"
                                    >
                                        {t("contacts.edit")}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => remove(contact.id)}
                                        class="shrink-0 rounded px-2 py-1 text-xs text-vt-text-3 transition hover:bg-vt-inset hover:text-vt-danger"
                                    >
                                        {t("contacts.delete")}
                                    </button>
                                </Show>
                            </li>
                        )}
                    </For>
                </ul>
                <Show when={visibleRows().length === 0}>
                    <p role="status" class="px-3 py-2 text-sm text-vt-text-4">
                        {t("contacts.noMatches", { query: query().trim() })}
                    </p>
                </Show>
                </Show>
            </Show>

            <div class="flex flex-wrap items-center gap-3">
                <button
                    type="button"
                    onClick={openAdd}
                    class="rounded-md border border-vt-border-strong px-3 py-1.5 text-sm font-medium text-vt-text transition hover:bg-vt-inset-hover"
                >
                    {t("contacts.add")}
                </button>
                <Show when={!manage() && supportsContactPicker()}>
                    <button
                        type="button"
                        onClick={handleChooseContacts}
                        class="rounded-md border border-vt-border-strong px-3 py-1.5 text-sm font-medium text-vt-text transition hover:bg-vt-inset-hover"
                    >
                        {t("schedule.chooseContacts")}
                    </button>
                </Show>
                <Show when={error()}>
                    <p role="alert" class="text-xs text-vt-warn">{error()}</p>
                </Show>
                <Show when={undoContact()}>
                    <span class="flex items-center gap-2 text-xs text-vt-text-3">
                        {t("contacts.deleted")}
                        <button
                            type="button"
                            onClick={undoRemove}
                            disabled={busy()}
                            class="rounded-md border border-vt-border-strong px-2.5 py-1 text-xs font-medium text-vt-text transition hover:bg-vt-inset-hover disabled:opacity-50"
                        >
                            {t("contacts.undo")}
                        </button>
                    </span>
                </Show>
            </div>

            {/* Add / edit dialog — the contact list stays visible behind it. */}
            <Show when={dialog()}>
                <div
                    class="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
                    onClick={closeDialog}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="contact-dialog-title"
                        class="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-vt-border-soft bg-vt-surface-2 shadow-2xl"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div class="flex shrink-0 items-center justify-between border-b border-vt-border-soft px-6 py-4">
                            <h3 id="contact-dialog-title" class="text-lg font-semibold text-vt-text">
                                {dialog().mode === "edit" ? t("contacts.editTitle") : t("contacts.add")}
                            </h3>
                            <button
                                type="button"
                                aria-label={t("common.close")}
                                onClick={closeDialog}
                                class="shrink-0 text-vt-text-3 transition hover:text-vt-text"
                            >
                                <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        <form
                            class="flex min-h-0 flex-1 flex-col"
                            onSubmit={(event) => {
                                event.preventDefault();
                                submitDialog();
                            }}
                        >
                            <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-6">
                                <FloatingField id="contact-dialog-name" label={t("contacts.name")} value={draft().name} onInput={field("name")} autofocus />
                                <FloatingField id="contact-dialog-email" label={t("contacts.email")} type="email" value={draft().email} onInput={field("email")} />
                                <FloatingField id="contact-dialog-phone" label={t("contacts.phone")} type="tel" value={draft().phone} onInput={field("phone")} />
                                <Show when={dialogError()}>
                                    <p role="alert" class="text-xs text-vt-warn">{dialogError()}</p>
                                </Show>
                            </div>
                            <div class="flex shrink-0 items-center justify-end gap-2 border-t border-vt-border-soft bg-vt-surface-2 px-6 py-4">
                                <button
                                    type="button"
                                    onClick={closeDialog}
                                    class="px-4 py-2 text-sm font-medium text-vt-text-3 transition hover:text-vt-text"
                                >
                                    {t("common.cancel")}
                                </button>
                                <button
                                    type="submit"
                                    disabled={busy()}
                                    class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
                                >
                                    {busy()
                                        ? t("settings.saving")
                                        : dialog().mode === "edit"
                                            ? t("contacts.save")
                                            : t("contacts.add")}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </Show>

            <Show when={manage()}>
                <div class="flex flex-wrap items-center gap-3 border-t border-vt-border pt-3">
                    <label class="cursor-pointer rounded-md border border-vt-border-strong px-3 py-1.5 text-sm font-medium text-vt-text transition hover:bg-vt-inset-hover">
                        {t("contacts.import")}
                        <input
                            type="file"
                            accept=".csv,.vcf,.txt,text/csv,text/vcard,text/plain"
                            class="hidden"
                            onChange={handleImportFile}
                        />
                    </label>
                    {/* Export is the backup half of import: both speak the same
                        `name,email,phone` CSV, so a file written here imports
                        back on any device. */}
                    <button
                        type="button"
                        onClick={exportCsv}
                        disabled={contacts().length === 0}
                        class="rounded-md border border-vt-border-strong px-3 py-1.5 text-sm font-medium text-vt-text transition hover:bg-vt-inset-hover disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                        {t("contacts.export")}
                    </button>
                    <Show when={selectedCount() > 0}>
                        <button
                            type="button"
                            onClick={requestDeleteSelected}
                            class="rounded-md border border-red-500/50 px-3 py-1.5 text-sm font-medium text-vt-danger-text transition hover:bg-red-500/10"
                        >
                            {t("contacts.deleteSelected", { count: selectedCount() })}
                        </button>
                    </Show>
                    <Show when={contacts().length > 0}>
                        <button
                            type="button"
                            onClick={requestDeleteAll}
                            class="rounded-md px-3 py-1.5 text-sm font-medium text-vt-danger-text transition hover:bg-red-500/10 hover:text-vt-danger-text"
                        >
                            {t("contacts.deleteAll")}
                        </button>
                    </Show>
                </div>
                <Show when={exported()}>
                    <p role="status" class="text-xs text-vt-text-3">
                        {t("contacts.exported", { path: exported() })}
                    </p>
                </Show>
                <Show when={report()}>
                    <p role="status" class="text-xs text-vt-text-3">
                        {t("contacts.importSummary", {
                            added: report().added,
                            duplicates: report().duplicates,
                            invalid: report().invalid.length,
                        })}
                    </p>
                </Show>
                <Show when={report()?.invalid?.length > 0}>
                    <ul class="max-h-24 space-y-0.5 overflow-y-auto text-xs text-vt-warn">
                        <For each={report().invalid}>
                            {(line) => <li>{line}</li>}
                        </For>
                    </ul>
                </Show>
            </Show>

            {/* Deleting a contact is final — everything here is local-only, so
                there is no server copy to restore from. Hence a confirm step,
                and a hint pointing at Export as the backup. */}
            <Show when={pending()}>
                <Modal
                    title={
                        pending().kind === "all"
                            ? t("contacts.deleteAllTitle")
                            : t("contacts.deleteSelectedTitle")
                    }
                    confirmText={t("contacts.deleteConfirm")}
                    onClose={() => setPending(null)}
                    onConfirm={confirmDelete}
                >
                    <p class="text-sm text-vt-text-2">
                        {pending().kind === "all"
                            ? t("contacts.deleteAllMessage", { count: pending().count })
                            : t("contacts.deleteSelectedMessage", { count: pending().count })}
                    </p>
                    <p class="mt-3 text-xs text-vt-text-4">{t("contacts.deleteHint")}</p>
                </Modal>
            </Show>
        </div>
    );
}
