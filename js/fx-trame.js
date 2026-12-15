// « Trame » theme effects, adapted from the 05-trame design: ASCII figures drawn into <pre>
// elements (Truchet tiling, vector field) and generative noise rules shifted by scrolling.
// Figures only animate while visible, at ~30 fps, and stop with prefers-reduced-motion.
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');

// Cell size of a <pre>: character width and line height give the grid.
function measure(pre) {
  const probe = document.createElement('span');
  probe.textContent = 'MMMMMMMMMM';
  probe.style.cssText = 'visibility:hidden;position:absolute';
  pre.appendChild(probe);
  const cw = probe.getBoundingClientRect().width / 10 || 8;
  probe.remove();
  const st = getComputedStyle(pre);
  const ch = parseFloat(st.lineHeight) || cw * 2;
  const iw = pre.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
  const ih = pre.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom);
  return { cols: Math.max(4, Math.floor(iw / cw)), rows: Math.max(1, Math.floor(ih / ch)), cw, ch };
}

const figures = new Set();
let running = false;
let lastFrame = 0;

function loop(now) {
  if (!running) return;
  if (now - lastFrame > 33) {
    lastFrame = now;
    for (const f of figures) if (f.visible) draw(f);
  }
  requestAnimationFrame(loop);
}
function start() {
  if (running || document.hidden || REDUCED.matches || !figures.size) return;
  running = true;
  requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else start(); });

function draw(f) { f.el.textContent = f.render(f); }

function figure(el, init, render, onTap) {
  const f = { el, init, render, visible: false, pointer: null, t: Math.random() * 100 };
  f.resize = () => { Object.assign(f, measure(el)); init(f); draw(f); };
  const pos = e => {
    const r = el.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  el.addEventListener('pointermove', e => { f.pointer = pos(e); });
  el.addEventListener('pointerleave', () => { f.pointer = null; });
  if (onTap) el.addEventListener('pointerdown', e => { onTap(f, pos(e)); draw(f); });
  f.observer = new IntersectionObserver(([entry]) => { f.visible = entry.isIntersecting; if (f.visible) start(); });
  f.observer.observe(el);
  figures.add(f);
  f.resize();
  start();
  return f;
}

/* Truchet tiling (« 10 PRINT »): each cell is / or \. A circular wave starts from the pointer
   (or the tap) and flips the cells it crosses. */
function truchet(el) {
  return figure(el, f => {
    f.cells = new Uint8Array(f.cols * f.rows).map(() => Math.random() < 0.5);
    f.ox = f.cols / 2; f.oy = f.rows / 2; f.radius = 0;
  }, f => {
    if (f.pointer) { f.ox = f.pointer.x * f.cols; f.oy = f.pointer.y * f.rows; }
    f.radius += 0.55;
    const rmax = Math.hypot(Math.max(f.ox, f.cols - f.ox), Math.max(f.oy, f.rows - f.oy) * 2) + 1;
    if (f.radius > rmax) f.radius = 0;
    let s = '';
    for (let y = 0; y < f.rows; y++) {
      for (let x = 0; x < f.cols; x++) {
        const i = y * f.cols + x;
        // cells are twice as tall as wide
        const d = Math.hypot(x - f.ox, (y - f.oy) * 2);
        if (!REDUCED.matches && Math.abs(d - f.radius) < 0.6 && Math.random() < 0.5) f.cells[i] ^= 1;
        s += f.cells[i] ? '/' : '\\';
      }
      s += '\n';
    }
    return s;
  }, (f, p) => { f.ox = p.x * f.cols; f.oy = p.y * f.rows; f.radius = 0; });
}

/* Vector field: the angle (modulo π) is drawn with - / | \ ; the bars turn towards the pointer. */
const BARS = ['-', '/', '|', '\\'];
function field(el) {
  return figure(el, () => {}, f => {
    f.t += 0.02;
    const asp = f.ch / f.cw;
    let s = '';
    for (let j = 0; j < f.rows; j++) {
      for (let i = 0; i < f.cols; i++) {
        let ang = Math.sin(i * 0.09 + f.t) + Math.cos(j * 0.35 - f.t * 0.8) * 1.3;
        if (f.pointer) {
          const dx = f.pointer.x * f.cols - i, dy = (f.pointer.y * f.rows - j) * asp;
          const w = Math.exp(-(dx * dx + dy * dy) / 900);
          ang = ang * (1 - w) + Math.atan2(dy, dx) * w;
        }
        // screen y points down: invert so that / rises to the right
        s += BARS[((Math.round(-ang / (Math.PI / 4)) % 4) + 4) % 4];
      }
      s += '\n';
    }
    return s;
  });
}

/* Noise rules: rows of 1D value noise, shifted by the scroll position. */
const RULE = ' ._-=~^"';
const rules = new Set();
function hash(i) { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); }
function noise(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i) * (1 - u) + hash(i + 1) * u; }
function drawRule(r) {
  const phase = REDUCED.matches ? 0 : window.scrollY * 0.04;
  const { cols } = measure(r.el);
  let s = '';
  for (let l = 0; l < r.lines; l++) {
    for (let i = 0; i < cols; i++) {
      const v = noise(i * 0.08 + phase * (l + 1) + r.seed * 50 + l * 13) * noise(i * 0.31 - phase + l * 7);
      s += RULE[Math.min(RULE.length - 1, (v * RULE.length * 1.6) | 0)];
    }
    s += '\n';
  }
  r.el.textContent = s;
}
let scrollQueued = false;
window.addEventListener('scroll', () => {
  if (scrollQueued || !rules.size) return;
  scrollQueued = true;
  requestAnimationFrame(() => { scrollQueued = false; rules.forEach(drawRule); });
}, { passive: true });

function rule(el, seed = 0, lines = 2) {
  const r = { el, seed, lines };
  r.resize = () => drawRule(r);
  rules.add(r);
  drawRule(r);
  return r;
}

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { figures.forEach(f => f.resize()); rules.forEach(drawRule); }, 120);
});

// Mount every [data-fx] element inside root; returns a function that unmounts them.
export function mount(root) {
  const mine = [];
  root.querySelectorAll('[data-fx]').forEach(el => {
    const kind = el.dataset.fx;
    if (kind === 'truchet') mine.push(truchet(el));
    else if (kind === 'field') mine.push(field(el));
    else if (kind === 'rule') mine.push(rule(el, Number(el.dataset.seed || 0), Number(el.dataset.lines || 2)));
  });
  if (document.fonts) document.fonts.ready.then(() => mine.forEach(m => m.resize()));
  return () => {
    for (const m of mine) {
      if (m.observer) m.observer.disconnect();
      figures.delete(m);
      rules.delete(m);
    }
    if (!figures.size) running = false;
  };
}
