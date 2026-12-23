/*
 * Stips++ — a question's answers, for polls and ratings (poll.js, rating.js).
 *
 * Most come from what Stips itself loaded (page-hook.js keeps them for this
 * tab, and follows edits and deletions). When the question has more answers
 * than were loaded, the missing pages are asked for, slowly, and never while
 * Stips is limiting requests (net.js). Until every answer is here, state()
 * says so: a part of the answers is not a result.
 */
(function () {
  'use strict';
  if (globalThis.StipsAnswers) return;
  const NET = globalThis.StipsNet || { fetch: (u, o) => fetch(u, o), pausedFor: () => 0 };
  const VOTES_KEY = 'stipsPlusVoteData'; // page-hook.js
  const COUNTS_KEY = 'stipsPlusAnswerCounts'; // page-hook.js
  const INBOX_KEY = 'stipsPlusMentionInbox'; // who you are (page-hook.js)
  const FRESH = 120e3; // pages we asked for ourselves are good for this long
  const PAGES = 60;

  const extra = new Map(); // ask -> Map(id -> answer): pages we asked for
  const runs = new Map(); // ask -> { at, done, failed, busy }
  const listeners = [];
  const changed = (ask) => listeners.forEach((fn) => fn(ask));

  function myId() {
    try {
      const b = JSON.parse(localStorage.getItem(INBOX_KEY) || 'null');
      return b && b.me && b.me.id ? Number(b.me.id) : 0;
    } catch (e) {
      return 0;
    }
  }

  function storedPages(ask) {
    try {
      const all = JSON.parse(sessionStorage.getItem(VOTES_KEY) || '{}') || {};
      return (all[ask] && all[ask].pages) || {};
    } catch (e) {
      return {};
    }
  }

  /** The question's answers known now: { id, text, userid, anon }. */
  function list(ask) {
    const byId = new Map();
    const pages = storedPages(ask);
    for (const k of Object.keys(pages)) {
      for (const e of pages[k] || []) {
        if (!e || e.id == null) continue;
        byId.set(String(e.id), { id: e.id, text: e.head != null ? e.head : e.text || '', userid: e.uid || 0, anon: !!e.anon });
      }
    }
    const more = extra.get(ask);
    if (more) for (const [id, a] of more) if (!byId.has(id)) byId.set(id, a);
    return Array.from(byId.values());
  }

  /** How many answers Stips says the question has (null: it didn't say). The "12 תשובות" on the page only counts the loaded ones. */
  function countOf(ask) {
    try {
      const n = (JSON.parse(sessionStorage.getItem(COUNTS_KEY) || '{}') || {})['q' + ask];
      return Number.isFinite(n) ? n : null;
    } catch (e) {
      return null;
    }
  }

  /** { known, total, complete, busy, failed }: are all the answers here? */
  function state(ask) {
    const known = list(ask).length;
    const total = countOf(ask);
    const r = runs.get(ask) || {};
    // a finished run read to the end, so it holds whatever the count says (a removed answer can still be counted in it)
    const complete = !!r.done || (total != null && !!storedPages(ask)['1'] && known >= total);
    return { known, total: Math.max(total || 0, known), complete, busy: !!r.busy, failed: !!r.failed };
  }

  function getJson(url) {
    return NET.fetch(url, { credentials: 'include' })
      .then((r) => {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.text();
      })
      .then((t) => {
        const E = globalThis.StipsEmoji;
        const R = globalThis.StipsRepeat;
        const d = E && E.decode ? E.decode(t) : t;
        return JSON.parse(R ? R.decode(d) : d);
      });
  }

  /**
   * The answers Stips didn't load, a page at a time. `again`: now, even if
   * just tried.
   */
  async function collect(ask, opts = {}) {
    if (!ask) return;
    const old = runs.get(ask);
    if (old && (old.busy || (!opts.again && Date.now() - old.at < FRESH))) return old.wait;
    if (!(old && old.done) && state(ask).complete) return;
    const run = { at: Date.now(), done: false, failed: false, busy: true };
    // pages read before stay in use while they are read again
    if (old && old.done) run.done = true;
    runs.set(ask, run);
    run.wait = (async () => {
      const more = new Map();
      if (!(old && old.done)) extra.set(ask, more);
      const pages = Object.keys(storedPages(ask)).map(Number).filter((n) => n > 0);
      let page = (pages.length ? Math.max(...pages) : 0) + 1;
      let ended = false;
      try {
        for (let n = 0; n < PAGES && !ended; n++, page++) {
          if (NET.pausedFor()) throw new Error('paused');
          const params = encodeURIComponent(JSON.stringify({ askid: Number(ask), method: 'ans.for_item', page }));
          const j = await getJson('/api?name=objectlist&api_params=' + params);
          if (!j || !Array.isArray(j.data) || (j.status && j.status !== 'ok')) throw new Error('no answers');
          let added = 0;
          for (const x of j.data) {
            const d = x && x.data;
            if (!d || (x.objType && x.objType !== 'ans') || more.has(String(d.id))) continue;
            const p = (x.extra && x.extra.item_profile) || {};
            more.set(String(d.id), { id: d.id, text: String(d.a || ''), userid: !d.anonflg && !p.anonflg && p.userid ? Number(p.userid) : 0, anon: !!d.anonflg });
            added++;
          }
          if (runs.get(ask) !== run) return; // Stips loaded the answers again: this is old
          const total = countOf(ask) || 0;
          ended = !added || (total > 0 && !(old && old.done) && list(ask).length >= total);
          changed(ask);
          if (!ended) await new Promise((r) => setTimeout(r, 450));
        }
        run.done = ended;
        run.failed = !ended;
        if (ended) extra.set(ask, more);
      } catch (e) {
        run.failed = !run.done;
      }
      if (runs.get(ask) !== run) return;
      run.busy = false;
      changed(ask);
    })();
    changed(ask);
    return run.wait;
  }

  // page-hook.js: answers came in, one was edited, or one was deleted
  window.addEventListener('stx:votes', (e) => {
    let d = {};
    try {
      d = typeof e.detail === 'string' ? JSON.parse(e.detail) : e.detail || {};
    } catch (err) {
      d = {};
    }
    if (d.ask && d.restart) {
      runs.delete(String(d.ask));
      extra.delete(String(d.ask));
    }
    const more = d.ask && extra.get(String(d.ask));
    if (more) {
      for (const id of d.gone || []) more.delete(String(id));
      if (d.edited && more.has(String(d.edited.id))) more.get(String(d.edited.id)).text = d.edited.text;
    }
    changed(d.ask ? String(d.ask) : '');
  });

  globalThis.StipsAnswers = { myId, list, state, collect, onChange: (fn) => listeners.push(fn) };
})();
