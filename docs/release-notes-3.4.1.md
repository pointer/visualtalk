# Release notes — 3.4.1

Authoritative, per-channel copy for 3.4.1. Paste from here, never from a chat
message or a stale section.

**Status 2026-12-22 21:30Z** — iOS 3.4.1 **LIVE on the App Store** (approved
2026-12-22, automatic release fired immediately; verified from outside the
Console — storefront lookup `version` **3.4.1**, `currentVersionReleaseDate`
**2026-12-22T21:30:08Z** in FR, DE and US). ASC submission
`aaa91767-d85a-42f5-8d44-0ca087883ff7`. Site copy (`/how-to/` prose + JSON-LD,
`/llms.txt`) swapped to 3.4.1 and deployed.

Android 3.4.1 is **available on Play** too: closed testing (**alpha**) track,
release **3040100**, **100 % rollout**, 178 countries / regions (Phones and
tablets, Chrome OS, Android XR), last updated 2026-12-22 18:42. Testers get it as
an ordinary Play update — the track's opt-in link is unchanged, no new link to
send. Nothing is on the production track (access still denied 2026-12-09); the
engaged-testing window for the re-application is what runs next.

## 0. What is in this build, and why 3.4.1

Three user-visible changes since 3.4.0:

1. **Chat, file transfer and E2EE key exchange reach the other side again.**
   A regression in commit `be09153` (2026-12-08) dropped the data-channel
   listener while keeping its teardown, so every build cut from this tree
   between 2026-12-08 and the fix — **including the iOS 3.4.0 that is live on
   the App Store and the Android 3.4.0 closed-test build** — sent chat fine and
   received nothing. Each participant only ever saw their own messages. This is
   the release driver; it is a defect in shipped builds, not a new feature.
2. **Contacts management** (Settings → Contacts and the Schedule picker):
   filter box, "Select all" with an indeterminate state, "Delete selected (n)",
   "Delete all contacts", and **Export to CSV** — the same `name,email,phone`
   layout the importer reads, so the local address book finally has a backup.
   Both destructive actions sit behind a confirmation; the filter never deletes
   anything by itself.
3. **Invitation email credentials.** A pasted Gmail App Password is no longer
   sent with its grouping spaces (the usual `535 5.7.8` cause), a credential
   rejection now says what to fix, a batch stops after the first sign-in
   failure instead of replaying it per guest, and the settings form can no
   longer delete a saved password while discarding a newly typed one.

Internal only (no store copy needed): the Android toolchain guards
(`pnpm android:device`, `pnpm android:gradle`) and the `rootDirRel` patch that
made Android builds spawn `pnpm tauri` from the repo root.

Version: **3.4.1** — `3040100` on Play (`major*1e6 + minor*1e4 + patch*1e2`),
`CFBundleShortVersionString`/`CFBundleVersion` `3.4.1` on iOS.

## 1. Play — closed testing (Alpha), 3.4.1 / `3040100`

500-character limit per language. Testers may still be on 3.3.43 or 3.4.0, so
the copy names the organizer tools too (they have not necessarily reached Play)
alongside the 3.4.1 fixes.

**en-US** — 392 chars (verified)

```
Chat and file transfers between devices are fixed: what one participant sends now arrives for everyone (earlier builds only showed your own messages). Contacts gain a filter, select all, delete selected or all, and a CSV export you can re-import. Invitations: Gmail/Outlook sign-in fixed, with app-password guidance. Organizer tools (Mute all, Let them speak, Remove) arrive with this update.
```

**fr-FR** — 463 chars (verified)

```
Chat et transferts de fichiers entre appareils corrigés : ce qu'envoie un participant arrive à tous (les versions précédentes n'affichaient que vos propres messages). Contacts : filtre, tout sélectionner, supprimer la sélection ou tout, et un export CSV réimportable. Invitations : connexion Gmail/Outlook corrigée, avec l'aide sur les mots de passe d'application. Les outils de l'organisateur (Tout couper, Donner la parole, Exclure) arrivent avec cette version.
```

## 2. App Store — the 3.4.1 submission (CE)

App Store allows 4000 characters. Must not mention Pro-only features (E2EE,
streaming, AI). Users upgrade from 3.4.0, which has the broken chat — say so
plainly, they noticed.

**en-US**

```
Chat works again. Messages, files and images you send now reach the other participants — 3.4.0 only showed your own messages on your device. The rest of what you send (files, screen-share notices, raised hands) travels the same path.

Contacts are easier to manage: filter a long list, select all, delete one, several or all of them (with a confirmation), and export your address book to a CSV file you can re-import on another device. Nothing leaves your device unless you send it.

Invitations sent by email are more reliable: Gmail and Google Workspace need an App Password rather than your account password, and the app now accepts one pasted with the spaces Google shows, explains what to change when a server refuses the sign-in, and stops after the first rejected sign-in instead of retrying for every guest.

Fixed: the settings screen could delete a saved mail password while discarding a newly typed one.
```

**fr-FR**

```
Le chat refonctionne. Les messages, fichiers et images que vous envoyez arrivent enfin aux autres participants — la 3.4.0 n'affichait que vos propres messages sur votre appareil. Le reste de ce que vous envoyez (fichiers, avis de partage d'écran, mains levées) suit le même chemin.

Les contacts sont plus faciles à gérer : filtrez une longue liste, sélectionnez tout, supprimez un contact, plusieurs ou tous (avec confirmation), et exportez votre carnet d'adresses en CSV, réimportable sur un autre appareil. Rien ne quitte votre appareil sans que vous l'envoyiez.

Les invitations par e-mail sont plus fiables : Gmail et Google Workspace exigent un mot de passe d'application, pas celui du compte ; l'app accepte désormais celui collé avec les espaces affichés par Google, explique quoi corriger quand le serveur refuse la connexion, et s'arrête après le premier refus au lieu de réessayer pour chaque invité.

Corrigé : l'écran des réglages pouvait supprimer un mot de passe enregistré tout en abandonnant celui que vous veniez de saisir.
```


**es-ES**

```
El chat vuelve a funcionar. Los mensajes, archivos e imágenes que envías llegan por fin a los demás participantes: la 3.4.0 solo mostraba tus propios mensajes en tu dispositivo. El resto de lo que envías (archivos, avisos de pantalla compartida, manos levantadas) viaja por el mismo canal.

Los contactos se gestionan mejor: filtra una lista larga, selecciona todos, elimina uno, varios o todos (con confirmación) y exporta tu agenda a un CSV que puedes volver a importar en otro dispositivo. Nada sale de tu dispositivo salvo lo que tú envías.

Las invitaciones por correo son más fiables: Gmail y Google Workspace exigen una contraseña de aplicación y no la de la cuenta; la app acepta ahora la que pegas con los espacios que muestra Google, explica qué corregir cuando el servidor rechaza el inicio de sesión y se detiene tras el primer rechazo en lugar de reintentarlo con cada invitado.

Corregido: la pantalla de ajustes podía borrar una contraseña guardada y descartar la que acababas de escribir.
```

## 3. Build verification

Filled in from the artifacts produced by `pnpm android:build:aab` and
`pnpm ios:build:store` (values below are read back out of the binaries — never
copied from the 3.4.0 section):

**Android — `product-release/play/VisualTalk-3.4.1-3040100-universal-signed.aab`**

- 41,806,996 bytes; SHA-256 `ed62d7226b12e384eb757c8814b4dacda737606792fa7a040ecb2199553432ef`
- `com.katebg.visualtalk`, **versionName 3.4.1**, **versionCode 3040100**
  (read from the merged manifest)
- 4 ABIs: `arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`
- `jarsigner -verify` → **jar verified** (upload key
  `3F:83:5B:92…` from `~/Keys/visualtalk-play/`)
- Built with the restored `gen/android/keystore.properties` — it had vanished
  with a project regeneration again, which would have produced an **unsigned**
  AAB (same trap as 2026-12-08).

**iOS — `src-tauri/gen/apple/build/arm64/visualtalk.ipa`**

- 7,722,151 bytes; SHA-256 `ae753cf6f9809de525c5789bb5c19dae86984756658e4738c90b5b8ba23d2dc0`
- `Payload/visualtalk.app` → `com.katebg.visualtalk` (CE), **3.4.1 / 3.4.1**
  (both `CFBundleShortVersionString` and `CFBundleVersion`, read from the
  packaged Info.plist)
- `ITSAppUsesNonExemptEncryption = false` (unchanged: exempt mass-market claim)
- `codesign`: **Apple Distribution: AHMED KATEB GHEMARI (DYH963CSCN)**,
  profile `iOS Team Store Provisioning Profile: com.katebg.visualtalk`,
  `get-task-allow = false` → a real App Store build, not a dev one
- `gen/apple` had to be regenerated (`pnpm ios:init`) because it is gitignored;
  `fix-ios-project.py` then synced the version, so the IPA is not stuck on the
  previous release the way 3.4.0 nearly was


## 4. Hand-off — what each store still needs

**iOS.** This machine has no App Store Connect API key (`~/.appstoreconnect`
absent, no `AC_PASSWORD`), so the upload cannot be scripted: open the IPA in
Transporter and click **Deliver**, then in App Store Connect create the 3.4.1
version record, attach the build once it finishes processing, paste the en-US
copy from §2 (the listing is EN-only — fr/es only surface after localisation),
and submit for review.

Status 2026-12-22: Transporter delivered the build, it was **attached to the
3.4.1 version record** (App Store tab → Build → `3.4.1 (3.4.1)`), submitted at
18:30 (ASC submission `aaa91767-d85a-42f5-8d44-0ca087883ff7`) and **approved and
released the same evening** — storefront lookup reads `version 3.4.1`,
`currentVersionReleaseDate 2026-12-22T21:30:08Z`. Quote that ID in any support
case (3.4.0 used `8e0cf5d0-fbf4-4798-9d88-efe8d5d5f8ae`).

A rejection next time needs a new build (`pnpm ios:build:store` → Transporter →
attach to the same record), not a new version.

**Play.** Production access remains **denied** (2026-12-09: 14 further days of
engaged closed testing before re-applying), so 3.4.1 goes to the **closed
testing (Alpha)** track: upload the AAB, paste §1 for en-US and fr-FR, roll out
to testers.

Do not describe this build as addressing the feedback round Play's
re-application waits for unless testers actually report these items — §1 is a
change log, not feedback evidence.

**After the iOS release goes live** (same as the 3.4.0 cycle): the public site
still advertises 3.4.0 on `/how-to/` (prose **and** JSON-LD — a claim exists
twice on that page) and `/llms.txt`; swap those to 3.4.1 and re-run
`pnpm cf:site`. Confirm the release from outside the Console with the
storefront lookup (`currentVersionReleaseDate` changes, `releaseDate` does not).


## 5. GitHub release body — `v3.4.1` (CE desktop)

`release.yml` creates the release as a **draft with an empty body** and builds
the desktop bundles from the tag; paste this Markdown, check the nine assets,
then publish. (Tagged `v3.4.1` — the first attempt used `3.4.1` without the `v`,
which matches none of the `v*` triggers and so built nothing.)

```markdown
VisualTalk 3.4.1 — Community Edition

### Fixed: chat now reaches the other side

Messages, files and images sent from one participant now arrive for everyone.
Since the 3.4.0 builds (2026-12-08 onward) each client only showed its own
messages: the data-channel listener was unregistered while its teardown stayed
behind, so chat, file transfer and end-to-end key exchange were never received.
Group video was unaffected. A message that fails to send now says so instead of
appearing in your own transcript only.

### Contacts: manage the list

Settings → Contacts (and the Schedule picker) gain a filter box, "Select all",
"Delete selected" and "Delete all contacts" — both behind a confirmation — and
**Export to CSV**, which writes the same `name,email,phone` file the importer
reads, so the local address book finally has a backup. Nothing leaves the
device.

### Fixed: invitation email credentials

- A Gmail App Password pasted with the spaces Google displays (`abcd efgh ijkl
  mnop`) is no longer rejected: the grouping is dropped when sending.
- A refused sign-in now names the fix (App Password for Gmail/Workspace, SMTP
  AUTH for Microsoft 365) instead of only the server's raw reply, and Settings →
  Invitations explains it next to the password field.
- A batch stops after the first rejected sign-in instead of retrying for every
  guest; unreached guests are reported as not sent.
- Ticking "Remove saved credential" no longer deletes the saved password while
  discarding a newly typed one, and a typed password always wins.

Artifacts are checksummed in `SHA256SUMS`. The workflow builds macOS (aarch64 +
Intel), Windows and Linux bundles and creates the release as a draft; see
`docs/desktop-release-runbook.md` for the current signing status and the
server-stack attachment step.
```

