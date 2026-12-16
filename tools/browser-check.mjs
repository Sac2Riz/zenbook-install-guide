// Drives a headless Chromium browser (Edge or Chrome) over the DevTools protocol:
// the page × 2 themes × 2 languages at 375 px and 1440 px, console errors, failed or
// third-party requests, horizontal overflow, Copy buttons, back-to-top button,
// reduced motion, external links, and screenshots.
// Usage: node tools/serve.mjs  (in another terminal), then
//        node tools/browser-check.mjs [outDir] [--base http://localhost:8000/] [--browser path]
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
const externalLinks = new Set();

/* 1. the page, 2 themes × 2 languages × 2 widths, screenshots */
console.log('\n1. Themes × languages × widths');
const express = JSON.parse(await readFile(join(root, 'data/express.json'), 'utf8'));
async function load(theme, lang) {
  await send('Page.navigate', { url: BASE });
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
      const ctx = `${theme}/${lang}/${width}`;
      events.length = 0;
      await load(theme, lang);
      const r = await evaluate(`({
        h1: document.querySelectorAll('main h1').length,
        over: Math.max(document.documentElement.scrollWidth, window.innerWidth) - ${width},
        keys: [...document.querySelectorAll('main, header, aside, footer')].map(n => n.innerText).join(' ').match(/\\b(?:ui|express|themes|languages)\\.[a-z][\\w.-]+\\b/g) || [],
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
        await screenshot(`${theme}-${width}`);
        if (width === 375) {
          await evaluate(`document.getElementById('btn-menu').click(); true`);
          await sleep(400);
          await screenshot(`${theme}-${width}-menu`, false);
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

/* 2. Copy: every button copies exactly the guide.json command, in page order */
console.log('\n2. Copy buttons and interactions');
await setViewport(375);
await load('trame', 'fr');
const xExpected = [];
for (const part of express.parts) for (const section of part.sections) for (const step of section.steps) {
  const pg = guide.pages[step.page];
  const verify = step.verify || [];
  const main = step.cmds ? step.cmds.map(i => pg.commands[i]) : pg.commands.filter((c, i) => !verify.includes(i));
  for (const b of [...main, ...verify.map(i => pg.commands[i])]) xExpected.push(b.c.replace(/\{\{(\w+)\}\}/g, (m, n) => guide.defaults[n]));
}
await evaluate(`window.__copied = []; navigator.clipboard.writeText = async t => { window.__copied.push(t); }; document.querySelectorAll('main .cmd .copy').forEach(b => b.click()); true`);
await sleep(200);
const xGot = await evaluate('window.__copied');
const xBad = xExpected.map((c, i) => (xGot[i] === c ? null : i)).filter(i => i !== null);
if (xGot.length === xExpected.length && !xBad.length) pass(`${xGot.length} Copy buttons copy the exact guide.json command (raw, no ↪)`);
else problem(`copy mismatch: ${xGot.length} copied, ${xExpected.length} expected, first bad #${xBad[0]}: ${JSON.stringify(xGot[xBad[0]])}`);

// Internal links: every #anchor points to an element of the page.
const badAnchors = await evaluate(`[...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href')).filter(h => !document.getElementById(h.slice(1)))`);
if (!badAnchors.length) pass('every internal link points to a section of the page'); else problem(`broken anchors: ${badAnchors.join(', ')}`);

// Back-to-top button: hidden at the top, shown after scrolling, brings the reader back up.
const topHidden = await evaluate(`document.getElementById('btn-top').hidden`);
await evaluate(`window.scrollTo(0, document.body.scrollHeight); true`);
await sleep(300);
const topShown = await evaluate(`(() => { const b = document.getElementById('btn-top'); const r = b.getBoundingClientRect(); return !b.hidden && r.right <= innerWidth && r.bottom <= innerHeight && !!b.getAttribute('aria-label'); })()`);
await evaluate(`document.getElementById('btn-top').click(); true`);
await waitFor('window.scrollY === 0', 4000).catch(() => {});
const backUp = await evaluate(`window.scrollY === 0 && document.activeElement === document.querySelector('main h1')`);
if (topHidden && topShown && backUp) pass('back-to-top button appears after scrolling, bottom right, and goes back to the title');
else problem(`back-to-top ${JSON.stringify({ topHidden, topShown, backUp })}`);


/* 3. Reduced motion */
console.log('\n3. Reduced motion');
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await setViewport(1440);
for (const theme of ['trame', 'essaim']) {
  await load(theme, 'fr');
  await sleep(1200);
  const shotA = (await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1440, height: 400, scale: 0.5 } })).data;
  await sleep(700);
  const shotB = (await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1440, height: 400, scale: 0.5 } })).data;
  if (shotA === shotB) pass(`${theme}: header effect is static with reduced motion`); else problem(`${theme}: header effect still moves with reduced motion`);
}
await send('Emulation.setEmulatedMedia', { features: [] });
drainEvents('interactions');

/* 7. External links */
console.log('\n4. External links');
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
