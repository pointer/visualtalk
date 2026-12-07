/**
 * Bulk contact import: parse CSV / TSV / semicolon-CSV and vCard (.vcf) text
 * into `{name, email, phone}` drafts for the Rust `import_contacts` command.
 *
 * Parsing lives here (no new dependency); validation, normalisation and
 * dedupe stay in Rust (`commands/contacts.rs`), so the invite rules remain
 * the single source of truth and a ticked imported contact can never fail
 * at schedule time.
 *
 * Supported inputs, in practice:
 *  - Gmail / Outlook / Proton CSV exports (comma, semicolon or tab separated,
 *    quoted fields, with or without a header row);
 *  - Apple / Google vCard exports (.vcf, FN/N/EMAIL/TEL, folded lines);
 *  - header-less dumps: each row is sniffed (cell with "@" = email, cell of
 *    7-15 digits = phone, first leftover cell = name).
 */

/**
 * Parse one exported address-book file.
 * @param {string} text - Raw file content (UTF-8, BOM tolerated).
 * @param {string} [filename] - Used to prefer vCard parsing for `.vcf`.
 * @returns {{name: string, email: string, phone: string}[]} Drafts; rows
 *   without any address are dropped here, invalid addresses are reported by
 *   Rust on import.
 */
export function parseContactFile(text, filename = "") {
    const clean = stripBom(text);
    if (/\.vcf$/i.test(filename) || /BEGIN:VCARD/i.test(clean)) {
        return parseVCard(clean);
    }
    return parseCsv(clean);
}

function stripBom(text) {
    return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

// ── CSV / TSV / semicolon ────────────────────────────────────────────────────

function countOutsideQuotes(line, character) {
    let count = 0;
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') i++;
            else inQuotes = !inQuotes;
        } else if (ch === character && !inQuotes) {
            count++;
        }
    }
    return count;
}

function detectDelimiter(text) {
    const end = text.search(/\r?\n/);
    const line = end === -1 ? text : text.slice(0, end);
    const ranked = [",", ";", "\t"]
        .map((delimiter) => [delimiter, countOutsideQuotes(line, delimiter)])
        .sort((a, b) => b[1] - a[1]);
    return ranked[0][1] > 0 ? ranked[0][0] : ",";
}

/** RFC-4180-enough tokenizer: quoted fields, doubled quotes, embedded newlines. */
function tokenize(text, delimiter) {
    const rows = [];
    let row = [];
    let cell = "";
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (inQuotes) {
            if (ch === '"') {
                if (text[i + 1] === '"') {
                    cell += '"';
                    i++;
                } else {
                    inQuotes = false;
                }
            } else {
                cell += ch;
            }
        } else if (ch === '"') {
            inQuotes = true;
        } else if (ch === delimiter) {
            row.push(cell);
            cell = "";
        } else if (ch === "\n" || ch === "\r") {
            if (ch === "\r" && text[i + 1] === "\n") i++;
            row.push(cell);
            cell = "";
            rows.push(row);
            row = [];
        } else {
            cell += ch;
        }
    }
    row.push(cell);
    rows.push(row);
    return rows;
}

/** Column indexes from a header row, or null when the row is not a header. */
function headerIndexes(cells) {
    const indexes = { name: -1, email: -1, phone: -1 };
    cells.forEach((raw, index) => {
        const cell = raw.toLowerCase().replace(/[^a-z]/g, "");
        if (!cell) return;
        if (indexes.email === -1 && cell.includes("email")) indexes.email = index;
        else if (
            indexes.phone === -1 &&
            (cell.includes("phone") || cell.includes("mobile") || cell.includes("tel"))
        ) {
            indexes.phone = index;
        } else if (indexes.name === -1 && (cell.includes("name") || cell === "fn")) {
            indexes.name = index;
        }
    });
    const found = [indexes.name, indexes.email, indexes.phone].filter((i) => i !== -1).length;
    return found >= 2 ? indexes : null;
}

/** Header-less row: sniff which cell is the email, the phone, then the name. */
function sniffRow(cells) {
    const values = cells.map((cell) => cell.trim()).filter((cell) => cell !== "");
    if (!values.length) return null;
    let email = "";
    let phone = "";
    const emailAt = values.findIndex((value) => value.includes("@"));
    if (emailAt !== -1) {
        email = values[emailAt];
        values.splice(emailAt, 1);
    }
    const phoneAt = values.findIndex(
        (value) => /^[+()\d\s.\-]+$/.test(value) && (value.match(/\d/g) || []).length >= 7,
    );
    if (phoneAt !== -1) {
        phone = values[phoneAt];
        values.splice(phoneAt, 1);
    }
    if (!email && !phone) return null;
    return { name: values[0] || "", email, phone };
}

function parseCsv(text) {
    const rows = tokenize(text, detectDelimiter(text));
    const drafts = [];
    let indexes = null;
    rows.forEach((cells, rowIndex) => {
        const trimmed = cells.map((cell) => cell.trim());
        if (trimmed.every((cell) => cell === "")) return;
        if (rowIndex === 0) {
            const header = headerIndexes(trimmed);
            if (header) {
                indexes = header;
                return;
            }
        }
        if (indexes) {
            const draft = {
                name: indexes.name >= 0 ? trimmed[indexes.name] || "" : "",
                email: indexes.email >= 0 ? trimmed[indexes.email] || "" : "",
                phone: indexes.phone >= 0 ? trimmed[indexes.phone] || "" : "",
            };
            if (draft.name || draft.email || draft.phone) drafts.push(draft);
        } else {
            const draft = sniffRow(trimmed);
            if (draft) drafts.push(draft);
        }
    });
    return drafts;
}

// ── vCard ────────────────────────────────────────────────────────────────────

function unescapeVCard(value) {
    return value
        .replace(/\\n/gi, " ")
        .replace(/\\,/g, ",")
        .replace(/\\;/g, ";")
        .replace(/\\\\/g, "\\")
        .trim();
}

function parseVCard(text) {
    // Unfold continuation lines (RFC 6350 §3.2) before looking at properties.
    const unfolded = text.replace(/\r?\n[ \t]/g, "");
    const drafts = [];
    let current = null;
    for (const rawLine of unfolded.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (/^BEGIN:VCARD$/i.test(line)) {
            current = { fn: "", n: "", email: "", phone: "" };
            continue;
        }
        if (/^END:VCARD$/i.test(line)) {
            if (current && (current.email || current.phone)) {
                drafts.push({
                    name: current.fn || current.n,
                    email: current.email,
                    phone: current.phone,
                });
            }
            current = null;
            continue;
        }
        if (!current) continue;
        const colon = line.indexOf(":");
        if (colon === -1) continue;
        const prop = line.slice(0, colon).split(";")[0].toUpperCase();
        const value = unescapeVCard(line.slice(colon + 1));
        if (prop === "FN" && !current.fn) current.fn = value;
        else if (prop === "N" && !current.n) {
            const [last, first] = value.split(";");
            current.n = [first, last].map((part) => (part || "").trim()).filter(Boolean).join(" ");
        } else if (prop === "EMAIL" && !current.email) current.email = value;
        else if (prop === "TEL" && !current.phone) current.phone = value;
    }
    return drafts;
}
