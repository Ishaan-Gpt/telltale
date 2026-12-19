// Node module hooks for tests: send @forge/* to the in-memory mocks, and let JSON files be imported like webpack does.
const MOCKS = { '@forge/kvs': 'kvs.mjs', '@forge/api': 'api.mjs', '@forge/events': 'events.mjs', '@forge/resolver': 'resolver.mjs' };
export async function resolve(specifier, context, next) {
  if (MOCKS[specifier]) return { url: new URL(`./mocks/${MOCKS[specifier]}`, import.meta.url).href, shortCircuit: true };
  return next(specifier, context);
}
export async function load(url, context, next) {
  if (url.endsWith('.json') && !context.importAttributes?.type) {
    const { readFile } = await import('node:fs/promises');
    const text = await readFile(new URL(url), 'utf8');
    return { format: 'module', source: `export default ${text};`, shortCircuit: true };
  }
  return next(url, context);
}
