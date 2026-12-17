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
were never lit") is obsolete — the migration now acts on a **live** listing,
which is the ordinary case and keeps the app on sale throughout; (b) the
"expect a second rejection" line in §6 did not happen. Nothing else changes: the
publisher is still meant to be Miradata SASU, and the individual's trader details
are now public on the EU product pages, which makes finishing path B *more*
worthwhile, not less. Console confirmation owed: the current state of
*Compliance → Digital Services Act*.

**Update 2026-12-17 — Apple answered (case 103029271288, Developer Support,
"Preetham"), and the answer is the best-case route.** It settles the
convert-vs-re-enrol question in §2 and removes the transfer phase that §2 phases
3–5 were built around. Apple's mail, reduced to the facts that change the plan:

- **It is a migration of this membership, not a new account.** "When the
  migration begins, your individual membership is partially deactivated while you
  complete the organization enrollment. When the migration is complete, your
  account becomes associated with the organization name and Tax ID."
- **No second fee.** "You don't need to pay for a second membership, and the new
  organization membership keeps the same expiration date as your individual
  membership." — §1's *Money* row is closed: the separate-$99 branch is off.
- **The team moves; the app does not.** "You don't need to transfer the app to
  the organization account. The team itself will be migrated to the company
  account and the app will be in the team."
- **The publisher name fixes itself.** "Your seller name and App Store Connect
  company name on the App Store automatically change to the organization's legal
  name. You can't change your seller name or App Store Connect company name." —
  exactly the mismatch path B exists to remove.
- **Availability is not interrupted.** "This process doesn't disrupt the
  availability of apps already on the App Store."
- **The review queue is empty** (added 2026-12-17). iOS 3.4.0, submitted
  2026-12-11, **went live on 2026-12-12** (verified by storefront lookup), so
  nothing stands between us and the migration window.

What Apple did **not** answer, and what we therefore must not assume: whether the
**Team ID** survives (§3), what happens to the already-accepted **DSA trader
declaration** and the public EU trader block, and how the **tax/agreement**
records get re-filed as the entity. Those three, plus the migration's **timing**
against our review calendar, are the four questions in the reply draft, §4b.

Status state: `docs/export-compliance-pro.md` §5 (2026-12-10, 2026-12-11 and
2026-12-17 blocks). This file supersedes `docs/apple-dsa-resubmission.md` (deleted): its
message assumed we were resubmitting as a person.

## 1. What Apple will check (get these right before starting the migration)

| Item | Requirement | Our note |
| --- | --- | --- |
| D-U-N-S | Legal name **and** registered address must match the entity exactly as on the Kbis | If D&B holds "MIRADATA" while the Kbis says "MIRADATA SASU", or the address is formatted differently, enrolment fails the match. Correct it with D&B first (free update, allow 5–30 days) |
| Kbis | Recent `extrait RCS`, ideally under 3 months, showing name, SIREN, registered office and the président | `docs/kBis.pdf` is local-only and gitignored — keep it out of the repo |
| Authority | The person enrolling must be able to bind the entity | The Kbis names the président; Apple may ask for confirmation of authority |
| Website | A site clearly associated with the entity | **Closed 2026-12-10:** both home pages carry *"Published by / Édité par Miradata SASU, RCS Bobigny 849 735 311"* and it is live (deployed with `pnpm cf:site`, verified in EN and FR) |
| Contact | Email on a domain you control, phone you answer | These become the public EU trader contact. Use `support@visualtalk.app` (already published in `EULA`, `EULA-PRO`, `PRIVACY.md`, `SUPPORT.md`) — not a personal mailbox |
| Money | Organisation membership is a **separate $99/year** ~~unless Apple converts the existing individual membership~~ | **Closed 2026-12-17: no second fee.** Apple migrates the existing membership, keeping "the same expiration date". If an enrolment flow still asks for payment, stop and ask why (§4b Q4) |

## 2. The sequencing (weeks, not days)

**Phase 1 — entity hygiene (no Apple dependency, ~1 week)**
1. Compare the D-U-N-S record with the Kbis character by character: name form,
   street, postcode, city. Fix D&B if they differ.
2. Add a visible company line to the site, e.g. footer:
   *"VisualTalk is published by Miradata SASU, RCS Bobigny 849 735 311."* Deploy
   it (`pnpm cf:site`) — Apple checks the live site, not the repo.
   **Done 2026-12-10** (live in EN and FR as "Published by / Édité par Miradata
   SASU, RCS Bobigny 849 735 311").
3. Export a fresh Kbis PDF; confirm it is readable and complete.

**Phase 2 — ask the sequencing question (done: asked 2026-12-10, answered 2026-12-17)**
Send the note in §4. **Delivered 2026-12-10** through the Developer Support
contact form (`developer.apple.com/contact/case/.../submit`) because Apple's DSA
mail is a **no-reply** address — that form **opens a new case**: the follow-up
lives under **case 103029271288**, while the historical DSA
address-verification case is **103022306619** (opened 2026-12-03). Track both;
Apple's reply will quote the new number. Two answers were needed:

- ~~**Convert or re-enrol?** Does Apple convert this individual account to an
  organisation (same membership, same team ID), or must a new organisation
  account be enrolled and the app transferred (new team ID)?~~
  **ANSWERED 2026-12-17 — converted/migrated in place.** "The team itself will be
  migrated to the company account and the app will be in the team", no second
  fee, same expiration date. The *Team ID* half of the question is still
  unstated: see §3.
- ~~**Does the DSA rejection block a transfer?**~~
  **Moot 2026-12-17** — there is no transfer. It was also factually overtaken: the
  declaration was *accepted* and the EU27 are live since 2026-12-11 (header).
  What remains is not a blocked transfer but a declaration that must end up
  naming the company instead of the individual (§4b Q3).

**Phase 3 — answer Apple's three questions (next action, 2026-12-17)**
Apple asked: founder/co-founder? legal entity name in Roman characters? D-U-N-S?
Send §4b, which answers those and asks the four things Apple's mail left open.

**Phase 4 — the migration window (Apple's pace)**
Apple partially deactivates the individual membership while the organisation
enrolment is completed under the same Apple ID. **Do not enter this window with a
version in review or a build waiting to be uploaded** — 3.4.0 was *Waiting for
Review* on 2026-12-11 and **was released on 2026-12-12**, so that condition is
now satisfied and the review queue is empty: schedule the migration as soon as
Apple answers. In the same pass,
*Agreements, Tax, and Banking* is redone as the company: the individual's W-8BEN
is replaced by a **W-8BEN-E**, DAC7 is re-filed, and the bank account finally
matches its holder (`Miradata SAS` has been sitting under an individual account).
The Tax ID on the account becomes the entity's — that is the part of "associated
with the organization name and Tax ID" that has accounting consequences.

**Phase 5 — verify on the day it completes (do not assume)**
1. **Seller and App Store Connect company name** read **Miradata SASU**. Apple
   states this is automatic and irreversible — if it reads the person, the
   migration did not finish.
2. **The EU trader block** at the bottom of
   `apps.apple.com/fr/app/visualtalk/id6821962299` names the company at its
   registered office, not the individual at a home address. If it still shows the
   person, the declaration must be re-filed as the company (§4b Q3).
3. **Team ID** in *Certificates, IDs & Profiles* — same or new? (§3.)
4. **Territories** still correct: all EU27 plus worldwide minus CN/RU/BY
   (`export-compliance-pro.md` §5).

**Phase 6 — Pro**
Create the **Pro** record fresh under the organisation account from the start
(`com.katebg.visualtalk.pro`) — no transfer needed, and its EULA already names
the same entity.

## 3. What the migration can break (do not discover this the hard way)

**The one open unknown: the Team ID.** Apple's 2026-12-17 mail says the *team* is
migrated — which suggests the Team ID survives — but it never says so explicitly,
and Apple's public help pages for this flow do not state it either (checked
2026-12-17). Plan for both outcomes: write down the current Team ID **before**
the migration starts (it is the `(DYH963CSCN)` suffix in the distribution
certificate below), then compare after. If it changed, this is the todo list:

- **Team ID changes**: certificates, provisioning profiles and
  `src-tauri/gen/apple` must be regenerated — `pnpm ios:init` path plus
  `scripts/fix-ios-project.py`, then re-sign. Note the current certificate is
  `Apple Distribution: AHMED KATEB GHEMARI (DYH963CSCN)`: the person's name in
  the CN is cosmetic, the team prefix is not.
- **The membership cannot ship builds while it is "partially deactivated"** —
  Apple's own wording. An approval that lands mid-migration, or a rejection that
  needs a new binary, has nowhere to go. That is why the window is opened only
  after 3.4.0 is out.
- **CI signing secrets** (`APPLE_*`, and the `IOS_CI_ENABLED` job) must be
  re-issued for the new team; the old credentials stop working.
- **Notarization / App Store Connect API keys** are per-account: regenerate. This
  is also the natural moment to close the 2026-12-11 gap — no ASC API key exists
  on this machine, so every iOS upload has to go through Transporter by hand.
  Create it **after** the migration, under the organisation
  (Users and Access → Integrations → App Store Connect API), not before.
- **Not affected:** Google Play, LiveKit, Android signing, the website.
- **No cancellation step any more** (2026-12-17): there is no second membership,
  so there is no second $99 to avoid — and the individual membership must **not**
  be cancelled, because that membership is precisely what gets migrated.

## 4. The note sent on 2026-12-10 (the one that produced the 2026-12-17 answer)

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

*Historical text — do not resend. Two sentences are now false: "The app is not
available in the EU pending this verification" (the EU27 went live 2026-12-11) and
the suggestion that the rejected declaration might block anything. **§4b is the
current message.***

## 4b. The reply to send now — answers first, then four questions

**Send it in the thread on case 103029271288.** Unlike the DSA notification mail
(which is no-reply and is why 2026-12-10 went through the web form), Preetham's
message explicitly invites a reply and asks us to quote the case number.

**Every fact this reply asserts was verified from outside the Console on
2026-12-17** — nothing in it is a Console reading we have not taken: app live and
free; **3.4.0 released 2026-12-12**; nothing in review; public seller still the
individual (which is what this migration fixes); the legal notice in the footer of
**every page** of the site (added 2026-12-17, and the downloads-page generator was
patched too, so a regeneration cannot drop it).

Fill in the mail client: `[D-U-N-S]`, `[APPLE_ID]`, the signer's details — the
D-U-N-S digits stay out of this public file.

Three details worth getting right before sending:
- **Entity name form.** Send exactly what the D-U-N-S record holds, and if D&B
  holds "MIRADATA" while the Kbis says "MIRADATA SASU", say which one is
  authoritative in the same sentence rather than offering Apple two variants to
  choose from — that is the classic multi-week stall.
- **From, and to be reached at, `support@visualtalk.app`** (or another address on
  a domain the company controls). A personal mailbox at a consumer domain plus a
  company name is the other classic enrolment stall, and this address becomes the
  public EU trader contact.
- **Do not import the 2026-12-10 draft's EU sentence.** It said "the app is not
  available in the EU pending this verification" — true on 2026-12-10, false
  since 2026-12-11. Equally, do not say the app has been in the EU "since
  23 November": that is the `releaseDate` (first release, worldwide minus the
  blocked EU27). EU availability began **2026-12-11**; 3.4.0 shipped 2026-12-12.

---

Hello Preetham,

Thank you for the clear explanation — the migration route you describe is exactly
what we need. Answering your three questions:

1. **Founder and authority.** Yes: I am the founder and président of the company,
   and the Kbis names me as its legal representative, so I am authorised to bind
   Miradata SASU to Apple's agreements. The Kbis is attached.
2. **Legal entity name in Roman characters.** `[MIRADATA SASU — exactly as the
   D-U-N-S record holds it]`.
3. **D-U-N-S Number.** `[D-U-N-S]`.

For context: this App Store Connect account (Apple ID `[APPLE_ID]`) holds
VisualTalk (app id 6821962299), free and on sale in the European Union since
11 December 2026. Version 3.4.0 was released on 12 December and nothing is
currently in review on our side. Our EULA is concluded with Miradata SASU, and
our privacy policy identifies the same company at its registered office (RCS
Bobigny 849 735 311, 12 rue Jacques Catric, 93260 Les Lilas, France). The
company's legal notice appears in the footer of every page of visualtalk.app.

Four questions, so that we can schedule the migration without guesswork:

- **Timing and the deactivation window.** We have no submission in review and can
  start whenever you are ready. Is there anything to prepare on our side first,
  and roughly how long is the window in which the membership is partially
  deactivated — i.e. during which we cannot upload a build or submit a version?
- **Team ID and signing.** Does the migrated team keep its current Team ID, its
  distribution certificate and its provisioning profiles, or do they have to be
  re-created for the organisation? We would like to know before we ask a colleague
  to re-issue our build-machine credentials.
- **Trader declaration (Digital Services Act).** The app has been on sale in the
  EU since 11 December 2026, so the trader check on this account is passing. After
  the migration, does that declaration carry over as the company — and does the
  public trader contact on the EU product pages become Miradata SASU's legal name
  and registered office — or must we file it again as the company?
- **Agreements, tax and banking.** We understand the account becomes associated
  with the company's Tax ID. Should the Paid Apps Agreement, W-8BEN-E and DAC7 be
  completed as the company as part of the migration? The app is free and has no
  in-app purchases, so a pause in paid-app processing would not affect users.

We can supply any further document within 24 hours.

Best regards,

`[FULL NAME]` — président, MIRADATA SASU
`support@visualtalk.app` · `[PHONE]`

---

Reply in the thread. If it will not accept a reply (Apple's tooling sometimes
does not), use the Developer Support form and quote **103029271288** — that form
opens a **new** case each time (the 2026-12-10 lesson), so record the new number
here next to it rather than replacing it. Attach the Kbis: Apple asked for three
facts, and the Kbis is what substantiates the authority answer, so send it with
the reply instead of waiting to be asked.

## 5. Do not do these

- Do not resubmit as the individual **again**. The 2026-12-10 submission is the
  one the note above explains; repeating it recreates the mismatch and spends
  another review cycle.
- Do not upload the Kbis against the individual account again, and in particular
  **do not use *Business → Complete Compliance Requirements* as the reply to
  this mail** — that is the DSA surface, not the migration. Answer the case.
- Do not enrol the organisation before the D-U-N-S matches the Kbis.
- Do not start the migration while a version is in review or a build is mid-upload
  (Apple deactivates the membership "partially" for the duration), and **do not
  cancel the individual membership at any point** — that membership is what gets
  migrated.
- Do not expect, budget or pay for a second $99 (2026-12-17). If an enrolment
  screen asks for payment, stop and put the question on the case.

## 6. If documents were already uploaded (2026-12-10)

Four documents — Kbis plus fiscal/accounting material (balance sheet, etc.) —
were submitted. What that means depends on **where** they went:

| Flow | Effect | What to expect |
| --- | --- | --- |
| **Organisation enrolment** (the right place for a Kbis) | Apple verifies that the legal entity exists, at its registered address, with the named signer; fiscal documents are useful corroboration | Proceed: this is the route Apple's 2026-12-17 mail put us on — answer it with §4b |
| **Individual account → DSA resubmission** (`Complete Compliance Requirements`) — **this is the branch taken on 2026-12-10** | The account's entity is still the person at a home address, so a company's Kbis cannot verify it — however complete the package is | **Observed 2026-12-11: it was ACCEPTED, not rejected.** The app went live in FR/DE (see the header update and `export-compliance-pro.md` §5) |
| **Reply on case 103022306619** | A human queues it, usually against the DSA question, sometimes against the org request | Wait for a written answer; do not re-upload the same set |

**2026-12-17:** Apple did **not** ask for the documents a second time. Their mail
asks only for entity facts — founder status, legal name in Roman characters,
D-U-N-S — which is the organisation-enrolment verification *starting* on the
already-uploaded package. Send the Kbis again with the reply so the two cannot be
untangled, and note that sending nothing else is the correct move: no second
compliance submission, no new document set.