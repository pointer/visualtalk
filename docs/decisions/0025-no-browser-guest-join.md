# 0025: No browser guest join — the guest installs the app, and we say so

- Date: 2027-01-01
- Status: proposed (drafted for an owner decision: accept or reject)
- Relates to: [0004](0004-individual-livekit-invites.md) (invites, secret custody),
  [0006](0006-optional-guest-token-issuer.md) (the one server-side token surface),
  [0012](0012-media-e2ee-architecture.md) (E2EE boundary),
  [0017](0017-integration-surface.md) §3 (no hosted control plane),
  [0019](0019-qr-invite-handoff.md) (QR handoff),
  [0020](0020-on-prem-appliance.md) (the deployment we sell),
  [0021](0021-ios-cleartext-self-hosted-servers.md) (cleartext self-hosted servers)

## Context

On 2026-12-31 a closed-test tester said VisualTalk was "rough and unfinished",
could not work out what the app was **for**, and named
[MiroTalk LK](https://github.com/miroslavpejic85/mirotalk-lk) as the thing he had
expected. `docs/feature-gap-mirotalk-lk.md` answered the feature half of that
(webinar mode, waiting room and whiteboard shipped the same day) and left one item
explicitly open:

> **Open strategic question, not decided here:** a browser guest-join page, or none
> said out loud. MiroTalk LK shows that "guests join from a link, nothing to
> install" is the default expectation for anything self-hosted on LiveKit … That is
> an ADR-sized decision (client surface, E2EE boundary, invite model), not a backlog
> item.

— and closed with the sentence that matters: none of the parity items "fixes the
reason the tester bounced … he could not tell what the app was, and his alternative
installs nothing."

The comparison itself lives in `Business Plan/market-section.md` §3. `README.md:44-45`
and the how-to — `site/how-to/index.html:454` and `site/how-to/fr/index.html:272` —
already state the fact in public ("there is no browser join" / "il n'y a pas de
connexion navigateur"). What the repo has never done is **decide** it. A fact that appears
in the copy by accident is still an accident; this record makes it a choice with
reasons, so it stops being re-asked every time a neighbour ships a feature.

## What a browser guest would actually require here

Not "a small web page" — four separate things, each checked against the tree:

1. **Someone must mint the guest's LiveKit JWT**, and a browser cannot: the
   signature needs the server's API secret. Today the organizer's device holds it
   and never releases it — `src-tauri/src/commands/invites.rs:519-521`, "The
   organizer's API secret never leaves this process" — and the invite is a bearer
   capability: `visualtalk://join?…` built at creation (`invites.rs:508`), redeemable
   by the app only (`invites.rs:376` rejects anything else). The one server-side
   alternative already exists and is **optional**: `packages/guest-token-issuer`
   (`GET /health`, `POST /v1/token` in `src/server.js:137,143`; HMAC capability over
   `{iss, purpose, room, exp}`, ADR 0006). Note what it is not: no client, no UI, no
   room-admin surface — and its shared links cannot carry webinar or waiting-room
   modes (`invites.rs:532-540`).
2. **A secure context, and no mixed content.** Camera and microphone capture require
   a secure context (`navigator.mediaDevices` is undefined on an insecure origin),
   and a page served over HTTPS may not open a `ws://` socket. A browser guest page
   therefore forces **HTTPS + WSS on the customer's server**.
3. **The secure context our headline deployment does not have.** ADR 0021 exists
   because a home/office LiveKit is reached at a bare private IP or a CGNAT tailnet
   address with no certificate any public CA will issue; the how-to's Option A ends
   at `ws://<that address>:7880` and the app is deliberately allowed cleartext. A web
   guest would work on Option B (LiveKit Cloud, `wss://`) and on a Path A domain, and
   be **dead on the LAN/VPN shape the on-prem appliance is built for**.
4. **A second frontend, and a public one.** Token minting, settings, recording,
   persistence and every secret sit behind Tauri IPC to Rust. A web build needs a
   different data path, its own layout, mobile surface and i18n — and its bundle is
   **public source**. Pro ships E2EE from a private repository
   (`src-tauri/e2ee-pro/`, gitignored); web-shipping that code publishes it, which
   the export-control work treats as a materially different posture (published crypto
   source is treated differently under ENC/TSU and the French regime), and a
   JavaScript reimplementation would be a **second** implementation of the declared
   crypto — ANSSI attestation 34842510 describes the product as distributed. Safety
   numbers and TOFU pinning assume a persistent local store a browser tab does not
   have.

## Decision

1. **No browser guest join.** A guest installs VisualTalk. The invitation is the
   ordinary `visualtalk://join?…` deep link and its QR (ADR 0019) — nothing else.
2. **The absence is stated, not implied.** It already is in `README.md:44-45` and in
   the how-to, EN and FR. Two surfaces do not carry it yet and should: `SUPPORT.md`
   (§"Invitations: one link per guest" is where an operator looks) and
   `site/llms.txt` — the latter needs `pnpm cf:site`, so it rides the next deploy.
3. **The reason is the trade, written down once.** The guest pays an ~8 MB install
   (iOS 3.6.1 IPA: 7,961,771 B). The operator pays nothing new: no domain, no
   certificate, no Nginx, no app server to patch, no session store, no OIDC, no
   Redis. MiroTalk LK's "guests install nothing" is bought with exactly those — a
   Node app server holding `LIVEKIT_API_SECRET`, and a one-script Ubuntu install
   that brings up Nginx and Let's Encrypt, because a browser app *needs* HTTPS
   (§3 of `market-section.md`).
4. **If a browser surface is ever built, it is not this app's**: a separate thin
   page beside the LiveKit stack (the ADR 0006 / ADR 0017 §3 pattern), Community
   Edition only (no E2EE claim, no Pro code), served by the customer over HTTPS,
   holding no secret on any device, minting only via an HMAC capability. A public
   web bundle also distributes source, so the licence posture is settled *before*
   it exists, not after.
5. **No hosted join page operated by us** — that is a third party in the signalling
   path, contradicted by ADR 0017 §3, `PRIVACY.md` and the EULA.

## What would reopen this

Named triggers, so the answer is not "whenever a competitor ships":

- a **named paying buyer** whose guests cannot install the app (managed devices, a
  store they cannot use) — the prompt ADR 0017 asks for before a new surface;
- **qualitative evidence that invitations go unanswered**: ask the people we invited
  whether they installed it and, if not, why. There is no telemetry by design;
  `docs/outreach-campaign.md` §7 is the whole funnel;
- a **second** web-on-LiveKit entrant *and* MiroTalk LK's paid licence visibly
  selling — i.e. the category converting, not merely existing.

Any of the three ⇒ a superseding ADR carrying the guardrails above and a costed
build plan. None is satisfied today.

## Also considered, and why not

- **Serve the guest page from `guest-token-issuer`.** It would turn the optional
  issuer into a load-bearing server on the organizer's LAN, hand the customer the
  HTTPS/domain/Nginx work anyway (point 2 above), and it still has no client, no UI
  and no room-admin surface — and cannot express the invite modes we shipped on
  2026-12-31 (`invites.rs:532-540`).
- **An `https://` invite URL that redirects into the app.** Same install, one extra
  hop, a public hostname to keep alive for no gain.
- **Build the SolidJS frontend for the web.** The data path is Tauri IPC: secrets,
  token minting, recording, persistence. A web target re-implements all of it, and
  its bundle publishes whatever code it contains — including Pro's, if it ever
  reached a browser.
- **Embed a meeting in an iframe.** The same secure-context constraint as above,
  plus a third-party frame in someone else's page — the opposite of "the media server
  is in your building".

## Consequences

- **Nothing that ships changes.** No code, no dependency, no crypto change: ANSSI
  attestation 34842510 stays valid and `ITSAppUsesNonExemptEncryption=false` (owner
  decision, 2026-12-08) is untouched.
- **We give up, deliberately**: the click-a-link demo, onboarding parity with every
  web stack, and some unknown share of the tester bounce. The cheap half of that
  bounce was never the join page: a first-run screen that says what this app is
  remains the better fix, and it is not this record's business.
- **We keep**: no app server in the trust path, no accounts, secret custody on the
  organizer's device, one auditable core — the things a browser client structurally
  cannot hold (ADR 0004, ADR 0017, and ADR 0022's reasoning).
- The how-to's existing sentence ("there is no browser join") should eventually
  carry one clause of *why*. Not done here; it needs `pnpm cf:site` when it is.
- **Open, and not answered here — the licence asymmetry.** CE is non-commercial
  (`EULA` §3 lists "commercial business operations, corporate communications" as
  excluded; §11 requires a commercial licence for commercial source use), while the
  alternative is AGPL-3.0: a small company may self-host MiroTalk LK for free. The
  buyer `README.md` names — "organisations with confidentiality constraints" — cannot
  legally use our free edition and must buy Pro, which is unreleased and unpriced.
  That is a pricing and positioning decision with its own record, not an architecture
  one, and it is the sharper of the two exposures.
