# Decisions

Durable project decisions for VisualTalk. This is the short record of why the repo is
shaped the way it is, so a new session does not re-open settled questions.

## When to add one

- A rule in `AGENTS.md` or `Guidance.md` changes.
- A dependency, tool, or external service is added for a non-obvious reason.
- A security, permission, licensing, or platform assumption changes.
- A previous decision is reversed.

## Format

One file per decision: `NNNN-short-title.md`.

```text
# NNNN: Title

- Date: YYYY-MM-DD
- Status: accepted | superseded by NNNN

## Context
What forced the decision.

## Decision
What we chose.

## Consequences
What follows, including what we deliberately gave up.
```

Keep entries short. Link the PR or commit when there is one. Do not edit an accepted
decision to change its meaning; add a new one that supersedes it.

## Index

- [0001](0001-tooling-and-mcp-policy.md) — Tooling and MCP policy
- [0002](0002-streaming-edition.md) — Streaming is a Pro, organizer-only feature on the configured LiveKit server
- [0003](0003-translation-architecture.md) — Pro live translation architecture & store policy (superseded by [0009](0009-live-translation-withdrawn.md))
- [0004](0004-individual-livekit-invites.md) — Rust-minted individual LiveKit invites
- [0005](0005-provider-backed-invites.md) — Provider-backed email and SMS invitations
- [0006](0006-optional-guest-token-issuer.md) — Optional external guest-token issuer
- [0007](0007-clickable-invite-links.md) — Clickable invite links (`visualtalk://` deep links)
- [0008](0008-pro-feature-gates.md) — Pro edition gates — recording, backgrounds, AI assistant
- [0009](0009-live-translation-withdrawn.md) — Live translation withdrawn
- [0010](0010-mediacore-sfu.md) — Adopt mediacore as the primary SFU for desktop (proposed; see [adoption roadmap](../mediacore-adoption-roadmap.md))
- [0011](0011-organizer-role-and-host-controls.md) — Organizer role is credential-based; mute/remove/raised hands are free in every edition
- [0012](0012-media-e2ee-architecture.md) — Media E2EE (Pro): LiveKit SFrame with app-supplied worker, e2ee-pro-wrapped room keys, per-room capability negotiation; macOS gated on the WebKit stall fix
- [0013](0013-linux-webrtc-gap.md) — Linux desktop: WebKitGTK ships without WebRTC (`ENABLE_WEB_RTC` is off by default upstream and Debian/Ubuntu, Fedora and Arch leave it off), so no calls and no media E2EE there; capability negotiation gains a third `no-webrtc` state
- [0014](0014-windows-media-e2ee-go.md) — Windows desktop measured **GO** for media E2EE (WebView2 156 in the real Tauri shell, on the standard `RTCRtpScriptTransform` path, not the legacy insertable-streams fallback); joins ADR 0012's rollout as the first desktop shell
- [0015](0015-blockchain-not-adopted.md) — Blockchain not adopted for identity, key directory or audit trails; the audit need is the "compliance packaging" roadmap item, met by an HMAC-authenticated meeting record with customer-side anchoring
- [0016](0016-local-logging.md) — Local logging with a user-controlled file switch, off by default (accepted; not implemented)
- [0017](0017-integration-surface.md) — Integration surface: deep links now, no embedded REST API until a named consumer exists
- [0018](0018-background-blur-segmentation.md) — Background blur runs a MediaPipe selfie segmenter, Pro-only and lazily loaded (person stays sharp, ~14 MB WASM in Pro bundles only)
- [0019](0019-qr-invite-handoff.md) — QR handoff for invitations: rendered in Rust, inline + attached in the invitation email, on-screen codes minted with a one-hour TTL; the payload stays the ordinary invite link
- [0020](0020-on-prem-appliance.md) — On-prem LiveKit appliance for remote guests (**the headline capability**): we own the edge and the verdict, LiveKit stays the SFU; phased, accepted only after a real-network spike
- [0021](0021-ios-cleartext-self-hosted-servers.md) — iOS may connect to cleartext self-hosted servers (`NSAllowsArbitraryLoads` in both plists); release-Android cleartext parity is a named follow-up
- [0022](0022-no-bundled-vpn-client.md) — No bundled VPN client: a tunnel is a per-OS native extension Tauri cannot create, and it re-opens the ANSSI/store gates while the real privacy gap is SFU plaintext (ADR 0012). Path B (the customer's own tunnel) stays the answer; relay-only ICE scoped, not decided
- [0023](0023-companion-vpn-client.md) — Standalone companion VPN client (proposed, **deferred to the 2027 Pro build phase**): what the tree already has (the appliance is a WireGuard server; the QR is documented but unimplemented), the differentiators, the ten-workstream cost table (≈54–84 person-days, revised for Tauri), the Tauri precedent (Firezone, EasyTier, floppa-vpn, TAURI-VPN-PLUGIN), P0 + kill criteria, open questions, and prior art (ANet + nostr-vpn: what to reuse, what to avoid, the France-exclusion precedent)
- [0024](0024-server-profiles.md) — Configured meeting servers: a server book in `livekit.json` (legacy single server migrated), per-meeting server choice stored on the scheduled meeting, one resolver for token/invite/egress/host-control credentials, Settings → Servers list + Schedule picker
- [0025](0025-no-browser-guest-join.md) — No browser guest join (**proposed**): the guest installs the app; a browser page needs someone to hold the API secret plus HTTPS/WSS the on-prem deployment does not have, and a web bundle would publish the private E2EE source; the "guests install nothing" trade is the operator's domain/Nginx/app server; reopen triggers named
- [0026](0026-agpl-community-edition.md) — Community Edition licensed **AGPL-3.0** instead of PolyForm Noncommercial (owner decision 2027-01-02): the buyer we name could not legally run CE while the AGPL competitor is free; Pro + a commercial CE licence stay as the dual-licence path; gated on a CLA/DCO and on counsel's App Store answer; EULA stops restricting use; ~30-file sweep listed
