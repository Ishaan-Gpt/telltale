# Telltale

**Telltale catches the next car recall 16 months before it happens.**

The warning light for vehicle safety teams, built for Jira. (16 months is the median head start on the first recalls it lit early, held-out test below.)

Telltale reads every public complaint drivers file with NHTSA about the vehicles you watch. When
one failure keeps coming back, and the numbers say it is unusual for that vehicle, it lights up and
opens a Jira work item with the evidence already attached: the drivers' own words, the counts, and
the date it first lit.

Every recall started as a complaint somebody filed. Telltale is built to catch that moment early,
and to stay quiet the rest of the time.

![Telltale landing page](docs/screenshots/landing-hero.png)

Built for Atlassian Codegeist 2026 (Specialized Industries).

## For the jury

| Step | What to do | What you will see |
|---|---|---|
| Install | [Install Telltale on Jira](https://developer.atlassian.com/console/install/74ffb4c4-6f3b-46f5-9303-0bf59cee4e8b?signature=AYABeOa42OFc5%2BfeCdj1gnJ5GE0AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB4P9ZpBLFNcLiLGlapEW0TwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDGUS6GMRfk%2BqHs%2BvzgIBEIA7TDnIX%2FCBqyN4f9k1S5fIy%2FteEn%2Bai1Obmloy1SCawqiIAuG9IVjEDNGVBlrN%2Bs4alquUJW55rhXqAx0AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFbQfcQ9oZuqYZgCIabLVsUAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM7jwP29S1XvuI6fWSAgEQgDuugAXCEmEIRzDCXNwzOZKSkCXWDDSziEd8QUmzNegpP26kCWOIu9jan6m%2FrX6XQihRNqMx1mKEp%2FsvmAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAWGcOpwxP1hR9FM58heQe1EAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwB5ecIiWf7%2BLHDzCoCARCAO7Ay0FRxBsPimhGhW6A1Or%2BZRQjIjxW6yU7x83Qy6KA3wPapNPgr0CXQa5HoDHX2YTv%2FY8XlasZCeVv4AgAAAAAMAAAQAAAAAAAAAAAAAAAAADFNbneTEgBe24dzPZFxdJX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKwrB8D2cGt3tEtVDwuqtgHsSQksp6xDsmMonWUEWP1WwLm%2B%2BotMXM7NMt0iioDQ7gSQLQDmExBwiCbAbL59e%2FjwmQ%3D&product=jira) | Telltale in Jira Apps |
| Self-test | Open Telltale, press **Check every stage** | Each pipeline stage named with its Forge component |
| Replay | Replay 2013 Hyundai Sonata to 1 Apr 2016 | Engine failure lit, recall 17V226 came 365 days later |
| History | Watch 2005 Chevrolet Cobalt, replay to Mar 2006 | "Airbag did not deploy" lit, 8 years before GM's ignition-switch recall |
| Ask Rovo | "What is lit on the 2013 Sonata?" | Evidence with verbatim driver quotes and ODI numbers |
| Evidence | Open a Telltale work item panel | Quotes, timeline, Part 573 clock |
| Proof | Read [docs/devpost.md](docs/devpost.md), [docs/bonus.md](docs/bonus.md) | Benchmark, 315 tests, 0 lost / 0 doubled |

## The case everyone knows: GM's ignition switch

On the 2005-2007 Chevrolet Cobalt, the ignition switch could slip from "run" to "off" while driving: the
engine cut out and the airbags did not fire in the crash. GM's compensation fund counted 124 deaths. The
recall, 14V047, came on 10 February 2014.

We replayed Telltale, unchanged, over the real NHTSA complaints month by month, as if it had been running
then (`node bench/historic.mjs . CHEVROLET COBALT 2005`):

| Vehicle | Telltale lit "Airbag did not deploy" | Recall 14V047 | Head start |
|---|---|---|---|
| 2005 Cobalt | 28 Feb 2006 (3 crash reports, PRR 4.6) | 10 Feb 2014 | 2,903 days, about 8 years |
| 2006 Cobalt | 31 Oct 2006 (PRR 9.2) | 10 Feb 2014 | 2,658 days, about 7 years |
| 2007 Cobalt | 30 Nov 2007 (PRR 12.9) | 10 Feb 2014 | 2,263 days, about 6 years |

The work item would have carried the drivers' words verbatim: "UPON IMPACT, THE AIRBAGS DID NOT DEPLOY, AND
THE PASSENGER'S SEAT BELT CAME OFF." (NHTSA complaint 10134639). Telltale flags the symptom, not the
cause; finding the ignition switch behind it is still an engineer's job. What it changes is that the
warning sits on someone's desk in 2006 instead of in a database.

## The proof

On 31 March 2016, nine drivers had reported a seized or failed engine in the 2013 Hyundai Sonata.
That was enough for Telltale to light. Hyundai's recall 17V226 came 365 days later.

![Lit a year early: the 2013 Sonata engine signal](docs/screenshots/landing-lit.png)

That is one car. The benchmark is the honest version. We replayed public NHTSA complaints month by
month across vehicle lines Telltale was never tuned on, and scored every alarm against the recalls
that actually followed.

Held-out results, 102 vehicle lines, 81,844 distinct complaints, 703 recalls, through 2026-12-17:

| | Telltale | Simple counter |
|---|---|---|
| Alarms raised (new, not already recalled) | 245 | 1,983 |
| Came true (a matching recall followed) | 48 | 123 |
| No recall followed (false alarms) | 170 | 1,708 |
| Precision (of judged alarms) | 22% | 7% |
| Median lead time before the recall | 10 months | 9 months |
| First recalls lit before the recall | 64 of 137 (47%) | 88 of 137 (64%) |
| Median lead for those | 16 months | 33 months |

The simple counter, which alarms at the third complaint about the same part, raises **10.0x as many
false alarms**. That is why nobody trusts a raw complaint count. Telltale trades some coverage for
alarms a safety team can act on.

Full run, all 129 lines and 107,929 complaints: precision 21% vs 7%, 215 false alarms vs 2,159,
again 10.0x fewer. Details, method and charts: [docs/reports/benchmark-report.md](docs/reports/benchmark-report.md),
[bench/held-out/RESULTS.md](bench/held-out/RESULTS.md), [bench/RESULTS.md](bench/RESULTS.md).

![Held-out track record on the landing page](docs/screenshots/landing-record.png)

## How it works

Two stages, both strict about evidence.

1. **Wide net.** For each of 18 failure modes (fire, brakes, steering, airbag, engine failure and
   more), Telltale asks whether this vehicle line reports it disproportionately often compared with
   every other vehicle. It uses the Evans criteria from drug-safety signal detection: at least 3
   reports, proportional reporting ratio at least 2, chi-squared at least 4. It checks all time and
   the last 24 months, so a new surge is not diluted by years of quiet.
2. **Strict verifier.** A cluster only becomes a signal with at least 2 distinct incidents, at
   least 3 verbatim driver quotes, and a safety consequence (crash, fire, injury or a safety
   failure mode). Every decision, pass or refuse, carries its reasons. Refused clusters are shown,
   not hidden.

Signals already covered by an earlier recall are labelled as known, not raised as new alarms.
Telltale never claims a defect exists. It flags a pattern, with receipts, for engineers to judge.

```mermaid
flowchart LR
  A[Drivers file complaints<br/>with NHTSA] --> B[Forge ingest<br/>queue + daily trigger]
  B --> C[Wide net<br/>PRR, chi-squared, n]
  C --> D[Strict verifier<br/>quotes, incidents, safety]
  D -->|lit| E[One Jira work item<br/>per signal, exactly once]
  D -->|refused| F[Shown with reasons]
  E --> G[Issue panel evidence<br/>and Part 573 clock]
  B --> H[KVS storage<br/>watchlist, signals, ledger]
  H --> I[Rovo agent and MCP tools<br/>answer from the same data]
```

Opening the work item is exactly-once. A KVS ledger claims each signal before Jira is called, so a
crash or a retry cannot lose a signal or open it twice. The chaos tests kill the pipeline at four
points and check that 0 are lost and 0 are doubled.

## What you get in Jira

- **Signals page** (`jira:globalPage`): lit signals, already-recalled failures, refused clusters
  with reasons, the watchlist, replay of any past date, and the benchmark with a live self-test.
- **Evidence panel** (`jira:issuePanel`): on each Telltale work item, the signal behind it, the
  verbatim quotes, a month-by-month timeline, and the Part 573 clock. When a human marks the defect
  determined, Telltale comments the 5 business day report deadline (49 CFR 573.6).
- **Daily refresh** (`scheduledTrigger`) and an **async ingest queue** (`consumer`): new complaints
  are fetched and checked without anyone pressing a button. Storage is Forge KVS. The only external
  fetch in the manifest is `api.nhtsa.gov`.
- **Bundled snapshots** for four demo lines (2013 Hyundai Sonata, 2013 Kia Optima, 2019 Chevrolet
  Bolt EV, 2014 Ford Fusion), so the demo still works if the NHTSA API is slow or down.

![The Telltale signals page, as shown on the landing page](docs/screenshots/landing-inside.png)

The screenshot above is the product screen from the landing page in `site/`. Work item keys TT-1 and
TT-2 there are sample values. Everything else on the page, every number, date and quote, comes from
the real detector and benchmark data.

## Rovo agent and MCP tools

The Rovo agent **Telltale** answers from the same stored evidence, and is instructed to quote
drivers word for word with their NHTSA complaint number. Six actions:

| Action | What it does |
|---|---|
| `list-signals` | Lit, covered and refused signals, with evidence and work item |
| `get-signal-timeline` | Evidence, quotes, first lit date, recall, reports per month |
| `replay-as-of` | What Telltale would have flagged on a past date, and what came later |
| `add-vehicle-line` | Watch a new make, model and year |
| `get-benchmark` | The held-out benchmark next to the simple counter |
| `check-every-stage` | Live self-test of every pipeline stage |

Five of those actions (all except `add-vehicle-line`) are also exposed as MCP tools through the
`rovo:mcp` module, so outside AI clients can ask the same questions and get the same evidence.

Try asking: "Which safety signals are lit right now?", "What would Telltale have flagged for the
2013 Hyundai Sonata on 1 April 2016?", "How often is Telltale right?"

## Run it locally, no Jira needed

```
npm test       # 315 tests: chaos + core + service audits, no network
npm run demo   # detector over the bundled snapshots, plus the Sonata replay
```

Rebuild the data bundle and the benchmark from source:

```
npm run fetch          # sample from api.nhtsa.gov into data/nhtsa (gitignored, raw downloads)
npm run bench          # full benchmark run
npm run bench:held-out # held-out benchmark run
npm run bundle         # writes src/data: background, snapshots, benchmark
```

`src/data/` ships with the app: `background.json` (failure-mode counts across the 129-line corpus),
`snapshots/` (compact complaints and recalls for the four demo lines) and `benchmark.json` (the
committed benchmark summaries). It is generated by `scripts/build_bundle.mjs`. Note the anchored
`/data/` rule in `.gitignore`: an unanchored `data/` also matches `src/data`, which is how the
bundle once went missing from the repo.

The landing page lives in `site/` (Vite):

```
cd site
npm install
npm run build
npm run preview
```

## Deploy to Jira (Forge)

Status: registered and deployed to the development environment; install link is on the Devpost
submission. Steps below reproduce the deploy from source.

You need: an Atlassian account, an API token for it
(https://id.atlassian.com/manage-profile/security/api-tokens), and a Jira Cloud site you can install
apps on (a free developer site works).

```
npm install
npm install -g @forge/cli
forge login                 # Atlassian email + API token
forge register              # creates the app and replaces the placeholder id in manifest.yml
forge lint
forge deploy
forge install --site your-site.atlassian.net --product jira
```

Then open Jira, go to Apps, then Telltale, pick the project signals should land in, and add the
four demo vehicles from the Watchlist tab. For local development against the installed app, use
`forge tunnel`.

After deploying, commit the real app id that `forge register` writes into `manifest.yml`, and put
the install link here and on the landing page buttons in `site/index.html` (marked `data-todo`).

## Repo map

| Path | What is in it |
|---|---|
| `manifest.yml` | Forge modules: global page, issue panel, queue, daily trigger, Rovo agent, MCP tools |
| `src/core/` | Detector, failure modes, normalising NHTSA records. Pure, shared with bench and site |
| `src/service.js` | Ingest, signals, replay. One place the UI, Rovo and MCP all call |
| `src/nhtsa.js` | api.nhtsa.gov access with bundled snapshot fallback |
| `src/jira.js`, `src/store.js` | Exactly-once work items, KVS storage and ledger |
| `src/frontend/` | UI Kit pages: signals home and evidence panel |
| `src/data/` | Bundled background counts, demo snapshots, benchmark summaries |
| `bench/` | Benchmark replay, held-out split, committed results |
| `test/` | 315 tests: chaos (exactly-once) + core (detector, modes, data) + service (watchlist, ledger, Rovo, ADF) |
| `site/` | Landing page (Vite), data built from the real detector |
| `docs/` | Screenshots and benchmark report with charts |

## Honest limits

- Precision is 22% held out, not 90%. Most alarms still do not end in a recall within 3 years.
  Telltale is a triage tool, not a verdict.
- The simple counter lights more first recalls (64% vs 47%), because it alarms at almost
  everything. The trade is 10.0x the false alarms.
- Complaint text is messy and self-reported. The verifier and verbatim quotes exist so a human can
  judge fast, not so the machine can decide alone.
- The Part 573 clock counts 5 business days and does not take out US federal holidays.
- Demo video and install link live on the Devpost submission.

## Team and license

Built by Ishaan Gupta, in collaboration with Vignesh B S, for Atlassian Codegeist 2026.

MIT license. See [LICENSE](LICENSE). Vehicle complaint and recall data comes from the public
NHTSA API (api.nhtsa.gov).
