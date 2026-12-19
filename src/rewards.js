/*
 * Stips++ — the flower path: rewards for your Stips flowers.
 *
 * What each number of flowers unlocks is in rewards-format.js. This file
 * keeps what you claimed, knows your flower count, and draws the path
 * itself: a line of rewards like a game's season pass, with a live preview
 * of each one, a claim button and a red number for rewards waiting for you.
 *
 * Your flowers are Stips's own count, which the page hook keeps from the
 * site's answers (stipsPlusMentionInbox: me.flowers). Claims are kept per
 * Stips account (localStorage, and the browser's sync storage where there is
 * one), never in your profile. Nobody else needs them: every Stips++ checks
 * a look against its owner's flowers by itself (profile.js).
 *
 * API (globalThis.StipsRewards): flowers(), known(), eligible(id), claimed(id),
 * usable(id), state(id), claimable(), count(), claim(id), adopt(style),
 * open(focusId), onChange(fn), dot(node).
 */
(function () {
  'use strict';

  const RF = globalThis.StipsRewardsFormat;
  if (!RF || globalThis.StipsRewards) return;

  const INBOX_KEY = 'stipsPlusMentionInbox';
  const KEY = 'stipsPlusRewards'; // { uid: { claimed: { rewardId: at } } }
  const SYNC = (() => {
    try {
      const c = globalThis.chrome;
      return c && c.storage && c.storage.sync && typeof c.storage.sync.get === 'function' ? c.storage.sync : null;
    } catch (e) {
      return null;
    }
  })();

  // ------------------------------------------------------------- state ---

  let me = { id: 0, name: '', flowers: null };
  let all = readAll();
  const subs = new Set();

  function readMe() {
    try {
      const b = JSON.parse(localStorage.getItem(INBOX_KEY) || 'null');
      const m = b && b.me;
      const f = m && m.flowers != null && Number.isFinite(Number(m.flowers)) ? Number(m.flowers) : null;
      return { id: m && m.id ? Number(m.id) : 0, name: (m && m.name) || '', flowers: f };
    } catch (e) {
      return { id: 0, name: '', flowers: null };
    }
  }
  function readAll() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }
  function writeAll() {
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch (e) {
      // full: claims stay for this page
    }
    if (SYNC && me.id) {
      try {
        SYNC.set({ [KEY + ':' + me.id]: mine() }, () => void (globalThis.chrome.runtime && globalThis.chrome.runtime.lastError));
      } catch (e) {
        // the add-on was updated or removed while the page stayed open
      }
    }
  }
  const mine = () => {
    if (!me.id) return { claimed: {} };
    const m = all[me.id] || (all[me.id] = { claimed: {} });
    if (!m.claimed) m.claimed = {};
    return m;
  };

  /** Claims from the browser's sync storage join the ones here (never removed). */
  function pullSync() {
    if (!SYNC || !me.id) return;
    const k = KEY + ':' + me.id;
    try {
      SYNC.get(k, (got) => {
        const theirs = got && got[k] && got[k].claimed;
        if (!theirs) return;
        const m = mine();
        let added = false;
        for (const id of Object.keys(theirs)) {
          if (!m.claimed[id] && RF.rewardById(id)) {
            m.claimed[id] = theirs[id];
            added = true;
          }
        }
        if (added) {
          writeAll();
          changed();
        }
      });
    } catch (e) {
      // no sync here
    }
  }

  let lastSig = '';
  function check() {
    const m = readMe();
    const sig = m.id + ':' + m.flowers;
    if (sig === lastSig) return;
    const newUser = m.id !== me.id;
    lastSig = sig;
    me = m;
    if (newUser) {
      all = readAll();
      pullSync();
    }
    changed();
  }

  function changed() {
    for (const fn of subs) {
      try {
        fn();
      } catch (e) {
        // one listener failing doesn't stop the others
      }
    }
    if (view) view.update();
  }

  // ------------------------------------------------------------ queries ---

  const flowers = () => me.flowers;
  const known = () => me.flowers != null || RF.isDev(me.id);
  const eligible = (id) => !!me.id && RF.eligible(id, me.flowers, me.id);
  const claimed = (id) => !!mine().claimed[id];
  /** May you choose it now (reached and claimed; the developer: everything). */
  const usable = (id) => eligible(id) && (claimed(id) || RF.isDev(me.id));
  /** 'claimed' | 'claimable' | 'locked' */
  const state = (id) => (claimed(id) && eligible(id) ? 'claimed' : eligible(id) ? 'claimable' : 'locked');
  const claimable = () => RF.REWARDS.filter((r) => state(r.id) === 'claimable');
  const count = () => claimable().length;

  function claim(id) {
    if (!eligible(id) || claimed(id)) return false;
    mine().claimed[id] = Date.now();
    writeAll();
    // the agreement percentage is a setting of its own: claiming it turns it on
    if (id === 'agree' && globalThis.StipsSettings) globalThis.StipsSettings.set('votesShare', true);
    changed();
    return true;
  }

  /** A look you already have (say, chosen in another browser) claims what it uses. */
  function adopt(style) {
    let added = false;
    for (const id of RF.needs(style)) {
      if (eligible(id) && !claimed(id)) {
        mine().claimed[id] = Date.now();
        added = true;
      }
    }
    if (added) {
      writeAll();
      changed();
    }
  }

  function onChange(fn) {
    subs.add(fn);
    return () => subs.delete(fn);
  }

  // -------------------------------------------------------------- icons ---

  const NS = 'http://www.w3.org/2000/svg';
  const ICONS = {
    frames1:
      '<circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12 1.4l1.6 2.5L12 6.4 10.4 3.9zM12 17.6l1.6 2.5-1.6 2.5-1.6-2.5zM1.4 12l2.5-1.6L6.4 12l-2.5 1.6zM17.6 12l2.5-1.6 2.5 1.6-2.5 1.6z"/>',
    anim1:
      '<path d="M2.5 15.5C6 10.4 8.4 8 12 8s6 2.4 9.5 7.5" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><path d="M4.5 19.5c2.6-3.2 4.7-4.7 7.5-4.7s4.9 1.5 7.5 4.7" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" opacity=".55"/><circle cx="6" cy="4.6" r="1.3"/><circle cx="17.4" cy="3.8" r="1.1"/><circle cx="12" cy="2.6" r=".9"/>',
    anim2: '<path d="M14.6 3A8.8 8.8 0 1 0 21 15.2 7.1 7.1 0 0 1 14.6 3z"/><path d="M19.2 2.4l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z"/>',
    agree:
      '<circle cx="12" cy="12" r="9.4" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M8 16.8l8-9.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><circle cx="8.5" cy="8.5" r="2"/><circle cx="15.5" cy="15.5" r="2"/>',
    anim3: '<path d="M13.6 1.8L4.6 13.4h5.8L9.6 22.2l9.6-12.4h-6z"/>',
    frames2:
      '<circle cx="12" cy="14.6" r="6.2" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M5.6 7.4L7.8 2.6l2.4 2.8L12 1.6l1.8 3.8 2.4-2.8 2.2 4.8z"/>',
    anim4:
      '<path d="M6.6 3h10.8l4.1 5.6L12 21.2 2.5 8.6z" opacity=".3"/><path d="M6.6 3h10.8l4.1 5.6H2.5zM2.5 8.6h19L12 21.2z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.4 8.6L12 21.2l3.6-12.6M9.6 3l-1.2 5.6M14.4 3l1.2 5.6" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>',
    patterns:
      '<rect x="3" y="3" width="5" height="5" rx="1.3"/><rect x="16" y="3" width="5" height="5" rx="1.3"/><rect x="9.5" y="9.5" width="5" height="5" rx="1.3"/><rect x="3" y="16" width="5" height="5" rx="1.3"/><rect x="16" y="16" width="5" height="5" rx="1.3"/><g opacity=".45"><circle cx="12" cy="5.5" r="2.5"/><circle cx="5.5" cy="12" r="2.5"/><circle cx="18.5" cy="12" r="2.5"/><circle cx="12" cy="18.5" r="2.5"/></g>',
    grads: '<path d="M10.1 2.6h3.8l6.2 15.2h-3.6l-1.3-3.5H8.8l-1.3 3.5H3.9zm-.2 8.8h4.2L12 5.8z"/><rect x="3" y="19.4" width="18" height="2.6" rx="1.3" opacity=".55"/>',
    spotify:
      '<path d="M9 17.6V5.8l11-2.6V15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><ellipse cx="6.4" cy="17.7" rx="3.1" ry="2.5"/><ellipse cx="17.4" cy="15.2" rx="3.1" ry="2.5"/>',
    lock: '<path d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-7-2a2 2 0 0 1 4 0v2h-4z"/>',
    check: '<path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/>',
    gift: '<path d="M20 7h-2.2A3 3 0 0 0 12 4a3 3 0 0 0-5.8 3H4a1 1 0 0 0-1 1v3h18V8a1 1 0 0 0-1-1zM9 7a1 1 0 1 1 1-1v1zm5 0V6a1 1 0 1 1 1 1zM4 13v7a1 1 0 0 0 1 1h6v-8zm9 8h6a1 1 0 0 0 1-1v-7h-7z"/>',
    close: '<path d="M19 6.4L17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/>',
    flower:
      '<g transform="translate(12 12)"><g fill="currentColor"><ellipse rx="3.4" ry="5.4" transform="translate(0 -5.2)"/><ellipse rx="3.4" ry="5.4" transform="rotate(72) translate(0 -5.2)"/><ellipse rx="3.4" ry="5.4" transform="rotate(144) translate(0 -5.2)"/><ellipse rx="3.4" ry="5.4" transform="rotate(216) translate(0 -5.2)"/><ellipse rx="3.4" ry="5.4" transform="rotate(288) translate(0 -5.2)"/></g><circle r="3.2" fill="#ffd54a"/></g>',
    arrow: '<path d="M15.4 7.4L14 6l-6 6 6 6 1.4-1.4L10.8 12z"/>',
  };
  function icon(name, cls) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('fill', 'currentColor');
    if (cls) s.setAttribute('class', cls);
    s.innerHTML = ICONS[name] || '';
    return s;
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  const num = (n) => Number(n).toLocaleString('he-IL');
  const flowersText = (n) => (n === 1 ? 'פרח אחד' : num(n) + ' פרחים');

  // ------------------------------------------------------- the red dot ---

  const dots = new Set();
  /** A red number on a button: how many rewards wait to be claimed. */
  function dot(node) {
    if (!node) return;
    let d = node.querySelector(':scope > .stx-rw-dot');
    if (!d) {
      d = el('span', 'stx-rw-dot');
      d.setAttribute('aria-hidden', 'true');
      node.appendChild(d);
    }
    dots.add(d);
    paintDot(d);
  }
  function paintDot(d) {
    const n = count();
    d.textContent = n ? String(n) : '';
    d.hidden = !n;
    const host = d.parentNode;
    if (host && host.getAttribute) {
      const base = host.getAttribute('data-stx-label') || host.getAttribute('aria-label') || '';
      if (!host.hasAttribute('data-stx-label') && base) host.setAttribute('data-stx-label', base);
      const lbl = host.getAttribute('data-stx-label');
      if (lbl) host.setAttribute('aria-label', n ? lbl + ' · ' + (n === 1 ? 'פרס אחד מחכה לאיסוף' : n + ' פרסים מחכים לאיסוף') : lbl);
    }
  }
  onChange(() => {
    for (const d of dots) {
      if (!d.isConnected) dots.delete(d);
      else paintDot(d);
    }
  });

  // ------------------------------------------------------- live previews ---
  //
  // Each reward shows what it gives, moving through its items.

  function avatar(cls) {
    const a = el('span', 'stx-rw-av ' + (cls || ''));
    a.textContent = (me.name || 'ס').trim().slice(0, 1);
    return a;
  }

  function previewOf(r) {
    const P = el('div', 'stx-rw-pv stx-rw-pv-' + r.kind);
    let items = [];
    let show = () => {};
    const cap = el('div', 'stx-rw-pv-cap');
    if (r.kind === 'frame') {
      const FR = globalThis.StipsProfileFrames;
      items = FR ? FR.list.filter((f) => f.reward === r.id) : [];
      const box = el('span', 'stx-rw-pv-pic');
      const fr = el('span', 'stx-rw-pv-fr');
      box.append(avatar(), fr);
      P.append(box);
      show = (f) => {
        fr.style.backgroundImage = f.css;
        cap.textContent = f.name;
      };
    } else if (r.kind === 'bg') {
      const A = globalThis.StipsProfileAnim;
      items = A ? A.list.filter((b) => b.group === r.id) : [];
      const card = el('div', 'stx-rw-pv-card');
      const head = el('div', 'stx-rw-pv-head');
      const body = el('div', 'stx-rw-pv-body');
      body.append(avatar('stx-rw-av-sm'), el('span', 'stx-rw-pv-name', me.name || 'השם שלך'));
      card.append(head, body);
      P.append(card);
      show = (b) => {
        head.textContent = '';
        head.style.background = b.css;
        const L = A.layersFor(b.id);
        if (L) head.appendChild(L);
        cap.textContent = b.name;
      };
    } else if (r.kind === 'pattern') {
      const PT = globalThis.StipsProfilePatterns;
      items = PT ? PT.list.map((p, i) => ({ p, color: [0, 7, 9, 5, 12, 2][i % 6] })) : [];
      const card = el('div', 'stx-rw-pv-pat');
      const lines = el('div', 'stx-rw-pv-lines');
      for (let i = 0; i < 3; i++) lines.appendChild(el('span'));
      card.append(avatar('stx-rw-av-sm'), lines);
      P.append(card);
      const dark = () => document.documentElement.matches('[data-stx-dark], .stx-dark') || isDark(P);
      show = (x) => {
        card.style.backgroundImage = PT.imageOf(x.p.id, x.color, 3, dark());
        cap.textContent = x.p.name;
      };
    } else if (r.kind === 'name') {
      const FR = globalThis.StipsProfileFrames;
      items = FR ? FR.NAME_GRADS.filter((g) => g.reward === r.id) : [];
      const nm = el('span', 'stx-rw-pv-grad', me.name || 'השם שלך');
      P.append(nm);
      show = (g) => {
        nm.style.backgroundImage = FR.gradCss(g);
        cap.textContent = g.name;
      };
    } else if (r.id === 'agree') {
      const row = el('div', 'stx-rw-pv-votes');
      const up = el('span', 'stx-rw-pv-up');
      up.append(el('b', '', '▲'), ' 42');
      const down = el('span', 'stx-rw-pv-down');
      down.append(el('b', '', '▼'), ' 3');
      const pct = el('span', 'stx-rw-pv-pct', '93%');
      row.append(up, down, pct);
      P.append(row);
      cap.textContent = '93% מהמצביעים הסכימו עם התשובה';
    } else if (r.id === 'spotify') {
      const sp = el('div', 'stx-rw-pv-sp');
      const art = el('span', 'stx-rw-pv-art');
      art.appendChild(icon('spotify'));
      const txt = el('span', 'stx-rw-pv-sptxt');
      txt.append(el('b', '', 'השיר שלך'), el('span', '', 'נגן בתוך הפרופיל'));
      const play = el('span', 'stx-rw-pv-play');
      const eq = el('span', 'stx-rw-pv-eq');
      for (let i = 0; i < 4; i++) eq.appendChild(el('i'));
      sp.append(art, txt, eq, play);
      P.append(sp);
      cap.textContent = 'בלי ניגון אוטומטי: מנגן רק כשלוחצים';
    }
    P.append(cap);
    let i = 0;
    let timer = 0;
    if (items.length) show(items[0]);
    const api = {
      node: P,
      start() {
        if (timer || items.length < 2) return;
        timer = setInterval(() => {
          i = (i + 1) % items.length;
          P.classList.remove('stx-rw-pv-swap');
          void P.offsetWidth;
          P.classList.add('stx-rw-pv-swap');
          show(items[i]);
        }, 2400);
      },
      stop() {
        clearInterval(timer);
        timer = 0;
      },
    };
    return api;
  }

  function isDark(node) {
    let n = node;
    while (n && n.nodeType === 1) {
      const c = getComputedStyle(n).backgroundColor;
      const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(c);
      if (m && (m[4] === undefined || Number(m[4]) > 0.5)) return 0.299 * m[1] + 0.587 * m[2] + 0.114 * m[3] < 128;
      n = n.parentElement;
    }
    return false;
  }

  // ------------------------------------------------------------ the path ---

  let view = null;

  function open(focusId) {
    check();
    if (view) {
      view.focus(focusId);
      return;
    }
    view = build(focusId);
  }

  function build(focusId) {
    const lastFocus = document.activeElement;
    const back = el('div', 'stx-rw-back');
    const box = el('div', 'stx-rw');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'מסלול הפרחים');
    box.dir = 'rtl';
    back.appendChild(box);

    // title bar
    const head = el('div', 'stx-rw-bar');
    const x = el('button', 'stx-rw-x');
    x.type = 'button';
    x.setAttribute('aria-label', 'סגירה');
    x.appendChild(icon('close'));
    head.append(el('h2', 'stx-rw-title', 'מסלול הפרחים'), x);

    // you: flowers, the whole path, the next reward
    const hero = el('div', 'stx-rw-hero');
    const bloom = el('span', 'stx-rw-bloom');
    bloom.appendChild(icon('flower'));
    const heroTxt = el('div', 'stx-rw-hero-txt');
    const heroNum = el('div', 'stx-rw-hero-num');
    const heroSub = el('div', 'stx-rw-hero-sub');
    heroTxt.append(heroNum, heroSub);
    const heroMeter = el('div', 'stx-rw-meter');
    const heroFill = el('span', 'stx-rw-meter-fill');
    heroMeter.appendChild(heroFill);
    heroMeter.setAttribute('role', 'progressbar');
    heroMeter.setAttribute('aria-valuemin', '0');
    heroMeter.setAttribute('aria-valuemax', '100');
    const heroStats = el('div', 'stx-rw-hero-stats');
    hero.append(bloom, heroTxt, heroMeter, heroStats);

    // the line of rewards
    const trackWrap = el('div', 'stx-rw-trackwrap');
    const track = el('div', 'stx-rw-track');
    track.setAttribute('role', 'list');
    const line = el('div', 'stx-rw-line');
    const lineFill = el('span', 'stx-rw-line-fill');
    line.appendChild(lineFill);
    track.appendChild(line);
    const nodes = RF.REWARDS.map((r) => {
      const n = el('button', 'stx-rw-node');
      n.type = 'button';
      n.setAttribute('role', 'listitem');
      n.dataset.id = r.id;
      n.style.setProperty('--c1', r.colors[0]);
      n.style.setProperty('--c2', r.colors[1]);
      const orb = el('span', 'stx-rw-orb');
      orb.appendChild(icon(r.id, 'stx-rw-orb-ic'));
      const lk = el('span', 'stx-rw-orb-badge');
      orb.appendChild(lk);
      const at = el('span', 'stx-rw-at');
      at.append(icon('flower', 'stx-rw-at-ic'), el('span', '', num(r.at)));
      const st = el('span', 'stx-rw-st');
      n.append(orb, at, st);
      n.addEventListener('click', () => select(r.id, true));
      n.addEventListener('mouseenter', () => peek(r.id));
      n.addEventListener('mouseleave', () => peek(null));
      n.addEventListener('focus', () => select(r.id, false));
      track.appendChild(n);
      return { r, n, lk, st };
    });
    trackWrap.appendChild(track);

    // details of one reward
    const detail = el('div', 'stx-rw-detail');
    detail.setAttribute('aria-live', 'polite');

    const foot = el('div', 'stx-rw-foot');
    foot.textContent = 'הפרסים נפתחים לפי מספר הפרחים בפרופיל הסטיפס שלך. כל מי שיש לו סטיפס++ בודק את זה בעצמו, כך שאחרים רואים רק מה שבאמת פתחת.';

    const body = el('div', 'stx-rw-body');
    body.append(hero, trackWrap, detail, foot);
    box.append(head, body);

    let selected = null;
    let peeking = null;
    let pv = null;
    let shownId = null;
    let shownState = '';

    function pickDefault() {
      const c = claimable()[0];
      if (c) return c.id;
      const p = RF.progress(me.flowers, me.id);
      return p.next ? p.next.id : RF.REWARDS[RF.REWARDS.length - 1].id;
    }

    function select(id, scroll) {
      selected = id;
      peeking = null;
      update();
      if (scroll) center(id);
    }
    function peek(id) {
      if (!matchMedia('(hover: hover)').matches) return;
      peeking = id;
      update();
    }
    function center(id, smooth = true) {
      const it = nodes.find((x) => x.r.id === id);
      if (!it) return;
      const w = trackWrap;
      const nr = it.n.getBoundingClientRect();
      const wr = w.getBoundingClientRect();
      const delta = nr.left + nr.width / 2 - (wr.left + wr.width / 2);
      w.scrollBy({ left: delta, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
    }

    function renderDetail(id) {
      const r = RF.rewardById(id);
      const s = state(id);
      if (shownId === id && shownState === s) return;
      const fresh = shownId !== id;
      shownId = id;
      shownState = s;
      if (pv) pv.stop();
      detail.textContent = '';
      detail.style.setProperty('--c1', r.colors[0]);
      detail.style.setProperty('--c2', r.colors[1]);
      detail.className = 'stx-rw-detail stx-rw-d-' + s + (fresh ? ' stx-rw-in' : '');
      pv = previewOf(r);
      const info = el('div', 'stx-rw-info');
      const tag = el('span', 'stx-rw-tag', r.tag);
      const title = el('h3', 'stx-rw-dtitle', r.title);
      const desc = el('p', 'stx-rw-desc', r.desc);
      const need = el('div', 'stx-rw-need');
      const f = me.flowers || 0;
      const dev = RF.isDev(me.id);
      const pct = dev ? 100 : Math.min(100, Math.round((f / r.at) * 100));
      const needTxt = el('div', 'stx-rw-need-txt');
      needTxt.append(icon('flower', 'stx-rw-need-ic'), el('b', '', flowersText(r.at)));
      const have = el('span', 'stx-rw-need-have');
      if (dev) have.textContent = 'פתוח לך תמיד';
      else if (!known()) have.textContent = 'מספר הפרחים שלך עוד לא ידוע';
      else if (f >= r.at) have.textContent = 'הגעת! יש לך ' + flowersText(f);
      else have.textContent = 'יש לך ' + num(f) + ' · עוד ' + flowersText(r.at - f);
      needTxt.appendChild(have);
      const bar = el('div', 'stx-rw-meter stx-rw-meter-sm');
      const fill = el('span', 'stx-rw-meter-fill');
      fill.style.width = pct + '%';
      bar.appendChild(fill);
      need.append(needTxt, bar);
      const act = el('div', 'stx-rw-act');
      if (s === 'claimable') {
        const b = el('button', 'stx-rw-claim');
        b.type = 'button';
        b.append(icon('gift'), el('span', '', 'לאסוף את הפרס'));
        b.addEventListener('click', () => doClaim(id, b));
        act.appendChild(b);
      } else if (s === 'claimed') {
        const ok = el('span', 'stx-rw-got');
        ok.append(icon('check'), el('span', '', 'נאסף'));
        act.appendChild(ok);
        const go = useButton(r);
        if (go) act.appendChild(go);
      } else {
        const lk = el('span', 'stx-rw-nope');
        lk.append(icon('lock'), el('span', '', known() || dev ? 'נעול · נפתח ב-' + flowersText(r.at) : 'נעול'));
        act.appendChild(lk);
      }
      info.append(tag, title, desc, need, act);
      detail.append(pv.node, info);
      pv.start();
    }

    /** "Use it" after claiming: where the reward is chosen. */
    function useButton(r) {
      const b = el('button', 'stx-rw-use');
      b.type = 'button';
      if (r.id === 'agree') {
        const S = globalThis.StipsSettings;
        const on = S && S.on('votesShare');
        b.textContent = on ? 'מופעל בתשובות' : 'להפעלה';
        b.disabled = !!on;
        b.addEventListener('click', () => {
          if (S) S.set('votesShare', true);
          shownState = '';
          update();
        });
        return b;
      }
      const tab = { frame: 'frame', bg: 'bg', name: 'name', pattern: 'more' }[r.kind] || (r.id === 'spotify' ? 'more' : null);
      const UI = globalThis.StipsProfileUI;
      if (!tab || !UI) return null;
      b.textContent = r.id === 'spotify' ? 'להפעלה בעיצוב הפרופיל' : 'לבחירה בעיצוב הפרופיל';
      b.addEventListener('click', () => {
        close();
        UI.open(tab, r.id);
      });
      return b;
    }

    function doClaim(id, btn) {
      if (!claim(id)) return;
      btn.disabled = true;
      const it = nodes.find((x) => x.r.id === id);
      if (it) {
        it.n.classList.remove('stx-rw-burst');
        void it.n.offsetWidth;
        it.n.classList.add('stx-rw-burst');
        burst(it.n.querySelector('.stx-rw-orb'), RF.rewardById(id).colors);
      }
      detail.classList.add('stx-rw-won');
    }

    function update() {
      const p = RF.progress(me.flowers, me.id);
      const dev = RF.isDev(me.id);
      heroNum.textContent = known() && !dev ? flowersText(me.flowers) : dev ? 'כל הפרסים פתוחים' : 'כמה פרחים יש לך?';
      if (!me.id) heroSub.textContent = 'צריך להתחבר לסטיפס כדי להתקדם במסלול.';
      else if (!known()) heroSub.textContent = 'נדע אחרי שתפתח את הפרופיל שלך או תרענן את העמוד.';
      else if (dev) heroSub.textContent = 'החשבון של המפתח: כל פרס, עכשיו ובעתיד.';
      else if (p.next) heroSub.textContent = 'עוד ' + flowersText(p.toNext) + ' עד ' + p.next.title;
      else heroSub.textContent = 'פתחת את כל המסלול. כל הכבוד!';
      heroFill.style.width = p.pct + '%';
      heroMeter.setAttribute('aria-valuenow', String(Math.round(p.pct)));
      heroMeter.setAttribute('aria-label', 'התקדמות במסלול');
      heroStats.textContent = '';
      const got = RF.REWARDS.filter((r) => state(r.id) === 'claimed').length;
      const wait = count();
      heroStats.append(el('span', '', p.done + ' מתוך ' + RF.REWARDS.length + ' פרסים נפתחו'));
      if (wait) {
        const w = el('span', 'stx-rw-wait');
        w.append(el('b', '', String(wait)), wait === 1 ? ' מחכה לאיסוף' : ' מחכים לאיסוף');
        heroStats.appendChild(w);
      } else if (got) heroStats.append(el('span', '', got + ' נאספו'));

      // the line fills to where you are: evenly between two rewards
      const pos = RF.trackPos(me.flowers, me.id);
      const n = RF.REWARDS.length;
      lineFill.style.setProperty('--pos', String(Math.max(0, Math.min(1, pos / n))));
      for (const it of nodes) {
        const s = state(it.r.id);
        it.n.classList.toggle('stx-rw-claimable', s === 'claimable');
        it.n.classList.toggle('stx-rw-claimed', s === 'claimed');
        it.n.classList.toggle('stx-rw-locked', s === 'locked');
        it.lk.textContent = '';
        if (s === 'locked') it.lk.appendChild(icon('lock'));
        else if (s === 'claimed') it.lk.appendChild(icon('check'));
        else it.lk.textContent = '!';
        it.st.textContent = s === 'claimed' ? 'נאסף' : s === 'claimable' ? 'לאסוף' : 'נעול';
        const on = it.r.id === (peeking || selected);
        it.n.classList.toggle('stx-on', on);
        it.n.setAttribute('aria-current', on ? 'true' : 'false');
        it.n.setAttribute('aria-label', it.r.title + ', ' + flowersText(it.r.at) + ', ' + it.st.textContent);
      }
      renderDetail(peeking || selected);
    }

    function focusOn(id) {
      const target = id && RF.rewardById(id) ? id : pickDefault();
      select(target, false);
      requestAnimationFrame(() => {
        center(target, false);
        const it = nodes.find((x) => x.r.id === target);
        if (it && id) {
          it.n.classList.remove('stx-rw-flash');
          void it.n.offsetWidth;
          it.n.classList.add('stx-rw-flash');
        }
      });
    }

    function onKey(e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        close();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (!e.target.closest || !e.target.closest('.stx-rw-node')) return;
        const i = RF.REWARDS.findIndex((r) => r.id === selected);
        const j = i + (e.key === 'ArrowLeft' ? 1 : -1); // RTL: left is next
        if (j >= 0 && j < nodes.length) {
          nodes[j].n.focus();
          center(nodes[j].r.id);
        }
        e.preventDefault();
      } else if (e.key === 'Tab') {
        const f = [...box.querySelectorAll('button')].filter((n) => !n.disabled && n.offsetParent !== null);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) {
          f[f.length - 1].focus();
          e.preventDefault();
        } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
          f[0].focus();
          e.preventDefault();
        }
      }
    }

    function close() {
      if (pv) pv.stop();
      document.removeEventListener('keydown', onKey, true);
      back.classList.remove('stx-show');
      const wasLocked = back.dataset.lock === '1';
      setTimeout(() => {
        back.remove();
        if (wasLocked) document.documentElement.classList.remove('stx-rw-lock');
      }, 180);
      view = null;
      if (lastFocus && lastFocus.focus && lastFocus.isConnected) {
        try {
          lastFocus.focus({ preventScroll: true });
        } catch (e) {
          // ignore
        }
      }
    }

    x.addEventListener('click', close);
    back.addEventListener('mousedown', (e) => {
      if (e.target === back) close();
    });
    document.addEventListener('keydown', onKey, true);
    if (!document.documentElement.classList.contains('stx-pf-lock')) {
      back.dataset.lock = '1';
      document.documentElement.classList.add('stx-rw-lock');
    }
    document.body.appendChild(back);
    focusOn(focusId);
    requestAnimationFrame(() => {
      back.classList.add('stx-show');
      const it = nodes.find((n) => n.r.id === selected);
      if (it) it.n.focus({ preventScroll: true });
    });
    return { update, focus: focusOn, close };
  }

  /** A short burst of petals from a reward you just claimed. */
  function burst(from, colors) {
    if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const host = el('span', 'stx-rw-burst-fx');
    for (let i = 0; i < 14; i++) {
      const p = el('i');
      const a = (i / 14) * Math.PI * 2;
      const d = 38 + (i % 3) * 14;
      p.style.setProperty('--dx', Math.round(Math.cos(a) * d) + 'px');
      p.style.setProperty('--dy', Math.round(Math.sin(a) * d) + 'px');
      p.style.background = i % 3 === 2 ? '#ffd54a' : colors[i % 2];
      p.style.animationDelay = (i % 4) * 25 + 'ms';
      host.appendChild(p);
    }
    from.appendChild(host);
    setTimeout(() => host.remove(), 1200);
  }

  // -------------------------------------------------------------- start ---

  check();
  window.addEventListener('stx:profile-look', () => setTimeout(check, 0));
  window.addEventListener('storage', (e) => {
    if (e.key === INBOX_KEY) check();
    if (e.key === KEY) {
      all = readAll();
      changed();
    }
  });
  if (SYNC && globalThis.chrome.storage.onChanged) {
    try {
      globalThis.chrome.storage.onChanged.addListener((ch, area) => {
        if (area === 'sync' && me.id && ch[KEY + ':' + me.id]) pullSync();
      });
    } catch (e) {
      // ignore
    }
  }
  // the page hook tells us when it learns your flowers from the site's answers
  window.addEventListener('stx:me', () => setTimeout(check, 0));
  setInterval(() => !document.hidden && check(), 60e3);
  document.addEventListener('visibilitychange', () => !document.hidden && check());

  globalThis.StipsRewards = { flowers, known, eligible, claimed, usable, state, claimable, count, claim, adopt, open, onChange, dot, myId: () => me.id, icon };
})();
