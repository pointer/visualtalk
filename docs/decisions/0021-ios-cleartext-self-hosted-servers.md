# 0021: iOS may connect to cleartext self-hosted servers (`NSAllowsArbitraryLoads`)

- Date: 2026-12-26
- Status: accepted
- Supersedes: nothing; tightens the mobile half of [0020](0020-on-prem-appliance.md)

## Context

The 2026-12-26 on-prem field test put an iPhone on the tailnet (Path B of
[0020](0020-on-prem-appliance.md), `docs/on-prem-livekit-remote-guests.md`) and
it failed with the opaque `could not establish signal connection: Load failed`
against a server that Android-relevant checks and the desktop app reached
without trouble. Two causes, in order: Windows Firewall (fixed on the spot with
tailnet-scoped allow rules), then **App Transport Security**: neither
`Info.plist` nor `Info-pro.plist` set any `NSAppTransportSecurity` key, so iOS
applied its default policy and refused cleartext `ws://` to every non-localhost
host — the LAN address and the tailnet address alike.

ATS cannot be satisfied for the shapes self-hosting actually takes:

- Exception domains (`NSExceptionDomains`) accept **hostnames only**, and a
  home/office server is usually a bare private IP or a CGNAT (`100.64.0.0/10`)
  tailnet address.
- `NSAllowsLocalNetworking` covers RFC 1918 and link-local ranges but **not**
  CGNAT, so it would fix LAN joins and leave Path B dead.
- Self-signed `wss://` fails ATS certificate trust as well, so "just use TLS"
  is not available to a server whose certificate no public CA will issue for a
  private address.
- A LAN server typically has **no certificate at all**, and inside a VPN tunnel
  the tunnel already provides confidentiality — demanding TLS there buys
  nothing the tunnel does not already give (the Path B shape in
  `docs/on-prem-livekit-remote-guests.md` §6).

Self-hosting is the product ([0020](0020-on-prem-appliance.md)): an iPhone that
cannot join the owner's own server is a broken promise, not a hardening win.

## Decision

Both `src-tauri/Info.plist` and `src-tauri/Info-pro.plist` set

```xml
<key>NSAppTransportSecurity</key>
<dict>
    <key>NSAllowsArbitraryLoads</key>
    <true/>
</dict>
```

i.e. iOS permits cleartext `ws://`/`http://` to user-configured servers. The
two files stay key-for-key in sync as before.

Compensating controls, none of which this weakens:

- Every server URL is typed or invited by the user themselves; there is no
  bundled endpoint an attacker could downgrade.
- Guest-token issuer URLs are still refused unless loopback, private-range or
  `https://` (`validate_token_issuer_url`), so the bearer-capability hop keeps
  its own cleartext rule.
- Media is DTLS-SRTP encrypted regardless of the signalling scheme; cleartext
  signalling exposes no media.
- Invitation links carry a signed, short-lived token, not a password.

## Consequences

- iOS builds **before** this change cannot join cleartext servers at all; the
  fix only reaches phones in a new build (development install or TestFlight),
  so the field test's iPhone stays broken until the iOS app is rebuilt from a
  tree containing this ADR.
- App Store review: `NSAllowsArbitraryLoads` is declarable and common in
  self-hosted-client apps; it does not change the export-compliance position
  (`ITSAppUsesNonExemptEncryption` reasoning is untouched — DTLS-SRTP and TLS
  were already in the inventory).
- macOS reads the same file but ignores ATS keys; desktop behaviour is
  unchanged on every platform.
- **Android parity is a named follow-up, not part of this decision.** Release
  Android builds enforce the same default (no cleartext exception ships in the
  generated manifest), so a Play-build phone fails Path B exactly like the
  iPhone did. The Android fix is a `network_security_config.xml` permitting
  cleartext for the private and CGNAT ranges (narrower than iOS's blanket
  key); until it lands, `docs/on-prem-livekit-remote-guests.md` must be read as
  "Path B works from desktop today, from phones once both exceptions ship".

  **Android parity implemented 2027-01-02** — with one correction to the plan
  above: Android's `network-security-config` cannot express CIDR ranges (a
  `<domain>` is one hostname or one IP address), so "private + CGNAT ranges" is
  not expressible and the narrower shape was dropped. Parity is therefore the
  same blanket permit iOS makes: `scripts/fix-android-project.py` patches
  Tauri's generated `app/build.gradle.kts` from
  `manifestPlaceholders["usesCleartextTraffic"] = "false"` to `"true"` in
  `defaultConfig` (debug already had `"true"`), with the marker comment
  "Cleartext signalling for self-hosted servers". The compensating controls
  above apply unchanged. **Still owed at the next Android release:** the two
  `/how-to/` sentences that say Android tunnel addresses do not work yet, and
  the cleartext row in `docs/on-prem-livekit-remote-guests.md`, become true only
  when a build containing this patch reaches Play.

## Alternatives considered

- `NSAllowsLocalNetworking` only — rejected: leaves Path B (CGNAT) dead, and
  Path B is the shape [0020](0020-on-prem-appliance.md) calls the headline.
- Per-domain exceptions — rejected: IPs are not expressible.
- wss-only iOS with a public CA certificate (Path A) — kept as the **long-term
  default**: when the appliance ships TLS termination out of the box, this key
  should be revisited and narrowed. It is not a fix for tonight's LAN/tailnet
  server, which has no name and no certificate.
- Shipping a bundled CA and pinning it — rejected for now: it moves trust
  material into the binary and complicates every customer's renewal.
