# Feature gap vs MiroTalk LK — can we add the same features?

**Status 2027-01-01: items 1, 2 and 3 are VERIFIED LIVE.**

- **1 · Webinar mode** — three-device run (macOS desktop organizer, iPhone +
  Moto G67 view-only attendees): invite → View only room → all three devices
  show all three tiles → organizer mute → **Let them speak** → invitation → mic
  opens → mute/unmute again.
- **2 · Waiting room** — the guest lands on the *Waiting to be let in* screen;
  People → Waiting room → **Admit** reconnects them into the meeting.
- **3 · Whiteboard** — finger drawing on a phone, colours, clear, and a late
  joiner receiving the existing drawing. Drawing rights were tightened after the
  first pass: **the organizer draws** (attendees watch in every mode); in a
  webinar a speaker gets the pen once the organizer lets them speak.

Run log + the two bugs found on the way (tile seeding, unmute grants):
`docs/handover/2027-01-01-webinar-modes-field-test.md`. Captions (4) still need
the ADR; 5–8 stay refused for the reasons below. The verdicts and costs are kept
as written before the work started.

**Shipped 2026-12-31: items 1, 2 and 3** (per-guest invite modes
`InviteMode::{Open,Webinar,Lobby}` minted into the guest's token in
`token.rs`; `hostcontrols::set_participant_can_publish` and
`hostcontrols::admit_participant`; the `vt-whiteboard` data-channel board with
`lib/whiteboard.js`, `lib/useWhiteboard.js`, `components/Whiteboard.jsx`).

Date: 2026-12-31. Question: a closed-test tester pointed at
[MiroTalk LK](https://github.com/miroslavpejic85/mirotalk-lk) (see
`Business Plan/market-section.md` §3) — **whiteboard, live captions, waiting
room, webinar mode, SSO, webhooks, HTTP API, scaling.** What can VisualTalk add,
at what cost, and what should it refuse to add?

## The constraint that decides every row

**VisualTalk has no app server.** The organizer's device holds the LiveKit API
key/secret (`ServerProfile.api_secret`, never returned to the UI — ADR 0004) and
signs each participant JWT in Rust (`src-tauri/src/token.rs`). The only HTTP
surface in the repo is the optional `packages/guest-token-issuer` (`GET /health`,
`POST /v1/token`; ADR 0006), and ADR 0017 already decided: **no embedded REST
API** while no consumer is named, **no hosted control plane inside the app** —
integration belongs beside the LiveKit stack.

MiroTalk LK ships the features below *because* it has that server: a Node app
holding `LIVEKIT_API_SECRET`, host sessions (`HOST_USERS`, `SESSION_SECRET`),
OIDC, Redis state, webhooks and an HTTP API. Every "yes" below is the client-side
equivalent: authority on the organizer's device, over LiveKit's own service API
(which we already call: `livekit_api::services::room::RoomClient` in
`src-tauri/src/hostcontrols.rs`).

| # | Feature | Verdict | What it needs | Estimate |
| --- | --- | --- | --- | --- |
| 1 | **Webinar mode** (view-only attendees) | **Yes — first** | Attendee grants with `can_publish=false` in `token.rs`; host promotes a raised hand with `RoomClient::update_participant` (already a dependency); UI toggle + attendee "view-only" state | **1–2 days** |
| 2 | **Waiting room** | **Yes** | Guest token `can_publish=false`, `can_subscribe=false`; host lists them (`list_room_participants` exists) and admits with `update_participant`, denies with `remove_participant_from_room` + `revoke_token_ts` | **2–3 days** |
| 3 | **Whiteboard** | **Yes — client-side only** | New in-meeting overlay + a `vt-whiteboard` data-channel topic (we already use `vt-chat`, `vt-file`, `vt-hand`, `vt-host-control`, `vt-recording`); vector strokes, snapshot for late joiners; no Rust change unless we want PNG export | **1–2 weeks** |
| 4 | **Live captions** | **Yes, with an ADR** | STT somewhere: self-hosted Whisper on the organizer's server (revives the deleted `translation` docker profile / `docs/whisper-service-contract.md`) or an OpenAI-compatible endpoint from the organizer's machine (same shape as `ai.rs`). Audio capture is the hard part | **1 week (provider) / 2 weeks (self-hosted)** |
| 5 | **SSO (OIDC)** | **No — architecture** | Needs an identity provider *and* a relying party that validates assertions and decides who gets a meeting token. That is an app server with a user database — the thing this product does not have. A client-held `client_secret` is not an option | — |
| 6 | **HTTP API** | **No — already decided (ADR 0017)** | An embedded REST listener is a room-admin surface, desktop-only, unreachable on mobile, and no consumer is named | — |
| 7 | **Webhooks** | **No for the client** | LiveKit itself emits room webhooks (`webhook:` in `livekit.yaml`) and `livekit-api` ships a `webhooks.rs` verifier — the customer configures their own server and receiver. Our app has nothing listening | — |
| 8 | **Scaling** | **N/A — not a client feature** | Nothing of ours runs server-side, so there is nothing to replicate. Scaling is LiveKit server config (multi-node + Redis, regions); the client already takes any number of servers (ADR 0024) | **docs only** |

## The two that are cheap and were hiding in plain sight

**1. Webinar mode.** Raised hands, the FIFO queue, `SpeakInvitationDialog` and the
`vt-host-control` topic already exist (ADR 0011) — and today a guest token always
carries `can_publish: true` (`token.rs`), so "let them speak" is a *social*
control, not an enforcement: any guest who opens their mic would publish. A
webinar is: mint attendee tokens with `can_publish=false`, then have the host
call `update_participant` with `canPublish=true` when they invite a raised hand
(the same call can lower it again). That also makes the existing control honest
in normal meetings.

**2. Waiting room.** The JWT grants cover it already: `VideoGrants` (livekit-token
0.3) carries `can_publish`, `can_subscribe`, `can_publish_data` **and** `hidden`
("participant is not visible to other participants"), and the service API's
`ParticipantPermission` has the same three plus `hidden`. So the guest's token is
minted with `can_publish=false, can_subscribe=false, hidden=true`: they connect,
see a "waiting to be admitted" screen, no media arrives, and the other guests do
not see them — while the organizer's `list_room_participants` (API-side) does.
Admitting is `update_participant` with the permissions flipped to true and
`hidden` cleared; denying is the existing `remove_participant_from_room` (with
`revoke_token_ts`, so the invite dies too). Note the invite token is baked into
the link at creation (`invites.rs`), so the mode has to be chosen when the
invitation is created (or the link re-minted), not at join time.

**The honest limitation of both:** the authority is the organizer's device, not a
server. If the organizer closes the app, nobody can be admitted — the same
property mute-all and remove already have. Say so in the UI and the docs.

## Whiteboard — the one a tester would actually notice

Pure front-end: a canvas overlay in the meeting, strokes as vector ops sent on a
`vt-whiteboard` topic, replay on request for late joiners (the raised-hands
replay is the pattern), a clear action, optional PNG export. Do **not** embed
Excalidraw: it is React and megabytes, and `why-tauri` sells small. A plain
canvas with pen/colour/thickness/clear/undo is a day's work; the sync, replay,
i18n and mobile layout are the rest.

## Captions — the one that reopens a decision

ADR 0009 (2026-11-20) withdrew in-app translation *and* the Whisper container:
iOS/Android translate speech at OS level, and the in-app side was never finished.
Captions are a different product (the meeting's own speech, not translation), but
reinstating them needs a new ADR, because:

- **Where the audio is transcribed.** The organizer's own server (Whisper
  container or a LiveKit agent) keeps it self-hosted and can see all tracks; a
  client-side provider means each machine uploads the audio it receives to a
  third party. Default must be off, and the choice explicit.
- **The cheap client path already has a shape**: `ai.rs` talks to any
  OpenAI-compatible `/chat/completions` with a user-supplied `base_url` (a local
  Ollama is the example). Whisper-compatible servers expose
  `/v1/audio/transcriptions`, so the same settings pattern covers local-first
  STT.
- **Cost on the client**: live captions need audio from every remote track
  (WebAudio tap) on the device doing the transcribing — real CPU/battery, which
  cuts against the `why-tauri` claim unless it is opt-in and visibly off.

## What stays out, and why (write it down once)

- **SSO / accounts.** The absence of an account system is a feature we sell
  (`PRIVACY.md`, positioning). Adding OIDC means a server that holds identities —
  a different product (the ADR 0017 "hosted control plane beside the LiveKit
  stack" pattern). If a regulated buyer needs SSO, the answer is their LiveKit
  server plus their IdP-gated token issuer, not VisualTalk.
- **HTTP API / webhooks.** Same answer, already recorded in ADR 0017, including
  the pre-agreed guardrails if a named consumer ever appears. LiveKit's own
  webhook configuration is the supported path.
- **Scaling.** Nothing to do in the client. If a docs page is wanted, it is a
  LiveKit-server page in `docs/on-prem-livekit-remote-guests.md`'s family.

## Recommended order (and what not to confuse it with)

1. **Webinar mode** — cheapest, uses APIs already in the dependency tree, and
   closes a real hole in "let them speak".
2. **Waiting room** — same machinery, one more screen.
3. **Whiteboard** — the visible parity item, no backend.
4. **Captions** — only with an ADR, local-first, default off.
5. **Nothing** for SSO / HTTP API / webhooks / scaling.

This order follows "do not race on features" (`Business Plan/market-section.md`
§3): 1–2 are small and make existing controls correct, 3 is user-visible and
cheap, 4 is a product decision. **None of them fixes the reason the tester
bounced**: he could not tell what the app was, and his alternative installs
nothing. Those remain the two open items: a first-run screen, and an ADR-level
answer on browser guest join.

