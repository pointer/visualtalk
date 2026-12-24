# Release notes — 3.4.2

Authoritative, per-channel copy for 3.4.2. Paste from here, never from a chat
message or a stale section.

**Status 2026-12-24 — iOS 3.4.2 is APPROVED AND LIVE ON THE APP STORE.** The
review finished the day after the upload and the storefront now sells 3.4.2:

- **App Store — approved 2026-12-23, live 2026-12-24.** The approval notice
  reads *"Review of your submission has been completed. It is now eligible for
  distribution."* — submission
  **`7700aadb-6887-49ce-a1a5-5af649ecf5d7`**, accepted item *App Version 3.4.2
  for iOS*. The only timestamp the notice carries is **"Submitted: Dec 23, 2026
  at 11:30 AM PST"**, which is the *submission* time, **not** the approval: the
  storefront released at **2026-12-24T05:38:20Z = 2026-12-23 21:38 PST**, so the
  approval happened somewhere in that ~10-hour window. Record it that way — do
  not quote 11:30 AM as the approval moment. Verified from **outside** the
  Console on 2026-12-24:
  `itunes.apple.com/lookup?bundleId=com.katebg.visualtalk` returns `version`
  **3.4.2** with `currentVersionReleaseDate` **2026-12-24T05:38:20Z** in
  **fr, de, us, gb, ca, es, it, be, ch** — 3.4.1 → 3.4.2 in two days, the same
  one-day approval rhythm as 3.4.0. Read the version date from
  `currentVersionReleaseDate`, never from `releaseDate`: the latter is *first
  availability in that storefront* and now differs by region — **2026-11-23** in
  us/gb/jp, **2026-12-11** in fr/de (the day the EU storefronts unlocked).
  The public copy has been swapped in the repo (§7 step 1); **`pnpm cf:site` is
  the one remaining step** — the live pages count, not the files.
- **Play (unchanged since 2026-12-23)**: AAB `3040200` uploaded to **closed
  testing (Alpha)**, in Play review,
  and the update is written up for rollout — so the code is **consumed for any
  future upload** (a rebuilt AAB needs a new versionCode; *promotion* to another
  track is not an upload and reuses this artifact). Production is still
  **Inactive**, but the gate is now demonstrably met: the Console dashboard of
  2026-12-23 shows **all three criteria struck through with ticks** — closed
  testing release published, **≥ 12 testers opted in**, **14 days run from the
  review date** — and *Apply for production* is enabled. That retires the
  inference I had to make from `tester-list.csv` (absent from this working copy):
  Google's own UI reports the tester bar satisfied. The public listing still
  returns **HTTP 404**, as expected for an app with no production release. The
  **production-access application was filed at 21:42 the same day** and is in
  review ("usually 7 days or less, but may occasionally take longer"). Two
  reviews were in flight on 2026-12-23; the iOS one is closed: **the 3.4.2
  submission that block describes was approved on 2026-12-23 and released on
  2026-12-24**, so read the two bullets at the top of this file, not this line.

**The public site copy is swapped in the repo, not yet published.**
`site/how-to/index.html` and `site/how-to/fr/index.html` (visible prose **and**
the JSON-LD step 1) plus `site/llms.txt` §iOS now say 3.4.2 / 2026-12-24, and
`docs/export-compliance-pro.md` §5 (EN + FR) carries the release block — but
**`pnpm cf:site` has not run**, so the live pages still advertise 3.4.1. Run it,
then verify by fetching the live pages: the deploy is a separate step from the
edit, and a claim can exist twice on one page (the 2026-12-11 lesson).

The Apple organisation migration is now **unblocked**. The recorded sequence was
submit → **release** → migrate, and 3.4.2 was released on 2026-12-24. Nothing is
in review, no build is mid-upload and no profile renewal is due, so the §4c
go-ahead message on case **103029271288** can be sent
(`apple-org-migration.md` §2 Phase 3, §4c).

## 0. What is in this build, and why 3.4.2

Three user-visible changes since 3.4.1 (live on iOS since 2026-12-22, on Play
alpha `3040100`):

1. **The chat composer writes across several lines** — `fix(chat)` `3c8094c`.
   The composer was an `<input type="text">`, which can never hold a newline, so
   Shift+Return did nothing and a long draft could not be laid out or reviewed
   before sending. It is now a textarea that grows to about five lines and then
   scrolls, with an explicit Return policy: Return sends, Shift+Return breaks
   the line, an autocorrect/IME Return never sends half-composed text, and a
   held or repeated Return is swallowed instead of re-publishing the draft (or
   typing a newline into the draft it failed to send). Message bubbles keep the
   newlines and the mobile Return key reads "Send".
2. **Phones: the meeting buttons are no longer cut off** — `fix(mobile)`
   `a11b966`. The safe-area insets were padding on `html, body` while the
   window shells used `h-screen` (100vh); the child overflowed the body's
   content box and `overflow: hidden` clipped the footer's last rows behind the
   navigation bar (reported on a Moto G67 with a screenshot). The insets now
   live on `#root`, both shells are `h-full`, and the footer / mobile tab bar
   own the bottom inset.
3. **Every toolbar label fits its row** — `fix(toolbar)` `8728917`. The grid was
   hardcoded to 8/9 columns while Community renders 6 buttons on mobile (no
   screen share, no Record/Stream) and 7 on desktop, so labels truncated to
   "Mus…" / "Participa…" and a quarter of the bar stayed empty. The column count
   now follows the rendered buttons, including the organizer-only Stream button.

Internal only (no store copy needed): `pnpm check:mobile-layout`
(`scripts/check-mobile-layout.py`, `953811a`) measures both shells in headless
Chrome at 370×768 and fails on a clipped footer or a mismatched grid, with
`--before` re-rendering the pre-fix rules to prove the check still catches the
regression.

Version arithmetic: **3.4.2** → `3040200` on Play (`major*1e6 + minor*1e4 +
patch*1e2`, injected by `scripts/fix-android-project.py`), `CFBundleShortVersionString`
/ `CFBundleVersion` `3.4.2` on iOS.

## 1. Play — closed testing (Alpha), 3.4.2 / `3040200`

500-character limit per language (counted, not estimated).

**en-US — 264 chars**

```
Chat accepts several lines: Shift+Return starts a new line, the box grows as you type, and an autocorrect or repeated Return no longer sends half-written text. On phones the meeting buttons are no longer cut off by the system bar, and every label now fits the row.
```

**fr-FR — 307 chars**

```
Le chat accepte plusieurs lignes : Maj+Entrée ajoute un saut de ligne, le champ grandit à la frappe, et une correction automatique ou un Entrée répété n'envoie plus un texte à moitié écrit. Sur téléphone, les boutons de réunion ne sont plus coupés par la barre système et chaque libellé tient dans la ligne.
```

Testers on 3.3.43 / 3.4.0 also receive organizer tools, saved contacts and the
3.4.1 chat-delivery fix with their first update — the copy above only describes
*this* build, which is correct for an update note.

## 2. App Store — "What's New"

The listing is **EN-only** (`languageCodesISO2A: ["EN"]`), so fr/es surface only
after the listing is localised. Counted lengths in brackets.

**en-US — 373 chars**

```
Chat now writes across several lines. Shift+Return starts a new line, the composer grows as you type and scrolls past about five lines, and an autocorrect pop-up or a repeated Return no longer sends half-written text. Every message keeps its line breaks.

On phones, the meeting buttons are no longer cut off by the system navigation bar, and all of the labels fit the row.
```

**fr-FR — 427 chars**

```
Le chat écrit désormais sur plusieurs lignes : Maj+Entrée ajoute un saut de ligne, le champ grandit à la frappe et défile au-delà d'environ cinq lignes, et une correction automatique ou un Entrée répété n'envoie plus un texte à moitié écrit. Chaque message conserve ses sauts de ligne.

Sur téléphone, les boutons de réunion ne sont plus coupés par la barre de navigation du système et tous les libellés tiennent dans la ligne.
```

**es-ES — 422 chars**

```
El chat ahora escribe en varias líneas: Mayús+Intro añade un salto de línea, el campo crece al escribir y se desplaza a partir de unas cinco líneas, y una corrección automática o un Intro repetido ya no envía un texto a medio escribir. Cada mensaje conserva sus saltos de línea.

En el teléfono, los botones de la reunión ya no quedan cortados por la barra de navegación del sistema y todas las etiquetas caben en la fila.
```

## 3. Upload hand-off (owner — both stores need your login)

**App Store — 3.4.2 (DONE: delivered + submitted 2026-12-23, approved same day,
live 2026-12-24 — kept as the record)**

1. Open **Transporter.app**, add
   `product-release/ios/VisualTalk-3.4.2-com.katebg.visualtalk.ipa`, Deliver.
   Wait for "the app has finished processing" (a delivered build is *not* a
   submission).
2. App Store Connect → VisualTalk → **3.4.2** version record → paste the §2
   en-US *What's New* → attach the processed build → answer the encryption
   question as already recorded in `docs/export-compliance-pro.md` §6
   (`ITSAppUsesNonExemptEncryption` ships **false**, exempt mass-market basis)
   → **Submit for review**.
3. To make future uploads scriptable: Users and Access → Integrations → App
   Store Connect API → drop the `.p8` in `~/.appstoreconnect/private_keys/`,
   then `xcrun altool --upload-app -f <ipa> -t ios --apiKey <KEY_ID>
   --apiIssuer <ISSUER_ID>`.

**Play — 3.4.2 / `3040200`**

1. Play Console → **Closed testing (Alpha)** → Create new release → upload
   `product-release/play/VisualTalk-3.4.2-3040200-universal-signed.aab` → paste
   §1 en-US and fr-FR → roll out to 100 %.
2. **Production**: access was denied 2026-12-09 and the criteria are now shown as
   met (see the status block). On approval, use **promote release** from the
   closed track: promotion is not an upload, so it reuses this artifact and
   `3040200` can go to production. Only a *rebuilt* AAB needs a new versionCode.
   Fill "What's new" (§1), confirm countries, then roll out.
3. Record the upload in `docs/play-store-submission.md` §1 (date, versionName,
   versionCode, artifact, SHA-256). A rebuild after an upload needs a version
   bump first, or Play rejects the bundle.

## 4. Artifact verification (2026-12-23, this machine)

| | Android | iOS |
| --- | --- | --- |
| file | `product-release/play/VisualTalk-3.4.2-3040200-universal-signed.aab` | `product-release/ios/VisualTalk-3.4.2-com.katebg.visualtalk.ipa` |
| size | 41 808 755 B | 7 722 279 B |
| SHA-256 | `1b6ee2d9a0ae579e91ee553a5e486cb1a62635c65f907c764748acb9210b46f8` | `3494f81df72be7138b034e19597e60da677fd4cccf48a8ed33d3a677a1ffedc8` |
| id / version | `com.katebg.visualtalk` / **3040200** / 3.4.2 | `com.katebg.visualtalk` / **3.4.2** (both keys) |
| signing | upload key `CN=VisualTalk Upload Key` `3F:83:5B:92:8D:00:38:0E:26:95:FB:1A:7E:E0:4D:10:F0:87:72:48:63:6B:84:FA:D0:08:32:42:F5:DD:3A:EF`; `jarsigner -verify` → "jar verified." | `Apple Distribution: AHMED KATEB GHEMARI (DYH963CSCN)`, TeamIdentifier `DYH963CSCN`, `get-task-allow=false`, `beta-reports-active=true` |
| other | `bundletool validate` OK; `bundletool dump manifest`: minSdk 26, targetSdk 37, ABIs arm64-v8a / armeabi-v7a / x86 / x86_64 | `ITSAppUsesNonExemptEncryption=false`, `MinimumOSVersion 15.0`, display name `VisualTalk` |
| build provenance | CE stub (`setup-pro.py --check` reports COMMUNITY STUB; no `Aes256Gcm` marker) — correct for the free listing | CE bundle id, not the Pro overlay |

Both files are also copied to `~/Backups/` with identical hashes.

Tree state for the builds: `gen/android` regenerated and re-patched
(`fix-android-project.py`: signing, media/contacts permissions, deep links,
`versionCode` 3040200, Gradle working directory); `keystore.properties` had to
be restored from `~/Keys/visualtalk-play/` (the documented 2026-12-08 trap —
without it the bundle comes out unsigned); `gen/apple` regenerated with
`pnpm ios:init`, `fix-ios-project.py --check` clean, version 3.4.2 in
`visualtalk_iOS/Info.plist`.

## 5. Checks run before the builds

`pnpm test` 59/59 · `pnpm build` · `pnpm check:pro-frontend` ·
`scripts/check_jsx_refs.py` 41 files · `pnpm i18n:check` 407 keys ·
`pnpm check:mobile-layout` 11 checks (13 with `--before`) ·
`cargo check` clean (only the four known baseline warnings) ·
`pnpm notices` regenerated + `pnpm license:check` green (version header only) ·
`fix-android-project.py --check` · `fix-ios-project.py --check`.

### 5.1 Feedback → change map (Play re-application evidence)

The 2026-12-09 denial was for *"testers were not engaged"* and *"no testing best
practices, which may include gathering and acting on user feedback through
updates"*. 3.4.2 is that update. Provenance is stated per row so nothing here is
reconstructed after the fact:

| What was reported | Where it came from | What shipped in 3.4.2 |
| --- | --- | --- |
| The meeting button bar is unusable on Android: cut off behind the navigation bar, every label truncated | reported while testing with testers (screenshot, older 3-button-navigation Android) | `a11b966` insets moved to `#root` + `h-full` shells; `8728917` grid follows the rendered buttons; `953811a` `pnpm check:mobile-layout` so it cannot regress silently. Confirmed afterwards on the **closed-test device** (Moto G67) |
| Multi-line chat is impossible: Shift+Return does nothing, a long draft cannot be reviewed | observed while using the chat composer during testing | `3c8094c` textarea composer with an explicit Return policy, pinned by `chatComposer.test.js` and `chatWiring.test.js` |

Both fixes are in the artifact rolled out to the **closed track** on 2026-12-23
(`3040200`): the toolbar one was reported, fixed and seen working on the
closed-test Moto G67 all within this release cycle, and both are pinned by tests
so the fix cannot quietly disappear.

**Owner-confirmed 2026-12-23:** these came out of **joint testing sessions with
testers**, not from the developer alone, and the feedback form recorded **two
written responses**. That is what the production-access answers describe —
`docs/play-store-submission.md` §7 now carries the three real form questions with
answers of 263 / 285 / 276 characters (300-char fields), verified from the
committed markdown after unwrapping. Do not paste this table instead of them:
quote a row only when a reviewer asks for detail, and the testers' own words
belong in `feedback-log.csv`, not in either document.

## 6. Open gates that are not code

- **Play production access** — denied 2026-12-09 ("testers were not engaged",
  "no testing best practices"). On 2026-12-23 the Console shows that gate **met**
  (all three criteria ticked, *Apply for production* enabled) and **the
  application was filed at 21:42 the same day** — in review, "usually 7 days or
  less". What remains: approval, then promoting `3040200` to production.
- **Apple organisation migration** (Miradata SASU) — Developer Support gave the
  go on 2026-12-21: Team ID `DYH963CSCN` survives, the DSA declaration must be
  re-submitted **for the company** (the EU27 can go dark while it is reviewed;
  the 2026-11-23 → 2026-12-11 precedent was 18 days), and tax/agreements are
  re-filed (W-8BEN → W-8BEN-E, DAC7, bank holder). ~~Do not start the window
  while 3.4.2 is in review~~ — **the gate is satisfied: 3.4.2 was released on
  2026-12-24.** Nothing is in review, no build is mid-upload, no profile renewal
  is due, so the §4c go-ahead can be sent and the window scheduled in a quiet
  week. Sequence completed: submit 3.4.2 → **release 2026-12-24** → migrate.
- **Encryption** — `ITSAppUsesNonExemptEncryption=false` is an owner decision
  (2026-12-08) resting on the §3 analysis in `docs/export-compliance-pro.md`;
  the written counsel opinion and the SBDU/EU position are still owed and a
  dissent forces the documented revert to YES before submission.

## 7. After the release actually happens

Two separate triggers, and both touch the public site. Grep for the phrases
rather than trusting these line numbers.

1. ~~**iOS 3.4.2 is released**~~ — **DONE 2026-12-24: the repo copy is swapped,
   `pnpm cf:site` is all that is left.** Verified from **outside** the Console:
   `version` **3.4.2**, `currentVersionReleaseDate` **2026-12-24T05:38:20Z**, in
   nine storefronts (fr, de, us, gb, ca, es, it, be, ch). Swapped in
   `site/how-to/index.html` (JSON-LD step 1 **and** the visible prose),
   `site/how-to/fr/index.html` (both) and `site/llms.txt` §iOS; the status blocks
   in `docs/export-compliance-pro.md` §5 (EN + FR) carry the release. **The
   deploy has not run** — until `pnpm cf:site` does, the live pages still say
   3.4.1.
   ⚠️ Storefronts do not flip at the same instant. On 2026-12-24 `fr` answered
   **3.4.2** while `de` and `us` still answered **3.4.1** in the same minute; a
   re-check a few minutes later returned 3.4.2 everywhere. Never conclude "not
   live yet" from one storefront — and never from a Console row at all.
2. **Play production is approved and rolled out** — the site currently says
   "Android is in **closed testing** on Google Play and is not public yet" in
   `site/how-to/index.html` (JSON-LD step 1 and the visible prose around the
   Android note), the French mirror, and `site/llms.txt` ("Android: closed
   testing on Google Play, not public"). Replace with the Play listing URL and
   the released version, then `pnpm cf:site`. Verify by fetching the live page —
   not by re-reading the file you just edited.
3. Update `docs/export-compliance-pro.md` §5 status block (EN + FR) and the Play
   packet §1 row with the real upload/release dates.
