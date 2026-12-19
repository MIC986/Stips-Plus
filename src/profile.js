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
    check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
    reset:
      'M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z',
    picker:
      'M20.71 5.63l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-3.12 3.12-1.93-1.91-1.41 1.41 1.42 1.42L3 16.25V21h4.75l8.92-8.92 1.42 1.42 1.41-1.41-1.92-1.92 3.12-3.12c.4-.4.4-1.03.01-1.42zM6.92 19L5 17.08l8.06-8.06 1.92 1.92L6.92 19z',
    info: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z',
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
  function badge() {
    const b = el('span', 'stx-pf-badge');
    b.title = 'משתמש/ת בסטיפס++';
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
    const grad = add(add(svg, 'defs', {}), 'linearGradient', { id, x1: '0', y1: '0', x2: '0', y2: '1' });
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
    if (!need.length || RF.isDev(uid)) return { style, unknown: false };
    const f = flowersOf(uid);
    if (f == null) return { style: RF.sanitize(style, () => false).style, unknown: true };
    return { style: RF.sanitize(style, (r) => RF.eligible(r, f, uid)).style, unknown: false };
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
    return st ? { css: st.css, light: st.light, name: st.name, anim: 0 } : null;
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
      node.classList.toggle('stx-pf-light', style.light);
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
    const size = Math.min(w, h) * FRAME_SCALE;
    const px = (v) => Math.round(v * 100) / 100 + 'px';
    fr.style.setProperty('left', px(at.x + w / 2 - size / 2), 'important');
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
    const has = nick.querySelector(':scope > .stx-pf-badge');
    if (want && !has) nick.appendChild(badge());
    if (!want && has) has.remove();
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
    paintSpotify(root, !!(style && style.spotify));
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

  /** The pattern behind the name and numbers, and behind what's under the tabs. */
  function paintPattern(card, root, pattern) {
    const spots = [card.querySelector(':scope > .content'), root && root.querySelector('mat-tab-group.profile-page-tabs .mat-tab-body-wrapper')].filter(Boolean);
    for (const n of spots) {
      const dark = pattern ? isDark(n) : false;
      const key = pattern && PT ? [pattern.id, pattern.color, pattern.level, dark ? 'd' : 'l'].join('.') : '';
      if ((n.getAttribute('data-stx-pat') || '') === key) continue;
      const img = key ? PT.imageOf(pattern.id, pattern.color, pattern.level, dark) : '';
      if (img) {
        n.style.setProperty('background-image', img, 'important');
        n.setAttribute('data-stx-pat', key);
        n.classList.add('stx-pat');
      } else {
        n.style.removeProperty('background-image');
        n.removeAttribute('data-stx-pat');
        n.classList.remove('stx-pat');
      }
    }
  }

  /**
   * Spotify links in the description as Spotify's own players (never playing
   * by themselves). The text stays as it is; the players come after it.
   */
  function paintSpotify(root, on) {
    if (!root) return;
    const text = root.querySelector('.profile-text-status .content .text');
    const have = root.querySelector('.profile-text-status .stx-sp');
    const links = on && text && RF ? RF.spotifyLinks(text.textContent) : [];
    const key = links.map((l) => l.type + ':' + l.id).join(',');
    if (have && have.getAttribute('data-stx-sp') === key && have.previousElementSibling === text) return;
    if (have) have.remove();
    if (!links.length) return;
    const box = el('div', 'stx-sp');
    box.setAttribute('data-stx-sp', key);
    for (const l of links) {
      const w = el('div', l.tall ? 'stx-sp-tall' : 'stx-sp-short');
      const f = document.createElement('iframe');
      f.src = l.src;
      f.loading = 'lazy';
      f.title = 'נגן Spotify';
      f.allow = 'clipboard-write; encrypted-media; fullscreen; picture-in-picture';
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      w.appendChild(f);
      box.appendChild(w);
    }
    text.after(box);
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

  function refresh() {
    if (!SETTING('looks')) {
      unpaintAround();
      return;
    }
    paintAround();
    for (const header of document.querySelectorAll(HEADER_SEL)) {
      const uid = headerUser(header);
      if (!uid) continue;
      const raw = preview && preview.userid === uid ? preview.style : looks[uid];
      let style = raw ? PF.normalize(raw) : null;
      if (style && !isMine(uid)) style = verified(uid, style).style;
      paint(header, style);
      if (isMine(uid)) {
        addButton(header);
        if (style && !preview) checkMine(style);
      } else {
        const b = header.querySelector('.stx-pf-btn');
        if (b) b.remove();
      }
    }
    fitTextarea();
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
    const room = PF.MAX_TEXT - PF.encode(myStyle()).length;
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

  /** A small chip on a tile: what it needs (or that it waits to be claimed). */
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
    if (st !== 'locked' && st !== 'claimable') return;
    const r = REWARD_TITLE(rewardId);
    const chip = el('span', 'stx-rw-lockchip');
    if (R) {
      chip.appendChild(R.icon(st === 'claimable' ? 'gift' : 'lock'));
      if (st === 'claimable') chip.appendChild(document.createTextNode('לאסוף'));
      else {
        chip.appendChild(R.icon('flower', 'stx-rw-fl'));
        chip.appendChild(document.createTextNode(String(r.at)));
      }
    }
    t.prepend(chip);
    t.setAttribute('aria-label', (t.title || '') + (st === 'claimable' ? ' · פרס שמחכה לאיסוף' : ' · נפתח ב-' + r.at + ' פרחים'));
  }

  /** A collection's title row: what it is, when it opens, and the way to the path. */
  function rewardHead(rewardId) {
    const r = REWARD_TITLE(rewardId);
    const R = RW();
    const h = el('button', 'stx-pf-rewardhead');
    h.type = 'button';
    h.style.setProperty('--c1', r.colors[0]);
    h.style.setProperty('--c2', r.colors[1]);
    if (R) h.appendChild(R.icon(rewardId));
    h.append(el('b', '', r.title), el('span', '', '· ' + r.at + ' פרחים'));
    const go = el('span', 'stx-rw-go');
    h.appendChild(go);
    h.addEventListener('click', () => R && R.open(rewardId));
    const update = () => {
      const st = !R ? 'locked' : R.usable(rewardId) ? 'open' : R.state(rewardId);
      go.textContent = st === 'open' ? 'פתוח לך' : st === 'claimable' ? 'לאסוף במסלול ›' : 'למסלול הפרחים ›';
    };
    update();
    return { node: h, update };
  }

  let menuApi = null; // the open menu: { setTab }

  function openMenu(uid, header, whoIn, startTab) {
    if (!uid) return;
    if (document.querySelector('.stx-pf-back')) {
      if (menuApi && startTab) menuApi.setTab(startTab);
      return;
    }
    const saved = myStyle();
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

    // title bar
    const head = el('div', 'stx-pf-head');
    const x = el('button', 'stx-pf-x');
    x.type = 'button';
    x.title = 'סגירה';
    x.setAttribute('aria-label', 'סגירה');
    x.appendChild(icon('close'));
    head.append(el('div', 'stx-pf-title', 'עיצוב הפרופיל'));
    if (RW() && RF) {
      const path = el('button', 'stx-pf-pathbtn');
      path.type = 'button';
      path.setAttribute('aria-label', 'מסלול הפרחים');
      path.append(RW().icon('flower'), el('span', '', 'מסלול הפרחים'));
      path.addEventListener('click', () => RW().open());
      head.appendChild(path);
      RW().dot(path);
    }
    head.appendChild(x);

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
    const pvBadge = badge();
    pvName.append(pvNameText, pvBadge);
    const pvLabel = el('div', 'stx-pf-pv-label');
    pv.append(pvBg, pvPic.box, pvName, pvLabel);

    // tabs, like the site's own
    const TABS = [
      { id: 'bg', name: 'רקע' },
      { id: 'frame', name: 'מסגרת' },
      { id: 'name', name: 'שם' },
      { id: 'more', name: 'עוד' },
    ];
    const tabs = el('div', 'stx-pf-tabs');
    tabs.setAttribute('role', 'tablist');
    const ink = el('span', 'stx-pf-ink');
    const tabEls = TABS.map((t) => {
      const b = el('button', 'stx-pf-tab', t.name);
      b.type = 'button';
      b.setAttribute('role', 'tab');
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

    // --- background: one color, or one of the backgrounds
    const paneBg = el('div', 'stx-pf-pane');
    const headerColors = colorSection('צבע', BG.COLORS, (c) => choose({ header: { kind: 'color', color: c } }));
    const bgSec = section('רקעים');
    const bgChips = chipRow([{ id: 'all', name: 'הכל' }, ...(AN && RF ? [{ id: 'anim', name: 'רקעים חיים ✦' }] : []), ...BG.GROUPS], (g) => {
      bgGroup = g;
      render();
    });
    const grid = el('div', 'stx-pf-grid');
    const tileOf = (name, css, onClick, anim) => {
      const t = el('button', 'stx-pf-tile');
      t.type = 'button';
      t.title = name;
      t.setAttribute('aria-label', name);
      const sw = el('span', 'stx-pf-tile-bg');
      whenSeen(t, () => {
        sw.style.background = typeof css === 'function' ? css() : css;
        if (anim) setAnim(sw, anim);
      });
      const ck = el('span', 'stx-pf-tile-ck');
      ck.appendChild(icon('check'));
      t.append(sw, ck, el('span', 'stx-pf-tile-name', name));
      if (anim) t.appendChild(el('span', 'stx-pf-tile-live'));
      t.addEventListener('click', onClick);
      grid.appendChild(t);
      return t;
    };
    const plainTile = tileOf('רגיל', BG.DEFAULT_COLOR, () => choose({ header: null }));
    const tiles = BG.list.map((b) => ({ b, t: tileOf(b.name, () => b.css, () => choose({ header: { kind: 'bg', id: b.id } })) }));
    // the animated backgrounds: a collection for each step of the flower path
    const heads = [];
    const animTiles = [];
    if (AN && RF) {
      for (const g of AN.GROUPS) {
        const h = rewardHead(g.id);
        h.node.classList.add('stx-pf-anim-head');
        grid.appendChild(h.node);
        heads.push({ group: g.id, h });
        for (const b of AN.list.filter((x) => x.group === g.id)) {
          const pick = () => (canUse(g.id) ? choose({ header: { kind: 'bg', id: b.id } }) : RW() && RW().open(g.id));
          animTiles.push({ b, t: tileOf(b.name, b.css, pick, b.id) });
        }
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
      t.addEventListener('click', () => (f && f.reward && !canUse(f.reward) ? RW() && RW().open(f.reward) : choose({ frame: f ? f.id : null })));
      fgrid.appendChild(t);
      return { f, t };
    };
    const fheads = [];
    const ftiles = [frameTile(null)];
    for (const f of FR.list) {
      if (f.reward && RF && !fheads.some((x) => x.group === f.group)) {
        const h = rewardHead(f.reward);
        fgrid.appendChild(h.node);
        fheads.push({ group: f.group, h });
      }
      ftiles.push(frameTile(f));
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
      t.addEventListener('click', () => (g && g.reward && !canUse(g.reward) ? RW() && RW().open(g.reward) : choose({ name: g ? { kind: 'grad', id: g.id } : null })));
      ngrid.appendChild(t);
      return { id: g ? g.id : null, reward: g ? g.reward : null, t };
    };
    const ntiles = [nameTile(null)];
    let nhead = null;
    for (const g of FR.NAME_GRADS) {
      if (g.reward && RF && !nhead) {
        nhead = rewardHead(g.reward);
        ngrid.appendChild(nhead.node);
      }
      ntiles.push(nameTile(g));
    }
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
    paneName.append(gradSec, nameColors.node, badgeSec);

    // --- more: a pattern behind the profile, and Spotify players
    const paneMore = el('div', 'stx-pf-pane');
    const patSec = section('דוגמה לפרופיל');
    const patHead = RF ? rewardHead('patterns') : null;
    if (patHead) patSec.appendChild(patHead.node);
    patSec.appendChild(el('div', 'stx-pf-note-sm', 'דוגמה עדינה מאחורי השם, הנתונים, והתוכן שמתחת ללשוניות (לא מאחורי הרקע העליון והתיאור).'));
    const pgrid = el('div', 'stx-pf-pgrid');
    const darkMenu = () => isDark(box);
    const patTile = (p) => {
      const t = el('button', 'stx-pf-ptile');
      t.type = 'button';
      const name = p ? p.name : 'בלי דוגמה';
      t.title = name;
      t.setAttribute('aria-label', name);
      if (!p) {
        const no = el('span', 'stx-pf-ft-none');
        no.appendChild(icon('none'));
        t.appendChild(no);
      }
      t.appendChild(el('span', 'stx-pf-pt-name', name));
      t.addEventListener('click', () => {
        if (p && !canUse('patterns')) return RW() && RW().open('patterns');
        const cur = draft.pattern || { color: 0, level: 2 };
        choose({ pattern: p ? { id: p.id, color: cur.color, level: cur.level } : null });
      });
      pgrid.appendChild(t);
      return { p, t, key: '' };
    };
    const ptiles = [patTile(null), ...(PT ? PT.list.map(patTile) : [])];
    patSec.appendChild(pgrid);
    patSec.appendChild(el('div', 'stx-pf-sub', 'צבע'));
    const pcolors = el('div', 'stx-pf-pcolors');
    const pcolorEls = (PT ? PT.COLORS : []).map((c, i) => {
      const b = el('button', 'stx-pf-pcolor' + (i === 0 ? ' stx-auto' : ''));
      b.type = 'button';
      b.title = PT.COLOR_NAMES[i];
      b.setAttribute('aria-label', PT.COLOR_NAMES[i]);
      if (c) b.style.background = c;
      b.addEventListener('click', () => {
        if (!canUse('patterns')) return RW() && RW().open('patterns');
        const cur = draft.pattern || { id: PT.list[0].id, level: 2 };
        choose({ pattern: { id: cur.id, color: i, level: cur.level } });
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
        if (!canUse('patterns')) return RW() && RW().open('patterns');
        const cur = draft.pattern || { id: PT.list[0].id, color: 0 };
        choose({ pattern: { id: cur.id, color: cur.color, level: i + 1 } });
      });
      plevel.appendChild(b);
      return b;
    });
    patSec.appendChild(plevel);

    const spSec = el('div', 'stx-pf-sec');
    const spHead = RF ? rewardHead('spotify') : null;
    if (spHead) spSec.appendChild(spHead.node);
    const spRow = el('label', 'stx-pf-switch');
    const spInput = document.createElement('input');
    spInput.type = 'checkbox';
    spInput.setAttribute('role', 'switch');
    const spTxt = el('span', 'stx-pf-switch-txt');
    spTxt.append(el('b', '', 'נגן Spotify בתיאור שלי'), el('span', '', 'קישורים ל-Spotify בתיאור הפרופיל יוצגו כנגן (עד שלושה), בלי ניגון אוטומטי. מי שאין לו סטיפס++ יראה את הקישור הרגיל.'));
    spRow.append(spTxt, spInput, el('span', 'stx-pf-switch-ui'));
    spSec.appendChild(spRow);
    spInput.addEventListener('click', (e) => {
      if (!canUse('spotify')) {
        e.preventDefault();
        if (RW()) RW().open('spotify');
      }
    });
    spInput.addEventListener('change', () => choose({ spotify: spInput.checked }));
    paneMore.append(patSec, spSec);

    panes.append(paneBg, paneFrame, paneName, paneMore);

    // note + actions
    const foot = el('div', 'stx-pf-foot');
    const note = el('div', 'stx-pf-note');
    note.appendChild(icon('info'));
    note.appendChild(el('span', '', 'כל משתמשי סטיפס++ יראו את העיצוב בפרופיל שלך. מי שאין לו סטיפס++ יראה את הפרופיל הרגיל.'));
    const err = el('div', 'stx-pf-err');
    err.setAttribute('role', 'alert');
    err.hidden = true;
    const actions = el('div', 'stx-pf-actions');
    const resetBtn = el('button', 'stx-pf-reset');
    resetBtn.type = 'button';
    resetBtn.title = 'איפוס לברירת מחדל';
    resetBtn.append(icon('reset'), el('span', 'stx-pf-long', 'איפוס לברירת מחדל'), el('span', 'stx-pf-short', 'איפוס'));
    const spacer = el('span', 'stx-pf-spacer');
    const cancel = el('button', 'stx-pf-cancel', 'ביטול');
    cancel.type = 'button';
    const ok = el('button', 'stx-pf-save');
    ok.type = 'button';
    const okLabel = el('span', '', 'שמירה');
    ok.append(okLabel);
    actions.append(resetBtn, spacer, cancel, ok);
    foot.append(note, err, actions);

    const PANES = { bg: paneBg, frame: paneFrame, name: paneName, more: paneMore };
    box.append(head, warn, pv, tabs, panes, foot);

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
      const pimg = draft.pattern && PT ? PT.imageOf(draft.pattern.id, draft.pattern.color, draft.pattern.level, darkMenu()) : '';
      if (pv.getAttribute('data-stx-pimg') !== pimg) {
        pv.setAttribute('data-stx-pimg', pimg);
        pv.style.backgroundImage = pimg;
      }
      pv.classList.toggle('stx-pf-light', !!(look && look.light));
      const f = draft.frame ? FR.frameById(draft.frame) : null;
      pvPic.setFrame(f);
      pv.classList.toggle('stx-pf-has-frame', !!f);
      setProps(pvNameText, nameProps(draft.name), NAME_PROPS);
      pvNameText.classList.toggle('stx-pf-grad', !!draft.name && draft.name.kind === 'grad');
      pvBadge.hidden = draft.hideBadge;
      let label;
      if (tab === 'frame') label = f ? f.name : 'בלי מסגרת';
      else if (tab === 'name') {
        const g = draft.name && draft.name.kind === 'grad' ? FR.gradById(draft.name.id) : null;
        label = g ? g.name : draft.name ? draft.name.color.toUpperCase() : 'צבע רגיל';
      } else if (tab === 'more') {
        const p = draft.pattern && PT ? PT.byId(draft.pattern.id) : null;
        label = p ? 'דוגמה: ' + p.name : draft.spotify ? 'נגן Spotify בתיאור' : 'בלי דוגמה';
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
      for (const { b, t } of animTiles) {
        t.hidden = bgGroup !== 'all' && bgGroup !== 'anim';
        const on = !!draft.header && draft.header.kind === 'bg' && draft.header.id === b.id;
        t.classList.toggle('stx-on', on);
        t.setAttribute('aria-pressed', String(on));
        lockTile(t, b.group);
      }
      for (const { h } of heads) {
        h.node.hidden = bgGroup !== 'all' && bgGroup !== 'anim';
        h.update();
      }

      // frames
      frChips.update(frameGroup);
      for (const { f, t } of ftiles) {
        t.hidden = !!f && frameGroup !== 'all' && f.group !== frameGroup;
        if (!f) t.hidden = frameGroup !== 'all';
        const on = (draft.frame || null) === (f ? f.id : null);
        t.classList.toggle('stx-on', on);
        t.setAttribute('aria-pressed', String(on));
        if (f) lockTile(t, f.reward);
      }
      for (const { group, h } of fheads) {
        h.node.hidden = frameGroup !== 'all' && frameGroup !== group;
        h.update();
      }

      // name
      for (const { id, reward, t } of ntiles) {
        const on = id === null ? !draft.name : !!draft.name && draft.name.kind === 'grad' && draft.name.id === id;
        t.classList.toggle('stx-on', on);
        t.setAttribute('aria-pressed', String(on));
        lockTile(t, reward);
      }
      if (nhead) nhead.update();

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
            it.t.style.backgroundImage = PT.imageOf(it.p.id, pcol, 3, pd);
          }
          lockTile(it.t, 'patterns');
        }
      }
      pcolorEls.forEach((b, i) => b.classList.toggle('stx-on', !!draft.pattern && draft.pattern.color === i));
      plevelEls.forEach((b, i) => b.classList.toggle('stx-on', !!draft.pattern && draft.pattern.level === i + 1));
      if (patHead) {
        patHead.update();
        patHead.node.hidden = canUse('patterns');
      }
      if (spHead) {
        spHead.update();
        spHead.node.hidden = canUse('spotify');
      }
      spInput.checked = !!draft.spotify;
      spRow.classList.toggle('stx-pf-locked', !canUse('spotify'));

      // a part of the look your flowers don't reach
      const miss = RF ? myMissing(draft) : [];
      warn.hidden = !miss.length;
      if (miss.length) warnTxt.textContent = 'חלק מהעיצוב (' + miss.map((r) => RF.rewardById(r).title).join(', ') + ') דורש יותר פרחים ממה שיש לך, ואחרים לא יראו אותו.';
      nameColors.update(draft.name && draft.name.kind === 'color' ? draft.name.color : '');
      badgeInput.checked = !draft.hideBadge;

      ok.disabled = busy || PF.same(draft, saved);
      resetBtn.disabled = busy || PF.isPlain(draft);
      cancel.disabled = busy;
    }

    resetBtn.addEventListener('click', () => choose({ header: null, frame: null, name: null, pattern: null, spotify: false }));
    const unsub = RW() ? RW().onChange(() => render()) : null;

    function close() {
      if (busy) return;
      if (io) io.disconnect();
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
        const style = await save(draft);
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
        close();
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

    x.addEventListener('click', close);
    cancel.addEventListener('click', close);
    ok.addEventListener('click', submit);
    back.addEventListener('mousedown', (e) => {
      if (e.target === back) close();
    });
    document.addEventListener('keydown', onKey, true);

    document.documentElement.classList.add('stx-pf-lock');
    document.body.appendChild(back);
    menuApi = {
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

  /** A small frame around a picture (in a post or the side menu). */
  function paintMini(av, id) {
    const f = id ? FR.frameById(id) : null;
    let fr = av.querySelector(':scope > .stx-pf-mini');
    av.classList.toggle('stx-pf-has-mini', !!f);
    if (!f) {
      if (fr) fr.remove();
      return;
    }
    if (!fr) {
      fr = el('span', 'stx-pf-mini');
      fr.setAttribute('aria-hidden', 'true');
      av.appendChild(fr);
    }
    if (fr.getAttribute('data-stx-frame') !== String(f.id)) {
      fr.style.setProperty('background-image', f.css, 'important');
      fr.setAttribute('data-stx-frame', String(f.id));
    }
    const pic = av.querySelector('.img') || av.querySelector('img');
    const at = pic && offsetIn(pic, av);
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
    for (const ip of document.querySelectorAll(POST_SEL)) {
      const who = postUser(ip);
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
      if (!look.fresh && near(ip)) want(who.uid);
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
    const has = nick.querySelector(':scope > .stx-pf-badge');
    if (want && !has) nick.appendChild(badge());
    if (!want && has) has.remove();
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
      if (RW()) RW().dot(b);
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
