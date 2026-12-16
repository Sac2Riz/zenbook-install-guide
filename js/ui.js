// Building blocks shared by the full guide (app.js) and the express version (express.js):
// header buttons, dialogs, callouts, tables and command blocks.
import { el, svgIcon, ICONS } from './dom.js';
import { setLang, lang, t, get, applyStatic, LANGS } from './i18n.js';
import { rich } from './rich.js';
import * as personal from './personalise.js';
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
export function wireHeader({ onChange, onPersonalSaved }) {
  $('btn-menu').addEventListener('click', () => openDialog($('toc-drawer'), $('btn-menu')));
  // The express version has no Keyboard or Personalise button.
  $('btn-keyboard')?.addEventListener('click', () => openDialog($('dlg-keyboard')));
  $('btn-personal')?.addEventListener('click', () => { renderPersonalDialog(onPersonalSaved); openDialog($('dlg-personal')); });
  $('btn-theme').addEventListener('click', () => {
    const next = theme() === 'trame' ? 'essaim' : 'trame';
    document.documentElement.dataset.theme = next;
    saveRaw(KEYS.theme, next);
    onChange();
  });
  $('btn-lang').addEventListener('click', async () => {
    const other = LANGS.find(l => l !== lang());
    await setLang(other, true);
    personal.setLanguageDefaults({ github: t('personal.github.default') });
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

export function renderKeyboardDialog() {
  $('dlg-keyboard-body').replaceChildren(
    el('p', null, t('ui.keyboardIntro')),
    keyTable(),
    callout('note', t('ui.note'), rich(t('ui.keyboardOneLine'))),
    callout('note', t('ui.note'), rich(t('ui.keyboardContinuation'))),
  );
}

export function renderPersonalDialog(onSaved) {
  const body = $('dlg-personal-body');
  const inputs = {};
  const fieldNodes = personal.fields().map(name => {
    const id = `personal-${name}`;
    const input = el('input', {
      id, name, type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
      placeholder: personal.defaultValue(name), 'aria-describedby': `${id}-hint ${id}-error`,
    });
    if (personal.isCustom(name)) input.value = personal.value(name);
    inputs[name] = input;
    const error = el('p', { class: 'field__error', id: `${id}-error`, hidden: true }, t(`personal.${name}.error`));
    const warning = name === 'wifi' ? el('p', { class: 'field__warning', hidden: true }, t('personal.wifi.warning')) : null;
    const check = () => {
      const v = personal.validate(name, input.value);
      error.hidden = v.ok;
      input.setAttribute('aria-invalid', String(!v.ok));
      if (warning) warning.hidden = !v.warn;
      return v;
    };
    input.addEventListener('input', check);
    input.check = check;
    return el('div', { class: 'field' },
      el('label', { for: id }, t(`personal.${name}.label`)),
      input,
      el('p', { class: 'field__hint', id: `${id}-hint` }, t(`personal.${name}.hint`)),
      error, warning);
  });
  const save = el('button', { type: 'submit', class: 'btn btn--primary' }, t('ui.personalSave'));
  const reset = el('button', {
    type: 'button', class: 'btn',
    onclick: () => { personal.reset(); Object.values(inputs).forEach(i => { i.value = ''; i.check(); }); afterSave(); },
  }, t('ui.personalReset'));
  body.replaceChildren(el('p', null, t('ui.personalIntro')), ...fieldNodes, el('div', { class: 'dialog__actions' }, save, reset));

  const form = $('personal-form');
  form.onsubmit = e => {
    e.preventDefault();
    const checks = Object.fromEntries(Object.entries(inputs).map(([name, input]) => [name, input.check()]));
    if (Object.values(checks).some(c => !c.ok)) {
      announce(t('ui.personalInvalid'));
      inputs[Object.keys(checks).find(name => !checks[name].ok)].focus();
      return;
    }
    personal.store(Object.fromEntries(Object.entries(checks).map(([name, c]) => [name, c.value])));
    afterSave();
    $('dlg-personal').close();
  };
  function afterSave() {
    onSaved();
    announce(t('ui.personalSaved'));
  }
}

/* ------------------------------------------------------------------ content blocks */

export function callout(type, title, ...content) {
  const icon = { danger: ICONS.warn, caution: ICONS.warn, note: ICONS.info, expected: ICONS.eye, optional: ICONS.info }[type];
  return el('div', { class: `callout callout--${type}`, role: type === 'danger' ? 'note' : null },
    el('p', { class: 'callout__title' }, svgIcon(icon), el('span', null, title)),
    el('div', { class: 'callout__body glossable' }, content));
}

export function keyTable() {
  return table(get('azerty'), 'table--keys');
}

export function table(data, cls) {
  if (!data) return null;
  return el('div', { class: 'table-wrap' },
    el('table', { class: `table ${cls || ''}` },
      el('thead', null, el('tr', null, data.head.map(h => el('th', { scope: 'col' }, rich(h))))),
      el('tbody', null, data.rows.map(row => el('tr', null, row.map((cell, i) => (i === 0 ? el('th', { scope: 'row' }, rich(cell)) : el('td', null, rich(cell)))))))));
}

// A command from data/guide.json: prompt and ↪ markers are display only; Copy takes the raw text.
export function commandBlock(block, pagePrompt, { label = true } = {}) {
  const prompt = block.p ?? pagePrompt;
  const lines = block.c.split('\n');
  const code = el('code', null, lines.map((line, i) => {
    const cont = block.heredoc && i > 0;
    const parts = [];
    let last = 0;
    for (const m of line.matchAll(/\{\{(\w+)\}\}/g)) {
      if (m.index > last) parts.push(line.slice(last, m.index));
      parts.push(el('span', { class: 'ph', title: t('ui.placeholder') }, personal.value(m[1])));
      last = m.index + m[0].length;
    }
    if (last < line.length) parts.push(line.slice(last));
    return el('span', { class: `ln${cont ? ' ln--cont' : ''}${prompt ? '' : ' ln--bare'}`, dataset: { p: cont ? '' : prompt } }, parts);
  }));
  const raw = () => personal.fill(block.c);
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
    label && block.k ? el('figcaption', { class: 'cmd__label' }, rich(t(block.k))) : null,
    el('div', { class: 'cmd__box' },
      el('pre', { class: 'cmd__pre', 'aria-label': t('ui.commandAria') }, code),
      button));
}

/* ------------------------------------------------------------------ progress */

// Progress text, bar and reset button; store is a progress.js module. onReset re-renders the view.
export function progressPanel(store, onReset) {
  const done = store.count(), total = store.total();
  const label = t('ui.progress', { done, total });
  return el('div', { class: 'toc__progress' },
    el('p', { class: 'toc__progress-text' }, label),
    el('div', {
      class: 'progressbar', role: 'progressbar', 'aria-label': t('ui.progressAria'),
      'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': done, 'aria-valuetext': label,
    }, el('span', { class: 'progressbar__fill', style: `width:${total ? (done / total) * 100 : 0}%` })),
    el('button', {
      type: 'button', class: 'link-btn',
      onclick: () => {
        if (!confirm(t('ui.resetConfirm'))) return;
        store.reset();
        announce(t('ui.resetDone'));
        onReset();
      },
    }, t('ui.resetProgress')));
}

export function updateHeaderProgress(store) {
  const done = store.count(), total = store.total();
  const pct = total ? Math.round((done / total) * 100) : 0;
  document.querySelector('.header-progress__text').textContent = t('ui.progress', { done, total });
  document.querySelectorAll('.header-progress__fill, .progress-line__fill').forEach(f => { f.style.width = `${pct}%`; });
}
