/*
 * Stips++ — how a profile comes in when it opens (a reward at 1,500 flowers).
 *
 * The profile's own parts move into their places: its background, its picture
 * (with the frame), the name, the numbers, the description and the tabs. It
 * takes about a second, nothing covers the page, and everything can be used
 * from the first moment: a tap, a key or a scroll ends it at once.
 *
 * Each entrance is a list of moves (Web Animations): which part, from what,
 * how long and when. They leave nothing behind on the page. Two of them add a
 * thin light over the header, taken away at the end.
 *
 * Saved in profiles by number (profile-format.js, field 11): fixed forever.
 *
 * API (globalThis.StipsEntrance): list, byId(id), play(parts, id) -> stop(),
 * partsOf(profileRoot), allowed().
 */
(function () {
  'use strict';
  if (globalThis.StipsEntrance) return;

  const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)'; // quick, then settles softly
  const SOFT = 'cubic-bezier(0.33, 1, 0.68, 1)';
  const SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)'; // a little past its place, and back

  // [part, first keyframe(s), ms, delay, easing, gap between several]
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
      id: 2, name: 'פריחה',
      moves: [
        ['bg', { clipPath: 'circle(0% at 50% 100%)' }, 950, 0, OUT, 0, { clipPath: 'circle(150% at 50% 100%)' }],
        ['pic', { opacity: 0, transform: 'scale(0.2) rotate(-28deg)' }, 850, 60, SPRING],
        ['name', { opacity: 0, transform: 'scale(0.7)' }, 600, 330, SPRING],
        ['stats', { opacity: 0, transform: 'scale(0.6)' }, 560, 420, SPRING, 80],
        ['bio', { opacity: 0 }, 500, 620, SOFT],
      ],
    },
    {
      id: 3, name: 'וילון',
      moves: [
        ['bg', { clipPath: 'inset(0 50% 0 50%)' }, 950, 0, OUT, 0, { clipPath: 'inset(0 0% 0 0%)' }],
        ['pic', { opacity: 0, transform: 'scale(0.9)' }, 600, 260, OUT],
        ['name', { opacity: 0, clipPath: 'inset(0 50% 0 50%)' }, 700, 380, OUT, 0, { opacity: 1, clipPath: 'inset(0 0% 0 0%)' }],
        ['stats', { opacity: 0, transform: 'translateY(-10px)' }, 550, 480, OUT, 70],
        ['bio', { opacity: 0, clipPath: 'inset(0 50% 0 50%)' }, 700, 560, OUT, 0, { opacity: 1, clipPath: 'inset(0 0% 0 0%)' }],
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
      id: 5, name: 'זריחה',
      moves: [
        ['bg', { filter: 'brightness(0.25) saturate(0.6)' }, 1100, 0, SOFT, 0, { filter: 'brightness(1) saturate(1)' }],
        ['pic', [{ opacity: 0, transform: 'translateY(58px) scale(0.8)', filter: 'brightness(1.7)' }, { opacity: 1, filter: 'brightness(1.45)', offset: 0.55 }], 1100, 80, OUT],
        ['name', { opacity: 0, transform: 'translateY(12px)' }, 650, 480, OUT],
        ['stats', { opacity: 0 }, 550, 600, SOFT, 70],
        ['bio', { opacity: 0 }, 550, 700, SOFT],
      ],
    },
    {
      id: 6, name: 'מיקוד',
      moves: [
        ['bg', { opacity: 0.3, filter: 'blur(14px)', transform: 'scale(1.08)' }, 900, 0, OUT, 0, { opacity: 1, filter: 'blur(0px)', transform: 'none' }],
        ['pic', { opacity: 0, filter: 'blur(12px)', transform: 'scale(1.35)' }, 900, 60, OUT, 0, { opacity: 1, filter: 'blur(0px)', transform: 'none' }],
        ['name', { opacity: 0, filter: 'blur(9px)', transform: 'scale(1.18)' }, 750, 220, OUT, 0, { opacity: 1, filter: 'blur(0px)', transform: 'none' }],
        ['stats', { opacity: 0, filter: 'blur(6px)' }, 650, 330, OUT, 70, { opacity: 1, filter: 'blur(0px)' }],
        ['bio', { opacity: 0, filter: 'blur(6px)' }, 650, 480, OUT, 0, { opacity: 1, filter: 'blur(0px)' }],
      ],
    },
    {
      id: 7, name: 'סיבוב',
      moves: [
        ['bg', { opacity: 0 }, 500, 0, SOFT],
        ['pic', { opacity: 0, transform: 'perspective(500px) rotateY(-200deg) scale(0.8)' }, 1050, 60, OUT, 0, { opacity: 1, transform: 'perspective(500px) rotateY(0deg) scale(1)' }],
        ['name', { opacity: 0, transform: 'perspective(400px) rotateX(-90deg)' }, 700, 300, OUT, 0, { opacity: 1, transform: 'perspective(400px) rotateX(0deg)' }],
        ['stats', { opacity: 0, transform: 'perspective(300px) rotateX(-90deg)' }, 650, 420, OUT, 90, { opacity: 1, transform: 'perspective(300px) rotateX(0deg)' }],
        ['bio', { opacity: 0 }, 500, 680, SOFT],
      ],
    },
    {
      id: 8, name: 'הבזק אור', light: 'sweep',
      moves: [
        ['bg', { filter: 'brightness(0.55)' }, 900, 0, SOFT, 0, { filter: 'brightness(1)' }],
        ['pic', [{ transform: 'scale(0.94)', filter: 'brightness(0.7)' }, { filter: 'brightness(1.35)', offset: 0.5 }], 900, 120, OUT],
        ['name', { opacity: 0, clipPath: 'inset(0 0 0 100%)' }, 750, 300, OUT, 0, { opacity: 1, clipPath: 'inset(0 0 0 0%)' }],
        ['stats', { opacity: 0, transform: 'translateX(18px)' }, 550, 420, OUT, 80],
        ['bio', { opacity: 0 }, 500, 640, SOFT],
      ],
    },
    {
      id: 9, name: 'קפיץ',
      moves: [
        ['bg', { transform: 'scaleY(0)', transformOrigin: '50% 0' }, 620, 0, SPRING, 0, { transform: 'scaleY(1)', transformOrigin: '50% 0' }],
        ['pic', [{ opacity: 0, transform: 'translateY(-110px) scale(0.9, 1.1)' }, { opacity: 1, transform: 'translateY(0) scale(1.12, 0.86)', offset: 0.5 }, { transform: 'translateY(-14px) scale(0.98, 1.03)', offset: 0.72 }], 850, 130, 'ease-out'],
        ['name', { opacity: 0, transform: 'translateY(-16px)' }, 560, 440, SPRING],
        ['stats', { opacity: 0, transform: 'translateY(-14px)' }, 520, 520, SPRING, 80],
        ['bio', { opacity: 0, transform: 'translateY(-8px)' }, 520, 720, SPRING],
      ],
    },
    {
      id: 10, name: 'טבעת אור', light: 'ring',
      moves: [
        ['bg', { opacity: 0.15 }, 900, 0, SOFT],
        ['pic', { opacity: 0, transform: 'scale(0.72)' }, 850, 280, OUT],
        ['name', { opacity: 0, transform: 'translateY(10px)', letterSpacing: '0.35em' }, 850, 420, OUT, 0, { opacity: 1, transform: 'none', letterSpacing: '0em' }],
        ['stats', { opacity: 0, transform: 'translateY(10px)' }, 600, 560, OUT, 70],
        ['bio', { opacity: 0 }, 550, 720, SOFT],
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

  function light(kind, parts, runs) {
    const bg = parts.bg && parts.bg[0];
    const pic = parts.pic && parts.pic[0];
    const host = parts.card;
    if (!host || !bg || !pic) return null;
    const n = document.createElement('span');
    n.className = 'stx-en-light stx-en-' + kind;
    n.setAttribute('aria-hidden', 'true');
    if (kind === 'sweep') {
      n.style.height = bg.offsetHeight + 'px';
      const b = document.createElement('i');
      n.appendChild(b);
      host.appendChild(n);
      runs.push(b.animate([{ transform: 'translateX(160%) skewX(-18deg)' }, { transform: 'translateX(-260%) skewX(-18deg)' }], { duration: 950, delay: 80, easing: 'cubic-bezier(0.45, 0, 0.35, 1)', fill: 'both' }));
    } else {
      // around the picture: drawn once, then it spreads and fades
      const h = host.getBoundingClientRect();
      const r = pic.getBoundingClientRect();
      const d = Math.min(r.width, r.height);
      n.style.cssText = `width:${d}px;height:${d}px;left:${r.left - h.left + r.width / 2 - d / 2}px;top:${r.top - h.top + r.height / 2 - d / 2}px`;
      n.innerHTML = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" pathLength="100" stroke-dasharray="100"/></svg>';
      host.appendChild(n);
      const c = n.querySelector('circle');
      runs.push(c.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: 620, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', fill: 'both' }));
      runs.push(n.animate([{ transform: 'rotate(-90deg) scale(1)', opacity: 1 }, { transform: 'rotate(-90deg) scale(1.02)', opacity: 1, offset: 0.5 }, { transform: 'rotate(-90deg) scale(1.5)', opacity: 0 }], { duration: 1150, easing: 'ease-out', fill: 'both' }));
    }
    return n;
  }

  /** Play an entrance on these parts. The returned function ends it at once. */
  function play(parts, id, opts) {
    const e = byId(id);
    if (!e || !parts || typeof Element.prototype.animate !== 'function') return () => {};
    const runs = [];
    const speed = (opts && opts.speed) || 1;
    let extra = null;
    try {
      extra = e.light ? light(e.light, parts, runs) : null;
      for (const [part, from, ms, delay, easing, gap, to] of e.moves) {
        (parts[part] || []).forEach((n, i) => {
          const frames = Array.isArray(from) ? from.slice() : [from];
          // the way it is, or the exact end when the browser can't work it out
          frames.push(to || { opacity: 1, transform: 'none', ...(frames.some((f) => 'filter' in f) ? { filter: 'none' } : {}) });
          // several of the same part follow one another; the frame moves with the picture
          runs.push(n.animate(frames, { duration: ms, delay: delay + (gap || 0) * i, easing, fill: 'backwards' }));
        });
      }
    } catch (err) {
      runs.forEach((r) => r.cancel());
      if (extra) extra.remove();
      return () => {};
    }
    let over = false;
    const stop = () => {
      if (over) return;
      over = true;
      for (const r of runs) r.cancel();
      if (extra) extra.remove();
      for (const t of ENDS) window.removeEventListener(t, stop, true);
      if (opts && opts.done) opts.done();
    };
    const ENDS = opts && opts.keep ? [] : ['wheel', 'touchmove', 'keydown', 'pointerdown'];
    for (const t of ENDS) window.addEventListener(t, stop, { capture: true, passive: true });
    if (speed !== 1) runs.forEach((r) => (r.playbackRate = speed));
    Promise.all(runs.map((r) => r.finished)).then(stop, () => {});
    return stop;
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  /** Does the viewer want entrances (their setting, and their device's). */
  const allowed = () => !calm.matches && (!globalThis.StipsSettings || globalThis.StipsSettings.on('profileEntrance'));

  globalThis.StipsEntrance = { list: LIST, byId, play, partsOf, allowed };
})();
