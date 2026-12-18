/*
 * Stips++ — "המסרים שלי": your pen-friend posts, all of them, in one place.
 *
 * On the pen-friends page (חברים לעט) a bar on top opens the list. Each post
 * shows its text, when it was posted (day, date, time), how long ago, how many
 * times it was bumped and when last, and where it stands: still on the board,
 * off the board, or deleted. Opening it also looks through the board as it is
 * now (a few requests, one at a time), so what it shows is up to date.
 *
 * The posts are kept as they pass by (pen-history-format.js, page-hook.js):
 * from the first time Stips++ saw them. Only for the signed-in account.
 */
(function () {
  'use strict';

  const H = globalThis.StipsPenHistory;
  const T = globalThis.StipsTimeFormat;
  if (!H || window.top !== window || globalThis.__stipsPlusPenHistory) return;
  globalThis.__stipsPlusPenHistory = true;

  const NET = globalThis.StipsNet || { fetch: (u, o) => fetch(u, o), pausedFor: () => 0 };
  // A chat opened from the board comes in a layer over it (the address changes, the
  // board stays under it): the bar stays as long as the board is there.
  let basePath = location.pathname;
  let waitPath = '';
  let waitSince = 0;
  // the addresses Stips opens in a layer: the address changes a moment before the
  // layer is there, so give it that moment before deciding the page changed
  const LAYER_RX = /^\/(ask|messages|profile)\//;
  function pagePath() {
    const p = location.pathname;
    if (document.querySelector('app-dynamic-component > *')) {
      waitPath = '';
      return basePath;
    }
    if (p !== basePath && LAYER_RX.test(p)) {
      if (waitPath !== p) {
        waitPath = p;
        waitSince = Date.now();
        setTimeout(() => schedule(), 450);
      }
      if (Date.now() - waitSince < 400) return basePath;
    }
    waitPath = '';
    basePath = p;
    return basePath;
  }
  const onPen = () => /^\/pen-friends(\/|$)/.test(pagePath());

  function me() {
    try {
      const b = JSON.parse(localStorage.getItem('stipsPlusMentionInbox') || 'null');
      return b && b.me && b.me.id ? Number(b.me.id) : 0;
    } catch (e) {
      return 0;
    }
  }
  const signedIn = () => !!me() && !document.querySelector('app-navigation-menu .navigation-menu.not-logged');

  function load() {
    try {
      return H.normalize(JSON.parse(localStorage.getItem(H.keyOf(me())) || 'null'));
    } catch (e) {
      return H.empty();
    }
  }
  function save(st) {
    try {
      localStorage.setItem(H.keyOf(me()), JSON.stringify(st));
    } catch (e) {
      // full or blocked
    }
  }

  const ICON = {
    history: 'M13 3a9 9 0 0 0-9 9H1l3.9 3.9.1.1L9 12H6a7 7 0 1 1 2.05 4.95l-1.42 1.42A9 9 0 1 0 13 3zm-1 5v5l4.25 2.52.77-1.28-3.52-2.09V8z',
    back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z',
    chev: 'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z',
    copy: 'M16 1H4a2 2 0 0 0-2 2v14h2V3h12zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11z',
    up: 'M4 12l1.41 1.41L11 7.83V20h2V7.83l5.58 5.59L20 12l-8-8-8 8z',
    clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm.5-13H11v6l5.2 3.2.8-1.3-4.5-2.7z',
  };
  const svg = (d, cls) => '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + d + '"/></svg>';

  function el(tag, cls, parent, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }

  // ------------------------------------------------------- the bar on top ---

  function placeBar() {
    const host = document.querySelector('app-penpals-list .screen-content-container');
    const old = document.querySelector('.stx-ph-entry');
    if (!onPen() || !host || !signedIn()) {
      if (old) old.remove();
      return;
    }
    const n = H.list(load()).length;
    let bar = old;
    if (!bar || bar.parentElement !== host) {
      if (bar) bar.remove();
      bar = el('button', 'stx-ph-entry');
      bar.type = 'button';
      bar.innerHTML = svg(ICON.history, 'stx-ph-entry-icon') + '<span class="stx-ph-entry-text">המסרים שלי</span><span class="stx-ph-entry-count"></span>' + svg(ICON.chev, 'stx-ph-entry-chev');
      bar.addEventListener('click', open);
      host.insertBefore(bar, host.firstChild);
    }
    const c = bar.querySelector('.stx-ph-entry-count');
    const txt = n ? String(n) : '';
    if (c.textContent !== txt) c.textContent = txt;
    c.hidden = !n;
  }

  // ------------------------------------------------------------ the page ---

  let scrim = null;
  let filter = 'all';
  let checking = false;

  const WORDS = {
    board: 'על הלוח עכשיו',
    off: 'ירד מהלוח',
    deleted: 'נמחק',
  };

  /** "היום, 17:20" / "אתמול, 13:00" / "יום שבת, 12 בדצמבר, 18:00" (the year only when it isn't this one). */
  function longDate(time) {
    const t = T && T.parse(time);
    if (!t) return '';
    const now = T.israelNow();
    const hm = String(t.h).padStart(2, '0') + ':' + String(t.mi).padStart(2, '0');
    const dayNo = (x) => Math.floor(Date.UTC(x.y, x.mo - 1, x.d) / 864e5);
    const diff = dayNo(now) - dayNo(t);
    if (diff <= 0) return 'היום, ' + hm;
    if (diff === 1) return 'אתמול, ' + hm;
    const wd = T.DAYS[new Date(Date.UTC(t.y, t.mo - 1, t.d)).getUTCDay()];
    return 'יום ' + wd + ', ' + t.d + ' ב' + T.MONTHS[t.mo - 1] + (t.y !== now.y ? ' ' + t.y : '') + ', ' + hm;
  }
  function ago(time) {
    if (!T || !time) return '';
    const secs = T.age(time);
    const t = T.agoText(secs);
    if (t) return 'לפני ' + t;
    const days = Math.floor(secs / 86400);
    if (days === 1) return 'אתמול';
    if (days < 30) return 'לפני ' + days + ' ימים';
    const months = Math.floor(days / 30);
    if (months < 12) return months === 1 ? 'לפני חודש' : 'לפני ' + months + ' חודשים';
    const years = Math.floor(days / 365);
    return years <= 1 ? 'לפני שנה' : 'לפני ' + years + ' שנים';
  }

  function open() {
    if (scrim) return;
    filter = 'all';
    scrim = el('div', 'stx-ph-scrim');
    scrim.setAttribute('role', 'dialog');
    scrim.setAttribute('aria-modal', 'true');
    scrim.setAttribute('aria-label', 'המסרים שלי');
    const box = el('div', 'stx-ph', scrim);
    const bar = el('div', 'stx-ph-bar', box);
    const back = el('button', 'stx-ph-back', bar);
    back.type = 'button';
    back.setAttribute('aria-label', 'חזרה');
    back.innerHTML = svg(ICON.back);
    back.addEventListener('click', close);
    const head = el('div', 'stx-ph-head', bar);
    el('h2', '', head, 'המסרים שלי');
    el('div', 'stx-ph-sub', head);
    const body = el('div', 'stx-ph-body', box);
    el('div', 'stx-ph-tabs', body).setAttribute('role', 'tablist');
    el('div', 'stx-ph-note', body);
    el('div', 'stx-ph-list', body);
    scrim.addEventListener('click', (e) => {
      if (e.target === scrim) close();
    });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(scrim);
    document.documentElement.classList.add('stx-ph-open');
    requestAnimationFrame(() => scrim && scrim.classList.add('stx-ph-in'));
    draw();
    back.focus();
    refresh();
  }

  function close() {
    if (!scrim) return;
    const s = scrim;
    scrim = null;
    document.removeEventListener('keydown', onKey, true);
    document.documentElement.classList.remove('stx-ph-open');
    s.classList.remove('stx-ph-in');
    setTimeout(() => s.remove(), 200);
    placeBar();
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  }

  function draw() {
    if (!scrim) return;
    const all = H.list(load());
    const count = { all: all.length, board: 0, off: 0, deleted: 0 };
    for (const it of all) count[H.status(it)] = (count[H.status(it)] || 0) + 1;
    const sub = scrim.querySelector('.stx-ph-sub');
    sub.textContent = all.length ? (all.length === 1 ? 'מסר אחד' : all.length + ' מסרים') + (count.board ? ' · ' + count.board + ' על הלוח' : '') : '';

    // the tabs
    const tabs = scrim.querySelector('.stx-ph-tabs');
    tabs.textContent = '';
    for (const [k, name] of [['all', 'הכל'], ['board', 'על הלוח'], ['off', 'ירדו'], ['deleted', 'נמחקו']]) {
      if (k !== 'all' && !count[k]) continue;
      const b = el('button', 'stx-ph-tab', tabs);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(filter === k));
      el('span', '', b, name);
      el('span', 'stx-ph-tab-n', b, String(count[k] || 0));
      b.addEventListener('click', () => {
        filter = k;
        draw();
      });
    }
    tabs.hidden = all.length < 2;

    const note = scrim.querySelector('.stx-ph-note');
    note.textContent = checking ? 'בודק מה עוד על הלוח…' : '';
    note.hidden = !checking;

    const listEl = scrim.querySelector('.stx-ph-list');
    listEl.textContent = '';
    const shown = all.filter((it) => filter === 'all' || H.status(it) === filter);
    if (!signedIn()) {
      // the posts are kept per account: there's nothing to show without one
      const e = el('div', 'stx-ph-empty', listEl);
      e.innerHTML = svg(ICON.history, 'stx-ph-empty-icon');
      el('div', 'stx-ph-empty-title', e, 'צריך להתחבר לסטיפס');
      el('div', 'stx-ph-empty-text', e, 'המסרים שלכם בחברים לעט נשמרים לפי החשבון. אחרי שתתחברו, הם יופיעו כאן.');
      tabs.hidden = true;
      note.hidden = true;
      return;
    }
    if (!all.length) {
      const e = el('div', 'stx-ph-empty', listEl);
      e.innerHTML = svg(ICON.history, 'stx-ph-empty-icon');
      el('div', 'stx-ph-empty-title', e, checking ? 'מחפש את המסרים שלך…' : 'עוד אין כאן מסרים');
      if (!checking) el('div', 'stx-ph-empty-text', e, 'כל מסר שתפרסמו בחברים לעט יישמר כאן, עם השעה, ההקפצות ומה קרה איתו.');
      return;
    }
    for (const it of shown) listEl.appendChild(card(it));
  }

  // as Stips++ shows posts: emoji and "aaaaa", not their codes
  function shown(s) {
    const E = globalThis.StipsEmoji;
    const R = globalThis.StipsRepeat;
    const d = E ? E.decode(String(s || '')) : String(s || '');
    return R ? R.decode(d) : d;
  }

  function card(it) {
    const st = H.status(it);
    const c = el('article', 'stx-ph-card stx-ph-' + st);
    const text = el('div', 'stx-ph-text', c);
    shown(it.msg)
      .split('\n')
      .forEach((line, i) => {
        if (i) text.appendChild(document.createElement('br'));
        text.appendChild(document.createTextNode(line));
      });
    if (!it.msg) text.textContent = '(בלי טקסט)';

    const foot = el('div', 'stx-ph-foot', c);
    const when = el('div', 'stx-ph-when', foot);
    const date = el('div', 'stx-ph-date', when);
    date.innerHTML = svg(ICON.clock);
    el('span', '', date, longDate(it.time) || 'לא ידוע מתי');
    const meta = el('div', 'stx-ph-meta', when);
    const a = ago(it.time);
    if (a) el('span', '', meta, a);
    if (it.jumps > 0) {
      const j = el('span', 'stx-ph-jumps', meta);
      j.innerHTML = svg(ICON.up);
      el('span', '', j, (it.jumps === 1 ? 'הוקפץ פעם אחת' : 'הוקפץ ' + it.jumps + ' פעמים') + (it.addtime && it.addtime !== it.time ? ', לאחרונה ' + ago(it.addtime) : ''));
    }

    const side = el('div', 'stx-ph-side', foot);
    el('span', 'stx-ph-badge stx-ph-badge-' + st, side, st === 'off' && it.replaced ? 'הוחלף במסר חדש' : WORDS[st] || '');
    const copy = el('button', 'stx-ph-copy', side);
    copy.type = 'button';
    copy.title = 'העתקת הטקסט';
    copy.setAttribute('aria-label', 'העתקת הטקסט');
    copy.innerHTML = svg(ICON.copy);
    copy.addEventListener('click', () => {
      const done = () => {
        copy.classList.add('stx-ph-copied');
        copy.title = 'הועתק';
        setTimeout(() => copy.classList.remove('stx-ph-copied'), 1400);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(shown(it.msg)).then(done, () => {});
    });
    return c;
  }

  /** Look through the board as it is now (one page at a time, and not while Stips is limiting us). */
  async function refresh() {
    if (checking || !signedIn() || (NET.pausedFor && NET.pausedFor())) return;
    checking = true;
    draw();
    const ids = [];
    let oldest = '';
    let complete = false;
    try {
      for (let page = 1; page <= 12; page++) {
        const params = JSON.stringify({ method: 'penfriendsitem.new', page });
        const r = await NET.fetch('/api?name=objectlist&api_params=' + encodeURIComponent(params), { credentials: 'include' });
        const j = r.ok ? await r.json() : null;
        const raws = j && Array.isArray(j.data) ? j.data.filter((x) => x && x.objType === 'penfriendsitem' && x.data && x.data.id) : [];
        if (!raws.length) {
          complete = page > 1;
          break;
        }
        const st = load();
        if (H.merge(st, raws, me(), Date.now())) save(st);
        for (const x of raws) {
          ids.push(x.data.id);
          const t = x.data.addtime || x.data.time || '';
          if (t && (!oldest || t < oldest)) oldest = t;
        }
        if (!scrim) break;
        draw();
      }
      if (complete) {
        const st = load();
        H.boardSeen(st, ids, oldest);
        save(st);
      }
    } catch (e) {
      // the network or Stips: what we have stays
    } finally {
      checking = false;
      draw();
      placeBar();
    }
  }

  // ----------------------------------------------------------------- run ---

  let timer = 0;
  function schedule() {
    if (!timer)
      timer = setTimeout(() => {
        timer = 0;
        placeBar();
        if (scrim && !onPen()) close();
      }, 200);
  }
  // cheap: only asks "is the bar where it should be?" (no walking through what changed)
  let barOn = false;
  let looking = false;
  new MutationObserver(() => {
    // at most once a frame, however much the page changes
    if (looking) return;
    looking = true;
    requestAnimationFrame(() => {
      looking = false;
      const want = onPen();
      const has = !!document.querySelector('.stx-ph-entry');
      if (want !== barOn || (want && !has) || (!want && has)) {
        barOn = want;
        schedule();
      }
    });
  }).observe(document.body || document.documentElement, { childList: true, subtree: true });
  window.addEventListener('popstate', schedule);
  window.addEventListener('storage', (e) => {
    if (e.key && e.key.startsWith(H.KEY)) schedule();
  });
  setInterval(() => onPen() && placeBar(), 4000);
  schedule();

  globalThis.StipsPenHistoryUI = { open, close, refresh };
})();
