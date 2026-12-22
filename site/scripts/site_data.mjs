// Builds src/data.json for the site from Telltale's real detector, snapshots and benchmark.
// Every number and quote on the site comes from here.
import fs from 'node:fs';
import { analyzeLine, modeLabel } from '../../src/core/line.js';
import { evaluateLine, monthEnds } from '../../src/core/detector.js';
import { MODES } from '../../src/core/modes.js';

const R = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
const background = R('../../src/data/background.json');
const bench = R('../../src/data/benchmark.json');
const LINES = ['HYUNDAI_SONATA_2013', 'KIA_OPTIMA_2013', 'CHEVROLET_BOLT_EV_2019', 'FORD_FUSION_2014'];
const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const title = (s) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\bEv\b/, 'EV');

const out = { modes: Object.fromEntries(MODES.map((m) => [m.key, m.label])), generated: iso(Date.now()), background: { lines: background.lines, complaints: background.total, through: background.through }, bench: bench.heldOut, benchAll: bench.all, lines: {} };

for (const id of LINES) {
  const s = R(`../../src/data/snapshots/${id}.json`);
  const name = `${s.year} ${title(s.make)} ${title(s.model)}`;
  const a = analyzeLine({ complaints: s.complaints, recalls: s.recalls, background });
  // Month-by-month replay: what the detector would have said at each month end, using only reports filed by then.
  const first = a.monthly[0]?.month;
  const months = [];
  for (const t of monthEnds(Date.parse(first + '-01'), Date.parse(background.through))) {
    const r = evaluateLine({ complaints: s.complaints.filter((c) => c.filed != null && c.filed <= t), recalls: s.recalls, asOf: t, background });
    const lit = [...r.signals.map((x) => [x.mode, 's', x.stats.n]), ...r.known.map((x) => [x.mode, 'k', x.stats.n])];
    months.push({ m: iso(t).slice(0, 7), lit, refused: r.refused.length });
  }
  const firstLit = Object.fromEntries(Object.entries(a.firstLit).map(([k, f]) => [k, { at: f.at, stage: f.stage, recall: f.recall || null, leadDays: f.leadDays ?? null, label: modeLabel(k) }]));
  out.lines[id] = {
    name, complaints: a.complaints, firstComplaint: a.firstComplaint, lastComplaint: a.lastComplaint,
    monthly: a.monthly.map((x) => [x.month, x.total, x.byMode.engine_failure || 0]),
    firstLit, months,
    recalls: a.recalls.map((r) => ({ campaign: r.campaign, date: r.date, component: r.component, modes: r.modes })),
  };
  console.log(id, a.complaints, 'complaints;', months.length, 'months;', Object.keys(firstLit).join(','));
}

// The hero story: the 2013 Sonata engine signal, replayed on 2016-04-01.
const son = R('../../src/data/snapshots/HYUNDAI_SONATA_2013.json');
const asOf = Date.parse('2016-04-01');
const rep = evaluateLine({ complaints: son.complaints.filter((c) => c.filed != null && c.filed <= asOf), recalls: son.recalls, asOf, background });
const eng = rep.signals.find((x) => x.mode === 'engine_failure');
out.story = {
  replayDate: '2016-04-01',
  flagged: rep.signals.map((x) => ({ mode: x.mode, label: modeLabel(x.mode), n: x.stats.n, prr: +x.stats.prr.toFixed(1), chi2: +x.stats.chi2.toFixed(1) })),
  engine: eng && { n: eng.stats.n, lineTotal: eng.stats.lineTotal, bgRate: eng.stats.bgRate, prr: +eng.stats.prr.toFixed(1), chi2: +eng.stats.chi2.toFixed(1), severity: eng.severity, evidenceLine: eng.evidenceLine,
    quotes: eng.quotes.map((q) => ({ quote: q.quote, odi: q.odi, filed: q.filed ? iso(q.filed) : null, incident: q.incident ? iso(q.incident) : null })) },
  firstLit: out.lines.HYUNDAI_SONATA_2013.firstLit.engine_failure,
};
out.examples = bench.examples;
fs.writeFileSync(new URL('../src/data.json', import.meta.url), JSON.stringify(out));
console.log('story', JSON.stringify(out.story.firstLit), 'flagged', out.story.flagged.map((f) => f.mode).join(','), 'quotes', out.story.engine?.quotes.length);
console.log('size', fs.statSync(new URL('../src/data.json', import.meta.url)).size);
