# 0022: No bundled VPN client — the tunnel stays a deployment shape, not an app feature

- Date: 2026-12-27
- Status: accepted
- Relates to: [0020](0020-on-prem-appliance.md) (its non-goal list), [0021](0021-ios-cleartext-self-hosted-servers.md), [0012](0012-media-e2ee-architecture.md)

> **Clarified 2026-12-27 (later the same day).** The proposal behind this ADR was
> clarified to be a **standalone companion client** (its own executable, like
> Tailscale's), not a tunnel inside the VisualTalk executable. That variant is
> evaluated separately in [0023](0023-companion-vpn-client.md) — **proposed and
> deferred to the 2027 Pro build phase**. Decisions 1 and 3 below stay in force until
> 0023 is accepted; the reasoning here remains the baseline the companion client has
> to beat.

## Context

Question put to the project on 2026-12-27: *"we need a VPN for more privacy, and it
seems easy to build — why not build one with Tauri and bundle it with the on-prem
software?"*

Three different things were being asked at once, and only one of them is the proposal:

- **A tunnel we implement** — a VPN client inside the app. Rejected here.
- **A VPN as a deployment shape** — already Path B of
  `docs/on-prem-livekit-remote-guests.md` §4/§6, and already a non-goal for the
  appliance in ADR 0020.
- **A privacy feature** — in this product that is media E2EE (ADR 0012) plus the
  chat/file E2EE Pro already ships. A VPN is none of it.

## Decision

1. **We do not ship a VPN client** — not inside the app, not inside the appliance
   bundle, not as a Tauri sidecar.
2. **Path B stays the VPN answer**: the customer's own tunnel (Tailscale / WireGuard /
   OpenVPN). We diagnose it, we do not operate it — `scripts/onprem-path-b-vpn.py
   plan` / `check`, the detection + `--vpn` branch of `scripts/onprem-install.py`, and
   the phone handout it prints. Field-verified 2026-12-26: an iPhone on 5G through a
   Tailscale tunnel joined the Windows on-prem stack (`participant active`,
   `connectionType: udp`, 267 ms).
3. **If the project ever owns a tunnel, it is server-side only**: a WireGuard endpoint
   brought up by the appliance, plus a config the customer's existing client imports.
   No app change, no store review, no new binary in a user's hands — the smallest
   reversible way to revisit this.
4. **Privacy requests route to the cheap knobs, in this order**: media E2EE
   (ADR 0012) → relay-only ICE (scoped below, not decided) → Path A's TLS → the
   customer's existing VPN.

## Why not

**Tauri cannot build it.** A tunnel is a network interface, not UI or IPC. iOS/macOS
need a Network Extension target (`NEVPNManager` / `NEPacketTunnelProvider`) plus
Apple's `com.apple.developer.networking.networkextension` entitlement and App Store
guideline 5.4 (VPN Apps); Android needs `VpnService`, a user consent dialog and
Play's VPN policy + Data safety declaration; Windows needs Wintun/TAP and an
**elevated service**. The protocol is the small part. DNS and IPv6 leaks, kill-switch
semantics, split tunnelling, MTU/PMTU black holes over cellular, tunnel resume across
Wi-Fi → cellular, device enrolment and revocation are the 90% — and they are exactly
the failure modes `livekit_preflight` / the §7 ladder exists to blame.

**It buys less privacy than it looks.** The tunnel terminates on the customer's
appliance (or on our VPS): whoever runs it sees destination metadata for everything
the phone does, and shipping the tunnel makes *us* the ones who built that. The
meeting gains nothing — media is DTLS-SRTP and signalling is TLS, or already inside
that same tunnel (the premise of ADR 0021). The real privacy gap is that the **SFU
sees plaintext media**, and only media E2EE (ADR 0012) fixes that.

**It re-opens gates that just closed.** A tunnel cipher suite is a new declared
cryptographic characteristic: ANSSI dossier 34842510 would no longer describe the
distributed product, and `export-compliance-pro.md` (+ `.fr.md`) plus the
counsel/BIS question owed since 2026-12-08 come due again. App Review gains a second
axis (5.4 + the Network Extension request); Play gains a VPN declaration. And IT
already runs a VPN under MDM — "use yours" costs nothing, "install ours" costs a
security review and, on iOS, a profile conflict.

## Relay-only, scoped 2026-12-27 (the cheap privacy knob, not decided)

If the goal was "hide my IP from the other participants", the answer is **relay-only
ICE** — all media through TURN, no peer-to-peer candidates — not a VPN. Scoped against
`livekit-client@2.23.0` and our connect path:

- The client already speaks relay-only twice: server-driven, from
  `JoinResponse.clientConfiguration.forceRelay === ENABLED` →
  `rtcConfig.iceTransportPolicy = 'relay'` (`dist/livekit-client.esm.mjs:25994`), and
  in its own WebRTC checker (`…:37660`).
- **But the open-source server cannot send it.** `config-sample.yaml` has no
  `force_relay` key anywhere (its `room:` section: `auto_create`, `empty_timeout`,
  `departure_timeout`, `max_participants`, `enabled_codecs`, `enable_remote_unmute`,
  `playout_delay`, `sync_streams`), and `pkg/config/config.go` has no
  `ClientConfiguration` at all — so `forceRelay` is a **LiveKit Cloud project
  setting**. On a self-hosted SFU the knob has to be **client-side**.
- Client-side is cheap: `RoomConnectOptions.rtcConfig` (`dist/src/options.d.ts:138`,
  interface at `:161`), and `makeRTCConfiguration()` copies the caller's config
  (`…:25959`, `const rtcConfig = Object.assign({}, this.rtcConfig)`) while filling
  `iceServers` from the server **only when the caller left them unset** (`…:25980`) —
  so passing `{ iceTransportPolicy: 'relay' }` keeps the server's TURN credentials.
- Our one connect call is `await newRoom.connect(LIVEKIT_URL, token)`
  (`src/lib/useLiveKitRoom.js:825`; the room is `new Room()` at `:494`, `e2eeProbe.js`
  separately) — a **third argument** is the whole transport change. This corrects the
  first estimate that it needed "no client change": it is a small client change, plus
  a persisted settings flag, i18n keys and a warning in the UI.
- **Prerequisite: TURN.** `docker/livekit.yaml` has no `turn:` block, so relay-only
  would simply fail in the dev loop. It is a Path A feature (TURN on 443/tcp), which
  is also what §4 of the runbook already says a CGNAT guest needs.
- **Cost:** every stream relayed ⇒ host egress roughly doubles (the capacity note in
  the runbook and the TURN risk row of ADR 0020), and LiveKit caps relay allocations
  per participant identity (`per_user_relay_allocation_limit: 24`).

Status: **scoped, not decided.** It needs its own ADR before any code, and it should
be offered only where the server advertises TURN.

## Consequences

- Nothing that ships changes. No new cryptographic primitive, so ANSSI attestation
  34842510 stays valid and `ITSAppUsesNonExemptEncryption=false` is untouched.
- ADR 0020's non-goal now has a dated decision behind it, so "why not ship a VPN?"
  stops recurring as a question.
- What we give up: a first-party tunnel on phones (handled by the customer's own VPN
  in Path B), and any ability to sell "we are the VPN" as a feature.
- The privacy budget goes to ADR 0012 (media E2EE) instead.
- Still open, and much cheaper than this was: **release-Android cleartext parity**
  (`network_security_config.xml` permitting the private + `100.64.0.0/10` ranges —
  ADR 0021's named follow-up), **same-Wi-Fi LAN join on Windows** (bridge mode,
  handover 2026-12-26 items 3–4), and ADR 0020's open question 1 (VPS relay vs
  moving the SFU to the VPS for CGNAT offices).
