/*
 * Stips++ — saved questions and answers, the "ללא תשובות" tab, your pins in
 * color, and the quote of a chat reply. Runs in the page's own world, from
 * the very start, next to live.js: everything here is done through Stips's own
 * parts, so it looks and works like the rest of the site.
 *
 *   saving      "שמירה" in the menu of the arrow of a question or an answer
 *               (Stips's own menu, one more line). Kept on this device only
 *               (saved-format.js).
 *   שמרתי       one more tab in שאלות > שלי, next to שאלתי / עניתי / נעצתי,
 *               with two tabs inside: שאלות and תשובות. Stips's own list
 *               draws them; a saved answer says which question it answers,
 *               and a tap opens that question at the answer.
 *   ללא תשובות  a tab next to "חדשות": the same list, only the questions no
 *               one answered yet. live.js keeps it fresh like "חדשות" (and a
 *               question leaves it once it's answered).
 *   pins        the questions you pinned show their pin in green (the theme's
 *               color) in every list. Stips already marks them, it just
 *               doesn't color the mark; and a pin from double-tap (quick.js)
 *               is sent here the way Stips sends its own.
 *   chat quote  chat-reply.js says what is quoted (<html data-stx-chat-quote>);
 *               the line goes in front of the message when Stips sends it.
 *
 * Settings (stipsPlusSettings): savedItems, noAnswersTab, pinnedMark, chatReply.
 */
(function (root) {
  'use strict';
  if (root.__stipsPlusLists || typeof window === 'undefined' || window.top !== window) return;
  root.__stipsPlusLists = true;
  const SF = root.StipsSavedFormat;
  if (!SF) return;

  // ------------------------------------------------------------ settings ---

  const DEF = { savedItems: true, noAnswersTab: true, pinnedMark: true, chatReply: true };
  function setting(k) {
    try {
      const s = JSON.parse(localStorage.getItem('stipsPlusSettings') || '{}') || {};
      return Object.prototype.hasOwnProperty.call(s, k) ? s[k] : DEF[k];
    } catch (e) {
      return DEF[k];
    }
  }
  const on = (k) => setting(k) !== false;

  /** Calls fn(obj) when obj first gets the property `name` (only the site's own objects set these). */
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
      // can't watch: the site works as before
    }
  }

  const live = () => root.StipsLive || null;
  const inZone = (fn) => (live() && live().inZone ? live().inZone(fn) : fn());
  const lists = () => ((live() && live().lists) || []).filter((l) => l && !(live().dead && live().dead(l)) && Array.isArray(l.items));

  const services = { objects: null, dialogs: null };
  let Obs = null; // rxjs Observable, found on the site's own objects

  /** The site's Observable class (EventEmitter -> Subject -> Observable). */
  function findObs(sample) {
    let p = sample && Object.getPrototypeOf(sample);
    while (p && p !== Object.prototype) {
      if (typeof p.pipe === 'function' && typeof p.subscribe === 'function' && !('next' in p) && p.constructor && p.constructor.prototype === p) return p.constructor;
      p = Object.getPrototypeOf(p);
    }
    return null;
  }
  /** An Observable that gives `value` once, a moment later (inside the site's zone). */
  function later(value) {
    return new Obs((sub) => {
      const t = setTimeout(() => {
        sub.next(value);
        sub.complete();
      }, 0);
      return () => clearTimeout(t);
    });
  }

  // --------------------------------------------------------------- times ---

  /** "5 דקות" from when it was written (a saved one keeps the site's text from the day it was saved). */
  function timeText(t, old) {
    const TF = root.StipsTimeFormat;
    if (!TF || !t) return old;
    const s = TF.age(t);
    if (!(s >= 0)) return old;
    const a = TF.agoText(s);
    if (a) return a;
    const d = Math.floor(s / 86400);
    if (d < 2) return 'יום';
    if (d < 31) return d + ' ימים';
    const l = TF.label(t);
    return l ? l.short : old;
  }

  // ---------------------------------------------------------------- pins ---

  const pins = new Map(); // question id -> pinned by me (true / false)
  function notePin(id, yes) {
    id = Number(id);
    if (!id) return;
    pins.set(id, !!yes);
    paintSoon();
  }

  function PinApi() {}
  PinApi.prototype.apiName = function () {
    return 'item.add_pin';
  };
  PinApi.prototype.getApiParams = function (p) {
    return p;
  };

  // Every question the site has made an object for, wherever it shows it: the
  // lists, the homepage's topics, "שאלות חמות", an open question.
  const asksById = new Map(); // question id -> [WeakRef(item)]
  function noteAsk(it) {
    if (typeof WeakRef === 'undefined') return;
    const id = Number(it.id);
    const a = (asksById.get(id) || []).filter((r) => r.deref());
    a.push(new WeakRef(it));
    asksById.set(id, a);
    if (asksById.size > 1200) {
      for (const [k, refs] of asksById) if (!refs.some((r) => r.deref())) asksById.delete(k);
    }
  }
  const askItems = (id) => (asksById.get(Number(id)) || []).map((r) => r.deref()).filter(Boolean);

  /** Marks a question as pinned (or not) by you in everything the site shows. */
  function showPinned(id, yes) {
    for (const it of askItems(id)) {
      if ((it.userPinned === 1) === yes) continue;
      it.userPinned = yes ? 1 : 0;
      it.pinCount = Math.max(0, (Number(it.pinCount) || 0) + (yes ? 1 : -1));
    }
    for (const l of lists()) {
      if (!l.itemsKeys || l.itemsKeys[id + '-ask'] === undefined) continue;
      try {
        l.changeDetectorRef.detectChanges();
      } catch (err) {
        // drawn at the site's next turn
      }
    }
    notePin(id, yes);
  }

  function signedIn() {
    try {
      return !!localStorage.getItem('ng2-webstorage|userservice.appuser_a_token');
    } catch (e) {
      return true;
    }
  }

  // quick.js: a double tap on a question pins it, the way Stips's pin button
  // does. It answers with "stx:quick-pinned" { id, state }: 'sent', then
  // 'failed' only if Stips refused; 'signin' / 'off' when nothing was sent.
  const pinsOnWay = new Set();
  window.addEventListener('stx:quick-pin', (e) => {
    const id = Number(e && e.detail);
    if (!id) return;
    const say = (state) => window.dispatchEvent(new CustomEvent('stx:quick-pinned', { detail: JSON.stringify({ id, state }) }));
    if (pins.get(id) === true || pinsOnWay.has(id)) return say('sent');
    const os = services.objects;
    if (!signedIn()) return say('signin');
    if (!os || typeof os.getDataObject !== 'function') return say('off');
    inZone(() => {
      const failed = (err) => {
        pinsOnWay.delete(id);
        // Stips's own reader says this for an answer with nothing in it: the pin is in
        if (err && err.message === 'getDataObject error') return;
        inZone(() => showPinned(id, false));
        say('failed');
      };
      pinsOnWay.add(id);
      showPinned(id, true);
      say('sent');
      try {
        os.getDataObject(PinApi, { id, minus: false }).subscribe(() => pinsOnWay.delete(id), failed);
      } catch (err) {
        failed(err);
      }
    });
  });

  // Stips's service for asking its API: caught as it's made, so it's here on
  // every page (the homepage has no list to take it from)
  trap('dataToItemService', (s) => {
    if (typeof s.getDataObject !== 'function' || typeof s.getList !== 'function') return;
    services.objects = s;
    patchServices(s, s.dataToItemService);
  });

  // ------------------------------------------------- the site's services ---

  function patchServices(os, d2i) {
    const P = os && Object.getPrototypeOf(os);
    if (P && !P.__stxLists && typeof P.getList === 'function') {
      P.__stxLists = true;
      const getList = P.getList;
      P.getList = function (params) {
        try {
          if (Obs && params && params.stx_noans) return noAnsPage(this, getList, params);
          if (Obs && params && params.filter_section_name === 'saved' && params.method === 'ask.user_activity') return savedPage(params);
        } catch (e) {
          // as the site asked
        }
        return getList.apply(this, arguments);
      };
      const getData = P.getDataObject;
      if (typeof getData === 'function') {
        P.getDataObject = function (cls, params) {
          try {
            // Stips's own pin button (and ours): remember what's pinned now
            if (cls !== PinApi && params && new cls().apiName() === 'item.add_pin') notePin(params.id, !params.minus);
          } catch (e) {
            // not ours to know
          }
          return getData.apply(this, arguments);
        };
      }
    }
    const D = d2i && Object.getPrototypeOf(d2i);
    if (D && !D.__stxLists && typeof D.omniObjectToItemObject === 'function') {
      D.__stxLists = true;
      const toItem = D.omniObjectToItemObject;
      D.omniObjectToItemObject = function (o) {
        const it = toItem.apply(this, arguments);
        try {
          // (runs in the site's zone: on the homepage nothing else tells live.js which one it is)
          if (live() && live().catchZone) live().catchZone();
          if (it && it.objType === 'ask' && it.id) {
            noteAsk(it);
            // a pin still on its way isn't in what the site just sent
            if (it.userPinned !== undefined) {
              if (pinsOnWay.has(Number(it.id)) && it.userPinned !== 1) {
                it.userPinned = 1;
                it.pinCount = (Number(it.pinCount) || 0) + 1;
              }
              pins.set(Number(it.id), it.userPinned === 1);
            }
          }
        } catch (e) {
          // fine
        }
        return it;
      };
    }
  }

  function onList(l) {
    if (!Obs) Obs = findObs(l.onFirstLoad);
    if (!services.objects) services.objects = l.objectsService;
    patchServices(l.objectsService, l.dataToItemService);
    // the "שמרתי" list: its own words when it's empty
    setTimeout(() => {
      if (l.apiParams && l.apiParams.filter_section_name === 'saved') l.noResultsMsg = emptyText(savedKind());
    }, 0);
  }
  (function hook(n) {
    if (live() && live().onList) return live().onList(onList);
    if (n < 50) setTimeout(() => hook(n + 1), 20);
  })(0);

  // ---------------------------------------------------- "ללא תשובות" tab ---

  // A question shows here once it is 2 minutes old and still has no answer (a
  // younger one comes in by itself when it gets there: live.js, StipsLive.noAnsReady).
  const NOANS_AGE = 120;
  const TF = root.StipsTimeFormat;
  function noAnsReady(d) {
    if (!d || Number(d.answer_count) !== 0) return false;
    const a = TF && d.time ? TF.age(d.time) : NaN;
    return !(a < NOANS_AGE); // a time it can't read: shown
  }

  const noAns = { next: 1, seen: new Set(), done: false };
  // Stips ends a list for good on the first empty page, and most questions get an
  // answer fast: so one page here reads "חדשות" until it has a full page, or a few
  // at least, and only comes back empty at the real end (or very far back).
  const NOANS_PAGE = 12; // questions to a page here
  const NOANS_MIN = 3; // ...or at least these, when they are rare
  const NOANS_READ = 6; // pages of "חדשות" read for that
  const NOANS_FAR = 12; // ...and when fewer were found, up to these
  function noAnsPage(os, getList, params) {
    const want = Number(params.page) || 1;
    if (want <= 1) {
      noAns.next = 1;
      noAns.seen = new Set();
      noAns.done = false;
    }
    const base = Object.assign({}, params);
    delete base.stx_noans;
    return new Obs((sub) => {
      const out = [];
      let tries = 0;
      let stop = false;
      const enough = () => out.length >= NOANS_PAGE || (out.length >= NOANS_MIN && tries >= NOANS_READ) || tries >= NOANS_FAR;
      const step = () => {
        if (stop) return;
        if (noAns.done || enough()) {
          sub.next(out);
          sub.complete();
          return;
        }
        tries++;
        // one at a time, and gently after the first few (Stips limits how fast)
        const go = () => getList.call(os, Object.assign({}, base, { page: noAns.next++ })).subscribe(
          (arr) => {
            if (!arr || !arr.length) noAns.done = true;
            for (const o of arr || []) {
              const d = o && o.data;
              if (!d) continue;
              if (d.eof) {
                noAns.done = true;
                continue;
              }
              if (noAns.seen.has(d.id)) continue;
              noAns.seen.add(d.id);
              if (noAnsReady(d)) out.push(o);
            }
            step();
          },
          (err) => {
            if (out.length) {
              sub.next(out);
              sub.complete();
            } else sub.error(err);
          }
        );
        if (tries <= 3) go();
        else setTimeout(go, 250);
      };
      step();
      return () => {
        stop = true;
      };
    });
  }

  // ------------------------------------------------------ the tabs config ---

  trap('sectionsConfig', (c) => {
    const P = Object.getPrototypeOf(c);
    if (!P || P.__stxTabs || typeof P.getSectionsConfig !== 'function') return;
    P.__stxTabs = true;
    const orig = P.getSectionsConfig;
    P.getSectionsConfig = function () {
      const cfg = orig.apply(this, arguments);
      try {
        addTabs(cfg);
      } catch (e) {
        // the site's tabs as they are
      }
      return cfg;
    };
  });

  function addTabs(cfg) {
    const main = cfg && cfg.ask && cfg.ask.main;
    if (!main || !Array.isArray(main.subsections)) return;
    const subs = main.subsections;
    if (on('noAnswersTab') && !subs.some((s) => s.name === 'noans')) {
      const at = subs.findIndex((s) => s.name === 'new');
      subs.splice(at + 1, 0, {
        name: 'noans',
        apiParams: { method: 'ask.new', stx_noans: 1 },
        title: 'ללא תשובות',
        meta: { title: 'שאלות ללא תשובות' },
      });
    }
    const me = subs.find((s) => s.name === 'me');
    if (on('savedItems') && me && Array.isArray(me.filterSections) && !me.filterSections.some((f) => f.name === 'saved')) {
      me.filterSections.push({ name: 'saved', title: 'שמרתי' });
    }
  }

  // ---------------------------------------------------------- saving ---

  const KIND_KEY = 'stipsPlusSavedKind';
  function savedKind() {
    try {
      return localStorage.getItem(KIND_KEY) === 'ans' ? 'ans' : 'ask';
    } catch (e) {
      return 'ask';
    }
  }
  const emptyText = (k) => (k === 'ans' ? 'עוד לא שמרת תשובות. אפשר לשמור תשובה מהחץ שלה.' : 'עוד לא שמרת שאלות. אפשר לשמור שאלה מהחץ שלה.');

  // Stips's menu of the arrow of a question or an answer (app-item-editor)
  trap('hideDeletedItemWithoutAdminMsgFlg', (c) => {
    if (c.objectsService && !services.objects) services.objects = c.objectsService;
    if (c.dialogsService) services.dialogs = c.dialogsService;
    const P = Object.getPrototypeOf(c);
    if (!P || P.__stxSave || typeof P.loadItemViewActionsMenuConfig !== 'function') return;
    P.__stxSave = true;
    const orig = P.loadItemViewActionsMenuConfig;
    P.loadItemViewActionsMenuConfig = function () {
      const r = orig.apply(this, arguments);
      try {
        addSaveAction(this);
      } catch (e) {
        // the menu as Stips made it
      }
      return r;
    };
  });

  function addSaveAction(c) {
    const it = c.item;
    const cfg = c.itemViewActionsMenuConfig;
    if (!on('savedItems') || !it || !cfg || !Array.isArray(cfg.actions)) return;
    const kind = it.objType;
    if (kind !== 'ask' && kind !== 'ans') return;
    if (typeof it.isActive === 'function' && !it.isActive()) return;
    if (!it.omniObject || !it.omniObject.data) return;
    const saved = SF.has(SF.load(), kind, it.id);
    cfg.actions.push({
      label: saved ? 'הסרה מהשמורים' : 'שמירה',
      icon: saved ? 'bookmark' : 'bookmark_border',
      active: saved,
      click: () => toggleSaved(c),
    });
  }

  /** The question an answer belongs to: { askid, q } */
  function questionOf(it) {
    const p = it.listParentItem;
    const raw = it.omniObject && it.omniObject.data;
    let askid = (p && p.objType === 'ask' && p.id) || (raw && raw.askid) || 0;
    if (!askid) {
      const m = location.pathname.match(/^\/ask\/(\d+)/);
      askid = m ? Number(m[1]) : 0;
    }
    let q = p && p.objType === 'ask' && p.title ? String(p.title) : '';
    if (!q) {
      const h = document.querySelector('app-item-screen .page-item-card h1, app-item-screen .page-item-card .title');
      q = h ? h.textContent : '';
    }
    return { askid: Number(askid), q: q.replace(/<[^>]*>/g, ' ') };
  }

  function toggleSaved(c) {
    const it = c.item;
    const kind = it.objType;
    const s = SF.load();
    const was = SF.has(s, kind, it.id);
    if (was) SF.remove(s, kind, it.id);
    else SF.add(s, kind, it.omniObject, kind === 'ans' ? questionOf(it) : null);
    const ok = SF.save(s);
    try {
      c.loadItemViewActionsMenuConfig();
    } catch (e) {
      // the menu says it next time
    }
    const what = kind === 'ask' ? 'השאלה' : 'התשובה';
    const text = !ok ? 'לא הצלחתי לשמור. אין מקום בדפדפן' : was ? what + ' הוסרה מהשמורים' : what + ' נשמרה · בשאלות > שלי > שמרתי';
    try {
      // Stips's own colors: green for done (as "the answer was sent"), red to remove or fail
      (c.dialogsService || services.dialogs).showSnackBar(text, { type: ok && !was ? 'success' : 'alert' });
    } catch (e) {
      // saved all the same
    }
    reloadSaved();
  }

  function savedPage(params) {
    const kind = savedKind();
    const page = Number(params.page) || 1;
    const s = SF.load();
    const out =
      page > 1
        ? []
        : s[kind].map((e) => {
            const r = JSON.parse(JSON.stringify(e.raw));
            r.meta = r.meta || {};
            if (r.meta.active === undefined) r.meta.active = true;
            r.extra = r.extra || {};
            r.extra.hebrew_time = timeText(r.data.time, r.extra.hebrew_time);
            if (kind === 'ask' && pins.has(Number(r.data.id))) r.data.user_pinned = pins.get(Number(r.data.id)) ? 1 : 0;
            return r;
          });
    return later(out);
  }

  /** The "שמרתי" list on screen, drawn again (after a save, or the other inner tab). */
  function reloadSaved() {
    const l = lists().find((x) => x.apiParams && x.apiParams.filter_section_name === 'saved');
    if (!l || typeof l.reloadItemsList !== 'function') return;
    inZone(() => {
      try {
        l.clearListItems();
        l.finalPageFlg = false;
        l.noResultsFlg = false;
        l.noResultsMsg = emptyText(savedKind());
        l.infiniteScollVisibleItemIndex = l.itemsInFirstPage || 12;
        l.reloadItemsList({ clearListBeforeReload: true }).subscribe();
      } catch (e) {
        // shown next time the tab opens
      }
    });
  }

  // ------------------------------------------------------- page drawing ---

  // Stips opens a question (or a chat) in a layer over the page, and the address
  // changes; the page stays under it. So "where am I" is the page under the layer.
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
        setTimeout(() => paintSoon(0), 450);
      }
      if (Date.now() - waitSince < 400) return basePath;
    }
    waitPath = '';
    basePath = p;
    return basePath;
  }
  const onSavedTab = () => /^\/explore\/me\/saved\/?$/.test(pagePath());
  const el = (tag, cls) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  };

  function paintSavedTabs() {
    const old = document.querySelector('.stx-saved-tabs');
    if (!onSavedTab() || !on('savedItems')) {
      if (old) old.remove();
      return;
    }
    const host = document.querySelector('app-list-screen .item-list, .screen-content-container .item-list');
    if (!host) return;
    const s = SF.load();
    const kind = savedKind();
    let bar = old;
    if (!bar || bar.parentNode !== host) {
      if (old) old.remove();
      bar = el('div', 'stx-saved-tabs');
      bar.setAttribute('role', 'tablist');
      bar.setAttribute('data-stx', 'saved');
      for (const [k, label] of [
        ['ask', 'שאלות'],
        ['ans', 'תשובות'],
      ]) {
        const b = el('button', 'stx-st');
        b.type = 'button';
        b.setAttribute('role', 'tab');
        b.dataset.k = k;
        const t = el('span');
        t.textContent = label;
        const n = el('span', 'stx-st-n');
        b.append(t, n);
        b.addEventListener('click', () => {
          if (savedKind() === k) return;
          try {
            localStorage.setItem(KIND_KEY, k);
          } catch (e) {
            // this visit only
          }
          paintSavedTabs();
          reloadSaved();
        });
        bar.appendChild(b);
      }
      const note = el('div', 'stx-saved-note');
      const ic = el('span', 'material-icons');
      ic.textContent = 'devices';
      ic.setAttribute('aria-hidden', 'true');
      const say = el('span');
      say.textContent = 'מה ששמרת נמצא רק במכשיר הזה, ולא עובר למכשירים אחרים';
      note.append(ic, say);
      bar.appendChild(note);
      host.insertBefore(bar, host.firstChild);
    }
    for (const b of bar.querySelectorAll('.stx-st')) {
      const sel = b.dataset.k === kind;
      b.classList.toggle('stx-on', sel);
      b.setAttribute('aria-selected', sel ? 'true' : 'false');
      const n = s[b.dataset.k].length;
      b.querySelector('.stx-st-n').textContent = n ? String(n) : '';
    }
  }

  // the text of a post, as compared between the page and the site's object
  function norm(s) {
    const E = root.StipsEmoji;
    const R = root.StipsRepeat;
    let t = String(s || '');
    try {
      if (E) t = E.decode(t);
      if (R) t = R.decode(t);
    } catch (e) {
      // as it is
    }
    return t.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  }

  function goToAnswer(askid, id) {
    try {
      sessionStorage.setItem('stipsPlusGoTo', JSON.stringify({ ask: Number(askid), ans: Number(id), at: Date.now() }));
    } catch (e) {
      // it opens at the top
    }
    // after this tap is over: on a phone, Stips closes a layer on a tap outside it,
    // and the tap that opened it would count as one
    setTimeout(() => window.dispatchEvent(new CustomEvent('stx:navigate', { detail: '/ask/' + Number(askid) })), 0);
  }

  /** In "שמרתי > תשובות": which question each answer answers, and a tap opens it there. */
  function paintSavedAnswers() {
    if (!onSavedTab() || savedKind() !== 'ans') return;
    const entries = SF.load().ans;
    if (!entries.length) return;
    const cards = Array.from(document.querySelectorAll('app-list-screen app-item-list app-item, .screen-content-container app-item-list app-item'));
    const used = new Set();
    cards.forEach((card, i) => {
      if (card.querySelector('.stx-saved-q')) return;
      const sec = card.querySelector('.content section, section');
      const txt = norm(sec ? sec.textContent : '');
      let e = txt ? entries.find((x) => !used.has(x.id) && norm(x.raw.data.a) === txt) : null;
      if (!e) e = entries[i] && !used.has(entries[i].id) ? entries[i] : null;
      if (!e) return;
      used.add(e.id);
      const at = card.querySelector('.item-card') || card.firstElementChild;
      if (!at) return;
      const head = el('a', 'stx-saved-q');
      head.href = '/ask/' + e.askid;
      head.setAttribute('data-stx', 'saved');
      head.innerHTML = '<span class="material-icons" aria-hidden="true">forum</span>';
      const lab = el('span', 'stx-saved-ql');
      lab.textContent = 'תשובה לשאלה:';
      const q = el('span', 'stx-saved-qt');
      q.textContent = e.q || 'לשאלה';
      head.append(lab, q);
      at.insertBefore(head, at.firstChild);
      card.classList.add('stx-saved-ans');
      card.dataset.stxAsk = String(e.askid);
      card.dataset.stxAns = String(e.id);
    });
  }

  document.addEventListener(
    'click',
    (e) => {
      const card = e.target.closest && e.target.closest('app-item.stx-saved-ans');
      if (!card || !onSavedTab()) return;
      // the votes, the name, a link inside the answer: theirs
      if (!e.target.closest('.stx-saved-q') && e.target.closest('a, button, app-item-votes, app-item-profile, app-actions-menu, input, textarea, video, iframe')) return;
      e.preventDefault();
      e.stopPropagation();
      goToAnswer(card.dataset.stxAsk, card.dataset.stxAns);
    },
    true
  );

  /** After a saved answer was tapped: the question opened; find the answer and go to it. */
  function paintGoTo() {
    let g = null;
    try {
      g = JSON.parse(sessionStorage.getItem('stipsPlusGoTo') || 'null');
    } catch (e) {
      g = null;
    }
    if (!g) return;
    const drop = () => sessionStorage.removeItem('stipsPlusGoTo');
    if (!g.at || Date.now() - g.at > 25e3) return drop();
    const m = location.pathname.match(/^\/ask\/(\d+)/);
    if (!m || Number(m[1]) !== g.ask) return;
    const l = lists().find((x) => x.apiParams && x.apiParams.method === 'ans.for_item' && Number(x.apiParams.askid) === g.ask);
    if (!l || l.isLoadingItems) return paintSoon(300);
    const idx = l.items.findIndex((it) => it && Number(it.id) === g.ans);
    if (idx < 0) {
      if (l.finalPageFlg) return drop(); // it isn't there any more
      inZone(() => l.loadMoreItems());
      return paintSoon(400);
    }
    if (idx >= l.infiniteScollVisibleItemIndex) {
      inZone(() => {
        l.infiniteScollVisibleItemIndex = idx + 6;
        l.pushViewChange();
      });
      return paintSoon(200);
    }
    const cards = Array.from(document.querySelectorAll('app-item-screen app-item-list app-item'));
    if (!cards.length) return paintSoon(200);
    const want = norm(l.items[idx].omniObject && l.items[idx].omniObject.data && l.items[idx].omniObject.data.a);
    let shown = 0;
    for (let i = 0; i < idx; i++) if (!(l.hiddenItemsIndex && l.hiddenItemsIndex[i])) shown++;
    const card = (want && cards.find((c) => norm((c.querySelector('.content section') || c).textContent) === want)) || cards[shown];
    if (!card) return paintSoon(200);
    drop();
    // quick.js shows it (and opens its thread when it's a reply that is folded)
    document.querySelectorAll('[data-stx-goto]').forEach((n) => n.removeAttribute('data-stx-goto'));
    card.setAttribute('data-stx-goto', '1');
    window.dispatchEvent(new CustomEvent('stx:goto-answer'));
  }

  /** Your pins in color: Stips marks some ("pinned"); the rest from what we know. */
  function paintPins() {
    if (!on('pinnedMark')) return;
    for (const i of document.querySelectorAll('i.app-icon-pin')) {
      if (i.closest('.pin-area')) continue; // the question's own big pin button: Stips colors it
      let yes = i.classList.contains('pinned');
      if (!yes) {
        const host = i.closest('app-item, .item-card, a[href*="/ask/"]');
        const a = host && (host.matches('a[href*="/ask/"]') ? host : host.querySelector('a[href*="/ask/"]'));
        const m = a && (a.getAttribute('href') || '').match(/\/ask\/(\d+)/);
        yes = !!(m && pins.get(Number(m[1])) === true);
      }
      i.classList.toggle('stx-pinned', yes);
      const box = i.parentElement;
      if (box) box.classList.toggle('stx-pinned-box', yes);
    }
  }

  let painting = 0;
  /**
   * "ללא תשובות" on a wide screen: a few cards in a grid may not fill it, and Stips
   * loads more only on a scroll. So while there is nothing to scroll, it loads more.
   */
  let fillAt = -1;
  let fillList = null;
  let fills = 0;
  const FILLS = 3; // at most, for one visit: then a scroll loads more, as anywhere
  function fillNoAns() {
    const live = root.StipsLive;
    if (!live || !live.lists) return;
    const l = live.lists.find((x) => x && x.apiParams && x.apiParams.stx_noans && !live.dead(x));
    if (!l || l.finalPageFlg || l.isLoadingItems || typeof l.loadMoreItems !== 'function') return;
    if (l !== fillList) {
      fillList = l;
      fills = 0;
      fillAt = -1;
    }
    if (fills >= FILLS) return;
    const n = (l.items || []).length;
    if (!n || n === fillAt) return; // once for each page that came
    const card = document.querySelector('app-item-list app-item');
    if (!card) return;
    let sc = card.parentElement;
    while (sc && sc !== document.body) {
      const o = getComputedStyle(sc).overflowY;
      if ((o === 'auto' || o === 'scroll') && sc.scrollHeight > sc.clientHeight + 1) break;
      sc = sc.parentElement;
    }
    if (!sc || sc === document.body) sc = document.scrollingElement || document.documentElement;
    if (sc.scrollHeight - sc.clientHeight - sc.scrollTop > 400) return; // room to scroll
    fillAt = n;
    fills++;
    live.inZone(() => l.loadMoreItems());
  }

  function paint() {
    painting = 0;
    try {
      paintSavedTabs();
      paintSavedAnswers();
      paintGoTo();
      paintPins();
      fillNoAns();
    } catch (e) {
      // next time
    }
  }
  function paintSoon(ms) {
    if (painting) return;
    painting = setTimeout(paint, ms || 120);
  }
  function start() {
    new MutationObserver(() => paintSoon()).observe(document.body, { childList: true, subtree: true });
    paintSoon();
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
  window.addEventListener('storage', (e) => {
    if (e.key === SF.KEY || e.key === KIND_KEY) paintSoon();
  });

  // --------------------------------------------------- the chat quote line ---

  // Stips's message bar turns what was written into the text it sends
  // (htmlMessageToTextMessage, only used for that): the quote goes first.
  trap('emojiSelectorActivated', (c) => {
    const P = Object.getPrototypeOf(c);
    if (!P || P.__stxQuote || typeof P.htmlMessageToTextMessage !== 'function') return;
    P.__stxQuote = true;
    const orig = P.htmlMessageToTextMessage;
    P.htmlMessageToTextMessage = function () {
      const t = orig.apply(this, arguments);
      try {
        return withQuote(t);
      } catch (e) {
        return t;
      }
    };
  });

  function withQuote(t) {
    const de = document.documentElement;
    const raw = de.getAttribute('data-stx-chat-quote');
    if (!raw || typeof t !== 'string' || !t.trim() || !on('chatReply')) return t;
    let q = null;
    try {
      q = JSON.parse(raw);
    } catch (e) {
      q = null;
    }
    de.removeAttribute('data-stx-chat-quote');
    if (!q || q.path !== location.pathname || typeof q.line !== 'string' || !q.line) return t;
    setTimeout(() => window.dispatchEvent(new CustomEvent('stx:chat-quote-used')), 0);
    return q.line + '\n' + t;
  }

  root.StipsLists = { pins, goToAnswer, reloadSaved, savedKind, noAnsReady };
})(typeof window !== 'undefined' ? window : globalThis);
