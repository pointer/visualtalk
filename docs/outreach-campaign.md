# Outreach campaign — email and print (trial-first)

Status: **drafts, ready to send and to print.** Fill in `[SQUARE BRACKETS]`
(`[YOUR NAME]`, `[PHONE]`, …) — same convention as
`docs/play-tester-recruitment-campaign.md`.

Companions: `docs/field-trial-runbook.md` (the visit itself),
`docs/field-trial-it-memo.fr.md` (one-page memo for the firm's IT),
`docs/play-tester-feedback-kit.md` (capturing what they say),
`docs/store-listing-drafts.md` (store claims).

## 1. What this campaign is for

Not downloads. A tester who only sees the guest side sees a video-call app and
cannot understand the product — the point (your own server) is invisible to a
guest. So this campaign books **short trials with people who can host a
meeting server**, and the only metric that matters is:

> can the person explain the app in one sentence afterwards?

- **Success:** confirmed trials, then the sentence they repeat back.
- **Not success:** impressions, installs, "reach".
- **Budget:** zero — personal emails and printed A5 sheets.
- **Assets:** the email templates below, and the printable flyers in
  `docs/flyers/` (`visualtalk-fr.html`, `visualtalk-en.html` + two QR SVGs).

## 2. What you may say (truth sheet)

Check every sentence you send or print against this table. It is built from the
repo, not from memory.

| You want to say | Allowed? | Wording / where it comes from |
| --- | --- | --- |
| "Free on the App Store (iPhone/iPad, iOS 15+)" | yes | `https://apps.apple.com/app/visualtalk/id6821962299` (`site/llms.txt:29`) |
| "Also for macOS, Windows, Linux" | yes, **with the warning** | installers are not notarized or code-signed yet (`site/downloads/index.html:56`): macOS right-click → Open, Windows "unknown publisher" |
| "Android" | **no public claim** | closed testing only, no public Play listing (`docs/play-store-submission.md`) |
| Pro features (E2EE chat/files, streaming, recording, backgrounds, AI) | **not as something available today** | Pro is not released and was never submitted. Say "not released yet" / « à paraître » |
| "Recording" in the free edition | **no** | recording, backgrounds, AI and streaming are Pro (`docs/decisions/0008-pro-feature-gates.md`); CE has no Record button |
| "No account, no ads, no telemetry" | yes | `PRIVACY.md`, CE `EULA` §7(e) (Pro `EULA-PRO` §6(f)) |
| "Free and open source" | yes | since 2027-01-02 CE is **AGPL-3.0** (OSI-approved): commercial use is allowed and the source is public; a modified version operated for others over a network must offer them its source (AGPL §13). Commercial *licensing* is only for closed-source or rebranded distribution; Pro (E2EE, streaming) is a separate paid app, not released yet |
| "Your own server; we run nothing" | yes | no service operated by the publisher; that is the product |
| "Works between two sites / from home" | **no for the shipped stack** | the `docker/` stack is LAN-only, no TURN/TLS (`docker/README.md`, `docs/field-trial-runbook.md` §2) |
| "Encrypted calls / end-to-end encrypted" | never | meeting media is not E2EE in any edition; CE chat and files are not E2EE either |

Plus the honesty list you say out loud before a trial:
`docs/field-trial-runbook.md` §12 (unsigned binaries, CE only, LAN only, no
recording, data handling).

## 3. The emails (one at a time, never a BCC blast)

### 3.1 Who to write to

15–25 named people — one email each, written by you, not a mail-merge.

- **Yes:** a small firm you can name a person at (accountancy, law,
  architecture, training, clinic, estate agency), an association, a co-working
  manager, a local body, an IT-minded contact.
- **No:** bought lists, `contact@` addresses with no name, anyone who already
  said no.
- Log recipients in `outreach-log.csv` (repo root, gitignored like
  `tester-list.csv`): `date,name,org,channel,step,reply,next`. Never commit it.

### 3.2 Sending rules (France/EU, plainly)

- A real, named sender and a real reply address. Plain text, no images, no
  tracking pixels, no link shorteners, no attachments in the first message.
- One ask per message; one follow-up; then stop. Say "reply « non » and I won't
  write again" — and honour it.
- B2B only: professional addresses, a message that relates to their work (the
  CNIL tolerates B2B prospecting under those conditions; consumer prospects
  need consent). Never buy a list.
- No fake deadlines, no "revolutionary", nothing you could not underline in the
  truth sheet (§2).

### 3.3 Email A — the invitation (primary)

**FR — subjects (pick one):**
- `Une réunion de 45 min sur votre propre serveur (essai gratuit)`
- `Vos réunions, votre serveur : essai de 45 minutes ?`
- `VisualTalk — essai de 45 min dans votre organisation`

> Bonjour [PRÉNOM],
>
> Je m'appelle [VOTRE NOM]. Je développe VisualTalk, une application de visio
> légère qui se connecte au serveur de réunion que vous exploitez — pas à celui
> d'une entreprise tierce. Je cherche deux ou trois organisations pour
> l'essayer 45 minutes et me dire ce qui ne va pas.
>
> Concrètement : je viens avec mon ordinateur (il fait serveur de réunion),
> 2 à 4 personnes installent l'application sur leur téléphone, nous faisons une
> vraie réunion de 20 minutes, et vous gardez un compte rendu d'une page. Rien
> ne s'installe chez vous et rien n'est conservé.
>
> À savoir, franchement : c'est l'édition gratuite (pas encore de chiffrement
> de bout en bout, pas d'enregistrement), les versions ordinateur ne sont pas
> encore signées, et la réunion reste sur votre réseau local.
>
> Si le sujet vous parle, répondez à ce message : je vous envoie cinq questions
> pratiques (Wi-Fi, téléphones, version de Windows) avant de fixer la date.
> Sinon, répondez « non » et je n'insisterai pas.
>
> Bien à vous,
> [VOTRE NOM] — [TÉLÉPHONE] · support@visualtalk.app · https://visualtalk.app

**EN — subjects (pick one):**
- `A 45-minute trial on your own meeting server (free)`
- `Your meetings, your server — 45-minute trial?`
- `VisualTalk — a 45-minute trial at your organisation`

> Hi [FIRST NAME],
>
> I'm [YOUR NAME]. I'm building VisualTalk, a light video-meeting app that
> connects to the meeting server you run — not a third party's. I'm looking for
> two or three organisations to try it for 45 minutes and tell me what's wrong.
>
> What it means: I bring my laptop (it is the meeting server), 2–4 people
> install the app on their phones, we hold a real 20-minute meeting, and you
> keep a one-page write-up. Nothing is installed on your network and nothing is
> kept.
>
> Straight talk: this is the free edition (no end-to-end encryption yet, no
> recording), the desktop builds are not code-signed yet, and the meeting stays
> on your local network.
>
> If this sounds useful, reply to this message and I'll send five practical
> questions (Wi-Fi, phones, Windows version) before we pick a date. If not,
> reply "no" and I won't follow up.
>
> [YOUR NAME] — [PHONE] · support@visualtalk.app · https://visualtalk.app

### 3.4 Email B — for the person who would run the server

Send only after they answer ("talk to our IT"), never in the first email.
Attach or paste `docs/field-trial-it-memo.fr.md` (French).

**FR**
> Bonjour [PRÉNOM],
>
> Merci de m'avoir mis en relation. Vous trouverez ci-joint une page qui
> explique l'essai côté technique : rien à installer sur votre parc, un
> ordinateur portable qui sert de serveur de réunion sur le Wi-Fi de
> l'entreprise, aucun flux vers l'extérieur, et une suppression de tout après
> le test.
>
> Les points à confirmer : le Wi-Fi invité autorise-t-il les échanges entre
> appareils ? Sinon, un partage de connexion téléphone fait l'affaire.
>
> [VOTRE NOM] — [TÉLÉPHONE]

**EN**
> Hi [FIRST NAME],
>
> Thanks for pointing me to the right person. Attached is a one-page memo on
> the technical side: nothing is installed on your machines, a laptop acts as
> the meeting server on your Wi-Fi, no traffic leaves for the internet, and
> everything is deleted after the test.
>
> The one thing I need to know: does the guest Wi-Fi allow devices to talk to
> each other? If not, a phone hotspot works just as well.
>
> [YOUR NAME] — [PHONE]

### 3.5 Email C — follow-up (day +5), 3 lines

**FR**
> Bonjour [PRÉNOM],
>
> Je reviens vers vous au sujet de l'essai de 45 minutes de VisualTalk. Si ce
> n'est pas le moment, dites-le simplement ; si c'est oui, je propose deux
> créneaux la semaine prochaine.
> [VOTRE NOM]

**EN**
> Hi [FIRST NAME],
>
> Following up on the 45-minute VisualTalk trial. If the timing is wrong, just
> say so; if it works, I'll offer two slots next week.
> [YOUR NAME]

### 3.6 Email D — close-out (day +12)

**FR**
> Bonjour [PRÉNOM],
>
> Dernier message de ma part sur ce sujet — je ne veux pas encombrer votre
> boîte. Si l'essai vous intéresse plus tard, écrivez-moi à tout moment. Bonne
> journée.
> [VOTRE NOM] — support@visualtalk.app

**EN**
> Hi [FIRST NAME],
>
> Last note from me on this — I don't want to clutter your inbox. If the trial
> interests you later, write any time. Have a good day.
> [YOUR NAME] — support@visualtalk.app

### 3.7 Email E — "not you, but someone you know?"

**FR**
> Bonjour [PRÉNOM],
>
> Pas pour vous, alors — mais vous connaissez peut-être quelqu'un qui gère son
> propre serveur, ou une structure qui préfère que ses réunions ne passent pas
> par un cloud extérieur. Un simple transfert de ma part, ou mon adresse :
> support@visualtalk.app. Merci.
> [VOTRE NOM]

**EN**
> Hi [FIRST NAME],
>
> Not for you, then — but you may know someone who runs their own server, or an
> organisation that would rather its meetings didn't go through someone else's
> cloud. A forward from me, or my address: support@visualtalk.app. Thank you.
> [YOUR NAME]

## 4. The printed flyer

### 4.1 Files

| File | What it is |
| --- | --- |
| `docs/flyers/visualtalk-fr.html` | A5 portrait flyer, French (primary) |
| `docs/flyers/visualtalk-en.html` | A5 portrait flyer, English — a mirror; edit both together |
| `docs/flyers/qr-appstore.svg` | QR → `https://apps.apple.com/app/visualtalk/id6821962299` |
| `docs/flyers/qr-downloads.svg` | QR → `https://visualtalk.app/downloads/` |

The HTML is self-contained (inline CSS, system fonts, no scripts, no webfonts);
the two QR SVGs sit next to it and are referenced by relative path.

### 4.2 Printing

- Open the `.html` in Chrome → **Print** → destination *Save as PDF* (or a
  printer).
- Paper: **A5** if the printer has it; otherwise A4 with *2 pages per sheet*.
- Margins: **none** (the sheet brings its own 8–9.5 mm margins). Tick
  **Background graphics** or the violet bars vanish.
- Paper: 120–160 g/m² is enough. It reads in black and white: the two QR codes
  keep their contrast; keep them at **≥ 18 mm** wide if you scale the page.
- The generated PDF lands wherever you save it. If you save it under `docs/`,
  note `docs/**/*.pdf` is gitignored (identity-document rule) — the HTML files
  are the source; PDFs are print output, not repo content.
- **Regenerate the QRs** (if a link changes — keep them pointed at the store
  listing and the downloads page, never at a tracking URL):

  ```bash
  qrencode -t svg -l M -m 2 -o docs/flyers/qr-appstore.svg 'https://apps.apple.com/app/visualtalk/id6821962299'
  qrencode -t svg -l M -m 2 -o docs/flyers/qr-downloads.svg 'https://visualtalk.app/downloads/'
  ```

  Test each QR with a phone camera before printing 50 copies.

### 4.3 Where, and how to hand one over

Ten to twenty sheets, not a postering campaign. Put them where the audience
already stands, and **ask first**:

- co-working spaces and business incubators (notice board, welcome desk);
- local CCI / CMA events, fablabs, tech meetups;
- association halls, training centres, the waiting room of a friendly firm;
- the back of the field-trial memo you leave with an IT contact.

The 15-second hand-over (then stop talking):

> « Bonjour — c'est une application de visio qui tourne sur votre propre
> serveur de réunion, pas chez nous. Il y a un QR vers l'App Store ; si vous
> voulez, je viens 45 minutes l'essayer avec vous. »
>
> "Hi — it's a video-meeting app that runs on your own meeting server, not
> ours. The QR goes to the App Store; if you like, I'll come and try it with
> you for 45 minutes."

Fill the **« Votre contact » / « Your contact »** line by hand. Do not print a
personal mobile number unless you accept it being public.

## 5. Two-week calendar

| Day | What |
| --- | --- |
| 1 | Pick 20 names; create `outreach-log.csv`; print 20 flyers (10 FR / 10 EN) |
| 2–4 | Send Email A to 5–8 people a day, one by one |
| 5–7 | Send Email C to non-responders; place flyers at 2–3 agreed spots |
| 8–11 | Book trials; send Email B + the IT memo to whoever asks |
| 12 | Send Email D to everyone still silent; stop there |
| after each trial | Run `docs/field-trial-runbook.md` §8, capture §13 evidence, and ask the one question: *"explain in one sentence what this app is"* |

## 6. What this campaign does not do

- No paid advertising, no boosted posts, no bought lists, no mass BCC.
- No claim of Pro features, of encrypted calls, or of an Android public release.
- No asking anyone for a store rating or review.
- No recipient list, phone number or email address committed to this repository
  (`outreach-log.csv` is gitignored — see `.gitignore` next to `tester-list.csv`).

## 7. Baseline before any campaign (App Store Connect, iOS)

Owner's KPI screenshots, 2026-12-28; 28-day windows ending 2026-12-26 /
2026-12-27 (started 2026-11-27 / 2026-11-28):

| ASC KPI | 28-day average | Latest day | Note |
| --- | --- | --- | --- |
| Store listing visitors | 0.5 / day | 0 (Dec 26) | ~14 people saw the listing in a month; two spikes of 2–3 |
| Store listing acquisitions | 0.21 / day | 0 (Dec 26) | ~6 first downloads in a month |
| User acquisitions | 0.25 / day | 0 (Dec 27) | first-time users |
| Total installs | — | 7 (Dec 27) | step 2 → 5 → 7 around 24–26 Dec |
| Active devices | 3.54 | 6 (Dec 27) | devices with the app installed in the last 30 days |

Reading it:

- **Discovery is the bottleneck, not conversion.** At 0.5 listing visitors a
  day the App Store is not a channel; daily rates under ~10 are noise.
- **Do not read these ratios as a conversion rate** — n is under 20. The 0.21
  acquisitions over 0.5 visitors is not a "42 % conversion" to celebrate or
  optimise.
- **The install step (2 → 7) on 24–26 Dec** coincides with 3.4.3 / 3.4.4 and
  the QR-invite release. Find out who the six active devices are before
  reading anything into it (they are probably you, testers and family).
- **Android has no public listing; desktop downloads are not in ASC** (GitHub
  release counters only). There is no telemetry by design, so these panels are
  the only funnel you have.
- **What a campaign moves:** `store listing visitors` first (the flyer's App
  Store QR and the site's download page), then **confirmed trials** (§1).
  Re-read this table after each wave and log the change here.

### Play Console — closed testing (same date)

Play Console overview, personal account, "Last 28 days" as of 2026-12-28:

| Play Console KPI | Value | Reading |
| --- | --- | --- |
| Production apps | **0** | no public Play listing yet — production access is still in review |
| Device acquisitions | **8** | installs on closed-test devices only |
| Device first opens | **6** | 6 of the 8 devices ever opened the app |
| Monthly active devices | **6** | the entire active Android base |
| Last updated | Dec 28, 2026 | the 3.4.4 alpha upload (`docs/release-notes-3.4.4.md`) |

Reading it:

- **It mirrors iOS** (7 installs / 6 active devices): ~6–8 devices in total, and
  they are the closed-test circle — roster target 20, gate minimum 12. This is
  not a user base.
- **8 acquisitions vs 6 first opens** = two installs that never opened the
  app; **6 monthly active** = everyone active is in the tester circle.
- **Nothing here is discovery by definition**: a closed-test track is not
  publicly listed. Play's listing-visitor numbers only start once production
  is approved.
- **The 3.4.4 upload on Dec 28 is the right kind of evidence** for the
  production-access review (an update after feedback) — keep the testers
  opening the app while the application is in review.

**What the December export shows** (owner's files in
`~/Documents/Visualtalk Google Statistics/`, decoded 2026-12-29; the two
`stats_*` CSVs are UTF-16LE and only cover Dec 1–23/25):

- `store_performance…202612_country.csv` — traffic on 6 days only
  (Dec 7, 8, 10, 21, 22, 23), **every row attributed to country "Other"**:
  **12 store-listing visitors → 5 acquisitions** (41.7 % conversion).
  Both bursts follow the owner's own actions: Dec 7–10 (first testers /
  opt-ins), Dec 21–23 (roster push + 3.4.1 / 3.4.2).
- `stats_installs…overview.csv` — **8 install events** (Dec 10: 1, Dec 21: 3,
  Dec 22: 1, Dec 23: 2, Dec 24: 1), **2 uninstall events** (Dec 22),
  **6 update events**; installed base steps 3 → 8 on Dec 21–24 and ends at 6.
- `All countries _ regions, Algeria, France.csv` — the Dec 21–24 growth is
  **Algeria** (0 → 4 devices); **France** was flat at 3–4 devices all month.
  `Change analysis.csv` agrees: Algeria 4, France 2.
- `DAU_MAU_OVERALL…csv` — DAU/MAU 25–75 % on the 5 days with data, against a
  peers' median around 10–12 %. n = 4–7 devices: it only says testers open
  the app.
- Overview screenshot (Dec 1–28): **27 device impressions → 8 acquisitions →
  6 first opens → 6 MAU**; store-listing conversion **65 %**; 7-day device
  retention "data unavailable" (too few devices).

Reading: **no organic discovery on Play either** — a closed test is not
publicly listed, every visitor is a tester-triggered visit, and all listing
country rows read "Other". The only country movement is the tester circle
(Algeria); France is flat.

**Richer per-day CSVs (the `store_performance` export).** Play Console →
*Download reports → Statistics* gives a Cloud Storage URI:
`gs://pubsite_prod_5310598462953637307/stats/store_performance/`. The bucket is
readable only by the Play account; the URI itself is an identifier, not a
secret. No `gcloud`/`gsutil` was installed on the Mac on 2026-12-29, so these
files have not been pulled yet:

```bash
brew install --cask google-cloud-sdk
gcloud auth login                       # the Google account that owns Play Console
gcloud storage ls -r gs://pubsite_prod_5310598462953637307/stats/store_performance/ | tail -20
mkdir -p /tmp/play-stats
gcloud storage cp -r gs://pubsite_prod_5310598462953637307/stats/store_performance/ /tmp/play-stats/
head -1 /tmp/play-stats/*/*.csv | head -20     # column names first
```

If `ls` answers 403/404, the bucket wants a service account: Play Console →
*Users and permissions* → invite the service-account email with *View app
information and download bulk reports (read-only)*, create a JSON key in a
Google Cloud project, then
`gcloud auth activate-service-account --key-file=<key.json>`.
`/tmp/play-stats/` is fine — do not commit the CSVs (usage data, no need in a
public repo).




