// Telltale benchmark: replay public NHTSA complaints month by month, as if Telltale had been running, and score
// every signal against the recalls that actually followed. Compares against a naive counter ("3 complaints about
// the same component = alarm").
// Usage: node bench/benchmark.mjs [dataDir] [--out bench]
import fs from 'node:fs';
import path from 'node:path';
import { normalizeComplaint, normalizeRecall, lineId, iso, DAY } from '../src/core/normalize.js';
import { MODES, MODE_BY_KEY } from '../src/core/modes.js';
import { RULES, evaluateBoth, distinctReports, prr, chi2Yates, monthEnds } from '../src/core/detector.js';

// The 30 vehicle-years looked at while the rules were tuned (intake sample, 20 Dec 2026). Everything else is held out.
const DEV = new Set(['CHEVROLET|BOLT EV|2019','CHEVROLET|BOLT EV|2020','HYUNDAI|SONATA|2013','KIA|OPTIMA|2013','HYUNDAI|SANTA FE|2013','KIA|SORENTO|2014','FORD|F-150|2018','FORD|EXPLORER|2020','HONDA|CR-V|2017','HONDA|CIVIC|2016','TOYOTA|RAV4|2019','TOYOTA|CAMRY|2018','NISSAN|ROGUE|2017','JEEP|GRAND CHEROKEE|2014','TESLA|MODEL 3|2018','TESLA|MODEL Y|2020','CHEVROLET|SILVERADO 1500|2019','RAM|1500|2019','SUBARU|OUTBACK|2015','HONDA|ACCORD|2018','FORD|ESCAPE|2013','CHEVROLET|EQUINOX|2018','VOLKSWAGEN|JETTA|2019','HYUNDAI|TUCSON|2016','KIA|SOUL|2020','BMW|X5|2019','NISSAN|ALTIMA|2016','FORD|FUSION|2014','TOYOTA|TACOMA|2016','MAZDA|CX-5|2017']);
const SPLIT = process.argv.includes('--held-out') ? 'held' : process.argv.includes('--dev') ? 'dev' : 'all';

const DATA = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'data/nhtsa';
const OUT = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'bench';
const HORIZON = 3 * 365 * DAY; // a signal "came true" if a matching recall followed within 3 years
const t0 = Date.now();

// ---- load
const lines = new Map(); // lineId -> {complaints, recalls}
for (const f of fs.readdirSync(DATA)) {
  if (!/^c_.*\.json$/.test(f)) continue;
  const c = JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')).results || [];
  const rf = path.join(DATA, 'r_' + f.slice(2));
  const r = fs.existsSync(rf) ? JSON.parse(fs.readFileSync(rf, 'utf8')).results || [] : [];
  const p = (c[0]?.products || []).find((x) => x.type === 'Vehicle');
  const id = p ? lineId(p.productMake, p.productModel, p.productYear) : f.slice(2, -5);
  const complaints = distinctReports(c.map((x) => normalizeComplaint(x, id)).filter((x) => x.filed != null)).sort((a, b) => a.filed - b.filed);
  const recalls = r.map((x) => normalizeRecall(x, id)).filter((x) => x.date != null);
  lines.set(id, { complaints, recalls });
}
if (SPLIT !== 'all') for (const id of [...lines.keys()]) if ((SPLIT === 'dev') !== DEV.has(id)) lines.delete(id);
const all = [...lines.values()].flatMap((l) => l.complaints).sort((a, b) => a.filed - b.filed);
const END = Math.max(...all.map((c) => c.filed));
const nRecalls = [...lines.values()].reduce((s, l) => s + l.recalls.length, 0);

// ---- global cumulative mode counts by complaint index (for "every other line, as of t")
const gIdx = all.map((c) => c.filed);
const gCum = []; // gCum[i] = counts for all[0..i-1]
{
  let cur = { total: 0, byMode: {} };
  gCum.push(cur);
  for (const c of all) {
    cur = { total: cur.total + 1, byMode: { ...cur.byMode } };
    for (const t of c.modes) cur.byMode[t.mode] = (cur.byMode[t.mode] || 0) + 1;
    gCum.push(cur);
  }
}
const upperBound = (arr, x) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] <= x) lo = m + 1; else hi = m; } return lo; };
const globalAsOf = (t) => gCum[upperBound(gIdx, t)];
const sub = (X, Y) => ({ total: X.total - Y.total, byMode: Object.fromEntries(MODES.map((m) => [m.key, (X.byMode[m.key] || 0) - (Y.byMode[m.key] || 0)])) });

// ---- replay Telltale
const signals = [], knownAtFire = [], refusedFirst = [];
for (const [id, { complaints, recalls }] of lines) {
  if (!complaints.length) continue;
  const idx = complaints.map((c) => c.filed);
  const lineCum = []; // cumulative mode counts within the line
  { let cur = { total: 0, byMode: {} }; lineCum.push(cur); for (const c of complaints) { cur = { total: cur.total + 1, byMode: { ...cur.byMode } }; for (const t of c.modes) cur.byMode[t.mode] = (cur.byMode[t.mode] || 0) + 1; lineCum.push(cur); } }
  const done = new Set(), refusedSeen = new Set();
  for (const t of monthEnds(complaints[0].filed, END)) {
    const k = upperBound(idx, t);
    const L = lineCum[k];
    const G = globalAsOf(t);
    const kW = upperBound(idx, t - RULES.windowDays * DAY);
    const LW = sub(L, lineCum[kW]);
    const GW = sub(G, globalAsOf(t - RULES.windowDays * DAY));
    const bg = sub(G, L), bgW = sub(GW, LW);
    for (const m of MODES) {
      if (done.has(m.key)) continue;
      const pass = (X, B) => { const a = X.byMode[m.key] || 0, b = X.total - a, c = B.byMode[m.key] || 0, d = B.total - c; return a >= RULES.minN && prr(a, b, c, d) >= RULES.minPrr && chi2Yates(a, b, c, d) >= RULES.minChi2; };
      if (!pass(L, bg) && !pass(LW, bgW)) continue; // quick wide-net check, all time or last 24 months
      const r = evaluateBoth({ mode: m.key, lineComplaints: complaints.slice(0, k), recent: complaints.slice(kW, k), background: bg, backgroundWindow: bgW, recalls, asOf: t });
      if (r.stage === 'signal') { signals.push({ line: id, firedAt: t, ...r }); done.add(m.key); }
      else if (r.stage === 'known') { knownAtFire.push({ line: id, firedAt: t, ...r }); done.add(m.key); }
      else if (r.stage === 'refused' && !refusedSeen.has(m.key)) { refusedSeen.add(m.key); refusedFirst.push({ line: id, at: t, mode: m.key, reasons: r.reasons, stats: r.stats }); }
    }
  }
}

// ---- replay the naive counter: 3 complaints naming the same component
const naive = [];
for (const [id, { complaints, recalls }] of lines) {
  const n = {};
  for (const c of complaints) for (const comp of c.components) {
    n[comp] = (n[comp] || 0) + 1;
    if (n[comp] === 3) {
      const prior = recalls.find((r) => r.top === comp && r.date <= c.filed);
      naive.push({ line: id, component: comp, firedAt: c.filed, known: !!prior });
    }
  }
}

// ---- score
function scoreSignal(s, recalls, match) {
  const after = recalls.filter((r) => r.date > s.firedAt && r.date <= s.firedAt + HORIZON && match(r)).sort((a, b) => a.date - b.date)[0];
  if (after) return { outcome: 'came true', recall: after, leadDays: Math.round((after.date - s.firedAt) / DAY) };
  if (s.firedAt > END - HORIZON) return { outcome: 'too recent' };
  return { outcome: 'no recall' };
}
for (const s of signals) Object.assign(s, scoreSignal(s, lines.get(s.line).recalls, (r) => r.modes.includes(s.mode)));
for (const s of naive) if (!s.known) Object.assign(s, scoreSignal(s, lines.get(s.line).recalls, (r) => r.top === s.component));

// Recall coverage: recalls that had >= 3 matching complaints before them, and whether a signal lit first.
const cover = [];
for (const [id, { complaints, recalls }] of lines) {
  for (const r of recalls) {
    // Only the first recall of a failure counts: re-issues and expansions were already known.
    const modes = r.modes.filter((m) => !recalls.some((q) => q.date < r.date && q.modes.includes(m)));
    if (!modes.length) continue;
    const pre = complaints.filter((c) => c.filed < r.date && c.modes.some((t) => modes.includes(t.mode)));
    if (pre.length < RULES.minN) continue;
    const lit = signals.filter((s) => s.line === id && modes.includes(s.mode) && s.firedAt < r.date).sort((a, b) => a.firedAt - b.firedAt)[0];
    const naiveLit = naive.filter((s) => s.line === id && s.component === r.top && s.firedAt < r.date).sort((a, b) => a.firedAt - b.firedAt)[0];
    cover.push({ line: id, campaign: r.campaign, date: iso(r.date), component: r.component, pre: pre.length, telltale: lit ? Math.round((r.date - lit.firedAt) / DAY) : null, naive: naiveLit ? Math.round((r.date - naiveLit.firedAt) / DAY) : null });
  }
}

const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const judged = (arr) => arr.filter((s) => s.outcome === 'came true' || s.outcome === 'no recall');
const T = { fired: signals.length, judged: judged(signals).length, trueN: signals.filter((s) => s.outcome === 'came true').length, falseN: signals.filter((s) => s.outcome === 'no recall').length, lead: med(signals.filter((s) => s.leadDays != null).map((s) => s.leadDays)) };
const naiveNew = naive.filter((s) => !s.known);
const N = { fired: naiveNew.length, judged: judged(naiveNew).length, trueN: naiveNew.filter((s) => s.outcome === 'came true').length, falseN: naiveNew.filter((s) => s.outcome === 'no recall').length, lead: med(naiveNew.filter((s) => s.leadDays != null).map((s) => s.leadDays)) };
const covT = cover.filter((c) => c.telltale != null), covN = cover.filter((c) => c.naive != null);
const pct = (x, y) => (y ? `${Math.round((100 * x) / y)}%` : 'n/a');
const months = (d) => (d == null ? 'n/a' : `${Math.round(d / 30.4)} months`);

const summary = {
  data: { lines: lines.size, complaints: all.length, recalls: nRecalls, through: iso(END) },
  rules: RULES, horizonYears: 3,
  telltale: { ...T, precision: T.judged ? T.trueN / T.judged : null, knownAlready: knownAtFire.length, refusedClusters: refusedFirst.length },
  naive: { ...N, precision: N.judged ? N.trueN / N.judged : null },
  coverage: { detectableRecalls: cover.length, telltaleLitFirst: covT.length, naiveLitFirst: covN.length, telltaleLeadMedianDays: med(covT.map((c) => c.telltale)), naiveLeadMedianDays: med(covN.map((c) => c.naive)) },
  falseAlarmRatio: T.falseN ? N.falseN / T.falseN : null,
  seconds: (Date.now() - t0) / 1000,
};
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ summary, signals: signals.map(({ quotes, ...s }) => ({ ...s, firedAt: iso(s.firedAt), recall: s.recall ? { campaign: s.recall.campaign, date: iso(s.recall.date), component: s.recall.component } : null, quotes: quotes.slice(0, 3) })), refused: refusedFirst.map((r) => ({ ...r, at: iso(r.at) })), cover }, null, 1));

const md = `# Telltale benchmark${SPLIT === 'all' ? '' : SPLIT === 'dev' ? ' (tuning set)' : ' (held out)'}

Replay of public NHTSA complaints, month by month, as if Telltale had been watching each vehicle line. A signal "came true" when
a recall whose text names the same failure followed on the same vehicle line within ${summary.horizonYears} years. Signals newer than
${summary.horizonYears} years with no recall yet are "too recent" and left out of precision. Baseline: a counter that alarms when 3 complaints
name the same component.

Data: ${summary.data.lines} vehicle lines (model years), ${summary.data.complaints.toLocaleString('en-US')} distinct complaints, ${summary.data.recalls} recalls, through ${summary.data.through}
(\`node bench/fetch_sample.mjs\` reproduces it from api.nhtsa.gov). Rules: n ≥ ${RULES.minN}, PRR ≥ ${RULES.minPrr}, χ² ≥ ${RULES.minChi2}, ≥ ${RULES.minDistinctIncidents} distinct incidents, ≥ ${RULES.minQuotes} verbatim quotes, a safety consequence.

| | Telltale | Naive counter |
|---|---|---|
| Alarms raised (new, not already recalled) | ${T.fired} | ${N.fired} |
| Came true (a matching recall followed) | ${T.trueN} | ${N.trueN} |
| No recall followed (false alarms) | ${T.falseN} | ${N.falseN} |
| Precision (of judged alarms) | ${pct(T.trueN, T.judged)} | ${pct(N.trueN, N.judged)} |
| Median lead time before the recall (alarms that came true) | ${months(T.lead)} | ${months(N.lead)} |
| First recalls of a failure with ≥3 matching complaints before them: lit before the recall | ${covT.length} of ${cover.length} (${pct(covT.length, cover.length)}) | ${covN.length} of ${cover.length} (${pct(covN.length, cover.length)}) |
| Median lead for those (lit → recall) | ${months(summary.coverage.telltaleLeadMedianDays)} | ${months(summary.coverage.naiveLeadMedianDays)} |

False alarms: the naive counter raises **${summary.falseAlarmRatio ? summary.falseAlarmRatio.toFixed(1) : 'n/a'}×** as many as Telltale.
Clusters the verifier refused after the wide net caught them: ${refusedFirst.length}. Already covered by an earlier recall when they lit: ${knownAtFire.length}.

Run time ${summary.seconds.toFixed(1)} s. Details per signal: \`bench/results.json\`.
`;
fs.writeFileSync(path.join(OUT, 'RESULTS.md'), md);
console.log(md);
const best = signals.filter((s) => s.outcome === 'came true').sort((a, b) => b.leadDays - a.leadDays).slice(0, 8);
console.log('Longest leads:');
for (const s of best) console.log(`  ${s.line} · ${s.mode} · lit ${iso(s.firedAt)} · recall ${s.recall.campaign} ${iso(s.recall.date)} · ${s.leadDays} d · ${s.evidenceLine.slice(0, 110)}`);
