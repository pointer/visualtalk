# VisualTalk 3.5.0 — per-channel release notes

Status: **iOS 3.5.0 LIVE 2026-12-31** (built 2026-12-30, submitted 2026-12-30,
approved 2026-12-31). Verified from outside, not from the Console:

- **iOS — APPROVED AND LIVE.** Apple's review-outcome mail (2026-12-31) accepted
  *App Version 3.5.0 for iOS*, ASC submission
  `b6390024-cb8a-4d76-a8a3-53f34a4e341d`, 1 item. Two reading rules from
  earlier releases: the notice's only clock — *Submitted: Dec 30, 2026 12:59 PM
  PST* — is the **submission** time, not the approval; and "eligible for
  distribution" is not a release, so the state was read from the public
  storefront lookup: **`version` 3.5.0**, `currentVersionReleaseDate`
  **2026-12-31T05:22:57Z**, `sellerName` AHMED KATEB GHEMARI. Storefronts do
  **not** flip atomically: at 09:00Z `es`, `it`, `be`, `ch`, `jp`, `de`, `us`,
  `gb`, `ca` already answered 3.5.0 while **`fr` still answered 3.4.4**
  (= 2026-12-28T23:19:25Z). The lookup is CDN-served and inconsistent: fr
  answered 3.5.0 on three passes at ~09:10Z, then fr **and de** answered 3.4.4
  again at 10:05Z while us/gb/ca stayed on 3.5.0 throughout — judge by several
  storefronts over several passes. `releaseDate` stayed per storefront
  (2026-12-11 in fr/de, 2026-11-23 elsewhere — first availability, never a
  version date).
- **Play**: `VisualTalk-3.5.0-3050000-universal-signed.aab` is on **closed
  testing (Alpha)**, rolled out (owner report, 2026-12-30) → `3050000` is
  **consumed** (a rebuilt AAB needs `3050100`). The public Play listing still
  returns **HTTP 404** (re-checked 2026-12-31) → nothing reached production; the
  production-access application (filed 2026-12-23) is still **in review**.
- **§5 copy triggers DONE and published the same day** — the how-to pair (prose
  **and** JSON-LD step 1) + `llms.txt` now say 3.5.0 / 2026-12-31; the
  server-stack zip is `visualtalk-server-3.5.0.zip` (`6c1cc4978777…`), the 3.4.4
  zip is deleted, the how-to links the 3.5.0 zip, the downloads page was
  regenerated for `v3.5.0`; `pnpm cf:site` ran and the **live** pages were
  fetched (both how-to languages, `llms.txt`, `/downloads/`, live zip SHA-256 =
  `SHA256SUMS.txt`).
- **Desktop GitHub release published 2026-12-31T08:01:58Z** as *Latest*
  (tag `v3.5.0` → `a244565`) — the publish happened while the tag run was
  still **failed** (its Apple Silicon leg was cancelled by runner
  acquisition). Closed the same day: the release now carries the full **9**
  desktop assets and the §3 body. Details, hashes and the two traps in
  **§3.1**.

## 0. What is in 3.5.0

App delta since `v3.4.4` = six commits — `70d1a49` (floating bars), `ac3c3b6`
(server profiles, ADR 0024), `b69d735` (test connection, undo, Settings i18n),
`0653f15` (ignored live probe test), plus the 2026-12-30 commits `eac4aaf`
(clipboard paste) and `ab1c53d` (Test connection names the wrong field) that
follow the bump — matching `CHANGELOG.md`
`## [3.5.0] - 2026-12-30`:

- **Several meeting servers, and a picker when you schedule.** Settings →
  Servers holds more than one LiveKit server (local Docker stack, LiveKit
  Cloud, on-prem), each with URL, API key, secret and optional guest-token
  issuer; default dropdown; edit/delete; Schedule asks which server to use and
  the choice is saved with the meeting (start, invite link and QR code all go
  to that server); meetings list/detail show the server name; an existing
  single-server config is migrated on first launch. Rust owns the profiles +
  probe (`src-tauri/src/servers.rs`, `docs/decisions/0024-server-profiles.md`).
- **Test connection before saving, and undo a delete.** The server dialog has a
  **Test connection** button (one authenticated LiveKit API call with the
  values typed in the dialog — stored secret when editing and left blank — and
  reports "Connection OK" or names what is wrong: unknown API key, wrong
  secret, unreachable server; it reads the LiveKit 401 body instead of quoting
  a decode error, `servers::probe` rewritten 2026-12-30). Deleting a contact
  or a server offers **Undo** for a few seconds (a deleted server is restored
  with its secret and default status; the secret never crosses to the UI).
- **Paste the server setup block into the Add a server dialog.** `creds --copy`
  in `scripts/livekit-local.py` prints the three values and copies the
  `docker/.env` block to the clipboard; pasted into any field of the dialog it
  fills URL, key and secret in one go (new `src/lib/serverCredentials.js` +
  paste handler in `ServersSection.jsx` + i18n key
  `settings.servers.pastedFromClipboard` en/fr/es; no Rust change). Docs
  updated the same day: how-to EN+FR (prose + JSON-LD), `llms.txt`,
  `bundle-readme.md`, `README.md`, `SUPPORT.md`.
- **Settings and dialogs behave like a native app.** Escape closes every
  dialog; contact add/edit are modal windows; deleting a server asks in an
  in-app confirmation instead of a system alert; a new server becomes the
  selected one; the Schedule dialog shows a server picker only with >1 server;
  toolbar shortcuts ⌘/Ctrl+M, +V, +S, +E work (ignored while typing); Settings
  tabs, titles, labels and device fallbacks are translated for FR and ES.
- **Two Settings tabs have clearer names.** "LiveKit" is now **Servers**;
  "Invitations" is now **Invitation delivery**. (The public how-to already
  says **Settings → Servers** — it matches 3.5.0; a 3.4.4 install still shows
  "LiveKit" until this release ships.)
- **The bottom bars float and let the content show through.** Meeting action
  bar and mobile tab bar are rounded pills inset from the edges with the
  content blurred behind (`-webkit-backdrop-filter`, iOS 15 target); in a call
  the bar overlays the video; tile chips lifted by `--vt-bar-lift`; mobile
  chips 44 → 40 px so the eight-button Pro organizer toolbar still fits a
  360-px phone. `.vt-floating-bar` in `src/App.css`.

In the tree but NOT app-visible: `d2e8d3e` + `1f3d434` are the server-bundle
scripts (`scripts/onprem-wireguard.py`, `scripts/onprem-install.py` — shipped in
`visualtalk-server-*.zip`), the `--copy` flag added to `livekit-local.py` the
same day (also bundle-only), `24238e1`'s `Info.plist` edit is XML comments only
(no key changed), the rest is site/docs/tooling. **No crypto change**:
ANSSI attestation 34842510 and `ITSAppUsesNonExemptEncryption=false` stand.

### Bump applied 2026-12-30 (this commit)

- `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` →
  **3.5.0**; `src-tauri/Cargo.lock` moved by cargo
  (`cargo metadata --offline` — only the local package version line).
- Notices regenerated (`python3 scripts/generate-notices.py`): header only
  (`Product version: 3.5.0`, `Generated: 2026-12-30`); dependency graph
  unchanged; `pnpm license:check` green.
- iOS: `scripts/fix-ios-project.py` patched `project.yml`
  (CFBundleShortVersionString / CFBundleVersion 3.4.4 → 3.5.0), re-ran
  xcodegen; `src-tauri/gen/apple/visualtalk_iOS/Info.plist` reads **3.5.0**;
  `--check` exit 0.
- Android: `src-tauri/gen/android` is present in this working copy;
  `fix-android-project.py` refreshed the versionCode patch to **3050000**
  (`3040400` is consumed by the 3.4.4 alpha upload), `keystore.properties` is
  present, `--check` exit 0.
- `CHANGELOG.md`: `## [Unreleased]` → `## [3.5.0] - 2026-12-30`.

### Artifacts — BUILT 2026-12-30, NOT uploaded

- **Android AAB**: `product-release/play/VisualTalk-3.5.0-3050000-universal-signed.aab`
  — 42,541,582 B, SHA-256 `b9de90e18687b6be68a65da5bf2fac31a7acb965a5f3f7019d6706404f750774`;
  manifest `com.katebg.visualtalk` / **3050000** / **3.5.0**; 4 ABIs (arm64-v8a,
  armeabi-v7a, x86, x86_64); `bundletool validate` OK; `jarsigner -verify` →
  `jar verified.` with upload key `CN=VisualTalk Upload Key`, SHA-256
  `3F:83:5B:92:8D:00:38:0E:26:95:FB:1A:7E:E0:4D:10:F0:87:72:48:63:6B:84:FA:D0:08:32:42:F5:DD:3A:EF`;
  `setup-pro.py --check` → Community stub (CE). Built with `pnpm android:build:aab`
  (foreground, `</dev/null`), exit 0. Copy in `~/Backups/` (same SHA-256).
- **iOS IPA**: `product-release/ios/VisualTalk-3.5.0-com.katebg.visualtalk.ipa`
  — 7,918,854 B, SHA-256 `54ef12ec6faa55a7b51c558291e68b643562a87c28522f31df9eb3c34541b324`;
  `com.katebg.visualtalk`, CFBundleShortVersionString / CFBundleVersion **3.5.0**,
  `ITSAppUsesNonExemptEncryption=false`, MinimumOSVersion 15.0; signed
  `Apple Distribution: AHMED KATEB GHEMARI (DYH963CSCN)` (TeamIdentifier
  `DYH963CSCN`), profile "iOS Team Store Provisioning Profile:
  com.katebg.visualtalk", `get-task-allow=false`. Built with
  `pnpm ios:build:store`, exit 0. Copy in `~/Backups/` (same SHA-256).

Both artifacts were uploaded 2026-12-30 (owner report): the AAB to Play closed
testing (Alpha, rolled out) and the IPA via Transporter (attached + submitted for
review). Two commits after the verification snapshot below (`eac4aaf` paste
block, `ab1c53d` Test connection messages) raised the counts to `cargo test` 161
passed / 1 ignored, `pnpm test` 67/67, `pnpm i18n:check` 459 keys.

### Verification run (2026-12-30, pre-build)

`cargo check` (6 warnings, all pre-existing in untouched code), `cargo test`
**158 passed / 1 ignored** (`probe_against_a_live_server`), `pnpm test` **59/59**,
`pnpm i18n:check` **OK — 458 keys** en/fr/es, `scripts/check_jsx_refs.py`
**OK — 42 files**, `pnpm license:check` up to date, `pnpm check:mobile-layout`
**PASS — 28 checks across 3 layouts**, `pnpm build` OK,
`fix-ios-project.py --check` and `fix-android-project.py --check` exit 0.

## 1. Google Play — "What's new" (limit 500 characters per language)

**en-US** (434 characters):

```
Settings → Servers now holds several servers — your Docker stack, LiveKit
Cloud, an on-prem one — each with its own credentials and optional guest-token
issuer, and scheduling a meeting asks which one to use. Test connection checks a
server before you save it, and deleting a contact or server can be undone. Two
Settings tabs have clearer names (Servers, Invitation delivery). The meeting and
tab bars now float as translucent pills.
```

**fr-FR** (490 characters):

```
Paramètres → Serveurs gère désormais plusieurs serveurs — votre pile Docker,
LiveKit Cloud, un serveur sur site — chacun avec ses identifiants et son
émetteur de jetons invités facultatif, et planifier une réunion demande lequel
utiliser. Tester la connexion vérifie un serveur avant de l'enregistrer, et
supprimer un contact ou un serveur peut être annulé. Deux onglets sont renommés
(Serveurs, Envoi des invitations). Les barres de réunion et d'onglets flottent
en pastilles translucides.
```

---

## 2. App Store — "What's New"

**en** (523 characters):

```
Settings → Servers now holds several servers — the local Docker stack, LiveKit
Cloud, an on-prem one — each with its own URL, key, secret and optional
guest-token issuer; scheduling a meeting asks which server to use. Test
connection checks a new server before you save it, deleting a contact or server
can be undone, Escape closes dialogs, the toolbar shortcuts work (⌘/Ctrl+M, +V,
+S, +E), and the meeting and tab bars now float as translucent pills. Two
Settings tabs have clearer names: Servers and Invitation delivery.
```

**fr** (618 characters):

```
Paramètres → Serveurs gère désormais plusieurs serveurs — la pile Docker locale,
LiveKit Cloud, un serveur sur site — chacun avec son URL, sa clé, son secret et
son émetteur de jetons invités facultatif ; planifier une réunion demande quel
serveur utiliser. Tester la connexion vérifie un nouveau serveur avant de
l'enregistrer, supprimer un contact ou un serveur peut être annulé, Échap ferme
les dialogues, les raccourcis de la barre d'outils fonctionnent (⌘/Ctrl+M, +V,
+S, +E) et les barres de réunion et d'onglets flottent en pastilles
translucides. Deux onglets sont renommés : Serveurs et Envoi des invitations.
```

**es** (580 characters):

```
Ajustes → Servidores admite ahora varios servidores —la pila Docker local,
LiveKit Cloud, uno propio— cada uno con su URL, clave, secreto y emisor de
tokens de invitado opcional; al programar una reunión se elige qué servidor
usar. Probar conexión comprueba un servidor nuevo antes de guardarlo, borrar un
contacto o un servidor se puede deshacer, Escape cierra los diálogos, los atajos
de la barra de herramientas funcionan (⌘/Ctrl+M, +V, +S, +E) y las barras de
reunión y pestañas flotan como píldoras translúcidas. Dos pestañas se renombran:
Servidores y Envío de invitaciones.
```

---

## 3. GitHub release body

```
Several meeting servers, a server picker when you schedule, and a cleaner Settings.

Settings → Servers now holds more than one server — the local Docker stack,
LiveKit Cloud, an on-prem one — each with its own URL, API key, secret and
optional guest-token issuer; pick a default, edit or delete the selected one.
Scheduling a meeting asks which server to use and saves the choice with the
meeting, so starting it, copying its invite and showing its QR code all go to
that same server; the meetings list and detail view show the server's name. An
existing single-server configuration is migrated on first launch.

Test connection checks a server (one authenticated LiveKit API call) with the
URL, key and secret typed in the dialog before you save it, and reports
"Connection OK" or names what is wrong: an API key the server does not know, a
wrong secret, or a server it could not reach. The Add a server dialog also
accepts the credentials block from the local setup script — `python3
scripts/livekit-local.py creds --copy` puts it on the clipboard, and pasting it
into any field fills the server URL, API key and API secret in one go.
Destructive actions offer Undo for a few seconds: a deleted contact is
re-added, a deleted server is restored with its secret and default status.

Settings behaves more like a native app: Escape closes every dialog, the contact
add and edit forms are modal windows, deleting a server asks in an in-app
confirmation, a newly added server becomes the selected one, and the toolbar
shortcuts (⌘/Ctrl+M, +V, +S, +E) work again (ignored while typing). The Settings
tabs, section titles, field labels and device fallbacks are translated for FR
and ES. Two tabs have clearer names: "LiveKit" is now Servers and "Invitations"
is now Invitation delivery.

The meeting action bar and the mobile tab bar now float as rounded, translucent
pills with the content blurred behind them; in a call the bar overlays the
video, so the participants' video is what blurs through it. In-meeting buttons
use translucent chips, and the mobile chips shrank from 44 to 40 px so the
eight-button Pro organizer toolbar still fits a 360-px-wide phone.

Technical: server profiles and the test probe live in Rust
(docs/decisions/0024-server-profiles.md); the floating bar is .vt-floating-bar
in src/App.css (backdrop-filter included for the iOS 15 WKWebView target). No
crypto change: the Info.plist edit since 3.4.4 is comments only, and
ITSAppUsesNonExemptEncryption=false stands.
```

### 3.1 Published 2026-12-31 — and the two traps that were live in it

`App v3.5.0` went live **2026-12-31T08:01:58Z** as *Latest* (tag `v3.5.0` →
`a244565`), published from the GitHub UI out of the **draft the tag run had
created** (the workflow sets `releaseDraft: true`), while that run was still
**failed**:

- **Attempt 1** (run `52845072963`, the tag push): six of seven jobs green;
  `desktop (macos-latest, --target aarch64-apple-darwin)` was **cancelled** —
  `runner_id 0`, **zero steps**, queued 23:40:21Z → reaped 00:01:15Z (≈21 min).
  The same macOS-runner acquisition failure as `v3.4.3` on 2026-12-24
  (`agent-playbook.md` §6.6). Consequences in the published release: only
  **7 of 9** assets — no `visualtalk_3.5.0_aarch64.dmg`, no
  `visualtalk_3.5.0_aarch64.app.tar.gz` — and an auto body of just
  `**Full Changelog**: …` (81 chars), not the §3 text.
- **Body fixed by hand:** extract the §3 fenced block to a file and
  `gh release edit v3.5.0 --notes-file <file>` (2491 chars; v3.4.4's body is
  hand-set the same way, no auto line).
- **Attempt 2** (`gh run rerun 52845072963 --failed`, ~08:05Z): the leg **did**
  get a runner this time (`runner_id 1000000252`) and all seven jobs are green —
  so a rerun *can* win a slot once the quota recovers (the `v3.4.3` note that a
  rerun "still cannot get a slot" is not a law).
- **Trap:** the retried leg's tauri-action found the release already
  **published**, logged *"Found release with tag v3.5.0 but it's NOT a draft! …
  Couldn't find release with tag v3.5.0. Creating one."*, and **created a
  duplicate draft release for the same tag**, uploading the two aarch64 assets
  there — the published release kept showing seven assets while the job was
  green. Cleanup: read the assets off the draft by API
  (`GET /releases/assets/<id>` with `Accept: application/octet-stream`, digests
  checked against each asset's `digest`), re-upload them to the **published**
  release (`POST https://uploads.github.com/repos/pointer/visualtalk/releases/504669241/assets?name=…`),
  delete the duplicate draft (`DELETE /releases/505085191`). Result: one
  release, 9 assets, body 2491 chars.

| recovered asset | bytes | SHA-256 |
| --- | --- | --- |
| `visualtalk_3.5.0_aarch64.dmg` | 13,402,027 | `08ea85b8b9b69b5724170e7a9299532e4a13b8d5582755789850c22b42d60ee9` |
| `visualtalk_3.5.0_aarch64.app.tar.gz` | 13,359,022 | `5d11f57589d105e00b7652805ea8a47f1be675dde7f32a369cd33fa60ac9ae16` |

Rule for the next tag: publish the draft **only after**
`gh release view v<ver> --json assets --jq '.assets[].name'` lists all nine
and the body is set — publishing first converts a recoverable cancelled leg
into a duplicate-draft cleanup. This release work did **not** touch the site;
the site deploy that day came from the **§5 copy triggers** (iOS 3.5.0 went
live 2026-12-31T05:22:57Z), not from this recovery.

---

## 4. Upload steps

**Done 2026-12-30** (owner report — AAB uploaded to closed testing + rolled out;
IPA delivered, attached and submitted). Kept below for the record / a rebuild.

**Build first** (built 2026-12-30, see §Artifacts):

- Android: `pnpm android:build:aab` (foreground, or with `</dev/null` — a
  backgrounded build was suspended waiting for tty on 2026-12-28). The manifest
  must read `com.katebg.visualtalk` / **3050000** / **3.5.0**; run
  `bundletool validate`, `jarsigner -verify` (upload key `3F:83:5B:92…:EF`) and
  `python3 scripts/setup-pro.py --check` (Community stub). Copy to
  `product-release/play/VisualTalk-3.5.0-3050000-universal-signed.aab`.
  The versionCode patch is already applied in `gen/android` (3050000); if the
  project is ever regenerated with `pnpm android:init`,
  `fix-android-project.py` runs with it and derives 3050000 again — and restore
  `gen/android/keystore.properties` from `~/Keys/visualtalk-play/` if the
  regeneration drops it.
- iOS: `pnpm ios:build:store` →
  `product-release/ios/VisualTalk-3.5.0-com.katebg.visualtalk.ipa`
  (Apple Distribution AHMED KATEB GHEMARI (DYH963CSCN),
  get-task-allow=false).

**Google Play** (production access still *in review* from 2026-12-23):

1. Play Console → **Testing → Closed testing (Alpha) → Create new release**.
2. Upload `VisualTalk-3.5.0-3050000-universal-signed.aab`.
3. Paste *What's new* for **en-US** (434 chars) and **fr-FR** (490 chars) from §1.
4. Roll out to **100 %** of the closed track. `3050000` is then consumed; a
   rebuild needs `3050100`. If the access application has been **approved** by
   then, first promote the existing 3.4.4 alpha release (`3040400`) to
   production (promotion reuses the artifact — that is the bootstrap public
   release), and run 3.5.0 through the closed track afterwards.

**App Store** (no ASC API key on this machine — Transporter):

1. **Transporter** → open the IPA → **Deliver**.
2. App Store Connect → the **3.5.0** version record → attach the build → paste
   *What's New* for **en** (523 chars) from §2 (fr 618 / es 580 only surface
   once the listing is localised; keep them here).
3. Submit for review.

## 5. Site copy triggers — ✅ DONE and published 2026-12-31

iOS 3.5.0 went live 2026-12-31T05:22:57Z (see the header), so both triggers
below fired and were verified **live** the same day:

- ~~**iOS release** → `site/how-to/index.html` + `site/how-to/fr/index.html`
  Step 1 (visible prose **and** JSON-LD step 1) and `site/llms.txt` §iOS:
  `version 3.4.4 (2026-12-28)` → **3.5.0 / release date**~~ — done; the two
  remaining `3.4.4` mentions in the how-to are the "VisualTalk 3.4.4+"
  feature floor for the tunnel address, which is correct and was left alone.
- ~~**Server stack zip** → `visualtalk-server-3.5.0.zip`, how-to links, downloads
  page `--tag v3.5.0`, remove the 3.4.4 zip, `pnpm cf:site`, verify the live
  hash~~ — done: `site/downloads/visualtalk-server-3.5.0.zip` (55,300 B,
  `6c1cc4978777af08f85faef34962b7f94ff36575ada1d85457a2eda2ea523f15`, 14 entries;
  rebuilt later the same day with the Python-prerequisite line in its README,
  hence the hash change from `cad300bab951…`),
  `site/downloads/visualtalk-server-3.4.4.zip` deleted, downloads page
  regenerated for `v3.5.0` (9 desktop assets + the server zip; its
  `aarch64.dmg` digest `08ea85b8…` is the recovered CI asset from §3.1), live
  zip SHA-256 = page row = `SHA256SUMS.txt`.
- **Play production release** → still pending: the "Android is in closed testing
  on Google Play and is not public yet" claim stays until production access is
  granted.
- The how-to's "Settings → **Servers**" instructions now match the app on sale
  (3.5.0; 3.4.4 showed "LiveKit") — nothing to change there.

## 6. Sequencing gate — the Apple organisation migration

**The gate is satisfied.** submit → release → migrate is complete: 3.5.0 is
live (2026-12-31T05:22:57Z), nothing is in review and no upload is in flight,
so `docs/apple-org-migration.md` §4c may be sent as soon as the two owner
pre-flight checks are done (2FA on the Apple Account; the `visualtalk.app`
domain registrant naming Miradata SASU). The rule stands for the future: do
**not** start the individual→Miradata membership migration while a version is
in review — the membership is partially deactivated during the window, so any
hotfix must be shipped before starting. Expect the EU27 to go dark again while
the **company** DSA declaration is reviewed (~18-day precedent,
2026-11-23 → 2026-12-11).
