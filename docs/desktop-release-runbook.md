# Desktop release runbook — Windows, macOS, Linux

How a Community Edition desktop release reaches users: **GitHub Release assets**
plus **`visualtalk.app/downloads/`** with checksums. No store is involved, so this
runbook is independent of `play-store-submission.md` (Android) and of any future
Mac App Store work. Pro Edition never goes through this path — see the
`--allow-pro` guard in `scripts/deploy-cloudflare.py` and the private runbook.

## Preconditions

- `gh` CLI authenticated as the repo owner (`gh auth status`).
- The `Release` workflow **enabled** in repo settings. It was found
  `disabled_manually` on 2026-11-09; a disabled workflow silently ignores tags.
- `pnpm license:check` green — it is CI's first gate and fails the whole run
  otherwise. Regenerate with `pnpm notices` and commit both outputs first.
- Working tree clean and on `main`, version bumped (next step).

## Steps

1. **Bump the version in three places** — `package.json`, `src-tauri/Cargo.toml`,
   `src-tauri/tauri.conf.json`. They must agree; CI and the Android versionCode
   derivation read `tauri.conf.json`.
   ```bash
   python3 scripts/fix-android-project.py     # refreshes versionCode (Android only)
   python3 scripts/fix-android-project.py --check
   ```
2. **Sanity:** `cd src-tauri && cargo test`, `pnpm build`, `pnpm license:check`.
3. **Commit and push `main`.**
> **iOS in CI:** the `ios` job runs only when the repository variable
> `IOS_CI_ENABLED=true` (Settings → Secrets and variables → Actions →
> Variables) and the App Store signing secrets are present. Without it the
> job is skipped, so the release run is judged by desktop + Android and
> the draft ships the 9 desktop assets.
>
> Evidence (2026-12-08): the macos-26 image is real - macOS 26.6.1 with
> Xcode 26.6 preinstalled, matching the pin - while macos-latest still ships
> Xcode 16.4 / iOS 18 SDK, so it is not a fallback for App Store submission.
> Both failed tag runs show the job cancelled about 15 min after start with
> zero steps executed (runner acquisition, not a build). The job now logs
> RUNNER_NAME, ImageOS/ImageVersion and uname -m as its first step, and
> carries a 60-minute timeout. When re-enabling, dispatch a run with the
> variable set and watch those lines.
> Confirmed 2026-12-08: run 48042535886 ran ios green end to end
> (unsigned) on macos-26 / Xcode 26.6. The signed step is tag-only and
> were confirmed present by the owner on 2026-12-08 and the signed path is
> PROVEN: rc tag run 48054631790 built, signed and uploaded the iOS app on
> macos-26 / Xcode 26.6. Note: v* tags are protected, so removing a
> throwaway rc tag needs the tag protection rule lifted first.


4. **Tag and push the tag alone** — never `--tags`, never `--all` (a local branch
   carries pre-rewrite history that must not be pushed):
   ```bash
   git tag -a v3.3.44 -m "VisualTalk 3.3.44"
   git push origin v3.3.44
   ```
   The tag triggers CI: license gate, then desktop (macOS aarch64 + Intel,
   Windows, Linux), Android and iOS builds. ~20-30 min. Watch with
   `gh run watch` or `gh run list`.
5. **Publish the release.** The workflow creates it as a **draft**; assets are
   404 until published.
   ```bash
   gh release view v3.3.44 --json assets --jq '.assets[].name'   # expect 9 desktop assets
   gh release edit v3.3.44 --draft=false
   ```
6. **Attach the server-stack bundle**, so self-hosters get server and client
   from one place:
   ```bash
   python3 scripts/package-server-stack.py
   cp product-release/visualtalk-server-<ver>.zip /tmp/
   gh release upload v<ver> /tmp/visualtalk-server-<ver>.zip --clobber
   ```
   The zip is allowlist-built (compose files, configs, auditable Dockerfile,
   `.env.example`, the wrapper, a standalone README) and re-scanned after
   writing, so `docker/.env` and recordings can never enter it. The copy through
   `/tmp` is not ceremonial: the zip is gitignored, and `gh` honours `.gitignore`
   when globbing upload paths, so uploading it in place fails with
   "no matches found".
7. **Generate and deploy the downloads page:**
   ```bash
   python3 scripts/build-downloads-page.py --tag v3.3.44 \
     --macos-signing ad-hoc --windows-signing unsigned
   pnpm cf:site
   ```
   Hashes come from GitHub's per-asset digests (the script only downloads when a
   digest is missing). Spot-check one independently before announcing:
   `curl -sL <asset url> | shasum -a 256`.
8. **Verify live:** `https://visualtalk.app/downloads/` returns 200 and lists the
   new version; one asset URL returns 200; `SHA256SUMS.txt` matches the page.

## Signing status (and how to change it)

- **macOS: ad-hoc.** CI has no Apple credentials, so Gatekeeper refuses the dmg
  until the user right-clicks → Open. The downloads page says exactly that.
  Deliberately not before the Apple organisation migration — see *Making macOS
  notarized* below for why the certificate's name is the reason.
  When a **Developer ID Application** certificate plus an app-specific password
  exist (after the migration), the switch is six GitHub secrets — see *Making
  macOS notarized* below. A local build works the same way with
  `APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID` set;
  then notarize and staple, verify with `spctl --assess --verbose <app>`, and
  re-run step 6 with `--macos-signing notarized`.
- **Windows: unsigned.** SmartScreen warns "unknown publisher"; the page tells
  users to verify the SHA-256 and choose "More info → Run anyway". A code-signing
  certificate removes the warning; until one is bought, this is the disclosed state.

### Making macOS notarized — one-off setup, then secret-driven

**When: not before the Apple organisation migration completes**
(`docs/apple-org-migration.md`). A certificate's common name is the account/team
name at the moment it is issued, and a **Developer ID** is the certificate
Gatekeeper shows to whoever opens the app (contrast the App Store distribution
certificate, whose name nobody sees — the store shows the *seller* name, which
the migration flips to Miradata automatically). Issued now it would read
`Developer ID Application: AHMED KATEB GHEMARI (DYH963CSCN)` and stamp the
individual on every macOS download whose EULA, PRIVACY and site footer read
"Published by Miradata". The Team ID does not change (Apple, 2026-12-21), so
nothing else about this page changes after the migration — only the identity
string. The *Certificates, Identifiers & Profiles* portal is offline for the
whole migration window, so there is no "in between": it is now-under-the-individual
or later-under-the-company. Do it later; the same reasoning holds for the
**Windows** signing certificate, which also costs money.

No new cash: the Apple Developer Program membership the iOS releases already use
issues **Developer ID Application** certificates. What is missing is the
certificate and the notary credential, both of which only the account owner can
create.

1. **Certificate.** developer.apple.com → Certificates → `+` → *Developer ID
   Application*; download the `.cer`, double-click to add it to the login
   keychain (the private key is generated with the request).
2. **`.p12` + base64.** Keychain Access → export the certificate **with its
   private key** to `Certificates.p12` with a password, then
   `base64 -i Certificates.p12 -o cert.b64`. The content of `cert.b64` is the
   `APPLE_CERTIFICATE` secret.
3. **Notary credential.** Create an **app-specific password** at appleid.apple.com
   (or an App Store Connect API key). Test locally first:
   `xcrun notarytool store-credentials visualtalk --apple-id <id> --team-id <TEAM> --password <pw>`.
4. **Identity name.** `security find-identity -v -p codesigning` prints it, e.g.
   `Developer ID Application: Miradata (TEAMID)`.

GitHub secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
| --- | --- |
| `APPLE_CERTIFICATE` | base64 of the `.p12` |
| `APPLE_CERTIFICATE_PASSWORD` | the `.p12` password |
| `APPLE_SIGNING_IDENTITY` | e.g. `Developer ID Application: Miradata (TEAMID)` |
| `APPLE_ID` | the Apple ID that owns the developer account |
| `APPLE_PASSWORD` | the app-specific password |
| `APPLE_TEAM_ID` | the ten-character team ID |

`.github/workflows/release.yml` exports these into the job **only when
`APPLE_CERTIFICATE` is set** ("Export macOS signing variables"), so with the
secrets absent the build is ad-hoc exactly as today, and with them `tauri-action`
signs and notarizes. Nothing else in the workflow changes.

After the next tag run, verify on a Mac that did not build it:

```bash
spctl --assess --verbose=4 /Applications/VisualTalk.app   # expect "source=Notarized Developer ID"
codesign -dv --verbose=2 /Applications/VisualTalk.app     # expect "Authority: Developer ID Application: …"
xcrun stapler validate /Applications/VisualTalk.app
```

Then flip the user-facing copy in the same release:

- regenerate the downloads page with `--macos-signing notarized` (step 6): the
  `SIGNING_NOTES` warning text changes with it, and it is the generated page's
  only source of that sentence;
- drop the "macOS may need right-click → Open" sentence from step 1 of
  `site/how-to/index.html` (EN) — French has no such sentence — and re-run the
  site checker.

**Revert:** delete the six secrets → the next build is ad-hoc again; regenerate
the downloads page with `--macos-signing ad-hoc` and put the how-to sentence
back. Nothing in the app itself depends on the signature.

**Opening the `.dmg` from a third-party app** (Transporter, a download manager)
does not change anything: Gatekeeper assesses the `.app` inside, so the staple
must be on the bundle — `tauri-action` staples the bundle it produces.

## Gotchas recorded from real releases

- **2026-11-09:** the first tag run failed in 12 s because the workflow pinned
  `pnpm version: 9` while `package.json` declares `packageManager: pnpm@12.15.0`;
  `pnpm/action-setup` rejects both. The pin is gone; `packageManager` is the only
  source of truth. If a job ever dies at "Install pnpm", look there first.
- **Re-pointing a tag** is acceptable only while it is minutes old and unfetched.
  After anyone (including CI) has seen it, bump the version instead.
- **Desktop and Play version numbers drift on purpose.** Android's versionCode is
  consumed by Play on first processing and can never be reused, so the Play track
  may lag or lead the desktop line (e.g. desktop 3.3.43 while Play sits on
  3.3.42). Keep `tauri.conf.json` as the source and bump both channels together
  at the next opportunity.
- **The Android/iOS CI jobs on a tag build artifacts but publish nothing.** The
  AAB goes to Play Console by hand; iOS waits on its own store track.
- **2026-12-31 (`v3.5.0`): publishing the draft while a matrix leg is still
  missing turns the repair into a duplicate-draft cleanup.** The tag run had six
  of seven jobs green and the Apple Silicon leg cancelled (runner acquisition,
  `runner_id 0`, zero steps, 21 min queued); the draft was published with **7 of
  9** assets and the auto `**Full Changelog**` body. `gh run rerun <id> --failed`
  then succeeded — but tauri-action only looks for a **draft**, so it created a
  *second* release for the same tag and uploaded the two aarch64 assets there.
  Repair: move the assets onto the published release by API and delete the
  duplicate draft (exact calls in `docs/release-notes-3.5.0.md` §3.1). Guard:
  before `--draft=false`, check
  `gh release view v<ver> --json assets --jq '.assets[].name'` lists all nine
  **and** the body is set from the release notes' GitHub-body block.
- `product-release/` holds locally-built or foreign-machine installers and is
  gitignored; `scripts/deploy-cloudflare.py stage` warns when its versions skew
  against `tauri.conf.json`. Archive stale entries rather than letting the
  warning go stale.
