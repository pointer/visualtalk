# 0024: Configured meeting servers (server profiles) and per-meeting choice

- Date: 2026-12-28
- Status: accepted

## Context

VisualTalk was bring-your-own-**one**-server: `livekit.json` held a single
`livekit_config` record (URL, API key, API secret, identity, optional guest
token issuer), and five readers resolved credentials from it independently
(`session.rs`, `commands/invites.rs`, `commands.rs`, `egress.rs`,
`hostcontrols.rs`). An organizer with more than one deployment — the local
Docker stack on their desk, LiveKit Cloud, an on-prem appliance — had to
overwrite the one record to switch, which silently changed what "start this
meeting", "copy invite", "show QR" and "record" resolved to.

Two properties of the existing design constrain any change:

- **The server is baked into every artifact at creation time.** An invite link
  carries `url=…` plus a token signed with that server's API secret (ADR 0004)
  or a capability for that server's issuer (ADR 0006); the QR code and the
  `.ics` URL carry the same link. A meeting cannot be silently re-pointed later.
- **Being the organizer is a capability.** ADR 0011: the app instance holding
  API credentials *for the meeting's server* administers it, and a URL guard
  keeps a guest with their own server from acting on someone else's room.

## Decision

- `livekit.json` holds a **server book** (`server_book`): a list of
  `ServerProfile` records (`id`, `name`, `url`, `api_key`, `api_secret`,
  `token_issuer_url`), a `default_server_id`, and the one host `identity`. The
  legacy `livekit_config` record is migrated once (copy-only, like the
  `settings.json` migration) into a single profile named after its host
  (`LiveKit Cloud`, `Local server`, or the hostname).
- **One resolver.** `servers.rs` owns the store and the two lookups every caller
  uses: `ServerBook::resolve(server_id)` for an explicit choice (`None` = the
  default) and `ServerBook::resolve_for_url(room_url)` for a meeting already in
  flight. A URL that matches no usable profile answers nothing — never a
  different deployment. `normalize_server`/`same_server` moved there from
  `hostcontrols.rs`.
- **The choice is per meeting, not a global switch.** `ScheduledMeeting` gains
  `server_id` and a `server_name` snapshot; `create_meeting_invite` takes an
  optional `server_id` and returns the server it used; `schedule_meeting`
  persists both; `get_host_meeting_data`, `get_meeting_invite`,
  `create_qr_invite`, `get_meeting_session` take an optional `server_id` and
  fall back to the default when it is absent (every instant meeting, every
  meeting scheduled before this change).
- **Host controls generalise the ADR 0011 guard** from "the stored server
  matches the room" to "a configured server matches the room" (via
  `resolve_for_url`). Egress resolves credentials by the meeting's LiveKit URL
  (`meeting_url` on the egress requests) so a room on a non-default profile is
  never recorded or streamed through another deployment.
- **UI.** Settings → **Servers** replaces the single LiveKit form: an
  **Audio/Video server** picker (a native `<select>`, the same widget as the
  Audio & Video device pickers — the chosen entry is the default server) and one
  action row in the order **Add Server**, **Edit**, **Delete**, all aimed at the
  selected server (Add Server and Edit open a modal dialog), plus the host
  identity. The Schedule dialog gets a server picker
  (default preselected, LAN-only advisory per server); the meetings list and
  detail view show the server's name. API secrets still never
  cross IPC — the view reports `api_secret_configured` (ADR 0004 unchanged).
- **Labels.** The Settings tab formerly titled "LiveKit" is "Servers";
  the one formerly titled "Invitations" is "Invitation delivery" (the section's
  own heading). The `settings.livekit*` i18n keys are kept, retitled.

## Consequences

- A server can only be removed while nothing needs it: links already sent keep
  working while the deployment is up, but starting/copying/QR from this device
  needs its credentials, so deleting the profile makes those fail loudly.
- Removing the default promotes the first remaining server; deleting the last
  one returns the app to "no meeting server configured" (fail-closed, as before).
- `resolve` refuses a profile missing URL, key or secret, so a half-filled row
  can never sign a token.
- CSV export (`export_meetings_csv`, Pro) gains `server_id` and `server_name`.
- `test_server` probes the credentials typed in the dialog (`list_rooms` over the
  LiveKit HTTP API, using the stored secret when editing and left blank) without
  saving them. `restore_server` undoes the last `delete_server` from a
  process-local slot in `AppState`: the removed profile — API secret included —
  stays in Rust and is never sent back to the webview.
- Meetings created before this change carry `server_id: ""` and resolve as the
  default server — the old behaviour.
- The `site/how-to` step 3 copy (EN + FR, JSON-LD and prose) and `llms.txt` are
  updated in the repo; publishing them (`pnpm cf:site`) must wait until the
  release that ships this rename is live, so the site never describes a UI that
  is not shipped yet.
