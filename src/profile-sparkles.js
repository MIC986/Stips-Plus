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
  const SHAPES = {
    twinkle: svg('0 0 24 24', `<path d='M12 0C12.9 7.6 16.4 11.1 24 12 16.4 12.9 12.9 16.4 12 24 11.1 16.4 7.6 12.9 0 12 7.6 11.1 11.1 7.6 12 0Z'/>`),
    star: svg('0 0 24 24', `<path d='M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.6l-6.4 3.5L7 14l-5.3-5 7.2-.9z'/>`),
    dot: svg('0 0 10 10', `<circle cx='5' cy='5' r='5'/>`),
    glow: svg('0 0 20 20', `<radialGradient id='g'><stop offset='.25' stop-opacity='1'/><stop offset='1' stop-opacity='0'/></radialGradient><circle cx='10' cy='10' r='10' fill='url(#g)'/>`),
    heart: svg('0 0 24 22', `<path d='M12 21.4L10.3 19.9C4.2 14.4 0 10.6 0 6.1 0 2.6 2.7 0 6.1 0 8.1 0 10.1 1 12 2.6 13.9 1 15.9 0 17.9 0 21.3 0 24 2.6 24 6.1 24 10.6 19.8 14.4 13.7 19.9Z'/>`),
    bubble: svg('0 0 24 24', `<circle cx='12' cy='12' r='10.6' fill='none' stroke='black' stroke-width='1.8'/><path d='M6.5 9.5A6 6 0 0 1 10 6' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'/>`),
    flake: svg('0 0 24 24', `<g stroke='black' stroke-width='2' stroke-linecap='round' fill='none'><path d='M12 1v22M2.5 6.5l19 11M2.5 17.5l19-11'/><path d='M9 3l3 2.5L15 3M9 21l3-2.5 3 2.5M3.2 10.3l3.8.9-1.2 3.7M20.8 13.7l-3.8-.9 1.2-3.7M5.8 9.1L7 12.8l-3.8.9M18.2 14.9L17 11.2l3.8-.9'/></g>`),
    confetti: svg('0 0 10 16', `<rect width='10' height='16' rx='2'/>`),
    petal: svg('0 0 20 24', `<path d='M10 0C16 5 19 11 17 17 15 22 12 24 10 21 8 24 5 22 3 17 1 11 4 5 10 0Z'/>`),
    note: svg('0 0 20 24', `<path d='M7 2.5L19 0V16.5A3.6 3 0 1 1 16.5 13.6V5.4L9.5 6.9V19.5A3.6 3 0 1 1 7 16.6Z'/>`),
  };

  // each kind: shape, how it moves, how many, sizes, and its own colors
  const LIST = [
    { id: 1, name: 'נצנוצים', shape: 'twinkle', move: 'twinkle', n: 14, size: [7, 15], dur: [2.2, 3.6], colors: ['#ffffff', '#fff3b0', '#ffffff'] },
    { id: 2, name: 'אבקת זהב', shape: 'dot', move: 'rise', n: 22, size: [2, 4.5], dur: [5, 9], colors: ['#ffe08a', '#f6c453', '#fff2c4'] },
    { id: 3, name: 'כוכבים', shape: 'star', move: 'twinkle', n: 10, size: [8, 14], dur: [2.6, 4.2], colors: ['#fff6c8', '#ffd45e', '#ffffff'] },
    { id: 4, name: 'גחליליות', shape: 'glow', move: 'wander', n: 12, size: [8, 14], dur: [6, 10], colors: ['#f4ff9e', '#d8ff6a', '#fff9b8'] },
    { id: 5, name: 'לבבות', shape: 'heart', move: 'rise', n: 9, size: [9, 15], dur: [6, 10], colors: ['#ff7aa8', '#ff4f86', '#ffb3cb'] },
    { id: 6, name: 'בועות', shape: 'bubble', move: 'rise', n: 11, size: [8, 18], dur: [6, 11], colors: ['#ffffff', '#d4f3ff', '#ffffff'] },
    { id: 7, name: 'שלג', shape: 'flake', move: 'fall', n: 14, size: [7, 13], dur: [7, 12], colors: ['#ffffff', '#e8f6ff', '#ffffff'] },
    { id: 8, name: 'קונפטי', shape: 'confetti', move: 'flutter', n: 16, size: [5, 8], dur: [5, 8], colors: ['#ff6b8b', '#ffd45e', '#4fd1c5', '#8a9bff', '#7ee08a'] },
    { id: 9, name: 'עלי כותרת', shape: 'petal', move: 'flutter', n: 11, size: [8, 13], dur: [7, 11], colors: ['#ffc2d6', '#ffa3c0', '#ffe0ea'] },
    { id: 10, name: 'תווים', shape: 'note', move: 'rise', n: 9, size: [10, 15], dur: [6, 10], colors: ['#ffffff', '#e6f9ff', '#fff3c4'] },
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

  function layersFor(id, color, more) {
    const m = Object.assign({ n: 1, size: 1, dur: 1 }, more || {});
    const k = byId(id);
    if (!k || typeof document === 'undefined') return null;
    const box = document.createElement('div');
    box.className = 'stx-spk stx-spk-' + k.move;
    box.setAttribute('aria-hidden', 'true');
    const own = COLORS[Number(color)] || null;
    const r = rand(k.id * 31 + 7);
    const count = Math.round(k.n * m.n);
    for (let i = 0; i < count; i++) {
      // a column for the piece (it moves the column, so % is the header's height), the piece inside
      const col = document.createElement('i');
      const p = document.createElement('b');
      const size = (k.size[0] + r() * (k.size[1] - k.size[0])) * m.size;
      // pieces that cross the whole height go slower on a tall layer; twinkles keep their beat
      const dur = (k.dur[0] + r() * (k.dur[1] - k.dur[0])) * (k.move === 'twinkle' ? 1 : m.dur);
      col.style.left = ((i + 0.15 + r() * 0.7) / count) * 100 + '%';
      col.style.setProperty('--d', dur.toFixed(2) + 's');
      col.style.setProperty('--w', (-r() * dur).toFixed(2) + 's');
      col.style.setProperty('--y', Math.round(8 + r() * 80) + '%');
      col.style.setProperty('--x', Math.round((r() - 0.5) * 36) + 'px');
      col.style.setProperty('--r', Math.round(r() * 360) + 'deg');
      p.style.width = size.toFixed(1) + 'px';
      p.style.height = (k.shape === 'confetti' ? size * 1.6 : size).toFixed(1) + 'px';
      p.style.background = own || k.colors[i % k.colors.length];
      p.style.webkitMaskImage = p.style.maskImage = SHAPES[k.shape];
      col.appendChild(p);
      box.appendChild(col);
    }
    return box;
  }

  const api = { list: LIST, COLORS, COLOR_NAMES, byId, layersFor };
  root.StipsProfileSparkles = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
