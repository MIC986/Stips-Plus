/*
 * Stips++ — profile wallpapers (rewards of the flower path: 500 and 800
 * flowers, and live ones at 1,000): a quiet repeating pattern behind the
 * profile's name and numbers and behind the answers, questions and thanks
 * under the tabs (never the cover or the description).
 *
 * A wallpaper is saved as its number, a color (0 = the theme's own: dark
 * lines on a light page, light lines on a dark one; 1–15 = COLORS) and a
 * strength (1–3). The lines are always faint, so text stays easy to read in
 * both themes. A live one (101+) is drawn on a canvas (live()), and its
 * shapes grow and light up near the mouse (on a phone, as you scroll).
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

  // ------------------------------------------------------------ live ones ---
  //
  // A live wallpaper is drawn on a canvas behind the content, one tile at a
  // time, so its own shapes react: near the mouse (on a phone, in the middle
  // of the screen while you scroll) they grow and light up into their
  // brighter form. "pop" wallpapers have separate shapes that grow; "glow"
  // ones are joined lines, which brighten and thicken where you are.
  const POP = new Set([101, 106, 107, 108]);

  // Each tile is drawn once into a small bitmap, and frames copy that: drawing
  // the SVG itself every frame (at a new size each frame, when a shape grows)
  // makes the browser draw the vector again each time, which a phone can't
  // keep up with: smooth for a while, then stuck, again and again.
  const imgCache = new Map();
  function tileImg(p, body, ink, scale) {
    const key = p.id + '|' + ink + '|' + scale + '|' + (body === p.g ? 'g' : 't');
    let art = imgCache.get(key);
    if (art) return art;
    const W = Math.round(p.t.w * scale);
    const H = Math.round(p.t.h * scale);
    const s = `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${p.t.w} ${p.t.h}' preserveAspectRatio='none'>${body.replace(/'C'/g, `'${ink}'`)}</svg>`;
    const im = new Image();
    art = { src: null, wait: [] };
    im.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        c.getContext('2d').drawImage(im, 0, 0, W, H);
        art.src = c;
      } catch (e) {
        art.src = im;
      }
      const w = art.wait;
      art.wait = [];
      w.forEach((f) => f());
    };
    im.src = 'data:image/svg+xml,' + encodeURIComponent(s);
    if (imgCache.size > 160) imgCache.clear();
    imgCache.set(key, art);
    return art;
  }
  const AUTO_MS = 32; // previews that move by themselves: about 30 frames a second is plenty

  const handles = new Set();
  let raf = 0;
  let listening = false;
  let pointer = null;
  const fine = () => typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
  const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const kick = () => {
    if (!raf && handles.size) raf = requestAnimationFrame(frame);
  };
  function listen() {
    if (listening) return;
    listening = true;
    document.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse' || !fine()) return;
        pointer = { x: e.clientX, y: e.clientY };
        kick();
      },
      { passive: true }
    );
    document.documentElement.addEventListener('pointerleave', () => {
      pointer = null;
      kick();
    });
    window.addEventListener('scroll', kick, { passive: true, capture: true });
    window.addEventListener('resize', () => {
      for (const h of handles) h.dirty = true;
      kick();
    });
  }
  function frame(t) {
    raf = 0;
    let more = false;
    for (const h of handles) {
      if (!h.el.isConnected) {
        h.stop();
        continue;
      }
      if (h.step(t)) more = true;
    }
    if (more) kick();
  }

  /**
   * Make `el` a live wallpaper. opts.auto: the light roams by itself (tiles
   * and previews); opts.active(): when false, an auto one rests.
   * Returns { set(id, color, level, dark), stop() }.
   */
  function live(el, opts) {
    const o = Object.assign({ auto: false, active: null }, opts || {});
    listen();
    const cv = document.createElement('canvas');
    cv.className = 'stx-pat-cv';
    cv.setAttribute('aria-hidden', 'true');
    el.appendChild(cv);
    el.classList.add('stx-pat-live');
    const ctx = cv.getContext('2d');
    const h = { el, dirty: true, p: null, look: null, fx: null, fy: null, s: 0, top: 0, W: 0, H: 0, lastTop: null, lastT: 0, vel: 0 };
    let ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(() => {
        h.dirty = true;
        kick();
      });
      ro.observe(el);
    }
    const enter = () => kick();
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointerleave', enter);

    h.set = (id, color, level, dark) => {
      const p = byId(id);
      if (!p || !p.g) return h.stop();
      const lv = [1, 2, 3].includes(Number(level)) ? Number(level) : 2;
      const c = COLORS[Number(color)] || null;
      const ink = c || (dark ? '#ffffff' : '#000000');
      const a = (c ? ALPHA.color : ALPHA.auto)[lv] * (p.soft || 1);
      const key = [id, ink, lv].join('.');
      if (h.key === key) return h;
      h.key = key;
      const dpr = Math.min(3, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
      const scale = Math.ceil(dpr * 1.7);
      const base = tileImg(p, p.t.body, ink, scale);
      const glow = tileImg(p, p.g, ink, scale);
      for (const art of [base, glow]) if (!art.src) art.wait.push(() => ((h.dirty = true), kick()));
      h.p = p;
      h.look = { base, glow, a, top: Math.min(1, a * (c ? 2.6 : 3.4)), ga: c ? 0.7 : dark ? 0.5 : 0.4, pop: POP.has(p.id) };
      h.dirty = true;
      handles.add(h);
      kick();
      return h;
    };
    h.stop = () => {
      handles.delete(h);
      if (ro) ro.disconnect();
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointerleave', enter);
      cv.remove();
      el.classList.remove('stx-pat-live');
      h.key = null;
    };

    /** One frame: move the light, draw if anything changed. True = keep going. */
    h.step = (t) => {
      if (!h.look) return false;
      const r = el.getBoundingClientRect();
      const vh = innerHeight;
      if (!r.width || !r.height || r.bottom < -50 || r.top > vh + 50) return false;
      // the canvas covers the visible part (and a little more), moved only when needed
      const ch = Math.min(r.height, o.auto ? r.height : vh + 400);
      const visTop = Math.max(0, -r.top);
      const visBot = Math.min(r.height, vh - r.top);
      let top = h.top;
      if (visTop < top || visBot > top + ch || ch !== h.H) top = Math.max(0, Math.min(r.height - ch, visTop - (ch - (visBot - visTop)) / 2));
      const W = Math.round(r.width);
      const H = Math.round(ch);
      if (W !== h.W || H !== h.H) {
        const dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
        cv.width = W * dpr;
        cv.height = H * dpr;
        cv.style.width = W + 'px';
        cv.style.height = H + 'px';
        h.dpr = dpr;
        h.W = W;
        h.H = H;
        h.dirty = true;
      }
      if (top !== h.top) {
        h.top = top;
        cv.style.top = top + 'px';
        h.dirty = true;
      }
      // where the light wants to be, and how strong
      let tx;
      let ty;
      let ts;
      let more = false;
      const quiet = still();
      if (o.auto) {
        const on = !quiet && (!o.active || o.active());
        tx = W * (0.5 + 0.36 * Math.sin(t * 0.00052));
        ty = H * (0.5 + 0.34 * Math.sin(t * 0.00081 + 1.3));
        ts = on ? 1 : 0;
        if (on) more = true;
      } else if (pointer && fine()) {
        tx = pointer.x - r.left;
        ty = pointer.y - r.top - top;
        const inside = pointer.x > r.left - 40 && pointer.x < r.right + 40 && pointer.y > r.top - 40 && pointer.y < r.bottom + 40;
        ts = quiet ? 0 : inside ? 1 : 0;
      } else {
        // a phone: the middle of the screen wakes up while you scroll
        const dt = Math.max(1, t - (h.lastT || t - 16));
        if (h.lastTop !== null) h.vel = Math.max(h.vel * 0.9, Math.abs(r.top - h.lastTop) / dt);
        h.lastTop = r.top;
        h.lastT = t;
        tx = W * (0.5 + 0.3 * Math.sin(-r.top / 320));
        ty = vh * 0.45 - r.top - top;
        ts = quiet ? 0 : Math.min(1, 0.3 + h.vel * 0.9);
        if (h.vel > 0.01) more = true;
        else h.vel = 0;
      }
      if (h.fx === null) {
        h.fx = tx;
        h.fy = ty;
      }
      const k = o.auto ? 1 : 0.2;
      const nx = h.fx + (tx - h.fx) * k;
      const ny = h.fy + (ty - h.fy) * k;
      const ns = h.s + (ts - h.s) * 0.12;
      if (Math.abs(nx - h.fx) > 0.3 || Math.abs(ny - h.fy) > 0.3 || Math.abs(ns - h.s) > 0.002) {
        h.dirty = true;
        more = true;
      }
      h.fx = nx;
      h.fy = ny;
      h.s = Math.abs(ns - ts) < 0.002 ? ts : ns;
      if (h.dirty) {
        // one moving by itself: skip frames in between (it asks again)
        if (o.auto && more && t - (h.drawn || 0) < AUTO_MS) return true;
        h.drawn = t;
        draw();
      }
      return more;
    };

    function draw() {
      h.dirty = false;
      const L = h.look;
      const { w, h: th } = h.p.t;
      const W = h.W;
      const H = h.H;
      ctx.setTransform(h.dpr, 0, 0, h.dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const base = L.base.src;
      const glow = L.glow.src;
      if (!base) return;
      const glowOk = !!glow;
      const R = o.auto ? Math.max(70, Math.min(W, H) * 0.55) : fine() ? 160 : 200;
      const y0 = -(h.top % th) - th;
      for (let y = y0; y < H + th; y += th) {
        for (let x = -w; x < W + w; x += w) {
          const cx = x + w / 2;
          const cy = y + th / 2;
          const dx = cx - h.fx;
          const dy = cy - h.fy;
          const d2 = (dx * dx + dy * dy) / (R * R);
          const f = h.s > 0 && d2 < 1 ? h.s * (1 - d2) * (1 - d2) : 0;
          if (f < 0.01) {
            ctx.globalAlpha = L.a;
            ctx.drawImage(base, x, y, w, th);
            continue;
          }
          let bx = x;
          let by = y;
          let bw = w;
          let bh = th;
          if (L.pop) {
            // the shape grows and leans away from the light a little
            const k = 1 + 0.6 * f;
            const d = Math.sqrt(dx * dx + dy * dy) || 1;
            const px = cx + (dx / d) * 5 * f;
            const py = cy + (dy / d) * 5 * f;
            bw = w * k;
            bh = th * k;
            bx = px - bw / 2;
            by = py - bh / 2;
          }
          ctx.globalAlpha = (L.a + (L.top - L.a) * f) * (glowOk ? 1 - 0.55 * f : 1);
          ctx.drawImage(base, bx, by, bw, bh);
          if (glowOk) {
            ctx.globalAlpha = L.ga * f;
            ctx.drawImage(glow, bx, by, bw, bh);
          }
        }
      }
      ctx.globalAlpha = 1;
    }
    return h;
  }

  const api = { list: LIST, COLORS, COLOR_NAMES, byId, imageOf, isLive, revealOf, live };
  root.StipsProfilePatterns = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
