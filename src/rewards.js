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
    qcards:
      '<path d="M4.5 3h15A2.5 2.5 0 0 1 22 5.5v9a2.5 2.5 0 0 1-2.5 2.5H11l-5.2 4.6V17H4.5A2.5 2.5 0 0 1 2 14.5v-9A2.5 2.5 0 0 1 4.5 3z" opacity=".32"/><path d="M4.5 3h15A2.5 2.5 0 0 1 22 5.5v9a2.5 2.5 0 0 1-2.5 2.5H11l-5.2 4.6V17H4.5A2.5 2.5 0 0 1 2 14.5v-9A2.5 2.5 0 0 1 4.5 3z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9.7 7.9a2.4 2.4 0 1 1 3.5 2.1c-.8.4-1.2.9-1.2 1.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="13.9" r="1.1"/>',
    frames3:
      '<circle cx="12" cy="12.5" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 6.5C9.4 5.6 8.6 3.7 9 1.6c2.2.4 3.3 1.9 3 4.9zM12 6.5c2.6-.9 3.4-2.8 3-4.9-2.2.4-3.3 1.9-3 4.9zM6 14.6c-2.4 1-4.3.2-5.2-1.7 2-1 3.9-.6 5.2 1.7zM18 14.6c2.4 1 4.3.2 5.2-1.7-2-1-3.9-.6-5.2 1.7zM12 18.5c-1.7.9-1.9 2.3-1.3 3.9h2.6c.6-1.6.4-3-1.3-3.9z"/>',
    question:
      '<rect x="2.5" y="4" width="19" height="16" rx="2.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5.5 9.5h13V17h-13z" opacity=".35"/><path d="M18.6 1.2l1 2.3 2.3 1-2.3 1-1 2.3-1-2.3-2.3-1 2.3-1z"/><path d="M6 7.5h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    qborders1:
      '<rect x="4.5" y="5.5" width="15" height="13" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.9"/><g><circle cx="4.5" cy="5.5" r="2.5"/><circle cx="19.5" cy="5.5" r="2.5"/><circle cx="4.5" cy="18.5" r="2.5"/><circle cx="19.5" cy="18.5" r="2.5"/></g><path d="M9 10h6M9 13.5h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity=".6"/>',
    live2:
      '<circle cx="6" cy="7" r="2.6"/><circle cx="17.5" cy="6" r="1.9" opacity=".6"/><circle cx="12" cy="12.5" r="2.2" opacity=".8"/><path d="M2 18c2.5 0 2.5-2.3 5-2.3S9.5 18 12 18s2.5-2.3 5-2.3 2.5 2.3 5 2.3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M2 22c2.5 0 2.5-1.8 5-1.8S9.5 22 12 22s2.5-1.8 5-1.8S19.5 22 22 22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity=".55"/>',
    qborders2:
      '<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><path d="M12 6.8l1.5 3.7 3.7 1.5-3.7 1.5-1.5 3.7-1.5-3.7L6.8 12l3.7-1.5z"/>',
    entrance:
      '<circle cx="12" cy="9.5" r="3.7"/><path d="M4.8 21c.6-4 3.4-6 7.2-6s6.6 2 7.2 6z"/><path d="M12 1.2v2M3.8 4.6l1.5 1.3M20.2 4.6l-1.5 1.3M1.8 11.5h2M20.2 11.5h2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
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
      let lv = null;
      show = (x) => {
        if (PT.isLive(x.p.id) && PT.live) {
          if (!lv) lv = PT.live(card, { auto: true });
          lv.set(x.p.id, x.color, 3, dark());
          card.style.backgroundImage = 'none';
        } else {
          if (lv) lv.stop();
          lv = null;
          card.style.backgroundImage = PT.imageOf(x.p.id, x.color, 3, dark());
        }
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
        if (p && PT && PT.live) {
          if (!c.live) c.live = PT.live(c.card, { auto: true });
          c.live.set(p.id, 12, 3, dark());
        }
        cap.textContent = 'תג זהב' + (s ? ' · ניצוצות: ' + s.name : '') + (p ? ' · דפוס חי: ' + p.name : '');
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
    } else if (r.kind === 'question' || r.kind === 'qborder') {
      // the same small question the step in the question form shows
      const QS = globalThis.StipsQuestionStep;
      const QB = globalThis.StipsQuestionBorders;
      const mineB = QB ? QB.list.filter((b) => (RF.owner('qborder', b.id) || 'question') === r.id) : [];
      if (QS && mineB.length) {
        const pv = QS.previewOf('איך נראית שאלה מעוצבת?');
        P.append(pv.node);
        const PT = globalThis.StipsProfilePatterns;
        const pats = [3, 9, 14, 20, 6];
        items = r.kind === 'qborder' ? mineB.map((b) => ({ b })) : mineB.slice(0, 5).flatMap((b, k) => [{ b }, { pat: PT && PT.byId(pats[k]) ? pats[k] : 1, color: [7, 9, 5, 12, 2][k], theme: [0, 5, 0, 4, 0][k] }]);
        show = (x) => {
          pv.setTab(x.b ? 'border' : 'pattern');
          pv.render({ border: x.b ? x.b.id : 0, pattern: x.pat ? { id: x.pat, color: x.color, level: 3 } : null, theme: x.theme || 0 });
          cap.textContent = x.b ? 'מסגרת: ' + x.b.name : 'דפוס: ' + PT.byId(x.pat).name + (x.theme ? ', עם ערכת נושא' : '');
        };
      }
    } else if (r.kind === 'entrance') {
      const EN = globalThis.StipsEntrance;
      items = EN ? EN.list : [];
      const c = headCard();
      const pic = c.body.firstChild;
      const A = globalThis.StipsProfileAnim;
      const L = A && A.layersFor(100);
      if (L) c.head.appendChild(L);
      P.append(c.card);
      let stop = null;
      show = (e) => {
        if (stop) stop();
        cap.textContent = e.name;
        // the card has to be on screen first
        requestAnimationFrame(() => {
          if (!P.isConnected || reduced()) return;
          stop = EN.play({ card: c.card, bg: [c.head], pic: [pic], name: [c.nm], stats: [c.lines], bio: [], tabs: [] }, e.id, { keep: true });
        });
      };
      ms = 2400;
    } else if (r.id === 'qcards') {
      const card = (kind, title, text, meta) => {
        const n = el('div', 'stx-rw-pv-qc');
        const top = el('div', 'stx-rw-pv-qctop');
        top.append(icon('qcards'), el('b', '', kind), el('span', '', meta));
        n.append(top, el('div', 'stx-rw-pv-qct', title));
        if (text) n.appendChild(el('div', 'stx-rw-pv-qcx', text));
        return n;
      };
      const box = el('div', 'stx-rw-pv-qcs');
      box.append(card('שאלה', 'איזה ספר שינה לכם את החיים?', '', '24 תשובות'), card('תשובה', 'איך מתחילים לנגן בגיטרה?', 'עשר דקות ביום, כל יום. זה כל הסוד.', '18 לייקים'));
      P.append(box);
      cap.textContent = 'כרטיסים בתיאור הפרופיל';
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

  /** A small picture of what a reward gives, for its row: its first item, as it is. */
  function thumbOf(r) {
    const T = el('span', 'stx-rw-th stx-rw-th-' + r.kind);
    T.setAttribute('aria-hidden', 'true');
    const A = globalThis.StipsProfileAnim;
    const FR = globalThis.StipsProfileFrames;
    const PT = globalThis.StipsProfilePatterns;
    const QB = globalThis.StipsQuestionBorders;
    const pick = (list, at) => list[Math.min(list.length - 1, at)];
    const scene = (id) => {
      const cv = document.createElement('canvas');
      cv.width = 232;
      cv.height = 136;
      A.paint(id, cv, 7);
      T.appendChild(cv);
    };
    const lines = (n) => {
      const w = el('span', 'stx-rw-th-lines');
      for (let i = 0; i < n; i++) w.appendChild(el('i'));
      return w;
    };
    if ((r.kind === 'bg' || r.kind === 'gold') && A) {
      const mineB = A.list.filter(owned('bg', r));
      if (mineB.length) scene(pick(mineB, { anim1: 0, anim2: 5, anim3: 3, anim4: 0, anim5: 1 }[r.id] || 0).id);
      const UI = globalThis.StipsProfileUI;
      if (r.kind === 'gold' && UI && UI.badge) T.appendChild(UI.badge(true));
    } else if (r.kind === 'frame' && FR) {
      const f = pick(FR.list.filter(owned('frame', r)), { frames1: 0, frames2: 1, frames3: 3 }[r.id] || 0);
      const fr = el('span', 'stx-rw-th-fr');
      if (f) fr.style.backgroundImage = f.css;
      T.append(avatar(), fr);
    } else if (r.kind === 'pattern' && PT) {
      const p = pick(PT.list.filter(owned('pattern', r)), { patterns: 7, patterns2: 0, live2: 2 }[r.id] || 0);
      if (p && PT.isLive(p.id)) PT.live(T, { auto: true }).set(p.id, 5, 3, isDark(T.parentNode || document.body));
      else if (p) T.style.backgroundImage = PT.imageOf(p.id, r.id === 'patterns2' ? 9 : 7, 3, isDark(T.parentNode || document.body));
    } else if (r.kind === 'name' && FR) {
      const g = FR.NAME_GRADS.filter(owned('grad', r))[0];
      const n = el('b', '', 'Aa');
      if (g) n.style.backgroundImage = FR.gradCss(g);
      T.appendChild(n);
    } else if (r.kind === 'theme') {
      const all = globalThis.StipsThemes ? globalThis.StipsThemes.THEMES.filter((t) => t.colors) : [];
      for (const t of all.slice(0, 5)) {
        const s = el('i');
        s.style.background = `linear-gradient(${t.colors['header-bg']} 32%, ${t.colors.surface} 32%)`;
        T.appendChild(s);
      }
    } else if ((r.kind === 'qborder' || r.kind === 'question') && QB) {
      const b = pick(QB.list.filter((x) => (RF.owner('qborder', x.id) || 'question') === r.id), { qborders1: 7, qborders2: 0 }[r.id] || 0);
      const c = el('span', 'stx-rw-th-q');
      const q = el('span', 'stx-qb');
      c.append(lines(3), q);
      if (b) QB.paint(q, b.id, 0.55);
      T.appendChild(c);
    } else if (r.kind === 'entrance') {
      // a tiny profile coming up into its place: everything on one middle line
      const rise = el('span', 'stx-rw-th-rise');
      rise.append(avatar(), el('i'));
      T.append(el('i', 'stx-rw-th-en'), rise);
    } else if (r.id === 'agree') T.appendChild(el('b', '', '93%'));
    else if (r.id === 'spotify') {
      const eq = el('span', 'stx-rw-pv-eq');
      for (let i = 0; i < 4; i++) eq.appendChild(el('i'));
      T.append(icon('spotify'), eq);
    } else if (r.id === 'qcards') {
      const c = el('span', 'stx-rw-th-q');
      c.append(icon('qcards'), lines(2));
      T.appendChild(c);
    }
    return T;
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

    // the bar on top, like Stips's own
    const head = el('div', 'stx-rw-bar');
    const x = el('button', 'stx-rw-x');
    x.type = 'button';
    x.setAttribute('aria-label', 'סגירה');
    // Stips's own way back: an arrow at the start of the bar
    x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 4l-1.4 1.4 5.6 5.6H4v2h12.2l-5.6 5.6L12 20l8-8z"/></svg>';
    const title = el('h2', 'stx-rw-title');
    title.append(el('span', '', 'מסלול הפרחים'));
    head.append(x, title);

    // you: how many flowers, and how far to the next reward
    const sum = el('div', 'stx-rw-sum');
    const sumTop = el('div', 'stx-rw-sum-top');
    const sumNum = el('div', 'stx-rw-sum-num');
    const sumBig = el('b');
    const sumLbl = el('span');
    sumNum.append(icon('flower', 'stx-rw-sum-ic'), sumBig, sumLbl);
    const claimAllBtn = el('button', 'stx-rw-claimall');
    claimAllBtn.type = 'button';
    sumTop.append(sumNum, claimAllBtn);
    const sumNext = el('div', 'stx-rw-sum-next');
    // the way from the last reward to the next: its two ends and how far you are
    const way = el('div', 'stx-rw-way');
    const wayTo = el('span', 'stx-rw-way-to');
    const meter = el('div', 'stx-rw-meter');
    const meterFill = el('span', 'stx-rw-meter-fill');
    meter.appendChild(meterFill);
    const wayNums = el('div', 'stx-rw-way-nums');
    way.append(meter, wayTo);
    const got = el('span', 'stx-rw-sum-got');
    sumTop.insertBefore(got, claimAllBtn);
    sum.append(sumTop, sumNext, way, wayNums);

    // the rewards, one under the other
    const list = el('div', 'stx-rw-list');
    list.setAttribute('role', 'list');
    // each row's small picture is drawn when it comes near the screen
    const thumbs = new Map();
    const seen = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          if (!e.isIntersecting) continue;
          seen.unobserve(e.target);
          try {
            e.target.appendChild(thumbOf(thumbs.get(e.target)));
          } catch (err) {
            // the row does without
          }
        }
      },
      { root: back, rootMargin: '200px' }
    );
    const rows = RF.REWARDS.map((r) => {
      const row = el('div', 'stx-rw-row');
      row.setAttribute('role', 'listitem');
      row.dataset.id = r.id;
      row.style.setProperty('--c1', r.colors[0]);
      row.style.setProperty('--c2', r.colors[1]);
      const rh = el('button', 'stx-rw-rowhead');
      rh.type = 'button';
      rh.setAttribute('aria-expanded', 'false');
      const mark = el('span', 'stx-rw-mark');
      mark.appendChild(icon(r.id, 'stx-rw-mark-ic'));
      const txt = el('span', 'stx-rw-rowtxt');
      const t = el('span', 'stx-rw-rtitle', r.title);
      const sub = el('span', 'stx-rw-rsub');
      txt.append(t, sub);
      const end = el('span', 'stx-rw-rowend');
      const badge = el('span', 'stx-rw-mark-ok');
      badge.appendChild(icon('check'));
      mark.appendChild(badge);
      const th = el('span', 'stx-rw-thslot');
      rh.append(mark, txt, end, th);
      seen.observe(th);
      thumbs.set(th, r);
      const rb = el('div', 'stx-rw-rowbody');
      rb.hidden = true;
      row.append(rh, rb);
      rh.addEventListener('click', () => toggle(r.id));
      list.appendChild(row);
      return { r, row, rh, mark, sub, end, rb };
    });

    // the developer's account: every reward, or the path like everyone
    let devCard = null;
    let devInput = null;
    if (RF.isDev(me.id)) {
      devCard = el('label', 'stx-rw-dev');
      devInput = document.createElement('input');
      devInput.type = 'checkbox';
      devInput.setAttribute('role', 'switch');
      const txt = el('span', 'stx-rw-dev-txt');
      txt.append(el('b', '', 'כל הפרסים פתוחים'), el('span', '', 'החשבון של המפתח. כשזה כבוי, המסלול עובד לפי הפרחים שלך כמו אצל כולם.'));
      devCard.append(txt, devInput, el('span', 'stx-rw-switch'));
      devInput.addEventListener('change', () => {
        devInput.disabled = true;
        setDevOff(!devInput.checked)
          .catch(() => {})
          .then(() => {
            devInput.disabled = false;
          });
      });
    }

    const foot = el('div', 'stx-rw-foot', 'הפרסים נפתחים לפי מספר הפרחים בפרופיל שלך, ומה שאספת מחכה לך בכל מכשיר.');

    const body = el('div', 'stx-rw-body');
    body.append(sum, list);
    if (devCard) body.appendChild(devCard);
    body.appendChild(foot);
    box.append(head, body);

    let openId = null;
    let pv = null;
    let shown = '';

    const itOf = (id) => rows.find((n) => n.r.id === id);

    function toggle(id) {
      openId = openId === id ? null : id;
      shown = '';
      update();
      if (openId) requestAnimationFrame(() => reveal(openId, true));
    }

    /** Scroll a row into view inside the window. */
    function reveal(id, smooth) {
      const it = itOf(id);
      if (!it) return;
      const br = body.getBoundingClientRect();
      const rr = it.row.getBoundingClientRect();
      let dy = 0;
      if (rr.top < br.top + 8) dy = rr.top - br.top - 8;
      else if (rr.bottom > br.bottom - 8) dy = Math.min(rr.bottom - br.bottom + 8, rr.top - br.top - 8);
      if (dy) body.scrollBy({ top: dy, behavior: smooth && !reduced() ? 'smooth' : 'auto' });
    }

    function renderBody(it) {
      const r = it.r;
      const s = state(r.id);
      const key = r.id + ':' + s;
      if (shown === key) return;
      shown = key;
      if (pv) pv.stop();
      pv = null;
      for (const o of rows) if (o !== it) {
        o.rb.hidden = true;
        o.rb.textContent = '';
      }
      it.rb.textContent = '';
      it.rb.hidden = false;
      it.rb.appendChild(el('p', 'stx-rw-desc', r.desc));
      pv = previewOf(r);
      const stage = el('div', 'stx-rw-stage');
      stage.appendChild(pv.node);
      if (s === 'locked') {
        const veil = el('span', 'stx-rw-veil');
        veil.append(icon('lock'), el('span', '', 'נפתח ב-' + flowersText(r.at)));
        stage.appendChild(veil);
      }
      it.rb.appendChild(stage);
      const act = el('div', 'stx-rw-act');
      if (s === 'claimable') {
        const b = el('button', 'stx-rw-claim');
        b.type = 'button';
        b.append(icon('gift'), el('span', '', 'לאסוף את הפרס'));
        b.addEventListener('click', () => doClaim([r.id]));
        act.appendChild(b);
      } else if (s === 'claimed') {
        const go = useButton(r);
        if (go) act.appendChild(go);
      } else {
        const f = me.flowers || 0;
        act.appendChild(el('span', 'stx-rw-nope', known() ? 'עוד ' + flowersText(Math.max(0, r.at - f)) + ' וזה שלך' : 'נפתח ב-' + flowersText(r.at)));
      }
      if (act.childNodes.length) it.rb.appendChild(act);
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
          shown = '';
          update();
        });
        return b;
      }
      if (r.kind === 'question' || r.kind === 'qborder') {
        b.textContent = 'לשאול שאלה ולעצב אותה';
        b.addEventListener('click', askQuestion);
        return b;
      }
      const tab = { frame: 'frame', bg: 'bg', name: 'name', pattern: 'more', entrance: 'more', gold: 'more', theme: 'show', feature: 'show' }[r.kind];
      const UI = globalThis.StipsProfileUI;
      if (!tab || !UI) return null;
      b.textContent = r.kind === 'feature' || r.kind === 'theme' ? 'להפעלה בעיצוב הפרופיל' : 'לבחירה בעיצוב הפרופיל';
      b.addEventListener('click', () => {
        close();
        UI.open(tab, r.id);
      });
      return b;
    }

    /** To Stips's question form: nothing of ours, nor the side menu, stays over it. */
    function askQuestion() {
      close();
      if (/^\/post\/ask/.test(location.pathname)) return; // it's right behind
      const UI = globalThis.StipsProfileUI;
      if (UI && UI.closeMenu) UI.closeMenu(openForm);
      else openForm();
    }
    function openForm() {
      const go = () => window.dispatchEvent(new CustomEvent('stx:navigate', { detail: '/post/ask' }));
      const SU = globalThis.StipsSettingsUi;
      if (!SU || !document.documentElement.classList.contains('stx-s-open')) return go();
      // the settings screen has its own step in the history: once that's gone
      let went = false;
      const once = () => {
        if (went) return;
        went = true;
        window.removeEventListener('popstate', once);
        setTimeout(go, 30);
      };
      window.addEventListener('popstate', once);
      setTimeout(once, 500);
      SU.close();
    }

    function doClaim(ids) {
      const got = ids.length === 1 ? (claim(ids[0]) ? ids : []) : claimAll();
      if (!got.length) return;
      got.forEach((id, k) => {
        const it = itOf(id);
        if (!it) return;
        setTimeout(() => {
          it.row.classList.remove('stx-rw-burst');
          void it.row.offsetWidth;
          it.row.classList.add('stx-rw-burst');
          burst(it.mark, RF.rewardById(id).colors);
        }, k * 120);
      });
      if (got.length === 1) {
        openId = got[0];
        shown = '';
        update();
        const it = itOf(got[0]);
        if (it) confetti(it.rb.querySelector('.stx-rw-stage'));
      } else {
        update();
        confetti(sum);
      }
    }

    function nextId() {
      const c = claimable()[0];
      if (c) return c.id;
      const p = RF.progress(me.flowers, me.id, devOff());
      return p.next ? p.next.id : null;
    }

    function update() {
      const open = allOpen();
      const p = RF.progress(me.flowers, me.id, devOff());
      sumBig.textContent = open ? '∞' : known() ? num(me.flowers) : '?';
      sumLbl.textContent = open ? 'כל הפרסים פתוחים' : me.flowers === 1 ? 'פרח' : 'פרחים';
      if (!me.id) sumNext.textContent = 'צריך להתחבר לסטיפס כדי להתקדם במסלול.';
      else if (!known()) sumNext.textContent = 'נדע כמה פרחים יש לך אחרי שתפתח את הפרופיל שלך.';
      else if (open) sumNext.textContent = 'החשבון של המפתח: כל פרס, עכשיו ובעתיד.';
      else if (p.next) sumNext.textContent = 'עוד ' + flowersText(p.toNext) + ' עד הפרס הבא: ' + p.next.title;
      else sumNext.textContent = 'פתחת את כל המסלול. כל הכבוד!';
      way.hidden = wayNums.hidden = open || !known() || !p.next;
      if (p.next) {
        wayTo.style.background = 'linear-gradient(135deg, ' + p.next.colors[0] + ', ' + p.next.colors[1] + ')';
        wayTo.textContent = '';
        wayTo.appendChild(icon(p.next.id));
        wayNums.textContent = num(me.flowers || 0) + ' מתוך ' + num(p.next.at);
      }
      const have = RF.REWARDS.filter((r) => state(r.id) === 'claimed').length;
      got.hidden = !me.id;
      got.textContent = have + ' מתוך ' + RF.REWARDS.length + ' פרסים';
      meterFill.style.width = (p.next ? p.stepPct : 100) + '%';
      const wait = count();
      claimAllBtn.hidden = wait < 2;
      claimAllBtn.textContent = '';
      claimAllBtn.append(icon('gift'), el('span', '', 'לאסוף הכול (' + wait + ')'));
      const nid = open || !p.next ? null : p.next.id;
      const f = me.flowers || 0;
      for (const it of rows) {
        const s = state(it.r.id);
        it.row.classList.toggle('stx-rw-claimable', s === 'claimable');
        it.row.classList.toggle('stx-rw-claimed', s === 'claimed');
        it.row.classList.toggle('stx-rw-locked', s === 'locked');
        it.row.classList.toggle('stx-rw-next', it.r.id === nid && s === 'locked');
        // how far the path has filled towards it (its row's top half is 36px)
        it.row.style.setProperty('--rw-step', it.r.id === nid ? Math.round(p.stepPct * 0.36) + 'px' : '0px');
        const isOpen = it.r.id === openId;
        it.row.classList.toggle('stx-on', isOpen);
        it.rh.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        it.sub.textContent = flowersText(it.r.at) + (s === 'claimed' ? ' · ' + (open && !claimed(it.r.id) ? 'פתוח' : 'נאסף') : '');
        it.end.textContent = '';
        if (s === 'claimable') {
          const b = el('span', 'stx-rw-chip stx-rw-chip-go');
          b.append(icon('gift'), el('span', '', 'לאסוף'));
          b.setAttribute('role', 'button');
          b.tabIndex = -1;
          b.addEventListener('click', (e) => {
            e.stopPropagation();
            doClaim([it.r.id]);
          });
          it.end.appendChild(b);
        } else if (s === 'claimed') {
          it.end.appendChild(icon('check', 'stx-rw-ok'));
        } else {
          const c = el('span', 'stx-rw-chip stx-rw-chip-lock');
          c.append(icon('lock'), el('span', '', known() && !open ? 'עוד ' + num(Math.max(0, it.r.at - f)) : num(it.r.at)));
          it.end.appendChild(c);
        }
        const st = s === 'claimed' ? 'נאסף' : s === 'claimable' ? 'מחכה לאיסוף' : 'נעול';
        it.rh.setAttribute('aria-label', it.r.title + ', ' + flowersText(it.r.at) + ', ' + st);
      }
      if (devInput) devInput.checked = !devOff();
      const it = openId && itOf(openId);
      if (it) renderBody(it);
      else {
        if (pv) pv.stop();
        pv = null;
        shown = '';
        for (const o of rows) {
          o.rb.hidden = true;
          o.rb.textContent = '';
        }
      }
    }

    claimAllBtn.addEventListener('click', () => doClaim(claimable().map((r) => r.id)));

    function focusOn(id) {
      const target = id && RF.rewardById(id) ? id : null;
      openId = target;
      shown = '';
      update();
      requestAnimationFrame(() => {
        const at = target || nextId();
        if (at) reveal(at, false);
        const it = at && itOf(at);
        if (it && target) {
          it.row.classList.remove('stx-rw-flash');
          void it.row.offsetWidth;
          it.row.classList.add('stx-rw-flash');
        }
      });
    }

    function onKey(e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        close();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const cur = e.target.closest && e.target.closest('.stx-rw-rowhead');
        if (!cur) return;
        const i = rows.findIndex((o) => o.rh === cur);
        const j = i + (e.key === 'ArrowDown' ? 1 : -1);
        if (j >= 0 && j < rows.length) {
          rows[j].rh.focus();
          reveal(rows[j].r.id, true);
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
      const it = itOf(openId || nextId() || RF.REWARDS[0].id);
      if (it) it.rh.focus({ preventScroll: true });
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
    // pictures of what a reward gives, for "what's new" (updates.js)
    previewOf: (id) => previewOf(RF.rewardById(id)),
    thumbOf: (id) => thumbOf(RF.rewardById(id)),
  };
})();
