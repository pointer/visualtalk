import assert from "node:assert/strict";
import { test } from "node:test";
import { contactsCsvFilename, contactsToCsv } from "./contactExport.js";
import { parseContactFile } from "./contactImport.js";

test("export writes a header the importer recognises", () => {
    const csv = contactsToCsv([{ name: "Alice", email: "alice@example.com", phone: "" }]);
    assert.equal(csv, "name,email,phone\r\nAlice,alice@example.com,\r\n");
});

test("an exported list imports back unchanged", () => {
    const contacts = [
        { name: "Alice", email: "alice@example.com", phone: "" },
        { name: "Bob", email: "", phone: "+33612345678" },
        { name: "", email: "cara@example.com", phone: "+14155550100" },
    ];
    assert.deepEqual(parseContactFile(contactsToCsv(contacts), "backup.csv"), contacts);
});

test("commas, quotes and newlines in a name survive the round trip", () => {
    const contacts = [
        { name: 'Doe, "Jane"', email: "jane@example.com", phone: "" },
        { name: "Two\nLines", email: "two@example.com", phone: "" },
    ];
    const csv = contactsToCsv(contacts);
    assert.ok(csv.includes('"Doe, ""Jane"""'), "comma and quote must be escaped");
    assert.deepEqual(parseContactFile(csv, "backup.csv"), contacts);
});

test("an empty address book still produces a valid, importable file", () => {
    assert.equal(contactsToCsv([]), "name,email,phone\r\n");
    assert.deepEqual(parseContactFile(contactsToCsv([]), "backup.csv"), []);
});

test("missing or null fields degrade to empty cells", () => {
    const csv = contactsToCsv([{ name: null, email: undefined, phone: "+33612345678" }]);
    assert.equal(csv, "name,email,phone\r\n,,+33612345678\r\n");
});

test("the backup filename carries the local date, zero-padded", () => {
    assert.equal(
        contactsCsvFilename(new Date(2026, 0, 5)),
        "visualtalk-contacts-2026-01-05.csv",
    );
    assert.equal(
        contactsCsvFilename(new Date(2026, 11, 22)),
        "visualtalk-contacts-2026-12-22.csv",
    );
});
