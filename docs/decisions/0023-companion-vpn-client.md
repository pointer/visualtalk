# 0023: Standalone companion VPN client — findings, cost and plan

- Date: 2026-12-27
- Status: **proposed — deferred.** Nothing is to be built before the **2027 Pro build
  phase** (6–7 months from the date above; not before **2027-06**). No spike, no
  entitlement request, no store listing, no ANSSI dossier until then.
- Supersedes **if accepted**: [0022](0022-no-bundled-vpn-client.md) decisions 1 and 3
- Relates to: [0006](0006-optional-guest-token-issuer.md) (issuer service pattern),
  [0007](0007-clickable-invite-links.md) (`visualtalk://` deep links),
  [0013](0013-linux-webrtc-gap.md) (no Linux desktop), [0019](0019-qr-invite-handoff.md)
  (QR renderer), [0020](0020-on-prem-appliance.md), [0021](0021-ios-cleartext-self-hosted-servers.md)

## Why this entry exists, and when it is picked up

On 2026-12-27 the owner asked why the project does not build a VPN and bundle it with
the on-prem stack. That was first read as *a tunnel inside VisualTalk* and answered by
ADR 0022 — decision 1 (we do not ship a VPN client) and decision 3 (if we ever own a
tunnel, it is **server-side only**). The owner then clarified that the intent was a
**standalone companion client**: its own executable, like Tailscale's own app, shipped
*alongside* the on-prem software rather than inside VisualTalk.

That variant was scoped the same day and the owner's decision was: **document the
findings and the plan, and leave the implementation for the future Pro build phase
(6–7 months out).** This ADR is that record. It is deliberately not a work order.

## What the clarification changes

| Objection in ADR 0022 | Still true for a standalone client? |
| --- | --- |
| App Store 5.4 / Network Extension scrutiny of **VisualTalk** | **No** — it becomes its own listing with its own review |
| "It makes our *app* the operator of the guest's whole traffic" | **Weaker** — a separate app is explicitly a VPN; nobody is surprised |
| "A tunnel cipher suite would amend ANSSI 34842510" | **Reframed** — a *second* crypto product with a *different* algorithm set, declared separately |
| Tauri is ~5% of the work; the tunnel is a per-OS native extension | **Yes, unchanged** |
| Tailscale's value is the control plane and 443 relays, not its client | **Yes, unchanged** |
| A client is a second product: extra stores, signing chains, support, an update train | **Yes, unchanged** |

So the standing answer becomes *"not now, and not without a differentiator"* for the
companion client, while "never" stays reserved for the in-app tunnel. ADR 0022's
decisions 1 and 3 remain **in force until this ADR is accepted**.

## What already exists in the tree (do not re-derive it)

- **The appliance is already a WireGuard server.** `scripts/onprem-install.py`:
  `WG_PORT = 51820`, `WG_SERVER_ADDR = 10.44.0.1`, `WG_CLIENT_ADDR = 10.44.0.2`,
  `WG_SUBNET = 10.44.0.0/24` (`:85-88`); templates at `:330` and `:341`;
  `configure_wireguard()` at `:446-482` generates a server and a client keypair with
  `wg genkey` / `wg pubkey`, writes `wg0.conf` (server) and `wg-client.conf` (client),
  brings the tunnel up with `wg-quick up wg0` + `systemctl enable` on Linux/macOS,
  prints the import instruction on Windows, and warns that **WireGuard has no NAT
  traversal** (router forward of `51820/udp`).
- **The server config carries exactly one hardcoded `[Peer]`.** Multi-guest and
  revocation are manual today — the template comment says "add one `[Peer]` block per
  extra device".
- **The QR is documented but not implemented.** `phone_steps()` (`:871-891`) tells the
  guest to "send the file to the phone, **or show its QR for the app to scan**", and
  the word `qr` appears nowhere else under `scripts/`.
- **The iOS WireGuard app imports QR codes.** App Store description, WireGuard LLC,
  version 1.0.16, free: *"The app can import new tunnels from archives and files, from
  QR codes, or you can create one from scratch."*
- **The profile is split-tunnel on purpose** — `AllowedIPs = 10.44.0.0/24`, i.e. the
  meeting subnet only. It carries meeting traffic, not the guest's internet.
- **Reusable parts**: a generic QR renderer (`qr::render_png` / `qr::data_uri`,
  `qrcode` 0.15, ADR 0019 — not invite-specific), `keyring` 4.2 for desktop secrets,
  `visualtalk://` deep links (ADR 0007), the authenticated-token-service pattern of
  `packages/guest-token-issuer` (ADR 0006), and the existing Play / notarization /
  MSIX procedures.
- **Linux is out of scope**: ADR 0013 — WebKitGTK ships without WebRTC, so a Linux
  desktop client would tunnel into an app that cannot make calls.

## The differentiator the client has to commit to

A first-party client that only speaks WireGuard to a static endpoint is a **free app
that already exists**. The ADR that accepts this work must name what only our client
can do; the four candidates, in order of strength:

1. **The invitation is the enrolment.** Tap `visualtalk://join?…` → the app generates
   its keypair **on device** → an appliance enrolment endpoint, authenticated by the
   short-lived invite token, adds the peer → the tunnel comes up → the meeting opens.
   No file transfer, no third-party app, no account. `packages/guest-token-issuer` is
   the pattern for that endpoint.
2. **Access that expires with the invitation.** The peer is removed when the
   invite/room ends — ephemeral guest access, which neither the WireGuard app nor
   Tailscale provides out of the box.
3. **On-demand.** The tunnel exists only while a meeting is open and is torn down
   after.
4. **The verdict gains its missing row.** ADR 0020's rule is "never half-work
   silently"; the §7 ladder cannot probe the tunnel from outside, but our own client
   knows the tunnel's state.

## Cost table

Sizes are **person-day estimates (judgement, not measurement — ±50%)**. P0 below is
what replaces them with real numbers.

| # | Workstream | What it actually involves | Est. | Gate / latency | Risk |
| --- | --- | --- | --- | --- | --- |
| 1 | Appliance enrolment + peer lifecycle (needed for the client **and** for the cheap QR kit) | `10.44.0.2` and a single `[Peer]` are hardcoded; per-guest key allocation, invite-token-authenticated add, removal on expiry, `wg syncconf` | 4–6 d | none | low |
| 2 | Tunnel core | one Rust core shared across platforms; **license decision**: `boringtun` (BSD-3, Rust) vs `wireguard-go` (MIT) vs `wireguard-apple` / `wireguard-android` (**GPL-2.0 — viral for a proprietary app**); verify maintenance of the chosen one | 6–10 d | dependency decision | medium |
| 3 | iOS | `NEPacketTunnelProvider` target inside the generated project (`tauri ios init` + `scripts/fix-ios-project.py` + xcodegen, so the extension target must survive regeneration); `com.apple.developer.networking.networkextension` entitlement request; keychain; on-demand rules; App Review **5.4** | 10–15 d | entitlement approval + review | **high** |
| 4 | Android | `VpnService` foreground service + consent dialog, per-app split tunnel, always-on; Kotlin in the generated project (`fix-android-project.py` precedent); Play **VPN policy** + *Data safety* VPN declaration; a **new app** on a personal account → the 12-tester / 14-day closed test again (open question: per app or per account, given the denied production access) | 8–12 d | ≥14 d calendar | **high** |
| 5 | macOS | two different products: App Store (Network Extension + entitlement) or direct (notarized dmg + `utun` + privileged helper). Recommend **direct/notarized** — the buyer is B2B | 8–12 d | notarization | medium |
| 6 | Windows | Wintun driver (**GPL-2.0** — a second license question for counsel) + elevated service + MSIX (`docs/microsoft-store-submission.md` exists) | 8–12 d | driver signing | medium |
| 7 | Compliance | a **second** French crypto declaration: Curve25519 / ChaCha20-Poly1305 / BLAKE2s are not in ANSSI dossier 34842510; fresh export-control packet; a fresh `ITSAppUsesNonExemptEncryption` call — the 2026-12-08 decision does not transfer | 3–5 d + | weeks of ANSSI/counsel | medium (schedule: high) |
| 8 | Store / distribution | new bundle ids, listings, screenshots, privacy labels, age rating, two review cycles (+ optional Microsoft Store) | 4–6 d + | waiting | low/medium |
| 9 | Docs, support, field tests | runbook, handout rewrite, the "guest needs our app" story, cellular + Wi-Fi join per tunnel, revocation test | 4–6 d | two-device time | low |

**Total ≈ 55–80 person-days (2.5–4 person-months)** before external latency — and then
a **permanent four-platform maintenance tax**: OS releases, store-policy churn,
provisioning profiles, driver updates. That tax is the strongest argument in the table
and should be stated as such when this is decided.

Reused, not rebuilt: `packages/guest-token-issuer` (authenticated token service),
ADR 0007 deep links, `qr::render_png` / `data_uri` for a QR fallback, `keyring` 4.2 on
desktop, the existing Play / notarization / MSIX procedures, and `livekit_preflight`
(which gains a tunnel row).

## Phasing and kill criteria

| Phase | Scope | Exit / kill |
| --- | --- | --- |
| **P0 — spike (3–5 d)** | desktop client (whichever OS is fastest) against the appliance over WireGuard, split-tunnel only, one guest joins on cellular | **continue or kill.** No store, no entitlement, no filing |
| P1 | appliance enrolment API + iOS dev build inside a Network Extension target (TestFlight) | a guest enrols from an invite link in ≤3 taps |
| P2 | Android `VpnService` + Play closed test | 12 testers, 14 days |
| P3 | store submissions, ANSSI dossier, docs, field tests | shipped |

**Kill criteria:**

- If a guest can already join through the QR/config path in **≤3 gestures**, the
  client's remaining value is the enrolment API (workstream 1) — not a client.
- If the target customers sit behind **CGNAT**, no client fixes reachability: that
  needs a relay and is a different decision (ADR 0020's open question 1).
- If there is no maintenance capacity for four platforms, do not start it.

**What a client would not fix:** CGNAT reachability, and networks that block UDP
(Tailscale's answer there is a DERP relay on 443 — a *service*, not a client).

## Open questions (with a recommendation each)

1. **MVP platforms** — mobile-only first, since the 2026-12-26 field test was an iPhone
   on 5G. *Recommend: iOS, then Android, then Windows, macOS last.*
2. **Enrolment mechanism** — invite-token HTTP enrolment on the appliance vs
   config/QR import. *Recommend the former; the latter makes the client a worse
   WireGuard app.*
3. **Tunnel core** — `boringtun` (BSD-3, Rust, one codebase) vs the GPL
   `wireguard-apple` / `wireguard-android`. *Recommend boringtun; verify it is
   maintained before committing.*
4. **Windows driver** — Wintun is GPL-2.0. *Needs counsel; a named dependency
   decision.*
5. **macOS route** — notarized direct vs App Store. *Recommend direct.*
6. **Split vs full tunnel** — *Recommend split (`10.44.0.0/24` only), exactly as today;
   a full tunnel makes us the guest's ISP.*
7. **Naming and packaging** — the desktop build could ride in the appliance zip, but
   phones are store apps, so "bundled" degrades to a link + QR regardless.

## When this is picked up

1. Re-read ADR 0022 and this entry; confirm which of the four differentiators is being
   bought, and write it into the ADR that accepts the work.
2. **Test the cheap alternative first.** Workstream 1 alone (per-guest `[Peer]`
   add/revoke + a QR of `wg-client.conf`, reusing `qr::render_png`) gives a guest
   one-scan enrolment with no client at all. If that field-tests at ≤3 gestures, the
   kill criterion above applies and the client stops there.
3. Only then run **P0** — and re-cost the table from its measurements before any
   dossier, listing or entitlement request.

## Consequences

- **Until accepted, ADR 0022 stands**: no VPN client inside VisualTalk, and any tunnel
  the project owns is server-side only.
- Path B (the customer's own Tailscale / WireGuard / OpenVPN) remains the supported
  answer in the meantime, and the appliance is already a WireGuard server with a
  single-peer template and a documented-but-unimplemented QR.
- Nothing ships differently today: no code, no crypto, no store listing, no version
  change. ANSSI attestation 34842510 and `ITSAppUsesNonExemptEncryption=false` are
  untouched.
- The deferral is tied to the **Pro build phase**, not to a calendar date of its own —
  if that phase slips, this slips with it.
- What we accept by deferring: a guest installs a third-party VPN app and transfers a
  profile by hand, which is what the current handout already says.
