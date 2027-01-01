# Google Play submission packet — VisualTalk (Community Edition)

Working dossier for the Play launch. Store/legal surface, same status as
`export-compliance-pro.md`: drafts live here, final answers are entered in
Play Console by the owner. **No secrets in this file** — the keystore passwords
live in the owner's password manager only.

Scope decision: the **Community Edition goes first**, free, package
`com.katebg.visualtalk`. Pro is a separate listing (`com.katebg.visualtalk.pro`,
paid) and waits on the private e2ee sources + the Phase 3 build matrix; nothing
here blocks it, but nothing here covers it either.

## 1. Identity & versioning

| Field | Value |
| --- | --- |
| Package | `com.katebg.visualtalk` |
| versionName | from `src-tauri/tauri.conf.json` (`3.4.0`) |
| versionCode | `major*1_000_000 + minor*10_000 + patch*100` → `3040000` for 3.4.0, injected by `scripts/fix-android-project.py` (`play_version_code`). Deterministic so CI tag builds and local builds agree; Play rejects a repeat or lower code. `--check` fails if the number drifts from the conf version — **run it after every version bump**: a stale patch ships the previous release's code silently (see the 2026-12-08 row). |
| minSdk / targetSdk | 26 / 37 (template; 37 clears Play's current new-app floor) |
| ABIs | arm64-v8a, armeabi-v7a, x86, x86_64 in one AAB (Play delivers per device) |

Before every upload: confirm the code with `aapt2 dump badging` (APK) or
bundletool (AAB) and record it in the table below.

| date | versionName | versionCode | artifact | uploaded |
| --- | --- | --- | --- | --- |
| 2026-11-08 | 3.3.42 | 3034200 | `gen/android/app/build/outputs/bundle/universalRelease/app-universal-release.aab` (35 MB; upload-cert SHA256 3F:83:5B:92:8D:00:38:0E:26:95:FB:1A:7E:E0:4D:10:F0:87:72:48:63:6B:84:FA:D0:08:32:42:F5:DD:3A:EF; `bundletool validate` OK) | not yet — internal track first |
| 2026-11-09 | 3.3.42 | 3034200 | same path, **rebuilt** to pick up the fr/es locale fixes and the meeting-link fix. File SHA-256 `eeecee131e5e9e125e4b64b73ce218327f1194ef390ba97878e01b278a2431e8`; `bundletool validate` OK; manifest confirms `com.katebg.visualtalk` / 3034200 / 3.3.42; signed by the same `release` signingConfig (keystore.properties → `~/Keys/visualtalk-play/upload-keystore.jks`, cert 3F:83:5B:92…). versionCode is unchanged on purpose: nothing has been uploaded yet. **Once any AAB is uploaded, a rebuild must bump the version first** or Play rejects it. | not yet — internal track first |
| 2026-11-09 | 3.3.42 | 3034200 | (the artifact above) — **versionCode CONSUMED** by the first internal-upload attempt; Play rejects any further bundle carrying it, so this code is dead | consumed, never rolled out |
| 2026-11-09 | 3.3.43 | 3034300 | rebuilt after the bump (version in package.json + Cargo.toml + tauri.conf.json, then `fix-android-project.py` refreshed the code). SHA-256 `5f4d1929741db9a3fb0bbe8dea256ac4675f1c2e97b4d32737b6df543d6e0542`; `bundletool validate` OK; manifest confirms `com.katebg.visualtalk` / 3034300 / 3.3.43; same upload-key signingConfig | superseded by the 2026-11-10 rebuild (build outputs had been cleaned; never uploaded) |
| 2026-11-10 | 3.3.43 | 3034300 | rebuilt for the closed-testing release (previous AAB no longer on disk). SHA-256 `d8c8b0e3c1a6aee0d4e15797f4baac6442b31cb99ff53f3b2b615d92ef233d22`; `bundletool validate` OK; manifest confirms `com.katebg.visualtalk` / 3034300 / 3.3.43; upload-key cert re-verified `3F:83:5B:92…` (matches assetlinks.json) | **this is the bundle to upload** |
| 2026-12-08 | — (3.4.0 never uploaded) | — | **No production release exists.** The owner filed the **production-access application** (Dashboard → "Apply for access to production", applied 2026-12-08 20:46) — a separate gate from submitting a release. Production stays **Inactive** until Google approves the closed-testing evidence (typically ≤ 7 days). Console state at application time: newest bundles are `3034300` (3.3.43 — Closed testing – Alpha, full rollout, available to testers, 178/178 countries) and `3034200` (3.3.42 — Internal testing). **No 3.4.0 bundle has ever been uploaded.** | awaiting access approval → **superseded by the 2026-12-09 denial below** |
| 2026-12-08 | 3.4.0 | `3040000` | **built + validated, not uploaded** — `product-release/play/VisualTalk-3.4.0-3040000-universal-signed.aab` (41,746,343 B; SHA-256 `e6c0de1a7c83b3a6997d40b416e70ff7c01e77b3b0d87a84cb6c9147c2223813`). `bundletool dump manifest`: `com.katebg.visualtalk` / 3040000 / 3.4.0, minSdk 26 / targetSdk 37; ABIs arm64-v8a, armeabi-v7a, x86, x86_64; `jarsigner -verify` → "jar verified" with upload-key cert `3F:83:5B:92…:EF` (same key as 3.3.43). Built from the CE stub (no Pro crypto markers) — correct for the free listing. Note: `gen/android/keystore.properties` had been lost when the project was regenerated on 2026-12-03 and was restored from `~/Keys/visualtalk-play/` before this build — without it the bundle comes out **unsigned** and Play rejects it. | **hold** — after the 2026-12-09 denial this bundle is spent on the **closed (Alpha) track** as the feedback-driven update; production then needs 3.4.1 → `3040100` (§7) |
| 2026-12-09 | — (no bundle involved) | — | **Production-access application DENIED at 16:32** — Google email *"More testing required to access Google Play production"*. Quoted reasons: **"Testers were not engaged with your app during your closed test"** and **"You didn't follow testing best practices, which may include gathering and acting on user feedback through updates to your app"**. Required before re-applying: **closed testing for an additional 14 days with real testers**. No production release exists; `3040000` (3.4.0) is still unuploaded, so its versionCode is **not** consumed by this decision. | blocked — closed-testing gate re-opened, see §7 |
| 2026-12-22 | 3.4.1 | `3040100` | uploaded and rolled out on the **closed testing (Alpha)** track — 100 % rollout, 178 countries/regions (phones & tablets, Chrome OS, Android XR), last updated 2026-12-22 18:42 (recorded in `docs/release-notes-3.4.1.md`; the artifact SHA-256 was not written down here at upload time). Production untouched — access still denied. | **consumed** — never goes to production; production needs a fresh code |
| 2026-12-23 | 3.4.2 | `3040200` | **built + validated, then uploaded the same day** — `product-release/play/VisualTalk-3.4.2-3040200-universal-signed.aab` (41,808,755 B; SHA-256 `1b6ee2d9a0ae579e91ee553a5e486cb1a62635c65f907c764748acb9210b46f8`). `bundletool validate` OK; `bundletool dump manifest`: `com.katebg.visualtalk` / 3040200 / 3.4.2, minSdk 26 / targetSdk 37; ABIs arm64-v8a, armeabi-v7a, x86, x86_64; `jarsigner -verify` → "jar verified." with the upload key `CN=VisualTalk Upload Key` (`3F:83:5B:92…:EF`). CE stub verified (`setup-pro.py --check` → COMMUNITY STUB). `gen/android` had been regenerated on 2026-12-23 and `keystore.properties` was restored again from `~/Keys/visualtalk-play/` before the build. Copy archived to `~/Backups/` with the same hash. Per-channel copy: `docs/release-notes-3.4.2.md`. | **uploaded 2026-12-23** to **closed testing (Alpha)** and rolled out — `3040200` is now **consumed**; production untouched (public listing still 404, access denied 2026-12-09; on 2026-12-23 the Console shows all three production-access criteria **met** (closed-test release published, 12+ testers opted in, 14 days from the review date) with *Apply for production* enabled — see the 2026-12-23 entry in the §7 Console log) |
| 2026-12-28 | 3.4.4 | `3040400` | **built + validated 2026-12-28** — `product-release/play/VisualTalk-3.4.4-3040400-universal-signed.aab` (42,235,753 B; SHA-256 `28529f342187853c7895900714dbed296876a4a182e7310d654209b9e5c524a8`). `bundletool validate` OK; `bundletool dump manifest`: `com.katebg.visualtalk` / 3040400 / 3.4.4, minSdk 26 / targetSdk 37; ABIs arm64-v8a, armeabi-v7a, x86; `jarsigner -verify` => "jar verified." (upload key `3F:83:5B:92…:EF`); CE stub confirmed (`setup-pro.py --check`). `gen/android` regenerated 2026-12-28 (`pnpm android:init`) — `keystore.properties` was missing again and restored from `~/Keys/visualtalk-play/`. IPA built the same day: `product-release/ios/VisualTalk-3.4.4-com.katebg.visualtalk.ipa` 7,858,561 B, SHA-256 `05fc5b41b76acf0287f6e5d6bdae5df3d89984a02c0d404d79f2611a14c7bb3b`, 3.4.4, CE, `get-task-allow=false`, Team DYH963CSCN. Copy: `docs/release-notes-3.4.4.md`. | **uploaded 2026-12-28** to **closed testing (Alpha)** (owner-reported) — `3040400` is now **consumed** (a rebuilt AAB needs `3040500`); the public listing is still **HTTP 404** (re-checked 2026-12-30), so nothing reached production; production remains gated on the 2026-12-23 access application, still in review. iOS side of the same release: the IPA was delivered by Transporter 2026-12-28 11:37 local (UUID `cd82e6df-aa6c-4bd1-908d-82beba2c223c`) and **3.4.4 released on the App Store 2026-12-28T23:19:25Z** (lookup 2026-12-30, fr/de/us/gb/ca) — `docs/release-notes-3.4.4.md` §0.4 |
| 2026-12-30 | 3.5.0 | `3050000` | **built + validated 2026-12-30, then uploaded** — 3.5.0 in `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`; `Cargo.lock` moved by cargo (`cargo metadata --offline`); notices regenerated (header only); iOS `project.yml` + `Info.plist` synced to 3.5.0 (`fix-ios-project.py --check` exit 0); `gen/android` is present — `fix-android-project.py` refreshed the versionCode patch to **3050000** (`3040400` was consumed by the 3.4.4 alpha upload) and `keystore.properties` is present (`--check` exit 0). Per-channel copy and upload steps: `docs/release-notes-3.5.0.md`. | **uploaded 2026-12-30** to **closed testing (Alpha)** and rolled out (owner-reported) — `3050000` is now **consumed** (a rebuilt AAB needs `3050100`); the public listing is still **HTTP 404** (re-checked 2026-12-30), so nothing reached production; production stays gated on the 2026-12-23 access application (still in review). iOS side: IPA delivered via Transporter, attached + submitted for review 2026-12-30; **approved 2026-12-31** (submission `b6390024-cb8a-4d76-a8a3-53f34a4e341d`) and **released 2026-12-31T05:22:57Z** — storefront lookup returns **3.5.0** in es, it, be, ch, jp, de, us, gb, ca while `fr` still answered 3.4.4 at 09:00Z (propagation is per storefront). Site copy triggers ran + deployed the same day. Details: `docs/release-notes-3.5.0.md` header |
| 2027-01-01 | 3.6.1 | `3060100` | **tag `v3.6.1` + desktop release PUBLISHED (2027-01-01T21:47:03Z, 9 assets); CI Android AAB validated — NOT uploaded to Play** — run `53202949760` success, artifact `android-build` 42,115,050 B, SHA-256 `971fbc7cd18e9bcdd9a0de4ba872d0ecca12137ae5ed14ce645c8f9fdfa3fe51`, manifest `com.katebg.visualtalk` / 3060100 / 3.6.1, jar verified. Site deployed and verified live (`pnpm cf:site`, 29b976f6…). Fix: whiteboard drawing is organizer-only (+ a webinar speaker after *Let them speak*), fixing the 3.6.0 rule that let any admitted guest draw; commits `d1103f5`, `9ab556a`.  whiteboard drawing is organizer-only (+ a webinar speaker after *Let them speak*), fixing the 3.6.0 rule that let any admitted guest draw; commits `d1103f5`, `9ab556a`. 3.6.1 in `package.json` / `src-tauri/Cargo.toml` / `src-tauri/tauri.conf.json`, notices regenerated (`Product version: 3.6.1`), iOS `project.yml` synced to 3.6.1, `fix-android-project.py` refreshed versionCode to **3060100** (`3060000` was the CI-built 3.6.0 AAB, never uploaded). Per-channel copy + steps: `docs/release-notes-3.6.1.md`. | **nothing uploaded**; supersedes 3.6.0 everywhere so the stores and GitHub carry the same code |
| 2027-01-01 | 3.6.0 | `3060000` | **tag `v3.6.0` pushed + desktop release PUBLISHED (2027-01-01T20:11:35Z, 9 assets); CI Android AAB validated — NOT uploaded to Play** — run `53190969512` success; artifact `android-build` → `app-universal-release.aab` 42,114,551 B, SHA-256 `e84874ef1eecae7ae11698c2c8f9ffc0c3ae2c256838361cf8736144a9320ad7`, `bundletool validate` OK, manifest `com.katebg.visualtalk` / 3060000 / 3.6.0, `jarsigner -verify` jar verified (`gh run download 53190969512 -n android-build` — or a local `pnpm android:build:aab`). 3.6.0 in `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`; `Cargo.lock` moved by `cargo metadata --offline`; notices regenerated (header only, `Generated: 2027-01-01`); iOS `project.yml` synced via `fix-ios-project.py` + xcodegen (3.6.0, `--check` exit 0); `fix-android-project.py` refreshed the versionCode patch to **3060000** (`3050000` consumed by the 3.5.0 alpha upload, `--check` exit 0). Contents: webinar mode, waiting room, shared whiteboard, Website link in About, light/dark theme, Android icon + toolbar-height + admit-reconnect fixes. Per-channel copy and upload steps: `docs/release-notes-3.6.0.md`. | **nothing uploaded**; **superseded by 3.6.1** — the published desktop 3.6.0 still carries the old whiteboard rule and the CI AAB (`3060000`) was never uploaded. Production stays gated on the 2026-12-23 access application |
| 2026-12-24 | 3.4.3 | `3040300` | **built, validated, then uploaded the same day** — `product-release/play/VisualTalk-3.4.3-3040300-universal-signed.aab` (42,225,125 B; SHA-256 `ca383e5e50ed687c3861d9573dd61c35da1ffd25301f9f3b3ed29212578c44fe`). `bundletool validate` OK; `bundletool dump manifest`: `com.katebg.visualtalk` / 3040300 / 3.4.3, minSdk 26 / targetSdk 37; ABIs arm64-v8a, armeabi-v7a, x86, x86_64; `jarsigner -verify` → "jar verified." Copy archived to `~/Backups/` with the same hash. `gen/android/keystore.properties` was present (no restore needed) — but the `tauri android build` wrapper never reported completion even though the bundle was written; the artifact was validated independently (§7 trap). Content: the QR invitation handoff (ADR 0019) only — per-channel copy in `docs/release-notes-3.4.3.md`. | **uploaded 2026-12-24** to **closed testing (Alpha)** — `3040300` is now **consumed** (a rebuilt AAB needs `3040400`); the public listing still returns **HTTP 404** (verified the same day), so nothing reached production. Production remains gated on the 2026-12-23 access application (in review) |


## 2. Signing

- **Play App Signing** (mandatory for new apps): Google holds the app-signing
  key; we upload with our own **upload key**.
- Upload keystore: `~/Keys/visualtalk-play/upload-keystore.jks`, alias `upload`,
  RSA-2048, validity 10000 days, created 2026-11-07. Passwords: owner's password
  manager. Back it up off-machine BEFORE the first upload — losing it means a
  key-rotation request to Google.
- Local wiring: `src-tauri/gen/android/keystore.properties` (gitignored) makes
  `pnpm android:build:aab` produce a signed AAB. CI: the four repo secrets
  `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
  `ANDROID_KEY_PASSWORD` (release.yml already decodes them); the base64 secret
  must be the SAME jks file.
- Enrol in Play App Signing at first upload; keep upload key ≠ app-signing key
  so a compromised upload key stays rotatable.

## 3. Build & validate

```bash
python3 scripts/android-toolchain-env.py --check   # NDK ranlib wiring
pnpm android:build:aab                             # signed when keystore.properties exists
python3 scripts/fix-android-project.py --check     # signing + perms + versionCode + launcher icons
```

Never build/upload from Android Studio (dev-mode APK, poisoned cargo target —
see Guidance.md §3).

## 4. Store listing (drafts, en; fr/es later)

- Title (≤30): `VisualTalk`
- Short description (≤80): current `Private video meetings on your own LiveKit
  server.` (50 chars). Battery-lead alternative, owner to pick:
  `Private meetings on your own server, light on your phone's battery.` (67
  chars). Mobile efficiency is the differentiator phone users scan for; privacy
  still leads the full description either way.
- Full description (≤4000): lead with bring-your-own-server privacy — no
  accounts, no licensor-operated infrastructure, no analytics, no ads; in-meeting
  chat and file transfer; recordings stay on the user's device; bring your own
  LiveKit server (self-hosted or hosted); the Community Edition is free and
  contains no purchases or subscriptions (parity with the EULA text). Then the
  efficiency paragraph, mobile-first: no bundled browser engine (the system
  WebView / WKWebView renders the app), no background service, receiver or push
  SDK, wake lock held only while a meeting is live, platform hardware codecs for
  media; desktop installers 4–7 MiB. Paste-ready per-locale line:
  `docs/store-listing-drafts.md` sentence 3. No benchmark percentages in any
  listing field — every efficiency claim must stay checkable in the phone's own
  battery settings (same rule as visualtalk.app/why-tauri/).
- Category: Social (alt. Communication).
- Contact: support address = `settings.rs SUPPORT_EMAIL`; developer website =
  **`https://visualtalk.app`** (Play Console → About you → Website, set
  2026-12-08; was empty, which left the store page without a link); privacy
  policy URL =
  **`https://visualtalk.app/privacy`** — live since 2026-11-08, served from
  `site/privacy.html` (rendered from `PRIVACY.md`; regenerate + `pnpm cf:site`,
  see `docs/cloudflare-deploy.md`). The domain is registered on Cloudflare and
  the static site also serves `/.well-known/assetlinks.json` for Android App
  Links and `/j/?room=<code>` as the meeting-link handoff page.
- Graphics: 512×512 icon — downscale the deterministic master from
  `python3 scripts/render-icon.py` (the committed Android mipmaps are NOT stale:
  an audit on 2026-11-08 showed every platform's icons derive from the same
  Oct-12 `logo.svg`; the Oct-13/14 iOS commits were an alpha/opacity fix for
  Apple's no-alpha store-icon rule, not a rebrand). Generated 2026-11-09:
  `product-release/play/icon-512.png` (512×512 RGBA, downscaled from that master).
  1024×500 feature graphic: candidate at
  `product-release/play/feature-graphic-1024x500.png`, rendered by headless Chrome
  from `product-release/play/feature-graphic-source.html` (this ffmpeg build has no
  `drawtext` filter): `"/Applications/Google Chrome.app/Contents/MacOS/Google
  Chrome" --headless=new --disable-gpu --hide-scrollbars
  --force-device-scale-factor=1 --window-size=1024,500
  --user-data-dir=/tmp/chrome-fg --screenshot=<out.png>
  file://<…>/feature-graphic-source.html`. Owner to approve or restyle the HTML.
  Phone screenshots: re-captured on a **real device** 2026-11-09 (settings, prejoin,
  in-meeting) and normalized in `product-release/play/1080x1920/` — the raw window
  captures are 648×1411 with titlebar bands and a scrollbar, so each is cropped
  (bands + scrollbar removed, per-image y offset) and scaled to exactly 1080×1920,
  the 9:16 edge of Play's accepted window (the originals' ~9:19.6 is outside it).
  Set: `01-home` (emulator), `02-settings-livekit`, `03-prejoin`, `04-meeting`.
  Owner confirmed the LiveKit Cloud URL and API key visible in shot 02 are **dummy
  values**. Residual cosmetic caveats, acceptable for the internal track but worth
  fixing before the production store page: shot 02's tab strip is truncated at the
  left edge (capture defect, not fixable by cropping), and all three are upscaled
  from a 648 px-wide source so they are soft at full size — re-capture at native
  device resolution when convenient. The two pre-2026-11-09 emulator shots they
  replace showed `devkey`, `ws://10.0.2.2:7880` and a green preview artifact.
- Ads: none. In-app purchases: none. Data safety: §5. Content rating: §6.

### What's new — see `docs/release-notes-3.4.0.md`

Authoritative, per-channel, character-counted copy lives in
`docs/release-notes-3.4.0.md`: Play closed track (§1, en-US + fr-FR, both under
500), App Store (§3, en/fr/es), GitHub release body (§4) and the
feedback→change map used as re-application evidence (§5). **Do not paste from
this section any more.** The 3.4.0 note is now the **closed-track** update
(production access was denied 2026-12-09), and it leads with organizer tools
because Play testers upgrade from 3.3.43 and have never seen them — 3.3.44,
which carried them, was never uploaded to Play. The old draft here also used the
wrong French label ("Réglages" for Paramètres).

## 5. Data safety form (draft answers)

- Collected by the licensor: **nothing** — no account, no analytics, no
  telemetry, no crash reporter, no ads SDK. The app talks only to the LiveKit
  server the user configures.
- Sent by the app (to the user's own server): audio, video, chat messages,
  files — user-provided content, in-meeting, over TLS (or cleartext only if the
  user explicitly configures a ws:// server).
- Device permissions (manifest): camera, microphone (in-meeting media),
  modify-audio-settings, bluetooth-connect (routing), network-state
  (reachability), wake-lock (media session). All runtime-granted and
  functionally required; camera/microphone are `required="false"` features so
  camera-less devices install and degrade to audio/receive-only.
- Location: not collected. Financial / health: n/a.
- Deletion: uninstalling removes local data (settings, recordings, notes);
  server-side data is controlled by the user's own server operator — say so
  verbatim in the form's free-text field.
- Security in transit: TLS to the configured server; the licensor holds no keys.

## 6. Content rating (IARC) — recommended answers

- Chat/messaging between users: yes, but only inside meetings on the user's own
  server, with per-participant block and report-to-organizer (Guideline 1.2
  parity). Answer the reporting/blocking follow-ups YES (both exist) to avoid
  the highest UGC outcome; expect a low rating overall.
- Violence / sex / gambling / substances: all no.
- Record the actual certificate rating here once the questionnaire is submitted.

## 7. Console rollout plan

1. Create app (Free, en-US), accept developer policies.
2. Complete data safety + content rating + privacy policy URL.
3. Upload the signed AAB to the **internal testing** track; add the owner's
   Gmail; install from the track on the emulator AND the moto g67.
4. Closed testing → production, staged or 100%. **Not optional for personal
   developer accounts registered after 2023-11-13:** Play gates production access
   behind closed testing — the **published** requirement is a minimum of **12
   testers opted in continuously for 14 consecutive days** (Play Console Help,
   *App testing requirements for new personal developer accounts*; this packet
   and `scripts/play-tester-tracker.py` previously said 20 — keep 20 as a
   recruitment comfort zone, but the Console's *Test and release → Testing* page
   is authoritative for this account). Organisation accounts are exempt.
   Internal testing is available immediately either way, to up to 100 chosen
   testers.
   ⚠️ **The gate is not only a stopwatch.** Our application was **denied on
   2026-12-09** for *insufficient tester engagement and no feedback-driven
   updates*, even though the closed track was live — see the 2026-12-09 log
   entry below before re-applying.
   How to collect the comments that answer it: `docs/play-tester-feedback-kit.md`
   (Google's quoted requirement, the seven-field form, the T0→T+12 cadence and
   the gitignored `feedback-log.csv` schema).
5. Record date / versionName / versionCode / artifact in §1 after each upload.
   - Uploaded 2026-11-10 / 3.3.43 / 3034300  

Rules learned the hard way (2026-11-09):

- A versionCode is **consumed the moment any bundle carrying it is processed by
  Play**, even if the release is never rolled out or is deleted afterwards.
  `3034200` (v3.3.42) was consumed by the first internal-upload attempt and can
  never be reused — a retry therefore requires a version bump, not a re-upload.
- Never hand-edit `versionCode` in `src-tauri/gen/android`: `fix-android-project.py`
  owns that line (derived from `tauri.conf.json`) and `--check` fails forever if
  the two disagree. Bump the version in `package.json` + `Cargo.toml` +
  `tauri.conf.json`, then re-run the patch script.

Console progress log:

- 2026-11-09: app created; internal testing release created. The first upload of
  `3034200` processed (consuming the code); the retry was rejected; the release
  now carries the library bundle `3034200`, which is content-identical to
  `3034300` (see §1 — only docs and version stamps changed between the builds).
  App content: **11 declarations actioned** (trader status & ToS, health,
  advertising ID, financial features, government, data safety, target audience,
  content ratings, ads, sign-in details, privacy policy), none needing attention.
  Still open: add testers and roll out the internal release, install on the
  moto g67 and report first-launch behaviour, then the personal-account
  closed-testing gate (20 testers / 14 days) before any production rollout.
  The missing-debug-symbols warning is deferred to pre-production.
- 2026-12-08: **production-access application filed** (owner) — *not* a release
  submission. Console state at that moment: Production **Inactive**; "We have
  your application for production access … Applied today, 8:46 PM"; newest
  bundles `3034300` (3.3.43 — Closed testing – Alpha, full rollout, available
  to testers, 178/178 countries) and `3034200` (3.3.42 — Internal testing).
  The 3.4.0 AAB has **never been uploaded**, so there is nothing in review
  against it and no production artifact to record.
  ⚠️ **2026-12-09: this approval never came — the application was denied.**
  Read the 2026-12-09 entry at the end of this log first. The sequence below
  stays valid for the day access is finally granted, with one resequencing:
  3.4.0 goes to the **closed** track as the feedback-driven update, so "that
  AAB" in step 2 becomes **3.4.1 → `3040100`**.
  Once Google approves (email to the account owner, usually ≤ 7 days):
  1. ~~Build the production bundle~~ **DONE 2026-12-08** (that artifact is now
     the **closed-track** update — production needs a fresh **3.4.1 /
     `3040100`** build):
     `product-release/play/VisualTalk-3.4.0-3040000-universal-signed.aab`
     (`com.katebg.visualtalk` / **3040000** / 3.4.0, SHA-256 `e6c0de1a…3813`,
     upload-key signed, `bundletool`/`jarsigner` verified — see §1). The
     versionCode drift was fixed first (`fix-android-project.py` refreshed);
     the stale `3034400` was never uploaded.
  2. Production → Create release → upload that AAB, add "What's new" for
     **en-US and fr-FR** (two listings exist), review the countries list
     (mirror the closed track's 178 unless §5 says otherwise), choose rollout
     (staged or 100%), submit for review.
  3. Optional at the same step: attach `native-debug-symbols.zip` built from
     that same AAB, so crash/ANR reports symbolize. Not a gate.
  Artifact archived off the build tree on 2026-12-08: copied to
  `~/Backups/VisualTalk-3.4.0-3040000-universal-signed.aab` with the same
  SHA-256 (`e6c0de1a…3813`) — the exact binary to upload.
  Watch list, in the order that has already bitten us:
  1. **EU trader status** — account-level declaration **CONFIRMED 2026-12-08**
     (Play Console → About you: "Trader status: Trader"). Still to verify:
     the **per-app** confirmation + ToS link on *App content* (the About-you
     page says each app needs its own). The same class of gate kept iOS
     CE 3.3.33 invisible in the EU27 for 12 days (`export-compliance-pro.md`
     §5); check it before assuming a live app is visible.
     ⚠️ **Open decision (owner) — publisher entity.** The Play account is
     **Personal** (legal name = the individual, France), so the EU trader
     display on Play will be the individual's name **and home address**,
     publicly. Every other legal surface names **Miradata**: `EULA`,
     `EULA-PRO`, `PRIVACY.md`/`site/privacy.html` and
     `export-compliance-pro.md` §1/§3, and the Apple DSA declaration reuses
     the Miradata entity fields. Not a review blocker (a personal account may
     publish, and the sole shareholder licences through the company), but it
     is a visible divergence between storefronts and a public-display
     question. Options: ship as-is for CE and revisit; or migrate to an
     organisation account post-launch (needs a **D-U-N-S number** and Play's
     app-transfer process — a project, not a fix). Record the owner's choice
     here.
  2. **Countries/regions** on the production release (separate from the closed
     track's list).
  3. **App access**: reviewers must be able to reach a working meeting (a
     LiveKit server + invite link, or the "no sign-in required" path with
     instructions). A reviewer who cannot test rejects the release.
  4. **Store-listing caveats accepted for this launch**: screenshots are
     upscaled from a 648 px-wide source and shot 02's tab strip is truncated
     (§4). Re-capture at native device resolution for the next listing update.
  Never reuse `3034400` or `3040000` once a bundle carrying it is processed. A
  fix after 3.4.0 goes out as 3.4.1 → `3040100`, after bumping the three
  version files **and** re-running `scripts/fix-android-project.py`.
- 2026-11-10: tester-gate logistics in place. `tester-list.csv` upgraded to a
  tracker (email / date_added / optin_confirmed / installed / notes; gitignored
  at .gitignore:134, personal data never committed); 4 recruited testers + the
  owner row recorded. `scripts/play-tester-tracker.py` reports opted-in count
  vs the 20 minimum and the earliest production-request date. Recruitment kit
  (opt-in link, FR/EN templates, channels) lives in gitignored
  `play-tester-kit.md` at the repo root. Opt-in link
  `play.google.com/apps/testing/com.katebg.visualtalk` to be sent only once the
  closed release is live; gate start date to be logged here when the release
  is live AND opted-in ≥ 20.
- 2026-12-09: **production-access application DENIED** (Google Play Console
  email, 16:32, subject *"More testing required to access Google Play
  production"*). Verbatim reasons: *"Testers were not engaged with your app
  during your closed test"* and *"You didn't follow testing best practices,
  which may include gathering and acting on user feedback through updates to
  your app"*. Google's instruction: **"Before applying again, test your app
  using closed testing for an additional 14 days with real testers."** Plan and
  consequences:
  1. Production stays **Inactive**; there is nothing to submit, and
     `3040000`/3.4.0 is still unuploaded, so the denial itself consumes no
     versionCode and forces no rebuild.
  2. **Recommended: spend 3.4.0 as the closed-test update.** It is already
     built, signed and validated (§1) and it *is* the "acted on feedback"
     evidence Google is asking for (organizer role + host controls, participants
     panel, the two raise-hand fixes, separate egress duration clocks, i18n).
     Upload `product-release/play/VisualTalk-3.4.0-3040000-universal-signed.aab`
     to **Closed testing – Alpha**, state in *What's new* which tester-reported
     problems each change answers, and ask the cohort to retest those specific
     flows. Consequence: production then needs **3.4.1 → `3040100`** (bump
     `package.json` + `Cargo.toml` + `tauri.conf.json`, re-run
     `scripts/fix-android-project.py`, rebuild, re-validate). The alternative —
     keeping 3.4.0 for production and building a separate closed-track update —
     costs a whole build cycle, adds no product value, and leaves the production
     bundle a month stale by the time it ships.
  3. **Engagement is measured, opt-ins are not.** Installs and usage count, so
     every tester must install and open the app on a real device inside the
     window. Count with `python3 scripts/play-tester-tracker.py` (needs the
     gitignored `tester-list.csv`; it is absent from this working copy — rebuild
     it from the Play Console tester list). The Console Testing page is
     authoritative for the minimum (tracker defaults: `MIN_TESTERS = 20`,
     `GATE_DAYS = 14`, plus a 4-tester opt-out buffer); recruit above it.
  4. **Keep the feedback trail visible.** Maintain a dated list of
     tester feedback → shipped change, and reuse it in *What's new* and in the
     reply to any follow-up. An application that shows no feedback round is the
     one that gets denied.
  5. **Do not re-apply early.** The 14 days restart from the engaged-testing
     window; filing before it ends is another denial cycle.
  6. While waiting, close the two Play gates that have nothing to do with
     testing: the **per-app EU trader confirmation + ToS link** on *App content*
     (watch-list item 1 above) and the **countries/regions** list for the
     eventual production release (item 2).

- 2026-12-23: **the gate is met and the Console now invites the application.**
  Dashboard at that moment: *Update status* **In review** (the 3.4.2 /
  `3040200` alpha release), *Production* **Inactive**, and under *Apply for
  access to production* all three criteria **struck through with green ticks** —
  ~~Publish a closed testing release~~, ~~Have at least 12 testers opted in to
  your closed test~~, ~~Run your closed test with at least 12 testers for 14 more
  days starting from the review date~~ — with **Apply for production** enabled.
  So: 12+ testers are opted in (Google's own count, which retires this packet's
  `tester-list.csv` inference) and the 14 days measured from the 2026-12-09
  review have elapsed. Nothing here is a release step — it is the separate access
  gate (§1, 2026-12-09 row).

  **Paste-ready application answers — the three real form questions, 300-character
  limit each.** Counts are measured from the committed markdown after unwrapping
  (263 / 285 / 276). Provenance: Q1 is the campaign actually run
  (`docs/play-tester-recruitment-campaign.md`); Q3's "test calls and by message"
  plus the two written responses are owner-confirmed (2026-12-23). The feedback
  form's URL is deliberately **not** recorded in this repository — a public
  checkout must not carry a link that accepts submissions.

  **1. How did you recruit users for your closed test?** — 263 chars

  > Personal outreach over WhatsApp and email: invitation messages in English,
  > French, Arabic and Spanish to contacts with an Android phone, each asked to
  > stay opted in for 14 days and to join one short test call with the developer.
  > No paid testing provider was used.

  **2. Describe the engagement you received from testers during your closed test
  — including whether testers utilized all of the app's features, and whether the
  usage matched how a real user would use it.** — 285 chars

  > 12+ testers stayed opted in for 14 days. The app is bring-your-own-server, so
  > they joined guest links we sent for a short call with us instead of starting
  > meetings, and used join, chat, scheduling, contacts and settings. Real users
  > would hold longer, recurring calls and share screens.

  **3. Provide a summary of the feedback you received from testers, including how
  you collected it.** — 276 chars

  > Two written form responses, plus reports given live during test calls and by
  > message. They led to shipped fixes: Android meeting buttons cut off by the
  > navigation bar, and email invitations failing Gmail sign-in, fixed in 3.4.1
  > and 3.4.2, with an automated layout check added.

  Two of these are thin on volume (12+ testers, two written responses) and should
  stay that way: the count is checkable against the Console and the form, and the
  strength of this application is the fix trail, not the number. If a follow-up
  field allows more room, point at `docs/release-notes-3.4.2.md` §5.1 rather than
  inflating these.

  **Audience and value fields** — 256 / 273 chars. These are app-description
  fields rather than test questions; the 300-character cap is assumed, so watch
  the counter. No age claim is made on purpose: this packet does not record which
  age groups were declared under *App content → Target audience*, and the answer
  must not contradict that declaration.

  **4. Who is the intended audience of your app?** — 256 chars

  > Adults and organisations that need private video meetings: small teams,
  > remote workers, privacy-conscious users and self-hosters who already run, or
  > can set up, a LiveKit server. Business and productivity users, not consumers
  > expecting a one-click service.

  **5. Describe how your app provides value to users** — 273 chars

  > Runs on a LiveKit server you control: audio, video, chat and files never pass
  > through a vendor cloud, with no account, no analytics and no telemetry.
  > Calls, chat, file sharing, notes, scheduling with email invites, organizer
  > controls, local recording. Free and open source.

  ⚠️ **"Open source" is the listing's word, not the licence's.** The App Store
  description (and this answer, which mirrors it) says the Community Edition is
  "fully open source", but `LICENSE` is the **PolyForm Noncommercial 1.0.0** —
  source-available, not OSI-approved. Nothing to fix for this application (it is
  consistent with the shipped store text). **On 2026-12-30 the website and repo
  docs were corrected** to "free for non-commercial use; source public under the
  PolyForm Noncommercial 1.0.0 licence" — the live App Store and Play listings
  still say "fully open source" and must be corrected at their next listing
  edit (suggested en: "Source public: the Community Edition is free for
  non-commercial use (PolyForm Noncommercial 1.0.0), with no feature gates or
  trials. The same source powers the VisualTalk desktop client.").

  **6. What changes did you make to your app based on what you learned during
  your closed test?** — 260 chars

  > From the closed test: 3.4.1 fixed chat and files not reaching other
  > participants, plus Gmail app-password sign-in for invitations. 3.4.2 fixed
  > the Android meeting toolbar cut off by the navigation bar, added a multi-line
  > composer and an automated layout check.

  **7. How did you decide that your app is ready for production?** — 269 chars

  > Each reported problem was fixed, re-tested on the reporting device and shipped
  > to the same testers. We then ran the full check suite (59 JS and 127 Rust
  > tests, plus a layout check), built and validated a signed release bundle, and
  > confirmed the toolbar on a real phone.

  The numbers in answer 7 are the ones on the 3.4.2 checklist
  (`docs/release-notes-3.4.2.md` §5) and can be re-run at any time: `pnpm test`
  (59), `cd src-tauri && cargo test` (127), `pnpm check:mobile-layout`,
  `bundletool validate` on the shipped AAB. If a reviewer asks for proof rather
  than a summary, that section is the citation.

  **8. What did you do differently this time?** — 276 chars

  > We tested live with testers instead of collecting installs: 14-day opt-ins
  > confirmed before recruiting, one call each, two feedback-driven updates
  > shipped inside the window (3.4.1, 3.4.2) fixing reported defects, and an
  > automated layout check so the toolbar bug cannot return.

  This is the one answer that has to rebut the denial, so it opens with the
  behaviour change rather than the result. The 2026-12-09 mail said testers were
  not engaged and no feedback-driven updates followed; "tested live with testers
  instead of collecting installs" answers the first, the two named updates and
  the automated check answer the second. Everything in it is already done and
  dated — do not re-word it into a promise for the future.

  **Filed 2026-12-23 at 21:42, in review.** The Console then shows *"We have your
  application for production access — we're reviewing your application form.
  We'll email the account owner with an update. This usually takes 7 days or
  less, but may occasionally take longer."* Two reviews are in flight and must
  never be mixed up: *Update status: In review* is the **3.4.2 / `3040200` app
  release** on the closed track, while the access application is a separate queue
  with its own mail. While it is open: leave the production track alone (there is
  nothing there to touch), keep the alpha rollout live so the evidence stays
  current, and do **not** start the Apple organisation migration (iOS 3.4.2 is in
  review and that window partially deactivates the membership). A denial arrives
  by email to the account owner — record it verbatim here and read it before
  changing anything; an approval shows *Production → Active* on this dashboard.

  After approval: **promote** the existing alpha release to production — that
  reuses the artifact (`3040200`), because promotion is not an upload. A rebuilt
  bundle would need a new versionCode. Fill "What's new" (§4 /
  `docs/release-notes-3.4.2.md` §1), confirm the country list, then roll out.

### Third-party app stores (US court order) — publication is automatic

**2026-12-31.** Play Console → *Third-party app stores*. From **2026-07-22** a US
court order (*Epic v. Google*) requires Play to make US app listings — name,
icon, description, screenshots, videos — available to third-party US Android app
stores. Installs still complete **through Google Play** on the same terms
(Play's service fee still applies), and those stores are **not** governed by
Play's content or other policies.

What the Console showed:

- The account default was **"I'll manage each app listing individually"**: every
  requesting store triggers a notice, and **if nothing is chosen within 30 days
  Google is required to publish**.
- The 2026-07-30 deadline was missed, so the listing was published
  automatically, then three more times — every row flagged **Needs attention**:

| Store | Listing published | What the store is (checked 2026-12-31) |
| --- | --- | --- |
| Aptoide Games (`aptoide-games.aptoide.com`) | 2026-07-30 | games-only store with its own app (`com.aptoide.android.aptoidegames`), US |
| Galaxy Store → games (`galaxystore.samsung.com/games`) | 2026-09-15 | Samsung's store, games section (JS-only page) |
| Onside (`onside.io/android`) | 2026-10-12 | app-gated store — browsing needs the Onside app; site answers HTTP 403 to a fetcher |
| Skich (`store.skich.app`) | 2026-10-22 | "Official Mobile Games Store", US-only, own app / APK |

Why it changes nothing we ship — and why it still matters:

- Only **metadata** is shared; the AAB is not redistributed and every install
  routes to Play. **Play has no production release** (closed testing only, public
  listing HTTP 404, production access in review), so a visitor to those stores
  reaches a dead end.
- Three of the four are **games** storefronts; VisualTalk is a
  video-conferencing client — the rows are catalogue imports, not a channel.
- The mirrored text is the Play listing copy, which still says **"fully open
  source"** (see the note in §7 above) — that stale line now travels to places
  outside Play's policy and correction loop.
- The Play account is personal, so any mirror shows the individual seller name.

**Owner action (not confirmed in the Console yet on 2026-12-31):** choose **"Do
not publish any of my app listings on any third-party app stores"** (global
opt-out — "Nothing will change for your app listings"). That stops future
shares; the four listings already out are removed per store through each row's
external link / the store's claim or support route. Re-check in a week that no
new "App listing was published on …" row appears. Revisit only if production
access lands and those storefronts are actually wanted.

## 8. Device-catalog notes

- The manifest carries a leanback launcher intent filter (Android TV) with
  camera/mic features `required="false"`, so TV devices are eligible. Decide
  deliberately before production: keep (receive-only TV client is plausible) or
  drop the leanback filter to restrict to phones/tablets.
- Wear OS: not targeted; no watch layout exists.
- ChromeOS: eligible by default (ARM/x86 ABIs present); untested — note in the
  listing or exclude via Console once tested.
