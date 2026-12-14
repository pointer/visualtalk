# 0015: Blockchain not adopted for identity, key directory or audit trails

- Date: 2026-12-14
- Status: accepted

## Context

An exploratory question, not a work request: use a ledger for decentralized
identity (wallet login), an on-chain directory of participant/device public
keys, caller authentication, token-gated rooms and hashed call logs as proof of
existence — with audio/video left on WebRTC. The repo had no position on any of
it, so this records where the idea stops and why, to stop it recurring. It does
not schedule work.

Two facts decide most of it:

- **There is no stable identity to register.** Keys are one ephemeral keypair
  per meeting with no ratchet (`docs/agent-playbook.md`, risk table), and
  invite/issuer identities are minted fresh per join — ADR 0006 already
  concludes "there is no stable identity to pin across meetings". Any key
  directory, on a chain or not, needs long-lived per-identity keys and a
  namespace first. VisualTalk has neither by design: identity is a display name
  plus a locally minted JWT `sub` (`src-tauri/src/token.rs`), and there are no
  accounts.
- **The trust root is already the customer.** The organizer's server mints the
  tokens and the customer operates the SFU. Replacing that authority with a
  public registry inverts the sovereignty positioning (the four pillars in
  `Business Plan/product.md`) and puts a third party back in the data flow.

Two related questions are already settled and must not be re-planned here:
server-side egress recording and streaming are refused inside E2EE rooms while
local recording stays allowed (ADR 0012, decision 4), and live translation was
withdrawn entirely (ADR 0009).

## Decision

1. Media stays on WebRTC (LiveKit today, SFU-agnostic per ADR 0010). Nothing
   ledger-shaped goes in or near the media path.
2. **Rejected:** wallet/key-pair login (non-crypto buyer, unsolved key
   recovery, new App Store account obligations, new crypto primitive);
   on-chain key directory (nothing stable to publish; the organizer's server is
   the trust root by design); token/NFT-gated rooms (no community or
   paid-access surface exists); DHT-based participant verification (rooms are
   tens of participants on a server the customer already owns, so a local log
   is faster and cheaper); VoIP caller authentication (no PSTN/SIP — the
   authentication surface is the organizer-signed invite).
3. **The audit-trail idea survives, reshaped.** Not "anchor call-log hashes on
   a chain", but a verifiable meeting record produced on the customer's own
   storage: canonical roster and key events, hash-chained, authenticated with
   **HMAC-SHA256** under an organizer-held key — the primitive already ships in
   `token.rs` and the ADR 0006 invite capability, so no new crypto. This is the
   "compliance packaging — audit logs" roadmap item in `product.md`, not a
   blockchain feature.
4. **Anchoring is the customer's step, not ours.** We export the record and its
   head hash; whether it goes into an internal WORM store, the customer's own
   chain, or an eIDAS qualified timestamp is a deployment choice. For EU
   regulated buyers a qualified timestamp is recognised and cheaper than an L1
   transaction.
5. Public third-party verifiability (signatures instead of a MAC) is
   deliberately not adopted now: Ed25519 is a **new declared crypto
   characteristic**, so it carries a fresh ANSSI filing, an export-control
   packet sync and EULA/PRIVACY crypto text — a price no buyer in this segment
   has asked for yet.
6. Key Transparency is the one idea worth revisiting, and only if VisualTalk
   ever **federates** — two organisations calling each other with no shared
   authority. Even then the design is a transparency log, not a chain.

## Consequences

- Nothing changes in `src-tauri/`, `src/`, the store listings or the compliance
  documents. No dependency added, no crypto touched, ANSSI attestation 34842510
  unaffected.
- The real prerequisite for any key directory stays open, and it is a product
  decision with a declaration-wording check, not an infrastructure one:
  persistent per-identity keys, pinned per saved contact, so TOFU survives past
  a single meeting.
- Re-open only on a federation decision or a customer requiring publicly
  verifiable attestations. Until then "no blockchain" is the answer, and the
  audit artefact to build is the HMAC-authenticated meeting record.
