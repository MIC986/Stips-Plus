/*
 * Stips++ — saved questions and answers: how they are kept.
 *
 * Saving is only on this device (localStorage "stipsPlusSaved"); nothing is
 * sent anywhere. Each saved one keeps the site's own object for it, as the
 * site sent it, so the "שמרתי" list (lists.js) can hand it to Stips's list
 * and Stips draws it like every other question or answer.
 *
 *   { v: 1,
 *     ask: [ { id, at, raw } ],                 newest first
 *     ans: [ { id, at, askid, q, raw } ] }       q = the question's title
 *
 * No DOM here, so it can be tested in Node.
 */
(function (root) {
  'use strict';

  const KEY = 'stipsPlusSaved';
  const MAX = 500; // of each kind
  const KINDS = ['ask', 'ans'];

  function empty() {
    return { v: 1, ask: [], ans: [] };
  }

  /** Any stored value -> a clean store (bad entries are dropped). */
  function normalize(s) {
    const out = empty();
    if (!s || typeof s !== 'object') return out;
    for (const k of KINDS) {
      const seen = new Set();
      for (const e of Array.isArray(s[k]) ? s[k] : []) {
        if (!e || typeof e !== 'object') continue;
        const id = Number(e.id);
        if (!id || seen.has(id) || !e.raw || typeof e.raw !== 'object' || !e.raw.data) continue;
        seen.add(id);
        const x = { id, at: Number(e.at) || 0, raw: e.raw };
        if (k === 'ans') {
          x.askid = Number(e.askid || (e.raw.data && e.raw.data.askid)) || 0;
          x.q = typeof e.q === 'string' ? e.q.slice(0, 300) : '';
          if (!x.askid) continue;
        }
        out[k].push(x);
      }
      out[k].sort((a, b) => b.at - a.at);
      out[k] = out[k].slice(0, MAX);
    }
    return out;
  }

  /** The site's object, as plain data (no class instances, no functions). */
  function plain(raw) {
    try {
      const o = JSON.parse(JSON.stringify(raw));
      return o && typeof o === 'object' && o.data ? o : null;
    } catch (e) {
      return null;
    }
  }

  const has = (s, kind, id) => !!(s[kind] || []).find((e) => e.id === Number(id));

  /** Adds (or moves to the top). extra: { askid, q } for an answer. */
  function add(s, kind, raw, extra, now) {
    if (!KINDS.includes(kind)) return s;
    const r = plain(raw);
    const id = Number(r && r.data && r.data.id);
    if (!id) return s;
    const e = { id, at: now || Date.now(), raw: r };
    if (kind === 'ans') {
      e.askid = Number((extra && extra.askid) || r.data.askid) || 0;
      e.q = String((extra && extra.q) || '').replace(/\s+/g, ' ').trim().slice(0, 300);
      if (!e.askid) return s;
    }
    s[kind] = [e].concat((s[kind] || []).filter((x) => x.id !== id)).slice(0, MAX);
    return s;
  }

  function remove(s, kind, id) {
    if (KINDS.includes(kind)) s[kind] = (s[kind] || []).filter((x) => x.id !== Number(id));
    return s;
  }

  function load(storage) {
    try {
      return normalize(JSON.parse((storage || root.localStorage).getItem(KEY) || 'null'));
    } catch (e) {
      return empty();
    }
  }

  function save(s, storage) {
    try {
      (storage || root.localStorage).setItem(KEY, JSON.stringify(s));
      return true;
    } catch (e) {
      // full: drop the oldest half of the bigger kind once, and try again
      try {
        const k = s.ask.length > s.ans.length ? 'ask' : 'ans';
        s[k] = s[k].slice(0, Math.ceil(s[k].length / 2));
        (storage || root.localStorage).setItem(KEY, JSON.stringify(s));
        return true;
      } catch (e2) {
        return false;
      }
    }
  }

  const api = { KEY, MAX, empty, normalize, has, add, remove, load, save };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StipsSavedFormat = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
