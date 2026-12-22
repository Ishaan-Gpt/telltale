# Telltale benchmark report

All numbers below come from the committed benchmark runs. Nothing here is estimated.

- Held-out run: `bench/held-out/RESULTS.md` and `bench/held-out/results.json`
- Full run: `bench/RESULTS.md` and `bench/results.json`
- Charts in this folder are drawn by `make_charts.py` from those files and `site/src/data.json`.

## Method

Telltale replays public NHTSA complaints month by month, as if it had been watching each vehicle
line at the time. A signal counts as "came true" when a recall naming the same failure followed on
the same vehicle line within 3 years. Signals newer than 3 years with no recall yet are left out of
precision. The baseline is a simple counter that alarms when 3 complaints name the same component.

Detector rules: at least 3 reports, PRR at least 2 against every other vehicle, chi-squared at
least 4, at least 2 distinct incidents, at least 3 verbatim driver quotes, and a safety consequence.

The held-out set is the 102 vehicle lines that were not used while the rules were tuned. The full
run covers all 129 lines.

## Held-out results

Data: 102 vehicle lines, 81,844 distinct complaints, 703 recalls, through 2026-12-17.

| | Telltale | Simple counter |
|---|---|---|
| Alarms raised (new, not already recalled) | 245 | 1,983 |
| Came true (a matching recall followed) | 48 | 123 |
| No recall followed (false alarms) | 170 | 1,708 |
| Precision (of judged alarms) | 22% | 7% |
| Median lead time before the recall | 10 months | 9 months |
| First recalls lit before the recall | 64 of 137 (47%) | 88 of 137 (64%) |
| Median lead for those | 16 months | 33 months |

The simple counter raises 10.0x as many false alarms as Telltale. The verifier refused 47 clusters
that the wide net caught. Another 109 signals were already covered by an earlier recall when they lit.

![False alarms and precision](benchmark-false-alarms.png)

![Longest held-out head starts](benchmark-head-starts.png)

## Full run

Data: 129 vehicle lines, 107,929 distinct complaints, 1,005 recalls, through 2026-12-17.

| | Telltale | Simple counter |
|---|---|---|
| Alarms raised (new, not already recalled) | 311 | 2,530 |
| Came true | 57 | 172 |
| False alarms | 215 | 2,159 |
| Precision (of judged alarms) | 21% | 7% |
| Median lead time before the recall | 11 months | 10 months |
| First recalls lit before the recall | 76 of 178 (43%) | 116 of 178 (65%) |

## One worked example

The 2013 Hyundai Sonata engine signal lit on 31 Mar 2016 from 9 driver reports. Hyundai recall
17V226 followed on 31 Mar 2017, 365 days later.

![Sonata timeline](sonata-timeline.png)

## Reproduce it

```
npm run fetch            # downloads the sample from api.nhtsa.gov into data/nhtsa (gitignored)
npm run bench            # full run, writes bench/results.json and bench/RESULTS.md
npm run bench:held-out   # held-out run, writes bench/held-out/
npm run bundle           # rebuilds src/data from data/nhtsa and the committed benchmark results
```
