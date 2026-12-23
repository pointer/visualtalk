import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

/**
 * Static guard for the data-channel wiring in `src/components/chat.jsx`.
 *
 * Commit be09153 rewrote the listener cleanup and dropped the matching
 * `room.on(RoomEvent.DataReceived, handleData)` while keeping its `room.off()`.
 * The result is invisible to every test that does not open two real clients:
 * sending still works (and still echoes locally), so each participant sees their
 * own messages and nothing else — chat, file transfers and E2EE key exchange all
 * silently stop crossing between clients.
 *
 * The invariant that would have caught it is mechanical: every unsubscribe in
 * this file must have a subscription. Read the source rather than importing it,
 * because the module pulls in `livekit-client` and the Tauri IPC bridge.
 */
const source = readFileSync(
    fileURLToPath(new URL("../components/chat.jsx", import.meta.url)),
    "utf8",
);

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

test("every room.off() in chat.jsx has a matching room.on() registration", () => {
    const unsubscribes = [
        ...source.matchAll(/room\.off\(\s*(RoomEvent\.\w+)\s*,\s*(\w+)\s*\)/g),
    ].map(([, event, handler]) => ({ event, handler }));

    assert.ok(
        unsubscribes.length > 0,
        "expected at least one room.off() to check — did the cleanup change shape?",
    );

    const orphaned = unsubscribes.filter(
        ({ event, handler }) =>
            !new RegExp(
                `room\\.on\\(\\s*${escape(event)}\\s*,\\s*${escape(handler)}\\s*\\)`,
            ).test(source),
    );

    assert.deepEqual(
        orphaned,
        [],
        "cleanup unsubscribes a handler that is never subscribed — chat and files would stop being received",
    );
});

test("the chat data listener is registered, not just torn down", () => {
    assert.match(
        source,
        /room\.on\(\s*RoomEvent\.DataReceived\s*,\s*handleData\s*\)/,
        "the handler for incoming chat/file/E2EE packets must be subscribed",
    );
});

/**
 * The composer half of the same problem. It used to be an `<input type="text">`,
 * which can never hold a newline — so the `!e.shiftKey` guard in its keydown
 * handler was dead code and multi-line drafts were impossible. The Return
 * policy now lives in `lib/chatComposer.js` (and is unit-tested there); these
 * guards keep the element and the policy wired to each other.
 */
const panel = readFileSync(
    fileURLToPath(new URL("../components/ChatPanel.jsx", import.meta.url)),
    "utf8",
);

test("the chat composer is a textarea routed through the Return policy", () => {
    assert.match(
        panel,
        /<textarea[\s\S]{0,400}?ref=\{composerRef\}/,
        "the composer must stay a textarea: an <input> cannot hold a Shift+Return newline",
    );
    assert.match(
        panel,
        /composerKeyAction\(e, isSending\(\)\)/,
        "the keydown handler must defer to lib/chatComposer, including the in-flight guard",
    );
    assert.match(
        panel,
        /enterkeyhint="send"/,
        "mobile Return keys should read Send, matching what the key actually does",
    );
});

test("the transcript renders the newlines a draft can now contain", () => {
    assert.match(
        panel,
        /whitespace-pre-wrap/,
        "message bubbles must preserve newlines, or a multi-line draft arrives as one paragraph",
    );
});
