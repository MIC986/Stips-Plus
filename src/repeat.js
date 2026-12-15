/*
 * Stips++ — the same letter 3 to 5 times in a row ("כןןןן", "nooooo").
 *
 * Stips refuses a letter written more than twice in a row. With Stips++ you
 * just write it: on the way out, "aaaaa" is sent as "(a*5)", which Stips
 * accepts, and Stips++ shows it as "aaaaa" again. Without Stips++ people see
 * "(a*5)" and still understand it. At most 5 in a row.
 *
 * Links and emoji codes (":zzz:") are left as they are, and so are other
 * characters ("!!!", "...", "1111"): Stips allows those.
 *
 * No DOM code here, so it can be unit-tested in Node.
 */
(function (root) {
  'use strict';

  const MAX = 5;
  const LETTER = /\p{L}/u;
  // a link, or one of our emoji codes: never changed
  const KEEP = /(?:https?:\/\/|www\.)[^\s]+|:[^\s:]{1,160}:/giu;
  const RUN = /(\p{L})\1{2,}/gu;
  const CODE = /\((\p{L})\*([3-5])\)/gu;

  /** "(a*5)" back to "aaaaa". */
  function decode(text) {
    if (typeof text !== 'string' || text.indexOf('*') === -1) return text;
    return text.replace(CODE, (m, ch, n) => ch.repeat(Number(n)));
  }

  /** Each stretch outside links and emoji codes, through fn. */
  function outsideKept(text, fn) {
    let out = '';
    let at = 0;
    KEEP.lastIndex = 0;
    for (let m = KEEP.exec(text); m; m = KEEP.exec(text)) {
      out += fn(text.slice(at, m.index)) + m[0];
      at = m.index + m[0].length;
    }
    return out + fn(text.slice(at));
  }

  /** "aaaaa" to "(a*5)" (and more than 5 down to 5), for sending. */
  function encode(text) {
    if (typeof text !== 'string' || text.length < 3) return text;
    RUN.lastIndex = 0;
    if (!RUN.test(text)) return text;
    return outsideKept(text, (s) => s.replace(RUN, (m, ch) => '(' + ch + '*' + Math.min([...m].length, MAX) + ')'));
  }

  /** More than 5 of a letter in a row: cut down to 5 (while writing). */
  function cap(text) {
    if (typeof text !== 'string') return text;
    return outsideKept(text, (s) => s.replace(/(\p{L})\1{5,}/gu, (m, ch) => ch.repeat(MAX)));
  }

  /** Would typing ch right after `before` make 6 of it in a row? */
  function tooMany(before, ch) {
    if (typeof ch !== 'string' || [...ch].length !== 1 || !LETTER.test(ch)) return false;
    const chars = [...String(before || '')];
    if (chars.length < MAX) return false;
    for (let i = chars.length - MAX; i < chars.length; i++) if (chars[i] !== ch) return false;
    return true;
  }

  /** A run Stips would refuse (3+ of a letter), so Stips's own check is told it's fine. */
  const hasRun = (text) => typeof text === 'string' && /(\p{L})\1{2,}/u.test(text);

  /** The same text as Stips's check should see it: runs we send as "(a*5)" count as 2. */
  function forCheck(text) {
    if (!hasRun(text)) return text;
    return outsideKept(text, (s) => s.replace(/(\p{L})\1{2,}/gu, (m, ch) => ([...m].length > MAX ? m : ch + ch)));
  }

  // ---- what Stips sends ---------------------------------------------------

  // the text fields of the posts Stips sends (omniobj, by objType)
  const FIELDS = { ans: ['a'], ask: ['q', 'text_content'], penfriendsitem: ['msg'] };

  /** A form-encoded request (URL query or body): encode the letters in posts and private messages. */
  function encodeForm(qs) {
    if (typeof qs !== 'string' || qs.indexOf('=') === -1) return qs;
    const parts = qs.split('&');
    const dec = (x) => decodeURIComponent(x.replace(/\+/g, ' '));
    let name = '';
    for (const p of parts) {
      const eq = p.indexOf('=');
      if (eq !== -1 && dec(p.slice(0, eq)) === 'name') name = dec(p.slice(eq + 1));
    }
    if (name !== 'omniobj' && name !== 'messages.send') return qs;
    let changed = false;
    for (let i = 0; i < parts.length; i++) {
      const eq = parts[i].indexOf('=');
      if (eq === -1) continue;
      const key = dec(parts[i].slice(0, eq));
      if (!((name === 'omniobj' && key === 'omniobj') || (name === 'messages.send' && key === 'api_params'))) continue;
      let obj;
      try {
        obj = JSON.parse(dec(parts[i].slice(eq + 1)).replace(/~MODU_PLUS_SIGN~/g, '+'));
      } catch (e) {
        continue;
      }
      const d = name === 'omniobj' ? obj && obj.data : obj;
      const keys = name === 'omniobj' ? FIELDS[obj && obj.objType] : ['msg'];
      if (!d || !keys) continue;
      let any = false;
      for (const k of keys) {
        if (typeof d[k] !== 'string') continue;
        const enc = encode(d[k]);
        if (enc !== d[k]) {
          d[k] = enc;
          any = true;
        }
      }
      if (!any) continue;
      parts[i] = parts[i].slice(0, eq + 1) + encodeURIComponent(JSON.stringify(obj).replace(/\+/g, '~MODU_PLUS_SIGN~'));
      changed = true;
    }
    return changed ? parts.join('&') : qs;
  }

  const api = { decode, encode, cap, tooMany, hasRun, forCheck, encodeForm, MAX };
  root.StipsRepeat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
