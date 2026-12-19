// In-memory stand-in for @forge/api: a tiny Jira (projects, issues, labels, JQL by label, comments) and fetch.
export const jira = { issues: [], comments: [], seq: 0, faults: { afterCreate: null, failCreate: false }, calls: 0 };
export const net = { offline: true };
export const route = (strings, ...vals) => strings.reduce((s, str, i) => s + str + (i < vals.length ? encodeURIComponent(vals[i]) : ''), '');
const res = (status, body) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
async function requestJira(path, opts = {}) {
  jira.calls++;
  const url = new URL(path, 'https://example.atlassian.net');
  const p = decodeURIComponent(url.pathname);
  if (p === '/rest/api/3/project/search') return res(200, { values: [{ id: '10000', key: 'TT', name: 'Telltale demo' }] });
  if (p === '/rest/api/3/project/TT') return res(200, { key: 'TT' });
  if (p === '/rest/api/3/issue/createmeta/TT/issuetypes') return res(200, { issueTypes: [{ id: '1', name: 'Task' }, { id: '2', name: 'Bug' }] });
  if (p === '/rest/api/3/issue' && opts.method === 'POST') {
    if (jira.faults.failCreate) return res(500, { error: 'boom' });
    const body = JSON.parse(opts.body);
    const key = `TT-${++jira.seq}`;
    jira.issues.push({ key, ...body.fields });
    if (jira.faults.afterCreate) jira.faults.afterCreate(key); // e.g. throw: the run dies after Jira created it
    return res(201, { key });
  }
  if (p === '/rest/api/3/search/jql') {
    const m = /labels = "([^"]+)"/.exec(url.searchParams.get('jql') || '');
    const hits = jira.issues.filter((i) => m && i.labels.includes(m[1]));
    return res(200, { issues: hits.map((i) => ({ key: i.key })) });
  }
  let m = /^\/rest\/api\/3\/issue\/([A-Z]+-\d+)\/comment$/.exec(p);
  if (m) { jira.comments.push({ key: m[1], body: JSON.parse(opts.body).body }); return res(201, {}); }
  m = /^\/rest\/api\/3\/issue\/([A-Z]+-\d+)$/.exec(p);
  if (m) { const i = jira.issues.find((x) => x.key === m[1]); return i ? res(200, { key: i.key, fields: { labels: i.labels, summary: i.summary } }) : res(404, {}); }
  return res(404, { error: `mock has no route for ${p}` });
}
export async function fetch(url, opts) {
  if (net.offline) throw new Error('network off in tests');
  return globalThis.fetch(url, opts);
}
const api = { asApp: () => ({ requestJira }), asUser: () => ({ requestJira }) };
export default api;
