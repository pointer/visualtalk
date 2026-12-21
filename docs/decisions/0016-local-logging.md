# 0016: Local logging with a user-controlled file switch

- Date: 2026-12-21
- Status: accepted (implementation pending)

## Context

Today the app has debug *output*, not logging.

- **Rust:** one raw `eprintln!` on a failed event emit (`src-tauri/src/events.rs:97`).
  `AppError` (`src-tauri/src/error.rs`) carries a `message` documented as "logged", but
  nothing writes it anywhere. No `log`/`tracing` facade, no sink, no level, no file, no
  rotation.
- **Frontend:** 109 ad-hoc `console.*` calls across 21 files (`src/lib/useLiveKitRoom.js`
  23, `src/components/ChatPanel.jsx` 12, `src/components/chat.jsx` 9, …) with no level,
  timestamp, module tag, persistence or redaction rule.
- **Diagnostics that exist** are dev-only and single-purpose: `E2eeProbePanel` (behind
  `PROBE_ENABLED`, dead-code-eliminated from production builds) and
  `get_energy_efficiency_stats` (Pro).

Consequence: a Play closed-tester or an App Store reviewer reporting "it didn't work"
leaves nothing to inspect. The two-client host-controls verification outstanding since
2026-11-30, and Play's 2026-12-09 production-access denial ("gathering and acting on user
feedback through updates"), both need evidence the app cannot currently produce.

Constraints that shape the decision:

- Privacy-first: no analytics, no telemetry (`docs/play-tester-feedback-kit.md`). A local
  file is not telemetry, but it must not become a hidden record of who met whom.
- "Dependencies are a decision" (AGENTS.md): a new crate family needs `pnpm notices` +
  `pnpm license:check` (CI drift check).
- `log` 0.4.34 is already in `Cargo.lock` transitively, so using the `log` facade adds no
  package.
- Mobile is a first-class target (iOS 3.4.0 released 2026-12-12).

## Decision

1. **Stack:** `log` (facade) + `tauri-plugin-log` 2.x. Justification: file rotation
   (`max_file_size` + `RotationStrategy::KeepOne`), per-target runtime filtering, and
   platform-appropriate targets. Hand-rolling the equivalent is ~150 lines of
   rotation/concurrency/crash-safety we would own. The plugin re-exports `fern`, so this
   is a new crate family — THIRD_PARTY_NOTICES must be regenerated.
2. **One redaction point in Rust** (`src-tauri/src/logging.rs::redact`): LiveKit JWTs
   (`eyJ…`), `api_secret` / `smtp_password` / `twilio_auth_token` values,
   `Authorization: Bearer`, URL credentials, Twilio SIDs (`AC[0-9a-f]{32}`), E.164
   numbers, e-mail addresses. Frontend records arrive through a single
   `log_frontend(level, target, message)` command (closed level set, 4 KiB cap)
   registered in the one `generate_handler!` table — so no plugin JS API, no
   `log:default` capability, and redaction cannot be bypassed from JS.
3. **The file sink is user-controlled** by a Settings switch (items 4-5). It is a
   *persistence* switch only: verbosity stays Info in release / Debug in development,
   with `level_for("visualtalk_lib", …)` as the escape hatch. No level dropdown.
4. **Persistence:** `UserSettings.log_to_file: bool` with `#[serde(default)]` so
   pre-existing `settings.json` files load (same technique as `report_email`, `demo_mode`,
   `contacts`). **Default: `false`** — see §Default. It is applied after the persisted write
   succeeds inside `update_user_settings` (`commands/profile.rs`) — no new command
   registration is needed for the switch itself.
5. **Runtime toggle without restart** via a *per-target* filter over a static atomic.
   Verified 2026-12-21 against tauri-plugin-log 2.10.2:
   `Target::filter<F>(self, F) where F: Fn(&Metadata<'_>) -> bool + Send + Sync + 'static`
   takes a capturing closure, so a non-capturing closure reading a `static AtomicBool`
   satisfies it. An earlier assumption that only the global `Builder::filter` existed — and
   would therefore silence stdout along with the file — was **wrong**.

   ```rust
   static FILE_LOGGING: AtomicBool = AtomicBool::new(true);
   pub fn set_file_logging(enabled: bool) { FILE_LOGGING.store(enabled, Ordering::Relaxed); }
   // Target::new(TargetKind::LogDir { file_name: None })
   //     .filter(|_| FILE_LOGGING.load(Ordering::Relaxed))
   ```

6. **Local-only and honest UI:** the hint states where the file is, that it never leaves
   the device, and what is stripped. "Clear logs" removes files; switching off does **not**
   delete existing logs (a failure captured while logging was on survives), and says so.
7. **`PRIVACY.md`** gains one line in the local-data section: logs stay on the device and
   are shared only if the user exports them.

## Default: off (owner decision, 2026-12-21)

`log_to_file` ships **off**: a fresh install writes no log records until the user enables
Settings → About → Logging. What follows from that choice, accepted deliberately:

- **No custom serde default is needed.** `#[serde(default)]` on a `bool` already yields
  `false`, so a legacy `settings.json` without the key loads with logging off — the
  `default_true` helper in the earlier draft is dropped, and the setting needs no migration.
- **Support costs one round trip.** A report now starts with "Settings → About → Logging →
  on, reproduce, then Show folder". The Settings hint and `SUPPORT.md` must say that instead
  of implying a file is already being written.
- **Silent first-run failures stay invisible** — a crash or hang before the user turns
  logging on leaves nothing to attach. That is the price of the tighter default, recorded
  rather than mitigated: no debug-only "force on" build flag is adopted here.
- **Accepted cosmetic consequence:** the LogDir target is set up at launch, so an *empty*
  log file can exist while the switch is off (see Consequences). Empty is not a record,
  nothing is appended to it, and switching off never deletes existing content.
- **Late data beats no data:** with the per-target filter, turning logging on takes effect
  on the next record — the round trip costs a minute, not a restart or a new build.

`PRIVACY.md` and the Settings hint keep the wording decided above: local only, stripped of
secrets and identities, shared only if the user exports it.

## Proposed file layout

| File | Change |
| --- | --- |
| `src-tauri/Cargo.toml` | add `log`, `tauri-plugin-log` |
| `src-tauri/src/logging.rs` (new) | atomic, `redact`, `log_frontend`, filter helper, tests |
| `src-tauri/src/lib.rs` | plugin + targets; apply the persisted flag in `setup()` |
| `src-tauri/src/settings.rs` | field + `#[serde(default)]` + `Default` + tests (legacy file loads off; round-trip preserves on) |
| `src-tauri/src/commands/profile.rs` | apply the flag after `update_data` succeeds (invariant §5.3 rollback) |
| `src-tauri/src/commands/system.rs` | `get_log_dir`, `reveal_log_dir`, `clear_logs` |
| `src-tauri/src/events.rs:97` | `eprintln!` → `log::warn!`; close the `[CONCERN]` TODO at line 23 |
| `src/lib/log.js` + `log.test.js` (new) | `error/warn/info/debug(target, …args)`, cycle-safe, dev-mirrors to console |
| 21 frontend files | migrate the 109 `console.*` sites; `chat.jsx:306` debug stays debug |
| `src/components/SettingsPanel.jsx` | About → Logging group: switch, hint, path, Show folder, Clear logs |
| `src/locales/{en,fr,es}.json` | `settings.logging.*` keys |
| `PRIVACY.md` | local-logs line |

Details that must not be lost:

- **`reveal_log_dir` is Rust-side** (`app.opener().reveal_item_in_dir`).
  `capabilities/default.json` scopes `opener:allow-open-path` to `$APPCONFIG/*`, and
  macOS's log dir (`~/Library/Logs/<identifier>`) is outside that scope; a JS-side reveal
  would fail with a permission error.
- **iOS log dir = `document_dir()/Logs`**, so the Files app can retrieve it — reuses the
  `UIFileSharingEnabled` / `LSSupportsOpeningDocumentsInPlace` decision already documented
  in `lib.rs` for Recordings.
- **Ordering caveat:** the plugin is built in `run()` but the flag lives in `AppState`,
  created inside `setup()`. Records emitted before that point (dotenv, the LiveKit-store
  migration) use the default. Comment it; do not redesign.
- **`IS_MOBILE`** from `src/lib/platform.js` hides the folder button on phones.

## Consequences

- A support case can start from evidence instead of "turn logging on and reproduce".
- Two documented TODOs close for free (`events.rs:23`, `src/lib/useTauriEvents.js:47`:
  warn on unknown/malformed event payloads).
- Known limit, accepted: an *empty* log file still exists while the switch is off —
  `FileOpenStrategy` has only `Append` and `Rotate` (verified 2026-12-21), so the file is
  opened at setup regardless of the filter. `clear_logs` removes it.
- Known limit, accepted: Android export is awkward (`app_log_dir()` reached via a file
  manager or `adb`); no share-sheet plugin will be added for this.
- Info level must not carry identities — no display names, e-mails, room codes/PMIs,
  chat or file content. Enforced by `redact` plus a test that pins the rule.
- Verification follows `docs/agent-playbook.md` §4: `cargo check && cargo test` (CE) **and**
  `cargo test --features pro`; `pnpm build`; `pnpm test`;
  `python3 scripts/check_jsx_refs.py`; `pnpm i18n:check`; `pnpm notices` +
  `pnpm license:check`; live toggle check on the log file's line count without restarting;
  `grep -Ec 'api_secret|eyJ|@' <logfile>` → 0; `cargo fmt` on touched files only
  (repo-wide rustfmt drift is known noise).

Related: [0017](0017-integration-surface.md) — any future integration surface must obey
this ADR's redaction rules and must never log or expose plaintext.

