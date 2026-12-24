# Release notes — 3.4.0

Authoritative, per-channel copy for the 3.4.0 release. One source of truth:
paste from here, never from a chat message or a stale section.

Context (2026-12-09):

- **Desktop (CE)** — `v3.4.0` is tagged (2026-12-07). The GitHub release the
  workflow creates is a **draft with an empty body** (`release.yml` passes no
  `releaseBody`), so §4 is the text to paste into it.
- **Play (CE)** — 3.4.0 / `3040000` is **not** a production release: the
  production-access application was denied on 2026-12-09, so this AAB is spent
  as the **closed-testing update** (`play-store-submission.md` §7). Testers are
  upgrading from `3034300` / 3.3.43, which means **organizer tools have never
  reached Play** — they shipped in 3.3.44, a tag that was never uploaded there.
  Hence the ordering of the copy in §1.
- **App Store (CE)** — **3.4.0 is LIVE since 2026-12-12.** Build uploaded and
  submitted for review 2026-12-11 (ASC submission
  `8e0cf5d0-fbf4-4798-9d88-efe8d5d5f8ae`), approved and released the next day;
  verified from outside the Console via the public storefront lookup (`version`
  **3.4.0**, `currentVersionReleaseDate` **2026-12-12T03:43:23Z**, in FR, DE and
  US). §3 is what the App Store page shows. Play is unchanged: 3.4.0 /
  `3040000` is still the closed-test update (production access denied
  2026-12-09).
- ~~`v3.5.0-rc1`~~ was a release-pipeline test tag (`package.json` still said 3.4.0).
  It is **not** a version and gets no notes. The tag and its empty **draft**
  release were deleted on 2026-12-24, so the number stops showing up in
  `git tag`, in `git ls-remote`, and in the GitHub releases list.

## 0. Channel rules

| Channel | Surface | Limit | Edition | Languages | Source of truth |
| --- | --- | --- | --- | --- | --- |
| Play — closed track | Release → *What's new* | 500 chars per language | CE only | en-US, fr-FR | §1 |
| Play — production | Release → *What's new* | 500 chars per language | CE only | en-US, fr-FR | §2 (empty until 3.4.1 exists) |
| App Store | Version → *What's New* | 4000 chars per language | CE only | en-US, fr-FR, es-ES | §3 |
| GitHub | Release body | none | CE (the only download) | en | §4 |

Rules that have already been broken once:

1. **No Pro features in CE text.** RTMP streaming and per-peer safety numbers
   ship only in the Pro build; the Play and App Store listings here are CE.
   Pro-only items may appear in §4 only inside the "Pro edition" line.
2. **No invented feedback.** The Play denial asks for evidence of "gathering and
   acting on user feedback". Do not write "you asked, we shipped" unless a
   tester actually reported it — Google reads the release history, and a claim
   that does not survive a follow-up question is worse than neutral wording.
   The neutral openers below are deliberate; §5 is where real reports get
   attributed.
3. **UI names come from `src/locales/`.** Every quoted label (People,
   Participants, Mute all, Let them speak, Remove/Exclure, Settings → Contacts)
   is the shipped string; do not paraphrase them in-store.

## 1. Play — closed testing (Alpha), 3.4.0 / `3040000`

Paste one line per listing. Testers come from 3.3.43, so organizer tools lead.

**en-US** — 485 chars (verified)

```
New: organizer tools. Open People to mute everyone (Mute all), give the floor to a raised hand (Let them speak — the mic turns on only if that person accepts), or remove someone; their invite stops working. Raised hands now show in the order raised. Also new: a local address book in Settings → Contacts with CSV/vCard import, so you can invite people by ticking names. Contacts never leave your device. Fixed: joining opens a single window; sharing VisualTalk's own window is refused.
```

**fr-FR** — 493 chars (verified)

```
Nouveau : outils de l'organisateur. Dans Participants : Tout couper, Donner la parole (le micro ne s'active que si la personne accepte) ou Exclure quelqu'un — son invitation cesse de fonctionner. Les mains levées s'affichent dans l'ordre. Aussi : un carnet d'adresses local (Paramètres → Contacts) avec import CSV/vCard, pour inviter en cochant des noms. Les contacts ne quittent jamais votre appareil. Corrigé : rejoindre n'ouvre qu'une fenêtre ; partager la fenêtre de VisualTalk est refusé.
```

Swap-in opener once a tester actually reports something (keeps the 500-char
limit by replacing the first sentence):

- en: `Thanks for testing — this update answers what you reported: …`
- fr: `Merci pour vos retours — cette version corrige ce que vous avez signalé : …`

## 2. Play — production (3.4.1 / `3040100`) — intentionally empty

Do not reuse §1. Production text must describe the delta from the last closed
build the testers saw, and must reference the completed feedback round. Fill in
after the AAB exists and the 14-day engaged-testing window closes
(`play-store-submission.md` §7, 2026-12-09 entry).

## 3. App Store — the 3.4.0 submission (CE), LIVE since 2026-12-12

**Shipped: released 2026-12-12** (submitted 2026-12-11, approved and released the
next day). Users coming from 3.3.33 — the build that had been on sale since
2026-11-23 — get this copy as the delta, which is why organizer tools lead it:
they reached iOS for the first time here. App Store allows 4000
characters, so this version is fuller than the Play copy — it still must not
mention Pro-only features.

**Build 2026-12-11 (ready to upload):** `pnpm ios:build:store` →
`src-tauri/gen/apple/build/arm64/visualtalk.ipa` (7,731,203 bytes, SHA-256
`2759e2bfda7bdc5e2e6a126364e44fd6ff5c6f77b803099e569d4202d71444cf`),
`com.katebg.visualtalk`, **3.4.0 / 3.4.0**, `Apple Distribution: AHMED KATEB
GHEMARI (DYH963CSCN)`, profile `iOS Team Store Provisioning Profile`,
`get-task-allow=false`. ⚠️ It only says 3.4.0 because
`scripts/fix-ios-project.py` was extended to sync the version — the generated
project still said 3.3.44 when this session started (the 2026-12-07 archive did
too). Always read the version back out of the IPA before uploading.

**Submitted for review 2026-12-11, released 2026-12-12** — ASC submission ID
`8e0cf5d0-fbf4-4798-9d88-efe8d5d5f8ae`. The build
is attached to the **3.4.0** version record and *What's New* is the en-US block
below (the listing is EN-only, so fr-FR / es-ES only surface once the listing is
localised). **Done 2026-12-17:** the public `/how-to/` pages (EN + FR) and
`/llms.txt` now carry the 3.4.0 wording instead of "store carries 3.3.33 /
organizer tools arrive with the next iOS update" — committed to the repo,
**`pnpm cf:site` still owed** to publish it.

**en-US**

```
ORGANIZER TOOLS — During a meeting, open People to see everyone at once. Mute all, give the floor to a raised hand (their microphone turns on only if they accept), or remove someone: the invite they used stops working for that meeting, so they can only come back with a new one from you.

RAISED HANDS — A raised hand shows on the person's tile and waits in an ordered queue, and people who join later see the hands already up.

SAVED CONTACTS — A local address book in Settings → Contacts: add, edit and delete people, import a CSV (Gmail or Outlook export) or vCard files, then invite them by ticking names in the Schedule dialog. Typing or pasting an address still works. Contacts never leave your device.

FIXES — Joining a meeting opens a single window; sharing VisualTalk's own window is refused; presenting is no longer offered on phones.

VisualTalk connects to the LiveKit server you choose. No accounts, no analytics, no telemetry.
```

**fr-FR**

```
OUTILS DE L'ORGANISATEUR — Pendant une réunion, ouvrez Participants pour voir tout le monde d'un coup d'œil. Tout couper, Donner la parole à une main levée (son micro ne s'active que si la personne accepte) ou Exclure quelqu'un : l'invitation utilisée cesse alors de fonctionner pour cette réunion, et la personne ne peut revenir qu'avec une nouvelle invitation de votre part.

MAINS LEVÉES — Une main levée s'affiche sur la vignette et attend son tour dans une file ordonnée ; les personnes qui arrivent plus tard voient les mains déjà levées.

CARNET D'ADRESSES LOCAL — Dans Paramètres → Contacts : ajoutez, modifiez et supprimez des contacts, importez un CSV (export Gmail ou Outlook) ou des fichiers vCard, puis invitez-les en cochant leur nom dans Planifier. La saisie ou le collage d'adresses reste possible. Les contacts ne quittent jamais votre appareil.

CORRECTIONS — Rejoindre une réunion n'ouvre plus qu'une fenêtre ; le partage de la fenêtre de VisualTalk est refusé ; la présentation n'est plus proposée sur téléphone.

VisualTalk se connecte au serveur LiveKit que vous choisissez. Aucun compte, aucune analyse d'usage, aucune télémétrie.
```

**es-ES**

```
HERRAMIENTAS DEL ORGANIZADOR — Durante una reunión, abre Participantes para ver a todos a la vez. Silenciar a todos, dar la palabra a una mano levantada (su micrófono solo se activa si acepta) o excluir a alguien: la invitación que usó deja de funcionar para esa reunión y solo puede volver con una nueva invitación tuya.

MANOS LEVANTADAS — La mano levantada aparece en la miniatura y espera en una cola ordenada; quienes llegan más tarde ven las manos ya levantadas.

CONTACTOS LOCALES — Una agenda local en Ajustes → Contactos: añade, edita y elimina contactos, importa un CSV (exportación de Gmail o Outlook) o archivos vCard y luego invítalos marcando sus nombres en Programar. Escribir o pegar una dirección sigue funcionando. Los contactos nunca salen de tu dispositivo.

CORRECCIONES — Unirse a una reunión abre una sola ventana; compartir la ventana de VisualTalk se rechaza; presentar ya no se ofrece en teléfonos.

VisualTalk se conecta al servidor LiveKit que elijas. Sin cuentas, sin analítica, sin telemetría.
```

## 4. GitHub release body — `v3.4.0` (CE desktop)

The workflow creates the release as a **draft with an empty body**
(`release.yml` passes no `releaseBody`); paste this Markdown into it, then
publish.

```markdown
VisualTalk 3.4.0 — Community Edition

### Saved contacts

A local address book in Settings → Contacts: add, edit and delete people,
import a CSV (Gmail/Outlook export) or vCard files, and invite people by ticking
names in the Schedule dialog. Typing or pasting an address still works, and
anything unsaved can be promoted to a contact in one click. Contacts never leave
the device — they live in the app's own settings file.

### Fixed

- Joining a meeting opens a single window.
- Sharing the meeting's own window is refused instead of producing a black or
  recursive share; CSS layering restored.
- Presenting is limited to desktop platforms, where it works.
- The E2EE panel no longer hangs on webviews with no WebRTC support (Pro build).

### Changed

- Support contact is `support@visualtalk.app`.
- `@tauri-apps/cli` bumped to ^2.13.0; the downloads-page generator no longer
  needs a GitHub login.

### Pro edition (separate build)

- Organizer-only RTMP streaming: a Stream button with a destination dialog, a
  "being streamed" notice for everyone including late joiners, and a banner that
  distinguishes recorded, streamed, or both.
- Per-peer safety numbers, plus precise labelling of what E2EE covers (chat and
  files) and what it does not (room control messages).

Downloads: https://visualtalk.app/downloads/
Full change list: `CHANGELOG.md` in the repository.
Support: `support@visualtalk.app`
```

## 5. Feedback → change map (Play re-application evidence)

Google's denial named two things: no engaged testers, and no visible
feedback-driven update. This table answers the second — fill the middle column
from your own testing notes, and keep it truthful: an unverified "a tester asked
for this" is worse than silence when the reviewer checks.

Rows come from the gitignored `feedback-log.csv` (`docs/play-tester-feedback-kit.md`
§5), which also carries the build and the `shipped_in` versionCode. Quote only
answers where form field 7 (permission to quote, without a name) was granted.

| # | What a tester reported (verbatim, with date) | What shipped in 3.4.0 | Where the change is |
| --- | --- | --- | --- |
| 1 | _fill from notes_ | Organizer tools: People panel, Mute all, Let them speak, Remove | Meeting → People |
| 2 | _fill from notes_ | Raised hand shows on the tile and in an ordered queue; late joiners see current hands | Toolbar ✋ / presenting pill chip |
| 3 | _fill from notes_ | Saved contacts: local address book, CSV/vCard import, invite by contact | Settings → Contacts, Schedule |
| 4 | _fill from notes_ | Joining opens one window; own-window sharing refused; presenting limited to desktop | Join flow / toolbar Share |

Rule of thumb: four to eight lines of real reports read as a working loop; a
table full of blanks reads as no testing at all, which is the finding we are
rebutting.

## 6. Verification

- Character counts were measured on the pasted strings, not estimated: Play
  **en-US 485**, **fr-FR 493** — under the 500 limit, spaces and punctuation
  included (Play counts characters, not words).
- Re-measure after any edit (six blocks: two Play, three App Store, one GitHub):

  ````
  python3 -c 'import re;d=open("docs/release-notes-3.4.0.md",encoding="utf-8").read();bl=re.findall(r"```[a-z]*\n(.+?)\n```",d,re.S);[print(i+1,len(b.strip())) for i,b in enumerate(bl)]'
  ````

  Measured on 2026-12-09: `485, 493, 941, 1153, 1023, 1411`.
- UI labels come from `src/locales/*.json`: `toolbar.people`, `host.title`,
  `host.muteAll`, `host.letThemSpeak`, `host.remove`, `settings.contacts.tab`.
  French Settings is **Paramètres** (not "Réglages"), Spanish is **Ajustes**;
  French schedule button is **Planifier**, Spanish **Programar**.
- No Pro-only wording (RTMP streaming, safety numbers) appears in §1–§3; §4
  mentions them only under *Pro edition (separate build)*.
- Feature facts traced to `CHANGELOG.md` and the tags: organizer tools ship in
  **v3.3.44** (2026-11-30), so they are not new to anyone already running a
  3.3.44 desktop build — but they are new to **Play** testers, because 3.3.44
  was never uploaded there (`play-store-submission.md` §1). That is why they
  lead §1 and are absent from §4's headline.