// Drives a headless Chromium browser (Edge or Chrome) over the DevTools protocol:
// every route × 2 themes × 2 languages at 375 px and 1440 px, console errors, failed or
// third-party requests, horizontal overflow, Copy buttons, personalisation, progress,
// reduced motion, external links, and screenshots.
// Usage: node tools/serve.mjs  (in another terminal), then
//        node tools/browser-check.mjs [outDir] [--base http://localhost:8000/] [--browser path] [--express-only]
import { spawn } from 'node:child_process';
import { mkdir, writeFile, mkdtemp, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const outDir = resolve(args[0] && !args[0].startsWith('--') ? args[0] : join(tmpdir(), 'zig-browser-check'));
const BASE = opt('--base', 'http://localhost:8000/');
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const candidates = [
  opt('--browser'),
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium', '/usr/bin/google-chrome',
].filter(Boolean);
const browserPath = candidates.find(p => existsSync(p));
if (!browserPath) { console.error('No Chromium-based browser found (use --browser).'); process.exit(2); }

await mkdir(outDir, { recursive: true });
const port = 9333;
const profile = await mkdtemp(join(tmpdir(), 'zig-profile-'));
const proc = spawn(browserPath, [`--headless=new`, `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) {
  try { targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); break; } catch { await sleep(200); }
}
const page = targets.find(t => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));

let nextId = 0;
const pending = new Map();
const events = [];
ws.addEventListener('message', ({ data }) => {
  const msg = JSON.parse(data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); } else if (msg.method) events.push(msg);
});
const send = (method, params = {}) => new Promise((res, rej) => {
  const id = ++nextId;
  pending.set(id, m => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result)));
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(`${r.exceptionDetails.text} ${r.exceptionDetails.exception?.description || ''}`);
  return r.result.value;
};
async function waitFor(expression, timeout = 5000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (await evaluate(expression).catch(() => false)) return true; await sleep(100); }
  const state = await evaluate(`JSON.stringify({ url: location.href, rs: document.readyState, theme: document.documentElement.dataset.theme, h1: !!document.querySelector("main h1"), ls: localStorage.getItem("zig.theme.v1") })`).catch(e => e.message);
  throw new Error(`timeout waiting for ${expression} -- state ${state}`);
}

await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });

const problems = [];
const report = { browser: browserPath, base: BASE, checks: [], problems, screenshots: [] };
const pass = msg => { report.checks.push(msg); console.log(`  ✓ ${msg}`); };
const problem = msg => { problems.push(msg); console.log(`  ✗ ${msg}`); };

function drainEvents(context) {
  for (const e of events.splice(0)) {
    if (e.method === 'Runtime.exceptionThrown') problem(`${context}: exception ${e.params.exceptionDetails.exception?.description || e.params.exceptionDetails.text}`);
    if (e.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(e.params.type)) problem(`${context}: console.${e.params.type} ${e.params.args.map(a => a.value ?? a.description).join(' ')}`);
    if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') problem(`${context}: ${e.params.entry.text} ${e.params.entry.url || ''}`);
    if (e.method === 'Network.requestWillBeSent') {
      const url = e.params.request.url;
      if (!url.startsWith(BASE) && !url.startsWith('data:')) problem(`${context}: third-party request ${url}`);
    }
    if (e.method === 'Network.responseReceived' && e.params.response.status >= 400) problem(`${context}: HTTP ${e.params.response.status} ${e.params.response.url}`);
    if (e.method === 'Network.loadingFailed' && !e.params.canceled) problem(`${context}: request failed ${e.params.errorText}`);
  }
}

async function setViewport(width) {
  await send('Emulation.setDeviceMetricsOverride', { width, height: width < 600 ? 812 : 900, deviceScaleFactor: 1, mobile: width < 600 });
}
async function load(theme, lang, hash = '#/') {
  await send('Page.navigate', { url: BASE });
  await waitFor('document.readyState === "complete"');
  await evaluate(`localStorage.setItem('zig.theme.v1', '${theme}'); localStorage.setItem('zig.lang.v1', '${lang}'); true`);
  await evaluate(`location.hash = '${hash}'; true`);
  await waitFor(`(location.hash || '#/') === '${hash}'`);
  await send('Page.reload', { ignoreCache: true });
  await sleep(300);
  await waitFor(`document.readyState === 'complete' && (location.hash || '#/') === '${hash}' && document.documentElement.dataset.theme === '${theme}' && !!document.querySelector('main h1')`);
  await sleep(150);
}
async function go(hash) {
  await evaluate(`location.hash = '${hash}'; true`);
  await waitFor(`location.hash === '${hash}' && !!document.querySelector('main h1')`);
  await sleep(150);
}
async function screenshot(name, fullPage = true) {
  const metrics = await send('Page.getLayoutMetrics');
  const height = Math.min(Math.ceil(metrics.cssContentSize.height), 16000);
  const width = Math.ceil(metrics.cssLayoutViewport.clientWidth);
  const shot = await send('Page.captureScreenshot', fullPage
    ? { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height, scale: 1 } }
    : { format: 'png' });
  const file = join(outDir, `${name}.png`);
  await writeFile(file, Buffer.from(shot.data, 'base64'));
  report.screenshots.push(file);
}

const guide = JSON.parse(await readFile(join(root, 'data/guide.json'), 'utf8'));
const KIND = { step: 'step', after: 'after', extra: 'extra' };
const routes = ['#/', ...guide.parts.flatMap(p => p.pages.map(id => `#/${KIND[p.kind]}/${id}`)), '#/glossary', '#/credits'];

const externalLinks = new Set();
const expressOnly = args.includes('--express-only');
if (!expressOnly) {
/* 1. every route, 2 themes × 2 languages × 2 widths */
console.log('\n1. Routes × themes × languages × widths');
for (const width of [375, 1440]) {
  await setViewport(width);
  for (const theme of ['trame', 'essaim']) {
    for (const lang of ['fr', 'en']) {
      const ctx = `${theme}/${lang}/${width}`;
      events.length = 0;
      await load(theme, lang);
      let overflow = [];
      for (const hash of routes) {
        await go(hash);
        const r = await evaluate(`({
          h1: document.querySelectorAll('main h1').length,
          over: Math.max(document.documentElement.scrollWidth, window.innerWidth) - ${width},
          lang: document.documentElement.lang,
          theme: document.documentElement.dataset.theme,
          keys: [...document.querySelectorAll('main, header, aside')].map(n => n.innerText).join(' ').match(/\\b(?:ui|pages|home|parts|views|glossary|personal)\\.[a-z][\\w.-]+\\b/g) || [],
          links: [...document.querySelectorAll('a[href^="http"]')].map(a => a.href),
        })`);
        if (r.h1 !== 1) problem(`${ctx} ${hash}: ${r.h1} h1 elements`);
        if (r.over > 0) overflow.push(`${hash} (+${r.over}px)`);
        if (r.lang !== lang || r.theme !== theme) problem(`${ctx} ${hash}: lang/theme not applied`);
        if (r.keys.length) problem(`${ctx} ${hash}: raw i18n keys shown: ${r.keys.slice(0, 3).join(', ')}`);
        r.links.forEach(l => externalLinks.add(l));
      }
      drainEvents(ctx);
      if (overflow.length) problem(`${ctx}: horizontal overflow on ${overflow.join(', ')}`);
      else pass(`${ctx}: ${routes.length} routes, no overflow`);
    }
  }
}

/* 2. screenshots: 375 and 1440, each theme (French), home + a destructive step + a long command */
console.log('\n2. Screenshots');
for (const width of [375, 1440]) {
  await setViewport(width);
  for (const theme of ['trame', 'essaim']) {
    await load(theme, 'fr');
    for (const [hash, name] of [['#/', 'home'], ['#/step/partition', 'partition'], ['#/step/bootloader', 'bootloader']]) {
      await go(hash);
      if (name === 'bootloader') await evaluate(`document.querySelector('details.trouble').open = true; true`);
      await sleep(theme === 'essaim' ? 2500 : 900); // let the particles settle
      await screenshot(`${theme}-${width}-${name}`);
    }
    if (width === 375) {
      await evaluate(`document.getElementById('btn-menu').click(); true`);
      await sleep(400);
      await screenshot(`${theme}-${width}-menu`, false);
      await evaluate(`document.getElementById('toc-drawer').close(); true`);
    }
  }
}
pass(`${report.screenshots.length} screenshots in ${outDir}`);

/* 3. Copy buttons: raw command, no ↪ / prompt / added line break */
console.log('\n3. Copy buttons');
await setViewport(375);
await load('trame', 'fr', '#/step/pacstrap');
await waitFor("!!document.querySelector('.cmd .copy')");
await evaluate(`window.__copied = []; navigator.clipboard.writeText = async t => { window.__copied.push(t); }; true`);
const expectedPacstrap = guide.pages.pacstrap.blocks.find(b => b.t === 'cmd').c;
await evaluate(`document.querySelector('.cmd .copy').click(); true`);
await sleep(200);
const copied = await evaluate('window.__copied[0]');
const wrapped = await evaluate(`(() => { const ln = document.querySelector('.cmd .ln'); return Math.round(ln.getBoundingClientRect().height / parseFloat(getComputedStyle(ln).lineHeight)); })()`);
if (copied === expectedPacstrap) pass(`pacstrap copied exactly (${copied.length} chars, displayed over ${wrapped} rows, no ↪ or line break)`);
else problem(`pacstrap copy mismatch: ${JSON.stringify(copied)}`);
const feedback = await evaluate(`document.querySelector('.cmd .copy').textContent`);
if (/Copié/.test(feedback)) pass('Copy button shows « Copié »'); else problem(`copy feedback: ${feedback}`);

let copyCount = 0, copyBad = [];
for (const [id, page] of Object.entries(guide.pages)) {
  const kind = guide.parts.find(p => p.pages.includes(id)).kind;
  await go(`#/${KIND[kind]}/${id}`);
  await evaluate(`window.__copied = []; document.querySelectorAll('details').forEach(d => d.open = true); document.querySelectorAll('.cmd .copy').forEach(b => b.click()); true`);
  await sleep(100);
  const got = await evaluate('window.__copied');
  const expected = page.blocks.filter(b => b.t === 'cmd').map(b => b.c.replace(/\{\{(\w+)\}\}/g, (m, n) => ({ ...guide.defaults, github: 'ton-pseudo' })[n]));
  const display = page.blocks.filter(b => b.t === 'cmd');
  // displayed order: main blocks first, then the troubleshooting ones
  const ordered = [...display.filter(b => b.zone !== 'trouble'), ...display.filter(b => b.zone === 'trouble')]
    .map(b => b.c.replace(/\{\{(\w+)\}\}/g, (m, n) => ({ ...guide.defaults, github: 'ton-pseudo' })[n]));
  copyCount += got.length;
  if (got.length !== expected.length || got.some((g, i) => g !== ordered[i])) copyBad.push(id);
}
if (copyBad.length) problem(`copy mismatch on: ${copyBad.join(', ')}`); else pass(`${copyCount} Copy buttons copy their exact command`);

/* 4. Personalisation: values applied everywhere, never interpreted as HTML */
console.log('\n4. Personalise');
await go('#/step/users');
await evaluate(`document.getElementById('btn-personal').click(); true`);
await sleep(200);
await evaluate(`(() => {
  const set = (n, v) => { const i = document.getElementById('personal-' + n); i.value = v; i.dispatchEvent(new Event('input')); };
  set('user', '<b>x</b>'); set('wifi', '"; rm -rf ~'); document.querySelector('#personal-form button[type=submit]').click(); return true; })()`);
await sleep(200);
const invalidKept = await evaluate(`document.getElementById('dlg-personal').open && !document.getElementById('personal-user-error').hidden && !localStorage.getItem('zig.personal.v1')?.includes('<b>')`);
if (invalidKept) pass('invalid user name « <b>x</b> » rejected, nothing saved'); else problem('invalid user name was accepted');
const wifiWarn = await evaluate(`!document.querySelector('.field__warning').hidden`);
if (wifiWarn) pass('Wi-Fi name with " shows the warning'); else problem('Wi-Fi warning not shown');
await evaluate(`(() => { const i = document.getElementById('personal-user'); i.value = 'alice'; i.dispatchEvent(new Event('input'));
  const h = document.getElementById('personal-host'); h.value = 'laptop'; h.dispatchEvent(new Event('input'));
  document.querySelector('#personal-form button[type=submit]').click(); return true; })()`);
await sleep(300);
const applied = await evaluate(`[...document.querySelectorAll('.cmd code')].map(c => c.textContent).join('\\n')`);
if (/useradd -m -G wheel alice/.test(applied) && /passwd alice/.test(applied)) pass('user name « alice » applied to displayed commands'); else problem(`personal value not applied: ${applied.slice(0, 120)}`);
await go('#/step/wifi-live');
const injected = await evaluate(`document.querySelectorAll('main b').length === 0 && [...document.querySelectorAll('.cmd code')].some(c => c.textContent.includes('connect ""; rm -rf ~"'))`);
if (injected) pass('Wi-Fi value shown as plain text, no HTML injected'); else problem('Wi-Fi value not rendered as text');
await evaluate(`window.__copied = []; navigator.clipboard.writeText = async t => { window.__copied.push(t); }; document.querySelectorAll('.cmd .copy')[2].click(); true`);
await sleep(100);
const wifiCopy = await evaluate('window.__copied[0]');
if (wifiCopy === 'iwctl station wlan0 connect ""; rm -rf ~"') pass('copied command uses the personalised value'); else problem(`copied: ${wifiCopy}`);
await send('Page.reload');
await waitFor('!!document.querySelector("main h1")');
const persisted = await evaluate(`[...document.querySelectorAll('.cmd code')].some(c => c.textContent.includes('rm -rf'))`);
if (persisted) pass('personal values survive a reload'); else problem('personal values lost after reload');
await evaluate(`localStorage.removeItem('zig.personal.v1'); true`);

/* 5. Progress */
console.log('\n5. Progress');
await go('#/step/keyboard');
await evaluate(`document.getElementById('done-check').click(); true`);
await sleep(100);
await send('Page.reload');
await waitFor('!!document.querySelector("main h1")');
const prog = await evaluate(`({ checked: document.getElementById('done-check').checked, text: document.querySelector('.toc__progress-text').textContent, now: document.querySelector('[role=progressbar]').getAttribute('aria-valuenow') })`);
if (prog.checked && prog.now === '1') pass(`progress kept after reload (${prog.text})`); else problem(`progress not kept: ${JSON.stringify(prog)}`);
await evaluate(`window.confirm = () => true; document.querySelector('.toc-column .link-btn').click(); true`);
await sleep(100);
const reset = await evaluate(`document.querySelector('[role=progressbar]').getAttribute('aria-valuenow') === '0' && !document.getElementById('done-check').checked`);
if (reset) pass('reset progress works'); else problem('reset progress failed');

/* 6. Reduced motion */
console.log('\n6. Reduced motion');
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await setViewport(1440);
await load('trame', 'fr', '#/');
await sleep(500);
const frameA = await evaluate(`document.querySelector('.fx-truchet').textContent + document.querySelector('.fx-field').textContent`);
await sleep(800);
const frameB = await evaluate(`document.querySelector('.fx-truchet').textContent + document.querySelector('.fx-field').textContent`);
if (frameA === frameB && frameA.length > 100) pass('Trame figures are static with reduced motion'); else problem('Trame figures still animate with reduced motion');
await load('essaim', 'fr', '#/');
await sleep(1200);
const shotA = (await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1440, height: 500, scale: 0.5 } })).data;
await sleep(700);
const shotB = (await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1440, height: 500, scale: 0.5 } })).data;
if (shotA === shotB) pass('Essaim particles are static with reduced motion'); else problem('Essaim particles still move with reduced motion');
await send('Emulation.setEmulatedMedia', { features: [] });
drainEvents('interactions');
}

/* 8. Express version (express/): one page, same checks, separate progress */
console.log('\n8. Express version');
const express = JSON.parse(await readFile(join(root, 'data/express.json'), 'utf8'));
const XURL = new URL('express/', BASE).href;
async function loadExpress(theme, lang) {
  await send('Page.navigate', { url: XURL });
  await waitFor('document.readyState === "complete"');
  await evaluate(`localStorage.setItem('zig.theme.v1', '${theme}'); localStorage.setItem('zig.lang.v1', '${lang}'); true`);
  await send('Page.reload', { ignoreCache: true });
  await sleep(300);
  await waitFor(`document.readyState === 'complete' && document.documentElement.dataset.theme === '${theme}' && document.documentElement.lang === '${lang}' && !!document.querySelector('main h1')`);
  await sleep(150);
}
for (const width of [375, 1440]) {
  await setViewport(width);
  for (const theme of ['trame', 'essaim']) {
    for (const lang of ['fr', 'en']) {
      const ctx = `express ${theme}/${lang}/${width}`;
      events.length = 0;
      await loadExpress(theme, lang);
      const r = await evaluate(`({
        h1: document.querySelectorAll('main h1').length,
        over: Math.max(document.documentElement.scrollWidth, window.innerWidth) - ${width},
        keys: [...document.querySelectorAll('main, header, aside, footer')].map(n => n.innerText).join(' ').match(/\\b(?:ui|express|pages|parts)\\.[a-z][\\w.-]+\\b/g) || [],
        links: [...document.querySelectorAll('a[href^="http"]')].map(a => a.href),
        steps: document.querySelectorAll('main .xstep').length,
        checks: document.querySelectorAll('main input[type=checkbox], .header-progress, .progress-line, [role=progressbar]').length,
        scramble: document.querySelectorAll('#toc-column [data-scramble]').length,
      })`);
      if (theme === 'essaim' && width === 1440) {
        // hover a section link: its text must scramble, then settle back
        const before = await evaluate(`document.querySelector('#toc-column [data-scramble]').textContent`);
        await evaluate(`document.querySelector('#toc-column .toc__link').dispatchEvent(new PointerEvent('pointerenter')); true`);
        await sleep(120);
        const during = await evaluate(`document.querySelector('#toc-column [data-scramble]').textContent`);
        await sleep(800);
        const after = await evaluate(`document.querySelector('#toc-column [data-scramble]').textContent`);
        if (r.scramble > 0 && during !== before && after === before) pass(`${ctx}: ${r.scramble} side links scramble on hover`);
        else problem(`${ctx}: side links do not scramble (${r.scramble}, ${JSON.stringify([before, during, after])})`);
      }
      if (r.h1 !== 1) problem(`${ctx}: ${r.h1} h1 elements`);
      if (r.keys.length) problem(`${ctx}: raw i18n keys shown: ${r.keys.slice(0, 3).join(', ')}`);
      r.links.forEach(l => externalLinks.add(l));
      if (theme === 'essaim') await sleep(2500); else await sleep(900);
      if (lang === 'fr') {
        await screenshot(`express-${theme}-${width}`);
        if (width === 375) {
          await evaluate(`document.getElementById('btn-menu').click(); true`);
          await sleep(400);
          await screenshot(`express-${theme}-${width}-menu`, false);
          await evaluate(`document.getElementById('toc-drawer').close(); true`);
        }
      }
      drainEvents(ctx);
      if (r.over > 0) problem(`${ctx}: horizontal overflow +${r.over}px`);
      else if (r.checks) problem(`${ctx}: ${r.checks} progress elements or checkboxes left`);
      else pass(`${ctx}: ${r.steps} steps, no progress or checkbox, no overflow`);
    }
  }
}

// Copy: every button copies exactly the guide.json command, in page order.
await setViewport(375);
await loadExpress('trame', 'fr');
const xExpected = [];
for (const part of express.parts) for (const section of part.sections) for (const step of section.steps) {
  const pg = guide.pages[step.page];
  const main = step.cmds ? step.cmds.map(i => pg.blocks[i]) : pg.blocks.filter(b => b.t === 'cmd' && b.zone !== 'trouble');
  for (const b of [...main, ...(step.verify || []).map(i => pg.blocks[i])]) xExpected.push(b.c.replace(/\{\{(\w+)\}\}/g, (m, n) => ({ ...guide.defaults, github: 'ton-pseudo' })[n]));
}
await evaluate(`window.__copied = []; navigator.clipboard.writeText = async t => { window.__copied.push(t); }; document.querySelectorAll('main .cmd .copy').forEach(b => b.click()); true`);
await sleep(200);
const xGot = await evaluate('window.__copied');
const xBad = xExpected.map((c, i) => (xGot[i] === c ? null : i)).filter(i => i !== null);
if (xGot.length === xExpected.length && !xBad.length) pass(`express: ${xGot.length} Copy buttons copy the exact guide.json command (raw, no ↪)`);
else problem(`express copy mismatch: ${xGot.length} copied, ${xExpected.length} expected, first bad #${xBad[0]}: ${JSON.stringify(xGot[xBad[0]])}`);

// No link back to the full version and no Details links (removed on request).
const backLinks = await evaluate(`[...document.querySelectorAll('a')].filter(a => a.getAttribute('href').startsWith('../')).length`);
if (!backLinks) pass('express: no link to the full version'); else problem(`express: ${backLinks} links to the full version`);

// Header: no Keyboard or Personalise button (nor their dialogs) in the express version.
const noTools = await evaluate(`!document.getElementById('btn-keyboard') && !document.getElementById('btn-personal') && !document.getElementById('dlg-keyboard') && !document.getElementById('dlg-personal')`);
if (noTools) pass('express: no Keyboard / Personalise button or dialog'); else problem('express: Keyboard or Personalise still present');

// Back-to-top button: hidden at the top, shown after scrolling, brings the reader back up.
const topHidden = await evaluate(`document.getElementById('btn-top').hidden`);
await evaluate(`window.scrollTo(0, document.body.scrollHeight); true`);
await sleep(300);
const topShown = await evaluate(`(() => { const b = document.getElementById('btn-top'); const r = b.getBoundingClientRect(); return !b.hidden && r.right <= innerWidth && r.bottom <= innerHeight && !!b.getAttribute('aria-label'); })()`);
await evaluate(`document.getElementById('btn-top').click(); true`);
await waitFor('window.scrollY === 0', 4000).catch(() => {});
const backUp = await evaluate(`window.scrollY === 0 && document.activeElement === document.querySelector('main h1')`);
if (topHidden && topShown && backUp) pass('express: back-to-top button appears after scrolling, bottom right, and goes back to the title');
else problem(`express: back-to-top ${JSON.stringify({ topHidden, topShown, backUp })}`);

// Discreet link from the full guide.
await load('trame', 'fr', '#/');
const backLink = await evaluate(`!!document.querySelector('a[href="express/"]')`);
if (backLink) pass('full guide: discreet « Version express » link present'); else problem('full guide: no link to the express version');
drainEvents('express interactions');

/* 7. External links */
console.log('\n7. External links');
for (const url of externalLinks) {
  try {
    const res = await fetch(url, { method: 'GET', redirect: 'follow', headers: { 'User-Agent': 'link-check' } });
    if (res.status >= 400) problem(`link ${url} → HTTP ${res.status}`); else pass(`link ${url} → ${res.status}`);
  } catch (e) { problem(`link ${url} → ${e.message}`); }
}

await writeFile(join(outDir, 'report.json'), JSON.stringify(report, null, 2));
ws.close();
proc.kill();
console.log(problems.length ? `\n${problems.length} problem(s). Report: ${join(outDir, 'report.json')}` : `\nAll browser checks passed. Report: ${join(outDir, 'report.json')}`);
process.exit(problems.length ? 1 : 0);
