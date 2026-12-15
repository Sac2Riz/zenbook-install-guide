// « Essaim » theme effects, adapted from the 10-essaim design: titles made of character
// particles (edges drawn with - / | \ along the letter slope, inside with dense signs), pulled
// home by a damped spring and pushed by the pointer; plus a scramble effect on links.
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');
const SLOPES = ['-', '/', '|', '\\'];
const DENSE = ['#', '%', '@', '&', '*', '+'];
const COLORS = () => {
  const st = getComputedStyle(document.documentElement);
  return [st.getPropertyValue('--fx-hot').trim(), st.getPropertyValue('--fx-edge').trim(), st.getPropertyValue('--fx-fill').trim()];
};

const titles = new Set();
let running = false;
let t0 = performance.now();

class LiveTitle {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.text = canvas.dataset.text || '';
    this.big = canvas.dataset.size === 'hero';
    this.p = [];
    this.pointer = null;
    this.visible = false;
    const pos = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    canvas.addEventListener('pointermove', e => { this.pointer = pos(e); });
    canvas.addEventListener('pointerleave', () => { this.pointer = null; });
    canvas.addEventListener('pointerdown', e => { const p = pos(e); this.explode(p.x, p.y); });
    this.observer = new IntersectionObserver(([entry]) => {
      const was = this.visible;
      this.visible = entry.isIntersecting;
      if (this.visible && !was && !REDUCED.matches) this.scatter();
      if (this.visible) start();
    }, { threshold: 0.15 });
    this.observer.observe(canvas);
  }

  build() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = this.W = this.c.clientWidth, H = this.H = this.c.clientHeight;
    if (!W || !H) return;
    this.c.width = Math.round(W * dpr);
    this.c.height = Math.round(H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // smaller characters on big titles; larger cells on phones = fewer particles
    this.fs = this.big ? (W < 600 ? 7 : 10) : (W < 600 ? 6 : 8);
    this.ctx.font = `600 ${this.fs}px "Red Hat Mono", monospace`; // i18n-ignore
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    const cw = this.ctx.measureText('M').width, ch = this.fs * 1.05;
    const off = document.createElement('canvas');
    off.width = W; off.height = H;
    const o = off.getContext('2d', { willReadFrequently: true });
    const family = '"Bricolage Grotesque", "Arial Black", sans-serif'; // i18n-ignore
    o.font = `800 100px ${family}`;
    const m = o.measureText(this.text);
    const size = Math.min(100 * W * (this.big ? 0.96 : 0.9) / m.width, H * (this.big ? 1.05 : 0.98));
    o.font = `800 ${size}px ${family}`;
    o.textBaseline = 'alphabetic';
    o.fillStyle = '#fff';
    const m2 = o.measureText(this.text);
    const asc = m2.actualBoundingBoxAscent, desc = m2.actualBoundingBoxDescent;
    const x0 = this.big ? (W - m2.width) / 2 : 0;
    o.fillText(this.text, x0, (H - (asc + desc)) / 2 + asc);
    const d = o.getImageData(0, 0, W, H).data;
    const alpha = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : d[((y | 0) * W + (x | 0)) * 4 + 3] / 255;
    const old = this.p;
    this.p = [];
    for (let y = ch / 2; y < H; y += ch) for (let x = cw / 2; x < W; x += cw) {
      if (alpha(x, y) < 0.5) continue;
      // alpha gradient (central differences) gives the edge strength and direction
      const gx = alpha(x + cw, y) - alpha(x - cw, y), gy = alpha(x, y + ch) - alpha(x, y - ch);
      let car, edge = false;
      if (Math.hypot(gx, gy) > 0.35) {
        const ang = Math.atan2(gy, gx) + Math.PI / 2; // tangent is perpendicular to the gradient
        car = SLOPES[((Math.round(-ang / (Math.PI / 4)) % 4) + 4) % 4];
        edge = true;
      } else car = DENSE[(Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5) | 0) % DENSE.length];
      const prev = old[this.p.length];
      this.p.push({ hx: x, hy: y, x: prev ? prev.x : x, y: prev ? prev.y : y, vx: 0, vy: 0, car, edge, ph: Math.random() * 6.28 });
    }
    if (!this.built && !REDUCED.matches) this.scatter();
    this.built = true;
    this.draw();
  }

  scatter() {
    for (const q of this.p) {
      q.x = Math.random() * this.W;
      q.y = Math.random() * this.H * (Math.random() < 0.5 ? -1 : 2);
      q.vx = q.vy = 0;
    }
  }

  explode(cx, cy) {
    for (const q of this.p) {
      const dx = q.x - cx, dy = q.y - cy, d = Math.hypot(dx, dy) + 1;
      const f = (REDUCED.matches ? 4 : 26) * (0.4 + Math.random()) * Math.min(1, 300 / d);
      q.vx += dx / d * f; q.vy += dy / d * f;
    }
    start();
  }

  step(t) {
    const R = this.big ? 110 : 70, R2 = R * R, s = this.pointer, still = REDUCED.matches;
    for (const q of this.p) {
      const hx = q.hx + (still ? 0 : Math.sin(t * 1.3 + q.ph) * 0.6);
      const hy = q.hy + (still ? 0 : Math.cos(t * 1.1 + q.ph) * 0.6);
      q.vx += (hx - q.x) * 0.045; q.vy += (hy - q.y) * 0.045;
      if (s) {
        const dx = q.x - s.x, dy = q.y - s.y, d2 = dx * dx + dy * dy;
        if (d2 < R2 && d2 > 0.01) {
          const d = Math.sqrt(d2), f = (1 - d / R) ** 2 * 6;
          q.vx += dx / d * f + (Math.random() - 0.5) * f * 0.6;
          q.vy += dy / d * f + (Math.random() - 0.5) * f * 0.6;
        }
      }
      q.vx *= 0.84; q.vy *= 0.84;
      q.x += q.vx; q.y += q.vy;
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.W, this.H);
    // three color batches: moving fast, edge, inside
    const batches = [[], [], []];
    for (const q of this.p) batches[Math.abs(q.vx) + Math.abs(q.vy) > 1.2 ? 0 : q.edge ? 1 : 2].push(q);
    const colors = COLORS();
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = colors[k];
      for (const q of batches[k]) ctx.fillText(q.car, q.x, q.y);
    }
  }

  destroy() { this.observer.disconnect(); }
}

function loop(now) {
  if (!running) return;
  const t = (now - t0) / 1000;
  for (const lt of titles) if (lt.visible && lt.built) { lt.step(t); lt.draw(); }
  requestAnimationFrame(loop);
}
function start() {
  if (running || document.hidden || REDUCED.matches || !titles.size) return;
  running = true;
  requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else start(); });

let resizeTimer, lastWidth = window.innerWidth;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (window.innerWidth === lastWidth) return; // ignore mobile toolbar height changes
    lastWidth = window.innerWidth;
    titles.forEach(lt => lt.build());
  }, 150);
});

/* Scramble: on hover / focus, characters turn into noise then settle left to right. */
const NOISE = '!<>-_\\/[]{}=+*^?#%@&';
function scramble(el) {
  const original = el.textContent;
  let frame = null;
  const run = () => {
    if (REDUCED.matches) return;
    cancelAnimationFrame(frame);
    const begin = performance.now();
    const tick = now => {
      const k = (now - begin) / 600;
      let s = '';
      for (let i = 0; i < original.length; i++) {
        s += original[i] === ' ' || i / original.length < k ? original[i] : NOISE[(Math.random() * NOISE.length) | 0];
      }
      el.textContent = s;
      if (k < 1) frame = requestAnimationFrame(tick); else el.textContent = original;
    };
    frame = requestAnimationFrame(tick);
  };
  const host = el.closest('a, button') || el;
  host.addEventListener('pointerenter', run);
  host.addEventListener('focus', run);
  return () => { cancelAnimationFrame(frame); el.textContent = original; host.removeEventListener('pointerenter', run); host.removeEventListener('focus', run); };
}

// Loaded lazily: the Trame theme must not download the Essaim fonts.
let fontsPromise = null;
const fontsReady = () => fontsPromise || (fontsPromise = document.fonts
  ? Promise.race([
    Promise.all([document.fonts.load('800 100px "Bricolage Grotesque"'), document.fonts.load('600 10px "Red Hat Mono"')]), // i18n-ignore
    new Promise(resolve => setTimeout(resolve, 1500)),
  ]).catch(() => {})
  : Promise.resolve());

// Mount canvases [data-fx="title"] and scramble targets [data-scramble] inside root.
export function mount(root) {
  const mine = [];
  const undo = [];
  root.querySelectorAll('canvas[data-fx="title"]').forEach(c => {
    const lt = new LiveTitle(c);
    titles.add(lt);
    mine.push(lt);
  });
  root.querySelectorAll('[data-scramble]').forEach(el => undo.push(scramble(el)));
  fontsReady().then(() => { mine.forEach(lt => { if (titles.has(lt)) lt.build(); }); t0 = performance.now(); start(); });
  return () => {
    mine.forEach(lt => { lt.destroy(); titles.delete(lt); });
    undo.forEach(fn => fn());
    if (!titles.size) running = false;
  };
}
