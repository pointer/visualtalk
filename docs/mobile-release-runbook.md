# Mobile release runbook — Android AAB + iOS IPA

How the **store binaries** for a Community Edition mobile release are produced,
verified and staged: one Android App Bundle (Play closed track) and one IPA
(App Store / Transporter). Uploading and store copy are owner steps (§4) and
live in `docs/release-notes-<version>.md` + `docs/play-store-submission.md`.

The mechanical half — preflight, build, verify, stage, backup, manifest — is
`scripts/cut-mobile-release.py`. Run it instead of typing the commands by hand;
the commands are documented below so the script can be audited and a single
platform can be rebuilt by hand if needed.

Pro Edition never goes through this path: it uses the `*:pro` scripts and the
private runbook in `src-tauri/e2ee-pro/README`.

## The one command

```bash
pnpm release:mobile            # preflight → build both → verify → stage (+ ~/Backups)
pnpm release:mobile:verify     # verify + stage whatever is already built
python3 scripts/cut-mobile-release.py --platform android
python3 scripts/cut-mobile-release.py --platform ios
python3 scripts/cut-mobile-release.py --no-backups
python3 scripts/cut-mobile-release.py --selftest
```

| Flag | Meaning |
| --- | --- |
| `--platform` | which artifact to cut: `all` (default), `android` or `ios` |
| `--skip-build` | do not call pnpm; verify and stage the existing build output |
| `--no-backups` | skip the `~/Backups/` copy |
| `--selftest` | pure-function checks (versionCode rule, names, manifest parse) |

Exit codes: `0` ok · `1` preflight/build/verification failed · `2` usage.

## Step 0 — before the script: the version

The version has exactly one source of truth: `src-tauri/tauri.conf.json`.

1. Bump `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`
   (they must agree — the script checks). Move `Cargo.lock` with
   `cargo metadata --offline` (never by hand), regenerate notices
   (`pnpm notices`), `pnpm license:check`, add the CHANGELOG section.
2. Refresh the generated projects — both traps below are silent otherwise:
   ```bash
   python3 scripts/fix-ios-project.py        # CFBundleShortVersionString + CFBundleVersion
   python3 scripts/fix-android-project.py    # versionCode = major*1e6 + minor*1e4 + patch*1e2
   python3 scripts/fix-ios-project.py --check
   python3 scripts/fix-android-project.py --check
   ```
   `gen/apple` is only created by `pnpm ios:init` — a version bump alone never
   reaches `project.yml`, so `--check` must be re-run after every bump. If
   `gen/` was regenerated, run `pnpm ios:init` / `tauri android init` first;
   that also resets the Android versionCode until `fix-android-project.py` runs.
3. `src-tauri/gen/android/keystore.properties` must exist (gitignored; restored
   from `~/Keys/visualtalk-play/`). Without it the AAB comes out **unsigned**.
4. Leave the Community crypto stub installed: `python3 scripts/setup-pro.py
   --check` must say `COMMUNITY STUB`. The script refuses otherwise.
5. Working tree clean, on `main`.

The versionCode rule (identical in `fix-android-project.py` and the script) —
derived from the public version so CI and a local build of the same version
produce the **same** code, unlike Tauri's auto-increment:

| Version | versionCode |
| --- | --- |
| 3.4.2 | 3040200 |
| 3.6.0 | 3060000 |
| 3.6.1 | 3060100 |

## Step 1 — Android AAB

The script runs, in the foreground:

```bash
pnpm android:build:aab
# = eval "$(python3 scripts/android-toolchain-env.py)"
#   && python3 scripts/android-gradle-daemon.py
#   && tauri android build --aab
```

Output: `src-tauri/gen/android/app/build/outputs/bundle/universalRelease/app-universal-release.aab`

Then it verifies — the manual equivalents:

```bash
bundletool validate --bundle=<aab>                                # must print OK
bundletool dump manifest --bundle=<aab> | grep -E 'package=|versionCode|versionName'
jarsigner -verify <aab>                                           # "jar verified."
jarsigner -verify -verbose -certs <aab> | grep CN=                # CN=VisualTalk Upload Key, OU=Pointer, O=Kateb, C=FR
shasum -a 256 <aab>
```

Asserted, not eyeballed: `package = com.katebg.visualtalk`,
`android:versionCode = <derived>`, `android:versionName = <version>`, signature
verifies. The AAB is signed with the **upload key** (the Play app-signing key
is Google's; `jarsigner` shows the upload certificate).

Build note: run it in the **foreground**. Backgrounding `tauri android build`
with `&` leaves the Gradle wrapper stopped (state T) when the parent shell
exits — the AAB is written but nothing reports success.

## Step 2 — iOS IPA

The script runs:

```bash
pnpm ios:build:store     # = tauri ios build --export-method app-store-connect
```

Output: `src-tauri/gen/apple/build/arm64/visualtalk.ipa`

Verification (the script reads the IPA's `Payload/*.app/Info.plist` with
`plistlib` and the extracted bundle with `codesign`; manually):

```bash
unzip -p <ipa> Payload/visualtalk.app/Info.plist > /tmp/Info.plist
plutil -p /tmp/Info.plist | grep -E 'CFBundleIdentifier|CFBundleShortVersionString|CFBundleVersion|MinimumOSVersion|ITSAppUsesNonExemptEncryption'
# unzip to a temp dir, then:
codesign -dv --verbose=2 Payload/visualtalk.app   # Authority=Apple Distribution: … (DYH963CSCN), TeamIdentifier=DYH963CSCN
codesign -d --entitlements :- Payload/visualtalk.app | grep -A1 get-task-allow   # <false/> = distribution build
```

Asserted: bundle id matches `tauri.conf.json`, both version keys equal the
version, an `Apple Distribution` authority is present, `get-task-allow=false`.
`ITSAppUsesNonExemptEncryption` is reported, not asserted — it is an owner
decision recorded in `docs/export-compliance-pro.md` §6 (currently `false` on
the 2026-12-08 decision).

## Step 3 — what gets staged

| Path | Notes |
| --- | --- |
| `product-release/play/VisualTalk-<ver>-<code>-universal-signed.aab` | gitignored |
| `product-release/ios/VisualTalk-<ver>-<bundle>.ipa` | gitignored |
| `~/Backups/<same names>` | same bytes, re-hashed after the copy |
| `product-release/release-<ver>-artifacts.json` | sizes, sha256, all checks |
| stdout | paste-ready §Artifacts block for `docs/release-notes-<ver>.md` |

The script re-hashes every copy and fails if a copy disagrees with the build
output. CI also produces an AAB for a tag push with the same versionCode — both
are valid; **upload one of them**, never two (upload consumes the code).

## Step 4 — upload (owner, manual)

Nothing is uploaded by the script. See the release-notes file for that version:

- **Play** — *Closed testing (Alpha)* → create release → upload one AAB →
  paste *What's new* (§1, en-US / fr-FR) → 100 % rollout. If production access
  has been granted, **promote** the existing artifact instead of uploading.
- **iOS** — Transporter.app → *Deliver* → App Store Connect → create the
  version record → attach the processed build → paste *What's New* (§2) →
  submit for review. **Paste en-US only:** the App Store listing has a single
  localisation (English, `languageCodesISO2A: ["EN"]` as last read 2026-12-11),
  so ASC shows one *What's New* field; the fr-FR and es-ES blocks in §2 are for
  the day the listing is localised, not for this submission. `altool` can do it
  once an App Store Connect API key exists
  (`~/.appstoreconnect/private_keys/`).

## Step 5 — after the stores go live

Only once the storefront says the new version is live (public lookup, not the
Console): flip the version claim in `site/how-to/index.html` and
`site/how-to/fr/index.html` (**visible prose and JSON-LD step 1**) plus
`site/llms.txt`, run `pnpm cf:site`, and verify the live pages with a
cache-buster. Flip the release-notes header to LIVE with the lookup evidence.

Do **not** start the Apple organisation migration while a version is in review
— the membership is partially deactivated during the migration window
(`docs/apple-org-migration.md`).

## Failure catalogue

| Symptom | Cause | Fix |
| --- | --- | --- |
| `fix-android-project.py --check` says versionCode STALE | version bumped, patch not re-applied (also after every `gen/` regeneration) | run `python3 scripts/fix-android-project.py` |
| `fix-ios-project.py --check` says version drift | `project.yml` bakes the version at `ios:init` time | run `python3 scripts/fix-ios-project.py`, then re-check |
| AAB is unsigned | `gen/android/keystore.properties` vanished with a project regeneration | restore from `~/Keys/visualtalk-play/` (absolute `storeFile`) |
| Play rejects the upload as duplicate versionCode | the code was already consumed by a previous upload | bump the version (new code) — a promotion needs no upload |
| Transporter says "THE APP IS READY FOR SALE" but nothing is live | that message is about the **build** being processed | attach the build to the version record and submit |
| IPA signed with a development identity | built with `scripts/ios-build.py` (dev profile) | use `pnpm ios:build:store` (app-store-connect export) |
| Wrong bundle in the IPA | Pro overlay is installed | `python3 scripts/setup-pro.py --revert` |

## Files

- `scripts/cut-mobile-release.py` — the automation
- `scripts/fix-ios-project.py`, `scripts/fix-android-project.py` — generated-project sync
- `docs/release-notes-<version>.md` — per-channel copy + upload steps
- `docs/play-store-submission.md` — Play Console procedure, versioning table
- `docs/agent-playbook.md` §6.4 / §6.7 — known traps

