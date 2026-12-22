// Local demo, no Jira needed: run the real detector over the bundled snapshots and print what lights.
// Usage: npm run demo
import fs from 'node:fs';
import { analyzeLine } from '../src/core/line.js';
import { evaluateLine } from '../src/core/detector.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const background = read('../src/data/background.json');
const benchmark = read('../src/data/benchmark.json');
const index = read('../src/data/snapshots/index.json');

console.log(`Background: ${background.lines} vehicle lines, ${background.total.toLocaleString('en-US')} complaints, through ${background.through}`);
const b = benchmark.heldOut;
console.log(`Held-out benchmark: ${b.data.lines} lines, precision ${Math.round(b.telltale.precision * 100)}% vs ${Math.round(b.naive.precision * 100)}% for a simple counter, ${b.falseAlarmRatio.toFixed(1)}x fewer false alarms\n`);

for (const entry of index) {
  const snap = read(`../src/data/snapshots/${entry.file}`);
  const a = analyzeLine({ complaints: snap.complaints, recalls: snap.recalls, background });
  console.log(`${entry.year} ${entry.make} ${entry.model}: ${a.complaints} complaints, ${snap.recalls.length} recalls (snapshot ${snap.fetched})`);
  for (const s of a.current.signals) console.log(`  LIT     ${s.label}: ${s.evidenceLine}`);
  for (const s of a.current.known) console.log(`  KNOWN   ${s.label}: already covered by recall ${s.knownRecall?.campaign || ''}`);
  for (const s of a.current.refused) console.log(`  REFUSED ${s.label}: ${(s.reasons || []).join('; ')}`);
  console.log('');
}

// The hero replay: what Telltale would have said about the 2013 Sonata on 1 April 2016.
const sonata = read('../src/data/snapshots/HYUNDAI_SONATA_2013.json');
const asOf = Date.parse('2016-04-01');
const replay = evaluateLine({ complaints: sonata.complaints.filter((c) => c.filed <= asOf), recalls: sonata.recalls, asOf, background });
console.log('Replay, 2013 Hyundai Sonata as of 2016-04-01:');
for (const s of replay.signals) {
  const next = sonata.recalls.filter((r) => r.date > asOf && r.modes.includes(s.mode)).sort((x, y) => x.date - y.date)[0];
  console.log(`  ${s.label}: ${s.evidenceLine}`);
  if (next) console.log(`    recall ${next.campaign} followed ${Math.round((next.date - Date.parse('2016-03-31')) / 86400000)} days after Telltale first lit it`);
  for (const q of (s.quotes || []).slice(0, 2)) console.log(`    "${q.quote}" (NHTSA complaint ${q.odi})`);
}
