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
| License & price | Apache-2.0; free commercial self-hosting, forkable, embeddable | CE = AGPL-3.0 (free commercial self-hosting, source public); Pro is the paid app | The licence gap on cost closed 2027-01-02; the open core is a trust/distribution strategy, and the E2EE/streaming layer is what is paid |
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

### Adjacent LiveKit stacks — MiroTalk LK (observed 2026-12-31)

A closed-test tester who had installed VisualTalk, called it "rough and unfinished" and could not work out what it was for pointed at [MiroTalk LK](https://github.com/miroslavpejic85/mirotalk-lk) as the thing he had expected. It is the nearest neighbour we have: a **self-hosted web meeting app on LiveKit** — the same media server, wrapped in a browser page instead of a native client. It is not Jitsi: same SFU, same "your server, guests join by link, no account" promise, AGPL-3.0.

As published today: a Node/TypeScript app on Docker Compose (one script installs app, LiveKit and Redis with Nginx + Let's Encrypt on Ubuntu, or point it at LiveKit Cloud). **Guests open a link in a browser and install nothing** (an optional PWA install exists). Host controls and co-hosts, room passwords, waiting room, webinar mode, OIDC SSO; shared whiteboard (Excalidraw); recording with LiveKit Egress or in the host's browser (local or S3); RTMP streaming; **live captions** (Whisper/OpenAI/Deepgram) and an AI meeting summary; webhooks and an HTTP API; iframe embed; horizontal scaling (Redis, LiveKit clusters); bundled coturn TURN; 19 UI languages; optional end-to-end encryption. One maintainer (Miroslav Pejic) with a family of MiroTalk apps; ~38 stars, 117 commits on this one. AGPL-3.0 free to self-host, with a paid licence ($129 / $599) for closed-source or rebranded use.

| Axis | MiroTalk LK | VisualTalk | Read |
| --- | --- | --- | --- |
| What a guest does | Opens a URL — nothing to install, any modern browser | Installs VisualTalk, then opens the organizer's invite link | **They win the top of the funnel outright.** This is exactly the gap the tester hit |
| Client | Browser tab (optional PWA): the meeting is a web page in the guest's browser | Native Tauri shell, small, accountless, no browser, no tab to keep alive | Our client thesis only matters once someone has installed it; it does not answer this objection |
| Feature breadth | Whiteboard, live captions + AI summary, waiting room, webinar mode, SSO, webhooks/HTTP API, S3 recording, iframe embed, scaling | Host controls, per-guest one-time invite links, PMI/scheduling, notes, contacts, local recording, Pro streaming, Pro E2EE chat/files + safety numbers, media E2EE design accepted but platform-limited (ADR 0012/0013/0014) | They are well ahead on meeting features; parity racing is the same trap as with Jitsi |
| Operations | One compose file + install script, coturn bundled, documented TURN and scaling, LiveKit Cloud optional | `livekit-local.py` / `onprem-install.py` wizard, VPN-assist path for remote guests (ADR 0020, ADR 0022) | We win the *remote guest on a phone on mobile data* path and a productised client; they win documentation breadth and TURN |
| Licence & accountability | AGPL-3.0 (network-service source obligation), single maintainer, community support | CE **AGPL-3.0 too** (since 2027-01-02) plus a French editor, ANSSI cryptology declaration (34842510), EULA/PRIVACY/support, App Store distribution; Pro under a commercial EULA | Licence parity now — we still win regulated buyers who need a contractual counterparty, and the AGPL obligation (offer your modified source to network users) is one a homelabber never notices |

**What it teaches us, independently of the competition.** The tester did not complain about features; he could not tell what the app was. Both answers to that are packaging, not engineering: (a) a first-run screen that says the app needs a meeting server and links the site's how-to (in progress); (b) telling a tester "do not start a meeting — I send you the link", because an install with no server cannot do anything.

**Open strategic question, not decided here:** a browser guest-join page, or none said out loud. MiroTalk LK shows that "guests join from a link, nothing to install" is the default expectation for anything self-hosted on LiveKit, and the README concedes there is no browser join. That is an ADR-sized decision (client surface, E2EE boundary, invite model), not a backlog item.

### The Rust elephant

The comparison above is unfair to neither side only if one fact is said out loud: **the competitor is TypeScript and Node with "no build step", and it is ahead on features and on onboarding.** VisualTalk is 11.7k lines of Rust across 38 files (`src-tauri/src/`) behind a Tauri webview; its iOS build is 7.9 MB. Rust has not made us ship more, it has made every feature cost a Rust change and a JSX change, and it is invisible to a tester. Saying "Rust" as the answer to MiroTalk LK is answering a question the buyer did not ask.

What the Rust core genuinely buys — and what MiroTalk LK structurally cannot claim:

- **No server of ours in the trust path.** A browser client cannot hold a LiveKit API secret, so MiroTalk LK keeps it in its Node app server, and that server thereby becomes a party that must run, patch and secure: host sessions (`HOST_USERS`, `SESSION_SECRET`), OIDC, Redis state, webhooks, an HTTP API. VisualTalk has no app server: the organizer's device holds the secret (`ServerProfile.api_secret`, never returned to the UI — ADR 0004) and signs each LiveKit JWT locally in Rust (`token.rs`, invite capability HMAC included). The external guest-token issuer is optional (ADR 0006), not load-bearing. Fewer components to defend, no account system, no session store — the architecture a regulated buyer can audit in one place.
- **Security logic that is not JavaScript in a tab.** Signing, invite capability, persistence and (Pro) E2EE run in one core shared by macOS, Windows, Linux, iOS and Android. A web meeting app's host sign-in, tokens and state live in Node.
- **Footprint while the app runs** — no bundled engine, no background service, no push SDK (the `why-tauri` page).
- **A real trade-off, in their favour too:** keeping the secret on the organizer's device is only appropriate for a *trusted organizer on their own machine*; their design keeps it on a server and hands browsers short-lived tokens. Regulated buyers will ask that question — answer it with the model, not with Rust.

What Rust does **not** buy:

- **Feature velocity** — see the breadth row; a one-maintainer TypeScript project has more meeting features than we do.
- **The top of the funnel.** Nothing in Rust makes a guest install anything; browser join is TypeScript's home turf.
- **Comprehension.** No user has ever seen the Rust core; the tester saw an empty screen.
- **The "no Chromium" line against this competitor.** It is true against Electron; MiroTalk LK bundles no engine either — it borrows the guest's browser. Against a web app the ledger is simply "8 MB install, no tab" versus "nothing to install, a tab".

So Rust is a **moat for the regulated niche** (no app server, no accounts, secret custody on the organizer's device, one auditable core) and a **cost everywhere else**. That is consistent with the doctrine above — do not race on features — and it decides where the effort goes: sell the architecture to the buyers in §2 (DPAs, ANSSI, "no third party in the media *or signalling* path"); do not sell Rust to a tester.

## 4. Strategic Conclusion

VisualTalk wins by controlling the four pillars of sovereignty: **Infrastructure, Keys, Operations, and Data Flows.** We cede the general market and dominate the legally mandated sovereign niche in France first.

The head of the spear is **"on-prem LiveKit that remote guests can actually join"** (ADR 0020): the server in the customer's building, the staff on 4G, and a verification step that says it works. It is the only claim in this document that a cloud vendor cannot copy by adding a feature, and that a self-hosting project does not make at all — which is why it leads the pitch rather than sitting in a footnote.