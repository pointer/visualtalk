# Play closed-test recruitment campaign (WhatsApp + email)

Paste-ready messages for **asking people for help with the closed test** — the
step before `docs/play-tester-feedback-kit.md` §4, which assumes the person is
already on board. Companion to `docs/play-store-submission.md` §7.

Four languages: **English, French, Arabic, Spanish**. The Arabic and Spanish
drafts are mine, not a native speaker's — §7 says what to check before sending
them and gives a literal back-translation of the sentences that matter.

## 1. What you are actually asking for

The gate (2026-12-09 denial, `play-store-submission.md` §7) is not a stopwatch,
and it is not something money or a favour economy can shortcut: Google wants
**real Android users who stay opted in for 14 consecutive days, open the app,
and say something you can act on**. So the ask has to be honest about five
separate things, because that is what the tester will actually have to do:

| # | What the person has to do | Real cost |
| --- | --- | --- |
| 1 | Reply with the Google address on their Android phone | ~10 seconds |
| 2 | Tap the opt-in link, install the app | ~2 minutes |
| 3 | **Stay opted in for 14 days** — opting out restarts their clock | the only hard part |
| 4 | Open the app 2–3×/week + **one short call with you** | ~3 minutes/week |
| 5 | One 2-minute form at the end, one sentence of honest opinion | ~2 minutes |

Total: about **5 minutes of work spread over two weeks**, plus one
five-minute call. Say that number out loud in the message — it is the reason a
near-stranger can say yes.

**Why the call with you is not optional.** VisualTalk is bring-your-own-server
(`README.md`: ships no default LiveKit server) and an invite link is
`visualtalk://join?…` carrying `url` + `token` (`src-tauri/src/commands/invites.rs`).
A tester with no server configured can **join your link** but cannot start their
own meeting. So the message must say: *don't try to create a meeting, use the
link I send.* Instant guest links expire after **24 h** — send the call link when
they tell you they're free, not with the ask.

## 2. Who can help, who cannot

| Contact | Verdict |
| --- | --- |
| Android phone + willing to keep one app installed 14 days | **send it** — this is the whole campaign |
| iPhone only | **skip** — the gate is Play-specific; this cycle has no TestFlight, so they can only say no |
| Android but heavily locked-down work phone (MDM / no installs) | skip |
| Will "opt in later" | send only if they name a date; a late opt-in shortens the window |
| Someone with a big Android-owning audience | ask for a **forward**, not for a group post (§5c) |

Over-recruit: the published minimum is **12** testers for 14 days
(`play-tester-feedback-kit.md` §1), the tracker targets **20** with a
**4-tester buffer** (`scripts/play-tester-tracker.py`: `MIN_TESTERS = 20`,
`GATE_DAYS = 14`, `OPT_OUT_BUFFER = 4`). Every opt-out restarts that person's
clock, and one silent person at day 9 costs a whole cycle. **Aim for ~25 yeses**
and stop there: each extra address is a person you owe a follow-up.

## 3. Before you send a single message

The same three artefacts as `play-tester-feedback-kit.md` §4 — the templates
below reference them, so create them first (~30 minutes):

1. **Form** — Google Forms, seven fields from kit §3, "Collect email addresses:
   off" → short link `forms.gle/…` → `[FORM LINK]`.
2. **Opt-in link** — Play Console → *Test and release → Testing → Closed
   testing → Testers* → `play.google.com/apps/testing/com.katebg.visualtalk`
   → `[OPT-IN LINK]`. **You must add their address to the tester list first**, or
   the opt-in link shows them an error. That is why the ask ends with "send me
   the Google address on your phone".
3. **Group (optional)** — a normal group chat; Google suggests exactly this
   ("invite closed testers to a messaging group"). **Ask before adding anyone.**
   → `[GROUP LINK]`.

Convention, same as everywhere else in `docs/`: `[SQUARE BRACKETS]` are the
parts you fill in. `[YOUR NAME]` is you. Nothing else needs editing — send the
language the person actually speaks.

## 4. The three-message shape

Do **not** send the links in the first message. A near-stranger who receives a
link and four instructions at once reads it as spam and does nothing.

| Step | Message | Where it lives |
| --- | --- | --- |
| 1 | **The ask** — what, why, what it costs, easy out | §5a/§5b (WhatsApp), §5c (email), §6 (AR/ES) |
| 2 | They say yes, with their Google address → you add them | — |
| 3 | **The links** — opt-in, install, form, group, "open it twice this week" | `play-tester-feedback-kit.md` §4, message **T0** |
| 4 | Day +2 / +5 / +9 / +12 follow-ups | same section, same templates |

Only step 1 needs new words; steps 3–4 already exist in the kit and should stay
identical, so a tester who is in two channels does not get two different stories.

## 5. English and French

### 5a. WhatsApp — the ask (main version)

> Hi [NAME] — could I ask you a favour? Nothing to buy and no catch, but it does
> cost you two weeks.
>
> I've built an Android video-call app (VisualTalk). Google won't let me publish
> it until real people have used a closed test for 14 days in a row, so I'm
> asking around.
>
> What it takes:
> • an Android phone + the Google account address on it
> • one tap to join the test, then staying joined the full 14 days (opting out
> restarts your clock — that's the whole rule)
> • opening the app 2–3 times a week for a minute. Don't set anything up: I send
> you a one-tap call link and we do one short call
> • one honest sentence in a 2-minute form at the end
>
> The app is free, no account, no signup, no ads, no tracking — it collects
> nothing about you, and your address only goes into a private list I keep for
> this test.
>
> About 5 minutes of your time over two weeks, plus one call with me.
>
> If it's not for you, just say no. If it is, send me the Google address on your
> phone and I'll add you.

### 5b. WhatsApp — short version (someone you barely know)

> Hi [NAME] — small favour, and it's a real ask: I need people with an Android
> phone to keep a closed test of my video-call app running for 14 days (Google's
> rule, not mine). ~5 minutes of your time over two weeks, one short call with
> me, one sentence of feedback. Free app, no account, no ads, no tracking.
> Want the details?

Send 5b, and only 5a if they ask. Some people will reply "yes" to 5b without
reading anything else — that is fine, step 3 hands them the links.

### 5c. Email

**Subject:** A 14-day favour (Android, ~5 minutes in total)

> Hi [NAME],
>
> I'm writing to ask for something a bit unusual, so here it is plainly: I need
> a handful of people with an Android phone to hold my app's Google Play closed
> test open for 14 consecutive days. It's the gate Google puts in front of first
> publication for individual developers, and it can't be bought or hurried — it
> needs real people who keep the app installed and open it.
>
> The app is VisualTalk, a video-call client I've been building (lightweight,
> bring-your-own-server, no accounts). What I'm asking for:
>
> 1. Reply with the Google account address used on your Android phone — I add it
>    to the tester list.
> 2. Tap the opt-in link I send, install the app, and stay opted in for the full
>    14 days. Opting out restarts your clock, so this is the part that matters.
> 3. Open it two or three times a week. There's nothing to configure: I'll send a
>    one-tap call link and we'll do a single short call, so you see a real
>    meeting instead of an empty app.
> 4. At the end, a 2-minute form. The question that actually helps me is "what
>    annoyed you most" — one sentence is enough.
>
> Realistically: about 5 minutes across two weeks, one of which is the call.
>
> The app is free: no account, no ads, no analytics, no trackers, nothing sent to
> me — https://visualtalk.app/privacy. Your address goes into a private list I
> keep only for this test; say the word and I delete it, opted in or not.
>
> If this isn't something you want to do, ignore this email and we're fine — no
> explanation needed. And if you know someone with an Android phone who wouldn't
> mind, feel free to pass it on.
>
> Thanks,
> [YOUR NAME]
> [PHONE] · https://visualtalk.app

The forward line is the highest-value sentence in the whole file: a stranger
campaign lives on second-hop referrals, and it costs one line.

### 5d. WhatsApp — version française

> Bonjour [PRÉNOM], est-ce que je peux te demander un service ? Rien à acheter,
> mais ça te coûte deux semaines.
>
> J'ai développé une application Android de visioconférence (VisualTalk). Google
> ne me laisse pas la publier tant que de vraies personnes n'ont pas utilisé un
> test fermé pendant 14 jours d'affilée, alors je demande autour de moi.
>
> Ce que ça implique :
> • un téléphone Android + l'adresse du compte Google qui est dessus
> • un appui pour rejoindre le test, puis rester inscrit les 14 jours complets
> (si tu sors avant, ton compteur repart de zéro — c'est toute la règle)
> • ouvrir l'app 2–3 fois par semaine une minute. Tu n'as rien à configurer : je
> t'envoie un lien d'appel en un appui et on fait un appel court
> • une phrase honnête dans un formulaire de 2 minutes à la fin
>
> L'app est gratuite, sans compte, sans inscription, sans publicité, sans
> traçage — elle ne collecte rien sur toi. Ton adresse ne va que dans une liste
> privée, gardée pour ce test.
>
> Environ 5 minutes de ton temps sur deux semaines, plus un appel avec moi.
>
> Si ce n'est pas pour toi, dis simplement non. Si oui, envoie-moi l'adresse
> Google de ton téléphone et je t'ajoute.

### 5e. Courriel — version française

**Objet :** Un service de 14 jours (Android, 5 minutes en tout)

> Bonjour [PRÉNOM],
>
> Je t'écris pour demander quelque chose d'un peu inhabituel, alors je le dis
> simplement : j'ai besoin de quelques personnes avec un téléphone Android pour
> garder ouvert le test fermé Google Play de mon application pendant 14 jours
> consécutifs. C'est la condition que Google impose avant une première
> publication pour les développeurs individuels, et elle ne s'achète pas : il
> faut de vraies personnes qui gardent l'app installée et qui l'ouvrent.
>
> L'application, c'est VisualTalk, un client de visioconférence que je développe
> (léger, avec ton propre serveur, sans compte). Ce que je demande :
>
> 1. Réponds-moi avec l'adresse du compte Google utilisé sur ton téléphone
>    Android — je l'ajoute à la liste des testeurs.
> 2. Ouvre le lien d'inscription que je t'envoie, installe l'app, et reste
>    inscrit les 14 jours complets. Se désinscrire remet ton compteur à zéro,
>    c'est donc le point important.
> 3. Ouvre-la deux ou trois fois par semaine. Il n'y a rien à configurer : je
>    t'envoie un lien d'appel en un appui et on fait un seul appel court, pour
>    que tu voies une vraie réunion et pas une application vide.
> 4. À la fin, un formulaire de 2 minutes. La question qui m'aide vraiment est
>    « qu'est-ce qui t'a le plus agacé » — une phrase suffit.
>
> Concrètement : environ 5 minutes sur deux semaines, dont l'appel.
>
> L'application est gratuite : sans compte, sans publicité, sans mesure
> d'audience, sans traceur, rien ne m'est envoyé —
> https://visualtalk.app/privacy. Ton adresse ne va que dans une liste privée,
> gardée pour ce test ; dis-le-moi et je la supprime, inscrit ou pas.
>
> Si ce n'est pas quelque chose que tu veux faire, ignore ce message et tout va
> bien — pas besoin de te justifier. Et si tu connais quelqu'un avec un
> téléphone Android que ça ne dérangerait pas, n'hésite pas à transmettre.
>
> Merci,
> [TON NOM]
> [TÉLÉPHONE] · https://visualtalk.app

## 6. Arabic and Spanish

Both are the **WhatsApp** message (the channel that matters for these contacts).
Reply in the same language, short sentences, no idioms — a fluent-sounding
sentence that says the wrong thing is worse than a plain one.

### 6a. العربية (Modern Standard, plain register)

> مرحباً [الاسم]، هل أستطيع أن أطلب منك خدمة صغيرة؟ لا شيء للشراء، لكن الأمر
> يستغرق منك أسبوعين.
>
> طوّرت تطبيق مكالمات فيديو لأندرويد (VisualTalk). غوغل لا تسمح لي بنشره قبل أن
> يستخدمه أشخاص حقيقيون في «اختبار مغلق» لمدة 14 يوماً متتالية، لذلك أسأل من
> حولي.
>
> ما يلزم:
> • هاتف أندرويد + عنوان حساب غوغل الموجود عليه
> • نقرة واحدة للانضمام إلى الاختبار، ثم البقاء مشتركاً 14 يوماً كاملة (إذا خرجت
> مبكراً يبدأ عدّادك من جديد — هذه هي القاعدة)
> • فتح التطبيق مرتين أو ثلاثاً في الأسبوع لدقيقة. لا تحتاج إلى أي إعداد: أرسل
> لك رابط مكالمة بنقرة واحدة ونجري مكالمة قصيرة
> • جملة صادقة واحدة في استبيان مدته دقيقتان في النهاية
>
> التطبيق مجاني: بلا حساب، بلا تسجيل، بلا إعلانات، بلا تتبّع — ولا يجمع شيئاً
> عنك. عنوانك يبقى في قائمة خاصة أحتفظ بها لهذا الاختبار فقط.
>
> نحو خمس دقائق من وقتك على مدى أسبوعين، بالإضافة إلى مكالمة واحدة معي.
>
> إذا لم يناسبك الأمر، قل «لا» فقط. وإذا كان مناسباً، أرسل لي بريد غوغل الموجود
> على هاتفك وأضيفك.

### 6b. Español (neutral, no regionalisms)

> Hola [NOMBRE], ¿te puedo pedir un favor? No hay nada que comprar, pero te va a
> costar dos semanas.
>
> He desarrollado una aplicación Android de videollamadas (VisualTalk). Google no
> me deja publicarla hasta que personas reales usen una prueba cerrada durante 14
> días seguidos, así que estoy preguntando a gente que conozco.
>
> Qué hace falta:
> • un teléfono Android + la dirección de la cuenta de Google que tiene
> • un toque para entrar en la prueba, y luego seguir dentro los 14 días
> completos (si sales antes, tu contador vuelve a cero: así funciona)
> • abrir la aplicación dos o tres veces por semana un minuto. No tienes que
> configurar nada: te mando un enlace de llamada de un toque y hacemos una
> llamada corta
> • una frase sincera en un formulario de 2 minutos al final
>
> La aplicación es gratis: sin cuenta ni registro, sin anuncios, sin rastreo, y
> no recoge nada sobre ti. Tu dirección solo queda en una lista privada que
> guardo para esta prueba.
>
> Unos cinco minutos de tu tiempo en dos semanas, más una llamada conmigo.
>
> Si no te interesa, dime simplemente que no. Si te interesa, mándame la
> dirección de Google de tu teléfono y te añado.

«Prueba cerrada» and «test fermé» are Google's own labels in those Play Console
languages, so the tester can recognise the screen they land on.

## 7. Sending Arabic and Spanish you can't fully read

You said Arabic and Spanish are the hard ones, so here is the safety net: the
four sentences in each language that carry an obligation or a promise, glossed
literally. Everything else mirrors the English text line for line.

| Arabic | Literal English | Why it matters |
| --- | --- | --- |
| إذا خرجت مبكراً يبدأ عدّادك من جديد | "if you leave early, your counter starts again from zero" | the 14-day rule; a soft version of this costs a cycle |
| بلا إعلانات، بلا تتبّع — ولا يجمع شيئاً عنك | "no ads, no tracking — and it collects nothing about you" | `PRIVACY.md` claim; must stay exact |
| عنوانك يبقى في قائمة خاصة أحتفظ بها لهذا الاختبار فقط | "your address stays in a private list I keep only for this test" | the data promise you then have to honour (§9) |
| إذا لم يناسبك الأمر، قل «لا» فقط | "if it doesn't suit you, just say 'no'" | the easy out; never drop it |

| Spanish | Literal English | Why it matters |
| --- | --- | --- |
| si sales antes, tu contador vuelve a cero: así funciona | "if you leave before then, your counter returns to zero: that's how it works" | the 14-day rule |
| sin anuncios, sin rastreo, y no recoge nada sobre ti | "no ads, no tracking, and it collects nothing about you" | `PRIVACY.md` claim |
| Tu dirección solo queda en una lista privada que guardo para esta prueba | "your address only stays in a private list I keep for this test" | the data promise |
| dime simplemente que no | "just tell me no" | the easy out |

**Mechanics, because a broken link is a dead lead:**

- **One bullet per line.** Pasted as one long paragraph, the message reads as
  bulk mail and gets skimmed.
- **Arabic and Latin never share a line after a URL.** The bidi algorithm
  reorders punctuation around Latin runs, so a link mid-sentence can render with
  the colon and full stop on the wrong end. A short product name in parentheses
  is fine — the template does exactly that — but **every link goes on its own
  line, alone**, and never inside Arabic brackets.
- **Links go in a separate message later** (§4 step 3), not inside the ask — in
  any language, but especially in Arabic.
- **Digits:** `14` in Western digits on purpose, to match Play's UI and the other
  three languages. `١٤` is also fine if that contact uses it; just don't mix.
- **Delete the brackets** when filling placeholders — `[الاسم]` → `فاطمة`, not
  `[فاطمة]`.

**Before the first send,** have one fluent contact read the Arabic (or Spanish)
and answer one question: *does this read like a favour or like an advert?* Ten
seconds of their time, and it decides whether the MSA lands as polite-formal or
as stiff. Two honest limits:

- The Arabic is Modern Standard. A Moroccan or Algerian contact reads it fine
  but may hear it as bookish; short sentences are the mitigation, and a reply in
  French is a perfectly good outcome.
- You still have to **read their feedback sentence** at the end — free text in
  `play-tester-feedback-kit.md` §3 field 5. Translating one sentence to
  understand it is fine; translating it to quote it is not (§6 there: never
  reconstruct quotes). If a tester writes in a language you cannot follow at
  all, route them to the group chat instead of the form.

## 8. Follow-up ladder for outreach

Different from the tester cadence in the kit §4 — this one is about *getting*
testers. Silence is the default answer to a favour request, and one gentle
deadline converts better than a second ask.

| When | Message | Note |
| --- | --- | --- |
| Day 0 | the ask (§5/§6), in **waves of 6–8** | never a 100-person broadcast list |
| Day +2 | "no pressure at all — I'm closing the list on [DATE], so a yes or a no both help me" | a date makes it decidable |
| On yes | add their address, then reply with the kit §4 **T0** links | one message, nothing else |
| +2 days after T0 | kit §4 **T+2** ("did it install, where did it stop?") | catches silent setup failures |
| Never | re-ask someone who already said no | keep a "no" line in the list so you don't double-poke |

Deadline line, EN / FR:

> No pressure at all — I'm closing the list on [DATE], so a yes or a no both help
> me. / Aucune pression — je clôture la liste le [DATE], donc un oui comme un
> non m'aident.

Two failure modes worth budgeting for: people say yes and never opt in (the +2
nudge recovers about half), and people opt in then uninstall at day 9 (nothing
recovers that — which is why §2 says ~25 yeses for a 12-person gate).

## 9. Counting it without breaking the promise

The message promises a private list kept for this test, so:

- Addresses go in the gitignored `tester-list.csv` (`.gitignore`, the
  `tester-list.csv` line) — never in a doc, a commit, or the group chat.
- `python3 scripts/play-tester-tracker.py` reports opted-in counts and dates;
  `--check` exits 1 while below `MIN_TESTERS`. It never prints addresses.
- Record the `feedback_at` date when someone actually answers the form, so
  "opted in" and "said something" stay distinguishable.
- After the cycle, delete the addresses you no longer need and keep the counts
  — that is what "kept only for this test" means when someone re-reads it.

## 10. Never say this

- **Never ask for Play Store stars or a review.** Closed-test feedback does not
  affect the public rating (`play-tester-feedback-kit.md` §1); it spends
  goodwill for nothing.
- **Don't say it's published or "on the store".** It is not — that is the whole
  reason for the ask.
- **Don't say "2 minutes total".** The opt-in is 2 minutes; the commitment is
  14 days. Overselling the time is exactly how you earn a day-9 opt-out.
- **Don't offer payment or gifts** unless you will really do it, and never frame
  anything as payment for a review.
- **Don't mention E2EE, Pro or "encrypted".** Different edition, confusing in a
  favour message, and it invites questions you don't want in a chat thread.
- **Don't sideload an APK "to save time".** Only installs through the Play test
  link count toward the gate.
- **Don't add anyone to a group without asking** — offer it and let them accept.
- **Don't forward one identical message to everyone at once.** Individually, in
  waves (§8): identical bulk forwards get reported as spam, and WhatsApp may
  throttle the account right when you need it.

## 11. Checklist before the first send

- [ ] Form created, short link copied (kit §3) → `[FORM LINK]`
- [ ] Opt-in link copied from the Console → `[OPT-IN LINK]`
- [ ] `[YOUR NAME]`, `[PHONE]`, `[DATE]` filled; **no square brackets left**
- [ ] One fluent reader has seen the Arabic (or Spanish) text (§7)
- [ ] Wave 1 is 6–8 people, each messaged individually
- [ ] `tester-list.csv` exists and is gitignored — `git check-ignore tester-list.csv`
- [ ] The calendar reminder for the +2-day deadline nudge is set
