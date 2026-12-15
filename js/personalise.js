// User-specific values (user name, hostname, Wi-Fi name, GitHub name) substituted into commands.
import { load, save, KEYS } from './store.js';

const FIELDS = ['user', 'host', 'wifi', 'github'];
const RULES = {
  user: v => /^[a-z_][a-z0-9_-]{0,31}$/.test(v),
  host: v => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(v),
  wifi: v => v.length >= 1 && v.length <= 32,
  github: v => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(v),
};
const RISKY_WIFI = /["$`\\]/;

let defaults = {};
let languageDefaults = {};
let values = {};

export function init(fixedDefaults) {
  defaults = { ...fixedDefaults };
  const stored = load(KEYS.personal, {});
  values = {};
  for (const name of FIELDS) {
    if (typeof stored[name] === 'string' && RULES[name](stored[name])) values[name] = stored[name];
  }
}

// Defaults that depend on the language (the GitHub placeholder only).
export function setLanguageDefaults(map) { languageDefaults = { ...map }; }

export const fields = () => FIELDS;
export const isCustom = name => name in values;
export const defaultValue = name => languageDefaults[name] ?? defaults[name] ?? '';
export const value = name => values[name] ?? defaultValue(name);

export function validate(name, raw) {
  const v = raw.trim();
  return { value: v, ok: v === '' || RULES[name](v), warn: name === 'wifi' && RISKY_WIFI.test(v) };
}

// Empty input means « use the default ».
export function store(next) {
  values = {};
  for (const name of FIELDS) if (next[name]) values[name] = next[name];
  save(KEYS.personal, values);
}

export function reset() {
  values = {};
  save(KEYS.personal, {});
}

// Raw command text with placeholders replaced: this is exactly what Copy puts in the clipboard.
export function fill(command) {
  return command.replace(/\{\{(\w+)\}\}/g, (m, name) => (FIELDS.includes(name) ? value(name) : m));
}
