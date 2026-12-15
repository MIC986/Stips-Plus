/*
 * Stips++ — emoji. No DOM, no network: shared by the page hook, the content
 * scripts and the node tests.
 *
 * Stips' server drops every character outside the Basic Multilingual Plane
 * (4-byte UTF-8), which is almost every emoji: 😂 👍🏽 🇮🇱 👨‍👩‍👧 all arrive
 * blank. It also drops the invisible "show as emoji" mark (U+FE0F), so ❤️ ☺️
 * ✌️ ☀️ 1️⃣ come out as plain black symbols or lose their frame. A bare symbol
 * written without that mark, such as ❤ or ©, survives and is left alone.
 *
 * So before anything is sent, each emoji Stips would spoil becomes its name
 * between colons, which people without the extension can read:
 *
 *   😂       -> :face_with_tears_of_joy:
 *   👍🏽     -> :thumbs_up_medium_skin_tone:
 *   🇮🇱       -> :flag_il:
 *   1️⃣       -> :keycap_1:
 *   👨‍👩‍👧   -> :man__woman__girl:          ("__" joins emoji into one)
 *   ❤️‍🔥       -> :red_heart__fire:
 *
 * Names come from emoji-names.js. An emoji newer than that list falls back
 * to its code points in hex (:1fae8:, "-" joins, "_" for the joiner), and
 * older posts made with those hex codes are still read back.
 *
 * A code is read back only if every part of it is a known emoji name (or a
 * flag / keycap / skin tone made of them), so ordinary text like ":face:",
 * "10:30:00" or "http://x:80:" stays as it is.
 */
(function (root) {
  'use strict';

  const ZWJ = 0x200d;
  const VS16 = 0xfe0f;
  const KEYCAP = 0x20e3;
  const ZWJ_CH = String.fromCharCode(ZWJ);
  const VS16_CH = String.fromCharCode(VS16);
  const KEYCAP_CH = String.fromCharCode(KEYCAP);
  const ASTRAL = /[\u{10000}-\u{10FFFF}]/u;
  // Quick check: could this text hold an emoji Stips would spoil?
  const MAYBE = /[\u{10000}-\u{10FFFF}\u{200D}\u{20E3}\u{FE0F}\p{Emoji_Presentation}]/u;
  const MARKS = /[\u{200D}\u{20E3}\u{FE0F}]/u;
  const PICTO = /\p{Extended_Pictographic}/u;
  const NEEDS_VS16 = /^\p{Extended_Pictographic}$/u;
  const HAS_PRESENTATION = /^\p{Emoji_Presentation}$/u;
  const KEYCAP_BASE = /^[0-9#*]$/;
  const KEYCAP_NAMES = { '#': 'number_sign', '*': 'asterisk' };
  // Hebrew forms, used when sending
  const FLAG_HE = 'דגל_';
  const KEYCAP_HE = 'מקש_';
  const KEYCAP_NAMES_HE = { '#': 'סולמית', '*': 'כוכבית' };
  // Countries with a Hebrew name; any other flag is sent as its code (דגל_xx).
  const COUNTRY_HE = {
    il: 'ישראל', us: 'ארצות_הברית', gb: 'בריטניה', gbeng: 'אנגליה', gbsct: 'סקוטלנד', gbwls: 'ויילס',
    fr: 'צרפת', de: 'גרמניה', it: 'איטליה', es: 'ספרד', pt: 'פורטוגל', nl: 'הולנד', be: 'בלגיה',
    ch: 'שווייץ', at: 'אוסטריה', ie: 'אירלנד', se: 'שוודיה', no: 'נורווגיה', dk: 'דנמרק', fi: 'פינלנד',
    pl: 'פולין', cz: 'צכיה', hu: 'הונגריה', ro: 'רומניה', bg: 'בולגריה', gr: 'יוון', cy: 'קפריסין',
    tr: 'טורקיה', ru: 'רוסיה', ua: 'אוקראינה', ge: 'גאורגיה', eg: 'מצרים', jo: 'ירדן', ma: 'מרוקו',
    ae: 'איחוד_האמירויות', et: 'אתיופיה', za: 'דרום_אפריקה', ca: 'קנדה', mx: 'מקסיקו', br: 'ברזיל',
    ar: 'ארגנטינה', au: 'אוסטרליה', nz: 'ניו_זילנד', jp: 'יפן', cn: 'סין', kr: 'קוריאה_הדרומית',
    in: 'הודו', th: 'תאילנד',
  };
  const COUNTRY_OF_HE = new Map(Object.keys(COUNTRY_HE).map((k) => [COUNTRY_HE[k], k]));
  const RI_A = 0x1f1e6; // regional indicator A (flag letters)
  const TAG_FLAG = 0x1f3f4; // 🏴 + tag letters + cancel tag: 🏴󠁧󠁢󠁥󠁮󠁧󠁿
  const TAG_END = 0xe007f;
  const TAG_FLAGS = new Set(['gbeng', 'gbsct', 'gbwls']); // England, Scotland, Wales
  const HEX_BODY = /^[0-9a-f]{4,6}(?:[-_][0-9a-f]{4,6}){0,15}$/;
  const NAME_BODY = /^[a-z0-9\u{05D0}-\u{05EA}\u{05F3}\u{05F4}]+(?:__?[a-z0-9\u{05D0}-\u{05EA}\u{05F3}\u{05F4}]+){0,40}$/u;

  // ---- names ---------------------------------------------------------------

  const inNode = typeof module !== 'undefined' && typeof require === 'function';
  const NAMES = root.StipsEmojiNames || (inNode ? require('./emoji-names.js') : {});
  const HE = root.StipsEmojiNamesHe || (inNode ? require('./emoji-names-he.js') : {});
  const NAME_OF = new Map(); // code point -> English name
  const CP_OF = new Map(); // name (English, or Hebrew of one code point) -> code point
  for (const hex of Object.keys(NAMES)) {
    const cp = parseInt(hex, 16);
    NAME_OF.set(cp, NAMES[hex]);
    CP_OF.set(NAMES[hex], cp);
  }
  // Hebrew: whole emoji (skin tones, families, flags included) <-> one name
  const HE_SEQ = new Map(); // key (hex code body) -> Hebrew name
  const HE_KEY = new Map(); // Hebrew name (and older aliases) -> key
  const HE_OF = new Map(); // code point -> Hebrew name, for single code points
  for (const [key, name] of Object.entries(HE.names || {})) {
    HE_SEQ.set(key, name);
    HE_KEY.set(name, key);
    if (/^[0-9a-f]+$/.test(key)) HE_OF.set(parseInt(key, 16), name);
  }
  for (const [name, key] of Object.entries(HE.aliases || {})) if (!HE_KEY.has(name)) HE_KEY.set(name, key);
  const TONES = [];
  for (const cp of [0x1f3fb, 0x1f3fc, 0x1f3fd, 0x1f3fe, 0x1f3ff]) {
    if (NAME_OF.has(cp)) TONES.push({ cp, suffix: '_' + NAME_OF.get(cp) });
    if (HE_OF.has(cp)) TONES.push({ cp, suffix: '_' + HE_OF.get(cp) });
  }
  const isTone = (cp) => cp >= 0x1f3fb && cp <= 0x1f3ff;
  const isRI = (cp) => cp >= RI_A && cp <= RI_A + 25;
  const isTagChar = (cp) => (cp >= 0xe0061 && cp <= 0xe007a) || (cp >= 0xe0030 && cp <= 0xe0039);

  // ---- splitting text into what the reader sees as one character -----------

  let segmenter = null;
  function graphemes(text) {
    if (segmenter === null) {
      try {
        segmenter = new Intl.Segmenter('he', { granularity: 'grapheme' });
      } catch (e) {
        segmenter = false;
      }
    }
    if (segmenter) return Array.from(segmenter.segment(text), (s) => s.segment);
    // Fallback: one code point at a time, keeping joiners, marks, tags and
    // modifiers with the character before them.
    const out = [];
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      const last = out.length ? out[out.length - 1] : '';
      const glue =
        out.length &&
        (cp === ZWJ || cp === VS16 || cp === KEYCAP || isTone(cp) || isTagChar(cp) || cp === TAG_END ||
          last.endsWith(ZWJ_CH) ||
          (isRI(cp) && [...last].length === 1 && isRI(last.codePointAt(0))));
      if (glue) out[out.length - 1] += ch;
      else out.push(ch);
    }
    return out;
  }

  // ---- encode --------------------------------------------------------------

  /** The old/fallback form: code points in hex. */
  function hexCode(cluster) {
    let code = '';
    let joinNext = false;
    for (const ch of cluster) {
      const cp = ch.codePointAt(0);
      if (cp === VS16) continue;
      if (cp === ZWJ) {
        joinNext = true;
        continue;
      }
      if (code) code += joinNext ? '_' : '-';
      code += cp.toString(16).padStart(4, '0');
      joinNext = false;
    }
    return ':' + code + ':';
  }

  const keyOfCps = (cps) => cps.map((cp) => cp.toString(16).padStart(4, '0')).join('-');

  /** Name of one emoji (no joiner inside, FE0F removed), or null. Hebrew first. */
  function partName(cps) {
    const he = HE_SEQ.get(keyOfCps(cps));
    if (he) return he;
    if (cps.length === 1) return NAME_OF.get(cps[0]) || null;
    if (cps.length === 2 && isRI(cps[0]) && isRI(cps[1])) {
      const cc = String.fromCharCode(97 + cps[0] - RI_A, 97 + cps[1] - RI_A);
      return FLAG_HE + (COUNTRY_HE[cc] || cc);
    }
    if (cps.length > 3 && cps[0] === TAG_FLAG && cps[cps.length - 1] === TAG_END) {
      const tags = cps.slice(1, -1);
      const sub = tags.every(isTagChar) ? String.fromCharCode(...tags.map((c) => c - 0xe0000)) : '';
      return TAG_FLAGS.has(sub) ? FLAG_HE + (COUNTRY_HE[sub] || sub) : null;
    }
    if (cps.length === 2 && cps[1] === KEYCAP) {
      const k = String.fromCharCode(cps[0]);
      return KEYCAP_BASE.test(k) ? KEYCAP_HE + (KEYCAP_NAMES_HE[k] || k) : null;
    }
    if (cps.length === 2 && isTone(cps[1])) {
      if (HE_OF.has(cps[0]) && HE_OF.has(cps[1])) return HE_OF.get(cps[0]) + '_' + HE_OF.get(cps[1]);
      if (NAME_OF.has(cps[0])) return NAME_OF.get(cps[0]) + '_' + NAME_OF.get(cps[1]);
    }
    return null;
  }

  function codeOf(cluster) {
    // The whole emoji has a Hebrew name (👨‍👩‍👧 -> משפחה_איש_אישה_בת)
    const whole = HE_SEQ.get(hexCode(cluster).slice(1, -1));
    if (whole) return ':' + whole + ':';
    const parts = [[]];
    for (const ch of cluster) {
      const cp = ch.codePointAt(0);
      if (cp === VS16) continue;
      if (cp === ZWJ) parts.push([]);
      else parts[parts.length - 1].push(cp);
    }
    const names = [];
    for (const p of parts) {
      const n = p.length ? partName(p) : null;
      if (!n) return hexCode(cluster);
      names.push(n);
    }
    return ':' + names.join('__') + ':';
  }

  /** Would Stips drop or spoil this grapheme? */
  function needsCode(g) {
    if (ASTRAL.test(g)) return true;
    if (g.length === 1) return HAS_PRESENTATION.test(g); // ⭐ ✨ ✅ ☕ ⚽ …
    // ❤️ ☺️ ✌️ (FE0F), 1️⃣ (keycap), joined BMP emoji
    return MARKS.test(g) && (PICTO.test(g) || g.indexOf(KEYCAP_CH) !== -1);
  }

  /** Text as it should be sent to Stips: emoji Stips would spoil become codes. */
  function encode(text) {
    if (typeof text !== 'string' || !MAYBE.test(text)) return text;
    let out = '';
    for (const g of graphemes(text)) out += needsCode(g) ? codeOf(g) : g;
    return out;
  }

  // ---- decode --------------------------------------------------------------

  const REAL = /^\p{Assigned}$/u;
  const PRIVATE = /^\p{Co}$/u;

  /** A real character (not a surrogate, not unassigned, not private use). */
  function validCp(cp) {
    if (!(cp > 0 && cp <= 0x10ffff) || (cp >= 0xd800 && cp <= 0xdfff)) return false;
    const ch = String.fromCodePoint(cp);
    return REAL.test(ch) && !PRIVATE.test(ch);
  }

  /** The "show as emoji" mark goes after a text-style pictograph such as ❤. */
  const withVs16 = (ch) => (NEEDS_VS16.test(ch) && !HAS_PRESENTATION.test(ch) ? ch + VS16_CH : ch);

  /**
   * A hex code with only 4-digit code points: an emoji only if each part
   * joined by "_" is a pictograph alone (❤ ⭐ ☀) or a keycap (1 + 20e3).
   */
  function bmpEmoji(body) {
    return body.split('_').every((group) => {
      const cps = group.split('-').map((h) => parseInt(h, 16));
      const first = String.fromCodePoint(cps[0]);
      if (cps.length === 1) return PICTO.test(first);
      return cps.length === 2 && cps[1] === KEYCAP && KEYCAP_BASE.test(first);
    });
  }

  /** A hex code (:1f602:, :1f44d-1f3fd:, :1f468_1f469:) back to its emoji. */
  function fromHex(body) {
    const parts = body.split(/([-_])/);
    let astral = false;
    let out = '';
    for (let i = 0; i < parts.length; i += 2) {
      const cp = parseInt(parts[i], 16);
      if (!validCp(cp)) return null;
      if (cp > 0xffff) astral = true;
      if (i) out += parts[i - 1] === '_' ? ZWJ_CH : '';
      const ch = String.fromCodePoint(cp);
      out += ch;
      // Put back the "show as emoji" mark we left out: after a keycap base,
      // and after a text-style pictograph that starts a part and has no skin
      // tone after it (a skin tone already makes it an emoji).
      const next = parts[i + 1] === '-' ? parseInt(parts[i + 2], 16) : 0;
      const startsPart = i === 0 || parts[i - 1] === '_';
      if (KEYCAP_BASE.test(ch) ? next === KEYCAP : startsPart && !next && withVs16(ch) !== ch) out += VS16_CH;
    }
    return astral || bmpEmoji(body) ? out : null;
  }

  /** One named emoji (no "__" inside) back to its characters, or null. */
  function fromPartName(name) {
    const cp = CP_OF.get(name);
    if (cp !== undefined) return withVs16(String.fromCodePoint(cp));
    const key = HE_KEY.get(name);
    if (key) return fromHex(key);
    if (name.startsWith(FLAG_HE) && COUNTRY_OF_HE.has(name.slice(FLAG_HE.length))) {
      name = FLAG_HE + COUNTRY_OF_HE.get(name.slice(FLAG_HE.length));
    }
    let m = /^(?:flag|דגל)_([a-z]{2})$/.exec(name);
    if (m) return String.fromCodePoint(...[...m[1]].map((c) => RI_A + c.charCodeAt(0) - 97));
    m = /^(?:flag|דגל)_([a-z0-9]{3,7})$/.exec(name);
    if (m && TAG_FLAGS.has(m[1])) return String.fromCodePoint(TAG_FLAG, ...[...m[1]].map((c) => 0xe0000 + c.charCodeAt(0)), TAG_END);
    m = /^(?:keycap|מקש)_([0-9]|number_sign|asterisk|סולמית|כוכבית)$/.exec(name);
    if (m) {
      const k = { number_sign: '#', asterisk: '*', סולמית: '#', כוכבית: '*' }[m[1]] || m[1];
      return k + VS16_CH + KEYCAP_CH;
    }
    for (const t of TONES) {
      if (name.endsWith(t.suffix)) {
        const base = cpOfName(name.slice(0, -t.suffix.length));
        if (base !== undefined) return String.fromCodePoint(base, t.cp);
      }
    }
    return null;
  }

  /** The single code point a name (either language) stands for. */
  function cpOfName(name) {
    if (CP_OF.has(name)) return CP_OF.get(name);
    const key = HE_KEY.get(name);
    return key && /^[0-9a-f]+$/.test(key) ? parseInt(key, 16) : undefined;
  }

  function fromName(body) {
    const whole = HE_KEY.get(body);
    if (whole) return fromHex(whole);
    const out = [];
    for (const part of body.split('__')) {
      const e = fromPartName(part);
      if (!e) return null;
      out.push(e);
    }
    return out.join(ZWJ_CH);
  }

  /** The text between two colons back to its emoji, or null if it isn't one. */
  function fromBody(body) {
    if (body.length > 160) return null;
    if (HEX_BODY.test(body)) {
      const e = fromHex(body);
      if (e) return e;
    }
    return NAME_BODY.test(body) ? fromName(body) : null;
  }

  /** Text as received from Stips: our codes become emoji again. */
  function decode(text) {
    if (typeof text !== 'string' || text.indexOf(':') === -1) return text;
    let out = '';
    let done = 0;
    let start = text.indexOf(':');
    while (start !== -1) {
      const end = text.indexOf(':', start + 1);
      if (end === -1) break;
      const emoji = end - start > 1 ? fromBody(text.slice(start + 1, end)) : null;
      if (emoji) {
        out += text.slice(done, start) + emoji;
        done = end + 1;
        start = text.indexOf(':', done);
      } else {
        start = end; // the closing colon may open the next code
      }
    }
    return done ? out + text.slice(done) : text;
  }

  function hasCode(text) {
    return decode(text) !== text;
  }

  // ---- requests ------------------------------------------------------------

  // Emoji take 3-4 bytes in UTF-8: %E0-%EF or %F0-%F4 (Hebrew is %D7).
  const WIDE = /%E[0-9A-F]|%F[0-4]/i;

  /**
   * A form-encoded string (URL query or request body, as the site's Angular
   * builds it): encode emoji inside each value. Other characters are left as
   * they were sent.
   */
  function encodeForm(str) {
    if (typeof str !== 'string') return str;
    if (MAYBE.test(str)) str = encode(str); // emoji sent without percent-encoding
    if (!WIDE.test(str)) return str;
    return str
      .split('&')
      .map((pair) => {
        const eq = pair.indexOf('=');
        if (eq === -1 || !WIDE.test(pair)) return pair;
        const raw = pair.slice(eq + 1);
        let value;
        try {
          value = decodeURIComponent(raw);
        } catch (e) {
          return pair;
        }
        const enc = encode(value);
        return enc === value ? pair : pair.slice(0, eq + 1) + encodeURIComponent(enc);
      })
      .join('&');
  }

  const api = { encode, decode, hasCode, encodeForm };
  root.StipsEmoji = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
