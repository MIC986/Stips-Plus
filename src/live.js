/*
 * Stips++ — live updates: new questions, answers and pen-friend posts show up
 * by themselves, and the numbers on the page (answers, pins, likes, "5 דקות")
 * keep up with the site.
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
 *   questions, pen friends   new ones on top; the page doesn't jump under you.
 *                            On a computer pen friends are a grid of three
 *                            columns (ngx-masonry, caught by "_msnry"), which
 *                            only knows how to add at the end: it is laid out
 *                            again so the new ones are first.
 *   answers                  new ones at the end (also on the plain page Stips
 *                            sends for a question opened from a link)
 *   home (ראשי)              grouped by topic, not by time: a "new questions"
 *                            button that opens "כל השאלות"
 *   numbers                  what each look brings back also updates the items
 *                            already shown: answers and pins of questions,
 *                            likes of answers, the "5 דקות" times. An open
 *                            question's own pins and answers are asked for too.
 *
 * Changes are made inside the site's Angular zone, so the site redraws them
 * itself, wherever they show.
 *
 * Settings: liveQuestions, liveAnswers, livePen, liveCounts, liveMode ('auto':
 * new items come in by themselves, 'button': a "N new" button first) and
 * liveEvery ('fast' | 'normal' | 'saver': how often to look).
 * Requests: one at a time, only while the tab is shown, and none while Stips
 * is limiting requests (net.js).
 */
(function (root) {
  'use strict';
  if (root.StipsLive || typeof window === 'undefined' || window.top !== window) return;

  const lists = [];
  const grids = []; // ngx-masonry components (the computer's grid of pen-friend posts)
  let ngZone = null; // the site's Angular zone: changes made in it are drawn by the site

  // how often to look (ms, at "normal"), and how soon after you arrive somewhere
  const EVERY = { questions: 8e3, pen: 10e3, answers: 6e3, home: 15e3, votes: 14e3, question: 30e3, notifications: 10e3 };
  const PACE = { fast: 0.6, normal: 1, saver: 2.5 };
  const FIRST = 2500;

  /** Calls fn(obj) when obj first gets the property `name` (the site's own objects only have these). */
  function trap(name, fn) {
    try {
      Object.defineProperty(Object.prototype, name, {
        configurable: true,
        set(v) {
          Object.defineProperty(this, name, { value: v, writable: true, configurable: true, enumerable: true });
          try {
            fn(this);
          } catch (e) {
            // never in the site's way
          }
        },
      });
    } catch (e) {
      // can't watch: the rest of the page works as before
    }
  }

  trap('infiniteScollVisibleItemIndex', (l) => {
    if (Array.isArray(l.items) && l.dataToItemService) caught(l);
    if (root.StipsSpeed && root.StipsSpeed.onList && Array.isArray(l.items)) root.StipsSpeed.onList(l);
  });
  // Stips's flower under an answer: it reads "flowered" once, when it's made,
  // so a flower that comes later needs it to look again (calcComponentParams)
  const flowerParts = [];
  trap('maxFlowersForItem', (c) => {
    if (typeof c.calcComponentParams !== 'function' || typeof WeakRef === 'undefined') return;
    flowerParts.push(new WeakRef(c));
    if (flowerParts.length > 400) flowerParts.splice(0, flowerParts.length - 300);
  });
  function recalcFlowers(items) {
    if (!items.size) return;
    for (let i = flowerParts.length - 1; i >= 0; i--) {
      const c = flowerParts[i].deref();
      if (!c) {
        flowerParts.splice(i, 1);
        continue;
      }
      if (c.item && items.has(c.item)) {
        try {
          c.calcComponentParams();
        } catch (e) {
          // the next look at the page draws it
        }
      }
    }
  }
  let flowered = new Set(); // answers whose flower changed in this refresh

  // Stips's notifications screen ("עדכונים"): its own list, loaded once.
  // It is caught like the others, and new notifications are put on top the
  // way it adds its own (same kind of object, same time text).
  let notes = null;
  trap('appNotificationsFromToKeyIndex', (c) => {
    if (Array.isArray(c.appNotifications) && typeof c.notificationTimeString === 'function') {
      notes = c;
      catchZone();
      setTimeout(() => {
        try {
          watchBell(c);
        } catch (e) {
          // the regular look still brings them
        }
      }, 0);
    }
  });
  // Seen ones aren't new: Stips only drops "new" when one is clicked, so the
  // ones that came in while you looked would stay "new" (here and next time)
  const NTF_SEEN_KEY = 'stipsPlusNtfSeen';
  function rememberSeen(ids) {
    try {
      let seen = JSON.parse(localStorage.getItem(NTF_SEEN_KEY) || '[]');
      if (!Array.isArray(seen)) seen = [];
      const have = new Set(seen.map(String));
      for (const id of ids) if (!have.has(String(id))) seen.push(id);
      localStorage.setItem(NTF_SEEN_KEY, JSON.stringify(seen.slice(-300)));
    } catch (e) {
      // they show as new once more
    }
  }
  function seeSoon(c, fresh) {
    rememberSeen(fresh.map((n) => n.id));
    setTimeout(() => {
      if (c !== notes) return;
      // after a moment on screen, like Stips after a click
      inZone(() => {
        for (const n of fresh) n.viewed = true;
        try {
          c.pushViewChange();
        } catch (e) {
          // shown at the next look
        }
      });
    }, document.hidden ? 0 : 4000);
  }
  // Stips learns of a new one (its bell, every 9 s): show it now instead of
  // letting the bell count it while you're looking at the list
  let bellFor = null;
  function watchBell(c) {
    const s = c.appIntefaceService && c.appIntefaceService.messagesCountUpdate;
    if (!s || typeof s.subscribe !== 'function' || bellFor === s) return;
    bellFor = s;
    s.subscribe((n) => {
      if (n && n.notificationsCount > 0 && notes && notesAlive() && enabled('notifications') && !document.hidden) {
        setTimeout(() => tick(true), 0);
      }
    });
  }

  // alive while it's on screen (it says so itself when it's closed)
  const notesAlive = () => !!(notes && notes.listenToAppNotifications !== false && /^\/notifications/.test(location.pathname));

  async function pollNotifications() {
    const c = notes;
    if (!c || c.loadingAppNotifications) return;
    const j = await get('/api?name=notifications.list&api_params=' + encodeURIComponent(JSON.stringify({ page: 1 })));
    const data = j && Array.isArray(j.data) ? j.data : [];
    if (!data.length || c !== notes || !notesAlive()) return;
    const proto = c.appNotifications.length ? Object.getPrototypeOf(c.appNotifications[0]) : { getTime() { return new Date(this.time); } };
    const byId = {};
    for (const n of c.appNotifications) byId[n.id] = n;
    const fresh = [];
    let changed = false;
    for (const raw of data) {
      if (!raw || raw.id == null) continue;
      const old = byId[raw.id];
      if (old) {
        // what changed on one already shown (its time text, whether it was seen)
        const t = c.notificationTimeString(Object.assign(Object.create(proto), raw));
        if (old.appParamsTimeString !== t) {
          old.appParamsTimeString = t;
          changed = true;
        }
        continue;
      }
      if (raw.id in c.appNotificationsFromToKeyIndex) continue;
      const n = Object.assign(Object.create(proto), raw);
      n.appParamsTimeString = c.notificationTimeString(n);
      fresh.push(n);
    }
    if (!fresh.length && !changed) return;
    inZone(() => {
      if (fresh.length && enabled('notifications')) {
        for (const n of fresh) c.appNotificationsFromToKeyIndex[n.id] = true;
        c.appNotifications.unshift(...fresh);
        seeSoon(c, fresh);
        // as many as before are still shown under them
        if (typeof c.infiniteScollVisibleItemIndex === 'number') c.infiniteScollVisibleItemIndex += fresh.length;
        // they're seen: the bell goes back to 0, as when the screen opens
        try {
          c.appIntefaceService.clearNotificationsCount();
        } catch (e) {
          // the bell keeps its number until the next look
        }
      }
      try {
        c.pushViewChange();
      } catch (e) {
        if (c.changeDetectorRef) c.changeDetectorRef.detectChanges();
      }
    });
  }

  // The question screen. It asks "are there answers?" once, when the answers
  // first load, and leaves less room under the list when there are none (on a
  // phone: 30px, while the round comment button sits 86px up). So the first
  // answer that came in live ended up under the button.
  const screens = [];
  trap('actionFabStaticPosition', (s) => {
    if (typeof s.checkForStaticFabPosition !== 'function' || typeof s.onItemListFirstLoad !== 'function') return;
    screens.push(new WeakRef(s));
    if (screens.length > 12) screens.splice(0, screens.length - 12);
  });
  /** After answers were added to a list: its screen makes room for the button again. */
  function answersArrived(l) {
    for (const r of screens) {
      const s = r.deref();
      if (!s || !(s.itemListComponent === l || (s.item && l.listParentItem === s.item))) continue;
      const place = () => {
        try {
          s.checkForStaticFabPosition();
        } catch (e) {
          // the site places it on the next scroll
        }
      };
      inZone(() => {
        if (l.items.length) s.noResultsFlg = false;
        setTimeout(() => inZone(place), 30); // after the site drew the answers
        setTimeout(() => inZone(place), 700); // and after Stips++ put them in threads
      });
    }
  }

  trap('_msnry', (g) => {
    if (!g._element) return;
    grids.push(g);
    if (grids.length > 10) grids.splice(0, grids.length - 10);
  });

  function catchZone() {
    const Z = root.Zone;
    if (!ngZone && Z && Z.current && Z.current.name === 'angular') ngZone = Z.current;
  }

  const listHooks = []; // lists.js: told of every list as it's made (StipsLive.onList)
  function caught(list) {
    catchZone();
    lists.push(list);
    for (const fn of listHooks) {
      try {
        fn(list);
      } catch (e) {
        // never in the site's way
      }
    }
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

  /** Runs fn where the site redraws after it (its Angular zone). */
  function inZone(fn) {
    if (ngZone) {
      try {
        return ngZone.run(fn);
      } catch (e) {
        // fall through
      }
    }
    return fn();
  }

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
      if (root.StipsSettings && root.StipsSettings.get) {
        const v = root.StipsSettings.get(k);
        return v === undefined ? def : v;
      }
      const s = JSON.parse(localStorage.getItem('stipsPlusSettings') || '{}') || {};
      return Object.prototype.hasOwnProperty.call(s, k) ? s[k] : def;
    } catch (e) {
      return def;
    }
  }
  const SETTING_OF = { questions: 'liveQuestions', home: 'liveQuestions', pen: 'livePen', answers: 'liveAnswers', notifications: 'liveNotifications' };
  const enabled = (kind) => setting(SETTING_OF[kind], true) !== false;
  const counts = () => setting('liveCounts', true) !== false;
  const auto = () => setting('liveMode', 'auto') !== 'button';
  const every = (job) => EVERY[job] * (PACE[setting('liveEvery', 'normal')] || 1);

  // ------------------------------------------------------------ requests ---

  const NET = () => root.StipsNet || { fetch: (u, o) => fetch(u, o), pausedFor: () => 0 };

  // The way the site asks (XMLHttpRequest), so the answer goes through the
  // same steps in page-hook.js as the site's own (exact times, votes, GIF
  // and look clean-up…), and every part of Stips++ knows the new items.
  // __stxLive tells page-hook it's only a look again (votes.js keeps its pages).
  function get(url) {
    const net = NET();
    if (net.pausedFor && net.pausedFor()) return Promise.reject(new Error('paused'));
    return new Promise((ok, fail) => {
      const x = new XMLHttpRequest();
      x.open('GET', url);
      x.withCredentials = true;
      x.timeout = 15e3;
      x.__stxLive = true;
      x.onload = () => {
        if (x.status === 429 || x.status === 503) {
          if (net.pause) net.pause();
          return fail(new Error('rate limit'));
        }
        try {
          ok(JSON.parse(x.responseText));
        } catch (e) {
          fail(e);
        }
      };
      x.onerror = x.ontimeout = () => fail(new Error('network'));
      x.send();
    });
  }

  const api = (params) =>
    get('/api?name=objectlist&api_params=' + encodeURIComponent(JSON.stringify(params))).then((j) =>
      j && Array.isArray(j.data) ? j.data.filter((d) => d && d.data && !d.data.eof && d.data.id != null) : []
    );

  const askObject = (id) =>
    get('/api?name=omniobj&rest_action=GET&omniobj=' + encodeURIComponent(JSON.stringify({ objType: 'ask', data: { id: String(id) } }))).then(
      (j) => (j && j.status === 'ok' && j.data && j.data.omniOmniObj) || null
    );

  // --------------------------------------------------------- the page ---

  const ITEM = 'app-item';
  const isPage = (s) => s === document.scrollingElement || s === document.documentElement;

  function scrollerOf(node) {
    for (let n = node && node.parentElement; n && n !== document.body; n = n.parentElement) {
      const oy = getComputedStyle(n).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 4) return n;
    }
    return document.scrollingElement || document.documentElement;
  }
  const topOf = (s) => (isPage(s) ? window.scrollY : s.scrollTop);
  function scrollBy(s, dy) {
    if (isPage(s)) window.scrollBy(0, dy);
    else s.scrollTop += dy;
  }
  function toTop(s) {
    if (isPage(s)) window.scrollTo({ top: 0, behavior: 'smooth' });
    else s.scrollTo({ top: 0, behavior: 'smooth' });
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

  /** The computer's grid (ngx-masonry) adds new posts at its end: lay it out again in page order. */
  function relayout(nodes) {
    const host = nodes[0] && nodes[0].closest('ngx-masonry, [ngx-masonry]');
    if (!host) return;
    const g = grids.find((c) => c._msnry && c._element && c._element.nativeElement === host);
    if (!g) return;
    const m = g._msnry;
    const run = () => {
      try {
        const had = Object.prototype.hasOwnProperty.call(m.options, 'layoutInstant');
        const old = m.options.layoutInstant;
        m.options.layoutInstant = true; // no sliding: the page is measured right after
        m.reloadItems();
        m.layout();
        if (had) m.options.layoutInstant = old;
        else delete m.options.layoutInstant;
      } catch (e) {
        // the grid stays as the site left it
      }
    };
    run();
    // pictures in the new posts change their height a moment later
    setTimeout(run, 400);
    for (const n of nodes) {
      const cell = n.closest('ngx-masonry-item, [ngx-masonry-item]');
      if (cell) cell.style.opacity = '1';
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
    let ok = true;
    inZone(() => {
      if (atTop) {
        const fresh = raws.map(conv).filter((it) => l.itemsKeys[it.getUniqueId()] === undefined);
        if (!fresh.length) return void (ok = false);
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
        if (l.items.length && l.noResultsFlg) l.noResultsFlg = false; // "עדיין לא התקבלו תשובות" goes away
        if (typeof l.updateParnetItemResponseCount === 'function') l.updateParnetItemResponseCount();
      }
      l.changeDetectorRef.detectChanges();
    });
    if (!ok) return [];
    const added = Array.from(document.querySelectorAll(ITEM)).filter((n) => !before.has(n));
    if (atTop && added.length) relayout(added);
    return added;
  }

  // ---------------------------------------------------- the numbers ---

  const same = (a, b) => a === b || (a == null && b == null);

  /** Copies what changed in `raw` (fresh from the site) into the item the page shows. */
  function freshen(it, raw) {
    const d = raw.data || {};
    const x = raw.extra || {};
    let changed = false;
    const put = (obj, k, v) => {
      if (v === undefined || same(obj[k], v)) return;
      obj[k] = v;
      changed = true;
    };
    if (raw.objType === 'ask') {
      put(it, 'responseCount', d.answer_count);
      put(it, 'pinCount', d.pin_count);
      put(it, 'userPinned', d.user_pinned);
    } else if (raw.objType === 'ans' && it.votes && typeof it.votes === 'object') {
      put(it.votes, 'count', d.votes_count);
      put(it.votes, 'score', d.votes_score);
      put(it.votes, 'userVote', x.userVote);
      // the asker's flower (and whether the asker answered, which hides "send a flower")
      if (typeof it.getParam === 'function' && typeof it.setParam === 'function') {
        for (const k of ['flowered', 'parentItemCreatorResponse']) {
          if (!(k in x) || !!it.getParam(k) === !!x[k]) continue;
          it.setParam(k, x[k]);
          flowered.add(it);
          changed = true;
        }
      }
    }
    if (typeof x.hebrew_time === 'string') put(it, 'timeText', x.hebrew_time);
    if (changed && it.omniObject && it.omniObject.data) {
      Object.assign(it.omniObject.data, d);
      if (it.omniObject.extra) Object.assign(it.omniObject.extra, x);
    }
    return changed;
  }

  /** Updates every item of the live lists that is in `raws`; true if something changed. */
  function refresh(raws, only) {
    if (!counts() || !raws.length) return false;
    const targets = (only ? [only] : lists).filter((l) => !dead(l) && l.items && l.itemsKeys && l.changeDetectorRef);
    if (!targets.length) return false;
    let any = false;
    inZone(() => {
      for (const l of targets) {
        let mine = false;
        flowered = new Set();
        for (const raw of raws) {
          const i = l.itemsKeys[raw.data.id + '-' + raw.objType];
          const it = i === undefined ? null : l.items[i];
          if (it && freshen(it, raw)) mine = true;
        }
        if (mine) {
          any = true;
          recalcFlowers(flowered);
          try {
            l.changeDetectorRef.detectChanges();
          } catch (e) {
            // drawn at the site's next turn
          }
        }
      }
    });
    if (any) requestAnimationFrame(bumps);
    return any;
  }

  // a number that changed fades in softly (not the first time it's seen)
  const seenText = new WeakMap();
  function bumps() {
    for (const n of document.querySelectorAll('app-item-info-icons .info, app-item-votes .votesArea > .score, app-item-votes .stx-vc')) {
      const t = n.textContent;
      const was = seenText.get(n);
      seenText.set(n, t);
      if (was === undefined || was === t) continue;
      n.classList.remove('stx-live-bump');
      void n.offsetWidth; // start the animation again
      n.classList.add('stx-live-bump');
      setTimeout(() => n.classList.remove('stx-live-bump'), 600);
    }
  }
  // remember what's shown now, so the first change is the one that's highlighted
  function noteNumbers() {
    for (const n of document.querySelectorAll('app-item-info-icons .info, app-item-votes .votesArea > .score, app-item-votes .stx-vc')) {
      if (!seenText.has(n)) seenText.set(n, n.textContent);
    }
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
    if (document.querySelector('.mat-drawer-backdrop.mat-drawer-shown, .cdk-overlay-pane, .stx-s-scrim, .stx-ph-scrim, .stx-lightbox, .stx-up-scrim, html.stx-ob-open')) return true;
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
    coverTimer = setInterval(check, 400);
  }

  function showPill(kind, count, down, run) {
    if (!pill) {
      pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'stx-live-pill';
      pill.setAttribute('data-stx', 'live');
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

  const state = new WeakMap(); // list -> { held: raws[], unseen, first, page }

  function stOf(l) {
    let s = state.get(l);
    if (!s) {
      s = { held: [], unseen: 0, first: null, page: 0, size: 0 };
      state.set(l, s);
    }
    return s;
  }

  const maxId = (l) => l.items.reduce((m, it) => (Number(it.id) > m ? Number(it.id) : m), 0);

  /** New questions / pen-friend posts on top (and fresh numbers for the ones shown). */
  async function pollTop(l, kind) {
    const s = stOf(l);
    const params = Object.assign({}, l.apiParams, { page: 1 });
    // "ללא תשובות" (lists.js): the same list as "חדשות", only the ones nobody answered yet
    const noAns = !!params.stx_noans;
    delete params.stx_noans;
    const raws = await api(params);
    if (dead(l)) return;
    refresh(raws);
    if (noAns) dropAnswered(l);
    if (!enabled(kind)) return;
    const known = Math.max(maxId(l), ...s.held.map((r) => Number(r.data.id)));
    const news = raws.filter(
      (r) => Number(r.data.id) > known && l.itemsKeys[r.data.id + '-' + r.objType] === undefined && (!noAns || noAnsReady(r.data))
    );
    if (!news.length) return;
    news.sort((a, b) => Number(b.data.id) - Number(a.data.id));
    if (!auto()) {
      s.held = news.concat(s.held).slice(0, 60);
      showPill(kind, s.held.length, false, () => insertTop(l, kind, s.held.splice(0), true));
      return;
    }
    insertTop(l, kind, news, false);
  }

  /** In "ללא תשובות": no answer yet, and 2 minutes old (lists.js says). */
  function noAnsReady(d) {
    const L = root.StipsLists;
    if (L && typeof L.noAnsReady === 'function') return L.noAnsReady(d);
    return !!d && Number(d.answer_count) === 0;
  }

  /** In "ללא תשובות": a question that got its first answer leaves the list. */
  function dropAnswered(l) {
    const gone = l.items.filter((it, i) => it && Number(it.responseCount) > 0 && !(l.hiddenItemsIndex && l.hiddenItemsIndex[i]));
    if (!gone.length) return;
    inZone(() => {
      for (const it of gone) {
        const i = l.items.indexOf(it);
        if (i >= 0) l.hiddenItemsIndex[i] = true;
      }
      try {
        l.changeDetectorRef.detectChanges();
      } catch (e) {
        // drawn at the site's next turn
      }
    });
  }

  function insertTop(l, kind, raws, goUp) {
    if (!raws.length || dead(l)) return;
    const a = anchor();
    const scroller = scrollerOf(a ? a.n : document.querySelector(ITEM));
    const atTop = topOf(scroller) < 40;
    const added = addToList(l, raws, true);
    if (!added.length) return;
    flash(added);
    if (goUp) return toTop(scroller);
    if (atTop || !a || !a.n.isConnected) return; // at the top: the new ones just show
    // keep what you're reading where it is
    const dy = a.n.getBoundingClientRect().top - a.top;
    if (dy) scrollBy(scroller, dy);
    const s = stOf(l);
    s.unseen += added.length;
    showPill(kind, s.unseen, false, () => {
      s.unseen = 0;
      toTop(scroller);
    });
    watchTop(l, scroller);
  }

  // the "new above" button goes away once you're back at the top
  let topWatch = null;
  function watchTop(l, scroller) {
    if (topWatch) return;
    const target = isPage(scroller) ? window : scroller;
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

  /** Fresh likes for the answers shown: one page of them each time, in turn. */
  async function pollVotes(l) {
    const s = stOf(l);
    const n = l.items.filter((it) => it && it.objType === 'ans').length;
    if (!n) return;
    const size = s.size || 30;
    const pages = Math.min(4, Math.max(1, Math.ceil(n / size)));
    s.page = (s.page % pages) + 1;
    const raws = await api({ method: 'ans.for_item', askid: Number(l.apiParams.askid), page: s.page });
    if (dead(l)) return;
    if (s.page === 1 && raws.length > s.size && raws.length < n) s.size = raws.length; // how many the site sends a page
    refresh(raws.filter((r) => r.objType === 'ans'), l);
  }

  /** The open question's own numbers (pins, answers). */
  async function pollQuestion(l) {
    const q = l.listParentItem;
    if (!q || q.objType !== 'ask' || !q.id) return;
    const raw = await askObject(q.id);
    if (!raw || dead(l) || !counts()) return;
    let changed = false;
    inZone(() => {
      changed = freshen(q, raw);
      if (changed) {
        try {
          l.changeDetectorRef.detectChanges();
        } catch (e) {
          // drawn at the site's next turn
        }
      }
    });
    if (changed) requestAnimationFrame(bumps);
  }

  // New answers you saw here are read: their notifications (on a question you
  // follow) aren't counted on the bell or shown as new (page-hook.js).
  const LIVE_READ_KEY = 'stipsPlusLiveRead';
  let unseenLive = [];
  function myUserId() {
    try {
      const b = JSON.parse(localStorage.getItem('stipsPlusMentionInbox') || 'null');
      return b && b.me && b.me.id ? Number(b.me.id) : 0;
    } catch (e) {
      return 0;
    }
  }
  // Does this question ring for you ("קבלת עדכונים")? Stips only asks when its
  // arrow menu opens, so we ask the same way, once in a while per question.
  const ringsOf = new Map(); // ask -> { v, at }
  async function questionRings(q, ask, me) {
    if (!q) return false;
    const owner = Number((q.itemProfile && q.itemProfile.userid) || (q.data && q.data.userid) || q.userid || 0);
    if (me && owner === me) return true;
    if (q.parameters && typeof q.parameters.notificationRegistered === 'boolean') return q.parameters.notificationRegistered;
    const c = ringsOf.get(ask);
    if (c && Date.now() - c.at < 3 * 60e3) return c.v;
    const j = await get('/api?name=smartdata.get&api_params=' + encodeURIComponent(JSON.stringify({ namespace: 'ask', unit: 'AskAdditionalData', id: Number(ask) })));
    const r = j && j.data && (j.data.results || j.data);
    const v = !!(r && r.notificationsRegistered);
    ringsOf.set(ask, { v, at: Date.now() });
    return v;
  }
  async function rememberLiveRead(l, raws) {
    if (setting('liveSeenRead', false) !== true) return;
    const me = myUserId();
    const ask = String(l.apiParams.askid);
    let rings = false;
    try {
      rings = await questionRings(l.listParentItem, ask, me);
    } catch (e) {
      rings = false;
    }
    const now = Date.now();
    const rows = raws.map((r, i) => {
      const p = (r.extra && r.extra.item_profile) || {};
      const mine = !!me && !r.data.anonflg && Number(p.userid || 0) === me;
      return { ask, ans: String(r.data.id), t: typeof r.data.time === 'string' ? r.data.time : '', at: now + i, ring: rings && !mine };
    });
    if (document.hidden) {
      unseenLive = unseenLive.concat(rows); // read once you come back to the tab
      return;
    }
    writeLiveRead(rows);
  }
  const liveWrites = new Set(); // answers shown, still being written down as seen

  /**
   * The bell's count just went up (page-hook.js holds it a moment): if the
   * open question has a new answer, show it now and write it down as seen,
   * so the count Stips is about to draw already leaves it out.
   */
  async function checkNow() {
    const now = current();
    if (!now || now.kind !== 'answers' || !now.list || now.list.isLoadingItems || document.hidden || !enabled('answers')) return false;
    for (let i = 0; busy && i < 25; i++) await new Promise((r) => setTimeout(r, 100));
    if (!busy) {
      busy = true;
      due.answers = Date.now() + every('answers');
      try {
        await pollAnswers(now.list);
      } catch (e) {
        // the next round tries again
      } finally {
        busy = false;
      }
    }
    await Promise.all([...liveWrites]);
    return true;
  }

  function writeLiveRead(rows) {
    if (!rows.length) return;
    try {
      let all = JSON.parse(localStorage.getItem(LIVE_READ_KEY) || '[]');
      if (!Array.isArray(all)) all = [];
      const now = Date.now();
      rows.forEach((x, i) => (x.at = now + i));
      localStorage.setItem(LIVE_READ_KEY, JSON.stringify(all.concat(rows).slice(-300)));
    } catch (e) {
      // they count as new, as before
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !unseenLive.length) return;
    const rows = unseenLive;
    unseenLive = [];
    writeLiveRead(rows);
  });

  function insertEnd(l, raws, go) {
    if (!raws.length || dead(l)) return;
    const added = addToList(l, raws, false);
    if (!added.length) return;
    answersArrived(l);
    const w = rememberLiveRead(l, raws).catch(() => {}); // counted as before
    liveWrites.add(w);
    w.then(() => liveWrites.delete(w));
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
      if (!first.isConnected) return;
      noteBelow(added); // those you can already see don't count
    };
    setTimeout(look, 600);
  }

  // New answers below where you are: each is "seen" once it's on screen, and
  // the button counts only the ones you haven't seen (it goes once you've
  // scrolled down to them all, without a click). Answers that come later add
  // to it; the button takes you to the first one you haven't seen.
  const unseenAns = new Set();
  let unseenIo = null;
  // seen: enough of it came into view, or you are already past it (a jump with End or the scrollbar)
  const seenEnough = (r) => r.height > 0 && r.top < innerHeight - Math.min(120, r.height / 2);
  function syncUnseen() {
    for (const n of Array.from(unseenAns)) {
      if (!n.isConnected) {
        unseenAns.delete(n);
        if (unseenIo) unseenIo.unobserve(n);
      }
    }
    if (!unseenAns.size) {
      if (pillFor && pillFor.kind === 'answers' && pillFor.unseen) hidePill();
      return;
    }
    showPill('answers', unseenAns.size, true, () => {
      const first = Array.from(unseenAns).sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0];
      clearUnseen();
      if (first && first.isConnected) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    pillFor.unseen = true;
  }
  function clearUnseen() {
    unseenAns.clear();
    if (unseenIo) unseenIo.disconnect();
  }
  function onSeenCheck() {
    let changed = false;
    for (const n of Array.from(unseenAns)) {
      if (!n.isConnected || seenEnough(n.getBoundingClientRect())) {
        unseenAns.delete(n);
        if (unseenIo) unseenIo.unobserve(n);
        changed = true;
      }
    }
    if (changed) syncUnseen();
  }
  function noteBelow(nodes) {
    if (!unseenIo && typeof IntersectionObserver === 'function') {
      // several steps, so a tall answer counts once enough of it is in view
      unseenIo = new IntersectionObserver(onSeenCheck, { threshold: [0, 0.25, 0.5, 1] });
    }
    for (const n of nodes) {
      if (!n || !n.isConnected || seenEnough(n.getBoundingClientRect())) continue;
      unseenAns.add(n);
      if (unseenIo) unseenIo.observe(n);
    }
    syncUnseen();
  }
  // in case a browser has no IntersectionObserver, or the page scrolls inside a box
  addEventListener('scroll', () => unseenAns.size && requestAnimationFrame(onSeenCheck), { passive: true, capture: true });

  // ---------------------------------------------------------------- home ---

  let home = { maxId: 0, count: 0 };
  async function pollHome() {
    const raws = await api({ method: 'ask.new', safe_filter: true, page: 1 });
    refresh(raws); // the questions shown under each topic
    if (!enabled('home')) return;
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
    const wrap = el('div', 'textWrapper', box);
    const text = el('div', 'text', wrap);
    String(d.a || '')
      .trim()
      .split('\n')
      .forEach((line, i) => {
        if (i) el('br', '', text);
        text.appendChild(document.createTextNode(line));
      });
    // the answer's own link ("צירוף קישור"), the way this page shows it
    const url = String(d.link1 || '').trim();
    if (/^https?:\/\/\S+$/i.test(url)) {
      const a = el('a', '', el('li', '', el('ul', '', el('div', 'answer-links', wrap))));
      a.href = url;
      a.target = '_blank';
      a.rel = 'nofollow noopener noreferrer';
      a.textContent = String(d.link1name || '').trim() || url;
    }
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
    setTimeout(() => noteBelow(added), 300);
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
    if (notesAlive()) return { kind: 'notifications', list: null };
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

  /** The looks this place needs, each with its own pace: [name, run]. */
  function jobsFor(now) {
    if (now.plain) return enabled('answers') ? [['answers', () => pollPlain(now.plain)]] : [];
    if (now.kind === 'home') return enabled('home') || counts() ? [['home', pollHome]] : [];
    if (now.kind === 'notifications') return enabled('notifications') ? [['notifications', pollNotifications]] : [];
    const l = now.list;
    if (now.kind === 'answers') {
      const out = [];
      if (enabled('answers')) out.push(['answers', () => pollAnswers(l)]);
      if (counts()) out.push(['votes', () => pollVotes(l)], ['question', () => pollQuestion(l)]);
      return out;
    }
    return enabled(now.kind) || counts() ? [[now.kind, () => pollTop(l, now.kind)]] : [];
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
      clearUnseen();
      if (now && now.kind === 'home') home = { maxId: 0, count: 0 };
      const soon = Date.now() + (now && (now.kind === 'home' || now.plain) ? 0 : FIRST);
      for (const k of Object.keys(due)) delete due[k];
      for (const job of Object.keys(EVERY)) due[job] = soon + (job === 'votes' ? 4e3 : job === 'question' ? 9e3 : 0);
      setTimeout(noteNumbers, FIRST);
    }
    if (!now) return;
    // still loading its first page (a question with no answers yet is fine: its first answer counts)
    if (now.list && (now.list.isLoadingItems || (!now.list.items.length && now.kind !== 'answers'))) return;
    const jobs = jobsFor(now);
    if (!jobs.length) return;
    // the one that has waited longest past its time (one request at a time)
    const t = Date.now();
    let pick = null;
    for (const j of jobs) {
      const d = due[j[0]] || 0;
      if ((force || d <= t) && (!pick || d < (due[pick[0]] || 0))) pick = j;
    }
    if (!pick) return;
    due[pick[0]] = t + every(pick[0]);
    busy = true;
    try {
      await pick[1]();
    } catch (e) {
      // the site changed or the network failed: try again next time
    } finally {
      busy = false;
    }
  }

  setInterval(tick, 2000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) setTimeout(() => tick(true), 800);
  });

  root.StipsLive = { catchZone, onList: (fn) => listHooks.push(fn), checkNow, inZone, dead, unseen: () => unseenAns.size, noteBelow, plainAnswer, tick: () => tick(true), current, lists, grids, words, plain, refresh, zone: () => (ngZone ? ngZone.name : ""), busy: () => busy };
})(typeof window !== 'undefined' ? window : globalThis);
