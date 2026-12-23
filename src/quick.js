/*
 * Stips++ — quick gestures.
 *
 *   swipe an answer       to reply to it (the app only). The same as its "הגב"
 *                         button (threads.js). To the right by default, or to
 *                         the left (setting swipeSide).
 *   swipe a chat message  to reply to it with a quote (chat-reply.js), on any
 *                         touch screen, like WhatsApp.
 *   double tap a question to pin it (the app only), with a pin that pops up
 *                         and floats away. On a list the first tap waits a
 *                         moment to see if a second one comes; quick taps after
 *                         the second one do nothing more.
 *
 * Also: after a saved answer is opened (lists.js), shows it, opening its
 * thread when it's a folded reply.
 *
 * Settings: swipeReply, swipeSide ('right' | 'left'), doubleTapPin, chatReply.
 */
(function () {
  'use strict';
  if (globalThis.StipsQuick) return;

  const S = globalThis.StipsSettings;
  const setting = (k, def) => {
    if (!S) return def;
    const v = S.get(k);
    return v === undefined ? def : v;
  };
  const IS_APP = () => !!(globalThis.StipsPlusHost && globalThis.StipsPlusHost.kind === 'app');
  const reduced = () => {
    try {
      return matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) {
      return false;
    }
  };
  const buzz = (ms) => {
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch (e) {
      // no buzz
    }
  };

  const ICON_REPLY =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z"/></svg>';

  // --------------------------------------------------------------- swipe ---
  //
  // kinds: [{ find(target) -> element to move | null, on(), go(element) }]

  const kinds = [];
  const THRESHOLD = 64;
  const MAX = 96;

  function swipe(kind) {
    kinds.push(kind);
  }

  let g = null; // the touch going on: { id, x, y, el, kind, dir, state: 'wait' | 'swipe' | 'no', dx }
  let ico = null;

  function side() {
    return setting('swipeSide', 'right') === 'left' ? -1 : 1;
  }

  /** Puts what moved back in its place; with go, does what the swipe asked for. */
  function finish(go) {
    if (!g) return;
    const cur = g;
    g = null;
    if (cur.state !== 'swipe') return;
    const el = cur.el;
    el.classList.remove('stx-sw-moving');
    el.classList.add('stx-sw-back');
    el.style.transform = '';
    setTimeout(() => el.classList.remove('stx-sw-back'), 260);
    hideIcon();
    if (go && cur.ready) {
      try {
        cur.kind.go(el);
      } catch (e) {
        // nothing happens
      }
    }
  }
  /** Our finger in a touch list, or null. */
  const ours = (list) => {
    if (!g || !list) return null;
    for (let i = 0; i < list.length; i++) if (list[i].identifier === g.id) return list[i];
    return null;
  };

  document.addEventListener(
    'touchstart',
    (e) => {
      // another finger while swiping: the swipe is off, everything goes back
      if (g) finish(false);
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      const target = e.target;
      if (!target || !target.closest || target.closest('textarea, input, select, [contenteditable="true"], .stx-gf, .stx-rb, video, iframe, .mat-slider')) return;
      for (const k of kinds) {
        if (!k.on()) continue;
        const el = k.find(target);
        if (el) {
          g = { id: t.identifier, x: t.clientX, y: t.clientY, el, kind: k, dir: side(), state: 'wait', dx: 0, ready: false };
          return;
        }
      }
    },
    { passive: true, capture: true }
  );

  document.addEventListener(
    'touchmove',
    (e) => {
      if (!g || g.state === 'no') return;
      if (e.touches.length !== 1) {
        finish(false);
        return;
      }
      const t = ours(e.touches);
      if (!t) {
        finish(false);
        return;
      }
      const dx = (t.clientX - g.x) * g.dir;
      const dy = t.clientY - g.y;
      if (g.state === 'wait') {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
          g.state = 'no'; // a scroll
          return;
        }
        if (dx < -10) {
          g.state = 'no'; // the other way
          return;
        }
        if (dx > 14 && dx > Math.abs(dy) * 1.4) {
          g.state = 'swipe';
          g.el.classList.add('stx-sw-moving');
          showIcon(g);
        } else return;
      }
      if (e.cancelable) e.preventDefault();
      // follows the finger, slower past the point where it counts
      const d = Math.max(0, dx);
      const moved = d <= THRESHOLD ? d : Math.min(MAX, THRESHOLD + (d - THRESHOLD) * 0.35);
      g.dx = d;
      g.el.style.transform = 'translateX(' + moved * g.dir + 'px)';
      const ready = d >= THRESHOLD;
      if (ready !== g.ready) {
        g.ready = ready;
        if (ready) buzz(8);
      }
      moveIcon(g, moved);
    },
    { passive: false, capture: true }
  );

  // our finger up: the reply (when it went far enough); another finger up: nothing
  document.addEventListener(
    'touchend',
    (e) => {
      if (!g) return;
      if (e.changedTouches && e.changedTouches.length && !ours(e.changedTouches)) return;
      finish(e.touches.length === 0);
    },
    { passive: true, capture: true }
  );
  document.addEventListener('touchcancel', () => finish(false), { passive: true, capture: true });
  // the app goes to the back, the page changes, a dialog takes the focus: back in place
  document.addEventListener('visibilitychange', () => document.hidden && finish(false));
  window.addEventListener('blur', () => finish(false));
  window.addEventListener('popstate', () => finish(false));

  // the reply arrow that comes out from behind what moves
  function showIcon(cur) {
    if (!ico) {
      ico = document.createElement('div');
      ico.className = 'stx-sw-ico';
      ico.setAttribute('aria-hidden', 'true');
      ico.setAttribute('data-stx', 'quick');
      ico.innerHTML = ICON_REPLY;
    }
    const r = cur.el.getBoundingClientRect();
    ico.style.top = Math.round(r.top + Math.min(r.height, 120) / 2 - 18) + 'px';
    ico.style.left = cur.dir > 0 ? Math.round(r.left + 10) + 'px' : Math.round(r.right - 46) + 'px';
    ico.style.setProperty('--p', '0');
    ico.classList.remove('stx-ready');
    if (!ico.isConnected) document.body.appendChild(ico);
  }
  function moveIcon(cur, moved) {
    if (!ico) return;
    ico.style.setProperty('--p', String(Math.min(1, moved / THRESHOLD)));
    ico.classList.toggle('stx-ready', cur.ready);
  }
  function hideIcon() {
    if (ico) ico.remove();
  }

  // answers in a question: the app only, and only with threads (its "הגב")
  swipe({
    on: () => IS_APP() && setting('swipeReply', true) !== false && setting('threads', true) !== false,
    find: (t) => {
      const it = t.closest('app-item-screen app-item-list app-item');
      return it && it.querySelector('.stx-reply-btn') && !t.closest('app-add-item-form') ? it : null;
    },
    go: (it) => {
      const b = it.querySelector('.stx-reply-btn');
      if (b) b.click();
    },
  });

  // ---------------------------------------------------------- double tap ---

  const TAP_WAIT = 260;
  let tap = null; // { card, x, y, t, timer, replay }
  let bypass = false;
  // after a double tap: more quick taps in the same place belong to it (a third
  // one is not a new tap that opens the question)
  const AFTER = 600;
  let done = null; // { x, y, t }

  const qOn = () => IS_APP() && setting('doubleTapPin', true) !== false;

  /** A question card in a list (or the open question itself): { card, id, page } */
  function questionAt(t) {
    if (t.closest('button, input, textarea, select, video, iframe, app-item-votes, app-item-profile, app-actions-menu, .pin-area, .voteButton, [contenteditable="true"], [data-stx]:not(html)')) return null;
    const page = t.closest('app-item-screen .page-item-card');
    if (page) {
      const m = location.pathname.match(/^\/ask\/(\d+)/);
      return m ? { card: page, id: Number(m[1]), page: true } : null;
    }
    if (t.closest('app-item-screen app-item-list')) return null; // an answer
    const card = t.closest('app-item, .item-card');
    if (!card) return null;
    const a = card.querySelector('a[href*="/ask/"]') || t.closest('a[href*="/ask/"]');
    const m = a && (a.getAttribute('href') || '').match(/\/ask\/(\d+)/);
    if (!m) return null;
    // a link inside the question that goes elsewhere (a profile, a tag) is its own
    const link = t.closest('a[href]');
    if (link && !/\/ask\/\d+/.test(link.getAttribute('href') || '')) return null;
    return { card, id: Number(m[1]), page: false };
  }

  const isPinned = (q) =>
    q.page ? !!q.card.querySelector('.pin-area.pinned') : !!q.card.querySelector('i.app-icon-pin.pinned, i.app-icon-pin.stx-pinned');

  document.addEventListener(
    'click',
    (e) => {
      if (bypass || !qOn() || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const q = e.target && e.target.closest ? questionAt(e.target) : null;
      if (!q) return;
      const now = e.timeStamp; // when the finger did it, even if the page was busy and got to it late
      if (done && now - done.t < AFTER && Math.hypot(e.clientX - done.x, e.clientY - done.y) < 60) {
        done.t = now;
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      done = null;
      const second = tap && tap.card === q.card && now - tap.t < TAP_WAIT + 140 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 40;
      if (second) {
        clearTimeout(tap.timer);
        tap = null;
        done = { x: e.clientX, y: e.clientY, t: now };
        e.preventDefault();
        e.stopImmediatePropagation();
        pin(q, e.clientX, e.clientY);
        return;
      }
      if (q.page) {
        // nothing opens from the open question: the tap goes on as usual
        tap = { card: q.card, x: e.clientX, y: e.clientY, t: now, timer: 0 };
        return;
      }
      // on a list the tap opens the question: wait a moment for a second one
      e.preventDefault();
      e.stopImmediatePropagation();
      const target = e.target;
      if (tap) clearTimeout(tap.timer);
      const mine = {};
      const open = () => {
        // a second tap is already waiting to be handled (a busy page): it goes first
        const sch = navigator.scheduling;
        if (!mine.late && sch && sch.isInputPending && sch.isInputPending()) {
          mine.late = true;
          tap.timer = setTimeout(open, 60);
          return;
        }
        tap = null;
        bypass = true;
        try {
          target.click();
        } finally {
          bypass = false;
        }
      };
      tap = {
        card: q.card,
        x: e.clientX,
        y: e.clientY,
        t: now,
        timer: setTimeout(open, TAP_WAIT),
      };
    },
    true
  );

  function pin(q, x, y) {
    if (isPinned(q)) {
      buzz(12);
      float(x, y);
      return;
    }
    if (q.page) {
      const b = q.card.querySelector('.pin-area:not(.pinned) button');
      if (!b) return;
      b.click();
      if (!signedIn()) return; // Stips asks to sign in: no pin to celebrate
      buzz(12);
      float(x, y);
      return;
    }
    // the pin pops up only when it was really sent (lists.js answers at once)
    pinAt = { id: q.id, x, y };
    window.dispatchEvent(new CustomEvent('stx:quick-pin', { detail: String(q.id) }));
  }

  let pinAt = null;
  const signedIn = () => {
    try {
      return !!localStorage.getItem('ng2-webstorage|userservice.appuser_a_token');
    } catch (e) {
      return true;
    }
  };
  const say = (t) => globalThis.StipsThreads && globalThis.StipsThreads.toast && globalThis.StipsThreads.toast(t);
  window.addEventListener('stx:quick-pinned', (e) => {
    let d = null;
    try {
      d = JSON.parse(e.detail);
    } catch (err) {
      return;
    }
    if (d.state === 'sent') {
      if (!pinAt || pinAt.id !== d.id) return;
      buzz(12);
      float(pinAt.x, pinAt.y);
      pinAt = null;
    } else if (d.state === 'signin') say('כדי לנעוץ שאלה צריך להתחבר לסטיפס');
    else say('השאלה לא ננעצה. נסו שוב בעוד רגע');
  });

  /** The pin that pops up where you tapped and floats away (Stips's own pin icon). */
  function float(x, y) {
    const box = document.createElement('div');
    box.className = 'stx-qp';
    box.setAttribute('aria-hidden', 'true');
    box.setAttribute('data-stx', 'quick');
    box.style.left = x + 'px';
    box.style.top = y + 'px';
    box.style.setProperty('--tilt', Math.round(Math.random() * 30 - 15) + 'deg');
    box.innerHTML = '<span class="stx-qp-ring"></span><span class="stx-qp-ring stx-qp-ring2"></span><i class="app-icon-pin"></i>' +
      '<span class="stx-qp-dot" style="--a:0deg"></span><span class="stx-qp-dot" style="--a:60deg"></span><span class="stx-qp-dot" style="--a:120deg"></span>' +
      '<span class="stx-qp-dot" style="--a:180deg"></span><span class="stx-qp-dot" style="--a:240deg"></span><span class="stx-qp-dot" style="--a:300deg"></span>';
    if (reduced()) box.classList.add('stx-qp-calm');
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 1100);
  }

  // ------------------------------------------- a saved answer, opened ---

  window.addEventListener('stx:goto-answer', () => {
    const card = document.querySelector('[data-stx-goto]');
    if (!card) return;
    card.removeAttribute('data-stx-goto');
    const T = globalThis.StipsThreads;
    if (T && T.reveal && card.closest(T.LIST_SEL)) {
      T.reveal(card);
      return;
    }
    card.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' });
    card.classList.remove('stx-flash');
    void card.offsetWidth;
    card.classList.add('stx-flash');
    setTimeout(() => card.classList.remove('stx-flash'), 1700);
  });

  globalThis.StipsQuick = { swipe, float, IS_APP };
})();
