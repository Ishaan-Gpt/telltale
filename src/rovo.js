// Rovo actions (also served to outside AI clients through the rovo:mcp module). Each returns plain JSON that
// carries its own evidence, so an agent can quote the drivers' words and the numbers without guessing.
import * as store from './store.js';
import * as svc from './service.js';
import { MODES } from './core/modes.js';
import { selfTest } from './selftest.js';

/** Accept "HYUNDAI|SONATA|2013", "2013 Hyundai Sonata" or "sonata 2013" for a watched line. */
async function resolveLine(input) {
  const lines = await store.getLines();
  if (!input) return null;
  const raw = String(input).trim();
  const exact = lines.find((l) => l.id.toLowerCase() === raw.toLowerCase());
  if (exact) return exact;
  const words = raw.toLowerCase().split(/[\s|,]+/).filter(Boolean);
  const scored = lines.map((l) => {
    const hay = `${l.year} ${l.make} ${l.model}`.toLowerCase();
    return { l, hit: words.filter((w) => hay.includes(w)).length };
  }).filter((x) => x.hit > 0).sort((a, b) => b.hit - a.hit);
  return scored[0]?.l || null;
}

function resolveMode(input) {
  if (!input) return null;
  const q = String(input).toLowerCase();
  return (MODES.find((m) => m.key === q) || MODES.find((m) => m.label.toLowerCase().includes(q)) || MODES.find((m) => q.includes(m.key.replace('_', ' '))))?.key || null;
}

const safe = (fn) => async (payload, context) => {
  try {
    return await fn(payload || {}, context);
  } catch (e) {
    return { error: String(e.message || e) };
  }
};

export const rovoListSignals = safe(async ({ vehicle, status }) => {
  const line = vehicle ? await resolveLine(vehicle) : null;
  if (vehicle && !line) return { error: `Telltale is not watching "${vehicle}". Watched: ${(await store.getLines()).map(svc.vehicleName).join(', ') || 'none yet'}` };
  const list = await svc.listSignals({ lineId: line?.id, status: status || undefined });
  return {
    watching: (await store.getLines()).map((l) => ({ vehicle: svc.vehicleName(l), lineId: l.id, complaints: l.complaints ?? null, syncedAt: l.syncedAt || null })),
    signals: list.map((s) => ({ vehicle: s.vehicle, lineId: s.line, failure: s.label, mode: s.mode, status: s.status, evidence: s.evidenceLine, lit: s.lit, workItem: s.issueKey || null, recall: s.knownRecall || s.recall || null, leadDays: s.leadDays ?? null, reasons: s.reasons || null })),
  };
});

export const rovoGetTimeline = safe(async ({ vehicle, failure }) => {
  const line = await resolveLine(vehicle);
  if (!line) return { error: `Telltale is not watching "${vehicle}"` };
  const mode = resolveMode(failure);
  if (!mode) return { error: `Unknown failure "${failure}". Known: ${MODES.map((m) => m.key).join(', ')}` };
  const t = await svc.getTimeline({ lineId: line.id, mode });
  const recent = t.monthly.filter((m) => m.count > 0).slice(-24);
  return {
    vehicle: t.vehicle, failure: t.signal?.label || mode, stage: t.signal?.stage || 'below', evidence: t.signal?.evidenceLine || null,
    quotes: (t.signal?.quotes || []).slice(0, 4).map((q) => ({ odi: q.odi, filed: q.filed, quote: q.quote })),
    firstLit: t.firstLit, firstRefused: t.firstRefused, recalls: t.recalls, monthsWithReports: recent,
  };
});

export const rovoReplay = safe(async ({ vehicle, date }) => {
  const line = await resolveLine(vehicle);
  if (!line) return { error: `Telltale is not watching "${vehicle}"` };
  const r = await svc.replay(line.id, date);
  return {
    vehicle: svc.vehicleName(line), asOf: r.asOf, complaintsSoFar: r.complaintsSoFar,
    wouldHaveFlagged: r.signals.map((s) => ({ failure: s.label, evidence: s.evidenceLine, recallThatFollowed: s.cameTrue })),
    alreadyRecalled: r.known.map((s) => ({ failure: s.label, recall: s.knownRecall })),
    refused: r.refused.map((s) => ({ failure: s.label, reasons: s.reasons })),
    recallsStillToCome: r.upcoming,
  };
});

export const rovoAddLine = safe(async ({ make, model, year }) => {
  const added = await svc.addLines([{ make, model, year }]);
  return added.length ? { added: added.map((l) => l.vehicle), note: 'Telltale is fetching its public complaints now; signals appear within a minute or two.' } : { added: [], note: 'Already on the watchlist.' };
});

export const rovoBenchmark = safe(async () => svc.benchmark);

export const rovoSelfTest = safe(async () => selfTest());
