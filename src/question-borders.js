/*
 * Stips++ — borders for questions (pure data and one painter; used by
 * question-look.js, question-step.js, rewards.js and the tests).
 *
 * A border lies over the edge of a question's card, wherever the question
 * shows, and never changes the card's size or catches a click. It is made of
 * up to three layers, all plain CSS, so a long list of cards stays light:
 *
 *   ring   a band of color (any CSS background) along the edge
 *   art    a drawing repeated along the edges with its own corners: an SVG of
 *          one corner and one piece of edge, turned for the other sides
 *          (border-image, so it fits a card of any size without stretching)
 *   line   a thin line inside
 *
 * The drawing keeps within the card's own padding (about 10px), so text and
 * buttons are never covered.
 *
 * Numbers are saved inside questions: fixed forever, never reuse one.
 *   1–40 come with question looks (1,250 flowers), 41–80 at 1,300, 81–120 at 1,450.
 */
(function (root) {
  'use strict';
  if (root.StipsQuestionBorders) return;

  /**
   * The nine-part picture for border-image. s: the band's thickness in the
   * drawing, len: the length of one piece of edge. corner and edge are drawn
   * for the top left corner and the top edge (outside is up).
   */
  function art(s, len, corner, edge, defs) {
    const T = 2 * s + len;
    const at = (tr, body) => `<g transform='${tr}'>${body}</g>`;
    const svg =
      `<svg xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink' width='${T}' height='${T}' viewBox='0 0 ${T} ${T}'>` +
      `<defs>${defs || ''}<g id='c'>${corner}</g><clipPath id='k'><rect width='${len}' height='${s}'/></clipPath><g id='e' clip-path='url(#k)'>${edge}</g></defs>` +
      at('translate(0 0)', "<use xlink:href='#c'/>") +
      at(`translate(${T} 0) rotate(90)`, "<use xlink:href='#c'/>") +
      at(`translate(${T} ${T}) rotate(180)`, "<use xlink:href='#c'/>") +
      at(`translate(0 ${T}) rotate(270)`, "<use xlink:href='#c'/>") +
      at(`translate(${s} 0)`, "<use xlink:href='#e'/>") +
      at(`translate(${T} ${s}) rotate(90)`, "<use xlink:href='#e'/>") +
      at(`translate(${T - s} ${T}) rotate(180)`, "<use xlink:href='#e'/>") +
      at(`translate(0 ${T - s}) rotate(270)`, "<use xlink:href='#e'/>") +
      '</svg>';
    return { s, url: 'url("data:image/svg+xml,' + encodeURIComponent(svg).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29') + '")' };
  }

  const leaf = (x, y, a, c, k = 1) => `<path d='M0 0C2.4 -3.4 6.4 -3.8 9 -1.4C6.4 1.6 2.6 2 0 0Z' fill='${c}' transform='translate(${x} ${y}) rotate(${a}) scale(${k})'/>`;
  const heart = (x, y, k, c, a = 0) => `<path d='M0 3.4C-4.6 0.4 -3.6 -3.4 -1.5 -3.2C-.6 -3.1 0 -2.2 0 -1.8C0 -2.2 .6 -3.1 1.5 -3.2C3.6 -3.4 4.6 .4 0 3.4Z' fill='${c}' transform='translate(${x} ${y}) rotate(${a}) scale(${k})'/>`;
  const star = (x, y, r, c, op = 1) => `<path d='M0 ${-r}L${r * 0.26} ${-r * 0.26}L${r} 0L${r * 0.26} ${r * 0.26}L0 ${r}L${-r * 0.26} ${r * 0.26}L${-r} 0L${-r * 0.26} ${-r * 0.26}Z' fill='${c}' opacity='${op}' transform='translate(${x} ${y})'/>`;
  const flower = (x, y, k, c, m) => {
    let s = '';
    for (let i = 0; i < 5; i++) s += `<ellipse cx='0' cy='-2.3' rx='1.7' ry='2.3' transform='rotate(${i * 72})'/>`;
    return `<g transform='translate(${x} ${y}) scale(${k})'><g fill='${c}'>${s}</g><circle r='1.1' fill='${m}'/></g>`;
  };
  const dot = (x, y, r, c, op) => `<circle cx='${x}' cy='${y}' r='${r}' fill='${c}'${op ? ` opacity='${op}'` : ''}/>`;
  const lin = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id='${id}' x1='0' y1='0' x2='${x2}' y2='${y2}'>${stops.map(([o, c]) => `<stop offset='${o}' stop-color='${c}'/>`).join('')}</linearGradient>`;
  const GOLD = [[0, '#fff0b8'], [0.35, '#e9bf58'], [0.7, '#b9862a'], [1, '#e6c06a']];
  const SILVER = [[0, '#ffffff'], [0.35, '#c9d0d8'], [0.7, '#8d96a1'], [1, '#d5dbe1']];

  const LIST = [
    // ---- with question looks (1,250)
    { id: 1, name: 'שקיעה', w: 3, ring: 'linear-gradient(120deg, #ffb35c, #ff6a6a 38%, #d94f9d 68%, #7a55e0)' },
    { id: 2, name: 'מעמקים', w: 3, ring: 'linear-gradient(120deg, #3fe0c5, #1fa2d8 45%, #2757c4 80%, #40308f)' },
    { id: 3, name: 'ירוק סטיפס', w: 3, ring: 'linear-gradient(120deg, #35e0ab, #09c286 45%, #05946a)' },
    { id: 4, name: 'פסטל', w: 5, ring: 'linear-gradient(120deg, #ffc9dc, #ffe3c2 25%, #d9f3cf 50%, #c5e3fb 75%, #dccbfa)' },
    { id: 5, name: 'קשת', w: 3, ring: 'linear-gradient(120deg, #ff5f6d, #ffb14a 18%, #ffe45c 34%, #4fd07f 52%, #3aa0f0 70%, #8a63ea 86%, #ea5fb5)' },
    { id: 6, name: 'ניאון', w: 2, ring: '#19d3f5', glow: 'inset 0 0 9px rgba(25, 211, 245, .55), inset 0 0 2px #bff6ff' },
    { id: 7, name: 'קו כפול', w: 2, ring: '#8a93a3', line: { at: 5, w: 1, c: '#8a93a3' } },
    { id: 8, name: 'תפר', size: 9, art: art(12, 12, `<path d='M6 12V9.5A3.5 3.5 0 0 1 9.5 6H12' fill='none' stroke='#ef7f5a' stroke-width='1.9' stroke-linecap='round'/>`, `<path d='M2.6 6H9.4' stroke='#ef7f5a' stroke-width='1.9' stroke-linecap='round'/>`) },
    { id: 9, name: 'נקודות', size: 9, art: art(10, 10, dot(5, 5, 1.8, '#7a86f0'), dot(5, 5, 1.8, '#7a86f0')) },
    { id: 10, name: 'סוכרייה', w: 5, ring: 'repeating-linear-gradient(45deg, #f2587a 0 7px, #fff 7px 14px)', line: { at: 5, w: 1, c: 'rgba(242, 88, 122, .55)' } },

    // ---- illustrated (1,300)
    {
      id: 41, name: 'ענף זית', size: 12,
      art: art(14, 36,
        `<path d='M14 6.5C9.5 6.5 6.5 9.5 6.5 14' fill='none' stroke='#8a8d4a' stroke-width='1.1'/>` + leaf(8, 8, -135, '#7ea05a', 0.8) + leaf(9.5, 7.4, -40, '#5f8a4d', 0.62) + leaf(7.4, 9.5, 130, '#5f8a4d', 0.62),
        `<path d='M0 6.5C9 4.7 27 8.3 36 6.5' fill='none' stroke='#8a8d4a' stroke-width='1.1'/>` + leaf(4, 6, -28, '#6f9753', 0.85) + leaf(9, 6, 30, '#86a861', 0.85) + leaf(17, 6.4, -28, '#5f8a4d', 0.85) + leaf(23, 7, 30, '#7ea05a', 0.85) + dot(31.5, 9.6, 1.7, '#59466b') + `<path d='M31 7L31.4 8.4' stroke='#8a8d4a' stroke-width='.8'/>`),
    },
    {
      id: 42, name: 'תחרה', size: 11, w: 0.8, ring: '#d9849f',
      art: art(14, 14,
        `<path d='M0 0H14V7A7 7 0 0 0 7 14H0Z' fill='#e9a9bd' opacity='.32'/><path d='M14 7A7 7 0 0 0 7 14' fill='none' stroke='#d9849f' stroke-width='1'/>` + dot(5.2, 5.2, 1.6, '#d9849f') + dot(10.6, 4, 0.9, '#d9849f') + dot(4, 10.6, 0.9, '#d9849f'),
        `<path d='M0 0H14V7A7 5.5 0 0 1 0 7Z' fill='#e9a9bd' opacity='.32'/><path d='M0 7A7 5.5 0 0 0 14 7' fill='none' stroke='#d9849f' stroke-width='1'/>` + dot(7, 7.6, 1.5, '#d9849f') + dot(3.4, 4, 0.9, '#d9849f') + dot(10.6, 4, 0.9, '#d9849f') + `<path d='M0 1H14' stroke='#d9849f' stroke-width='1'/>`),
    },
    {
      id: 43, name: 'סרט קולנוע', size: 9, w: 9, ring: '#2a2d34',
      art: art(12, 12, `<path d='M0 0H12V12H0Z' fill='#2a2d34'/><rect x='3.4' y='3.4' width='5.2' height='5.2' rx='1.4' fill='#f3c24f'/>`, `<path d='M0 0H12V12H0Z' fill='#2a2d34'/><rect x='3.4' y='3.6' width='5.2' height='4.8' rx='1.2' fill='#eef0f3'/>`),
    },
    {
      id: 44, name: 'גלי ים', size: 10, w: 2.8, ring: '#2f8fd0',
      art: art(14, 28,
        `<path d='M0 0H14V7C10 8 8 10 7 14H0Z' fill='#7cc9ea' opacity='.55'/><path d='M0 0H14V4C9 5 5 9 4 14H0Z' fill='#2f8fd0'/>`,
        `<path d='M0 0H28V7C24 7 24 11 20.5 11S17.5 7 14 7S10 11 6.5 11S3.5 7 0 7Z' fill='#7cc9ea' opacity='.55'/><path d='M0 0H28V4C24.5 4 24.5 7.6 21 7.6S17.5 4 14 4S10.5 7.6 7 7.6S3.5 4 0 4Z' fill='#2f8fd0'/>`),
    },
    {
      id: 45, name: 'שרשרת אורות', size: 12,
      art: art(16, 48,
        `<path d='M16 3C8 3 3 8 3 16' fill='none' stroke='#68707c' stroke-width='1'/>` + dot(7.2, 7.2, 4.6, '#ffd766', 0.25) + dot(7.2, 7.2, 2.4, '#ffc93d'),
        `<path d='M0 3C4 6.6 12 6.6 16 3C20 6.6 28 6.6 32 3C36 6.6 44 6.6 48 3' fill='none' stroke='#68707c' stroke-width='1'/>` +
        [[8, '#ff6f7d'], [24, '#58c7ff'], [40, '#7ddb7d']].map(([x, c]) => dot(x, 9.2, 5, c, 0.22) + `<path d='M${x - 1.1} 5.2H${x + 1.1}V7H${x - 1.1}Z' fill='#68707c'/>` + `<ellipse cx='${x}' cy='9.2' rx='2.2' ry='2.8' fill='${c}'/>`).join('')),
    },
    {
      id: 46, name: 'לבבות', size: 11,
      art: art(14, 28, heart(7, 7, 1.35, '#ec4d74', -45), `<path d='M0 7H2.6M11.4 7H16.6M25.4 7H28' stroke='#f3a3b6' stroke-width='1' stroke-linecap='round'/>` + heart(7, 7, 0.95, '#f58aa4') + heart(21, 7, 0.95, '#ec4d74')),
    },
    {
      id: 47, name: 'כוכבים', size: 11,
      art: art(14, 42, star(7, 7, 6.4, '#f2b431'), star(8, 7, 2.6, '#f7cf6e') + star(21, 7, 4.4, '#f2b431') + star(34, 7, 2.6, '#f7cf6e') + dot(1, 7, 0.8, '#f2b431') + dot(14.4, 7, 0.8, '#f2b431') + dot(27.6, 7, 0.8, '#f2b431') + dot(41, 7, 0.8, '#f2b431')),
    },
    {
      id: 48, name: 'פריחת הדובדבן', size: 13,
      art: art(16, 52,
        `<path d='M16 6C10 6 6 10 6 16' fill='none' stroke='#8b5b4c' stroke-width='1.4'/>` + flower(7, 7, 1.5, '#f7a8c0', '#d8476f') + dot(13, 9, 1.2, '#f7a8c0'),
        `<path d='M0 6C10 9 18 3 26 6S44 8.4 52 6' fill='none' stroke='#8b5b4c' stroke-width='1.4'/>` + flower(11, 7.4, 1.15, '#fbc4d4', '#d8476f') + flower(30, 6, 1.35, '#f7a8c0', '#d8476f') + dot(20, 9, 1.3, '#f59ab6') + dot(41, 10, 1.3, '#fbc4d4') + `<path d='M20 5L20 8M41 7L41 9' stroke='#8b5b4c' stroke-width='.8'/>`),
    },
    {
      id: 49, name: 'רקמה', size: 11,
      art: art(14, 28,
        `<g stroke='#c43b4d' stroke-width='1.6' stroke-linecap='round'><path d='M3 3L7 7M7 3L3 7M7 7L11 11M11 7L7 11'/></g>`,
        `<g stroke-width='1.6' stroke-linecap='round'><path d='M2 5L6 9M6 5L2 9M16 5L20 9M20 5L16 9' stroke='#c43b4d'/><path d='M9 5L13 9M13 5L9 9M23 5L27 9M27 5L23 9' stroke='#2f7a76'/></g>`),
    },
    {
      id: 50, name: 'דגלונים', size: 12,
      art: art(14, 48,
        `<path d='M14 1.5H1.5V14' fill='none' stroke='#7d6a58' stroke-width='1'/><path d='M1.5 1.5H10L1.5 10Z' fill='#f4b942'/>`,
        `<path d='M0 1.5H48' stroke='#7d6a58' stroke-width='1'/>` + [['#ef6a5b', 0], ['#3fa7a0', 12], ['#f4b942', 24], ['#6a7be0', 36]].map(([c, x]) => `<path d='M${x + 1} 1.5H${x + 11}L${x + 6} 11Z' fill='${c}'/>`).join('')),
    },

    // ---- the richest (1,450)
    {
      id: 81, name: 'זהב מרוקע', size: 10, w: 6.2, ring: '#c4943a',
      art: art(14, 14,
        `<path d='M0 0H14V9H9V14H0Z' fill='url(#g)'/><rect x='1.8' y='1.8' width='9' height='9' rx='4.5' fill='url(#h)' stroke='#9a6d1c' stroke-width='.6'/>` + dot(5, 4.8, 1.5, '#fffbe6', 0.9),
        `<path d='M0 0H14V9H0Z' fill='url(#g)'/><path d='M0 1.2H14' stroke='#fff6d2' stroke-width='.8'/><path d='M0 8.6H14' stroke='#8f6419' stroke-width='.9'/><path d='M7 2.6L10.4 5L7 7.4L3.6 5Z' fill='url(#h)' stroke='#9a6d1c' stroke-width='.5'/>` + dot(0, 5, 0.9, '#8f6419') + dot(14, 5, 0.9, '#8f6419'),
        lin('g', GOLD) + lin('h', [[0, '#fff7d6'], [1, '#d6a03c']], 1, 1)),
    },
    { id: 82, name: 'אופל', w: 6, ring: 'linear-gradient(125deg, #bff3ea, #cfd6ff 16%, #f8cfe6 32%, #fff0c9 46%, #bfe9ff 62%, #e3c8ff 80%, #c4f5dc)', line: { at: 6, w: 1, c: '#cfae6a' }, glow: 'inset 0 0 0 1px rgba(255,255,255,.65)' },
    {
      id: 83, name: 'ויטראז׳', size: 10, w: 7, ring: '#33363f',
      art: art(14, 56,
        `<path d='M0 0H14V10H10V14H0Z' fill='#33363f'/><path d='M1.4 1.4H11L1.4 11Z' fill='#f2b43c'/><path d='M12.6 2.4V8.8H8.8V12.6H2.4Z' fill='#d8434e'/>`,
        `<path d='M0 0H56V10H0Z' fill='#33363f'/>` + [['M.7 1.4H12.6L8 8.6H.7Z', '#3c8fd9'], ['M14.4 1.4H26L21 8.6H9.8Z', '#4db687'], ['M27.8 1.4H33L36 8.6H22.8Z', '#f2b43c'], ['M34.8 1.4H46L43 8.6H37.8Z', '#a35bd0'], ['M47.8 1.4H55.3V8.6H44.8Z', '#d8434e']].map(([d, c]) => `<path d='${d}' fill='${c}'/>`).join('') + `<path d='M0 2.6H56' stroke='#fff' stroke-width='1' opacity='.28'/>`),
    },
    { id: 84, name: 'זוהר צפוני', w: 5, ring: 'linear-gradient(115deg, #0c2b4a, #14a08b 18%, #6df2b8 34%, #1fa0c9 50%, #6a55e0 66%, #d66ad8 82%, #14305c)', glow: 'inset 0 0 12px rgba(63, 224, 184, .42)' },
    {
      id: 85, name: 'קטיפה', size: 10, w: 6.2, ring: '#7b0f2e',
      art: art(14, 14,
        `<path d='M0 0H14V9H9V14H0Z' fill='url(#v)'/>` + dot(5, 5, 3, 'url(#g)') + dot(4.2, 4, 0.9, '#fff', 0.8),
        `<path d='M0 0H14V9H0Z' fill='url(#v)'/><path d='M0 .7H14M0 8.6H14' stroke='#e1b856' stroke-width='1'/>` + dot(7, 4.7, 1.5, 'url(#g)') + dot(0, 4.7, 0.7, '#e1b856') + dot(14, 4.7, 0.7, '#e1b856'),
        lin('v', [[0, '#a3173c'], [0.5, '#7b0f2e'], [1, '#5a0a22']]) + lin('g', GOLD)),
    },
    {
      id: 86, name: 'קריסטל', size: 10,
      art: art(14, 20,
        `<path d='M1 7L7 1L13 7L7 13Z' fill='#cdeefc'/><path d='M7 1L13 7H7Z' fill='#8fd0f0'/><path d='M7 13L1 7H7Z' fill='#f4fcff'/><path d='M7 13L13 7H7Z' fill='#64b2de'/><path d='M1 7L7 1L13 7L7 13Z' fill='none' stroke='#5aa6d2' stroke-width='.7'/>`,
        `<g transform='translate(0 2)'><path d='M0 5L5 1.6H15L20 5L15 8.4H5Z' fill='#cdeefc'/><path d='M5 1.6L7.5 5L0 5Z' fill='#f4fcff'/><path d='M15 1.6L12.5 5H20Z' fill='#8fd0f0'/><path d='M5 8.4L7.5 5H12.5L15 8.4Z' fill='#64b2de' opacity='.75'/><path d='M0 5L5 1.6H15L20 5L15 8.4H5Z' fill='none' stroke='#5aa6d2' stroke-width='.7'/></g>`),
    },
    {
      id: 87, name: 'ארט דקו', size: 13, w: 1.2, ring: '#cfa044', line: { at: 3.4, w: 1, c: '#d3a549' },
      art: art(18, 18,
        `<path d='M1 1L14 14M1 1L15.6 9M1 1L9 15.6' stroke='url(#g)' stroke-width='.9'/><path d='M15.6 9A15 15 0 0 1 9 15.6' fill='none' stroke='#c2923a' stroke-width='1.1'/>`,
        '',
        lin('g', GOLD, 1, 1)),
    },
    {
      id: 88, name: 'גלקסיה', size: 10, w: 6.3, ring: '#231a4d',
      art: art(14, 70,
        `<path d='M0 0H14V9H9V14H0Z' fill='#231a4d'/>` + star(5, 5, 4, '#fff3c4'),
        `<rect width='70' height='9' fill='url(#n)'/>` + star(12, 4.4, 2.6, '#fff') + star(47, 4.8, 3, '#ffe9a8') + [[4, 2.4, 0.6], [20, 6.6, 0.7], [27, 2.6, 0.5], [34, 5.4, 0.8], [40, 2, 0.5], [56, 6.8, 0.6], [62, 3, 0.8], [67, 6, 0.5]].map(([x, y, r]) => dot(x, y, r, '#fff', 0.85)).join(''),
        lin('n', [[0, '#231a4d'], [0.25, '#4a2c86'], [0.5, '#8a3f9c'], [0.75, '#33408f'], [1, '#231a4d']], 1, 0)),
    },
    {
      id: 89, name: 'מגילה', size: 13,
      art: art(18, 44,
        `<g fill='none' stroke='#a8743a' stroke-linecap='round'><path d='M18 4C10 4 4 10 4 18' stroke-width='1.2'/><path d='M4 4C9 3 12 6 10.6 9C9.4 11.4 6 10.6 6.6 8.2C7 6.8 9 7 8.8 8.2' stroke-width='1.3'/></g>` + leaf(13, 5, 40, '#c99a5b', 0.6) + leaf(5, 13, 50, '#c99a5b', 0.6),
        `<g fill='none' stroke='#a8743a' stroke-linecap='round'><path d='M0 4C10 4 14 4 22 4S34 4 44 4' stroke-width='1.2'/><path d='M22 4C16 4 12 6 12.6 9C13.2 11.2 16.4 10.6 15.8 8.6M22 4C28 4 32 6 31.4 9C30.8 11.2 27.6 10.6 28.2 8.6' stroke-width='1.2'/></g>` + leaf(6, 4.4, 34, '#c99a5b', 0.6) + leaf(38, 4.4, 146, '#c99a5b', 0.6) + dot(22, 6.4, 1.5, '#a8743a')),
    },
    {
      id: 90, name: 'פנינים', size: 9, w: 6.6, ring: '#a9b1bb',
      art: art(12, 12,
        `<path d='M0 0H12V9H9V12H0Z' fill='url(#s)'/>` + dot(5.4, 5.4, 4, 'url(#p)') + dot(4.2, 4, 1.2, '#fff', 0.95),
        `<path d='M0 0H12V9H0Z' fill='url(#s)'/><path d='M0 .5H12' stroke='#fff' stroke-width='.8'/><path d='M0 8.7H12' stroke='#79828d' stroke-width='.8'/>` + dot(6, 4.6, 3, 'url(#p)') + dot(5, 3.6, 0.9, '#fff', 0.95),
        lin('s', SILVER) + `<radialGradient id='p' cx='.38' cy='.32' r='.75'><stop offset='0' stop-color='#fff'/><stop offset='.55' stop-color='#f1eef2'/><stop offset='1' stop-color='#b3aebd'/></radialGradient>`),
    },
  ];
  const map = new Map(LIST.map((b) => [b.id, b]));
  const byId = (id) => map.get(Number(id)) || null;

  const VARS = ['--stx-qb-w', '--stx-qb-ring', '--stx-qb-img', '--stx-qb-s', '--stx-qb-iw', '--stx-qb-line', '--stx-qb-lat', '--stx-qb-glow'];
  /** Draw a border in an element made for it (class stx-qb, lying over the card). scale: smaller ones for small cards. */
  function paint(node, id, scale) {
    const b = byId(id);
    const k = b ? b.id + '/' + (scale || 1) : '';
    if (node.getAttribute('data-stx-qb') === k) return !!b;
    for (const v of VARS) node.style.removeProperty(v);
    node.setAttribute('data-stx-qb', k);
    if (!b) return false;
    const z = scale || 1;
    const px = (n) => Math.round(n * z * 10) / 10 + 'px';
    const set = (n, v) => node.style.setProperty(n, v);
    if (b.ring) {
      set('--stx-qb-ring', b.ring);
      set('--stx-qb-w', Math.max(0.8, Math.round(b.w * z * 10) / 10) + 'px');
    }
    if (b.art) {
      set('--stx-qb-img', b.art.url);
      set('--stx-qb-s', String(b.art.s));
      set('--stx-qb-iw', px(b.size));
    }
    if (b.line) {
      set('--stx-qb-line', b.line.w + 'px solid ' + b.line.c);
      set('--stx-qb-lat', '-' + px(b.line.at + b.line.w));
    }
    if (b.glow) set('--stx-qb-glow', b.glow);
    node.classList.toggle('stx-qb-art', !!b.art);
    node.classList.toggle('stx-qb-ringed', !!b.ring);
    return true;
  }

  const api = { list: LIST, byId, paint };
  root.StipsQuestionBorders = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
