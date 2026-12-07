// Tiny deterministic timeline helpers. Every scene exposes render(t) (seconds).
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const prog = (t, a, b) => clamp((t - a) / (b - a));
const eprog = (t, a, b) => ease(prog(t, a, b));
const lerp = (a, b, p) => a + (b - a) * p;
const $ = (s) => document.querySelector(s);
const show = (el, on) => { (typeof el === 'string' ? $(el) : el).style.display = on ? '' : 'none'; };
const fade = (el, o) => { el = typeof el === 'string' ? $(el) : el; el.style.opacity = o; el.style.visibility = o <= 0.001 ? 'hidden' : 'visible'; };
// typed text: chars appear between a and b
const typed = (t, s, a, b) => { const arr = Array.from(s); const n = Math.round(arr.length * prog(t, a, b)); return arr.slice(0, n).join(''); };

// Cursor: path of {t, x, y, click?}. Moves with easing between points.
function resolve(p) {
  if (!p.el) return p;
  const r = document.querySelector(p.el).getBoundingClientRect();
  const st = document.querySelector('#stage').getBoundingClientRect();
  return { ...p, x: r.left - st.left + (p.dx != null ? p.dx : r.width / 2), y: r.top - st.top + (p.dy != null ? p.dy : r.height / 2) };
}
function cursorAt(path, t) {
  path = path.map(resolve);
  let p = path[0];
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    if (t >= a.t && t <= b.t) {
      const k = ease(prog(t, a.t + (a.hold || 0), b.t));
      return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) };
    }
    if (t > b.t) p = b;
  }
  return { x: p.x, y: p.y };
}
function renderCursor(path, t) {
  const c = cursorAt(path, t);
  path = path.map(resolve);
  const cur = $('#cursor');
  cur.style.transform = `translate(${c.x}px, ${c.y}px)`;
  let press = 0, ring = -1;
  for (const p of path) {
    if (!p.click) continue;
    const d = t - p.t;
    if (d >= -0.08 && d < 0.12) press = 1;
    if (d >= 0 && d < 0.5) ring = d / 0.5;
  }
  cur.querySelector('svg').style.transform = press ? 'scale(0.86)' : 'none';
  const r = $('#ripple');
  if (ring >= 0) {
    r.style.display = '';
    r.style.transform = `translate(${c.x}px, ${c.y}px) scale(${0.3 + ring * 1.1})`;
    r.style.opacity = 0.55 * (1 - ring);
  } else r.style.display = 'none';
}
const CURSOR_HTML = `<div id="ripple"></div><div id="cursor"><svg width="22" height="28" viewBox="0 0 22 28"><path d="M2 2 L2 22 L7.2 17.4 L10.6 25.4 L14 24 L10.7 16.2 L17.6 16.2 Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg></div>`;
const CURSOR_CSS = `#cursor{position:absolute;left:0;top:0;z-index:9999;pointer-events:none;margin:-2px 0 0 -2px}
#cursor svg{transform-origin:2px 2px;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.35))}
#ripple{position:absolute;left:-22px;top:-22px;width:44px;height:44px;border-radius:50%;background:#09c286;z-index:9998;pointer-events:none}`;
document.head.insertAdjacentHTML('beforeend', `<style>${CURSOR_CSS}</style>`);
