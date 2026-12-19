/*
 * Stips++ — profile wallpapers (rewards of the flower path: 500 and 800
 * flowers, and live ones at 1,000): a quiet repeating pattern behind the
 * profile's name and numbers and behind the answers, questions and thanks
 * under the tabs (never the cover or the description).
 *
 * A wallpaper is saved as its number, a color (0 = the theme's own: dark
 * lines on a light page, light lines on a dark one; 1–15 = COLORS) and a
 * strength (1–3). The lines are always faint, so text stays easy to read in
 * both themes. A live one (101+) has a second, brighter layer that shows
 * around the mouse (on a phone, as you scroll): profile.js moves it.
 * Numbers are fixed: never reuse or renumber one.
 *
 * Numbers: 1–40 first set (500), 41–100 second set (800), 101–140 live (1,000).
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
    // 800 flowers
    { id: 41, name: 'קשקשים', t: T(24, 12, `<path d='M0 12A12 12 0 0 1 24 12M-12 0A12 12 0 0 1 12 0M12 0A12 12 0 0 1 36 0' fill='none' stroke='C' stroke-width='1.1'/>`) },
    { id: 42, name: 'לבנים', t: T(32, 16, `<path d='M0 .5H32M0 8.5H32M.5 0V8M16.5 8V16' stroke='C' stroke-width='1'/>`) },
    { id: 43, name: 'שברונים', t: T(20, 12, `<path d='M0 2L10 10L20 2' fill='none' stroke='C' stroke-width='1.4' stroke-linejoin='round'/>`) },
    { id: 44, name: 'קליעה', t: T(24, 24, `<g fill='C'><rect x='1' y='1.5' width='10' height='3.5' rx='1'/><rect x='1' y='7' width='10' height='3.5' rx='1'/><rect x='13.5' y='1' width='3.5' height='10' rx='1'/><rect x='19' y='1' width='3.5' height='10' rx='1'/><rect x='1.5' y='13' width='3.5' height='10' rx='1'/><rect x='7' y='13' width='3.5' height='10' rx='1'/><rect x='13' y='13.5' width='10' height='3.5' rx='1'/><rect x='13' y='19' width='10' height='3.5' rx='1'/></g>`), soft: 0.6 },
    { id: 45, name: 'עלים', t: T(36, 36, `<path d='M9 5C15 6 17 12 12 17C7 15 5 10 9 5Z' fill='C'/><path d='M27 21C31 24 31 29 27 33C23 29 23 24 27 21Z' fill='C'/>`) },
    { id: 46, name: 'עננים', t: T(48, 32, `<path d='M10 14a4 4 0 0 1 7-3 5 5 0 0 1 9 2 3.5 3.5 0 0 1 0 7H11a3.2 3.2 0 0 1-1-6z' fill='C'/><path d='M34 26a3 3 0 0 1 5-2 3.6 3.6 0 0 1 6.5 1.5 2.5 2.5 0 0 1 0 5H35a2.3 2.3 0 0 1-1-4.5z' fill='C'/>`) },
    { id: 47, name: 'ירחים', t: T(36, 36, `<path d='M12 4a7 7 0 1 0 6 10.5A5.6 5.6 0 0 1 12 4z' fill='C'/><circle cx='28' cy='26' r='1.4' fill='C'/><circle cx='26' cy='9' r='.9' fill='C'/><circle cx='8' cy='29' r='.9' fill='C'/>`) },
    { id: 48, name: 'מניפות', t: T(32, 16, `<path d='M0 16A16 16 0 0 1 32 16M4 16A12 12 0 0 1 28 16M8 16A8 8 0 0 1 24 16M12 16A4 4 0 0 1 20 16' fill='none' stroke='C' stroke-width='1'/>`) },
    { id: 49, name: 'ארגייל', t: T(24, 32, `<path d='M12 0L24 16L12 32L0 16Z' fill='C' opacity='.5'/><path d='M0 0L24 32M24 0L0 32' stroke='C' stroke-width='.7' stroke-dasharray='2 2'/>`) },
    { id: 50, name: 'טרצו', t: T(48, 48, `<g fill='C'><path d='M6 8l5-2 2 4-4 3z'/><path d='M30 6l6 1-1 5-5-1z'/><path d='M18 22l4-1 3 3-3 3-4-1z'/><path d='M38 26l5 2-2 5-4-2z'/><path d='M8 36l4 1 0 4-5 0z'/><path d='M26 40l3-3 4 2-2 4z'/><circle cx='22' cy='10' r='1.2'/><circle cx='42' cy='16' r='1'/><circle cx='14' cy='28' r='1'/><circle cx='34' cy='36' r='1.2'/><circle cx='4' cy='22' r='.9'/></g>`) },
    { id: 51, name: 'תווים', t: T(40, 40, `<ellipse cx='9' cy='15' rx='3' ry='2.2' transform='rotate(-20 9 15)' fill='C'/><path d='M11.6 14V4.5' stroke='C' stroke-width='1.3'/><path d='M11.6 4.5q4 1 4 5' fill='none' stroke='C' stroke-width='1.3'/><ellipse cx='25' cy='34' rx='2.6' ry='1.9' transform='rotate(-20 25 34)' fill='C'/><ellipse cx='33' cy='32' rx='2.6' ry='1.9' transform='rotate(-20 33 32)' fill='C'/><path d='M27.3 33.2V24.5M35.3 31.2V22.5' stroke='C' stroke-width='1.2'/><path d='M27.3 24.5L35.3 22.5' stroke='C' stroke-width='2.2'/>`) },
    { id: 52, name: 'פרפרים', t: T(40, 40, `<g fill='C'><g transform='translate(12 12)'><path d='M0 0C-3-6-9-6-8-1-7 2-3 2 0 0Z'/><path d='M0 0C3-6 9-6 8-1 7 2 3 2 0 0Z'/><path d='M0 0C-3 4-6 6-5 3-4 1-2 0 0 0Z'/><path d='M0 0C3 4 6 6 5 3 4 1 2 0 0 0Z'/></g><g transform='translate(30 30) rotate(20) scale(.7)'><path d='M0 0C-3-6-9-6-8-1-7 2-3 2 0 0Z'/><path d='M0 0C3-6 9-6 8-1 7 2 3 2 0 0Z'/><path d='M0 0C-3 4-6 6-5 3-4 1-2 0 0 0Z'/><path d='M0 0C3 4 6 6 5 3 4 1 2 0 0 0Z'/></g></g>`) },
    { id: 53, name: 'קוביות', t: T(28, 48.5, `<path d='M14 0L28 8.1V24.3L14 32.3L0 24.3V8.1ZM14 32.3V48.5M0 40.4V48.5M28 40.4V48.5M14 16.2V32.3M14 16.2L0 8.1M14 16.2L28 8.1M0 40.4L14 32.3M28 40.4L14 32.3' fill='none' stroke='C' stroke-width='1'/><path d='M14 0L28 8.1L14 16.2L0 8.1ZM-14 32.3L0 24.3L14 32.3L0 40.4ZM14 32.3L28 24.3L42 32.3L28 40.4Z' fill='C' opacity='.45'/>`) },
    { id: 54, name: 'רוזטות', t: T(32, 32, `<g fill='none' stroke='C' stroke-width='1'><circle cx='16' cy='11' r='5'/><circle cx='21' cy='16' r='5'/><circle cx='16' cy='21' r='5'/><circle cx='11' cy='16' r='5'/></g><g fill='C'><circle cx='0' cy='0' r='2'/><circle cx='32' cy='0' r='2'/><circle cx='0' cy='32' r='2'/><circle cx='32' cy='32' r='2'/></g>`) },
    { id: 55, name: 'פולקה', t: T(40, 40, `<g fill='C'><circle cx='10' cy='10' r='4'/><circle cx='30' cy='30' r='2.2'/><circle cx='30' cy='10' r='1.2'/><circle cx='10' cy='30' r='1.2'/></g>`) },
    { id: 56, name: 'ספירלות', t: T(32, 32, `<path d='M15 16a1 1 0 1 1 2 0a2.5 2.5 0 1 1-5 0a4 4 0 1 1 8 0a5.5 5.5 0 1 1-11 0' fill='none' stroke='C' stroke-width='1.1' stroke-linecap='round'/>`) },

    // 1,000 flowers: live, with a brighter layer (g) that follows the mouse
    {
      id: 101,
      name: 'כוכבים מנצנצים',
      t: T(40, 40, `<g fill='C'><circle cx='8' cy='8' r='1.1'/><circle cx='28' cy='20' r='1.1'/><circle cx='16' cy='32' r='1.1'/><circle cx='34' cy='4' r='.7'/></g>`),
      g: `<g fill='C'><path d='M8 2.5L9.3 6.7L13.5 8L9.3 9.3L8 13.5L6.7 9.3L2.5 8L6.7 6.7Z'/><path d='M28 15L29 19L33 20L29 21L28 25L27 21L23 20L27 19Z'/><path d='M16 27.5L17 31L20.5 32L17 33L16 36.5L15 33L11.5 32L15 31Z'/></g>`,
    },
    { id: 102, name: 'רשת ניאון', t: T(24, 24, `<path d='M0 .5H24M.5 0V24' stroke='C' stroke-width='1'/>`), g: `<path d='M0 .5H24M.5 0V24' stroke='C' stroke-width='1.8'/><g fill='C'><circle cx='.5' cy='.5' r='2.4'/><circle cx='24.5' cy='.5' r='2.4'/><circle cx='.5' cy='24.5' r='2.4'/><circle cx='24.5' cy='24.5' r='2.4'/></g>` },
    { id: 103, name: 'קשקשי דרקון', t: T(24, 12, `<path d='M0 12A12 12 0 0 1 24 12M-12 0A12 12 0 0 1 12 0M12 0A12 12 0 0 1 36 0' fill='none' stroke='C' stroke-width='1.1'/>`), g: `<path d='M0 12A12 12 0 0 1 24 12M-12 0A12 12 0 0 1 12 0M12 0A12 12 0 0 1 36 0' fill='none' stroke='C' stroke-width='2.2'/><circle cx='12' cy='7' r='1.4' fill='C'/>` },
    {
      id: 104,
      name: 'חלת דבש',
      t: T(28, 48.5, `<path d='M14 0L28 8.1V24.3L14 32.3L0 24.3V8.1ZM14 32.3V48.5M0 48.5V56.6M28 48.5V56.6' fill='none' stroke='C' stroke-width='1.1'/>`),
      g: `<g fill='C'><path d='M14 6.5L22.4 11.3V21.1L14 25.9L5.6 21.1V11.3Z'/><path d='M0 30.75L8.4 35.55V45.35L0 50.15L-8.4 45.35V35.55Z'/><path d='M28 30.75L36.4 35.55V45.35L28 50.15L19.6 45.35V35.55Z'/><path d='M0 -17.75L8.4 -12.95V-3.15L0 1.65L-8.4 -3.15V-12.95Z'/><path d='M28 -17.75L36.4 -12.95V-3.15L28 1.65L19.6 -3.15V-12.95Z'/></g>`,
    },
    { id: 105, name: 'גלים', t: T(40, 16, `<path d='M0 8C10 1 10 1 20 8S30 15 40 8' fill='none' stroke='C' stroke-width='1.4'/>`), g: `<path d='M0 8C10 1 10 1 20 8S30 15 40 8' fill='none' stroke='C' stroke-width='3' stroke-linecap='round'/>` },
    { id: 106, name: 'יהלומים', t: T(24, 32, `<path d='M12 2L22 16L12 30L2 16Z' fill='none' stroke='C' stroke-width='1.1' stroke-linejoin='round'/>`), g: `<path d='M12 7L18.5 16L12 25L5.5 16Z' fill='C'/><path d='M0 -2V2M-2 0H2M24 -2V2M22 0H26M0 30V34M-2 32H2M24 30V34M22 32H26' stroke='C' stroke-width='1.2'/>` },
    {
      id: 107,
      name: 'פריחה',
      t: T(40, 40, `<g fill='C'><circle cx='10' cy='8.4' r='1.6'/><circle cx='11.5' cy='10.5' r='1.6'/><circle cx='10' cy='12.4' r='1.6'/><circle cx='8.5' cy='10.5' r='1.6'/><circle cx='30' cy='28.4' r='1.6'/><circle cx='31.5' cy='30.5' r='1.6'/><circle cx='30' cy='32.4' r='1.6'/><circle cx='28.5' cy='30.5' r='1.6'/></g>`),
      g: `<g fill='C'><circle cx='10' cy='6.6' r='2.8'/><circle cx='13.4' cy='10.4' r='2.8'/><circle cx='10' cy='14' r='2.8'/><circle cx='6.6' cy='10.4' r='2.8'/><circle cx='30' cy='26.6' r='2.8'/><circle cx='33.4' cy='30.4' r='2.8'/><circle cx='30' cy='34' r='2.8'/><circle cx='26.6' cy='30.4' r='2.8'/></g>`,
    },
    { id: 108, name: 'אדוות', t: T(30, 30, `<circle cx='15' cy='15' r='8' fill='none' stroke='C' stroke-width='1.2'/>`), g: `<circle cx='15' cy='15' r='3.5' fill='C'/><circle cx='15' cy='15' r='11.5' fill='none' stroke='C' stroke-width='1.6'/>` },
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

  const isLive = (id) => Number(id) > 100 && !!(byId(id) && byId(id).g);

  /** A live wallpaper's bright layer (shown around the mouse), or ''. */
  function revealOf(id, color, dark) {
    const p = byId(id);
    if (!p || !p.g) return '';
    const c = COLORS[Number(color)] || null;
    const ink = c || (dark ? '#ffffff' : '#000000');
    const a = c ? 0.55 : dark ? 0.32 : 0.26;
    const body = p.g.replace(/'C'/g, `'${ink}'`);
    const s = `<svg xmlns='http://www.w3.org/2000/svg' width='${p.t.w}' height='${p.t.h}' viewBox='0 0 ${p.t.w} ${p.t.h}'><g opacity='${a}'>${body}</g></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
  }

  const api = { list: LIST, COLORS, COLOR_NAMES, byId, imageOf, isLive, revealOf };
  root.StipsProfilePatterns = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
