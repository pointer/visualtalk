# VisualTalk 3.4.4 — per-channel release notes

Status: **SUBMITTED to both stores 2026-12-28 (owner-reported) — NOT live yet.**
Play: 3.4.4 (`3040400`) on closed testing (Alpha) only — the public listing is
still HTTP 404 and the production-access application (filed 2026-12-23) is
**in review**. App Store: 3.4.4 **in review** — the storefront still serves
**3.4.3** (`2026-12-24T22:19:21Z`). Desktop: `App v3.4.4` **published**
2026-12-28T11:17:22Z and the downloads page is live.

## 0. Artifacts

Built and validated **2026-12-28**, **NOT uploaded**:

| Store | File | Size | SHA-256 |
| --- | --- | --- | --- |
| Play | `product-release/play/VisualTalk-3.4.4-3040400-universal-signed.aab` | 42,235,753 B | `28529f342187853c7895900714dbed296876a4a182e7310d654209b9e5c524a8` |
| App Store | `product-release/ios/VisualTalk-3.4.4-com.katebg.visualtalk.ipa` | 7,858,561 B | `05fc5b41b76acf0287f6e5d6bdae5df3d89984a02c0d404d79f2611a14c7bb3b` |

Both copied to `~/Backups/` with the same hashes.

Verification actually run (2026-12-28):

- **AAB** — `bundletool validate` OK; `bundletool dump manifest` →
  `com.katebg.visualtalk`, **versionCode 3040400**, **versionName 3.4.4**,
  minSdk 26 / targetSdk 37; ABIs arm64-v8a, armeabi-v7a, x86 (the same set 3.4.3
  shipped — x86_64 is not in the bundle); `jarsigner -verify` →
  **"jar verified."** with the upload key `CN=VisualTalk Upload Key`
  (`3F:83:5B:92…:EF`); `setup-pro.py --check` confirms the **Community stub**.
- **IPA** — `CFBundleShortVersionString` / `CFBundleVersion` **3.4.4**,
  `com.katebg.visualtalk` (CE, not the Pro bundle), `get-task-allow=false`,
  `ITSAppUsesNonExemptEncryption=false`, MinimumOSVersion 15.0, Team
  `DYH963CSCN`, `Apple Distribution: AHMED KATEB GHEMARI (DYH963CSCN)`,
  profile `iOS Team Store Provisioning Profile: com.katebg.visualtalk`.

Build notes, 2026-12-28: `pnpm android:init` regenerated `gen/android` and pinned
3040400 — and `keystore.properties` was missing again (restored from
`~/Keys/visualtalk-play/`). The backgrounded `tauri android build` was
**suspended waiting for tty input** (`suspended (tty input)`) even under `nohup`;
by then the universal AAB was already written and `jarsigner` verified it — a
future build should run in the foreground or with `</dev/null` (the iOS build with
`</dev/null` finished cleanly). `tauri android build` still printed no completion
line, as before.

Already applied on 2026-12-27:

- `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json` → **3.4.4**;
  `src-tauri/Cargo.lock` refreshed with `cargo metadata --offline` (only the local
  package version line moved).
- Notices regenerated (`python3 scripts/generate-notices.py`): header only — no
  new package. `native-tls` is a **dev-dependency** (the `livekit_preflight`
  example) already resolved through reqwest's `hyper-tls`.
- iOS: `scripts/fix-ios-project.py` patched `project.yml` and re-ran xcodegen;
  `CFBundleShortVersionString` / `CFBundleVersion` = 3.4.4, `--check` exit 0.
- **Android not regenerated yet**: `src-tauri/gen/android` is absent in this
  working copy. At build time run `pnpm android:init` — it re-applies
  `fix-android-project.py`, which derives **versionCode 3040400** from
  `tauri.conf.json` (`3×1_000_000 + 4×10_000 + 4×100`) — and restore
  `gen/android/keystore.properties` from `~/Keys/visualtalk-play/` if the
  regeneration dropped it (it has twice before).
- No crypto change: the iOS plist key is App Transport Security, not
  encryption. ANSSI attestation 34842510 is unaffected and
  `ITSAppUsesNonExemptEncryption=false` stands.

## 0.1 Submission state (2026-12-27)

| Check | Reading at 2026-12-27 | Means |
| --- | --- | --- |
| `itunes.apple.com/lookup?bundleId=com.katebg.visualtalk&country=fr` | `version` **3.4.3**, `currentVersionReleaseDate` **2026-12-24T22:19:21Z**, seller AHMED KATEB GHEMARI | 3.4.3 **released** the evening it was submitted — the "in review" header in `docs/release-notes-3.4.3.md` is historical |
| `play.google.com/store/apps/details?id=com.katebg.visualtalk` | **HTTP 404** | no production release; 3.4.3 is on the closed track only |
| Play production access | filed 2026-12-23 21:42, **in review** | leave the production track alone until it answers |

`3040300` is consumed; the next upload must carry **3040400**.

## 0.2 GitHub release — the desktop channel (draft, 9 assets, 2026-12-28)

Tag `v3.4.4` → `cdf2efc`, run **52268186507**. `releaseDraft: true`, so the draft
is by design and nothing is public until **Publish** is clicked.

- First attempt: `license-audit`, `android`, `desktop (ubuntu)` and
  `desktop (windows)` green; **iOS and both macOS desktop legs were cancelled
  before starting** — *"The job was not acquired by Runner of type hosted even
  after multiple attempts"* / macOS capacity constraints. Infra, not a failure of
  the tree.
- `gh run rerun 52268186507 --failed` → all three acquired runners and
  succeeded. **All 7 jobs green.**
- Draft assets (9): `visualtalk_3.4.4_aarch64.dmg` 13,341,506 B,
  `visualtalk_3.4.4_x64.dmg` 13,938,501 B, `visualtalk_3.4.4_aarch64.app.tar.gz`
  13,300,113 B, `visualtalk_3.4.4_x64.app.tar.gz` 13,905,601 B,
  `visualtalk_3.4.4_x64-setup.exe` 9,197,338 B, `visualtalk_3.4.4_x64_en-US.msi`
  13,156,352 B, `visualtalk-3.4.4-1.x86_64.rpm` 16,818,895 B,
  `visualtalk_3.4.4_amd64.deb` 16,813,718 B, `visualtalk_3.4.4_amd64.AppImage`
  95,390,200 B.

Remaining human steps: **Publish** the draft →
`python3 scripts/build-downloads-page.py --tag v3.4.4` → **`pnpm cf:site`** (which
also ships the 3.4.3 site copy committed in `687a592`) → fetch the live pages.

**Done 2026-12-28 (owner):** the draft was published (`App v3.4.4` is **Latest**,
2026-12-28T11:17:22Z), the downloads page was regenerated (`a56e34a`, 9 assets,
`SHA256SUMS.txt` lists them — `visualtalk_3.4.4_aarch64.dmg`
`19a8ceb7…`) and `pnpm cf:site` ran: the live `/downloads/` shows 3.4.4, while
`/how-to/` and `llms.txt` correctly still say 3.4.3 — that copy tracks the App
Store.

## 0.3 Post-upload readings (2026-12-28, from outside)

| Check | Reading | Means |
| --- | --- | --- |
| `gh release list` | `App v3.4.4` — **Latest**, 2026-12-28T11:17:22Z, 9 assets | the desktop channel is live |
| `https://visualtalk.app/downloads/` | 35 references to 3.4.4 | the site flip for downloads is live |
| `https://visualtalk.app/how-to/`, `/llms.txt` | **3.4.3** | correct — those track the App Store, which still serves 3.4.3 |
| `itunes.apple.com/lookup?bundleId=com.katebg.visualtalk&country=fr` | `version` 3.4.3, `currentVersionReleaseDate` 2026-12-24T22:19:21Z | 3.4.4 is **in review / not released** yet |
| `play.google.com/store/apps/details?id=com.katebg.visualtalk` | **HTTP 404** | closed testing only, as intended |

The Play alpha upload and the App Store submission are **owner-reported**: neither
is visible from outside until the store changes (the App Store release will show
as `version 3.4.4` in the lookup; Play stays 404 until a production release).
When the App Store releases 3.4.4: swap `/how-to/` EN+FR (prose **and** JSON-LD
step 1) and `/llms.txt` to 3.4.4, redeploy, and confirm with the lookup.

## 1. Google Play — "What's new" (limit 500 characters per language)

**en-US** (273 characters):

```
Invitations now warn you when the server is only reachable on your local
network, so a link that cannot work for a guest outside your Wi-Fi is flagged
before you send it. Copying an invitation, scheduling one and showing its QR code
all say so. No other changes on Android.
```

**fr-FR** (292 characters):

```
Les invitations signalent désormais quand votre serveur n'est joignable que sur
votre réseau local : un tel lien ne fonctionnera pas pour un invité hors de votre
Wi-Fi, et l'avertissement s'affiche avant l'envoi — copie, planification et QR
code le disent. Aucun autre changement sur Android.
```

---

## 2. App Store — "What's New"

**en** (337 characters):

```
Invitations now warn you when your server is only reachable on your local
network — a link like that cannot work for a guest outside your Wi-Fi. Copying
an invitation, scheduling one and showing its QR code all say so.

iPhone and iPad can now join a self-hosted server at a private address (office
LAN or VPN), which iOS used to refuse.
```

**fr** (384 characters):

```
Les invitations signalent désormais quand votre serveur n'est joignable que sur
votre réseau local : un tel lien ne fonctionnera pas pour un invité hors de votre
Wi-Fi. La copie d'une invitation, sa planification et son QR code le disent.

L'iPhone et l'iPad peuvent désormais rejoindre un serveur auto-hébergé à une
adresse privée (réseau local ou VPN), ce qu'iOS refusait jusqu'ici.
```

**es** (361 characters):

```
Las invitaciones ahora avisan cuando su servidor solo es accesible en su red
local: un enlace así no funcionará para un invitado fuera de su Wi-Fi. Copiar una
invitación, programarla y mostrar su código QR lo indican.

El iPhone y el iPad ya pueden unirse a un servidor autoalojado en una dirección
privada (red local o VPN), algo que iOS rechazaba hasta ahora.
```

---

## 3. GitHub release body

```
Invitations now tell you when they cannot leave your network.

If Settings → LiveKit points at a server on a private address — loopback, 10/8,
172.16/12, 192.168/16, 169.254/16, IPv6 loopback/ULA/link-local, localhost or a
.local name — copying an invitation, scheduling one and showing its QR code all
say so, instead of producing a link that only works for guests on the same Wi-Fi.

iPhone and iPad can now reach a self-hosted server on a private address. iOS
refused cleartext ws:// to any host other than localhost, so a meeting hosted on
the office LAN or over a tailnet never connected on iPhone or iPad. Both plists
now allow it (ADR 0021).

Windows: a meeting window no longer opens blank, or hangs. The runtime webviews
— the meeting window and the screen-share presenting frame — are now created on
the main thread.

Technical: the private-address verdict is computed once in Rust
(is_local_network_url) and travels with the invite objects. The iOS change is
NSAllowsArbitraryLoads in Info.plist and Info-pro.plist (ADR 0021); the
guest-token issuer's cleartext rule, the DTLS-SRTP media encryption and the
export declaration (ITSAppUsesNonExemptEncryption=false) are unchanged.
```

---

## 4. Upload steps

**Google Play** (production access is still *in review* from 2026-12-23 — do not
touch the production track):

1. Play Console → **Testing → Closed testing (Alpha) → Create new release**.
2. Upload `VisualTalk-3.4.4-3040400-universal-signed.aab`.
3. Paste *What's new* for **en-US** (273 chars) and **fr-FR** (292 chars) from §1.
4. Roll out to **100 %** of the closed track. `3040400` is then consumed; a
   rebuild would need `3040500`. If the access application has been approved by
   then, the same AAB can be promoted to production instead — promotion reuses
   the artifact.

**App Store** (no ASC API key on this machine, so `altool` cannot be scripted):

1. **Transporter** → open the IPA from §0 → **Deliver**.
2. App Store Connect → the **3.4.4** version record → attach the build → paste
   *What's New* for **en** (337 chars) from §2. The listing is still EN-only, so
   `fr` (384) and `es` (361) only surface once the listing is localised — keep
   them in this file either way.
3. Submit for review.

## 5. Site copy triggers (after the release actually happens)

- **iOS release** → `site/how-to/index.html` and `site/how-to/fr/index.html`
  (visible prose **and** JSON-LD step 1) plus `site/llms.txt` now say
  **3.4.3 / 2026-12-24** (flipped 2026-12-27 from 3.4.2, which is what they had
  said while 3.4.3 was in review); update them to 3.4.4 and its release date.
- **Play production release** (not this one — closed testing only) → the
  "Android is in closed testing on Google Play and is not public yet" claim in
  those same pages and `llms.txt`.

Both end with `pnpm cf:site`, and then fetching the **live** page — a claim lives
twice on one page in this repo (visible prose + JSON-LD); grep the whole site.

## 6. Sequencing gate — the Apple organisation migration

Uploading 3.4.4 **re-arms** the rule recorded on 2026-12-17/21: do **not** start
the individual→Miradata membership migration while a version is in review. Right
now nothing is in review (3.4.3 released 2026-12-24), so the window is open
today — a 3.4.4 submission closes it again. `docs/apple-org-migration.md` §4c is
the go-ahead message; it also expects the EU27 to go dark again while the
**company** DSA declaration is reviewed.
