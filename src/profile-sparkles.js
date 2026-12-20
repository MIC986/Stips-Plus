/*
 * Stips++ — sparkles over a profile's header (a reward of the flower path at
 * 1,000 flowers): small things that twinkle, rise or fall over the cover.
 *
 * Saved as its number and a color (0 = each kind's own colors, 1–15 =
 * COLORS). Numbers are fixed: never reuse or renumber one.
 *
 * Every piece moves with transform and opacity only, the places are the same
 * each time (no random), and nothing moves with "reduce motion" on.
 *
 * API (globalThis.StipsProfileSparkles): list, COLORS, COLOR_NAMES, byId(id),
 * layersFor(id, color, more) -> a <div class="stx-spk">. more = { n, size, dur } multipliers
 * (the profile page is much bigger than a menu tile).
 */
(function (root) {
  'use strict';
  if (root.StipsProfileSparkles) return;

  const COLORS = [null, '#ffffff', '#ffd45e', '#ff8fb8', '#ff5d5d', '#ffa149', '#7ee08a', '#4fd1c5', '#6cc4ff', '#8a9bff', '#c58bff', '#f2a7ff', '#e8c07a', '#c0c7d0', '#2b2b2b', '#ff6fd8'];
  const COLOR_NAMES = ['הצבעים שלהם', 'לבן', 'זהב', 'ורוד', 'אדום', 'כתום', 'ירוק', 'טורקיז', 'תכלת', 'כחול', 'סגול', 'לילך', 'שמפניה', 'כסף', 'שחור', 'מג׳נטה'];

  const svg = (vb, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='${vb}'>${body}</svg>`)}")`;
  // soft round light: the core is solid, the edge fades out
  const SOFT = `<radialGradient id='s'><stop offset='0' stop-opacity='1'/><stop offset='.35' stop-opacity='.85'/><stop offset='1' stop-opacity='0'/></radialGradient>`;
  const SHAPES = {
    // a thin four-point glint with a soft glow in the middle
    twinkle: svg('0 0 40 40', `${SOFT}<circle cx='20' cy='20' r='9' fill='url(#s)'/><path d='M20 1C20.7 13 27 19.3 39 20 27 20.7 20.7 27 20 39 19.3 27 13 20.7 1 20 13 19.3 19.3 13 20 1Z'/>`),
    star: svg('0 0 24 24', `<path d='M12 2.6l2.7 5.6 6.1.8-4.5 4.2 1.2 6L12 16.3l-5.5 2.9 1.2-6-4.5-4.2 6.1-.8z' stroke='black' stroke-width='1.6' stroke-linejoin='round'/>`),
    dot: svg('0 0 20 20', `${SOFT}<circle cx='10' cy='10' r='10' fill='url(#s)'/>`),
    glow: svg('0 0 20 20', `<radialGradient id='g'><stop offset='.12' stop-opacity='1'/><stop offset='.3' stop-opacity='.55'/><stop offset='1' stop-opacity='0'/></radialGradient><circle cx='10' cy='10' r='10' fill='url(#g)'/>`),
    heart: svg('0 0 24 22', `<path d='M12 21.4L10.3 19.9C4.2 14.4 0 10.6 0 6.1 0 2.6 2.7 0 6.1 0 8.1 0 10.1 1 12 2.6 13.9 1 15.9 0 17.9 0 21.3 0 24 2.6 24 6.1 24 10.6 19.8 14.4 13.7 19.9Z'/>`),
    bubble: svg('0 0 24 24', `<circle cx='12' cy='12' r='11' fill-opacity='.14'/><circle cx='12' cy='12' r='10.6' fill='none' stroke='black' stroke-width='1.1' stroke-opacity='.8'/><path d='M6.6 9A6 6 0 0 1 9.6 6.2' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round'/>`),
    flake: svg('0 0 24 24', `<g stroke='black' stroke-width='1.6' stroke-linecap='round' fill='none'><path d='M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10'/><path d='M9.5 4l2.5 2 2.5-2M9.5 20l2.5-2 2.5 2M4.4 10.4l3 .8-1 3M19.6 13.6l-3-.8 1-3M5.4 9.6l1 3-3 .8M18.6 14.4l-1-3 3-.8'/></g>`),
    confetti: svg('0 0 10 16', `<rect width='10' height='16' rx='2'/>`),
    petal: svg('0 0 20 24', `<path d='M10 0C16 5 19 11 17 17 15 22 12 24 10 21 8 24 5 22 3 17 1 11 4 5 10 0Z'/>`),
    note: svg('0 0 20 24', `<path d='M7 2.5L19 0V16.5A3.6 3 0 1 1 16.5 13.6V5.4L9.5 6.9V19.5A3.6 3 0 1 1 7 16.6Z'/>`),
  };

  // each kind: shapes, how it moves, how many, sizes, its own colors, and the
  // colors it takes on a light page (where white would vanish)
  const LIST = [
    { id: 1, name: 'נצנוצים', shape: 'twinkle', move: 'twinkle', n: 9, size: [9, 18], dur: [3.6, 6], colors: ['#ffffff', '#fff6d0'], light: ['#f2b100', '#ffc53d'] },
    { id: 2, name: 'אבקת זהב', shape: 'dot', move: 'rise', n: 16, size: [3, 6], dur: [7, 12], colors: ['#ffe08a', '#f6c453', '#fff2c4'], light: ['#e0a100', '#f0b429', '#d49200'] },
    { id: 3, name: 'כוכבים', shape: 'star', move: 'twinkle', n: 7, size: [7, 12], dur: [4, 6.5], colors: ['#fff6c8', '#ffd45e', '#ffffff'], light: ['#f2b100', '#ffc53d', '#e6a000'] },
    { id: 4, name: 'גחליליות', shape: 'glow', move: 'wander', n: 9, size: [10, 18], dur: [7, 12], colors: ['#f4ff9e', '#d8ff6a', '#fff9b8'], light: ['#b5d400', '#9cc200', '#c9dc3a'] },
    { id: 5, name: 'לבבות', shape: 'heart', move: 'rise', n: 6, size: [8, 14], dur: [8, 13], colors: ['#ff7aa8', '#ff4f86', '#ffb3cb'], light: ['#ff5c93', '#ff3d77', '#ff8db3'] },
    { id: 6, name: 'בועות', shape: 'bubble', move: 'rise', n: 7, size: [9, 20], dur: [8, 13], colors: ['#ffffff', '#d4f3ff'], light: ['#5bb6e8', '#86c9ef'] },
    { id: 7, name: 'שלג', shape: ['dot', 'dot', 'flake'], move: 'fall', n: 14, size: [4, 11], dur: [9, 15], colors: ['#ffffff', '#eef8ff'], light: ['#8fc3ea', '#a9d2f0'] },
    { id: 8, name: 'קונפטי', shape: 'confetti', move: 'flutter', n: 10, size: [5, 8], dur: [6, 10], colors: ['#ff6b8b', '#ffd45e', '#4fd1c5', '#8a9bff', '#7ee08a'] },
    { id: 9, name: 'עלי כותרת', shape: 'petal', move: 'flutter', n: 8, size: [8, 13], dur: [9, 14], colors: ['#ffc2d6', '#ffa3c0', '#ffe0ea'], light: ['#ff9dbd', '#ff86ad', '#ffb6cd'] },
    { id: 10, name: 'תווים', shape: 'note', move: 'rise', n: 6, size: [10, 15], dur: [8, 12], colors: ['#ffffff', '#e6f9ff', '#fff3c4'], light: ['#6b8cff', '#2bb3a3', '#ff7aa8'] },
  ];
  const byIdMap = new Map(LIST.map((k) => [k.id, k]));
  const byId = (id) => byIdMap.get(Number(id)) || null;

  // the same "random" places every time
  function rand(seed) {
    let x = seed * 9301 + 49297;
    return () => {
      x = (x * 9301 + 49297) % 233280;
      return x / 233280;
    };
  }

  // pale colors need another color on a light page
  function pale(hex) {
    const n = parseInt(String(hex).slice(1), 16);
    if (!(n >= 0)) return false;
    return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 200;
  }

  function layersFor(id, color, more) {
    const m = Object.assign({ n: 1, size: 1, dur: 1 }, more || {});
    const k = byId(id);
    if (!k || typeof document === 'undefined') return null;
    const box = document.createElement('div');
    box.className = 'stx-spk stx-spk-' + k.move;
    box.setAttribute('aria-hidden', 'true');
    const own = COLORS[Number(color)] || null;
    const lightOf = (i) => (own ? (pale(own) ? (k.light || k.colors)[i % (k.light || k.colors).length] : own) : (k.light || k.colors)[i % (k.light || k.colors).length]);
    const r = rand(k.id * 31 + 7 + (Number(m.seed) || 0) * 1009); // seed: another layout of the same sparkles
    const count = Math.max(1, Math.round(k.n * m.n));
    const shapes = Array.isArray(k.shape) ? k.shape : [k.shape];
    for (let i = 0; i < count; i++) {
      // a column for the piece (it moves the column, so % is the layer's height), the piece inside
      const col = document.createElement('i');
      const p = document.createElement('b');
      // near or far: far pieces are smaller, fainter and slower, so it has depth
      const z = r();
      const shape = shapes[i % shapes.length];
      const size = (k.size[0] + z * (k.size[1] - k.size[0])) * m.size * (shape === 'flake' ? 1.4 : 1);
      const base = k.dur[0] + r() * (k.dur[1] - k.dur[0]);
      // pieces that cross the whole height go slower on a tall layer; twinkles keep their beat
      const dur = k.move === 'twinkle' ? base : base * m.dur * (1.35 - 0.5 * z);
      col.style.left = ((i + 0.15 + r() * 0.7) / count) * 100 + '%';
      col.style.setProperty('--d', dur.toFixed(2) + 's');
      col.style.setProperty('--w', (-r() * dur).toFixed(2) + 's');
      col.style.setProperty('--y', Math.round(6 + r() * 86) + '%');
      col.style.setProperty('--x', Math.round((r() - 0.5) * 30) + 'px');
      col.style.setProperty('--r', Math.round(r() * 360) + 'deg');
      col.style.setProperty('--o', (0.4 + 0.55 * z).toFixed(2));
      p.style.width = size.toFixed(1) + 'px';
      p.style.height = (shape === 'confetti' ? size * 1.6 : size).toFixed(1) + 'px';
      p.style.setProperty('--c', own || k.colors[i % k.colors.length]);
      p.style.setProperty('--cl', lightOf(i));
      p.style.webkitMaskImage = p.style.maskImage = SHAPES[shape];
      col.appendChild(p);
      box.appendChild(col);
    }
    return box;
  }

  const api = { list: LIST, COLORS, COLOR_NAMES, byId, layersFor };
  root.StipsProfileSparkles = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
