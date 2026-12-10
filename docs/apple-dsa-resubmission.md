# Apple DSA — resubmission note (2026-12-10)

Supersedes `docs/apple-dsa-support-email.md` (2026-12-09), which was written when
the trader declaration looked stuck at *"In Review"*. Apple has since **rejected**
it and pointed at a resubmission route, so the old draft's premise — "we cannot
find where to submit it" — is dead. What survives is the entity/address question,
which is now the resubmission itself.

Facts as of 2026-12-10:

- Apple e-mail (App Store Team): *"We weren't able to verify your trader contact
  information for the Digital Services Act compliance. Please resubmit your valid
  trader contact information as soon as possible so that your app remains
  available in the European Union."*
- Console: *Compliance → Digital Services Act*, 27 countries/regions,
  last updated 2026-11-23, **`Rejected`**; red banner on the Business page ending
  in **`Complete Compliance Requirements`**.
- Already cleared: Paid Apps Agreement `Active`, bank account `Active`, both US
  tax forms `Active`, DAC7 (`Directive on Administrative Cooperation – 7th
  Amendment`) `Active`.

Read `docs/export-compliance-pro.md` §5 (status 2026-12-10) before acting; this
file only carries the message to send.

## Do these first — in this order

1. **Do not expect a reason in the Console.** The `View` link on the `Rejected`
   row only lists the 27 EU countries the regulation covers (owner-confirmed
   2026-12-10) — it carries no diagnostic, no field name, no document name. The
   only statement Apple has made is the e-mail sentence quoted above, so the
   cause has to be inferred from our own records and **asked for explicitly** (the
   note below does that).
2. **Choose the identity** you are declaring, and do not mix them:
   - **A — the individual** (the person on the account), at the address entered in
     App Store Connect. Fastest. The EU product page will show that name and
     address publicly.
   - **B — Miradata SASU**, which requires an organisation account first
     (D-U-N-S enrolment), then an app transfer. Slower, matches `EULA` /
     `PRIVACY.md`, and fixes the bank-holder mismatch.
3. **Prepare one document that proves the identity you chose**: path A — a
   French tax notice (`avis d'imposition`) in the account holder's name at the
   account address, then a utility bill as fallback; path B — the Kbis, but only
   once the account is an organisation record.
4. **Resubmit** via `Complete Compliance Requirements` or the e-mail's *"Resubmit
   your trader contact information"* link, then send the note below.

Fill the bracketed fields. **Do not put the private address in this file** — both
it and `export-compliance-pro*.md` are published; describe the address as "the
address entered in App Store Connect".

## The note to Apple

**Subject:** Case 103022306619 — trader contact information resubmitted for
VisualTalk (record `[RECORD_ID]`)

Hello,

We received your e-mail of 10 December saying our trader contact information for
the Digital Services Act could not be verified. We have resubmitted it today,
10 December 2026, through *Business → Complete Compliance Requirements*.

What we submitted:

- Trader type: `[individual / company]` — `[NAME]`
- Address: the address entered in App Store Connect (unchanged)
- Supporting document: `[avis d'imposition 2025 / Kbis / utility bill]`, in the
  name of `[NAME]`, showing `[the same address / the registered office]`
- Contact e-mail and phone: `[EMAIL]`, `[PHONE]` — both reachable, and both
  accepted for publication on the EU product page

Two questions:

1. If the earlier rejection concerned something other than the identity/address
   match — a contact field, a document whose name or address did not match, or an
   unreadable scan — could you tell us which item failed, so the resubmission
   does not repeat it?
2. Our `EULA` and privacy policy name **Miradata SASU** (RCS Bobigny 849 735 311)
   as the publisher, while this App Store Connect account is an individual
   enrolment. If Apple can only verify a trader that matches the account's legal
   entity, please confirm that the correct sequence is: complete organisation
   enrolment (D-U-N-S), transfer the app, then declare the company — and whether
   the trader declaration must then be submitted again after the transfer.

We can provide any further document within 24 hours.

Best regards,

`[FULL NAME]`
`[ROLE]`, Miradata SASU
`[PHONE]` · `[EMAIL]`

## Why we still ask for the reason

The Console gives nothing to read — `View` is just the country list — so Apple is
the only source that can name the failing item. Ask inside the same message as
the resubmission, not in a separate thread: the answer arrives attached to the
submission it is about. If Apple never answers, the resubmission itself is the
answer we act on, because the identity mismatch is the one cause visible from our
side.