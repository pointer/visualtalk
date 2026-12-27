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
| 3 | iOS | `NEPacketTunnelProvider` target inside the generated project (`tauri ios init` + `scripts/fix-ios-project.py` + xcodegen, so the extension target must survive regeneration); `com.apple.developer.networking.networkextension` entitlement request; keychain; on-demand rules; App Review **5.4** | 9–13 d | entitlement approval + review | **high** |
| 4 | Android | `VpnService` foreground service + consent dialog, per-app split tunnel, always-on; Kotlin in the generated project (`fix-android-project.py` precedent); Play **VPN policy** + *Data safety* VPN declaration; a **new app** on a personal account → the 12-tester / 14-day closed test again (open question: per app or per account, given the denied production access) | 7–11 d | ≥14 d calendar (APK-only route: none) | **high** |
| 5 | macOS | two different products: App Store (Network Extension + entitlement) or direct (notarized dmg + `utun` + privileged helper). Recommend **direct/notarized** — the buyer is B2B | 7–11 d | notarization | medium |
| 6 | Windows | Wintun driver (**source GPL-2.0; the prebuilt `wintun.dll` is permissively licensed** — see prior art; the Rust `wintun` crate is MIT) + elevated service + MSIX (`docs/microsoft-store-submission.md` exists) | 7–11 d | driver signing | medium |
| 7 | Compliance | a **second** French crypto declaration: Curve25519 / ChaCha20-Poly1305 / BLAKE2s are not in ANSSI dossier 34842510; fresh export-control packet; a fresh `ITSAppUsesNonExemptEncryption` call — the 2026-12-08 decision does not transfer | 3–5 d + | weeks of ANSSI/counsel | medium (schedule: high) |
| 8 | Store / distribution | new bundle ids, listings, screenshots, privacy labels, age rating, two review cycles (+ optional Microsoft Store) | 4–6 d + | waiting | low/medium |
| 9 | Docs, support, field tests | runbook, handout rewrite, the "guest needs our app" story, cellular + Wi-Fi join per tunnel, revocation test | 4–6 d | two-device time | low |
| 10 | Tauri plumbing (new, 2026-12-27) | NE target surviving `scripts/fix-ios-project.py` / xcodegen; Android `VpnService` as a Kotlin plugin in the generated project; JS↔Rust tunnel bridge; capabilities/permissions; desktop privileged-helper IPC (launchd / Windows service) | 3–5 d | none | low/medium |

**Total ≈ 54–84 person-days (2.7–4.2 person-months)** before external latency — the
Tauri revision and its precedent note below walked this from 55–80 to 54–84 — and then
a **permanent four-platform maintenance tax**: OS releases, store-policy churn,
provisioning profiles, driver updates. That tax is the strongest argument in the table
and should be stated as such when this is decided.

Reused, not rebuilt: `packages/guest-token-issuer` (authenticated token service),
ADR 0007 deep links, `qr::render_png` / `data_uri` for a QR fallback, `keyring` 4.2 on
desktop, the existing Play / notarization / MSIX procedures, and `livekit_preflight`
(which gains a tunnel row).

### Tauri revision (2026-12-27)

**Decision recorded here:** the companion client's shell is **Tauri v2** — one web UI
shared by macOS, Windows, iOS and Android. The tunnel stays native on every platform
(extension or privileged helper), so **"Tauri is ~5% of the work" in "What the
clarification changes" still stands** and rows 1–2 and 7 are untouched.

What the prior art changes about the estimate — both of those projects wrote **five**
native shells (SwiftUI on macOS and iOS, WPF, GTK4, Compose); Tauri collapses that to
one, which is the saving, and pays for a new plumbing line:

| Row | Was | Now | Why |
| --- | --- | --- | --- |
| 3 iOS | 10–15 d | 9–13 d | `PacketTunnelProvider` skeleton + `packet-tunnel-provider` entitlement (MIT) exist; the App Store gate is proven passable (id 6785410348). Still ours: the NE target must survive `scripts/fix-ios-project.py` / xcodegen regeneration |
| 4 Android | 8–12 d | 7–11 d | `VpnService` skeleton exists (MIT). The ≥14-day Play gate on the calendar applies **only if we keep Play** — the prior art ships APK only and has no gate |
| 5 macOS | 8–12 d | 7–11 d | DMG + root-service pattern documented by a shipping product (no Network Extension) |
| 6 Windows | 8–12 d | 7–11 d | `wintun` crate + `nostr-vpn-wintun` DLL discovery/sha256; prebuilt DLL licence permissive; WinDivert per-app reference from ANet |
| **10 Tauri plumbing (new)** | — | 4–6 d → **3–5 d** | NE target through `fix-ios-project.py` / xcodegen; Android `VpnService` as a Kotlin plugin in the generated project; JS↔Rust tunnel bridge; capabilities/permissions; desktop privileged-helper IPC (launchd / Windows service). Risk **medium → low/medium**: the 2026-12-27 code search found precedent for every piece (see "Tauri precedent" below); what stays ours is this repo's own integration scuffs (`fix-ios-project.py`, `fix-android-project.py`, the Windows blank-window fix) |

**Revised total ≈ 54–84 person-days (2.7–4.2 person-months)** — no material change:
the five native UIs the prior art had to write collapse into one web UI, which offsets
the new Tauri line; the per-platform rows shrink by a day or two each because the
reference code and the gates are now known. Calendar: Android's 14-day gate disappears
with an APK-only route; iOS keeps entitlement latency but no longer carries discovery
risk. Risk profile: iOS and Windows de-risked; row 10 drops to low/medium once the
precedent below is counted — the residual risk is this repo's Tauri integration, not a
missing example.

#### Tauri precedent (code search, 2026-12-27)

A GitHub code search (`tauri_plugin_vpn`, `tauri_plugin_vpnservice`,
`NEPacketTunnelProvider`) found the pieces the first pass assumed did not exist:

| Repo | ★ | Licence | What it proves | Reuse |
| --- | --- | --- | --- | --- |
| `cheburashkalev/TAURI-VPN-PLUGIN` | 3 | **Apache-2.0** | Tauri 2 VPN plugin: `src/macos_vpn.rs` drives `NETunnelProviderManager` from pure Rust via `objc2_network_extension`; `ios-tunnel/Sources/KostraVpnTunnel/PacketTunnelProvider.swift` is a real `NEPacketTunnelProvider`; Android Gradle module | **liftable** (attribution) |
| `EasyTier/EasyTier` | 16k | LGPL-3.0 | ships `tauri-plugin-vpnservice` (`android/`, `ios/`, `guest-js/`, `permissions/`, Tauri plugin v2) in-tree | read for design only |
| `okhsunrog/floppa-vpn` | 12 | GPL-3.0 | Tauri 2 client + in-repo `tauri-plugin-vpn` whose Kotlin side is the Android `VpnService` (`app.vpn().get_installed_apps()`, device id/name) | read for design only |
| `firezone/firezone` | — | Apache-2.0 | confirmed Tauri desktop (webkit2gtk / libsoup / appindicator deps) + a privileged **Tunnel service** over a group-readable socket (`firezone-client`), `ipc-protocol/`, `admx-macro/`, `intune/` | read; check per-file licence |

Consequences for row 10: iOS and Android plumbing have working templates, macOS has a
second option (Network Extension driven from Rust, no Swift) beside our utun + root
helper, and the desktop privileged-service / socket shape is settled. None of the three
mobile plugins is published on crates.io — they are in-tree — so the plumbing is copied
or re-written, not `cargo add`-ed.


## Phasing and kill criteria

| Phase | Scope | Exit / kill |
| --- | --- | --- |
| **P0 — spike (3–5 d)** | desktop **Tauri** client (whichever OS is fastest) against the appliance over WireGuard, split-tunnel only, one guest joins on cellular | **continue or kill.** No store, no entitlement, no filing |
| P1 | appliance enrolment API + iOS dev build inside a Network Extension target (TestFlight) | a guest enrols from an invite link in ≤3 taps |
| P2 | Android `VpnService` + closed test — the Play route needs 12 testers for 14 days; an APK-only release (prior art's path) has no gate | either gate cleared, or the APK published |
| P3 | store submissions, ANSSI dossier, docs, field tests | shipped |

**Kill criteria:**

- If a guest can already join through the QR/config path in **≤3 gestures**, the
  client's remaining value is the enrolment API (workstream 1) — not a client.
- If the target customers sit behind **CGNAT**, no client fixes reachability: that
  needs a relay and is a different decision (ADR 0020's open question 1).
- If there is no maintenance capacity for four platforms, do not start it.

**What a client would not fix:** CGNAT reachability, and networks that block UDP
(Tailscale's answer there is a DERP relay on 443 — a *service*, not a client).

## Prior art — two reconnaissance reads (2026-12-27)

Two external projects were read on 2026-12-27 as groundwork for this ADR. Both are
MIT-licensed Rust VPNs; neither is a dependency, and neither changes the decision.
Recorded so the next session does not repeat the reading.

### ANet — `github.com/ZeroTworu/anet` (censorship-circumvention VPN, Russia)

- MIT; 913 commits (2025-08-29 → 2026-12-27); ~95k lines of Rust in 12 crates; 244
  test fns. Custom protocol **ASTP** (X25519 + ML-KEM-768 hybrid,
  ChaCha20-Poly1305, Ed25519) with BoringSSL browser mimicry (Chrome 159 /
  Firefox 162 profiles) and **eight transports** — UDP, QUIC, WSS, AHTTP through
  public CDNs, SSH (OpenSSH 10.6p2 mimicry), VNC/RFB, IMAP through `mail.ru` /
  `yandex` drafts, WebRTC through Jitsi/JVB and Kontur.Talk.
- Its GUI is **egui/eframe 0.33**, not Tauri. Its Windows **per-app split tunnel uses
  WinDivert 2.2 (WFP) + L3 NAT** instead of Wintun and installs no default routes
  (`anet-appfilter`, `contrib/docs/anet_appfilter.ru.md`) — a concrete alternative to
  the Wintun assumption in workstream 6 above. Android is JNI plus a separate
  `anet-android` repo with `VpnService`.
- Server side: `anet-auth` (users, groups, node pools, tariffs, session limits,
  encrypted `client.toml` distribution with ETag), `anet-server` with an eBPF shaper
  (`aya`), and a Vue admin panel.
- **Security findings (why it is not a code source):** the self-updater replaces the
  running exe from a GitHub release zip with **no signature or hash check**
  (`anet-client-core/src/updater.rs:208-269`; `release.yaml` has no signing step);
  config fetch retries with **`verify_peer = false`** after any TLS error
  (`updater.rs:72-99`), and that config is the trust anchor (server list plus
  `update_url`); and the transports ride on third-party infrastructure
  (mail.ru / Yandex IMAP, Jitsi, public CDNs, Cloudflare WARP) — ToS-violating and
  legally loaded.
- Verdict: **reference for WinDivert per-app tunnelling only.**

### nostr-vpn — `github.com/mmalmi/nostr-vpn` (canonical: `git.iris.to`)

- MIT © 2026 Sirius Business Ltd (Martti Malmi / iris.to). 4,197 commits in 10 months
  (2026-03-03 → 2026-12-26), v4.1.29, ~200k lines of Rust (`core` 64k, `app-core`
  36k, `cli` 100k incl. tests) plus Swift/Kotlin/C# shells, 1,756 test fns,
  `unsafe_code = "forbid"` workspace-wide and clippy pedantic.
- A **Tailscale-style mesh**: the Nostr key is the device identity; a signed
  `nvpn://join-request/…` is approved by an admin who **signs a roster** (delivered
  over FIPS-TCP with receipts and a durable outbox). Roster v2 tags carry `address`,
  `dns-node`, `dns-override`, `split-dns`, `route`, `policy`, `group`, `grant`; a
  `min_roster_version = 2` **ratchet** blocks v1 downgrades that would silently strip
  policy; **removing a device from the roster is the revocation**. Default-deny ACLs
  fail closed; the tunnel IPv4 is `10.44.x.y` derived from
  `SHA256(network_id + "\n" + pubkey)`.
- Data plane is their own **FIPS fork** (`nvpn-fips-core =0.4.136`) — not WireGuard;
  the first commit used `boringtun`, which was later replaced. Transports: UDP, LAN
  discovery, static endpoints, Nostr-assisted discovery, WebSocket, WebRTC, plus
  transit through FIPS neighbours when direct UDP is blocked.
- **The platform split this ADR drew, realised:** macOS SwiftUI + UniFFI, tunnel
  owned by a root background service (**no** Network Extension), shipped as a DMG;
  Windows WPF/.NET 8 + C ABI + Windows service + **Wintun** + Inno Setup; Linux
  GTK4/libadwaita; Android Kotlin/Compose + JNI + **`VpnService`**, shipped as
  **APK + Zapstore, no Play listing**; iOS SwiftUI + **NetworkExtension Packet
  Tunnel** (`com.apple.developer.networking.networkextension: packet-tunnel-provider`)
  and **live on the App Store (id 6785410348)**.
- **Quality signals:** verification tiers (`docs/verification-tiers.md`) with a
  managed native lab, a mobile device test kit, soak/perf gates; release receipts,
  sha256 checks and staged immutable publication; the default update path is a
  **hash-verified** content-addressed manifest; `SECURITY.md` with private
  reporting; unusually honest limits in `docs/protocol.md`.
- **Concerns:** Bitcoin/Cashu ecash paid exits, Lightning payouts and peer credit are
  a large financial/regulatory surface; the FIPS fork is unaudited; the **legacy
  GitHub update fallback is unverified** (`updater/legacy.rs:32-52` shells out to
  `curl -fL`), reachable when the secure source fails; Nostr relays expose
  membership/timing metadata; and one author plus a "Dev" identity for 3,752 of the
  4,197 commits means high velocity with a bus factor of one.
- **The France precedent:** `scripts/appstore_availability.py` enforces **FRA
  disabled, CHN enabled**, and `appstore_draft_metadata.py` records that both iOS
  bundles declare `ITSAppUsesNonExemptEncryption=false` with "distribution excludes
  France … no French approval is required or claimed". A shipping VPN chose
  territory-limiting over filing.

### What a new project can borrow (licence-checked inventory, 2026-12-27)

Both repositories are **MIT** (nostr-vpn © 2026 Sirius Business Ltd; ANet); MIT
permits reuse with attribution. Third-party pieces they bundle are called out
per row. These are starting points, not audited code — read before copying.

**Code worth lifting**

| What | Where | Licence | Why it matters |
| --- | --- | --- | --- |
| iOS NetworkExtension skeleton | nostr-vpn `ios/PacketTunnel/{PacketTunnelProvider.swift, PacketFlowBridge.swift, PacketFlowBridgeLifecycle.swift}` + `ios/NostrVpnIos.entitlements` (`packet-tunnel-provider`) | MIT | the one platform with a real gate; a working template |
| Android `VpnService` | nostr-vpn `android/app/src/main/java/org/nostrvpn/app/vpn/NostrVpnService.kt` (+ notifications, boot receiver) | MIT | foreground service + consent + always-on |
| Windows TUN | nostr-vpn `crates/nostr-vpn-wintun` (DLL discovery + sha256) on the `wintun` 0.5.1 crate | crate MIT; **Wintun source is GPL-2.0, the prebuilt `wintun.dll` from wintun.net is permissively licensed** | removes the licence worry in workstream 6 if we ship the prebuilt DLL |
| Windows per-app split tunnel | ANet `anet-appfilter` + `anet-filter-core` (flow map, policy, process names, radix/trie CIDR match) on **WinDivert 2.2** | crates MIT; **WinDivert is LGPL-3.0 / GPL-2.0 dual** | per-app without Wintun and without default routes |
| Encrypted config delivery | ANet `anet-client-core/src/server_config.rs` (`ANET_ENC1` bundle + ETag) and `anet-client-gui/src/secure_store.rs` (OS-protected device key, plain-file fallback) | MIT | the "server hands the client its config" half of enrolment |
| Node health probes | ANet `anet-common/src/probe_nodes.rs`, `anet-client-core/src/connectivity_monitor.rs` | MIT | RTT/loss probing and server selection |
| Verified updates | nostr-vpn `hashtree-updater` + `scripts/verify-release-publication-bundle.mjs`, `crates/nostr-vpn-core/src/updater.rs` (hash-verified manifest, receipts, staged publication) | repo MIT; **the crate carries no licence metadata on crates.io — verify** | the model to copy (sign + hash), minus their unverified fallback |
| Test-lab tooling | nostr-vpn `scripts/native-lab.py` + `docs/verification-tiers.md`, `docs/mobile-test-kit.md` | MIT | reserving VMs/devices; fast tier vs device tier |
| Store policy as code | nostr-vpn `scripts/appstore_availability.py`, `appstore_draft_metadata.py`, `testflight_export_compliance.py` + their tests | MIT | territory and encryption claims enforced by tests, not checklists |
| Tauri 2 tunnel plumbing (iOS NE + macOS NE + Android skeleton) | `cheburashkalev/TAURI-VPN-PLUGIN` (`src/macos_vpn.rs`, `ios-tunnel/Sources/KostraVpnTunnel/PacketTunnelProvider.swift`, `android/`) | **Apache-2.0** | the only **liftable** Tauri ↔ native-tunnel precedent: `objc2_network_extension` `NETunnelProviderManager` + a real `NEPacketTunnelProvider` |
| Android `VpnService` inside a Tauri plugin | EasyTier `tauri-plugin-vpnservice`; floppa `tauri-plugin-vpn` | LGPL-3.0 / GPL-3.0 — **read only** | the plugin-crate + `android/` Kotlin + `permissions/` + `guest-js/` shape; neither is on crates.io |
| Desktop privileged tunnel service over a group socket | `firezone/firezone` `rust/gui-client` (+ `ipc-protocol/`, `admx-macro/`, `intune/`) | Apache-2.0 (check per file) | the Tauri-desktop ↔ root-service boundary, its IPC protocol and its enterprise packaging |

**Design ideas worth copying (no code needed)**

- Shared Rust core + thin native shells over **UniFFI** (Apple), **JNI** (Android),
  **JSON C ABI** (Windows); one `UiState`/action model for all five shells.
- Enrolment as **signed request → admin-approved signed roster → removal as
  revocation**, roster versioning with a **downgrade ratchet**.
- **Default-deny ACLs** with a bounded stateful flow table; DNS **fail-closed**
  (network DNS, split DNS, DoH with literal bootstrap IPs).
- **Deterministic tunnel addresses** derived from
  `SHA256(network_id + "\n" + pubkey)` — no address server.
- **macOS as a DMG plus a root service** (no Network Extension) while **iOS uses
  Packet Tunnel** — the split distribution we recommend.
- **Android as APK + Zapstore** instead of Play (skips the 12-tester/14-day gate).
- **Userspace SOCKS5/HTTP CONNECT proxy** as an unprivileged mode.
- **Tauri 2 plugin with `android/` + `ios/` folders** as the mobile tunnel boundary
  (EasyTier, floppa, TAURI-VPN-PLUGIN); on macOS, `NETunnelProviderManager` from Rust
  via `objc2_network_extension` is a second option beside utun + a root helper.
- **Territory exclusion as a scripted policy** (their France choice) rather than a
  filing.
- **Signed updates only, no unverified fallback** — the rule both projects broke.

**Not borrowed** (already listed above): Cashu/Lightning rails, the FIPS fork, the
IMAP/WebRTC/CDN covert transports, ANet's updater and TLS downgrade, Nostr as a
control plane.

### What the two reads mean for this ADR

- **The App Store gate is passable** — a VPN app with `packet-tunnel-provider` is
  live. The "high risk" line in workstream 3 is demonstrated, not theoretical.
- **Workstreams 3–6 describe what a shipping product actually built**, and macOS
  direct + a privileged service (our recommendation) is the route it chose.
- **Android does not have to go through Play**: APK + Zapstore is a real release
  path, which matters given this account's Play production-access history.
- **"Invitation = enrolment" exists** — join-request → admin-signed roster → removal
  as revocation. The first two candidates in "The differentiator" above are
  precedented and buildable.
- **Two credible answers to the French crypto question**: file ANSSI (as VisualTalk
  Pro already did, dossier 34842510) or exclude France (nostr-vpn's scripted policy).
  That choice belongs with the ADR that accepts the work, not here.
- **Cost sanity**: 10 months and ~200k lines bought a *full* product — mesh, DNS,
  ACLs, exits, money, five shells. A one-tunnel + invite-enrolment client is a
  fraction of that, so the person-day range above (54–84 after the Tauri revision)
  stands.
- **Update rule for us**: both prior-art projects ship an unverified update path.
  Whatever we build must sign its updates and must not keep an unverified fallback.
- **Do not take**: the Cashu/Lightning rails, the FIPS fork (use
  boringtun/WireGuard), the IMAP/WebRTC/CDN covert transports, or Nostr as a control
  plane.

## Open questions (with a recommendation each)

1. **MVP platforms** — mobile-only first, since the 2026-12-26 field test was an iPhone
   on 5G. *Recommend: iOS, then Android, then Windows, macOS last.*
2. **Enrolment mechanism** — invite-token HTTP enrolment on the appliance vs
   config/QR import. *Recommend the former; the latter makes the client a worse
   WireGuard app.*
3. **Tunnel core** — `boringtun` (BSD-3, Rust, one codebase) vs the GPL
   `wireguard-apple` / `wireguard-android`. *Recommend boringtun; verify it is
   maintained before committing.*
4. **Windows driver** — Wintun **source** is GPL-2.0, but the **prebuilt `wintun.dll`
   from wintun.net is distributed under a permissive licence**, and the Rust
   `wintun` crate is MIT (per the 2026-12-27 prior-art read) — so the licence
   question is much smaller than first assumed. *Confirm the redistribution terms
   of the exact DLL, then treat it as a dependency decision, not a counsel one.*
5. **macOS route** — notarized direct vs App Store. *Recommend direct.*
6. **Split vs full tunnel** — *Recommend split (`10.44.0.0/24` only), exactly as today;
   a full tunnel makes us the guest's ISP.*
7. **Naming and packaging** — the desktop build could ride in the appliance zip, but
   phones are store apps, so "bundled" degrades to a link + QR regardless.

## When this is picked up

1. Re-read ADR 0022 and this entry — including the **prior-art** section, which
   records two shipping implementations (what they got right, what they got wrong) —
   confirm which of the four differentiators is being bought, and write it into the
   ADR that accepts the work.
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
