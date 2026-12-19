// In-memory stand-in for @forge/kvs with the same calls Telltale uses, plus fault injection for chaos tests.
export const db = new Map();
export const faults = { beforeSet: null };
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
export const WhereConditions = { beginsWith: (value) => ({ condition: 'BEGINS_WITH', values: [value] }) };
export const kvs = {
  async get(key) { return clone(db.get(key)); },
  async set(key, value, opts = {}) {
    if (faults.beforeSet) faults.beforeSet(key, value);
    if (opts.keyPolicy === 'FAIL_IF_EXISTS' && db.has(key)) { const e = new Error('KEY_ALREADY_EXISTS'); e.code = 'KEY_ALREADY_EXISTS'; throw e; }
    if (Buffer.byteLength(JSON.stringify(value)) > 240 * 1024) throw new Error(`value for ${key} is over 240 KiB`);
    db.set(key, clone(value));
  },
  async delete(key) { db.delete(key); },
  query() {
    let prefix = '', limit = 100, cursor = 0;
    const q = {
      where(_p, c) { prefix = c.values[0]; return q; },
      limit(n) { limit = n; return q; },
      cursor(c) { cursor = Number(c); return q; },
      async getMany() {
        const keys = [...db.keys()].filter((k) => k.startsWith(prefix)).sort();
        const page = keys.slice(cursor, cursor + limit);
        return { results: page.map((key) => ({ key, value: clone(db.get(key)) })), nextCursor: cursor + limit < keys.length ? String(cursor + limit) : undefined };
      },
    };
    return q;
  },
};
export default kvs;
