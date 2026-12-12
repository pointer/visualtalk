# Microsoft Store — Windows packaging and listing

**Status 2026-12-12:** Partner Center developer account created; **Account
verification** in progress ("typically 5 business days"). Nothing to do until
the email arrives — preparation can start now.

---

## 1. What the account does and does not fix

| Thing | Effect |
| --- | --- |
| Store listing (MSIX) | Store signs the package → users install with **no SmartScreen**, no "unknown publisher" |
| Existing `.exe` / `.msi` on GitHub | **Unchanged** — still unsigned, SmartScreen stays |
| Firm trial next week | **No effect** — use the unsigned installer and the IT memo |
| A code-signing certificate | Still the only way to make the direct download warn-free |

A Store account is not a signing certificate for the current installers.

---

## 2. Decide before uploading (blocking)

**Individual or company account** → this is the public *publisher name*.

- The EULA, PRIVACY and the Apple/Play paperwork name **Miradata SASU**.
- A company account needs business verification (legal documents) and shows the
  company; an individual account shows your legal name.
- It is not an in-place conversion later. Decide now, for the same reason the
  Apple org migration exists.

Also reserve the **app name** in Partner Center first: it assigns the package
identity (`Package/Identity/Name`, publisher ID) used in the MSIX manifest.

---

## 3. Packaging: the Store needs MSIX, Tauri does not make one

`src-tauri/tauri.conf.json` has `bundle.targets = "all"`, which on Windows means
**NSIS `.exe` + MSI**. There is no MSIX target, so a packaging step is required.

**Route A — MSIX Packaging Tool (first attempt)**

1. Clean Windows VM; install the app from the release `.exe`.
2. Capture the install into MSIX with Microsoft's **MSIX Packaging Tool**.
3. Declare **`runFullTrust`** — the app is a full-trust Win32 app, not a sandboxed
   UWP app.
4. Add the **`visualtalk` protocol** extension (deep links
   `visualtalk://join?…`) to the manifest.
5. Sign with a local test certificate; the Store re-signs during ingestion.
6. Test on a clean machine: install → launch → save Settings → join a meeting →
   click a `visualtalk://` link.

**Route B — manual `MakeAppx` manifest.** More control, more work, same output.

Things to verify during the first capture:

- **WebView2** present (Evergreen runtime; normal Store machines have it).
- Settings survive: the LiveKit credentials live in `livekit.json`; confirm they
  land in the package's local app data and are readable after restart.
- No admin required at runtime (the installer is only used for the capture).
- No auto-updater is configured in the app, so updates come from the Store.

---

## 4. Listing inputs (prepare while verification runs)

- App name reservation + identity values (Partner Center).
- Short and long description — reuse `docs/store-listing-drafts.md`.
- Screenshots (Windows), icon (already in `src-tauri/icons/`).
- Age-rating questionnaire; category (Communication / Social).
- Privacy policy URL `https://visualtalk.app/privacy`; support URL/email.
- Pricing free; markets — apply the same availability rule as the stores
  (China/Russia/Belarus decisions).
- EULA: link the root `EULA`, or state it is shown at first launch.

---

## 5. Review notes — this app needs a server

VisualTalk is bring-your-own-LiveKit; a reviewer has no server. Reuse the
existing review-build mechanism:

- `src-tauri/src/demo.rs` + `scripts/make-review-build.py` bake a **dedicated**
  LiveKit project through `VISUALTALK_DEMO_*` and expose demo mode.
- Use a separate project with a **spend cap**, enable demo mode for review, and
  **rotate the keys** immediately after certification — anything compiled into
  the package is readable with `strings`.

Reviewer steps to put in the notes:

1. Install and launch. Demo mode is already on (Settings → LiveKit).
2. **New Meeting** → the meeting window opens.
3. Second device: **Join Meeting** with the copied invite → both tiles, audio
   both ways.

Also state plainly: no account, no cloud service, recordings are a Pro feature
and absent in CE.

---

## 6. Two tracks — do not block the trial

- **Next week (trial):** unsigned installer + `field-trial-it-memo.fr.md` +
  `field-trial-setup-windows.md`. The Store is irrelevant to this date.
- **Store track:** wait for verification → choose account type → reserve name →
  build MSIX → upload → certification (typically a few days; check the
  dashboard, not this document).

---

## 7. Open items

- [ ] Account type and publisher name decided (company vs individual).
- [ ] App name reserved; identity values recorded.
- [ ] Clean Windows VM available for the MSIX capture.
- [ ] MSIX route chosen (Tool vs MakeAppx) and tested end to end.
- [ ] Review demo project created, spend cap set, rotation date noted.
- [ ] Decision: does the Store build replace the GitHub download or coexist?