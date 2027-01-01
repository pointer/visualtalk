# VisualTalk 3.6.1 — per-channel release notes

Status: **desktop release `v3.6.1` PUBLISHED 2027-01-01T21:47:03Z (9 assets);
Android AAB + iOS IPA built, verified and copied to `product-release/` (§4);
site DEPLOYED and verified live. STORES NOT UPLOADED — the Play upload, the
Transporter delivery and the App Review submission are the owner's steps. Site:
the App Store version line still reads 3.5.0 until iOS 3.6.1 is live.**

- **Tag + desktop release (2027-01-01)**: `git tag -s v3.6.1 -m "VisualTalk
  3.6.1"` on `68b4966` (GPG good, EDDSA 19D71B…FC9D). `release.yml` run
  **53202949760** finished **success** (9 desktop assets + a CI-built Android
  AAB); draft published with the §3 body at **2027-01-01T21:47:03Z** →
  <https://github.com/pointer/visualtalk/releases/tag/v3.6.1>.
- **CI Android AAB**: artifact `android-build` → `app-universal-release.aab`,
  **42,115,050 B**, SHA-256
  `971fbc7cd18e9bcdd9a0de4ba872d0ecca12137ae5ed14ce645c8f9fdfa3fe51`; manifest
  `com.katebg.visualtalk` / **3060100** / **3.6.1**, `jarsigner -verify` → jar
  verified. `gh run download 53202949760 -n android-build` — upload it to the
  Play closed track, or build locally with `pnpm android:build:aab`.
- **Site (repo + deployed)**: `site/downloads/visualtalk-server-3.6.1.zip`
  built, the 3.6.0 zip removed, both how-to pages link it,
  `build-downloads-page.py --tag v3.6.1` regenerated `site/downloads/index.html`
  + `SHA256SUMS.txt`. `pnpm cf:site` ran (deploy `29b976f6…`, 5 assets uploaded:
  the downloads page, `SHA256SUMS.txt`, the 3.6.1 server zip and both how-to
  pages) and the **live** site was fetched with a cache-buster: `/downloads/`
  lists `visualtalk-server-3.6.1.zip`, `SHA256SUMS.txt` carries
  `c3cb0831…`, the zip answers **200 / 62,928 B / application/zip** with the same
  SHA-256, and both how-to pages link it.

## 0. What is in 3.6.1

One fix, decided by the owner the same evening 3.6.0 shipped:

- **Only the organizer draws on the whiteboard.** 3.6.0 limited drawing by the
  token's `canPublish`, which blocked webinar attendees but let everybody draw
  in an open or waiting-room meeting — every admitted guest there is a full
  participant. Now: the **organizer** always, and in a webinar a **speaker after
  “Let them speak”**; everyone else watches in every mode. Clients learn both
  facts over the board topic (`WB_HOST` / `WB_SPEAKERS` from the organizer's
  client, attributed to the packet sender) and ignore strokes or clears from
  anyone else on receipt (`canDrawFor`). Commits `d1103f5` (fix) and `9ab556a`
  (run-log note). Everything else is 3.6.0 —
  see `docs/release-notes-3.6.0.md`.

### Bump applied 2027-01-01

Version **3.6.1** in `package.json`, `src-tauri/Cargo.toml`,
`src-tauri/tauri.conf.json`; `Cargo.lock` moved by `cargo metadata --offline`.
Notices regenerated — header only (`Product version: 3.6.1`, `Generated:
2027-01-01`), `pnpm license:check` green. iOS `project.yml` synced via
`fix-ios-project.py` + xcodegen (3.6.0 → 3.6.1, `--check` exit 0). Android:
`fix-android-project.py` refreshed the versionCode patch to **3060100**
(`3060000` is the CI-built 3.6.0 AAB, never uploaded). CHANGELOG gains
`## [3.6.1] - 2027-01-01` and 3.6.0's whiteboard bullet is restored to what
actually shipped.

### Verification (2027-01-01, pre-build)

`pnpm test` 91/91, `pnpm i18n:check` OK (484 keys), `check_jsx_refs.py` OK
(43 files), `pnpm license:check` up to date, `pnpm build` OK, both
`fix-*-project.py --check` exit 0. No crypto change: ANSSI 34842510 and
`ITSAppUsesNonExemptEncryption=false` stand.

## 1. Google Play — "What's new" (limit 500 characters per language)

**en-US** (241 chars):

> Whiteboard drawing is now the organizer's: attendees watch the board live, and in a webinar a speaker gets the pen once you let them speak. Also in this release: webinar mode, waiting room, shared whiteboard and light/dark themes from 3.6.0.

**fr-FR** (305 chars):

> Le tableau blanc est désormais réservé à l'organisateur : les participants suivent le dessin en direct, et en mode webinaire un intervenant reçoit le crayon dès que vous lui donnez la parole. Aussi dans cette version : mode webinaire, salle d'attente, tableau blanc partagé et thèmes clair/sombre (3.6.0).

## 2. App Store — "What's New"

**en-US** (295 chars):

```
What's new in 3.6.1

- Whiteboard drawing is now the organizer's only: attendees follow the board live. In webinar mode a speaker gets the pen as soon as you let them speak.
- 3.6.0 included: webinar mode, waiting room, the shared whiteboard, and light and dark appearance following your device.
```

**fr-FR** (367 chars):

```
Nouveautés de la 3.6.1

- Le dessin sur le tableau blanc est désormais réservé à l'organisateur : les participants suivent le tableau en direct. En mode webinaire, un intervenant reçoit le crayon dès que vous lui donnez la parole.
- La 3.6.0 apportait : le mode webinaire, la salle d'attente, le tableau blanc partagé et l'apparence claire ou sombre selon l'appareil.
```

**es-ES** (313 chars):

```
Novedades de la 3.6.1

- Dibujar en la pizarra es ahora solo del organizador: los asistentes siguen la pizarra en directo. En modo webinar, un orador recibe el lápiz en cuanto le das la palabra.
- La 3.6.0 incluía: modo webinar, sala de espera, pizarra compartida y apariencia clara u oscura según el dispositivo.
```

## 3. GitHub release body

```
VisualTalk 3.6.1

One fix on top of 3.6.0: the whiteboard pen belongs to the organizer.

3.6.0 restricted drawing by the LiveKit publish right, which blocked webinar
attendees but let everyone draw in an open or waiting-room meeting. Now the
organizer draws, and in a webinar a speaker gets the pen as soon as you press
Let them speak; everybody else follows the board without a pen, in every mode.

Everything from 3.6.0 is included: webinar mode, waiting room, the shared
whiteboard, light/dark following the system, and the Windows/macOS/Linux fixes.

Checksums: see SHA256SUMS.txt / the downloads page.
```

## 4. Upload steps (owner)

### Artifacts — Android AAB built locally 2027-01-01, ready to upload

`pnpm android:build:aab` (foreground, exit 0) → `app-universal-release.aab`,
copied and renamed:

- **`product-release/play/VisualTalk-3.6.1-3060100-universal-signed.aab`**
  (also `~/Backups/VisualTalk-3.6.1-3060100-universal-signed.aab`)
- **42,806,605 B**, SHA-256
  `2a624d5bd6b847f5fcca7cf48948fb127b619b31db39aa67c377f2e0dcfb253f`
- `bundletool validate` OK; manifest `com.katebg.visualtalk` / **3060100** /
  **3.6.1**; `jarsigner -verify` → **jar verified.**, signer
  `CN=VisualTalk Upload Key, OU=Pointer, O=Kateb, C=FR`; CE stub confirmed
  (`setup-pro.py --check`).
- The tag's **CI-built** AAB is a second valid option for the same versionCode:
  42,115,050 B, SHA-256 `971fbc7c…fe51` (`gh run download 53202949760 -n
  android-build`). Upload either one — not both.

### Artifact — iOS IPA built 2027-01-01, ready for Transporter

`pnpm ios:build:store` (owner, 22:54) → `src-tauri/gen/apple/build/arm64/visualtalk.ipa`,
copied and renamed:

- **`product-release/ios/VisualTalk-3.6.1-com.katebg.visualtalk.ipa`**
  (also `~/Backups/VisualTalk-3.6.1-com.katebg.visualtalk.ipa`)
- **7,961,771 B**, SHA-256
  `0543f1e9178625fa4dee8c69e1bffc9e81b84d87a9c0c4f2dd866366dcc98975`
- `Payload/visualtalk.app/Info.plist`: `com.katebg.visualtalk` /
  **CFBundleShortVersionString 3.6.1** / **CFBundleVersion 3.6.1** /
  MinimumOSVersion 15.0 / `ITSAppUsesNonExemptEncryption = false`
- `codesign`: **Apple Distribution: AHMED KATEB GHEMARI (DYH963CSCN)**,
  TeamIdentifier `DYH963CSCN`, entitlements `get-task-allow = false` (a real
  distribution build, CE bundle id).

1. **Android** — upload the AAB above to **closed testing (Alpha)** with the §1
   copy. `3060100` is consumed on upload. Production stays gated on the access
   application unless it was approved (then **promote** the artifact instead of
   uploading).
2. **iOS** — `pnpm ios:build:store` → Transporter → attach to the 3.6.1 record →
   paste §2 **en-US only** → submit. The listing has a single localisation
   (English), so ASC shows one *What's New* field; the fr-FR / es-ES blocks in
   §2 are not pasted anywhere until the listing itself is localised.
3. **Desktop** — tag `v3.6.1` on the bump commit (the owner of this step is the
   agent; see the status block once the run is green and the release published).

## 5. Site copy triggers (after iOS 3.6.1 is live)

- `site/how-to/index.html` + `site/how-to/fr/index.html`: **prose and JSON-LD
  step 1** → 3.6.1 + release date; `site/llms.txt` §iOS line.
- `python3 scripts/package-server-stack.py --out-dir site/downloads` →
  `visualtalk-server-3.6.1.zip`, delete the previous zip, update both how-to
  links, `python3 scripts/build-downloads-page.py --tag v3.6.1`, `pnpm cf:site`,
  then fetch the live pages (cache-buster).
- The App Store version claim stays at whatever is live until this release
  actually ships.

## 6. Sequencing gate

Do not start the Apple organisation migration while 3.6.1 is in review; the
quiet window is right after it releases. Play: closed testing only, production
gated on the access application.

