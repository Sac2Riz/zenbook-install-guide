// Minimal, safe inline markup for translated strings. Everything becomes DOM nodes built with
// textContent; no string is ever parsed as HTML.
//   `code`  **bold**  *em*  [label](https://… or #/…)  {{user}} placeholder
import { el } from './dom.js';
import { t } from './i18n.js';
import { value as personalValue } from './personalise.js';

const TOKEN = /(`[^`]+`)|(\*\*.+?\*\*)|(\*[^*\s][^*]*\*)|(\[[^\]]+\]\([^)\s]+\))|(\{\{(\w+)\}\})/g;

export function rich(text) {
  const frag = document.createDocumentFragment();
  if (typeof text !== 'string') return frag;
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > last) frag.append(text.slice(last, m.index));
    const [whole, code, bold, em, link, , token] = m;
    if (code) frag.append(el('code', null, withPlaceholders(code.slice(1, -1))));
    else if (bold) frag.append(el('strong', null, rich(bold.slice(2, -2))));
    else if (em) frag.append(el('em', null, rich(em.slice(1, -1))));
    else if (link) frag.append(makeLink(link));
    else if (token) frag.append(placeholder(token));
    else frag.append(whole);
    last = m.index + whole.length;
  }
  if (last < text.length) frag.append(text.slice(last));
  return frag;
}

// Inside `code`, only placeholders are interpreted.
function withPlaceholders(text) {
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(/\{\{(\w+)\}\}/g)) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(placeholder(m[1]));
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export function placeholder(name) {
  return el('span', { class: 'ph', dataset: { ph: name }, title: t('ui.placeholder') }, personalValue(name));
}

function makeLink(source) {
  const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(source);
  const [, label, href] = m;
  if (href.startsWith('#/')) return el('a', { href }, rich(label));
  if (!/^https:\/\//.test(href)) return document.createTextNode(label);
  return externalLink(href, rich(label));
}

export function externalLink(href, content, cls) {
  return el('a', { href, class: cls, target: '_blank', rel: 'noopener noreferrer' },
    content, el('span', { class: 'visually-hidden' }, ' ', t('ui.external')));
}
