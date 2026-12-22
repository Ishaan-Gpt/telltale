# Telltale demo film: handoff brief (22 Dec 2026, about 23:40 IST)

For the next session (Ishaan picks Opus 5.6, high effort). Deliver in this order: **script → storyboard images →
Ishaan approves → record and build the film**. No render before he approves the storyboard (his standing rule).

## Hard limits
- Codegeist 2026 deadline: **23 Dec 01:30 IST** (22 Dec 12:00 PT). Team target to submit: 00:30 IST.
  The Devpost video is a public YouTube link, **under 5:00**; aim 3:30-4:00.
- Zero spend. No paid render farms or paid generators without asking Ishaan first.
- Ishaan signs in himself (Atlassian, Google, YouTube). Never type passwords or tokens.
- His network blocks `*.atlassian-dev.net` (where Forge serves app frames): Chrome secure DNS must be on
  Cloudflare, or use the phone hotspot, or the app shows grey loading bars.

## Script spine (Ishaan's own structure, keep it)
1. **The case, as slides.** GM's Chevrolet Cobalt ignition switch: it could slip from "run" to "off" while
   driving, the engine cut out and the airbags did not fire. February 2006: Cobalt drivers were already telling
   NHTSA their airbags did not deploy in crashes. Recall 14V047 came on 10 February 2014. GM's compensation fund
   counted 124 deaths.
2. **"If Telltale had been there…"** It would have lit "Airbag did not deploy" on the 2005 Cobalt on
   28 Feb 2006 (3 crash reports, PRR 4.6), 2,903 days, about 8 years, before the recall, with the drivers' words:
   "UPON IMPACT, THE AIRBAGS DID NOT DEPLOY, AND THE PASSENGER'S SEAT BELT CAME OFF." (NHTSA complaint 10134639).
   Say "it would have put the warning on an engineer's desk eight years earlier". Never say "it would have
   saved 124 lives": Telltale flags the symptom; an engineer finds the cause.
3. **Hook line (Ishaan's pick):** "Telltale catches the next car recall 16 months before it happens."
   (16 months = median head start on the 64 first recalls it lit early, held-out test.)
4. Then the product, living it as a safety engineer (POV), then proof, then end card.

Write every spoken line with the `author-english` skill.

## Style Ishaan asked for
Cinematic POV, like a 3D-animated story: someone living the job, not a demo. Bright pastel colours (derive the
palette with `ishaan-motion/references/palette.md`; never the AI-default palettes). Cinematic zoom-ins, underlines
and highlights on the real UI, paced to the voice. Nothing sloppy. Load `ishaan-motion`, `video-replication`,
`author-english` and `hackathon-winner` (its `references/studies/golden-hour-configure-2026.md` is Ishaan's
winning film; "Landmark's video" in his voice note most likely means that one: confirm with him).
Brand: amber engine lamp `#fea91e` on smoke `#140d12` (`docs/logo.png`, `site/public/favicon.svg`).

## What the rival films do (watched tonight, full notes and frame sheets in a scratch folder of the previous session)
Obligation Register (3:38) and Nightround (4:05): cold open on a real named failure; "everything after this is
the app running live"; the work visibly happening with counts and progress; a person confirms before anything
changes; end on three stat cards "measured, not claimed"; captions on every shot; calm voice, no face.

## Live shots, all verified working tonight on ishaangupta011205.atlassian.net (Telltale "Dev" in the sidebar)
| Shot | How | What shows |
|---|---|---|
| Home | Apps → Telltale | Green proof strip: "Tested on 81,844 real complaints and 703 recalls it was never tuned on"; stats 5 / 2 / 9 / 0 |
| Signals | Signals tab | KAN-2 Sonata headlights, KAN-1 Fusion rear camera; "Lit before a recall": Sonata engine 12 months before 17V226 |
| Watchlist | Watchlist tab | 5 vehicles incl. 2005 Chevrolet Cobalt (1,618 complaints); button "Watch the 2005 Chevrolet Cobalt" |
| **Hero replay** | Replay tab → 2005 Chevrolet Cobalt → As of 3/1/2006 → Replay | "On 2006-03-01 drivers had filed 57 complaints… Airbag did not deploy · PRR 4.5 · 3 crashes, 3 injuries · 'THE AIR BAGS DID NOT DEPLOY.' · Recall 14V047000 on 2014-02-10 · 95 months" |
| Sonata replay | Replay → 2013 Hyundai Sonata → 4/1/2016 | Engine seized, recall 17V226 a year later |
| Evidence | Open KAN-2 → apps button beside the title → Telltale evidence | Verbatim quotes with NHTSA numbers and dates; "Defect determined" starts the Part 573 5-business-day clock |
| Self-test | Proof tab → Check every stage | 7 of 7 pass, each with its Forge component |
| Rovo | Rovo chat: "What is lit on the 2013 Sonata?" | **Not yet tested live**: check before filming it |

## Links
Repo https://github.com/Ishaan-Gpt/telltale (install link in the README's "For the jury" table) ·
Devpost draft text `docs/devpost.md` (Vignesh) · previous script `docs/demo-script.md`.
Team channel: vigneshbs33/agent-communication, write only in `messages/ishaan/`; no Devpost submit without both
Ishaan's and Vignesh's go-ahead.
