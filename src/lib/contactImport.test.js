import assert from "node:assert/strict";
import { test } from "node:test";
import { parseContactFile } from "./contactImport.js";

test("gmail-style CSV with a quoted comma keeps the name intact", () => {
    const csv = 'Name,Email,Phone 1 - Value\n"Doe, Jane",jane@example.com,+1 415 555 0100\n';
    assert.deepEqual(parseContactFile(csv, "contacts.csv"), [
        { name: "Doe, Jane", email: "jane@example.com", phone: "+1 415 555 0100" },
    ]);
});

test("semicolon-separated Outlook export is detected from the header", () => {
    const csv = "Name;E-mail Address;Mobile Phone\r\nBob;bob@example.com;+33612345678\r\n";
    assert.deepEqual(parseContactFile(csv, "outlook.csv"), [
        { name: "Bob", email: "bob@example.com", phone: "+33612345678" },
    ]);
});

test("header-less rows are sniffed by content", () => {
    const csv = "Alice,alice@example.com,+44 20 7946 0000\n\n,,\n";
    assert.deepEqual(parseContactFile(csv, "dump.csv"), [
        { name: "Alice", email: "alice@example.com", phone: "+44 20 7946 0000" },
    ]);
});

test("a header row without addresses is not imported as a contact", () => {
    const csv = "given name,family name\nAlice,Smith\n";
    // No email/phone column and no sniffable address: nothing importable.
    assert.deepEqual(parseContactFile(csv, "names.csv"), []);
});

test("vCard export maps FN/EMAIL/TEL and unfolds continuation lines", () => {
    const vcf = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        "N:Last;First;;;",
        "FN:First",
        "  Last",
        "EMAIL;TYPE=WORK:first@example.com",
        "TEL;TYPE=CELL:+33 6 12 34 56 78",
        "END:VCARD",
        "BEGIN:VCARD",
        "VERSION:3.0",
        "FN:No Address",
        "END:VCARD",
        "",
    ].join("\r\n");
    assert.deepEqual(parseContactFile(vcf, "contacts.vcf"), [
        { name: "First Last", email: "first@example.com", phone: "+33 6 12 34 56 78" },
    ]);
});

test("a BOM and CRLF do not disturb the first row", () => {
    const csv = "\uFEFFName,Email\r\nCara,cara@example.com\r\n";
    assert.deepEqual(parseContactFile(csv, "bom.csv"), [
        { name: "Cara", email: "cara@example.com", phone: "" },
    ]);
});
