/*
 * Stips++ — your own votes on answers, kept right (page world).
 *
 * Stips keeps your vote in two places: in the answer itself, and once more in
 * the arrows, copied when the answer is drawn. It never puts them together
 * again, so once an answer's numbers are refreshed while you're on the page
 * (live.js), the arrows can say one thing and the number another, and the next
 * tap moves the number from the wrong place. Three things here:
 *
 *   1. one vote, in one place: the arrows read and write the answer's own vote;
 *   2. a list of answers that was on its way before your vote arrived is older
 *      than your vote: that answer keeps the numbers you see (fix());
 *   3. votes on one answer reach Stips in the order you tapped: each waits for
 *      the one before it (send()). Sent together, they could arrive mixed up.
 *
 * Each answer on the page also says which answer it is (data-stx-item), so
 * votes.js knows exactly whose numbers to show.
 */
(function (root) {
  'use strict';
  if (root.StipsVoteLedger) return;

  const num = (v) => (Number(v) === 1 ? 1 : Number(v) === -1 ? -1 : 0);
  const key = (x) => x.count + '|' + x.score;
  const TRUST = 90e3; // how long after a vote an answer that doesn't know it yet is taken as old
  const STUCK = 60e3; // a vote with no reply at all is given up after this

  const book = new Map(); // answer id -> { count, score, vote, seen: Set, out, sent, done }
  const listeners = new Set();
  const now = () => performance.now();

  /** Your vote, as you made it: from `was` { count, score, vote } to `is`. */
  function voted(id, was, is) {
    const h = book.get(Number(id)) || { seen: new Set(), out: 0, sent: 0, done: 0 };
    h.seen.add(key(was));
    Object.assign(h, { count: is.count, score: is.score, vote: is.vote, sent: now() });
    book.set(Number(id), h);
    if (book.size > 200) book.delete(book.keys().next().value);
    listeners.forEach((fn) => fn(Number(id), { count: is.count, score: is.score, vote: is.vote }));
  }

  /** Is this answer, asked for at `at`, older than your vote? */
  function older(h, d, vote, at) {
    const t = now();
    if (h.out > 0) return t - h.sent < STUCK;
    if (!h.done) return t - h.sent < STUCK; // about to be sent
    if (at && at < h.done) return true;
    if (t - h.done > TRUST) return false;
    const k = key({ count: Number(d.votes_count), score: Number(d.votes_score) });
    return vote !== h.vote || (k !== key(h) && h.seen.has(k));
  }

  /** Puts your newer votes into a list of answers Stips sent. `at`: when it was asked for. */
  function fix(rows, at) {
    if (!book.size || !Array.isArray(rows)) return false;
    let changed = false;
    for (const x of rows) {
      const d = x && x.data;
      const h = d && (!x.objType || x.objType === 'ans') ? book.get(Number(d.id)) : null;
      if (!h || d.votes_count == null) continue;
      const ex = x.extra || (x.extra = {});
      if (!older(h, d, num(ex.userVote), at)) {
        book.delete(Number(d.id));
        continue;
      }
      d.votes_count = h.count;
      d.votes_score = h.score;
      ex.userVote = h.vote;
      changed = true;
    }
    return changed;
  }

  // ------------------------------------------------------------ requests ---

  const lines = new Map(); // answer id -> the last vote sent (a promise)

  /** Sends a vote (`go`) after the ones before it on the same answer. */
  function send(xhr, id, go) {
    id = Number(id);
    const h = book.get(id);
    if (h) h.out++;
    const over = new Promise((done) => {
      const on = Object.getPrototypeOf(XMLHttpRequest.prototype).addEventListener;
      // read as soon as it's here: Stips empties the request once it's done with it
      let ok = false;
      on.call(xhr, 'readystatechange', () => {
        if (xhr.readyState === 4) ok = accepted(xhr);
      });
      const end = () => {
        if (h) {
          h.out = Math.max(0, h.out - 1);
          h.done = now();
          // Stips said no: nothing to keep, the next look at the answers tells how it is
          if (!h.out && !ok) book.delete(id);
        }
        done();
      };
      on.call(xhr, 'loadend', end);
    });
    const before = lines.get(id);
    lines.set(id, over);
    over.then(() => lines.get(id) === over && lines.delete(id));
    if (!before) return void go();
    let gone = false;
    const once = () => {
      if (!gone) {
        gone = true;
        go();
      }
    };
    before.then(once);
    setTimeout(once, 8000); // never held for long
  }

  function accepted(xhr) {
    if (xhr.status < 200 || xhr.status >= 300) return false;
    try {
      const j = JSON.parse(xhr.responseText);
      return !j || !j.status || j.status === 'ok';
    } catch (e) {
      return true;
    }
  }

  // ------------------------------------------------- Stips's components ---

  /** Stips's arrows: one vote, the answer's own. */
  function patchVotes(proto) {
    if (proto.__stxVotes) return;
    Object.defineProperty(proto, '__stxVotes', { value: true });
    const votes = (c) => (c.item && c.item.votes) || null;
    Object.defineProperty(proto, 'vote', {
      configurable: true,
      get() {
        const v = votes(this);
        return v ? num(v.userVote) : num(this.__stxVote);
      },
      set(x) {
        const v = votes(this);
        if (v) v.userVote = x;
        else Object.defineProperty(this, '__stxVote', { value: x, writable: true, configurable: true });
      },
    });
    const update = proto.updateScore;
    proto.updateScore = function (to) {
      const v = votes(this);
      if (!v) return update.apply(this, arguments);
      const was = { count: Number(v.count), score: Number(v.score), vote: this.vote };
      const r = update.apply(this, arguments);
      if (Number.isFinite(was.count)) v.count = was.count + Math.abs(num(to)) - Math.abs(was.vote);
      if (Number.isFinite(was.count) && Number.isFinite(was.score)) voted(this.item.id, was, { count: v.count, score: Number(v.score), vote: num(to) });
      return r;
    };
  }

  /** Stips's posts and answers: each says which one it is. */
  function patchItems(proto) {
    if (proto.__stxItems || typeof proto.start !== 'function') return;
    Object.defineProperty(proto, '__stxItems', { value: true });
    const start = proto.start;
    proto.start = function () {
      try {
        const n = this.componentElement && this.componentElement.nativeElement;
        if (n && this.item && this.item.id != null) n.setAttribute('data-stx-item', this.item.objType + '-' + this.item.id);
      } catch (e) {
        // as before: matched by what it shows
      }
      return start.apply(this, arguments);
    };
  }

  /** Calls fn(obj) once, when an object that fits first gets the property `name`. */
  function once(name, fits, fn) {
    try {
      Object.defineProperty(Object.prototype, name, {
        configurable: true,
        set(v) {
          Object.defineProperty(this, name, { value: v, writable: true, configurable: true, enumerable: true });
          try {
            if (!fits(this)) return;
            delete Object.prototype[name];
            fn(this);
          } catch (e) {
            // never in the site's way
          }
        },
      });
    } catch (e) {
      // the page works as before
    }
  }
  if (typeof window !== 'undefined' && window.top === window) {
    // the last of the arrows' own functions: by then the others are there
    once('getScore', (p) => typeof p.updateScore === 'function' && typeof p.sendVote === 'function' && typeof p.itemHasVoting === 'function', patchVotes);
    once('minPinsForCardTheme', (c) => 'componentElement' in c, (c) => patchItems(Object.getPrototypeOf(c)));
  }

  const api = { voted, fix, send, onVote: (fn) => listeners.add(fn), _book: book };
  root.StipsVoteLedger = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
