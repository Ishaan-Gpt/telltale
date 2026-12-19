// Forge KVS storage: config, watchlist, complaint chunks per line, analyses, and the exactly-once signal ledger.
import { kvs, WhereConditions } from '@forge/kvs';

const CHUNK_BYTES = 200 * 1024; // KVS values are capped at 240 KiB; leave headroom
export const slug = (id) => String(id).replace(/[^A-Za-z0-9_-]/g, '_');

export const getConfig = async () => (await kvs.get('config')) || {};
export const setConfig = (cfg) => kvs.set('config', cfg);

export const getLines = async () => (await kvs.get('lines')) || [];
export const setLines = (lines) => kvs.set('lines', lines);

export async function updateLine(id, patch) {
  const lines = await getLines();
  const i = lines.findIndex((l) => l.id === id);
  if (i < 0) return null;
  lines[i] = { ...lines[i], ...patch };
  await setLines(lines);
  return lines[i];
}

/** Split a list into parts whose JSON stays under maxBytes each (KVS values are capped at 240 KiB). */
export function chunkBySize(list, maxBytes = CHUNK_BYTES) {
  const parts = [];
  let cur = [];
  let size = 2;
  for (const item of list) {
    const n = Buffer.byteLength(JSON.stringify(item), 'utf8') + 1;
    if (cur.length && size + n > maxBytes) { parts.push(cur); cur = []; size = 2; }
    cur.push(item);
    size += n;
  }
  if (cur.length) parts.push(cur);
  return parts;
}

export async function saveComplaints(id, complaints, recalls, source) {
  const s = slug(id);
  const old = (await kvs.get(`line:${s}:meta`)) || { chunks: 0 };
  const parts = chunkBySize(complaints);
  const chunks = parts.length;
  for (let i = 0; i < chunks; i++) await kvs.set(`line:${s}:c:${i}`, parts[i]);
  for (let i = chunks; i < old.chunks; i++) await kvs.delete(`line:${s}:c:${i}`);
  await kvs.set(`line:${s}:meta`, { chunks, recalls, source, savedAt: new Date().toISOString() });
}

export async function loadComplaints(id) {
  const s = slug(id);
  const meta = await kvs.get(`line:${s}:meta`);
  if (!meta) return null;
  const parts = await Promise.all(Array.from({ length: meta.chunks }, (_, i) => kvs.get(`line:${s}:c:${i}`)));
  return { complaints: parts.flat().filter(Boolean), recalls: meta.recalls, source: meta.source, savedAt: meta.savedAt };
}

export const saveAnalysis = (id, a) => kvs.set(`line:${slug(id)}:analysis`, a);
export const loadAnalysis = (id) => kvs.get(`line:${slug(id)}:analysis`);

export async function deleteLine(id) {
  const s = slug(id);
  const meta = await kvs.get(`line:${s}:meta`);
  for (let i = 0; i < (meta?.chunks || 0); i++) await kvs.delete(`line:${s}:c:${i}`);
  await kvs.delete(`line:${s}:meta`);
  await kvs.delete(`line:${s}:analysis`);
}

// ---- signal ledger: one Jira work item per signal, even if a run is killed half-way.
export const signalKey = (sigId) => `signal:${slug(sigId)}`;
export const getSignalRecord = (sigId) => kvs.get(signalKey(sigId));

/** Claim the right to create the work item. Returns false if someone already claimed it. */
export async function claimSignal(sigId, info) {
  try {
    await kvs.set(signalKey(sigId), { state: 'creating', at: Date.now(), ...info }, { keyPolicy: 'FAIL_IF_EXISTS' });
    return true;
  } catch (e) {
    return false;
  }
}
export const completeSignal = (sigId, rec) => kvs.set(signalKey(sigId), { state: 'created', ...rec });
export const releaseSignal = (sigId) => kvs.delete(signalKey(sigId));

export async function listSignalRecords() {
  const out = [];
  let cursor;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith('signal:')).limit(100);
    if (cursor) q = q.cursor(cursor);
    const page = await q.getMany();
    out.push(...page.results.map((r) => ({ key: r.key, ...r.value })));
    cursor = page.nextCursor;
  } while (cursor);
  return out;
}
