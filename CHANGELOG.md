# Changelog

Notable changes per release, user-visible first. This file starts at 3.4.0;
everything earlier lives in the git history and the `v*` tags
(`git tag --list 'v*'`). Editions: items marked **Pro** ship only in VisualTalk
Pro; unmarked items ship in every edition.

## [Unreleased]

### Added

- **A first-run screen.** A new install now says what the app is for: meetings
  run on a server you choose. Three doors — *I have an invitation* (opens the
  Join dialog), *Set up my own server* (Settings), *Skip*. Shown once; the flag
  lives in the app's own data, not in user settings.
- **Paste from clipboard** in the *Add a server* dialog: the block that
  `livekit-local.py creds --copy` puts on the clipboard fills the URL, API key
  and API secret in one click (the paste handler still works as before).
- **`livekit-local.py connect`** writes the local server into the app's
  `livekit.json` server book (Settings → Servers) without the dialog — for
  scripts and AI agents. Idempotent, keeps other servers and keys, refuses while
  the app is running, never prints the API secret.
- **`onprem-install.py app`** installs or updates only the desktop app (no VPN,
  no Docker), and the on-prem wizard prints the guest's WireGuard profile as a
  terminal QR when `qrencode` is available.

### Changed

- **The Community Edition is licensed AGPL-3.0** (GNU Affero General Public
  License v3.0) instead of PolyForm Noncommercial 1.0.0 — ADR 0026. Commercial
  use is permitted; if you modify the code and let others use it over a network,
  section 13 of the licence requires you to offer them your source. The in-app
  licence dialog, `LICENSE`, the `EULA` (now "additional terms and notices"),
  `THIRD_PARTY_NOTICES.md` and every page of the website state the new licence.
  Pro is unchanged: a separate commercial application under `EULA-PRO`, and a
  commercial licence remains available for closed-source or rebranded
  distribution.
- **Contributions now require the CLA in `CLA.md`** — it is what keeps the
  dual licensing (AGPL for the Community Edition, commercial for Pro) possible.
  See `CONTRIBUTING.md`.
- **Android release builds accept `ws://` to a private server** (ADR 0021's
  Android follow-up) — the same blanket permit the iOS build makes, so a phone
  on the LAN or on a VPN tunnel can join the way a desktop client does.
- The server bundle now ships `visualtalk-agent.md` (the unattended runbook for
  an AI agent) next to its README, and the bundle README links the Docker and
  Python prerequisites.

## [3.6.1] - 2027-01-01

### Fixed

- **Only the organizer draws on the whiteboard.** 3.6.0 limited drawing to
  participants whose token allows publishing (`canPublish`), which blocked
  webinar attendees but let **everyone** draw in an open or waiting-room
  meeting, where every admitted guest is a full participant. The rule is now
  the **organizer** always, plus — in a webinar — a **speaker after “Let them
  speak”**; everybody else watches in every mode. Clients learn both facts over
  the board topic: the organizer announces itself (`WB_HOST`) and the granted
  speakers (`WB_SPEAKERS`), both attributed to the packet sender, and strokes or
  clears from anyone else are ignored on receipt (`canDrawFor`) — a guest token
  still carries `canPublishData` for hands and chat, so a UI-only rule would not
  have held. The board's hint line now reads “The organizer draws and everyone
  follows.”

## [3.6.0] - 2027-01-01

### Added

- **A Website link in Settings → About.** The About box gained a **Website** row
  (visualtalk.app — setup guide, downloads and privacy policy) that opens the
  public site in the system browser. Until now the app carried no link to its own
  website at all, so someone who installed it, had no meeting server configured
  and opened Settings had nowhere to be sent for the setup guide.

- **Webinar mode: attendees who watch until you let them speak.** Scheduling a
  meeting now asks *Who can take part*: a **webinar attendee** gets a token that
  cannot publish (`canPublish: false`), so the guard is LiveKit's, not a UI
  convention — until then "Let them speak" was only social. When the organizer
  lets a raised hand speak, the app grants publishing server-side
  (`set_participant_can_publish`) and invites them, and the attendee's header
  shows a **View only** chip until the grant arrives. Microphone, camera and
  screen sharing stay visible but inert meanwhile.

- **Waiting room: guests wait until you admit them.** The third access mode
  mints tokens with `canPublish: false`, `canSubscribe: false` and `hidden: true`:
  the guest connects, sees a *Waiting to be let in* screen, receives nothing and
  is invisible to the room. The organizer's **People** panel grows a **Waiting
  room** section (server roster only — hidden participants never appear in the
  client list) with **Admit** / remove. Admitting grants the rights server-side
  and sends a fresh full-rights token over the host-control channel; the guest
  reconnects with it, which is deterministic and does not depend on how a given
  server treats a mid-session `canSubscribe` flip. Both modes need one link per
  guest, so a shared issuer-backed link refuses them with a sentence.

- **A shared whiteboard in the meeting.** A **Board** button opens a canvas over
  the stage: pen with four colours, clear, close. Strokes are vector polylines in
  0..1 space sent as `vt-whiteboard` data-channel messages (no backend, nothing
  stored); a late joiner asks for the board and the first participant who has
  strokes answers privately. Incoming strokes are validated and capped before
  they are drawn, and the board is bounded in memory. **Drawing is limited to
  speakers** (`canPublish`): a view-only webinar attendee can open the board and
  follow it, but not draw or clear it — refused in their own UI and ignored on
  receipt, since a view-only token still carries `canPublishData` for hands and
  chat (`participantCanDraw`). *(Tightened in 3.6.1: the organizer draws, and in
  a webinar a speaker after “Let them speak”.)*

### Changed

- **VisualTalk follows the system light/dark appearance.** Until now the app was
  dark-only — every colour was a hardcoded hex in the components — so a device in
  light mode still got a dark app (with a light title bar and light iOS keyboard
  around it). All neutrals now come from theme tokens in `src/App.css`: the
  light palette in `:root`, the dark one under `@media (prefers-color-scheme:
  dark)` (its values are the exact colours the app used before, so dark mode did
  not move). There is **no in-app switch** — the system setting decides, which
  is also what the native shells already follow. Video tiles, name chips and
  scrims stay dark on purpose (light text over video).
  `src/lib/themeTokens.test.js` fails if a component reintroduces a hardcoded
  grey or a token goes missing from one of the two palettes.

### Fixed

- **Unmuting a webinar attendee works.** A webinar attendee's token cannot
  publish, and the People panel's Unmute only sent the data-channel invitation
  — the guest accepted and their microphone still could not start, while Mute
  (which only needed the message) appeared to work. Unmuting now goes through
  the same path as **Let them speak** (grant publishing server-side, then
  invite), the guest waits briefly for the grant before enabling the mic, and
  the People panel stops offering a mute toggle to someone who cannot publish at
  all: their row reads **View only**, shows the microphone as off (a
  participant with no microphone track is no longer shown as "unmuted" — that
  was true for every guest who joined muted) and offers **Let them speak**
  instead.

- **A participant who was already in the room now always gets a tile.** LiveKit
  only emits `ParticipantConnected` for people who join *after* you, and the grid
  was built from that event alone — so a client that joined after somebody who
  publishes nothing (a view-only webinar attendee, a guest with camera and mic
  off) never saw them: their tile only ever appeared if they published a track.
  Seen in a three-device webinar run: the Android attendee saw itself and the
  organizer but not the iPhone attendee, and the desktop (joining last) saw only
  itself. `connectToMeeting` now seeds the grid from `room.remoteParticipants`
  after connecting, through the same helper `ParticipantConnected` uses, and
  `src/lib/meetingTiles.test.js` fails if the seed loop disappears.

- **The Android launcher icon is VisualTalk's icon again.** The generated Android
  project still carried the placeholder icon from Tauri's project template, so
  every Android build installed Tauri's glyph on the home screen while iOS and
  desktop showed the real one (`tauri android init` writes the template icon and
  nothing replaced it — iOS had a sync script, Android did not).
  `scripts/sync-android-icons.py` now copies `src-tauri/icons/android/` into the
  generated project, `pnpm android:fix` and `pnpm android:init` run it, and
  `pnpm android:fix:check` (plus the CI Android job) fails if the icons drift
  again.

- **A red "another participant joined with the same identity" banner no longer
  appears after being admitted from the waiting room.** Admitting a guest sends
  them a fresh token and the app reconnected with it while the waiting-room
  connection was still open; a LiveKit server keeps one connection per identity
  and drops the earlier one, so the guest's own meeting was working while their
  previous connection was being kicked with `DUPLICATE_IDENTITY` — and that kick
  was shown in the meeting that had just joined fine (it also cleared its
  raised hands, recording notices and remote audio on the way). The old
  connection is now detached and closed *before* the new one connects, and a
  disconnect from a connection that has been superseded is ignored.

- **The bottom toolbar no longer covers the last row of video tiles.** The
  action bar floats over the meeting stage, and the video grid used to fill the
  whole stage underneath it — in a 3-person call the bar sat on top of the
  bottom tile on iPhone, Android and desktop alike (only the name chips were
  lifted clear of it). The grid now reserves the bar's height, so every tile is
  fully visible and the bar floats over the stage's background instead.

## [3.5.0] - 2026-12-30

### Added

- **Several meeting servers, and a picker when you schedule.** You can configure
  more than one LiveKit server under **Settings → Servers** — the local
  Docker stack, LiveKit Cloud, an on-prem one — each with its own URL, API key,
  secret and optional guest-token issuer, pick the default from a dropdown, and
  edit or delete the selected one. Scheduling
  a meeting asks which server to use; the choice is saved with the meeting, so
  starting it, copying its invite and showing its QR code all go to that same
  server. The meetings list and detail view show the server's name. An existing
  single-server configuration is migrated on first launch and keeps working
  unchanged.

- **Settings and dialogs behave like a native app.** Escape closes every dialog
  (Servers, Add/Edit contact, Schedule and the confirmation modals); the contact
  add **and** edit forms are modal windows that keep the contact list visible,
  and a contact added while scheduling is ticked straight away; deleting a server
  asks in an in-app confirmation instead of a system alert; a newly added server
  becomes the selected one; the Schedule dialog shows a server picker only when
  more than one server is configured; the toolbar's Cmd/Ctrl+M, +V, +S and +E
  shortcuts now actually work (ignored while typing); and the Settings tabs,
  section titles, field labels and device fallbacks are translated for FR and ES.

- **Test a server before saving it, and undo a delete.** The server dialog has a
  **Test connection** button: it asks the server (one authenticated LiveKit API
  call) with the URL, key and secret typed in the dialog — the stored secret
  when editing and left blank — and reports "Connection OK" or what is wrong:
  an API key the server does not know, a wrong secret, or a server it could not
  reach — so a typo is caught before a meeting fails. Destructive actions now
  offer an **Undo** for a few seconds: a deleted contact is re-added on request,
  and a deleted server is restored with its secret and default status (Rust
  keeps the removed profile in memory; the secret never crosses to the UI).

- **Paste the server setup block into the Add a server dialog.** The local setup
  script's `python3 scripts/livekit-local.py creds --copy` prints the three
  values the app asks for and copies the same `docker/.env` block to the
  clipboard; pasted into any field of the dialog it fills the server URL, API
  key and API secret in one go (the three values can still be pasted one by
  one).

### Changed

- **Two Settings tabs have clearer names.** "LiveKit" is now **Servers**
  and "Invitations" is now **Invitation delivery**.

- **The bottom bars float and let the content show through.** The meeting action
  bar and the mobile tab bar are now rounded pills inset from the screen edges,
  with the content blurred behind them, instead of opaque full-width bands — the
  look of the YouTube and WhatsApp mobile bars. In a call the bar **overlays the
  video**, so the participants' video is what blurs through it; tile name chips
  are lifted by the room the bar takes (`--vt-bar-lift`) and a bottom thumbnail
  strip is held above it, so nothing readable ends up under the bar. The
  in-meeting buttons lost their opaque chips for translucent ones, and the mobile
  chips shrank from 44 to 40 px so the eight-button Pro organizer toolbar still
  fits a 360-px-wide phone. The surface is `.vt-floating-bar` in `src/App.css`
  (it ships `-webkit-backdrop-filter` for the iOS 15 WKWebView target).

## [3.4.4] - 2026-12-27

### Added

- **Invitations say when they cannot leave your network.** If Settings → LiveKit
  points at a server on a private address — loopback, `10/8`, `172.16/12`,
  `192.168/16`, `169.254/16`, IPv6 loopback/ULA/link-local, `localhost` or a
  `.local` name — then copying an invitation, scheduling one, and showing its QR
  code all say so, instead of producing a link that only works for guests on the
  same Wi-Fi. The check lives in Rust (`is_local_network_url`) and travels with
  the invite objects, so the verdict is computed once and the UI never
  re-implements the address rules.

### Fixed

- **iPhone and iPad can reach a self-hosted server on a private address.** iOS
  refused cleartext `ws://` to any host other than localhost, so a meeting hosted
  on the office LAN or over a tailnet never connected on iPhone or iPad. Both
  plists now allow it (ADR 0021); the guest-token issuer's own cleartext rule and
  the DTLS-SRTP media encryption are unchanged.
- **A meeting window no longer opens blank, or hangs, on Windows.** The runtime
  webviews — the meeting window and the screen-share presenting frame — are now
  created on the main thread.

## [3.4.3] - 2026-12-24

### Added

- **Invitations can be scanned as a QR code.** Meeting rows, the meeting detail
  panel and the invitation email can now carry the invitation as a code, so a
  guest can join without selecting a 450-character link by hand. The code is
  rendered in Rust and the payload is the ordinary invitation link — no new
  credential type and no new link format.
- **Email invitations carry the code inline and as a file**, plus the plain-text
  link, so a client that blocks images still delivers a working invitation. The
  message says what to do with it ("on a phone, open the QR code and tap the
  link"). SMS invitations are unchanged.
- The code shown in the app is minted **separately and expires after one hour**,
  because a QR code is a picture: it is easy to screenshot, keep and forward. The
  copied link keeps its usual 24-hour (or meeting-based) expiry.



### Fixed

- **Chat writes across several lines.** The composer was an `<input type="text">`,
  which can never hold a newline — so Shift+Return did nothing and a long draft
  could not be laid out or reviewed before sending. It is now a textarea that
  grows to about five lines and then scrolls, with an explicit Return policy:
  Return sends, Shift+Return breaks the line, an autocorrect/IME Return never
  sends half-composed text, and a held or repeated Return is swallowed instead
  of re-publishing the draft (or typing a newline into the one it failed to
  send). Message bubbles keep the newlines. The mobile Return key reads "Send".
- **Android/iOS: the meeting toolbar is no longer cut off at the bottom.** The
  safe-area insets used to be padding on `html, body` while the meeting and
  dashboard shells were sized with `h-screen` (100vh) — the child was taller
  than the body's content box, so `overflow: hidden` clipped the footer's last
  rows behind the system navigation bar and the button labels disappeared. The
  insets now live on `#root`, the shells fill it (`h-full`), and the meeting
  footer and mobile tab bar own the bottom inset themselves.
- **Toolbar buttons fill the bar instead of the first two thirds of it.** The
  grid was hardcoded to 8/9 columns while Community renders 6 buttons on mobile
  (no screen share, no Record/Stream) and 7 on desktop, so labels truncated to
  "Mus…" / "Participa…" and a quarter of the bar stayed empty. The column count
  now follows the buttons that actually render, including the organizer-only
  Stream button.

### Internal

- `pnpm check:mobile-layout` (`scripts/check-mobile-layout.py`) measures the
  meeting and dashboard shells in headless Chrome at 370×768 with the system-bar
  insets written out as numbers, so neither failure above can come back
  unnoticed. `--before` renders the pre-fix rules and asserts they still
  overflow; a drift guard fails the check when the mirrored classes move.
- `chatComposer.test.js` pins the Return policy and `chatWiring.test.js` pins
  the textarea/policy pairing, so a "simplification" back to an `<input>` fails
  the suite instead of silently losing multi-line drafts.

## [3.4.1] - 2026-12-22

### Added

- **Contacts: select all, bulk delete, delete all, and CSV export.** Settings →
  Contacts now has a filter box, a "Select all" check-box with an
  indeterminate state, "Delete selected (n)" and "Delete all contacts" (both
  behind a confirmation, since the address book only exists on this device),
  plus "Export to CSV" — the same `name,email,phone` layout the importer reads,
  saved to `Downloads/VisualTalk/`, so the local book has a backup. The filter
  limits what "Select all" acts on but never deletes anything by itself. In the
  Schedule dialog the same controls tick contacts for the invitation; a
  contact without an address for the current delivery method stays
  unselectable, and Escape cancels an inline edit.

### Internal

- **Android builds: two Gradle-side traps fixed.** (1) `:app:rustBuildArm64Debug`
  failed with `A problem occurred starting process 'command 'pnpm''` because a
  **Gradle daemon keeps the environment it was started with** — the running one
  had the launchd default `PATH=/usr/bin:/bin:/usr/sbin:/sbin`, so pnpm, node and
  cargo were all invisible; `scripts/android-gradle-daemon.py`
  (`pnpm android:gradle`) stops the daemon so the next build inherits the
  caller's PATH, and every `android:dev*` / `android:build*` script now runs it
  first. (2) With pnpm reachable, the task then failed with
  `ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL × Command "tauri" not found`: Tauri
  generates `rootDirRel = "../../../"`, which resolves to `src-tauri/`, where no
  `@tauri-apps/cli` is installed (pnpm does not walk up directories like npm);
  `fix-android-project.py` now moves that working directory to the repo root and
  `--check` reports drift. Verified by rebuilding the Rust half for `arm64`.
- `pnpm android:device` (new `scripts/android-device-check.py`) names why adb
  cannot see a phone — nothing attached, `unauthorized` (RSA dialog unanswered),
  `offline` — and prints the platform-specific fix, including Motorola's USB
  preferences step and the `adb pair` wireless route. The `android:dev*` scripts
  run it with `--wait 30` before `adb reverse`, replacing the bare
  `adb: no devices/emulators found` with instructions. It also reports when
  macOS enumerates a USB device that adb does not, which separates "bad cable"
  from "USB debugging off".

### Fixed

- **Chat never reached the other side (regression since 3.4.0 builds).** Commit
  `be09153` (2026-12-08) rewrote the data-channel cleanup and dropped the
  matching `room.on(RoomEvent.DataReceived, …)` while keeping its `room.off()`,
  so no client subscribed to incoming data packets: each side echoed its own
  message locally and received nothing — chats, file transfers and E2EE key
  exchange all silently stopped crossing (group video was unaffected). The
  listener is back, `chatWiring.test.js` now fails if an unsubscribe loses its
  subscription, and a chat publish that fails (dead room, refused data channel)
  raises "Message NOT sent" instead of showing a bubble only the sender sees.
  **Builds made from this tree between 2026-12-08 and this fix carry the bug** —
  including the iOS 3.4.0 uploaded 2026-12-11 and the Play closed-test 3.4.0 —
  so both need a rebuild; 3.3.33 is unaffected.
- **Saved credentials could be silently deleted by the settings form.** Ticking
  "Remove saved credential" made the save delete the SMTP password (or Twilio
  token) and *discard* a password typed in the same pass, while reporting
  success — the next send then said "Save the SMTP password in Settings before
  sending email" with nothing to explain where it went. A typed value now
  always wins over the checkbox, the checkbox is disabled while the field has
  content (and unticks itself on typing), and the missing-credential message
  names where to re-enter it.
- **Invitation email: `535 5.7.8 Username and Password not accepted` (Gmail,
  Google Workspace, Microsoft 365).** A Google App Password is shown grouped in
  fours (`abcd efgh ijkl mnop`) and was sent to the server verbatim, which the
  server rejects; the grouping spaces are now dropped at send time, so an
  already-saved password is repaired without re-entering it. A credential
  rejection now also carries one actionable line naming the fix (Gmail: a
  16-character App Password; Microsoft 365: enable SMTP AUTH) instead of only
  the provider's raw reply, and Settings → Invitations explains the same thing
  next to the SMTP password field in en/fr/es. A rejected sign-in stops the
  batch on that channel: the rest of the invitations are reported as not sent
  rather than replayed as dozens of identical failures against the account.

## [3.4.0] - 2026-12-07

### Added

- **Saved contacts.** A local address book in Settings → Contacts (add, edit,
  delete) with bulk import from CSV (Gmail/Outlook-style exports) and vCard
  files, and a foldable list. The Schedule dialog now invites people by
  ticking contacts; a one-line quick-add still accepts typed or pasted
  addresses (comma / semicolon / newline separated) and the OS contact picker,
  as "not saved" rows you can promote to contacts with one click. Contacts
  never leave the device: they live in the app's settings file.
- **Pro: live RTMP streaming** (ADR 0002). An organizer-only Stream button with
  a destination dialog; every participant — including mid-stream joiners — sees
  a "being streamed" notice, and the meeting banner distinguishes recorded,
  streamed, or both. Testable locally with `scripts/rtmp-sink.sh`.
- **Pro: safety numbers and honest encryption scope.** Per-peer safety numbers
  to verify keys out of band, and precise labelling in the E2EE panel of what
  is encrypted (chat, files) and what is not (room control messages),
  including who has verified whom.
- Dev tooling: a media-E2EE Phase 0 probe panel (debug builds only) and a
  Faker-based fake-contacts CSV generator (`scripts/generate-fake-contacts.py`)
  for exercising the import.

### Fixed

- Streaming: the banner's second line now names a stream ("You started this
  stream") instead of a recording, and stopping a stream whose destination
  already dropped clears the toolbar state silently instead of raising a raw
  API error.
- Degenerate screen shares of the meeting's own window are refused; CSS
  layering restored; joining a meeting opens a single window.
- Presenting mode is gated to desktop platforms (it never worked on phones).
- The E2EE probe survives webviews with no WebRTC at all instead of hanging.

### Changed

- Support contact is now `support@visualtalk.app`; the public site no longer
  links the source repository.
- The downloads-page generator works without a GitHub login.
- `@tauri-apps/cli` bumped to ^2.13.0.

### Internal

- Decision records 0012 (media E2EE architecture on LiveKit SFrame), 0013
  (Linux WebKitGTK ships without WebRTC) and 0014 (Windows desktop GO), with
  the Phase 0 feasibility and macOS WebKit-stall reports.
- mediacore adoption reassessment: spike re-pinned to upstream `aaf0b74`
  (MIT relicense, M8 cluster, bundled relay) and gained E2EE / moderation /
  relay gates; the adoption decision stays *proposed*.
