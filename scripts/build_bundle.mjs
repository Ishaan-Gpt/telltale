// Build the data bundled into the Forge app:
//  - src/data/background.json: failure-mode counts across every vehicle line in the benchmark corpus (the "other
//    vehicles" side of the PRR when a line is analysed inside Jira)
//  - src/data/snapshots/<line>.json: compact complaints + recalls for the demo lines, used when api.nhtsa.gov is
//    unreachable (judging runs into February 2027) and by the local demo.
// Usage: node scripts/build_bundle.mjs [dataDir]
import fs from 'node:fs';
import path from 'node:path';
import { normalizeComplaint, normalizeRecall, lineId, iso } from '../src/core/normalize.js';
import { distinctReports } from '../src/core/detector.js';
import { compact } from '../src/core/line.js';

const DATA = process.argv[2] || 'data/nhtsa';
export const DEMO = [['HYUNDAI', 'SONATA', 2013], ['KIA', 'OPTIMA', 2013], ['CHEVROLET', 'BOLT EV', 2019], ['FORD', 'FUSION', 2014]];
const slug = (make, model, y) => `${make}_${model}_${y}`.replace(/[^A-Z0-9_-]/gi, '_');

const bg = { total: 0, byMode: {}, lines: 0, through: 0 };
for (const f of fs.readdirSync(DATA).filter((f) => f.startsWith('c_'))) {
  const raw = JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')).results || [];
  const list = distinctReports(raw.map((x) => normalizeComplaint(x, 'x')).filter((c) => c.filed != null));
  bg.lines++;
  bg.total += list.length;
  for (const c of list) { bg.through = Math.max(bg.through, c.filed); for (const t of c.modes) bg.byMode[t.mode] = (bg.byMode[t.mode] || 0) + 1; }
}
fs.mkdirSync('src/data/snapshots', { recursive: true });
fs.writeFileSync('src/data/background.json', JSON.stringify({ ...bg, through: iso(bg.through) }, null, 1));
console.log(`background: ${bg.lines} lines, ${bg.total} complaints, through ${iso(bg.through)}`);

const index = [];
for (const [make, model, y] of DEMO) {
  const s = slug(make, model, y);
  const c = JSON.parse(fs.readFileSync(path.join(DATA, `c_${s}.json`), 'utf8')).results || [];
  const r = JSON.parse(fs.readFileSync(path.join(DATA, `r_${s}.json`), 'utf8')).results || [];
  const id = lineId(make, model, y);
  const snap = {
    line: id, make, model, year: y, fetched: new Date().toISOString().slice(0, 10), source: 'api.nhtsa.gov',
    complaints: c.map((x) => compact(normalizeComplaint(x, id))).filter((x) => x.filed != null),
    recalls: r.map((x) => normalizeRecall(x, id)).map(({ text, ...rest }) => rest),
  };
  fs.writeFileSync(`src/data/snapshots/${s}.json`, JSON.stringify(snap));
  index.push({ line: id, make, model, year: y, file: `${s}.json`, complaints: snap.complaints.length, recalls: snap.recalls.length });
  console.log(`snapshot ${id}: ${snap.complaints.length} complaints, ${snap.recalls.length} recalls, ${(fs.statSync(`src/data/snapshots/${s}.json`).size / 1024).toFixed(0)} KB`);
}
fs.writeFileSync('src/data/snapshots/index.json', JSON.stringify(index, null, 1));
