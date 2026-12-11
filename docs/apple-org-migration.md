# Apple organisation migration — Miradata SASU (path B)

**Decision 2026-12-10 (owner): path B, deliberately unhurried.** The App Store
Connect account is an individual (personal) record; the publisher in `EULA`,
`EULA-PRO` and `PRIVACY.md` is **Miradata SASU**. The DSA trader check cannot
verify a company's Kbis against an individual's home address, so the account is
moved to the company rather than downgrading the declaration to the person.

The owner has: a **D-U-N-S number** for the entity, and the **Kbis**. No rush —
nothing is being lost while this is done properly. Path A (declaring the
individual) is **not** being used; do not resubmit as the individual.

**Update 2026-12-11 — the EU27 are live on the individual account.** The public
storefront lookup returns VisualTalk (3.3.33, free) in **FR, DE and US**, so the
trader check cleared with the 2026-12-10 documents rather than rejecting them a
second time. Two corrections follow: (a) the premise above ("the EU27 storefronts
were never lit") is obsolete — the migration now transfers a **live** listing,
which is the ordinary case and keeps the app on sale throughout; (b) the
"expect a second rejection" line in §6 did not happen. Nothing else changes: the
publisher is still meant to be Miradata SASU, and the individual's trader details
are now public on the EU product pages, which makes finishing path B *more*
worthwhile, not less. Console confirmation owed: the current state of
*Compliance → Digital Services Act*.

Status state: `docs/export-compliance-pro.md` §5 (2026-12-10 and 2026-12-11
blocks). This file supersedes `docs/apple-dsa-resubmission.md` (deleted): its
message assumed we were resubmitting as a person.

## 1. What Apple will check (get these right before paying anything)

| Item | Requirement | Our note |
| --- | --- | --- |
| D-U-N-S | Legal name **and** registered address must match the entity exactly as on the Kbis | If D&B holds "MIRADATA" while the Kbis says "MIRADATA SASU", or the address is formatted differently, enrolment fails the match. Correct it with D&B first (free update, allow 5–30 days) |
| Kbis | Recent `extrait RCS`, ideally under 3 months, showing name, SIREN, registered office and the président | `docs/kBis.pdf` is local-only and gitignored — keep it out of the repo |
| Authority | The person enrolling must be able to bind the entity | The Kbis names the président; Apple may ask for confirmation of authority |
| Website | A site clearly associated with the entity | **Known gap:** visualtalk.app names Miradata SASU only inside the privacy policy. Apple commonly rejects org enrolments whose website never mentions the company — add a visible legal notice (footer or `/legal/`) before applying |
| Contact | Email on a domain you control, phone you answer | These become the public EU trader contact |
| Money | Organisation membership is a **separate $99/year** unless Apple converts the existing individual membership | Ask which route applies before paying twice |

## 2. The sequencing (weeks, not days)

**Phase 1 — entity hygiene (no Apple dependency, ~1 week)**
1. Compare the D-U-N-S record with the Kbis character by character: name form,
   street, postcode, city. Fix D&B if they differ.
2. Add a visible company line to the site, e.g. footer:
   *"VisualTalk is published by Miradata SASU, RCS Bobigny 849 735 311."* Deploy
   it (`pnpm cf:site`) — Apple checks the live site, not the repo.
3. Export a fresh Kbis PDF; confirm it is readable and complete.

**Phase 2 — ask the sequencing question (~2 days, then Apple's pace)**
Send the note in §4. **Delivered 2026-12-10** through the Developer Support
contact form (`developer.apple.com/contact/case/.../submit`) because Apple's DSA
mail is a **no-reply** address — that form **opens a new case**: the follow-up
lives under **case 103029271288**, while the historical DSA
address-verification case is **103022306619** (opened 2026-12-03). Track both;
Apple's reply will quote the new number. Two answers are needed:
- **Convert or re-enrol?** Does Apple convert this individual account to an
  organisation (same membership, same team ID), or must a new organisation
  account be enrolled and the app transferred (new team ID)?
- **Does the DSA rejection block a transfer?** The rejection sits on the
  individual account; confirm the app can still be transferred out of it.

**Phase 3 — enrolment (Apple's pace: days to ~2 weeks)**
Complete the organisation enrolment with the D-U-N-S, accept the Program
agreement, and finish *Agreements, Tax, and Banking* for the company: W-8BEN-E,
DAC7, and the bank account — which finally matches its holder
(`Miradata SAS` was sitting under an individual account).

**Phase 4 — transfer the app (after enrolment is approved)**
`App Store Connect → App Information → Transfer App`. The listing, rating and
approved version survive; the app stays live outside the EU throughout.

**Phase 5 — trader declaration as the company**
Declare the trader as **Miradata SASU** at 12 rue Jacques Catric using the Kbis.
Then check *Pricing and Availability → App Availability*: the 27 EU rows must
clear, and the territory set must be re-checked (all EU27 plus worldwide minus
CN/RU/BY, per `export-compliance-pro.md` §5).

**Phase 6 — Pro**
Create the **Pro** record fresh under the organisation account from the start
(`com.katebg.visualtalk.pro`) — no transfer needed, and its EULA already names
the same entity.

## 3. What the transfer breaks (do not discover this the hard way)

- **Team ID changes** (if Apple re-enrols rather than converts): certificates,
  provisioning profiles and `src-tauri/gen/apple` must be regenerated —
  `pnpm ios:init` path plus `scripts/fix-ios-project.py`, then re-sign.
- **CI signing secrets** (`APPLE_*`, and the `IOS_CI_ENABLED` job) must be
  re-issued for the new team; the old credentials stop working.
- **Notarization / App Store Connect API keys** are per-account: regenerate.
- **Not affected:** Google Play, LiveKit, Android signing, the website.
- After the transfer completes, the now-empty individual membership can be
  cancelled to avoid two $99/year fees — but only after the transfer is
  confirmed.

## 4. The note to send (fill the brackets)

**Subject:** Case 103022306619 — VisualTalk: trader verification for Miradata
SASU, and the organisation-account question

Send this as **one** message. Do not paste an older draft underneath it: an
earlier version opened with "we are not resubmitting as the individual account
holder", which stopped being true once the 2026-12-10 documents went in through
the individual account. That contradiction is what made the last draft incoherent.

Delivered on 2026-12-10 via the Developer Support web form, it became **case
103029271288**. The subject still names 103022306619 deliberately (that is the
DSA thread the agent must cross-reference); if a reply says it cannot find that
case, answer with both numbers: follow-up 103029271288 / DSA row 103022306619.

`[D-U-N-S]` is the company's D-U-N-S number. Keep the real digits out of this
file (public repo); the owner holds them.

Hello,

Thank you for your e-mail of 10 December. VisualTalk's publisher is **Miradata
SASU** (RCS Bobigny 849 735 311, VAT FR64849735311) — the company named in our
EULA and privacy policy. This App Store Connect account, however, is still an
individual enrolment held by that company's president, and that difference is the
reason the trader verification has not succeeded.

In response to your e-mail, on 10 December we submitted the company's documents
through *Business → Complete Compliance Requirements*: the Kbis, the corporate
income tax (IS) declaration, the *liasse fiscale* and the IS balance statement.
We also hold Miradata SASU's D-U-N-S number: `[D-U-N-S]`.

We would be grateful for three answers:

1. Can the trader be verified from those company documents while the account
   remains an individual enrolment, or does the account have to be an
   organisation account for Miradata SASU?
2. If an organisation account is required: should **this** account be converted
   to an organisation, or should we enrol a new organisation account and transfer
   the app to it? And does the rejected declaration on this account block a
   transfer?
3. If the earlier rejection concerned a specific field or document rather than the
   identity mismatch, could you tell us which item failed, so that we do not
   repeat it?

We will follow whichever sequence you confirm, and we can supply any further
document within 24 hours. The app is not available in the EU pending this
verification; it remains available elsewhere.

Best regards,

`[FULL NAME]` — `[ROLE]`, Miradata SASU
`[PHONE]` · `[EMAIL]`

## 5. Do not do these

- Do not resubmit as the individual **again**. The 2026-12-10 submission is the
  one the note above explains; repeating it recreates the mismatch and spends
  another review cycle.
- Do not upload the Kbis against the individual account again.
- Do not enrol the organisation before the D-U-N-S matches the Kbis.
- Do not transfer while a release is in review, and do not cancel the individual
  membership before the transfer is confirmed.

## 6. If documents were already uploaded (2026-12-10)

Four documents — Kbis plus fiscal/accounting material (balance sheet, etc.) —
were submitted. What that means depends on **where** they went:

| Flow | Effect | What to expect |
| --- | --- | --- |
| **Organisation enrolment** (the right place for a Kbis) | Apple verifies that the legal entity exists, at its registered address, with the named signer; fiscal documents are useful corroboration | Proceed: Apple should reply with the convert-vs-transfer answer (`§4`) |
| **Individual account → DSA resubmission** (`Complete Compliance Requirements`) — **this is the branch taken on 2026-12-10** | The account's entity is still the person at a home address, so a company's Kbis cannot verify it — however complete the package is | **Observed 2026-12-11: it was ACCEPTED, not rejected.** The app went live in FR/DE (see the header update and `export-compliance-pro.md` §5) |
| **Reply on case 103022306619** | A human queues it, usually against the DSA question, sometimes against the org request | Wait for a written answer; do not re-upload the same set |

In every case: **upload nothing further until Apple answers** (repeated submissions
push the thread to the back of the queue), and do not pay for a second membership
until Apple confirms whether this account is being converted or a new one is being
enrolled.