# VisualTalk Pro — Export-Compliance Packet (DRAFT)

> **Version française :** `docs/export-compliance-pro.fr.md` (translation
> for French counsel / ANSSI-DG Trésor formalities; this English original
> governs in case of divergence — keep both in sync when editing).

> **Status: internal draft for the Pro Edition (E2EE) record.** Not legal
> advice. Items marked **TBD** await the owner's fact sheet; the EAR
> jurisdiction conclusion (§3) and the EU/SBDU position (§4) must be
> confirmed by qualified export-control counsel. The French ANSSI
> declaration is **filed and attested** (2026-10-20, dossier n° 34842510).
>
> Scope: VisualTalk **Pro Edition** only (`com.katebg.visualtalk.pro`). The
> Community Edition ships **no** proprietary cryptographic implementation
> (E2EE is a compile-time stub), so its store records declare no non-exempt
> encryption usage.

## 1. Product summary

- Product: VisualTalk Pro — bring-your-own-server video-conferencing desktop
  and mobile application (Tauri v2; Rust backend, web frontend).
- Publisher: Miradata, RCS Bobigny 849 735 311, VAT FR64849735311,
  205 rue de Paris, 93260 Les Lilas, France. *(Registered office updated
  2027-01-02; the §5 passages dated 2026-12 below quote the former address,
  12 rue Jacques Catric.)*
- Cryptographic function: **end-to-end encryption of user chat messages and
  file transfers** between meeting participants. Audio/video is transported
  by the customer-operated LiveKit server using standard WebRTC
  DTLS-SRTP/TLS — no custom cryptographic module is involved.
- Distribution: mass market, retail, via Apple App Store / Google Play
  (object code only; no source of the Pro E2EE module is distributed).
- Encryption is **not** used for DRM, general-purpose computing, or covert
  storage beyond the user-visible E2EE feature.

## 2. Cryptographic description (facts from the shipped code)

| Function | Algorithm | Parameters | Standard | Implementation (version) |
|---|---|---|---|---|
| Key agreement | ECDH | NIST P-256 (256-bit) | SP 800-56A | RustCrypto `p256` 0.14, pure Rust |
| Key derivation | HKDF | SHA-256, info `visualtalk-e2ee-v1` | RFC 5869 | manual HMAC-SHA256 over `sha2` 0.11 |
| Hash / MAC | SHA-256, HMAC-SHA256 | 256-bit digest | FIPS 180-4, RFC 2104 | RustCrypto `sha2` 0.11 |
| Content encryption | AES-256-GCM | 256-bit key, 96-bit IV, 128-bit tag | FIPS 197, SP 800-38D | RustCrypto `aes-gcm` 0.11.1 |
| Random generation | CSPRNG | OS-entropy seeded | — | RustCrypto `rand` 0.10 |
| Transport (not custom) | TLS 1.2/1.3, DTLS-SRTP | per platform / LiveKit | IETF | platform & library defaults |

Notes for the classification narrative:
- All algorithms are **standard, publicly documented** NIST/IETF primitives;
  there is **no proprietary or non-standard cryptographic algorithm**.
- Implementation is pure Rust from publicly available open-source crates
  (RustCrypto). No FIPS 140-validated module is used or claimed.
- The E2EE feature is compile-time gated (`--features e2ee`); the Community
  Edition binary contains no cipher implementation.
- `cargo tree --features e2ee` spot-check (2026-10-19): `p256` and `aes-gcm`
  are direct dependencies of the app only; all other crypto crates in the
  graph are standard RustCrypto components (aes, ghash, hmac, hkdf, sha2,
  rand/rand_chacha). `ring` appears solely as a transitive TLS dependency
  (rustls via the LiveKit stack) — transport security, not custom crypto.

## 3. US EAR analysis (draft — counsel to confirm)

**Jurisdiction first — likely conclusion: NOT subject to the EAR**
(analysis of 2026-10-20, following receipt of the ANSSI attestation):

- VisualTalk Pro is **French-origin** software, developed and built in
  France by Miradata. Its cryptographic functionality comes solely
  from **published** open-source crates (RustCrypto, public on crates.io).
  Under **15 CFR §734.3(b)(3)**, published software is **not** "subject to
  the EAR"; there is no encryption foreign-direct-product rule reaching a
  French-made product built from published sources; and with no US-origin
  *controlled* content, the de minimis question is moot.
- Consequence if counsel confirms: no ECCN assignment, no License Exception
  ENC reliance, **no BIS self-classification report**, no SNAP-R
  registration — the US filing apparatus does not attach at all. Since
  2026-12-08 Apple's NO declaration ships **ahead of** that confirmation
  (§6): the opinion is now a retrospective check on an exemption claim
  already made, and a dissent forces the §6 revert to YES.
- **The conclusion is fragile against change**: it breaks if the product
  ever incorporates non-published US-origin crypto components, if
  development/build moves to the US, or if controlled US technology is
  used. Re-run this analysis on any such change (same spirit as the ANSSI
  attestation's "crypto unchanged" clause).

**Fallback if counsel finds the product IS subject to the EAR:**

- Likely classification: **5D002** (information security software),
  mass-market eligibility under **License Exception ENC, §740.17(b)(1)**:
  object code, publicly available standard cryptography, retail, no
  post-shipment support obligations beyond ordinary consumer updates.
  Self-classification yields **ECCN 5D992 / authorization MMKT**.
- Report mechanics — **corrected 2026-10-20** (earlier drafts of this
  packet wrongly described a one-time pre-release filing to
  `bisencryption@bis.doc.gov`): per **Supplement No. 8 to Part 742**, the
  mass-market self-classification report is a **CSV emailed to
  `crypt-supp8@bis.doc.gov` and `enc@nsa.gov`**, submitted **annually by
  February 1** covering the preceding calendar year. It is
  **retrospective — NOT a pre-release gate**: a Dec-2026 launch would make
  the first report due 2027-02-01. Verify addresses/format against current
  BIS guidance at filing time.
- Pre-drafted artifacts, **on HOLD / do-not-send** until counsel lifts the
  hold (gitignored, PII-dense): `docs/bis-self-classification-report.csv`
  and `docs/bis-self-classification-email.md` (send conditions documented
  in the email draft).
- Sanctions screening: standard OFAC compliance applies to store
  distribution (platforms handle territory availability). **TBD:** confirm
  no additional direct-distribution channels.

## 4. French / EU dual-use

- **French declaration: DONE.** The ANSSI cryptology declaration was filed
  on 2026-10-20 and ANSSI issued the deposit **attestation — dossier
  n° 34842510, dated 2026-10-20** (PDF:
  `~/Downloads/attestation-dossier-34842510.pdf`; archive to `~/Backups/`
  and off-machine). The French "fourniture en France" obligation is
  discharged. Caveat: future versions stay covered **only while the
  cryptologic characteristics are unchanged** — any change to the crypto
  stack requires a new declaration before distribution (rule recorded in
  `src-tauri/e2ee-pro/README` and `docs/anssi-declaration-visualtalk-pro.md`).
- **EU dual-use export — the remaining French/EU item.** The attestation
  explicitly points extra-EU distribution to the **SBDU** (Service des
  biens à double usage, DG Trésor) under **EU Regulation 2021/821**,
  Category 5 Part 2. **TBD (counsel):** whether worldwide store
  distribution of this mass-market crypto software requires any SBDU
  formality/authorization or is covered by the general software note /
  mass-market treatment. This — not the BIS side (§3) — is the live
  pre-release filing question.
- First-release date and distribution territory list (owner decision,
  2026-10-19): **worldwide simultaneous release** in all store territories,
  targeting the **week after App Review approval** — as soon as possible
  (Phase 3 of the ship calendar targets submission in the Dec 2026 window).
  Sequencing rule: any required French/EU filing must be complete **before**
  that first-availability date; the release is gated on it, not the reverse.

## 5. Mainland China and restricted territories

**Mainland China — EXCLUDE from initial availability (recommended; owner to
confirm).** A China launch is a separate legal project, not a checkbox:

- **PRC Cryptography Law** (effective 2020-01-01) and the revised
  **Commercial Cryptography Regulations** (effective 2023-07-01): commercial
  cryptography products are subject to OSCCA certification/type-approval
  regimes, and import/export of commercial cryptography items is
  list-controlled. Applicability to a foreign mass-market E2EE consumer app
  is untested, and E2EE messaging services (WhatsApp, Signal) are
  effectively blocked in China.
- **Apple's mainland China storefront requires an ICP filing** (MIIT) for
  every app since Oct 2023 — which in turn requires a Chinese legal entity
  and domestic hosting. Neither exists for a bring-your-own-server app like
  VisualTalk, so the China storefront is not reachable on this timeline.
- **Google Play is unavailable in mainland China**; Android distribution
  would run through local stores with their own filing/certification
  requirements.
- **PIPL** (data protection) and data-localization duties would attach to
  any China-facing operation.

Decision path: deselect mainland China in App Store Connect territory
availability at submission. Revisit only with dedicated PRC counsel and a
business case (local entity, ICP, OSCCA certification, PIPL program).

**Russia / Belarus:** since 2022 BIS has restricted License Exception ENC
availability for many encryption items to Russia/Belarus; platform-mediated
consumer distribution sits in a gray zone. **TBD (counsel):** confirm
whether to deselect these territories at initial release — recommended yes.

**Embargoed destinations** (Cuba, Iran, North Korea, Syria, and the covered
Ukrainian regions): blocked by the store platforms themselves; no action
beyond never circumventing platform territory controls.

**EU Digital Services Act — trader status (added 2026-11-23).** Apple blocks
distribution in all 27 EU member states until a DSA trader declaration
(Regulation (EU) 2022/2065, trader traceability) is filed and approved in
App Store Connect (Compliance → Digital Services Act). VisualTalk declared
**trader** on 2026-11-23 (status at writing: In Review); the declaration
reuses the same legal-entity fields as the ANSSI packet (legal name,
address, SIRET, VAT, contacts). Accepted consequence: the DSA requires
these trader details to be displayed publicly on EU product pages — the
entity data of the French filing is therefore also public App Store
metadata. Operational rule: **no App Store record (CE or Pro, any
platform) is submitted before trader status is approved**, otherwise EU
storefronts stay dark and can hold the first release — exactly what hit
iOS CE 3.3.33 (approved 2026-11-11, EU blocked until the declaration was
filed 12 days later). **Outcome 2026-12-11: cleared — the EU27 are live**
(see the 2026-12-11 status block below); the rule stays in force for the Pro
record, which has not been submitted yet.

**Apple DSA address verification — documents uploaded 2026-12-08 (case
103022306619, opened 2026-12-03).**
Developer Support (Jean-Paul) asked for one document showing the **address
entered in App Store Connect**, because the DSA submission needs identity
verification before the organisation-account request can proceed. Accepted
forms: (1) a change-of-address document from the postal service; (2) a
document from the local registration office showing name + address;
(3) a recent utility bill, invoice, bank statement or government letter
showing name + address. Upload only through the secure link Apple sends from
`AppleSupport@email.apple.com`, then reply to the case email.
**Status 2026-12-08: the owner uploaded the Kbis (registre extract) plus
supporting documents through the secure link AND replied on the case thread.**
The ball is with Apple — awaiting the verification decision (and, behind it,
the organisation-account request). The DSA verification itself does not change
the CE listing.
Ranking for PII exposure, least invasive first (for future requests):
**(2) the Kbis / registre extract** (registration-office document — no
financial data, and it already matches the SIRET/VAT fields used in the ANSSI
packet and the DSA declaration), then (3) a utility bill or tax notice, and
only as a last resort a bank statement (contains account numbers).
✅ `docs/kBis.pdf` was **tracked in the public repository** (committed
2026-11-23, `59b4820`) and was **untracked on 2026-12-08** (owner decision,
option B): `git rm --cached` plus a new `.gitignore` rule `docs/*.pdf`, which
also covers the two store-correspondence PDFs that were untracked but *not*
ignored. The file stays on disk locally for the Apple upload.
Two consequences to keep in mind: the blob is **still retrievable from history**
at commits before 2026-12-08 (a true purge would need a rewrite + force-push,
deliberately not done) — and PDFs in `docs/` must now be published explicitly
with a `!docs/<file>.pdf` line.

**Status 2026-12-10 — the declaration was REJECTED, not pending
(owner-reported). This supersedes the `In Review` reading below.** Apple's
e-mail (App Store Team): *"We weren't able to verify your trader contact
information for the Digital Services Act compliance. Please resubmit your valid
trader contact information as soon as possible so that your app remains
available in the European Union."* The Console now shows
*Compliance → Digital Services Act* — 27 countries/regions — last updated
2026-11-23 — **`Rejected`**, and the Business page carries a red banner ending
in **`Complete Compliance Requirements`**.

Everything else on that page has cleared since 2026-12-09, which narrows the
gate to the DSA alone: Paid Apps Agreement **`Active`**, bank account
`Miradata SAS` **`Active`**, both US tax forms `Active`, and
**`Directive on Administrative Cooperation – 7th Amendment`** (DAC7, the EU
platform-operator tax declaration) **`Active`**.

Plain-terms cause: the account holder is the **individual** at a home address in
Les Lilas, while the evidence uploaded on 2026-12-08 was the **Kbis of
Miradata at its registered office** (12 rue Jacques Catric). Those are two
different legal identities at two different addresses, so Apple could not tie
the proof to the trader contact information on the account. The rejection is
therefore consistent with the A/B fork below — it is not a new problem, it is
that fork being decided *for* us.

**Decision 2026-12-10 (owner) — path B: the account moves to Miradata.**
The owner holds the **D-U-N-S number** and the **Kbis**; path A (declaring the
individual) is withdrawn, deliberately unhurried. Checklist, phases and the
message to Apple: `docs/apple-org-migration.md`.

**Status 2026-12-11 — the EU27 are LIVE; the individual resubmission looks
APPROVED, not rejected.** Verified from outside the Console with the public
storefront lookup API (`itunes.apple.com/lookup?bundleId=com.katebg.visualtalk&
country=fr` and `country=de`, plus `country=us`):

| Field | Value |
| --- | --- |
| App | VisualTalk, `trackId` 6821962299, `bundleId` com.katebg.visualtalk |
| Storefronts returning it | **FR ✔, DE ✔, US ✔** — EU distribution is no longer blocked |
| Version / release | **3.3.33**, `releaseDate` 2026-11-23T08:00:00Z |
| Price / rating / OS | Free (`Gratuit`/`Gratis`), 4+, iOS 15.0+, iPhone + iPad |
| Seller / artist (public) | **AHMED KATEB GHEMARI** (the individual account) |

Consequences:

1. **The DSA trader gate is satisfied at account level** — an app appears in an
   EU storefront only after that check clears. This supersedes the 2026-12-09
   per-app `✗ "Trader Status Not Provided"` rows and the 2026-12-10 expectation
   of a *second* rejection for the documents filed through the individual
   account (`apple-org-migration.md` §6): whatever was different about the
   2026-12-10 package, Apple accepted it. The owner should still open
   *Compliance → Digital Services Act* and record the row's current state
   (`Approved`/`Active`?) and any mail dated after 2026-12-10 — this block is an
   outside observation, not a Console reading.
2. **Path B is unchanged and slightly easier to sequence.** Miradata
   remains the intended publisher; the migration now acts on a **live** listing,
   which is the ordinary case *(corrected 2026-12-17: it is an in-place migration
   of the team — there is no transfer at all; see the block above)*.
   Nothing in it needs re-deciding — but the EU27 are no longer dark, so the
   "unhurried" pace costs nothing in availability.
3. **The trader details are now public on the EU product pages.** The trader
   block at the bottom of an EU listing (name, address/contact as filed) is not
   exposed by the lookup API — check it once in a browser on
   `apps.apple.com/fr/app/visualtalk/id6821962299`. If the home address is
   displayed there, that is exactly the exposure path A described, and it is a
   reason to keep path B moving rather than to reverse course.
4. **The App Store still sells 3.3.33 — 3.4.0 is submitted, not live.**
   *(SUPERSEDED 2026-12-17: 3.4.0 went live on 2026-12-12 — see the block
   immediately below. Kept for the record.)* The
   iOS 3.4.0 archive was uploaded 2026-12-11 (Transporter: *app has finished
   processing*) and the version record was submitted for review the same day —
   ASC submission **`8e0cf5d0-fbf4-4798-9d88-efe8d5d5f8ae`**, status *Waiting
   for Review* (`release-notes-3.4.0.md` §3). Until it is approved and released,
   organizer tools, saved contacts and the streaming banner are **not** on iOS,
   so every statement about the shipped iOS build must still be checked against
   3.3.33 — and the public `/how-to/` caveat that says so must only be rewritten
   once 3.4.0 is actually live.

**Status 2026-12-17 — 3.4.0 is LIVE on the App Store (released 2026-12-12).**
The App Store now sells **3.4.0**, so the shipped-iOS caveat above is history.
Verified from outside the Console with the public storefront lookup
(`?bundleId=com.katebg.visualtalk&country=fr`, `de`, `us`):

| Field | Value |
| --- | --- |
| `version` | **3.4.0** in FR, DE and US |
| `currentVersionReleaseDate` | **2026-12-12T03:43:23Z** (all three) |
| `price` / OS | 0 (free), iOS 15.0+ |
| `sellerName` | **AHMED KATEB GHEMARI** — the individual account is still the seller, so the migration below is not done and the public seller identity is still the thing path B fixes |

Consequences:

1. **Organizer tools, raised hands, saved contacts and the streaming banner are
   now on iOS** — every statement about "what the shipped iOS build does" moves
   from 3.3.33 to 3.4.0. The public `/how-to/` (EN + FR) and `/llms.txt` copy has
   been swapped in the repo; **`pnpm cf:site` still owed** by the owner, and the
   live pages are the ones that matter (the 2026-12-09 lesson).
2. **Approval took one day, not two weeks**: submitted 2026-12-11, released
   2026-12-12. Record the real date — `releaseDate` stays 2026-11-23 (the app's
   first release) and `currentVersionReleaseDate` is the version date.
3. **Nothing about the Pro record changes.** Pro has never been submitted; its
   export answers (`§6`) still assume the Pro bundle id.

**Update 2026-12-17 — Apple confirmed the migration route (case 103029271288).**
Developer Support answered the sequencing question, and the answer is the
in-place route: *"the team itself will be migrated to the company account and the
app will be in the team"* — so **no app transfer**; *"you don't need to pay for a
second membership, and the new organization membership keeps the same expiration
date"*; *"your seller name and App Store Connect company name on the App Store
automatically change to the organization's legal name"*; *"this process doesn't
disrupt the availability of apps already on the App Store"*. The membership is
"partially deactivated" while the organisation enrolment completes. So the EU27
stay live throughout and the public seller identity becomes Miradata with no
transfer step. Three things Apple did not state, now asked on the case: whether
the **Team ID** (and its certificates/profiles) survives, whether the accepted
**DSA declaration** and the public EU trader block follow the entity, and how the
**tax/agreement** records are re-filed as the company
(`apple-org-migration.md` §3, §4b).

What to do, in order:

1. **There is no reason to read in the Console.** `View` on the `Rejected` row
   only lists the 27 EU countries (owner-confirmed 2026-12-10); the only Apple
   statement is the e-mail sentence quoted above.
2. **Do not resubmit as the individual.** Path A is withdrawn by the owner's
   2026-12-10 decision, not by the facts: the individual declaration did clear
   (see the 2026-12-11 block), so the reason to avoid repeating it is that it
   keeps the publisher a person at a home address while the EULA and PRIVACY
   name Miradata. Further resubmissions would not move path B forward.
3. ~~Ask Apple the sequencing question~~ **Answered 2026-12-17, completed
   2026-12-21.** In-place migration of the team — no app transfer, no second fee —
   and the three follow-ups are answered as well: the **Team ID does not change**,
   the **DSA must be submitted again for the company**, and the **tax information
   is re-entered with new agreements** (see the 2026-12-21 block below). The
   message to send now is `apple-org-migration.md` §4c.
4. Then follow the phases: reply to Apple (`apple-org-migration.md` §4c, the
   pre-flight confirmation) → the migration window (the CIP portal is dark;
   *Agreements, Tax, and Banking* redone as the company: W-8BEN-E, DAC7, bank)
   → **resubmit the DSA as the company** → verify the seller name, the public EU
   trader block, the Team ID and the territories.

**Status 2026-12-21 — Apple stated the migration's pre-flight, and two things do
NOT carry over (case 103029271288).** The second Developer Support mail says the
migration can start *"at any time"* and settles the three questions that were open
on 2026-12-17. What each part means for this packet:

| Apple's 2026-12-21 point | Consequence here |
| --- | --- |
| *"The team ID will not change after the migration"* | certificates, provisioning profiles, `gen/apple` and the CI signing secrets survive — no re-signing wave, so no gap in which the live app cannot be updated |
| *"Once the account becomes migrated, then you have to submit the Digital Services Act again for the company"* | **the individual-account trader declaration does not follow the entity.** This is the compliance exposure of the migration: a pending declaration is exactly what kept a live app out of all 27 EU storefronts from 2026-11-23 to 2026-12-11. File the company declaration first, then verify availability with `?bundleId=com.katebg.visualtalk&country=fr` (also `de`, `us`) rather than a Console row |
| *"…and also the Tax information with new agreements"* | W-8BEN → **W-8BEN-E**, agreements re-accepted, DAC7 re-filed, bank holder finally matching the entity. No export-control impact |
| *"The Certificates, Identifiers & Profiles portal is unavailable during the migration process"*, and *"the account can't be accessed as long as organization enrollment will take to complete"* | plan the window in a quiet week. The two sentences disagree about App Store Connect access, so assume the stricter reading; nothing is pending now (3.4.0 released 2026-12-12, Pro never submitted) |
| *"Sales and Trends reports for the individual membership won't be available after the migration is complete"* | export any report wanted for the record before starting; nothing in this packet depends on it |
| *"earnings … are sent to the bank account that was active when the migration started"* | moot for CE: free app, no in-app purchases |

**Export-control position: unchanged.** The migration changes *who publishes*, not
*what is exported* — no algorithm, curve, key size or usage changes, so **ANSSI
attestation 34842510 stays valid**, no BIS/SBDU position moves, and the CE/Pro
`ITSAppUsesNonExemptEncryption` answers are untouched. The publication identity in
`EULA`, `EULA-PRO`, `PRIVACY.md` and every page of the site is *already* Miradata; the migration is what makes the App Store agree with the documents.

**Also verified 2026-12-21, from outside the repo:** the deploy that was still owed
on 2026-12-17 has run — the live `/how-to/` advertises **3.4.0 (2026-12-12)** and
the publisher notice sits in the footer of the EN and FR homes, `/how-to/`,
`/downloads/`, `/privacy`, `/why-tauri/` and `/pro/`. That closes the "`pnpm
cf:site` still owed" item of the 2026-12-17 block, and it means Apple's website
pre-condition is satisfied on the **site** side; only the domain-registrant
question remains open (`apple-org-migration.md` §1).

**Status 2027-01-02 — Apple will initiate the organisation migration on request,
and the app stays on sale while the company trader declaration is reviewed.** Not
an export-control change; recorded here because this section owns the *who
publishes / what is on sale* record (`apple-org-migration.md` header).

- **The website requirement is satisfied by the site notice** — Apple: *"your
  company's legal notice and information publicly visible … is what is required to
  verify the association with your organization, so the public-facing company
  information on your site is sufficient."* No change to the `visualtalk.app`
  registration; the live footer *"Published by Miradata, France."* / « Édité par
  Miradata, France. » is the evidence.
- **EU availability continues during the new DSA review** — Apple: *"your app will
  remain available on the App Store while your new organization trader declaration
  is being completed and reviewed."* The declaration is still owed (2026-12-21);
  the 2026-11-23 → 2026-12-11 dark window is not expected to repeat. Verify with the
  storefront lookup anyway.
- **Apple-triggered, owner-completed:** owner says ready → Apple triggers → owner
  completes the organisation enrollment (Miradata entity, D-U-N-S, Kbis). The CIP
  portal is down for the whole window.
- **Nothing changes for the filings**: ANSSI attestation 34842510 and
  `ITSAppUsesNonExemptEncryption=false` (2026-12-08) are untouched — the migration
  changes *who publishes*, not *what is exported*.

**Status 2026-12-31 — iOS 3.5.0 is live, so "nothing pending" holds and the
migration window can be booked.** Not a compliance change; recorded here
because this section owns *what is actually on sale*. Apple's review-outcome
mail (2026-12-31) accepted **App Version 3.5.0 for iOS** under ASC submission
`b6390024-cb8a-4d76-a8a3-53f34a4e341d` and says "eligible for distribution";
its only clock is the **submission** (Dec 30, 2026 12:59 PM PST), and an
approval is not a release, so the table below comes from the public storefront
lookup:

| Field | Value |
| --- | --- |
| `version` | **3.5.0** — es, it, be, ch, jp, de, us, gb, ca at the first check (05:00Z), while **fr still answered 3.4.4** at 09:02Z. The lookup is CDN-served and inconsistent: fr answered 3.5.0 on three passes at ~09:10Z, then fr and de answered 3.4.4 again at 10:05Z, while us/gb/ca stayed on 3.5.0 throughout — judge by several storefronts over several passes, never by one reply |
| `currentVersionReleaseDate` | **2026-12-31T05:22:57Z** (every storefront that answers 3.5.0) |
| `releaseDate` | 2026-12-11 in fr/de (first availability there), 2026-11-23 elsewhere — never a version date |
| `sellerName` | **AHMED KATEB GHEMARI** — unchanged, still the individual; `apple-org-migration.md` path B stays the plan |

1. **The migration gate is satisfied again.** submit → release → migrate: 3.5.0
   released 2026-12-31, no version in review, no upload in flight.
2. **Export-control position unchanged.** 3.5.0 adds no cryptography (server
   profiles, a connection probe, clipboard paste, dialog/shortcut polish,
   FR/ES Settings translations, floating bars). `ITSAppUsesNonExemptEncryption`
   stays `false`; **ANSSI attestation 34842510 stays valid**.
3. **The §5 copy triggers ran and were published the same day.**
   `site/how-to/index.html` and `site/how-to/fr/index.html` (visible prose **and**
   JSON-LD step 1) plus `site/llms.txt` §iOS now say 3.5.0 / 2026-12-31; the
   how-to links `visualtalk-server-3.5.0.zip` (`6c1cc4978777…`), the 3.4.4 zip is
   gone, and the downloads page was regenerated for the tag
   (`build-downloads-page.py --tag v3.5.0`, 9 desktop assets + the server zip).
   `pnpm cf:site` ran; the **live** pages were fetched afterwards (how-to EN+FR
   prose + JSON-LD, `llms.txt`, `/downloads/`, and the live zip's SHA-256 =
   `SHA256SUMS.txt`).
4. **Play unchanged.** The public listing still returns **HTTP 404**: 3.5.0
   (`3050000`) sits on closed testing (Alpha), and the production-access
   application filed 2026-12-23 is still in review.

**Status 2026-12-28 — iOS 3.4.4 is live (uploaded, approved and released the
same UTC day), so the migration's "nothing pending" pre-condition holds again.** Not
a compliance change; recorded here because this section owns the *what is
actually on sale* question, and because nothing in flight is what makes the
organisation migration schedulable.

| Field | Value |
| --- | --- |
| `version` | **3.4.4** in fr, de, us, gb, ca |
| `currentVersionReleaseDate` | **2026-12-28T23:19:25Z** (all five) |
| `releaseDate` | **2026-12-11** in fr/de (first availability there), 2026-11-23 elsewhere — never a version date |
| `sellerName` | **AHMED KATEB GHEMARI** — unchanged, still what `apple-org-migration.md` fixes |
| Delivery | Transporter UUID `cd82e6df-aa6c-4bd1-908d-82beba2c223c`, 2026-12-28T10:37:41Z (11:37 local); IPA 7,858,561 B, MD5 `9ecf987e8af3af65b2c37762702440aa` |

1. **The migration gate is satisfied.** submit → release → migrate: the IPA was
   delivered 11:37 local, attached to the 3.4.4 record, submitted, and **released
   23:19:25Z** (00:19 on the 29th in Paris), so no version is in review and no
   build is mid-upload.
   The §4c go-ahead may be sent. The **company DSA declaration** must still be
   re-filed afterwards (Apple, 2026-12-21) and the EU27 can go dark while it is
   reviewed — 18 days in the 2026-11-23 → 2026-12-11 precedent.
2. **Export-control position unchanged.** 3.4.4 adds no cryptography: a
   local-network warning on invitations, and `NSAllowsArbitraryLoads` in both
   plists so iPhone/iPad can reach a self-hosted server on a private address
   (ADR 0021 — an App Transport Security setting, not a cipher). The guest-token
   issuer's cleartext rule, DTLS-SRTP media encryption and
   `ITSAppUsesNonExemptEncryption=false` (the 2026-12-08 owner decision) are
   untouched: **ANSSI attestation 34842510 stays valid**.
3. **Public copy is updated in the repo, not yet published.**
   `site/how-to/index.html` and `site/how-to/fr/index.html` (prose **and**
   JSON-LD step 1) plus `site/llms.txt` §iOS now say 3.4.4 / 2026-12-28;
   **`pnpm cf:site` is the owner's step**, and until it runs the live pages still
   advertise 3.4.3.
4. **Play unchanged.** The public listing still returns **HTTP 404** (re-checked
   2026-12-30): 3.4.4 sits on closed testing only and production access is still
   in review from 2026-12-23.

**Status 2026-12-24 — iOS 3.4.2 is live, and the migration's "nothing pending"
pre-condition is now met.** Not a compliance change; recorded here because this
section owns the *what is actually on sale* question, and because this is the
fact that unblocks the organisation migration.

| Field | Value |
| --- | --- |
| `version` | **3.4.2** in fr, de, us, gb, ca, es, it, be, ch |
| `currentVersionReleaseDate` | **2026-12-24T05:38:20Z** (all nine) |
| `releaseDate` | **per storefront**: 2026-12-11 in fr/de (the day the EU unlocked), 2026-11-23 in us/gb/jp. It is *first availability in that storefront*, not a version date and not a worldwide constant |
| `sellerName` | **AHMED KATEB GHEMARI** — unchanged, which is exactly what `apple-org-migration.md` exists to fix |
| ASC submission | `7700aadb-6887-49ce-a1a5-5af649ecf5d7`, approved 2026-12-23, released 2026-12-24 |

1. **The migration gate is satisfied.** The recorded sequence was submit →
   release → migrate; with 3.4.2 released there is no version in review, no build
   mid-upload and no profile renewal due, so the §4c go-ahead may be sent. The
   **DSA declaration must still be re-filed for the company** after the migration
   (Apple, 2026-12-21), and the EU27 can go dark while it is reviewed — the
   2026-11-23 → 2026-12-11 precedent was 18 days.
2. **Export-control position unchanged.** 3.4.2 adds no cryptography (multi-line
   chat composer, mobile safe-area layout, toolbar columns) and
   `ITSAppUsesNonExemptEncryption=false` still rests on the 2026-12-08 owner
   decision — **ANSSI attestation 34842510 stays valid**.
3. **Public copy is updated in the repo, not yet published.**
   `site/how-to/index.html` and `site/how-to/fr/index.html` (prose **and** JSON-LD
   step 1) plus `site/llms.txt` §iOS now say 3.4.2 / 2026-12-24;
   **`pnpm cf:site` is the owner's step**, and until it runs the live pages still
   advertise 3.4.1.

Accepted cost of doing this correctly rather than quickly: **the trader identity
stays a person while the EU27 are already live** (since 2026-12-11), so nothing
is lost by moving deliberately — the listing stays on sale through the migration.
The one real exposure in the meantime is that the trader details the
EU product pages publish are the individual's; check that block once in a browser
(`apps.apple.com/fr/app/visualtalk/id6821962299`) and then proceed with the
phases.

**Status 2026-12-09 — still `In Review` after 16 days; the entity/address
mismatch is the likely stall (owner-reported, added 2026-12-09 — SUPERSEDED by
the 2026-12-10 rejection above; kept for the record).** Observed on
the Business page: the DSA trader declaration is unchanged since 2026-11-23,
the Paid Apps Agreement reads `Processing` (banking update, 24 h hold), the
bank account is `Miradata SAS` / country France / bank currency EUR / royalty
currency USD `Processing`, both US tax forms are `Active`, 175 countries are
offered. Reading: the banking/agreement state does **not** hold the EU27 — the
free CE app is governed by the Free Apps Agreement (`Active`), so paid-app
processing only gates the Pro record. **The DSA trader declaration remains the
sole EU27 blocker.**

Likely cause, now identified: three entity records disagree. The
**account-level legal entity and address are the individual's** (personal
enrolment, home address in Les Lilas — deliberately not written down in this
public file), the **document supplied for address verification is the Kbis** of
Miradata at its registered office (12 rue Jacques Catric, 93260 Les Lilas
— §1), and the **declared trader entity is Miradata** (RCS Bobigny
849 735 311). Apple verifies a document against the address entered on the
*account*: a Kbis naming a different entity at a different address cannot
verify a personal-account address, and a personal account cannot declare a
company as trader. Two coherent paths — one of them has to be chosen:

- **A — verify the individual (fast):** upload a document at the *account*
  address in the account holder's name (registration-office document, then a
  utility bill / tax notice; bank statement only last). Consequence, already
  accepted above: the EU product page publicly displays the individual's name
  and **home address** while `EULA` / `EULA-PRO` / `PRIVACY.md` name
  Miradata.
- **B — finish organisation enrolment for Miradata** (D-U-N-S), transfer
  the app, declare the company as trader. Slower, keeps the listing live during
  the transfer, and is the only path that makes the store page consistent with
  every legal document in this repo. It also removes the bank-holder mismatch
  (`Miradata SAS` account under an individual enrolment).

Chase action: reply on case 103022306619 (or open a fresh ASC case under
*Agreements, Tax, and Banking*), quoting the **app's Apple ID** — App Store
Connect → *App Information*, also in the URL after `/apps/` — plus the
2026-11-23 filing date and the 2026-12-08 document upload. (Careful:
`docs/application-35979941.pdf` and `docs/attestation-dossier-35979941.pdf` are
**French government** documents from `demarche.numerique.gouv.fr`; 35979941 is an
administrative dossier number, **not** an Apple identifier — it was wrongly
written into this packet on 2026-12-09 and must not be quoted to Apple.)
**Follow-up sent 2026-12-10** through the Developer Support contact form (Apple's
DSA mail is a no-reply address; that form opens a *new* case each time) → **case
103029271288**. Track both numbers: the reply will quote the new one. Availability
is a **separate** per-app
step that an approved DSA does not perform for you — re-check
`Pricing and Availability → App Availability → Countries and Regions` for all
EU27 plus worldwide-minus-CN/RU/BY (per the 2026-11-23 note, only ~15–17
territories had ever been selected).

**App-level symptom — and the missing entry point (2026-12-09, second
screenshot).** `Pricing and Availability → App Availability` lists **146
countries or regions** (the account offers 175, so 29 are deselected at app
level) and marks **every EU row with ✗ "Trader Status Not Provided"**, tooltip
*"Trader status is required for distribution on the App Store in the European
Union."* That wording is **not** the account-level `In Review`, and no editable
control is visible anywhere to provide or re-submit trader status for an app
record: Business → Agreements has no such field, Compliance → Digital Services
Act is read-only, `App Information` has none, `Pricing and Availability` only
edits territories, and **`App Compliance`** (new sidebar entry, badged "New") is
the one unexplored candidate. Two readings stay open — (a) a missing per-app
confirmation step, (b) ASC rendering a pending declaration as "not provided" —
**and (b) is the answer: the 2026-12-10 rejection e-mail and the red banner's
`Complete Compliance Requirements` link are the submission surface, and the
per-app rows simply mirror the account-level state.** Path-B sequence and the
message to Apple: `docs/apple-org-migration.md`. Also noted: the page still
offers **Set Up
Pre-Order**, which ASC normally shows only for an unreleased app, so the record
may be in an unexpected state; ask Apple to check it.

## 6. App Store Connect — encryption answers (Pro record)

Current build declaration (set in `src-tauri/Info-pro.plist`):
`ITSAppUsesNonExemptEncryption = NO` — the **exempt mass-market** posture.
**Owner decision 2026-12-08**, superseding the 2026-10-19 "declare YES until
counsel confirms" rule (the same day that flip had first been made and then
reverted).

What NO asserts: Pro's encryption is limited to exempt uses — standard
published algorithms (NIST/IETF) from public RustCrypto crates, no
proprietary or non-standard crypto, per §2 — i.e. Note to Category 5 Part 2 /
5D992-type mass-market treatment. Nothing in the binary changed; the claim
rests on our own §3 analysis, **not** on a counsel opinion, which does not
exist yet. That exposure is accepted by the owner and recorded here.

ASC questionnaire (App Encryption Declaration) with NO:
1. "Does your app use encryption?" → **Yes.**
2. "Is it limited to exempt uses?" → **Yes — exempt mass-market** (standard
   published algorithms only, per §2).
3. "Does it use proprietary or non-standard encryption?" → **No**.

**When the questionnaire appears.** With `<false/>` in the built app's
`Info.plist`, App Store Connect treats the build as declaring no non-exempt
encryption and does not present the per-submission export-compliance
questionnaire. The three answers above are what that `NO` asserts, and what to
give whenever App Store Connect does prompt — for example for an archive built
before 2026-12-08, whose bundled key is still `<true/>` (that archive must be
answered as YES, Q2 "No").

**Revert path — use this if counsel dissents.** One artifact is still owed:
a written opinion that either (a) the product is **not subject to the EAR**
(the §3 jurisdiction conclusion — the expected outcome for French-origin
software built from published open-source crypto) or (b) mass-market/exempt
eligibility (Note to Category 5 Part 2 / 5D992-type). If it lands and
contradicts this declaration: set `Info-pro.plist` back to `<true/>`, answer
Q2 "No", and rebuild before the next upload. YES is always shippable — it
only adds questionnaire friction.

*The former second condition — "the one-time BIS self-classification report
is filed" — stays REMOVED: per §3 that report is retrospective, applies only
if the product is subject to the EAR at all, and never gates release or the
Apple declaration.*

**Submission rule:** upload only an archive built **after** 2026-12-08, so
its bundled `Info.plist` carries `<false/>`. An older Pro archive still
declares YES and must be answered as YES (Q2 "No") if it is ever uploaded.

Community Edition record: keep `ITSAppUsesNonExemptEncryption = NO` — the CE
binary contains no custom crypto; transport security comes from platform
TLS/DTLS (Apple exemption: limited to OS encryption / exempt usage).

## 7. Owner fact sheet — inputs still required (TBD)

- [x] Planned first-availability date (owner, 2026-10-19): worldwide
      simultaneous release, week after App Review approval — as soon as
      possible (submission targeted in the Dec 2026 Phase 3 window),
      **subject to the territory exclusions in §5** (mainland China
      recommended excluded; Russia/Belarus TBD via counsel). Hard
      gate: the French filing is **complete** (ANSSI attestation, dossier
      n° 34842510, 2026-10-20); the remaining gate before first
      availability in ANY territory is the EU/SBDU export position (§4).
      Counsel's EAR confirmation (§3) is no longer a release gate — it is a
      retrospective check on the Apple declaration already shipped (§6) —
      and the BIS report never gates release (§3).
- [x] ANSSI cryptology declaration filed and **attestation received**
      (dossier n° 34842510, dated 2026-10-20). Covers future versions only
      while cryptologic characteristics are unchanged; extra-EU
      distribution referred to the SBDU (§4). Owner to-do: archive the
      attestation PDF to `~/Backups/` and off-machine.
- [x] Territory exclusions confirmed at submission: deselect mainland
      China in ASC availability (§5 recommendation — owner to confirm);
      Russia/Belarus decision from counsel.
- [x] DSA trader status approved for the record (Compliance → Digital
      Services Act) before submission; EU27 stay blocked until then
      (lesson of the 2026-11-23 iOS CE release stall; see §5). **Satisfied in
      effect 2026-12-11** — the app is listed in FR/DE storefronts. The Console
      row's own state is still unread (see the 2026-12-11 block in §5).
- [x] Confirmation that RustCrypto crates are the only cryptographic
      components in the Pro binary (spot-checked via `cargo tree`, see §2;
      `ring` present only as transitive TLS).
- [ ] Annual units/revenue expectations (some reports ask; platforms also
      provide sales data).
- [ ] Counsel engagement for: EAR jurisdiction confirmation (§3), EU/SBDU
      export position (§4), and a retrospective review of the Apple NO
      declaration already shipped (§6). The French declaration is already
      filed and attested; BIS self-classification artifacts are drafted and
      on HOLD (§3) pending counsel's jurisdiction call. Ready-to-send draft
      emails (FR + EN) with the fixed-fee scope, screening questions,
      end-Nov deadline and a sending checklist:
      `docs/counsel-engagement-email.md` (scope updated 2026-10-20). First
      contacts: CCI / Team France Export advisory desk, then 2–3
      export-control firms.
- [x] Decision point keep `YES` vs flip to `NO`: **flipped to `NO`** (owner,
      2026-12-08), overriding the 2026-10-19 "YES until counsel confirms"
      rule: the exempt mass-market claim (Note to Cat. 5 Part 2 /
      5D992-type) is declared on the strength of our own §3 analysis. Risk
      accepted by the owner and recorded in the plist comment + §6. Counsel's
      written opinion remains owed as a retrospective check — a dissent
      triggers the §6 revert path to `YES`. **Rebuild the Pro bundle after
      this change** so the uploaded archive carries `<false/>`.

## 8. References

- 15 CFR §734.3(b)(3) (published software not subject to the EAR), §740.17
  (License Exception ENC, mass market), §742.15, Supplement No. 8 to Part
  742 (mass-market self-classification report), Supp. 1 to Part 740.
- EU Regulation 2021/821 (dual use), Category 5 Part 2.
- Apple: "Export Compliance — App Encryption Declaration" developer docs.
- This repo: `src-tauri/e2ee-pro/e2ee.rs` (private, gitignored),
  `src-tauri/Info-pro.plist`, `src-tauri/tauri.pro.conf.json`,
  `EULA-PRO` §8 (export compliance clause shown to users).