/*
 * Stips++ — the profile header's still backgrounds and colors.
 *
 * Each background has a fixed number: that number is what is saved in the
 * profile, so numbers are never reused or changed. New ones get new numbers; a
 * number this version doesn't know shows Stips' default. A background drawn
 * better in a new version keeps its number, so whoever chose it gets the new
 * drawing without doing anything.
 *
 * Here is only the list: name, a plain gradient (what shows first, and where a
 * picture can't be drawn), and whether its top is light. The pictures
 * themselves are drawn once, at the header's own size, with the same paint box
 * as the live backgrounds (profile-anim.js): profile-stills-1.js and -2.js.
 *
 * 101–200 belong to the live backgrounds, which share this number in the
 * profile. Up to 1.4.0 the "abstract" and "texture" ones here had 101–111 and
 * 120–127 too, so choosing one picked a live background as well; from 1.4.1
 * they are 201–211 and 220–227 (rewards-format.js shows an old 101–127 choice
 * as the still one when its owner can't use the live one).
 *
 *   light: the top of the background is light, so icons on it go dark.
 */
(function (root) {
  'use strict';

  if (root.StipsProfileBackgrounds) return;

  const GROUPS = [
    { id: 'minimal', name: 'מינימליסטי' },
    { id: 'gradient', name: 'מעברי צבע' },
    { id: 'glow', name: 'זוהר' },
    { id: 'abstract', name: 'מופשט' },
    { id: 'scene', name: 'נופים' },
    { id: 'texture', name: 'טקסטורות' },
    { id: 'pattern', name: 'דוגמאות' },
  ];

  const DARK = false;
  const LIGHT = true;
  const list = [];
  const S = (group, rows) => {
    for (const [id, name, light, dir, ...stops] of rows) list.push({ id, group, name, light, css: `linear-gradient(${dir}deg, ${stops.join(', ')})` });
  };

  S('minimal', [
    [80, 'נייר', LIGHT, 160, '#fbfaf7', '#ece7de'],
    [81, 'חול', LIGHT, 160, '#f4e9d6', '#dfc9a4'],
    [83, 'ערפל', LIGHT, 160, '#f0f4f8', '#cfdae5'],
    [89, 'ורוד אבקה', LIGHT, 160, '#fbe9e6', '#eac3bf'],
    [82, 'מרווה', LIGHT, 160, '#dfe8d8', '#a9bf9f'],
    [91, 'חרדל', LIGHT, 160, '#f2cd68', '#d29c2c'],
    [90, 'טרקוטה', DARK, 160, '#d98060', '#a34c33'],
    [87, 'בורדו', DARK, 160, '#8a2f45', '#4a1524'],
    [88, 'ירוק בקבוק', DARK, 160, '#2f6e55', '#143a2c'],
    [86, 'כחול כהה', DARK, 160, '#2f4a80', '#131f40'],
    [84, 'צפחה', DARK, 160, '#6b7b8e', '#3c4857'],
    [85, 'גרפיט', DARK, 160, '#4a4c52', '#1c1d21'],
  ]);
  S('gradient', [
    [1, 'אוקיינוס', DARK, 120, '#1b3a94', '#1f7fd0', '#3fc4e0'],
    [2, 'שקיעה', DARK, 120, '#d8436a', '#f27a4a', '#ffc06a'],
    [3, 'אפרסק', LIGHT, 120, '#ffeedd', '#ffd2b8', '#ffb09a'],
    [4, 'לבנדר', LIGHT, 120, '#d9ccff', '#ecd2f4', '#ffd3e6'],
    [5, 'מנטה', LIGHT, 120, '#d8f8e8', '#a8ebd2', '#78d8c8'],
    [6, 'לילה', DARK, 120, '#0f1730', '#1f2f5c', '#3a4a86'],
    [7, 'סיגלית', DARK, 120, '#4a1fa0', '#7a3ae0', '#b07aff'],
    [8, 'פלמינגו', DARK, 120, '#e0407c', '#ff7a8a', '#ffb49a'],
    [9, 'מעמקים', DARK, 120, '#06222c', '#0f4658', '#1f7484'],
    [10, 'הדר', LIGHT, 120, '#ffe48a', '#ffc25c', '#ff9466'],
    [11, 'טורקיז', DARK, 120, '#0e5a74', '#1f9a9a', '#5ad0b8'],
    [12, 'שזיף', DARK, 120, '#3a2068', '#7a3f94', '#d07aa0'],
    [13, 'יער', DARK, 120, '#123f30', '#2a7a54', '#7ab86a'],
    [14, 'שמיים', LIGHT, 120, '#d6efff', '#a8d6fa', '#7ab4f4'],
    [15, 'גחלים', DARK, 120, '#1f0b12', '#7a1c20', '#f0683a'],
    [16, 'תכלת', LIGHT, 120, '#e6f3ff', '#cfe4fb', '#e4e0ff'],
  ]);
  S('glow', [
    [17, 'אורורה', DARK, 120, '#0b2a40', '#1f8a84', '#5a3a94'],
    [18, 'שחר', LIGHT, 180, '#cfdcfb', '#fbdce4', '#ffe9c4'],
    [19, 'לגונה', DARK, 180, '#19b0c0', '#0f6aa0', '#0a2f5c'],
    [20, 'לבה', DARK, 120, '#2a0810', '#b0301a', '#ff9a3a'],
    [21, 'גלקסיה', DARK, 120, '#0a0824', '#3a1f7a', '#0c0a26'],
    [22, 'פסטל', LIGHT, 120, '#cff4ea', '#fbdcee', '#fff2c8'],
    [23, 'ערפל ירוק', DARK, 120, '#123a2c', '#3f8a54', '#0f4a48'],
    [24, 'זהב', LIGHT, 120, '#fff0b8', '#f4c460', '#d8923a'],
    [25, 'קרח', LIGHT, 120, '#f6fbff', '#cfe6fb', '#d8d8fb'],
    [26, 'נאון', DARK, 120, '#140a2c', '#4a1070', '#0a3a5c'],
  ]);
  S('abstract', [
    [100, 'גלי משי', DARK, 120, '#3a1f8a', '#a04ad0', '#ff9ac0'],
    [201, 'זרימה', DARK, 120, '#0a3a44', '#1f8f84', '#a8e4b0'],
    [202, 'שכבות נייר', LIGHT, 160, '#fff1e6', '#f9b4a4', '#c8568a'],
    [203, 'קווי משי', DARK, 120, '#0a1030', '#26306e', '#1c1040'],
    [204, 'פוליגונים', DARK, 120, '#1f2f8a', '#4a3fd0', '#8a4af0'],
    [205, 'פוליגונים בשקיעה', DARK, 120, '#f7a01c', '#e8583a', '#b01c5c'],
    [206, 'באוהאוס', LIGHT, 120, '#f6efe0', '#ecdfc8'],
    [207, 'שקיעה מופשטת', LIGHT, 180, '#fbeed6', '#f4d2ac'],
    [208, 'עיגולי ריזו', LIGHT, 120, '#faf6ec', '#f2ebdc'],
    [209, 'קרני אור', DARK, 120, '#22307a', '#5a3a94', '#8a4a9a'],
    [210, 'אדוות', DARK, 120, '#0f4a4c', '#1f7a6c', '#3aa088'],
    [211, 'חצי גוון', DARK, 120, '#16264a', '#1f5a84', '#38a0c0'],
  ]);
  S('scene', [
    [40, 'רכסים בשקיעה', DARK, 180, '#33205e', '#b0487c', '#ffb07a'],
    [54, 'עמק בערפל', LIGHT, 180, '#dfe9f2', '#b4c8da', '#6f8fae'],
    [52, 'אגם הרים', LIGHT, 180, '#bcd8f0', '#f4dfe0', '#8fb0d0'],
    [41, 'חוף שקט', LIGHT, 180, '#9fdcf4', '#4fc4d8', '#f4dfb4'],
    [42, 'דיונות זהב', LIGHT, 180, '#ffe2a8', '#f4b468', '#c87a3a'],
    [53, 'מדבר בלילה', DARK, 180, '#0c1236', '#33306e', '#4a2f5c'],
    [43, 'ליל כוכבים', DARK, 180, '#070b22', '#172a5c', '#2f4a80'],
    [44, 'זוהר צפוני', DARK, 180, '#06142c', '#14606a', '#0c2438'],
    [45, 'יער בערפל', LIGHT, 180, '#e4f0e4', '#a8c8b8', '#3f6e5c'],
    [46, 'עיר בדמדומים', DARK, 180, '#2a1f58', '#b04a7c', '#ffac74'],
    [47, 'עננים ורודים', LIGHT, 180, '#a8cdf6', '#f8cfe2', '#ffe6d8'],
    [48, 'גבעות מוריקות', LIGHT, 180, '#a8dcf4', '#c8e89a', '#5aa04a'],
    [49, 'שקיעה בים', DARK, 180, '#3f2a6c', '#f0705a', '#4a2f5c'],
    [50, 'פסגות מושלגות', LIGHT, 180, '#8fc4f0', '#dcecf8', '#4a7a94'],
    [51, 'כוכב לכת', DARK, 120, '#0c0f30', '#2c2460', '#120e2c'],
    [55, 'ערפילית', DARK, 120, '#0a0820', '#5a2a84', '#101a44'],
  ]);
  S('texture', [
    [220, 'שיש לבן', LIGHT, 120, '#fcfbfa', '#e6e6ea'],
    [221, 'שיש שחור', DARK, 120, '#24252a', '#0c0c0f'],
    [222, 'בטון', LIGHT, 160, '#d2d4d6', '#b0b3b6'],
    [223, 'פשתן', LIGHT, 160, '#f0e8da', '#ddcfb8'],
    [224, 'סיבי פחמן', DARK, 160, '#33353a', '#101114'],
    [225, 'טרצו', LIGHT, 120, '#f8f4ec', '#eee7da'],
    [226, 'עץ', DARK, 160, '#a8683a', '#7a4422'],
    [227, 'מתכת מוברשת', LIGHT, 160, '#e4e7ea', '#a8adb4'],
  ]);
  S('pattern', [
    [60, 'נקודות', DARK, 120, '#4a5fd8', '#8a4fd0'],
    [61, 'פסים', DARK, 120, '#e8507c', '#ff8f7a'],
    [62, 'שרטוט', DARK, 120, '#1f4f9a', '#163a7a'],
    [63, 'גלים', DARK, 120, '#1f9a94', '#1f5f9a'],
    [64, 'חלת דבש', LIGHT, 120, '#ffd76a', '#f0a83a'],
    [65, 'קוביות', DARK, 120, '#4a55d0', '#6a78f0'],
    [66, 'קווי גובה', DARK, 120, '#123c40', '#2a7468'],
    [67, 'גלים יפניים', DARK, 120, '#1c3f74', '#2f66a0'],
    [68, 'זיגזג', DARK, 120, '#e85a74', '#f8a07a'],
    [69, 'אורות בוקה', DARK, 120, '#150b34', '#3a1a54'],
    [70, 'ארט דקו', DARK, 120, '#0d2c30', '#17484a'],
    [71, 'משבצות', DARK, 120, '#0f8f84', '#37b87c'],
    [72, 'פלוסים', DARK, 120, '#e0608a', '#7a80ea'],
    [73, 'כוכבים מרוקאיים', LIGHT, 120, '#f8f1e4', '#eaddc6'],
    [74, 'הרינגבון', DARK, 120, '#566478', '#36414f'],
    [75, 'מעוינים', DARK, 120, '#8a2f4c', '#4a1a34'],
    [76, 'משולשים', DARK, 120, '#127a84', '#1f5a74'],
    [77, 'טבעות', DARK, 120, '#24566c', '#1a3a50'],
    [78, 'נקודות זהב', DARK, 120, '#26262c', '#101014'],
  ]);

  const COLORS = [
    '#d93a3a', '#ef5350', '#f2994a', '#f2c94c', '#8bc34a', '#27ae60',
    '#09c286', '#16a085', '#00acc1', '#2d9cdb', '#1e88e5', '#3949ab',
    '#596bd0', '#7e57c2', '#9b51e0', '#ab47bc', '#e91e63', '#f06292',
    '#a1887f', '#6d4c41', '#607d8b', '#37474f', '#212121', '#bdbdbd',
  ];
  const DEFAULT_COLOR = '#596bd0'; // Stips' own header

  const byIdMap = new Map(list.map((b) => [b.id, b]));
  function byId(id) {
    return byIdMap.get(Number(id)) || null;
  }

  /** The drawings, by number (from the profile-stills files). */
  function draw(fns) {
    for (const id of Object.keys(fns)) {
      const b = byId(id);
      if (!b) continue;
      b.draw = fns[id];
      b.once = true; // painted once: nothing moves
      if (root.StipsProfileAnim) root.StipsProfileAnim.addStill(b);
    }
  }

  function isLight(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return false;
    const n = parseInt(m[1], 16);
    const yiq = (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
    return yiq > 170;
  }

  /** How to draw a look: { css, light, name, id (0 = only a color) } — or null for Stips' default. */
  function styleOf(look) {
    if (!look) return null;
    if (look.kind === 'color' && /^#[0-9a-f]{6}$/i.test(look.color)) {
      return { css: look.color, light: isLight(look.color), name: look.color.toUpperCase(), id: 0 };
    }
    if (look.kind === 'bg') {
      const bg = byId(look.id);
      return bg ? { css: bg.css, light: bg.light, name: bg.name, id: bg.draw ? bg.id : 0 } : null;
    }
    return null;
  }

  const api = { list, GROUPS, COLORS, DEFAULT_COLOR, byId, isLight, styleOf, draw };
  root.StipsProfileBackgrounds = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
