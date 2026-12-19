export default class Resolver {
  constructor() { this.fns = {}; }
  define(name, fn) { this.fns[name] = fn; return this; }
  getDefinitions() { const fns = this.fns; return async ({ call, payload, context }) => fns[call.functionKey]({ payload, context: context || {} }); }
}
