// Building blocks of the page: header buttons, dialogs, tables and command blocks.
import { el, svgIcon, ICONS } from './dom.js';
import { setLang, lang, t, get, applyStatic, LANGS } from './i18n.js';
import { rich } from './rich.js';
import * as placeholders from './placeholders.js';
import { copyText, selectNode } from './copy.js';
import { saveRaw, KEYS } from './store.js';

export const $ = id => document.getElementById(id);
export const theme = () => document.documentElement.dataset.theme;

/* ------------------------------------------------------------------ header & dialogs */

// Static texts and the theme / language buttons of the shared header.
export function renderHeaderLabels() {
  applyStatic();
  $('btn-theme-text').textContent = t(`themes.${theme()}`);
  $('btn-theme').setAttribute('aria-label', t('ui.themeLabel', { name: t(`themes.${theme()}`) }));
  const other = LANGS.find(l => l !== lang());
  $('btn-lang-code').textContent = other.toUpperCase();
  $('btn-lang').setAttribute('aria-label', t('ui.languageLabel', { name: get(`languages.${other}`) }));
  $('btn-lang').setAttribute('lang', other);
}

// onChange runs after the theme or the language has changed.
export function wireHeader({ onChange }) {
  $('btn-menu').addEventListener('click', () => openDialog($('toc-drawer'), $('btn-menu')));
  $('btn-theme').addEventListener('click', () => {
    const next = theme() === 'trame' ? 'essaim' : 'trame';
    document.documentElement.dataset.theme = next;
    saveRaw(KEYS.theme, next);
    onChange();
  });
  $('btn-lang').addEventListener('click', async () => {
    const other = LANGS.find(l => l !== lang());
    await setLang(other, true);
    onChange();
  });
  document.querySelector('.skip-link').addEventListener('click', e => {
    e.preventDefault();
    $('main').focus();
  });
}

export function wireDialogs() {
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.addEventListener('click', e => {
      if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
    });
    dialog.addEventListener('close', () => {
      if (dialog.id === 'toc-drawer') $('btn-menu').setAttribute('aria-expanded', 'false');
    });
  });
}

export function openDialog(dialog, trigger) {
  if (dialog.open) return;
  dialog.showModal();
  if (trigger) trigger.setAttribute('aria-expanded', 'true');
}

export function announce(message) {
  const live = $('live');
  live.textContent = '';
  setTimeout(() => { live.textContent = message; }, 50);
}

/* ------------------------------------------------------------------ content blocks */

export function table(data, cls) {
  if (!data) return null;
  return el('div', { class: 'table-wrap' },
    el('table', { class: `table ${cls || ''}` },
      el('thead', null, el('tr', null, data.head.map(h => el('th', { scope: 'col' }, rich(h))))),
      el('tbody', null, data.rows.map(row => el('tr', null, row.map((cell, i) => (i === 0 ? el('th', { scope: 'row' }, rich(cell)) : el('td', null, rich(cell)))))))));
}

// A command from data/guide.json: prompt and ↪ markers are display only; Copy takes the raw text.
export function commandBlock(block, pagePrompt) {
  const prompt = block.p ?? pagePrompt;
  const lines = block.c.split('\n');
  const code = el('code', null, lines.map((line, i) => {
    const cont = block.heredoc && i > 0;
    const parts = [];
    let last = 0;
    for (const m of line.matchAll(/\{\{(\w+)\}\}/g)) {
      if (m.index > last) parts.push(line.slice(last, m.index));
      parts.push(el('span', { class: 'ph' }, placeholders.value(m[1])));
      last = m.index + m[0].length;
    }
    if (last < line.length) parts.push(line.slice(last));
    return el('span', { class: `ln${cont ? ' ln--cont' : ''}${prompt ? '' : ' ln--bare'}`, dataset: { p: cont ? '' : prompt } }, parts);
  }));
  const raw = () => placeholders.fill(block.c);
  const btnText = el('span', { class: 'copy__text' }, t('ui.copy'));
  const button = el('button', {
    type: 'button', class: 'copy', 'aria-label': t('ui.copyAria', { cmd: raw() }),
    onclick: async () => {
      const ok = await copyText(raw());
      if (ok) {
        button.classList.add('is-copied');
        btnText.textContent = t('ui.copied');
        announce(t('ui.copiedLive'));
        setTimeout(() => { button.classList.remove('is-copied'); btnText.textContent = t('ui.copy'); }, 2000);
      } else {
        selectNode(code);
        announce(t('ui.copyFailed'));
      }
    },
  }, svgIcon(ICONS.copy), btnText);
  return el('figure', { class: 'cmd' },
    el('div', { class: 'cmd__box' },
      el('pre', { class: 'cmd__pre', 'aria-label': t('ui.commandAria') }, code),
      button));
}
