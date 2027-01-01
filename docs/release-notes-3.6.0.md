> ⚠️ **Superseded 2027-01-01 by [3.6.1](release-notes-3.6.1.md)**: 3.6.0's
> whiteboard rule let any admitted guest draw in an open/waiting-room meeting.
> The 3.6.0 desktop release stays published; the stores must ship 3.6.1.

# VisualTalk 3.6.0 — per-channel release notes

Status: **desktop release `v3.6.0` PUBLISHED 2027-01-01T20:11:35Z (9 assets);
the CI-built Android AAB is validated and available; site files updated in the
repo and awaiting `pnpm cf:site`. STORES NOT UPLOADED YET — the Play upload and
the iOS build + submission are the owner's steps (§4). The App Store version
claim on the site is still 3.5.0 until iOS 3.6.0 is live.**

- **Tag + desktop release (2027-01-01)**: `git tag -s v3.6.0 -m "VisualTalk
  3.6.0"` (GPG good, EDDSA key 19D71B…FC9D) on `82812f7`, pushed 19:53Z.
  `release.yml` run **53190969512** finished **success** — 9 desktop assets built
  (linux deb/rpm/AppImage, windows msi/exe, macOS dmg ×2 + updater tarballs) and
  an **Android AAB built in CI**. Draft published with the §3 body at
  **2027-01-01T20:11:35Z** → <https://github.com/pointer/visualtalk/releases/tag/v3.6.0>.
- **CI Android AAB (validated)**: workflow artifact `android-build`,
  `app-universal-release.aab`, **42,114,551 B**, SHA-256
  `e84874ef1eecae7ae11698c2c8f9ffc0c3ae2c256838361cf8736144a9320ad7`;
  `bundletool validate` OK, manifest `com.katebg.visualtalk` / **3060000** /
  **3.6.0**, `jarsigner -verify` → "jar verified." Download with
  `gh run download 53190969512 -n android-build` — it can go straight to the
  Play closed track, or rebuild locally with `pnpm android:build:aab` (same
  versionCode while nothing was uploaded).
- **Site (repo only, deploy owed)**: `site/downloads/visualtalk-server-3.6.0.zip`
  built (62,925 B), the 3.5.0 zip removed, both how-to pages link the new zip,
  `build-downloads-page.py --tag v3.6.0` regenerated
  `site/downloads/index.html` + `SHA256SUMS.txt`. JSON-LD parses on all three
  pages. **`pnpm cf:site` still to run** — the desktop download page can go live
  now (the release is out); the **App Store version line stays 3.5.0** and
  flips with the iOS release (§5).

## 0. What is in 3.6.0

Since v3.5.0 (released 2026-12-31) — see `CHANGELOG.md` for the full entries:

- **Webinar mode**: scheduling asks *Who can take part*; a webinar attendee's
  token has `canPublish: false` (LiveKit's guard, not a convention). A raised
  hand + **Let them speak** grants publishing server-side
  (`set_participant_can_publish`) and invites them; the attendee sees a
  **View only** chip until the grant arrives.
- **Waiting room**: `canPublish: false`, `canSubscribe: false`, `hidden: true`
  → a *Waiting to be let in* screen, no media, invisible to the room. People
  gains a **Waiting room** section with **Admit**; admitting grants the rights
  and sends a fresh full-rights token, the guest reconnects with it.
- **Shared whiteboard**: **Board** button, canvas over the stage, four colours,
  clear, close; strokes as `vt-whiteboard` data-channel messages, late-joiner
  state request, nothing stored, board bounded.
- **Light/dark theme** follows the system appearance (another session's work,
  same release block) — tokens in `src/App.css`, no in-app switch.
- **Fixed**: Android launcher icon is VisualTalk's again; no
  `DUPLICATE_IDENTITY` banner after being admitted (old connection is closed
  before the new one connects); the bottom toolbar no longer covers the last
  row of tiles.
- **A Website link in Settings → About** (setup guide, downloads, privacy).

### Bump applied 2027-01-01 (this commit)

Version **3.6.0** in `package.json`, `src-tauri/Cargo.toml`,
`src-tauri/tauri.conf.json`; `Cargo.lock` moved by `cargo metadata --offline`
(only the local package line). Notices regenerated — header only (`Product
version: 3.6.0`, `Generated: 2027-01-01`), `pnpm license:check` green. iOS
`project.yml` synced via `fix-ios-project.py` + xcodegen
(CFBundleShortVersionString / CFBundleVersion 3.5.0 → 3.6.0, `--check` exit 0).
Android: `fix-android-project.py` refreshed the versionCode patch to
**3060000** (`3050000` was consumed by the 3.5.0 closed-track upload;
`--check` exit 0). CHANGELOG `## [Unreleased]` → `## [3.6.0] - 2027-01-01`.

### Verification (2027-01-01, pre-build)

`cargo test` 167 passed / 1 ignored (the live docker probe); `pnpm test` 86/86
(includes the new `themeTokens.test.js`); `pnpm i18n:check` OK (483 keys);
`check_jsx_refs.py` OK (43 files); `pnpm license:check` up to date;
`pnpm build` OK; `pnpm check:mobile-layout` PASS (28 checks); both
`fix-*-project.py --check` exit 0. No crypto change: ANSSI 34842510 and
`ITSAppUsesNonExemptEncryption=false` stand.

## 1. Google Play — "What's new" (limit 500 characters per language)

**en-US** (260 chars):

> New: a whiteboard for meetings — draw together on a shared board. Webinar mode: attendees watch and raise a hand until you let them speak. Waiting room: you admit each guest. The app now follows your device's light or dark appearance. Website link in Settings.

**fr-FR** (307 chars):

> Nouveautés : un tableau blanc en réunion — dessinez ensemble sur un tableau partagé. Mode webinaire : les auditeurs regardent et lèvent la main jusqu'à ce que vous leur donniez la parole. Salle d'attente : vous admettez chaque invité. L'application suit désormais l'apparence claire ou sombre de l'appareil.

## 2. App Store — "What's New"

**en-US** (719 chars):

```
What's new in 3.6.0

- Whiteboard: a shared board over the meeting. Draw with four pen colours, clear it for everyone, close it when you are done. Anyone in the call can draw, and the board is empty again when the meeting ends.
- Webinar mode: when you schedule a meeting, choose who takes part. A webinar attendee sees and hears the meeting but cannot speak; they can raise a hand, and Let them speak gives them the microphone.
- Waiting room: guests wait on a waiting-to-be-let-in screen, see nothing and are invisible to the room until you admit them from People.
- Light and dark: the app now follows your device's appearance.
- A Website link in Settings, and the bottom bar no longer covers the last row of tiles.
```

**fr-FR** (811 chars):

```
Nouveautés de la 3.6.0

- Tableau blanc : un tableau partagé par-dessus la réunion. Dessinez avec quatre couleurs, effacez pour tout le monde, fermez quand vous avez fini. Tout le monde peut dessiner, et le tableau se vide à la fin de la réunion.
- Mode webinaire : à la planification, choisissez qui participe. Un auditeur voit et entend la réunion mais ne peut pas parler ; il peut lever la main, et Donner la parole lui ouvre le micro.
- Salle d'attente : les invités attendent sur un écran « en attente d'admission », ne voient rien et sont invisibles pour la réunion jusqu'à ce que vous les admettiez depuis Participants.
- Clair et sombre : l'application suit désormais l'apparence de l'appareil.
- Un lien vers le site dans Paramètres, et la barre du bas ne recouvre plus la dernière rangée de vignettes.
```

**es-ES** (727 chars):

```
Novedades de la 3.6.0

- Pizarra: una pizarra compartida sobre la reunión. Dibuja con cuatro colores, bórrala para todos, ciérrala al terminar. Cualquiera puede dibujar y la pizarra se vacía cuando termina la reunión.
- Modo webinar: al programar la reunión eliges quién participa. Un asistente ve y oye la reunión pero no puede hablar; puede levantar la mano y Dar la palabra le concede el micrófono.
- Sala de espera: los invitados esperan en una pantalla de «esperando a que te admitan», no ven nada y son invisibles hasta que los admites desde Participantes.
- Claro y oscuro: la aplicación sigue ahora la apariencia del dispositivo.
- Un enlace al sitio en Ajustes, y la barra inferior ya no tapa la última fila de vídeos.
```

## 3. GitHub release body

```
VisualTalk 3.6.0

Meetings grew three things people asked for, and the app stopped being dark-only.

**Shared whiteboard.** A Board button opens a canvas over the meeting: draw with
four pen colours, clear it for everyone, close it when you are done. Strokes are
data-channel messages (no backend, nothing stored), a late joiner is sent the
board, and the board is empty again when the meeting ends.

**Webinar mode.** Scheduling now asks who takes part. A webinar attendee sees and
hears the meeting but their token cannot publish — raise a hand, and Let them
speak grants the microphone (server-side, then the invitation).

**Waiting room.** Guests wait on a waiting-to-be-let-in screen, receive nothing
and are invisible to the room until you admit them from People.

**Light and dark.** The app follows your device's appearance; no in-app switch.

Also: Android's launcher icon is VisualTalk's own again, the bottom bar no longer
covers the last row of tiles, being admitted from the waiting room no longer
shows a spurious "same identity" banner, and Settings → About now links to the
website.

Checksums: see SHA256SUMS.txt / the downloads page.
```

## 4. Upload steps (owner)

1. **Build both artifacts** — `pnpm android:build:aab </dev/null` and
   `pnpm ios:build:store </dev/null`, foreground or nannied (a backgrounded
   `tauri android build` leaves the Gradle wrapper stopped — playbook §6.5).
   Expect `VisualTalk-3.6.0-3060000-universal-signed.aab` and
   `VisualTalk-3.6.0-com.katebg.visualtalk.ipa`; record SHA-256 + size here and
   copy both to `~/Backups/`. `gen/android/keystore.properties` must be present
   (restore from `~/Keys/visualtalk-play/` if a regeneration dropped it).
2. **Play** — Closed testing (Alpha), upload the AAB, paste §1 en-US + fr-FR,
   100 % rollout. `3060000` becomes **consumed**. Production stays untouched
   until the 2026-12-23 access application is approved; if Console ever shows
   Production Active, the same AAB promotes.
3. **iOS** — Transporter → Deliver the IPA, attach the build to the 3.6.0 ASC
   record, paste §2 en-US, submit. (No ASC API key on this machine, so
   `altool` cannot be scripted.)
4. **Desktop** — push tag `v3.6.0` (signed), let `release.yml` draft, then
   `gh release edit v3.6.0 --draft=false --notes-file <§3 body>`.

## 5. Site copy triggers (after the release is LIVE, not before)

- `site/how-to/index.html` + `site/how-to/fr/index.html`: **prose and JSON-LD
  step 1** → 3.6.0 + release date; `site/llms.txt` §iOS version line.
- `python3 scripts/package-server-stack.py --out-dir site/downloads` →
  `visualtalk-server-3.6.0.zip`, delete the 3.5.0 zip, update the how-to links
  (`../downloads/…` EN, `../../downloads/…` FR), then
  `python3 scripts/build-downloads-page.py --tag v3.6.0`, then `pnpm cf:site` —
  and fetch the **live** pages afterwards (the 2026-12-11 lesson).
- `export-compliance-pro.md` §5 block (EN + FR) only if the release adds a
  version row — no crypto change this time, ANSSI 34842510 unaffected.

## 6. Sequencing gate (Apple organisation migration)

Still: **do not start the migration while a version is in review.** With 3.6.0
submitted, the §4c go-ahead (`docs/apple-org-migration.md`) waits for the
release — the membership is partially deactivated during the window. Play is
untouched: closed testing only, public listing 404, production access in review
since 2026-12-23.

