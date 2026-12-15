import { el, svgIcon, ICONS } from './dom.js';
import { detectLang, setLang, lang, t, get, applyStatic, LANGS } from './i18n.js';
import { rich, externalLink } from './rich.js';
import * as personal from './personalise.js';
import * as progress from './progress.js';
import { copyText, selectNode } from './copy.js';
import { saveRaw, KEYS } from './store.js';
import * as fxTrame from './fx-trame.js';
import * as fxEssaim from './fx-essaim.js';

const $ = id => document.getElementById(id);
const KIND_PATH = { step: 'step', after: 'after', extra: 'extra' };

let guide;
let sequence = [];          // every view in reading order, for Previous / Next
let stepNumber = {};        // counted step id -> 1-based number
let unmountView = () => {};
let unmountToc = [];
let currentRoute = null;

const theme = () => document.documentElement.dataset.theme;
const fx = () => (theme() === 'essaim' ? fxEssaim : fxTrame);

/* ------------------------------------------------------------------ start-up */

async function start() {
  const res = await fetch('data/guide.json');
  if (!res.ok) throw new Error(`data/guide.json: HTTP ${res.status}`);
  guide = await res.json();

  personal.init(guide.defaults);
  await setLang(detectLang());
  personal.setLanguageDefaults({ github: t('personal.github.default') });

  sequence = [{ route: '#/', kind: 'home' }];
  let n = 0;
  for (const part of guide.parts) {
    part.pages.forEach((id, index) => {
      sequence.push({ route: `#/${KIND_PATH[part.kind]}/${id}`, kind: part.kind, id, part, index });
      if (part.kind === 'step') stepNumber[id] = ++n;
    });
  }
  sequence.push({ route: '#/glossary', kind: 'glossary' }, { route: '#/credits', kind: 'credits' });
  progress.init(Object.keys(stepNumber));

  wireHeader();
  wireDialogs();
  progress.onChange(() => { renderToc(); updateProgressUi(); });

  renderChrome();
  window.addEventListener('hashchange', () => route(true));
  route(false);
}

function renderChrome() {
  applyStatic();
  document.title = t('meta.title');
  document.querySelector('meta[name="description"]').content = t('meta.description');
  $('btn-theme-text').textContent = t(`themes.${theme()}`);
  $('btn-theme').setAttribute('aria-label', t('ui.themeLabel', { name: t(`themes.${theme()}`) }));
  const other = LANGS.find(l => l !== lang());
  $('btn-lang-code').textContent = other.toUpperCase();
  $('btn-lang').setAttribute('aria-label', t('ui.languageLabel', { name: get(`languages.${other}`) }));
  $('btn-lang').setAttribute('lang', other);
  renderToc();
  renderFooter();
  renderKeyboardDialog();
  updateProgressUi();
}

/* ------------------------------------------------------------------ header & dialogs */

function wireHeader() {
  $('btn-menu').addEventListener('click', () => openDialog($('toc-drawer'), $('btn-menu')));
  $('btn-keyboard').addEventListener('click', () => openDialog($('dlg-keyboard')));
  $('btn-personal').addEventListener('click', () => { renderPersonalDialog(); openDialog($('dlg-personal')); });
  $('btn-theme').addEventListener('click', () => {
    const next = theme() === 'trame' ? 'essaim' : 'trame';
    document.documentElement.dataset.theme = next;
    saveRaw(KEYS.theme, next);
    renderChrome();
    route(false, true);
  });
  $('btn-lang').addEventListener('click', async () => {
    const other = LANGS.find(l => l !== lang());
    await setLang(other, true);
    personal.setLanguageDefaults({ github: t('personal.github.default') });
    renderChrome();
    route(false, true);
  });
  document.querySelector('.skip-link').addEventListener('click', e => {
    e.preventDefault();
    $('main').focus();
  });
}

function wireDialogs() {
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.addEventListener('click', e => {
      if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
    });
    dialog.addEventListener('close', () => {
      if (dialog.id === 'toc-drawer') $('btn-menu').setAttribute('aria-expanded', 'false');
    });
  });
}

function openDialog(dialog, trigger) {
  if (dialog.open) return;
  dialog.showModal();
  if (trigger) trigger.setAttribute('aria-expanded', 'true');
}

function announce(message) {
  const live = $('live');
  live.textContent = '';
  setTimeout(() => { live.textContent = message; }, 50);
}

function renderKeyboardDialog() {
  $('dlg-keyboard-body').replaceChildren(
    el('p', null, t('ui.keyboardIntro')),
    keyTable(),
    callout('note', t('ui.note'), rich(t('ui.keyboardOneLine'))),
    callout('note', t('ui.note'), rich(t('ui.keyboardContinuation'))),
  );
}

function renderPersonalDialog() {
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
    route(false, true);
    announce(t('ui.personalSaved'));
  }
}

/* ------------------------------------------------------------------ progress, toc, footer */

function updateProgressUi() {
  const done = progress.count(), total = progress.total();
  const pct = total ? Math.round((done / total) * 100) : 0;
  document.querySelector('.header-progress__text').textContent = t('ui.progress', { done, total });
  document.querySelectorAll('.header-progress__fill, .progress-line__fill').forEach(f => { f.style.width = `${pct}%`; });
}

function progressBlock() {
  const done = progress.count(), total = progress.total();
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
        progress.reset();
        announce(t('ui.resetDone'));
        if (currentRoute && currentRoute.kind === 'step') route(false, true);
      },
    }, t('ui.resetProgress')));
}

function tocLink(entry, label, extra) {
  const current = currentRoute && currentRoute.route === entry.route;
  return el('a', { href: entry.route, class: 'toc__link', 'aria-current': current ? 'page' : null },
    extra, el('span', { class: 'toc__label' },
      el('span', { 'aria-hidden': 'true', dataset: { scramble: '' } }, label),
      el('span', { class: 'visually-hidden' }, label)));
}

function tocTree() {
  const nav = el('nav', { class: 'toc', 'aria-label': t('ui.toc') });
  const list = el('ul', { class: 'toc__list' });
  list.append(el('li', null, tocLink(sequence[0], t('ui.home'))));
  for (const part of guide.parts) {
    const steps = el('ol', { class: 'toc__steps' });
    for (const entry of sequence.filter(s => s.part === part)) {
      const counted = part.kind === 'step';
      const done = counted && progress.isDone(entry.id);
      const num = counted ? String(stepNumber[entry.id]).padStart(2, '0') : `${t(`parts.${part.id}.label`)}${entry.index + 1}`;
      const mark = el('span', { class: 'toc__num', 'aria-hidden': 'true' }, num);
      const link = tocLink(entry, t(`pages.${entry.id}.title`), mark);
      if (done) {
        link.classList.add('is-done');
        link.append(el('span', { class: 'toc__done' }, svgIcon(ICONS.check), el('span', { class: 'visually-hidden' }, ` (${t('ui.doneSaved')})`)));
      }
      steps.append(el('li', null, link));
    }
    list.append(el('li', { class: 'toc__part' },
      el('p', { class: 'toc__part-title' }, el('span', { class: 'toc__part-label' }, t(`parts.${part.id}.label`)), ' ', t(`parts.${part.id}.title`)),
      steps));
  }
  const more = el('ol', { class: 'toc__steps' },
    el('li', null, tocLink(sequence.at(-2), t('views.glossary.title'))),
    el('li', null, tocLink(sequence.at(-1), t('views.credits.title'))));
  list.append(el('li', { class: 'toc__part' }, el('p', { class: 'toc__part-title' }, t('parts.more.title')), more));
  nav.append(list);
  return nav;
}

function renderToc() {
  unmountToc.forEach(fn => fn());
  const column = $('toc-column');
  const drawer = $('toc-drawer-body');
  column.replaceChildren(progressBlock(), tocTree());
  drawer.replaceChildren(progressBlock(), tocTree());
  drawer.querySelectorAll('a').forEach(a => a.addEventListener('click', () => $('toc-drawer').close()));
  unmountToc = theme() === 'essaim' ? [fxEssaim.mount(column), fxEssaim.mount(drawer)] : [];
}

function renderFooter() {
  $('site-footer').replaceChildren(
    el('p', null, t('ui.footer')),
    el('p', { class: 'site-footer__links' },
      externalLink('https://github.com/Sac2Riz/zenbook-install-guide', t('ui.footerRepo')),
      externalLink(guide.repo, t('ui.footerDotfiles'))));
}

/* ------------------------------------------------------------------ building blocks */

function callout(type, title, ...content) {
  const icon = { danger: ICONS.warn, caution: ICONS.warn, note: ICONS.info, expected: ICONS.eye, optional: ICONS.info }[type];
  return el('div', { class: `callout callout--${type}`, role: type === 'danger' ? 'note' : null },
    el('p', { class: 'callout__title' }, svgIcon(icon), el('span', null, title)),
    el('div', { class: 'callout__body glossable' }, content));
}

function keyTable() {
  const data = get('azerty');
  return table(data, 'table--keys');
}

function table(data, cls) {
  if (!data) return null;
  return el('div', { class: 'table-wrap' },
    el('table', { class: `table ${cls || ''}` },
      el('thead', null, el('tr', null, data.head.map(h => el('th', { scope: 'col' }, rich(h))))),
      el('tbody', null, data.rows.map(row => el('tr', null, row.map((cell, i) => (i === 0 ? el('th', { scope: 'row' }, rich(cell)) : el('td', null, rich(cell)))))))));
}

function commandBlock(block, pagePrompt) {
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
    block.k ? el('figcaption', { class: 'cmd__label' }, rich(t(block.k))) : null,
    el('div', { class: 'cmd__box' },
      el('pre', { class: 'cmd__pre', 'aria-label': t('ui.commandAria') }, code),
      button));
}

function renderBlock(block, page) {
  switch (block.t) {
    case 'p': return el('p', { class: 'glossable' }, rich(t(block.k)));
    case 'h': return el('h2', { class: 'block-heading' }, t(block.k));
    case 'list': {
      const items = get(block.k) || [];
      return el(block.ordered ? 'ol' : 'ul', { class: `list glossable${block.ordered ? ' list--ordered' : ''}` }, items.map(item => el('li', null, rich(item))));
    }
    case 'cmd': return commandBlock(block, page.prompt);
    case 'warn': return callout(page.destructive ? 'danger' : 'caution', t(page.destructive ? 'ui.warning' : 'ui.caution'), rich(t(block.k)));
    case 'note': return callout('note', t('ui.note'), rich(t(block.k)));
    case 'table': return table(get(block.k));
    case 'azerty': return keyTable();
    case 'link': return el('p', { class: 'ext-link' }, externalLink(block.href, [svgIcon(ICONS.external), el('span', null, t(block.k))], 'btn btn--link'));
    default: return null;
  }
}

// Theme-specific header: Trame = rubric number + vector field + noise rule; Essaim = particle title.
function viewHead({ kicker, title, lead, fxText, rubric, rubricSub }) {
  const h1 = el('h1', { class: 'view-head__title', tabindex: '-1' }, title);
  const text = el('div', { class: 'view-head__text' },
    kicker ? el('p', { class: 'view-head__kicker' }, kicker) : null,
    h1,
    lead ? el('p', { class: 'view-head__lead glossable' }, rich(lead)) : null);
  if (theme() === 'essaim') {
    return el('header', { class: 'view-head view-head--essaim' },
      el('canvas', { class: 'fx-title', 'aria-hidden': 'true', dataset: { fx: 'title', text: fxText } }),
      text);
  }
  return el('header', { class: 'view-head view-head--trame' },
    el('pre', { class: 'fx-field', 'aria-hidden': 'true', dataset: { fx: 'field' } }),
    el('div', { class: 'view-head__grid' },
      el('div', { class: 'rubric', 'aria-hidden': 'true' }, rubricSub, el('span', { class: 'rubric__big' }, rubric)),
      text),
    el('pre', { class: 'fx-rule', 'aria-hidden': 'true', dataset: { fx: 'rule', seed: String(fxText.length) } }));
}

function pager(entry) {
  const i = sequence.indexOf(entry);
  const label = e => (e.kind === 'home' ? t('ui.home') : e.kind === 'glossary' ? t('views.glossary.title') : e.kind === 'credits' ? t('views.credits.title') : t(`pages.${e.id}.title`));
  const prev = sequence[i - 1], next = sequence[i + 1];
  return el('nav', { class: 'pager', 'aria-label': `${t('ui.prev')} / ${t('ui.next')}` },
    prev ? el('a', { class: 'pager__link pager__link--prev', href: prev.route, rel: 'prev' },
      el('span', { class: 'pager__dir' }, svgIcon(ICONS.arrowLeft), t('ui.prev')), el('span', { class: 'pager__title' }, label(prev))) : el('span'),
    next ? el('a', { class: 'pager__link pager__link--next', href: next.route, rel: 'next' },
      el('span', { class: 'pager__dir' }, t('ui.next'), svgIcon(ICONS.arrowRight)), el('span', { class: 'pager__title' }, label(next))) : el('span'));
}

// Link the first occurrence of each glossary term in the view's prose.
function linkGlossary(root) {
  const terms = guide.glossary.map(id => ({ id, words: get(`glossary.${id}.match`) || [] }));
  for (const term of terms) {
    for (const word of term.words) {
      const re = new RegExp(`(?<![\\p{L}\\p{N}_-])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}_-])`, 'iu');
      if (linkFirst(root, re, term.id)) break;
    }
  }
}

function linkFirst(root, re, id) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: node => (node.parentElement.closest('.glossable') && !node.parentElement.closest('a, code, .ph, pre, h1, h2, .callout__title')
      ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const m = re.exec(node.data);
    if (!m) continue;
    const after = node.splitText(m.index);
    after.data = after.data.slice(m[0].length);
    const term = t(`glossary.${id}.term`);
    node.after(el('a', { class: 'gloss', href: `#/glossary/${id}`, title: t('ui.glossaryLink', { term }) }, m[0]));
    return true;
  }
  return false;
}

/* ------------------------------------------------------------------ views */

function homeView() {
  const resumeId = progress.count() ? progress.firstUndone() : null;
  const first = sequence[1];
  const resume = resumeId ? sequence.find(s => s.id === resumeId) : null;
  const isEssaim = theme() === 'essaim';
  const h1 = el('h1', { class: 'hero__title', tabindex: '-1' }, t('home.title'));
  const hero = isEssaim
    ? el('header', { class: 'hero hero--essaim' },
      el('canvas', { class: 'fx-title fx-title--hero', 'aria-hidden': 'true', dataset: { fx: 'title', text: t('home.fxWord'), size: 'hero' } }),
      el('div', { class: 'hero__grid' },
        el('p', { class: 'hero__kicker' }, t('home.kicker')),
        h1,
        el('p', { class: 'hero__lead glossable' }, rich(t('home.lead')))))
    : el('header', { class: 'hero hero--trame' },
      el('div', { class: 'hero__grid' },
        el('p', { class: 'hero__word', 'aria-hidden': 'true' }, t('home.fxWord')),
        el('p', { class: 'hero__kicker' }, t('home.kicker')),
        h1,
        el('p', { class: 'hero__lead glossable' }, rich(t('home.lead'))),
        el('figure', { class: 'hero__figure' },
          el('pre', { class: 'fx-truchet', 'aria-hidden': 'true', dataset: { fx: 'truchet' } }),
          el('figcaption', null, el('b', null, `${t('fx.fig')} 0`), el('span', null, t('fx.truchetCaption'))))),
      el('pre', { class: 'fx-rule', 'aria-hidden': 'true', dataset: { fx: 'rule', seed: '0' } }));

  const cta = el('div', { class: 'cta' },
    resume ? el('a', { class: 'btn btn--primary', href: resume.route }, t('home.resume')) : null,
    el('a', { class: `btn${resume ? '' : ' btn--primary'}`, href: first.route }, t('home.start')));

  const parts = el('ol', { class: 'summary' }, guide.parts.map(part => {
    const firstPage = sequence.find(s => s.part === part);
    return el('li', null, el('a', { class: 'summary__link', href: firstPage.route },
      el('span', { class: 'summary__label', 'aria-hidden': 'true' }, t(`parts.${part.id}.label`)),
      el('span', { class: 'summary__title' },
        el('span', { 'aria-hidden': 'true', dataset: { scramble: '' } }, t(`parts.${part.id}.title`)),
        el('span', { class: 'visually-hidden' }, t(`parts.${part.id}.title`))),
      el('span', { class: 'summary__intro' }, t(`parts.${part.id}.intro`)),
      el('span', { class: 'summary__count', 'aria-hidden': 'true' }, String(part.pages.length).padStart(2, '0'))));
  }));

  return el('article', { class: 'view view--home' },
    hero,
    el('div', { class: 'home-body' },
      callout('danger', t('home.dangerTitle'), rich(t('home.danger'))),
      el('section', { class: 'home-section' },
        el('h2', null, t('home.beforeHeading')),
        el('ul', { class: 'list list--check glossable' }, get('home.before').map(item => el('li', null, rich(item))))),
      el('section', { class: 'home-section' },
        el('h2', null, t('home.howHeading')),
        el('ul', { class: 'list glossable' }, get('home.how').map(item => el('li', null, rich(item))))),
      cta,
      el('section', { class: 'home-section home-section--wide' },
        el('h2', null, t('home.partsHeading')),
        parts,
        isEssaim ? null : el('figure', { class: 'home__figure' },
          el('pre', { class: 'fx-field fx-field--tall', 'aria-hidden': 'true', dataset: { fx: 'field' } }),
          el('figcaption', null, el('b', null, `${t('fx.fig')} 1`), el('span', null, t('fx.fieldCaption')))))));
}

function pageView(entry) {
  const page = guide.pages[entry.id];
  const counted = entry.kind === 'step';
  const partLabel = t(`parts.${entry.part.id}.label`);
  const number = counted ? String(stepNumber[entry.id]).padStart(2, '0') : `${partLabel}${entry.index + 1}`;
  const kicker = counted
    ? `${t('ui.partOf', { part: `${partLabel} · ${t(`parts.${entry.part.id}.title`)}` })} — ${t('ui.stepOf', { n: stepNumber[entry.id], total: progress.total() })}`
    : `${partLabel} · ${t(`parts.${entry.part.id}.title`)}`;
  const base = `pages.${entry.id}`;

  const body = el('div', { class: 'view-body' });
  if (page.optional) body.append(callout('optional', t('ui.optional'), t('ui.optionalBanner')));
  for (const block of page.blocks.filter(b => b.zone !== 'trouble')) body.append(renderBlock(block, page));

  const expected = get(`${base}.expected`);
  if (expected) body.append(callout('expected', t('ui.expected'), rich(expected)));

  const trouble = get(`${base}.trouble`) || [];
  const troubleCmds = page.blocks.filter(b => b.zone === 'trouble');
  if (trouble.length || troubleCmds.length) {
    body.append(el('details', { class: 'trouble' },
      el('summary', null, svgIcon(ICONS.wrench), el('span', null, t('ui.trouble'))),
      el('div', { class: 'trouble__body' },
        el('ul', { class: 'list glossable' }, trouble.map(item => el('li', null, rich(item)))),
        troubleCmds.length ? el('p', { class: 'trouble__cmds-title' }, t('ui.troubleCommands')) : null,
        troubleCmds.map(b => commandBlock(b, page.prompt)))));
  }

  if (counted) {
    const input = el('input', { type: 'checkbox', id: 'done-check' });
    input.checked = progress.isDone(entry.id);
    input.addEventListener('change', () => {
      progress.set(entry.id, input.checked);
      announce(t(input.checked ? 'ui.doneSaved' : 'ui.undoneSaved'));
    });
    body.append(el('div', { class: 'done-check' }, input,
      el('label', { for: 'done-check' }, t(page.optional ? 'ui.doneOptional' : 'ui.done'))));
  }

  return el('article', { class: `view view--page${page.destructive ? ' is-destructive' : ''}` },
    viewHead({ kicker, title: t(`${base}.title`), lead: t(`${base}.why`), fxText: number, rubric: number, rubricSub: el('span', { class: 'rubric__part' }, partLabel) }),
    body,
    pager(entry));
}

function glossaryView(entry) {
  const list = el('dl', { class: 'glossary' }, guide.glossary.map(id => [
    el('dt', { id: `gloss-${id}`, tabindex: '-1' }, t(`glossary.${id}.term`)),
    el('dd', null, rich(t(`glossary.${id}.definition`))),
  ]));
  return el('article', { class: 'view view--glossary' },
    viewHead({ title: t('views.glossary.title'), lead: t('views.glossary.intro'), fxText: t('views.glossary.fxWord'), rubric: '∑', rubricSub: null }),
    el('div', { class: 'view-body view-body--wide' }, list),
    pager(entry));
}

function creditsView(entry) {
  return el('article', { class: 'view view--credits' },
    viewHead({ title: t('views.credits.title'), lead: t('views.credits.intro'), fxText: t('views.credits.fxWord'), rubric: '©', rubricSub: null }),
    el('div', { class: 'view-body' },
      el('ul', { class: 'list' }, get('views.credits.items').map(item => el('li', null, rich(item))))),
    pager(entry));
}

function notFoundView() {
  return el('article', { class: 'view view--notfound' },
    viewHead({ title: t('ui.notFoundTitle'), lead: t('ui.notFoundText'), fxText: '404', rubric: '404', rubricSub: null }),
    el('div', { class: 'view-body' }, el('a', { class: 'btn btn--primary', href: '#/' }, t('ui.backHome'))));
}

/* ------------------------------------------------------------------ router */

function parseHash() {
  const hash = location.hash || '#/';
  if (!hash.startsWith('#/')) return null; // in-page anchors are not routes
  const [, kind, id] = hash.split('/');
  if (!kind) return { entry: sequence[0] };
  if (kind === 'glossary') return { entry: sequence.at(-2), anchor: id };
  const entry = sequence.find(s => s.route === `#/${kind}/${id}` || (s.route === `#/${kind}` && !id));
  return { entry: entry || null };
}

function route(fromNavigation, keepScroll = false) {
  const parsed = parseHash();
  if (!parsed) return;
  const { entry, anchor } = parsed;
  const scrollY = window.scrollY;
  unmountView();
  currentRoute = entry;

  let view;
  if (!entry) view = notFoundView();
  else if (entry.kind === 'home') view = homeView();
  else if (entry.kind === 'glossary') view = glossaryView(entry);
  else if (entry.kind === 'credits') view = creditsView(entry);
  else view = pageView(entry);

  if (!entry || entry.kind !== 'glossary') linkGlossary(view);
  $('main').replaceChildren(view);
  unmountView = fx().mount(view);

  const h1 = view.querySelector('h1');
  document.title = !entry || entry.kind === 'home' ? t('meta.title') : `${h1.textContent} · ${t('ui.brand')}`;
  renderToc();

  if (keepScroll) {
    window.scrollTo(0, scrollY);
  } else if (anchor && $(`gloss-${anchor}`)) {
    const target = $(`gloss-${anchor}`);
    target.scrollIntoView({ block: 'center' });
    target.focus({ preventScroll: true });
    target.classList.add('is-target');
  } else {
    window.scrollTo(0, 0);
    if (fromNavigation) h1.focus({ preventScroll: true });
  }
}

start().catch(error => {
  console.error(error);
});
