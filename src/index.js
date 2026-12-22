// Telltale Forge backend: resolvers for the UI Kit pages, the ingest consumer, the daily refresh, and Rovo actions.
import * as ResolverModule from '@forge/resolver';
// src is "type": "module", so webpack hands back the CommonJS exports object here; take the class from it.
const Resolver = ResolverModule.default?.default ?? ResolverModule.default ?? ResolverModule;
import { listMakes, listModels } from './nhtsa.js';
import * as store from './store.js';
import * as svc from './service.js';
import { listProjects, pickIssueType, getIssueLabels, addComment } from './jira.js';
import { selfTest } from './selftest.js';

const resolver = new Resolver();

resolver.define('getState', () => svc.getState());
resolver.define('listProjects', () => listProjects());
resolver.define('saveConfig', async ({ payload }) => {
  const issueTypeId = await pickIssueType(payload.projectKey);
  const cfg = { ...(await store.getConfig()), projectKey: payload.projectKey, issueTypeId };
  await store.setConfig(cfg);
  return cfg;
});
resolver.define('listMakes', ({ payload }) => listMakes(payload.year));
resolver.define('listModels', ({ payload }) => listModels(payload.year, payload.make));
resolver.define('addLine', ({ payload }) => svc.addLines([payload]));
resolver.define('addDemoLines', () => svc.addDemoLines());
resolver.define('refreshLine', async ({ payload }) => {
  const l = (await store.getLines()).find((x) => x.id === payload.id);
  if (!l) throw new Error('Unknown vehicle line');
  await store.updateLine(l.id, { status: 'queued' });
  await svc.queue.push({ body: { id: l.id, make: l.make, model: l.model, year: l.year } });
  return true;
});
resolver.define('removeLine', async ({ payload }) => {
  await store.setLines((await store.getLines()).filter((l) => l.id !== payload.id));
  await store.deleteLine(payload.id);
  return true;
});
resolver.define('getTimeline', ({ payload }) => svc.getTimeline(payload));
resolver.define('replay', ({ payload }) => svc.replay(payload.id, payload.asOf));
resolver.define('replayIntoJira', ({ payload }) => svc.replayIntoJira(payload.id, payload.asOf));
resolver.define('selfTest', () => selfTest());

/** The issue panel: the signal behind this work item, with its month-by-month timeline. */
resolver.define('getSignalForIssue', async ({ context }) => {
  const issueKey = context?.extension?.issue?.key;
  const info = issueKey ? await getIssueLabels(issueKey) : null;
  if (!info?.labels?.includes('telltale')) return { issueKey, signal: null };
  const rec = (await store.listSignalRecords()).find((r) => r.issueKey === issueKey);
  if (!rec) return { issueKey, signal: null };
  const t = await svc.getTimeline({ lineId: rec.line, mode: rec.mode });
  return { issueKey, replay: !!rec.replay, ...t, clock: await svc.getClock(issueKey) };
});

resolver.define('determineDefect', async ({ payload, context }) => {
  const clock = await svc.setClock(payload.issueKey, context.accountId);
  await addComment(payload.issueKey, `Defect determined on ${clock.determinedAt.slice(0, 10)}, so the Part 573 report is due by ${clock.dueAt.slice(0, 10)} (5 business days under 49 CFR 573.6; US federal holidays are not taken out).`);
  return clock;
});

export const handler = resolver.getDefinitions();

// ---- async ingest (queue telltale-ingest)
const consumer = new Resolver();
consumer.define('ingest', async ({ payload }) => {
  try {
    await svc.runIngest(payload);
  } catch (e) {
    await store.updateLine(payload.id, { status: 'error', error: String(e.message || e).slice(0, 300) });
    throw e; // the queue retries
  }
});
export const ingestHandler = consumer.getDefinitions();

// ---- daily refresh (scheduledTrigger)
export async function daily() {
  const lines = await store.getLines();
  if (lines.length) await svc.queue.push(lines.map((l) => ({ body: { id: l.id, make: l.make, model: l.model, year: l.year } })));
  return { statusCode: 204 };
}

export { rovoListSignals, rovoGetTimeline, rovoReplay, rovoAddLine, rovoBenchmark, rovoSelfTest } from './rovo.js';
