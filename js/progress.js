// Ticked steps, kept in localStorage as a list of step ids.
import { load, save, KEYS } from './store.js';

let done = new Set();
let counted = [];
const listeners = new Set();

export function init(stepIds) {
  counted = stepIds;
  const stored = load(KEYS.progress, []);
  done = new Set(Array.isArray(stored) ? stored.filter(id => counted.includes(id)) : []);
}

export const isDone = id => done.has(id);
export const total = () => counted.length;
export const count = () => done.size;
export const firstUndone = () => counted.find(id => !done.has(id)) ?? null;
export const onChange = fn => listeners.add(fn);

export function set(id, value) {
  if (value) done.add(id); else done.delete(id);
  persist();
}

export function reset() {
  done.clear();
  persist();
}

function persist() {
  save(KEYS.progress, [...done]);
  listeners.forEach(fn => fn());
}
