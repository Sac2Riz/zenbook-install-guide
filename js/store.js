// localStorage wrapper: never throws (private mode, disabled storage, quota).
const memory = new Map();

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return memory.has(key) ? memory.get(key) : fallback;
    return JSON.parse(raw);
  } catch {
    return memory.has(key) ? memory.get(key) : fallback;
  }
}

export function save(key, value) {
  memory.set(key, value);
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* session only */ }
}

export function loadRaw(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function saveRaw(key, value) {
  try { localStorage.setItem(key, value); } catch { /* session only */ }
}

export const KEYS = {
  progress: 'zig.progress.v1',
  expressProgress: 'zig.progress.express.v1',
  personal: 'zig.personal.v1',
  theme: 'zig.theme.v1',
  lang: 'zig.lang.v1',
};
