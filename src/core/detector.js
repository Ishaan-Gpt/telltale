// Telltale's two stages.
// 1. Wide net: is this failure mode reported disproportionately often for this vehicle line?
//    The Evans criteria from drug-safety signal detection: n >= 3, PRR >= 2, chi-square (Yates) >= 4.
// 2. Strict verifier: only a cluster with real, distinct, dangerous, quotable reports becomes a signal.
//    Every decision, pass or refuse, carries its evidence and reasons.
import { MODES, MODE_BY_KEY, quoteIsVerbatim } from './modes.js';
import { iso } from './normalize.js';

export const RULES = {
  minN: 3, // distinct reports describing the mode
  minPrr: 2, // proportional reporting ratio vs every other vehicle line
  minChi2: 4, // Yates-corrected chi-square
  minDistinctIncidents: 2, // not one event reported several times
  minQuotes: 3, // verbatim sentences we can show
  windowDays: 730, // also test the last 24 months alone, so a new surge is not diluted by years of quiet
};

/** Proportional reporting ratio: (a / (a+b)) / (c / (c+d)). */
export function prr(a, b, c, d) {
  if (a + b === 0 || c + d === 0) return 0;
  const p1 = a / (a + b);
  const p2 = c / (c + d);
  if (p2 === 0) return a > 0 ? Infinity : 0;
  return p1 / p2;
}

/** Yates-corrected chi-square for the 2x2 table [[a,b],[c,d]]. */
export function chi2Yates(a, b, c, d) {
  const n = a + b + c + d;
  const den = (a + b) * (c + d) * (a + c) * (b + d);
  if (!den) return 0;
  const x = Math.max(0, Math.abs(a * d - b * c) - n / 2);
  return (n * x * x) / den;
}

/** Collapse repeat filings of the same event: same VIN prefix and incident date, or the same opening words. */
export function distinctReports(list) {
  const seen = new Set();
  const out = [];
  for (const c of list) {
    const k1 = c.vin && c.incident ? `v:${c.vin}|${c.incident}` : null;
    const k2 = `t:${c.summary.replace(/\W+/g, ' ').trim().toLowerCase().slice(0, 140)}`;
    if ((k1 && seen.has(k1)) || seen.has(k2)) continue;
    if (k1) seen.add(k1);
    seen.add(k2);
    out.push(c);
  }
  return out;
}

/** Mode counts for a set of complaints: { total, byMode: {mode: n} } (each complaint counted once per mode). */
export function modeCounts(list) {
  const byMode = {};
  for (const c of list) for (const t of c.modes) byMode[t.mode] = (byMode[t.mode] || 0) + 1;
  return { total: list.length, byMode };
}

const severityOf = (list) => ({
  crash: list.filter((c) => c.crash).length,
  fire: list.filter((c) => c.fire).length,
  injuries: list.reduce((s, c) => s + c.injuries, 0),
  deaths: list.reduce((s, c) => s + c.deaths, 0),
});

function dominantComponent(list) {
  const n = {};
  for (const c of list) for (const k of c.components) n[k] = (n[k] || 0) + 1;
  const top = Object.entries(n).sort((x, y) => y[1] - x[1])[0];
  return top ? { name: top[0], share: top[1] / list.length } : { name: 'UNKNOWN', share: 0 };
}

/** The recall already covering this mode on this line, if any, issued on or before asOf. */
export function coveringRecall(mode, recalls, asOf) {
  return (recalls || [])
    .filter((r) => r.date != null && r.date <= asOf && (r.modes || []).includes(mode))
    .sort((a, b) => a.date - b.date)[0] || null;
}

/**
 * Evaluate one failure mode on one vehicle line as of a date.
 * @param {object} p
 * @param {string} p.mode
 * @param {any[]} p.lineComplaints   distinct complaints for the line, filed <= asOf
 * @param {{total:number, byMode:Record<string,number>}} p.background  every OTHER line, filed <= asOf
 * @param {any[]} [p.recalls]
 * @param {number} p.asOf
 */
export function evaluateCluster({ mode, lineComplaints, background, recalls, asOf }) {
  const m = MODE_BY_KEY[mode];
  const members = lineComplaints.filter((c) => c.modes.some((t) => t.mode === mode));
  const a = members.length;
  const b = lineComplaints.length - a;
  const c = background.byMode[mode] || 0;
  const d = Math.max(0, background.total - c);
  const stats = { n: a, lineTotal: lineComplaints.length, prr: prr(a, b, c, d), chi2: chi2Yates(a, b, c, d), bgRate: c / Math.max(1, c + d) };
  const reasons = [];

  // Stage 1: wide net
  if (a < RULES.minN) reasons.push(`only ${a} report${a === 1 ? '' : 's'} (needs ${RULES.minN})`);
  if (stats.prr < RULES.minPrr) reasons.push(`not unusual for this line: PRR ${fmt(stats.prr)} (needs ${RULES.minPrr})`);
  if (stats.chi2 < RULES.minChi2) reasons.push(`could be chance: chi-square ${fmt(stats.chi2)} (needs ${RULES.minChi2})`);
  const wideNet = reasons.length === 0;

  // Stage 2: strict verifier (only meaningful once the wide net has caught something)
  const incidents = new Set(members.map((x) => x.incident ?? x.filed));
  const severity = severityOf(members);
  const quotes = members
    .slice()
    .sort((x, y) => sev(y) - sev(x) || x.filed - y.filed)
    .map((x) => ({ odi: x.odi, filed: iso(x.filed), quote: x.modes.find((t) => t.mode === mode).quote, crash: x.crash, fire: x.fire, injuries: x.injuries, deaths: x.deaths }))
    .filter((q) => quoteIsVerbatim(q.quote, members.find((x) => x.odi === q.odi).summary));
  const dangerous = m.safety || severity.crash + severity.fire + severity.injuries + severity.deaths > 0;
  if (wideNet) {
    if (incidents.size < RULES.minDistinctIncidents) reasons.push(`one event reported ${a} times (${incidents.size} distinct incident date)`);
    if (quotes.length < RULES.minQuotes) reasons.push(`only ${quotes.length} verbatim quote${quotes.length === 1 ? '' : 's'} (needs ${RULES.minQuotes})`);
    if (!dangerous) reasons.push(`no safety consequence: "${m.label}" with no crash, fire, injury or death reported`);
  }
  const verified = wideNet && reasons.length === 0;
  const known = verified ? coveringRecall(mode, recalls, asOf) : null;
  const comp = dominantComponent(members);
  const firstEvidenceAt = members.length ? Math.min(...members.map((x) => x.filed)) : null;

  return {
    mode,
    label: m.label,
    stage: verified ? (known ? 'known' : 'signal') : wideNet ? 'refused' : 'below',
    reasons,
    stats,
    severity,
    distinctIncidents: incidents.size,
    component: comp.name,
    componentShare: comp.share,
    firstEvidenceAt: iso(firstEvidenceAt),
    quotes: quotes.slice(0, 8),
    knownRecall: known ? { campaign: known.campaign, date: iso(known.date), component: known.component } : null,
    evidenceLine: evidenceLine({ stats, severity, quotes, m }),
  };
}

function sev(x) {
  return x.deaths * 1000 + x.injuries * 100 + (x.fire ? 10 : 0) + (x.crash ? 5 : 0);
}

const fmt = (v) => (v === Infinity ? '∞' : (Math.round(v * 10) / 10).toString());

export function evidenceLine({ stats, severity, quotes, m }) {
  const parts = [`PRR ${fmt(stats.prr)} (χ² ${fmt(stats.chi2)})`, `${stats.n} reports of ${m.label.toLowerCase()}`];
  const sevBits = [];
  if (severity.fire) sevBits.push(`${severity.fire} fire${severity.fire > 1 ? 's' : ''}`);
  if (severity.crash) sevBits.push(`${severity.crash} crash${severity.crash > 1 ? 'es' : ''}`);
  if (severity.injuries) sevBits.push(`${severity.injuries} injur${severity.injuries > 1 ? 'ies' : 'y'}`);
  if (severity.deaths) sevBits.push(`${severity.deaths} death${severity.deaths > 1 ? 's' : ''}`);
  if (sevBits.length) parts.push(sevBits.join(', '));
  if (quotes[0]) parts.push(`"${quotes[0].quote.slice(0, 90)}${quotes[0].quote.length > 90 ? '...' : ''}"`);
  return parts.join(' · ');
}

/**
 * Evaluate every failure mode for one vehicle line as of a date.
 * @returns {{ signals: any[], known: any[], refused: any[], below: number }}
 */
export function evaluateLine({ complaints, recalls, asOf, background, backgroundWindow }) {
  const lineComplaints = distinctReports(complaints.filter((c) => c.filed != null && c.filed <= asOf));
  const recent = lineComplaints.filter((c) => c.filed > asOf - RULES.windowDays * 86400000);
  const out = { signals: [], known: [], refused: [], below: 0 };
  for (const m of MODES) {
    const r = evaluateBoth({ mode: m.key, lineComplaints, recent, background, backgroundWindow: backgroundWindow || background, recalls, asOf });
    if (r.stage === 'signal') out.signals.push(r);
    else if (r.stage === 'known') out.known.push(r);
    else if (r.stage === 'refused') out.refused.push(r);
    else out.below++;
  }
  return out;
}

/** All-time first; if that does not light, the last 24 months alone. The stronger stage wins. */
export function evaluateBoth({ mode, lineComplaints, recent, background, backgroundWindow, recalls, asOf }) {
  const rank = { signal: 3, known: 3, refused: 2, below: 1 };
  const all = evaluateCluster({ mode, lineComplaints, background, recalls, asOf });
  if (all.stage === 'signal' || all.stage === 'known') return { ...all, window: 'all time' };
  const win = evaluateCluster({ mode, lineComplaints: recent, background: backgroundWindow, recalls, asOf });
  return rank[win.stage] > rank[all.stage] ? { ...win, window: 'last 24 months' } : { ...all, window: 'all time' };
}

/** Month ends (UTC) from the first complaint up to `until`. */
export function monthEnds(from, until) {
  const out = [];
  const d = new Date(from);
  let y = d.getUTCFullYear();
  let mo = d.getUTCMonth();
  for (;;) {
    const end = Date.UTC(y, mo + 1, 1) - 1;
    if (end > until) break;
    out.push(end);
    mo++;
    if (mo === 12) { mo = 0; y++; }
  }
  out.push(until);
  return out;
}
