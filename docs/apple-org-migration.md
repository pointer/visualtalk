# Apple organisation migration — Miradata SASU (path B)

**Decision 2026-12-10 (owner): path B, deliberately unhurried.** The App Store
Connect account is an individual (personal) record; the publisher in `EULA`,
`EULA-PRO` and `PRIVACY.md` is **Miradata SASU**. The DSA trader check cannot
verify a company's Kbis against an individual's home address, so the account is
moved to the company rather than downgrading the declaration to the person.

The owner has: a **D-U-N-S number** for the entity, and the **Kbis**. No rush —
the EU27 storefronts were never lit, so nothing is being lost while this is done
properly. Path A (declaring the individual) is **not** being used; do not
resubmit as the individual, and do not upload the Kbis against the individual
account again.

Status state: `docs/export-compliance-pro.md` §5 (2026-12-10 block).
This file supersedes `docs/apple-dsa-resubmission.md` (deleted): its message
assumed we were resubmitting as a person.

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
Send the note in §4 on the existing thread (case 103022306619) or the enrolment
case. Two answers are needed:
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

**Subject:** Case 103022306619 — Miradata SASU organisation account and app
transfer (VisualTalk, record `[RECORD_ID]`)

`[RECORD_ID]` = the app's **Apple ID**: App Store Connect → *App Information*
(also the number in the address bar, `.../apps/<number>/...`). It is **not**
35979941 — that is a French administrative dossier number that ended up in these
docs by mistake on 2026-12-09. If you cannot find the Apple ID quickly, drop the
parenthetical: the case number plus "VisualTalk" identify the app.

**Because the 2026-12-10 uploads went into the DSA resubmission on the individual
account, open the message with this paragraph** — it tells the reviewer why a
company's documents arrived there, and folds both sequencing questions into the
same answer:

> On 10 December we submitted, through *Business → Complete Compliance
> Requirements*, the documents of **Miradata SASU** (RCS Bobigny 849 735 311):
> the Kbis, the corporate income tax (IS) declaration, the fiscal package
> (`liasse fiscale`) and the IS balance statement. We did so because the
> publisher of this app is Miradata SASU — named in our EULA and privacy policy —
> while this App Store Connect account is still an individual enrolment held by
> that company's president. We are preparing to move the account to the company
> and hold its **D-U-N-S number**. Please tell us whether the trader can be
> verified from these company documents while the account remains individual, or
> whether we must complete organisation enrolment and transfer the app to it
> first; and if a transfer is required, whether the rejected declaration on this
> account blocks it.

Hello,

We received your e-mail of 10 December about the Digital Services Act
verification on our account. We are not resubmitting as the individual account
holder: the publisher of this app is **Miradata SASU** (RCS Bobigny 849 735 311,
VAT FR64849735311), and our EULA and privacy policy name that company, so the
trader declaration must be made by the company.

We hold a **D-U-N-S number** for Miradata SASU and can provide the Kbis on
request. Two questions before we proceed:

1. Should this individual account be **converted** to an organisation account for
   Miradata SASU, or should we **enrol a new organisation account** and transfer
   the app (record `[RECORD_ID]`) to it?
2. Does the **rejected DSA declaration** on this individual account prevent the
   app from being transferred? If it does, what has to happen first?

Once we know the sequence we will complete enrolment and the trader declaration
as Miradata SASU. We can supply any document within 24 hours.

Best regards,

`[FULL NAME]` — `[ROLE]`, Miradata SASU
`[PHONE]` · `[EMAIL]`

## 5. Do not do these

- Do not resubmit the trader declaration as the individual "in the meantime" —
  it would recreate the mismatch and spend another review cycle.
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
| **Individual account → DSA resubmission** (`Complete Compliance Requirements`) — **this is the branch taken on 2026-12-10** | The account's entity is still the person at a home address, so a company's Kbis cannot verify it — however complete the package is | **Expect a second rejection.** It is not damaging — the migration supersedes it — but do not read it as a new problem, and do not answer it with more documents |
| **Reply on case 103022306619** | A human queues it, usually against the DSA question, sometimes against the org request | Wait for a written answer; do not re-upload the same set |

In every case: **upload nothing further until Apple answers** (repeated submissions
push the thread to the back of the queue), and do not pay for a second membership
until Apple confirms whether this account is being converted or a new one is being
enrolled.