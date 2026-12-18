/*
 * Stips++ — GIF search, from KLIPY (klipy.com).
 *
 * The search runs in the user's own browser, straight to KLIPY's API: the
 * words typed and a random number made for this install (KLIPY's
 * "customer_id", so it can count users; nothing about the user). Nothing goes
 * through Stips++, and nothing is kept: KLIPY's pictures are shown from
 * KLIPY's own addresses, in the order KLIPY gives them.
 *
 * The key is KLIPY's "app key" for Stips++: made to be in the app, shared by
 * everyone who uses it.
 *
 * Also here, the "same picture" test that finds a GIF that came without its
 * link (Windows's Win + ., Samsung Keyboard): a tiny fingerprint of the
 * picture (64 bits, a "difference hash"), computed on the device, compared with
 * the search results' fingerprints.
 */
(function (root) {
  'use strict';

  const KEY = 'xT9hI8OtaKfA5xZM09xiPL5gB2QzGUA2RcDjTUPoyzn0p60fdFS3OSnVxWf2rXnr';
  // the real API; the tests' stand-in Stips (on a port, never the real site) answers for it when asked to
  const BASE = (() => {
    try {
      if (location.port && /^(www\.)?stips\.co\.il$/.test(location.hostname) && localStorage.getItem('stipsPlusKlipyTest')) return location.origin + '/klipy/';
    } catch (e) {
      /* the real one */
    }
    return 'https://api.klipy.com/api/v1/';
  })();
  const USER_KEY = 'stipsPlusGifUser';
  const PER_PAGE = 24;

  // ------------------------------------------------------------- reading ---

  const isUrl = (u) => typeof u === 'string' && /^https:\/\/static\d?\.klipy\.com\/[^\s"'<>]+$/.test(u);

  /** One size of a result: { url, width, height, size } of its WebP (or GIF), or null. */
  function sizeOf(file, name) {
    const f = file && file[name];
    if (!f) return null;
    for (const kind of ['webp', 'gif']) {
      const v = f[kind];
      if (v && isUrl(v.url) && v.width > 0 && v.height > 0) return { url: v.url, width: Number(v.width), height: Number(v.height), size: Number(v.size) || 0, kind };
    }
    return null;
  }

  /**
   * The picture to post: the biggest WebP that is still a sensible size in a
   * post (KLIPY's sizes don't always grow from "sm" to "hd"), else the smallest.
   */
  function postSize(file) {
    const all = ['hd', 'md', 'sm', 'xs'].map((n) => sizeOf(file, n)).filter(Boolean);
    if (!all.length) return null;
    const fit = all.filter((s) => s.width <= 520 && s.height <= 520);
    const pool = fit.length ? fit : all;
    return pool.reduce((a, b) => (fit.length ? (b.width > a.width ? b : a) : b.width < a.width ? b : a));
  }

  /** A still (the first frame, JPEG) for the "same picture" test: the smallest there is. */
  function stillOf(file) {
    for (const n of ['xs', 'sm', 'md']) {
      const j = file && file[n] && file[n].jpg;
      if (j && isUrl(j.url)) return j.url;
    }
    return '';
  }

  /** The small picture for the grid: "sm" (about 200px), else whatever there is. */
  function thumbSize(file) {
    return sizeOf(file, 'sm') || sizeOf(file, 'xs') || sizeOf(file, 'md') || sizeOf(file, 'hd');
  }

  const clean = (s, max) => {
    const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    return t.length > max ? t.slice(0, max - 1).trim() + '…' : t;
  };

  /**
   * KLIPY's answer -> { items: [{ id, slug, title, src, w, h, thumb, tw, th, still }], page, more }.
   * Anything that isn't a GIF with good addresses is left out (ads: Stips++'s
   * key has them turned off).
   */
  function parse(json) {
    const d = json && json.result !== false && json.data;
    const list = d && Array.isArray(d.data) ? d.data : [];
    const items = [];
    const seen = new Set();
    for (const x of list) {
      if (!x || (x.type && x.type !== 'gif')) continue;
      const big = postSize(x.file);
      const small = thumbSize(x.file);
      const slug = typeof x.slug === 'string' && /^[A-Za-z0-9_-]{1,120}$/.test(x.slug) ? x.slug : '';
      if (!big || !small || seen.has(big.url)) continue;
      seen.add(big.url);
      items.push({
        id: String(x.id || slug || big.url),
        slug,
        title: clean(x.title, 60),
        src: big.url,
        w: big.width,
        h: big.height,
        thumb: small.url,
        tw: small.width,
        th: small.height,
        still: stillOf(x.file),
      });
    }
    return { items, page: Number(d && d.current_page) || 1, more: !!(d && d.has_next) };
  }

  // ------------------------------------------------- the same picture ---

  /** 9×8 grey levels (row by row) -> its 64-bit difference hash, as 16 hex digits. */
  function dhash(gray) {
    let hex = '';
    let nib = 0;
    let bits = 0;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        nib = (nib << 1) | (gray[y * 9 + x] > gray[y * 9 + x + 1] ? 1 : 0);
        if (++bits === 4) {
          hex += nib.toString(16);
          nib = 0;
          bits = 0;
        }
      }
    }
    return hex;
  }

  /** How many of the 64 bits differ (0: the same picture). */
  function distance(a, b) {
    if (!a || !b || a.length !== 16 || b.length !== 16) return 64;
    let n = 0;
    for (let i = 0; i < 16; i++) {
      let v = parseInt(a[i], 16) ^ parseInt(b[i], 16);
      while (v) {
        n += v & 1;
        v >>= 1;
      }
    }
    return n;
  }

  /** Close enough to be the same GIF (a smaller copy, another format). */
  const SAME = 10;

  /** The closest of [{ key, hash }] to `hash`, if close enough: its key, or ''. */
  function closest(hash, list) {
    let best = '';
    let bestD = SAME + 1;
    for (const x of list || []) {
      const d = distance(hash, x.hash);
      if (d < bestD) {
        bestD = d;
        best = x.key;
      }
    }
    return best;
  }

  /** The fingerprint of a picture (an <img>, <canvas> or ImageBitmap that can be read). */
  function hashOf(source) {
    const c = document.createElement('canvas');
    c.width = 9;
    c.height = 8;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(source, 0, 0, 9, 8);
    const px = g.getImageData(0, 0, 9, 8).data;
    const gray = [];
    for (let i = 0; i < 72; i++) gray.push(px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114);
    return dhash(gray);
  }

  /** The fingerprint of a picture at an address (KLIPY's allow reading; a data: or blob: address too). */
  function hashUrl(url) {
    return new Promise((ok) => {
      const img = new Image();
      if (!/^(data|blob):/.test(url)) img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        try {
          ok(hashOf(img));
        } catch (e) {
          ok('');
        }
      };
      img.onerror = () => ok('');
      img.src = url;
    });
  }

  // ------------------------------------------------------------- the API ---

  function user() {
    try {
      let id = localStorage.getItem(USER_KEY);
      if (!/^[a-z0-9]{16,40}$/.test(id || '')) {
        const b = new Uint8Array(12);
        crypto.getRandomValues(b);
        id = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
        localStorage.setItem(USER_KEY, id);
      }
      return id;
    } catch (e) {
      return 'stipsplus';
    }
  }

  /** Hebrew pages: Hebrew first in KLIPY's results. */
  const locale = () => 'il';

  const answers = new Map(); // address -> promise (the same page asked twice while it loads)
  let blockedUntil = 0;

  /** Error codes: 'limit' (too many searches this hour), 'offline', 'failed'. */
  function get(url) {
    if (Date.now() < blockedUntil) return Promise.reject(Object.assign(new Error('limit'), { code: 'limit' }));
    if (answers.has(url)) return answers.get(url);
    const p = fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(
        (r) => {
          if (r.status === 429) {
            blockedUntil = Date.now() + 60e3;
            throw Object.assign(new Error('limit'), { code: 'limit' });
          }
          if (!r.ok) throw Object.assign(new Error('failed ' + r.status), { code: 'failed' });
          return r.json();
        },
        () => {
          throw Object.assign(new Error('offline'), { code: navigator.onLine === false ? 'offline' : 'failed' });
        }
      )
      .then(parse);
    answers.set(url, p);
    p.catch(() => answers.delete(url));
    // a few minutes at most: what's trending changes
    setTimeout(() => answers.delete(url), 5 * 60e3);
    return p;
  }

  function query(params) {
    const sp = new URLSearchParams(Object.assign({ per_page: String(PER_PAGE), customer_id: user(), locale: locale(), content_filter: 'medium' }, params));
    return sp.toString();
  }

  /** Results for words, page by page (from 1). */
  function search(q, page) {
    return get(BASE + KEY + '/gifs/search?' + query({ q: String(q).slice(0, 80), page: String(page || 1) }));
  }

  /** What's popular now. */
  function trending(page) {
    return get(BASE + KEY + '/gifs/trending?' + query({ page: String(page || 1) }));
  }

  /** Tells KLIPY a GIF was used (it ranks results by it). Nothing comes back. */
  function shared(item, q) {
    if (!item || !item.slug) return;
    try {
      fetch(BASE + KEY + '/gifs/share/' + encodeURIComponent(item.slug), {
        method: 'POST',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer_id: user(), q: String(q || '').slice(0, 80) }),
      }).catch(() => {});
    } catch (e) {
      /* never mind */
    }
  }

  const api = { KEY, on: !!KEY, PER_PAGE, parse, postSize, thumbSize, dhash, distance, closest, SAME, hashOf, hashUrl, search, trending, shared, user };
  root.StipsKlipy = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
