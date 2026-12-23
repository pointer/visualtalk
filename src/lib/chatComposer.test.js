import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COMPOSER_BLOCKED,
  COMPOSER_COMPOSING,
  COMPOSER_IGNORE,
  COMPOSER_NEWLINE,
  COMPOSER_SEND,
  composerKeyAction,
} from "./chatComposer.js";

test("Return sends; Shift+Return types a newline instead", () => {
  assert.equal(composerKeyAction({ key: "Enter" }), COMPOSER_SEND);
  // The old handler returned send for Shift+Return too, because the composer
  // was an <input> that could not hold a newline anyway.
  assert.equal(composerKeyAction({ key: "Enter", shiftKey: true }), COMPOSER_NEWLINE);
});

test("other keys are left to the textarea", () => {
  assert.equal(composerKeyAction({ key: "a" }), COMPOSER_IGNORE);
  assert.equal(composerKeyAction({ key: "Escape" }), COMPOSER_IGNORE);
  assert.equal(composerKeyAction({ key: "Enter", altKey: true }), COMPOSER_SEND);
});

test("the Return that commits an IME or autocorrect candidate is never a send", () => {
  // Sending on this keydown ships half-composed text. WebKit sometimes reports
  // the composition Return only as the legacy keyCode 229.
  assert.equal(composerKeyAction({ key: "Enter", isComposing: true }), COMPOSER_COMPOSING);
  assert.equal(
    composerKeyAction({ key: "Enter", keyCode: 229 }),
    COMPOSER_COMPOSING,
    "keyCode 229 must be honoured where isComposing is already false",
  );
  // Composition wins over Shift: the IME owns the key until it commits.
  assert.equal(
    composerKeyAction({ key: "Enter", shiftKey: true, isComposing: true }),
    COMPOSER_COMPOSING,
  );
});

test("a held Return cannot re-publish the draft", () => {
  assert.equal(composerKeyAction({ key: "Enter", repeat: true }), COMPOSER_BLOCKED);
  // Holding Shift+Return is the one case where auto-repeat is wanted: newlines.
  assert.equal(
    composerKeyAction({ key: "Enter", shiftKey: true, repeat: true }),
    COMPOSER_NEWLINE,
  );
});

test("a Return while the previous publish is still in flight is swallowed", () => {
  // The draft only clears after the publish resolves, so a second send would
  // publish the same text again — to every participant.
  assert.equal(composerKeyAction({ key: "Enter" }, true), COMPOSER_BLOCKED);
  // Text keys are unaffected by an in-flight send.
  assert.equal(composerKeyAction({ key: "a" }, true), COMPOSER_IGNORE);
});

test("sparse or absent events do not throw", () => {
  assert.equal(composerKeyAction(), COMPOSER_IGNORE);
  assert.equal(composerKeyAction({}), COMPOSER_IGNORE);
  assert.equal(composerKeyAction({ key: undefined }), COMPOSER_IGNORE);
});
