# 0019: QR handoff for invitations

- Date: 2026-12-24
- Status: accepted

## Context

Invite links are bearer credentials of roughly 300–500 characters
(`visualtalk://join?room=…&url=…&token=…`, ADR 0004/0006). Mail and chat clients
only auto-linkify `http(s)`, so a guest who receives an invitation on a phone
ends up selecting a 450-character unbroken token by hand — and the Copy actions
make it worse, because two of them prepend a title/date line that
`parse_invite_link` then rejects.

Three things were measured before choosing a mechanism:

- Naive "shortening" does not work. `base64url(deflateRaw(link))` is **longer**
  than the link (478 vs 456 characters): the 32-byte HMAC signature is
  incompressible and base64 re-expansion costs 33%. A cipher-grade hash is
  one-way, so "hash the link and unhash it after pasting" is not implementable at
  all — LiveKit verifies a signature over the exact token bytes.
- A phone cannot scan a QR code displayed on its own screen: the Camera app and
  Control Center's Code Scanner use the rear camera. Every same-phone QR flow has
  to go through the OS reading an *image* (Photos + Live Text on iOS, Photos +
  Lens on Android).
- The app is its own mail sender (`lettre` SMTP, ADR 0005), so it controls the
  MIME body. An inline image needs no hosting and no third party, and the
  credential never leaves the organizer's machine.

## Decision

- Render the QR in Rust (`src-tauri/src/qr.rs`): grayscale 8-bit PNG on a
  `qrcode` matrix, 8 pixels per module, a rendered 4-module quiet zone, error
  correction level M so a photographed or re-compressed image still decodes. The
  webview receives a `data:image/png;base64,…` URI from `invite_qr_png` and
  draws it with a plain `<img>` — no frontend QR dependency.
- **Two credentials, two lifetimes.** The code shown on screen is minted fresh by
  `create_qr_invite` with a **one-hour** TTL, because a QR is a picture and
  pictures get screenshotted and forwarded. The text link keeps its 24-hour (or
  meeting-based) expiry.
- **The emailed invitation carries the code three ways**: `multipart/mixed`
  wrapping a `multipart/related` body (a `text/plain` twin with the link, a
  `text/html` twin with `<img src="cid:…">`) plus the same PNG as a real
  `visualtalk-invite-qr.png` attachment. The plain-text twin is not decoration —
  clients that block images still get a working invitation, and a tappable
  attachment is the shortest path a phone-only guest has.
- The payload stays the **ordinary invite link**. No compact/compressed format,
  no new wire format, no custom JWT serialization: the QR is a rendering of the
  credential that already exists, verified by LiveKit or the issuer exactly as a
  pasted link is.
- One validation rule (`invites::is_invite_link`) is shared by the mail
  transport and `invite_qr_png`, so a link the app draws can never be one the
  sender would reject.

## Consequences

- Dependencies: `qrcode` 0.15 (`default-features = false`, so its `image`/`svg`
  renderers stay out) is the **only new runtime crate**, and `png` 0.18 adds no
  package at all — 0.18.1 was already resolved through tauri-codegen's `ico`.
  `rqrr` 0.11 is a **dev-dependency** (it decodes the generated image in tests)
  and drags in `g2p`/`g2poly`/`g2gen`/`lru`, which never ship in a binary. All
  pure Rust, no C, no crypto provider changes; `THIRD_PARTY_NOTICES.md` is
  regenerated and stays drift-clean.
- The gesture chains were **measured on 2026-12-24** (iPhone 17e / iOS 18.7,
  Moto G67), and the result corrects this ADR's original estimate:
  - **iOS Mail**: long-press the inline code → **"Open "visualtalk" link"** → app.
    Two gestures. Mail performs the QR detection itself, so the Photos → Live Text
    detour assumed above is **not** needed.
  - **Android Gmail**: Lens / the Gemini overlay decodes the same image and offers
    the link; about three gestures to the Join dialog.
  - Fallback for a client that strips images or has no long-press menu: save or
    screenshot the code, open it in Photos, tap the QR/Live-Text affordance —
    the 5–7 gesture path.
  So on a phone the QR is competitive with the `https://visualtalk.app` App Link
  route *and* needs no hosting. The App Link work (ADR 0007) is still the better
  long-term answer, because it also makes the plain **text** link tappable and
  removes the custom-scheme squatting risk. That work is still open.
- A picture of a credential is a durable credential. The one-hour TTL bounds the
  on-screen case; the emailed code inherits the invite's expiry and, once saved to
  Photos, is copied into iCloud/Google Photos backups. This is stated in the
  decision rather than hidden: shortening that exposure requires the issuer-mode
  capability (ADR 0006) or a shorter per-code TTL, both deliberate follow-ups.
- Mail clients that quarantine inline images from a self-hosted sender still
  deliver the text twin and the attachment.
- No cryptographic change: the signing path, algorithms and key material are
  untouched, so ANSSI attestation 34842510 stays valid and
  `ITSAppUsesNonExemptEncryption=false` is unaffected.
- Deliberately **not** implemented here: a camera scanner inside the app, a QR
  button on the Home tab's compact list, and the `visualtalk.app` App Link /
  Universal Link pair.
- A dev-only `cargo run --example invite_qr` (src-tauri/examples) renders any
  link to a PNG and verifies it through `rqrr`, so the file put on a phone during
  a physical test is the same image the app and the email ship. The run sheet is
  `docs/handover/2026-12-24-qr-invite-physical-test.md`.
