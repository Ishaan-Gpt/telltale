// "Check every stage": one live pass through each hop of the pipeline, naming the Forge component that carries it.
import api, { route, fetch } from '@forge/api';
import { kvs } from '@forge/kvs';
import { analyzeLine } from './core/line.js';
import { quoteIsVerbatim } from './core/modes.js';
import { SNAPSHOTS } from './nhtsa.js';
import background from './data/background.json';
import * as store from './store.js';

async function stage(name, component, fn) {
  const t0 = Date.now();
  try {
    const detail = await fn();
    return { stage: name, component, ok: true, ms: Date.now() - t0, detail };
  } catch (e) {
    return { stage: name, component, ok: false, ms: Date.now() - t0, detail: String(e.message || e).slice(0, 200) };
  }
}

export async function selfTest() {
  const out = [];
  out.push(await stage('Public complaints reachable', 'Forge egress → api.nhtsa.gov', async () => {
    const r = await fetch('https://api.nhtsa.gov/recalls/recallsByVehicle?make=HYUNDAI&model=SONATA&modelYear=2013');
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const d = await r.json();
    return `${d.Count ?? d.results?.length ?? 0} recalls for the 2013 Hyundai Sonata`;
  }));

  out.push(await stage('Storage writes and reads back', 'Forge KVS', async () => {
    const key = `selftest:${Date.now()}`;
    await kvs.set(key, { ok: 1 });
    const v = await kvs.get(key);
    await kvs.delete(key);
    if (v?.ok !== 1) throw new Error('read back a different value');
    return 'set, get and delete in one pass';
  }));

  let sonata;
  out.push(await stage('Detector finds the known signal', 'Forge function (detector core)', async () => {
    const snap = SNAPSHOTS['HYUNDAI|SONATA|2013'];
    sonata = analyzeLine({ complaints: snap.complaints, recalls: snap.recalls, background, asOf: Date.parse('2015-12-01') });
    const lit = sonata.current.signals.map((s) => s.mode);
    if (!lit.length) throw new Error('no signal lit for the 2013 Sonata at 2015-12-01');
    return `2013 Sonata on 1 Dec 2015: ${lit.join(', ')} lit from ${snap.complaints.length} complaints`;
  }));

  out.push(await stage('Every quote is verbatim', 'Verifier', async () => {
    const snap = SNAPSHOTS['HYUNDAI|SONATA|2013'];
    const byOdi = new Map(snap.complaints.map((c) => [c.odi, c.summary]));
    const quotes = (sonata?.current.signals || []).flatMap((s) => s.quotes);
    const bad = quotes.filter((q) => !quoteIsVerbatim(q.quote, byOdi.get(q.odi) || ''));
    if (!quotes.length) throw new Error('no quotes to check');
    if (bad.length) throw new Error(`${bad.length} of ${quotes.length} quotes do not match their complaint`);
    return `${quotes.length} of ${quotes.length} quotes match the complaint text word for word`;
  }));

  out.push(await stage('Jira project is ready for signals', 'Jira REST (asApp)', async () => {
    const cfg = await store.getConfig();
    if (!cfg.projectKey) throw new Error('no project chosen yet');
    const r = await api.asApp().requestJira(route`/rest/api/3/project/${cfg.projectKey}`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return `signals go to ${cfg.projectKey}`;
  }));

  out.push(await stage('Exactly-once ledger holds', 'Forge KVS (FAIL_IF_EXISTS)', async () => {
    const id = `selftest|${Date.now()}`;
    const first = await store.claimSignal(id, { selftest: true });
    const second = await store.claimSignal(id, { selftest: true });
    await store.releaseSignal(id);
    if (!first || second) throw new Error(`first claim ${first}, second claim ${second}`);
    const recs = await store.listSignalRecords();
    const keys = recs.filter((r) => r.issueKey).map((r) => r.issueKey);
    const dup = keys.length - new Set(keys).size;
    if (dup) throw new Error(`${dup} work items are shared by two signals`);
    return `a second claim was refused; ${keys.length} signals, ${keys.length} distinct work items`;
  }));

  out.push(await stage('Watchlist is fresh', 'Async events queue + scheduled trigger', async () => {
    const lines = await store.getLines();
    if (!lines.length) return 'no vehicles watched yet';
    const stale = lines.filter((l) => !l.syncedAt || Date.now() - Date.parse(l.syncedAt) > 3 * 86400000);
    const failed = lines.filter((l) => l.status === 'error');
    if (failed.length) throw new Error(`${failed.length} lines failed to sync: ${failed[0].error}`);
    return `${lines.length - stale.length} of ${lines.length} vehicles synced in the last 3 days`;
  }));

  return { at: new Date().toISOString(), passed: out.filter((s) => s.ok).length, total: out.length, stages: out };
}
