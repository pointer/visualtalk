# Apple organisation migration — Miradata (path B)

**Decision 2026-12-10 (owner): path B, deliberately unhurried.** The App Store
Connect account is an individual (personal) record; the publisher in `EULA`,
`EULA-PRO` and `PRIVACY.md` is **Miradata**. The DSA trader check cannot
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
publisher is still meant to be Miradata, and the individual's trader details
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

At this point three things were unstated (Team ID, the accepted DSA declaration,
the tax/agreement records) and were asked in the §4b reply.

**Update 2026-12-21 — Apple sent the migration pre-flight and answered all four
open questions.** Preetham's second mail on the same case (**103029271288**)
says the migration can start *"at any time"* and lists six conditions; the closing
paragraph answers the Team-ID, DSA and tax questions that §4b asked. What each
point changes here:

| Apple's point (2026-12-21) | What it changes |
| --- | --- |
| 1. *"Your Apple Developer Program Apple Account must have two-factor authentication turned on."* | Owner pre-check. If 2FA is off, turn it on **before** saying go — it is an Apple-Account setting, not a developer setting |
| 2. *"A valid organization website is required … publicly available and the domain name must be associated with your organization."* | Site side **done and verified live 2026-12-21** — fetched EN home, FR home (« Édité par Miradata »), `/how-to/`, `/downloads/`, `/privacy`, `/why-tauri/` and `/pro/`; the notice is also in the repo on all 12 pages and in the downloads-page generator. The remaining half is the **domain-side association** — registrant/WHOIS on `visualtalk.app` is an owner check, not a repo change (§1) |
| 3. *"The Certificates, Identifiers & Profiles portal is unavailable during the migration process. Access to all other developer resources, including App Store Connect, remains intact."* | This is the real cost of the window: **no certificates, identifiers or profiles** while it runs. It also contradicts Apple's own closing paragraph — see the warning after this table |
| 4. *"After the migration is complete, your legal entity name is applied to all apps that you distribute on the App Store."* | Same statement as 2026-12-17, now repeated: the seller/company name fixes itself, and it cannot be set back |
| 5. *"Sales and Trends reports for the individual membership won't be available after the migration is complete."* | If any individual-membership report is wanted for the record, **export it before** the migration starts. Nothing in the product depends on it |
| 6. *"If you distribute paid apps or apps with in-app purchases, earnings … are sent to the bank account that was active when the migration started. To change the destination … change the bank account before the migration starts."* | **Not applicable to CE** — the app is free and the repo contains no in-app-purchase code (verified 2026-12-17). Keep it in mind only if a paid Pro is ever shipped before the migration: then set the company bank first |

The three answers that matter:

- **The Team ID does not change.** *"The team ID will not change after the
  migration"* — §3's only open unknown is **CLOSED**. `DYH963CSCN` survives, so
  `src-tauri/gen/apple`, the distribution certificate, the provisioning profiles
  and the CI signing secrets keep working; do **not** re-issue them. What does
  *not* survive is access to the CIP portal for the duration (point 3).
- **The DSA declaration does NOT carry over.** *"Once the account becomes
  migrated, then you have to submit the Digital Services Act again for the
  company."* This is the one consequence with an availability cost, and it is the
  reason the migration is not free: a pending trader declaration is exactly what
  hid a live app from all 27 EU storefronts from 2026-11-23 to 2026-12-11
  (`export-compliance-pro.md` §5). **Budget for a possible repeat dark window
  after the migration**, file the company declaration the same day the account
  becomes usable, and verify from outside with the storefront lookup rather than
  from a Console row.
- **Tax information and new agreements must be re-filed.** *"…and also the Tax
  information with new agreements."* So §2 Phase 4 was not defensive: the
  individual's W-8BEN → **W-8BEN-E**, the agreements re-accepted and DAC7 re-filed
  as the company are mandatory steps of finishing the migration.

⚠️ **Apple's mail contradicts itself about access, so plan for the strict
reading.** Point 3 says App Store Connect "remains intact"; the closing paragraph
says *"the account can't be accessed as long as organization enrollment will take
to complete."* Treat the window as **no uploads, no submissions, no cert/profile
work, and possibly no ASC at all**, of unknown length — Apple again gave no
number, only *"earlier than you can expect"*. The availability promise from
2026-12-17 still holds (the app stays on sale; nothing needs submitting now:
3.4.0 shipped 2026-12-12 and Pro has never been submitted).

Still unstated after this mail: the **duration** of the window, whether the
individual-account trader declaration is deleted or merely superseded, and whether
point 2's *"domain name must be associated with your organization"* is satisfied
by the site footer or requires the domain registration itself to name Miradata.
None of the three blocks starting; all three are in §4c.

**Update 2026-12-24 — the "nothing pending" pre-condition is met: iOS 3.4.2 was
released, so the migration can be scheduled.** The recorded sequence (submit →
release → migrate) is complete. 3.4.2 was submitted 2026-12-23, approved the same
day (submission `7700aadb-6887-49ce-a1a5-5af649ecf5d7`) and **live on
2026-12-24** — `version` 3.4.2, `currentVersionReleaseDate`
`2026-12-24T05:38:20Z`, verified by the storefront lookup in fr, de, us, gb, ca,
es, it, be and ch. So:

- **Phase 3 is the action.** Send §4c on case 103029271288. It asserts the six
  pre-flight points, so make each one true first: **2FA** on the Apple Account
  (owner check — never inferred), the site live with the company notice (already
  deployed and verified), the **domain registrant** question answered or stated
  openly (§4c question 3), *Sales and Trends* exported if wanted, nothing
  pending (true as of today).
- **The gate below is spent, not removed.** It exists so no build is stranded
  while the membership is partially deactivated. Starting now is correct
  *because* nothing is in flight — never start it with a version in review, a
  mid-upload, or a profile renewal due.
- **Public site copy is not a blocker here.** `site/how-to/` (EN + FR) and
  `site/llms.txt` now advertise 3.4.2 in the repo, but `pnpm cf:site` has not
  run. Apple checks the live site for the *company legal notice*, which has been
  live since 2026-12-10; the version line is irrelevant to the migration.

**Update 2026-12-28 — 3.4.4 is live, so "nothing pending" holds again.** iOS
3.4.4 was delivered via Transporter at 11:37 local, submitted, approved and
**released `2026-12-28T23:19:25Z`**, verified from outside on 2026-12-30
(`version` 3.4.4 in fr, de, us, gb, ca; `sellerName` still AHMED KATEB GHEMARI).
The sequence submit → release → migrate is complete again and no version is in
review, so §4c may be sent as soon as the owner checks are done (2FA, domain
registrant). Play is untouched: closed testing only, public listing HTTP 404,
production access still in review.

**Update 2026-12-31 — 3.5.0 is live; the gate is satisfied and §4c is the only
step left.** Apple's review-outcome mail accepted *App Version 3.5.0 for iOS*
(submission `b6390024-cb8a-4d76-a8a3-53f34a4e341d`; its `Submitted:` clock —
Dec 30, 2026 12:59 PM PST — is the submission time, not the approval). The
public storefront lookup says **`version` 3.5.0**,
`currentVersionReleaseDate` **2026-12-31T05:22:57Z`, `sellerName` still
**AHMED KATEB GHEMARI** (individual — unchanged, which is what this migration
fixes). Storefronts propagated unevenly as usual: at 09:00Z nine storefronts
answered 3.5.0 while `fr` still answered 3.4.4. Nothing is in review, no upload
is in flight, so send §4c as soon as the two owner checks are true — **2FA** on
the Apple Account and the `visualtalk.app` **domain registrant** question.
Play is untouched: closed testing only, public listing HTTP 404, production
access in review since 2026-12-23.

**Update 2026-12-31 (later) — both open pre-flight boxes closed from outside; §4c
is final and sendable.** Apple's pre-flight mail was asked about again and the same
six points came back unchanged ("we can start the migration … at any time"); the
reply is §4c below, revised with two additions (how the migration is *initiated*,
and the domain-registration fact). Three checks were taken today:

- **Site: the short footer is live.** `pnpm cf:site` has run since the 2026-12-31
  copy change — fetched the eight public pages (EN + FR home, `/how-to/` EN + FR,
  `/pro/`, `/privacy`, `/downloads/`, `/why-tauri/`): every footer reads
  *"Published by Miradata, France."* / *"Édité par Miradata, France."* (the FR page
  escapes the É as `&Eacute;`, so a naive text grep misses it). The claim in §4c is
  now literally true on the live site, not just in the repo.
- **Domain record inspected for the first time** (registry RDAP —
  `pubapi.registry.google/rdap/domain/visualtalk.app` and
  `rdap.cloudflare.com/rdap/v1/domain/visualtalk.app`): registrar **Cloudflare**,
  registration 2026-11-08, expiration 2027-11-08, registrant **`DATA REDACTED`**
  (Cloudflare privacy protection, `cc FR`, state "seine st-denis"). So the public
  record names nobody and cannot corroborate the company — normal for `.app` under
  GDPR, but it means the *site content* is the only public association. §4c
  therefore states the redaction openly and asks whether the registration itself
  must name Miradata; do not describe the domain as "registered to Miradata".
- **Storefront lookup 2026-12-31:** `us` answers **3.5.0**,
  `currentVersionReleaseDate 2026-12-31T05:22:57Z`, `sellerName` **AHMED KATEB
  GHEMARI**; `fr` still answered 3.4.4 at the same moment (propagation, not a
  problem — see the 2026-12-24 lesson). Nothing in review, no upload in flight.

Still an owner-only check before pressing send: **2FA on the Apple Account** (it
cannot be verified from here — the mail asserts it), and *Sales and Trends
exported* only if the reply claims it.

**Update 2027-01-02 — Apple will initiate the migration on request, the owner
completes the organisation enrollment, and the app stays on sale during the new
DSA review.** Preetham's reply on **case 103029271288** answers §4c, so §4b and
§4c are now history. What it settles:

- **Who does what.** *"We will initiate the migration process from our end. Once we
  trigger this step, you will be able to complete the organization enrollment from
  your end using Miradata's legal entity details, D-U-N-S number, and supporting
  documentation such as your Kbis."* The sequence is therefore: owner says go →
  Apple triggers → **the owner submits the organisation enrollment** → Apple
  completes the migration. Phase 3/4 below are updated to match — there is an
  owner enrolment step *after* Apple's trigger, not just a wait.
- **The website question is closed.** *"Having your company's legal notice and
  information publicly visible and accessible on your website is what is required
  to verify the association with your organization, so the public-facing company
  information on your site is sufficient."* The redacted WHOIS registrant (§4c
  question 3) needs no change: the site footer is enough. **No domain action.**
- **The EU27 do not go dark again.** *"During this transition, your app will remain
  available on the App Store while your new organization trader declaration is
  being completed and reviewed."* This supersedes the 2026-12-21 "expect a repeat
  2026-11-23 → 2026-12-11 dark window" caution. The declaration itself is still
  owed (it does not carry over). Keep the outside check anyway: storefront lookup
  (`fr`, `de`, `us`) once the window opens — a support statement is not a
  guarantee.
- **CIP stays down for the whole window** — *"from the moment the migration begins
  until your organization enrollment and the migration itself are fully
  completed"* — and Apple still gives no duration. The blackout rule is unchanged:
  no uploads, no submissions, no certificate/profile work; assume ASC may be
  unavailable too (the 2026-12-21 contradiction was not resolved).
- **Nothing else is asked of us.** *"Please let us know whenever you are ready for
  us to initiate the migration on our end."* The reply is one sentence — no new
  documents, no further questions.

**Storefront check 2027-01-02** (lookup, `fr`): `version` **3.5.0**,
`currentVersionReleaseDate` 2026-12-31T05:22:57Z, `sellerName` **AHMED KATEB
GHEMARI**. So iOS **3.6.1 is not uploaded yet** — the review queue is empty and the
owner may say go now, or ship 3.6.1 first and say go after it releases (either
order works; never say go with it in the queue).

**Owner action, in order:** (1) confirm 2FA on the Apple Account; (2) settle
**3.6.1** first — if the iOS build is in review or about to be submitted, ship it
and wait for release (1–2 days on the last three releases) rather than saying go
with it in the queue; hold it instead if the window is preferred now;
(3) reply *"ready"* in the thread → Apple triggers → **complete the organisation
enrollment** with Miradata's legal entity, D-U-N-S and Kbis; (4) when the account
is usable again, work Phase 5: seller name reads Miradata, Team ID `DYH963CSCN`
unchanged, tax as the company (W-8BEN-E, agreements, DAC7), DSA resubmitted as the
company, and then **Phase 5 item 7** (the Developer ID certificate + notarization).

**Address change (2027-01-02, owner): the registered office is 205 rue de Paris,
93260 Les Lilas — not 12 rue Jacques Catric.** The EULA, EULA-PRO, `PRIVACY.md`,
`CLA.md`, the site (`/about/`, `/privacy`, `llms.txt`) and the export packet are
updated (the 2026-12 passages in §4b and §1 still quote the former address). **Before
the enrolment, make three records agree on the new address:** the **D&B / D-U-N-S
record** (free update, allow 5–30 days — §1), a **fresh Kbis** from the greffe (the
copy in `docs/` predates the change and the Kbis is one of the documents the
enrolment asks for), and the **site notice** (already live). §1's rule is that the
D&B legal name *and* registered address must match the Kbis exactly; Apple reads the
public notice as the third check.

Status state: `docs/export-compliance-pro.md` §5 (2026-12-10, 2026-12-11,
2026-12-17, 2026-12-21, 2026-12-24, 2026-12-28 and 2027-01-02 blocks). This file
supersedes `docs/apple-dsa-resubmission.md` (deleted): its message assumed we were
resubmitting as a person.

## 1. What Apple will check (get these right before starting the migration)

| Item | Requirement | Our note |
| --- | --- | --- |
| D-U-N-S | Legal name **and** registered address must match the entity exactly as on the Kbis | If D&B holds a different form of the name than the Kbis does (with or without the legal-form suffix), or the address is formatted differently, enrolment fails the match. Correct it with D&B first (free update, allow 5–30 days) |
| Kbis | Recent `extrait RCS`, ideally under 3 months, showing name, SIREN, registered office and the président | `docs/kBis.pdf` is local-only and gitignored — keep it out of the repo |
| Authority | The person enrolling must be able to bind the entity | The Kbis names the président; Apple may ask for confirmation of authority |
| Website | A site clearly associated with the entity, **publicly available**, and *"the domain name must be associated with your organization"* (Apple's 2026-12-21 wording) | **Site side closed and verified live 2026-12-31** — all eight public pages fetched (EN + FR home, `/how-to/` EN + FR, `/pro/`, `/privacy`, `/downloads/`, `/why-tauri/`): every footer reads *"Published by Miradata, France."* / *"Édité par Miradata, France."* (the short footer replaced *"… Miradata, RCS Bobigny 849 735 311, France"* on 2026-12-31 and is deployed; the full registered identity — RCS, VAT — stays in the EULA/PRIVACY definitions; the notice is in the repo on all 12 pages and in `scripts/build-downloads-page.py`, so a regeneration cannot drop it). **Domain half inspected 2026-12-31** (registry RDAP): registrant **`DATA REDACTED`** (Cloudflare privacy protection, `cc FR`, state "seine st-denis"), registrar Cloudflare, registered 2026-11-08. So the public registration names nobody: the site content is the only public association, and §4c states that openly and asks Apple whether the registration must name the company. **Closed 2027-01-02:** Apple answered that the *"public-facing company information on your site is sufficient"* to verify the association — the redacted registrant needs no change |
| Contact | Email on a domain you control, phone you answer | These become the public EU trader contact. Use `support@visualtalk.app` (already published in `EULA`, `EULA-PRO`, `PRIVACY.md`, `SUPPORT.md`) — not a personal mailbox |
| Two-factor | *"Your Apple Developer Program Apple Account must have two-factor authentication turned on"* (2026-12-21) | Owner check, no repo action. Confirm it before saying go — an enrolment that stalls on 2FA is a week lost for a one-minute setting |
| Reports | *"Sales and Trends reports for the individual membership won't be available after the migration is complete"* (2026-12-21) | If the individual-membership figures are wanted for the record, **export them before** the migration starts. Nothing in the product or the filings depends on them |
| Blackout | *"The Certificates, Identifiers & Profiles portal is unavailable during the migration process"* **and** *"the account can't be accessed as long as organization enrollment will take to complete"* (2026-12-21, Apple's two sentences disagree with each other) | The window is **no new certificates/profiles and no uploads or submissions**, possibly no ASC at all, of unstated length. Start it only when no build, profile renewal or release is pending |
| Money | Organisation membership is a **separate $99/year** ~~unless Apple converts the existing individual membership~~ | **Closed 2026-12-17: no second fee.** Apple migrates the existing membership, keeping "the same expiration date". If an enrolment flow still asks for payment, stop and ask on the case. **2026-12-21:** the bank that is active when the migration starts receives any earnings accrued before completion — moot for CE (free, no IAP), relevant only if a paid Pro ships first |

## 2. The sequencing (weeks, not days)

**Phase 1 — entity hygiene (no Apple dependency, ~1 week)**
1. Compare the D-U-N-S record with the Kbis character by character: name form,
   street, postcode, city. Fix D&B if they differ.
2. Add a visible company line to the site, e.g. footer:
   *"VisualTalk is published by Miradata, France."* Deploy it
   (`pnpm cf:site`) — Apple checks the live site, not the repo.
   **Done 2026-12-10** (live in EN and FR as "Published by / Édité par Miradata,
   France" — the legal-form suffix and the RCS number were dropped from the
   public copy on 2026-12-31 at the owner's request; the full registered identity
   — RCS Bobigny 849 735 311, VAT FR64849735311 — stays in the EULA and PRIVACY
   definitions, which is where the formal identification belongs).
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
  fee, same expiration date. The *Team ID* half was answered on **2026-12-21:
  it does not change** — see §3.
- ~~**Does the DSA rejection block a transfer?**~~
  **Moot 2026-12-17** — there is no transfer. It was also factually overtaken: the
  declaration was *accepted* and the EU27 are live since 2026-12-11 (header).
  What remains is not a blocked transfer but a declaration that must end up
  naming the company instead of the individual — which Apple confirmed on
  2026-12-21: *"you have to submit the Digital Services Act again for the
  company"* (§4c).

**Phase 3 — say "ready" (current action; §4c is sent and answered)**
§4c went on the case and Apple replied on **2027-01-02** (header): they initiate
on request, the owner then completes the organisation enrollment. So the message
to send now is one sentence — *"We are ready; please initiate the migration"* — in
the thread on case 103029271288. Two boxes must be true first:

- **2FA** on the Apple Account (owner check — never inferred);
- **nothing in review and no upload in flight.** 3.4.2 (2026-12-24), 3.4.4
  (2026-12-28) and 3.5.0 (2026-12-31) each cleared; **3.6.1's iOS build was built
  but not yet submitted** on 2027-01-01 (`docs/release-notes-3.6.1.md`). Either
  submit it, wait for release (1–2 days on the last three), then say go — or say
  go now and hold the submission until the account is usable again. **Never** say
  go with it in the queue.

The domain-registrant question is closed (§4c question 3: Apple says the public
company notice on the site is sufficient), and the site footer is live and
verified.

**Phase 4 — the migration window (Apple's pace, our scheduling)**
Before saying go: **2FA** on the Apple Account; the site live with the company
legal notice (verified live 2026-12-31 — and Apple confirmed on 2027-01-02 that the
public notice on the site is *sufficient*, so the redacted WHOIS registrant needs
no change); a fresh **Kbis** exported and readable; **Sales and Trends** exported
if wanted; **no build, profile renewal or release pending**; the bank decision
made (moot for CE — free, no IAP).

Then, on your *"ready"*: **Apple triggers** → **you complete the organisation
enrollment on their prompt** (Miradata's legal entity, D-U-N-S, Kbis) → Apple
finishes the migration. Through the whole window — *"from the moment the migration
begins until your organization enrollment and the migration itself are fully
completed"* (2027-01-02) — the **CIP portal is down**; assume the account may be
partly unusable as well (2026-12-21). When it completes, the **seller / ASC
company name becomes Miradata automatically**.

**Tax is re-filed as the company in the same pass** (Apple, 2026-12-21): the
individual's W-8BEN becomes a **W-8BEN-E**, the agreements are re-accepted, DAC7 is
re-filed, and the bank account finally matches its holder (`Miradata SAS` has been
sitting under an individual account). The Tax ID on the account becomes the
entity's.

**Then the DSA is submitted again, as the company** — still owed (*"you have to
submit the Digital Services Act again for the company"*), but Apple said on
2027-01-02 that the app **remains available** on the App Store while the new
declaration is reviewed. File it the day the account is usable, and keep the
storefront check anyway.

**Phase 5 — verify on the day it completes (do not assume)**
1. **Seller and App Store Connect company name** read **Miradata**. Apple
   states this is automatic and irreversible — if it reads the person, the
   migration did not finish.
2. **DSA resubmission filed as the company, and its outcome tracked.** The EU
   trader block at the bottom of `apps.apple.com/fr/app/visualtalk/id6821962299`
   must name the company at its registered office, not the individual at a home
   address. Apple said on 2027-01-02 that the app **remains available** while the
   new declaration is reviewed, so the 2026-11-23 → 2026-12-11 dark window is not
   expected to repeat — check availability with the storefront lookup
   (`?bundleId=com.katebg.visualtalk&country=fr`, `de`, `us`) anyway, never from a
   Console row.
3. **Team ID unchanged.** Apple's 2026-12-21 mail says it will not change, so read
   it once in *Certificates, IDs & Profiles* when the portal returns and confirm it
   is still **`DYH963CSCN`**. Only if it differs does §3's regeneration list apply.
4. **Tax and agreements**: W-8BEN-E active, the agreements accepted as the
   company, DAC7 re-filed, bank holder matching the entity.
5. **The first post-migration upload** is the acceptance test for signing: build a
   store IPA and confirm it signs with the surviving profile before any release
   needs it (do not leave this for a real submission).
6. **Territories** still correct: all EU27 plus worldwide minus CN/RU/BY
   (`export-compliance-pro.md` §5).
7. **Desktop signing identity — only once the name above reads Miradata.** Issue
   the **Developer ID Application** certificate plus an app-specific password, fill
   the six GitHub secrets, run one tag, then verify `spctl --assess --verbose=4`,
   `codesign -dv --verbose=2` and `xcrun stapler validate` on the app; flip the
   downloads page to `--macos-signing notarized` and drop the how-to's
   "right-click → Open" sentence. Procedure: `docs/desktop-release-runbook.md`
   §"Making macOS notarized". The Team ID is unchanged (`DYH963CSCN`), so
   `APPLE_SIGNING_IDENTITY` must read
   `Developer ID Application: Miradata (DYH963CSCN)` — read it from
   `security find-identity -v -p codesigning`, do not type it from memory.
   Decide the **Windows** code-signing certificate in the same pass: same identity
   logic, and it costs money, so buy it once, under the company.

**Phase 6 — Pro**
Create the **Pro** record fresh under the organisation account from the start
(`com.katebg.visualtalk.pro`) — no transfer needed, and its EULA already names
the same entity.

## 3. What the migration can break (do not discover this the hard way)

**The Team ID is settled: it does not change (Apple, 2026-12-21).** *"The team ID
will not change after the migration"* — so `src-tauri/gen/apple`, the distribution
certificate (`Apple Distribution: AHMED KATEB GHEMARI (DYH963CSCN)`; the parenthesised
suffix is the team), the provisioning profiles and the CI signing secrets all keep
working, and the `gen/` regeneration todo list that used to live here is retired.
What actually bites is the *blackout*, not the identifier:

- **No certificates, identifiers or profiles while the migration runs** — Apple's
  point 3 — and Apple's own closing paragraph adds that *"the account can't be
  accessed as long as organization enrollment will take to complete"*. Two
  sentences that disagree; plan for the stricter one. Nothing that needs CIP, an
  upload or a submission can happen inside the window, and no length was quoted
  (only *"earlier than you can expect"*). That is why the window opens now: 3.4.0
  shipped 2026-12-12 and Pro has never been submitted, so nothing is pending.
- **If CIP ever reports a different Team ID** (it should not): certificates,
  provisioning profiles and `src-tauri/gen/apple` must be regenerated — the
  `pnpm ios:init` path plus `scripts/fix-ios-project.py`, then re-sign — and the CI
  secrets re-issued. The person's name in the certificate CN is cosmetic; the team
  prefix is not.
- **App Store Connect API keys** are per-account: the migration is the natural
  moment to close the 2026-12-11 gap — no ASC API key exists on this machine, so
  every iOS upload goes through Transporter by hand. Create it **after** the
  migration, under the organisation (Users and Access → Integrations → App Store
  Connect API), not before.
- **Two things do NOT ride along (2026-12-21).** The **trader declaration must be
  filed again for the company**, and the **tax information re-entered with new
  agreements**. Neither is automatic, which is why the post-migration EU27 risk in
  Phase 5 is real: a pending trader declaration hid the app from all 27 EU
  storefronts for 18 days in November–December.
- **Not affected:** Google Play, LiveKit, Android signing, the website, and the
  app's availability during the migration (Apple, 2026-12-17).
- **No cancellation step any more** (2026-12-17): there is no second membership,
  so there is no second $99 to avoid — and the individual membership must **not**
  be cancelled, because that membership is precisely what gets migrated.

## 4. The note sent on 2026-12-10 (the one that produced the 2026-12-17 answer)

**Subject:** Case 103022306619 — VisualTalk: trader verification for Miradata,
and the organisation-account question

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

Thank you for your e-mail of 10 December. VisualTalk's publisher is **Miradata**
(RCS Bobigny 849 735 311, VAT FR64849735311) — the company named in our
EULA and privacy policy. This App Store Connect account, however, is still an
individual enrolment held by that company's president, and that difference is the
reason the trader verification has not succeeded.

In response to your e-mail, on 10 December we submitted the company's documents
through *Business → Complete Compliance Requirements*: the Kbis, the corporate
income tax (IS) declaration, the *liasse fiscale* and the IS balance statement.
We also hold Miradata's D-U-N-S number: `[D-U-N-S]`.

We would be grateful for three answers:

1. Can the trader be verified from those company documents while the account
   remains an individual enrolment, or does the account have to be an
   organisation account for Miradata?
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

`[FULL NAME]` — `[ROLE]`, Miradata
`[PHONE]` · `[EMAIL]`

*Historical text — do not resend. Two sentences are now false: "The app is not
available in the EU pending this verification" (the EU27 went live 2026-12-11) and
the suggestion that the rejected declaration might block anything. **§4b is the
current message.***

## 4b. The reply sent on 2026-12-17 — answers first, then four questions

**Status: SENT, and ANSWERED on 2026-12-21** (header). The four questions in this
draft produced Apple's pre-flight mail, so this section is kept as the record of
what was asked; **§4c went next and was answered on 2027-01-02** — the only
message left is a one-line *"we are ready"* on the case.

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
  holds a different form of the name than the Kbis does (with or without the
  legal-form suffix), say which one is authoritative in the same sentence rather
  than offering Apple two variants to choose from — that is the classic
  multi-week stall.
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
   Miradata to Apple's agreements. The Kbis is attached.
2. **Legal entity name in Roman characters.** `[MIRADATA — exactly as the
   D-U-N-S record holds it]`.
3. **D-U-N-S Number.** `[D-U-N-S]`.

For context: this App Store Connect account (Apple ID `[APPLE_ID]`) holds
VisualTalk (app id 6821962299), free and on sale in the European Union since
11 December 2026. Version 3.5.0 was released on 31 December and nothing is
currently in review on our side. Our EULA is concluded with Miradata, and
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
  public trader contact on the EU product pages become Miradata's legal name
  and registered office — or must we file it again as the company?
- **Agreements, tax and banking.** We understand the account becomes associated
  with the company's Tax ID. Should the Paid Apps Agreement, W-8BEN-E and DAC7 be
  completed as the company as part of the migration? The app is free and has no
  in-app purchases, so a pause in paid-app processing would not affect users.

We can supply any further document within 24 hours.

Best regards,

`[FULL NAME]` — président, Miradata
`support@visualtalk.app` · `[PHONE]`

---

Reply in the thread. If it will not accept a reply (Apple's tooling sometimes
does not), use the Developer Support form and quote **103029271288** — that form
opens a **new** case each time (the 2026-12-10 lesson), so record the new number
here next to it rather than replacing it. Attach the Kbis: Apple asked for three
facts, and the Kbis is what substantiates the authority answer, so send it with
the reply instead of waiting to be asked.

## 4c. The message to send now — confirm the pre-flight, then ask four last things

> **SENT and ANSWERED 2027-01-02** (header). Apple's reply: they initiate on
> request, the owner completes the organisation enrollment with the entity, D-U-N-S
> and Kbis; the site notice alone satisfies the website requirement; the app stays
> available on the App Store while the company trader declaration is reviewed. The
> only message left is a one-line *"we are ready"* on case 103029271288 — keep this
> section as the record of what we asserted.

**Nothing needs asking in order to start** — Apple said "at any time" and listed the
six pre-conditions. This reply answers all six in Apple's order, then asks the four
things the mail left open: how the migration is *initiated* (only Apple can say
whether we submit an enrolment or wait for a link), window length, whether the
trader declaration has to be re-filed and what happens to EU availability while it
is reviewed, and what "the domain name must be associated with your organization"
requires concretely. Send it in the thread on **103029271288**.

Before sending, make each claim below **true**, not merely plausible:

- 2FA — check it on the Apple Account itself. Do not assert it from memory. **The
  one item still unverified from here** (2026-12-31).
- The site — **verified live 2026-12-31**: all eight public pages (EN + FR home,
  `/how-to/` EN + FR, `/pro/`, `/privacy`, `/downloads/`, `/why-tauri/`) carry
  *"Published by Miradata, France."* / *"Édité par Miradata, France."* in the
  footer. The 2026-12-31 short-footer copy is deployed, not just committed.
- The domain registry — **checked 2026-12-31** (registry RDAP): the registrant is
  `DATA REDACTED` under Cloudflare privacy protection (country FR, state
  "seine st-denis"); registrar Cloudflare, registered 2026-11-08. The public record
  names nobody, so the reply says so openly and asks whether it matters
  (question 3). **Never describe the domain as "registered to Miradata"** — it is
  not, and Cloudflare may not even be able to publish the company without
  removing privacy protection.
- Sales and Trends — export any individual-membership report wanted for the record
  **before** the reply, because Apple removes it at completion. Only claim the
  export if it was actually done.
- Nothing pending — **3.5.0 released 2026-12-31T05:22:57Z** (storefront lookup:
  `us` 3.5.0, `fr` still 3.4.4 at the same moment — propagation, not a problem);
  Pro never submitted; no profile renewal due.
- Attach the **Kbis** (`docs/kBis.pdf`, local-only) with the reply — the reply
  offers it, so the attachment must be there.

---

Hello Preetham,

Thank you for the list of conditions. We are ready to start the migration of our
individual membership to the Miradata organization membership whenever suits your
process, and I can confirm each point:

1. **Two-factor authentication** is turned on for the Apple Account `[APPLE_ID]`
   (Team ID `DYH963CSCN`).

2. **The organization website** is `https://visualtalk.app` — publicly available, on
   a domain the company controls, with the legal notice *"Published by Miradata,
   France"* in the footer of every page (English and French). I should also mention
   that the public registration record of the domain is redacted (Cloudflare privacy
   protection, country France); see question 3 below.

3. **Certificates, Identifiers & Profiles**: understood. Nothing on our side needs
   the portal, an upload or a submission while the migration runs, and no
   certificate or provisioning profile is due for renewal at the moment.

4. **Legal entity name on all apps**: understood — and that is the outcome we are
   asking for. VisualTalk is currently sold under an individual seller name, while
   its EULA and privacy policy are concluded with Miradata. We also understand that
   the Team ID does not change, so we will not re-issue our signing assets in
   advance.

5. **Sales and Trends**: understood — we have exported the individual-membership
   reports we need before starting.

6. **Paid apps and in-app purchases**: does not apply to us. VisualTalk is free and
   contains no in-app purchases, so there are no earnings to redirect; the
   company's bank account is already on the account.

**Status on our side.** VisualTalk (app ID 6821962299, bundle ID
`com.katebg.visualtalk`) is on the App Store, free, and on sale in the European
Union since 11 December 2026. Version 3.5.0 was released on 31 December 2026,
nothing is in review and no upload is in flight, so the membership can be migrated
without stranding a release.

Four things we would like to know, so that we can plan around the parts of the
process we cannot see:

- **How the migration starts.** Do you initiate it from your side, or is there an
  action for us to take — an organization enrolment to submit with the D-U-N-S
  number, the legal entity name and the Kbis? We hold Miradata's D-U-N-S number and
  a recent Kbis and can send them with this reply if that is easier.
- **Duration.** Roughly how long is the Certificates, Identifiers & Profiles portal
  unavailable and the account not accessible? We will keep the period free of
  releases; we only need the order of magnitude to schedule it.
- **The domain requirement.** Your point 2 asks that "the domain name must be
  associated with your organization". Is the company legal notice on every page of
  `visualtalk.app` sufficient, or must the public registration of the domain itself
  name Miradata? Today that registration is redacted for privacy — if it has to name
  the company, we will remove the privacy protection before we start.
- **The trader declaration (Digital Services Act).** After the migration we will
  submit the declaration again for the company, as you describe. While that new
  declaration is under review, does VisualTalk remain on sale in the 27 EU
  countries? In November a pending declaration kept the app out of the EU
  storefronts until it was approved, so we would like to know whether to expect
  that again.

We can supply any further document within 24 hours, and we would rather arrange the
date with you than have the window open in the middle of a release.

Best regards,

`[FULL NAME]` — président, Miradata
`support@visualtalk.app` · `[PHONE]`

---

**If it will not accept a reply**, use the Developer Support form and quote
**103029271288** — that form opens a **new** case each time (the 2026-12-10
lesson), so record the new number here next to it rather than replacing it.

## 5. Do not do these

- Do not resubmit as the individual **again**. The 2026-12-10 submission is the
  one the note above explains; repeating it recreates the mismatch and spends
  another review cycle.
- Do not upload the Kbis against the individual account again, and in particular
  **do not use *Business → Complete Compliance Requirements* as the reply to
  this mail** — that is the DSA surface, not the migration. Answer the case.
- Do not enrol the organisation before the D-U-N-S matches the Kbis.
- Do not start the migration while a version is in review, a build is mid-upload, or
  a certificate/profile is due for renewal — Apple's 2026-12-21 mail puts the whole
  *Certificates, Identifiers & Profiles* portal offline for the duration and says
  the account "can't be accessed as long as organization enrollment will take to
  complete". Start it in a quiet week, on purpose. **Satisfied 2026-12-24** —
  3.4.2 released, nothing in flight — **again 2026-12-28** (3.4.4), **and again
  2026-12-31** (3.5.0 released, verified by lookup);
  the rule bites again only if a new submission is started before the window
  opens.
- Do not assume the **DSA trader declaration** or the **tax/agreement records**
  survive the migration. Apple states the opposite on 2026-12-21: the declaration
  must be **submitted again for the company** and the tax information re-entered
  with new agreements. Apple added on 2027-01-02 that the app **remains
  available** while the new declaration is reviewed; still verify with the
  storefront lookup, not the Console.
- Do not re-issue certificates, profiles or CI secrets in preparation "for the new
  team" — **the Team ID does not change** (2026-12-21). Re-issuing would be churn on
  a live listing for nothing, and it cannot be done during the window anyway.
- Do not create the **Developer ID Application** certificate (for notarized macOS
  dmg downloads) while the account is still the individual — and do not buy the
  **Windows** code-signing certificate either. A certificate's common name is the
  account/team name at issue: unlike the App Store distribution certificate, whose
  name nobody sees (the store shows the *seller* name, which the migration flips to
  Miradata automatically), a Developer ID is the publisher name Gatekeeper shows to
  everyone who opens the app and it lands in the notarization ticket. Issued now it
  would stamp `AHMED KATEB GHEMARI` on a download whose EULA, PRIVACY and site
  footer read "Published by Miradata" — the mismatch path B exists to remove. Do it
  after Phase 5 instead: `docs/desktop-release-runbook.md` §"Making macOS
  notarized" is wired and dormant on the six Apple secrets.
- Do not cancel the individual membership at any point (2026-12-17) — that
  membership is what gets migrated.
- Do not expect, budget or pay for a second $99 (2026-12-17). If an enrolment
  screen asks for payment, stop and put the question on the case.

## 6. If documents were already uploaded (2026-12-10)

Four documents — Kbis plus fiscal/accounting material (balance sheet, etc.) —
were submitted. What that means depends on **where** they went:

| Flow | Effect | What to expect |
| --- | --- | --- |
| **Organisation enrolment** (the right place for a Kbis) | Apple verifies that the legal entity exists, at its registered address, with the named signer; fiscal documents are useful corroboration | Proceed: this is the route Apple's 2026-12-17 mail put us on — answer it with §4c |
| **Individual account → DSA resubmission** (`Complete Compliance Requirements`) — **this is the branch taken on 2026-12-10** | The account's entity is still the person at a home address, so a company's Kbis cannot verify it — however complete the package is | **Observed 2026-12-11: it was ACCEPTED, not rejected.** The app went live in FR/DE (see the header update and `export-compliance-pro.md` §5) |
| **Reply on case 103022306619** | A human queues it, usually against the DSA question, sometimes against the org request | Wait for a written answer; do not re-upload the same set |

**2026-12-17:** Apple did **not** ask for the documents a second time. Their mail
asks only for entity facts — founder status, legal name in Roman characters,
D-U-N-S — which is the organisation-enrolment verification *starting* on the
already-uploaded package. Send the Kbis again with the reply so the two cannot be
untangled, and note that sending nothing else is the correct move: no second
compliance submission, no new document set.

**2026-12-21:** the second Apple mail asks for **no documents at all** — it is a
pre-flight list, not an evidence request. Attach the Kbis with §4c anyway (it costs
nothing and it substantiates the authority answer), but do not reopen *Complete
Compliance Requirements* and do not upload a fiscal package a third time. The
document set Apple needs for the migration is the Kbis; the rest is already with
them.