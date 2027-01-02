# VisualTalk agent field manual

> Durable, version-controlled knowledge for anyone — human or agent — working on this
> repository. It does **not** replace `Guidance.md` (the project's rules) or `AGENTS.md`
> (the non-negotiables). It holds the layer those documents deliberately leave out:
> what actually happens when you run the commands, which traps already cost this project
> real time, and how to prove a claim instead of asserting it.

Everything here was checked against the working tree on **2026-12-09** (Community stub
installed, `cargo test` 113 passing). Counts and file paths drift. The mechanisms and the
traps are the durable part — re-verify a number before quoting it.

Legend used below:

- **verified** — run or read during the session that wrote this file.
- **recorded** — reported in a run log, ADR, or release note; not re-run since.
- **owner-only** — store, legal, credential, or account facts only the owner can change.

## 0. Reading order

1. `AGENTS.md` — the 90-second index.
2. `Guidance.md` — canonical rules. **If this file and `Guidance.md` disagree, `Guidance.md`
   wins and this file has a bug.** Fix it here rather than bending the rule.
3. This file — operating knowledge, traps, verification matrix.
4. `docs/decisions/README.md`, then the ADRs your task touches.
5. `docs/handover/` — the most recent two-client test plan and its run log (currently
   `2026-12-07-contacts-streaming-hostcontrols-test-plan.md`).

Then open the files you will change. Do not edit from a remembered copy: several traps in
§6 exist precisely because a file was assumed rather than read.

## 1. Orientation in one page

**What it is.** A thin SolidJS UI over a Rust/Tauri v2 core, media through a LiveKit SFU.
No bundled Chromium, no Node server, no database — a single native app plus an optional
self-hosted LiveKit/Egress stack (`docker/`). Community Edition (CE) is public; the Pro
Edition adds E2EE (chat/files, and media per ADR 0012) from private sources.

**Process model.** One app instance, one window per purpose: the dashboard
(`MainWindow.jsx`) and at most one meeting window (`MeetingView.jsx`). Mobile cannot open a
second window at all, so `App.jsx` renders `MeetingView` in place there.

**State model.** Solid signals/stores owned by the three root components and passed as
props. Rust side: `AppState` (persisted `settings.json`) and `MediaState` (in-memory), both
behind accessor helpers in `src-tauri/src/state.rs`. There is no `src/stores/` and no
global store library.

**Edition model.** Two separate compile-time switches, and gating the wrong one is a real
shipped bug class — see §3.

**Where the knowledge lives.**

| Question | File |
| --- | --- |
| Rules, conventions, build commands | `Guidance.md` |
| Durable "why" decisions | `docs/decisions/NNNN-*.md` |
| Desktop release procedure + signing status | `docs/desktop-release-runbook.md` |
| Mobile store artifacts (AAB + IPA): steps, verification, failure catalogue | `docs/mobile-release-runbook.md` (+ `scripts/cut-mobile-release.py`) |
| Google Play procedure, DSA/trader gate, versionCode | `docs/play-store-submission.md` |
| Export compliance (ANSSI done, EAR/SBDU) | `docs/export-compliance-pro.md` (+ `.fr.md`) |
| Store listing copy drafts | `docs/store-listing-drafts.md` |
| Per-channel release notes (Play / App Store / GitHub) | `docs/release-notes-<version>.md` — newest: `3.6.1` |
| Closed-test tester feedback (form, cadence, log) | `docs/play-tester-feedback-kit.md` |
| Asking people to join the closed test (EN/FR/AR/ES messages) | `docs/play-tester-recruitment-campaign.md` |
| Cloudflare publishing (cannot build here) | `docs/cloudflare-deploy.md` |
| Local LiveKit + Egress stack | `docker/README.md` |
| Install prompts for the *user's* AI agent (public `/agent/` page) | `site/agent/index.html` — it restates the subcommands and flags of `scripts/livekit-local.py` (`up/restart/smoke/status/logs/creds --copy/connect`) and `scripts/onprem-install.py` (`plan/run --yes/--vpn/--endpoint/app`), plus the `livekit.json` `server_book` shape and the per-OS app-data paths. Same for the downloadable runbook `site/agent/visualtalk-agent.md` (tracked despite the blanket `*.md` ignore via `!site/**/*.md`, which must stay AFTER the `*.md` line; served as a download by `site/_headers`; a copy also rides inside the server zip via `package-server-stack.py`). **Update both in the same commit that changes a flag, a path or the store shape** — they are the public surfaces that drift silently against the scripts |
| On-prem LiveKit with **remote** phone guests (glossary, mnemonics, runbooks) | `docs/on-prem-livekit-remote-guests.md` |
| On-prem appliance decision — **the headline capability** (edge + verdict, LiveKit stays the SFU) | `docs/decisions/0020-on-prem-appliance.md` |
| VPN: why we ship no client (Path B is the answer, relay-only scoped); companion client scoped and deferred to the 2027 Pro builds | `docs/decisions/0022-no-bundled-vpn-client.md`, `docs/decisions/0023-companion-vpn-client.md`, `docs/on-prem-livekit-remote-guests.md` §4/§6 |
| Media E2EE feasibility, macOS stall, platform matrix | `docs/e2ee-media-feasibility.md`, `docs/webkit-macos-e2ee-stall-report.md`, ADR 0012–0014 |
| What changed per release | `CHANGELOG.md`, `git log`, `git tag --list 'v*'` |
| Live two-client test plans | `docs/handover/` |
| Onsite trial: Windows host + Android guests | `docs/field-trial-runbook.md` |
| One-page IT memo to send the firm (FR) | `docs/field-trial-it-memo.fr.md` |
| Windows setup, 13 numbered steps (our laptop) | `docs/field-trial-setup-windows.md` |
| Microsoft Store account, MSIX packaging, listing | `docs/microsoft-store-submission.md` |
| Vendor notices (generated) | `THIRD_PARTY_NOTICES.md` — grep, never read whole |
| Pro source + release runbook | `src-tauri/e2ee-pro/README` — private, gitignored, may be absent |

**Editions at a glance** (verified in `package.json`, `vite.config.js`, `src/lib/edition.js`):

| Switch | Rust | JSX | Meaning |
| --- | --- | --- | --- |
| `e2ee` | `#[cfg(feature = "e2ee")]` | `IS_E2EE_ENABLED` (`__E2EE_ENABLED__`) | crypto build flag: chat/files encrypted |
| `pro` | `#[cfg(feature = "pro")]` | `IS_PRO_EDITION` (`__PRO_EDITION__`) | paid edition: `pro = ["e2ee"]` |

`pnpm build` sets neither. `pnpm check:pro-frontend` sets only the JS flags (`VITE_EDITION=pro
VITE_ENABLE_E2EE=true`) for a Vite smoke build — it is **not** a Pro app build.

## 2. Command map (everything that actually exists)

All scripts below are in `package.json` (verified) or are Python/`.sh` files in `scripts/`.

| Goal | Command |
| --- | --- |
| Frontend dev (no Tauri APIs) | `pnpm dev` |
| Frontend build (CE) | `pnpm build` |
| Frontend build sanity, Pro flags only | `pnpm check:pro-frontend` |
| Full app, dev mode | `pnpm desktop` |
| CE production bundle | `pnpm desktop:build` |
| Pro dev / Pro bundle (needs private sources) | `pnpm desktop:pro` / `pnpm desktop:build:pro` |
| Rust type-check / tests / format | `cd src-tauri && cargo check` / `cargo test` / `cargo fmt` |
| Pro Rust tests | `cd src-tauri && cargo test --features e2ee` (or `--features pro`) |
| JS unit tests | `pnpm test` → `node --test`, picks up `src/lib/*.test.js` |
| Notices regenerate / verify | `pnpm notices` / `pnpm license:check` |
| Locale parity | `pnpm i18n:check` |
| JSX import guard | `python3 scripts/check_jsx_refs.py` |
| Pro readiness / restore CE stub | `python3 scripts/setup-pro.py --check` / `--revert` |
| Local LiveKit stack | `cd docker && python3 ../scripts/livekit-local.py up` (`down`, `status`, `logs`, `smoke`, `restart -r`) |
| Local RTMP sink for streaming tests | `scripts/rtmp-sink.sh [out.flv]` |
| Per-platform bundles | `pnpm mac:build`, `mac:build:intel`, `mac:build:universal`, `win:build`, `linux:build`, `ios:build`, `android:build`, plus `*:pro` and `android:build:aab` |
| Release through CI | tag `v<ver>` → `gh run watch` → publish the draft (`docs/desktop-release-runbook.md`) |
| Downloads page | `python3 scripts/build-downloads-page.py --tag v<ver> --macos-signing … --windows-signing …` then `pnpm cf:site` |
| Cloudflare publish | `pnpm cf:check` → `cf:stage` → `cf:pages` / `cf:r2` |
| Android project patch | `pnpm android:fix`, verify with `pnpm android:fix:check` |
| Mock CSV for the contacts importer | `python3 scripts/generate-fake-contacts.py --count 12 --out /tmp/c.csv` |

**Does not exist — do not invent it:**

- `pnpm lint`, `pnpm format`, ESLint/Prettier configs, `tailwind.config.js`, `tsconfig.json`.
- A root `Cargo.toml`. Every cargo command runs from `src-tauri/`.
- `npm` or `yarn`. `pnpm` only; `packageManager: pnpm@12.15.0` is authoritative.
- A vite-only Pro *dev* mode. A Pro UI without the Pro Rust core renders commands that
  cannot exist, so `check:pro-frontend` is deliberately named differently.
- `src/stores/`. Put a new signal next to the component tree that owns it.

**Context budget.** Never read whole: `THIRD_PARTY_NOTICES.md`, `Cargo.lock`,
`pnpm-lock.yaml`, `dist/`, `node_modules/`, `src-tauri/target/`, `src-tauri/gen/`,
`docker/recordings/`. Grep for the line range first. The owner's agents get the same rule
from a local, uncommitted agent rules file.

## 3. Edition gating and the Pro lifecycle

**Rule.** A paid feature gates on `pro` (Rust `#[cfg(feature = "pro")]`, JSX
`IS_PRO_EDITION`). The crypto switch `e2ee` only implies "chat/files are encrypted". A CE
binary must contain **no reachable code path** for a paid feature — prefer `#[cfg]` over a
runtime boolean, because the compiler then removes it. This is not theoretical: before the
`pro` switch existed, the only thing stopping a CE build from starting an RTMP broadcast was
the missing UI, and driving the IPC directly worked (ADR 0002 / `0008-pro-feature-gates`).

Paid today: RTMP streaming (organizer-only), server-side and local recording, camera
backgrounds, the AI assistant. Free in **both** editions: host controls, raised hands,
contacts, invites, chat (CE plaintext, Pro E2EE).

**Withdrawn switch.** `__TRANSLATION_ENABLED__` was a third, *completeness* flag hiding an
unfinished screen. Feature withdrawn (ADR 0009); do not reintroduce a completeness flag —
ship the feature or ship nothing.

**Pro source lifecycle** (this is where sessions go wrong):

```bash
python3 scripts/setup-pro.py --check    # verifies the INSTALLED src/e2ee.rs is the Pro impl
python3 scripts/setup-pro.py            # swap Pro impl in  (all *:pro scripts do this)
python3 scripts/setup-pro.py --revert   # restore the committed CE stub — ALWAYS do this
```

- `src-tauri/e2ee-pro/` is **gitignored and private**. A fresh clone does not have it; every
  Pro command fails at the swap step until it is restored from the private store.
- `--check` compares the installed `src-tauri/src/e2ee.rs` against `e2ee-pro/e2ee.rs` and
  greps for the `Aes256Gcm` marker, so a *stale* copy is caught, not just a missing one.
- Leave the tree on the CE stub. `git status` showing `M src-tauri/src/e2ee.rs` after a Pro
  session means the revert was forgotten; a CE commit would then publish Pro crypto.
- Pro builds also merge `src-tauri/tauri.pro.conf.json` (`--config …`) and need
  `VITE_EDITION=pro VITE_ENABLE_E2EE=true`. The scripts do all three; hand-typed tauri
  commands usually miss one.
- **Pro-only JS dependencies are aliased out, not just runtime-gated.** `vite.config.js`
  rewrites `../lib/backgroundSegmenter` to a no-op stub unless `VITE_EDITION=pro`, because
  a dynamic `import()` survives dead-code elimination. Prove it with an asset inventory:
  `ls dist/assets | grep -E 'wasm|tflite'` must print nothing for a CE build (ADR 0018).

## 4. Verification matrix

Run only what the change touches. Report exactly what ran, what was skipped and why
(`.agent/skills/vt-verify/SKILL.md` has the report template).

| Change | Minimum proof |
| --- | --- |
| Frontend only (JSX/CSS) | `pnpm build` + `python3 scripts/check_jsx_refs.py`; `npx --yes impeccable@4.8.0 detect <changed files>` for UI polish (exit 2 = findings) |
| Locale strings | `pnpm i18n:check` (all three of `en`, `fr`, `es`) |
| New/changed JS unit logic | `pnpm test` |
| Rust/Tauri | `cd src-tauri && cargo check && cargo test && cargo fmt` |
| New Tauri command | the above **plus** registration in the single `generate_handler!` table in `lib.rs` |
| Pro/E2EE code | `python3 scripts/setup-pro.py`, `cargo test --features e2ee` (122 tests at the 2026-12-08 Pro baseline), then **`--revert`** and re-run CE `cargo test` |
| Dependency added/removed | `pnpm install`, `pnpm notices`, `pnpm license:check`; say why the dependency exists |
| Permissions/CSP/bundle | `plutil -lint` the plists, then the manual macOS checks in §4.1 |
| Version bump | `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` in lockstep, then `python3 scripts/fix-android-project.py` + `--check` **and** `python3 scripts/fix-ios-project.py` + `--check` (the iOS project bakes the version at `ios:init`; the script now syncs it) |
| Docs/compliance only | `git diff` hygiene; no build required |

**Known baseline noise — do not "fix" it as a side effect:**

- Four pre-existing Rust warnings (unused `chrono` imports in `commands.rs`, the CE stub's
  unused `new`, `VkEvent::RecordingStatusChanged` unused in `events.rs`, `e2ee_session`
  unused in `state.rs`). A change should add none; silencing them is a separate commit.
- `cargo fmt --check` fails repo-wide on files nobody touched (rustfmt version drift).
  Format the files you edited and stop there; never mass-reformat.
- `pnpm i18n:check` may print a benign warning for a legitimate loanword listed in
  `IDENTICAL_OK` in `scripts/check_i18n_parity.py`. Add to that set only when the word
  really is identical in all three languages.

### 4.1 Manual checks CI cannot do

macOS: camera prompt + preview, microphone prompt + level, screen-share picker + stream,
relaunch after a TCC reset (`tccutil reset Camera|Microphone com.katebg.visualtalk`).
Two-client: microphone mute-all, "let them speak" invitation, participant removal, streaming
banner on both sides. These need **two devices** — one meeting window per app instance, so
two desktop windows of the same install cannot test it.

## 5. Invariants: the things that silently break the app

Each of these has already cost this project a debugging session or a bad release. Elsewhere
in this file they are referenced as §5.1 … §5.12.

1. **`lazy()` needs a default export.** Solid's `lazy` resolves `module.default`; a
   named-only export renders *nothing* — black window, no console error (regression c549d8d).
   `MeetingView.jsx` deliberately exports both; keep it that way.
2. **One `generate_handler!` table.** Tauri v2's `Builder::invoke_handler` assigns, not
   extends, and `generate_handler!` is a proc macro (no `macro_rules!` list). A second
   per-module registration silently discards every earlier command.
3. **Never `.lock()` state directly.** Use `read_data` / `with_data` / `update_data` /
   `read_meetings` / `with_meetings` / `read_devices` / `with_devices` / `read_participants` /
   `with_participants` from `state.rs`. They confine the guard to a closure, keeping it out of
   `.await` points and out of `emit_event`. `update_data` rolls the mutation back if the
   write fails — anything user-visible must use it.
4. **Plain JSX + Solid primitives.** No `useState`/`useEffect`, no TypeScript (the lone
   `components/Permissions.ts` predates the rule), no CSS modules, Tailwind v4 utilities only.
5. **LiveKit stays behind `src/lib/`.** Components must not import `livekit-client`; tracks
   and participants get cleaned up on unmount.
6. **Permission plumbing is a four-way sync.** `Info.plist` / `Info-pro.plist` usage strings
   ↔ `Entitlements.plist` ↔ `capabilities/default.json` ↔ `tauri.conf.json` /
   `tauri.pro.conf.json`. Drift here is *the* usual cause of "camera works in dev, not in the
   bundle".
7. **CSP lives only in `src-tauri/tauri.conf.json`** (`app.security.csp`). Keep `media-src`
   (`blob:`, `mediastream:`) and `connect-src` (`wss:`, `ipc:`) entries or LiveKit and IPC die.
8. **Deep links agree in four places:** `tauri.conf.json` (`plugins.deep-link`), `Info.plist`,
   `Info-pro.plist`, and the Android intent-filter patched by `scripts/fix-android-project.py`.
   `tauri-plugin-single-instance` must be registered **before every other plugin** on desktop,
   or a clicked link opens a second instance on Windows/Linux (ADR 0007).
9. **Mobile is single-Activity.** No second window; `App.jsx` renders `MeetingView` in place,
   leaving uses `leaveCall({ keepWindowOpen: true })` plus `onExit`. Closing the only window
   quits the app.
10. **Never build or Run from Android Studio.** Studio's Gradle build omits Tauri's
    `custom-protocol` feature, installs a dev-mode APK pointed at `http://localhost:1420`,
    and writes dev artifacts into the shared `src-tauri/target/<abi>/debug` that a later CLI
    build can ship. It has overwritten a good install twice. Recovery: quit Studio,
    `adb uninstall com.katebg.visualtalk`, `cargo clean -p visualtalk`, rebuild via
    `pnpm android:*`.
11. **No secrets in the frontend or config.** API keys and JWT signing live in Rust behind
    `#[tauri::command]`.
12. **`ITSAppUsesNonExemptEncryption` is declared per edition on purpose — the values are
    the same, the reasons are not.** Both files read `<false/>`: CE because its binary has
    no custom crypto, Pro under an explicit owner decision (2026-12-08) whose comment block
    explains the revert path. Do not "sync" the two files, and do not flip the key during
    an unrelated task — read `docs/export-compliance-pro.md` §6 first.
13. **The on-prem CLI look lives at the print boundary (`scripts/cli_style.py`) and is
    off whenever stdout is not a terminal.** Piped, redirected, `NO_COLOR=1`, `TERM=dumb`,
    `--no-color` and a Windows console that refuses VT all get the exact plain text the
    scripts printed before — `creds | grep`, the selftest's StringIO capture and the
    samples in the how-to depend on it. Payloads stay data: credential blocks, `--handout`
    files, clipboard content, generated configs and `qrencode` art never pass through the
    style layer, and the selftest asserts it. The publisher string lives only in
    `cli_style.PUBLISHER_LINE` and mirrors the site footer — a selftest compares them.

## 6. Failure catalogue

Format: **symptom → cause → fix**. Everything here happened for real.

### 6.1 Build / toolchain

| Symptom | Cause | Fix |
| --- | --- | --- |
| CI dies at "Install pnpm" within seconds | a workflow pinned `pnpm version: 9` while `package.json` declares `packageManager: pnpm@12.15.0`; `pnpm/action-setup` rejects both | `packageManager` is the only source of truth; never add a version pin |
| Android build: link errors about `<triple>-ar` / `-ranlib` missing | NDK r23+ dropped target-prefixed binutils | every `android:*` script (and CI's android job) runs `eval "$(python3 scripts/android-toolchain-env.py)"` first; keep that line if you add a script |
| Pro build aborts in the swap step | `src-tauri/e2ee-pro/` missing (gitignored, private) | restore from the private store; `setup-pro.py --check` proves the installed file matches |
| Pro build compiles the CE stub | `setup-pro.py` not run, or a hand-typed `tauri build --features pro` | always go through `pnpm *:pro`; `--check` reports "COMMUNITY STUB" |
| `pnpm desktop:build` fails only on a fresh clone | `node_modules` absent / Node ≠ 24 | `pnpm install` with Node 24 (`.nvmrc`) |
| Cloudflare Pages build fails with `cargo metadata` → `os error 2` | Pages has no Rust/Xcode/WebKitGTK; it cannot build this repo | build locally or in Actions, then `cf:stage` + `cf:r2`/`cf:pages` |
| `pnpm notices` output changed without you touching deps | a transitive version moved | commit the regenerated file with the dependency change; never hand-edit it |
| E2EE compile error `ToEncodedPoint` not found | elliptic-curve 0.14 renamed the trait to `ToSec1Point` (method name unchanged) | import fix in the private `e2ee-pro/e2ee.rs`; documented in that private runbook |

### 6.2 Frontend / runtime

| Symptom | Cause | Fix |
| --- | --- | --- |
| Black window, no console error | `lazy()` component has no default export | export default (and keep the named export) |
| **A screen (or one element) stays dark on a light-mode device**, or the app ignores the system appearance | the component used a literal colour (`bg-[#1a1a1a]`, `text-gray-400`, `bg-white/10`) instead of a theme token. The palettes live in `src/App.css` (`:root` = light, `@media (prefers-color-scheme: dark)` = dark, same token names; `@theme inline` emits `bg-vt-*` / `text-vt-*` / `border-vt-*`). Since 2027-01-01 there is **no in-app theme switch** — `prefers-color-scheme` decides, and `color-scheme: light dark` keeps native pickers/scrollbars in step | replace the literal with the matching token (surfaces `vt-surface/-2/-3`, wells `vt-well`, fills `vt-inset/-3/-4`, `vt-text/-2/-3/-4`, `vt-border/-soft/-strong`, accents `vt-accent`/`vt-danger`/`vt-warn`/`vt-success`/`vt-purple`, banner tints `vt-*-bg`/`vt-*-border`/`vt-*-text`). White labels on a solid accent (`bg-blue-600 text-white`) and everything over video (`bg-slate-900/85`, `bg-black/60`) stay literal on purpose. `pnpm test` (`src/lib/themeTokens.test.js`) fails on a reintroduced grey or on a token added to one palette only; check visually with headless Chrome — `--blink-settings=preferredColorScheme=1` forces light, with no flag it follows the Mac's own appearance |
| UI shows `settings.someKey` | key missing from `fr.json`/`es.json` | add to all three, then `pnpm i18n:check` |
| Vite build green, crash on render | capitalised JSX tag not imported/declared | `python3 scripts/check_jsx_refs.py` |
| Camera/mic prompt never appears in the bundle but works in `pnpm dev` | plist usage strings / entitlements / capability / config drift | sync the four surfaces (§5.6) and rebuild |
| LiveKit connects in dev, blocked in the bundle | CSP `connect-src`/`media-src` edited | restore `wss:`, `ipc:`, `blob:`, `mediastream:` in `tauri.conf.json` |
| Meeting window opens twice / app quits on leave | single-instance plugin order, or mobile window assumption | §5.8 / §5.9 |
| The `E2EE` panel claims more than is encrypted | labelling derived from a boolean | label exactly what is covered: chat and files yes, room-control messages no (ADR 0012 and the 3.4.0 safety-numbers work) |
| Pro background Blur looks dead, then blurs the participant too | (1) the effect was set on the `<video>`, which is `opacity: 0` on macOS/iOS because WKWebView never composites the native video layer; (2) a CSS `blur()` softens the whole frame — the person included — and only segmentation can spare them | paint on the surface that is on screen, and keep the person sharp with the segmentation mask: `lib/backgroundSegmenter.js` (ADR 0018). CE gets `backgroundSegmenter.disabled.js` via a Vite alias |
| Shift+Return in the chat composer does nothing and a long draft cannot wrap | the composer was an `<input type="text">`, which can never hold a newline — so the `!e.shiftKey` guard in its keydown handler was dead code | the composer is a `<textarea>` whose Return policy lives in `lib/chatComposer.js`: plain Return sends, Shift+Return writes a newline, and an IME-committing, auto-repeating or in-flight-checks Return never sends. `chatComposer.test.js` pins the policy, `chatWiring.test.js` pins the element/policy pairing |
| Pro blur works for a second, then the preview snaps back to the sharp camera | two painters on one canvas: `segmenter ready` logged twice, `first mask` once — or a stale WKWebView mirror loop still painting plain frames (typical after a hot reload) | one painter only: both `startCanvasVideo` and `startBackgroundBlurPreview` claim the canvas via `Symbol.for("visualtalk.preview-painter")` and stop the previous owner; `selectBackground` must not re-emit an unchanged selection. A full app restart clears loops left by HMR |
| Pro blur: first mask looks right, then `person 0%` for ever (CPU **and** GPU) | MediaPipe was fed the raw `<video>`; in the Tauri webview that segments a black frame even though `drawImage` from the same element shows the live picture | feed it a canvas we drew: `drawImage(video → source)` then `segmentForVideo(source, …)` (ADR 0018 §4a). `first mask … input N/255` proves the frame is not black |

### 6.3 Mobile

| Symptom | Cause | Fix |
| --- | --- | --- |
| White/black screen, "Failed to request http://localhost:1420" | Android Studio build (no `custom-protocol`) | never build from Studio; recover per §5.10 |
| iOS device dev build dies with `Failed to request http://192…` | Tauri rewrote `devUrl` to CoreSimulator's `bridge100` address the phone cannot reach | `TAURI_DEV_HOST=$(ipconfig getifaddr en0) pnpm ios:dev:pro`; same Wi-Fi subnet as the Mac |
| iOS device dev build: `Failed to request http://169.254…`, "did you grant local network permissions?" | Two stacked causes: Tauri advertised a link-local/VPN-adjacent interface the phone cannot route to (extra interfaces — Tailscale, Thunderbolt bridge, awdl — make the auto-pick worse), and iOS's TCC local-network permission is denied or stale for the dev bundle id | Pin the server first: `TAURI_DEV_HOST=$(ipconfig getifaddr en0)` (same Wi-Fi) or the Mac's Tailscale address with the phone's VPN on, then `pnpm ios:dev:device`. On the phone: Settings ▸ Privacy & Security ▸ Local Network ▸ enable VisualTalk and restart the app; if the app is not listed, delete the dev build and reinstall to reset TCC. Plain `http://` dev URLs also need ADR 0021's `NSAllowsArbitraryLoads`, so build from a tree containing it |
| Android physical-device dev unreachable | auto-selected `bridge100` | scripts use `--force-ip-prompt`; pick the Mac's Wi-Fi IP |
| AAB built but unsigned | `src-tauri/gen/android/keystore.properties` vanished with a project regeneration | restore it from the key store (gitignored); `fix-android-project.py --check` |
| **Android home-screen icon is the orange/teal Tauri template glyph**, not VisualTalk (reported 2027-01-01 on a Moto G67, months after the Sept icon redesign) | `tauri android init` writes Tauri's *template* `res/mipmap-*/ic_launcher*.png` into `src-tauri/gen/android` and nothing ever replaced them — unlike iOS, there was no `sync-*-icons.py` for Android, and the file was byte-identical to the icon embedded in the CLI binary. `src-tauri/icons/android/` (from `pnpm tauri icon`, 2026-10-04) was correct all along | fixed 2027-01-01: `scripts/sync-android-icons.py` copies `src-tauri/icons/android/**` (5 densities × launcher/foreground/round, `mipmap-anydpi-v26/ic_launcher.xml`, `values/ic_launcher_background.xml`) over the generated `res/` and deletes the template's two Android-robot drawables. `fix-android-project.py` calls it (as `fix-ios-project.py` calls `sync-ios-icons.py`), so `pnpm android:init` / `android:fix` sync and `pnpm android:fix:check` + the CI Android job fail on drift. A device only shows the new icon after a **new build is installed** (and a new versionCode uploaded to Play) |
| Play rejects the upload's versionCode | `fix-android-project.py` not re-run after the version bump | `pnpm android:fix` then `--check` (3.4.0 → `3040000`) |
| Pro mobile build carries the CE bundle id | `gen/` was seeded with the CE identifier | `pnpm android:clean` / `ios:clean`, then `*:init:pro` |
| `tauri android build` "hangs" when backgrounded | Gradle wrapper stops (state T) when the parent shell exits | run it in the foreground or babysit the log |
| `pnpm android:dev` dies with `adb: no devices/emulators found` | no device on the bridge: cable, USB mode (charging-only), USB debugging off, or the RSA prompt unanswered | `pnpm android:device` names the state (no device / unauthorized / offline) and prints the fix; the `android:dev*` scripts run it with `--wait 30` first |
| Execution failed for task `:app:rustBuildArm64Debug` > "A problem occurred starting process 'command 'pnpm''" | the **Gradle daemon** was started without this shell's PATH (Android Studio, or a Dock/GUI launch → `PATH=/usr/bin:/bin:/usr/sbin:/sbin`); it keeps that environment for its whole life and Gradle reuses it | `pnpm android:gradle` (or `scripts/android-gradle-daemon.py`) stops the daemon so the next build starts one here; the `android:dev*` / `android:build*` scripts do it automatically. Verify a daemon's PATH with `python3 scripts/android-gradle-daemon.py --check` |
| `rustBuildArm64Debug` > `ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL` × `Command "tauri" not found` | the task ran `pnpm tauri …` from `src-tauri/` (`rootDirRel = "../../../"`), where no `@tauri-apps/cli` is installed — pnpm does not walk up to the repo root like npm | `pnpm android:fix` (patch added to `fix-android-project.py`: `rootDirRel = "../../../../"`); re-run `pnpm android:init` regenerates the template, so the fixer must follow it |
| `rustBuildArm64Debug` > "failed to read …/.tauri/cli-options-server.json" | Gradle driven directly (Android Studio, or a bare `./gradlew`) instead of through `tauri android build\|dev` | use `pnpm android:dev` / `android:build*`; that file is written by the Tauri CLI for the duration of its build |
| Meeting toolbar cut off at the bottom, labels half off-screen behind the navigation bar (Android, 2026-12-23) | `html, body` carried the safe-area insets as **padding** while `MeetingView` / `MainWindow` sized themselves with `h-screen` (100vh). A 100vh child is taller than a body content box of `100dvh` minus the insets, and `overflow: hidden` **clips** the overflow instead of insetting it — so the footer's last rows were cut | the insets moved to `#root` and both window roots are `h-full`; the meeting footer and the mobile tab bar own the bottom inset so their backgrounds still stretch behind the system bar. `pnpm check:mobile-layout` (`scripts/check-mobile-layout.py`) measures all of it in headless Chrome at 370×768; `--before` renders the old rules and proves they still overflow (128 px) |
| Toolbar labels truncated ("Mus…", "Participa…") with a dead quarter on the right | `grid-cols-8` / `grid-cols-9` were hardcoded, but a Community mobile toolbar only renders 6 buttons (no screen share, no Record/Stream) and Community desktop 7 | `MeetingToolbar` counts the buttons that actually render (`SUPPORTS_SCREEN_SHARE`, `IS_PRO_EDITION`, organizer `canStream()`) and picks the literal class from `GRID_COLS` — the count must cover every cell, and Tailwind only emits literals |
| Bottom bars stop looking floating: flat opaque slabs on iPhone, or a full-bleed band again | `.vt-floating-bar` (App.css) lost `-webkit-backdrop-filter` — the iOS deployment target is 15.0 and WKWebView only ships the unprefixed property from iOS 18 — or the bar lost its edge inset/radius and reverted to an opaque `bg-[#1c1c1c]` band, or the meeting footer went back into flow so nothing is behind the pill (a translucent bar over a flat dark band just reads as opaque) | keep both `backdrop-filter` and `-webkit-backdrop-filter`, the inset + radius on the bar itself (MeetingToolbar root `rounded-[28px] px-1`, MainWindow's `tabbar > div` pill `rounded-full`), and the meeting footer `absolute inset-x-0 bottom-0` over the stage. The tile grid reserves the bar's height — `.vt-meeting-stage`'s `pb-[var(--vt-bar-lift)]` (`calc(6rem + env(safe-area-inset-bottom))`, `7.25rem` from `sm` up) — so **no video sits behind the pill**; the stage's dark background is what runs behind it. `pnpm check:mobile-layout` asserts blur, translucent background, ≥ 8 px edge gaps, the bar clearing the nav bar, the stage backdrop behind the bar AND the last row of tiles ending ≥ 8 px above the pill (15 px at 370x768, 14 px at 1280x700 — since 2027-01-01). Mobile chips are 40 px (`w-10 h-10 sm:w-12 sm:h-12`) so the 8-button Pro organizer bar still fits a 360-px phone |
| **The bottom toolbar hides half of the last row of video tiles** (reported 2027-01-01 on iPhone and Android, 3-person call; also visible on the desktop screenshot) | the footer is `absolute inset-x-0 bottom-0` over the stage and the grid filled the whole stage; only the tile *name chips* were lifted by `--vt-bar-lift` (`--vt-tile-lift`), so the video itself ran under the pill | fixed 2027-01-01: the stage reserves the bar's footprint (`pb-[var(--vt-bar-lift)]` on `.vt-meeting-stage`), `--vt-tile-lift` and the bottom-strip `mb-[calc(5rem+…)]` hack are gone (chips are back at `bottom: 0.5rem` in the tile corner). `pnpm check:mobile-layout` measures the real pill and fails when a tile ends below it or the gap is < 8 px — re-fit the `--vt-bar-lift` values there if the bar's padding or chips change |

### 6.4 Media, LiveKit, Egress

| Symptom | Cause | Fix |
| --- | --- | --- |
| Invitees "cannot connect" while the organizer joins fine, and the server log shows **no guest attempt at all** (no RTC session *and* no token error) | the invite embeds a **private** address (`ws://172.16.0.x:7880`): a LAN-only stack has no route from another network — `use_external_ip: false`, no TURN, nothing forwarded. A bad token would log an auth error; an unreachable host logs nothing | not an app bug. Schedule on a server the guests can reach (Settings → Servers, or the Schedule picker since ADR 0024) and **re-mint every invite** — links embed the URL at creation, so links/QRs already sent stay dead forever. Exposing the local stack needs TLS + TURN + `use_external_ip` + port forwards: dev loop only. Seen 2026-12-24: organizer in `room-3937` (UDP pair, 2m54s), zero guest attempts |
| Guest phone cannot join the local stack | `LIVEKIT_NODE_IP` in `docker/.env` names a previous LAN address | update it, `livekit-local.py restart --recording`, re-point that server in Settings → Servers, create a **fresh** meeting (invite links embed the URL they were minted with) |
| Guest joins, then `could not establish pc connection` (signalling and the token were fine) | `up --host` on **Docker Desktop for macOS**: host networking proxies TCP only, so the media port is unreachable — `lsof -nP -iUDP:7882` shows nothing while `com.docker.backend` holds `*:7880` | start the stack **without** `--host` (bridge + published ports; keep `LIVEKIT_BIND_ADDR=0.0.0.0` and a real `LIVEKIT_NODE_IP`), then confirm `lsof -nP -iUDP:7882` lists `com.docker.backend`. Observed 2026-12-24: server sent 8 STUN requests to the phone, 0 responses |
| Streaming test receives nothing | no RTMP sink / sink already had a publisher | `scripts/rtmp-sink.sh [out.flv]`, one publisher per run |
| Settings → Servers shows a server nobody added, named after its host | first launch after ADR 0024 migrates the legacy single `livekit_config` record in `livekit.json` into `server_book` (copy-only: the old key stays so a downgrade still finds it) | expected. `server_book` is the source of truth once it exists; the name comes from `suggested_name(url)` and can be edited. A meeting scheduled before ADR 0024 has `server_id: ""` and resolves as the default server |
| Test connection says `The server did not answer as expected: server error: failed to execute the request: error decoding response body for url` | LiveKit answers a wrong API key (`401 text/plain "invalid API key"`) and a wrong secret (`401 text/plain "invalid authorization token: … signature is invalid"`) as **text**, which `livekit-api`'s Twirp decoder cannot parse — the server answered; the key pair is wrong for that server, not the network. Seen 2026-12-30 with a sandbox key pair pasted against the `devkey` stack | fixed the same day: `servers::probe` POSTs `/twirp/livekit.RoomService/ListRooms` itself (reqwest, token via `AccessToken` with `room_list`) and reads status + body — "does not know this API key" / "API secret is wrong" / "Could not reach the server" / generic `HTTP {status}: …`. A build older than that fix still shows the decode error; the meaning is the same |
| Stop leaves the toolbar stuck after the sink died | egress answers `failed_precondition: cannot be stopped` | already handled — both stop paths treat it as "already over" (`e333fb5`); keep that behaviour |
| Recording and streaming show the same elapsed time | shared `activeEgressId` / `recordingMode` | separate ids and clocks per mode (fixed 2026-11-30, `useRecording.js`) |
| Stream button missing for the organizer | CE build, or no LiveKit credentials for that server | streaming is `pro` + organizer-only (ADR 0002) |
| Guest cannot be unmuted silently | `livekit-client` 2.2x has no server→client mute handler; remote unmute needs `room.enable_remote_unmute` | designed two-layer: host sends a `vt-host-control` invitation, guest's mic opens only on their tap. There is deliberately no "unmute all" |
| **A remote participant has no tile on one device, while other devices see them** (webinar attendee, guest with mic and camera off) | `livekit-client` only emits `ParticipantConnected` for participants who join *after* you — its own docs: "It will not emit events for participants that are already in the room". A tile then only appears once they publish a track, so it depends on **join order** | seed the grid from `room.remoteParticipants` right after `connect()` — `registerRemoteParticipant` is shared with the `ParticipantConnected` handler and `src/lib/meetingTiles.test.js` fails if the seed loop disappears (fix `63f031d`, found on a 3-device webinar run) |
| **Organizer can mute a webinar attendee but cannot unmute them** | the attendee's token has `canPublish:false`, and Unmute only sent the `YOU_MAY_SPEAK` invitation — the guest accepted and their mic still could not start. Mute "worked" because it needs nothing but the message | unmute delegates to `letThemSpeak`, which grants `set_participant_can_publish` **first** and then invites; the guest waits up to 1.5 s for the right before enabling the mic; the People row shows **View only** + **Let them speak** for anyone who cannot publish (`ac8c68b`, `src/lib/hostControlsWiring.test.js`) |
| Delete a participant but they rejoin | invite token still valid | removal passes `revoke_token_ts` (ADR 0011) |
| Linux desktop: no calls at all | WebKitGTK ships without `ENABLE_WEB_RTC` | expected; capability negotiation has a `no-webrtc` state (ADR 0013) |
| macOS media E2EE stalls the WebView | WebKit bug documented in `docs/webkit-macos-e2ee-stall-report.md` | media E2EE is gated off on macOS until fixed (ADR 0012); Windows measured GO (ADR 0014) |
| Windows console shows literal `←[1m` garbage, or no colour at all, running an on-prem script | cmd.exe / PowerShell only honour ANSI after `ENABLE_VIRTUAL_TERMINAL_PROCESSING` is set for the console handle; a console that refuses it must get plain text | `cli_style._windows_has_vt()` sets the flag via `ctypes` (`SetConsoleMode`) and caches the answer; a refusal falls back to plain output with ASCII markers (`[ok] [x] +-`). Never print escape codes without that check — and test the piped path too (`… creds \| grep`) |
| App pasted from `creds` still says `ws://localhost:7880` while the stack advertises a tunnel/LAN address | `creds` used to print `localhost` unconditionally, but the app's server URL is embedded in every invitation it mints — `localhost` mints links no phone can open | fixed 2026-12-31: `creds_url_host()` in `scripts/livekit-local.py` prints `LIVEKIT_NODE_IP` once `LIVEKIT_BIND_ADDR` is non-loopback **and the server answers there** (a stale `LIVEKIT_NODE_IP` from another network measured the same day: `172.16.0.14` did not answer from the Mac that held it — printing that URL was worse than localhost). The stale case prints `ws://localhost:<port>` with a warning naming the address. Re-run `creds` / `onprem-install.py` after the VPN address changes |
| Running `livekit-local.py up` (or `restart`) while the stack was started with a profile kills that container | both verbs pass `--remove-orphans`, and a service whose profile is not selected is not in the compose project — compose removes it as an orphan. `onprem-install.py` used to call a bare `up` | pass the flags of what is running: `--recording` (egress), `--messaging` (mailpit), `--issuer`. Since 2026-12-31 `onprem-install.py` reads `docker ps --format {{.Names}}`, picks `restart` when `visualtalk-livekit` is up (that is what makes a new `LIVEKIT_NODE_IP` reach the server), `up` otherwise, and re-applies the running profiles |
| **A guest in the waiting room is admitted fine, yet their screen shows the red "another participant joined with the same identity" banner** (server log: `participant closing … reason: DUPLICATE_IDENTITY` for that guest, right when the organizer pressed Admit) | admitting reconnects the guest with a fresh token, and `connectToMeeting` created a **new `Room` without closing the lobby one**: one server, two connections presenting the same identity, so LiveKit drops the earlier — and the *old* Room's `RoomEvent.Disconnected` handler wrote `describeDisconnect(2)` into the session that had just joined, wiping its raised hands, recording notices and audio. The meeting itself works, which is why it looks like a false alarm | fixed 2027-01-01: `connectToMeeting` detaches (`removeAllListeners`) and closes the previous Room **before** creating the new one, and the `Disconnected` handler returns early when `newRoom !== liveRoom`. `src/lib/roomWiring.test.js` pins both. Verified against the local stack with headless Chrome + real `livekit-client` 2.23 (`tb-bug` left open → lobby Room gets `2`; `tb-fix` closed first → no `Disconnected` at all, server logs `CLIENT_REQUEST_LEAVE`): the harness needs `--disable-features=WebRtcHideLocalIpsWithMdns`, or Chrome advertises only an mDNS host candidate and the connect fails with `could not establish pc connection` |

### 6.5 E2EE / security review

The full checklist lives in `.agent/skills/e2ee-review/SKILL.md`. The history that shaped
it, so a reviewer knows what is *fixed* and what is *accepted*:

| Symptom | Cause | State |
| --- | --- | --- |
| A modified client can impersonate another participant | ciphertext `sender` field not bound to the transport sender | **fixed** — `E2EE_SENDER_MISMATCH`, key import bound to the LiveKit identity |
| Replayed ciphertext renders again | no seen-set | **fixed** — per-session replay window, silent drop (`E2EE_REPLAY`) |
| Old key message rolls a peer back | key import overwrote unconditionally | **fixed** — TOFU pinning, `E2EE_KEY_CHANGED`, same-key re-import is a no-op |
| Message shows "encrypted" with no recipients | empty `wrappedKeys` accepted | **fixed** — fail-hard wrapping; send aborts and keeps the draft |
| Plaintext sent when encryption throws | fail-open fallback | **fixed** — no plaintext fallback; error bubble instead |
| Reordered/omitted file chunks undetected | chunk metadata outside the AEAD | **fixed** — chunk AAD binding + whole-file manifest/completeness check |
| Keys linger in memory | crate drop behaviour assumed | **fixed** — `zeroize` on HMAC/HKDF buffers, key maps, stack copies, decrypted plaintext; `Drop for E2EESession` |
| SFU sees everything | metadata is not encrypted | **accepted & documented** — sender, name, timestamps, message ids, file name/size/chunk count, timing |
| Compromised key exposes past messages | one ephemeral keypair per meeting, no ratchet | **accepted & documented** (Tier 3, doc-only) |
| MITM possible on first contact | peer keys arrive in-band over the TLS signalling channel | **mitigated** — per-peer safety numbers for out-of-band comparison; there is still no OOB verification *by default* |

Rules that keep this honest: never claim E2EE from a UI label, a boolean, or a comment; do not
weaken a check to make a test pass; do not propose a rewrite when a narrow protocol fix is
enough. Any change to algorithms, curves, key sizes or key usage **invalidates the ANSSI
attestation** (dossier 34842510) — say so explicitly when reviewing crypto changes.

### 6.6 Release / CI

| Symptom | Cause | Fix |
| --- | --- | --- |
| Tag pushed, nothing happens | the `Release` workflow was `disabled_manually` | re-enable it in repo settings; a disabled workflow silently ignores tags |
| Release assets 404 | the workflow creates a **draft** | `gh release edit v<ver> --draft=false` after checking `.assets[].name` |
| `gh release upload` says "no matches found" | `gh` honours `.gitignore` when globbing | copy the gitignored zip through `/tmp` first |
| iOS job skipped | `IOS_CI_ENABLED` repo variable not `true` | set it; the job also needs the signing secrets |
| iOS job cancelled ~15 min in with zero steps | runner acquisition, not a build | the job now logs `RUNNER_NAME`/ImageOS/`uname -m` and has a 60-min timeout — read those lines |
| a **desktop** macOS matrix leg cancelled with zero steps while its sibling built fine | the account's macOS runner/quota, not the code: the queued leg is reaped ~15 min in, and an immediate re-run usually cannot get a slot. `gh run rerun --job <id>` refuses such a leg outright ("cannot be rerun") — only `--failed` at run level is accepted | `gh run rerun <id> --failed` retries only the cancelled leg; if it recurs, publish later or accept the leg being absent — do **not** substitute a local build into a CI release without saying so. Seen again on **2026-12-24 (`v3.4.3`)**: `runner_id 0`, zero steps, 15 min queued, sibling x86_64 leg green. The `aarch64.dmg` was rebuilt locally from the same tree (`git diff v3.4.3 HEAD` = docs only), `adhoc` / `TeamIdentifier=not set` — the same posture CI produces — then `gh release upload`ed and disclosed in `docs/release-notes-3.4.3.md`. The updater `.app.tar.gz` cannot be reproduced that way: Tauri emits it only when `bundle.createUpdaterArtifacts` is configured, not merely when the signing key is present, and this app has no updater plugin, so that asset is unused. **2026-12-31 (`v3.5.0`)**: same signature (`runner_id 0`, zero steps, 21 min) — but `gh run rerun 52845072963 --failed` **did** acquire a runner (`runner_id 1000000252`) and all seven jobs went green, so retry first; the catch is the duplicate-draft row below |
| a `--failed` rerun of a cancelled leg is green but the release gains no assets | the retry's tauri-action only accepts a **draft**: it logs "Found release with tag v… but it's NOT a draft! … Creating one." and creates a **duplicate draft release for the same tag**, uploading the assets there | move the assets from the duplicate onto the published release by API (`GET /releases/assets/<id>` with `Accept: application/octet-stream` → `POST https://uploads.github.com/repos/<owner>/<repo>/releases/<published id>/assets?name=…`), check each returned `digest`, then `DELETE /releases/<draft id>` — `gh api /releases` lists both, pick the non-draft id. Seen 2026-12-31 on `v3.5.0` (`docs/release-notes-3.5.0.md` §3.1); avoid it by publishing the draft only once all nine assets are present |
| GitHub release body is only `**Full Changelog**: …` | the workflow creates the release with no body; the GitHub-body copy is pasted by hand | extract the `docs/release-notes-<ver>.md` §3 fenced block to a file and `gh release edit v<ver> --notes-file <file>` — the auto line stays otherwise (`v3.4.4` carries a hand-set body, so match it) |
| Removing a throwaway `v*` tag fails | `v*` tags are protected | lift the tag protection rule first |
| Accidental push of stray history | a local backup branch still holds the pre-rewrite commits | **never** `git push --all` / `--tags`; push one tag by name; delete the branch when comfortable |
| Downloads page shows stale versions | `build-downloads-page.py` not re-run | regenerate from GitHub digests (`--macos-signing`, `--windows-signing`) and `pnpm cf:site` |
| The `/downloads/` hash ≠ the zip it links (page says one SHA-256, the file answers another) | the server zip ships `package.json`, `pnpm-lock.yaml`, `scripts/livekit-local.py`, `scripts/cli_style.py` and `docker/*` (the ALLOWLIST), and `pnpm cf:site` rebuilds the zip **before** uploading — so *any* edit to one of those, even a `scripts` entry in `package.json` with no release, changes the hash while the page and `SHA256SUMS.txt` are not regenerated. CI/deploy cannot catch it: the build is reproducible, the published hash is what drifts | re-run `python3 scripts/build-downloads-page.py --tag v<current>` (rewrites the page **and** `SHA256SUMS.txt`) and deploy again; then check the four-way chain — local zip = live zip = `SHA256SUMS.txt` = the `/downloads/` row. Seen 2027-01-01: `a6d08e5` added the `release:mobile` scripts to `package.json`, zip went `c3cb0831…` → `e4f31731…`, page still quoted the old hash (fixed in `3d3e455`) |
| A commit claims a feature but is **missing its Rust half** | `git add -A src` matches `src/` only — `src-tauri/src` is a different path component, so the JSX staged and the command did not. Seen 2027-01-02: `get_onboarding_dismissed` / `dismiss_onboarding` stayed uncommitted, so the webview would have logged "command not found" (caught in a `catch`, so the first-run screen simply never appeared) | stage both trees (`git add -A src src-tauri/src`, or plain `git add -A`), read `git show --stat` right after committing, and let `src/lib/firstRunWiring.test.js` be the net: it fails when a command `MainWindow.jsx` invokes has no `fn <name>` in `commands/profile.rs` or is not in the `generate_handler!` table |
| A corrected claim is still on the live site after deploying | the same claim existed twice on the page (visible prose **and** JSON-LD, or page **and** its generator script) and only one copy was edited | grep the whole `site/` for the phrase before committing; the structural checker validates tags/links, never truth. Right after a deploy, re-fetch with a cache-buster (`,?cb=1`): Cloudflare serves the previous HTML for a minute and looks exactly like a missed edit |
| Pro artifacts on the public CDN | `cf:*` defaults to CE | `scripts/deploy-cloudflare.py` refuses Pro without `--allow-pro`; leave it that way |
| A required setup step exists only in `docs/` or a script, not in the public guide | the capability was built script-first (on-prem wizard, `phone_steps()` handout, `docs/on-prem-livekit-remote-guests.md` §6) and `site/how-to/` was written from the LAN-only bundle README | when a feature needs a third-party app on **both** ends (e.g. Tailscale or WireGuard on the server computer **and** the guest's phone for remote guests), the public `site/how-to/` (EN + FR, prose **and** JSON-LD) must spell the steps out, and `docker/bundle-readme.md` must say it too — the zip ships no wizard scripts (`scripts/onprem-install.py` is not in the allowlist). Check: `grep -rn 'Tailscale\\|WireGuard' site/` returned **zero** hits on 2026-12-30; the package-server-stack allowlist excludes both helper scripts |
| Copy calls the Community Edition **"open source"** — or says "free for non-commercial use" | **AGPL-3.0 since 2027-01-02** (ADR 0026): the claim is now correct, and the old non-commercial wording is now the bug — CE may be used commercially | say "free software under the GNU Affero General Public License v3.0 (AGPL-3.0); source public" and never "free for non-commercial use". The live App Store / Play listings' "fully open source" needs no correction any more; the 2026-12-30 rewrite of 12 site pages + README/SUPPORT/llms was reverted to AGPL wording in the same sweep, and `LICENSE`, `EULA`, `THIRD_PARTY_NOTICES` (generator), the in-app `LicenseScreen` summary and `package.json` were all changed together. Positioning stays: own server first, LiveKit Cloud is the trial, say when Zoom/Meet/Jitsi are quicker |


### 6.7 Store / compliance

| Symptom | Cause | Fix |
| --- | --- | --- |
| iOS build approved but invisible in the EU | DSA trader declaration missing → EU27 hard-blocked | file the trader declaration (done 2026-11-23); then re-select territories (all minus CN/RU/BY/embargoed) |
| "Ready for Distribution" sits for days | availability limited to ~15 territories rather than the intended worldwide set | re-select every intended territory; Russia/Belarus deselected per packet §5 |
| Apple asks for an address document | DSA address verification (case 103022306619) | Kbis first, utility bill/tax notice second, bank statement last (`export-compliance-pro` §5) |
| Replying to Apple's DSA mail bounces or can't be sent | the DSA notice comes from a **no-reply** address; the Developer Support contact form **opens a new case** each time (2026-12-10 → case 103029271288) | send through the form, name the old case in the subject, and record both numbers in the packet (`apple-org-migration.md` §2/§4). Note the distinction: a **human reply on the resulting case does accept answers** (2026-12-17, the migration thread) — answer there and keep the form as the fallback, not the default |
| App Store build carries the **previous** version (archive says 3.3.44 while the repo says 3.4.0) | `tauri ios init` bakes the version into `gen/apple/project.yml` **once**; a later `tauri.conf.json` bump never reaches the Xcode project | `python3 scripts/fix-ios-project.py` (syncs CFBundleShortVersionString/Version from `tauri.conf.json`, re-runs xcodegen), confirm with `--check`, then read the version back out of the built `.ipa` (`PlistBuddy -c 'Print :CFBundleShortVersionString' Payload/*.app/Info.plist`) before uploading |
| Uploaded an iOS build but the version record still says "No build selected" | a delivered build and an App Store *version* are separate objects; TestFlight's yellow **"Ready to Submit"** is not a submission | App Store tab → the version record → **Build → + Build** → pick `x.y.z (build)` → *What's New* → **Add for Review → Submit to App Review**; only that moves it to *Waiting for Review* |
| Play production upload rejected | production **access** is a separate gate from a release | wait for the access approval, then upload the AAB |
| Play production access **denied** — "More testing required" | the closed test had no engaged testers and no feedback-driven update; the gate is not a stopwatch | ship a feedback-driven closed-test update, keep ≥ the console minimum engaged for ≥14 more days, keep a dated feedback→change list, then re-apply (`play-store-submission` §7, 2026-12-09 entry) |
| Testers opted in but the app still looks "untested" | opt-ins were counted, installs and opens were not; the published minimum is **12 continuous** testers, not 20 | run `docs/play-tester-feedback-kit.md` (form + group + `feedback-log.csv`), ship the update mid-window, and log `feedback_at` per tester |
| Version numbers disagree between desktop and Play | Android versionCode can never be reused | `tauri.conf.json` is the source; bump both channels together next opportunity |
| Export questionnaire answered inconsistently | `ITSAppUsesNonExemptEncryption` changed on one edition only — note both plists now read `<false/>` for **different** reasons (CE: no custom crypto; Pro: the 2026-12-08 exempt mass-market owner decision), so identical values are not a bug to fix | read `docs/export-compliance-pro.md` §6/§7 before touching the key; do not "sync" the two files (§5.12) |
| Compliance → Digital Services Act reads **Rejected** and the EU stays dark | trader contact could not be verified: the account is an individual at a home address, while the proof uploaded was the company's Kbis at its registered office | owner chose **path B** on 2026-12-10 — organisation enrolment for Miradata (D-U-N-S + Kbis in hand), unhurried; sequence, prerequisites and the note to Apple in `docs/apple-org-migration.md` |
| Console says **Rejected** / rows read "Trader Status Not Provided", but is the app actually on sale? | the Console state and per-app rows are **not** the storefront's truth, and they lag (2026-12-10 `Rejected` → EU live on 2026-12-11 with no Console re-read) | verify from **outside**: `curl 'https://itunes.apple.com/lookup?bundleId=com.katebg.visualtalk&country=fr'` (also `de`, `us`) — `resultCount: 1` **is** the proof the storefront lists it, and it also returns the live `version`, `releaseDate` and `sellerName`. Never conclude availability from a Console row alone. For the **version** date read `currentVersionReleaseDate`, not `releaseDate` — the latter never changes (it is the first release, 2026-11-23; 3.4.0 shipped 2026-12-12) |
| Paid Apps Agreement "Processing" while the EU stays dark | a banking/payout hold, not the EU gate — free apps ride the Free Apps Agreement | wait out the 24 h and fix the DSA declaration instead of re-editing banking |
| EU27 still dark after the DSA is approved | availability is a separate per-app step the DSA does not perform | `Pricing and Availability → App Availability → Countries and Regions`: all EU27, worldwide minus CN/RU/BY |
| Availability rows read "Trader Status Not Provided" | the per-app rows mirror the account-level DSA state; ASC exposes no per-app control | fix the account-level declaration (red banner → `Complete Compliance Requirements`; path B in `docs/apple-org-migration.md`); the rows clear once it is approved |
| Apple says it will "migrate your individual membership to the organization" | that is **not** enrol-a-new-organisation + transfer-the-app: the **team** is migrated, the app stays inside it, there is **no second $99**, the expiry date carries over, and the seller / ASC company name changes to the legal entity automatically (2026-12-17 and 2026-12-21, case 103029271288) | plan the in-place migration (`docs/apple-org-migration.md` §2–§4c) in a **quiet week**: the *Certificates, Identifiers & Profiles* portal is offline for the duration and Apple says the account "can't be accessed as long as organization enrollment will take to complete", so no upload, submission, certificate or profile work can happen. **The Team ID does not change** (Apple, 2026-12-21) — do not re-issue certificates, profiles or CI secrets "for the new team"; read the Team ID once afterwards anyway |
| The EU27 go dark **again** after an org migration | the DSA trader declaration does **not** follow the entity — Apple: "you have to submit the Digital Services Act again for the company" (2026-12-21). **Softer on 2027-01-02:** Apple also said "your app will remain available on the App Store while your new organization trader declaration is being completed and reviewed" | file the company declaration the day the account is usable again, then verify from outside with the storefront lookup (`?bundleId=com.katebg.visualtalk&country=fr`) — a support statement is not a guarantee; a pending declaration did hide a live app from all 27 EU storefronts for 18 days in Nov–Dec 2026, before Apple said this |
| Who triggers an Apple individual→organisation migration, and who does what next | Apple's 2027-01-02 mail (case 103029271288): *"We will initiate the migration process from our end. Once we trigger this step, you will be able to complete the organization enrollment from your end using Miradata's legal entity details, D-U-N-S number, and supporting documentation such as your Kbis."* | the owner's message is a one-line *"we are ready"* — no documents; then the **owner completes the organisation enrollment** on Apple's prompt. CIP stays dark "from the moment the migration begins until your organization enrollment and the migration itself are fully completed". The same mail closed the **website** question: the public company notice on the site is sufficient, so a redacted WHOIS registrant needs no change |
| Tax/agreements after an org migration | they are re-filed, not carried over — Apple: "the Tax information with new agreements" (2026-12-21) | as the company: W-8BEN → **W-8BEN-E**, agreements re-accepted, DAC7 re-filed, bank holder matching the entity. Export *Sales and Trends* for the individual membership **before** starting; it is unavailable afterwards |
| Apple requires "the domain name must be associated with your organization" | `visualtalk.app` is registered through **Cloudflare with privacy protection**, so the registry record shows the registrant as `DATA REDACTED` (cc FR, state "seine st-denis") — a redacted record cannot corroborate a company, and redaction is the GDPR norm for `.app` | check with `curl -s https://pubapi.registry.google/rdap/domain/visualtalk.app` (registrar/events) and `curl -s https://rdap.cloudflare.com/rdap/v1/domain/visualtalk.app` (the registrant vcard); plain `whois visualtalk.app` on macOS returns only the IANA/TLD object and looks like "no data" — it is not evidence. State the redaction openly in the reply and ask whether the registration itself must name the company; never write "the domain is registered to Miradata" (§4c, 2026-12-31) |
| Storefront lookup still returns the **previous** version right after a release | Apple propagates a release **per storefront**, not atomically | re-check later and never conclude "not live yet" from one country: on 2026-12-24 `fr` answered 3.4.2 while `de` and `us` still answered 3.4.1, and on 2026-12-31 (`3.5.0`, released 05:22Z) nine storefronts answered 3.5.0 at 09:00Z while **`fr` still answered 3.4.4 four hours on** — and the endpoint is CDN-served and inconsistent: fr answered 3.5.0 on three consecutive passes at ~09:10Z, then fr **and de** answered 3.4.4 again at 10:05Z while us/gb/ca stayed 3.5.0 — so probe several storefronts (`fr de us gb ca es it jp`) over several passes and let the majority decide, never one reply. `releaseDate` is per storefront too (first availability *there*: 2026-11-23 in us/gb/jp, 2026-12-11 in fr/de) — the version date is `currentVersionReleaseDate` |
| An Apple approval notice is quoted as an approval **time** | the notice's `Submitted:` line is the *submission* moment; it appears on the review-outcome mail too, which carries no approval timestamp of its own | don't convert it into an approval time. Bracket the approval instead: submission → `currentVersionReleaseDate`. 3.4.2: submitted 2026-12-23 11:30 PST, released 2026-12-24T05:38:20Z = 2026-12-23 21:38 PST, so approval falls inside that window |
| Transporter shows **"THE APP IS READY FOR SALE."** | that line describes the *build* — the package was delivered and accepted — not an App Store release | a delivered build is not a version submission: attach it to the version record and submit (row above), then wait for `version` to change in the storefront lookup. A Transporter log also shows a `buildUploads` record in `AWAITING_UPLOAD` created *before* the upload (an earlier closed/cancelled attempt leaves one behind; the delivery resumes it) — only `uploadedDate` counts. 3.4.4: record `createdDate` 01:34:58-08:00, `uploadedDate` 02:37:41-08:00, released 23:19:25Z the same day |
| Someone proposes **bundling a VPN client** "for privacy" | a tunnel is not a Tauri feature — iOS/macOS need a Network Extension + Apple entitlement (guideline 5.4), Android needs `VpnService` + Play's VPN policy, Windows needs Wintun + an elevated service; and a new tunnel cipher suite re-opens ANSSI 34842510 and the export packet | don't build it (ADR 0022). The VPN shape is **Path B** — the customer's own tunnel, which `onprem-path-b-vpn.py plan\|check` and `onprem-install.py --vpn` already diagnose. Privacy asks go to media E2EE (ADR 0012), or the scoped relay-only `iceTransportPolicy: 'relay'` — **client-side**, because the OSS server cannot send `forceRelay`; it needs TURN (Path A) |
| Someone proposes a **standalone companion VPN client** (its own app, like Tailscale's) | already scoped 2026-12-27: it contradicts ADR 0022 decisions 1/3, and it costs ≈54–84 person-days across four platform tunnels plus a second ANSSI filing — while the appliance is *already* a WireGuard server (`configure_wireguard`, one hardcoded `[Peer]`) and the guest QR is documented in `phone_steps()` but unimplemented | **deferred by the owner to the 2027 Pro build phase** (not before 2027-06) — do not start it unasked; ADR 0023 carries the inventory, the cost table, P0 and the kill criteria. Cheapest substitute first: per-guest `[Peer]` add/revoke + a QR of `wg-client.conf` |
| Play Console → **Third-party app stores** shows "App listing was published on …" + **Needs attention** | from 2026-07-22 a US court order (*Epic v. Google*) makes US Play listings — metadata only, installs still route through Play — available to third-party US Android stores; under the account default ("manage individually") Google **auto-publishes when a 30-day notice is ignored**. Seen 2026-12-31: Aptoide Games 07-30, Galaxy Store games 09-15, Onside 10-12, Skich 10-22 — three of them games storefronts, and the mirrored copy still says "fully open source" | choose **"Do not publish any of my app listings on any third-party app stores"** (global opt-out); removals from what is already out are per store (row link / claim route); re-check a week later. Nothing installable was ever redistributed: Play has no production release (PDP 404) so those listings are dead ends. Details: `play-store-submission.md` §7 "Third-party app stores" |

**Owner-only facts** (never infer or "fix" these): the publisher entity (personal Play account
vs Miradata), territory list, counsel engagement status, BIS/SBDU position, and every
account-level approval state.

### 6.8 Git, PII and local tooling

| Symptom | Cause | Fix |
| --- | --- | --- |
| `git add -A` about to publish identity documents | `docs/*.pdf`, `docs/anssi-*`, `docs/bis-*` are gitignored; a *new* official PDF is not | check `git check-ignore -v <path>` before staging; publishing a docs PDF on purpose needs an explicit `!docs/<file>.pdf` line |
| A file appears ignored that should be tracked | the blanket `*.md` / `*.txt` / `*.lock` rules | add a `!path` negation **after** it (last match wins) and verify with `git check-ignore -v` |
| Local agent rules want to be committed | owner decision: agent rules and the ship schedule stay local-only (history was rewritten to keep them out) | keep them ignored; never re-add a whitelist negation for them |
| `docs/kBis.pdf` questions | it was tracked once (commit 59b4820), untracked 2026-12-08, still in older history | owner declined a history purge; do not re-add it |
| Secrets appear in a diff | secrets scanning is not automatic locally | run `gitleaks` before pushing build/release work; the repo has a `.gitleaks.toml` allowlist |
| GitGuardian reports "Generic High Entropy Secret" on a commit that only adds tests/docs | the fixture was a realistic-looking random sample: `LIVEKIT_API_SECRET=Q7mN2vX9pL4tR8wZ3kF6yB1sD5hJ0cGq` in the new `serverCredentials.test.js` and the same block in the how-to pages — flagged 2026-12-30 on `eac4aaf`. Secret scanners cannot tell a fixture from a live credential | no rotation: prove the real value is not in git (`git ls-files docker/.env` empty, `git grep <prefix> origin/main` absent), mark the incident **false positive** in GitGuardian, and replace the sample with a low-entropy placeholder (`not-a-real-secret-example`, commit `f6f0d9f`). Never put random-looking values in tests or doc samples |
| Proposal to use graphify/gsd/other agent frameworks | policy | MCP is limited to `context7`; local agents/commands live in `.opencode/` (ADR 0001) |

## 7. Working protocol

1. **Plan before editing** for anything non-trivial; get agreement, then make the smallest
   change that satisfies the task. No drive-by refactors, no mass reformat.
2. **Read before writing.** Open the file, the ADR and the nearest test. If a decision looks
   wrong, write a superseding ADR — do not re-litigate in chat and do not silently diverge.
3. **One scoped task per session.** Long sessions lose track of which tree state (CE stub vs
   Pro swap) they are in, which is how Pro sources get committed.
4. **Report what actually ran.** "Builds" without a command and an exit code is not a claim.
   Note skipped checks and manual steps explicitly.
5. **Clean up state you created:** `setup-pro.py --revert`, `livekit-local.py down`, kill the
   RTMP sink, delete temp files, leave the tree on the CE stub.
6. **Commit style** (verified from `git log`): `type(scope): imperative summary` with types
   `feat|fix|docs|chore|ci|refactor|test|perf`, scopes like `e2ee`, `scripts`, `play`,
   `release`, `docker`, `streaming`, `privacy`, `compliance`, `repo`.
7. **Dependencies are a decision.** Justify the package, keep pnpm the only manager, never
   hand-edit a lockfile, run `pnpm notices`. Prefer using something already in the graph —
   `zeroize` was used from the existing dependency tree instead of adding a crate.
8. **Local-only knowledge stays local.** Local agent rules, `.agent/skills/`, `src-tauri/e2ee-pro/`,
   `agentsi-submission/`, `Misc/`, owner credentials and identity PDFs never enter a commit.

## 8. Where time actually goes

Ranked by how often it has bitten this project (recorded + verified):

1. **Wrong tree state** — Pro sources installed and not reverted; `gen/` stale after a
   version bump; `keystore.properties` lost with a regeneration. Check `git status` plus
   `setup-pro.py --check` at session start and end.
2. **Environment addresses** — `LIVEKIT_NODE_IP`, `TAURI_DEV_HOST`, invite links carrying an
   old URL, `host.docker.internal` from inside egress. Networking mistakes look like code bugs.
3. **Store/account gates** — DSA trader status, territory selection, production access,
   address verification. None of these are code; all of them stall a release.
4. **Silent-failure frontend traps** — `lazy()` default export, missing i18n key, unimported
   JSX component. Builds stay green; the UI does not.
5. **Version/number drift** — three version files, Android versionCode, `product-release/`
   contents, downloads page.

## 9. Limits of this document

- Session logs, ADRs and runbooks were written by agents and the owner; anything marked
  *recorded* is believable but was not re-executed for this file.
- Store, legal and account state changes daily and is **owner-only**. Do not "correct" the
  Play/Apple/ANSSI sections from this file without asking.
- The Pro implementation in `src-tauri/e2ee-pro/` is not readable from a fresh clone; the
  E2EE rows above describe behaviour reported by its runbook and reviews, not code you can
  inspect here.
- Nothing here is a security, legal, or export-compliance opinion.

## 10. Glossary

| Term | Meaning here |
| --- | --- |
| CE / Community | Public edition; no purchases, no Pro features, E2EE stub |
| Pro | Paid edition (`--features pro`): E2EE + streaming + recording + backgrounds + AI |
| Organizer | Whoever holds LiveKit API credentials **for that server**; the role is credential-scoped, not a stored flag (ADR 0011) |
| Egress | LiveKit's recording/streaming service (`docker/`, `egress.yaml`) |
| E2EE | End-to-end encryption of chat and files; media E2EE is a separate feature (ADR 0012) |
| TOFU | Trust on first use: a peer key is pinned and later changes are refused |
| Safety number | Fingerprint of a peer key, for out-of-band comparison |
| Handover | A live test plan plus its run log, in `docs/handover/` |
| Packet | A store or export submission packet in `docs/` |
| Tree state | Which `e2ee.rs` is installed (CE stub vs Pro) plus whether `gen/` matches the current version |

## 11. Maintaining this file

Add an entry only when something **actually happened** (a failed build, a bad release, a
confusing recovery), and prefer a row in §6 over prose. Annotate or remove a row once the tool
or version behind it changes. Keep it free of secrets, personal data, credentials and anything
that belongs in `src-tauri/e2ee-pro/`.

Change log:

- 2026-12-09 — created. Compiled from `Guidance.md`, `AGENTS.md`, `docs/decisions/`,
  `docs/desktop-release-runbook.md`, `docs/handover/`, `docs/play-store-submission.md`,
  `CHANGELOG.md`, the owner's local ship schedule, `package.json` and `scripts/`;
  verified against the working tree (`cargo test` 113 passing, `setup-pro.py --check`
  reporting the CE stub, `git log` commit style, `.gitignore` states checked with
  `git check-ignore -v`).