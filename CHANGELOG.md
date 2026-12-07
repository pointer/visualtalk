# Changelog

Notable changes per release, user-visible first. This file starts at 3.4.0;
everything earlier lives in the git history and the `v*` tags
(`git tag --list 'v*'`). Editions: items marked **Pro** ship only in VisualTalk
Pro; unmarked items ship in every edition.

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
