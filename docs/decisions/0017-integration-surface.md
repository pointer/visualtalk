# 0017: Integration surface — deep links now, no embedded REST API

- Date: 2026-12-21
- Status: accepted

## Context

A REST API (or "something similar") was considered for driving the app from other
software. The constraints that decide it:

- **Bring-your-own-server** (`README.md`): the app ships no default LiveKit server and no
  embedded credentials. The only HTTP API in the repo is the optional
  `packages/guest-token-issuer` (ADR 0006): `GET /health`, `POST /v1/token`,
  loopback-bound by default, HMAC-authenticated invite capability, per-invite token caps,
  per-address rate limiting.
- **Existing structured surfaces:** Tauri IPC (commands), one push channel
  (`visualtalk://state-change`, a tagged `VtEvent` enum in `src-tauri/src/events.rs`), and
  `visualtalk://` deep links (ADR 0007) for OS-driven entry.
- **Some commands are privileged:** `hostcontrols.rs` administers a room (mute/remove) and
  `egress.rs` starts recording/streaming on the organizer's own LiveKit server. A local
  listener is therefore not a convenience API; it is a room-admin surface.
- **Mobile is a shipped target** (iOS 3.4.0 live 2026-12-12; Android in closed test), where
  a listening socket cannot run in the background. An in-app HTTP API would be
  desktop-only and break the platform parity the project spent December achieving.
- **`tauri-plugin-localhost` is not an API.** It serves the frontend's assets over a
  localhost TCP port, and its own documentation warns of "considerable security risks".
- **Dependency reality:** `hyper` 1.12 and `tower` 0.5 are already in `Cargo.lock`
  (transitively); `axum` is not.
- **No consumer has been named** (owner, 2026-12-21).

## Decision

1. **`visualtalk://` deep links are the external trigger surface.** Adding *actions* (new
   query parameters parsed by `parse_invite_link` and friends) needs no new scheme
   declaration, no new dependency, and works on all five platforms. The four-place scheme
   sync (ADR 0007, Guidance.md) only applies to new schemes/hosts.
2. **Do not embed a REST/HTTP API in the app until a named consumer exists.** If one is
   named, these guardrails are pre-agreed and not negotiable:
   desktop-only (`#[cfg(desktop)]`); `127.0.0.1` only; bearer token minted with `rand` and
   stored `0600`; `Host` validated against DNS rebinding; no CORS headers; opt-in and off
   by default; every request logged under ADR 0016's redaction rules; write endpoints
   reusing `hostcontrols`' same-server guard (`normalize_server` / `same_server`); and a
   documented endpoint list that never includes secrets, peer keys, chat or file content.
3. **No hosted control plane inside the app.** Multi-user/team integration belongs beside
   the LiveKit stack, following ADR 0006's pattern, so credentials that grant room
   administration never live on user devices.
4. **For agent/LLM integration, a local MCP server over the existing command layer is the
   preferred shape**, under ADR 0001's privacy bar (ADR 0001 rejected remote source
   indexing for a privacy-first product; the same bar applies to meeting data).
5. **Any HTTP API must never expose plaintext chat/files, E2EE key material or
   `api_secret`** — it would contradict the EULA / PRIVACY.md E2EE claim.

## Consequences

- Nothing is built now; the question is settled until a consumer appears, which is what
  this record exists to prevent re-litigating.
- Reopening requires all of: a named consumer, a new ADR superseding this one, the
  guardrail checklist above, and dependency discipline (`axum` or a hand-rolled hyper
  server is a new crate family → `pnpm notices` + `pnpm license:check`).
- A desktop-only API would create feature divergence with mobile. If it ever exists, state
  that in `SUPPORT.md` / docs instead of silently omitting the feature.
- Deliberately given up: convenience for hypothetical script consumers, and the illusion of
  API parity across platforms.
- `VtEvent` maps 1:1 onto an SSE stream — the single tagged enum was chosen for exactly
  this kind of fan-out, so an event feed is the cheapest part of any future loopback API.
- **Logging (ADR 0016) lands first** on purpose: it turns "what would a script actually
  need?" from speculation into something answerable with evidence from real sessions.

Related: [0001](0001-tooling-and-mcp-policy.md) (MCP/privacy bar),
[0006](0006-optional-guest-token-issuer.md) (the server-side API pattern),
[0007](0007-clickable-invite-links.md) (deep links),
[0011](0011-organizer-role-and-host-controls.md) (privileged room administration),
[0016](0016-local-logging.md) (redaction rules).

