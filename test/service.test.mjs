// Service audit: watchlist rules, storage chunking/ledger, Rovo resolution, ADF evidence,
// Part 573 clock, snapshot/benchmark invariants per mode and per line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { db, faults } from './mocks/kvs.mjs';
import { jira } from './mocks/api.mjs';
import { pushed } from './mocks/events.mjs';
import * as svc from '../src/service.js';
import * as store from '../src/store.js';
import { evidenceAdf, signalId, signalLabel } from '../src/jira.js';
import { DEMO_LINES, SNAPSHOTS } from '../src/nhtsa.js';
import { rovoListSignals, rovoGetTimeline, rovoReplay, rovoAddLine, rovoBenchmark } from '../src/rovo.js';
import { MODES } from '../src/core/modes.js';
import { analyzeLine } from '../src/core/line.js';

const reset = () => { db.clear(); jira.issues.length = 0; jira.seq = 0; faults.beforeSet = null; pushed.length = 0; };
const readJson = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const background = readJson('../src/data/background.json');
const benchmark = readJson('../src/data/benchmark.json');

// ---------- naming ----------
for (const [input, expect] of [
  ['HYUNDAI', 'Hyundai'], ['SONATA', 'Sonata'], ['BOLT EV', 'Bolt EV'], ['CR-V', 'CR-V'],
  ['CX-5', 'CX-5'], ['RAV4', 'RAV4'], ['BMW', 'BMW'], ['GMC', 'GMC'], ['GRAND CHEROKEE', 'Grand Cherokee'],
  ['F-150', 'F-150'], ['', ''],
]) test(`titleCase ${input} -> ${expect}`, () => assert.equal(svc.titleCase(input), expect));

for (const d of DEMO_LINES) test(`vehicleName ${d.id}`, () => {
  const name = svc.vehicleName(d);
  assert.ok(name.startsWith(String(d.year))); assert.ok(!name.includes('|'));
});
test('DEMO_LINES are the four bundled snapshots', () => {
  assert.equal(DEMO_LINES.length, 4);
  for (const d of DEMO_LINES) assert.ok(SNAPSHOTS[d.id]);
});

// ---------- Part 573 clock ----------
for (const [from, n, expect] of [
  ['2026-12-21T00:00:00Z', 5, '2026-12-28'], // Monday -> next Monday (weekend skipped)
  ['2026-12-25T00:00:00Z', 5, '2027-01-01'], // Friday -> Friday
  ['2026-12-26T00:00:00Z', 1, '2026-12-28'], // Saturday -> Monday
  ['2026-12-27T00:00:00Z', 1, '2026-12-28'], // Sunday -> Monday
  ['2026-12-22T00:00:00Z', 0, '2026-12-22'],
  ['2026-12-22T00:00:00Z', 10, '2027-01-05'],
]) test(`addBusinessDays ${from} +${n} = ${expect}`, () =>
  assert.equal(svc.addBusinessDays(new Date(from), n).toISOString().slice(0, 10), expect));

test('setClock stores determination and a 5-business-day due date', async () => {
  reset();
  const clock = await svc.setClock('TT-1', 'acct-1');
  assert.equal('by' in clock, false); // no account id is stored (privacy: no personal data)
  assert.ok(Date.parse(clock.dueAt) > Date.parse(clock.determinedAt));
  assert.deepEqual(await svc.getClock('TT-1'), clock);
});

// ---------- slug / labels / chunking ----------
for (const [input, expect] of [
  ['HYUNDAI|SONATA|2013', 'HYUNDAI_SONATA_2013'], ['a b.c/d', 'a_b_c_d'], ['keep-THIS_1', 'keep-THIS_1'], ['', ''],
]) test(`slug ${JSON.stringify(input)}`, () => assert.equal(store.slug(input), expect));

test('signalLabel is a valid lowercase Jira label within limits', () => {
  const label = signalLabel(signalId('HYUNDAI|SONATA|2013', 'engine_failure'));
  assert.equal(label, 'telltale-hyundai_sonata_2013_engine_failure');
  assert.ok(label.length <= 255 && !/\s/.test(label));
});
test('chunkBySize keeps every chunk under the byte cap and loses nothing', () => {
  const list = Array.from({ length: 500 }, (_, i) => ({ i, text: 'x'.repeat(200) }));
  const parts = store.chunkBySize(list, 10 * 1024);
  assert.ok(parts.length > 1);
  for (const p of parts) assert.ok(Buffer.byteLength(JSON.stringify(p)) <= 10 * 1024 + 300);
  assert.deepEqual(parts.flat(), list);
});
test('chunkBySize of empty list is empty; single oversized item still returned', () => {
  assert.deepEqual(store.chunkBySize([]), []);
  assert.equal(store.chunkBySize([{ text: 'x'.repeat(5000) }], 100).length, 1);
});

// ---------- storage round-trips ----------
test('config and lines round-trip; defaults are empty', async () => {
  reset();
  assert.deepEqual(await store.getConfig(), {}); assert.deepEqual(await store.getLines(), []);
  await store.setConfig({ projectKey: 'TT' });
  assert.equal((await store.getConfig()).projectKey, 'TT');
});
test('updateLine patches one line and returns null for unknown', async () => {
  reset();
  await store.setLines([{ id: 'A|B|2020', status: 'queued' }]);
  const updated = await store.updateLine('A|B|2020', { status: 'ready' });
  assert.equal(updated.status, 'ready');
  assert.equal(await store.updateLine('NOPE', {}), null);
});
test('saveComplaints/loadComplaints round-trip and shrink cleanly', async () => {
  reset();
  const many = Array.from({ length: 300 }, (_, i) => ({ odi: i, summary: 'y'.repeat(500) }));
  await store.saveComplaints('X|Y|2020', many, [{ campaign: '1' }], 'test');
  const loaded = await store.loadComplaints('X|Y|2020');
  assert.equal(loaded.complaints.length, 300); assert.equal(loaded.source, 'test');
  await store.saveComplaints('X|Y|2020', many.slice(0, 3), [], 'test2');
  assert.equal((await store.loadComplaints('X|Y|2020')).complaints.length, 3);
  await store.deleteLine('X|Y|2020');
  assert.equal(await store.loadComplaints('X|Y|2020'), null);
});
test('analysis round-trip', async () => {
  reset();
  await store.saveAnalysis('A|B|2020', { asOf: '2026-01-01' });
  assert.equal((await store.loadAnalysis('A|B|2020')).asOf, '2026-01-01');
});
test('ledger: first claim wins, second refused, release allows reclaim', async () => {
  reset();
  assert.equal(await store.claimSignal('L|fire', {}), true);
  assert.equal(await store.claimSignal('L|fire', {}), false);
  await store.releaseSignal('L|fire');
  assert.equal(await store.claimSignal('L|fire', {}), true);
  await store.completeSignal('L|fire', { issueKey: 'TT-9' });
  const recs = await store.listSignalRecords();
  assert.equal(recs.length, 1); assert.equal(recs[0].issueKey, 'TT-9'); assert.equal(recs[0].state, 'created');
});

// ---------- watchlist rules ----------
for (const bad of [
  { make: '', model: 'Sonata', year: 2013 }, { make: 'Hyundai', model: '', year: 2013 },
  { make: 'Hyundai', model: 'Sonata', year: 1980 }, { make: 'Hyundai', model: 'Sonata', year: 2040 },
  { make: 'Hyundai', model: 'Sonata', year: 'abc' }, {},
]) test(`addLines rejects ${JSON.stringify(bad)}`, async () => {
  reset();
  await assert.rejects(() => svc.addLines([bad]), /make, a model and a model year/);
});
test('addLines normalises, queues ingest once, dedupes repeats', async () => {
  reset();
  const added = await svc.addLines([{ make: ' hyundai ', model: 'sonata', year: '2013' }]);
  assert.equal(added[0].id, 'HYUNDAI|SONATA|2013'); assert.equal(added[0].vehicle, '2013 Hyundai Sonata');
  assert.equal(pushed.length, 1); assert.equal(pushed[0].queue, 'telltale-ingest');
  assert.deepEqual(await svc.addLines([{ make: 'HYUNDAI', model: 'SONATA', year: 2013 }]), []);
  assert.equal(pushed.length, 1, 'no second ingest queued for a duplicate');
});

// ---------- ingest + signals from bundled snapshots (offline fallback) ----------
test('runIngest on a demo line stores analysis and opens issues exactly once', async () => {
  reset();
  await store.setConfig({ projectKey: 'TT', issueTypeId: '1' });
  await svc.addDemoLines();
  const sonata = DEMO_LINES.find((d) => d.id.includes('SONATA'));
  const first = await svc.runIngest({ id: sonata.id, ...sonata });
  assert.ok(first.analysis.complaints > 1000);
  const issuesAfterFirst = jira.issues.length;
  assert.ok(issuesAfterFirst >= 1);
  await svc.runIngest({ id: sonata.id, ...sonata });
  assert.equal(jira.issues.length, issuesAfterFirst, 'rerun opens nothing new');
  const open = await svc.listSignals({ status: 'open' });
  assert.ok(open.length >= 1);
  for (const s of open) { assert.ok(s.evidenceLine); assert.ok(s.quotes.length <= 3); }
});
test('listSignals status filters partition the full list', async () => {
  reset();
  await store.setConfig({ projectKey: 'TT', issueTypeId: '1' });
  await svc.addDemoLines();
  for (const d of DEMO_LINES) await svc.runIngest({ id: d.id, ...d });
  const all = await svc.listSignals();
  const open = await svc.listSignals({ status: 'open' });
  const covered = await svc.listSignals({ status: 'covered' });
  const refused = await svc.listSignals({ status: 'refused' });
  assert.equal(open.length + covered.length + refused.length, all.length);
  for (const s of refused) assert.ok(s.reasons.length >= 1, 'refused always explains itself');
});
test('getState exposes config, lines, benchmark and background summary', async () => {
  reset();
  await svc.addDemoLines();
  const state = await svc.getState();
  assert.equal(state.lines.length, 4); assert.equal(state.demoLines.length, 4);
  assert.ok(state.benchmark.heldOut); assert.ok(state.background.complaints > 100000);
});
test('getTimeline rejects unwatched line; replay rejects bad date and unsynced line', async () => {
  reset();
  await assert.rejects(() => svc.getTimeline({ lineId: 'NO|PE|2020', mode: 'fire' }), /not watching/);
  await assert.rejects(() => svc.replay('NO|PE|2020', '2020-01-01'), /not been synced/);
  await svc.addDemoLines();
  const sonata = DEMO_LINES.find((d) => d.id.includes('SONATA'));
  await svc.runIngest({ id: sonata.id, ...sonata });
  await assert.rejects(() => svc.replay(sonata.id, '01/04/2016'), /YYYY-MM-DD/);
  const r = await svc.replay(sonata.id, '2016-04-01');
  assert.ok(r.signals.some((s) => s.mode === 'engine_failure'));
  assert.ok(r.complaintsSoFar < 1921, 'replay only counts complaints filed by then');
});

// ---------- Rovo resolution ----------
test('rovoBenchmark returns held-out evidence', async () => {
  const b = await rovoBenchmark({});
  assert.equal(b.heldOut.data.lines, 102);
  assert.ok(b.heldOut.telltale.precision > b.heldOut.naive.precision);
});
test('rovo actions error helpfully for unwatched vehicle / unknown failure', async () => {
  reset(); await svc.addDemoLines();
  assert.match((await rovoListSignals({ vehicle: '1999 Trabant' })).error, /not watching/);
  assert.match((await rovoGetTimeline({ vehicle: 'sonata', failure: 'warp drive' })).error, /Unknown failure/);
  assert.match((await rovoReplay({ vehicle: 'trabant', date: '2020-01-01' })).error, /not watching/);
});
test('rovoAddLine adds once then reports already watching', async () => {
  reset();
  const first = await rovoAddLine({ make: 'Ford', model: 'Fusion', year: 2014 });
  assert.deepEqual(first.added, ['2014 Ford Fusion']);
  const second = await rovoAddLine({ make: 'Ford', model: 'Fusion', year: 2014 });
  assert.deepEqual(second.added, []); assert.match(second.note, /Already/);
});
for (const phrase of ['2013 Hyundai Sonata', 'HYUNDAI|SONATA|2013', 'sonata 2013', 'hyundai sonata']) {
  test(`rovo resolves vehicle phrase "${phrase}"`, async () => {
    reset(); await svc.addDemoLines();
    const sonata = DEMO_LINES.find((d) => d.id.includes('SONATA'));
    await svc.runIngest({ id: sonata.id, ...sonata });
    const r = await rovoListSignals({ vehicle: phrase });
    assert.ok(!r.error, JSON.stringify(r).slice(0, 200));
    assert.ok(r.signals.every((s) => s.lineId === sonata.id));
  });
}
for (const [failure, mode] of [['engine_failure', 'engine_failure'], ['engine', 'engine_failure'], ['fire', 'fire'], ['brakes', 'brakes']]) {
  test(`rovo resolves failure "${failure}"`, async () => {
    reset(); await svc.addDemoLines();
    const sonata = DEMO_LINES.find((d) => d.id.includes('SONATA'));
    await svc.runIngest({ id: sonata.id, ...sonata });
    const r = await rovoGetTimeline({ vehicle: 'sonata', failure });
    assert.ok(!r.error, JSON.stringify(r).slice(0, 200));
    assert.equal(r.vehicle, '2013 Hyundai Sonata');
  });
}

// ---------- ADF evidence ----------
const fakeSignal = {
  label: 'Engine seized or failed', evidenceLine: 'PRR 9.1 · 12 reports', window: 'all time',
  stats: { n: 12, lineTotal: 400, prr: 9.14, chi2: 55.2 }, distinctIncidents: 11,
  severity: { fire: 1, crash: 2, injuries: 3, deaths: 0 }, component: 'ENGINE', componentShare: 0.83,
  firstEvidenceAt: '2015-03-01',
  quotes: [{ odi: 123, filed: '2015-03-01', quote: 'the engine seized', crash: true, fire: false, injuries: 1, deaths: 0 }],
};
test('evidenceAdf is a valid ADF doc carrying evidence, quotes and method', () => {
  const adf = evidenceAdf({ vehicle: '2013 Hyundai Sonata', signal: fakeSignal, analysisAsOf: '2016-03-31', replay: false });
  assert.equal(adf.type, 'doc'); assert.equal(adf.version, 1);
  const text = JSON.stringify(adf);
  for (const needle of ['PRR 9.1', 'the engine seized', '123', 'Evans', '573.6', '83%']) assert.ok(text.includes(needle), needle);
});
test('evidenceAdf marks replays as replays', () => {
  const adf = evidenceAdf({ vehicle: 'X', signal: fakeSignal, analysisAsOf: '2016-04-01', replay: true });
  assert.ok(JSON.stringify(adf).includes('replay of public data'));
});

// ---------- per-mode / per-line data invariants ----------
for (const m of MODES) {
  test(`background count for ${m.key} is a sane rate`, () => {
    const n = background.byMode[m.key] || 0;
    assert.ok(n >= 0 && n / background.total < 0.2, `${m.key} rate`);
  });
}
for (const snap of Object.values(SNAPSHOTS)) {
  const analysis = analyzeLine({ complaints: snap.complaints, recalls: snap.recalls, background, asOf: Date.UTC(2026, 11, 17) });
  for (const m of MODES) {
    test(`${snap.line} ${m.key}: stage accounting and quote cap`, () => {
      const found = [...analysis.current.signals, ...analysis.current.known, ...analysis.current.refused].find((s) => s.mode === m.key);
      if (!found) return; // below threshold: counted in analysis.current.below
      assert.ok(found.quotes.length <= 8);
      assert.ok(found.stats.n >= 3, 'lit/refused clusters passed the wide net');
      if (found.stage === 'refused') assert.ok(found.reasons.length >= 1);
      if (found.stage === 'known') assert.ok(found.knownRecall.campaign);
    });
  }
  test(`${snap.line}: monthly totals sum to complaint count`, () => {
    assert.equal(analysis.monthly.reduce((s, x) => s + x.total, 0), analysis.complaints);
  });
  test(`${snap.line}: recalls sorted, modes known`, () => {
    const dates = analysis.recalls.map((r) => r.date).filter(Boolean);
    assert.deepEqual(dates, [...dates].sort());
    for (const r of analysis.recalls) for (const mode of r.modes) assert.ok(MODES.some((m) => m.key === mode));
  });
}
test('benchmark: full run also beats naive, examples present', () => {
  assert.ok(benchmark.all.telltale.precision > benchmark.all.naive.precision);
  assert.ok(Array.isArray(benchmark.examples) && benchmark.examples.length >= 1);
  assert.equal(benchmark.heldOut.rules.minN, 3);
});
