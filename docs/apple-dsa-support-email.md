# Apple Developer Support — DSA trader status (ready-to-send draft)

Companion to `docs/export-compliance-pro.md` §5. Thread: **case 103022306619**
(DSA address verification, opened 2026-12-03; documents uploaded and replied
to 2026-12-08). Apple support correspondence is in English — no French version
needed.

Fill the bracketed fields before sending. **Do not paste the account holder's
private address or phone number into the mail body** — Apple already holds
them; the address alone does not identify the blocker.

## Attachments (save each screenshot under these names first)

1. `appstoreconnect-business-2026-12-09.png` — Business → Agreements page:
   Compliance → Digital Services Act, 27 countries/regions, last updated
   2026-11-23, **In Review**; Paid Apps Agreement `Processing`; bank account
   `Processing`; tax forms `Active`; 175 countries or regions.
2. `appstoreconnect-ios-history-33-33-2026-12-09.png` — iOS History: Version
   3.3.33, **Ready for Distribution, Nov 11, 2026 at 3:25 AM** (after In Review
   3:20 AM, Rejected Oct 30, In Review Oct 30, Waiting for Review Oct 15).
3. `appstoreconnect-app-availability-146-2026-12-09.png` — App Availability:
   **Availability (146 Countries or Regions)**, every EU row showing
   **✗ Trader Status Not Provided** with the tooltip "Trader status is required
   for distribution on the App Store in the European Union."

Do **not** re-attach the registre extract / Kbis — it was already delivered
through the secure link; re-sending identity documents over plain e-mail is
avoidable exposure.

## Sending checklist

- [ ] **Open `[App] → General → App Compliance` (badged "New") before sending.**
      It is the only ASC surface we have not inspected for a per-app trader
      status control. If it holds one, use it and shrink this mail to a status
      nudge instead; if it does not, send as written — the "we cannot find the
      entry point" section is then the whole point of the message.
- [ ] Confirm the App Store Connect record ID (`[RECORD_ID]`) in App
      Information — the repo only holds it inside the filenames
      `docs/application-35979941.pdf` / `docs/attestation-dossier-35979941.pdf`.
- [ ] Reply **on the existing case thread** (or the address that case used), not
      a fresh support message — it keeps the verification history attached.
- [ ] Check the DSA row one last time immediately before sending; update the
      "last updated" date in the body if it changed.
- [ ] Keep this file free of PII if it is committed (it is in the public repo).

---

**Subject:** Case 103022306619 — VisualTalk (record `[RECORD_ID]`) — all 27 EU
countries show "Trader Status Not Provided" while our DSA declaration reads "In
Review"; where do we submit it?

Hello Jean-Paul,

Thank you for the follow-up on the address verification. I am writing to
consolidate the current state on our side and to ask what is still outstanding,
because our iOS release has now been approved for over four weeks and remains
unavailable in the EU.

**Timeline**

- **11 Nov 2026, 03:25** — Version 3.3.33 reached **Ready for Distribution**
  (iOS History, attachment 2).
- **23 Nov 2026** — we provided our trader status under
  *Business → Compliance → Digital Services Act* for the 27 EU
  countries/regions. The status has read **In Review**, with "last updated
  23 Nov 2026", ever since (attachment 1).
- **03 Dec 2026** — case 103022306619 opened.
- **08 Dec 2026** — we uploaded the registration extract (Kbis) plus supporting
  documents through the secure link you sent from
  `AppleSupport@email.apple.com`, and replied on the thread.
- **09 Dec 2026 (today)** — the DSA declaration is still **In Review**, 16 days
  after filing; the app is not available in any EU member state. The
  *App Availability* page shows 146 countries or regions, with every one of the
  27 EU entries marked **✗ Trader Status Not Provided** (attachment 3).

For completeness: we also updated our bank account today, so the Paid Apps
Agreement and the bank account both show `Processing` with the standard 24-hour
hold. We understand a free app's availability depends on the Free Apps
Agreement (currently `Active`) and that this banking state should not affect the
DSA review — please tell us if that assumption is wrong.

**Where do we provide the trader status — again?**

This is our main question, because the two screens disagree and neither offers a
control. The account-level declaration cannot be actioned (it is "In Review",
with no edit, re-submit or refresh option and no pointer to the app level),
while the app-level page says the status is *not provided at all*. We have
looked for a place to provide or re-provide it and cannot find one:

- **Business → Agreements** (legal entity, bank account, tax forms): no trader
  status field.
- **Business → Compliance → Digital Services Act**: our declaration for 27
  countries, `In Review`, last updated 23 Nov 2026 — read-only.
- **[App] → General → App Information**: no trader status or DSA control.
- **[App] → General → App Compliance** (badged "New"): we do not know whether
  the per-app confirmation belongs here.
- **[App] → Pricing and Availability → App Availability**: only the per-country
  ✗ and a *Learn More* link; `Manage Availability` edits territories, not
  trader status.

So we cannot tell whether we owe Apple an action, or whether "Trader Status Not
Provided" is simply how a pending declaration is rendered at app level. Please
send the **exact navigation path** (or a screenshot of the control) where trader
status is provided or re-submitted for an existing app record. If no such
control exists, this is the state we need escalated, because nothing on our side
can move it.

**What we would like to confirm**

1. Where, precisely, must we provide or re-submit the trader status for this app
   record? (See the list above — we have found no editable control.)
2. Is *Trader Status Not Provided* on the availability page simply the app-level
   rendering of the declaration still being `In Review`, or does it indicate a
   separate step we have not completed?
3. Related: the availability page lists **146 countries or regions** while our
   account offers **175**, so 29 are deselected at app level. Once trader status
   is approved, will the 27 EU entries clear without further action, and does
   the current 146-country selection affect that?
4. Does the verification require a document in the name of the **account
   holder**, at the address entered in App Store Connect? We supplied a
   registration extract, which is issued to the publishing company at its
   registered office. If a different document is needed, please say which one —
   we can provide a registration-office document, or a utility bill or tax
   notice in the account holder's name — and we will upload it the same day.
5. Our EULA, privacy policy and licence documents name **Miradata SASU**
   (RCS Bobigny 849 735 311) as the publisher, while the App Store Connect
   account is an individual enrolment. If a trader declaration cannot be
   verified against an individual enrolment when the published publisher is a
   company, please confirm that the correct sequence is to complete
   organisation enrolment (D-U-N-S), transfer the app, and declare the trader
   as the company — and in that case, whether the trader declaration must be
   re-submitted after the transfer. We would rather restart once, correctly,
   than lose another review cycle.
6. What is a realistic completion time for the review, and what is the
   escalation route if it needs more than a few more business days?

One further observation, in case it points at the same root cause: the App
Availability page still offers **Set Up Pre-Order**, which we would expect only
for an app that is not yet released. If that indicates the app is in an
unexpected state, please include it in your check.

We can supply any additional document within 24 hours. Thank you for your help.

Best regards,

`[FULL NAME]`
`[ROLE]`, Miradata SASU
`[PHONE]` · `[EMAIL]`