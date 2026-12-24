# VisualTalk — QR invitation physical test (run 2026-12-24)

Covers what no test can prove on this machine: a **real camera decoding the real
PNG**, the iOS/Android gesture chains for a code received on a phone, the
deep-link hand-off from the OS into the app, and how the three-part invitation
email renders in a real mail client (ADR 0019).

Already proven by machine (do not re-test): 137 Rust tests — including
`render_png` → PNG decode → `rqrr` decode returning the exact link, the one-hour
QR credential expiry, and the `multipart/mixed` / `multipart/related` /
`Content-ID` / attachment structure — plus 59 Node tests, `pnpm build`,
i18n parity, notices/license gates and `pnpm check:mobile-layout`.

**How to use this file.** Work top to bottom, tick `[x]`, and put anything
unexpected in Notes — the exact wording of a failure is worth more than a pass.
Stage A needs 2 minutes and no server; Stage B is the real end-to-end join.

**Result — 2026-12-24: PASSED on iPhone 17e (iOS 18.7) and Moto G67 (Android).**

- **iOS**: Mail rendered the code inline and its long-press menu offered
  **"Open "visualtalk" link"** directly — the Photos → Live Text detour is not
  needed on iOS Mail at all.
- **Android**: Lens decoded the code from the mail to `room-5307` with server
  `ws://172.16.0.14:7880` and a valid `devkey` JWT.
- **Join + media** passed on both devices *after* the Docker networking fix below.
  First attempt reached the meeting and then failed at
  `could not establish pc connection`: the stack had been started with `--host`,
  which Docker Desktop for macOS proxies for TCP only, so the media port was
  unreachable (server sent 8 STUN requests, received 0). Starting the stack
  **without `--host`** fixed it. Recorded in `docs/agent-playbook.md` §6.4.


---

## 0. What is already running

| Piece | State |
| --- | --- |
| LiveKit | **local Docker stack (bridge, published ports)**, `ws://172.16.0.14:7880` |
| Media IP | `LIVEKIT_NODE_IP=172.16.0.14` in `docker/.env` — it said `172.16.0.7` (a stale lease) and was corrected |
| UDP | `0.0.0.0:7882->7882/udp` published and held by `com.docker.backend`. **Do not use `up --host`**: on Docker Desktop for macOS that switches to host networking, TCP keeps working and **UDP is not proxied at all**, which produces `could not establish pc connection` after a successful join (observed 2026-12-24) |
| Desktop app | `pnpm desktop` (dev), log `/tmp/vt-desktop.log`, **pointed at the local stack** |
| Mail | Gmail SMTP already configured in the app (`smtp.gmail.com`, STARTTLS 587) |
| Test image (demo) | `python3 -m http.server` on **http://172.16.0.14:8000/invite-qr.png** — a *fake* server link, for decode-only tests |
| Cloud settings | backed up at `/tmp/livekit-cloud-backup.json` (restore in step D4) |

Only devices on this Wi-Fi can join: every invite minted now embeds
`ws://172.16.0.14:7880`. If the Mac's DHCP lease changes mid-test, media breaks —
that is exactly the trap the playbook records.

---

## A. In-person scan, real join (3 min, no email)

The app mints the code itself, so the credential is as real as it gets.

- [ ] **A1** App: **Meetings** → **+ Schedule** → title + a start time a few minutes
      ahead → **Save**
- [ ] **A2** On the saved row, tap the **QR icon** (next to the copy button).
      Expected: a white card with the code, caption *"…stops working 60 minutes
      after it was created"*
- [ ] **A3** iPhone **Camera** → point at the Mac screen → tap the yellow banner.
      Expected: the app opens at **Join** with the meeting's room on screen
- [ ] **A4** Type a name → **Join Now**. Expected: **you are in the room**
- [ ] **A5** Mac side: press **Start** on the same meeting. Expected: the phone
      appears in **People**, audio and video both ways
- [ ] **A6** Reopen the QR dialog after a minute. Expected: a **new** code each time
      (minted on demand, 60 min life)

Same-phone variant of the same credential (no second screen): ask the operator to
press **"Copy the link instead"** in the dialog — the clipboard link is rendered
to `http://172.16.0.14:8000/live-link.png` for the Photos → Live Text path below.

---

## A2. Same-phone decode only (2 min, fake server)

Uses the demo image, whose payload points at `demo.livekit.cloud` (does not
exist). **Joining is expected to fail with a connection error** — that is the pass
condition: the credential parsed, only the network refused.

- [ ] **A2.1** iPhone Safari → `http://172.16.0.14:8000/invite-qr.png`
- [ ] **A2.2** Long-press the image → **Add to Photos** (or screenshot it)
- [ ] **A2.3** **Photos** → open → tap the **QR / Live Text** button. Expected: the
      decoded text appears, starting `visualtalk://join?room=room-1234`
- [ ] **A2.4** Tap the link chip → **"Open in 'VisualTalk'?"** → **Open**. Expected:
      the Join dialog, link filled in, **Room: room-1234**
- [ ] **A2.5** Name → **Join Now**. Expected: a connection error.
      **"Invalid invite link format" is a FAILURE** — the credential must parse


---

## B. Real invitation email, real join (10 min)

The invite minted here embeds `ws://172.16.0.14:7880`, so the phone must be on
the same Wi-Fi (unlike the cloud run, where any network worked).

- [ ] **B1** In the app: **Meetings** → **+ Schedule** → title + a start time a few
      minutes ahead → invitee = the address your phone reads (e.g. your own Gmail)
      → **Save**
- [ ] **B2** On the saved meeting's invite row, press **Send email** (uses the Gmail
      SMTP already configured)
- [ ] **B3** On the phone, open the message and look at the body. Expected:
      - the invitation text **and a visible QR code** in the message
      - an attachment named **`visualtalk-invite-qr.png`**
- [ ] **B4 (attachment path)** Tap the attachment → preview → tap the QR / Live Text
      affordance → tap the link → **Open in VisualTalk?** → **Open**
- [ ] **B5 (screenshot path — what the email text tells the guest to do)** Reopen the
      message, take a **screenshot** of the code → tap the screenshot thumbnail →
      tap the QR button → tap the link → **Open**
- [ ] **B6** Either path: the Join dialog shows the meeting's real room → type a
      name → **Join Now**. Expected: **you are in the room** (LiveKit Cloud)
- [ ] **B7** Mac side: press **Start** on the same meeting. Expected: the phone
      appears in **People** and audio/video flows

---

## C. Negative cases

- [ ] **C1** Block images in the mail client (or read the message as plain text):
      the **link line is still present and usable**
- [ ] **C2** In the app, open a meeting row's QR button, wait a minute, reopen it.
      Expected: a fresh code each time (minted on demand, 60 min life)
- [ ] **C3** Paste the *copied invitation text* (which begins with a title line) into
      the Join dialog. Expected: it is **rejected** — the known gap the QR works
      around

---

## D. Cleanup (do not skip D4 — it restores the real credentials)

- [ ] **D1** Stop the LAN HTTP server — a real invite image must not stay served:
      `pkill -f "http.server 8000"`
- [ ] **D2** Stop the app: `pkill -f "target/debug/visualtalk"`
- [ ] **D3** Delete the demo image: `rm -rf /tmp/visualtalk-qr-test`
- [ ] **D4** Restore the LiveKit **Cloud** settings and restart the app:
      ```bash
      cp /tmp/livekit-cloud-backup.json \
        ~/Library/Application\ Support/com.katebg.visualtalk/livekit.json
      ```
- [ ] **D5** Stop the local stack (keep `docker/.env`: its `LIVEKIT_NODE_IP` fix is
      correct for this network):
      ```bash
      python3 scripts/livekit-local.py down
      ```

---

## Notes

Record per item: phone model, iOS version, mail client and version, the exact
wording of every failure, and whether the code was inline, an attachment, or a
screenshot.

| Item | Result | Notes |
| --- | --- | --- |
| A3 / A4 (iOS: image → app) | **PASS** | iOS 18.7 Mail: long-press on the inline code offers "Open "visualtalk" link"; no Photos → Live Text step needed |
| A2.3 / A2.4 (Android: decode) | **PASS** | Moto G67: Lens decoded the mail's code to `room-5307`, `ws://172.16.0.14:7880`, valid `devkey` JWT |
| B3 inline image + attachment | **PASS** | Code rendered inline; `visualtalk-invite-qr.png` listed |
| B6 join + media | **PASS after the UDP fix** | First attempt: `could not establish pc connection` (8 STUN requests, 0 responses, `network=host`). After restarting in bridge mode both devices joined with audio/video |
| A6 / C1–C3 | not recorded | Not exercised in this run |


## Failure catalogue

| Symptom | Meaning | Next move |
| --- | --- | --- |
| `could not establish pc connection` while signalling worked | STUN never answered: the server's UDP port is not reachable from the phone (Docker Desktop host networking proxies TCP only — `lsof -iUDP:7882` is empty) | Start the stack **without** `--host` so 7882/udp is published, then confirm `lsof -nP -iUDP:7882` shows `com.docker.backend` |
| Live Text shows no QR chip in Photos | Too dense for the camera after the screenshot rescale | Render larger modules, or move to a compact payload (ADR 0019 follow-up) |
| "Open in VisualTalk?" never appears | App not installed, or another app claimed the scheme | Install the store build; test `visualtalk://` typed in Safari |
| Nothing clickable in the mail body | The client stripped inline images | Use the attachment or the plain-text link |
| "Invalid invite link format" in Join | The QR decoded to something else (truncation, OCR error) | Compare the decoded text with the expected payload; report both |
| Join fails on the demo link only | Expected: `demo.livekit.cloud` does not exist | Use Stage B for a real join |

