# 0026: Community Edition moves from PolyForm Noncommercial to AGPL-3.0

- Date: 2027-01-02
- Status: accepted and **executed 2027-01-02** — one gate remains open: counsel's
  answer on store distribution of an AGPL build (see *Execution gates* §2)
- Relates to: [0025](0025-no-browser-guest-join.md) (records the asymmetry that
  prompted this), `EULA`, `EULA-PRO`, `LICENSE`

> **Executed 2027-01-02.** `LICENSE` is the verbatim AGPL-3.0 text (gnu.org, 34,523
> bytes); `package.json` / `package-lock.json` → `AGPL-3.0-only`; `EULA` rewritten as
> *Additional Terms and Notices* (§1 licence, §3 source code, §4 trademarks, §6
> notices pointer, §10 termination, §11 no paid features, §12–13); in-app
> `LicenseScreen.jsx` summary; `scripts/generate-notices.py` (licence sentence +
> the "no GPL/AGPL third-party component" line, which now says *third-party*);
> `pnpm notices` regenerated `THIRD_PARTY_NOTICES.md` and
> `src/lib/thirdPartyNotices.js`; 14 replacements across the 12 site pages,
> `_partials/foot.html`, `scripts/build-downloads-page.py` and `llms.txt`;
> README / SUPPORT / CHANGELOG / flyers / `Business Plan`(3) / store-listing
> drafts / play packet / playbook §6.6 row; new `CONTRIBUTING.md` + `CLA.md`. The
> AGPL/App Store question was added to `docs/counsel-engagement-email.md` (FR+EN,
> scope item 6 + fourth screening question). Verified: `pnpm test` 91/91,
> `pnpm i18n:check` 484 keys, `pnpm build` clean and the bundle carries the AGPL
> text, `pnpm license:check` green, site checker PASS on 8 pages.

## Context

The Community Edition is licensed **PolyForm Noncommercial 1.0.0**. `EULA` §3 permits
personal, educational, non-profit and evaluation use; §4 forbids "commercial business
operations, corporate communications", "internal business operations of any for-profit
entity" and "providing paid services or hosting as a managed service"; §11(c) adds
that commercial use of the *source* needs a separate licence from the Licensor.

`README.md` and the site name the buyer as "**organisations** with confidentiality
constraints, small organisations that already have a server". Those buyers cannot use
the Community Edition at all — they must buy Pro, which is unreleased and unpriced.

The nearest competitor is [MiroTalk LK](https://github.com/miroslavpejic85/mirotalk-lk),
which is **AGPL-3.0**: a company may self-host it for internal meetings for free, and
the paid licence (observed at $129 / $599 in `Business Plan/market-section.md` §3) is
only needed for closed-source or rebranded distribution. So on the one buyer the
project names, the alternative is free and legal and we are not. That is not a
technical blocker: nothing in the code depends on the licence. It is a **contradiction
between the positioning and the licence**, and it plugs the funnel — the person who
may not legally run the Community Edition is the person we most want to reach.

## Decision

1. **The Community Edition source is licensed AGPL-3.0** (`LICENSE` carries the AGPL
   text; `package.json` `"license": "AGPL-3.0-only"`). Not "or-later": "only" pins the
   terms to version 3 for everyone, so no future FSF revision applies to this code
   without a decision here.
2. **Dual licensing is preserved and explicit.** The copyright is held by one author
   (`git shortlog` → a single committer), so the Licensor may still offer other terms:
   **Pro stays proprietary under `EULA-PRO`**, and a commercial CE licence remains
   available for closed-source, rebranded or embedded use — the MiroTalk model, proven
   in this niche. `EULA` §11(c) is reworded from "commercial use requires a licence"
   (now false under AGPL) to "if you need terms other than AGPL, a commercial licence
   is available".
3. **`EULA` stops restricting use.** §1 (grant "solely for Noncommercial Purposes"),
   §3 (permitted-use list) and §4 (prohibited use, incl. the business exclusions)
   cannot survive an AGPL licence — a recipient already holds the AGPL rights and a
   EULA cannot take them away. What remains in `EULA` is what a licence cannot
   provide: warranty disclaimer, liability limit, governing law, third-party notices,
   the statement that the app ships no paid features, and the pointer to `EULA-PRO`.
4. **Copyleft is the point, not the price.** AGPL §13 obliges an *operator* who
   modifies the code and lets others use it over a network to offer their modified
   source to those users. A company self-hosting unmodified CE for its own meetings
   has no obligation — that is the friction being removed. A rival who takes CE,
   modifies it and runs it as a service must publish their changes: the protection
   "noncommercial" was never actually giving us.
5. **Inbound contributions need a CLA or DCO *before* the licence opens to them.**
   There is no `CONTRIBUTING.md` and no CLA in the repo today, and every commit so far
   is the same author — so relicensing is possible right now and would stop being
   possible after the first outside PR landed under AGPL. This is the one prerequisite
   that must land with the switch, not after it.

## Execution gates

1. **CLA/DCO in place** (decision 5) — same change set as the sweep below.
2. **Store distribution of an AGPL build is a legal question, not a coding one.**
   Apple's distribution terms (DRM, usage restrictions) versus AGPL's source-offer
   duty is the old GPL-on-the-App-Store problem; AGPL §7 *additional terms* is the
   mechanism usually used to grant the store permission, but that is counsel's call,
   not ours. **Nothing changes for the binaries already on the stores.** The pending
   counsel engagement (`docs/counsel-engagement-email.md`, EAR jurisdiction) is the
   natural place to ask it — one more question, not a new engagement. Until answered,
   the licence change governs the **source** and the store builds keep shipping under
   the terms they already carry.

## The sweep (when executed)

Roughly 30 files, almost all of them one sentence:

- **Licence artefacts:** `LICENSE`, `package.json`, the stale npm `package-lock.json`
  root field (tracked stray; pnpm is the package manager), `THIRD_PARTY_NOTICES.md`
  header **and** `scripts/generate-notices.py:475` (the generator writes that
  sentence — regenerate with `pnpm notices`, then `pnpm license:check`).
- **In-app:** `src/components/LicenseScreen.jsx` `SOURCE_LICENSE_SUMMARY` (hardcoded
  PolyForm text shown in the licence dialog) and `src/lib/thirdPartyNotices.js`.
- **Site (12 pages + the generator, or it drifts back):** `site/_partials/foot.html`,
  `scripts/build-downloads-page.py:295`, `site/index.html` (:145, :151-152),
  `site/fr/index.html:160`, `site/how-to/index.html:543-544` + the FR mirror,
  `site/privacy.html:519-520`, `site/pro/index.html:81,112-113`,
  `site/why-tauri/index.html:199,204-205`, `site/downloads/index.html:81-82`,
  `site/llms.txt`. Deploy is `pnpm cf:site`, then fetch the live pages.
- **Docs:** `README.md`, `SUPPORT.md`, `docs/store-listing-drafts.md` (its "never write
  *open source*" guardrail **inverts**), `docs/play-store-submission.md`,
  `docs/agent-playbook.md` (§6.6 row inverts), `docs/outreach-campaign.md`,
  `docs/flyers/*.html`, `CHANGELOG.md`, `Business Plan/*.md`, and the local
  `.clinerules/pro-ship-schedule.md` licence wording.
- **A net win in the copy:** the site has said "source-available, not open source"
  since 2026-12-30 *because* PolyForm is not OSI-approved. AGPL-3.0 is OSI-approved,
  so "open source" becomes accurate again — including on the **live App Store / Play
  listings, which still say "fully open source"** and were recorded as wrong
  (`docs/store-listing-drafts.md`). No listing edit is needed for that claim to become
  true.

## Consequences

- **No crypto, no export-control change.** The Community Edition ships the `e2ee` stub
  only — no cryptographic implementation to publish — so ANSSI attestation 34842510 is
  unaffected and `ITSAppUsesNonExemptEncryption=false` is untouched. The export
  packet's "published open-source crypto" reasoning
  (`docs/export-compliance-pro.md` §3) concerns the RustCrypto *crates*; AGPL makes
  that reading no weaker.
- **Pro's differentiation is unchanged and better protected:** AGPL stops a third
  party privatising CE; Pro (E2EE, organizer streaming) remains the commercial edition.
- **We lose nothing we were using.** "Noncommercial" was never a revenue mechanism —
  the revenue path was always Pro plus a commercial CE licence, both still available.
- **We take on a duty to be accurate.** The licence becomes the single source of truth
  for CE rights: no page may say "free for non-commercial use" again without being a
  bug, and the EULA must not re-impose restrictions AGPL removes.
- **Open, and deliberately not decided here:** whether the *store builds* ship under
  AGPL (counsel's answer) or stay under a EULA until then; and whether a commercial CE
  licence is priced (still unpriced, as Pro is).
