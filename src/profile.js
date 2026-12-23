/*
 * Stips++ — profile looks.
 *
 * Shows every profile the way its owner chose: the header (a color or one of
 * the backgrounds in profile-backgrounds.js), a frame around the picture and
 * a name color (profile-frames.js), plus a small Stips++ badge after the name
 * of everyone who has Stips++. Your own header gets a palette button to
 * choose yours, with a live preview.
 *
 * The look itself is read and saved by the page hook (page-hook.js), which
 * keeps it invisibly inside the profile description (profile-format.js) and
 * tells us about it with "stx:profile-look" events and a session cache.
 * A user without Stips++ has no look (null) and their profile is left alone.
 *
 * It's drawn with inline !important styles, which win over any stylesheet,
 * so the site's themes and ours never change another user's profile.
 *
 * Some parts of a look are rewards of the flower path (rewards-format.js):
 * animated backgrounds, new frames and name styles, patterns and Spotify
 * players. Each one is drawn only if its owner has the flowers for it (or is
 * the developer's account), which we check here from Stips's own profile
 * data, so nobody sees a reward someone didn't earn.
 */
(function () {
  'use strict';

  const PF = globalThis.StipsProfileFormat;
  const BG = globalThis.StipsProfileBackgrounds;
  const FR = globalThis.StipsProfileFrames;
  const AN = globalThis.StipsProfileAnim;
  const PT = globalThis.StipsProfilePatterns;
  const SP = globalThis.StipsProfileSparkles;
  const RF = globalThis.StipsRewardsFormat;
  const RW = () => globalThis.StipsRewards || null;
  if (!PF || !BG || !FR || globalThis.__stipsPlusProfile) return;
  globalThis.__stipsPlusProfile = true;

  const LOOKS_KEY = 'stipsPlusProfileLooks';
  const FLOWERS_KEY = 'stipsPlusProfileFlowers';
  const INBOX_KEY = 'stipsPlusMentionInbox';
  const MINE_KEY = 'stipsPlusMyProfile';
  const HEADER_SEL = 'app-user-profile .profile-avatar-card > .background';
  const FRAME_SCALE = 200 / 140; // a frame is drawn 200 wide around a 140 wide picture

  const NAME_COLORS = [
    '#e53935', '#f4511e', '#fb8c00', '#e6a700', '#7cb342', '#2e9d5b',
    '#09c286', '#00a3a3', '#039be5', '#1e6fd9', '#3949ab', '#5e35b1',
    '#8e24aa', '#d81b60', '#ec407a', '#8d6e63', '#546e7a', '#9e9e9e',
  ];

  // ------------------------------------------------------------- state ---

  let looks = {};
  try {
    looks = JSON.parse(sessionStorage.getItem(LOOKS_KEY) || '{}') || {};
  } catch (e) {
    looks = {};
  }
  let flw = {}; // userid -> flowers (from the profile pages opened in this tab)
  try {
    flw = JSON.parse(sessionStorage.getItem(FLOWERS_KEY) || '{}') || {};
  } catch (e) {
    flw = {};
  }
  let preview = null; // { userid, style } while the menu is open

  function myId() {
    try {
      const b = JSON.parse(localStorage.getItem(INBOX_KEY) || 'null');
      return b && b.me && b.me.id ? Number(b.me.id) : 0;
    } catch (e) {
      return 0;
    }
  }

  /** Your own look (every Stips++ user has one, even if it's plain). */
  function myStyle() {
    const id = myId();
    if (id && looks[id]) return PF.normalize(looks[id]);
    try {
      const st = JSON.parse(localStorage.getItem(MINE_KEY + ':' + id) || 'null');
      return PF.normalize(st && st.style);
    } catch (e) {
      return PF.normalize(null);
    }
  }

  /** Your description as it is written (without the invisible look), or null when it isn't known yet. */
  function myText() {
    try {
      const st = JSON.parse(localStorage.getItem(MINE_KEY + ':' + myId()) || 'null');
      return st && typeof st.vis === 'string' ? st.vis : null;
    } catch (e) {
      return null;
    }
  }

  window.addEventListener('stx:profile-look', (e) => {
    let d = null;
    try {
      d = JSON.parse(String(e.detail));
    } catch (err) {
      d = null;
    }
    if (!d || !d.userid) return;
    looks[d.userid] = d.style ? PF.normalize(d.style) : null;
    if (d.flowers != null && Number.isFinite(Number(d.flowers))) flw[d.userid] = Number(d.flowers);
    // what we learned here saves a request elsewhere on the site
    if (!isMine(Number(d.userid))) {
      const old = cache[d.userid];
      cache[d.userid] = [looks[d.userid] || 0, Date.now(), flw[d.userid] != null ? flw[d.userid] : old && old[2] != null ? old[2] : null];
      writeCache();
    }
    schedule();
    if (looks[d.userid] && looks[d.userid].entrance) whenOpens(Number(d.userid));
    tellPeople();
  });

  window.addEventListener('stx:profile-restored', () => {
    toast('עיצוב הפרופיל שלך שוחזר');
  });

  // ------------------------------------------------------------- icons ---

  const NS = 'http://www.w3.org/2000/svg';
  const ICONS = {
    palette:
      'M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
    close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    // the designer's tabs
    back: 'M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z',
    tabBg: 'M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z',
    tabFrame: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z',
    tabName: 'M2.5 4v3h5v12h3V7h5V4h-13zm19 5h-9v3h3v7h3v-7h3V9z',
    tabMore: 'M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z',
    lock: 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z',
    check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
    reset:
      'M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z',
    picker:
      'M20.71 5.63l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-3.12 3.12-1.93-1.91-1.41 1.41 1.42 1.42L3 16.25V21h4.75l8.92-8.92 1.42 1.42 1.41-1.41-1.92-1.92 3.12-3.12c.4-.4.4-1.03.01-1.42zM6.92 19L5 17.08l8.06-8.06 1.92 1.92L6.92 19z',
    info: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
    tabBorder: 'M3 4h18a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm1.5 2.5v11h15v-11h-15zM7 9h10v1.8H7zm4 3.6h6v1.8h-6z',
    tabTheme: 'M12 3a9 9 0 0 0 0 18c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.42-4.03-8-9-8zm-5.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z',
    none: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zM4 12c0-4.42 3.58-8 8-8 1.85 0 3.55.63 4.9 1.69L5.69 16.9C4.63 15.55 4 13.85 4 12zm8 8c-1.85 0-3.55-.63-4.9-1.69L18.31 7.1C19.37 8.45 20 10.15 20 12c0 4.42-3.58 8-8 8z',
  };
  function icon(name) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', ICONS[name]);
    p.setAttribute('fill', 'currentColor');
    svg.appendChild(p);
    return svg;
  }

  // A seal with soft scallops (like a "verified" mark), in Stips++ green.
  let badgeSeq = 0;
  /**
   * The Stips++ tag: a small rounded green chip with "++", the same green as
   * Stips's top bar. It sits after the name like Stips's own small labels.
   */
  function badge(gold) {
    const b = el('span', 'stx-pf-badge' + (gold ? ' stx-pf-gold' : ''));
    b.title = gold ? 'סטיפס++ זהב' : 'משתמש/ת בסטיפס++';
    b.setAttribute('role', 'img');
    b.setAttribute('aria-label', 'משתמש/ת בסטיפס++');
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 26 16');
    svg.setAttribute('aria-hidden', 'true');
    const add = (parent, tag, attrs) => {
      const n = document.createElementNS(NS, tag);
      for (const k of Object.keys(attrs)) n.setAttribute(k, attrs[k]);
      parent.appendChild(n);
      return n;
    };
    const id = 'stx-badge-' + ++badgeSeq;
    const defsEl = add(svg, 'defs', {});
    const grad = add(defsEl, 'linearGradient', { id, x1: '0', y1: '0', x2: '0', y2: '1' });
    if (gold) {
      // the golden tag (a reward at 1,000 flowers): metal with a light that passes over it
      add(grad, 'stop', { offset: '0', 'stop-color': '#ffe08a' });
      add(grad, 'stop', { offset: '0.45', 'stop-color': '#f2b632' });
      add(grad, 'stop', { offset: '1', 'stop-color': '#b97d12' });
      add(svg, 'rect', { x: '0.5', y: '0.5', width: '25', height: '15', rx: '7.5', fill: `url(#${id})`, stroke: '#a26a0c', 'stroke-width': '.6' });
      add(svg, 'rect', { x: '2', y: '1.6', width: '22', height: '5.4', rx: '2.7', fill: '#fff', opacity: '.35' });
      add(svg, 'path', { d: 'M8.6 4.3v7.4M4.9 8h7.4M17.4 4.3v7.4M13.7 8h7.4', stroke: '#6b4300', 'stroke-width': '2.5', 'stroke-linecap': 'round', fill: 'none', opacity: '.35', transform: 'translate(0 .7)' });
      add(svg, 'path', { d: 'M8.6 4.3v7.4M4.9 8h7.4M17.4 4.3v7.4M13.7 8h7.4', stroke: '#fff', 'stroke-width': '2.5', 'stroke-linecap': 'round', fill: 'none' });
      // the light passing over it, drawn inside the tag itself (cut to its shape)
      const sg = add(defsEl, 'linearGradient', { id: id + 's', x1: '0', y1: '0', x2: '1', y2: '0' });
      add(sg, 'stop', { offset: '0', 'stop-color': '#fff', 'stop-opacity': '0' });
      add(sg, 'stop', { offset: '0.5', 'stop-color': '#fff', 'stop-opacity': '.85' });
      add(sg, 'stop', { offset: '1', 'stop-color': '#fff', 'stop-opacity': '0' });
      add(add(defsEl, 'clipPath', { id: id + 'c' }), 'rect', { x: '0.5', y: '0.5', width: '25', height: '15', rx: '7.5' });
      add(add(svg, 'g', { 'clip-path': `url(#${id}c)` }), 'rect', { class: 'stx-pf-gold-shine', x: '0', y: '-2', width: '9', height: '20', fill: `url(#${id}s)` });
      b.appendChild(svg);
      return b;
    }
    add(grad, 'stop', { offset: '0', 'stop-color': '#1bd598' });
    add(grad, 'stop', { offset: '1', 'stop-color': '#08b27b' });
    add(svg, 'rect', { x: '0.5', y: '0.5', width: '25', height: '15', rx: '7.5', fill: `url(#${id})` });
    add(svg, 'path', { d: 'M8.6 4.3v7.4M4.9 8h7.4M17.4 4.3v7.4M13.7 8h7.4', stroke: '#fff', 'stroke-width': '2.5', 'stroke-linecap': 'round', fill: 'none' });
    b.appendChild(svg);
    return b;
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // ------------------------------------------------------- verification ---

  /** Someone's flowers as far as we know them (null = not known). */
  function flowersOf(uid) {
    if (flw[uid] != null) return flw[uid];
    const c = cache[uid];
    return c && c[2] != null ? c[2] : null;
  }

  /**
   * Someone else's look with only the rewards their flowers allow.
   * unknown: it has rewards and we don't know their flowers yet (they're
   * hidden until we do).
   */
  function verified(uid, style) {
    if (!style || !RF) return { style, unknown: false };
    const need = RF.needs(style);
    if (!need.length || RF.allOpen(uid, style.devOff)) return { style, unknown: false };
    const f = flowersOf(uid);
    if (f == null) return { style: RF.sanitize(style, () => false).style, unknown: true };
    return { style: RF.sanitize(style, (r) => RF.eligible(r, f, uid, style.devOff)).style, unknown: false };
  }

  /** The rewards in your own look that your flowers don't reach (others don't see them). */
  function myMissing(style) {
    const R = RW();
    if (!RF || !R || !R.known()) return [];
    return RF.needs(style).filter((r) => !R.eligible(r));
  }

  /** A header choice as something to draw: { css, light, name, anim (id or 0) }. */
  function headerLook(header) {
    if (header && header.kind === 'bg' && AN) {
      const a = AN.byId(header.id);
      if (a) return { css: a.css, light: a.light, name: a.name, anim: a.id };
    }
    const st = BG.styleOf(header);
    return st ? { css: st.css, light: st.light, name: st.name, anim: AN ? st.id : 0 } : null;
  }

  /** Put an animated background's moving layers in a box (or take them out). */
  function setAnim(node, id) {
    const have = node.querySelector(':scope > .stx-anim');
    if (have && have.getAttribute('data-stx-anim') === String(id || '')) return;
    if (have) have.remove();
    node.classList.toggle('stx-has-anim', !!id);
    if (!id || !AN) return;
    const L = AN.layersFor(id);
    if (L) node.prepend(L);
  }

  // ----------------------------------------------------------- drawing ---

  const nameKey = (n) => (n ? (n.kind === 'color' ? n.color : 'g' + n.id) : '');

  /** Name styles (color or gradient) as inline !important properties. */
  function nameProps(n) {
    if (n && n.kind === 'color') return { color: n.color };
    const g = n && n.kind === 'grad' ? FR.gradById(n.id) : null;
    if (!g) return null;
    return {
      'background-image': FR.gradCss(g),
      'background-size': '200% 100%',
      '-webkit-background-clip': 'text',
      'background-clip': 'text',
      color: 'transparent',
      '-webkit-text-fill-color': 'transparent',
    };
  }
  const NAME_PROPS = ['color', 'background-image', 'background-size', '-webkit-background-clip', 'background-clip', '-webkit-text-fill-color'];

  function setProps(node, props, all) {
    for (const k of all) {
      if (props && props[k] != null) node.style.setProperty(k, props[k], 'important');
      else node.style.removeProperty(k);
    }
  }

  /** The header: a color or a background (null = leave it to the site). */
  function paintHeader(node, header) {
    const style = headerLook(header);
    const key = style ? JSON.stringify(header) : '';
    if ((node.getAttribute('data-stx-look') || '') === key) return;
    if (style) {
      node.style.setProperty('background', style.css, 'important');
      node.setAttribute('data-stx-look', key);
      node.classList.toggle('stx-pf-light', !!style.light);
    } else {
      node.style.removeProperty('background');
      node.removeAttribute('data-stx-look');
      node.classList.remove('stx-pf-light');
    }
    setAnim(node, style && style.anim);
    // The site's message button follows the chosen look, not the theme:
    // dark on a light header, white on a dark one.
    for (const n of node.querySelectorAll('.send-message-button a, .send-message-button button')) {
      if (style) n.style.setProperty('color', style.light ? 'rgba(0, 0, 0, 0.62)' : 'rgba(255, 255, 255, 0.85)', 'important');
      else n.style.removeProperty('color');
    }
  }

  /**
   * Where a node sits inside one of its positioned ancestors, from layout
   * sizes (so the site's opening animation and zoom don't matter).
   * Null when that ancestor isn't on its offset chain.
   */
  function offsetIn(node, ancestor) {
    let x = 0;
    let y = 0;
    let n = node;
    while (n && n !== ancestor) {
      x += n.offsetLeft;
      y += n.offsetTop;
      const up = n.offsetParent;
      if (up && up !== ancestor) {
        x += up.clientLeft;
        y += up.clientTop;
      }
      n = up;
    }
    return n === ancestor ? { x, y } : null;
  }

  /**
   * Put the frame exactly around the picture, whatever size the site shows
   * it at. The frame hangs on the profile card, not inside the round
   * picture box: that box has to keep cutting off what sticks out, or the
   * site's layout moves the name down.
   */
  function placeFrame(av, fr) {
    const host = fr.offsetParent;
    if (!host) return;
    const pic = av.querySelector('.img') || av.querySelector('img');
    const target = pic && pic.offsetWidth ? pic : av;
    const at = offsetIn(target, host);
    if (!at) return;
    let w = target.offsetWidth;
    let h = target.offsetHeight;
    if (target === av) {
      // the box itself: just inside its white edge
      at.x += av.clientLeft;
      at.y += av.clientTop;
      w = av.clientWidth;
      h = av.clientHeight;
    }
    if (!w || !h) return;
    // as many whole pixels on each side, so both land on the screen's pixels alike
    const pic1 = Math.min(w, h);
    const size = pic1 + 2 * Math.round((pic1 * FRAME_SCALE - pic1) / 2);
    const px = (v) => Math.round(v * 100) / 100 + 'px';
    // The picture sits in the middle of the card, often on half a pixel, which
    // offsetLeft rounds away: in the middle, the frame is centered the same way
    // (and stays there whatever the width).
    const mid = at.x + w / 2;
    const middle = Math.abs(mid - host.clientWidth / 2) <= 1.5;
    fr.style.setProperty('left', middle ? 'calc(50% - ' + px(size / 2) + ')' : px(mid - size / 2), 'important');
    fr.style.setProperty('top', px(at.y + h / 2 - size / 2), 'important');
    fr.style.setProperty('width', px(size), 'important');
    fr.style.setProperty('height', px(size), 'important');
  }

  const frameOf = (card) => card.querySelector(':scope > .stx-pf-frame');
  const avatarBox = (card) => card.querySelector('.content .user-profile.avatar, .content .avatar');

  const sizeWatch = typeof ResizeObserver === 'function'
    ? new ResizeObserver((entries) => {
        const cards = new Set();
        for (const en of entries) {
          const card = en.target.closest ? en.target.closest('.profile-avatar-card') : null;
          if (card) cards.add(card);
        }
        for (const card of cards) {
          const fr = frameOf(card);
          const av = avatarBox(card);
          if (fr && av) placeFrame(av, fr);
        }
      })
    : null;
  const watched = new WeakSet();

  /** The frame around the picture (drawn over its edge, like a medal). */
  function paintFrame(av, card, id) {
    const f = id ? FR.frameById(id) : null;
    const key = f ? String(f.id) : '';
    card.classList.toggle('stx-pf-framed', !!f);
    let fr = frameOf(card);
    if (f) {
      // the picture's own white edge sits under the frame's ring
      av.style.setProperty('border-color', 'transparent', 'important');
      av.style.setProperty('background-color', 'transparent', 'important');
      if (!fr) {
        fr = el('span', 'stx-pf-frame');
        fr.setAttribute('aria-hidden', 'true');
        card.appendChild(fr);
      }
      if (fr.getAttribute('data-stx-frame') !== key) {
        fr.style.setProperty('background-image', f.css, 'important');
        fr.setAttribute('data-stx-frame', key);
      }
      placeFrame(av, fr);
      if (sizeWatch) {
        const pic = av.querySelector('.img') || av.querySelector('img');
        for (const n of [card, av, pic]) {
          if (n && !watched.has(n)) {
            watched.add(n);
            sizeWatch.observe(n);
          }
        }
      }
    } else if (fr || av.style.getPropertyValue('border-color')) {
      for (const k of ['border-color', 'background-color']) av.style.removeProperty(k);
      if (fr) fr.remove();
    }
  }

  /** The name's color and the Stips++ badge after it. */
  function paintName(nick, style) {
    const member = !!style;
    nick.classList.toggle('stx-pf-member', member);
    const n = member ? style.name : null;
    const key = nameKey(n);
    if ((nick.getAttribute('data-stx-name') || '') !== key) {
      setProps(nick, nameProps(n), NAME_PROPS);
      nick.classList.toggle('stx-pf-grad', !!n && n.kind === 'grad');
      if (key) nick.setAttribute('data-stx-name', key);
      else nick.removeAttribute('data-stx-name');
    }
    const want = member && !style.hideBadge;
    nick.classList.toggle('stx-pf-badged', want);
    setBadge(nick, want, member && !!style.gold);
  }

  /** The ++ tag after a name: there or not, green or golden. */
  function setBadge(nick, want, gold) {
    let has = nick.querySelector(':scope > .stx-pf-badge');
    if (has && (!want || has.classList.contains('stx-pf-gold') !== gold)) {
      has.remove();
      has = null;
    }
    if (want && !has) nick.appendChild(badge(gold));
  }

  function paint(header, style) {
    const card = header.parentElement;
    paintHeader(header, style && style.header);
    if (!card) return;
    const av = avatarBox(card);
    if (av) paintFrame(av, card, style && style.frame);
    const nick = card.querySelector('.content .nickname');
    if (nick) paintName(nick, style);
    const root = card.closest('app-user-profile');
    paintPattern(card, root, style && style.pattern);
    paintText(root, !!(style && style.spotify), (style && style.cards) || []);
    pageSparkle(root, style && style.sparkle);
  }

  /** Sparkles in a box (the menu's preview card and tiles). */
  function setSparkle(node, sp, more, extra) {
    const key = sp && SP ? [sp.id, sp.color, extra || ''].join('.') : '';
    const have = node.querySelector(':scope > .stx-spk');
    if ((have ? have.getAttribute('data-stx-spk') : '') === key) return have;
    if (have) have.remove();
    if (!key) return null;
    const L = SP.layersFor(sp.id, sp.color, more);
    if (!L) return null;
    L.setAttribute('data-stx-spk', key);
    node.appendChild(L);
    return L;
  }

  /**
   * Sparkles along the whole profile page (a reward at 1,000 flowers), as wide
   * as the profile (on a computer only the profile's column). They're part of
   * the page and scroll with it: blocks one screen tall, one under the other,
   * each with its own layout; blocks off screen aren't drawn at all.
   */
  const SPK_MAX_BLOCKS = 14;
  function pageSparkle(root, sp) {
    if (!root) return;
    let host = root.querySelector(':scope > .stx-spk-page');
    if (!sp || !SP) {
      if (host) host.remove();
      root.classList.remove('stx-spk-host');
      return;
    }
    if (!host) {
      host = document.createElement('div');
      host.className = 'stx-spk-page';
      host.setAttribute('aria-hidden', 'true');
      root.appendChild(host);
    }
    root.classList.add('stx-spk-host');
    const light = !isDark(root);
    const key = [sp.id, sp.color, light ? 'l' : 'd'].join('.');
    if (host.getAttribute('data-stx-spk') !== key) {
      host.textContent = '';
      host.setAttribute('data-stx-spk', key);
    }
    const bh = Math.max(480, Math.round(innerHeight || 800));
    const total = root.offsetHeight || bh;
    const n = Math.min(SPK_MAX_BLOCKS, Math.max(1, Math.ceil(total / bh)));
    if (host.getAttribute('data-stx-h') !== String(bh)) {
      host.setAttribute('data-stx-h', String(bh));
      host.style.setProperty('--stx-spk-h', bh + 'px');
      [...host.children].forEach((b, i) => (b.style.top = i * bh + 'px'));
    }
    while (host.children.length > n) host.lastElementChild.remove();
    for (let i = host.children.length; i < n; i++) {
      const L = SP.layersFor(sp.id, sp.color, { n: 1.4, size: 1.1, dur: 2.2, seed: i });
      if (!L) return;
      L.classList.toggle('stx-spk-onlight', light);
      L.style.top = i * bh + 'px';
      host.appendChild(L);
    }
  }

  /** Is the page behind a node dark (the theme)? */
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

  /**
   * The wallpaper behind the name and numbers, and behind what's under the
   * tabs. A live one (a reward at 1,000 flowers) is drawn on a canvas, and its
   * own shapes grow and light up near the mouse (on a phone, as you scroll).
   */
  const liveOf = new WeakMap();
  function setLive(n, pattern, dark, opts) {
    let h = liveOf.get(n);
    if (!pattern || !PT || !PT.isLive(pattern.id)) {
      if (h) h.stop();
      liveOf.delete(n);
      return false;
    }
    if (!h || !n.contains(n.querySelector(':scope > .stx-pat-cv'))) {
      if (h) h.stop();
      h = PT.live(n, opts);
      liveOf.set(n, h);
    }
    h.set(pattern.id, pattern.color, pattern.level, dark);
    return true;
  }
  /** A pattern (still or live) as a box's own background; null takes it off. */
  function setWallpaper(n, pattern, dark, opts) {
    const p = pattern && PT && PT.byId(pattern.id) ? pattern : null;
    // a live one in the theme's own colors is drawn again when the theme changes
    const key = p ? [p.id, p.color, p.level, dark ? 'd' : 'l', PT.isLive(p.id) && !p.color ? document.documentElement.getAttribute('data-stips-theme') || '' : ''].join('.') : '';
    if ((n.getAttribute('data-stx-pat') || '') === key && (!key || !PT.isLive(p.id) || n.querySelector(':scope > .stx-pat-cv'))) return;
    const live = setLive(n, p, dark, opts);
    if (p) {
      n.style.setProperty('background-image', live ? 'none' : PT.imageOf(p.id, p.color, p.level, dark), 'important');
      n.setAttribute('data-stx-pat', key);
      n.classList.add('stx-pat');
    } else {
      n.style.removeProperty('background-image');
      n.removeAttribute('data-stx-pat');
      n.classList.remove('stx-pat');
    }
  }
  // The tabs under the profile, by their names (the order could change).
  const TAB_SPOTS = [
    [/תודות/, 'thanks'],
    [/פעילות/, 'activity'],
    [/אודות/, 'about'],
  ];
  /** Where a pattern can show: [node, spot bit], the top first. */
  function patternSpots(card, root) {
    const out = [];
    const top = card.querySelector(':scope > .content');
    if (top) out.push([top, PF.SPOTS.top]);
    const g = root && root.querySelector('mat-tab-group.profile-page-tabs');
    if (!g) return out;
    // before 1.4 it lay behind all the tabs at once: take that off
    const wrap = g.querySelector('.mat-tab-body-wrapper');
    if (wrap && wrap.hasAttribute('data-stx-pat')) out.push([wrap, 0]);
    const labels = [...g.querySelectorAll('.mat-tab-label')];
    const bodies = [...g.querySelectorAll('mat-tab-body')];
    labels.forEach((l, i) => {
      const t = TAB_SPOTS.find(([rx]) => rx.test(l.textContent || ''));
      const body = bodies[i];
      if (!t || !body) return;
      // Each tab's content, not its box: the boxes of the hidden tabs lie right
      // over the shown one, so in 1.4.0 every chosen tab's pattern showed in
      // all of them, one over the other. The content of a hidden tab is moved
      // out of sight with it. (A box painted by 1.4.0 is cleaned first.)
      if (body.hasAttribute('data-stx-pat')) out.push([body, 0]);
      const inner = body.querySelector(':scope > .mat-tab-body-content');
      if (inner) out.push([inner, PF.SPOTS[t[1]]]);
    });
    return out;
  }
  function paintPattern(card, root, pattern) {
    for (const [n, bit] of patternSpots(card, root)) {
      const here = !!pattern && !!(bit & (pattern.spots || PF.SPOTS_ALL));
      setWallpaper(n, here ? pattern : null, here && isDark(n));
    }
  }

  /**
   * Spotify links in the description become Spotify's own players, right
   * where each link was (they never play by themselves). Stips's own text is
   * left as it is and hidden; a copy with the players in it is shown instead,
   * made again only when the text changes, so a playing song never reloads.
   * People without Stips++ (or with the switch off) see the link as usual.
   */
  const SP_MAX = 5;
  function paintText(root, spotify, cards) {
    if (!root) return;
    const text = root.querySelector('.profile-text-status .content .text:not(.stx-sp-copy)');
    const copy = root.querySelector('.profile-text-status .stx-sp-copy');
    const src = text ? linesOf(text) : '';
    const CF = globalThis.StipsCardFormat;
    // an answer's text is there for people without Stips++: a song in it isn't yours
    const links = spotify && text && RF ? RF.spotifyLinks(CF ? src.split('\n').filter((l) => !CF.isSay(l)).join('\n') : src, SP_MAX) : [];
    const shown = text && CF && globalThis.StipsCards && SETTING('profileCards') ? cards.filter((c) => CF.links(src).some((l) => l.ask === c.ask)) : [];
    if (!links.length && !shown.length) {
      if (copy) copy.remove();
      if (text) {
        text.classList.remove('stx-sp-src');
        text.parentElement.classList.remove('stx-sp-open');
      }
      return;
    }
    const key = links.map((l) => l.type + ':' + l.id).join(',') + '|' + shown.map((c) => c.ask + '/' + c.ans).join(',') + '|' + src;
    if (copy && copy.getAttribute('data-stx-sp') === key && copy.previousElementSibling === text && text.classList.contains('stx-sp-src')) return;
    const out = richCopy(text, links, shown);
    out.setAttribute('data-stx-sp', key);
    // what is already drawn stays (a player keeps playing, a card isn't loaded again)
    if (copy) for (const old of copy.querySelectorAll('[data-stx-k]')) {
      const now = out.querySelector('[data-stx-k="' + old.getAttribute('data-stx-k') + '"]');
      if (now && !old.querySelector('iframe')) now.replaceWith(old);
    }
    if (copy) copy.remove();
    text.after(out);
    text.classList.add('stx-sp-src');
    text.parentElement.classList.toggle('stx-sp-open', shown.length > 0);
  }
  /** A description's text with its line breaks (Stips draws them as <br>, which textContent leaves out). */
  function linesOf(n) {
    let t = '';
    for (const c of n.childNodes) t += c.nodeType === 3 ? c.nodeValue : c.nodeName === 'BR' ? '\n' : linesOf(c);
    return t;
  }
  /** Takes out "תשובה מוצגת: ..." under the link of an answer that is shown as a card. */
  function dropSaid(out, cards) {
    const CF = globalThis.StipsCardFormat;
    const line = []; // the nodes of the line being read
    let text = '';
    let above = false; // the line before it is such a link
    const nodes = [];
    (function walk(n) {
      for (const c of n.childNodes) c.nodeType !== 1 || c.nodeName === 'BR' || !c.querySelector('br') ? nodes.push(c) : walk(c);
    })(out);
    const end = (br) => {
      if (above && CF.isSay(text)) {
        for (const n of line) n.remove();
        if (br) br.remove();
        above = false;
      } else {
        const l = CF.links(text);
        above = l.length === 1 && l[0].len === text.trim().length && cards.some((c) => c.ans && c.ask === l[0].ask);
      }
      line.length = 0;
      text = '';
    };
    for (const n of nodes) {
      if (n.nodeName === 'BR') {
        end(n);
        continue;
      }
      line.push(n);
      text += n.nodeType === 3 ? n.nodeValue.replace(/\n/g, ' ') : n.nodeType === 1 ? n.textContent : '';
    }
    end(null);
  }
  /** A copy of the description with Spotify players and question cards in the places of their links. */
  function richCopy(text, links, cards) {
    const out = text.cloneNode(true);
    out.classList.add('stx-sp-copy');
    out.classList.remove('stx-sp-src'); // Stips wrote a new text into the same element: it is still marked as hidden
    out.removeAttribute('id');
    const done = new Set();
    const CF = globalThis.StipsCardFormat;
    if (cards.some((c) => c.ans)) dropSaid(out, cards);
    const once = (key, make) => {
      if (done.has(key)) return document.createTextNode('');
      done.add(key);
      const n = make();
      n.setAttribute('data-stx-k', key);
      return n;
    };
    const find = (str) => {
      let best = null;
      for (const l of links) {
        const m = new RegExp('https?://open\\.spotify\\.com/(?:intl-[a-z]{2}(?:-[a-z]{2})?/)?' + l.type + '/' + l.id + '[^\\s<]*').exec(str);
        if (m && (!best || m.index < best.at)) best = { at: m.index, len: m[0].length, node: () => once(l.type + ':' + l.id, () => spotifyPlayer(l)) };
      }
      if (cards.length) {
        for (const l of CF.links(str)) {
          const c = cards.find((x) => x.ask === l.ask);
          if (c && (!best || l.at < best.at)) best = { at: l.at, len: l.len, node: () => once('ask:' + c.ask + '/' + c.ans, () => globalThis.StipsCards.node(c)) };
        }
      }
      return best;
    };
    // a link the site already made clickable: the whole link goes
    for (const a of [...out.querySelectorAll('a')]) {
      const hit = find(a.getAttribute('href') || '') || find(a.textContent);
      if (hit) a.replaceWith(hit.node());
    }
    // plain text: cut the link out of it
    const walker = document.createTreeWalker(out, NodeFilter.SHOW_TEXT, { acceptNode: (t) => (t.parentElement && t.parentElement.closest('[data-stx-k]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    for (let t of texts) {
      let hit = find(t.nodeValue);
      while (hit) {
        const rest = t.splitText(hit.at);
        const after = rest.splitText(hit.len);
        rest.replaceWith(hit.node());
        t = after;
        hit = find(t.nodeValue);
      }
    }
    // a card is a block: no empty line is left around it
    for (const n of out.querySelectorAll('[data-stx-k]')) for (const side of ['previousSibling', 'nextSibling']) {
      let x = n[side];
      while (x && x.nodeType === 3 && !x.nodeValue.trim()) x = x[side];
      if (x && x.nodeName === 'BR') x.remove();
    }
    return out;
  }
  function spotifyPlayer(l) {
    const w = el('span', 'stx-sp-item ' + (l.tall ? 'stx-sp-tall' : 'stx-sp-short'));
    const f = document.createElement('iframe');
    // eager: a lazy frame inside a layer that opens with an animation can stay blank
    f.loading = 'eager';
    f.title = 'נגן Spotify';
    f.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.setAttribute('frameborder', '0');
    let loaded = false;
    f.addEventListener('load', () => {
      loaded = true;
      w.classList.add('stx-sp-ready');
    });
    // Spotify's player didn't come up: a way to open the song, and to try again
    setTimeout(() => {
      if (loaded || !w.isConnected) return;
      const fb = el('span', 'stx-sp-fallback');
      const open = document.createElement('a');
      open.href = 'https://open.spotify.com/' + l.type + '/' + l.id;
      open.target = '_blank';
      open.rel = 'noopener';
      open.textContent = 'פתיחה ב-Spotify';
      const again = el('button', '', 'לנסות שוב');
      again.type = 'button';
      again.addEventListener('click', () => {
        fb.remove();
        f.src = l.src + '?utm_source=generator&t=' + Date.now();
      });
      fb.append(open, again);
      w.appendChild(fb);
    }, 15000);
    f.src = l.src + '?utm_source=generator';
    w.appendChild(f);
    return w;
  }

  function headerUser(header) {
    const a = header.querySelector('.send-message-button a[href^="/messages/"]');
    const m = a && /^\/messages\/(\d+)/.exec(a.getAttribute('href') || '');
    if (m) return Number(m[1]);
    const p = /^\/profile\/(\d+)/.exec(location.pathname);
    return p ? Number(p[1]) : 0;
  }

  function isMine(uid) {
    const me = myId();
    return !!me && uid === me;
  }

  /**
   * A profile's theme (a reward at 900 flowers): while it is open, the site
   * is shown in it, if you leave "ערכות נושא של פרופילים" on in the settings.
   */
  function profileTheme(header, style) {
    const T = globalThis.StipsThemes;
    if (!T || !T.preview) return;
    const id = style && style.theme && SETTING('profileThemes') ? THEME_IDS[style.theme - 1] || '' : '';
    // a question may be open over the profile, with a theme of its own (question-look.js)
    T.preview(id || null, 'profile');
  }

  function refresh() {
    if (!SETTING('looks')) {
      unpaintAround();
      profileTheme(null, null);
      return;
    }
    paintAround();
    const headers = [...document.querySelectorAll(HEADER_SEL)];
    let top = null;
    for (const header of headers) {
      const uid = headerUser(header);
      if (!uid) continue;
      const raw = preview && preview.userid === uid ? preview.style : looks[uid];
      let style = raw ? PF.normalize(raw) : null;
      if (style && !isMine(uid)) style = verified(uid, style).style;
      paint(header, style);
      if (header.offsetParent || header.getClientRects().length) {
        top = style;
        comeIn(header, uid, raw, style);
      }
      if (isMine(uid)) {
        addButton(header);
        if (style && !preview) checkMine(style);
      } else {
        const b = header.querySelector('.stx-pf-btn');
        if (b) b.remove();
      }
    }
    // the menu's live preview shows your own choice; otherwise the open profile's
    profileTheme(null, headers.length ? top : null);
    fitTextarea();
  }

  // ------------------------------------------------------- the entrance ---
  // Once for each time a profile opens, and only when it opens: a look that is
  // known later than LATE just shows (on a phone's network it takes a while).
  const LATE = 1600;
  const EN = globalThis.StipsEntrance;
  const opened = new WeakMap(); // profile page -> { uid, at, done }
  function comeIn(header, uid, raw, style) {
    const root = EN && header.closest('app-user-profile');
    if (!root || preview) return;
    let o = opened.get(root);
    if (!o || o.uid !== uid) opened.set(root, (o = { uid, at: performance.now(), done: false }));
    if (o.done || raw === undefined) return;
    if (style && raw && raw.entrance && !style.entrance && performance.now() - o.at < LATE) return; // their flowers are on the way
    o.done = true;
    if (!style || !style.entrance || performance.now() - o.at > LATE || document.hidden || !EN.allowed()) return;
    EN.play(EN.partsOf(root), style.entrance, { wait: 650 });
  }
  /** A profile is opening: draw its look in the same frame it appears, not a moment later. */
  function whenOpens(uid) {
    const until = performance.now() + 2500;
    const look = () => {
      for (const h of document.querySelectorAll(HEADER_SEL)) {
        const root = h.closest('app-user-profile');
        const o = root && opened.get(root);
        if (headerUser(h) === uid && h.getClientRects().length && !(o && o.uid === uid && o.done)) return refresh();
      }
      if (performance.now() < until) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }

  /**
   * Your own look on your profile: rewards it already uses count as claimed,
   * and a part your flowers don't reach (any more) gets a note with a fix,
   * since nobody else sees it.
   */
  let warnedFor = '';
  function checkMine(style) {
    const R = RW();
    if (!R) return;
    R.adopt(style);
    const miss = myMissing(style);
    const key = miss.join(',');
    const old = document.querySelector('.stx-rw-warn-page');
    if (!miss.length) {
      if (old) old.remove();
      return;
    }
    if (warnedFor === key) return;
    warnedFor = key;
    if (old) old.remove();
    const w = el('div', 'stx-rw-warn stx-rw-warn-page');
    w.setAttribute('role', 'status');
    w.appendChild(icon('info'));
    const names = miss.map((r) => RF.rewardById(r).title).join(', ');
    const at = Math.max(...miss.map((r) => RF.rewardById(r).at));
    w.appendChild(el('span', 'stx-rw-warn-txt', 'חלק מהעיצוב שלך (' + names + ') דורש ' + at + ' פרחים, ולכן אחרים לא רואים אותו. אפשר להוריד אותו ולשמור את כל השאר.'));
    const fix = el('button', '', 'תיקון אוטומטי');
    fix.type = 'button';
    const x = el('button', 'stx-rw-warn-x', '✕');
    x.type = 'button';
    x.setAttribute('aria-label', 'סגירה');
    w.append(fix, x);
    x.addEventListener('click', () => w.remove());
    fix.addEventListener('click', async () => {
      fix.disabled = true;
      fix.textContent = 'מתקן…';
      try {
        const clean = RF.sanitize(style, (r) => R.eligible(r)).style;
        const saved = await save(clean);
        looks[myId()] = saved;
        w.remove();
        toast('העיצוב תוקן', 'כל השאר נשאר כמו שהיה.');
        schedule();
      } catch (e) {
        fix.disabled = false;
        fix.textContent = 'תיקון אוטומטי';
        toast('לא הצלחנו לתקן כרגע', errorText(String((e && e.message) || e)));
      }
    });
    document.body.appendChild(w);
  }

  const SETTING = (k) => !globalThis.StipsSettings || globalThis.StipsSettings.on(k);
  // a profile theme's number (saved in profiles: fixed forever) -> themes.js's id
  const THEME_IDS = ['default', 'cream', 'frost', 'lavender', 'midnight', 'amoled', 'slate', 'tomorrow', 'forest', 'solarized', 'dracula'];
  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    const go = () => {
      queued = false;
      refresh();
    };
    // after a scroll stops, not during it (idle.js): measuring posts mid-scroll is what stutters
    if (globalThis.StipsIdle) globalThis.StipsIdle.later(go, 60);
    else setTimeout(go, 60);
  }

  // Your description's edit box: leave room for the invisible look.
  function fitTextarea() {
    const ta = document.querySelector('app-user-profile .profile-text-status textarea');
    if (!ta) return;
    // and for the saved settings (sync.js), which ride right after it
    let kept = 0;
    try {
      const st = JSON.parse(localStorage.getItem(MINE_KEY + ':' + myId()) || 'null');
      kept = st && typeof st.sync === 'string' ? st.sync.length : 0;
    } catch (e) {
      kept = 0;
    }
    const room = PF.MAX_TEXT - PF.encode(myStyle()).length - kept;
    if (ta.maxLength !== room) ta.maxLength = room;
  }

  // ------------------------------------------------------------ button ---

  function addButton(header) {
    let bar = header.querySelector('.user-profile-toolbar');
    if (!bar) bar = header;
    if (bar.querySelector('.stx-pf-btn')) return;
    const b = el('button', 'stx-pf-btn');
    b.type = 'button';
    b.title = 'עיצוב הפרופיל';
    b.setAttribute('aria-label', 'עיצוב הפרופיל');
    b.appendChild(icon('palette'));
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openMenu(headerUser(header), header);
    });
    bar.appendChild(b);
    if (RW()) RW().dot(b);
  }

  // ------------------------------------------------------------- toast ---

  let toastTimer = 0;
  function toast(title, sub) {
    let t = document.querySelector('.stx-pf-toast');
    if (!t) {
      t = el('div', 'stx-pf-toast');
      t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.textContent = '';
    const ic = el('span', 'stx-pf-toast-ic');
    ic.appendChild(icon('check'));
    const txt = el('div', 'stx-pf-toast-txt');
    txt.appendChild(el('b', '', title));
    if (sub) txt.appendChild(el('span', '', sub));
    t.append(ic, txt);
    requestAnimationFrame(() => t.classList.add('stx-show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('stx-show'), 4200);
  }

  // -------------------------------------------------------------- save ---

  let reqSeq = 0;
  function save(style) {
    const req = 'p' + Date.now() + '-' + ++reqSeq;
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
        if (d.ok) resolve(PF.normalize(d.style));
        else reject(new Error(d.error || 'save'));
      };
      const timer = setTimeout(() => {
        window.removeEventListener('stx:profile-saved', done);
        reject(new Error('timeout'));
      }, 25e3);
      window.addEventListener('stx:profile-saved', done);
      window.dispatchEvent(new CustomEvent('stx:profile-save', { detail: JSON.stringify({ req, style }) }));
    });
  }

  function errorText(code) {
    if (/too_long/.test(code)) return 'התיאור בפרופיל שלך ארוך מדי בשביל עיצוב. קצר אותו קצת ונסה שוב.';
    if (/signin/.test(code)) return 'צריך להיות מחובר כדי לשמור את העיצוב.';
    if (/verify/.test(code)) return 'העיצוב לא נשמר. נסה שוב.';
    if (/paused|rate/.test(code)) return 'סטיפס מגביל כרגע בקשות. נסה שוב בעוד כמה דקות.';
    return 'לא הצלחנו לשמור כרגע. נסה שוב בעוד רגע.';
  }

  // -------------------------------------------------------------- menu ---

  function avatarOf(header) {
    const card = header && header.parentElement;
    const img = card && card.querySelector('.content .avatar img');
    const name = card && card.querySelector('.content .nickname');
    return {
      src: img && img.getAttribute('src'),
      name: (name && name.textContent.trim()) || '',
      letter: ((card && card.querySelector('.content .avatar .letter')) || {}).textContent || '',
    };
  }

  /**
   * A picture with room for a frame: the box is the frame's size and the
   * picture is its middle 70%, so any frame fits it exactly.
   */
  function framedPicture(who, cls) {
    const box = el('span', 'stx-pf-pic ' + (cls || ''));
    const a = el('span', 'stx-pf-pic-img');
    if (who.src) {
      const im = document.createElement('img');
      im.src = who.src;
      im.alt = '';
      a.appendChild(im);
    } else {
      a.textContent = who.letter || (who.name || '?').slice(0, 1);
    }
    const fr = el('span', 'stx-pf-pic-frame');
    box.append(a, fr);
    return { box, setFrame: (f) => (fr.style.backgroundImage = f ? f.css : '') };
  }

  /** A section card: title row (with an optional control on the other side) and content. */
  function section(title, side) {
    const s = el('div', 'stx-pf-sec');
    const h = el('div', 'stx-pf-sec-h');
    h.appendChild(el('span', 'stx-pf-sec-t', title));
    if (side) h.appendChild(side);
    s.appendChild(h);
    return s;
  }

  /** Material-like choice chips. */
  function chipRow(items, onPick) {
    const row = el('div', 'stx-pf-chips');
    const els = items.map((g) => {
      const c = el('button', 'stx-pf-chip', g.name);
      c.type = 'button';
      c.addEventListener('click', () => onPick(g.id));
      row.appendChild(c);
      return { id: g.id, c };
    });
    return {
      node: row,
      update(on) {
        for (const { id, c } of els) {
          c.classList.toggle('stx-on', id === on);
          c.setAttribute('aria-pressed', String(id === on));
        }
      },
    };
  }

  /** Color swatches + "your own color" (the system color picker). */
  function colorSection(title, colors, pick) {
    const own = el('label', 'stx-pf-own');
    own.title = 'בחירת צבע משלך';
    const dot = el('span', 'stx-pf-own-dot');
    dot.appendChild(icon('picker'));
    const ownTxt = el('span', 'stx-pf-own-txt', 'צבע משלך');
    const input = document.createElement('input');
    input.type = 'color';
    input.setAttribute('aria-label', 'בחירת צבע משלך');
    own.append(dot, ownTxt, input);
    input.addEventListener('input', () => pick(input.value.toLowerCase()));

    const sec = section(title, own);
    const sw = el('div', 'stx-pf-swatches');
    sw.style.setProperty('--stx-cols', String(colors.length / 2));
    sw.style.setProperty('--stx-cols-m', String(colors.length / 3));
    const swatches = colors.map((c) => {
      const s = el('button', 'stx-pf-swatch');
      s.type = 'button';
      s.style.background = c;
      s.title = c.toUpperCase();
      s.setAttribute('aria-label', c.toUpperCase());
      if (BG.isLight(c)) s.classList.add('stx-pf-light');
      s.appendChild(icon('check'));
      s.addEventListener('click', () => pick(c));
      sw.appendChild(s);
      return { c, s };
    });
    sec.appendChild(sw);

    function update(color) {
      const cur = color || '';
      let preset = false;
      for (const { c, s } of swatches) {
        const on = c === cur;
        preset = preset || on;
        s.classList.toggle('stx-on', on);
        s.setAttribute('aria-pressed', String(on));
      }
      const mine = !!cur && !preset;
      own.classList.toggle('stx-on', mine);
      if (mine) own.style.setProperty('--stx-own', cur);
      else own.style.removeProperty('--stx-own');
      ownTxt.textContent = mine ? cur.toUpperCase() : 'צבע משלך';
      ownTxt.dir = mine ? 'ltr' : 'rtl';
      if (cur) input.value = cur;
    }
    return { node: sec, update };
  }

  // ---------------------------------------- flower path rewards in the menu ---

  const REWARD_TITLE = (id) => (RF && RF.rewardById(id) ? RF.rewardById(id) : null);
  const canUse = (id) => !id || (!!RW() && RW().usable(id));

  /**
   * A reward you can't choose yet: the tile stays in its place, dimmed, with a
   * chip saying how many flowers it needs (or a red "to collect" one when it
   * waits in the path). Clicking it opens the path at that reward.
   */
  function lockTile(t, rewardId) {
    const R = RW();
    const st = !rewardId ? 'open' : !R ? 'locked' : R.usable(rewardId) ? 'open' : R.state(rewardId);
    const key = rewardId ? st : '';
    if ((t.getAttribute('data-stx-lock') || '') === key) return;
    t.setAttribute('data-stx-lock', key);
    t.classList.toggle('stx-pf-locked', st === 'locked' || st === 'claimable');
    t.classList.toggle('stx-pf-claimable', st === 'claimable');
    const old = t.querySelector(':scope > .stx-rw-lockchip');
    if (old) old.remove();
    const base = t.getAttribute('data-stx-name') || t.title || '';
    if (st !== 'locked' && st !== 'claimable') {
      if (base) t.setAttribute('aria-label', base);
      return;
    }
    const r = REWARD_TITLE(rewardId);
    t.prepend(lockChip(rewardId, st));
    if (!t.hasAttribute('data-stx-name') && base) t.setAttribute('data-stx-name', base);
    t.setAttribute('aria-label', base + (st === 'claimable' ? ' · פרס שמחכה לאיסוף במסלול הפרחים' : ' · נפתח ב-' + r.at + ' פרחים'));
  }

  /** "🔒 🌸 800" or "🎁 לאסוף": what a reward needs. */
  function lockChip(rewardId, st) {
    const R = RW();
    const r = REWARD_TITLE(rewardId);
    const chip = el('span', 'stx-rw-lockchip');
    if (R) {
      chip.appendChild(R.icon(st === 'claimable' ? 'gift' : 'lock'));
      if (st === 'claimable') chip.appendChild(document.createTextNode('לאסוף'));
      else {
        chip.appendChild(R.icon('flower', 'stx-rw-fl'));
        chip.appendChild(document.createTextNode(Number(r.at).toLocaleString('he-IL')));
      }
    }
    return chip;
  }

  /** A switch row (or a whole section) for a reward: locked until it can be used. */
  function lockRow(row, rewardId) {
    const R = RW();
    const st = !R ? 'locked' : R.usable(rewardId) ? 'open' : R.state(rewardId);
    if ((row.getAttribute('data-stx-lock') || '') === st) return;
    row.setAttribute('data-stx-lock', st);
    row.classList.toggle('stx-pf-locked', st !== 'open');
    row.classList.toggle('stx-pf-claimable', st === 'claimable');
    const old = row.querySelector(':scope > .stx-rw-lockchip');
    if (old) old.remove();
    if (st !== 'open') row.prepend(lockChip(rewardId, st));
  }
  const ownerOf = (kind, id) => (RF ? RF.owner(kind, id) : null);
  const openPath = (rewardId) => RW() && RW().open(rewardId);

  /** A little picture of the site in a theme (null: a "none" sign). */
  function themeSwatch(th) {
    const sw = el('span', 'stx-pf-ttile-sw');
    if (th) {
      const k = th.colors || { bg: '#f5f5f5', surface: '#ffffff', 'header-bg': '#09c286', accent: '#09c286', text: '#333333' };
      sw.style.background = k.bg;
      const bar = el('i', 'stx-pf-tt-bar');
      bar.style.background = k['header-bg'];
      const card = el('i', 'stx-pf-tt-card');
      card.style.background = k.surface;
      const ln = el('i', 'stx-pf-tt-line');
      ln.style.background = k.text;
      const dotc = el('i', 'stx-pf-tt-dot');
      dotc.style.background = k.accent;
      card.append(ln, dotc);
      sw.append(bar, card);
    } else {
      const no = el('span', 'stx-pf-ft-none');
      no.appendChild(icon('none'));
      sw.appendChild(no);
    }
    return sw;
  }

  let menuApi = null; // the open menu: { setTab }

  function openMenu(uid, header, whoIn, startTab) {
    if (!uid) return;
    if (document.querySelector('.stx-pf-back')) {
      if (menuApi && startTab) menuApi.setTab(startTab);
      return;
    }
    const saved = PF.normalize(myStyle());
    // where each card stands among the description's lines; one whose link was deleted is gone
    const CF = globalThis.StipsCardFormat;
    const placed = CF ? CF.layout(myText(), saved.cards) : null;
    if (placed && myText() != null) saved.cards = placed.cards.map(({ ask, ans, at }) => ({ ask, ans, at }));
    const sameLook = (a, b) => PF.same(a, b) && a.cards.every((c, i) => c.at === b.cards[i].at);
    // an answer card from before its text was written under the link: worth saving once
    const untold = () => !!placed && draft.cards.some((c) => c.ans && placed.cards.some((p) => p.ask === c.ask && !p.said && !p.inline));
    if (RW()) RW().adopt(saved);
    let draft = PF.normalize(saved);
    let tab = startTab || 'bg';
    let bgGroup = 'all';
    let frameGroup = 'all';
    let busy = false;
    let pvCss = null;
    const lastFocus = document.activeElement;
    const who = whoIn || avatarOf(header);

    const back = el('div', 'stx-pf-back');
    const box = el('div', 'stx-pf-dialog');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'עיצוב הפרופיל');
    back.appendChild(box);

    // the bar of Stips's own forms: back, the title, and "save" at its end
    const head = el('div', 'stx-pf-head');
    const x = el('button', 'stx-pf-x');
    x.type = 'button';
    x.title = 'חזרה';
    x.setAttribute('aria-label', 'סגירה');
    x.appendChild(icon('back'));
    const resetBtn = el('button', 'stx-pf-hb stx-pf-reset');
    resetBtn.type = 'button';
    resetBtn.title = 'איפוס לעיצוב הרגיל';
    resetBtn.setAttribute('aria-label', 'איפוס לעיצוב הרגיל');
    resetBtn.appendChild(icon('reset'));
    const ok = el('button', 'stx-pf-save');
    ok.type = 'button';
    const okLabel = el('span', '', 'שמירה');
    ok.append(okLabel);
    head.append(x, el('div', 'stx-pf-title', 'עיצוב הפרופיל'));
    if (RW() && RF) {
      const path = el('button', 'stx-pf-hb stx-pf-pathbtn');
      path.type = 'button';
      path.title = 'מסלול הפרחים';
      path.setAttribute('aria-label', 'מסלול הפרחים');
      path.append(RW().icon('flower'), el('span', '', 'מסלול הפרחים'));
      path.addEventListener('click', () => RW().open());
      head.appendChild(path);
      RW().dot(path);
    }
    head.append(resetBtn, ok);

    // leaving with a choice that wasn't saved asks once
    const ask = el('div', 'stx-pf-ask');
    ask.hidden = true;
    ask.setAttribute('role', 'alert');
    const askLeave = el('button', '', 'יציאה בלי לשמור');
    askLeave.type = 'button';
    ask.append(el('span', '', 'השינויים עוד לא נשמרו'), askLeave);

    // a part of your look your flowers don't reach: nobody else sees it
    const warn = el('div', 'stx-rw-warn');
    warn.hidden = true;
    const warnTxt = el('span', 'stx-rw-warn-txt');
    const warnFix = el('button', '', 'להוריד');
    warnFix.type = 'button';
    warn.append(icon('info'), warnTxt, warnFix);
    warnFix.addEventListener('click', () => {
      const R = RW();
      if (!R) return;
      draft = RF.sanitize(draft, (r) => R.eligible(r)).style;
      err.hidden = true;
      render();
    });

    // live preview: a small copy of your profile card
    const pv = el('div', 'stx-pf-preview');
    const pvBg = el('div', 'stx-pf-pv-bg');
    const pvPic = framedPicture(who, 'stx-pf-pv-pic');
    const pvName = el('div', 'stx-pf-pv-name');
    const pvNameText = el('span', 'stx-pf-pv-nm', who.name);
    let pvBadge = badge();
    pvName.append(pvNameText, pvBadge);
    const pvLabel = el('div', 'stx-pf-pv-label');
    const pvStats = el('div', 'stx-pf-pv-stats');
    const pageStats = header ? [...header.parentElement.querySelectorAll('.stats-tabs .tab')].map((t) => {
      const l = t.querySelector('.label');
      const name = (l && l.textContent.trim()) || '';
      return [t.textContent.replace(name, '').trim(), name];
    }).filter((p) => p[1]) : [];
    for (const [n, name] of pageStats.length ? pageStats : [['', 'פרחים'], ['', 'תשובות'], ['', 'שאלות']]) {
      const t = el('span', 'stx-pf-pv-stat');
      t.append(el('b', '', n || '·'), el('small', '', name));
      pvStats.appendChild(t);
    }
    pv.append(pvBg, pvPic.box, pvName, pvStats, pvLabel);
    const pvParts = { card: pv, bg: [pvBg], pic: [pvPic.box], name: [pvName], stats: [...pvStats.children] };
    let stopPlay = null;
    const playEntrance = (id) => {
      if (stopPlay) stopPlay();
      stopPlay = id && EN ? EN.play(pvParts, id, { keep: true }) : null;
    };

    // tabs, like the site's own
    const TABS = [
      { id: 'bg', name: 'רקע' },
      { id: 'frame', name: 'מסגרת' },
      { id: 'name', name: 'שם' },
      { id: 'more', name: 'אפקטים' },
      { id: 'show', name: 'תוכן' },
    ];
    const tabs = el('div', 'stx-pf-tabs');
    tabs.setAttribute('role', 'tablist');
    const ink = el('span', 'stx-pf-ink');
    const tabEls = TABS.map((t) => {
      const b = el('button', 'stx-pf-tab');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.append(el('span', 'stx-pf-tab-t', t.name));
      b.addEventListener('click', () => {
        tab = t.id;
        render();
        panes.scrollTop = 0;
      });
      tabs.appendChild(b);
      return { t, b };
    });
    tabs.appendChild(ink);
    ink.style.width = 100 / TABS.length + '%';
    const panes = el('div', 'stx-pf-panes');
    // each tile is drawn when it comes near the view (not all of them when the window opens)
    const seen = new WeakMap();
    const io =
      'IntersectionObserver' in window
        ? new IntersectionObserver(
            (list) => {
              for (const e of list) {
                if (!e.isIntersecting) continue;
                io.unobserve(e.target);
                const paint = seen.get(e.target);
                if (paint) paint();
              }
            },
            { root: panes, rootMargin: '240px 0px' }
          )
        : null;
    const whenSeen = (node, paint) => {
      if (!io) return paint();
      seen.set(node, paint);
      io.observe(node);
    };
    // A live background's scene is kept only while its tile is near the view:
    // with all 90 drawn at once a phone runs out of room for them, and the
    // preview and the top of the window flicker as you scroll.
    const nearFns = new WeakMap();
    const nearObs =
      'IntersectionObserver' in window
        ? new IntersectionObserver(
            (list) => {
              for (const e of list) {
                const f = nearFns.get(e.target);
                if (f) f(e.isIntersecting);
              }
            },
            { root: panes, rootMargin: '160px 0px' }
          )
        : null;
    const whileNear = (node, fn) => {
      if (!nearObs) return fn(true);
      nearFns.set(node, fn);
      nearObs.observe(node);
    };

    // --- background: one color, or one of the backgrounds
    const paneBg = el('div', 'stx-pf-pane');
    const headerColors = colorSection('צבע', BG.COLORS, (c) => choose({ header: { kind: 'color', color: c } }));
    const bgSec = section('רקעים');
    const bgChips = chipRow([{ id: 'all', name: 'הכל' }, ...(AN && RF ? [{ id: 'anim', name: 'רקעים חיים ✦' }] : []), ...BG.GROUPS], (g) => {
      bgGroup = g;
      render();
    });
    const grid = el('div', 'stx-pf-grid');
    const tileOf = (name, css, onClick, anim, live = true) => {
      const t = el('button', 'stx-pf-tile');
      t.type = 'button';
      t.title = name;
      t.setAttribute('aria-label', name);
      const sw = el('span', 'stx-pf-tile-bg');
      if (anim) {
        sw.style.background = css;
        whileNear(t, (on) => setAnim(sw, on ? anim : 0));
      } else {
        whenSeen(t, () => {
          sw.style.background = css;
        });
      }
      const ck = el('span', 'stx-pf-tile-ck');
      ck.appendChild(icon('check'));
      t.append(sw, ck, el('span', 'stx-pf-tile-name', name));
      if (anim && live) t.appendChild(el('span', 'stx-pf-tile-live'));
      t.addEventListener('click', onClick);
      grid.appendChild(t);
      return t;
    };
    const plainTile = tileOf('רגיל', BG.DEFAULT_COLOR, () => choose({ header: null }));
    const tiles = BG.list.map((b) => ({ b, t: tileOf(b.name, b.css, () => choose({ header: { kind: 'bg', id: b.id } }), AN && b.draw ? b.id : 0, false) }));
    // the animated backgrounds (rewards of the flower path), those you have first
    const animTiles = [];
    const animHeads = [];
    if (AN && RF) {
      let lastGroup = null;
      for (const b of AN.list) {
        const reward = ownerOf('bg', b.id);
        // a heading for each collection: its name, and what opens it
        if (b.group !== lastGroup) {
          lastGroup = b.group;
          const g = (AN.GROUPS || []).find((x) => x.id === b.group);
          const h = el('div', 'stx-pf-grid-h');
          h.appendChild(el('span', 'stx-pf-grid-ht', 'רקעים חיים: ' + (g ? g.name : '')));
          const side = el('button', 'stx-pf-grid-hs');
          side.type = 'button';
          side.addEventListener('click', () => !canUse(reward) && openPath(reward));
          h.appendChild(side);
          grid.appendChild(h);
          animHeads.push({ h, side, reward, n: AN.list.filter((x) => x.group === b.group).length });
        }
        const pick = () => (canUse(reward) ? choose({ header: { kind: 'bg', id: b.id } }) : openPath(reward));
        animTiles.push({ b, reward, t: tileOf(b.name, b.css, pick, b.id) });
      }
    }
    bgSec.append(bgChips.node, grid);
    paneBg.append(headerColors.node, bgSec);

    // --- frames
    const paneFrame = el('div', 'stx-pf-pane');
    const frSec = section('מסגרת לתמונה');
    const frChips = chipRow([{ id: 'all', name: 'הכל' }, ...FR.GROUPS], (g) => {
      frameGroup = g;
      render();
    });
    const fgrid = el('div', 'stx-pf-fgrid');
    const frameTile = (f) => {
      const t = el('button', 'stx-pf-ftile');
      t.type = 'button';
      const name = f ? f.name : 'בלי מסגרת';
      t.title = name;
      t.setAttribute('aria-label', name);
      const pic = framedPicture(who);
      whenSeen(t, () => pic.setFrame(f));
      if (!f) {
        const no = el('span', 'stx-pf-ft-none');
        no.appendChild(icon('none'));
        pic.box.appendChild(no);
      }
      t.append(pic.box, el('span', 'stx-pf-tile-name', name));
      const reward = f ? ownerOf('frame', f.id) : null;
      t.addEventListener('click', () => (reward && !canUse(reward) ? openPath(reward) : choose({ frame: f ? f.id : null })));
      fgrid.appendChild(t);
      return { f, t, reward };
    };
    // the flower path's frames sit in their groups, after the free ones
    const ftiles = [frameTile(null)];
    for (const g of FR.GROUPS) {
      const inG = FR.list.filter((f) => f.group === g.id);
      for (const f of inG.filter((x) => !ownerOf('frame', x.id)).concat(inG.filter((x) => ownerOf('frame', x.id)))) ftiles.push(frameTile(f));
    }
    frSec.append(frChips.node, fgrid);
    paneFrame.append(frSec);

    // --- name
    const paneName = el('div', 'stx-pf-pane');
    const gradSec = section('מעבר צבעים');
    const ngrid = el('div', 'stx-pf-ngrid');
    const nameTile = (g) => {
      const t = el('button', 'stx-pf-ntile');
      t.type = 'button';
      const label = g ? g.name : 'רגיל';
      t.title = label;
      t.setAttribute('aria-label', label);
      const sample = el('span', 'stx-pf-nt-sample', who.name || 'השם שלך');
      if (g) {
        sample.style.backgroundImage = FR.gradCss(g);
        sample.classList.add('stx-pf-nt-grad');
      }
      t.append(sample, el('span', 'stx-pf-nt-label', label));
      const reward = g ? ownerOf('grad', g.id) : null;
      t.addEventListener('click', () => (reward && !canUse(reward) ? openPath(reward) : choose({ name: g ? { kind: 'grad', id: g.id } : null })));
      ngrid.appendChild(t);
      return { id: g ? g.id : null, reward, t };
    };
    const ntiles = [nameTile(null), ...FR.NAME_GRADS.map(nameTile)];
    gradSec.appendChild(ngrid);
    const nameColors = colorSection('צבע אחד', NAME_COLORS, (c) => choose({ name: { kind: 'color', color: c } }));
    const badgeSec = el('div', 'stx-pf-sec');
    const badgeRow = el('label', 'stx-pf-switch');
    const badgeInput = document.createElement('input');
    badgeInput.type = 'checkbox';
    badgeInput.setAttribute('role', 'switch');
    const badgeTxt = el('span', 'stx-pf-switch-txt');
    const badgeTitle = el('b');
    badgeTitle.append('תג ', badge(), ' ליד השם שלי');
    badgeTxt.append(badgeTitle, el('span', '', 'כך משתמשי סטיפס++ אחרים יידעו שגם לך יש אותו'));
    badgeRow.append(badgeTxt, badgeInput, el('span', 'stx-pf-switch-ui'));
    badgeSec.appendChild(badgeRow);
    badgeInput.addEventListener('change', () => choose({ hideBadge: !badgeInput.checked }));
    // the golden tag (1,000 flowers), which you can turn back to the green one
    const goldRow = el('label', 'stx-pf-switch stx-pf-goldrow');
    const goldInput = document.createElement('input');
    goldInput.type = 'checkbox';
    goldInput.setAttribute('role', 'switch');
    const goldTxt = el('span', 'stx-pf-switch-txt');
    const goldTitle = el('b');
    goldTitle.append('תג זהב ', badge(true));
    goldTxt.append(goldTitle, el('span', '', 'במקום התג הירוק, בכל מקום שהתג מופיע'));
    goldRow.append(goldTxt, goldInput, el('span', 'stx-pf-switch-ui'));
    badgeSec.appendChild(goldRow);
    goldInput.addEventListener('click', (e) => {
      if (!canUse('gold')) {
        e.preventDefault();
        openPath('gold');
      }
    });
    goldInput.addEventListener('change', () => choose({ gold: goldInput.checked }));
    paneName.append(gradSec, nameColors.node, badgeSec);

    // --- more: a wallpaper behind the profile, sparkles, the profile's theme and Spotify players
    const paneMore = el('div', 'stx-pf-pane');
    const patSec = section('דפוס חוזר');
    patSec.appendChild(el('div', 'stx-pf-note-sm', 'דפוס עדין שחוזר על עצמו, מאחורי השם והנתונים, ואם תרצו גם בלשוניות שמתחת. דפוסים חיים זזים בעדינות כל הזמן.'));
    const SPOT = PF.SPOTS;
    const spotsOf = () => (draft.pattern && draft.pattern.spots) || SPOT.top; // a new one: only the top
    const pgrid = el('div', 'stx-pf-pgrid');
    const darkMenu = () => isDark(box);
    const pvVars = [];
    const patTile = (p) => {
      const t = el('button', 'stx-pf-ptile');
      t.type = 'button';
      const name = p ? p.name : 'בלי דפוס';
      t.title = name;
      t.setAttribute('aria-label', name);
      if (!p) {
        const no = el('span', 'stx-pf-ft-none');
        no.appendChild(icon('none'));
        t.appendChild(no);
      }
      if (p && PT.isLive(p.id)) {
        t.classList.add('stx-pf-ptile-live');
        t.appendChild(el('span', 'stx-pf-tile-live'));
      }
      t.appendChild(el('span', 'stx-pf-pt-name', name));
      const reward = p ? ownerOf('pattern', p.id) : null;
      t.addEventListener('click', () => {
        if (reward && !canUse(reward)) return openPath(reward);
        const cur = draft.pattern || { color: 0, level: 2 };
        choose({ pattern: p ? { id: p.id, color: cur.color, level: cur.level, spots: spotsOf() } : null });
      });
      pgrid.appendChild(t);
      return { p, t, key: '', reward };
    };
    const ptiles = [patTile(null), ...(PT ? PT.list.map(patTile) : [])];
    patSec.appendChild(pgrid);
    const patOk = () => !!draft.pattern || canUse('patterns');
    patSec.appendChild(el('div', 'stx-pf-sub', 'צבע'));
    const pcolors = el('div', 'stx-pf-pcolors');
    const pcolorEls = (PT ? PT.COLORS : []).map((c, i) => {
      const b = el('button', 'stx-pf-pcolor' + (i === 0 ? ' stx-auto' : ''));
      b.type = 'button';
      b.title = PT.COLOR_NAMES[i];
      b.setAttribute('aria-label', PT.COLOR_NAMES[i]);
      if (c) b.style.background = c;
      b.addEventListener('click', () => {
        if (!patOk()) return openPath('patterns');
        const cur = draft.pattern || { id: PT.list[0].id, level: 2 };
        choose({ pattern: { id: cur.id, color: i, level: cur.level, spots: spotsOf() } });
      });
      pcolors.appendChild(b);
      return b;
    });
    patSec.appendChild(pcolors);
    patSec.appendChild(el('div', 'stx-pf-sub', 'עוצמה'));
    const plevel = el('div', 'stx-pf-plevel');
    const plevelEls = ['עדינה', 'בינונית', 'בולטת'].map((name, i) => {
      const b = el('button', '', name);
      b.type = 'button';
      b.addEventListener('click', () => {
        if (!patOk()) return openPath('patterns');
        const cur = draft.pattern || { id: PT.list[0].id, color: 0 };
        choose({ pattern: { id: cur.id, color: cur.color, level: i + 1, spots: spotsOf() } });
      });
      plevel.appendChild(b);
      return b;
    });
    patSec.appendChild(plevel);
    // where it shows: each place on or off on its own (one at least)
    patSec.appendChild(el('div', 'stx-pf-sub', 'איפה הדפוס יופיע'));
    const pspots = el('div', 'stx-pf-plevel stx-pf-pspots');
    const pspotEls = [
      [SPOT.top, 'למעלה', 'מאחורי השם והנתונים'],
      [SPOT.thanks, 'קיר התודות', 'בלשונית קיר התודות'],
      [SPOT.activity, 'פעילות', 'בלשונית פעילות'],
      [SPOT.about, 'אודות', 'בלשונית אודות'],
    ].map(([bit, name, hint]) => {
      const b = el('button', '', name);
      b.type = 'button';
      b.title = hint;
      b.addEventListener('click', () => {
        if (!draft.pattern) return;
        const now = spotsOf() ^ bit;
        if (!now) {
          // the last place on: it stays (no pattern = "בלי דפוס" above)
          b.classList.remove('stx-pf-nudge');
          void b.offsetWidth;
          b.classList.add('stx-pf-nudge');
          return;
        }
        choose({ pattern: Object.assign({}, draft.pattern, { spots: now }) });
      });
      pspots.appendChild(b);
      return { b, bit };
    });
    patSec.appendChild(pspots);

    // sparkles over your header (1,000 flowers)
    const spkSec = section('ניצוצות');
    spkSec.appendChild(el('div', 'stx-pf-note-sm', 'ניצוצות קטנים שמרחפים לאורך כל הפרופיל, כחלק מהעמוד.'));
    const sgrid = el('div', 'stx-pf-sgrid');
    const spkTile = (k) => {
      const t = el('button', 'stx-pf-stile');
      t.type = 'button';
      const name = k ? k.name : 'בלי ניצוצות';
      t.title = name;
      t.setAttribute('aria-label', name);
      const sw = el('span', 'stx-pf-stile-bg');
      if (k) whenSeen(t, () => {
        const L = SP.layersFor(k.id, 0);
        if (L) sw.appendChild(L);
      });
      else {
        const no = el('span', 'stx-pf-ft-none');
        no.appendChild(icon('none'));
        sw.appendChild(no);
      }
      t.append(sw, el('span', 'stx-pf-tile-name', name));
      const reward = k ? ownerOf('sparkle', k.id) : null;
      t.addEventListener('click', () => {
        if (reward && !canUse(reward)) return openPath(reward);
        choose({ sparkle: k ? { id: k.id, color: draft.sparkle ? draft.sparkle.color : 0 } : null });
      });
      sgrid.appendChild(t);
      return { k, t, reward };
    };
    const stiles = [spkTile(null), ...(SP ? SP.list.map(spkTile) : [])];
    spkSec.appendChild(sgrid);
    spkSec.appendChild(el('div', 'stx-pf-sub', 'צבע'));
    const scolors = el('div', 'stx-pf-pcolors');
    const scolorEls = (SP ? SP.COLORS : []).map((c, i) => {
      const b = el('button', 'stx-pf-pcolor' + (i === 0 ? ' stx-auto stx-own' : ''));
      b.type = 'button';
      b.title = SP.COLOR_NAMES[i];
      b.setAttribute('aria-label', SP.COLOR_NAMES[i]);
      if (c) b.style.background = c;
      b.addEventListener('click', () => {
        if (!draft.sparkle && !canUse('gold')) return openPath('gold');
        const cur = draft.sparkle || { id: SP.list[0].id };
        choose({ sparkle: { id: cur.id, color: i } });
      });
      scolors.appendChild(b);
      return b;
    });
    spkSec.appendChild(scolors);

    // the theme others see your profile in (900 flowers)
    const thSec = section('ערכת נושא לפרופיל');
    thSec.appendChild(el('div', 'stx-pf-note-sm', 'מי שנכנס לפרופיל שלך יראה את האתר בערכה הזאת, גם אם בחר ערכה אחרת (אלא אם כיבה את זה בהגדרות). כבוי: כל אחד רואה בערכה שלו.'));
    const tgrid = el('div', 'stx-pf-tgrid');
    const T = globalThis.StipsThemes;
    const themeTile = (n) => {
      const t = el('button', 'stx-pf-ttile');
      t.type = 'button';
      const th = n && T ? T.THEMES.find((x) => x.id === THEME_IDS[n - 1]) : null;
      const name = n ? (th ? th.name : '') : 'כבוי';
      t.title = name;
      t.setAttribute('aria-label', name);
      const sw = themeSwatch(th);
      t.append(sw, el('span', 'stx-pf-tile-name', name));
      t.addEventListener('click', () => {
        if (n && !canUse('theme')) return openPath('theme');
        choose({ theme: n });
      });
      tgrid.appendChild(t);
      return { n, t };
    };
    const ttiles = T && T.preview ? [0, ...THEME_IDS.map((_, i) => i + 1)].map(themeTile) : [];
    thSec.appendChild(tgrid);
    if (!ttiles.length) thSec.hidden = true;

    // how the profile comes in when someone opens it (1,500 flowers)
    const enSec = section('כניסה לפרופיל');
    enSec.appendChild(el('div', 'stx-pf-note-sm', 'כשמישהו עם סטיפס++ פותח את הפרופיל שלך, הוא נכנס בתנועה קצרה. לחיצה על כניסה מראה אותה למעלה.'));
    const egrid = el('div', 'stx-pf-egrid');
    const enTile = (e) => {
      const t = el('button', 'stx-pf-etile');
      t.type = 'button';
      const name = e ? e.name : 'בלי כניסה';
      t.title = name;
      t.setAttribute('aria-label', name);
      const card = el('span', 'stx-pf-etile-c');
      if (e) {
        const p = { bg: [el('i', 'stx-e-bg')], pic: [el('i', 'stx-e-pic')], name: [el('i', 'stx-e-name')], stats: [el('i', 'stx-e-st'), el('i', 'stx-e-st'), el('i', 'stx-e-st')] };
        const st = el('i', 'stx-e-sts');
        st.append(...p.stats);
        card.append(p.bg[0], p.pic[0], p.name[0], st);
        p.card = card;
        let stop = null;
        const run = () => {
          if (stop) stop();
          stop = EN.play(p, e.id, { keep: true });
        };
        t.addEventListener('pointerenter', (ev) => ev.pointerType === 'mouse' && run());
        t.addEventListener('focus', () => t.matches(':focus-visible') && run());
        t.stxRun = run;
      } else {
        const no = el('span', 'stx-pf-ft-none');
        no.appendChild(icon('none'));
        card.appendChild(no);
      }
      t.append(card, el('span', 'stx-pf-tile-name', name));
      const reward = e ? ownerOf('entrance', e.id) : null;
      t.addEventListener('click', () => {
        // everyone may see it move; choosing it needs the reward
        if (e) {
          t.stxRun();
          playEntrance(e.id);
        }
        if (reward && !canUse(reward)) return e && !t.stxAsked ? void (t.stxAsked = true) : openPath(reward);
        choose({ entrance: e ? e.id : 0 });
      });
      egrid.appendChild(t);
      return { e, t, reward };
    };
    const etiles = EN ? [enTile(null), ...EN.list.map(enTile)] : [];
    enSec.appendChild(egrid);
    enSec.hidden = !EN;

    // questions and answers as cards in the description (1,100 flowers)
    const qcSec = section('שאלות ותשובות בפרופיל');
    qcSec.appendChild(el('div', 'stx-pf-note-sm', 'כרטיסים שמופיעים בתיאור הפרופיל, בכל מקום שבוחרים. מי שאין לו סטיפס++ רואה במקומם קישור רגיל לשאלה, ומתחתיו את התשובה שמוצגת.'));
    const qcBox = el('div', 'stx-pf-qcbox');
    const QC = globalThis.StipsCards;
    let qk = null;
    const qcLock = el('button', 'stx-pf-qclock');
    qcLock.type = 'button';
    qcLock.addEventListener('click', () => openPath('qcards'));
    qcSec.append(qcBox, qcLock);
    qcSec.hidden = !QC;

    const spSec = el('div', 'stx-pf-sec');
    const spRow = el('label', 'stx-pf-switch');
    const spInput = document.createElement('input');
    spInput.type = 'checkbox';
    spInput.setAttribute('role', 'switch');
    const spTxt = el('span', 'stx-pf-switch-txt');
    spTxt.append(el('b', '', 'נגן Spotify בתיאור שלי'), el('span', '', 'קישורים ל-Spotify בתיאור הפרופיל יופיעו כנגן במקום הקישור, בלי ניגון אוטומטי. מי שאין לו סטיפס++ יראה את הקישור הרגיל.'));
    spRow.append(spTxt, spInput, el('span', 'stx-pf-switch-ui'));
    spSec.appendChild(spRow);
    spInput.addEventListener('click', (e) => {
      if (!canUse('spotify')) {
        e.preventDefault();
        openPath('spotify');
      }
    });
    spInput.addEventListener('change', () => choose({ spotify: spInput.checked }));
    paneMore.append(patSec, spkSec, enSec);
    const paneShow = el('div', 'stx-pf-pane');
    paneShow.append(qcSec, spSec, thSec);

    panes.append(paneBg, paneFrame, paneName, paneMore, paneShow);

    const note = el('div', 'stx-pf-note', 'את העיצוב רואים כל מי שיש לו סטיפס++. מי שאין לו רואה את הפרופיל הרגיל.');
    panes.appendChild(note);
    const err = el('div', 'stx-pf-err');
    err.setAttribute('role', 'alert');
    err.hidden = true;

    const PANES = { bg: paneBg, frame: paneFrame, name: paneName, more: paneMore, show: paneShow };
    box.append(head, ask, err, warn, pv, tabs, panes);

    function choose(change) {
      if (busy) return;
      const next = PF.normalize({ ...draft, ...change });
      // a reward you haven't reached or claimed: the path shows how to get it
      if (RF) {
        const had = RF.needs(draft);
        const block = RF.needs(next).find((r) => !had.includes(r) && !canUse(r));
        if (block) {
          if (RW()) RW().open(block);
          return;
        }
      }
      draft = next;
      err.hidden = true;
      ask.hidden = true;
      render();
    }

    function render() {
      // preview card
      const look = headerLook(draft.header);
      const css = look ? look.css : '';
      if (pvCss !== css) {
        pvCss = css;
        pvBg.style.background = css;
        pvBg.classList.remove('stx-pf-swap');
        void pvBg.offsetWidth; // restart the fade
        pvBg.classList.add('stx-pf-swap');
      }
      setAnim(pvBg, look && look.anim);
      // the preview shows the chosen profile theme (its colors, light or dark),
      // so sparkles and the wallpaper match it at once
      const pvTheme = draft.theme && T && T.THEMES ? T.THEMES.find((x) => x.id === THEME_IDS[draft.theme - 1]) || null : null;
      const thKey = pvTheme ? pvTheme.id : '';
      if (pv.getAttribute('data-stx-pvth') !== thKey) {
        for (const k of pvVars) pv.style.removeProperty(k);
        pvVars.length = 0;
        if (pvTheme) {
          const c = pvTheme.colors || { bg: '#f5f5f5', surface: '#ffffff', text: 'rgba(0, 0, 0, 0.87)' };
          for (const k of Object.keys(c)) {
            pv.style.setProperty('--st-' + k, c[k]);
            pvVars.push('--st-' + k);
          }
        }
        pv.setAttribute('data-stx-pvth', thKey);
      }
      const pvDark = pvTheme ? pvTheme.scheme === 'dark' : darkMenu();
      const pvSpk = setSparkle(pv, draft.sparkle, { n: 1.1, dur: 1.4 }, pvDark ? 'd' : 'l');
      if (pvSpk) pvSpk.classList.toggle('stx-spk-onlight', !pvDark);
      const pimg = draft.pattern && PT ? PT.imageOf(draft.pattern.id, draft.pattern.color, draft.pattern.level, pvDark) : '';
      if (pv.getAttribute('data-stx-pimg') !== pimg) {
        pv.setAttribute('data-stx-pimg', pimg);
        const live = setLive(pv, pimg ? draft.pattern : null, pvDark, { auto: true });
        pv.style.backgroundImage = live ? 'none' : pimg;
      }
      pv.classList.toggle('stx-pf-light', !!(look && look.light));
      const f = draft.frame ? FR.frameById(draft.frame) : null;
      pvPic.setFrame(f);
      pv.classList.toggle('stx-pf-has-frame', !!f);
      setProps(pvNameText, nameProps(draft.name), NAME_PROPS);
      pvNameText.classList.toggle('stx-pf-grad', !!draft.name && draft.name.kind === 'grad');
      let label;
      if (tab === 'frame') label = f ? f.name : 'בלי מסגרת';
      else if (tab === 'name') {
        const g = draft.name && draft.name.kind === 'grad' ? FR.gradById(draft.name.id) : null;
        label = g ? g.name : draft.name ? draft.name.color.toUpperCase() : 'צבע רגיל';
      } else if (tab === 'more') {
        const p = draft.pattern && PT ? PT.byId(draft.pattern.id) : null;
        const k = draft.sparkle && SP ? SP.byId(draft.sparkle.id) : null;
        const en = draft.entrance && EN ? EN.byId(draft.entrance) : null;
        label = [p ? 'דפוס: ' + p.name : '', k ? 'ניצוצות: ' + k.name : '', en ? 'כניסה: ' + en.name : ''].filter(Boolean).join(' · ') || 'בלי אפקטים';
      } else if (tab === 'show') {
        const n = draft.cards.length;
        label = [n ? (n === 1 ? 'כרטיס אחד' : n + ' כרטיסים') : '', draft.spotify ? 'נגן Spotify' : '', pvTheme ? 'ערכה: ' + pvTheme.name : ''].filter(Boolean).join(' · ') || 'מה מופיע בפרופיל';
      } else label = look ? look.name : 'רקע רגיל';
      pvLabel.textContent = label;
      pvLabel.dir = /^#/.test(label) ? 'ltr' : 'rtl';
      preview = { userid: uid, style: draft };
      schedule();

      // tabs
      tabEls.forEach(({ t, b }, i) => {
        const on = t.id === tab;
        b.classList.toggle('stx-on', on);
        b.setAttribute('aria-selected', String(on));
        if (on) ink.style.transform = `translateX(${-100 * i}%)`;
      });
      for (const id of Object.keys(PANES)) PANES[id].hidden = id !== tab;

      // background
      headerColors.update(draft.header && draft.header.kind === 'color' ? draft.header.color : '');
      bgChips.update(bgGroup);
      plainTile.hidden = bgGroup !== 'all';
      plainTile.classList.toggle('stx-on', !draft.header);
      plainTile.setAttribute('aria-pressed', String(!draft.header));
      for (const { b, t } of tiles) {
        t.hidden = bgGroup !== 'all' && b.group !== bgGroup;
        const on = !!draft.header && draft.header.kind === 'bg' && draft.header.id === b.id;
        t.classList.toggle('stx-on', on);
        t.setAttribute('aria-pressed', String(on));
      }
      for (const { b, t, reward } of animTiles) {
        t.hidden = bgGroup !== 'all' && bgGroup !== 'anim';
        const on = !!draft.header && draft.header.kind === 'bg' && draft.header.id === b.id;
        t.classList.toggle('stx-on', on);
        t.setAttribute('aria-pressed', String(on));
        lockTile(t, reward);
      }
      for (const { h, side, reward, n } of animHeads) {
        h.hidden = bgGroup !== 'all' && bgGroup !== 'anim';
        const open = canUse(reward);
        const r = RF.REWARDS.find((x) => x.id === reward);
        const txt = open ? n + ' רקעים' : 'נפתח ב-' + (r ? r.at.toLocaleString('en-US') : '') + ' פרחים';
        if (side.textContent !== txt) {
          side.textContent = '';
          if (!open) side.appendChild(icon('lock'));
          side.appendChild(document.createTextNode(txt));
        }
        side.classList.toggle('stx-pf-grid-locked', !open);
        side.disabled = open;
      }

      // frames
      frChips.update(frameGroup);
      for (const { f, t, reward } of ftiles) {
        t.hidden = !!f && frameGroup !== 'all' && f.group !== frameGroup;
        if (!f) t.hidden = frameGroup !== 'all';
        const on = (draft.frame || null) === (f ? f.id : null);
        t.classList.toggle('stx-on', on);
        t.setAttribute('aria-pressed', String(on));
        if (f) lockTile(t, reward);
      }

      // name
      for (const { id, reward, t } of ntiles) {
        const on = id === null ? !draft.name : !!draft.name && draft.name.kind === 'grad' && draft.name.id === id;
        t.classList.toggle('stx-on', on);
        t.setAttribute('aria-pressed', String(on));
        lockTile(t, reward);
      }

      // more: patterns and Spotify
      const pd = darkMenu();
      const pcol = draft.pattern ? draft.pattern.color : 0;
      for (const it of ptiles) {
        const on = it.p ? !!draft.pattern && draft.pattern.id === it.p.id : !draft.pattern;
        it.t.classList.toggle('stx-on', on);
        it.t.setAttribute('aria-pressed', String(on));
        if (it.p) {
          const k = it.p.id + '.' + pcol + '.' + pd;
          if (it.key !== k) {
            it.key = k;
            const tile = it.t;
            const live = setLive(tile, { id: it.p.id, color: pcol, level: 3 }, pd, { auto: true, active: () => true });
            tile.style.backgroundImage = live ? 'none' : PT.imageOf(it.p.id, pcol, 3, pd);
          }
          lockTile(it.t, it.reward);
        }
      }
      pcolorEls.forEach((b, i) => b.classList.toggle('stx-on', !!draft.pattern && draft.pattern.color === i));
      plevelEls.forEach((b, i) => b.classList.toggle('stx-on', !!draft.pattern && draft.pattern.level === i + 1));
      for (const { b, bit } of pspotEls) {
        const on = !!draft.pattern && !!(spotsOf() & bit);
        b.classList.toggle('stx-on', on);
        b.setAttribute('aria-pressed', String(on));
        b.disabled = !draft.pattern;
      }
      for (const it of stiles) {
        const on = it.k ? !!draft.sparkle && draft.sparkle.id === it.k.id : !draft.sparkle;
        it.t.classList.toggle('stx-on', on);
        it.t.setAttribute('aria-pressed', String(on));
        if (it.k) lockTile(it.t, it.reward);
      }
      scolorEls.forEach((b, i) => b.classList.toggle('stx-on', !!draft.sparkle && draft.sparkle.color === i));
      for (const it of ttiles) {
        const on = (draft.theme || 0) === it.n;
        it.t.classList.toggle('stx-on', on);
        it.t.setAttribute('aria-pressed', String(on));
        if (it.n) lockTile(it.t, 'theme');
      }
      for (const it of etiles) {
        const on = (draft.entrance || 0) === (it.e ? it.e.id : 0);
        it.t.classList.toggle('stx-on', on);
        it.t.setAttribute('aria-pressed', String(on));
        if (it.e) lockTile(it.t, it.reward);
      }
      if (QC && tab === 'show') {
        const may = canUse('qcards') || draft.cards.length > 0;
        if (may && !qk) {
          qk = QC.picker({ me: uid, get: () => draft.cards, set: (cards) => choose({ cards }), text: () => (placed ? placed.lines.join('\n') : ''), note: (t) => toast(t) });
          qcBox.appendChild(qk.node);
        } else if (qk) qk.render();
        qcBox.hidden = !may;
        qcLock.hidden = may;
        if (!may) {
          const R = RW();
          qcLock.textContent = '';
          qcLock.append(icon('lock'), el('span', '', R && R.state('qcards') === 'claimable' ? 'הפרס מחכה לך במסלול הפרחים' : 'נפתח ב-' + RF.rewardById('qcards').at.toLocaleString('he-IL') + ' פרחים במסלול הפרחים'));
        }
      }
      spInput.checked = !!draft.spotify;
      lockRow(spRow, 'spotify');
      goldInput.checked = !!draft.gold;
      lockRow(goldRow, 'gold');
      if (pvBadge.classList.contains('stx-pf-gold') !== !!draft.gold) pvBadge.replaceWith((pvBadge = badge(!!draft.gold)));
      pvBadge.hidden = draft.hideBadge;

      // a part of the look your flowers don't reach
      const miss = RF ? myMissing(draft) : [];
      warn.hidden = !miss.length;
      if (miss.length) warnTxt.textContent = 'חלק מהעיצוב (' + miss.map((r) => RF.rewardById(r).title).join(', ') + ') דורש יותר פרחים ממה שיש לך, ואחרים לא יראו אותו.';
      nameColors.update(draft.name && draft.name.kind === 'color' ? draft.name.color : '');
      badgeInput.checked = !draft.hideBadge;

      ok.disabled = busy || (sameLook(draft, saved) && !untold());
      resetBtn.disabled = busy || PF.isPlain(draft);
    }

    resetBtn.addEventListener('click', () => choose({ header: null, frame: null, name: null, pattern: null, sparkle: null, theme: 0, spotify: false, gold: false, entrance: 0, cards: [] }));
    const unsub = RW() ? RW().onChange(() => render()) : null;

    let after = null; // what to do once it's closed (closeMenu)
    function close() {
      if (busy) return;
      if (after) setTimeout(after, 0);
      after = null;
      if (io) io.disconnect();
      if (stopPlay) stopPlay();
      if (unsub) unsub();
      menuApi = null;
      preview = null;
      schedule();
      back.classList.remove('stx-show');
      document.removeEventListener('keydown', onKey, true);
      document.documentElement.classList.remove('stx-pf-lock');
      setTimeout(() => back.remove(), 160);
      if (lastFocus && lastFocus.focus) {
        try {
          lastFocus.focus({ preventScroll: true });
        } catch (e) {
          // ignore
        }
      }
    }

    async function submit() {
      if (busy || ok.disabled) return;
      busy = true;
      err.hidden = true;
      box.classList.add('stx-busy');
      okLabel.textContent = 'שומר…';
      ok.prepend(el('span', 'stx-pf-spin'));
      render();
      try {
        const cards = QC && draft.cards.length ? await QC.withTexts(draft.cards) : draft.cards;
        const style = await save({ ...draft, cards, claims: (draft.claims | (RW() ? RW().mask() : 0)) >>> 0 });
        looks[uid] = style;
        busy = false;
        close();
        if (PF.isPlain(style)) toast('הפרופיל חזר לעיצוב הרגיל');
        else toast('העיצוב נשמר', 'כל משתמשי סטיפס++ יראו אותו בפרופיל שלך.');
      } catch (e) {
        busy = false;
        box.classList.remove('stx-busy');
        const spin = ok.querySelector('.stx-pf-spin');
        if (spin) spin.remove();
        okLabel.textContent = 'שמירה';
        err.textContent = errorText(String((e && e.message) || e));
        err.hidden = false;
        render();
      }
    }

    function onKey(e) {
      if (document.querySelector('.stx-rw-back')) return; // the flower path is open on top
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        leave();
        return;
      }
      if (e.key === 'Tab') {
        const f = [...box.querySelectorAll('button, input')].filter((n) => !n.disabled && n.offsetParent !== null);
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    /** Back: straight out when there is nothing to lose. */
    function leave() {
      if (busy) return;
      if (sameLook(draft, saved) || !ask.hidden) return close();
      ask.hidden = false;
      askLeave.focus({ preventScroll: true });
    }
    x.addEventListener('click', leave);
    askLeave.addEventListener('click', close);
    ok.addEventListener('click', submit);
    back.addEventListener('mousedown', (e) => {
      if (e.target === back) leave();
    });
    document.addEventListener('keydown', onKey, true);

    document.documentElement.classList.add('stx-pf-lock');
    document.body.appendChild(back);
    menuApi = {
      // choices not saved yet: it asks about them first, and `then` waits for the answer
      close(then) {
        after = then || null;
        if (busy || (!sameLook(draft, saved) && ask.hidden)) leave();
        else close();
      },
      setTab(t) {
        if (!PANES[t]) return;
        tab = t;
        if (t === 'bg') bgGroup = 'anim';
        render();
        panes.scrollTop = 0;
      },
    };
    if (tab === 'bg' && startTab === 'bg') bgGroup = 'anim';
    render();
    requestAnimationFrame(() => {
      back.classList.add('stx-show');
      const first = tabEls.find((x) => x.t.id === tab) || tabEls[0];
      first.b.focus({ preventScroll: true });
    });
  }

  /** Open the menu from elsewhere (the flower path's "choose it" button). */
  globalThis.StipsProfileUI = {
    badge,
    /** Live wallpapers and still ones in any box (question-look.js, question-step.js). */
    setWallpaper,
    isDark,
    THEME_IDS,
    themeSwatch,
    toast,
    ownerOf,
    icon,
    lockTile,
    canUse,
    openPath,
    /** Closes the designer, if it's open. */
    closeMenu: (then) => (menuApi ? menuApi.close(then) : then && then()),
    /**
     * May this person use a reward, by their own flowers? 'yes' | 'no' | 'wait'
     * (not known yet: they're being looked up, and onPeople is told).
     */
    mayUse(uid, reward) {
      if (!RF || !uid) return 'no';
      if (isMine(uid)) return RW() && RW().known() ? (RW().eligible(reward) ? 'yes' : 'no') : 'wait';
      const known = looks[uid] || (cache[uid] && cache[uid][0]) || null;
      const devOff = !!(known && known.devOff);
      if (RF.allOpen(uid, devOff)) return 'yes';
      const f = flowersOf(uid);
      if (f == null) {
        want(uid);
        return 'wait';
      }
      return RF.eligible(reward, f, uid, devOff) ? 'yes' : 'no';
    },
    onPeople(fn) {
      peopleSubs.add(fn);
    },
    myId,
    open(tab) {
      const me = myId();
      if (!me) return;
      const header = [...document.querySelectorAll(HEADER_SEL)].find((h) => headerUser(h) === me);
      if (header) return openMenu(me, header, null, tab);
      const area = document.querySelector(MENU_SEL);
      const img = area && area.querySelector('app-profile-avatar img');
      const letter = area && area.querySelector('app-profile-avatar .letter');
      const nick = area && area.querySelector('.nickname');
      let name = (nick && nick.textContent.trim()) || '';
      if (!name) {
        try {
          name = (JSON.parse(localStorage.getItem(INBOX_KEY) || 'null') || {}).me.name || '';
        } catch (e) {
          name = '';
        }
      }
      openMenu(me, null, { src: img && img.getAttribute('src'), name, letter: (letter && letter.textContent) || '' }, tab);
    },
  };

  // ------------------------------------------------ looks around the site ---
  //
  // Your look in the side menu (with a button to change it), and everyone's
  // look next to their name in questions and answers: name color, a small
  // frame and the ++ tag. Someone's look is in their profile description, so
  // it takes one request for their profile, made only for names on screen,
  // one at a time and at most 60 in 10 minutes. It's looked at again every
  // half hour (two hours for someone without Stips++), so a new look, or
  // someone who just got Stips++, shows up by itself. Anonymous
  // posts have no name to look up and are never touched.

  const CACHE_KEY = 'stipsPlusLookCache'; // localStorage { uid: [style | 0, at] }
  const TTL_MEMBER = 30 * 60e3;
  const TTL_NONE = 2 * 3600e3;
  const MAX_PER_10_MIN = 60;
  const POST_SEL = 'app-item-profile .item-profile';
  const MENU_SEL = 'app-navigation-menu .profile-area';
  const MINI_SCALE = 1.36; // a frame drawn a bit closer around a small picture

  let cache = {};
  try {
    cache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {};
  } catch (e) {
    cache = {};
  }
  function writeCache() {
    try {
      const ids = Object.keys(cache);
      if (ids.length > 500) {
        ids.sort((a, b) => cache[a][1] - cache[b][1]);
        for (const id of ids.slice(0, ids.length - 400)) delete cache[id];
      }
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch (e) {
      // full: fine
    }
  }

  /** Someone's look as far as we know it, and whether it needs looking up. */
  function lookOf(uid) {
    if (isMine(uid)) return { fresh: true, style: preview && preview.userid === uid ? preview.style : myStyle() };
    let raw;
    let fresh;
    if (Object.prototype.hasOwnProperty.call(looks, uid)) {
      raw = looks[uid];
      fresh = true;
    } else {
      const c = cache[uid];
      if (!c) return { fresh: false, style: null };
      raw = c[0] || null;
      fresh = Date.now() - c[1] < (c[0] ? TTL_MEMBER : TTL_NONE);
    }
    if (!raw) return { fresh, style: null };
    // rewards are shown only once we know their owner's flowers
    const v = verified(uid, PF.normalize(raw));
    return { fresh: fresh && !v.unknown, style: v.style };
  }

  const peopleSubs = new Set(); // told when someone's flowers become known
  function tellPeople() {
    for (const fn of peopleSubs) {
      try {
        fn();
      } catch (e) {
        // one listener failing doesn't stop the others
      }
    }
  }
  const wanted = [];
  const asked = new Map(); // uid -> when it was put in line
  let fetching = false;
  let recent = [];
  let pumpTimer = 0;

  function want(uid) {
    // once per page, unless what we know got old while the page stayed open
    const at = asked.get(uid);
    if (at && Date.now() - at < TTL_MEMBER) return;
    asked.set(uid, Date.now());
    wanted.push(uid);
    pump();
  }

  function pump() {
    if (fetching || !wanted.length || pumpTimer) return;
    const net = globalThis.StipsNet;
    const wait = (ms) => {
      pumpTimer = setTimeout(() => {
        pumpTimer = 0;
        pump();
      }, ms);
    };
    if (document.hidden) return; // goes on when the tab is shown
    if (net && net.pausedFor()) return wait(net.pausedFor() + 1000);
    recent = recent.filter((t) => Date.now() - t < 10 * 60e3);
    if (recent.length >= MAX_PER_10_MIN) return wait(60e3);
    const uid = wanted.shift();
    fetching = true;
    recent.push(Date.now());
    fetchLook(uid)
      .then((got) => {
        if (got.flowers != null) flw[uid] = got.flowers;
        cache[uid] = [got.style || 0, Date.now(), got.flowers];
        writeCache();
        schedule();
        tellPeople();
      })
      .catch(() => {})
      .then(() => {
        fetching = false;
        wait(900);
      });
  }
  document.addEventListener('visibilitychange', () => pump());

  async function fetchLook(uid) {
    const url = '/api?name=profile.page_data&api_params=' + encodeURIComponent(JSON.stringify({ userid: uid }));
    const res = await (globalThis.StipsNet ? globalThis.StipsNet.fetch : fetch)(url, { credentials: 'include' });
    const j = await res.json();
    const page = j && j.data && j.data.user_profile_page;
    const d = page && page.data;
    // their flowers: what the rewards in their look need (Stips's own number)
    const fv = j && j.data ? j.data.flowers : null;
    const flowers = fv !== null && fv !== undefined && fv !== '' && Number.isFinite(Number(fv)) ? Number(fv) : null;
    const p = PF.parse(d && typeof d.text_status === 'string' ? d.text_status : '');
    if (p.status === 'ok' || p.status === 'unsupported') return { style: PF.normalize(p.style), flowers };
    // in the app the page's own request hook already took the look out and told us
    if (Object.prototype.hasOwnProperty.call(looks, uid)) return { style: looks[uid], flowers: flowers != null ? flowers : flw[uid] != null ? flw[uid] : null };
    return { style: null, flowers };
  }

  const near = (n) => {
    const r = n.getBoundingClientRect();
    return r.bottom > -400 && r.top < innerHeight + 600 && (r.width || r.height);
  };

  // A frame sticks out of its picture, and Stips cuts some boxes around small
  // pictures (a post's name area is as tall as the picture and hides what
  // overflows it). So the frame goes in the nearest box above them that
  // doesn't cut; never past a box that scrolls, so it still scrolls along.
  const MINI = new WeakMap();
  const SIZED = new WeakSet();
  const sized = typeof ResizeObserver === 'function' ? new ResizeObserver(() => schedule()) : null;
  function miniHost(av) {
    let host = av;
    let n = av.parentElement;
    for (let k = 0; n && n !== document.body && k < 6; k++, n = n.parentElement) {
      const cs = getComputedStyle(n);
      const ov = cs.overflowX + ' ' + cs.overflowY;
      if (/auto|scroll/.test(ov)) break;
      if (/hidden|clip/.test(ov) && n.parentElement) host = n.parentElement;
    }
    if (host !== av && getComputedStyle(host).position === 'static') host.classList.add('stx-pf-mini-host');
    return host;
  }

  /** A small frame around a picture (in a post or the side menu). */
  function paintMini(av, id) {
    const f = id ? FR.frameById(id) : null;
    let fr = MINI.get(av) || av.querySelector(':scope > .stx-pf-mini');
    av.classList.toggle('stx-pf-has-mini', !!f);
    if (!f) {
      if (fr) fr.remove();
      MINI.delete(av);
      return;
    }
    if (!fr) {
      fr = el('span', 'stx-pf-mini');
      fr.setAttribute('aria-hidden', 'true');
    }
    if (!fr.isConnected || !fr.parentElement.contains(av)) miniHost(av).appendChild(fr);
    MINI.set(av, fr);
    if (fr.getAttribute('data-stx-frame') !== String(f.id)) {
      fr.style.setProperty('background-image', f.css, 'important');
      fr.setAttribute('data-stx-frame', String(f.id));
    }
    const pic = av.querySelector('.img') || av.querySelector('img');
    // a picture can be hidden when painted (the side menu, closed) and get its
    // size later without anything added to the page: measure again then
    if (pic && sized && !SIZED.has(pic)) {
      SIZED.add(pic);
      sized.observe(pic);
    }
    const at = pic && offsetIn(pic, fr.parentElement);
    if (!at || !pic.offsetWidth) return;
    const w = pic.offsetWidth;
    const h = pic.offsetHeight;
    const size = Math.min(w, h) * MINI_SCALE;
    const px = (v) => Math.round(v * 10) / 10 + 'px';
    fr.style.left = px(at.x + w / 2 - size / 2);
    fr.style.top = px(at.y + h / 2 - size / 2);
    fr.style.width = px(size);
    fr.style.height = px(size);
  }

  /** The name's color and the small ++ tag after it. */
  function paintSmallName(nick, style) {
    nick.classList.add('stx-pf-small');
    paintName(nick, style);
  }

  function unpaintName(nick) {
    setProps(nick, null, NAME_PROPS);
    nick.classList.remove('stx-pf-member', 'stx-pf-badged', 'stx-pf-grad', 'stx-pf-small', 'stx-pf-tagonly');
    nick.removeAttribute('data-stx-name');
    const b = nick.querySelector(':scope > .stx-pf-badge');
    if (b) b.remove();
  }

  function postUser(ip) {
    const a = ip.querySelector('.name a.profile_link[href^="/profile/"]');
    const m = a && /^\/profile\/(\d+)/.exec(a.getAttribute('href') || '');
    return m ? { uid: Number(m[1]), link: a } : null;
  }

  function paintPosts() {
    const on = SETTING('looksInPosts');
    // first look at the whole page, then change it: mixed, every post costs a layout
    const posts = Array.from(document.querySelectorAll(POST_SEL), (ip) => ({ ip, who: postUser(ip) }));
    if (on) for (const { ip, who } of posts) if (who && !lookOf(who.uid).fresh && near(ip)) want(who.uid);
    for (const { ip, who } of posts) {
      const av = ip.querySelector('app-profile-avatar');
      if (!who || !on) {
        if (ip.classList.contains('stx-pf-post')) {
          ip.classList.remove('stx-pf-post');
          if (who) unpaintName(who.link);
          if (av) paintMini(av, null);
        }
        continue;
      }
      const look = lookOf(who.uid);
      const style = look.style ? PF.normalize(look.style) : null;
      if (!style && !ip.classList.contains('stx-pf-post')) continue;
      ip.classList.toggle('stx-pf-post', !!style);
      if (style) paintSmallName(who.link, style);
      else unpaintName(who.link);
      if (av) paintMini(av, style && style.frame);
    }
  }

  // מסרים and אנשי קשר: the name's color, the frame and the tag, like in posts.
  // Inside a chat, the name in the bar on top gets only the tag.
  const CHAT_ROW_SEL = 'app-messages-list a.list-message[href^="/messages/"], app-contacts a.list-contact[href^="/messages/"]';
  const CHAT_TOP_SEL = 'app-messages mat-toolbar .user-nickname a[href^="/profile/"]';
  const uidIn = (href, rx) => {
    const m = rx.exec(href || '');
    return m ? Number(m[1]) : 0;
  };

  /** Only the ++ tag after a name (no color). */
  function paintTagOnly(nick, style) {
    const want = !!style && !style.hideBadge;
    nick.classList.toggle('stx-pf-small', want);
    nick.classList.toggle('stx-pf-tagonly', want);
    setBadge(nick, want, want && !!style.gold);
  }

  function paintChats() {
    const on = SETTING('looksInPosts');
    for (const row of document.querySelectorAll(CHAT_ROW_SEL)) {
      const uid = uidIn(row.getAttribute('href'), /^\/messages\/(\d+)/);
      const nick = row.querySelector('.nickname');
      const av = row.querySelector('app-profile-avatar');
      const look = on && uid ? lookOf(uid) : { fresh: true, style: null };
      if (on && uid && !look.fresh && near(row)) want(uid);
      const style = look.style ? PF.normalize(look.style) : null;
      if (!style && !row.classList.contains('stx-pf-post')) continue;
      row.classList.toggle('stx-pf-post', !!style);
      if (nick) {
        if (style) paintSmallName(nick, style);
        else unpaintName(nick);
      }
      if (av) paintMini(av, style && style.frame);
    }
    for (const a of document.querySelectorAll(CHAT_TOP_SEL)) {
      const uid = uidIn(a.getAttribute('href'), /^\/profile\/(\d+)/);
      const look = on && uid ? lookOf(uid) : { fresh: true, style: null };
      if (on && uid && !look.fresh) want(uid);
      paintTagOnly(a, look.style ? PF.normalize(look.style) : null);
    }
  }

  function paintMenu() {
    const area = document.querySelector(MENU_SEL);
    if (!area) return;
    const link = area.querySelector('a.nickname-and-avatar');
    const m = link && /^\/profile\/(\d+)/.exec(link.getAttribute('href') || '');
    const uid = myId() || (m ? Number(m[1]) : 0);
    if (!uid) return;
    const style = PF.normalize(lookOf(uid).style || myStyle());
    // only the frame here: the menu keeps Stips's own name, without color or tag
    const nick = area.querySelector('.nickname');
    if (nick && nick.classList.contains('stx-pf-small')) unpaintName(nick);
    const av = area.querySelector('app-profile-avatar');
    if (!av) return;
    av.classList.add('stx-pf-menu-av');
    paintMini(av, style.frame);
    // the button sits on the picture: the bar with Stips's settings and search
    // buttons lies over the top of this area, and must stay clickable
    if (!av.querySelector('.stx-pf-menu-btn')) {
      const b = el('button', 'stx-pf-btn stx-pf-menu-btn');
      b.type = 'button';
      b.title = 'עיצוב הפרופיל';
      b.setAttribute('aria-label', 'עיצוב הפרופיל');
      b.appendChild(icon('palette'));
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const img = area.querySelector('app-profile-avatar img');
        const letter = area.querySelector('app-profile-avatar .letter');
        openMenu(uid, null, {
          src: img && img.getAttribute('src'),
          name: (nick && nick.textContent.trim()) || '',
          letter: (letter && letter.textContent) || '',
        });
      });
      av.appendChild(b);
    }
  }

  function paintAround() {
    paintMenu();
    paintPosts();
    paintChats();
  }

  function unpaintAround() {
    for (const n of document.querySelectorAll('.stx-pf-small')) unpaintName(n);
    for (const n of document.querySelectorAll('.stx-pf-has-mini')) paintMini(n, null);
    for (const n of document.querySelectorAll('.stx-pf-menu-btn')) n.remove();
    for (const n of document.querySelectorAll('.stx-pf-post')) n.classList.remove('stx-pf-post');
  }

  // -------------------------------------------------------------- start ---

  function start() {
    refresh();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    // the wallpaper follows the theme (dark or light), also when a profile brings its own
    new MutationObserver(schedule).observe(document.documentElement, { attributes: true, attributeFilter: ['data-stips-theme'] });
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, { passive: true, capture: true });
    if (globalThis.StipsSettings) globalThis.StipsSettings.watch('*', schedule);
    // a page left open: names on it are looked at again when what we know gets old
    setInterval(() => !document.hidden && schedule(), 5 * 60e3);
    // another tab learned someone's look: use it here too
    window.addEventListener('storage', (e) => {
      if (e.key !== CACHE_KEY || !e.newValue) return;
      try {
        Object.assign(cache, JSON.parse(e.newValue) || {});
        schedule();
      } catch (err) {
        // ignore
      }
    });
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
