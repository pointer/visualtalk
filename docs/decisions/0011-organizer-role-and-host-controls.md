# 0011: Organizer role and host controls

- Date: 2026-11-30
- Status: accepted

## Context

VisualTalk had no notion of who runs a meeting. Every participant got the same
token grants (`token.rs`: `roomJoin`, `canPublish`, `canSubscribe`,
`canPublishData`), the external guest-token issuer minted guests the same grants,
and the only moderation tool was `set_participant_blocked` — a *local view
filter* whose own doc comment admitted "it cannot remove them from the room,
because only the organizer holds that authority on the LiveKit server". So an
organizer could not mute a room that would not stop talking, and could not remove
an abusive guest at all.

Two constraints shaped the design:

- `livekit-client` 2.23 exposes **no** host-control API — no `removeParticipant`,
  no remote mute. Only the server API can do this, which means Rust.
- LiveKit enforces *mute* server-side but treats *unmute* as opt-in
  (`room.enable_remote_unmute`, off by default on self-hosted servers), and a
  participant who joined with the microphone off has no audio publication for the
  server to act on.

## Decision

**Organizer = the app instance holding LiveKit API credentials for the server this
meeting runs on.** VisualTalk is bring-your-own-server, so this is a capability
check rather than a flag anybody sets: the organizer's app has the API key and
secret in `livekit.json`; a guest only ever has a participant token. `hostcontrols.rs`
additionally requires the stored server URL to match the meeting's URL, so a guest
who has their *own* LiveKit configured can never administer someone else's room.
The UI uses this only to decide what to show — every command re-checks, and
LiveKit's per-request `roomAdmin` grant is the real authority.

Host controls go in Rust (`src-tauri/src/hostcontrols.rs`, mirroring `egress.rs`)
over `livekit_api::services::room::RoomClient`: `get_meeting_role`,
`list_room_participants`, `mute_all_participants`, `mute_participant`,
`remove_participant_from_room`. No new dependency; `token.rs` is unchanged.

**They are free in every edition.** Moderation is safety tooling, in the same
category as report & block, which ADR 0008 deliberately keeps free for Apple UGC
guideline 1.2. Gating them would leave Community organizers unable to run their
own meetings and force a store-listing and EULA re-sync for no differentiation
gain — the organizer already has full server admin outside the app.

**Mute and unmute are two layers, because neither works alone.** The server call
is authoritative (the SFU stops forwarding); a `vt-host-control` data-channel
message (`MUTE_ALL` / `YOU_ARE_MUTED` / `YOU_MAY_SPEAK`) is what makes the other
person's device and UI agree. "Let them speak" therefore sends the invitation
first and attempts the server unmute as a best-effort extra.

**Unmuting somebody always needs their consent.** The invitation renders a dialog
and only accepting calls `setMicrophoneEnabled(true)`. A remote unmute that opens
a microphone silently would flip the OS recording indicator with no local
explanation. There is deliberately **no "unmute all"**.

**Removal revokes the token.** `remove_participant_from_room` passes
`revoke_token_ts = now`, so the 24h token in the guest's invite link stops
working and `disconnectReasons.js` tells them the invite is dead instead of
inviting a rejoin loop.

**Raised hands are a queue, not a badge.** `raisedHands` now carries
`{ identity, tileId, name, at }`, sorted FIFO, attributed to the *packet sender*
(never to an identity claimed in the payload), replayed to late joiners, and
surfaced in three places: a persistent strip under the meeting header, the
Participants panel, and a count on the floating presenting bar — because screen
sharing hides the grid and is exactly when hands go up.

## Consequences

- Two bugs in the existing raise-hand path were fixed as a prerequisite: the tile
  badge compared stored identities against display *names* (so it never
  rendered), and grid-mode tiles were never passed `raisedHands` at all.
- Self-hosted servers that want server-side remote unmute must set
  `room.enable_remote_unmute: true`; `docker/livekit.yaml` now does, and
  SUPPORT.md tells other deployments how. Without it the invitation still works.
- `MutePublishedTrack` needs the `roomAdmin` grant, which `RoomClient` signs per
  request from the API key — so no participant token gains admin rights.
- Host-control data-channel messages are plaintext metadata. Pro E2EE covers chat
  and files only, so PRIVACY.md now says so explicitly, as it already does for
  recording notices.
- Remote participants' roles cannot be known authoritatively; the `guest-`
  identity prefix drives a display chip only and is never a permission input.
- Two organizers in one meeting are possible and correct: both hold credentials
  for the same server, which is LiveKit's own model.
