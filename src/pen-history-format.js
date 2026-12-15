/*
 * Stips++ — your pen-friend posts ("מסרים" in חברים לעט), kept (no DOM, tested).
 *
 * Stips shows the board only for a few hours and has no "my posts" page. So
 * each post of yours is kept as it passes by: when you post it, and whenever
 * the board is loaded (Stips marks your own with permissions.itemOwner). Per
 * account, in localStorage (page-hook.js and pen-history.js share it).
 *
 *   { items: { id: { id, msg, time, addtime, jumps, active, first, last, gone } } }
 *
 * time: when it was posted (Israel's time, as Stips sends it); addtime: the
 * last time it was bumped to the top; jumps: how many times it was bumped;
 * first/last: when we first/last saw it on the board (ms); gone: it was
 * looked for on the board and wasn't there anymore.
 */
(function (root) {
  'use strict';

  const KEY = 'stipsPlusPenHistory';
  const MAX = 500;

  const keyOf = (me) => KEY + ':' + Number(me);

  /** Is this board item one of mine? */
  function mine(raw, me) {
    if (!raw || raw.objType !== 'penfriendsitem' || !raw.data || !raw.data.id) return false;
    const perm = raw.meta && raw.meta.permissions;
    if (perm && perm.itemOwner === true) return true;
    const p = raw.extra && raw.extra.item_profile;
    return !!(me && p && Number(p.userid) === Number(me));
  }

  function empty() {
    return { items: {} };
  }

  function normalize(st) {
    return st && typeof st === 'object' && st.items && typeof st.items === 'object' ? st : empty();
  }

  /** Add / refresh my posts from a list of board items. Returns how many changed. */
  function merge(st, raws, me, now) {
    st = normalize(st);
    let changed = 0;
    for (const raw of raws || []) {
      if (!mine(raw, me)) continue;
      const d = raw.data;
      const id = String(d.id);
      const old = st.items[id] || {};
      const next = {
        id: Number(d.id),
        msg: typeof d.msg === 'string' ? d.msg : old.msg || '',
        time: d.time || old.time || '',
        addtime: d.addtime || old.addtime || d.time || '',
        jumps: Number(d.jumpcount) >= 0 ? Number(d.jumpcount) : old.jumps || 0,
        active: d.active !== false && !(raw.meta && raw.meta.active === false),
        first: old.first || now,
        last: now,
        gone: false,
      };
      if (JSON.stringify(next) !== JSON.stringify(old)) changed++;
      st.items[id] = next;
    }
    trim(st);
    return changed;
  }

  /** A post I just sent (its text, and the id Stips gave it). */
  function posted(st, id, msg, time, now) {
    st = normalize(st);
    if (!id) return false;
    const old = st.items[String(id)] || {};
    st.items[String(id)] = Object.assign({ jumps: 0, active: true, first: now }, old, {
      id: Number(id),
      msg: old.msg || String(msg || ''),
      time: old.time || time || '',
      addtime: old.addtime || time || '',
      last: now,
      gone: false,
    });
    trim(st);
    return true;
  }

  /**
   * After looking through the whole board: mine that weren't on it are off the
   * board now (only ones older than the oldest post on it, so a post on a page
   * we didn't get to isn't marked).
   */
  function boardSeen(st, ids, oldestTime) {
    st = normalize(st);
    const on = new Set((ids || []).map(String));
    for (const it of Object.values(st.items)) {
      if (on.has(String(it.id))) continue;
      if (oldestTime && it.addtime && it.addtime > oldestTime) continue;
      it.gone = true;
    }
  }

  function trim(st) {
    const ids = Object.keys(st.items);
    if (ids.length <= MAX) return;
    ids.sort((a, b) => Number(a) - Number(b));
    for (const id of ids.slice(0, ids.length - MAX)) delete st.items[id];
  }

  /** Newest first. */
  function list(st) {
    return Object.values(normalize(st).items).sort((a, b) => b.id - a.id);
  }

  /** Where a post stands: 'deleted' | 'board' | 'off' | 'unknown'. */
  function status(it) {
    if (!it) return 'unknown';
    if (it.active === false) return 'deleted';
    if (it.gone) return 'off';
    return 'board';
  }

  const api = { KEY, keyOf, mine, empty, normalize, merge, posted, boardSeen, list, status };
  root.StipsPenHistory = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
