// localStorage access that never throws (private mode, disabled storage, quota).
export function loadRaw(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function saveRaw(key, value) {
  try { localStorage.setItem(key, value); } catch { /* session only */ }
}

export const KEYS = {
  theme: 'zig.theme.v1',
  lang: 'zig.lang.v1',
};
