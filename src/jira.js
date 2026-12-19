// Jira work items for signals: exactly one per signal, with the evidence written into the description.
import api, { route } from '@forge/api';
import { claimSignal, completeSignal, getSignalRecord, releaseSignal, slug } from './store.js';

export const signalId = (line, mode) => `${line}|${mode}`;
export const signalLabel = (sigId) => `telltale-${slug(sigId).toLowerCase()}`.slice(0, 255);

export async function listProjects() {
  const res = await api.asApp().requestJira(route`/rest/api/3/project/search?maxResults=50&orderBy=name`);
  if (!res.ok) throw new Error(`Jira project search failed: HTTP ${res.status}`);
  const d = await res.json();
  return (d.values || []).map((p) => ({ key: p.key, name: p.name, id: p.id }));
}

export async function pickIssueType(projectKey) {
  const res = await api.asApp().requestJira(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`);
  if (!res.ok) throw new Error(`Jira issue types failed: HTTP ${res.status}`);
  const d = await res.json();
  const types = (d.issueTypes || d.values || []).filter((t) => !t.subtask);
  const pref = ['Bug', 'Task', 'Story'];
  return (pref.map((n) => types.find((t) => t.name === n)).find(Boolean) || types[0] || {}).id;
}

const txt = (text, marks) => ({ type: 'text', text: String(text), ...(marks ? { marks } : {}) });
const para = (...content) => ({ type: 'paragraph', content });
const cell = (content, header = false) => ({ type: header ? 'tableHeader' : 'tableCell', content: [para(...(Array.isArray(content) ? content : [txt(content || ' ')]))] });

/** The work item description: the evidence line, the numbers, the drivers' own words, and how it was decided. */
export function evidenceAdf({ vehicle, signal, analysisAsOf, replay }) {
  const s = signal;
  const rows = [
    ['Failure mode', s.label],
    ['Vehicle', vehicle],
    ['Reports', `${s.stats.n} distinct reports (${s.distinctIncidents} distinct incident dates) of ${s.stats.lineTotal} complaints for this vehicle`],
    ['Disproportionality', `PRR ${s.stats.prr === Infinity ? '∞' : s.stats.prr.toFixed(1)} · χ² ${s.stats.chi2.toFixed(1)} (${s.window})`],
    ['Severity', `${s.severity.fire} fires · ${s.severity.crash} crashes · ${s.severity.injuries} injuries · ${s.severity.deaths} deaths`],
    ['Most-named component', `${s.component} (${Math.round(s.componentShare * 100)}% of reports)`],
    ['First evidence', s.firstEvidenceAt],
    ['Lit', replay ? `${analysisAsOf} (replay of public data)` : analysisAsOf],
  ];
  return {
    version: 1,
    type: 'doc',
    content: [
      para(txt('Telltale lit: ', [{ type: 'strong' }]), txt(s.evidenceLine)),
      { type: 'table', attrs: { isNumberColumnEnabled: false, layout: 'default' }, content: rows.map(([k, v]) => ({ type: 'tableRow', content: [cell(k, true), cell(v)] })) },
      { type: 'heading', attrs: { level: 3 }, content: [txt("In the drivers' own words")] },
      { type: 'table', attrs: { isNumberColumnEnabled: false, layout: 'default' }, content: [
        { type: 'tableRow', content: [cell('NHTSA ODI', true), cell('Filed', true), cell('Quote (verbatim)', true), cell('Outcome', true)] },
        ...s.quotes.slice(0, 6).map((q) => ({ type: 'tableRow', content: [cell(String(q.odi)), cell(q.filed), cell(q.quote), cell([q.deaths ? `${q.deaths} dead` : '', q.injuries ? `${q.injuries} injured` : '', q.fire ? 'fire' : '', q.crash ? 'crash' : ''].filter(Boolean).join(', ') || '—')] })),
      ] },
      { type: 'heading', attrs: { level: 3 }, content: [txt('How Telltale decided')] },
      para(txt(`Wide net: n ≥ 3, PRR ≥ 2 and χ² ≥ 4 against every other vehicle in the reference set (the Evans criteria used in drug-safety signal detection). Verifier: at least 3 verbatim quotes, 2 distinct incident dates, and a safety consequence. Every quote above appears word for word in the complaint with that ODI number at nhtsa.gov.`)),
      para(txt('If you decide this is a safety defect, press "Defect determined" in the Telltale panel: 49 CFR 573.6 gives 5 business days to file the Part 573 report.')),
    ],
  };
}

/**
 * Create the work item for a signal exactly once. Safe to call again after a crash at any point:
 * the KVS claim (FAIL_IF_EXISTS) stops a second creator, and a stale claim is resolved by searching the label.
 */
export async function ensureIssue({ projectKey, issueTypeId, line, vehicle, signal, analysisAsOf, replay = false }) {
  const sigId = signalId(line, signal.mode) + (replay ? '|replay' : '');
  const label = signalLabel(sigId);
  const rec = await getSignalRecord(sigId);
  if (rec?.state === 'created') return { sigId, issueKey: rec.issueKey, created: false };
  if (rec?.state === 'creating') {
    const found = await findByLabel(label);
    if (found) { await completeSignal(sigId, { issueKey: found, line, mode: signal.mode, replay, adopted: true }); return { sigId, issueKey: found, created: false, adopted: true }; }
    if (Date.now() - rec.at < 120000) return { sigId, issueKey: null, created: false, pending: true }; // another run is mid-create
    await releaseSignal(sigId); // stale claim from a killed run that never created the item
  }
  if (!(await claimSignal(sigId, { line, mode: signal.mode, replay }))) return { sigId, issueKey: null, created: false, pending: true };
  const body = {
    fields: {
      project: { key: projectKey },
      issuetype: { id: issueTypeId },
      summary: `${replay ? '[Replay] ' : ''}Safety signal: ${vehicle} · ${signal.label}`.slice(0, 250),
      labels: ['telltale', label, ...(replay ? ['telltale-replay'] : [])],
      description: evidenceAdf({ vehicle, signal, analysisAsOf, replay }),
    },
  };
  const res = await api.asApp().requestJira(route`/rest/api/3/issue`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) {
    await releaseSignal(sigId);
    throw new Error(`Jira create failed: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
  }
  const { key } = await res.json();
  await completeSignal(sigId, { issueKey: key, line, mode: signal.mode, replay, at: Date.now() });
  return { sigId, issueKey: key, created: true };
}

export async function findByLabel(label) {
  const jql = `labels = "${label}" ORDER BY created ASC`;
  const res = await api.asApp().requestJira(route`/rest/api/3/search/jql?jql=${jql}&maxResults=1&fields=key`);
  if (!res.ok) return null;
  const d = await res.json();
  return d.issues?.[0]?.key || null;
}

export async function getIssueLabels(issueKey) {
  const res = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}?fields=labels,summary,created`);
  if (!res.ok) return null;
  const d = await res.json();
  return { labels: d.fields?.labels || [], summary: d.fields?.summary, created: d.fields?.created };
}

export async function addComment(issueKey, text) {
  await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: { version: 1, type: 'doc', content: [para(txt(text))] } }),
  });
}
