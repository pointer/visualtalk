# 0020: On-prem LiveKit appliance — remote guests as the headline capability

- Date: 2026-12-25
- Status: proposed — **accept only after P1 passes on a real network**

## Positioning — this is the best seller

Every alternative either hosts your media or hands you a wiki page:

- **Cloud vendors** (Zoom, Teams, Meet) cannot put the media server in your
  building at all.
- **Self-hosting projects** (Jitsi, LiveKit) do — and then leave the operator to
  assemble DNS, TLS, port forwards, ICE and TURN alone. It works only if you
  already know the answer.

"Your server, in your building, and their phones actually join — with a verdict
that says so" is the capability we can sell and nobody productises. It is also
the half our client already covers: per-guest tokens, invitations, QR codes. The
missing half is the edge and the proof.

So this is a **headline capability, not a footnote**: it turns "we also speak
LiveKit" into "your media never leaves your premises and your staff can still
join from a car park on 4G".

## Context

- **2026-12-24 incident**: the office stack advertised a private address with no
  TLS and no TURN. Remote guests never arrived, the server log stayed *empty*
  (no auth error — nothing arrived at all), and nothing in the product said why.
  The test was cancelled rather than fixed. Trap recorded in
  `docs/agent-playbook.md` §6.4.
- **Knowledge now exists**: `docs/on-prem-livekit-remote-guests.md` (two doors,
  N-T-P-T, both runbooks, capacity, failure catalogue) and
  `src-tauri/examples/livekit_preflight.rs`, the §7 ladder as a command, verified
  against four endpoint shapes (hosted, office LAN, bad DNS, closed port).
- **The company's answers**: public IP **yes**; a VPS "maybe"; audience
  **mostly staff**, some external guests; scope **internal tool first**.
- **Constraints inherited from the repo**: one TLS stack on purpose (`native-tls`,
  see `src-tauri/Cargo.toml`), no sidecar plumbing today, mobile can never run a
  bundled binary, and the `docker/` stack is a dev loop (`devkey`, no TLS, no
  TURN) that must never be the shipped artifact.

## Decision

1. Build an **internal appliance tool** (`visualtalk-onprem`), not an app
   feature: it is operated by IT on the server, not by the meeting organizer.
2. **LiveKit stays the SFU.** Upstream binary, Apache-2.0, as today. ADR 0010
   (mediacore) is unaffected and still gated by its own entry criteria — a Rust
   SFU would *not* remove the edge work this ADR is about.
3. **We own the edge and the verdict, not the crypto plumbing.** TLS termination
   is delegated to Caddy or to LiveKit's own TLS; hand-rolling ACME in Rust would
   introduce a second TLS provider and needs its own ADR. TURN is LiveKit's
   built-in TURN unless it is proven unable to serve TLS on 443.
4. **The preflight is a product surface**, not a dev script: the appliance's
   `verify` subcommand is the same ladder, and the appliance is only "ready" when
   `verify` says so.
5. **Never half-work silently.** If the deployment cannot be reached (CGNAT, no
   public IP, blocked ports), the tool reports the layer and the alternative —
   it does not start a server that quietly fails at join time.

## Phases and exit criteria

| Phase | Scope | Exit criterion |
| --- | --- | --- |
| **P0 — done** | Decision inputs (public IP, audience), `docs/on-prem-livekit-remote-guests.md`, `livekit_preflight` verified on four endpoint shapes | knowledge and diagnosis exist |
| **P1 — spike** | Run Path A **by hand** on the company network: DNS → Caddy `wss://` → forward 443/7881/7882 → `use_external_ip: true` → TURN → **a phone on cellular joins with audio and video** | **this ADR moves to accepted**, or the shape changes (VPS relay / VPN-only) |
| **P2 — appliance MVP** | `visualtalk-onprem init\|start\|stop\|status\|verify`: config generation (`use_external_ip`, port plan, Caddyfile), supervision of `livekit-server` + Caddy, secret generation, `verify` = preflight + guided cellular test | one command brings a host from nothing to "verify green", on a clean VM |
| **P3 — operable** | Distribution (single archive + systemd unit / launchd), log collection, certificate-renewal health in `status`, TURN sizing note, upgrade path that never touches LiveKit's data dir | a non-author can operate it from the doc alone |
| **P4 — commercial decision** | Whether this ships inside Pro, as a paid add-on, or free to win the beachhead; whether the desktop app gains a "Server" view reading `status`/`verify` (Tauri sidecar, desktop only) | a separate ADR |

P1 comes first on purpose: it is two hours of work, and if it fails, every later
phase is wasted. Nothing about the failure mode is theoretical — we already lost
a test to it.

## Non-goals

- Replacing the SFU (ADR 0010 keeps its own gates), media E2EE, a web client,
  multi-node clustering, or offering hosted service ourselves.
- Hand-rolled ACME/TLS, or a second TLS provider in the Rust tree.
- Bundling a VPN: Path B stays a documented, supported alternative for
  staff-only deployments — not something the appliance installs.
- Running inside the mobile app. Phones consume invitations; they never host.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Office behind CGNAT — no public IP despite "we have one" | `init` checks the WAN address against the advertised one; if they differ, it stops and points at the VPS-relay or VPN option (§4 of the runbook) |
| Certificate expiry becomes a silent 90-day outage | `status` reports days remaining; renewal failure is a red line, not a log line |
| TURN relaying video doubles server egress | capacity note in the runbook; `status` suggests when a relay is saturated |
| An internal tool that a customer runs is a *product* | blast radius stays small until P4; the tool is documented as unsupported before then |
| Exposing a media server widens the attack surface | no `devkey`, default-deny firewall doc, TURN long-term credentials, upgrade path |
| Export/ANSSI paperwork | standard TLS is not a new crypto primitive, but any customer-facing distribution re-checks `docs/export-compliance-pro.md` |

## Open questions (for P1/P4)

- Is a **VPS relay** worth productising as the fallback for CGNAT offices, or is
  "move the SFU to the VPS" the better offer?
- Who operates the appliance at the customer: their IT, or us under support?
- Pricing: part of Pro, a paid add-on, or free to win the sovereign-cloud
  beachhead?
- Does the desktop app ever show server health, or does that stay in the tool?

## Consequences

What follows, including what we give up:

- A **second artifact with its own cadence**: the appliance is not in the
  desktop/mobile release train, has no store review, and is documented separately.
  Its version must be readable (`status`) so support threads can quote it.
- **We inherit our edge's failure modes** — Caddy's renewal, LiveKit's TURN, the
  customer's firewall. The mitigation is that `verify`/`status` blame the layer
  instead of the person.
- **TURN bandwidth is the customer's line**, not ours: relaying video can double
  server egress. If the tool does not surface it, the first busy meeting becomes
  a support ticket about our product.
- **Public documentation stays placeholder-only.** `docs/` ships in a public
  repository: hostnames, addresses and keys in examples are fake, and no
  customer's network details are ever committed.
- **Until P4 this is best-effort**, explicitly: no SLA, no unattended upgrade
  guarantee, no vendor-of-record promise. That changes only with a decision, not
  by drift.
- **Field-verified 2026-12-26 — the real-network spike this ADR waited for.**
  An iPhone on 5G cellular joined a meeting hosted by the Windows on-prem stack
  through a Tailscale tunnel: `participant active`, `connectionType: udp`,
  selected server candidate `udp4 host 100.72.180.126:7882`, connect 267 ms
  (`docs/on-prem-livekit-remote-guests.md` §7). Path B is no longer a plan; the
  two prerequisites it exposed are the tailnet-scoped firewall allow rules and
  [ADR 0021](0021-ios-cleartext-self-hosted-servers.md) on the phone's build.
- We deliberately do **not** gain: SFU independence (ADR 0010), a browser client,
  or an offer to host anyone's meetings. The differentiator is the deployment
  path, not the media engine.


