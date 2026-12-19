/*
 * Stips++ — the flower path: rewards for your Stips flowers.
 *
 * What each number of flowers unlocks is in rewards-format.js. This file
 * keeps what you claimed, knows your flower count, and draws the path
 * itself: a line of rewards like a game's season pass, with a live preview
 * of each one, a claim button and a red number for rewards waiting for you.
 *
 * Your flowers are Stips's own count, which the page hook keeps from the
 * site's answers (stipsPlusMentionInbox: me.flowers).
 *
 * What you claimed is kept per Stips account: in this browser (and its sync
 * storage, where there is one) and as bits in your profile's invisible block,
 * so your phone and your computer agree (the page hook adds them on top of
 * what the server has, never undoing a look chosen elsewhere). Claims never
 * unlock anything: every Stips++ checks a look against its owner's real
 * flowers by itself (profile.js).
 *
 * The developer's account (424050) has every reward; they can turn that off
 * here, and the switch rides in their profile so every Stips++ follows it.
 *
 * API (globalThis.StipsRewards): flowers(), known(), eligible(id), claimed(id),
 * usable(id), state(id), claimable(), count(), claim(id), claimAll(), adopt(style),
 * open(focusId), onChange(fn), dot(node), mask(), devOff(), myId(), icon(name).
 */
(function () {
  'use strict';

  const RF = globalThis.StipsRewardsFormat;
  if (!RF || globalThis.StipsRewards) return;

  const INBOX_KEY = 'stipsPlusMentionInbox';
  const KEY = 'stipsPlusRewards'; // { uid: { claimed: { rewardId: at }, devOff?: bool } }
  const MINE_KEY = 'stipsPlusMyProfile'; // the page hook's copy of your own look (per account)
  const LOOKS_KEY = 'stipsPlusProfileLooks'; // sessionStorage: looks seen in this tab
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

  /** Your own look as Stips++ last saw it in your profile (null: not seen yet). */
  function myLook() {
    if (!me.id) return null;
    try {
      const s = JSON.parse(sessionStorage.getItem(LOOKS_KEY) || '{}') || {};
      if (s[me.id]) return s[me.id];
    } catch (e) {
      // ignore
    }
    try {
      const st = JSON.parse(localStorage.getItem(MINE_KEY + ':' + me.id) || 'null');
      return st && st.style ? st.style : null;
    } catch (e) {
      return null;
    }
  }

  /** Claims from elsewhere (sync storage, your profile) join the ones here; none is ever taken away. */
  function merge(ids) {
    const m = mine();
    let added = false;
    for (const id of ids) {
      if (!m.claimed[id] && RF.rewardById(id)) {
        m.claimed[id] = Date.now();
        added = true;
      }
    }
    return added;
  }

  function pullSync() {
    if (!SYNC || !me.id) return;
    const k = KEY + ':' + me.id;
    try {
      SYNC.get(k, (got) => {
        const theirs = got && got[k] && got[k].claimed;
        if (theirs && merge(Object.keys(theirs))) {
          writeAll();
          changed();
          pushSoon();
        }
      });
    } catch (e) {
      // no sync here
    }
  }

  /** What your profile says you claimed: added here. */
  function pullProfile() {
    const look = myLook();
    if (!look) return false;
    const added = merge(RF.idsOf(look.claims || 0));
    if (added) writeAll();
    return added;
  }

  // ------------------------------------------- saving claims in your profile ---

  let pushing = false;
  let pushTimer = 0;
  let pushFailedAt = 0;
  let reqSeq = 0;

  /** Ask the page hook to add claims (or the developer's switch) to your profile. */
  function patchProfile(patch) {
    const req = 'rw' + Date.now() + '-' + ++reqSeq;
    return new Promise((resolve, reject) => {
      const done = (e) => {
        let d = null;
        try {
          d = JSON.parse(String(e.detail));
        } catch (err) {
          d = null;
        }
        if (!d || d.req !== req) return;
        window.removeEventListener('stx:profile-saved', done);
        clearTimeout(timer);
        if (d.ok) resolve(d.style);
        else reject(new Error(d.error || 'save'));
      };
      const timer = setTimeout(() => {
        window.removeEventListener('stx:profile-saved', done);
        reject(new Error('timeout'));
      }, 30e3);
      window.addEventListener('stx:profile-saved', done);
      window.dispatchEvent(new CustomEvent('stx:profile-patch', { detail: JSON.stringify({ req, patch }) }));
    });
  }

  /** Claims here that your profile doesn't have yet. */
  function missingInProfile() {
    const look = myLook();
    const have = look ? Number(look.claims) || 0 : 0;
    return (mask() & ~have) >>> 0;
  }

  function pushSoon(ms = 1200) {
    if (!me.id || pushTimer) return;
    pushTimer = setTimeout(() => {
      pushTimer = 0;
      push();
    }, ms);
  }
  function push() {
    if (pushing || !me.id) return;
    if (Date.now() - pushFailedAt < 120e3) return pushSoon(120e3 - (Date.now() - pushFailedAt) + 100);
    const add = missingInProfile();
    if (!add) return;
    const net = globalThis.StipsNet;
    if (net && net.pausedFor && net.pausedFor()) return pushSoon(net.pausedFor() + 1000);
    pushing = true;
    patchProfile({ claims: add })
      .then(() => {
        pushing = false;
        if (missingInProfile()) pushSoon(3000);
      })
      .catch(() => {
        pushing = false;
        pushFailedAt = Date.now();
        pushSoon(120e3);
      });
  }

  let lastSig = '';
  function check() {
    const m = readMe();
    const sig = m.id + ':' + m.flowers;
    const newUser = m.id !== me.id;
    me = m;
    if (newUser) {
      all = readAll();
      pullSync();
    }
    const added = pullProfile();
    if (missingInProfile() && myLook()) pushSoon(4000);
    if (sig === lastSig && !added && !newUser) return;
    lastSig = sig;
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

  /** The developer turned "every reward" off (here, or in their profile). */
  function devOff() {
    if (!RF.isDev(me.id)) return false;
    const m = mine();
    if (typeof m.devOff === 'boolean') return m.devOff;
    const look = myLook();
    return !!(look && look.devOff);
  }
  const allOpen = () => RF.allOpen(me.id, devOff());
  const flowers = () => me.flowers;
  const known = () => me.flowers != null || allOpen();
  const eligible = (id) => !!me.id && RF.eligible(id, me.flowers, me.id, devOff());
  const claimed = (id) => !!mine().claimed[id];
  /** May you choose it now (reached and claimed; the developer: everything). */
  const usable = (id) => eligible(id) && (claimed(id) || allOpen());
  /** 'claimed' | 'claimable' | 'locked' */
  const state = (id) => (eligible(id) && (claimed(id) || allOpen()) ? 'claimed' : eligible(id) ? 'claimable' : 'locked');
  const claimable = () => RF.REWARDS.filter((r) => state(r.id) === 'claimable');
  const count = () => claimable().length;
  const mask = () => RF.maskOf(Object.keys(mine().claimed));

  function claimOne(id) {
    if (!eligible(id) || claimed(id)) return false;
    mine().claimed[id] = Date.now();
    // the agreement percentage is a setting of its own: claiming it turns it on
    if (id === 'agree' && globalThis.StipsSettings) globalThis.StipsSettings.set('votesShare', true);
    return true;
  }
  function claim(id) {
    if (!claimOne(id)) return false;
    writeAll();
    changed();
    pushSoon(600);
    return true;
  }
  function claimAll() {
    const got = claimable().map((r) => r.id).filter(claimOne);
    if (!got.length) return [];
    writeAll();
    changed();
    pushSoon(600);
    return got;
  }

  /** A look you already have (say, chosen on another device): what it uses and what it says you claimed count as claimed. */
  function adopt(style) {
    if (!style) return;
    const ids = RF.needs(style).filter((id) => eligible(id));
    const added = merge(ids.concat(RF.idsOf(style.claims || 0)));
    if (added) {
      writeAll();
      changed();
    }
    if (missingInProfile()) pushSoon(4000);
  }

  function setDevOff(off) {
    if (!RF.isDev(me.id)) return Promise.resolve();
    mine().devOff = !!off;
    writeAll();
    changed();
    return patchProfile({ devOff: !!off });
  }

  function onChange(fn) {
    subs.add(fn);
    return () => subs.delete(fn);
  }

  // -------------------------------------------------------------- icons ---

  const NS = 'http://www.w3.org/2000/svg';
  const ANIM_IC =
    '<path d="M2.5 15.5C6 10.4 8.4 8 12 8s6 2.4 9.5 7.5" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><path d="M4.5 19.5c2.6-3.2 4.7-4.7 7.5-4.7s4.9 1.5 7.5 4.7" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" opacity=".55"/><circle cx="6" cy="4.6" r="1.3"/><circle cx="17.4" cy="3.8" r="1.1"/><circle cx="12" cy="2.6" r=".9"/>';
  const ICONS = {
    frames1:
      '<circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12 1.4l1.6 2.5L12 6.4 10.4 3.9zM12 17.6l1.6 2.5-1.6 2.5-1.6-2.5zM1.4 12l2.5-1.6L6.4 12l-2.5 1.6zM17.6 12l2.5-1.6 2.5 1.6-2.5 1.6z"/>',
    anim1: ANIM_IC,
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
    patterns2:
      '<path d="M12 2l2.6 4.5L12 11 9.4 6.5zM12 13l2.6 4.5L12 22l-2.6-4.5zM2 12l4.5-2.6L11 12l-4.5 2.6zM13 12l4.5-2.6L22 12l-4.5 2.6z"/><circle cx="12" cy="12" r="1.4"/>',
    anim5:
      '<path d="M2 17.5c2.2 0 2.2-2 4.4-2s2.2 2 4.4 2 2.2-2 4.4-2 2.2 2 4.4 2 2.2-1 2.4-1.2" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><path d="M12 3.2c3.6 1.6 5.4 4.4 4.6 8.3-3.8.4-6.6-1.5-7.6-4.9" opacity=".9"/><path d="M12 3.2c-2.4 2-3.2 4.6-2.2 7.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
    theme:
      '<path d="M12 2.5a9.5 9.5 0 1 0 0 19z"/><path d="M12 2.5a9.5 9.5 0 0 1 0 19" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16.2" cy="8.4" r="1.5"/><circle cx="17.4" cy="13" r="1.5"/><circle cx="15" cy="17" r="1.5"/>',
    gold:
      '<path d="M3 8.5l4.2 3.2L12 4.5l4.8 7.2L21 8.5l-2 10H5z"/><rect x="5" y="19.6" width="14" height="2.1" rx="1"/><circle cx="3" cy="7.6" r="1.6"/><circle cx="21" cy="7.6" r="1.6"/><circle cx="12" cy="3.4" r="1.6"/>',
    lock: '<path d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-7-2a2 2 0 0 1 4 0v2h-4z"/>',
    check: '<path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/>',
    gift: '<path d="M20 7h-2.2A3 3 0 0 0 12 4a3 3 0 0 0-5.8 3H4a1 1 0 0 0-1 1v3h18V8a1 1 0 0 0-1-1zM9 7a1 1 0 1 1 1-1v1zm5 0V6a1 1 0 1 1 1 1zM4 13v7a1 1 0 0 0 1 1h6v-8zm9 8h6a1 1 0 0 0 1-1v-7h-7z"/>',
    close: '<path d="M19 6.4L17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/>',
    flower:
      '<g transform="translate(12 12)"><g fill="currentColor"><ellipse rx="3.4" ry="5.4" transform="translate(0 -5.2)"/><ellipse rx="3.4" ry="5.4" transform="rotate(72) translate(0 -5.2)"/><ellipse rx="3.4" ry="5.4" transform="rotate(144) translate(0 -5.2)"/><ellipse rx="3.4" ry="5.4" transform="rotate(216) translate(0 -5.2)"/><ellipse rx="3.4" ry="5.4" transform="rotate(288) translate(0 -5.2)"/></g><circle r="3.2" fill="#ffd54a"/></g>',
    arrow: '<path d="M15.4 7.4L14 6l-6 6 6 6 1.4-1.4L10.8 12z"/>',
    next: '<path d="M15.4 7.4L14 6l-6 6 6 6 1.4-1.4L10.8 12z"/>',
    prev: '<path d="M8.6 16.6L10 18l6-6-6-6-1.4 1.4 4.6 4.6z"/>',
    code: '<path d="M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6z"/>',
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
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  const owned = (kind, r) => (x) => RF.owner(kind, x.id) === r.id;

  function headCard(withName) {
    const card = el('div', 'stx-rw-pv-card');
    const head = el('div', 'stx-rw-pv-head');
    const body = el('div', 'stx-rw-pv-body');
    const nm = el('span', 'stx-rw-pv-name', me.name || 'השם שלך');
    body.append(avatar('stx-rw-av-sm'), nm);
    if (withName) body.appendChild(withName);
    const lines = el('div', 'stx-rw-pv-lines');
    for (let i = 0; i < 2; i++) lines.appendChild(el('span'));
    card.append(head, body, lines);
    return { card, head, body, nm, lines };
  }

  function previewOf(r) {
    const P = el('div', 'stx-rw-pv stx-rw-pv-' + r.kind);
    let items = [];
    let show = () => {};
    let ms = 2600;
    const cap = el('div', 'stx-rw-pv-cap');
    const dark = () => isDark(P);
    if (r.kind === 'frame') {
      const FR = globalThis.StipsProfileFrames;
      items = FR ? FR.list.filter(owned('frame', r)) : [];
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
      items = A ? A.list.filter(owned('bg', r)) : [];
      const c = headCard();
      P.append(c.card);
      show = (b) => {
        c.head.textContent = '';
        c.head.style.background = b.css;
        const L = A.layersFor(b.id);
        if (L) c.head.appendChild(L);
        cap.textContent = b.name;
      };
      ms = 3200;
    } else if (r.kind === 'pattern') {
      const PT = globalThis.StipsProfilePatterns;
      items = PT ? PT.list.filter(owned('pattern', r)).map((p, i) => ({ p, color: [0, 7, 9, 5, 12, 2][i % 6] })) : [];
      const card = el('div', 'stx-rw-pv-pat');
      const lines = el('div', 'stx-rw-pv-lines');
      for (let i = 0; i < 3; i++) lines.appendChild(el('span'));
      card.append(avatar('stx-rw-av-sm'), lines);
      P.append(card);
      show = (x) => {
        card.style.backgroundImage = PT.imageOf(x.p.id, x.color, 3, dark());
        cap.textContent = x.p.name;
      };
    } else if (r.kind === 'name') {
      const FR = globalThis.StipsProfileFrames;
      items = FR ? FR.NAME_GRADS.filter(owned('grad', r)) : [];
      const nm = el('span', 'stx-rw-pv-grad', me.name || 'השם שלך');
      P.append(nm);
      show = (g) => {
        nm.style.backgroundImage = FR.gradCss(g);
        cap.textContent = g.name;
      };
    } else if (r.kind === 'theme') {
      const T = globalThis.StipsThemes;
      items = T ? T.THEMES.filter((t) => t.colors) : [];
      const c = headCard();
      c.card.classList.add('stx-rw-pv-themed');
      P.append(c.card);
      show = (t) => {
        const k = t.colors;
        c.card.style.background = k.surface;
        c.card.style.color = k.text;
        c.head.style.background = 'linear-gradient(135deg, ' + k['header-bg'] + ', ' + k.accent + ')';
        c.nm.style.color = k.text;
        for (const s of c.lines.children) s.style.background = k['text-dim'];
        c.card.style.boxShadow = '0 0 0 1px ' + k.border + ', 0 4px 14px rgba(0,0,0,.18)';
        cap.textContent = 'ערכת ' + t.name;
      };
    } else if (r.kind === 'gold') {
      const UI = globalThis.StipsProfileUI;
      const SP = globalThis.StipsProfileSparkles;
      const PT = globalThis.StipsProfilePatterns;
      const A = globalThis.StipsProfileAnim;
      const tag = UI && UI.badge ? UI.badge(true) : el('span');
      const c = headCard(tag);
      c.card.classList.add('stx-rw-pv-goldcard');
      P.append(c.card);
      const live = PT ? PT.list.filter(owned('pattern', r)) : [];
      const sparks = SP ? SP.list : [];
      const bgs = A ? A.list.filter(owned('bg', r)) : [];
      const n = Math.max(live.length, sparks.length, bgs.length, 1);
      items = Array.from({ length: n }, (_, i) => i);
      show = (i) => {
        const b = bgs[i % (bgs.length || 1)];
        c.head.textContent = '';
        if (b) {
          c.head.style.background = b.css;
          const L = A.layersFor(b.id);
          if (L) c.head.appendChild(L);
        }
        const s = sparks[i % (sparks.length || 1)];
        if (s && SP) {
          const L = SP.layersFor(s.id, 0);
          if (L) c.head.appendChild(L);
        }
        const p = live[i % (live.length || 1)];
        if (p && PT) {
          c.card.style.backgroundImage = PT.imageOf(p.id, 12, 3, dark());
          c.card.classList.add('stx-pat-live', 'stx-pat-auto');
        }
        cap.textContent = 'תג זהב' + (s ? ' · ניצוצות: ' + s.name : '') + (p ? ' · טפט חי: ' + p.name : '');
      };
      ms = 3400;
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
    return {
      node: P,
      start() {
        if (timer || items.length < 2) return;
        timer = setInterval(() => {
          i = (i + 1) % items.length;
          P.classList.remove('stx-rw-pv-swap');
          void P.offsetWidth;
          P.classList.add('stx-rw-pv-swap');
          show(items[i]);
        }, ms);
      },
      stop() {
        clearInterval(timer);
        timer = 0;
      },
    };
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

  /** A horizontal strip that a mouse wheel, a drag or the arrow buttons scroll smoothly. */
  function smoothStrip(strip) {
    let target = null;
    let raf = 0;
    const max = () => Math.max(0, strip.scrollWidth - strip.clientWidth);
    // RTL: scrollLeft runs from 0 (the start, on the right) to -max
    const clamp = (v) => Math.min(0, Math.max(-max(), v));
    function step() {
      raf = 0;
      if (target === null) return;
      const cur = strip.scrollLeft;
      const d = target - cur;
      if (Math.abs(d) < 0.6) {
        strip.scrollLeft = target;
        target = null;
        return;
      }
      strip.scrollLeft = cur + d * 0.2;
      raf = requestAnimationFrame(step);
    }
    function to(v) {
      target = clamp(v);
      if (reduced()) {
        strip.scrollLeft = target;
        target = null;
        return;
      }
      if (!raf) raf = requestAnimationFrame(step);
    }
    const by = (dx) => to((target === null ? strip.scrollLeft : target) + dx);
    strip.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey || !max()) return;
        const dy = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        if (!dy) return;
        const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? strip.clientWidth : 1;
        const cur = target === null ? strip.scrollLeft : target;
        const next = clamp(cur - dy * unit * 1.1);
        // at either end the page (or dialog) scrolls on as usual
        if (next === cur) return;
        e.preventDefault();
        to(next);
      },
      { passive: false }
    );
    // a mouse can drag the strip like a phone (a click is still a click)
    let drag = null;
    strip.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { x: e.clientX, left: strip.scrollLeft, moved: false, id: e.pointerId };
      target = null;
    });
    strip.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 5) {
        drag.moved = true;
        strip.classList.add('stx-rw-dragging');
        try {
          strip.setPointerCapture(e.pointerId);
        } catch (err) {
          // ignore
        }
      }
      if (drag.moved) strip.scrollLeft = clamp(drag.left - dx);
    });
    const end = () => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      strip.classList.remove('stx-rw-dragging');
      if (moved) {
        // the click that ends a drag doesn't pick a reward
        const stop = (ev) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        strip.addEventListener('click', stop, { capture: true, once: true });
        setTimeout(() => strip.removeEventListener('click', stop, { capture: true }), 0);
      }
    };
    strip.addEventListener('pointerup', end);
    strip.addEventListener('pointercancel', end);
    return { by, to, max, stop: () => (target = null) };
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

    // the bar on top, like Stips's own
    const head = el('div', 'stx-rw-bar');
    const x = el('button', 'stx-rw-x');
    x.type = 'button';
    x.setAttribute('aria-label', 'סגירה');
    x.appendChild(icon('close'));
    const title = el('h2', 'stx-rw-title');
    title.append(icon('flower', 'stx-rw-title-ic'), el('span', '', 'מסלול הפרחים'));
    head.append(title, x);

    // you: flowers, the next reward, how far along
    const hero = el('div', 'stx-rw-hero');
    const ring = el('div', 'stx-rw-ring');
    ring.innerHTML =
      '<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="stx-rw-ring-bg" cx="60" cy="60" r="52"/><circle class="stx-rw-ring-fg" cx="60" cy="60" r="52" pathLength="100"/></svg>';
    const ringIn = el('div', 'stx-rw-ring-in');
    ring.appendChild(ringIn);
    const heroTxt = el('div', 'stx-rw-hero-txt');
    const heroNum = el('div', 'stx-rw-hero-num');
    const heroLbl = el('div', 'stx-rw-hero-lbl');
    const heroSub = el('div', 'stx-rw-hero-sub');
    const claimAllBtn = el('button', 'stx-rw-claimall');
    claimAllBtn.type = 'button';
    heroTxt.append(heroNum, heroLbl, heroSub, claimAllBtn);
    hero.append(ring, heroTxt);
    const stats = el('div', 'stx-rw-stats');
    const stat = (lbl) => {
      const s = el('div', 'stx-rw-stat');
      const b = el('b');
      s.append(b, el('span', '', lbl));
      stats.appendChild(s);
      return b;
    };
    const stOpen = stat('נפתחו');
    const stGot = stat('נאספו');
    const stWait = stat('מחכים לאיסוף');

    // the line of rewards
    const secHead = el('div', 'stx-rw-sec');
    const secTitle = el('span', 'stx-rw-sec-t', 'הפרסים בדרך');
    const prevBtn = el('button', 'stx-rw-nav');
    prevBtn.type = 'button';
    prevBtn.setAttribute('aria-label', 'הפרסים הקודמים');
    prevBtn.appendChild(icon('prev'));
    const nextBtn = el('button', 'stx-rw-nav');
    nextBtn.type = 'button';
    nextBtn.setAttribute('aria-label', 'הפרסים הבאים');
    nextBtn.appendChild(icon('next'));
    secHead.append(secTitle, prevBtn, nextBtn);
    const trackCard = el('div', 'stx-rw-trackcard');
    const trackWrap = el('div', 'stx-rw-trackwrap');
    const track = el('div', 'stx-rw-track');
    track.setAttribute('role', 'list');
    const line = el('div', 'stx-rw-line');
    const lineFill = el('span', 'stx-rw-line-fill');
    const here = el('span', 'stx-rw-here');
    const hereTxt = el('span', 'stx-rw-here-txt');
    here.append(icon('flower', 'stx-rw-here-ic'), hereTxt);
    line.append(lineFill, here);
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
      const nm = el('span', 'stx-rw-nm', r.title.replace(/^רקעים חיים: /, ''));
      n.append(orb, at, nm);
      n.addEventListener('click', () => select(r.id, true));
      n.addEventListener('mouseenter', () => peek(r.id));
      n.addEventListener('mouseleave', () => peek(null));
      n.addEventListener('focus', () => select(r.id, false));
      track.appendChild(n);
      return { r, n, lk };
    });
    trackWrap.appendChild(track);
    trackCard.appendChild(trackWrap);
    const strip = smoothStrip(trackWrap);
    prevBtn.addEventListener('click', () => strip.by(trackWrap.clientWidth * 0.7));
    nextBtn.addEventListener('click', () => strip.by(-trackWrap.clientWidth * 0.7));
    const navState = () => {
      const m = strip.max();
      prevBtn.disabled = trackWrap.scrollLeft >= -1;
      nextBtn.disabled = trackWrap.scrollLeft <= -m + 1;
      trackCard.classList.toggle('stx-rw-more-r', trackWrap.scrollLeft < -1);
      trackCard.classList.toggle('stx-rw-more-l', trackWrap.scrollLeft > -m + 1);
    };
    trackWrap.addEventListener('scroll', navState, { passive: true });

    // details of one reward
    const detail = el('div', 'stx-rw-detail');
    detail.setAttribute('aria-live', 'polite');

    // the developer's account: every reward, or the path like everyone
    let devCard = null;
    let devInput = null;
    if (RF.isDev(me.id)) {
      devCard = el('label', 'stx-rw-dev');
      devInput = document.createElement('input');
      devInput.type = 'checkbox';
      devInput.setAttribute('role', 'switch');
      const txt = el('span', 'stx-rw-dev-txt');
      txt.append(el('b', '', 'כל הפרסים פתוחים'), el('span', '', 'החשבון של המפתח. כשזה כבוי, המסלול עובד לפי הפרחים שלך כמו אצל כולם (גם אצל מי שרואה את הפרופיל שלך).'));
      const ic = el('span', 'stx-rw-dev-ic');
      ic.appendChild(icon('code'));
      devCard.append(ic, txt, devInput, el('span', 'stx-rw-switch'));
      devInput.addEventListener('change', () => {
        devInput.disabled = true;
        setDevOff(!devInput.checked)
          .catch(() => {})
          .then(() => {
            devInput.disabled = false;
          });
      });
    }

    const foot = el('div', 'stx-rw-foot');
    foot.textContent = 'הפרסים נפתחים לפי מספר הפרחים בפרופיל הסטיפס שלך. כל מי שיש לו סטיפס++ בודק את זה בעצמו, כך שאחרים רואים רק מה שבאמת פתחת. מה שאספת נשמר בפרופיל שלך, אז הוא מחכה לך בכל מכשיר.';

    const body = el('div', 'stx-rw-body');
    const top = el('div', 'stx-rw-top');
    top.append(hero, stats);
    body.append(top, secHead, trackCard, detail);
    if (devCard) body.appendChild(devCard);
    body.appendChild(foot);
    box.append(head, body);

    let selected = null;
    let peeking = null;
    let pv = null;
    let shownId = null;
    let shownState = '';

    function pickDefault() {
      const c = claimable()[0];
      if (c) return c.id;
      const p = RF.progress(me.flowers, me.id, devOff());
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
      const it = nodes.find((n) => n.r.id === id);
      if (!it) return;
      const nr = it.n.getBoundingClientRect();
      const wr = trackWrap.getBoundingClientRect();
      const delta = nr.left + nr.width / 2 - (wr.left + wr.width / 2);
      if (smooth) strip.by(delta);
      else {
        strip.stop();
        trackWrap.scrollLeft += delta;
      }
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
      const stage = el('div', 'stx-rw-stage');
      stage.appendChild(pv.node);
      if (s === 'locked') {
        const veil = el('span', 'stx-rw-veil');
        veil.append(icon('lock'), el('span', '', flowersText(r.at)));
        stage.appendChild(veil);
      }
      const info = el('div', 'stx-rw-info');
      const tagRow = el('div', 'stx-rw-tagrow');
      const ic = el('span', 'stx-rw-dic');
      ic.appendChild(icon(r.id));
      tagRow.append(ic, el('span', 'stx-rw-tag', r.tag));
      const title2 = el('h3', 'stx-rw-dtitle', r.title);
      const desc = el('p', 'stx-rw-desc', r.desc);
      const need = el('div', 'stx-rw-need');
      const f = me.flowers || 0;
      const open = allOpen();
      const pct = open ? 100 : Math.min(100, Math.round((f / r.at) * 100));
      const needTxt = el('div', 'stx-rw-need-txt');
      needTxt.append(icon('flower', 'stx-rw-need-ic'), el('b', '', flowersText(r.at)));
      const have = el('span', 'stx-rw-need-have');
      if (open) have.textContent = 'פתוח לך תמיד';
      else if (!known()) have.textContent = 'מספר הפרחים שלך עוד לא ידוע';
      else if (f >= r.at) have.textContent = 'הגעת! יש לך ' + flowersText(f);
      else have.textContent = 'יש לך ' + num(f) + ' · עוד ' + flowersText(r.at - f);
      needTxt.appendChild(have);
      const bar = el('div', 'stx-rw-meter');
      const fill = el('span', 'stx-rw-meter-fill');
      fill.style.width = pct + '%';
      bar.appendChild(fill);
      need.append(needTxt, bar);
      const act = el('div', 'stx-rw-act');
      if (s === 'claimable') {
        const b = el('button', 'stx-rw-claim');
        b.type = 'button';
        b.append(icon('gift'), el('span', '', 'לאסוף את הפרס'));
        b.addEventListener('click', () => doClaim([id], b));
        act.appendChild(b);
      } else if (s === 'claimed') {
        const ok = el('span', 'stx-rw-got');
        ok.append(icon('check'), el('span', '', open && !claimed(id) ? 'פתוח' : 'נאסף'));
        act.appendChild(ok);
        const go = useButton(r);
        if (go) act.appendChild(go);
      } else {
        const lk = el('span', 'stx-rw-nope');
        lk.append(icon('lock'), el('span', '', known() ? 'נעול · עוד ' + flowersText(Math.max(0, r.at - f)) : 'נעול'));
        act.appendChild(lk);
      }
      info.append(tagRow, title2, desc, need, act);
      detail.append(stage, info);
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
      const tab = { frame: 'frame', bg: 'bg', name: 'name', pattern: 'more', theme: 'more', gold: 'more' }[r.kind] || (r.id === 'spotify' ? 'more' : null);
      const UI = globalThis.StipsProfileUI;
      if (!tab || !UI) return null;
      b.textContent = r.id === 'spotify' || r.kind === 'theme' ? 'להפעלה בעיצוב הפרופיל' : 'לבחירה בעיצוב הפרופיל';
      b.addEventListener('click', () => {
        close();
        UI.open(tab, r.id);
      });
      return b;
    }

    function doClaim(ids, btn) {
      const got = ids.length === 1 ? (claim(ids[0]) ? ids : []) : claimAll();
      if (!got.length) return;
      if (btn) btn.disabled = true;
      got.forEach((id, k) => {
        const it = nodes.find((n) => n.r.id === id);
        if (!it) return;
        setTimeout(() => {
          it.n.classList.remove('stx-rw-burst');
          void it.n.offsetWidth;
          it.n.classList.add('stx-rw-burst');
          burst(it.n.querySelector('.stx-rw-orb'), RF.rewardById(id).colors);
        }, k * 160);
      });
      if (got.length === 1) {
        selected = got[0];
        shownState = '';
        update();
        detail.classList.add('stx-rw-won');
        confetti(detail.querySelector('.stx-rw-stage'));
      } else {
        confetti(hero);
        center(got[got.length - 1]);
      }
    }

    function update() {
      const open = allOpen();
      const p = RF.progress(me.flowers, me.id, devOff());
      heroNum.textContent = known() && !open ? num(me.flowers) : open ? '∞' : '?';
      heroLbl.textContent = known() && !open ? (me.flowers === 1 ? 'פרח' : 'פרחים') : open ? 'כל הפרסים פתוחים' : 'פרחים';
      if (!me.id) heroSub.textContent = 'צריך להתחבר לסטיפס כדי להתקדם במסלול.';
      else if (!known()) heroSub.textContent = 'נדע אחרי שתפתח את הפרופיל שלך או תרענן את העמוד.';
      else if (open) heroSub.textContent = 'החשבון של המפתח: כל פרס, עכשיו ובעתיד.';
      else if (p.next) heroSub.textContent = 'עוד ' + flowersText(p.toNext) + ' עד ' + p.next.title;
      else heroSub.textContent = 'פתחת את כל המסלול. כל הכבוד!';
      // the ring: the way to the next reward, with its picture inside
      const nextR = open || !p.next ? null : p.next;
      ring.style.setProperty('--ring', String(nextR ? p.stepPct : 100));
      ring.style.setProperty('--c1', (nextR || RF.REWARDS[RF.REWARDS.length - 1]).colors[0]);
      ring.style.setProperty('--c2', (nextR || RF.REWARDS[RF.REWARDS.length - 1]).colors[1]);
      ringIn.textContent = '';
      ringIn.appendChild(icon(nextR ? nextR.id : 'flower'));
      ring.title = nextR ? 'הפרס הבא: ' + nextR.title : 'הכול פתוח';
      const got = RF.REWARDS.filter((r) => claimed(r.id) && eligible(r.id)).length;
      const wait = count();
      stOpen.textContent = p.done + '/' + RF.REWARDS.length;
      stGot.textContent = String(got);
      stWait.textContent = String(wait);
      stWait.parentNode.classList.toggle('stx-rw-stat-hot', wait > 0);
      claimAllBtn.hidden = wait < 2;
      claimAllBtn.textContent = '';
      claimAllBtn.append(icon('gift'), el('span', '', 'לאסוף הכול (' + wait + ')'));

      // the line fills to where you are: evenly between two rewards
      const pos = RF.trackPos(me.flowers, me.id, devOff());
      const n = RF.REWARDS.length;
      const frac = Math.max(0, Math.min(1, pos / n));
      lineFill.style.setProperty('--pos', String(frac));
      here.style.setProperty('--pos', String(frac));
      here.hidden = open || !known() || pos >= n;
      hereTxt.textContent = known() ? num(me.flowers || 0) : '';
      for (const it of nodes) {
        const s = state(it.r.id);
        it.n.classList.toggle('stx-rw-claimable', s === 'claimable');
        it.n.classList.toggle('stx-rw-claimed', s === 'claimed');
        it.n.classList.toggle('stx-rw-locked', s === 'locked');
        it.lk.textContent = '';
        it.lk.appendChild(icon(s === 'locked' ? 'lock' : s === 'claimed' ? 'check' : 'gift'));
        const on = it.r.id === (peeking || selected);
        it.n.classList.toggle('stx-on', on);
        it.n.setAttribute('aria-current', on ? 'true' : 'false');
        const st = s === 'claimed' ? 'נאסף' : s === 'claimable' ? 'מחכה לאיסוף' : 'נעול';
        it.n.setAttribute('aria-label', it.r.title + ', ' + flowersText(it.r.at) + ', ' + st);
      }
      if (devInput) devInput.checked = !devOff();
      renderDetail(peeking || selected);
      navState();
    }

    claimAllBtn.addEventListener('click', () => doClaim(claimable().map((r) => r.id), null));

    function focusOn(id) {
      const target = id && RF.rewardById(id) ? id : pickDefault();
      select(target, false);
      requestAnimationFrame(() => {
        center(target, false);
        navState();
        const it = nodes.find((n) => n.r.id === target);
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
        const f = [...box.querySelectorAll('button, input')].filter((n) => !n.disabled && n.offsetParent !== null);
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
      }, 200);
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
    if (!from || reduced()) return;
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

  /** Confetti falling over a box (a reward that just opened). */
  function confetti(over) {
    if (!over || reduced()) return;
    const host = el('span', 'stx-rw-confetti');
    const colors = ['#09c286', '#ffd54a', '#ff6f9c', '#4fb6ff', '#a98bff'];
    for (let i = 0; i < 26; i++) {
      const p = el('i');
      p.style.left = Math.round(4 + ((i * 37) % 92)) + '%';
      p.style.background = colors[i % colors.length];
      p.style.setProperty('--r', ((i * 53) % 360) + 'deg');
      p.style.setProperty('--x', ((i % 5) - 2) * 14 + 'px');
      p.style.animationDelay = (i % 7) * 60 + 'ms';
      p.style.animationDuration = 900 + ((i * 97) % 600) + 'ms';
      host.appendChild(p);
    }
    over.appendChild(host);
    setTimeout(() => host.remove(), 2000);
  }

  // -------------------------------------------------------------- start ---

  check();
  window.addEventListener('stx:profile-look', (e) => {
    // your own look: what it says you claimed joins the claims here
    let d = null;
    try {
      d = JSON.parse(String(e.detail));
    } catch (err) {
      d = null;
    }
    if (d && d.style && me.id && Number(d.userid) === me.id) {
      if (merge(RF.idsOf(d.style.claims || 0))) {
        writeAll();
        changed();
      }
    }
    setTimeout(check, 0);
  });
  window.addEventListener('storage', (e) => {
    if (e.key === INBOX_KEY) check();
    if (e.key === KEY) {
      all = readAll();
      changed();
    }
    if (e.key && e.key.indexOf(MINE_KEY + ':') === 0) check();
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

  globalThis.StipsRewards = {
    flowers, known, eligible, claimed, usable, state, claimable, count, claim, claimAll, adopt, open, onChange, dot, mask, devOff, allOpen,
    myId: () => me.id, icon,
  };
})();
