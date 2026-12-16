// Express version: one page, every command of data/guide.json picked by data/express.json,
// short texts from i18n express.*. Progress is kept apart from the full guide.
import { el } from './dom.js';
import { detectLang, setLang, setBase, t, get } from './i18n.js';
import { rich, externalLink } from './rich.js';
import * as personal from './personalise.js';
import * as progress from './progress.js';
import { KEYS } from './store.js';
import * as fxTrame from './fx-trame.js';
import * as fxEssaim from './fx-essaim.js';
import {
  $, theme, renderHeaderLabels, wireHeader, wireDialogs, announce, renderKeyboardDialog,
  table, commandBlock, progressPanel, updateHeaderProgress,
} from './ui.js';

const KIND_PATH = { step: 'step', after: 'after', extra: 'extra' };

let guide;
let express;
let unmountFx = () => {};

const stepId = step => step.id || step.page;

async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

async function start() {
  setBase('../');
  [guide, express] = await Promise.all([loadJson('../data/guide.json'), loadJson('../data/express.json')]);

  personal.init(guide.defaults);
  await setLang(detectLang());
  personal.setLanguageDefaults({ github: t('personal.github.default') });

  const counted = express.parts.flatMap(part => part.sections.filter(s => !s.ref).flatMap(s => s.steps.map(stepId)));
  progress.init(counted, KEYS.expressProgress);

  wireHeader({ onChange: () => render(true), onPersonalSaved: () => render(true) });
  wireDialogs();
  progress.onChange(() => { renderSide(); updateHeaderProgress(progress); });
  render(false);
}

function render(keepScroll) {
  const scrollY = window.scrollY;
  renderHeaderLabels();
  document.title = t('express.meta.title');
  document.querySelector('meta[name="description"]').content = t('express.meta.description');
  renderKeyboardDialog();
  renderSide();
  renderFooter();
  unmountFx();
  const view = mainView();
  $('main').replaceChildren(view);
  unmountFx = (theme() === 'essaim' ? fxEssaim : fxTrame).mount(view);
  updateHeaderProgress(progress);
  if (keepScroll) window.scrollTo(0, scrollY);
}

/* ------------------------------------------------------------------ side column and drawer */

function detailsHref(pageId) {
  const part = guide.parts.find(p => p.pages.includes(pageId));
  return `../#/${KIND_PATH[part.kind]}/${pageId}`;
}

function sectionNav() {
  return el('nav', { class: 'toc xtoc', 'aria-label': t('express.toc') },
    el('ol', { class: 'toc__list' }, express.parts.map(part => el('li', { class: 'toc__part' },
      el('p', { class: 'toc__part-title' },
        el('span', { class: 'toc__part-label' }, t(`express.parts.${part.id}.label`)), ' ', t(`express.parts.${part.id}.title`)),
      el('ol', { class: 'toc__steps' }, part.sections.map(section => {
        const ids = section.steps.map(stepId);
        const complete = !section.ref && ids.length > 0 && ids.every(id => progress.isDone(id));
        return el('li', null, el('a', { class: `toc__link${complete ? ' is-done' : ''}`, href: `#x-${section.id}` },
          el('span', { class: 'toc__label' }, t(`express.sections.${section.id}.title`))));
      }))))));
}

function pitfalls(extraClass) {
  return el('section', { class: `xpitfalls ${extraClass}`, 'aria-label': t('express.pitfallsTitle') },
    el('h2', { class: 'xpitfalls__title' }, t('express.pitfallsTitle')),
    table(get('express.pitfalls'), 'table--keys table--compact'));
}

function renderSide() {
  const make = () => [
    progressPanel(progress, () => render(true)),
    el('p', { class: 'xside__full' }, el('a', { href: '../' }, t('express.fullLink'))),
    sectionNav(),
    pitfalls('xpitfalls--side'),
  ];
  $('toc-column').replaceChildren(...make());
  const drawer = $('toc-drawer-body');
  drawer.replaceChildren(...make());
  drawer.querySelectorAll('a').forEach(a => a.addEventListener('click', () => $('toc-drawer').close()));
}

function renderFooter() {
  $('site-footer').replaceChildren(
    el('p', null, t('ui.footer')),
    el('p', { class: 'site-footer__links' },
      el('a', { href: '../' }, t('express.fullLink')),
      externalLink(guide.repo, t('ui.footerDotfiles'))));
}

/* ------------------------------------------------------------------ main column */

function head() {
  const text = el('div', { class: 'xhead__text' },
    el('p', { class: 'xhead__kicker' }, t('express.kicker')),
    el('h1', { class: 'xhead__title', tabindex: '-1' }, t('express.title')),
    el('p', { class: 'xhead__lead' }, rich(t('express.lead'))),
    el('p', { class: 'xhead__actions' }, el('a', { class: 'btn', href: '../' }, t('express.fullLink'))));
  if (theme() === 'essaim') {
    return el('header', { class: 'xhead xhead--essaim' },
      el('canvas', { class: 'fx-title xhead__fx', 'aria-hidden': 'true', dataset: { fx: 'title', text: t('express.fxWord') } }),
      text);
  }
  return el('header', { class: 'xhead xhead--trame' },
    el('pre', { class: 'fx-field xhead__fx', 'aria-hidden': 'true', dataset: { fx: 'field' } }),
    text,
    el('pre', { class: 'fx-rule', 'aria-hidden': 'true', dataset: { fx: 'rule', seed: '7', lines: '1' } }));
}

function detailsLink(pageId, title) {
  return el('a', { class: 'xdetails', href: detailsHref(pageId), 'aria-label': t('express.detailsAria', { title }) }, t('express.details'));
}

function stepView(step, counted) {
  const id = stepId(step);
  const page = guide.pages[step.page];
  const key = `express.steps.${id}`;
  const title = t(`${key}.title`);
  const cmds = step.cmds
    ? step.cmds.map(i => page.blocks[i])
    : page.blocks.filter(b => b.t === 'cmd' && b.zone !== 'trouble');
  const verifyCmds = (step.verify || []).map(i => page.blocks[i]);
  const text = get(`${key}.text`), warn = get(`${key}.warn`), verify = get(`${key}.verify`), note = get(`${key}.note`);

  let check = null;
  let label = el('strong', null, title);
  if (counted) {
    check = el('input', { type: 'checkbox', id: `xdone-${id}`, class: 'xstep__check', 'aria-label': t('express.doneAria', { title }) });
    check.checked = progress.isDone(id);
    check.addEventListener('change', () => {
      progress.set(id, check.checked);
      announce(t(check.checked ? 'ui.doneSaved' : 'ui.undoneSaved'));
    });
    label = el('label', { for: `xdone-${id}` }, label);
  }
  return el('li', { class: `xstep${counted ? '' : ' xstep--ref'}`, id: `x-step-${id}` },
    el('div', { class: 'xstep__head' },
      check,
      el('p', { class: 'xstep__text' }, label, text ? [' ', rich(text)] : null),
      detailsLink(step.page, title)),
    warn ? el('p', { class: 'xwarn xwarn--step' }, el('strong', null, rich(warn))) : null,
    cmds.map(b => commandBlock(b, page.prompt, { label: false })),
    verify ? el('p', { class: 'xstep__verify' }, rich(verify)) : null,
    verifyCmds.map(b => commandBlock(b, page.prompt, { label: false })),
    note ? el('p', { class: 'xstep__note' }, rich(note)) : null);
}

function sectionView(section, number) {
  const key = `express.sections.${section.id}`;
  const intro = get(`${key}.intro`);
  return el('section', { class: `xsec${section.ref ? ' xsec--ref' : ''}`, id: `x-${section.id}`, 'aria-labelledby': `x-${section.id}-title` },
    el('h3', { class: 'xsec__title', id: `x-${section.id}-title` },
      el('span', { class: 'xsec__num', 'aria-hidden': 'true' }, String(number).padStart(2, '0')), ' ', t(`${key}.title`)),
    intro ? el('p', { class: 'xsec__intro' }, rich(intro)) : null,
    section.warn ? el('p', { class: 'xwarn' }, el('strong', null, rich(t(`${key}.warn`)))) : null,
    section.list ? el('ul', { class: 'list xsec__list' }, get(`${key}.items`).map(item => el('li', null, rich(item)))) : null,
    section.table ? table(get(section.table), 'table--compact') : null,
    section.details ? el('p', { class: 'xsec__details' }, detailsLink(section.details, t(`${key}.title`))) : null,
    section.steps.length ? el('ol', { class: 'xsteps' }, section.steps.map(step => stepView(step, !section.ref))) : null);
}

function mainView() {
  let number = 0;
  return el('article', { class: 'view xview' },
    head(),
    pitfalls('xpitfalls--inline'),
    express.parts.map(part => el('section', { class: 'xpart', id: `x-part-${part.id}`, 'aria-labelledby': `x-part-${part.id}-title` },
      el('h2', { class: 'xpart__title', id: `x-part-${part.id}-title` },
        el('span', { class: 'xpart__num', 'aria-hidden': 'true' }, t(`express.parts.${part.id}.label`)), ' ', t(`express.parts.${part.id}.title`)),
      part.sections.map(section => sectionView(section, ++number)))));
}

start().catch(error => {
  console.error(error);
});
