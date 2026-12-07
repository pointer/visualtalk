import { createSignal, For, onMount, Show } from 'solid-js';
import { invoke } from '@tauri-apps/api/core';
import { useI18n } from '../i18n/I18nProvider';
import { FloatingField } from './FloatingField';
import { errorMessage } from '../lib/errors';
import { parseContactFile } from '../lib/contactImport';

/**
 * The saved-contacts list with two faces:
 *
 *  - `mode="pick"` (Schedule dialog): a tick-box in front of every contact.
 *    The checked contacts are reported upward through `onSelectionChange`
 *    and merged into `normalize_invitees` at schedule time.
 *  - `mode="manage"` (Settings → Contacts): edit and delete rows.
 *
 * Both modes share the add form and the same Rust commands; every mutation
 * applies the list the command returns, so the UI never drifts from
 * settings.json. A contact without an address for the current delivery
 * method (email on desktop, phone on mobile) cannot be ticked.
 */
export function SavedContacts(props) {
    const { t } = useI18n();
    const [contacts, setContacts] = createSignal([]);
    const [checked, setChecked] = createSignal([]);
    const [error, setError] = createSignal("");
    const [draft, setDraft] = createSignal({ name: "", email: "", phone: "" });
    const [editingId, setEditingId] = createSignal("");
    const [editDraft, setEditDraft] = createSignal({ name: "", email: "", phone: "" });
    const [report, setReport] = createSignal(null);
    // null = "auto": fold long lists, expand short ones. A manual toggle
    // sticks until the panel is closed again.
    const [folded, setFolded] = createSignal(null);
    const isFolded = () => {
        const choice = folded();
        return choice === null ? rows().length > 8 : choice;
    };

    // One-off invitees typed or picked during this session: ticked like saved
    // contacts but badged "not saved" until promoted with the star button.
    const [adhoc, setAdhoc] = createSignal([]);
    const [quick, setQuick] = createSignal("");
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

    const manage = () => props.mode === "manage";
    const addressFor = (contact) =>
        props.deliveryMethod === "sms" ? contact.phone : contact.email;
    const missingLabel = () =>
        props.deliveryMethod === "sms" ? t("contacts.missingPhone") : t("contacts.missingEmail");

    const reportSelection = (ids) => {
        props.onSelectionChange?.(rows().filter((row) => ids.includes(row.id)));
    };

    // Apply the list a command returned, drop ticks whose row is gone and
    // re-report the selection so the Schedule dialog never sends a stale one.
    const apply = (list) => {
        setContacts(list);
        const stillThere = checked().filter((id) => rows().some((row) => row.id === id));
        setChecked(stillThere);
        reportSelection(stillThere);
    };

    const toggle = (id) => {
        const next = checked().includes(id)
            ? checked().filter((tick) => tick !== id)
            : [...checked(), id];
        setChecked(next);
        reportSelection(next);
    };

    const submitAdd = async () => {
        setError("");
        try {
            apply(await invoke("add_contact", {
                name: draft().name,
                email: draft().email,
                phone: draft().phone,
            }));
            setDraft({ name: "", email: "", phone: "" });
        } catch (err) {
            setError(errorMessage(err));
        }
    };

    const startEdit = (contact) => {
        setEditingId(contact.id);
        setEditDraft({ name: contact.name, email: contact.email, phone: contact.phone });
    };

    const submitEdit = async () => {
        setError("");
        try {
            apply(await invoke("update_contact", {
                id: editingId(),
                name: editDraft().name,
                email: editDraft().email,
                phone: editDraft().phone,
            }));
            setEditingId("");
        } catch (err) {
            setError(errorMessage(err));
        }
    };

    const remove = async (id) => {
        setError("");
        try {
            apply(await invoke("remove_contact", { id }));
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

    // One-off guests: type or paste addresses (comma / semicolon / newline
    // separated); `normalize_invitees` splits and validates them exactly as
    // the old free-text box did, but nothing is stored unless starred.
    const submitQuickAdd = async () => {
        const raw = quick().trim();
        if (!raw) return;
        setError("");
        try {
            const addresses = await invoke("normalize_invitees", {
                rawRecipients: raw,
                contacts: [],
                deliveryMethod: props.deliveryMethod,
            });
            absorbAddresses(addresses);
            setQuick("");
        } catch (err) {
            setError(errorMessage(err));
        }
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
    const editField = (key) => (value) => setEditDraft({ ...editDraft(), [key]: value });

    return (
        <div class="space-y-3">
            <Show when={!manage()}>
                <p class="text-xs text-gray-500">{t("contacts.pickHint")}</p>
                <form
                    class="flex items-center gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        submitQuickAdd();
                    }}
                >
                    <input
                        type="text"
                        value={quick()}
                        onInput={(event) => setQuick(event.currentTarget.value)}
                        placeholder={t("contacts.quickAdd")}
                        autocomplete={props.deliveryMethod === "sms" ? "tel" : "email"}
                        inputmode={props.deliveryMethod === "sms" ? "tel" : "email"}
                        class="min-w-0 flex-1 rounded-md border border-[#404040] bg-[#191919] px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
                    />
                    <button
                        type="submit"
                        class="shrink-0 rounded-md border border-[#404040] px-3 py-2 text-sm font-medium text-white transition hover:bg-[#292929]"
                    >
                        {t("contacts.add")}
                    </button>
                    <Show when={supportsContactPicker()}>
                        <button
                            type="button"
                            onClick={handleChooseContacts}
                            class="shrink-0 rounded-md border border-[#404040] px-3 py-2 text-sm font-medium text-white transition hover:bg-[#292929]"
                        >
                            {t("schedule.chooseContacts")}
                        </button>
                    </Show>
                </form>
            </Show>

            <Show
                when={contacts().length > 0}
                fallback={<p class="text-sm text-gray-500">{t("contacts.empty")}</p>}
            >
                <button
                    type="button"
                    onClick={() => setFolded(!isFolded())}
                    aria-expanded={!isFolded()}
                    class="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left text-xs font-semibold uppercase tracking-wider text-gray-400 transition hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500"
                >
                    <span aria-hidden="true">{isFolded() ? "▸" : "▾"}</span>
                    {t("contacts.listTitle", { count: rows().length })}
                </button>
                <Show when={!isFolded()}>
                <ul class="mt-1.5 space-y-1.5">
                    <For each={rows()}>
                        {(contact) => (
                            <li class="flex items-center gap-2 rounded-md border border-[#2a2a2a] bg-[#191919] px-3 py-2 text-sm text-gray-200">
                                <Show
                                    when={!manage()}
                                    fallback={<span aria-hidden="true" class="px-1 text-gray-600">•</span>}
                                >
                                    <input
                                        type="checkbox"
                                        class="h-4 w-4 shrink-0 accent-blue-600 disabled:opacity-40"
                                        checked={checked().includes(contact.id)}
                                        disabled={!addressFor(contact)}
                                        onChange={() => toggle(contact.id)}
                                    />
                                </Show>
                                <span class="min-w-0 flex-1 truncate">
                                    <span class="font-medium">
                                        {contact.name || addressFor(contact) || contact.email || contact.phone}
                                    </span>
                                    <span class="ml-2 text-xs text-gray-500">
                                        {addressFor(contact) || missingLabel()}
                                        <Show when={manage()}>
                                            {" · "}{contact.email || "—"}{" · "}{contact.phone || "—"}
                                        </Show>
                                    </span>
                                </span>
                                <Show when={!contact.saved}>
                                    <span class="shrink-0 rounded bg-[#2a2a2a] px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-gray-400">
                                        {t("contacts.notSaved")}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => saveAdhoc(contact)}
                                        aria-label={t("contacts.saveToContacts")}
                                        title={t("contacts.saveToContacts")}
                                        class="shrink-0 rounded px-2 py-1 text-xs text-gray-400 transition hover:bg-[#2a2a2a] hover:text-white"
                                    >
                                        ★
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => removeAdhoc(contact.id)}
                                        aria-label={t("contacts.delete")}
                                        class="shrink-0 rounded px-2 py-1 text-xs text-gray-400 transition hover:bg-[#2a2a2a] hover:text-red-400"
                                    >
                                        ✕
                                    </button>
                                </Show>
                                <Show when={manage()}>
                                    <button
                                        type="button"
                                        onClick={() => startEdit(contact)}
                                        class="shrink-0 rounded px-2 py-1 text-xs text-gray-400 transition hover:bg-[#2a2a2a] hover:text-white"
                                    >
                                        {t("contacts.edit")}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => remove(contact.id)}
                                        class="shrink-0 rounded px-2 py-1 text-xs text-gray-400 transition hover:bg-[#2a2a2a] hover:text-red-400"
                                    >
                                        {t("contacts.delete")}
                                    </button>
                                </Show>
                            </li>
                        )}
                    </For>
                </ul>
                </Show>
            </Show>

            <Show when={manage() && editingId()}>
                <div class="grid grid-cols-1 gap-3 rounded-md border border-[#2a2a2a] bg-[#191919] p-3 sm:grid-cols-3">
                    <FloatingField id="contact-edit-name" label={t("contacts.name")} value={editDraft().name} onInput={editField("name")} />
                    <FloatingField id="contact-edit-email" label={t("contacts.email")} type="email" value={editDraft().email} onInput={editField("email")} />
                    <FloatingField id="contact-edit-phone" label={t("contacts.phone")} type="tel" value={editDraft().phone} onInput={editField("phone")} />
                    <div class="flex gap-2 sm:col-span-3">
                        <button
                            type="button"
                            onClick={submitEdit}
                            class="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-500"
                        >
                            {t("contacts.save")}
                        </button>
                        <button
                            type="button"
                            onClick={() => setEditingId("")}
                            class="rounded-md px-3 py-1.5 text-sm font-medium text-gray-300 transition hover:bg-[#2a2a2a] hover:text-white"
                        >
                            {t("common.cancel")}
                        </button>
                    </div>
                </div>
            </Show>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <FloatingField id="contact-add-name" label={t("contacts.name")} value={draft().name} onInput={field("name")} />
                <FloatingField id="contact-add-email" label={t("contacts.email")} type="email" value={draft().email} onInput={field("email")} />
                <FloatingField id="contact-add-phone" label={t("contacts.phone")} type="tel" value={draft().phone} onInput={field("phone")} />
            </div>
            <div class="flex items-center gap-3">
                <button
                    type="button"
                    onClick={submitAdd}
                    class="rounded-md border border-[#404040] px-3 py-1.5 text-sm font-medium text-white transition hover:bg-[#292929]"
                >
                    {t("contacts.add")}
                </button>
                <Show when={error()}>
                    <p role="alert" class="text-xs text-amber-300">{error()}</p>
                </Show>
            </div>

            <Show when={manage()}>
                <div class="flex flex-wrap items-center gap-3">
                    <label class="cursor-pointer rounded-md border border-[#404040] px-3 py-1.5 text-sm font-medium text-white transition hover:bg-[#292929]">
                        {t("contacts.import")}
                        <input
                            type="file"
                            accept=".csv,.vcf,.txt,text/csv,text/vcard,text/plain"
                            class="hidden"
                            onChange={handleImportFile}
                        />
                    </label>
                    <Show when={report()}>
                        <p role="status" class="text-xs text-gray-400">
                            {t("contacts.importSummary", {
                                added: report().added,
                                duplicates: report().duplicates,
                                invalid: report().invalid.length,
                            })}
                        </p>
                    </Show>
                </div>
                <Show when={report()?.invalid?.length > 0}>
                    <ul class="max-h-24 space-y-0.5 overflow-y-auto text-xs text-amber-300">
                        <For each={report().invalid}>
                            {(line) => <li>{line}</li>}
                        </For>
                    </ul>
                </Show>
            </Show>
        </div>
    );
}
