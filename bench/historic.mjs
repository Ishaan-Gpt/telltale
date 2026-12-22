// Replay Telltale month by month on one vehicle line from the fetched NHTSA data, as if it had been running then.
// Usage: node bench/historic.mjs . CHEVROLET COBALT 2005   (needs data/nhtsa from `npm run fetch`)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [repo, make, model, year] = process.argv.slice(2);
const imp = (p) => import(pathToFileURL(path.join(repo, p)).href);
const { normalizeComplaint, normalizeRecall } = await imp('src/core/normalize.js');
const { evaluateLine, monthEnds } = await imp('src/core/detector.js');
const read = (p) => JSON.parse(fs.readFileSync(path.join(repo, p), 'utf8'));
const background = read('src/data/background.json');
const line = { make, model, year: Number(year) };
const tag = `${make}_${model}_${year}`;
const complaints = read(`data/nhtsa/c_${tag}.json`).results.map((c) => normalizeComplaint(c, line)).filter((c) => c.filed);
const recalls = read(`data/nhtsa/r_${tag}.json`).results.map((r) => normalizeRecall(r, line));
console.log(`${year} ${make} ${model}: ${complaints.length} complaints, ${recalls.length} recalls`);
for (const r of recalls.sort((a, b) => a.date - b.date)) console.log(`  recall ${r.campaign} ${new Date(r.date).toISOString().slice(0, 10)} modes=[${r.modes}] ${String(r.component || '').slice(0, 60)}`);
const first = {};
const start = Math.min(...complaints.map((c) => c.filed));
const end = Math.max(...recalls.map((r) => r.date), start);
for (const t of monthEnds(start, end)) {
  const out = evaluateLine({ complaints, recalls, asOf: t, background });
  for (const s of out.signals) if (!first[s.mode]) first[s.mode] = { t, s };
}
for (const [mode, { t, s }] of Object.entries(first)) {
  const next = recalls.filter((r) => r.date > t && r.modes.includes(mode)).sort((a, b) => a.date - b.date)[0];
  const lead = next ? Math.round((next.date - t) / 86400000) : null;
  console.log(`LIT ${mode} on ${new Date(t).toISOString().slice(0, 10)} | ${s.evidenceLine}`);
  console.log(`    next recall for it: ${next ? next.campaign + ' ' + new Date(next.date).toISOString().slice(0, 10) + ' -> ' + lead + ' days later' : 'none'}`);
  for (const q of (s.quotes || []).slice(0, 2)) console.log(`    "${q.quote}" (ODI ${q.odi})`);
}
