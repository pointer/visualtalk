# VisualTalk 3.4.3 — per-channel release notes

Status: **LIVE on the App Store** — released **2026-12-24T22:19:21Z** (storefront
lookup 2026-12-27: `version 3.4.3`, seller AHMED KATEB GHEMARI; the 2026-12-24
header below recorded it as "in review" — the approval arrived that evening).
Play: closed testing (Alpha) only — the public listing is still HTTP 404 and
production is gated on the 2026-12-23 access application, still in review.

## 0. Artifacts

| Store | File | Size | SHA-256 |
| --- | --- | --- | --- |
| Play | `product-release/play/VisualTalk-3.4.3-3040300-universal-signed.aab` | 42,225,125 B | `ca383e5e50ed687c3861d9573dd61c35da1ffd25301f9f3b3ed29212578c44fe` |
| App Store | `product-release/ios/VisualTalk-3.4.3-com.katebg.visualtalk.ipa` | 7,833,497 B | `9c125b7f3e82847849821eb58e52b3d00e057351691f5336c338caec63828d76` |

Both are also copied to `~/Backups/`.

Verification actually run:

- **AAB** — `bundletool validate` OK; `bundletool dump manifest` →
  `com.katebg.visualtalk`, **versionCode 3040300**, **versionName 3.4.3**,
  minSdk 26 / targetSdk 37; ABIs arm64-v8a, armeabi-v7a, x86, x86_64;
  `jarsigner -verify` → **"jar verified."**; `setup-pro.py --check` confirms the
  **Community stub** is what got built (no Pro crypto in the free listing).
- **IPA** — `CFBundleShortVersionString` **3.4.3**, `CFBundleVersion` **3.4.3**,
  `com.katebg.visualtalk` (CE, not the Pro bundle), `get-task-allow=false`,
  Team `DYH963CSCN`, `ITSAppUsesNonExemptEncryption=false`, MinimumOSVersion 15.0.
- Version numbers verified in step before building: `package.json`,
  `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `Cargo.lock`,
  Android `versionCode` patch → 3040300, iOS `project.yml`/`Info.plist` → 3.4.3.

Known nuisance hit during the Play build: the `tauri android build` wrapper never
printed a completion line even though the bundle was fully written (the Gradle
daemon stayed alive). The artifact was therefore validated independently rather
than trusting the log — validate that way on every future build too.

What is in this release: **one product change**, `2a70d13` *QR handoff for
invitations (ADR 0019)*. Every other commit between `a6c6b42` (the 3.4.2 bump)
and `HEAD` is documentation, so there is nothing else to advertise and nothing
to apologise for.

## 0.1 Submission state (2026-12-24)

Owner-reported uploads, then checked **from outside** rather than from a Console
row — the rule that caught the two stale-version mistakes on 2026-12-11 and
2026-12-17:

| Check | Reading at 2026-12-24 | Means |
| --- | --- | --- |
| `itunes.apple.com/lookup?bundleId=com.katebg.visualtalk` (fr, de, us) | `version` **3.4.2**, `currentVersionReleaseDate` **2026-12-24T05:38:20Z**, seller AHMED KATEB GHEMARI | 3.4.3 is **in review**; the IPA was accepted |
| `play.google.com/store/apps/details?id=com.katebg.visualtalk` | **HTTP 404** | still no production release — the AAB went to **closed testing**, as intended |

So `3040300` is **consumed** (a rebuilt AAB would need `3040400`), and a
promotion from the closed track to production would reuse this artifact.

Not captured: the App Store Connect submission ID for 3.4.3. Ask the owner for it
if a support thread needs to quote it.

**Do not swap the public copy yet.** — *superseded 2026-12-27: 3.4.3 was released
on 2026-12-24T22:19:21Z, so `site/how-to/` (EN+FR, prose **and** JSON-LD step 1)
and `site/llms.txt` were moved from 3.4.2 to **3.4.3 / 2026-12-24** that day (§5).*

## 0.2 GitHub release — the desktop channel (draft, 8 assets)

Tag `v3.4.3` → `6a047e1`; the `Release` workflow is configured with
`releaseDraft: true`, so **Draft is by design** and nothing is public until
someone clicks Publish.

| Asset | Note |
| --- | --- |
| `visualtalk_3.4.3_x64.dmg`, `..._x64.app.tar.gz` | CI (macOS Intel leg) |
| `..._x64-setup.exe`, `..._x64_en-US.msi` | CI (Windows) |
| `..._amd64.AppImage`, `..._amd64.deb`, `visualtalk-3.4.3-1.x86_64.rpm` | CI (Ubuntu) |
| `visualtalk_3.4.3_aarch64.dmg` | **built locally, not by CI** — see below |

**The arm64 macOS leg was cancelled while queued** in run `51604916989`: the job
record shows `runner_id 0`, zero steps and 15 minutes of waiting, while the
x86_64 leg on the same `macos-latest` label finished green. GitHub refuses to
re-run a *cancelled* job (`gh run rerun --job` → "cannot be rerun"); only run-level
`--failed` is accepted. So the dmg was rebuilt from the same tree
(`git diff v3.4.3 HEAD` = `docs/` only), verified `adhoc` /
`TeamIdentifier=not set` (the posture CI produces — nothing is notarized), and
uploaded with `gh release upload`. SHA-256
`22f0891bee6da84f40b90a331458ec187c53918bc7e0774993672a52a0532db7`.

Two honest consequences: the run itself reads **failure** (the only non-green job
is the reaped one — everything else, including license-audit, ios and android, is
green), and the 9th asset of a normal release, `aarch64.app.tar.gz`, is **absent**.
That file is an updater artifact: Tauri emits it only with
`bundle.createUpdaterArtifacts` (a signing key alone is not enough), and this app
ships no updater plugin (`plugins` = `deep-link`, `window`), so nothing consumes it.

Publishing is a human step, then the downloads page follows the release:

1. ~~Review the draft, confirm the 8 assets, click **Publish**~~ — **done
   2026-12-24T15:01:37Z**; `App v3.4.3` is now the repository's **Latest**
   release and v3.4.1 lost the badge.
2. ~~`python3 scripts/build-downloads-page.py --tag v3.4.3`~~ — **done**; it
   wrote `site/downloads/index.html` + `SHA256SUMS.txt`. The
   **"macOS (Apple Silicon)"** row matches `*.dmg` containing `aarch64`, so the
   locally built dmg is load-bearing for that page — and the SHA-256 it computed
   *by downloading the asset*
   (`22f0891bee6da84f40b90a331458ec187c53918bc7e0774993672a52a0532db7`) matches
   the local build byte for byte, which is the strongest check available that the
   upload is intact.
3. ~~`pnpm cf:site`, then fetch the live page~~ — **done**; 5 files uploaded.
   Verified live with a cache-buster: `/downloads/` returns HTTP 200 with 34
   references to 3.4.3 and two links to `visualtalk_3.4.3_aarch64.dmg`, while
   `/how-to/` still reads 3.4.2 — **intentionally**, because that copy tracks the
   App Store release and 3.4.3 is still in review there.

Remaining after the App Store releases 3.4.3: the `/how-to/` EN+FR (prose *and*
JSON-LD) and `/llms.txt` swap plus a redeploy (§5).
That matters for the copy: there is nothing else to advertise, and nothing to
apologise for.

The feature, in one line: an invitation can arrive as a **QR code** — inline in
the email and attached as `visualtalk-invite-qr.png` — so a guest on a phone can
join without selecting a 400-character link by hand. Measured on 2026-12-24:
iOS Mail offers "Open "visualtalk" link" straight from the long-press menu on
the image, Android decodes it with Lens.

---

## 1. Google Play — "What's new" (limit 500 characters per language)

**en-US** (279 characters):

```
Invitations can arrive as a QR code. Open the invitation on your phone and tap
the link your phone offers, or scan the attached code with another device — no
more selecting a long link by hand. Codes shown in the app expire after one
hour; a copied link keeps its usual 24 hours.
```

**fr-FR** (306 characters):

```
Les invitations peuvent arriver sous forme de QR code. Ouvrez l'invitation sur
votre téléphone et touchez le lien proposé, ou scannez le code joint avec un
autre appareil — plus besoin de sélectionner un long lien. Les codes affichés
dans l'app expirent après une heure ; un lien copié garde ses 24 heures.
```

---

## 2. App Store — "What's New"

**en** (475 characters):

```
Invitations can now arrive as a QR code.

Open the invitation on your phone, long-press the code and tap the link your
phone offers — or scan the attached code with another device. On iOS you can
also save the image to Photos and tap the QR button there.

Codes shown in VisualTalk expire one hour after they are created, so a saved or
forwarded picture of a code stops working quickly. A copied invitation link
keeps its usual 24 hours.

Nothing else changed in this update.
```

**fr** (557 characters):

```
Les invitations peuvent désormais arriver sous forme de QR code.

Ouvrez l'invitation sur votre téléphone, appuyez longuement sur le code et
touchez le lien proposé — ou scannez le code joint avec un autre appareil. Sur
iOS, vous pouvez aussi enregistrer l'image dans Photos et toucher le bouton QR.

Les codes affichés dans VisualTalk expirent une heure après leur création : une
photo ou une capture d'écran du code cesse donc vite de fonctionner. Un lien
d'invitation copié garde ses 24 heures habituelles.

Aucun autre changement dans cette mise à jour.
```

**es** (524 characters):

```
Las invitaciones ya pueden llegar como código QR.

Abra la invitación en el teléfono, mantenga pulsado el código y toque el enlace
que le ofrezca el sistema, o escanee el código adjunto con otro dispositivo. En
iOS también puede guardar la imagen en Fotos y tocar el botón QR.

Los códigos que muestra VisualTalk caducan una hora después de crearse, así que
una foto o captura del código deja de funcionar pronto. Un enlace de invitación
copiado conserva sus 24 horas habituales.

No hay otros cambios en esta actualización.
```

---

## 3. GitHub release body

```
Invitations can now arrive as a QR code.

Every invitation email now carries the same invite link three ways: as an
inline QR image, as a `visualtalk-invite-qr.png` attachment, and as the plain
text link. A guest reading the invitation on a phone can long-press the image
and join directly, instead of selecting a 400-character token by hand. On
Android, Lens decodes the same image; on iOS, Mail offers the link straight from
its long-press menu.

- The code shown in the app is minted on demand and expires after **one hour**,
  because a QR code is a picture: easy to screenshot, keep and forward.
- A copied or emailed invitation link keeps its usual 24-hour (or
  meeting-based) expiry.
- SMS invitations are unchanged.
- No new link format: the code encodes the ordinary invite link, so any guest
  client can still join by pasting text.

Technical: the image is rendered in Rust (`src-tauri/src/qr.rs`, `qrcode` +
`png`, error correction M, rendered quiet zone) and reaches the webview as a
data URI, so the frontend gains no QR dependency. No cryptographic change: the
signing path, algorithms and key material are untouched.
```

---

## 4. Upload steps

**Google Play** (production access is still *in review* from 2026-12-23 — do not
touch the production track):

1. Play Console → **Testing → Closed testing (Alpha) → Create new release**.
2. Upload `VisualTalk-3.4.3-3040300-universal-signed.aab`.
3. Paste *What's new* for **en-US** (279 chars) and **fr-FR** (306 chars) from §1.
4. Roll out to **100 %** of the closed track. `3040300` is then consumed; a
   rebuild would need `3040400`.

**App Store** (no ASC API key on this machine, so `altool` cannot be scripted):

1. **Transporter** → open the IPA from §0 → **Deliver**.
2. Wait for processing, then App Store Connect → the **3.4.3** version record →
   attach the build → paste *What's New* for **en** (475 chars) from §2.
   The listing is still EN-only, so the `fr` (557) and `es` (524) texts only
   surface once the listing is localised — keep them in this file either way.
3. Submit for review.

## 5. Site copy triggers (after the release actually happens)

The public site asserts store state in two places, and both are checked live:

- **iOS release** → `site/how-to/index.html` and `site/how-to/fr/index.html`
  (visible prose **and** JSON-LD step 1) plus `site/llms.txt` currently say
  **3.4.2 / 2026-12-24**; update to 3.4.3 and its release date.
- **Play production release** (not this one — closed testing only) → the
  "Android is in closed testing on Google Play and is not public yet" claim in
  those same pages and `llms.txt`.

Both end with `pnpm cf:site`, and then fetching the **live** page — a claim lives
twice on one page in this repo (visible prose + JSON-LD); grep the whole site.

## 6. Sequencing gate — the Apple organisation migration

Uploading 3.4.3 **re-arms** the rule recorded on 2026-12-17/21: do **not** start
the individual→Miradata membership migration while a version is in review, because
the membership is partially deactivated during the window and a rejection needing
a new build would have nowhere to go. Sequence stays: submit → **release** →
migrate in a quiet week. `docs/apple-org-migration.md` §4c is the go-ahead
message; it also expects the EU27 to go dark again while the **company** DSA
declaration is reviewed.

