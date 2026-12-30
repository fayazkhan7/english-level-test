export function createResultId() {
  const unique = globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2, 12);
  return `result_${Date.now()}_${unique}`;
}