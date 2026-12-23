/*
 * Stips++ — how a profile comes in when it opens (a reward at 1,500 flowers).
 *
 * The profile's own parts move into their places: its background, its picture
 * (with the frame), the name, the numbers, the description and the tabs. It
 * takes about a second, nothing covers the page, and everything can be used
 * from the first moment: a tap, a key or a scroll hurries it to its end.
 *
 * Each entrance is a list of moves (Web Animations): which part, from what,
 * how long and when. They leave nothing behind on the page. Some add a light
 * or a shade for a moment, taken away at the end.
 *
 * On a phone a profile is still being put together when it opens, and that
 * would swallow the fast beginning of every move. So:
 *   - only `transform` and `opacity` move here. Those run on the phone's
 *     graphics chip even while the page is busy; blur, brightness, clipping
 *     and letter spacing don't, and stutter (test/entrance.test.js checks);
 *   - the parts wait at their first position until the page is calm (calm()).
 *
 * Saved in profiles by number (profile-format.js, field 11): fixed forever.
 *
 * API (globalThis.StipsEntrance): list, byId(id), play(parts, id, opts) -> stop(),
 * partsOf(profileRoot), allowed().
 */
(function () {
  'use strict';
  if (globalThis.StipsEntrance) return;

  const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)'; // quick, then settles softly
  const SOFT = 'cubic-bezier(0.33, 1, 0.68, 1)';
  const SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)'; // a little past its place, and back

  // [part, first keyframe(s), ms, delay, easing, gap between several, last keyframe]
  // a part's last keyframe is its own natural look unless it's given
  const LIST = [
    {
      id: 1, name: 'עלייה רכה',
      moves: [
        ['bg', { opacity: 0 }, 700, 0, SOFT],
        ['pic', { opacity: 0, transform: 'translateY(26px) scale(0.86)' }, 800, 90, OUT],
        ['name', { opacity: 0, transform: 'translateY(18px)' }, 700, 200, OUT],
        ['stats', { opacity: 0, transform: 'translateY(16px)' }, 650, 280, OUT, 60],
        ['bio', { opacity: 0, transform: 'translateY(16px)' }, 650, 420, OUT],
        ['tabs', { opacity: 0, transform: 'translateY(16px)' }, 650, 490, OUT],
      ],
    },
    {
      id: 2, name: 'פריחה', light: ['petals'],
      moves: [
        ['bg', { opacity: 0 }, 800, 0, SOFT],
        ['pic', { opacity: 0, transform: 'scale(0.2) rotate(-28deg)' }, 850, 60, SPRING],
        ['name', { opacity: 0, transform: 'scale(0.7)' }, 600, 330, SPRING],
        ['stats', { opacity: 0, transform: 'scale(0.6)' }, 560, 420, SPRING, 80],
        ['bio', { opacity: 0, transform: 'scale(0.94)' }, 560, 600, OUT],
      ],
    },
    {
      id: 3, name: 'וילון', light: ['curtain'],
      moves: [
        ['pic', { opacity: 0, transform: 'scale(0.82)' }, 700, 300, OUT],
        ['name', { opacity: 0, transform: 'scaleX(0.5)' }, 700, 420, OUT],
        ['stats', { opacity: 0, transform: 'translateY(-10px)' }, 550, 520, OUT, 70],
        ['bio', { opacity: 0, transform: 'scaleX(0.7)' }, 700, 600, OUT],
      ],
    },
    {
      id: 4, name: 'גל',
      moves: [
        ['bg', { transform: 'translateY(-100%)' }, 750, 0, OUT],
        ['pic', { opacity: 0, transform: 'translateX(70px)' }, 750, 160, OUT],
        ['name', { opacity: 0, transform: 'translateX(60px)' }, 700, 250, OUT],
        ['stats', { opacity: 0, transform: 'translateX(50px)' }, 650, 320, OUT, 70],
        ['bio', { opacity: 0, transform: 'translateX(44px)' }, 650, 500, OUT],
        ['tabs', { opacity: 0, transform: 'translateX(36px)' }, 650, 580, OUT],
      ],
    },
    {
      id: 5, name: 'זריחה', light: ['dusk', 'sun'],
      moves: [
        ['pic', { opacity: 0, transform: 'translateY(58px) scale(0.8)' }, 1100, 80, OUT],
        ['name', { opacity: 0, transform: 'translateY(12px)' }, 650, 480, OUT],
        ['stats', { opacity: 0, transform: 'translateY(8px)' }, 600, 580, OUT, 70],
        ['bio', { opacity: 0 }, 550, 700, SOFT],
      ],
    },
    {
      id: 6, name: 'מיקוד', light: ['haze', 'ghost'],
      moves: [
        ['pic', { opacity: 0, transform: 'scale(1.35)' }, 900, 60, OUT],
        ['name', { opacity: 0, transform: 'scale(1.22)' }, 750, 220, OUT],
        ['stats', { opacity: 0, transform: 'scale(1.18)' }, 650, 330, OUT, 70],
        ['bio', { opacity: 0, transform: 'scale(1.06)' }, 650, 480, OUT],
      ],
    },
    {
      id: 7, name: 'סיבוב',
      moves: [
        ['bg', { opacity: 0 }, 500, 0, SOFT],
        ['pic', { opacity: 0, transform: 'perspective(500px) rotateY(-200deg) scale(0.8)' }, 1050, 60, OUT, 0, { opacity: 1, transform: 'perspective(500px) rotateY(0deg) scale(1)' }],
        ['name', { opacity: 0, transform: 'perspective(400px) rotateX(-90deg)' }, 700, 300, OUT, 0, { opacity: 1, transform: 'perspective(400px) rotateX(0deg)' }],
        ['stats', { opacity: 0, transform: 'perspective(300px) rotateX(-90deg)' }, 650, 420, OUT, 90, { opacity: 1, transform: 'perspective(300px) rotateX(0deg)' }],
        ['bio', { opacity: 0, transform: 'translateY(10px)' }, 560, 640, OUT],
      ],
    },
    {
      id: 8, name: 'הבזק אור', light: ['shade', 'sweep'],
      moves: [
        ['pic', { opacity: 0.25, transform: 'scale(0.9)' }, 900, 120, OUT],
        ['name', { opacity: 0, transform: 'translateX(34px)' }, 750, 300, OUT],
        ['stats', { opacity: 0, transform: 'translateX(24px)' }, 600, 400, OUT, 80],
        ['bio', { opacity: 0, transform: 'translateX(16px)' }, 560, 620, OUT],
      ],
    },
    {
      id: 9, name: 'קפיץ',
      moves: [
        // (from its top edge: half of what's missing in height is moved up)
        ['bg', { transform: 'translateY(-50%) scaleY(0)' }, 620, 0, SPRING, 0, { transform: 'translateY(0%) scaleY(1)' }],
        ['pic', [{ opacity: 0, transform: 'translateY(-110px) scale(0.9, 1.1)' }, { opacity: 1, transform: 'translateY(0) scale(1.12, 0.86)', offset: 0.5 }, { opacity: 1, transform: 'translateY(-14px) scale(0.98, 1.03)', offset: 0.72 }], 850, 130, 'ease-out', 0, { opacity: 1, transform: 'translateY(0) scale(1, 1)' }],
        ['name', { opacity: 0, transform: 'translateY(-16px)' }, 560, 440, SPRING],
        ['stats', { opacity: 0, transform: 'translateY(-14px)' }, 520, 520, SPRING, 80],
        ['bio', { opacity: 0, transform: 'translateY(-8px)' }, 520, 720, SPRING],
      ],
    },
    {
      id: 10, name: 'טבעת אור', light: ['ring'],
      moves: [
        ['bg', { opacity: 0.15 }, 900, 0, SOFT],
        ['pic', { opacity: 0, transform: 'scale(0.72)' }, 850, 280, OUT],
        ['name', { opacity: 0, transform: 'translateY(10px) scaleX(1.18)' }, 850, 420, OUT],
        ['stats', { opacity: 0, transform: 'translateY(10px)' }, 600, 560, OUT, 70],
        ['bio', { opacity: 0, transform: 'translateY(8px)' }, 560, 700, OUT],
      ],
    },
  ];
  const byId = (id) => LIST.find((x) => x.id === Number(id)) || null;

  /** The profile page's parts. */
  function partsOf(root) {
    const all = (s) => [...root.querySelectorAll(s)];
    const card = root.querySelector('.profile-avatar-card');
    return {
      card,
      bg: all('.profile-avatar-card > .background'),
      pic: all('.profile-avatar-card .user-profile.avatar, .profile-avatar-card > .stx-pf-frame'),
      name: all('.profile-avatar-card .nickname'),
      stats: all('.profile-avatar-card .stats-tabs .tab'),
      bio: all('app-profile-text-status'),
      tabs: all('.profile-page-tabs > mat-tab-header'),
    };
  }

  /** What an entrance adds for a moment: over the background, or around the picture. */
  function light(kind, parts, runs) {
    const bg = parts.bg && parts.bg[0];
    const pic = parts.pic && parts.pic[0];
    const host = parts.card;
    if (!host || !bg || !pic) return null;
    const n = document.createElement('span');
    n.className = 'stx-en-light stx-en-' + kind;
    n.setAttribute('aria-hidden', 'true');
    const part = (tag = 'i') => n.appendChild(document.createElement(tag));
    const run = (el, frames, duration, delay, easing) => runs.push(el.animate(frames, { duration, delay: delay || 0, easing: easing || OUT, fill: 'both' }));
    /** Centered on the picture, `size` times as big. */
    const onPic = (size) => {
      const h = host.getBoundingClientRect();
      const r = pic.getBoundingClientRect();
      const d = Math.round(Math.min(r.width, r.height) * size);
      n.style.cssText = `width:${d}px;height:${d}px;left:${r.left - h.left + r.width / 2 - d / 2}px;top:${r.top - h.top + r.height / 2 - d / 2}px`;
      return d;
    };
    if (kind === 'curtain') {
      // the page's own color, drawn apart from the middle
      const color = pageColor(host);
      for (const side of ['right', 'left']) {
        const p = part();
        p.className = 'stx-en-' + side;
        p.style.backgroundColor = color;
        run(p, [{ transform: 'translateX(0%)' }, { transform: `translateX(${side === 'left' ? -101 : 101}%)` }], 950, 0, 'cubic-bezier(0.6, 0, 0.15, 1)');
      }
      bg.appendChild(n);
    } else if (kind === 'dusk' || kind === 'shade' || kind === 'haze') {
      if (kind === 'haze') n.style.backgroundColor = pageColor(host);
      run(n, [{ opacity: kind === 'dusk' ? 0.8 : kind === 'haze' ? 0.75 : 0.5 }, { opacity: 0 }], kind === 'dusk' ? 1200 : 900, 0, SOFT);
      bg.appendChild(n);
    } else if (kind === 'sweep') {
      n.style.height = bg.offsetHeight + 'px';
      run(part(), [{ transform: 'translateX(160%) skewX(-18deg)' }, { transform: 'translateX(-260%) skewX(-18deg)' }], 950, 80, 'cubic-bezier(0.45, 0, 0.35, 1)');
      host.appendChild(n);
    } else if (kind === 'sun') {
      onPic(2.5);
      run(n, [{ opacity: 0, transform: 'translateY(46px) scale(0.35)' }, { opacity: 0.95, transform: 'translateY(8px) scale(0.85)', offset: 0.45 }, { opacity: 0, transform: 'translateY(0) scale(1.2)' }], 1500, 40, 'ease-out');
      bg.after(n); // behind the picture
    } else if (kind === 'ghost') {
      // the picture out of focus, fading as the sharp one comes: its blur never changes, so it costs little
      onPic(1);
      const c = pic.cloneNode(true);
      c.removeAttribute('id');
      c.classList.add('stx-en-copy');
      n.appendChild(c);
      run(n, [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 0.9, transform: 'scale(1.3)', offset: 0.25 }, { opacity: 0, transform: 'scale(1)' }], 800, 0, 'ease-out');
      host.appendChild(n);
    } else if (kind === 'petals') {
      const d = onPic(1);
      for (let i = 0; i < 10; i++) {
        const a = i * 36 + (i % 2) * 9;
        const far = d * (i % 2 ? 0.98 : 0.8);
        run(part(), [{ opacity: 0, transform: `rotate(${a - 50}deg) translateY(${-d * 0.2}px) scale(0.2)` }, { opacity: 1, transform: `rotate(${a - 10}deg) translateY(${-far * 0.8}px) scale(1)`, offset: 0.45 }, { opacity: 0, transform: `rotate(${a + 12}deg) translateY(${-far}px) scale(0.7)` }], 1100, 90 + (i % 3) * 40, 'ease-out');
      }
      host.appendChild(n);
    } else if (kind === 'ring') {
      onPic(1.08);
      // a comet once around the picture, then a ring that spreads and fades
      run(part(), [{ opacity: 0, transform: 'rotate(-90deg)' }, { opacity: 1, transform: 'rotate(60deg)', offset: 0.3 }, { opacity: 1, transform: 'rotate(250deg)', offset: 0.75 }, { opacity: 0, transform: 'rotate(330deg)' }], 850, 0, 'ease-in-out');
      run(part('b'), [{ opacity: 0, transform: 'scale(0.92)' }, { opacity: 0.9, transform: 'scale(1)', offset: 0.3 }, { opacity: 0, transform: 'scale(1.55)' }], 850, 520, 'ease-out');
      host.appendChild(n);
    }
    return n;
  }

  /** The color under the profile's name (the page's, in any theme). */
  function pageColor(card) {
    for (let n = card.querySelector('.content') || card; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor;
      if (c && c !== 'transparent' && !/, 0\)$/.test(c)) return c;
    }
    return '#f6f6f6';
  }

  /** Calls back once the page draws steadily (two quick frames in a row), at most `max` ms from now. */
  function calmed(max, then) {
    const from = performance.now();
    let last = from;
    let good = 0;
    const look = () => {
      const t = performance.now();
      good = t - last < 30 ? good + 1 : 0;
      last = t;
      if (good >= 3 || t - from > max) then();
      else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }

  /**
   * Play an entrance on these parts. The returned function ends it at once.
   * opts: keep (a tap doesn't hurry it: previews), speed, done(),
   * wait (ms: how long it may wait for the page to be calm first).
   */
  function play(parts, id, opts) {
    const e = byId(id);
    if (!e || !parts || typeof Element.prototype.animate !== 'function') return () => {};
    const runs = [];
    const extra = [];
    const speed = (opts && opts.speed) || 1;
    try {
      for (const k of e.light || []) {
        const n = light(k, parts, runs);
        if (n) extra.push(n);
      }
      for (const [part, from, ms, delay, easing, gap, to] of e.moves) {
        (parts[part] || []).forEach((n, i) => {
          const frames = Array.isArray(from) ? from.slice() : [from];
          // the way it is; only what moves is named, the rest stays out of it
          const end = {};
          if (frames.some((f) => 'opacity' in f)) end.opacity = 1;
          if (frames.some((f) => 'transform' in f)) end.transform = 'none';
          frames.push(to || end);
          // several of the same part follow one another; the frame moves with the picture
          runs.push(n.animate(frames, { duration: ms, delay: delay + (part === 'pic' ? 0 : (gap || 0) * i), easing, fill: 'backwards' }));
        });
      }
    } catch (err) {
      runs.forEach((r) => r.cancel());
      extra.forEach((n) => n.remove());
      return () => {};
    }
    let over = false;
    const stop = () => {
      if (over) return;
      over = true;
      for (const r of runs) r.cancel();
      extra.forEach((n) => n.remove());
      for (const t of ENDS) window.removeEventListener(t, hurry, true);
      if (opts && opts.done) opts.done();
    };
    // you're already using the page: it gets to its end quickly, without a jump
    let hurried = false;
    const hurry = () => {
      if (hurried || over) return;
      hurried = true;
      for (const r of runs) {
        r.playbackRate = 3.5;
        if (r.playState === 'paused') r.play();
      }
    };
    const ENDS = opts && opts.keep ? [] : ['wheel', 'touchmove', 'keydown', 'pointerdown'];
    for (const t of ENDS) window.addEventListener(t, hurry, { capture: true, passive: true });
    if (speed !== 1) runs.forEach((r) => (r.playbackRate = speed));
    if (opts && opts.wait) {
      runs.forEach((r) => r.pause()); // each part rests at its first position
      calmed(opts.wait, () => !over && !hurried && runs.forEach((r) => r.play()));
    }
    Promise.all(runs.map((r) => r.finished)).then(stop, () => {});
    return stop;
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  /** Does the viewer want entrances (their setting, and their device's). */
  const allowed = () => !calm.matches && (!globalThis.StipsSettings || globalThis.StipsSettings.on('profileEntrance'));

  globalThis.StipsEntrance = { list: LIST, byId, play, partsOf, allowed };
})();
