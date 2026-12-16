// Ticked steps, kept in localStorage as a list of step ids.
import { load, save, KEYS } from './store.js';

let done = new Set();
let counted = [];
let key = KEYS.progress;
const listeners = new Set();

// storageKey: the express version keeps its own progress.
export function init(stepIds, storageKey = KEYS.progress) {
  counted = stepIds;
  key = storageKey;
  const stored = load(key, []);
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
  save(key, [...done]);
  listeners.forEach(fn => fn());
}
