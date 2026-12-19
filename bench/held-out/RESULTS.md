# Telltale benchmark (held out)

Replay of public NHTSA complaints, month by month, as if Telltale had been watching each vehicle line. A signal "came true" when
a recall whose text names the same failure followed on the same vehicle line within 3 years. Signals newer than
3 years with no recall yet are "too recent" and left out of precision. Baseline: a counter that alarms when 3 complaints
name the same component.

Data: 102 vehicle lines (model years), 81,844 distinct complaints, 703 recalls, through 2026-12-17
(`node bench/fetch_sample.mjs` reproduces it from api.nhtsa.gov). Rules: n ≥ 3, PRR ≥ 2, χ² ≥ 4, ≥ 2 distinct incidents, ≥ 3 verbatim quotes, a safety consequence.

| | Telltale | Naive counter |
|---|---|---|
| Alarms raised (new, not already recalled) | 245 | 1983 |
| Came true (a matching recall followed) | 48 | 123 |
| No recall followed (false alarms) | 170 | 1708 |
| Precision (of judged alarms) | 22% | 7% |
| Median lead time before the recall (alarms that came true) | 10 months | 9 months |
| First recalls of a failure with ≥3 matching complaints before them: lit before the recall | 64 of 137 (47%) | 88 of 137 (64%) |
| Median lead for those (lit → recall) | 16 months | 33 months |

False alarms: the naive counter raises **10.0×** as many as Telltale.
Clusters the verifier refused after the wide net caught them: 47. Already covered by an earlier recall when they lit: 109.

Run time 18.2 s. Details per signal: `bench/results.json`.
