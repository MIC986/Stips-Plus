/*
 * Stips++ — new questions, answers and pen-friend posts show up by themselves.
 *
 * Runs in the page's own world, from the very start: Stips's list component
 * (all questions, each category, pen friends, the answers of a question) is
 * caught while it is built, by the one property name only it sets
 * ("infiniteScollVisibleItemIndex"). Every so often, while the tab is shown,
 * the same request the list makes for its first page is made again; what is
 * newer goes into the list the way the site itself adds items, and the site
 * draws it. So it looks and works like everything else on the page, and every
 * part of Stips++ (times, GIFs, pictures, looks…) applies to it as usual.
 *
 *   questions, pen friends   new ones on top; the page doesn't jump under you
 *   answers                  new ones at the end (also on the plain page Stips
 *                            sends for a question opened from a link)
 *   home (ראשי)              grouped by topic, not by time: a "new questions"
 *                            button that opens "כל השאלות"
 *
 * Settings: liveQuestions, liveAnswers, livePen, and liveMode: 'auto' (new
 * items come in by themselves) or 'button' (a "N new" button first).
 * Requests: one at a time, only while the tab is shown, every 6–15 s, and
 * none while Stips is limiting requests (net.js).
 */
(function (root) {
  'use strict';
  if (root.StipsLive || typeof window === 'undefined' || window.top !== window) return;

  const TRAP = 'infiniteScollVisibleItemIndex';
  const lists = [];
  // how often to look again, and how soon after you arrive somewhere
  const EVERY = { questions: 8e3, pen: 10e3, answers: 6e3, home: 15e3 };
  const FIRST = 2500;

  try {
    Object.defineProperty(Object.prototype, TRAP, {
      configurable: true,
      set(v) {
        Object.defineProperty(this, TRAP, { value: v, writable: true, configurable: true, enumerable: true });
        if (this && Array.isArray(this.items) && this.dataToItemService) caught(this);
      },
    });
  } catch (e) {
    // can't watch the lists: the rest of the page works as before
  }

  function caught(list) {
    lists.push(list);
    if (lists.length > 30) lists.splice(0, lists.length - 30);
    // the site's own "destroyed" hook, so we know when the list is gone
    setTimeout(() => {
      const orig = list.ngOnDestroy;
      list.ngOnDestroy = function () {
        list.__stxDead = true;
        return typeof orig === 'function' ? orig.apply(this, arguments) : undefined;
      };
    }, 0);
  }

  const dead = (l) => {
    const d = l.__componentDestroyed$;
    return l.__stxDead || (d && (d.isStopped || d.closed));
  };

  function kindOf(l) {
    const m = l.apiParams && l.apiParams.method;
    if (m === 'ask.new') return 'questions';
    if (m === 'penfriendsitem.new') return 'pen';
    if (m === 'ans.for_item' && l.apiParams.askid) return 'answers';
    return null;
  }

  // ------------------------------------------------------------ settings ---

  function setting(k, def) {
    try {
      if (root.StipsSettings && root.StipsSettings.get) return root.StipsSettings.get(k);
      const s = JSON.parse(localStorage.getItem('stipsPlusSettings') || '{}') || {};
      return Object.prototype.hasOwnProperty.call(s, k) ? s[k] : def;
    } catch (e) {
      return def;
    }
  }
  const SETTING_OF = { questions: 'liveQuestions', home: 'liveQuestions', pen: 'livePen', answers: 'liveAnswers' };
  const enabled = (kind) => setting(SETTING_OF[kind], true) !== false;
  const auto = () => setting('liveMode', 'auto') !== 'button';

  // ------------------------------------------------------------ requests ---

  const NET = () => root.StipsNet || { fetch: (u, o) => fetch(u, o), pausedFor: () => 0 };

  // The way the site asks (XMLHttpRequest), so the answer goes through the
  // same steps in page-hook.js as the site's own (exact times, votes, GIF
  // and look clean-up…), and every part of Stips++ knows the new items.
  function api(params) {
    const net = NET();
    if (net.pausedFor && net.pausedFor()) return Promise.reject(new Error('paused'));
    return new Promise((ok, fail) => {
      const x = new XMLHttpRequest();
      x.open('GET', '/api?name=objectlist&api_params=' + encodeURIComponent(JSON.stringify(params)));
      x.withCredentials = true;
      x.timeout = 15e3;
      x.onload = () => {
        if (x.status === 429 || x.status === 503) {
          if (net.pause) net.pause();
          return fail(new Error('rate limit'));
        }
        try {
          const j = JSON.parse(x.responseText);
          ok(j && Array.isArray(j.data) ? j.data.filter((d) => d && d.data && !d.data.eof && d.data.id != null) : []);
        } catch (e) {
          fail(e);
        }
      };
      x.onerror = x.ontimeout = () => fail(new Error('network'));
      x.send();
    });
  }

  // --------------------------------------------------------- the page ---

  const ITEM = 'app-item';

  function scrollerOf(node) {
    for (let n = node && node.parentElement; n && n !== document.body; n = n.parentElement) {
      const oy = getComputedStyle(n).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 4) return n;
    }
    return document.scrollingElement || document.documentElement;
  }
  const topOf = (s) => (s === document.scrollingElement || s === document.documentElement ? window.scrollY : s.scrollTop);
  function scrollBy(s, dy) {
    if (s === document.scrollingElement || s === document.documentElement) window.scrollBy(0, dy);
    else s.scrollTop += dy;
  }

  /** The first item on screen, and where it is (to keep it there). */
  function anchor() {
    for (const n of document.querySelectorAll(ITEM)) {
      const r = n.getBoundingClientRect();
      if (r.height && r.bottom > 70) return { n, top: r.top };
    }
    return null;
  }

  function flash(nodes) {
    for (const n of nodes) {
      n.classList.add('stx-live-new');
      setTimeout(() => n.classList.remove('stx-live-new'), 2600);
    }
  }

  /** Puts converted items into the list, as the site does; returns the new app-item elements. */
  function addToList(l, raws, atTop) {
    const before = new Set(document.querySelectorAll(ITEM));
    const conv = (raw) => {
      const it = l.dataToItemService.omniObjectToItemObject(raw);
      it.listParentItem = l.listParentItem;
      if (l.options && l.options.displayComponent) it.displayComponent = l.options.displayComponent;
      return it;
    };
    if (atTop) {
      const fresh = raws.map(conv).filter((it) => l.itemsKeys[it.getUniqueId()] === undefined);
      if (!fresh.length) return [];
      const n = fresh.length;
      l.items.unshift(...fresh);
      const keys = {};
      l.items.forEach((it, i) => (keys[it.getUniqueId()] = i));
      l.itemsKeys = keys;
      if (l.hiddenItemsIndex && typeof l.hiddenItemsIndex === 'object') {
        const h = {};
        for (const k of Object.keys(l.hiddenItemsIndex)) h[isNaN(k) ? k : Number(k) + n] = l.hiddenItemsIndex[k];
        l.hiddenItemsIndex = h;
      }
      if (typeof l.infiniteScollVisibleItemIndex === 'number') l.infiniteScollVisibleItemIndex += n;
    } else {
      for (const raw of raws) l.addOrUpdateListItem(conv(raw));
      if (typeof l.updateParnetItemResponseCount === 'function') l.updateParnetItemResponseCount();
    }
    l.changeDetectorRef.detectChanges();
    return Array.from(document.querySelectorAll(ITEM)).filter((n) => !before.has(n));
  }

  // -------------------------------------------------------------- the pill ---

  let pill = null;
  let pillFor = null; // { kind, count, run }

  const words = (kind, n) => {
    if (kind === 'answers') return n === 1 ? 'תשובה חדשה' : n + ' תשובות חדשות';
    if (kind === 'pen') return n === 1 ? 'מסר חדש' : n + ' מסרים חדשים';
    return n === 1 ? 'שאלה חדשה' : n + ' שאלות חדשות';
  };
  const ARROW_UP = 'M4 12l1.41 1.41L11 7.83V20h2V7.83l5.58 5.59L20 12l-8-8-8 8z';
  const ARROW_DOWN = 'M20 12l-1.41-1.41L13 16.17V4h-2v12.17l-5.58-5.59L4 12l8 8 8-8z';

  /** Where the bars fixed at the top of the page end (toolbar, tabs). */
  function barsBottom() {
    const x = Math.round(innerWidth / 2);
    let bottom = 0;
    for (let y = 2; y < Math.min(260, innerHeight / 2); y += 6) {
      const n = document.elementFromPoint(x, y);
      if (!n || n === pill || (pill && pill.contains(n))) continue;
      let fixed = false;
      for (let p = n; p && p !== document.body; p = p.parentElement) {
        const pos = getComputedStyle(p).position;
        if (pos === 'fixed' || pos === 'sticky') {
          fixed = true;
          break;
        }
      }
      if (!fixed) break;
      bottom = y;
    }
    return bottom;
  }

  /** Something open on top of the page (the ☰ menu, search, a window): the button waits under it. */
  function covered() {
    if (document.querySelector('.mat-drawer-backdrop.mat-drawer-shown, .cdk-overlay-pane, .stx-s-scrim, .stx-ph-scrim, .stx-lightbox, html.stx-ob-open')) return true;
    for (const sel of ['app-search-navbar', 'app-full-modal-dialog']) {
      const n = document.querySelector(sel);
      if (n && n.offsetHeight > 0) return true;
    }
    return false;
  }
  let coverTimer = 0;
  function watchCover() {
    if (coverTimer) return;
    const check = () => {
      if (!pill || !pill.isConnected) {
        clearInterval(coverTimer);
        coverTimer = 0;
        return;
      }
      pill.classList.toggle('stx-live-covered', covered());
    };
    check();
    coverTimer = setInterval(check, 300);
  }

  function showPill(kind, count, down, run) {
    if (!pill) {
      pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'stx-live-pill';
      pill.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const f = pillFor && pillFor.run;
        hidePill();
        if (f) f();
      });
    }
    pillFor = { kind, count, run };
    pill.classList.toggle('stx-live-down', !!down);
    pill.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + (down ? ARROW_DOWN : ARROW_UP) + '"/></svg>';
    const t = document.createElement('span');
    t.textContent = words(kind, count);
    pill.appendChild(t);
    pill.setAttribute('aria-label', words(kind, count));
    if (!down) pill.style.top = barsBottom() + 12 + 'px';
    else pill.style.removeProperty('top');
    if (!pill.isConnected) document.body.appendChild(pill);
    watchCover();
    requestAnimationFrame(() => pill && pill.classList.add('stx-show'));
  }

  function hidePill() {
    if (!pill) return;
    pill.classList.remove('stx-show');
    pillFor = null;
    const p = pill;
    setTimeout(() => {
      if (!pillFor && p.isConnected) p.remove();
    }, 250);
  }

  // ------------------------------------------------------------ the lists ---

  const state = new WeakMap(); // list -> { held: raws[], unseen, maxId, firstNew }

  function stOf(l) {
    let s = state.get(l);
    if (!s) {
      s = { held: [], unseen: 0, first: null };
      state.set(l, s);
    }
    return s;
  }

  const maxId = (l) => l.items.reduce((m, it) => (Number(it.id) > m ? Number(it.id) : m), 0);

  /** New questions / pen-friend posts on top. */
  async function pollTop(l, kind) {
    const s = stOf(l);
    const params = Object.assign({}, l.apiParams, { page: 1 });
    const raws = await api(params);
    if (dead(l)) return;
    const known = Math.max(maxId(l), ...s.held.map((r) => Number(r.data.id)));
    const news = raws.filter((r) => Number(r.data.id) > known && l.itemsKeys[r.data.id + '-' + r.objType] === undefined);
    if (!news.length) return;
    news.sort((a, b) => Number(b.data.id) - Number(a.data.id));
    if (!auto()) {
      s.held = news.concat(s.held).slice(0, 60);
      showPill(kind, s.held.length, false, () => insertTop(l, kind, s.held.splice(0), true));
      return;
    }
    insertTop(l, kind, news, false);
  }

  function insertTop(l, kind, raws, goUp) {
    if (!raws.length || dead(l)) return;
    const a = anchor();
    const scroller = scrollerOf(a ? a.n : document.querySelector(ITEM));
    const atTop = topOf(scroller) < 40;
    const added = addToList(l, raws, true);
    if (!added.length) return;
    flash(added);
    if (goUp) {
      scroller === document.scrollingElement || scroller === document.documentElement ? window.scrollTo({ top: 0, behavior: 'smooth' }) : scroller.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (atTop || !a || !a.n.isConnected) return; // at the top: the new ones just show
    // keep what you're reading where it is
    const dy = a.n.getBoundingClientRect().top - a.top;
    if (dy) scrollBy(scroller, dy);
    const s = stOf(l);
    s.unseen += added.length;
    showPill(kind, s.unseen, false, () => {
      s.unseen = 0;
      scroller === document.scrollingElement || scroller === document.documentElement ? window.scrollTo({ top: 0, behavior: 'smooth' }) : scroller.scrollTo({ top: 0, behavior: 'smooth' });
    });
    watchTop(l, scroller);
  }

  // the "new above" button goes away once you're back at the top
  let topWatch = null;
  function watchTop(l, scroller) {
    if (topWatch) return;
    const target = scroller === document.scrollingElement || scroller === document.documentElement ? window : scroller;
    topWatch = () => {
      if (topOf(scroller) < 40) {
        stOf(l).unseen = 0;
        if (pillFor && pillFor.kind !== 'answers') hidePill();
        target.removeEventListener('scroll', topWatch);
        topWatch = null;
      }
    };
    target.addEventListener('scroll', topWatch, { passive: true });
  }

  /** New answers at the end. */
  async function pollAnswers(l) {
    const s = stOf(l);
    const last = s.held.length ? Number(s.held[s.held.length - 1].data.id) : maxId(l);
    // no answers yet (a new question): the first ones count too
    const params = last ? { method: 'ans.for_item', askid: Number(l.apiParams.askid), page: 1, fromid: last } : { method: 'ans.for_item', askid: Number(l.apiParams.askid), page: 1 };
    const raws = (await api(params)).filter((r) => Number(r.data.id) > last && r.objType === 'ans');
    if (dead(l) || !raws.length) return;
    raws.sort((a, b) => Number(a.data.id) - Number(b.data.id));
    if (!auto()) {
      s.held = s.held.concat(raws);
      showPill('answers', s.held.length, true, () => insertEnd(l, s.held.splice(0), true));
      return;
    }
    insertEnd(l, raws, false);
  }

  function insertEnd(l, raws, go) {
    if (!raws.length || dead(l)) return;
    const added = addToList(l, raws, false);
    if (!added.length) return;
    flash(added);
    const first = added[0];
    if (go) {
      first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    // the site (and Stips++) finish drawing a moment later: measure then
    let tries = 0;
    const look = () => {
      const r = first.getBoundingClientRect();
      if (!r.height && ++tries < 8) return setTimeout(look, 150);
      if (!first.isConnected || (r.height && r.top < innerHeight - 40)) return; // you can see it
      belowYou(l, first, added.length);
    };
    setTimeout(look, 600);
  }

  function belowYou(l, first, n) {
    const s = stOf(l);
    s.unseen += n;
    if (!s.first || !s.first.isConnected) s.first = first;
    showPill('answers', s.unseen, true, () => {
      const f = s.first;
      s.unseen = 0;
      s.first = null;
      if (f && f.isConnected) f.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  // ---------------------------------------------------------------- home ---

  let home = { maxId: 0, count: 0 };
  async function pollHome() {
    const raws = await api({ method: 'ask.new', safe_filter: true, page: 1 });
    const top = raws.reduce((m, r) => Math.max(m, Number(r.data.id)), 0);
    if (!home.maxId) {
      home.maxId = top;
      return;
    }
    const n = raws.filter((r) => Number(r.data.id) > home.maxId).length;
    if (!n) return;
    home.count = n;
    showPill('questions', n, false, () => {
      home = { maxId: 0, count: 0 };
      window.dispatchEvent(new CustomEvent('stx:navigate', { detail: '/explore' }));
    });
  }

  // ------------------------------------- a question opened from a link ---
  // Opened from a link (or reloaded), a question is a plain page Stips draws on
  // its server, with no app behind it. New answers are drawn here the way that
  // page draws its own: same blocks, same classes, so it looks the same.

  const plain = { ask: 0, last: -1 };

  function plainAsk() {
    if (document.querySelector('app-root')) return 0;
    const m = location.pathname.match(/^\/ask\/(\d+)/);
    return m && document.querySelector('.article') ? Number(m[1]) : 0;
  }

  function el(tag, cls, parent) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (parent) parent.appendChild(n);
    return n;
  }

  function plainAnswer(raw) {
    const d = raw.data;
    const p = (raw.extra && raw.extra.item_profile) || {};
    const uid = Number(p.userid) || 0;
    const anon = !!(d.anonflg || d.super_anonflg || p.anonflg) || !uid;
    const nick = String(p.nickname || d.name || '').trim();
    const box = el('div', 'paragraph');
    const text = el('div', 'text', el('div', 'textWrapper', box));
    String(d.a || '')
      .trim()
      .split('\n')
      .forEach((line, i) => {
        if (i) el('br', '', text);
        text.appendChild(document.createTextNode(line));
      });
    const who = el('div', 'item-profile' + (anon ? ' anonymous' : ''), el('div', 'n', box));
    // an anonymous answer: only the name it shows, never a link or a picture
    if (!anon) {
      const stamp = /^\d{1,20}$/.test(String(p.photostamp || '')) ? String(p.photostamp) : '';
      const img = el('div', 'img' + (stamp ? '' : ' no-photo'), who);
      const a = el('a', '', img);
      a.href = '/profile/' + uid;
      const av = el('div', 'avatar-img', a);
      if (stamp) av.style.backgroundImage = 'url("https://cdn.stips.co.il/content/usersimgs/real/' + uid + '_' + stamp + '_t.jpg")';
      el('div', 'letter', el('div', 'text-icon bg-teal', a)).textContent = (nick.charAt(0) || '?').toUpperCase();
    }
    const name = el('div', 'name', el('div', 'name-area', who));
    if (anon) name.textContent = nick || 'אנונימי';
    else {
      const a = el('a', 'profile_link', name);
      a.href = '/profile/' + uid;
      a.textContent = nick;
    }
    return box;
  }

  async function plainStart(ask) {
    let last = 0;
    for (let page = 1; page <= 10; page++) {
      const raws = await api({ method: 'ans.for_item', askid: ask, page });
      const top = raws.reduce((m, r) => Math.max(m, Number(r.data.id)), 0);
      if (top <= last) break;
      last = top;
    }
    return last;
  }

  function plainInsert(raws) {
    const art = document.querySelector('.article');
    if (!art) return;
    const answers = art.querySelectorAll('.paragraph:not(.pirs)');
    let after = answers[answers.length - 1] || null;
    const added = [];
    for (const raw of raws) {
      const box = plainAnswer(raw);
      if (after) after.after(box);
      else {
        const end = art.querySelector('.after-content');
        end ? end.before(box) : art.appendChild(box);
      }
      after = box;
      added.push(box);
    }
    const title = art.querySelector('.answers-title');
    if (title) title.textContent = title.textContent.replace(/\d+/, (n) => String(Number(n) + added.length));
    flash(added);
    setTimeout(() => {
      const r = added[0].getBoundingClientRect();
      if (added[0].isConnected && r.top > innerHeight - 40) {
        const s = stOf(plain);
        s.unseen += added.length;
        if (!s.first || !s.first.isConnected) s.first = added[0];
        showPill('answers', s.unseen, true, () => {
          const f = s.first;
          s.unseen = 0;
          s.first = null;
          if (f && f.isConnected) f.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      }
    }, 300);
  }

  async function pollPlain(ask) {
    if (plain.ask !== ask) {
      plain.ask = ask;
      plain.last = -1;
    }
    if (plain.last < 0) {
      plain.last = await plainStart(ask);
      return;
    }
    const s = stOf(plain);
    const last = plain.last;
    const params = last ? { method: 'ans.for_item', askid: ask, page: 1, fromid: last } : { method: 'ans.for_item', askid: ask, page: 1 };
    const raws = (await api(params)).filter((r) => Number(r.data.id) > last && r.objType === 'ans');
    if (!raws.length) return;
    raws.sort((a, b) => Number(a.data.id) - Number(b.data.id));
    plain.last = Number(raws[raws.length - 1].data.id);
    if (!auto()) {
      s.held = s.held.concat(raws);
      showPill('answers', s.held.length, true, () => {
        plainInsert(s.held.splice(0));
        const f = document.querySelector('.article .stx-live-new');
        if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    plainInsert(raws);
  }

  // ------------------------------------------------------------- schedule ---

  /** What to keep fresh now: an open question's answers first, then the list you're on. */
  function current() {
    const ask = plainAsk();
    if (ask) return { kind: 'answers', list: null, plain: ask };
    const alive = lists.filter((l) => !dead(l) && kindOf(l) && Array.isArray(l.items) && l.changeDetectorRef);
    const answers = alive.filter((l) => kindOf(l) === 'answers' && /^\/ask\//.test(location.pathname));
    if (answers.length) return { kind: 'answers', list: answers[answers.length - 1] };
    const path = decodeURIComponent(location.pathname);
    const want = path.startsWith('/pen-friends') ? 'pen' : /^\/(explore|channel\/)/.test(path) ? 'questions' : null;
    if (path === '/' || path === '/home') return { kind: 'home', list: null };
    if (!want) return null;
    let list = null;
    for (const l of alive) {
      if (kindOf(l) !== want) continue;
      if (want === 'questions') {
        const ch = (path.match(/^\/channel\/([^/]+)/) || [])[1];
        if ((l.apiParams.channel || null) !== (ch || null)) continue;
      }
      list = l;
    }
    return list ? { kind: want, list } : null;
  }

  const due = {};
  let busy = false;
  let lastWhere = '';

  async function tick(force) {
    if (busy || document.hidden) return;
    if (NET().pausedFor && NET().pausedFor()) return;
    const now = current();
    const where = now ? now.kind + ':' + (now.list ? lists.indexOf(now.list) : now.plain || location.pathname) : '';
    if (where !== lastWhere) {
      // moved somewhere else: the old button means nothing here
      lastWhere = where;
      hidePill();
      if (now && now.kind === 'home') home = { maxId: 0, count: 0 };
      due[where] = Date.now() + (now && (now.kind === 'home' || now.plain) ? 0 : FIRST);
    }
    if (!now || !enabled(now.kind)) return;
    // still loading its first page (a question with no answers yet is fine: its first answer counts)
    if (now.list && (now.list.isLoadingItems || (!now.list.items.length && now.kind !== 'answers'))) return;
    if (!force && Date.now() < (due[where] || 0)) return;
    due[where] = Date.now() + EVERY[now.kind];
    busy = true;
    try {
      if (now.plain) await pollPlain(now.plain);
      else if (now.kind === 'home') await pollHome();
      else if (now.kind === 'answers') await pollAnswers(now.list);
      else await pollTop(now.list, now.kind);
    } catch (e) {
      // the site changed or the network failed: try again next time
    } finally {
      busy = false;
    }
  }

  setInterval(tick, 3000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) setTimeout(() => tick(true), 800);
  });

  root.StipsLive = { tick: () => tick(true), current, lists, words, plain };
})(typeof window !== 'undefined' ? window : globalThis);
