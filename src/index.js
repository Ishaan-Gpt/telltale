// Telltale Forge backend: resolvers for the UI, the ingest consumer, and the daily refresh.
import Resolver from '@forge/resolver';
import { Queue } from '@forge/events';
import { analyzeLine } from './core/line.js';
import { evaluateLine } from './core/detector.js';
import { lineId, iso } from './core/normalize.js';
import { MODES } from './core/modes.js';
import background from './data/background.json';
import benchmark from './data/benchmark.json';
import { fetchLine, listMakes, listModels, DEMO_LINES } from './nhtsa.js';
import * as store from './store.js';
import { listProjects, pickIssueType, ensureIssue, getIssueLabels, signalId, addComment } from './jira.js';
import { kvs } from '@forge/kvs';

const queue = new Queue({ key: 'telltale-ingest' });
const vehicleName = (l) => `${l.year} ${titleCase(l.make)} ${titleCase(l.model)}`;
function titleCase(s) {
  return String(s).toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\b(Ev|Suv|Gt|Bmw|Gmc|Cx|Rav4|Cr-v)\b/gi, (m) => m.toUpperCase());
}

// ---------- the pipeline (one vehicle line)
export async function runIngest({ id, make, model, year }, { createIssues = true } = {}) {
  await store.updateLine(id, { status: 'syncing', error: null });
  const t0 = Date.now();
  const data = await fetchLine({ make, model, year });
  await store.saveComplaints(id, data.complaints, data.recalls, data.source);
  const analysis = analyzeLine({ complaints: data.complaints, recalls: data.recalls, background });
  await store.saveAnalysis(id, analysis);
  const created = [];
  const cfg = await store.getConfig();
  if (createIssues && cfg.projectKey && analysis.current.signals.length) {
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

// ---------- resolvers for UI Kit pages and Rovo actions
const resolver = new Resolver();

resolver.define('getState', async () => {
  const [cfg, lines, records] = await Promise.all([store.getConfig(), store.getLines(), store.listSignalRecords()]);
  const signals = [];
  for (const l of lines) {
    const a = await store.loadAnalysis(l.id);
    if (!a) continue;
    for (const s of a.current.signals) {
      const rec = records.find((r) => r.key === store.signalKey(signalId(l.id, s.mode)));
      signals.push({ line: l.id, vehicle: vehicleName(l), mode: s.mode, label: s.label, evidenceLine: s.evidenceLine, firstEvidenceAt: s.firstEvidenceAt, severity: s.severity, stats: s.stats, issueKey: rec?.issueKey || null, status: 'open' });
    }
    for (const s of a.current.known) signals.push({ line: l.id, vehicle: vehicleName(l), mode: s.mode, label: s.label, evidenceLine: s.evidenceLine, knownRecall: s.knownRecall, status: 'covered by recall', lit: a.firstLit[s.mode]?.at, leadDays: a.firstLit[s.mode]?.leadDays });
  }
  return { config: cfg, lines: lines.map((l) => ({ ...l, vehicle: vehicleName(l) })), signals, benchmark, background: { lines: background.lines, complaints: background.total, through: background.through }, demoLines: DEMO_LINES.map((d) => ({ ...d, vehicle: vehicleName(d) })) };
});

resolver.define('listProjects', async () => listProjects());

resolver.define('saveConfig', async ({ payload }) => {
  const issueTypeId = await pickIssueType(payload.projectKey);
  const cfg = { ...(await store.getConfig()), projectKey: payload.projectKey, issueTypeId };
  await store.setConfig(cfg);
  return cfg;
});

resolver.define('listMakes', async ({ payload }) => listMakes(payload.year));
resolver.define('listModels', async ({ payload }) => listModels(payload.year, payload.make));

async function addLines(list) {
  const lines = await store.getLines();
  const added = [];
  for (const v of list) {
    const id = lineId(v.make, v.model, v.year);
    if (lines.some((l) => l.id === id)) continue;
    const entry = { id, make: String(v.make).toUpperCase(), model: String(v.model).toUpperCase(), year: +v.year, addedAt: new Date().toISOString(), status: 'queued' };
    lines.push(entry);
    added.push(entry);
  }
  await store.setLines(lines);
  if (added.length) await queue.push(added.map((l) => ({ body: { id: l.id, make: l.make, model: l.model, year: l.year } })));
  return added;
}

resolver.define('addLine', async ({ payload }) => addLines([payload]));
resolver.define('addDemoLines', async () => addLines(DEMO_LINES));

resolver.define('refreshLine', async ({ payload }) => {
  const l = (await store.getLines()).find((x) => x.id === payload.id);
  if (!l) throw new Error('Unknown vehicle line');
  await store.updateLine(l.id, { status: 'queued' });
  await queue.push({ body: { id: l.id, make: l.make, model: l.model, year: l.year } });
  return true;
});

resolver.define('removeLine', async ({ payload }) => {
  await store.setLines((await store.getLines()).filter((l) => l.id !== payload.id));
  await store.deleteLine(payload.id);
  return true;
});

resolver.define('getLine', async ({ payload }) => {
  const l = (await store.getLines()).find((x) => x.id === payload.id);
  const a = await store.loadAnalysis(payload.id);
  return l && a ? { line: { ...l, vehicle: vehicleName(l) }, analysis: a } : null;
});

/** What Telltale would have shown on a given date: replay from the stored public complaints. */
async function replay(id, asOfIso) {
  const data = await store.loadComplaints(id);
  if (!data) throw new Error('This vehicle line has not been synced yet');
  const asOf = Date.parse(asOfIso) + 86399999;
  const r = evaluateLine({ complaints: data.complaints, recalls: data.recalls, asOf, background });
  const recallsSoFar = data.recalls.filter((x) => x.date <= asOf).map((x) => ({ campaign: x.campaign, date: iso(x.date), component: x.component }));
  const upcoming = data.recalls.filter((x) => x.date > asOf).map((x) => ({ campaign: x.campaign, date: iso(x.date), component: x.component, modes: x.modes }));
  return { asOf: asOfIso, complaintsSoFar: data.complaints.filter((c) => c.filed <= asOf).length, ...r, recallsSoFar, upcoming };
}
resolver.define('replay', async ({ payload }) => replay(payload.id, payload.asOf));

resolver.define('replayIntoJira', async ({ payload }) => {
  const cfg = await store.getConfig();
  if (!cfg.projectKey) throw new Error('Choose a Jira project for signals first');
  const l = (await store.getLines()).find((x) => x.id === payload.id);
  const r = await replay(payload.id, payload.asOf);
  const out = [];
  for (const s of r.signals) out.push(await ensureIssue({ projectKey: cfg.projectKey, issueTypeId: cfg.issueTypeId, line: l.id, vehicle: vehicleName(l), signal: s, analysisAsOf: payload.asOf, replay: true }));
  return { ...r, issues: out };
});

/** For the issue panel: the signal behind this work item, with its timeline. */
resolver.define('getSignalForIssue', async ({ context, payload }) => {
  const issueKey = payload?.issueKey || context?.extension?.issue?.key;
  const info = await getIssueLabels(issueKey);
  const lbl = info?.labels?.find((x) => x.startsWith('telltale-') && x !== 'telltale-replay');
  if (!lbl) return null;
  const records = await store.listSignalRecords();
  const rec = records.find((r) => r.issueKey === issueKey);
  if (!rec) return null;
  const l = (await store.getLines()).find((x) => x.id === rec.line);
  const a = await store.loadAnalysis(rec.line);
  if (!l || !a) return null;
  const s = [...a.current.signals, ...a.current.known, ...a.current.refused].find((x) => x.mode === rec.mode) || null;
  const clock = await kvs.get(`clock:${issueKey}`);
  return {
    issueKey, replay: !!rec.replay, vehicle: vehicleName(l), mode: rec.mode, signal: s, firstLit: a.firstLit[rec.mode] || null,
    monthly: a.monthly.map((m) => ({ month: m.month, count: m.byMode[rec.mode] || 0, total: m.total })),
    recalls: a.recalls.filter((r) => r.modes.includes(rec.mode)), clock,
  };
});

/** "Defect determined": 49 CFR 573.6 gives 5 business days to file the Part 573 report. */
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
resolver.define('determineDefect', async ({ payload, context }) => {
  const issueKey = payload.issueKey;
  const now = new Date();
  const clock = { determinedAt: now.toISOString(), dueAt: addBusinessDays(now, 5).toISOString(), by: context.accountId };
  await kvs.set(`clock:${issueKey}`, clock);
  await addComment(issueKey, `Defect determined ${now.toISOString().slice(0, 10)}. Part 573 report due by ${clock.dueAt.slice(0, 10)} (5 business days, 49 CFR 573.6; US federal holidays not excluded).`);
  return clock;
});

resolver.define('selfTest', async () => (await import('./selftest.js')).selfTest());

export const handler = resolver.getDefinitions();

// ---------- async ingest consumer (queue: telltale-ingest)
const consumer = new Resolver();
consumer.define('ingest', async ({ payload }) => {
  try {
    await runIngest(payload);
  } catch (e) {
    await store.updateLine(payload.id, { status: 'error', error: String(e.message || e).slice(0, 300) });
    throw e; // let the queue retry
  }
});
export const ingestHandler = consumer.getDefinitions();

// ---------- daily refresh (scheduled trigger)
export async function daily() {
  const lines = await store.getLines();
  if (lines.length) await queue.push(lines.map((l) => ({ body: { id: l.id, make: l.make, model: l.model, year: l.year } })));
}

export const ALL_MODES = MODES.map((m) => ({ key: m.key, label: m.label, safety: m.safety }));
