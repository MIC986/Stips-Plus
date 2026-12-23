/*
 * Stips++ — saved settings ("configurations") inside the profile description.
 *
 * A user can save the settings of a device to their Stips account, and later
 * restore them on any device. Stips has no place for it, so, like the profile
 * look (profile-format.js), the saved settings ride in the user's own profile
 * description as invisible characters, in a second block right after the look:
 *
 *   [look block]  U+FEFF  symbols…  U+FEFF  [the visible description]
 *
 * The look block is untouched: older Stips++ versions read it as always and see
 * this block as part of the description, which they keep exactly as it is.
 * With no saved configurations there is no block at all (zero characters).
 *
 * Every character counts, so the block is a bit stream written as one big
 * number in base 30 (30 invisible characters, about 4.9 bits each). If the
 * server ever changed those characters, Stips++ falls back to the four that the
 * look block has always used (base 4): that block starts with two U+FEFF.
 *
 * The bit stream:
 *   version (EG)  count (EG)  configurations…  crc8
 * A configuration:
 *   id gap (EG)        ids only grow; the gap from the previous one, minus 1
 *   platform (EG)      a common platform is one number (PLATFORMS), else an
 *                      escape, then kind (2 bits), phone (1), browser (3)
 *   day                days since 2026-12-01 (EG); later ones: the signed
 *                      difference from the previous configuration (SEG)
 *   name               1 bit: a name the user gave it (else it is made from the
 *                      platform), then the name in a 5-bit code (two tables:
 *                      Hebrew first or Latin first, whichever is shorter)
 *   values             only settings that differ from the default, by their
 *                      number (SETTINGS). Either a copy of an earlier
 *                      configuration with differences (delta), or a list of
 *                      numbers (gaps, EG), or a bitmap: whichever is shortest.
 * EG = Exp-Golomb (0 -> "1", 1 -> "010", 2 -> "011", 3 -> "00100", …).
 *
 * A setting's number says how many bits its value takes, so a Stips++ that
 * doesn't know a newer setting still reads past it and keeps it:
 *   0–63 on/off: being listed means "not the default" (no value bits)
 *   64–79 a choice of up to 4 (2 bits)   80–87 up to 32 (5 bits)
 *   88–95 8 bits   96 and up 16 bits
 * Numbers are never reused or renumbered. The default each number is compared
 * with is fixed here forever (FORMAT_DEFAULTS), even if the add-on's own
 * default changes one day.
 *
 * Nothing secret is ever kept: only the add-on's switches and choices.
 * No DOM, no requests: shared by the page hook, the settings screen and tests.
 */
(function (root) {
  'use strict';
  if (root.StipsSyncFormat) return;

  const VERSION = 0;
  const EPOCH = Date.UTC(2026, 11, 1);
  const DAY = 864e5;
  const NAME_MAX = 24;

  // ------------------------------------------------------------ settings ---

  // [number, settings.js key, default (fixed forever), choices (for 64+), app only]
  // themeButton's default depends on the device: true on a computer, false on a phone.
  const THEMES = ['default', 'cream', 'frost', 'lavender', 'midnight', 'amoled', 'slate', 'tomorrow', 'forest', 'solarized', 'dracula'];
  const SETTINGS = [
    [0, 'themeButton', 'device'],
    [1, 'logoMark', true],
    [2, 'times', false],
    [3, 'limit', true],
    [4, 'votesSplit', false],
    [5, 'votesShare', false],
    [6, 'threads', true],
    [7, 'polls', true],
    [8, 'newMarks', true],
    [9, 'savedItems', true],
    [10, 'noAnswersTab', true],
    [11, 'pinnedMark', true],
    [12, 'chatReply', true],
    [13, 'swipeReply', true, null, true],
    [14, 'doubleTapPin', true, null, true],
    [15, 'liveQuestions', true],
    [16, 'liveAnswers', true],
    [17, 'livePen', true],
    [18, 'liveNotifications', true],
    [19, 'liveSeenRead', false],
    [20, 'liveCounts', true],
    [21, 'updateCheck', true],
    [22, 'whatsNewPopup', true],
    [23, 'gifs', true],
    [24, 'stickers', true],
    [25, 'gifButton', true],
    [26, 'richBox', true],
    [27, 'media', true],
    [28, 'mediaVideos', true],
    [29, 'mentions', true],
    [30, 'looks', true],
    [31, 'looksInPosts', true],
    [32, 'profileThemes', true],
    [33, 'exportButton', true],
    [34, 'thanksTools', true],
    [35, 'ratings', true],
    [36, 'questionLooks', true],
    [37, 'questionThemes', true],
    [38, 'questionStep', true],
    [39, 'profileCards', true],
    [40, 'profileEntrance', true],
    [64, 'swipeSide', 'right', ['right', 'left'], true],
    [65, 'liveMode', 'auto', ['auto', 'button']],
    [66, 'liveEvery', 'normal', ['fast', 'normal', 'saver']],
    [67, 'autoplay', 'auto', ['auto', 'on', 'off']],
    [80, 'theme', 'default', THEMES],
  ].map(([id, key, def, choices, app]) => ({ id, key, def, choices: choices || null, app: !!app }));
  const BY_ID = new Map(SETTINGS.map((s) => [s.id, s]));
  const BY_KEY = new Map(SETTINGS.map((s) => [s.key, s]));

  /** Bits a setting's value takes, from its number alone (so unknown ones can be skipped). */
  function widthOf(id) {
    if (id < 64) return 0;
    if (id < 80) return 2;
    if (id < 88) return 5;
    if (id < 96) return 8;
    return 16;
  }

  /** The default a stored value is compared with (fixed by the format). */
  function formatDefault(s, phone) {
    return s.def === 'device' ? !phone : s.def;
  }

  /**
   * The values to keep for a device: { number: stored value } (true for an
   * on/off that is not the default, a choice's index otherwise). get(key) reads
   * a setting. Settings that can't be written down (an unknown theme) are left out.
   */
  function fromSettings(get, phone) {
    const out = new Map();
    for (const s of SETTINGS) {
      const v = get(s.key);
      if (v === undefined) continue;
      const d = formatDefault(s, phone);
      if (v === d) continue;
      if (!s.choices) {
        if (typeof v === 'boolean') out.set(s.id, true);
      } else {
        const i = s.choices.indexOf(v);
        if (i >= 0 && i < 1 << widthOf(s.id)) out.set(s.id, i);
      }
    }
    return out;
  }

  /**
   * What a configuration says, setting by setting, for one key:
   * the value it would set (stored or its default), or undefined if this
   * version can't tell (an unknown choice).
   */
  function valueOf(values, s, phone, localDefault) {
    if (!values.has(s.id)) return s.def === 'device' ? localDefault : formatDefault(s, phone);
    const v = values.get(s.id);
    if (!s.choices) return !formatDefault(s, phone);
    return v < s.choices.length ? s.choices[v] : undefined;
  }

  // ----------------------------------------------------------- platforms ---

  const KINDS = ['extension', 'userscript', 'app'];
  const BROWSERS = ['other', 'chrome', 'firefox', 'edge', 'safari', 'samsung', 'opera'];
  // the common ones get the shortest numbers
  const PLATFORMS = [
    { kind: 'app', phone: true, browser: 'chrome' },
    { kind: 'extension', phone: false, browser: 'chrome' },
    { kind: 'extension', phone: false, browser: 'firefox' },
    { kind: 'extension', phone: false, browser: 'edge' },
    { kind: 'userscript', phone: true, browser: 'safari' },
    { kind: 'extension', phone: true, browser: 'firefox' },
    { kind: 'userscript', phone: false, browser: 'chrome' },
  ];
  const samePlat = (a, b) => a.kind === b.kind && !!a.phone === !!b.phone && a.browser === b.browser;
  function normPlat(p) {
    p = p || {};
    return {
      kind: KINDS.includes(p.kind) ? p.kind : 'extension',
      phone: !!p.phone,
      browser: BROWSERS.includes(p.browser) ? p.browser : 'other',
    };
  }

  /** The name a configuration gets when the user gave none. */
  function platName(p) {
    p = normPlat(p);
    if (p.kind === 'app') return 'האפליקציה';
    const b = { chrome: 'Chrome', firefox: 'Firefox', edge: 'Edge', safari: 'Safari', samsung: 'Samsung Internet', opera: 'Opera', other: 'דפדפן' }[p.browser];
    return b + (p.phone ? ' בטלפון' : ' במחשב');
  }

  // ------------------------------------------------------------------ bits ---

  function Writer() {
    const bits = [];
    return {
      bits,
      put(v, n) {
        for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1);
      },
      eg(n) {
        const v = n + 1;
        const len = 32 - Math.clz32(v);
        for (let i = 1; i < len; i++) bits.push(0);
        this.put(v, len);
      },
      seg(z) {
        this.eg(z >= 0 ? 2 * z : -2 * z - 1);
      },
      cat(other) {
        for (const b of other) bits.push(b);
      },
    };
  }
  function Reader(bits) {
    let at = 0;
    const need = (n) => {
      if (at + n > bits.length) throw new Error('short');
    };
    return {
      get(n) {
        need(n);
        let v = 0;
        for (let i = 0; i < n; i++) v = (v << 1) | bits[at++];
        return v >>> 0;
      },
      eg() {
        let z = 0;
        while (true) {
          need(1);
          if (bits[at]) break;
          z++;
          at++;
          if (z > 30) throw new Error('eg');
        }
        return this.get(z + 1) - 1;
      },
      seg() {
        const u = this.eg();
        return u & 1 ? -(u + 1) / 2 : u / 2;
      },
      left: () => bits.length - at,
    };
  }
  const egLen = (n) => 2 * (32 - Math.clz32(n + 1)) - 1;

  function crc8(bits) {
    let c = 0;
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let k = 0; k < 8; k++) b = (b << 1) | (bits[i + k] || 0);
      c ^= b;
      for (let k = 0; k < 8; k++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff;
    }
    return c;
  }

  // ------------------------------------------------------------------ names ---

  // two 5-bit tables; 27–31 are the same in both: 27 space (Hebrew) / 26 space (Latin), escapes, end
  const HE0 = 0x5d0; // א … ת (27 letters, finals included) are 0–26
  const PUNCT = '-.\'"()';
  const EXTRA = '_!?,:/+&#@׳״';
  function nameSymbols(name, latin) {
    // [[code, bits], …] for one table
    const out = [];
    for (const ch of name) {
      for (let k = 0; k < ch.length; k++) {
        const c = ch.charCodeAt(k);
        const s = ch.length > 1 ? null : ch;
        const lower = s && s >= 'a' && s <= 'z';
        const upper = s && s >= 'A' && s <= 'Z';
        const he = c >= HE0 && c <= HE0 + 26;
        const digit = s && s >= '0' && s <= '9';
        if (s === ' ') out.push([latin ? 26 : 27, 5]);
        else if (he && !latin) out.push([c - HE0, 5]);
        else if (lower && latin) out.push([c - 97, 5]);
        else if (digit || (s && PUNCT.includes(s))) out.push([28, 5], [digit ? c - 48 : 10 + PUNCT.indexOf(s), 4]);
        else if (he && latin) out.push([29, 5], [c - HE0, 5]);
        else if (lower || upper || (s && EXTRA.includes(s))) out.push([latin ? 27 : 29, 5], [lower ? c - 97 : upper ? 26 + c - 65 : 52 + EXTRA.indexOf(s), 6]);
        else out.push([30, 5], [c, 16]);
      }
    }
    out.push([31, 5]);
    return out;
  }
  function writeName(w, name) {
    const he = nameSymbols(name, false);
    const la = nameSymbols(name, true);
    const cost = (l) => l.reduce((a, x) => a + x[1], 0);
    const latin = cost(la) < cost(he);
    w.put(latin ? 1 : 0, 1);
    for (const [v, n] of latin ? la : he) w.put(v, n);
  }
  function readName(r) {
    const latin = r.get(1) === 1;
    let s = '';
    for (let i = 0; i < 200; i++) {
      const c = r.get(5);
      if (c === 31) return s;
      if (c === 30) s += String.fromCharCode(r.get(16));
      else if (c === 28) {
        const d = r.get(4);
        s += d < 10 ? String(d) : PUNCT[d - 10] || '';
      } else if ((latin && c === 27) || (!latin && c === 29)) {
        const x = r.get(6);
        s += x < 26 ? String.fromCharCode(97 + x) : x < 52 ? String.fromCharCode(65 + x - 26) : EXTRA[x - 52] || '';
      } else if (latin && c === 29) s += String.fromCharCode(HE0 + r.get(5));
      else if (latin) s += c === 26 ? ' ' : String.fromCharCode(97 + c);
      else s += c === 27 ? ' ' : String.fromCharCode(HE0 + c);
    }
    throw new Error('name');
  }
  /** A name as it will be kept: trimmed, single spaces, at most NAME_MAX characters. */
  function cleanName(name) {
    const s = String(name == null ? '' : name)
      .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufe00-\ufe0f\ufeff]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return Array.from(s).slice(0, NAME_MAX).join('');
  }

  // ----------------------------------------------------------------- values ---

  const sortedIds = (m) => Array.from(m.keys()).sort((a, b) => a - b);

  function writeIdList(w, ids) {
    w.eg(ids.length);
    let prev = -1;
    for (const id of ids) {
      w.eg(id - prev - 1);
      prev = id;
    }
  }
  function readIdList(r) {
    const n = r.eg();
    if (n > 512) throw new Error('count');
    const ids = [];
    let prev = -1;
    for (let i = 0; i < n; i++) {
      prev = prev + 1 + r.eg();
      ids.push(prev);
    }
    return ids;
  }

  function absBits(values, bitmap) {
    const w = Writer();
    const ids = sortedIds(values);
    if (bitmap) {
      const L = ids.length ? ids[ids.length - 1] + 1 : 0;
      w.eg(L);
      const set = new Set(ids);
      for (let i = 0; i < L; i++) w.put(set.has(i) ? 1 : 0, 1);
    } else writeIdList(w, ids);
    for (const id of ids) if (widthOf(id)) w.put(values.get(id), widthOf(id));
    return w.bits;
  }
  function deltaBits(values, base) {
    const w = Writer();
    const ids = new Set([...values.keys(), ...base.keys()]);
    const changed = Array.from(ids)
      .filter((id) => values.has(id) !== base.has(id) || (values.has(id) && values.get(id) !== base.get(id)))
      .sort((a, b) => a - b);
    writeIdList(w, changed);
    for (const id of changed) {
      const n = widthOf(id);
      if (!n) continue;
      w.put(values.has(id) ? 1 : 0, 1);
      if (values.has(id)) w.put(values.get(id), n);
    }
    return w.bits;
  }

  function readAbs(r, bitmap) {
    let ids;
    if (bitmap) {
      const L = r.eg();
      if (L > 4096) throw new Error('bitmap');
      ids = [];
      for (let i = 0; i < L; i++) if (r.get(1)) ids.push(i);
    } else ids = readIdList(r);
    const m = new Map();
    for (const id of ids) m.set(id, widthOf(id) ? r.get(widthOf(id)) : true);
    return m;
  }
  function readDelta(r, base) {
    const m = new Map(base);
    for (const id of readIdList(r)) {
      const n = widthOf(id);
      if (!n) {
        if (m.has(id)) m.delete(id);
        else m.set(id, true);
      } else if (r.get(1)) m.set(id, r.get(n));
      else m.delete(id);
    }
    return m;
  }

  // ------------------------------------------------------ the whole store ---

  /**
   * A store: { configs: [{ id, name (null = made from the platform), plat:
   * {kind, phone, browser}, day, values: Map(number -> stored value) }] }
   */
  function toBits(store) {
    const list = store.configs.slice().sort((a, b) => a.id - b.id);
    const w = Writer();
    w.eg(VERSION);
    w.eg(list.length);
    let prevId = -1;
    let prevDay = 0;
    list.forEach((c, i) => {
      w.eg(c.id - prevId - 1);
      prevId = c.id;
      const p = normPlat(c.plat);
      const pi = PLATFORMS.findIndex((x) => samePlat(x, p));
      if (pi >= 0) w.eg(pi);
      else {
        w.eg(PLATFORMS.length);
        w.put(KINDS.indexOf(p.kind), 2);
        w.put(p.phone ? 1 : 0, 1);
        w.put(BROWSERS.indexOf(p.browser), 3);
      }
      const day = Math.max(0, Math.floor(c.day) || 0);
      if (i === 0) w.eg(day);
      else w.seg(day - prevDay);
      prevDay = day;
      const name = c.name == null ? '' : cleanName(c.name);
      if (name && name !== platName(p)) {
        w.put(1, 1);
        writeName(w, name);
      } else w.put(0, 1);
      // the values: the shortest of a delta from an earlier one, a list or a bitmap
      let best = null;
      const offer = (head, body) => {
        if (!best || head.length + body.length < best.length) best = head.concat(body);
      };
      offer([0, 0], absBits(c.values, false));
      offer([0, 1], absBits(c.values, true));
      for (let j = 0; j < i; j++) {
        const h = Writer();
        h.put(1, 1);
        h.eg(i - j - 1);
        offer(h.bits, deltaBits(c.values, list[j].values));
      }
      w.cat(best);
    });
    const c = crc8(w.bits);
    w.put(c, 8);
    return w.bits;
  }

  function fromBits(bits) {
    if (bits.length < 9) throw new Error('short');
    const body = bits.slice(0, -8);
    const r0 = Reader(bits.slice(-8));
    if (crc8(body) !== r0.get(8)) throw new Error('crc');
    const r = Reader(body);
    const version = r.eg();
    if (version > VERSION) return { version };
    const n = r.eg();
    if (n > 256) throw new Error('count');
    const configs = [];
    let prevId = -1;
    let prevDay = 0;
    for (let i = 0; i < n; i++) {
      const id = prevId + 1 + r.eg();
      prevId = id;
      const pi = r.eg();
      let plat;
      if (pi < PLATFORMS.length) plat = Object.assign({}, PLATFORMS[pi]);
      else if (pi === PLATFORMS.length) plat = normPlat({ kind: KINDS[r.get(2)], phone: !!r.get(1), browser: BROWSERS[r.get(3)] });
      else throw new Error('platform');
      const day = i === 0 ? r.eg() : prevDay + r.seg();
      if (day < 0) throw new Error('day');
      prevDay = day;
      const name = r.get(1) ? readName(r) : null;
      let values;
      if (r.get(1)) {
        const back = r.eg();
        if (back >= i) throw new Error('ref');
        values = readDelta(r, configs[i - back - 1].values);
      } else values = readAbs(r, r.get(1) === 1);
      configs.push({ id, name, plat, day, values });
    }
    if (r.left() > 0) throw new Error('trailing');
    return { version, store: { configs } };
  }

  // -------------------------------------------------------------- symbols ---

  const A30 = '\u200b\u200c\u200d\u2060\u2061\u2062\u2063\u2064\u206a\u206b\u206c\u206d\u206e\u206f\ufe00\ufe01\ufe02\ufe03\ufe04\ufe05\ufe06\ufe07\ufe08\ufe09\ufe0a\ufe0b\ufe0c\ufe0d\ufe0e\ufe0f';
  const A4 = A30.slice(0, 4);
  const EDGE = '\ufeff';
  const FULL30 = /^\ufeff([\u200b-\u200d\u2060-\u2064\u206a-\u206f\ufe00-\ufe0f]+)\ufeff/;
  const FULL4 = /^\ufeff\ufeff([\u200b-\u200d\u2060]+)\ufeff/;
  const CUT = /^\ufeff\ufeff?[\u200b-\u200d\u2060-\u2064\u206a-\u206f\ufe00-\ufe0f]+/;

  function bitsToSymbols(bits, alphabet) {
    const R = BigInt(alphabet.length);
    let n = 1n;
    for (const b of bits) n = (n << 1n) | BigInt(b);
    let s = '';
    while (n > 0n) {
      s = alphabet[Number(n % R)] + s;
      n /= R;
    }
    return s;
  }
  function symbolsToBits(str, alphabet) {
    const R = BigInt(alphabet.length);
    let n = 0n;
    for (const ch of str) {
      const d = alphabet.indexOf(ch);
      if (d < 0) throw new Error('symbol');
      n = n * R + BigInt(d);
    }
    if (n < 1n) throw new Error('empty');
    const bits = [];
    while (n > 1n) {
      bits.push(Number(n & 1n));
      n >>= 1n;
    }
    return bits.reverse();
  }

  /**
   * The block for a store ('' when there are no configurations).
   * opts.base4: the fallback characters.
   */
  function encode(store, opts) {
    if (!store || !store.configs || !store.configs.length) return '';
    const bits = toBits(store);
    return opts && opts.base4 ? EDGE + EDGE + bitsToSymbols(bits, A4) + EDGE : EDGE + bitsToSymbols(bits, A30) + EDGE;
  }

  /**
   * Read the block at the start of `text` (the description after the look block).
   * -> { status: 'none' | 'ok' | 'unsupported' | 'corrupt', store, block, rest, base4 }
   * 'unsupported': a newer Stips++ wrote it (keep it, don't change it).
   */
  function parse(text) {
    const raw = typeof text === 'string' ? text : '';
    const m4 = FULL4.exec(raw);
    const m = m4 || FULL30.exec(raw);
    if (!m) {
      const cut = CUT.exec(raw);
      if (cut) return { status: 'corrupt', store: null, block: cut[0], rest: raw.slice(cut[0].length), base4: false };
      return { status: 'none', store: { configs: [] }, block: '', rest: raw, base4: false };
    }
    const block = m[0];
    const rest = raw.slice(block.length);
    try {
      const got = fromBits(symbolsToBits(m[1], m4 ? A4 : A30));
      if (!got.store) return { status: 'unsupported', store: null, block, rest, base4: !!m4 };
      return { status: 'ok', store: got.store, block, rest, base4: !!m4 };
    } catch (e) {
      return { status: 'corrupt', store: null, block, rest, base4: !!m4 };
    }
  }

  // ------------------------------------------------------------ for JSON ---

  /** A store as plain JSON (for messages between the page and the add-on). */
  function toJson(store) {
    return {
      configs: (store ? store.configs : []).map((c) => ({ id: c.id, name: c.name, plat: normPlat(c.plat), day: c.day, values: sortedIds(c.values).map((id) => [id, c.values.get(id)]) })),
    };
  }
  function fromJson(j) {
    return {
      configs: ((j && j.configs) || []).map((c) => ({
        id: Number(c.id) || 0,
        name: c.name == null || c.name === '' ? null : cleanName(c.name),
        plat: normPlat(c.plat),
        day: Number(c.day) || 0,
        values: new Map((c.values || []).filter((e) => Array.isArray(e) && Number.isInteger(e[0]) && e[0] >= 0).map(([id, v]) => [id, widthOf(id) ? Math.max(0, Math.min((1 << widthOf(id)) - 1, Number(v) || 0)) : true])),
      })),
    };
  }

  const today = (now) => Math.max(0, Math.floor(((now == null ? Date.now() : now) - EPOCH) / DAY));
  const dayToTime = (d) => EPOCH + d * DAY;

  const api = {
    VERSION, SETTINGS, THEMES, BY_ID, BY_KEY, PLATFORMS, KINDS, BROWSERS, NAME_MAX,
    widthOf, formatDefault, fromSettings, valueOf, normPlat, samePlat, platName, cleanName,
    encode, parse, toJson, fromJson, today, dayToTime,
    // for tests
    _bits: { toBits, fromBits, bitsToSymbols, symbolsToBits, A30, A4 },
  };
  root.StipsSyncFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
