// Checks before each push:
//   1. i18n/en.json and i18n/fr.json have exactly the same keys (and array lengths);
//   2. every i18n key referenced by data/guide.json exists, and every page has title/why;
//   3. no visible text is hardcoded in index.html or js/*.js;
//   4. every command of data/guide.json is found in the sources (or is a documented derivation);
//   5. data/express.json only points to existing commands of data/guide.json, with its texts.
// Usage: node tools/check.mjs [--dotfiles <path to a zenbook-dotfiles clone>]
import { readFile, readdir, mkdtemp } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = p => readFile(join(root, p), 'utf8');
const json = async p => JSON.parse(await read(p));
let failures = 0;
const fail = msg => { failures++; console.log(`  ✗ ${msg}`); };
const ok = msg => console.log(`  ✓ ${msg}`);

/* 1. key parity */
console.log('\n1. i18n key parity');
const en = await json('i18n/en.json');
const fr = await json('i18n/fr.json');
function shape(node, path = '', out = new Map()) {
  if (Array.isArray(node)) { out.set(path, `array(${node.length})`); node.forEach((v, i) => shape(v, `${path}[${i}]`, out)); }
  else if (node && typeof node === 'object') { for (const [k, v] of Object.entries(node)) shape(v, path ? `${path}.${k}` : k, out); }
  else out.set(path, typeof node);
  return out;
}
const se = shape(en), sf = shape(fr);
let parity = 0;
for (const [k, v] of se) if (!sf.has(k)) { fail(`only in en.json: ${k}`); parity++; } else if (sf.get(k) !== v) { fail(`different shape for ${k}: en ${v}, fr ${sf.get(k)}`); parity++; }
for (const k of sf.keys()) if (!se.has(k)) { fail(`only in fr.json: ${k}`); parity++; }
if (!parity) ok(`${se.size} identical keys`);
const sameText = [...se.keys()].filter(k => se.get(k) === 'string' && k.split('.').length > 2 && get(en, k) === get(fr, k) && /[a-z]{4,} [a-z]{4,}/i.test(get(en, k)));
if (sameText.length) console.log(`  ! ${sameText.length} strings identical in both languages (check they are not untranslated): ${sameText.slice(0, 8).join(', ')}${sameText.length > 8 ? '…' : ''}`);

function get(obj, key) {
  return key.split(/\.|\[(\d+)\]/).filter(Boolean).reduce((n, p) => (n == null ? n : n[p]), obj);
}

/* 2. referenced keys */
console.log('\n2. Keys referenced by data/guide.json');
const guide = await json('data/guide.json');
let missing = 0;
const need = key => { for (const [name, d] of [['en', en], ['fr', fr]]) if (get(d, key) === undefined) { fail(`${name}.json misses ${key}`); missing++; } };
for (const part of guide.parts) { need(`parts.${part.id}.title`); need(`parts.${part.id}.label`); }
for (const [id, page] of Object.entries(guide.pages)) {
  need(`pages.${id}.title`); need(`pages.${id}.why`);
  for (const b of page.blocks) if (b.k) need(b.k);
}
for (const id of guide.glossary) { need(`glossary.${id}.term`); need(`glossary.${id}.definition`); }
const listed = guide.parts.flatMap(p => p.pages);
for (const id of Object.keys(guide.pages)) if (!listed.includes(id)) fail(`page ${id} is not in any part`);
if (!missing) ok('all referenced keys exist in both languages');

/* 3. hardcoded text */
console.log('\n3. Hardcoded visible text');
let hard = 0;
for (const page of ['index.html', 'express/index.html']) {
const html = await read(page);
const visible = html
  .replace(/<script[\s\S]*?<\/script>/g, '')
  .replace(/<style[\s\S]*?<\/style>/g, '')
  .replace(/<noscript>[\s\S]*?<\/noscript>/g, '') // documented exception
  .replace(/<svg[\s\S]*?<\/svg>/g, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&[a-z]+;/g, ' ')
  .trim();
if (visible) { fail(`${page} contains visible text: « ${visible.slice(0, 80)} »`); hard++; }
for (const attr of html.matchAll(/\s(?:title|aria-label|alt|placeholder)="([^"]+)"/g)) { fail(`${page} attribute with text: ${attr[0].trim()}`); hard++; }
}
for (const file of (await readdir(join(root, 'js'))).filter(f => f.endsWith('.js'))) {
  const lines = (await read(`js/${file}`)).split('\n');
  lines.forEach((line, i) => {
    if (/i18n-ignore|^\s*\/\/|^\s*\*|console\./.test(line)) return;
    for (const m of line.matchAll(/(['"`])((?:(?!\1).)*)\1/g)) {
      const s = m[2];
      if (/\$\{/.test(s) && m[1] === '`') continue;
      // Two words of letters separated by a space look like prose, unless every word is a
      // lowercase identifier (CSS class lists such as 'btn btn--primary').
      const prose = /[A-Za-zÀ-ÿ]{2,} [A-Za-zÀ-ÿ]{2,}/.test(s);
      const classList = s.trim().split(/\s+/).every(w => /^[a-z][a-z0-9_-]*$/.test(w));
      if (prose && !classList) { fail(`js/${file}:${i + 1} looks like visible text: ${m[0]}`); hard++; }
    }
  });
}
if (!hard) ok('no hardcoded visible text (noscript exception documented in CLAUDE.md)');

/* 4. commands vs sources */
console.log('\n4. Commands compared with the sources');
const args = process.argv.slice(2);
let dotfiles = args.includes('--dotfiles') ? resolve(args[args.indexOf('--dotfiles') + 1]) : null;
if (!dotfiles) {
  dotfiles = join(await mkdtemp(join(tmpdir(), 'zig-')), 'zenbook-dotfiles');
  console.log(`  cloning ${guide.repo} …`);
  execFileSync('git', ['clone', '--quiet', '--depth', '1', guide.repo, dotfiles]);
}
const sourceFiles = ['README.md', 'docs/README.fr.md', 'docs/keybinds.md', 'docs/packages.md', 'docs/updating.md', 'docs/changes.md', 'pre-install.sh', 'install.sh', 'post-install.sh'];
const norm = s => s.replace(/[ \t]+/g, ' ').trim();
const corpus = new Map();
corpus.set('sources/guide-base.md', norm(await read('sources/guide-base.md')));
for (const f of sourceFiles) corpus.set(`dotfiles/${f}`, norm(await readFile(join(dotfiles, f), 'utf8')));
const commit = execFileSync('git', ['-C', dotfiles, 'rev-parse', '--short', 'HEAD']).toString().trim();
console.log(`  zenbook-dotfiles at ${commit}`);

const rows = [];
for (const [id, page] of Object.entries(guide.pages)) {
  for (const b of page.blocks.filter(x => x.t === 'cmd')) {
    // map placeholders back to the values used in the sources
    const lines = b.c.replace(/\{\{(\w+)\}\}/g, (m, n) => guide.sourceValues[n] ?? m).split('\n').map(norm);
    const found = lines.every(line => [...corpus.values()].some(text => text.includes(line)));
    const where = [...corpus.entries()].filter(([, text]) => lines.every(l => text.includes(l))).map(([k]) => k);
    rows.push({ id, cmd: b.c, found, where, derived: b.derived });
  }
}
const exact = rows.filter(r => r.found), derived = rows.filter(r => !r.found && r.derived), unknown = rows.filter(r => !r.found && !r.derived);
ok(`${exact.length} commands found verbatim in the sources`);
if (derived.length) {
  console.log(`  ! ${derived.length} documented derivations (approved in SPECIFICATIONS.md § 7):`);
  for (const r of derived) console.log(`      [${r.id}] ${r.cmd.split('\n')[0]}\n          ↳ ${r.derived}`);
}
for (const r of unknown) fail(`[${r.id}] not found in any source: ${r.cmd.split('\n')[0]}`);
if (args.includes('--verbose')) for (const r of exact) console.log(`      [${r.id}] ${r.cmd.split('\n')[0]}  ←  ${r.where.join(', ')}`);

/* 5. express version */
console.log('\n5. Express version (data/express.json)');
const express = await json('data/express.json');
let xbad = 0, xcmds = 0;
const xfail = msg => { fail(msg); xbad++; };
const xneed = key => { for (const [name, d] of [['en', en], ['fr', fr]]) if (get(d, key) === undefined) xfail(`${name}.json misses ${key}`); };
if (JSON.stringify(express).includes('"c":')) xfail('data/express.json contains a command: commands belong in data/guide.json');
const xids = new Set();
for (const part of express.parts) {
  xneed(`express.parts.${part.id}.title`); xneed(`express.parts.${part.id}.label`);
  for (const section of part.sections) {
    const key = `express.sections.${section.id}`;
    xneed(`${key}.title`);
    if (section.warn) xneed(`${key}.warn`);
    if (section.list) xneed(`${key}.items`);
    if (section.table) xneed(section.table);
    if (section.details && !guide.pages[section.details]) xfail(`section ${section.id}: unknown details page ${section.details}`);
    for (const step of section.steps) {
      const id = step.id || step.page;
      if (xids.has(id)) xfail(`duplicate express step id ${id}`);
      xids.add(id);
      xneed(`express.steps.${id}.title`);
      const page = guide.pages[step.page];
      if (!page) { xfail(`step ${id}: unknown page ${step.page}`); continue; }
      for (const i of [...(step.cmds || []), ...(step.verify || [])]) {
        if (!page.blocks[i] || page.blocks[i].t !== 'cmd') xfail(`step ${id}: block ${i} of ${step.page} is not a command`);
        else xcmds++;
      }
      if (!step.cmds) xcmds += page.blocks.filter(b => b.t === 'cmd' && b.zone !== 'trouble').length;
    }
  }
}
const extraSteps = Object.keys(en.express.steps).filter(id => !xids.has(id));
if (extraSteps.length) xfail(`unused express.steps keys: ${extraSteps.join(', ')}`);
if (!xbad) ok(`${xids.size} steps, ${xcmds} commands, all taken from data/guide.json; texts present in both languages`);

console.log(failures ? `\n${failures} problem(s) found.` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
