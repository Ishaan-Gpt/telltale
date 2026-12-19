// NHTSA public API access from Forge (egress declared in manifest.yml), with bundled snapshots as a fallback so
// the demo lines keep working if the API is slow or down while judges test the app.
import { fetch } from '@forge/api';
import { normalizeComplaint, normalizeRecall, lineId } from './core/normalize.js';
import { compact } from './core/line.js';
import SONATA from './data/snapshots/HYUNDAI_SONATA_2013.json';
import OPTIMA from './data/snapshots/KIA_OPTIMA_2013.json';
import BOLT from './data/snapshots/CHEVROLET_BOLT_EV_2019.json';
import FUSION from './data/snapshots/FORD_FUSION_2014.json';

const BASE = 'https://api.nhtsa.gov';
export const SNAPSHOTS = Object.fromEntries([SONATA, OPTIMA, BOLT, FUSION].map((s) => [s.line, s]));
export const DEMO_LINES = Object.values(SNAPSHOTS).map(({ line, make, model, year }) => ({ id: line, make, model, year }));

async function getJson(path, timeoutMs = 60000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${BASE}${path}`, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`api.nhtsa.gov answered HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Complaints and recalls for one vehicle line (make, model, model year).
 * @returns {Promise<{line:string, complaints:any[], recalls:any[], source:'api.nhtsa.gov'|'bundled snapshot', note?:string}>}
 */
export async function fetchLine({ make, model, year }) {
  const id = lineId(make, model, year);
  const q = `make=${encodeURIComponent(make)}&model=${encodeURIComponent(model)}&modelYear=${encodeURIComponent(year)}`;
  try {
    const [c, r] = await Promise.all([getJson(`/complaints/complaintsByVehicle?${q}`), getJson(`/recalls/recallsByVehicle?${q}`)]);
    const complaints = (c.results || []).map((x) => compact(normalizeComplaint(x, id))).filter((x) => x.filed != null);
    const recalls = (r.results || []).map((x) => normalizeRecall(x, id)).map(({ text, ...rest }) => rest);
    return { line: id, complaints, recalls, source: 'api.nhtsa.gov' };
  } catch (e) {
    const snap = SNAPSHOTS[id];
    if (!snap) throw e;
    return { line: id, complaints: snap.complaints, recalls: snap.recalls, source: 'bundled snapshot', note: `api.nhtsa.gov failed (${e.message}); used the snapshot from ${snap.fetched}` };
  }
}

export async function listMakes(year) {
  const d = await getJson(`/products/vehicle/makes?modelYear=${encodeURIComponent(year)}&issueType=c`, 20000);
  return (d.results || []).map((x) => x.make).filter(Boolean).sort();
}

export async function listModels(year, make) {
  const d = await getJson(`/products/vehicle/models?modelYear=${encodeURIComponent(year)}&make=${encodeURIComponent(make)}&issueType=c`, 20000);
  return [...new Set((d.results || []).map((x) => x.model).filter(Boolean))].sort();
}
