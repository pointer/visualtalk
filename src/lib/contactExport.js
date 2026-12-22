/**
 * Saved-contact export: write the local address book as CSV that
 * `parseContactFile` reads back in (and therefore `import_contacts` accepts),
 * so "Export to CSV" in Settings → Contacts is a real backup rather than a
 * one-way dump.
 *
 * The `name,email,phone` header is deliberate: it is one of the layouts
 * `headerIndexes` recognises by name, so a round trip never depends on content
 * sniffing. Quoting is RFC 4180 (wrap in double quotes, double an inner quote)
 * because names legitimately carry commas — `"Doe, Jane"`.
 *
 * Everything here is pure; the file is written by the Rust `save_download`
 * command, which already picks a unique path under Downloads/VisualTalk.
 */

const HEADER = ["name", "email", "phone"];

/** Quote one CSV cell only when it needs it. */
function quoteCell(value) {
    const text = value == null ? "" : String(value);
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * Serialise saved contacts to CSV text.
 * @param {{name?: string, email?: string, phone?: string}[]} contacts
 * @returns {string} CRLF-joined CSV with a trailing newline.
 */
export function contactsToCsv(contacts) {
    const rows = [HEADER, ...(contacts || []).map((contact) => [contact.name, contact.email, contact.phone])];
    // Trailing newline: every CSV writer emits one and it keeps `wc -l` honest.
    return rows.map((cells) => cells.map(quoteCell).join(",")).join("\r\n") + "\r\n";
}

/**
 * Backup filename, e.g. `visualtalk-contacts-2026-12-22.csv`. Local date parts,
 * not `toISOString()`, so an export just after midnight keeps the user's date.
 * @param {Date} [date]
 * @returns {string}
 */
export function contactsCsvFilename(date = new Date()) {
    const pad = (value) => String(value).padStart(2, "0");
    const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    return `visualtalk-contacts-${stamp}.csv`;
}
