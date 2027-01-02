import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

/**
 * Wiring guard for the first-run screen across the JS/Rust boundary.
 *
 * On 2027-01-02 the Rust half of this feature (`AppData.onboarding_dismissed`,
 * the two commands and their registration) was left out of its own commit —
 * `git add -A src` does not match `src-tauri/src` — so the webview would have
 * called a command that was not registered. The catch there was a caught
 * `console.error` and a screen that never appears, which is invisible to every
 * test that does not run the real app.
 *
 * The invariant is mechanical: every command the screen invokes must exist in
 * `commands/profile.rs` and be listed in the `generate_handler!` table.
 */
const read = (rel) =>
    readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

const mainWindow = read("../MainWindow.jsx");
const screen = read("../components/FirstRunScreen.jsx");
const homeTab = read("../components/HomeTab.jsx");
const profileRs = read("../../src-tauri/src/commands/profile.rs");
const libRs = read("../../src-tauri/src/lib.rs");
const settingsRs = read("../../src-tauri/src/settings.rs");
const en = JSON.parse(read("../locales/en.json"));

const invoked = [...mainWindow.matchAll(/invoke\(\s*["'](\w+)["']/g)].map((m) => m[1]);

test("the first-run screen's commands are invoked from MainWindow", () => {
    assert.ok(invoked.includes("get_onboarding_dismissed"), "the screen is never shown");
    assert.ok(invoked.includes("dismiss_onboarding"), "the screen would come back every launch");
});

test("every command MainWindow invokes exists in Rust and is registered", () => {
    for (const command of invoked) {
        assert.match(
            profileRs,
            new RegExp(`fn ${command}\\b`),
            `commands/profile.rs has no fn ${command} — the webview would get "command not found"`,
        );
        assert.match(
            libRs,
            new RegExp(`commands::profile::${command}\\b`),
            `${command} is not in the generate_handler! table — invoking it fails at runtime`,
        );
    }
});

test("the dismissed flag lives on AppData, not on UserSettings", () => {
    // update_user_settings replaces the whole settings object with what the
    // webview sends; a flag living there would be reset by any Settings save.
    const appData = settingsRs.slice(settingsRs.indexOf("pub struct AppData"));
    const userSettings = settingsRs.slice(
        settingsRs.indexOf("pub struct UserSettings"),
        settingsRs.indexOf("impl Default for UserSettings"),
    );
    assert.match(appData, /onboarding_dismissed:\s*bool/, "flag missing from AppData");
    assert.doesNotMatch(userSettings, /onboarding_dismissed/, "flag must not live in UserSettings");
    assert.match(
        settingsRs,
        /#\[serde\(default\)\]\s*\n\s*pub onboarding_dismissed: bool/,
        "no serde(default): an older settings.json would fail to load",
    );
});

test("the screen offers three doors and every label is translated", () => {
    for (const key of ["title", "body", "join", "server", "skip"]) {
        assert.ok(en[`onboarding.${key}`], `en.json is missing onboarding.${key}`);
    }
    assert.match(screen, /onClick=\{props\.onJoin\}/);
    assert.match(screen, /onClick=\{props\.onServer\}/);
    assert.match(screen, /onClick=\{props\.onDismiss\}/);
});

test("the invitation door reaches HomeTab's Join dialog", () => {
    assert.match(mainWindow, /requestJoinDialog\(\)/);
    assert.match(homeTab, /joinDialogRequested\(\)/, "nothing consumes the join request");
    assert.match(homeTab, /consumeJoinDialogRequest\(\)/, "the request would re-open the dialog");
});
