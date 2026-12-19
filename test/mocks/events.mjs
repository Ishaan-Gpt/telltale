export const pushed = [];
export class Queue {
  constructor({ key }) { this.key = key; }
  async push(events) { const list = Array.isArray(events) ? events : [events]; pushed.push(...list.map((e) => ({ queue: this.key, ...e }))); return { jobId: `job-${pushed.length}` }; }
}
