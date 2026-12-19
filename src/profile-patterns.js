/*
 * Stips++ — profile patterns (a reward of the flower path, 500 flowers): a
 * quiet repeating pattern behind the profile's name and numbers and behind
 * the answers, questions and thanks under the tabs (never the cover or the
 * description).
 *
 * A pattern is saved as its number, a color (0 = the theme's own: dark lines
 * on a light page, light lines on a dark one; 1–15 = COLORS) and a strength
 * (1–3). The lines are always faint, so text stays easy to read in both
 * themes. Numbers are fixed: never reuse or renumber one.
 */
(function (root) {
  'use strict';
  if (root.StipsProfilePatterns) return;

  const COLORS = [null, '#e5484d', '#f76b15', '#f5a524', '#2fb344', '#12a594', '#0091ff', '#3e63dd', '#8e4ec6', '#d6409f', '#a18072', '#8b8d98', '#c9a14a', '#00a2c7', '#5b5bd6', '#e93d82'];
  const COLOR_NAMES = ['של ערכת הנושא', 'אדום', 'כתום', 'צהוב', 'ירוק', 'טורקיז', 'כחול', 'כחול עמוק', 'סגול', 'ורוד', 'חום', 'אפור', 'זהב', 'תכלת', 'אינדיגו', 'פוקסיה'];

  const T = (w, h, body) => ({ w, h, body });
  // each tile is drawn in `C` (the color), with no background
  const LIST = [
    { id: 1, name: 'נקודות', t: T(22, 22, `<circle cx='11' cy='11' r='1.9' fill='C'/>`) },
    { id: 2, name: 'רשת', t: T(26, 26, `<path d='M0 .5H26M.5 0V26' stroke='C' stroke-width='1'/>`) },
    { id: 3, name: 'פסים', t: T(16, 16, `<path d='M-4 4L4 -4M0 16L16 0M12 20L20 12' stroke='C' stroke-width='1.6'/>`) },
    { id: 4, name: 'גלים', t: T(40, 16, `<path d='M0 8C10 1 10 1 20 8S30 15 40 8' fill='none' stroke='C' stroke-width='1.4'/>`) },
    { id: 5, name: 'משושים', t: T(28, 48.5, `<path d='M14 0L28 8.1V24.3L14 32.3L0 24.3V8.1ZM14 32.3V48.5M0 48.5V56.6M28 48.5V56.6' fill='none' stroke='C' stroke-width='1.1'/>`) },
    { id: 6, name: 'משולשים', t: T(30, 26, `<path d='M15 3L27 23H3Z' fill='none' stroke='C' stroke-width='1.2' stroke-linejoin='round'/>`) },
    { id: 7, name: 'פלוסים', t: T(24, 24, `<path d='M12 7V17M7 12H17' stroke='C' stroke-width='1.6' stroke-linecap='round'/>`) },
    { id: 8, name: 'עיגולים', t: T(30, 30, `<circle cx='15' cy='15' r='8' fill='none' stroke='C' stroke-width='1.2'/><circle cx='0' cy='0' r='3' fill='C'/><circle cx='30' cy='0' r='3' fill='C'/><circle cx='0' cy='30' r='3' fill='C'/><circle cx='30' cy='30' r='3' fill='C'/>`) },
    { id: 9, name: 'זיגזג', t: T(24, 14, `<path d='M0 10L6 4L12 10L18 4L24 10' fill='none' stroke='C' stroke-width='1.4' stroke-linejoin='round'/>`) },
    { id: 10, name: 'כוכבים', t: T(36, 36, `<path d='M9 4L10.5 7.6L14.4 7.9L11.4 10.4L12.3 14.2L9 12.2L5.7 14.2L6.6 10.4L3.6 7.9L7.5 7.6Z' fill='C'/><path d='M27 22L28 24.4L30.6 24.6L28.6 26.3L29.2 28.8L27 27.5L24.8 28.8L25.4 26.3L23.4 24.6L26 24.4Z' fill='C'/>`) },
    { id: 11, name: 'לבבות', t: T(32, 32, `<path d='M8 12C4 9 5 5 8 7C11 5 12 9 8 12Z' fill='C'/><path d='M24 28C20 25 21 21 24 23C27 21 28 25 24 28Z' fill='C'/>`) },
    { id: 12, name: 'פרחים', t: T(40, 40, `<g fill='C'><circle cx='10' cy='7' r='2.6'/><circle cx='13' cy='10' r='2.6'/><circle cx='10' cy='13' r='2.6'/><circle cx='7' cy='10' r='2.6'/></g><circle cx='10' cy='10' r='1.6' fill='none' stroke='C' stroke-width='.8'/><g fill='C'><circle cx='30' cy='28' r='2'/><circle cx='32.4' cy='30.4' r='2'/><circle cx='30' cy='32.8' r='2'/><circle cx='27.6' cy='30.4' r='2'/></g>`) },
    { id: 13, name: 'קונפטי', t: T(48, 48, `<g fill='C'><rect x='6' y='8' width='6' height='2.4' rx='1.2' transform='rotate(30 9 9)'/><rect x='30' y='4' width='6' height='2.4' rx='1.2' transform='rotate(-40 33 5)'/><circle cx='22' cy='22' r='1.8'/><rect x='38' y='30' width='6' height='2.4' rx='1.2' transform='rotate(70 41 31)'/><rect x='10' y='36' width='6' height='2.4' rx='1.2' transform='rotate(-15 13 37)'/><circle cx='42' cy='12' r='1.4'/><circle cx='28' cy='42' r='1.4'/></g>`) },
    { id: 14, name: 'משבצות', t: T(28, 28, `<rect width='14' height='14' fill='C'/><rect x='14' y='14' width='14' height='14' fill='C'/>`), soft: 0.55 },
    { id: 15, name: 'יהלומים', t: T(24, 32, `<path d='M12 2L22 16L12 30L2 16Z' fill='none' stroke='C' stroke-width='1.1' stroke-linejoin='round'/>`) },
    { id: 16, name: 'טיפות', t: T(30, 34, `<path d='M8 6C8 6 3 12 3 15A5 5 0 0 0 13 15C13 12 8 6 8 6Z' fill='C'/><path d='M23 22C23 22 19 26.8 19 29A4 4 0 0 0 27 29C27 26.8 23 22 23 22Z' fill='C'/>`) },
  ];
  const byIdMap = new Map(LIST.map((p) => [p.id, p]));
  const byId = (id) => byIdMap.get(Number(id)) || null;

  // how strong the lines are: the theme's own color is drawn fainter than a chosen one
  const ALPHA = { auto: [0, 0.06, 0.1, 0.15], color: [0, 0.12, 0.2, 0.3] };

  /** The CSS background-image for a pattern, or '' (dark: the page is dark). */
  function imageOf(id, color, level, dark) {
    const p = byId(id);
    if (!p) return '';
    const lv = [1, 2, 3].includes(Number(level)) ? Number(level) : 2;
    const c = COLORS[Number(color)] || null;
    const ink = c || (dark ? '#ffffff' : '#000000');
    const a = (c ? ALPHA.color : ALPHA.auto)[lv] * (p.soft || 1);
    const body = p.t.body.replace(/'C'/g, `'${ink}'`);
    const s = `<svg xmlns='http://www.w3.org/2000/svg' width='${p.t.w}' height='${p.t.h}' viewBox='0 0 ${p.t.w} ${p.t.h}'><g opacity='${Math.round(a * 1000) / 1000}'>${body}</g></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
  }

  const api = { list: LIST, COLORS, COLOR_NAMES, byId, imageOf };
  root.StipsProfilePatterns = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
