// Analyse one vehicle line: what is lit now, when each failure mode first lit (replay), and the monthly history.
// Pure functions shared by the Forge app, the local demo and the tests.
import { MODES, MODE_BY_KEY } from './modes.js';
import { RULES, evaluateBoth, evaluateLine, distinctReports, prr, chi2Yates, monthEnds } from './detector.js';
import { iso, DAY } from './normalize.js';

/** Keep what the detector and the evidence need; full text only where a quote must be checked. */
export function compact(c) {
  return {
    odi: c.odi, filed: c.filed, incident: c.incident, components: c.components, crash: c.crash, fire: c.fire,
    injuries: c.injuries, deaths: c.deaths, vin: c.vin, modes: c.modes,
    summary: c.modes.length ? c.summary : c.summary.slice(0, 140),
  };
}

const countsOf = (list) => {
  const byMode = {};
  for (const c of list) for (const t of c.modes) byMode[t.mode] = (byMode[t.mode] || 0) + 1;
  return { total: list.length, byMode };
};

/**
 * @param {object} p
 * @param {any[]} p.complaints  normalised (or compact) complaints for ONE line
 * @param {any[]} p.recalls     normalised recalls for the line
 * @param {{total:number, byMode:Record<string,number>}} p.background  other vehicles' mode counts
 * @param {number} [p.asOf]     default: today
 */
export function analyzeLine({ complaints, recalls, background, asOf }) {
  const list = distinctReports(complaints.filter((c) => c.filed != null)).sort((a, b) => a.filed - b.filed);
  const now = asOf ?? Date.now();
  const upto = list.filter((c) => c.filed <= now);
  const current = evaluateLine({ complaints: upto, recalls, asOf: now, background });

  // Replay: walk month ends; record the first month each mode lights (signal or known).
  const firstLit = {};
  const firstRefused = {};
  const monthly = [];
  if (upto.length) {
    const idx = upto.map((c) => c.filed);
    const ub = (x) => { let lo = 0, hi = idx.length; while (lo < hi) { const m = (lo + hi) >> 1; if (idx[m] <= x) lo = m + 1; else hi = m; } return lo; };
    const cum = [{ total: 0, byMode: {} }];
    for (const c of upto) {
      const prev = cum[cum.length - 1];
      const next = { total: prev.total + 1, byMode: { ...prev.byMode } };
      for (const t of c.modes) next.byMode[t.mode] = (next.byMode[t.mode] || 0) + 1;
      cum.push(next);
    }
    const passes = (X, m) => {
      const a = X.byMode[m] || 0, b = X.total - a, c = background.byMode[m] || 0, d = background.total - c;
      return a >= RULES.minN && prr(a, b, c, d) >= RULES.minPrr && chi2Yates(a, b, c, d) >= RULES.minChi2;
    };
    let prevK = 0;
    for (const t of monthEnds(upto[0].filed, now)) {
      const k = ub(t);
      const kW = ub(t - RULES.windowDays * DAY);
      const L = cum[k];
      const LW = { total: L.total - cum[kW].total, byMode: Object.fromEntries(MODES.map((m) => [m.key, (L.byMode[m.key] || 0) - (cum[kW].byMode[m.key] || 0)])) };
      const newThisMonth = countsOf(upto.slice(prevK, k));
      monthly.push({ month: iso(t).slice(0, 7), total: newThisMonth.total, byMode: newThisMonth.byMode });
      prevK = k;
      for (const m of MODES) {
        if (firstLit[m.key]) continue;
        if (!passes(L, m.key) && !passes(LW, m.key)) continue;
        const r = evaluateBoth({ mode: m.key, lineComplaints: upto.slice(0, k), recent: upto.slice(kW, k), background, backgroundWindow: background, recalls, asOf: t });
        if (r.stage === 'signal' || r.stage === 'known') firstLit[m.key] = { at: iso(t), stage: r.stage, evidenceLine: r.evidenceLine, knownRecall: r.knownRecall, window: r.window };
        else if (r.stage === 'refused' && !firstRefused[m.key]) firstRefused[m.key] = { at: iso(t), reasons: r.reasons };
      }
    }
  }

  // For each mode that lit: the first recall about that failure after it lit, and the lead time.
  for (const [mode, f] of Object.entries(firstLit)) {
    const at = Date.parse(f.at);
    const next = recalls.filter((r) => r.date > at && r.modes.includes(mode)).sort((a, b) => a.date - b.date)[0];
    if (next) Object.assign(f, { recall: { campaign: next.campaign, date: iso(next.date), component: next.component }, leadDays: Math.round((next.date - at) / DAY) });
  }

  return {
    asOf: iso(now),
    complaints: upto.length,
    firstComplaint: upto[0] ? iso(upto[0].filed) : null,
    lastComplaint: upto.length ? iso(upto[upto.length - 1].filed) : null,
    current,
    firstLit,
    firstRefused,
    monthly,
    recalls: recalls.map((r) => ({ campaign: r.campaign, date: iso(r.date), component: r.component, modes: r.modes, consequence: r.consequence })).sort((a, b) => (a.date < b.date ? -1 : 1)),
  };
}

export const modeLabel = (k) => MODE_BY_KEY[k]?.label || k;
