# Play closed-test feedback kit

How to collect tester comments that satisfy Google's production-access review —
and produce the dated feedback → change trail the re-application needs.
Companion to `docs/play-store-submission.md` §7 (2026-12-09 entry: the
application was denied because *"testers were not engaged"* and *"you didn't
follow testing best practices, which may include gathering and acting on user
feedback through updates"*).

## 1. What Google actually counts

Play Console Help, *App testing requirements for new personal developer
accounts*:

> Personal accounts created after 2023-11-13 must run a closed test with a
> **minimum of 12 testers who have been opted in continuously for at least 14
> days**. […] If a tester opts out and opts back in later, the 14 days must be
> consecutive.

> Continue running closed tests while resolving user-reported issues and bugs.
> Updating your app in closed testing before releasing to production helps
> minimize low ratings and negative reviews. **Consider inviting closed testers
> to a messaging group where feedback can be shared among participants.**

Three consequences:

1. **The published bar is 12, not 20.** `play-store-submission.md` §7 and
   `scripts/play-tester-tracker.py` (`MIN_TESTERS = 20`) say 20. Keep 20 as a
   recruitment comfort zone, but do not let it block the calendar — the Console's
   *Test and release → Testing* page is authoritative for this account.
2. **"Opted in continuously"** means the same people with no gaps. One opt-out
   restarts that tester's clock; that is why the list tracks a date per person.
3. **No update during the window = no feedback trail.** The denial was not a
   stopwatch failure, it was a *no-changes-landed* failure.

Tester reviews do **not** affect the public rating (*"Feedback from your test
users won't affect your app's public rating"*), so never ask for stars — ask for
sentences.

## 2. Where tester comments actually land

| Surface | What you get | Caveat |
| --- | --- | --- |
| **Your own channel** — Form + group + mailto | dated, quotable, attributable reports | the only surface that yields evidence you can cite in the re-application |
| Play Console → *Ratings and reviews* | closed-test reviews, private | not public, no rating impact, often sparse and not followable |
| Play Console → *Quality → Android vitals* | crashes/ANRs per build | proves installs and sessions (engagement), not opinions |
| Pre-launch report | automated crawl | only for pre-launch runs, not our closed track |
| Google's own suggestion | "invite closed testers to a messaging group" | cheapest way to make engagement visible; also where quotes come from |

**Constraint we do not break.** The app ships no analytics, no telemetry and no
third-party SDKs (`PRIVACY.md`, `play-store-submission.md` §5 data safety). Do
not add an in-app survey SDK to "measure engagement" — it would falsify the
store's data-safety answers. Feedback is voluntary and off-app.

## 3. The form — seven fields, two minutes

One Google Form per cycle, link sent *with* the opt-in link. A 1–5 grid, not
seven questions, is what makes testers finish it.

| # | English | Français |
| --- | --- | --- |
| 1 | Name or initials (so we can follow up) — optional | Nom ou initiales (pour pouvoir vous répondre) — facultatif |
| 2 | Phone model and Android version | Modèle de téléphone et version d'Android |
| 3 | App version — Settings → About | Version de l'application — Paramètres → À propos |
| 4 | Rate 1–5 (1 broken, 5 fine): install & open · start or join a meeting · audio & video · People panel (Mute all, Let them speak, Remove) · raised hands · Contacts import | Notez de 1 à 5 (1 = ne marche pas, 5 = parfait) : installation et ouverture · démarrer/rejoindre une réunion · audio et vidéo · panneau Participants (Tout couper, Donner la parole, Exclure) · mains levées · import des contacts |
| 5 | The one thing that annoyed you most (one sentence) | La chose la plus agaçante, en une phrase |
| 6 | What would make you use this weekly? | Qu'est-ce qui vous ferait l'utiliser chaque semaine ? |
| 7 | May we quote your answer in the release notes, without your name? | Acceptez-vous que nous citions votre réponse, sans votre nom ? |

Field 5 is load-bearing: *"anything to report?"* earns silence, *"what annoyed
you most"* earns a fixable sentence. Field 7 is what lets a quote reach a public
release note.

## 4. The cadence that produces the trail

One closed-test cycle = opt-in → install → update → re-test → quotes. Ship
3.4.0 (`3040000`) into the track **early**; the update itself is the evidence.

| Day | Action | Why |
| --- | --- | --- |
| T0 | Invite: opt-in link, "open the app twice this week", form link, group link | Google counts real opens, not opt-ins |
| T+2 | One-line nudge: did it install? where did it stop? | catches silent setup failures |
| T+3 | Publish **3.4.0 / `3040000`** to *Closed testing – Alpha* with *What's new* naming the change set (`docs/release-notes-3.4.0.md` §1) | the "feedback-driven update" itself |
| T+5 | Targeted ask about a shipped feature (People panel) | yields a report you can act on and cite |
| T+9 | "Here's what changed because of what you told us" + re-test request | closes the loop visibly |
| T+12 | Final form push, thank the group | evidence packet complete |
| T+14 | Re-apply **only if** 12 testers were continuously opted in for 14 days | avoids denial #3 |

**Before the first message, create three things** (about 30 minutes total):

1. **The form** — Google Forms → blank form → add the seven fields from §3 →
   "Collect email addresses: off" → copy the short link (`https://forms.gle/…`).
2. **The group** — a normal group chat in whatever app those people already use
   (WhatsApp, Telegram, Signal) → copy its invite link. Google's own guidance
   suggests exactly this ("invite closed testers to a messaging group").
3. **The opt-in link** — Play Console → *Test and release → Testing → Closed
   testing → Testers* → `play.google.com/apps/testing/com.katebg.visualtalk`.

Asking people who are **not** on board yet (near-strangers, WhatsApp, email) is
`docs/play-tester-recruitment-campaign.md` — the ask plus Arabic and Spanish
versions. The **T0** template below is what you send *after* they say yes.

The templates use `[SQUARE BRACKETS]` for the parts you fill in yourself
(the same convention as `[RECORD_ID]` in `docs/apple-org-migration.md`).
Nothing else in them needs editing; send the language the tester speaks.

**Filled-in example**, so the shape is unambiguous:

> You're in the VisualTalk test group. Two things: tap
> play.google.com/apps/testing/com.katebg.visualtalk to join (use the Google
> account that will install the app), then actually open the app twice this
> week — Google counts real use, not sign-ups. When something catches your eye,
> one sentence in the form is enough: forms.gle/AbCd1234. Group:
> chat.whatsapp.com/ABCdef123.

Templates:

> **T0** — "You're in the VisualTalk test group. Two things: tap
> [OPT-IN LINK] to join (use the Google account that will install the app), then
> actually open the app twice this week — Google counts real use, not sign-ups.
> When something catches your eye, one sentence in the form is enough:
> [FORM LINK]. Group: [GROUP LINK]."

> **T0 (fr)** — « Vous êtes dans le groupe de test VisualTalk. Deux choses :
> ouvrez [LIEN D'INSCRIPTION] pour rejoindre le test (utilisez le compte Google
> qui installera l'application), puis ouvrez vraiment l'application deux fois
> cette semaine — Google compte l'usage réel, pas les inscriptions. Si quelque
> chose vous gêne, une phrase dans le formulaire suffit : [LIEN FORMULAIRE].
> Groupe : [LIEN GROUPE]. »

> **T+2** — "Quick check: did the app install, and did it open? If it stopped
> somewhere, tell me exactly where." / « Vérification rapide : l'application
> s'est-elle installée et ouverte ? Si ça s'est arrêté quelque part, dites-moi
> précisément où. »

> **T+5** — "During a call, open **People**: Mute all, Let them speak (a guest's
> mic only opens if they accept), Remove. Also raise a hand and watch it queue.
> What felt wrong first?" / « Pendant une réunion, ouvrez **Participants** :
> Tout couper, Donner la parole (le micro ne s'ouvre que si l'invité accepte),
> Exclure. Levez aussi la main et regardez la file. Qu'est-ce qui vous a gêné en
> premier ? »

> **T+9** — "The update is out. What changed, because of you: [2–3 items, quoted
> from the form]. Please re-test exactly those and tell me better or worse." /
> « La mise à jour est en ligne. Ce qui a changé, grâce à vous : [2–3 éléments,
> cités du formulaire]. Retestez précisément ces points et dites-moi si c'est
> mieux ou pas. »

## 5. Recording it so it becomes evidence

Keep a gitignored `feedback-log.csv` beside the tester list (never commit emails):

```
date,tester_id,build,channel,verbatim,severity,decision,shipped_in
2026-12-12,T3,3040000,form,"Mute all didn't mute the guest's mic",high,"fixed: mute signal + invite ack",3040100
2026-12-14,T1,3040000,group,"Contacts CSV import skipped a row with a comma",medium,"fixed: CSV quote handling",3040100
```

- `tester_id` is an opaque label (`T1…`), never an address; the mapping lives
  only in the gitignored `tester-list.csv`.
- `verbatim` is what the tester wrote, trimmed, not paraphrased.
- `decision` says what we did, including "won't fix" with the reason.
- `shipped_in` carries the versionCode that contains the fix, so a reviewer can
  line the report up with the release history.

Then `docs/release-notes-3.4.0.md` §5 is the **public, PII-free subset** of
these rows, and each closed-track *What's new* cites the same items. That chain —
group thread → log → *What's new* → §5 — is what "gathering and acting on user
feedback" looks like when someone checks.

## 6. Don't do these

- **Don't ask for Play Store stars.** Closed-test reviews are private and do not
  affect the rating; it spends goodwill for nothing.
- **Don't add analytics or a survey SDK** "to measure engagement". It contradicts
  `PRIVACY.md` and the data-safety declaration (§5 of the Play packet).
- **Don't count opt-ins as testers.** Continuous opt-ins *and* real installs both
  count; a roster of 20 that never opens the app is what got us denied.
- **Don't re-apply before day 14 of continuity** for the 12 (or the Console's
  number). A premature application is a third denial, not a faster approval.
- **Don't reconstruct quotes.** If nobody reported it, §5 stays blank — a
  fabricated "testers asked for this" collapses the first time a reviewer asks a
  follow-up question.