import assert from "node:assert/strict";
import { test } from "node:test";
import {
    filterRows,
    isAnySelected,
    isEverySelected,
    pruneSelection,
    toggleAll,
    toggleId,
} from "./contactSelection.js";

const rows = [
    { id: "c1", name: "Alice Martin", email: "alice@example.com", phone: "" },
    { id: "c2", name: "Bob", email: "bob@corp.org", phone: "+33612345678" },
    { id: "c3", name: "", email: "", phone: "+14155550100" },
];

test("an empty or blank query lists everything", () => {
    assert.deepEqual(filterRows(rows, ""), rows);
    assert.deepEqual(filterRows(rows, "   "), rows);
});

test("the filter matches name, email and phone, case-insensitively", () => {
    assert.deepEqual(filterRows(rows, "MARTIN").map((row) => row.id), ["c1"]);
    assert.deepEqual(filterRows(rows, "corp").map((row) => row.id), ["c2"]);
    // Phone digits, however the user remembers them.
    assert.deepEqual(filterRows(rows, "555").map((row) => row.id), ["c3"]);
    // A query with no match yields nothing — the list says so, nothing is deleted.
    assert.deepEqual(filterRows(rows, "zzz"), []);
});

test("toggleId adds a pick at the end and removes it again", () => {
    assert.deepEqual(toggleId([], "c1"), ["c1"]);
    assert.deepEqual(toggleId(["c1"], "c2"), ["c1", "c2"], "new picks append");
    assert.deepEqual(toggleId(["c1", "c2"], "c1"), ["c2"]);
});

test("select-all covers the listed ids only, and clearing leaves others alone", () => {
    // Filtered view of c1 + c2 while c3 is also selected off-screen.
    assert.deepEqual(toggleAll(["c3"], ["c1", "c2"]), ["c3", "c1", "c2"]);
    // Every listed id selected: the click clears exactly those.
    assert.deepEqual(toggleAll(["c3", "c1", "c2"], ["c1", "c2"]), ["c3"]);
});

test("select-all with nothing selectable on screen changes nothing", () => {
    assert.deepEqual(toggleAll(["c1"], []), ["c1"]);
    assert.equal(isEverySelected(["c1"], []), false, "an empty list is not 'all selected'");
});

test("partial selection is reported for the indeterminate box", () => {
    assert.equal(isAnySelected(["c1"], ["c1", "c2"]), true);
    assert.equal(isEverySelected(["c1"], ["c1", "c2"]), false);
    assert.equal(isEverySelected(["c1", "c2"], ["c1", "c2"]), true);
    assert.equal(isAnySelected([], ["c1", "c2"]), false);
});

test("pruneSelection drops vanished rows and keeps the order", () => {
    assert.deepEqual(pruneSelection(["c2", "gone", "c1"], rows), ["c2", "c1"]);
    assert.deepEqual(pruneSelection(["gone"], rows), []);
    // Ids are compared exactly: no prefix/substring surprises.
    assert.deepEqual(pruneSelection(["c"], rows), []);
});

test("the helpers never mutate the array they were given", () => {
    const selected = ["c1"];
    toggleId(selected, "c2");
    toggleAll(selected, ["c1", "c2"]);
    pruneSelection(selected, rows);
    assert.deepEqual(selected, ["c1"]);
});
