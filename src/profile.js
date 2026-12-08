/*
 * Stips+ — profile looks.
 *
 * Shows every profile the way its owner chose: the header (a color or one of
 * the backgrounds in profile-backgrounds.js), a frame around the picture and
 * a name color (profile-frames.js), plus a small Stips+ badge after the name
 * of everyone who has Stips+. Your own header gets a palette button to
 * choose yours, with a live preview.
 *
 * The look itself is read and saved by the page hook (page-hook.js), which
 * keeps it invisibly inside the profile description (profile-format.js) and
 * tells us about it with "stx:profile-look" events and a session cache.
 * A user without Stips+ has no look (null) and their profile is left alone.
 *
 * It's drawn with inline !important styles, which win over any stylesheet,
 * so the site's themes and ours never change another user's profile.
 */
(function () {
  'use strict';

  const PF = globalThis.StipsProfileFormat;
  const BG = globalThis.StipsProfileBackgrounds;
  const FR = globalThis.StipsProfileFrames;
  if (!PF || !BG || !FR || globalThis.__stipsPlusProfile) return;
  globalThis.__stipsPlusProfile = true;

  const LOOKS_KEY = 'stipsPlusProfileLooks';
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
  let preview = null; // { userid, style } while the menu is open

  function myId() {
    try {
      const b = JSON.parse(localStorage.getItem(INBOX_KEY) || 'null');
      return b && b.me && b.me.id ? Number(b.me.id) : 0;
    } catch (e) {
      return 0;
    }
  }

  /** Your own look (every Stips+ user has one, even if it's plain). */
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

  // A seal with soft scallops (like a "verified" mark), in Stips+ green.
  const SEAL = (() => {
    const n = 9;
    const pt = (a, r) => [12 + r * Math.sin(a), 12 - r * Math.cos(a)].map((v) => Math.round(v * 100) / 100).join(' ');
    let d = 'M' + pt(0, 9.7);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * 2 * Math.PI;
      const step = (2 * Math.PI) / n;
      d += 'Q' + pt(a0 + step / 2, 13.1) + ' ' + pt(a0 + step, 9.7);
    }
    return d + 'Z';
  })();

  let badgeSeq = 0;
  /** The Stips+ badge. */
  function badge() {
    const b = el('span', 'stx-pf-badge');
    b.title = 'משתמש/ת בסטיפס+';
    b.setAttribute('role', 'img');
    b.setAttribute('aria-label', 'משתמש/ת בסטיפס+');
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const add = (tag, attrs) => {
      const n = document.createElementNS(NS, tag);
      for (const k of Object.keys(attrs)) n.setAttribute(k, attrs[k]);
      svg.appendChild(n);
    };
    const id = 'stx-badge-' + ++badgeSeq;
    const grad = document.createElementNS(NS, 'linearGradient');
    for (const [k, v] of [['id', id], ['x1', '0'], ['y1', '0'], ['x2', '0'], ['y2', '1']]) grad.setAttribute(k, v);
    for (const [o, c] of [['0', '#2fe0a3'], ['1', '#07a874']]) {
      const st = document.createElementNS(NS, 'stop');
      st.setAttribute('offset', o);
      st.setAttribute('stop-color', c);
      grad.appendChild(st);
    }
    const defs = document.createElementNS(NS, 'defs');
    defs.appendChild(grad);
    svg.appendChild(defs);
    add('path', { d: SEAL, fill: `url(#${id})`, stroke: '#06925f', 'stroke-width': '0.8', 'stroke-linejoin': 'round' });
    add('path', { d: 'M12 7v10M7 12h10', stroke: '#ffffff', 'stroke-width': '3.1', 'stroke-linecap': 'round', fill: 'none' });
    b.appendChild(svg);
    return b;
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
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
    const style = BG.styleOf(header);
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

  /** The name's color and the Stips+ badge after it. */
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
    for (const header of document.querySelectorAll(HEADER_SEL)) {
      const uid = headerUser(header);
      if (!uid) continue;
      const style = preview && preview.userid === uid ? preview.style : looks[uid];
      paint(header, style ? PF.normalize(style) : null);
      if (isMine(uid)) addButton(header);
      else {
        const b = header.querySelector('.stx-pf-btn');
        if (b) b.remove();
      }
    }
    fitTextarea();
  }

  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      refresh();
    }, 30);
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

  function openMenu(uid, header) {
    if (!uid || document.querySelector('.stx-pf-back')) return;
    const saved = myStyle();
    let draft = PF.normalize(saved);
    let tab = 'bg';
    let bgGroup = 'all';
    let frameGroup = 'all';
    let busy = false;
    let pvCss = null;
    const lastFocus = document.activeElement;
    const who = avatarOf(header);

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
    head.append(el('div', 'stx-pf-title', 'עיצוב הפרופיל'), x);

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
    const panes = el('div', 'stx-pf-panes');

    // --- background: one color, or one of the backgrounds
    const paneBg = el('div', 'stx-pf-pane');
    const headerColors = colorSection('צבע', BG.COLORS, (c) => choose({ header: { kind: 'color', color: c } }));
    const bgSec = section('רקעים');
    const bgChips = chipRow([{ id: 'all', name: 'הכל' }, ...BG.GROUPS], (g) => {
      bgGroup = g;
      render();
    });
    const grid = el('div', 'stx-pf-grid');
    const tileOf = (name, css, onClick) => {
      const t = el('button', 'stx-pf-tile');
      t.type = 'button';
      t.title = name;
      t.setAttribute('aria-label', name);
      const sw = el('span', 'stx-pf-tile-bg');
      sw.style.background = css;
      const ck = el('span', 'stx-pf-tile-ck');
      ck.appendChild(icon('check'));
      t.append(sw, ck, el('span', 'stx-pf-tile-name', name));
      t.addEventListener('click', onClick);
      grid.appendChild(t);
      return t;
    };
    const plainTile = tileOf('רגיל', BG.DEFAULT_COLOR, () => choose({ header: null }));
    const tiles = BG.list.map((b) => ({ b, t: tileOf(b.name, b.css, () => choose({ header: { kind: 'bg', id: b.id } })) }));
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
      pic.setFrame(f);
      if (!f) {
        const no = el('span', 'stx-pf-ft-none');
        no.appendChild(icon('none'));
        pic.box.appendChild(no);
      }
      t.append(pic.box, el('span', 'stx-pf-tile-name', name));
      t.addEventListener('click', () => choose({ frame: f ? f.id : null }));
      fgrid.appendChild(t);
      return { f, t };
    };
    const ftiles = [frameTile(null), ...FR.list.map(frameTile)];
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
      t.addEventListener('click', () => choose({ name: g ? { kind: 'grad', id: g.id } : null }));
      ngrid.appendChild(t);
      return { id: g ? g.id : null, t };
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
    badgeTxt.append(badgeTitle, el('span', '', 'כך משתמשי סטיפס+ אחרים יידעו שגם לך יש אותו'));
    badgeRow.append(badgeTxt, badgeInput, el('span', 'stx-pf-switch-ui'));
    badgeSec.appendChild(badgeRow);
    badgeInput.addEventListener('change', () => choose({ hideBadge: !badgeInput.checked }));
    paneName.append(gradSec, nameColors.node, badgeSec);

    panes.append(paneBg, paneFrame, paneName);

    // note + actions
    const foot = el('div', 'stx-pf-foot');
    const note = el('div', 'stx-pf-note');
    note.appendChild(icon('info'));
    note.appendChild(el('span', '', 'כל משתמשי סטיפס+ יראו את העיצוב בפרופיל שלך. מי שאין לו סטיפס+ יראה את הפרופיל הרגיל.'));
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

    const PANES = { bg: paneBg, frame: paneFrame, name: paneName };
    box.append(head, pv, tabs, panes, foot);

    function choose(change) {
      if (busy) return;
      draft = PF.normalize({ ...draft, ...change });
      err.hidden = true;
      render();
    }

    function render() {
      // preview card
      const look = BG.styleOf(draft.header);
      const css = look ? look.css : '';
      if (pvCss !== css) {
        pvCss = css;
        pvBg.style.background = css;
        pvBg.classList.remove('stx-pf-swap');
        void pvBg.offsetWidth; // restart the fade
        pvBg.classList.add('stx-pf-swap');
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

      // frames
      frChips.update(frameGroup);
      for (const { f, t } of ftiles) {
        t.hidden = !!f && frameGroup !== 'all' && f.group !== frameGroup;
        if (!f) t.hidden = frameGroup !== 'all';
        const on = (draft.frame || null) === (f ? f.id : null);
        t.classList.toggle('stx-on', on);
        t.setAttribute('aria-pressed', String(on));
      }

      // name
      for (const { id, t } of ntiles) {
        const on = id === null ? !draft.name : !!draft.name && draft.name.kind === 'grad' && draft.name.id === id;
        t.classList.toggle('stx-on', on);
        t.setAttribute('aria-pressed', String(on));
      }
      nameColors.update(draft.name && draft.name.kind === 'color' ? draft.name.color : '');
      badgeInput.checked = !draft.hideBadge;

      ok.disabled = busy || PF.same(draft, saved);
      resetBtn.disabled = busy || PF.isPlain(draft);
      cancel.disabled = busy;
    }

    resetBtn.addEventListener('click', () => choose({ header: null, frame: null, name: null }));

    function close() {
      if (busy) return;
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
        else toast('העיצוב נשמר', 'כל משתמשי סטיפס+ יראו אותו בפרופיל שלך.');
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
    render();
    requestAnimationFrame(() => {
      back.classList.add('stx-show');
      tabEls[0].b.focus({ preventScroll: true });
    });
  }

  // -------------------------------------------------------------- start ---

  function start() {
    refresh();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', schedule);
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
