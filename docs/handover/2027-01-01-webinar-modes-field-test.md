# VisualTalk — webinar mode field test (run 2027-01-01)

Covers what no unit test can prove: three real clients in one webinar room —
**macOS desktop as the organizer**, **iPhone** and **Moto G67 (Android)** as
**view-only attendees** — on the 3.6.0 work-in-progress (built from
`d6d9859..ac8c68b`).

Already proven by machine (do not re-test): 167 Rust tests (token grant
profiles, `InviteMode`, roster permission flags, permission-block
preservation), 90 Node tests (`tokenGrants`, whiteboard model, the
`meetingTiles` and `hostControlsWiring` static guards, theme-token guard),
`pnpm build`, i18n parity, `check:mobile-layout`.

**Result — 2027-01-01: PASS.** Webinar mode is verified live. Two bugs were
found on the way and fixed the same day (below). The launcher icon and the
system light/dark theme were confirmed in the same session.

## Checklist

- [x] **Schedule → Who can take part → Webinar attendee**, one link per guest,
      invite redeemed on iPhone and Android (`InviteMode::Webinar` in the token).
- [x] **View only room**: attendee header shows the *View only* chip;
      Unmute / Start Video do nothing; nothing is published.
- [x] **Organizer sees the attendees** with the *View only* chip in People.
- [x] **All three devices show all three tiles** — after fix 1 (below).
- [x] **Organizer Mute** → attendee shows *"You were muted by <organizer>."*.
- [x] **Let them speak** → guest gets the invitation → Accept → microphone
      opens → tiles and audio update on the other devices. After fix 2.
- [x] **Mute again → Unmute** → invitation again → Accept → mic back.
- [x] **Raised hand** reaches the organizer's queue; *Let them speak* from the
      panel answers it.
- [x] Launcher icon (Android) and system light/dark theme on all three devices.

## Bugs found and fixed during this run

1. **A participant already in the room had no tile** (`63f031d`). Android
   showed 2 tiles, the desktop 1, the iPhone 3. `livekit-client` only emits
   `ParticipantConnected` for participants who join *after* you ("it will not
   emit events for participants that are already in the room"), and a tile
   otherwise appeared only when a track arrived — in a webinar every attendee
   is silent, so the grid depended on join order. Fix: seed the grid from
   `room.remoteParticipants` after `connect()`; guarded by
   `src/lib/meetingTiles.test.js`.
2. **The organizer could mute a webinar attendee but not unmute them**
   (`ac8c68b`). The attendee's token has `canPublish:false`; Unmute only sent
   `YOU_MAY_SPEAK`, so accepting could not start the microphone — while Mute
   looked fine because it needs nothing but the message. Fix: unmute goes
   through `letThemSpeak` (grant `set_participant_can_publish` first, then
   invite), the guest waits up to 1.5 s for the right before enabling the mic,
   and the People row shows **View only** + **Let them speak** for anyone who
   cannot publish. Guarded by `src/lib/hostControlsWiring.test.js`. A
   participant with no microphone track is also no longer shown as "unmuted"
   (that was true for every guest who joined muted).

## Follow-up pass, same day — waiting room and whiteboard (owner, 2027-01-01)

- [x] **Waiting room** (`InviteMode::Lobby`): the guest lands on the *Waiting to
      be let in* screen (the screenshot of that screen is the acceptance
      evidence); People → *Waiting room* → **Admit** → the guest reconnects and
      joins. **Remove** is the deny path.
- [x] **Whiteboard on touch**: drawing with a finger, colours, clear.
- [x] **Late joiner** opening the board to receive an existing drawing (owner,
      same evening: "late joiner can see all what's drawn on the board").
- [x] **Attendee's board is view-only** (owner, same evening, screenshot: the
      board shows the organizer's drawing, **no pen swatches, no Clear**, and the
      line *"View only — speakers can draw. You can still follow the board."*).
      That is the `whiteboard.viewOnly` path added in `82812f7`.
      ⚠️ The **tightened rule** (`d1103f5`: organizer-only in *every* mode, not
      `canPublish`-based) is only proven by that screenshot if the build came
      from `d1103f5`. The distinguishing check is one ordinary guest in a
      **waiting-room** meeting opening the board: they must now be view-only —
      before `d1103f5` they could draw.

With that, all three features of the 3.6.0 gap list (webinar, waiting room,
whiteboard) have a live pass.

## Still open / by design

- ~~Design question left open: a view-only attendee can open the whiteboard and
  draw (the board is open to everyone). Should it be limited to speakers?~~
  **Decided 2027-01-01, then tightened the same evening: only the organizer
  draws.** First cut was `canPublish: false` (webinar attendees blocked); the
  owner found that in a waiting-room meeting every admitted guest could draw.
  Final rule: the **organizer** always, and in a webinar a **speaker after
  *Let them speak***; everybody else watches in every mode. The organizer's
  client announces itself (`WB_HOST`) and the granted speakers (`WB_SPEAKERS`)
  over the board topic — attributed to the packet sender — and strokes or clears
  from anyone else are ignored on receipt (`canDrawFor`), because a guest token
  still carries `canPublishData` for hands and chat.
- Known limits, by design: the organizer's device is the authority (closing
  the app leaves no one able to promote, mute or admit), and an invite is one
  mode — there is no webinar + waiting-room combination.

## Reproduce

`docker/` stack on the LAN (`LIVEKIT_BIND_ADDR=0.0.0.0`, `LIVEKIT_NODE_IP=<LAN IP>`,
`restart`), desktop on `ws://<LAN IP>:7880`, phones on the same network; one
scheduled meeting with mode *Webinar attendee*; organizer joins from the
desktop, guests redeem their links.
