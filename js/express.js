// Express version: one page, every command of data/guide.json picked by data/express.json,
// short texts from i18n express.*. Progress is kept apart from the full guide.
import { el } from './dom.js';
import { detectLang, setLang, setBase, t, get } from './i18n.js';
import { rich, externalLink } from './rich.js';
import * as personal from './personalise.js';
import * as fxTrame from './fx-trame.js';
import * as fxEssaim from './fx-essaim.js';
import {
  $, theme, renderHeaderLabels, wireHeader, wireDialogs, table, commandBlock,
} from './ui.js';

let guide;
let express;
let unmountFx = () => {};
let unmountSide = [];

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

  wireHeader({ onChange: () => render(true) });
  wireDialogs();
  wireToTop();
  render(false);
}

function render(keepScroll) {
  const scrollY = window.scrollY;
  renderHeaderLabels();
  document.title = t('express.meta.title');
  document.querySelector('meta[name="description"]').content = t('express.meta.description');
  renderSide();
  renderFooter();
  unmountFx();
  const view = mainView();
  // No Personalise panel here: the generic values are not presented as customisable.
  view.querySelectorAll('.ph[title]').forEach(node => node.removeAttribute('title'));
  $('main').replaceChildren(view);
  unmountFx = (theme() === 'essaim' ? fxEssaim : fxTrame).mount(view);
  if (keepScroll) window.scrollTo(0, scrollY);
}

/* ------------------------------------------------------------------ side column and drawer */

function sectionNav() {
  return el('nav', { class: 'toc xtoc', 'aria-label': t('express.toc') },
    el('ol', { class: 'toc__list' }, express.parts.map(part => el('li', { class: 'toc__part' },
      el('p', { class: 'toc__part-title' },
        el('span', { class: 'toc__part-label' }, t(`express.parts.${part.id}.label`)), ' ', t(`express.parts.${part.id}.title`)),
      el('ol', { class: 'toc__steps' }, part.sections.map(section => {
        const label = t(`express.sections.${section.id}.title`);
        return el('li', null, el('a', { class: 'toc__link', href: `#x-${section.id}` },
          el('span', { class: 'toc__label' },
            el('span', { 'aria-hidden': 'true', dataset: { scramble: '' } }, label),
            el('span', { class: 'visually-hidden' }, label))));
      }))))));
}

function pitfalls(extraClass) {
  return el('section', { class: `xpitfalls ${extraClass}`, 'aria-label': t('express.pitfallsTitle') },
    el('h2', { class: 'xpitfalls__title' }, t('express.pitfallsTitle')),
    table(get('express.pitfalls'), 'table--keys table--compact'));
}

function renderSide() {
  unmountSide.forEach(fn => fn());
  const make = () => [
    sectionNav(),
    pitfalls('xpitfalls--side'),
  ];
  $('toc-column').replaceChildren(...make());
  const drawer = $('toc-drawer-body');
  drawer.replaceChildren(...make());
  drawer.querySelectorAll('a').forEach(a => a.addEventListener('click', () => $('toc-drawer').close()));
  unmountSide = theme() === 'essaim' ? [fxEssaim.mount($('toc-column')), fxEssaim.mount(drawer)] : [];
}

function renderFooter() {
  $('site-footer').replaceChildren(
    el('p', null, t('ui.footer')),
    el('p', { class: 'site-footer__links' },
      externalLink(guide.repo, t('ui.footerDotfiles'))));
}

/* ------------------------------------------------------------------ main column */

function head() {
  const text = el('div', { class: 'xhead__text' },
    el('p', { class: 'xhead__kicker' }, t('express.kicker')),
    el('h1', { class: 'xhead__title', tabindex: '-1' }, t('express.title')),
    el('p', { class: 'xhead__lead' }, rich(t('express.lead'))));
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

function stepView(step) {
  const id = stepId(step);
  const page = guide.pages[step.page];
  const key = `express.steps.${id}`;
  const title = t(`${key}.title`);
  const cmds = step.cmds
    ? step.cmds.map(i => page.blocks[i])
    : page.blocks.filter(b => b.t === 'cmd' && b.zone !== 'trouble');
  const verifyCmds = (step.verify || []).map(i => page.blocks[i]);
  const text = get(`${key}.text`), warn = get(`${key}.warn`), verify = get(`${key}.verify`), note = get(`${key}.note`);

  return el('li', { class: 'xstep', id: `x-step-${id}` },
    el('p', { class: 'xstep__text' }, el('strong', null, title), text ? [' ', rich(text)] : null),
    warn ? el('p', { class: 'xwarn xwarn--step' }, el('strong', null, rich(warn))) : null,
    cmds.map(b => commandBlock(b, page.prompt, { label: false })),
    verify ? el('p', { class: 'xstep__verify' }, rich(verify)) : null,
    verifyCmds.map(b => commandBlock(b, page.prompt, { label: false })),
    note ? el('p', { class: 'xstep__note' }, rich(note)) : null);
}

function sectionView(section, number) {
  const key = `express.sections.${section.id}`;
  const intro = get(`${key}.intro`);
  return el('section', { class: 'xsec', id: `x-${section.id}`, 'aria-labelledby': `x-${section.id}-title` },
    el('h3', { class: 'xsec__title', id: `x-${section.id}-title` },
      el('span', { class: 'xsec__num', 'aria-hidden': 'true' }, String(number).padStart(2, '0')), ' ', t(`${key}.title`)),
    intro ? el('p', { class: 'xsec__intro' }, rich(intro)) : null,
    section.warn ? el('p', { class: 'xwarn' }, el('strong', null, rich(t(`${key}.warn`)))) : null,
    section.list ? el('ul', { class: 'list xsec__list' }, get(`${key}.items`).map(item => el('li', null, rich(item)))) : null,
    section.table ? table(get(section.table), 'table--compact') : null,
    section.steps.length ? el('ol', { class: 'xsteps' }, section.steps.map(stepView)) : null);
}

// Back-to-top button (bottom right), shown once the reader has scrolled down a little.
function wireToTop() {
  const button = $('btn-top');
  const update = () => { button.hidden = window.scrollY < 400; };
  window.addEventListener('scroll', update, { passive: true });
  button.addEventListener('click', () => {
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
    document.querySelector('main h1').focus({ preventScroll: true });
  });
  update();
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
