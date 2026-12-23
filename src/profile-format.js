/*
 * Stips++ — how a profile's look is kept inside its description.
 *
 * Stips has no place for it, so it rides at the very start of the user's own
 * profile description ("text_status") as a short run of invisible characters:
 *
 *   U+FEFF  digits…  U+FEFF        digits: U+200B=0 U+200C=1 U+200D=2 U+2060=3
 *
 * Every 4 digits are one byte (base 4, high digits first). The bytes are
 *
 *   0xA7 (ours)   version<<4   fields…   crc8 of everything before it
 *
 * Each field is one byte  tag<<4 | length  and then its data:
 *
 *   1 header color   R G B          4 name color      R G B
 *   2 header bg      catalog number 5 name gradient   its number
 *   3 picture frame  its number     6 flags           bit 0 = hide the Stips++ badge
 *                                                     bit 1 = Spotify players in the description
 *                                                     bit 2 = the golden Stips++ tag (1.3.1)
 *                                                     bit 3 = the developer's "every reward" is off (1.3.1)
 *   7 pattern        its number, color<<2 | level   (1.3: behind the profile)
 *                    [, spots] where it shows (1.4): bit 0 the top (name and
 *                    numbers), 1 קיר התודות, 2 פעילות, 3 אודות; none = all
 *   8 claimed        which flower path rewards were collected: bits by each
 *                    reward's `bit` (rewards-format.js), lowest byte first (1.3.1)
 *   9 theme          the theme visitors see this profile in (1.3.1)
 *  10 sparkles       its number, color                (1.3.1)
 *  11 entrance       its number (2.0): how the profile comes in when it opens
 *  12 card           a question's number (4 bytes, high first), and for an
 *                    answer the answer's too (4 more); one field for each card,
 *                    up to 5 (2.0, card-format.js)
 *
 * A block with no fields still says "this user has Stips++" (the badge).
 * Fields this version doesn't know are skipped, so newer looks never break
 * older copies, and since 2.0 they are kept as they are when the look is
 * saved. The start is used, not the end, so a quote ("…\n~name~") or a
 * link at the end keeps working. Nobody sees the characters: Stips++ takes them
 * out before the site shows the text, and browsers draw them as nothing.
 * Anything we can't read (cut, changed, from a newer Stips++) is reported,
 * never thrown.
 *
 * A look ("style"):
 *   { header: null | {kind:'color', color:'#rrggbb'} | {kind:'bg', id},
 *     frame:  null | id,
 *     name:   null | {kind:'color', color:'#rrggbb'} | {kind:'grad', id},
 *     pattern: null | {id, color: 0-15 (0 = the theme's), level: 1-3, spots: 1-15},
 *     sparkle: null | {id, color: 0-15 (0 = its own colors)},
 *     theme: 0 (none) | a theme's number, claims: 0 (bits), hideBadge: false,
 *     spotify: false, gold: false, devOff: false,
 *     entrance: 0 (none) | a number, cards: [{ask, ans}] (ans 0 = the question),
 *     rest: [[tag, [bytes]]] (fields of a newer Stips++) }
 *
 * Claimed rewards are kept here only so every device of yours knows what you
 * collected. They never unlock anything: what a look may use is decided by
 * its owner's real flower count, which every Stips++ checks by itself.
 *
 * Shared by the page hook and the content scripts; no DOM, no requests.
 */
(function (root) {
  'use strict';

  if (root.StipsProfileFormat) return;

  const DIGITS = ['​', '‌', '‍', '⁠'];
  const EDGE = '﻿';
  const MAGIC = 0xa7;
  const VERSION = 1;
  const T = { HEADER_COLOR: 1, HEADER_BG: 2, FRAME: 3, NAME_COLOR: 4, NAME_GRAD: 5, FLAGS: 6, PATTERN: 7, CLAIMS: 8, THEME: 9, SPARKLE: 10, ENTRANCE: 11, CARD: 12 };
  const LAST_TAG = 12;
  const CF = root.StipsCardFormat || (typeof require === 'function' ? require('./card-format.js') : null);
  const MAX_CLAIMS = 0xffffff; // 3 bytes: 24 rewards
  // where a pattern shows: the top, then the tabs (1.4); before 1.4 it was all of them
  const SPOTS = { top: 1, thanks: 2, activity: 4, about: 8 };
  const SPOTS_ALL = 15;
  const MAX_TEXT = 1000; // Stips' limit for a description

  // A whole block at the start; or what's left of one that lost its end.
  const FULL_RE = /^﻿([​‌‍⁠]*)﻿/;
  const CUT_RE = /^﻿[​‌‍⁠]+/;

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
    for (const b of bytes) {
      for (let shift = 6; shift >= 0; shift -= 2) s += DIGITS[(b >> shift) & 3];
    }
    return s;
  }

  function fromDigits(s) {
    if (s.length % 4) return null;
    const out = [];
    for (let i = 0; i < s.length; i += 4) {
      let b = 0;
      for (let k = 0; k < 4; k++) b = (b << 2) | DIGITS.indexOf(s[i + k]);
      out.push(b);
    }
    return out;
  }

  /** "#5a6bd0" -> [90, 107, 208], or null. */
  function rgbOf(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function hexOf(rgb) {
    return '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  const okId = (id) => Number.isInteger(Number(id)) && Number(id) > 0 && Number(id) < 256;

  /** A clean look with every part present (unknown parts dropped). */
  function normalize(s) {
    const out = { header: null, frame: null, name: null, pattern: null, sparkle: null, theme: 0, claims: 0, hideBadge: false, spotify: false, gold: false, devOff: false, entrance: 0, cards: [], rest: [] };
    if (!s || typeof s !== 'object') return out;
    const h = s.header;
    if (h && h.kind === 'color' && rgbOf(h.color)) out.header = { kind: 'color', color: hexOf(rgbOf(h.color)) };
    else if (h && h.kind === 'bg' && okId(h.id)) out.header = { kind: 'bg', id: Number(h.id) };
    if (okId(s.frame)) out.frame = Number(s.frame);
    const n = s.name;
    if (n && n.kind === 'color' && rgbOf(n.color)) out.name = { kind: 'color', color: hexOf(rgbOf(n.color)) };
    else if (n && n.kind === 'grad' && okId(n.id)) out.name = { kind: 'grad', id: Number(n.id) };
    const pt = s.pattern;
    if (pt && okId(pt.id)) {
      const color = Number(pt.color) >= 0 && Number(pt.color) < 16 ? Math.floor(Number(pt.color)) : 0;
      const level = [1, 2, 3].includes(Number(pt.level)) ? Number(pt.level) : 2;
      const sp = Number(pt.spots);
      const spots = Number.isInteger(sp) && sp >= 1 && sp <= 15 ? sp : SPOTS_ALL;
      out.pattern = { id: Number(pt.id), color, level, spots };
    }
    const sp = s.sparkle;
    if (sp && okId(sp.id)) out.sparkle = { id: Number(sp.id), color: Number(sp.color) >= 0 && Number(sp.color) < 16 ? Math.floor(Number(sp.color)) : 0 };
    if (okId(s.theme)) out.theme = Number(s.theme);
    const c = Number(s.claims);
    if (Number.isInteger(c) && c > 0) out.claims = c & MAX_CLAIMS;
    out.hideBadge = !!s.hideBadge;
    out.spotify = !!s.spotify;
    out.gold = !!s.gold;
    out.devOff = !!s.devOff;
    if (okId(s.entrance)) out.entrance = Number(s.entrance);
    if (CF) out.cards = CF.normalize(s.cards);
    for (const r of Array.isArray(s.rest) ? s.rest : []) {
      if (r && r[0] > LAST_TAG && r[0] < 16 && Array.isArray(r[1]) && r[1].length < 16 && out.rest.length < 6) out.rest.push([r[0], r[1].map((b) => Number(b) & 255)]);
    }
    return out;
  }

  /** The invisible block for a look ({} = just "I have Stips++"), or '' for null. */
  function encode(style) {
    if (!style) return '';
    const s = normalize(style);
    const bytes = [MAGIC, VERSION << 4];
    const field = (tag, data) => bytes.push((tag << 4) | data.length, ...data);
    if (s.header && s.header.kind === 'color') field(T.HEADER_COLOR, rgbOf(s.header.color));
    if (s.header && s.header.kind === 'bg') field(T.HEADER_BG, [s.header.id]);
    if (s.frame) field(T.FRAME, [s.frame]);
    if (s.name && s.name.kind === 'color') field(T.NAME_COLOR, rgbOf(s.name.color));
    if (s.name && s.name.kind === 'grad') field(T.NAME_GRAD, [s.name.id]);
    if (s.pattern) field(T.PATTERN, [s.pattern.id, (s.pattern.color << 2) | s.pattern.level].concat(s.pattern.spots !== SPOTS_ALL ? [s.pattern.spots] : []));
    if (s.sparkle) field(T.SPARKLE, [s.sparkle.id, s.sparkle.color]);
    if (s.theme) field(T.THEME, [s.theme]);
    if (s.claims) {
      const c = [s.claims & 255, (s.claims >> 8) & 255, (s.claims >> 16) & 255];
      while (c.length > 1 && !c[c.length - 1]) c.pop();
      field(T.CLAIMS, c);
    }
    const flags = (s.hideBadge ? 1 : 0) | (s.spotify ? 2 : 0) | (s.gold ? 4 : 0) | (s.devOff ? 8 : 0);
    if (flags) field(T.FLAGS, [flags]);
    if (s.entrance) field(T.ENTRANCE, [s.entrance]);
    const four = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
    for (const c of s.cards) field(T.CARD, four(c.ask).concat(c.ans ? four(c.ans) : []));
    for (const [tag, data] of s.rest) field(tag, data);
    bytes.push(crc8(bytes));
    return EDGE + toDigits(bytes) + EDGE;
  }

  /**
   * Split a description into the block and the text people see.
   * status: 'none' (no block), 'ok', 'unsupported' (a newer Stips++ wrote it:
   * keep it as it is), or 'corrupt' (damaged: safe to replace).
   */
  function parse(text) {
    const raw = typeof text === 'string' ? text : '';
    const full = FULL_RE.exec(raw);
    if (!full) {
      const cut = CUT_RE.exec(raw);
      if (cut) return { status: 'corrupt', style: null, block: cut[0], clean: raw.slice(cut[0].length) };
      return { status: 'none', style: null, block: '', clean: raw };
    }
    const block = full[0];
    const clean = raw.slice(block.length);
    const bad = { status: 'corrupt', style: null, block, clean };
    const bytes = fromDigits(full[1]);
    if (!bytes || bytes.length < 3 || bytes[0] !== MAGIC) return bad;
    const body = bytes.slice(0, -1);
    if (crc8(body) !== bytes[bytes.length - 1]) return bad;
    if (body[1] >> 4 !== VERSION) return { status: 'unsupported', style: normalize(null), block, clean };
    const s = normalize(null);
    for (let i = 2; i < body.length; ) {
      const tag = body[i] >> 4;
      const len = body[i] & 15;
      const d = body.slice(i + 1, i + 1 + len);
      if (d.length !== len) return bad;
      i += 1 + len;
      if (tag === T.HEADER_COLOR && len === 3) s.header = { kind: 'color', color: hexOf(d) };
      else if (tag === T.HEADER_BG && len === 1 && d[0]) s.header = { kind: 'bg', id: d[0] };
      else if (tag === T.FRAME && len === 1 && d[0]) s.frame = d[0];
      else if (tag === T.NAME_COLOR && len === 3) s.name = { kind: 'color', color: hexOf(d) };
      else if (tag === T.NAME_GRAD && len === 1 && d[0]) s.name = { kind: 'grad', id: d[0] };
      else if (tag === T.FLAGS && len >= 1) {
        s.hideBadge = !!(d[0] & 1);
        s.spotify = !!(d[0] & 2);
        s.gold = !!(d[0] & 4);
        s.devOff = !!(d[0] & 8);
      } else if (tag === T.PATTERN && len >= 2 && d[0]) s.pattern = { id: d[0], color: (d[1] >> 2) & 15, level: [1, 2, 3].includes(d[1] & 3) ? d[1] & 3 : 2, spots: (len >= 3 && d[2] & 15) || SPOTS_ALL };
      else if (tag === T.CLAIMS && len >= 1) s.claims = (d[0] | ((d[1] || 0) << 8) | ((d[2] || 0) << 16)) & MAX_CLAIMS;
      else if (tag === T.THEME && len >= 1 && d[0]) s.theme = d[0];
      else if (tag === T.SPARKLE && len >= 2 && d[0]) s.sparkle = { id: d[0], color: d[1] & 15 };
      else if (tag === T.ENTRANCE && len >= 1) s.entrance = d[0];
      else if (tag === T.CARD && len >= 4) {
        const at = (k) => ((d[k] << 24) | (d[k + 1] << 16) | (d[k + 2] << 8) | d[k + 3]) >>> 0;
        s.cards.push({ ask: at(0), ans: len >= 8 ? at(4) : 0 });
      } else if (tag > LAST_TAG) s.rest.push([tag, d]); // a newer field: kept, not understood
    }
    s.cards = CF ? CF.normalize(s.cards) : [];
    return { status: 'ok', style: s, block, clean };
  }

  /** The description without our block (whatever state it is in). */
  function strip(text) {
    return parse(text).clean;
  }

  /** Same look? (null = no Stips++ at all) */
  function same(a, b) {
    if (!a || !b) return !a && !b;
    return JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));
  }

  /** Does the look change anything you can see (besides the badge)? */
  function isPlain(style) {
    const s = normalize(style);
    return !s.header && !s.frame && !s.name && !s.pattern && !s.spotify && !s.sparkle && !s.theme && !s.gold && !s.entrance && !s.cards.length;
  }

  const api = { encode, parse, strip, same, normalize, isPlain, rgbOf, hexOf, crc8, MAX_TEXT, TAGS: T, SPOTS, SPOTS_ALL };
  root.StipsProfileFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
