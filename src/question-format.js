/*
 * Stips++ — how a question's own look is kept inside its details.
 *
 * Stips's server keeps only plain characters in a question: letters, digits
 * and everyday punctuation. Invisible characters, which carry a profile's look
 * (profile-format.js), are taken out of a question before it is saved. So the
 * look is one short readable line at the end of the details, like the line a
 * poll and a rating have:
 *
 *   עיצוב השאלה נוסף באמצעות סטיפס++ (118-105-9-3-5)
 *
 * and Stips++ takes the line out before anyone who has it sees the text. The
 * numbers are, in this order:
 *
 *   border (question-borders.js) - pattern (profile-patterns.js) - its color -
 *   its level - theme (a profile theme's number)
 *
 * with 0 for "none". Numbers after these, from a newer Stips++, are skipped.
 *
 * An anonymous question never carries a look: the look can only be checked
 * against its owner's flowers, and a rare look could hint at who asked.
 *
 * A look: { border: 0 (none) | id, pattern: null | {id, color, level}, theme: 0 | n }
 *
 * Shared by the page hook and the content scripts; no DOM, no requests.
 */
(function (root) {
  'use strict';
  if (root.StipsQuestionFormat) return;

  const MAX_TEXT = 2000; // Stips's limit for a question's details
  const START = 'עיצוב השאלה נוסף באמצעות סטיפס++';
  // a line of its own, wherever it is (someone may write under it on a device without Stips++)
  const LINE_RE = /(^|\n)[ \t]*עיצוב השאלה נוסף באמצעות סטיפס\+\+ ?\((\d{1,3}(?:-\d{1,3}){4,12})\)[ \t\r]*(?=\n|$)/;

  const okId = (id) => Number.isInteger(Number(id)) && Number(id) > 0 && Number(id) < 256;

  /** A clean look with every part present. */
  function normalize(l) {
    const out = { border: 0, pattern: null, theme: 0 };
    if (!l || typeof l !== 'object') return out;
    if (okId(l.border)) out.border = Number(l.border);
    const p = l.pattern;
    if (p && okId(p.id)) {
      out.pattern = {
        id: Number(p.id),
        color: Number(p.color) >= 0 && Number(p.color) < 16 ? Math.floor(Number(p.color)) : 0,
        level: [1, 2, 3].includes(Number(p.level)) ? Number(p.level) : 2,
      };
    }
    if (okId(l.theme)) out.theme = Number(l.theme);
    return out;
  }
  const isPlain = (l) => {
    const n = normalize(l);
    return !n.border && !n.pattern && !n.theme;
  };
  const same = (a, b) => JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));

  /** The line for a look ('' for a plain one). */
  function encode(look) {
    const l = normalize(look);
    if (isPlain(l)) return '';
    const p = l.pattern || { id: 0, color: 0, level: 0 };
    return START + ' (' + [l.border, p.id, p.color, p.level, l.theme].join('-') + ')';
  }

  /**
   * Split a question's details into the look's line and the text people see.
   * status: 'none' or 'ok'.
   */
  function parse(text) {
    const raw = typeof text === 'string' ? text : '';
    const m = raw.indexOf(START) === -1 ? null : LINE_RE.exec(raw);
    if (!m) return { status: 'none', look: null, block: '', clean: raw };
    const n = m[2].split('-').map(Number);
    const before = raw.slice(0, m.index).replace(/\s+$/, '');
    const after = raw.slice(m.index + m[0].length).replace(/^\s+/, '');
    return {
      status: 'ok',
      look: normalize({ border: n[0], pattern: n[1] ? { id: n[1], color: n[2], level: n[3] } : null, theme: n[4] }),
      block: m[0].trim(),
      clean: before + (before && after ? '\n' : '') + after,
    };
  }
  const strip = (text) => parse(text).clean;

  /** The details with this line at their end. */
  function join(text, line) {
    const t = String(text || '').replace(/\s+$/, '');
    return line ? (t ? t + '\n\n' : '') + line : String(text || '');
  }
  /** The details with this look (whatever look was there is replaced). */
  const put = (text, look) => join(strip(text), encode(look));
  /** How many characters of Stips's limit are missing for this look with this text (0: it fits). */
  const over = (text, look) => (isPlain(look) ? 0 : Math.max(0, put(text, look).length - MAX_TEXT));

  const api = { START, MAX_TEXT, encode, parse, strip, join, put, over, normalize, isPlain, same };
  root.StipsQuestionFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
