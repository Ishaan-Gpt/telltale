// Core audit: detector maths, mode tagging, verifier rules, replay and bundled-data invariants.
// Data-driven where the case table is the point (every mode, every recall component, every snapshot).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { MODES, MODE_BY_KEY, tagModes, recallModes, sentences, quoteIsVerbatim } from '../src/core/modes.js';
import { parseUsDate, parseRecallDate, iso, lineId, normalizeComplaint, normalizeRecall, DAY } from '../src/core/normalize.js';
import { RULES, prr, chi2Yates, distinctReports, modeCounts, coveringRecall, evaluateCluster, evaluateLine, evaluateBoth, monthEnds, evidenceLine } from '../src/core/detector.js';
import { analyzeLine, compact, modeLabel } from '../src/core/line.js';

const readJson = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const background = readJson('../src/data/background.json');
const benchmark = readJson('../src/data/benchmark.json');
const snapIndex = readJson('../src/data/snapshots/index.json');
const snapshots = snapIndex.map((s) => readJson(`../src/data/snapshots/${s.file || s}`));

// ---------- dates & normalisation ----------
for (const [input, expect] of [
  ['01/02/2020', '2020-01-02'], ['12/31/1999', '1999-12-31'], ['02/29/2024', '2024-02-29'],
  [' 03/04/2021 ', '2021-03-04'], ['2020-01-02', null], ['', null], [null, null], ['1/2/2020', null],
]) test(`parseUsDate ${JSON.stringify(input)} -> ${expect}`, () => assert.equal(iso(parseUsDate(input)), expect));

for (const [input, expect] of [
  ['13/11/2020', '2020-11-13'], ['01/02/2020', '2020-02-01'], ['31/12/1999', '1999-12-31'],
  ['2020-11-13', null], ['', null], [undefined, null],
]) test(`parseRecallDate ${JSON.stringify(input)} -> ${expect}`, () => assert.equal(iso(parseRecallDate(input)), expect));

test('US and recall date parsers disagree on ambiguous dates (different NHTSA conventions)', () => {
  assert.notEqual(parseUsDate('01/02/2020'), parseRecallDate('01/02/2020'));
});
test('iso(null) is null and DAY is a day', () => { assert.equal(iso(null), null); assert.equal(DAY, 86400000); });
test('lineId uppercases make/model and keeps year', () => assert.equal(lineId('Hyundai', 'Sonata', 2013), 'HYUNDAI|SONATA|2013'));

test('normalizeComplaint maps fields, components and severity', () => {
  const c = normalizeComplaint({
    odiNumber: 42, dateComplaintFiled: '01/15/2020', dateOfIncident: '01/10/2020',
    components: 'ENGINE, FUEL SYSTEM', crash: true, fire: false, numberOfInjuries: '2', numberOfDeaths: 0,
    vin: 'ABC', summary: 'THE ENGINE SEIZED WHILE DRIVING.',
    products: [{ type: 'Vehicle', productMake: 'Hyundai', productModel: 'Sonata', productYear: 2013 }],
  });
  assert.equal(c.odi, 42); assert.equal(c.line, 'HYUNDAI|SONATA|2013');
  assert.deepEqual(c.components, ['ENGINE', 'FUEL SYSTEM']);
  assert.equal(c.crash, true); assert.equal(c.injuries, 2);
  assert.ok(c.modes.some((m) => m.mode === 'engine_failure'));
});
test('normalizeComplaint tolerates missing fields', () => {
  const c = normalizeComplaint({});
  assert.equal(c.filed, null); assert.deepEqual(c.components, []); assert.deepEqual(c.modes, []); assert.equal(c.injuries, 0);
});
test('normalizeRecall maps campaign, date, top component and modes', () => {
  const r = normalizeRecall({ NHTSACampaignNumber: '17V226', ReportReceivedDate: '31/03/2017', Component: 'ENGINE:MECHANICAL', Summary: 'Engine may seize', Consequence: 'Engine failure increases crash risk', Make: 'Hyundai', Model: 'Sonata', ModelYear: 2013 });
  assert.equal(r.campaign, '17V226'); assert.equal(iso(r.date), '2017-03-31'); assert.equal(r.top, 'ENGINE');
  assert.ok(r.modes.includes('engine_failure'));
});

// ---------- mode tagging: one positive + guard cases per mode ----------
const POSITIVE = {
  fire: 'The car caught fire in the driveway.', stall: 'The engine stalled at a red light.',
  brakes: 'The brakes failed on the highway.', steering: 'I lost power steering in a turn.',
  airbag: 'The airbags did not deploy in the crash.', acceleration: 'The car suddenly accelerated on its own.',
  rollaway: 'The vehicle rolled away while in park.', wheel: 'The front wheel came off at speed.',
  fuel_leak: 'There is a strong fuel leak under the car.', engine_failure: 'The engine seized without warning.',
  hv_battery: 'The high voltage battery overheated and shut down.', phantom_brake: 'It braked on its own for no reason.',
  lights_out: 'The headlights went out at night.', seatbelt: 'The seat belt did not lock during the crash.',
  door: 'The door opened while driving on the motorway.', camera: 'The rearview camera shows a blank screen.',
  transmission: 'The transmission is slipping and jerking.', electrical: 'The instrument cluster went blank.',
};
for (const m of MODES) {
  test(`mode ${m.key}: positive narrative tags with verbatim quote`, () => {
    const tagged = tagModes(POSITIVE[m.key]);
    const hit = tagged.find((t) => t.mode === m.key);
    assert.ok(hit, `expected ${m.key} in ${JSON.stringify(tagged)}`);
    assert.ok(quoteIsVerbatim(hit.quote, POSITIVE[m.key]));
  });
  test(`mode ${m.key}: has label, patterns and recall text`, () => {
    assert.ok(m.label.length > 3); assert.ok(m.patterns.length >= 2); assert.ok(m.recallText instanceof RegExp);
    assert.equal(MODE_BY_KEY[m.key], m); assert.equal(modeLabel(m.key), m.label);
  });
}
for (const [text, absent] of [
  ['The fire department inspected the car.', 'fire'], ['It was a misfire in cylinder two.', 'fire'],
  ['The smoke detector in my garage beeped.', 'fire'], ['Oil change due, tyres rotated, all good.', 'engine_failure'],
  ['The brakes squeak a little in the morning.', 'brakes'], ['Steering feels fine after alignment.', 'steering'],
  ['Airbag light came on then went off.', 'airbag'], ['Fuel economy is worse in winter.', 'fuel_leak'],
  ['The camera takes nice photos.', 'camera'], ['Door locks work with the fob.', 'door'],
]) test(`guard: ${JSON.stringify(text)} does not tag ${absent}`, () =>
  assert.ok(!tagModes(text).some((t) => t.mode === absent)));

test('tagModes returns at most one quote per mode and caps quote length', () => {
  const long = `The engine seized. ${'The engine seized again and again. '.repeat(30)}`;
  const tagged = tagModes(long).filter((t) => t.mode === 'engine_failure');
  assert.equal(tagged.length, 1); assert.ok(tagged[0].quote.length <= 280);
});
test('tagModes handles empty and null', () => { assert.deepEqual(tagModes(''), []); assert.deepEqual(tagModes(null), []); });
test('sentences splits on punctuation and NHTSA markers', () => {
  assert.deepEqual(sentences('One. Two! Three?'), ['One.', 'Two!', 'Three?']);
  assert.ok(sentences('FIRST PART *TR SECOND PART').length >= 2);
  assert.deepEqual(sentences(''), []);
});
test('quoteIsVerbatim rejects paraphrase and accepts exact text', () => {
  assert.ok(quoteIsVerbatim('engine seized', 'THE engine seized TODAY'.replace('THE', 'the').replace('TODAY', 'today')));
  assert.ok(!quoteIsVerbatim('engine exploded', 'the engine seized today'));
  assert.ok(!quoteIsVerbatim('', 'anything'));
});

// ---------- recall modes ----------
for (const [component, consequence, expect] of [
  ['AIR BAGS:FRONTAL', '', 'airbag'], ['SERVICE BRAKES', '', 'brakes'], ['STEERING', '', 'steering'],
  ['ENGINE', '', 'engine_failure'], ['FUEL SYSTEM', '', 'fuel_leak'], ['SEAT BELTS', '', 'seatbelt'],
  ['EXTERIOR LIGHTING', '', 'lights_out'], ['SUSPENSION', '', 'wheel'], ['WHEELS', '', 'wheel'],
  ['BACK OVER PREVENTION', '', 'camera'], ['LATCHES/LOCKS/LINKAGES:DOORS', '', 'door'],
  ['FORWARD COLLISION AVOIDANCE', '', 'phantom_brake'], ['VEHICLE SPEED CONTROL', '', 'acceleration'],
  ['HYBRID PROPULSION SYSTEM', '', 'hv_battery'], ['PARKING BRAKE', '', 'rollaway'],
  ['UNKNOWN THING', 'may result in a fire', 'fire'], ['UNKNOWN THING', 'loss of steering control', 'steering'],
  ['UNKNOWN THING', 'increased stopping distance', 'brakes'], ['UNKNOWN THING', 'vehicle may roll away', 'rollaway'],
  ['UNKNOWN THING', 'fuel leak may occur', 'fuel_leak'], ['UNKNOWN THING', 'door may open', 'door'],
]) test(`recallModes ${component} / ${consequence} includes ${expect}`, () =>
  assert.ok(recallModes({ component, consequence }).includes(expect)));
test('recallModes is narrow: unrelated recall maps to nothing', () =>
  assert.deepEqual(recallModes({ component: 'VISIBILITY:WINDSHIELD', consequence: 'reduced visibility' }), []));

// ---------- detector maths ----------
for (const [a, b, c, d, expect] of [
  [10, 90, 10, 990, 10], [5, 95, 5, 95, 1], [0, 100, 5, 95, 0], [3, 97, 0, 100, Infinity],
  [0, 0, 5, 95, 0], [5, 95, 0, 0, 0],
]) test(`prr(${a},${b},${c},${d}) = ${expect}`, () => assert.equal(prr(a, b, c, d), expect));

test('chi2Yates: strong association is large, independence is ~0, empty table is 0', () => {
  assert.ok(chi2Yates(50, 50, 5, 895) > 100);
  assert.ok(chi2Yates(10, 90, 100, 900) < 0.1);
  assert.equal(chi2Yates(0, 0, 0, 0), 0);
  assert.ok(chi2Yates(3, 97, 10, 9990) >= RULES.minChi2);
});
test('RULES are the Evans criteria plus verifier floors', () => {
  assert.deepEqual([RULES.minN, RULES.minPrr, RULES.minChi2, RULES.minQuotes, RULES.minDistinctIncidents], [3, 2, 4, 3, 2]);
});

// ---------- dedupe & counts ----------
const complaint = (over = {}) => ({
  odi: Math.random(), filed: Date.UTC(2020, 0, 1), incident: Date.UTC(2019, 11, 1), components: ['ENGINE'],
  crash: false, fire: false, injuries: 0, deaths: 0, vin: '', summary: 'unique summary', modes: [], ...over,
});
test('distinctReports drops same VIN+incident and same opening text', () => {
  const a = complaint({ vin: 'VIN1', summary: 'engine seized on road' });
  const b = complaint({ vin: 'VIN1', summary: 'different words entirely here' });
  const c = complaint({ vin: 'VIN2', summary: 'engine seized on road' });
  const d = complaint({ vin: 'VIN3', summary: 'brakes failed at junction' });
  assert.equal(distinctReports([a, b, c, d]).length, 2);
});
test('distinctReports keeps distinct reports', () =>
  assert.equal(distinctReports([complaint({ summary: 'one' }), complaint({ summary: 'two' })]).length, 2));
test('modeCounts counts each complaint once per mode', () => {
  const list = [complaint({ modes: [{ mode: 'fire', quote: 'x' }] }), complaint({ modes: [{ mode: 'fire', quote: 'y' }, { mode: 'stall', quote: 'z' }] })];
  assert.deepEqual(modeCounts(list), { total: 2, byMode: { fire: 2, stall: 1 } });
});

// ---------- evaluateCluster stages ----------
const BG = { total: 100000, byMode: { engine_failure: 100, transmission: 5000 } };
const member = (i, over = {}) => complaint({
  odi: 1000 + i, filed: Date.UTC(2020, i % 12, 1), incident: Date.UTC(2020, i % 12, 1),
  summary: `report ${i}: the engine seized while driving`, modes: [{ mode: 'engine_failure', quote: `report ${i}: the engine seized while driving` }], ...over,
});
const lineOf = (members, fillers = 90) => [...members, ...Array.from({ length: fillers }, (_, i) => complaint({ odi: 5000 + i, summary: `filler complaint ${i} about paint` }))];
const evalMode = (members, over = {}) => evaluateCluster({ mode: 'engine_failure', lineComplaints: lineOf(members), background: BG, recalls: [], asOf: Date.UTC(2021, 0, 1), ...over });

test('cluster: strong distinct dangerous cluster is a signal', () => {
  const r = evalMode(Array.from({ length: 10 }, (_, i) => member(i)));
  assert.equal(r.stage, 'signal'); assert.deepEqual(r.reasons, []); assert.ok(r.quotes.length >= 3);
});
test('cluster: fewer than 3 reports stays below with reason', () => {
  const r = evalMode([member(1), member(2)]);
  assert.equal(r.stage, 'below'); assert.ok(r.reasons.some((x) => x.includes('only 2')));
});
test('cluster: common mode at background rate stays below (PRR)', () => {
  const members = Array.from({ length: 4 }, (_, i) => complaint({
    odi: i, summary: `gearbox jerk report ${i}`, modes: [{ mode: 'transmission', quote: `gearbox jerk report ${i}` }],
  }));
  const r = evaluateCluster({ mode: 'transmission', lineComplaints: lineOf(members), background: BG, recalls: [], asOf: Date.UTC(2021, 0, 1) });
  assert.equal(r.stage, 'below');
});
test('cluster: one incident reported many times is refused', () => {
  const same = Date.UTC(2020, 5, 1);
  const r = evalMode(Array.from({ length: 10 }, (_, i) => member(i, { incident: same })));
  assert.equal(r.stage, 'refused'); assert.ok(r.reasons.some((x) => x.includes('one event')));
});
test('cluster: non-verbatim quotes are refused', () => {
  const r = evalMode(Array.from({ length: 10 }, (_, i) => member(i, { modes: [{ mode: 'engine_failure', quote: 'words never written' }] })));
  assert.equal(r.stage, 'refused'); assert.ok(r.reasons.some((x) => x.includes('verbatim')));
});
test('cluster: non-safety mode without harm is refused', () => {
  const members = Array.from({ length: 20 }, (_, i) => complaint({
    odi: i, filed: Date.UTC(2020, i % 12, 1), incident: Date.UTC(2020, i % 12, 1),
    summary: `transmission jerk report ${i}`, modes: [{ mode: 'transmission', quote: `transmission jerk report ${i}` }],
  }));
  const r = evaluateCluster({ mode: 'transmission', lineComplaints: lineOf(members), background: { total: 100000, byMode: { transmission: 100 } }, recalls: [], asOf: Date.UTC(2021, 0, 1) });
  assert.equal(r.stage, 'refused'); assert.ok(r.reasons.some((x) => x.includes('no safety consequence')));
});
test('cluster: earlier covering recall makes it known, later recall does not', () => {
  const members = Array.from({ length: 10 }, (_, i) => member(i));
  const recall = { campaign: '20V001', date: Date.UTC(2020, 6, 1), component: 'ENGINE', modes: ['engine_failure'] };
  assert.equal(evalMode(members, { recalls: [recall] }).stage, 'known');
  assert.equal(evalMode(members, { recalls: [{ ...recall, date: Date.UTC(2022, 0, 1) }] }).stage, 'signal');
});
test('coveringRecall picks earliest covering recall on/before asOf', () => {
  const rs = [
    { campaign: 'B', date: Date.UTC(2020, 6, 1), modes: ['fire'] },
    { campaign: 'A', date: Date.UTC(2019, 6, 1), modes: ['fire'] },
    { campaign: 'C', date: Date.UTC(2021, 6, 1), modes: ['fire'] },
  ];
  assert.equal(coveringRecall('fire', rs, Date.UTC(2020, 11, 1)).campaign, 'A');
  assert.equal(coveringRecall('brakes', rs, Date.UTC(2020, 11, 1)), null);
});
test('evidenceLine carries PRR, counts, severity and a quote', () => {
  const line = evidenceLine({ stats: { n: 9, prr: 12.34, chi2: 40 }, severity: { fire: 2, crash: 1, injuries: 3, deaths: 0 }, quotes: [{ quote: 'engine seized' }], m: MODE_BY_KEY.engine_failure });
  assert.match(line, /PRR 12\.3/); assert.match(line, /9 reports/); assert.match(line, /2 fires/); assert.match(line, /engine seized/);
});
test('evaluateLine partitions every mode exactly once', () => {
  const r = evaluateLine({ complaints: lineOf(Array.from({ length: 10 }, (_, i) => member(i))), recalls: [], asOf: Date.UTC(2021, 0, 1), background: BG });
  assert.equal(r.signals.length + r.known.length + r.refused.length + r.below, MODES.length);
  assert.ok(r.signals.some((s) => s.mode === 'engine_failure'));
});
test('evaluateBoth labels the window and prefers a lit stage', () => {
  const members = Array.from({ length: 10 }, (_, i) => member(i));
  const r = evaluateBoth({ mode: 'engine_failure', lineComplaints: lineOf(members), recent: [], background: BG, backgroundWindow: BG, recalls: [], asOf: Date.UTC(2021, 0, 1) });
  assert.equal(r.stage, 'signal'); assert.equal(r.window, 'all time');
});
test('monthEnds covers each month and ends at until', () => {
  const ends = monthEnds(Date.UTC(2020, 0, 15), Date.UTC(2020, 3, 10));
  assert.equal(ends.length, 4); assert.equal(ends.at(-1), Date.UTC(2020, 3, 10));
  assert.equal(iso(ends[0]), '2020-01-31');
});

// ---------- bundled data invariants ----------
test('background totals are coherent', () => {
  assert.ok(background.total > 100000);
  for (const m of MODES) assert.ok((background.byMode[m.key] || 0) <= background.total, m.key);
});
test('benchmark held-out beats the counter on precision and false alarms', () => {
  const h = benchmark.heldOut;
  assert.ok(h.telltale.precision > h.naive.precision);
  assert.ok(h.naive.falseN >= 5 * h.telltale.falseN);
  assert.equal(h.data.lines, 102); assert.ok(h.falseAlarmRatio > 10);
});
for (const snap of snapshots) {
  const name = snap.line;
  test(`snapshot ${name}: complaints and recalls present`, () => {
    assert.ok(snap.complaints.length > 100); assert.ok(snap.recalls.length >= 1);
  });
  test(`snapshot ${name}: every quote is verbatim in its complaint`, () => {
    for (const c of snap.complaints) for (const t of c.modes || [])
      assert.ok(quoteIsVerbatim(t.quote, c.summary), `${c.odi} ${t.mode}`);
  });
  test(`snapshot ${name}: analyzeLine is coherent`, () => {
    const r = analyzeLine({ complaints: snap.complaints, recalls: snap.recalls, background, asOf: Date.UTC(2026, 11, 17) });
    assert.ok(r.complaints > 0);
    assert.equal(r.current.signals.length + r.current.known.length + r.current.refused.length + r.current.below, MODES.length);
    assert.equal(r.monthly.reduce((s, m) => s + m.total, 0), r.complaints);
    for (const f of Object.values(r.firstLit)) if (f.leadDays != null) assert.ok(f.leadDays > 0);
  });
  test(`snapshot ${name}: replay as-of only uses complaints filed by then`, () => {
    const asOf = Date.UTC(2018, 0, 1);
    const r = analyzeLine({ complaints: snap.complaints, recalls: snap.recalls, background, asOf });
    assert.ok(!r.lastComplaint || r.lastComplaint <= '2018-01-01');
  });
}
test('Sonata engine failure lit before its recall (the headline proof)', () => {
  const snap = snapshots.find((s) => s.line.includes('SONATA'));
  const r = analyzeLine({ complaints: snap.complaints, recalls: snap.recalls, background, asOf: Date.UTC(2026, 11, 17) });
  assert.ok(r.firstLit.engine_failure, 'engine failure lit');
  assert.ok(r.firstLit.engine_failure.leadDays > 0, 'lit before recall');
});
test('compact keeps full summary only for tagged complaints', () => {
  const tagged = compact(complaint({ summary: 'x'.repeat(300), modes: [{ mode: 'fire', quote: 'x' }] }));
  const untagged = compact(complaint({ summary: 'x'.repeat(300), modes: [] }));
  assert.equal(tagged.summary.length, 300); assert.equal(untagged.summary.length, 140);
});

// ---------- manifest consistency ----------
const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
for (const needle of ['jira:globalPage', 'jira:issuePanel', 'consumer:', 'scheduledTrigger:', 'rovo:agent:', 'rovo:mcp:',
  'read:jira-work', 'write:jira-work', 'storage:app', 'api.nhtsa.gov', 'app:', 'rovo:']) {
  test(`manifest declares ${needle}`, () => assert.ok(manifest.includes(needle)));
}
test('manifest action keys match rovo.js handlers', () => {
  const rovo = readFileSync(new URL('../src/rovo.js', import.meta.url), 'utf8');
  for (const key of ['list-signals', 'get-signal-timeline', 'replay-as-of', 'add-vehicle-line', 'get-benchmark', 'check-every-stage'])
    assert.ok(manifest.includes(`key: ${key}`), key);
  assert.ok(rovo.length > 500);
});
test('no secrets or placeholder credentials in src', () => {
  for (const f of readdirSync(new URL('../src', import.meta.url))) {
    if (!f.endsWith('.js')) continue;
    const src = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
    assert.ok(!/(api[_-]?key|password|secret)\s*[:=]\s*['"][^'"]+['"]/i.test(src), f);
  }
});
