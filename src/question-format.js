/*
 * Stips++ — how a question's own look is kept inside its description.
 *
 * The same way as a profile's look (profile-format.js): a short run of
 * invisible characters at the very start of the question's details
 * ("text_content"), so it goes wherever the question goes and nothing is kept
 * anywhere but in Stips:
 *
 *   U+FEFF  digits…  U+FEFF        digits: U+200B=0 U+200C=1 U+200D=2 U+2060=3
 *
 * Every 4 digits are one byte (base 4, high digits first). The bytes are
 *
 *   0xB5 (a question's look)   version<<4   fields…   crc8 of all before it
 *
 * Each field is one byte  tag<<4 | length  and then its data:
 *
 *   1 border    its number (question-borders.js)
 *   2 pattern   its number (profile-patterns.js), color<<2 | level
 *   3 theme     the theme the question is read in (a profile theme's number)
 *
 * Fields this version doesn't know are skipped. The start is used because
 * Stips's lists may cut a long description at its end, and the border has to
 * show in the lists. The edges may be lost (an editor that trims them): the
 * first byte and the checksum say it's ours all the same.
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

  const DIGITS = ['\u200b', '\u200c', '\u200d', '\u2060'];
  const EDGE = '\ufeff';
  const MAGIC = 0xb5;
  const VERSION = 1;
  const T = { BORDER: 1, PATTERN: 2, THEME: 3 };
  const MAX_TEXT = 2000; // Stips's limit for a question's details
  const BLOCK_RE = /^[ \t\r\n]*\ufeff?([\u200b\u200c\u200d\u2060]{8,})\ufeff?/;

  function crc8(bytes) {
    let c = 0;
    for (const b of bytes) {
      c ^= b;
      for (let k = 0; k < 8; k++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff;
    }
    return c;
  }
  function toDigits(bytes) {
    let s = '';
    for (const b of bytes) for (let shift = 6; shift >= 0; shift -= 2) s += DIGITS[(b >> shift) & 3];
    return s;
  }
  function fromDigits(s) {
    const out = [];
    for (let i = 0; i + 4 <= s.length; i += 4) {
      let b = 0;
      for (let k = 0; k < 4; k++) b = (b << 2) | DIGITS.indexOf(s[i + k]);
      out.push(b);
    }
    return out;
  }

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

  /** The invisible block for a look ('' for a plain one). */
  function encode(look) {
    const l = normalize(look);
    if (isPlain(l)) return '';
    const bytes = [MAGIC, VERSION << 4];
    if (l.border) bytes.push((T.BORDER << 4) | 1, l.border);
    if (l.pattern) bytes.push((T.PATTERN << 4) | 2, l.pattern.id, (l.pattern.color << 2) | l.pattern.level);
    if (l.theme) bytes.push((T.THEME << 4) | 1, l.theme);
    bytes.push(crc8(bytes));
    return EDGE + toDigits(bytes) + EDGE;
  }

  /**
   * Split a question's details into the block and the text people see.
   * status: 'none', 'ok', 'unsupported' (a newer Stips++ wrote it) or 'corrupt'.
   */
  function parse(text) {
    const raw = typeof text === 'string' ? text : '';
    const none = { status: 'none', look: null, block: '', clean: raw };
    const m = BLOCK_RE.exec(raw);
    if (!m) return none;
    const bytes = fromDigits(m[1]);
    if (bytes[0] !== MAGIC) return none; // someone else's invisible characters: left alone
    const block = m[0];
    const clean = raw.slice(block.length);
    const bad = { status: 'corrupt', look: null, block, clean };
    if (m[1].length % 4 || bytes.length < 3) return bad;
    const body = bytes.slice(0, -1);
    if (crc8(body) !== bytes[bytes.length - 1]) return bad;
    if (body[1] >> 4 !== VERSION) return { status: 'unsupported', look: null, block, clean };
    const l = normalize(null);
    for (let i = 2; i < body.length; ) {
      const tag = body[i] >> 4;
      const len = body[i] & 15;
      const d = body.slice(i + 1, i + 1 + len);
      if (d.length !== len) return bad;
      i += 1 + len;
      if (tag === T.BORDER && len >= 1) l.border = d[0];
      else if (tag === T.PATTERN && len >= 2 && d[0]) l.pattern = { id: d[0], color: (d[1] >> 2) & 15, level: d[1] & 3 || 2 };
      else if (tag === T.THEME && len >= 1) l.theme = d[0];
    }
    return { status: 'ok', look: l, block, clean };
  }
  const strip = (text) => parse(text).clean;
  /** The details with this look at their start (whatever look was there is replaced). */
  const put = (text, look) => encode(look) + strip(text);

  const api = { MAGIC, MAX_TEXT, encode, parse, strip, put, normalize, isPlain, same, crc8 };
  root.StipsQuestionFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
