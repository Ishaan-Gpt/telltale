// Chaos audit: kill the pipeline at every step of opening a work item and check that no signal is lost or doubled.
// Runs the real Telltale backend against in-memory Forge storage, queue and Jira. `npm test`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db, faults } from './mocks/kvs.mjs';
import { jira } from './mocks/api.mjs';
import { pushed } from './mocks/events.mjs';
import * as svc from '../src/service.js';
import * as store from '../src/store.js';
import { selfTest } from '../src/selftest.js';
import { rovoListSignals, rovoReplay, rovoGetTimeline } from '../src/rovo.js';
import { DEMO_LINES } from '../src/nhtsa.js';

const reset = () => { db.clear(); jira.issues.length = 0; jira.seq = 0; jira.faults = { afterCreate: null, failCreate: false }; faults.beforeSet = null; pushed.length = 0; };
const setup = async () => { reset(); await store.setConfig({ projectKey: 'TT', issueTypeId: '1' }); await svc.addDemoLines(); };
const openSignals = async () => (await svc.listSignals({ status: 'open' }));
const audit = async () => {
  const open = await openSignals();
  const want = open.map((s) => `telltale-${store.slug(`${s.line}|${s.mode}`).toLowerCase()}`);
  const perLabel = want.map((l) => jira.issues.filter((i) => i.labels.includes(l)).length);
  return { signals: open.length, lost: perLabel.filter((n) => n === 0).length, doubled: perLabel.filter((n) => n > 1).length, issues: jira.issues.length };
};
const ingestAll = async () => { for (const l of DEMO_LINES) await svc.runIngest({ id: l.id, ...l }); };

test('clean run: one work item per lit signal, and a rerun adds none', async () => {
  await setup();
  assert.equal(pushed.length, 4, 'four ingest jobs queued');
  await ingestAll();
  const a = await audit();
  assert.ok(a.signals >= 1, 'at least one signal is lit on the demo lines');
  assert.deepEqual([a.lost, a.doubled], [0, 0]);
  await ingestAll();
  assert.equal(jira.issues.length, a.issues, 'rerun created nothing new');
  console.log(`  clean: ${a.signals} signals, ${a.issues} work items`);
});

const killPoints = [
  ['after the claim, before Jira is called', () => { faults.beforeSet = (k, v) => { if (k.startsWith('signal:') && v.state === 'creating') { faults.beforeSet = null; queueMicrotask(() => {}); throw new Error('KILLED'); } }; }],
  ['after Jira created the item, before the ledger is written', () => { jira.faults.afterCreate = () => { jira.faults.afterCreate = null; throw new Error('KILLED'); }; }],
  ['when Jira answers 500', () => { jira.faults.failCreate = true; }],
  ['when the ledger write fails after create', () => { faults.beforeSet = (k, v) => { if (k.startsWith('signal:') && v.state === 'created') { faults.beforeSet = null; throw new Error('KILLED'); } }; }],
];

for (const [name, arm] of killPoints) {
  test(`killed ${name}: the retry ends with 0 lost and 0 doubled`, async () => {
    await setup();
    arm();
    let died = 0;
    for (const l of DEMO_LINES) { try { await svc.runIngest({ id: l.id, ...l }); } catch { died++; } }
    jira.faults.failCreate = false;
    // A claim left by a killed run is honoured for 2 minutes, then retaken; age every claim past that.
    for (const [k, v] of db) if (k.startsWith('signal:') && v.state === 'creating') db.set(k, { ...v, at: v.at - 130000 });
    await ingestAll(); // the queue's retry
    const a = await audit();
    assert.deepEqual({ lost: a.lost, doubled: a.doubled }, { lost: 0, doubled: 0 });
    console.log(`  ${name}: ${died} run(s) died, ${a.signals} signals, ${a.issues} work items, 0 lost, 0 doubled`);
  });
}

test('two runs of the same vehicle at once still open one item per signal', async () => {
  await setup();
  await Promise.all([...DEMO_LINES, ...DEMO_LINES].map((l) => svc.runIngest({ id: l.id, ...l }).catch(() => null)));
  for (const [k, v] of db) if (k.startsWith('signal:') && v.state === 'creating') db.set(k, { ...v, at: v.at - 130000 });
  await ingestAll();
  const a = await audit();
  assert.deepEqual({ lost: a.lost, doubled: a.doubled }, { lost: 0, doubled: 0 });
});

test('replay into Jira twice does not double', async () => {
  await setup();
  await ingestAll();
  const before = jira.issues.length;
  const r1 = await svc.replayIntoJira('HYUNDAI|SONATA|2013', '2016-04-01');
  const r2 = await svc.replayIntoJira('HYUNDAI|SONATA|2013', '2016-04-01');
  assert.ok(r1.signals.some((s) => s.mode === 'engine_failure'), 'engine failure was flagged on 2016-04-01');
  assert.equal(jira.issues.length - before, r1.issues.length);
  assert.ok(r2.issues.every((i) => !i.created));
  const eng = r1.signals.find((s) => s.mode === 'engine_failure');
  console.log(`  replay 2016-04-01: ${r1.signals.map((s) => s.mode).join(', ')}; engine → ${eng.cameTrue?.campaign} after ${eng.cameTrue?.leadDays} days`);
});

test('the issue panel, Rovo actions and self-test answer from stored data', async () => {
  await setup();
  await ingestAll();
  const list = await rovoListSignals({});
  assert.ok(list.signals.length > 0 && !list.error);
  const t = await rovoGetTimeline({ vehicle: '2013 Hyundai Sonata', failure: 'engine' });
  assert.equal(t.vehicle, '2013 Hyundai Sonata');
  assert.ok(t.firstLit?.recall?.campaign, 'engine failure lit before a recall');
  const r = await rovoReplay({ vehicle: 'kia optima 2013', date: '2016-12-01' });
  assert.ok(!r.error && r.wouldHaveFlagged.length > 0, JSON.stringify(r).slice(0, 200));
  const st = await selfTest();
  const failed = st.stages.filter((s) => !s.ok).map((s) => s.stage);
  assert.deepEqual(failed, ['Public complaints reachable'], 'only the network stage fails, because tests run offline');
  console.log(`  self-test offline: ${st.passed}/${st.total}; ${st.stages.map((s) => `${s.ok ? '✓' : '✗'} ${s.stage}`).join(' · ')}`);
});
