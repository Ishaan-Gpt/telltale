// Fetch a reproducible benchmark sample from NHTSA's public API: complaints and recalls per vehicle-year.
// Usage: node bench/fetch_sample.mjs [outDir]   (cached; re-running only fetches what is missing)
import fs from 'node:fs';
import path from 'node:path';

const OUT = process.argv[2] || 'data/nhtsa';
// Best-selling US vehicle lines, three model years each, chosen before looking at any results.
export const LINES = [
  ['FORD', 'F-150', [2015, 2018, 2021]], ['CHEVROLET', 'SILVERADO 1500', [2014, 2016, 2019]], ['RAM', '1500', [2013, 2016, 2019]],
  ['TOYOTA', 'RAV4', [2013, 2016, 2019]], ['HONDA', 'CR-V', [2012, 2015, 2017]], ['TOYOTA', 'CAMRY', [2012, 2015, 2018]],
  ['HONDA', 'CIVIC', [2012, 2014, 2016]], ['NISSAN', 'ROGUE', [2014, 2017, 2019]], ['TOYOTA', 'COROLLA', [2014, 2017, 2020]],
  ['HONDA', 'ACCORD', [2013, 2016, 2018]], ['CHEVROLET', 'EQUINOX', [2012, 2015, 2018]], ['FORD', 'ESCAPE', [2013, 2017, 2020]],
  ['JEEP', 'GRAND CHEROKEE', [2012, 2014, 2017]], ['JEEP', 'CHEROKEE', [2014, 2016, 2019]], ['FORD', 'EXPLORER', [2013, 2016, 2020]],
  ['TOYOTA', 'TACOMA', [2013, 2016, 2019]], ['NISSAN', 'ALTIMA', [2013, 2016, 2019]], ['HYUNDAI', 'SONATA', [2011, 2013, 2015]],
  ['HYUNDAI', 'ELANTRA', [2012, 2014, 2017]], ['KIA', 'OPTIMA', [2011, 2013, 2016]], ['KIA', 'SORENTO', [2012, 2014, 2016]],
  ['HYUNDAI', 'SANTA FE', [2013, 2016, 2019]], ['SUBARU', 'OUTBACK', [2013, 2015, 2018]], ['SUBARU', 'FORESTER', [2014, 2016, 2019]],
  ['TESLA', 'MODEL 3', [2018, 2019, 2021]], ['TESLA', 'MODEL Y', [2020, 2021, 2022]], ['TESLA', 'MODEL S', [2013, 2015, 2017]],
  ['CHEVROLET', 'BOLT EV', [2017, 2019, 2020]], ['CHEVROLET', 'MALIBU', [2013, 2016, 2019]], ['CHEVROLET', 'CRUZE', [2011, 2013, 2016]],
  ['FORD', 'FUSION', [2013, 2014, 2017]], ['FORD', 'FOCUS', [2012, 2014, 2016]], ['DODGE', 'GRAND CARAVAN', [2012, 2015, 2018]],
  ['CHRYSLER', 'PACIFICA', [2017, 2018, 2020]], ['HONDA', 'PILOT', [2012, 2016, 2019]], ['HONDA', 'ODYSSEY', [2011, 2014, 2018]],
  ['TOYOTA', 'HIGHLANDER', [2014, 2017, 2020]], ['NISSAN', 'SENTRA', [2013, 2016, 2019]], ['VOLKSWAGEN', 'JETTA', [2011, 2015, 2019]],
  ['VOLKSWAGEN', 'TIGUAN', [2012, 2018, 2020]], ['MAZDA', 'CX-5', [2014, 2016, 2019]], ['KIA', 'SOUL', [2012, 2015, 2020]],
  ['KIA', 'FORTE', [2012, 2014, 2019]], ['CHEVROLET', 'COBALT', [2005, 2006, 2007]], ['NISSAN', 'PATHFINDER', [2013, 2014, 2017]],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url, file) {
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  let last;
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(90000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      fs.writeFileSync(file, JSON.stringify(d));
      await sleep(300);
      return d;
    } catch (e) { last = e; await sleep(2000 * (i + 1)); }
  }
  console.error('FAIL', url, String(last));
  return { results: [] };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('fetch_sample.mjs')) {
  fs.mkdirSync(OUT, { recursive: true });
  let nc = 0, nr = 0, n = 0;
  for (const [make, model, years] of LINES) {
    for (const y of years) {
      const q = new URLSearchParams({ make, model, modelYear: String(y) });
      const slug = `${make}_${model}_${y}`.replace(/[^A-Z0-9_-]/gi, '_');
      const c = await getJson(`https://api.nhtsa.gov/complaints/complaintsByVehicle?${q}`, path.join(OUT, `c_${slug}.json`));
      const r = await getJson(`https://api.nhtsa.gov/recalls/recallsByVehicle?${q}`, path.join(OUT, `r_${slug}.json`));
      nc += (c.results || []).length; nr += (r.results || []).length; n++;
    }
  }
  console.log(`vehicle-years ${n} · complaints ${nc} · recalls ${nr} -> ${OUT}`);
}
