import { loadRaw, saveRaw, KEYS } from './store.js';

export const LANGS = ['fr', 'en'];
const cache = {};
let current = 'en';
let dict = {};
let base = '';

// Path from the current page to the site root ('../' for express/).
export function setBase(path) { base = path; }

export function detectLang() {
  const saved = loadRaw(KEYS.lang);
  if (LANGS.includes(saved)) return saved;
  const prefs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
  return prefs.some(l => String(l).toLowerCase().startsWith('fr')) ? 'fr' : 'en';
}

export async function setLang(lang, persist = false) {
  if (!LANGS.includes(lang)) lang = 'en';
  if (!cache[lang]) {
    const res = await fetch(`${base}i18n/${lang}.json`);
    if (!res.ok) throw new Error(`i18n/${lang}.json: HTTP ${res.status}`);
    cache[lang] = await res.json();
  }
  current = lang;
  dict = cache[lang];
  if (persist) saveRaw(KEYS.lang, lang);
  document.documentElement.lang = lang;
  return dict;
}

export const lang = () => current;

// Raw value at a dotted key (string, array or object), or undefined.
export function get(key) {
  let node = dict;
  for (const part of key.split('.')) {
    if (node == null || typeof node !== 'object') return undefined;
    node = node[part];
  }
  return node;
}

// String lookup with {name} interpolation; a missing key shows the key itself, loudly.
export function t(key, vars) {
  const value = get(key);
  if (typeof value !== 'string') {
    console.warn(`Missing i18n key: ${key}`);
    return key;
  }
  return vars ? value.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m)) : value;
}

// Fill static elements of index.html: data-i18n (text) and data-i18n-label (aria-label + title).
export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-label]').forEach(el => {
    const label = t(el.dataset.i18nLabel);
    el.setAttribute('aria-label', label);
    el.title = label;
  });
}
