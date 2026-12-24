# Market

A deploy-anywhere, LiveKit-compatible conferencing layer for organizations that need control over where their real-time communications run.

## 1. The Sovereign Cloud Imperative (France/EU)

The French and EU markets are driven by a regulatory push for digital sovereignty. US-cloud SaaS tools (Teams, Zoom, Meet) are increasingly disqualified for critical infrastructure due to:
- **SecNumCloud (ANSSI):** French standard for sovereign cloud security.
- **GDPR & Cloud Act:** Conflict of laws regarding data access.
- **Gaia-X:** European federated data infrastructure initiative.

## 2. Target Market: French OIVs & Defense

**OIVs (Operators of Vital Importance)** and **Government** entities are legally mandated to secure their critical infrastructure. They cannot use foreign-controlled SaaS for sensitive communications.

- **Beachhead:** French OIVs, Defense, and Sovereign Cloud providers seeking **SecNumCloud** qualification.
- **Expansion:** Broader EU government and regulated sectors (healthcare, energy, finance) under NIS2 and GDPR.

## 3. Competitive Landscape

- **US Titans (Teams/Zoom/Meet):** Disqualified by infrastructure control and data flow regulations.
- **Consumer E2EE (WhatsApp/Signal):** Disqualified by lack of admin control and enterprise compliance.
- **Jitsi:** Open-source, but lacks the integrated sovereign product and compliance focus. It is the closest structural competitor — the battlecard below is the honest, expanded version of that line.

### Battlecard — Jitsi Meet vs VisualTalk

Jitsi competes with us on the same promise ("private, self-hostable conferencing with no US vendor cloud in the media path") with a free license, zero install friction and E2EE on the media itself. We win on compliance productization, client quality and accountability.

| Axis | Jitsi Meet | VisualTalk | Read |
| --- | --- | --- | --- |
| License & price | Apache-2.0; free commercial self-hosting, forkable, embeddable | CE = PolyForm Noncommercial; commercial use requires Pro | Jitsi wins on cost; our open core is a trust/distribution strategy, not a price strategy |
| Trial friction | `meet.jit.si` + any browser: no install, no account, no server to run | Installed client + an organizer-operated LiveKit server | Jitsi wins top-of-funnel; store listings + one-click invite links are our counter |
| E2EE scope | libsignal E2EE on call audio/video, free, opt-in per meeting; breaks recording, streaming and telephony; no persistent key-verification UX | Pro E2EE on chat & files with TOFU pinning, sender binding, replay window, fail-closed sends; media via SFU, signalling plaintext | Jitsi wins the naive table ("free E2EE calls"); we win key hygiene — shipping safety numbers closes the UX gap |
| Feature breadth | Breakout rooms, polls, whiteboard, lobby, JWT tenants, SIP dial-in, Jibri recording/streaming, iframe embed, multi-region cascading | Host controls, per-guest one-time invite links, PMI/scheduling, notes, consent-bannered local recording & streaming (Pro), backgrounds (Pro) | Jitsi wins today; parity racing is a trap (see "Where we must not fight") |
| Self-host operations | DIY stack: Prosody + Jicofo + Videobridge + nginx + certs + tuning | Single LiveKit binary/compose stack plus a productized client | We win on server ops weight; they win on documented ecosystem |
| **Remote guests on an on-prem server** | Possible, but the operator assembles TURN/TLS/ICE from documentation; no verification, and a misconfiguration looks like a broken client | Publish-path knowledge, a preflight command that names the failing layer, and (ADR 0020) an appliance that takes a host to "verified" | **Our strongest differentiator**: the one case a cloud vendor cannot enter and a self-hosting project leaves the buyer alone in |
| Client | Browser tab; Electron desktop wrapper; React-Native mobile apps | Native Tauri shell (MB-scale, low RAM), Rust core, secrets never in the JS heap | We win; their desktop app is the bundled-Chromium model our positioning attacks |
| Governance | Code open, stewardship US (8x8); `meet.jit.si` is a US-hosted service | French editor; ANSSI cryptology declaration filed (dossier 34842510); export-control packet; GDPR-first docs | We win the beachhead: "open source" is not the same thing as sovereign |
| Accountability | Community support or third-party integrators | A vendor: EULA, support docs, store distribution, compliance dossier | We win regulated buyers who need a contractual counterparty |

### Where Jitsi blunts

For the sovereign niche (§2), Jitsi is a **project, not a compliant product**: US governance, DIY operations, zero compliance packaging, and a public instance that is out of scope for regulated use by construction. The indirect threat is stronger than the direct one: integrators wrapping Jitsi into national "sovereign" offerings — Jitsi as the engine inside competitors aimed at our niche.

### Where we must not fight

Do not race Jitsi on its axes: price, breakout-room/poll parity, browser-no-install reach. Defend the niche instead — compliance productization (audit logs, retention, certification dossier), key-control UX (safety numbers, the open item from the E2EE audit), client quality, and turnkey LiveKit operations. An hour spent on parity features is an hour not spent on the four pillars (§4).

## 4. Strategic Conclusion

VisualTalk wins by controlling the four pillars of sovereignty: **Infrastructure, Keys, Operations, and Data Flows.** We cede the general market and dominate the legally mandated sovereign niche in France first.

The head of the spear is **"on-prem LiveKit that remote guests can actually join"** (ADR 0020): the server in the customer's building, the staff on 4G, and a verification step that says it works. It is the only claim in this document that a cloud vendor cannot copy by adding a feature, and that a self-hosting project does not make at all — which is why it leads the pitch rather than sitting in a footnote.