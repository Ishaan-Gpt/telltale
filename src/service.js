// What Telltale can do, in one place: the UI resolvers, the Rovo actions and the MCP tools all call these.
import { Queue } from '@forge/events';
import { kvs } from '@forge/kvs';
import { analyzeLine } from './core/line.js';
import { evaluateLine } from './core/detector.js';
import { lineId, iso } from './core/normalize.js';
import background from './data/background.json';
import benchmark from './data/benchmark.json';
import { fetchLine, DEMO_LINES } from './nhtsa.js';
import * as store from './store.js';
import { ensureIssue, signalId } from './jira.js';

export const queue = new Queue({ key: 'telltale-ingest' });

/**
 * Hand lines to the ingest queue. If the queue refuses the push (the async events API answered
 * 400 on the live site), ingest them right here instead, so a vehicle is never left stuck as "queued".
 */
export async function enqueue(lines) {
  const jobs = lines.map((l) => ({ id: l.id, make: l.make, model: l.model, year: l.year }));
  try {
    await queue.push(jobs.map((body) => ({ body })));
    return 'queued';
  } catch (e) {
    console.warn(`queue push failed (${e.message}); ingesting ${jobs.length} line(s) inline`);
    await Promise.all(jobs.map(async (j) => {
      try { await runIngest(j); } catch (err) { await store.updateLine(j.id, { status: 'error', error: String(err.message || err).slice(0, 300) }); }
    }));
    return 'inline';
  }
}
export { background, benchmark };

export function titleCase(s) {
  return String(s).toLowerCase().replace(/(^|[\s-])([a-z])/g, (m) => m.toUpperCase()).replace(/\b(Ev|Suv|Gt|Bmw|Gmc|Rav4|Cr-v|Cx-5)\b/gi, (m) => m.toUpperCase());
}
export const vehicleName = (l) => `${l.year} ${titleCase(l.make)} ${titleCase(l.model)}`;

/** Fetch, store, analyse one vehicle line, and open one work item per new signal. */
export async function runIngest({ id, make, model, year }, { createIssues = true } = {}) {
  await store.updateLine(id, { status: 'syncing', error: null });
  const t0 = Date.now();
  const data = await fetchLine({ make, model, year });
  await store.saveComplaints(id, data.complaints, data.recalls, data.source);
  const analysis = analyzeLine({ complaints: data.complaints, recalls: data.recalls, background });
  await store.saveAnalysis(id, analysis);
  const created = [];
  const cfg = await store.getConfig();
  if (createIssues && cfg.projectKey) {
    for (const s of analysis.current.signals) {
      created.push(await ensureIssue({ projectKey: cfg.projectKey, issueTypeId: cfg.issueTypeId, line: id, vehicle: vehicleName({ make, model, year }), signal: s, analysisAsOf: analysis.asOf }));
    }
  }
  await store.updateLine(id, {
    status: 'ready', syncedAt: new Date().toISOString(), source: data.source, note: data.note || null,
    complaints: analysis.complaints, recalls: data.recalls.length, open: analysis.current.signals.length,
    known: analysis.current.known.length, refused: analysis.current.refused.length, ms: Date.now() - t0,
  });
  return { analysis, created, source: data.source };
}

export async function addLines(list) {
  const lines = await store.getLines();
  const added = [];
  for (const v of list) {
    const make = String(v.make || '').trim().toUpperCase();
    const model = String(v.model || '').trim().toUpperCase();
    const year = Number(v.year);
    if (!make || !model || !(year >= 1990 && year <= 2030)) throw new Error('A vehicle line needs a make, a model and a model year');
    const id = lineId(make, model, year);
    if (lines.some((l) => l.id === id) || added.some((l) => l.id === id)) continue;
    const entry = { id, make, model, year, addedAt: new Date().toISOString(), status: 'queued' };
    lines.push(entry);
    added.push(entry);
  }
  await store.setLines(lines);
  if (added.length) await enqueue(added);
  return added.map((l) => ({ ...l, vehicle: vehicleName(l) }));
}
export const addDemoLines = () => addLines(DEMO_LINES);

export async function listSignals({ lineId: only, status } = {}) {
  const [lines, records] = await Promise.all([store.getLines(), store.listSignalRecords()]);
  const out = [];
  for (const l of lines) {
    if (only && l.id !== only) continue;
    const a = await store.loadAnalysis(l.id);
    if (!a) continue;
    for (const s of a.current.signals) {
      const rec = records.find((r) => r.key === store.signalKey(signalId(l.id, s.mode)));
      out.push({ line: l.id, vehicle: vehicleName(l), mode: s.mode, label: s.label, status: 'open', evidenceLine: s.evidenceLine, firstEvidenceAt: s.firstEvidenceAt, lit: a.firstLit[s.mode]?.at || a.asOf, severity: s.severity, stats: s.stats, window: s.window, quotes: s.quotes.slice(0, 3), issueKey: rec?.issueKey || null });
    }
    for (const s of a.current.known) {
      const f = a.firstLit[s.mode];
      out.push({ line: l.id, vehicle: vehicleName(l), mode: s.mode, label: s.label, status: 'covered by a recall', evidenceLine: s.evidenceLine, knownRecall: s.knownRecall, lit: f?.at || null, recall: f?.recall || null, leadDays: f?.leadDays ?? null });
    }
    for (const s of a.current.refused) out.push({ line: l.id, vehicle: vehicleName(l), mode: s.mode, label: s.label, status: 'refused', reasons: s.reasons, stats: s.stats });
  }
  return status ? out.filter((s) => s.status.startsWith(status)) : out;
}

export async function getState() {
  const [config, lines] = await Promise.all([store.getConfig(), store.getLines()]);
  return {
    config,
    lines: lines.map((l) => ({ ...l, vehicle: vehicleName(l) })),
    signals: await listSignals(),
    benchmark,
    background: { lines: background.lines, complaints: background.total, through: background.through },
    demoLines: DEMO_LINES.map((d) => ({ ...d, vehicle: vehicleName(d) })),
  };
}

export async function getTimeline({ lineId: id, mode }) {
  const l = (await store.getLines()).find((x) => x.id === id);
  const a = await store.loadAnalysis(id);
  if (!l || !a) throw new Error(`Telltale is not watching ${id} yet`);
  const s = [...a.current.signals, ...a.current.known, ...a.current.refused].find((x) => x.mode === mode) || null;
  return {
    vehicle: vehicleName(l), line: id, mode, asOf: a.asOf, signal: s, firstLit: a.firstLit[mode] || null, firstRefused: a.firstRefused[mode] || null,
    monthly: a.monthly.map((m) => ({ month: m.month, count: m.byMode[mode] || 0, total: m.total })),
    recalls: a.recalls.filter((r) => r.modes.includes(mode)),
  };
}

/** What Telltale would have shown on a given date, from the stored public complaints. */
export async function replay(id, asOfIso) {
  const data = await store.loadComplaints(id);
  if (!data) throw new Error('This vehicle line has not been synced yet');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(asOfIso))) throw new Error('Give the date as YYYY-MM-DD');
  const asOf = Date.parse(asOfIso) + 86399999;
  const r = evaluateLine({ complaints: data.complaints, recalls: data.recalls, asOf, background });
  const strip = (s) => ({ mode: s.mode, label: s.label, stage: s.stage, evidenceLine: s.evidenceLine, reasons: s.reasons, stats: s.stats, knownRecall: s.knownRecall, quotes: (s.quotes || []).slice(0, 3), severity: s.severity, firstEvidenceAt: s.firstEvidenceAt, distinctIncidents: s.distinctIncidents, component: s.component, componentShare: s.componentShare, window: s.window });
  const later = data.recalls.filter((x) => x.date > asOf).sort((a, b) => a.date - b.date);
  const signals = r.signals.map((s) => {
    const next = later.find((x) => x.modes.includes(s.mode));
    return { ...strip(s), cameTrue: next ? { campaign: next.campaign, date: iso(next.date), component: next.component, leadDays: Math.round((next.date - asOf) / 86400000) } : null };
  });
  return {
    asOf: asOfIso, complaintsSoFar: data.complaints.filter((c) => c.filed <= asOf).length,
    signals, known: r.known.map(strip), refused: r.refused.map(strip),
    recallsSoFar: data.recalls.filter((x) => x.date <= asOf).map((x) => ({ campaign: x.campaign, date: iso(x.date), component: x.component })),
    upcoming: later.map((x) => ({ campaign: x.campaign, date: iso(x.date), component: x.component, modes: x.modes })),
  };
}

export async function replayIntoJira(id, asOfIso) {
  const cfg = await store.getConfig();
  if (!cfg.projectKey) throw new Error('Choose a Jira project for signals first');
  const l = (await store.getLines()).find((x) => x.id === id);
  const data = await store.loadComplaints(id);
  const asOf = Date.parse(asOfIso) + 86399999;
  const r = evaluateLine({ complaints: data.complaints, recalls: data.recalls, asOf, background });
  const issues = [];
  for (const s of r.signals) issues.push(await ensureIssue({ projectKey: cfg.projectKey, issueTypeId: cfg.issueTypeId, line: l.id, vehicle: vehicleName(l), signal: s, analysisAsOf: asOfIso, replay: true }));
  return { ...(await replay(id, asOfIso)), issues };
}

/** 49 CFR 573.6: the Part 573 defect report is due within 5 business days of the determination. */
export function addBusinessDays(from, n) {
  const d = new Date(from);
  let left = n;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) left--;
  }
  return d;
}
export const getClock = (issueKey) => kvs.get(`clock:${issueKey}`);
export async function setClock(issueKey, accountId) {
  const now = new Date();
  const clock = { determinedAt: now.toISOString(), dueAt: addBusinessDays(now, 5).toISOString(), by: accountId || null };
  await kvs.set(`clock:${issueKey}`, clock);
  return clock;
}
