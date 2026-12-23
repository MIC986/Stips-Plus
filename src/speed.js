/*
 * Stips++ — makes Stips itself faster (runs in the page, before the site's app).
 *
 * Nothing here changes what you see, only how much work it takes:
 *
 * 1. Scrolling. Stips's framework (Angular) checks the whole page again after
 *    every event, and one step of a scroll is 2 or 3 of them. Here a scroll
 *    asks for one check per frame, and only when it changed something that is
 *    drawn (which posts are near the screen, the bar's shadow...). In the same
 *    way a list of 25 answers asks once, not 25 times, when its answers show
 *    up, and once for the pictures that are missing. Any other event is checked
 *    at once, as always, and never before what is waiting was checked.
 * 2. "Load more" looks every 4 ms, for as long as the page is open, whether
 *    the list moved. 16 times a second is as good, and lets a phone rest.
 * 3. Stips prints hundreds of debug lines with whole objects in them, which the
 *    browser has to keep. They are dropped (warnings and errors stay).
 * 4. Asking early. While the app is still starting, the answers it is about to
 *    ask for are already on the way: the same requests as last time on this
 *    page, the login first. And a press on a question or a profile asks for it
 *    before the finger is up. It is the browser's own preload: each answer is
 *    used once, by the site's own request, so Stips gets no request twice.
 *
 * localStorage.stipsPlusSpeed = 'off' turns all of it off.
 */
(function (root) {
  'use strict';

  const LAZY_MS = 120; // a scroll that changed nothing we know of: checked by then anyway
  const NEAR_MS = 64; // other posts are near the screen: 6 on each side are ready before that
  const AHEAD = 30; // posts kept ready below the screen
  const CALM_MS = 60; // "load more" looks this often
  const LAZY = new Set(['scroll', 'touchmove', 'wheel', 'mousewheel']);

  /**
   * Which of the site's events can share a check: 'scroll' (a check only if it
   * changed something), 'many' (one for each post, all wanting the same: a post
   * showing its content, a picture that isn't there), or '' for the rest.
   */
  function kindOf(t) {
    if (!t) return '';
    if (t.type === 'eventTask') return LAZY.has(t.eventName) ? 'scroll' : t.eventName === 'error' && /^HTMLImage/.test(t.source) ? 'many' : '';
    if (t.type === 'macroTask' && t.source === 'setTimeout' && !(t.data && t.data.delay > 0)) return /\.setView\("item"\)\}$/.test(String(t.callback)) ? 'many' : '';
    return '';
  }

  // --------------------------------------------- what to ask for early ---

  const WANTED = new Set(['omniobj', 'smartdata.get', 'messages.count', 'objectlist', 'profile.page_data']);
  const enc = (s) => encodeURIComponent(s).replace(/%40/g, '@').replace(/%3A/gi, ':').replace(/%24/g, '$').replace(/%2C/gi, ',').replace(/%3B/gi, ';').replace(/%2B/gi, '+').replace(/%3D/gi, '=').replace(/%3F/gi, '?').replace(/%2F/gi, '/');

  /** The login the site is about to send (null: too long, it goes as a POST). */
  function loginUrl(base, token) {
    const p = JSON.stringify({ auth_token: token, auth_cookie_password: '' }).replace(/\+/g, '~MODU_PLUS_SIGN~');
    return token && p.length <= 200 ? base + '?name=user.login&api_params=' + enc(p) : null;
  }

  /** May this request be asked early? Only plain reads that are the same every time. */
  function early(url) {
    const q = String(url).split('?')[1];
    if (!q || q.length > 900) return false;
    const s = new URLSearchParams(q);
    if (!WANTED.has(s.get('name'))) return false;
    if (s.get('name') === 'omniobj' && s.get('rest_action') !== 'GET') return false;
    return !/random|fromid|_time|"time|token|password|email|"q"/i.test((s.get('api_params') || '') + (s.get('omniobj') || ''));
  }

  /** "/ask/123/title" -> { kind: '/ask/{id}', id: '123' }; other pages: { kind: path }. */
  function pageOf(path) {
    const m = /^\/(ask|profile)\/(\d{2,})(?:[/?#]|$)/.exec(path);
    return m ? { kind: '/' + m[1] + '/{id}', id: m[2] } : { kind: String(path).split(/[?#]/)[0] || '/', id: '' };
  }
  const idRx = (id) => new RegExp('(^|[^0-9])' + id + '(?![0-9])', 'g');
  const toShape = (url, id) => (id ? url.replace(idRx(id), '$1{id}') : url);
  const fromShape = (shape, id) => shape.replace(/\{id\}/g, id);

  // ------------------------------------------------------- the repeater ---

  /**
   * setInterval(fn, 0) that calms down: the first few calls come at once
   * (someone waiting for "right away" gets it), then every `calm` ms.
   */
  function calmTimers(w, calm) {
    const set = w.setInterval;
    const clear = w.clearInterval;
    const now = new Map(); // the number the page has -> the real timer
    w.setInterval = function (fn, ms) {
      if (ms > 0 || typeof fn !== 'function') return set.apply(this, arguments);
      const args = Array.prototype.slice.call(arguments, 2);
      let n = 0;
      const id = set.call(w, function () {
        if (++n === 4 && now.has(id)) {
          clear.call(w, id);
          now.set(id, set.call(w, () => fn.apply(w, args), calm));
        }
        return fn.apply(this, args);
      }, 0);
      now.set(id, id);
      return id;
    };
    const stop = (orig) =>
      function (id) {
        if (now.has(id)) {
          const real = now.get(id);
          now.delete(id);
          return clear.call(w, real);
        }
        return orig.apply(this, arguments);
      };
    w.clearInterval = stop(clear);
    w.clearTimeout = stop(w.clearTimeout); // the browser takes either for both
  }

  // ---------------------------------------------------------- the checks ---

  /**
   * `app`: Angular's ApplicationRef. drawn(): a string of everything a scroll
   * can change on screen. frame/timer: outside Angular, so they ask for nothing.
   */
  function lazyChecks(app, { task, drawn, near = () => '', frame, timer }) {
    const check = app.tick;
    let last = null;
    let lastNear = null;
    let wait = 0; // 1: some time soon, 2: the posts near the screen, 3: this frame
    let turn = 0;
    const run = (mine) => {
      if (mine !== turn || !wait) return;
      wait = 0;
      app._zone.run(() => {}); // leaving the zone asks for the check, as after any event
    };
    app.tick = function () {
      const kind = kindOf(task());
      if (kind) {
        const d = drawn();
        const n = near();
        const want = kind === 'many' || d !== last ? 3 : n !== lastNear ? 2 : 1;
        last = d;
        lastNear = n;
        if (want > wait) {
          wait = want;
          const mine = ++turn;
          if (want === 3) frame(() => run(mine));
          timer(() => run(mine), want === 2 ? NEAR_MS : LAZY_MS); // (no frames in a hidden tab)
        }
        return undefined;
      }
      wait = 0;
      turn++;
      const r = check.apply(this, arguments);
      last = drawn();
      lastNear = near();
      return r;
    };
    // something else is about to run, and may count on what the scroll changed
    return () => {
      if (wait === 3 && !kindOf(task())) {
        wait = 0;
        turn++;
        check.call(app);
      }
    };
  }

  /**
   * Stips's list adds posts 30 ms after "load more" says so, and starts those
   * 30 ms again every time it is said: while you keep scrolling it never gets
   * there, and you hit the bottom. Here the first one counts. And no more than
   * needed: posts far from the screen have no height yet, so "load more" would
   * go on forever; `seen()` is the last post near the screen (null: unknown).
   */
  function quickMore(list, clock, seen) {
    const more = list.displayMoreItems;
    if (typeof more !== 'function') return;
    let at = -1e9;
    list.displayMoreItems = function () {
      const t = clock();
      const last = seen(this);
      if (t - at < 34 || (last != null && this.infiniteScollVisibleItemIndex > last + AHEAD)) return undefined;
      at = t;
      return more.apply(this, arguments);
    };
  }

  const api = { kindOf, quickMore, loginUrl, early, pageOf, toShape, fromShape, calmTimers, lazyChecks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window === 'undefined' || typeof document === 'undefined' || root.StipsSpeed) return;
  root.StipsSpeed = api;

  const get = (k) => {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  };
  const json = (k) => {
    try {
      return JSON.parse(get(k) || 'null');
    } catch (e) {
      return null;
    }
  };
  const put = (k, v) => {
    try {
      const s = JSON.stringify(v);
      if (get(k) !== s) localStorage.setItem(k, s);
    } catch (e) {
      // full
    }
  };
  if (get('stipsPlusSpeed') === 'off') return;

  // before the site's code takes its own copies of these
  const later = window.setTimeout.bind(window);
  const nextFrame = window.requestAnimationFrame.bind(window);
  const fetchNow = window.fetch.bind(window);

  try {
    calmTimers(window, CALM_MS);
  } catch (e) {
    // the browser's own
  }
  for (const k of ['log', 'debug', 'info', 'dir', 'table']) {
    try {
      if (!get('stipsPlusKeepLog')) console[k] = () => {};
    } catch (e) {
      // it prints
    }
  }

  /** Stips's own objects, caught when a name only they have is first set. */
  function trap(name, fn) {
    try {
      Object.defineProperty(Object.prototype, name, {
        configurable: true,
        set(v) {
          Object.defineProperty(this, name, { value: v, writable: true, configurable: true, enumerable: true });
          try {
            fn(this);
          } catch (e) {
            // as Stips does it
          }
        },
      });
    } catch (e) {
      // as Stips does it
    }
  }

  // The parts of a page that listen to scrolling, and what a scroll changes in
  // each that its picture is made of (the rest they move by themselves).
  const parts = new Set();
  const watch = (name, fields, when, soon) =>
    trap(name, (o) => {
      if (Object.prototype.hasOwnProperty.call(o, name) && typeof WeakRef === 'function') parts.add({ ref: new WeakRef(o), fields, when, soon: !!soon });
    });
  watch('navbarTop', ['listActionFabHidden', 'channelUnitScrolled', 'channelUnitPosition', 'channelUnitBackgroundOpacity'], (o) => (o.sectionConfig && o.sectionConfig.itemChannel ? 4 : 1));
  watch('firstElementIndexToShow', ['firstElementIndexToShow', 'lastElementIndexToShow'], null, true);
  watch('addRecommandedItems', ['addRecommandedItems', 'showToolbarShadow', 'actionFabStaticPosition']);
  watch('scrollHostForScrollEvent', ['state', 'progress', 'movement']); // pull to refresh
  function look(soon) {
    let s = '';
    for (const p of parts) {
      if (p.soon !== soon) continue;
      const o = p.ref.deref();
      if (!o) {
        parts.delete(p);
        continue;
      }
      const n = p.when ? p.when(o) : p.fields.length;
      for (let i = 0; i < n; i++) s += o[p.fields[i]] + ',';
      s += ';';
    }
    return s;
  }

  // live.js catches the lists
  api.onList = (l) =>
    quickMore(l, () => performance.now(), (list) => {
      for (const p of parts) {
        const o = p.soon && p.ref.deref();
        if (o && o.items === list.items) return o.lastElementIndexToShow;
      }
      return null;
    });

  trap('_runningTick', (app) => {
    if (!app._zone || !app._zone.onUnstable || typeof app.tick !== 'function' || Object.prototype.hasOwnProperty.call(app, 'tick') || typeof WeakRef !== 'function') return;
    const before = lazyChecks(app, { task: () => window.Zone && window.Zone.currentTask, drawn: () => look(false), near: () => look(true), frame: nextFrame, timer: later });
    app._zone.onUnstable.subscribe({ next: before });
  });

  // ------------------------------------------------------- asking early ---

  const FIRST = 'stipsPlusFirstAsks'; // page -> what it asked for when it opened
  const NEXT = 'stipsPlusNextAsks'; // a press on a question / profile -> what it asks for
  const LOGIN = 'stipsPlusLoginAsk'; // our guess of the login request was right
  const waiting = new Map(); // address -> the preload, until the site asks
  const asked = new Set(); // what the site itself asked for a moment ago
  const NET = root.StipsNet;
  const saver = () => !!(navigator.connection && navigator.connection.saveData);
  const TWICE = 'stipsPlusAskedTwice'; // this browser doesn't use what was asked early (how many times)
  const may = () => Number(get(TWICE) || 0) < 2 && !saver() && !(NET && NET.pausedFor && NET.pausedFor()) && document.createElement('link').relList.supports('preload');

  /** Scripts can run before the page has its first element. */
  function withPage(fn) {
    const top = document.head || document.documentElement;
    if (top) return fn(top);
    const mo = new MutationObserver(() => {
      if (!document.documentElement) return;
      mo.disconnect();
      fn(document.head || document.documentElement);
    });
    mo.observe(document, { childList: true });
    return undefined;
  }

  function ask(url, ms, then) {
    let href;
    try {
      href = new URL(url, location.href);
    } catch (e) {
      return;
    }
    if (href.origin !== location.origin || waiting.has(href.href) || asked.has(href.href)) return;
    href = href.href;
    const l = document.createElement('link');
    l.rel = 'preload';
    l.as = 'fetch';
    l.crossOrigin = 'use-credentials';
    if (then) l.addEventListener('load', then, { once: true });
    l.href = href;
    withPage((top) => top.appendChild(l));
    waiting.set(href, l);
    later(() => {
      l.remove();
      // never used: take it out of the browser's hands, so it can't answer later with old news
      if (waiting.delete(href)) fetchNow(href, { credentials: 'include', priority: 'low' }).then((r) => r.text()).catch(() => {});
    }, ms);
  }

  const token = () => json('ngx-webstorage|userservice.appuser_a_token') || json('ng2-webstorage|userservice.appuser_a_token') || '';
  const API = location.origin + '/api';
  const here = pageOf(location.pathname);
  const key = here.kind + (token() ? '' : ' guest');
  const guess = typeof token() === 'string' ? loginUrl(API, token()) : null;
  const known = (json(FIRST) || {})[key];

  try {
    if (known && Array.isArray(known) && may()) {
      const rest = () => known.slice(0, 6).filter(early).forEach((u) => ask(fromShape(u, here.id), 20000));
      if (!token()) rest();
      else if (guess && get(LOGIN) === '1') ask(guess, 20000, rest);
    }
  } catch (e) {
    // the site asks when it's ready
  }

  // What the site really asks for: remembered for next time (never the login itself).
  let opened = []; // since the page began
  let after = null; // { kind, id, list }: since a press
  const start = performance.now();
  let first = true;
  function saveFirst() {
    if (!first) return;
    first = false;
    if (!opened.length) return;
    const all = json(FIRST) || {};
    delete all[key];
    const keys = Object.keys(all);
    if (keys.length > 11) delete all[keys[0]];
    all[key] = opened.slice(0, 6);
    opened = [];
    put(FIRST, all);
  }
  later(saveFirst, 12000);
  window.addEventListener('pagehide', saveFirst); // left or loaded again before that

  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    try {
      if (String(method).toUpperCase() === 'GET') {
        const href = new URL(url, location.href).href;
        if (waiting.delete(href)) {
          // was it really the early answer that the site got?
          const t = performance.now() - 5;
          later(() => {
            const again = performance.getEntriesByName(href).some((e) => e.initiatorType === 'xmlhttprequest' && e.startTime > t);
            if (again) put(TWICE, Number(get(TWICE) || 0) + 1);
          }, 4000);
        } else {
          asked.add(href);
          later(() => asked.delete(href), 3000);
        }
        if (href.indexOf(API + '?') === 0) {
          if (/[?&]name=user\.login&/.test(href)) put(LOGIN, href === guess ? 1 : 0);
          else if (early(href)) {
            if (first && performance.now() - start < 12000 && opened.length < 6) opened.push(toShape(href, here.id));
            if (after && href.search(idRx(after.id)) !== -1 && after.list.length < 3) after.list.push(toShape(href, after.id));
          }
        }
      }
    } catch (e) {
      // the request itself is the site's
    }
    return open.apply(this, arguments);
  };

  // A press on a question or a profile.
  const linkOf = (e) => {
    const a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank' || a.origin !== location.origin) return null;
    const p = pageOf(a.pathname);
    return p.id && p.id !== pageOf(location.pathname).id ? p : null;
  };
  let wasted = 0;
  const press = (p) => {
    const list = (json(NEXT) || {})[p.kind];
    if (!Array.isArray(list) || wasted > 6 || !may()) return;
    wasted++; // until it is opened
    for (const u of list.slice(0, 3)) if (early(u)) ask(fromShape(u, p.id), 5000);
  };
  let finger = 0;
  window.addEventListener('pointerdown', (e) => {
    saveFirst();
    clearTimeout(finger);
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || !e.isPrimary) return;
    const p = linkOf(e);
    if (!p) return;
    if (e.pointerType === 'mouse') press(p);
    else finger = later(() => press(p), 45); // a finger that starts a scroll moves before that
  }, { capture: true, passive: true });
  for (const type of ['pointercancel', 'scroll', 'touchmove']) window.addEventListener(type, () => clearTimeout(finger), { capture: true, passive: true });
  window.addEventListener('click', (e) => {
    const p = linkOf(e);
    if (!p) return;
    wasted = 0;
    const mine = (after = { kind: p.kind, id: p.id, list: [] });
    later(() => {
      if (after === mine) after = null;
      if (!mine.list.length) return;
      const all = json(NEXT) || {};
      all[p.kind] = mine.list;
      put(NEXT, all);
    }, 1500);
  }, { capture: true, passive: true });
})(typeof window !== 'undefined' ? window : globalThis);
