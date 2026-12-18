/*
 * Stips++ — GIFs and stickers, in questions, answers and private messages.
 *
 * Writing: a button by each text box opens a picker with two tabs:
 *   סטיקרים  Google's animated Noto emoji (CC BY 4.0), searchable in Hebrew
 *   גיפים    the GIFs you used and starred, how to get any GIF from the
 *            device's own GIF picker, and a search that opens GIPHY or Tenor
 * GIFs come in without opening the picker at all: Windows's Win + . GIF
 * picker, a GIF copied from any site, a GIF link, a GIF dragged in, and (in
 * the Stips++ Android app) the keyboard's GIF button all go straight into the
 * box as a GIF (see gif-format.js for the sites).
 * Favorites and recently used ones are kept in this browser. Picking one adds
 * two plain lines to the text (see gif-format.js): a Hebrew label and a link,
 * so everyone without Stips++ understands it and can open it.
 *
 * Reading: those lines become the picture itself. Settings (in the picker and
 * in Stips's settings screen) turn GIFs or stickers off, and choose whether
 * they move by themselves; with "reduce motion" on in the system they don't.
 */
(function () {
  'use strict';
  if (window.top !== window) return;

  const F = globalThis.StipsGifFormat;
  const L = globalThis.StipsStickerList;
  const HE = globalThis.StipsEmojiNamesHe;
  const T = globalThis.StipsThreads;
  if (!F || !L || globalThis.__stipsPlusGifs) return;
  globalThis.__stipsPlusGifs = true;

  const MAX_PER_POST = 6;
  // ---------------------------------------------------------------- icons ---

  const svg = (d, cls) => '<svg viewBox="0 0 24 24" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : '') + '><path fill="currentColor" d="' + d + '"/></svg>';
  const P_STICKER =
    'M5.5 2A3.5 3.5 0 0 0 2 5.5v13A3.5 3.5 0 0 0 5.5 22H16l6-6V5.5A3.5 3.5 0 0 0 18.5 2zm.25 2h12.5c.97 0 1.75.78 1.75 1.75V15h-1.5a3.5 3.5 0 0 0-3.5 3.5V20H5.75C4.78 20 4 19.22 4 18.25V5.75C4 4.78 4.78 4 5.75 4zm8.7 2.77a1.7 1.7 0 0 0-.48.06 1.73 1.73 0 1 0 2.14 1.2 1.73 1.73 0 0 0-1.66-1.26zm-4.7 1.25a1.7 1.7 0 0 0-.47.05 1.73 1.73 0 1 0 2.14 1.21 1.73 1.73 0 0 0-1.67-1.26zm6.62 4.68-8.53 2.31a4.5 4.5 0 0 0 8.53-2.31z';
  const P_SEARCH =
    'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z';
  const P_CLOSE = 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z';
  const P_STAR = 'M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z';
  const P_STAR_O =
    'm22 9.24-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z';
  const P_CLOCK =
    'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z';
  const P_GEAR =
    'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.48.48 0 0 0-.59.22L2.74 8.87a.47.47 0 0 0 .12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.48.48 0 0 0-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z';
  const P_PLAY = 'M8 5.5v13l11-6.5z';
  const P_OPEN = 'M14 3h7v7h-2V6.41l-9.29 9.3-1.42-1.42L17.59 5H14V3zM5 5h6v2H7v10h10v-4h2v6H5V5z';
  const P_BACK = 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z';
  const P_ZOOM = 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zm2.5-4h-2v2H9v-2H7V9h2V7h1v2h2v1z';

  // ------------------------------------------------------------- settings ---

  const SET_KEY = 'stipsPlusGifSettings';
  const FAV_KEY = 'stipsPlusGifFavorites';
  const RECENT_KEY = 'stipsPlusGifRecent';

  function readJson(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || 'null');
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }
  function writeJson(key, v) {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch (e) {
      /* full or blocked: it just won't be kept */
    }
  }

  const DEFAULTS = { gifs: true, stickers: true, autoplay: 'auto' };
  let settings = Object.assign({}, DEFAULTS, readJson(SET_KEY, {}));
  let settingsVersion = 1;
  const settingListeners = new Set();
  const reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  /** Do GIFs and stickers move by themselves? ("auto": unless the system asks for less motion.) */
  function autoplay() {
    if (settings.autoplay === 'on') return true;
    if (settings.autoplay === 'off') return false;
    return !(reduceMotion && reduceMotion.matches);
  }

  function setSetting(name, value) {
    settings = Object.assign({}, settings, { [name]: value });
    writeJson(SET_KEY, settings);
    settingsChanged();
  }

  function settingsChanged() {
    settingsVersion++;
    settingListeners.forEach((fn) => fn());
    if (T && T.schedule) T.schedule();
    schedule();
  }

  window.addEventListener('storage', (e) => {
    if (e.key === SET_KEY) {
      settings = Object.assign({}, DEFAULTS, readJson(SET_KEY, {}));
      settingsChanged();
    }
  });
  if (reduceMotion && reduceMotion.addEventListener) reduceMotion.addEventListener('change', settingsChanged);

  // ---------------------------------------------------- favorites, recent ---

  /** A saved item: { k: 's', cp } or { k: 'g', url, title } (older ones: { k: 'g', file, title, creator, license, w, h, thumb }) */
  const gifOf = (it) => (it.url ? F.parseGifUrl(it.url) : it.file && F.fileName(it.file) ? { file: F.fileName(it.file) } : null);
  const keyOf = (it) => (it.k === 's' ? 's:' + it.cp : 'g:' + F.gifKey(gifOf(it) || {}));

  function listOf(key) {
    const v = readJson(key, []);
    return Array.isArray(v) ? v.filter((it) => it && (it.k === 's' ? F.CP_RX.test(it.cp) : it.k === 'g' && !!gifOf(it))) : [];
  }

  function isFav(it) {
    const k = keyOf(it);
    return listOf(FAV_KEY).some((x) => keyOf(x) === k);
  }

  function toggleFav(it) {
    const k = keyOf(it);
    const list = listOf(FAV_KEY);
    const i = list.findIndex((x) => keyOf(x) === k);
    if (i >= 0) list.splice(i, 1);
    else list.unshift(it);
    writeJson(FAV_KEY, list.slice(0, 80));
    return i < 0;
  }

  function addRecent(it) {
    const k = keyOf(it);
    const list = [it].concat(listOf(RECENT_KEY).filter((x) => keyOf(x) !== k));
    writeJson(RECENT_KEY, list.slice(0, 32));
  }

  // ------------------------------------------------------------- stickers ---

  const SKIN = /_1f3f[b-f]/;
  const STICKERS = L.stickers
    .filter((r) => !SKIN.test(r[0]))
    .map(([cp, cat, tags]) => {
      const he = HE && HE.names && HE.names[F.nameKey(cp)];
      const name = he ? he.replace(/_/g, ' ') : String(tags || '').split(' ')[0].replace(/-/g, ' ');
      return { cp, cat, name, find: (name + ' ' + (tags || '').replace(/-/g, ' ')).toLowerCase() };
    });
  const STICKER_BY_CP = new Map(STICKERS.map((s) => [s.cp, s]));
  const stickerName = (cp) => {
    const s = STICKER_BY_CP.get(cp);
    if (s) return s.name;
    const he = HE && HE.names && HE.names[F.nameKey(cp)];
    return he ? he.replace(/_/g, ' ') : '';
  };

  // ----------------------------------------------------------------- GIFs ---

  // -------------------------------------------------------------- helpers ---

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function toast(msg, opts) {
    if (T && T.toast) return T.toast(msg, opts);
    let t = document.querySelector('.stx-toast');
    if (!t) {
      t = el('div', 'stx-toast');
      t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('stx-show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('stx-show'), 2600);
  }

  const isTouch = () => {
    try {
      return window.matchMedia('(hover: none)').matches;
    } catch (e) {
      return false;
    }
  };
  const isNarrow = () => window.innerWidth < 600;

  function setValue(ta, v, commit) {
    if (T && T.setFieldValue) return T.setFieldValue(ta, v, commit);
    ta.value = v;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    if (commit !== false) ta.dispatchEvent(new Event('blur'));
  }

  // ======================================================== in the posts ===

  const POST_CSS = `
:host { direction: rtl; --g-surface: var(--st-surface-2, #f4f4f4); --g-text: var(--st-text, #3d3d3d); --g-dim: var(--st-text-dim, #8a8a8a);
  --g-accent: var(--st-accent, #09c286); --g-border: var(--st-border, rgba(0,0,0,.08)); }
* { font: 12px/1.35 Arial, sans-serif; }
button { all: unset; box-sizing: border-box; cursor: pointer; -webkit-tap-highlight-color: transparent; }
button:focus-visible { outline: 2px solid var(--g-accent); outline-offset: 2px; border-radius: 12px; }
img:not([src]), img[src=""] { visibility: hidden; }
.stk { position: relative; display: block; width: var(--size, 120px); height: var(--size, 120px); }
.stk img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; transition: opacity .18s; }
.stk .move { opacity: 0; }
.stk.playing .move { opacity: 1; }
.stk.playing .still { opacity: 0; }
.stk:hover .still { transform: scale(1.04); }
.stk .still { transition: opacity .18s, transform .2s; }
.gif { display: inline-flex; flex-direction: column; max-width: min(100%, var(--max, 320px)); border-radius: 12px; overflow: hidden;
  background: var(--g-surface); box-shadow: 0 0 0 1px var(--g-border); vertical-align: top; }
.frame { position: relative; display: block; width: var(--w, 240px); max-width: 100%; aspect-ratio: var(--ratio, 4 / 3); min-height: 60px;
  background: var(--st-surface-3, #e9e9e9); overflow: hidden; cursor: zoom-in; }
.frame img, .frame canvas { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
.frame canvas { display: none; }
.paused .frame canvas { display: block; }
.paused .frame img { visibility: hidden; }
.loading .frame::after { content: ""; position: absolute; inset: 0;
  background: linear-gradient(100deg, transparent 30%, rgba(255,255,255,.35) 50%, transparent 70%); background-size: 220% 100%;
  animation: stx-shine 1.2s linear infinite; }
@keyframes stx-shine { from { background-position: 120% 0; } to { background-position: -120% 0; } }
.badge { position: absolute; top: 7px; right: 7px; padding: 2px 6px 1px; border-radius: 6px; background: rgba(0,0,0,.55);
  color: #fff; font: bold 10.5px/1.4 Arial, sans-serif; letter-spacing: .5px; pointer-events: none; direction: ltr; }
.play { position: absolute; top: 50%; left: 50%; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%;
  background: rgba(0,0,0,.5); color: #fff; display: none; align-items: center; justify-content: center; pointer-events: none; }
.play svg { width: 28px; height: 28px; margin-right: -3px; }
.paused .play { display: flex; }
.cap { display: flex; align-items: center; gap: 5px; padding: 5px 9px 6px; color: var(--g-dim); text-decoration: none; width: 0; min-width: 100%; box-sizing: border-box; }
.cap span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; unicode-bidi: plaintext; }
.cap svg { width: 13px; height: 13px; flex: none; opacity: .7; }
.cap:hover { color: var(--g-text); }
.cap:hover span { text-decoration: underline; }
.failed .frame, .failed .cap { display: none; }
.err { display: none; padding: 10px 12px; color: var(--g-dim); text-decoration: none; }
.stk.failed { display: none; }
.stk.failed + .err { display: inline-block; border-radius: 10px; background: var(--g-surface); box-shadow: 0 0 0 1px var(--g-border); }
.failed .err { display: block; }
.err b { color: var(--st-link, #07a571); font-weight: normal; }
@media (prefers-reduced-motion: reduce) { .loading .frame::after { animation: none; } .stk img, .stk .still { transition: none; } }
`;

  let postSheet = null;
  function sheet(css) {
    try {
      const s = new CSSStyleSheet();
      s.replaceSync(css);
      return s;
    } catch (e) {
      return null;
    }
  }
  function addStyle(shadow, css, cached) {
    if (cached && 'adoptedStyleSheets' in shadow) {
      shadow.adoptedStyleSheets = [cached];
      return;
    }
    const st = document.createElement('style');
    st.textContent = css;
    shadow.appendChild(st);
  }

  // load (and start) only near the screen
  const io =
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          (entries) => {
            for (const en of entries) {
              const h = en.target;
              if (en.isIntersecting && h.__stxShow) h.__stxShow();
              else if (!en.isIntersecting && h.__stxHide) h.__stxHide();
            }
          },
          { rootMargin: '400px 0px' }
        )
      : null;

  /** Draw the post's GIF or sticker inside its <stx-gif> element. */
  function hydrate(host) {
    if (host.shadowRoot || host.__stxDone) return;
    host.__stxDone = true;
    const kind = host.getAttribute('data-kind');
    let shadow;
    try {
      shadow = host.attachShadow({ mode: 'open' });
    } catch (e) {
      return;
    }
    if (!postSheet) postSheet = sheet(POST_CSS) || 'none';
    addStyle(shadow, POST_CSS, postSheet === 'none' ? null : postSheet);
    if (kind === 'sticker') buildSticker(host, shadow);
    else buildGif(host, shadow);
    if (io) io.observe(host);
    else if (host.__stxShow) host.__stxShow();
  }

  function buildSticker(host, shadow) {
    const cp = host.getAttribute('data-cp');
    const name = host.getAttribute('data-label') || stickerName(cp) || 'סטיקר';
    const compact = !!host.closest('.chat-message-area');
    // (nothing is set on the host itself: its HTML must stay what threads.js wrote)
    const b = el('button', 'stk');
    b.style.setProperty('--size', host.hasAttribute('data-inline') ? '64px' : compact || isNarrow() ? '104px' : '124px');
    b.setAttribute('aria-label', 'סטיקר: ' + name);
    b.title = name;
    const still = el('img', 'still');
    still.alt = '';
    still.draggable = false;
    still.referrerPolicy = 'no-referrer';
    const move = el('img', 'move');
    move.alt = '';
    move.draggable = false;
    move.referrerPolicy = 'no-referrer';
    b.append(still, move);
    const err = el('a', 'err');
    err.href = F.stickerUrl(cp);
    err.target = '_blank';
    err.rel = 'noopener noreferrer';
    err.innerHTML = 'סטיקר: <b></b>';
    err.querySelector('b').textContent = name;
    shadow.append(b, err);
    still.addEventListener('error', () => b.classList.add('failed')); // not a sticker Google has
    let wantPlay = false;
    const play = (on) => {
      wantPlay = on;
      if (on && !move.src) move.src = F.stickerMoving(cp);
      if (on && !move.complete) {
        move.onload = () => b.classList.toggle('playing', wantPlay);
        return;
      }
      b.classList.toggle('playing', on);
    };
    host.__stxShow = () => {
      if (!still.src) still.src = F.stickerStill(cp);
      if (autoplay()) play(true);
    };
    host.__stxHide = () => {
      if (b.classList.contains('playing') && autoplay()) b.classList.remove('playing'); // stop work off screen
    };
    host.__stxSettings = () => play(autoplay());
    b.addEventListener('mouseenter', () => !autoplay() && play(true));
    b.addEventListener('mouseleave', () => !autoplay() && play(false));
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      play(!b.classList.contains('playing'));
    });
  }

  function buildGif(host, shadow) {
    const g = gifFromHost(host);
    const label = F.gifTitle(Object.assign({ label: host.getAttribute('data-label') }, g));
    const page = F.gifLink(g);
    const site = F.gifHost(g);
    const compact = !!host.closest('.chat-message-area');
    const maxW = compact ? 240 : isNarrow() ? Math.min(300, window.innerWidth - 60) : 320;
    const box = el('div', 'gif loading');
    box.style.setProperty('--max', maxW + 'px');
    const frame = el('button', 'frame');
    frame.setAttribute('aria-label', 'גיף: ' + label + '. לחצו להגדלה');
    frame.style.setProperty('--w', maxW + 'px');
    const img = el('img');
    img.alt = 'גיף: ' + label;
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    const canvas = el('canvas');
    frame.append(img, canvas);
    frame.insertAdjacentHTML('beforeend', '<span class="badge">GIF</span><span class="play">' + svg(P_PLAY) + '</span>');
    const cap = el('a', 'cap');
    cap.href = page;
    cap.target = '_blank';
    cap.rel = 'noopener noreferrer';
    cap.title = g.file ? 'פתיחה ב-Wikimedia Commons: המקור, היוצר והרישיון' : 'פתיחה ב-' + site;
    const ct = el('span');
    ct.textContent = label;
    cap.appendChild(ct);
    cap.insertAdjacentHTML('beforeend', svg(P_OPEN));
    const err = el('a', 'err');
    err.href = page;
    err.target = '_blank';
    err.rel = 'noopener noreferrer';
    err.innerHTML = 'לא ניתן להציג את הגיף כאן. <b></b>';
    err.querySelector('b').textContent = 'פתיחה ב-' + site;
    box.append(frame, cap, err);
    shadow.appendChild(box);

    let still = false; // the first frame is drawn on the canvas
    const drawStill = () => {
      if (still || !img.naturalWidth) return;
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      try {
        canvas.getContext('2d').drawImage(img, 0, 0);
        still = true;
      } catch (e) {
        /* leave it moving */
      }
    };
    const setPlaying = (on) => {
      if (!on) drawStill();
      box.classList.toggle('paused', !on && still);
    };
    img.addEventListener('load', () => {
      box.classList.remove('loading');
      if (img.naturalWidth && img.naturalHeight) frame.style.setProperty('--ratio', img.naturalWidth + ' / ' + img.naturalHeight);
      const w = Math.min(maxW, Math.max(140, img.naturalWidth || maxW));
      frame.style.setProperty('--w', w + 'px');
      if (!autoplay()) setPlaying(false);
    });
    img.addEventListener('error', () => {
      box.classList.remove('loading');
      box.classList.add('failed');
    });
    host.__stxShow = () => {
      if (!img.src) img.src = F.gifSrc(g, Math.min(480, maxW * Math.min(2, window.devicePixelRatio || 1)));
    };
    host.__stxSettings = () => img.complete && setPlaying(autoplay());
    frame.addEventListener('mouseenter', () => !autoplay() && setPlaying(true));
    frame.addEventListener('mouseleave', () => !autoplay() && setPlaying(false));
    frame.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (box.classList.contains('paused')) return setPlaying(true); // first tap on a phone: play
      const M = globalThis.StipsMedia;
      if (M && M.openLightbox && img.complete && img.naturalWidth) {
        M.openLightbox(F.gifSrc(g, 960), { open: page, host: site });
      } else {
        window.open(page, '_blank', 'noopener');
      }
    });
    cap.addEventListener('click', (e) => e.stopPropagation());
  }

  /** The GIF an <stx-gif> element stands for. */
  function gifFromHost(host) {
    const file = host.getAttribute('data-file');
    if (file) return { file };
    return F.parseGifUrl(host.getAttribute('data-src')) || {};
  }

  // ------------------------------------------------------- the post text ---

  const MARK_RX = /notoemoji|wikimedia\.org|giphy\.com|tenor\.com|i\.imgur\.com|klipy\.com|emojikitchen|gstatic\.com\/allo/;

  const shown = (kind) => (kind === 'sticker' ? settings.stickers : settings.gifs);

  /**
   * GIFs and stickers in root become <stx-gif> elements. The label and link
   * stay inside them as they were (hidden), so copying and reply previews keep
   * the text. Returns whether anything changed.
   */
  function convert(root) {
    if (!root) return false;
    const txt = root.textContent || '';
    if (!MARK_RX.test(txt)) return false;
    const nodes = Array.from(root.childNodes);
    const starts = [];
    let str = '';
    for (const n of nodes) {
      starts.push(str.length);
      if (n.nodeType === 3) str += n.nodeValue;
      else if (n.nodeName === 'BR') str += '\n';
      else if (n.nodeName === 'A') str += n.textContent; // a link the site (or Stips++) made
      else str += '￼';
    }
    const found = F.find(str)
      .filter((f) => shown(f.kind))
      .slice(0, MAX_PER_POST);
    if (!found.length) {
      let any = false;
      for (const n of nodes) {
        if (n.nodeType === 1 && !/^(STX-GIF|A|TEXTAREA|SCRIPT|STYLE|BUTTON)$/.test(n.nodeName) && !n.shadowRoot) any = convert(n) || any;
      }
      return any;
    }
    const doc = root.ownerDocument || document;
    // a position in the text -> a place in the DOM (an element counts as one piece)
    const at = (i, end) => {
      if (i >= str.length) return [root, nodes.length];
      let k = 0;
      while (k + 1 < nodes.length && starts[k + 1] <= i) k++;
      const n = nodes[k];
      if (n.nodeType === 3) return [n, i - starts[k]];
      if (i === starts[k]) return [root, k];
      return [root, end ? k + 1 : k];
    };
    for (let j = found.length - 1; j >= 0; j--) {
      const f = found[j];
      const r = doc.createRange();
      const [sn, so] = at(f.start, false);
      const [en, eo] = at(f.end, true);
      r.setStart(sn, so);
      r.setEnd(en, eo);
      const host = doc.createElement('stx-gif');
      host.setAttribute('data-kind', f.kind);
      if (f.kind === 'sticker') host.setAttribute('data-cp', f.cp);
      else if (f.file) host.setAttribute('data-file', f.file);
      else host.setAttribute('data-src', f.src);
      if (f.label) host.setAttribute('data-label', f.label);
      host.setAttribute('role', 'img');
      host.setAttribute('aria-label', (f.kind === 'sticker' ? 'סטיקר: ' : 'גיף: ') + (f.label || (f.kind === 'sticker' ? stickerName(f.cp) : F.gifTitle(f))));
      host.appendChild(r.extractContents());
      r.insertNode(host);
    }
    // cutting the text up leaves empty pieces and lone line breaks around the pictures
    for (const n of Array.from(root.childNodes)) if (n.nodeType === 3 && !n.nodeValue) n.remove();
    const hosts = Array.from(root.querySelectorAll('stx-gif'));
    // A sticker sharing its line with words (or with another sticker) sits in the line, like a big emoji;
    // on a line of its own it stands alone. Decided before any line break is taken away.
    const lineEdge = (n, back) => {
      for (; n; n = back ? n.previousSibling : n.nextSibling) {
        if (n.nodeName === 'BR') return true;
        if (n.nodeType === 3) {
          if (/\n[ \t]*$/.test(n.nodeValue) && back) return true;
          if (/^[ \t]*\n/.test(n.nodeValue) && !back) return true;
          if (n.nodeValue.trim()) return false;
          continue;
        }
        return n.nodeName === 'STX-GIF' && n.getAttribute('data-kind') === 'gif'; // a GIF is a block of its own
      }
      return true; // start or end of the post
    };
    const inline = hosts.map((h) => h.getAttribute('data-kind') === 'sticker' && !(lineEdge(h.previousSibling, true) && lineEdge(h.nextSibling, false)));
    hosts.forEach((h, i) => {
      const prev = h.previousSibling;
      if (prev && prev.nodeType === 3 && /\n[ \t]*$/.test(prev.nodeValue)) prev.nodeValue = prev.nodeValue.replace(/[ \t]*\n[ \t]*$/, '');
      else if (prev && prev.nodeName === 'BR') prev.remove();
      const next = h.nextSibling;
      if (next && next.nodeType === 3 && /^[ \t]*\n/.test(next.nodeValue)) next.nodeValue = next.nodeValue.replace(/^[ \t]*\n/, '');
      else if (next && next.nodeName === 'BR') next.remove();
      if (inline[i]) h.setAttribute('data-inline', '');
    });
    for (const n of Array.from(root.childNodes)) if (n.nodeType === 3 && !n.nodeValue) n.remove();
    return true;
  }

  /** Back to the text as it was (a kind was turned off). */
  function unconvert(root) {
    let any = false;
    root.querySelectorAll('stx-gif').forEach((h) => {
      if (shown(h.getAttribute('data-kind'))) return;
      const kids = Array.from(h.childNodes);
      const before = h.previousSibling;
      if (before && before.nodeType === 3 && before.nodeValue && !/\n$/.test(before.nodeValue)) h.before(document.createTextNode('\n'));
      h.replaceWith(...kids);
      any = true;
    });
    if (any) root.normalize();
    return any;
  }

  function convertHtml(html) {
    if (!html || !MARK_RX.test(html)) return html;
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    return convert(tpl.content) ? tpl.innerHTML : html;
  }

  // Answers are drawn by threads.js from the site's original text: be part of that.
  if (T && T.plugins) {
    T.plugins.push({
      decorateHtml: (node, html) => convertHtml(html),
      version: () => settingsVersion,
    });
  }

  settingListeners.add(() => {
    document.querySelectorAll('stx-gif').forEach((h) => h.__stxSettings && h.__stxSettings());
  });

  // ============================================================ composers ===

  /** The private-message bar. */
  function chatComposer(bar) {
    return {
      kind: 'chat',
      field() {
        return (
          bar.querySelector('textarea.message-input:not(.hide)') ||
          bar.querySelector('textarea.message-input')
        );
      },
      value() {
        const f = this.field();
        return f ? f.value : '';
      },
      set(v) {
        const f = this.field();
        if (!f) return false;
        setValue(f, v, false);
        return true;
      },
      focus() {
        const f = this.field();
        if (f && !isTouch()) f.focus();
      },
    };
  }

  /** The answer box, or the question's details box. */
  function textComposer(ta, kind) {
    return {
      kind,
      field: () => ta,
      value: () => ta.value,
      set(v) {
        setValue(ta, v, true);
        return true;
      },
      focus() {
        if (isTouch()) return;
        ta.focus();
        const end = ta.value.length;
        try {
          ta.setSelectionRange(end, end);
        } catch (e) {
          /* ignore */
        }
      },
    };
  }

  function insertItem(c, it) {
    const block =
      it.k === 's'
        ? F.buildSticker(it.cp, stickerName(it.cp))
        : it.url
          ? F.buildGif({ url: it.url, title: it.title })
          : F.buildGif({ file: it.file, title: it.title, creator: it.creator, license: it.license });
    const rb = c.field() && c.field().__stxRb;
    if (!block || !((rb && rb.insertAtCaret(block)) || c.set(F.append(c.value(), block)))) {
      toast('לא הצלחנו להוסיף. נסו שוב.');
      return false;
    }
    addRecent(it);
    c.focus();
    if (c.refresh) c.refresh();
    return true;
  }

  const TRIGGER_LABEL = 'גיפים וסטיקרים';

  function mountChat(bar) {
    if (bar.__stxGf && bar.__stxGf.btn.isConnected) return;
    const c = chatComposer(bar);
    const btn = el('button', 'stx-gf-btn stx-gf-btn-chat', svg(P_STICKER));
    btn.type = 'button';
    btn.title = TRIGGER_LABEL;
    btn.setAttribute('aria-label', TRIGGER_LABEL);
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.addEventListener('mousedown', (e) => e.preventDefault()); // keep the keyboard open
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePicker(c, btn);
    });
    bar.classList.add('stx-gf-chatbar');
    bar.appendChild(btn);
    bar.__stxGf = { btn, c };
    c.btn = btn;
    c.refresh = () => {
      const f = c.field();
      if (f) richSync(f, null);
    };
    bar.addEventListener('input', (e) => {
      if (e.target && e.target.tagName === 'TEXTAREA') c.refresh();
    });
  }

  function mountText(ta, kind) {
    const prev = ta.__stxGf;
    if (prev && prev.row.isConnected && ta.nextElementSibling === prev.row) return;
    // another row of ours (dictation, earlier versions) may sit right after the box
    if (prev) prev.row.remove();
    const c = prev ? prev.c : textComposer(ta, kind);
    const row = el('div', 'stx-gf-row stx-gf-row-' + kind);
    const btn = el('button', 'stx-gf-chip', svg(P_STICKER) + '<span>גיף או סטיקר</span>');
    btn.type = 'button';
    btn.title = TRIGGER_LABEL;
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePicker(c, btn);
    });
    const strip = el('div', 'stx-gf-strip');
    row.append(btn, strip);
    ta.after(row);
    row.__stxTa = ta;
    c.refresh = () => {
      renderStrip(c, strip);
      richSync(ta, row);
    };
    if (!prev) ta.addEventListener('input', () => c.refresh());
    ta.__stxGf = { row, btn, c };
    c.btn = btn;
    c.refresh();
  }

  /**
   * GIFs and stickers as pictures in the box (rich-box.js), while it has any.
   * Also takes a box that already has some (a draft, editing a post).
   */
  const RB = globalThis.StipsRichBox;
  const richOn = () => !globalThis.StipsSettings || globalThis.StipsSettings.on('richBox');
  function richSync(ta, row) {
    if (!RB || !ta) return;
    if (!richOn() && !ta.__stxRb) return;
    const rb = RB.attach(ta, {
      set: (f, v) => setValue(f, v, ta.__stxGf ? true : false),
      moving: () => autoplay(),
      onChange: () => {
        if (ta.__stxGf && ta.__stxGf.c && ta.__stxGf.row) renderStrip(ta.__stxGf.c, ta.__stxGf.row.querySelector('.stx-gf-strip'));
      },
    });
    if (!richOn()) {
      rb.release();
      return;
    }
    rb.sync(false);
    if (row) row.classList.toggle('stx-rb-on', rb.active());
  }

  /** Small previews of the GIFs and stickers already in the box, with a way to take one out. */
  function renderStrip(c, strip) {
    const v = c.value();
    const found = F.find(v);
    const idOf = (f) => (f.kind === 'sticker' ? 's:' + f.cp : F.gifKey(f));
    const sig = found.map(idOf).join('|');
    if (strip.dataset.sig === sig) return;
    strip.dataset.sig = sig;
    strip.textContent = '';
    for (const f of found.slice(0, MAX_PER_POST)) {
      const item = el('span', 'stx-gf-att stx-gf-att-' + f.kind);
      const img = el('img');
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.src = f.kind === 'sticker' ? F.stickerStill(f.cp) : F.gifSrc(f, 120);
      img.addEventListener('error', () => img.remove());
      const x = el('button', 'stx-gf-att-x', svg(P_CLOSE));
      x.type = 'button';
      const name = f.kind === 'sticker' ? 'הסטיקר' : 'הגיף';
      x.title = 'הסרת ' + name;
      x.setAttribute('aria-label', 'הסרת ' + name);
      x.addEventListener('mousedown', (e) => e.preventDefault());
      x.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const now = c.value();
        const again = F.find(now).find((g) => idOf(g) === idOf(f));
        if (!again) return;
        const before = now.slice(0, again.start).replace(/[ \t]*\n?$/, '');
        const after = now.slice(again.end).replace(/^[ \t]*\n?/, '');
        c.set(before && after ? before + '\n' + after : before + after);
        c.refresh();
      });
      item.append(img, x);
      strip.appendChild(item);
    }
  }

  // =============================================================== picker ===

  const PICKER_CSS = `
[hidden] { display: none !important; }
:host { all: initial; position: fixed; z-index: 1001; direction: rtl; font: 14px/1.35 Arial, "Segoe UI", sans-serif;
  --p-surface: var(--st-surface, #fff); --p-text: var(--st-text, #3d3d3d); --p-dim: var(--st-text-dim, #8a8a8a);
  --p-faint: var(--st-text-faint, #b5b5b5); --p-border: var(--st-border, rgba(0,0,0,.1)); --p-accent: var(--st-accent, #09c286);
  --p-hover: var(--st-hover, rgba(0,0,0,.05)); --p-cell: var(--st-surface-2, #f3f3f3); --p-on-accent: var(--st-on-accent, #fff); }
* { box-sizing: border-box; }
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
button:focus-visible, input:focus-visible { outline: 2px solid var(--p-accent); outline-offset: 1px; }
.back { position: fixed; inset: 0; background: rgba(0,0,0,.32); opacity: 0; transition: opacity .2s; display: none; }
.sheet .back { display: block; }
.open .back { opacity: 1; }
.panel { position: fixed; width: 376px; height: 468px; display: flex; flex-direction: column; overflow: hidden;
  background: var(--p-surface); color: var(--p-text); border-radius: 2px;
  box-shadow: 0 5px 5px -3px rgba(0,0,0,.2), 0 8px 10px 1px rgba(0,0,0,.14), 0 3px 14px 2px rgba(0,0,0,.12);
  opacity: 0; transform: translateY(6px) scale(.98); transition: opacity .16s, transform .16s; }
.open .panel { opacity: 1; transform: none; }
.sheet .panel { left: 0 !important; right: 0 !important; bottom: 0 !important; top: auto !important; width: 100%; height: min(74vh, 560px);
  border-radius: 0; transform: translateY(30px); }
.sheet.open .panel { transform: none; }
.grab { display: none; width: 38px; height: 4px; border-radius: 2px; background: var(--p-faint); margin: 8px auto 0; opacity: .7; }
.sheet .grab { display: block; }
.head { display: flex; align-items: center; gap: 4px; padding: 0 4px 0 8px; margin-bottom: 8px; border-bottom: 1px solid var(--p-border); }
.tabs { display: flex; flex: 1; align-self: stretch; }
.tab { position: relative; flex: 1; height: 48px; font-weight: 500; font-size: 14px; color: var(--p-dim); transition: background .15s, color .15s; }
.tab::after { content: ""; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; background: var(--p-accent); transform: scaleX(0); transition: transform .2s; }
.tab:hover { background: var(--p-hover); }
.tab[aria-selected="true"] { color: var(--p-accent); }
.tab[aria-selected="true"]::after { transform: none; }
.tab[hidden] { display: none; }
.icon { width: 34px; height: 34px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; color: var(--p-dim); flex: none; }
.icon:hover, .icon[aria-pressed="true"] { background: var(--p-hover); color: var(--p-text); }
.icon svg { width: 20px; height: 20px; }
.search { position: relative; margin: 0 10px 8px; }
.search svg { position: absolute; top: 9px; right: 10px; width: 19px; height: 19px; color: var(--p-faint); pointer-events: none; }
.search input { width: 100%; height: 38px; padding: 0 36px 0 34px; border-radius: 2px; border: 1px solid var(--p-border);
  background: var(--p-cell); color: var(--p-text); font: 14px Arial, sans-serif; outline: none; }
.search input:focus { border-color: var(--p-accent); background: var(--p-surface); }
.search input::placeholder { color: var(--p-faint); }
.search .clear { position: absolute; top: 4px; left: 4px; width: 30px; height: 30px; display: none; }
.search .clear svg { position: static; width: 16px; height: 16px; color: var(--p-dim); }
.search.has .clear { display: inline-flex; }
.chips { display: flex; gap: 6px; padding: 0 10px 8px; overflow-x: auto; scrollbar-width: none; flex: none; }
.chips::-webkit-scrollbar { display: none; }
.chip { flex: none; height: 28px; padding: 0 12px; border-radius: 14px; border: 0; background: var(--p-cell); font-size: 13px; color: var(--p-text); white-space: nowrap; }
.chip:hover { background: var(--p-hover); }
.chip[aria-pressed="true"] { background: var(--p-accent); border-color: var(--p-accent); color: var(--p-on-accent); }
.cats { display: flex; gap: 2px; padding: 0 8px 6px; overflow-x: auto; scrollbar-width: none; flex: none; }
.cats::-webkit-scrollbar { display: none; }
.cat { flex: none; width: 34px; height: 30px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; color: var(--p-dim); }
.cat img { width: 22px; height: 22px; }
.cat svg { width: 19px; height: 19px; }
.cat:hover { background: var(--p-hover); }
.cat[aria-current="true"] { background: var(--p-cell); box-shadow: inset 0 -2px 0 var(--p-accent); }
.body { flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 0 8px 10px; scrollbar-width: thin; }
.sec { margin: 6px 4px 6px; font: bold 12px Arial, sans-serif; color: var(--p-dim); display: flex; align-items: center; gap: 6px; }
.sec:first-child { margin-top: 2px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(52px, 1fr)); gap: 2px; }
.st { position: relative; aspect-ratio: 1; border-radius: 10px; display: flex; align-items: center; justify-content: center; }
.st:hover, .st:focus-visible { background: var(--p-hover); }
.st img { width: 78%; height: 78%; object-fit: contain; pointer-events: none; transition: transform .15s; }
.st:hover img { transform: scale(1.12); }
.gifs { display: flex; gap: 6px; align-items: flex-start; margin-bottom: 4px; }
.gifs .col { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.gf { position: relative; display: block; width: 100%; border-radius: 4px; overflow: hidden; background: var(--p-cell); }
.gf.free { min-height: 60px; }
.gf img { display: block; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity .25s; }
.gf.free img { height: auto; min-height: 60px; }
.gf.ready img { opacity: 1; }
.gf img:not([src]) { visibility: hidden; }
.gf .still { display: none; position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
.gf.paused .still { display: block; }
.gf:hover img { filter: brightness(1.05); }
.gf::after { content: ""; position: absolute; inset: 0; border-radius: 4px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.06); pointer-events: none; }
.gf:focus-visible::after, .gf.match::after { box-shadow: inset 0 0 0 3px var(--p-accent); }
.gf .tag { position: absolute; right: 6px; bottom: 6px; padding: 3px 8px; border-radius: 10px; background: var(--p-accent); color: var(--p-on-accent);
  font: bold 11.5px/1.3 Arial, sans-serif; box-shadow: 0 1px 3px rgba(0,0,0,.25); pointer-events: none; }
.zoom { position: absolute; bottom: 4px; left: 4px; width: 28px; height: 28px; border-radius: 50%; display: none; align-items: center; justify-content: center;
  background: rgba(0,0,0,.45); color: #fff; }
.zoom svg { width: 18px; height: 18px; }
.zoom:hover { background: rgba(0,0,0,.62); }
.fav { position: absolute; top: 4px; left: 4px; width: 28px; height: 28px; border-radius: 50%; display: none; align-items: center; justify-content: center;
  background: rgba(0,0,0,.45); color: #fff; }
.fav svg { width: 17px; height: 17px; }
.fav.on { display: flex; color: #ffd24d; }
.st .fav { top: -2px; left: -2px; width: 22px; height: 22px; background: var(--p-surface); color: var(--p-dim); box-shadow: 0 1px 3px rgba(0,0,0,.25); }
.st .fav svg { width: 14px; height: 14px; }
.st .fav.on { color: #f5b400; }
@media (hover: hover) { .st:hover .fav, .gf:hover .fav, .st:focus-within .fav, .gf:focus-within .fav, .gf:hover .zoom, .gf:focus-visible .zoom { display: flex; } }
.kfoot { min-height: 8px; }
.findbar { display: flex; align-items: center; gap: 10px; margin: 2px 2px 10px; padding: 10px 8px 10px 12px; border-radius: 4px; background: var(--p-cell); }
.findbar img { flex: none; width: 52px; height: 52px; border-radius: 4px; object-fit: cover; background: var(--p-surface); }
.findbar img:not([src]), .findbar img[src=""] { display: none; }
.findbar div { flex: 1; min-width: 0; font-size: 12.5px; line-height: 1.45; color: var(--p-dim); }
.findbar b { display: block; font-size: 13.5px; color: var(--p-text); margin-bottom: 1px; }
.findbar .go { color: var(--p-accent); font-weight: bold; font-size: 12.5px; padding: 0 2px; }
.findbar .go:hover { text-decoration: underline; }
.pv { position: absolute; inset: 0; z-index: 5; display: flex; flex-direction: column; background: var(--p-surface); opacity: 0; transition: opacity .15s; }
.pv.on { opacity: 1; }
.sheet .pv { top: 14px; }
.pv-top { display: flex; align-items: center; gap: 6px; height: 52px; padding: 0 6px; border-bottom: 1px solid var(--p-border); flex: none; }
.pv-title { flex: 1; min-width: 0; font-weight: bold; font-size: 14.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; unicode-bidi: plaintext; text-align: right; }
.pv-star.on { color: #f5b400; }
.pv-media { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; padding: 14px; }
.pv-media img { max-width: 100%; max-height: 100%; border-radius: 4px; object-fit: contain; background: var(--p-cell); }
.pv-actions { flex: none; padding: 10px 14px 14px; }
.sheet .pv-actions { padding-bottom: max(14px, env(safe-area-inset-bottom)); }
.pv-add { width: 100%; height: 42px; border-radius: 4px; background: var(--p-accent); color: var(--p-on-accent); font-weight: bold; font-size: 15px; }
.pv-add:hover { filter: brightness(1.05); }
.how { margin: 4px 2px 10px; padding: 12px 14px; border-radius: 2px; background: var(--p-cell); line-height: 1.55; font-size: 13.5px; }
.how > b { display: block; font-size: 14.5px; margin-bottom: 4px; color: var(--p-text); }
.how p { margin: 0; color: var(--p-text); }
.how p.also { margin-top: 6px; color: var(--p-dim); font-size: 12.5px; }
.keys { display: inline-flex; align-items: center; gap: 3px; direction: ltr; vertical-align: 1px; }
.keys i { font-style: normal; color: var(--p-dim); font-size: 12px; }
kbd { display: inline-block; min-width: 22px; padding: 1px 6px; border-radius: 6px; border: 1px solid var(--p-border); border-bottom-width: 2px;
  background: var(--p-surface); font: bold 12px Arial, sans-serif; text-align: center; color: var(--p-text); }
.find { margin: 4px 2px 10px; padding: 12px 14px; border-radius: 2px; background: var(--p-cell); font-size: 13.5px; line-height: 1.5; }
.find p { margin: 0 0 10px; }
.sites { display: flex; gap: 8px; flex-wrap: wrap; }
.site { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 16px; border-radius: 2px; background: var(--p-accent);
  color: var(--p-on-accent); font-weight: bold; font-size: 13px; text-decoration: none; }
.site svg { width: 15px; height: 15px; }
.site:hover { filter: brightness(1.06); }
.msg { padding: 26px 20px; text-align: center; color: var(--p-dim); font-size: 13.5px; line-height: 1.5; }
.msg b { display: block; color: var(--p-text); font-size: 14.5px; margin-bottom: 4px; }
.msg button { margin-top: 10px; height: 36px; padding: 0 16px; border-radius: 2px; color: var(--p-accent); font-weight: 500; font-size: 14px; }
.msg button:hover { background: var(--p-hover); }
.more { display: block; margin: 4px auto 0; height: 36px; padding: 0 16px; border-radius: 2px; font-weight: 500; font-size: 14px; color: var(--p-accent); }
.more:hover { background: var(--p-hover); }
.spin { width: 26px; height: 26px; margin: 26px auto; border-radius: 50%; border: 3px solid var(--p-cell); border-top-color: var(--p-accent); animation: r .8s linear infinite; }
@keyframes r { to { transform: rotate(360deg); } }
.foot { flex: none; padding: 7px 12px 8px; border-top: 1px solid var(--p-border); font-size: 11px; line-height: 1.45; color: var(--p-faint); }
.foot a { color: inherit; }
.sheet .foot { padding-bottom: max(8px, env(safe-area-inset-bottom)); }
.prefs { display: none; flex: 1; overflow-y: auto; padding: 4px 14px 12px; }
.show-prefs .prefs { display: block; }
.show-prefs .search, .show-prefs .chips, .show-prefs .cats, .show-prefs .body, .show-prefs .tabs { display: none; }
.prefs-title { flex: 1; font-weight: bold; font-size: 15px; display: none; }
.show-prefs .prefs-title { display: block; }
.row { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 2px; border-bottom: 1px solid var(--p-border); text-align: right; }
.row:last-child { border-bottom: 0; }
.row .t { flex: 1; }
.row .t b { display: block; font-size: 14px; }
.row .t span { display: block; margin-top: 2px; font-size: 12px; color: var(--p-dim); }
.sw { position: relative; flex: none; width: 36px; height: 20px; border-radius: 10px; background: var(--p-faint); transition: background .15s; }
.sw::after { content: ""; position: absolute; top: 2px; right: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,.3); transition: right .15s; }
.row[aria-checked="true"] .sw { background: var(--p-accent); }
.row[aria-checked="true"] .sw::after { right: 18px; }
@media (prefers-reduced-motion: reduce) { .panel, .back, .st img, .tab, .sw, .sw::after, .gf img, .pv { transition: none; } .spin { animation-duration: 2s; } }
`;

  let picker = null; // { host, shadow, c, anchor, tab, ... }

  function togglePicker(c, anchor) {
    if (picker && picker.anchor === anchor) return closePicker();
    openPicker(c, anchor);
  }

  function closePicker(refocus) {
    const p = picker;
    if (!p) return;
    picker = null;
    if (p.find && p.find.revoke) p.find.revoke();
    p.root.classList.remove('open');
    document.removeEventListener('pointerdown', p.outside, true);
    document.removeEventListener('keydown', p.keys, true);
    window.removeEventListener('resize', p.place);
    window.removeEventListener('scroll', p.place, true);
    setTimeout(() => p.host.remove(), 180);
    if (p.anchor) p.anchor.setAttribute('aria-expanded', 'false');
    if (refocus && p.anchor && p.anchor.isConnected) p.anchor.focus();
  }

  function openPicker(c, anchor, tab, opts) {
    opts = opts || {};
    closePicker();
    if (!settings.gifs && !settings.stickers) {
      toast('גיפים וסטיקרים כבויים בהגדרות');
      return;
    }
    const host = document.createElement('stx-gif-picker');
    const shadow = host.attachShadow({ mode: 'open' });
    addStyle(shadow, PICKER_CSS, null);
    const rootEl = el('div', 'wrap');
    rootEl.innerHTML = `
<div class="back"></div>
<div class="panel" role="dialog" aria-modal="false" aria-label="${TRIGGER_LABEL}">
  <div class="grab"></div>
  <div class="head">
    <div class="tabs" role="tablist">
      <button class="tab" role="tab" data-tab="stickers">סטיקרים</button>
      <button class="tab" role="tab" data-tab="gifs">גיפים</button>
    </div>
    <span class="prefs-title">הגדרות גיפים וסטיקרים</span>
    <button class="icon prefs-btn" title="הגדרות" aria-label="הגדרות" aria-pressed="false">${svg(P_GEAR)}</button>
    <button class="icon close" title="סגירה" aria-label="סגירה">${svg(P_CLOSE)}</button>
  </div>
  <div class="search">${svg(P_SEARCH)}<input type="search" enterkeyhint="search" autocomplete="off" spellcheck="false"><button class="icon clear" title="ניקוי" aria-label="ניקוי החיפוש">${svg(P_CLOSE)}</button></div>
  <div class="chips" role="toolbar" aria-label="חיפושים מוכנים"></div>
  <div class="cats" role="toolbar" aria-label="קטגוריות"></div>
  <div class="body" tabindex="-1"></div>
  <div class="prefs"></div>
  <div class="foot"></div>
</div>`;
    shadow.appendChild(rootEl);
    document.body.appendChild(host);

    const q = (s) => shadow.querySelector(s);
    const p = {
      host, shadow, c, anchor, root: rootEl,
      panel: q('.panel'), body: q('.body'), input: q('.search input'), search: q('.search'),
      chips: q('.chips'), cats: q('.cats'), foot: q('.foot'), prefs: q('.prefs'),
      tab: tab || (settings.stickers ? readJson('stipsPlusGifTab', 'stickers') : 'gifs'),
      query: opts.query || '',
      find: opts.find || null,
      gen: 0,
    };
    p.input.value = p.query;
    if (p.tab === 'stickers' && !settings.stickers) p.tab = 'gifs';
    if (p.tab === 'gifs' && !settings.gifs) p.tab = 'stickers';
    picker = p;
    anchor.setAttribute('aria-expanded', 'true');

    shadow.querySelectorAll('.tab').forEach((t) => {
      t.hidden = !(t.dataset.tab === 'stickers' ? settings.stickers : settings.gifs);
      t.addEventListener('click', () => {
        p.tab = t.dataset.tab;
        writeJson('stipsPlusGifTab', p.tab);
        p.input.value = '';
        p.query = '';
        render(p);
      });
    });
    q('.close').addEventListener('click', () => closePicker(true));
    q('.back').addEventListener('click', () => closePicker());
    const prefsBtn = q('.prefs-btn');
    prefsBtn.addEventListener('click', () => {
      const on = !rootEl.classList.contains('show-prefs');
      rootEl.classList.toggle('show-prefs', on);
      prefsBtn.setAttribute('aria-pressed', String(on));
      prefsBtn.innerHTML = on ? svg(P_BACK) : svg(P_GEAR);
      prefsBtn.title = on ? 'חזרה' : 'הגדרות';
      prefsBtn.setAttribute('aria-label', prefsBtn.title);
      if (on) renderPrefs(p);
    });

    let typing = 0;
    p.input.addEventListener('input', () => {
      p.search.classList.toggle('has', !!p.input.value);
      clearTimeout(typing);
      typing = setTimeout(
        () => {
          p.query = p.input.value.trim();
          render(p, true);
        },
        p.tab === 'gifs' ? 650 : 80
      );
    });
    p.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(typing);
        p.query = p.input.value.trim();
        render(p, true);
      } else if (e.key === 'ArrowDown') {
        const first = p.body.querySelector('.st, .gf');
        if (first) {
          e.preventDefault();
          first.focus();
        }
      }
    });
    // a GIF or a GIF link pasted or dropped into the search goes straight in
    // (Win+. there works like in the box itself)
    const fromSearch = (e) => {
      if (settings.gifs) takeTransfer(e, p.c, true);
    };
    p.input.addEventListener('paste', fromSearch);
    p.input.addEventListener('drop', fromSearch);
    q('.search .clear').addEventListener('click', () => {
      p.input.value = '';
      p.query = '';
      p.search.classList.remove('has');
      render(p, true);
      p.input.focus();
    });

    // picking (and starring) by click; star with a long press on phones
    let pressTimer = 0;
    let pressed = null;
    p.body.addEventListener('click', (e) => {
      const star = e.target.closest('.fav');
      const cell = e.target.closest('.st, .gf');
      if (!cell) return;
      e.preventDefault();
      if (pressed === cell) {
        pressed = null;
        return; // the long press already starred it
      }
      if (star) return starCell(p, cell);
      if (e.target.closest('.zoom')) return openPreview(p, cell);
      pick(p, cell.__item);
    });
    p.body.addEventListener('pointerdown', (e) => {
      const cell = e.target.closest('.st, .gf');
      pressed = null;
      if (!cell || e.pointerType !== 'touch') return;
      pressTimer = setTimeout(() => {
        pressed = cell;
        if (cell.classList.contains('gf')) openPreview(p, cell);
        else starCell(p, cell);
        if (navigator.vibrate) navigator.vibrate(12);
      }, 480);
    });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) p.body.addEventListener(t, () => clearTimeout(pressTimer));
    p.body.addEventListener('contextmenu', (e) => {
      if (e.target.closest('.st, .gf') && isTouch()) e.preventDefault();
    });
    p.body.addEventListener('keydown', (e) => gridKeys(p, e));
    // stickers move while you point at them
    p.body.addEventListener('pointerover', (e) => {
      const cell = e.target.closest('.st');
      if (!cell || e.pointerType === 'touch') return;
      const img = cell.querySelector('img');
      if (img && !cell.__moving) {
        cell.__moving = true;
        img.src = F.stickerMoving(cell.__item.cp);
      }
    });
    p.body.addEventListener('pointerout', (e) => {
      const cell = e.target.closest('.st');
      if (!cell || cell.contains(e.relatedTarget)) return;
      const img = cell.querySelector('img');
      if (img && cell.__moving) {
        cell.__moving = false;
        img.src = F.stickerStill(cell.__item.cp);
      }
    });
    p.body.addEventListener('scroll', () => {
      if (p.tab === 'stickers' && !p.query) syncCat(p);
      if (p.tab === 'gifs' && p.loadMore && p.body.scrollTop + p.body.clientHeight > p.body.scrollHeight - 500) p.loadMore();
    });

    p.outside = (e) => {
      const path = e.composedPath ? e.composedPath() : [];
      if (path.includes(host) || path.includes(anchor)) return;
      closePicker();
    };
    p.keys = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (closePreview(p, p.body.querySelector('.gf:focus') || null)) return;
        if (rootEl.classList.contains('show-prefs')) prefsBtn.click();
        else closePicker(true);
      }
    };
    p.place = () => placePicker(p);
    document.addEventListener('pointerdown', p.outside, true);
    document.addEventListener('keydown', p.keys, true);
    window.addEventListener('resize', p.place);
    window.addEventListener('scroll', p.place, true);

    p.foot.innerHTML =
      'סטיקרים: <a href="https://googlefonts.github.io/noto-emoji-animation/" target="_blank" rel="noopener">Noto Emoji</a> של Google (CC BY 4.0). ' +
      (searchOn()
        ? 'גיפים: <a href="https://klipy.com" target="_blank" rel="noopener"><bdi>Powered by KLIPY</bdi></a>.'
        : 'גיפים: מהאתרים שהם מגיעים מהם (GIPHY, Tenor ועוד), דרך בוחר הגיפים של המכשיר או העתקה.');

    placePicker(p);
    render(p);
    requestAnimationFrame(() => {
      rootEl.classList.add('open');
      if (!isTouch()) p.input.focus({ preventScroll: true });
    });
  }

  function placePicker(p) {
    const sheetMode = isNarrow() || window.innerHeight < 520;
    p.root.classList.toggle('sheet', sheetMode);
    if (sheetMode || !p.anchor.isConnected) return;
    const r = p.anchor.getBoundingClientRect();
    const W = 376;
    const H = Math.min(468, window.innerHeight - 24);
    p.panel.style.height = H + 'px';
    const above = r.top - H - 8 >= 8;
    const below = window.innerHeight - r.bottom - H - 8 >= 8;
    let top = above ? r.top - H - 8 : below ? r.bottom + 8 : Math.max(8, (window.innerHeight - H) / 2);
    // right edges line up (the site is right-to-left)
    let left = Math.min(window.innerWidth - W - 8, Math.max(8, r.right - W));
    p.panel.style.top = Math.round(top) + 'px';
    p.panel.style.left = Math.round(left) + 'px';
  }

  function pick(p, it) {
    if (!it) return;
    const q = p.query;
    if (insertItem(p.c, it)) {
      if (it.slug && K) K.shared(it, q);
      closePicker();
    }
  }

  function starCell(p, cell) {
    const on = toggleFav(cell.__item);
    const star = cell.querySelector('.fav');
    if (star) {
      star.classList.toggle('on', on);
      star.innerHTML = svg(on ? P_STAR : P_STAR_O);
      star.setAttribute('aria-label', on ? 'הסרה מהמועדפים' : 'הוספה למועדפים');
      star.title = star.getAttribute('aria-label');
    }
    toast(on ? 'נוסף למועדפים' : 'הוסר מהמועדפים');
  }

  function favButton(it) {
    const on = isFav(it);
    const b = el('span', 'fav' + (on ? ' on' : ''), svg(on ? P_STAR : P_STAR_O));
    b.setAttribute('role', 'button');
    b.setAttribute('aria-label', on ? 'הסרה מהמועדפים' : 'הוספה למועדפים');
    b.title = b.getAttribute('aria-label');
    return b;
  }

  function gridKeys(p, e) {
    const cell = e.target.closest && e.target.closest('.st, .gf');
    if (!cell) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      pick(p, cell.__item);
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      if (cell.classList.contains('gf')) openPreview(p, cell);
      else pick(p, cell.__item);
      return;
    }
    if (e.key.toLowerCase() === 'f' || e.key === '*') {
      e.preventDefault();
      starCell(p, cell);
      return;
    }
    if (cell.classList.contains('gf')) return gifKeys(p, e, cell);
    const cells = Array.from(p.body.querySelectorAll('.st, .gf'));
    const i = cells.indexOf(cell);
    const cols = Math.max(1, Math.round(cell.parentNode.clientWidth / cell.getBoundingClientRect().width));
    const move = { ArrowLeft: 1, ArrowRight: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (move == null) return;
    e.preventDefault();
    const next = cells[i + move];
    if (next) next.focus();
    else if (move < 0) p.input.focus();
  }

  /** Arrow keys among GIFs in columns: by where they are on screen. */
  function gifKeys(p, e, cell) {
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
    if (!dir) return;
    e.preventDefault();
    const r = cell.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let best = null;
    let bestD = Infinity;
    for (const o of p.body.querySelectorAll('.gf')) {
      if (o === cell) continue;
      const q = o.getBoundingClientRect();
      const ox = q.left + q.width / 2;
      const oy = q.top + q.height / 2;
      const ok = dir === 'up' ? oy < cy - 4 : dir === 'down' ? oy > cy + 4 : dir === 'left' ? ox < cx - 4 : ox > cx + 4;
      if (!ok) continue;
      // along the direction counts once, across it counts more
      const along = dir === 'up' || dir === 'down' ? Math.abs(oy - cy) : Math.abs(ox - cx);
      const across = dir === 'up' || dir === 'down' ? Math.abs(ox - cx) : Math.abs(oy - cy);
      const d = along + across * 3;
      if (d < bestD) {
        bestD = d;
        best = o;
      }
    }
    if (best) {
      best.focus();
      best.scrollIntoView({ block: 'nearest' });
    } else if (dir === 'up') p.input.focus();
  }

  // ------------------------------------------------------- picker content ---

  function render(p, keepScroll) {
    p.gen++;
    p.shadow.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === p.tab)));
    closePreview(p);
    // KLIPY asks that its search be called by its name
    p.input.placeholder = p.tab === 'stickers' ? 'חיפוש סטיקר' : searchOn() ? 'חיפוש ב-KLIPY' : 'חיפוש גיף, או הדבקת גיף או קישור';
    p.input.setAttribute('aria-label', p.input.placeholder);
    p.search.classList.toggle('has', !!p.input.value);
    p.body.textContent = '';
    if (!keepScroll || p.tab === 'gifs') p.body.scrollTop = 0;
    if (p.tab === 'stickers') renderStickers(p);
    else renderGifs(p);
  }

  function stickerCell(s) {
    const b = el('button', 'st');
    b.type = 'button';
    b.title = s.name;
    b.setAttribute('aria-label', 'סטיקר: ' + s.name);
    const img = el('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.draggable = false;
    img.src = F.stickerStill(s.cp);
    b.appendChild(img);
    b.__item = { k: 's', cp: s.cp };
    b.appendChild(favButton(b.__item));
    return b;
  }

  function section(p, title, icon, id) {
    const h = el('div', 'sec', (icon ? svg(icon) : '') + '<span></span>');
    h.querySelector('span').textContent = title;
    if (icon) h.querySelector('svg').style.cssText = 'width:15px;height:15px';
    if (id != null) h.dataset.cat = id;
    p.body.appendChild(h);
    const g = el('div', 'grid');
    p.body.appendChild(g);
    return g;
  }

  function renderStickers(p) {
    p.chips.hidden = true;
    p.cats.hidden = !!p.query;
    if (p.query) {
      const words = p.query.toLowerCase().split(/\s+/).filter(Boolean);
      const hits = STICKERS.filter((s) => words.every((w) => s.find.includes(w)));
      if (!hits.length) {
        p.body.innerHTML = '<div class="msg"><b>לא נמצא סטיקר</b>נסו מילה אחרת, למשל: צוחק, לב, חתול</div>';
        return;
      }
      const g = section(p, hits.length === 1 ? 'סטיקר אחד' : hits.length + ' סטיקרים');
      hits.slice(0, 300).forEach((s) => g.appendChild(stickerCell(s)));
      return;
    }
    // quick jumps
    p.cats.textContent = '';
    const favs = listOf(FAV_KEY).filter((x) => x.k === 's');
    const recent = listOf(RECENT_KEY).filter((x) => x.k === 's');
    const jumps = [];
    if (favs.length) jumps.push(['fav', 'מועדפים', P_STAR]);
    if (recent.length) jumps.push(['recent', 'אחרונים', P_CLOCK]);
    L.categories.forEach((name, i) => {
      const first = STICKERS.find((s) => s.cat === i);
      if (first) jumps.push([String(i), name, first.cp]);
    });
    for (const [id, name, pic] of jumps) {
      const b = el('button', 'cat');
      b.type = 'button';
      b.title = name;
      b.setAttribute('aria-label', name);
      b.dataset.cat = id;
      if (pic === P_STAR || pic === P_CLOCK) b.innerHTML = svg(pic);
      else {
        const img = el('img');
        img.alt = '';
        img.referrerPolicy = 'no-referrer';
        img.src = F.stickerStill(pic);
        b.appendChild(img);
      }
      b.addEventListener('click', () => {
        const h = p.body.querySelector('.sec[data-cat="' + id + '"]');
        if (h) p.body.scrollTo({ top: h.offsetTop - 4, behavior: reduceMotion && reduceMotion.matches ? 'auto' : 'smooth' });
      });
      p.cats.appendChild(b);
    }
    if (favs.length) {
      const g = section(p, 'מועדפים', null, 'fav');
      favs.forEach((x) => g.appendChild(stickerCell(STICKER_BY_CP.get(x.cp) || { cp: x.cp, name: stickerName(x.cp) || 'סטיקר' })));
    }
    if (recent.length) {
      const g = section(p, 'בשימוש לאחרונה', null, 'recent');
      recent.slice(0, 16).forEach((x) => g.appendChild(stickerCell(STICKER_BY_CP.get(x.cp) || { cp: x.cp, name: stickerName(x.cp) || 'סטיקר' })));
    }
    L.categories.forEach((name, i) => {
      const list = STICKERS.filter((s) => s.cat === i);
      if (!list.length) return;
      const g = section(p, name, null, String(i));
      list.forEach((s) => g.appendChild(stickerCell(s)));
    });
    syncCat(p);
  }

  function syncCat(p) {
    const heads = Array.from(p.body.querySelectorAll('.sec[data-cat]'));
    let cur = heads[0];
    for (const h of heads) if (h.offsetTop - p.body.scrollTop <= 30) cur = h;
    const id = cur ? cur.dataset.cat : '';
    p.cats.querySelectorAll('.cat').forEach((b) => {
      const on = b.dataset.cat === id;
      if ((b.getAttribute('aria-current') === 'true') !== on) {
        b.setAttribute('aria-current', String(on));
        if (on) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    });
  }

  function gifCell(it) {
    const g = gifOf(it) || {};
    const title = it.title || F.gifTitle(g);
    const b = el('button', 'gf');
    b.type = 'button';
    b.title = title + (it.creator ? ' · ' + it.creator : '');
    b.setAttribute('aria-label', 'גיף: ' + title);
    const img = el('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.draggable = false;
    const ratio = it.w && it.h ? it.w / it.h : 0;
    if (ratio) b.style.aspectRatio = String(Math.min(2.4, Math.max(0.42, ratio)));
    else b.classList.add('free');
    img.src = it.thumb || F.gifSrc(g, 240);
    img.addEventListener('load', () => b.classList.add('ready'), { once: true });
    img.addEventListener('error', () => b.remove());
    b.appendChild(img);
    // GIFs that don't move by themselves: the first frame, moving on hover
    if (!autoplay()) {
      const still = el('canvas', 'still');
      b.classList.add('paused');
      img.crossOrigin = /klipy\.com/.test(img.src) ? 'anonymous' : null;
      img.addEventListener(
        'load',
        () => {
          try {
            still.width = img.naturalWidth;
            still.height = img.naturalHeight;
            still.getContext('2d').drawImage(img, 0, 0);
          } catch (e) {
            b.classList.remove('paused');
          }
        },
        { once: true }
      );
      b.appendChild(still);
      b.addEventListener('pointerenter', () => b.classList.remove('paused'));
      b.addEventListener('pointerleave', () => b.classList.add('paused'));
      b.addEventListener('focus', () => b.classList.remove('paused'));
      b.addEventListener('blur', () => b.classList.add('paused'));
    }
    b.__item = it;
    b.__ratio = ratio || 1;
    b.appendChild(favButton(it));
    const zoom = el('span', 'zoom', svg(P_ZOOM));
    zoom.setAttribute('role', 'button');
    zoom.setAttribute('aria-label', 'תצוגה מקדימה');
    zoom.title = 'תצוגה מקדימה';
    b.appendChild(zoom);
    return b;
  }

  /**
   * GIFs in two columns, each new one under the shorter column (CSS columns
   * would move the ones already shown each time more are added).
   */
  function gifGrid(parent) {
    const g = el('div', 'gifs');
    const cols = [el('div', 'col'), el('div', 'col')];
    g.append(...cols);
    const h = [0, 0];
    g.add = (cell) => {
      const i = h[0] <= h[1] ? 0 : 1;
      cols[i].appendChild(cell);
      h[i] += 1 / (cell.__ratio || 1) + 0.04;
    };
    g.count = () => cols[0].childElementCount + cols[1].childElementCount;
    parent.appendChild(g);
    return g;
  }

  function secTitle(p, text) {
    const h = el('div', 'sec', '<span></span>');
    h.querySelector('span').textContent = text;
    p.body.appendChild(h);
    return h;
  }

  /** Where this page runs: the way to get a GIF differs. */
  function device() {
    const ua = navigator.userAgent || '';
    if (/StipsPlusApp/.test(ua)) return 'app';
    if (/Windows/.test(ua)) return 'windows';
    if (/Android/.test(ua)) return 'android';
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
    if (/Macintosh/.test(ua)) return 'mac';
    return 'other';
  }

  const KEYS = (...k) => '<span class="keys">' + k.map((x) => '<kbd>' + x + '</kbd>').join('<i>+</i>') + '</span>';
  // Without the search (no KLIPY key): how to bring a GIF in from elsewhere.
  const HOW = {
    windows: ['גיף מ-Windows, הכי מהיר', 'בתוך התיבה לוחצים ' + KEYS('Win', '.') + ', עוברים ללשונית <b>GIF</b>, מחפשים (גם בעברית) ובוחרים. הגיף נכנס ישר לתיבה.'],
    app: ['גיף מהמקלדת, הכי מהיר', 'בתוך התיבה לוחצים על כפתור ה-<b>GIF</b> במקלדת (ב-Gboard: ☺ ואז GIF), מחפשים ובוחרים. הגיף נכנס ישר לתיבה. אפשר גם לשתף גיף מאפליקציית GIPHY אל <b>סטיפס++</b>.'],
    android: ['גיף מ-GIPHY או Tenor', 'בגיף שבחרתם לוחצים <b>שיתוף ← העתקת קישור</b>, וחוזרים להדביק בתיבה. באפליקציית סטיפס++ אפשר ישר מכפתור ה-GIF במקלדת.'],
    ios: ['גיף מ-GIPHY או Tenor', 'בגיף שבחרתם (באפליקציה או באתר) לוחצים <b>שיתוף ← העתקת קישור</b>, וחוזרים להדביק בתיבה.'],
    mac: ['גיף מכל אתר', 'לחיצה ימנית על גיף ← <b>העתקת כתובת התמונה</b>, ואז ' + KEYS('⌘', 'V') + ' בתיבה. ב-GIPHY וב-Tenor עובד גם <b>העתקת קישור</b>.'],
    other: ['גיף מכל אתר', 'מעתיקים את הקישור של גיף (ב-GIPHY וב-Tenor: שיתוף ← העתקת קישור) ומדביקים בתיבה.'],
  };
  const SITES = [
    ['GIPHY', (q) => 'https://giphy.com/search/' + encodeURIComponent(q.replace(/\s+/g, '-'))],
    ['Tenor', (q) => 'https://tenor.com/search/' + encodeURIComponent(q.replace(/\s+/g, '-')) + '-gifs'],
  ];

  // GIF search: KLIPY (klipy.js). Its results stay in its own list, in its order.
  const K = globalThis.StipsKlipy;
  const searchOn = () => !!(K && K.on);

  function renderGifs(p) {
    p.cats.hidden = true;
    p.chips.hidden = true;
    p.loadMore = null;
    const q = p.query;
    const direct = q && F.parseGifUrl(q);
    if (direct) {
      secTitle(p, 'הגיף מהקישור');
      gifGrid(p.body).add(gifCell({ k: 'g', url: direct.src, title: '' }));
      return;
    }
    if (p.find) renderFind(p);
    if (!searchOn()) return renderGifsOffline(p);
    if (!q) {
      const favs = listOf(FAV_KEY).filter((x) => x.k === 'g');
      const recent = listOf(RECENT_KEY).filter((x) => x.k === 'g');
      if (!p.find && favs.length) {
        secTitle(p, 'מועדפים');
        const g = gifGrid(p.body);
        favs.forEach((x) => g.add(gifCell(x)));
      }
      if (!p.find && recent.length) {
        secTitle(p, 'בשימוש לאחרונה');
        const g = gifGrid(p.body);
        recent.slice(0, 8).forEach((x) => g.add(gifCell(x)));
      }
    }
    klipyList(p, q);
  }

  /** KLIPY's results for q (trending when empty), more as you scroll down. */
  function klipyList(p, q) {
    const gen = p.gen;
    if (!q) secTitle(p, 'פופולרי עכשיו');
    const grid = gifGrid(p.body);
    grid.classList.add('klipy');
    const foot = el('div', 'kfoot');
    p.body.appendChild(foot);
    let page = 0;
    let busy = false;
    let done = false;
    const load = () => {
      if (busy || done || gen !== p.gen) return;
      busy = true;
      foot.innerHTML = '<div class="spin" role="progressbar" aria-label="טוען"></div>';
      (q ? K.search(q, page + 1) : K.trending(page + 1)).then(
        (r) => {
          if (gen !== p.gen) return;
          busy = false;
          page = r.page || page + 1;
          for (const it of r.items) {
            grid.add(gifCell({ k: 'g', url: it.src, title: it.title, w: it.w, h: it.h, thumb: it.thumb, still: it.still, slug: it.slug }));
          }
          done = !r.more || !r.items.length;
          foot.textContent = '';
          if (!grid.count()) {
            foot.innerHTML = '<div class="msg"><b></b><span></span></div>';
            foot.querySelector('b').textContent = q ? 'לא מצאנו גיפים ל"' + q + '"' : 'אין גיפים להצגה כרגע';
            foot.querySelector('span').textContent = q ? 'אפשר לנסות מילה אחרת, או באנגלית.' : '';
            return;
          }
          if (p.find) markFind(p);
          // not enough to scroll yet: the next page now
          if (!done && p.body.scrollHeight - p.body.scrollTop < p.body.clientHeight + 400) load();
        },
        (e) => {
          if (gen !== p.gen) return;
          busy = false;
          const why = e && e.code;
          foot.innerHTML = '<div class="msg"><b></b><span></span><button type="button">לנסות שוב</button></div>';
          foot.querySelector('b').textContent = why === 'limit' ? 'הרבה חיפושים בבת אחת' : why === 'offline' ? 'אין חיבור לאינטרנט' : 'החיפוש לא הצליח';
          foot.querySelector('span').textContent = why === 'limit' ? 'אפשר לנסות שוב בעוד דקה.' : 'בדקו את החיבור ונסו שוב.';
          foot.querySelector('button').addEventListener('click', load);
        }
      );
    };
    p.loadMore = load;
    load();
  }

  /** Without GIF search (no key): favorites, recent, and the GIF sites to copy from. */
  function renderGifsOffline(p) {
    const q = p.query;
    if (q) {
      const box = el('div', 'find', '<p>מחפשים <b></b> באתר גיפים, מעתיקים משם גיף, וחוזרים להדביק בתיבה.</p><div class="sites"></div>');
      box.querySelector('b').textContent = '"' + q + '"';
      for (const [name, url] of SITES) {
        const a = el('a', 'site');
        a.href = url(q);
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.innerHTML = '<span></span>' + svg(P_OPEN);
        a.querySelector('span').textContent = 'חיפוש ב-' + name;
        box.querySelector('.sites').appendChild(a);
      }
      p.body.appendChild(box);
    } else {
      const [title, html] = HOW[device()];
      const how = el('div', 'how', '<b></b><p>' + html + '</p><p class="also">אפשר גם להדביק כאן למעלה גיף או קישור לגיף.</p>');
      how.querySelector('b').textContent = title;
      p.body.appendChild(how);
    }
    const match = (x) => !q || String(x.title || '').toLowerCase().includes(q.toLowerCase());
    const favs = listOf(FAV_KEY).filter((x) => x.k === 'g' && match(x));
    const recent = listOf(RECENT_KEY).filter((x) => x.k === 'g' && match(x));
    if (favs.length) {
      secTitle(p, 'מועדפים');
      const g = gifGrid(p.body);
      favs.forEach((x) => g.add(gifCell(x)));
    }
    if (recent.length) {
      secTitle(p, 'בשימוש לאחרונה');
      const g = gifGrid(p.body);
      recent.slice(0, 12).forEach((x) => g.add(gifCell(x)));
    }
  }

  // ------------------------------------- a GIF that came without its link ---
  //
  // Windows's Win + . sometimes, Samsung Keyboard and some other keyboards send
  // only the picture. A post can't hold a picture (Stips keeps no files), so
  // the search opens with whatever name came with it, and the GIF that looks
  // the same (klipy.js: a fingerprint made on this device) is marked. Nothing
  // is uploaded anywhere.

  /** The words of a file or keyboard name worth searching for ("dancing_cat.gif" -> "dancing cat"). */
  function nameToWords(name) {
    const t = String(name || '')
      .replace(/\.[a-z0-9]{2,5}$/i, '')
      .replace(/[_\-.+]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!t || t.length > 60) return '';
    // the names devices give any picture
    if (/^(image|img|gif|giphy|tenor|sticker|picture|photo|clipboard|unknown|untitled|download|media|tmp|temp|screenshot|תמונה)( ?\d+)?$/i.test(t)) return '';
    if (/^[\d\s]+$/.test(t) || /^[a-f0-9]{12,}$/i.test(t.replace(/\s/g, '')) || /^(image|video|text)\//i.test(t)) return '';
    return t;
  }

  /** Opens the GIF search to find a GIF that came as a picture only. */
  function findPicture(c, picture, name, inPicker) {
    const words = nameToWords(name);
    const find = { url: picture.url, hash: '', name: words, best: '', revoke: picture.revoke };
    const start = () => {
      if (inPicker && picker) {
        if (picker.find && picker.find.revoke) picker.find.revoke();
        picker.find = find;
        picker.input.value = words;
        picker.query = words;
        picker.tab = 'gifs';
        render(picker);
      } else if (c && c.btn && c.btn.isConnected) openPicker(c, c.btn, 'gifs', { find, query: words });
      else return toast('הגיף הגיע בלי הקישור שלו. אפשר למצוא אותו בחיפוש הגיפים של סטיפס++.');
    };
    picture.hash.then((h) => {
      find.hash = h;
      if (picker && picker.find === find) markFind(picker);
    });
    start();
  }

  function renderFind(p) {
    const f = p.find;
    const bar = el('div', 'findbar', '<img alt=""><div><b>הגיף הגיע בלי הקישור שלו</b><span></span></div><button type="button" class="icon" title="סגירה" aria-label="סגירה">' + svg(P_CLOSE) + '</button>');
    if (f.url) bar.querySelector('img').src = f.url;
    else bar.querySelector('img').remove();
    bar.querySelector('span').textContent = f.name
      ? 'חיפשנו לפי השם שהגיע איתו. הגיף שנראה כמוהו יסומן.'
      : 'כתבו כאן למעלה במה מדובר, והגיף שנראה כמוהו יסומן.';
    bar.querySelector('button').addEventListener('click', () => {
      if (f.revoke) f.revoke();
      p.find = null;
      render(p, true);
    });
    p.body.appendChild(bar);
  }

  /** Marks the result that looks like the picture (without moving anything). */
  function markFind(p) {
    const f = p.find;
    if (!f || !f.hash || !K) return;
    const gen = p.gen;
    const cells = Array.from(p.body.querySelectorAll('.klipy .gf'));
    const todo = cells.filter((c) => c.__hash == null && c.__item && (c.__item.still || c.__item.thumb));
    let running = 0;
    const next = () => {
      if (gen !== p.gen) return;
      while (running < 4 && todo.length) {
        const c = todo.shift();
        c.__hash = '';
        running++;
        K.hashUrl(c.__item.still || c.__item.thumb).then((h) => {
          c.__hash = h;
          running--;
          show();
          next();
        });
      }
    };
    const show = () => {
      if (gen !== p.gen) return;
      const all = Array.from(p.body.querySelectorAll('.klipy .gf')).filter((c) => c.__hash);
      const best = K.closest(f.hash, all.map((c, i) => ({ key: String(i), hash: c.__hash })));
      const cell = best ? all[Number(best)] : null;
      p.body.querySelectorAll('.gf.match').forEach((c) => c !== cell && unmark(c));
      if (cell && !cell.classList.contains('match')) {
        cell.classList.add('match');
        const tag = el('span', 'tag', 'זה הגיף שלכם?');
        cell.appendChild(tag);
        cell.setAttribute('aria-label', 'הגיף שנראה כמו שלכם: ' + (cell.__item.title || 'גיף'));
        const bar = p.body.querySelector('.findbar span');
        if (bar && !f.best) {
          f.best = '1';
          bar.textContent = 'מצאנו גיף שנראה כמוהו, מסומן למטה. ';
          const go = el('button', 'go', 'להציג');
          go.type = 'button';
          go.addEventListener('click', () => {
            const m = p.body.querySelector('.gf.match');
            if (m) {
              m.scrollIntoView({ block: 'center', behavior: 'smooth' });
              m.focus({ preventScroll: true });
            }
          });
          bar.appendChild(go);
        }
      }
    };
    const unmark = (c) => {
      c.classList.remove('match');
      const t = c.querySelector('.tag');
      if (t) t.remove();
    };
    next();
    show();
  }

  // ------------------------------------------------------------- preview ---

  function openPreview(p, cell) {
    const it = cell.__item;
    if (!it) return;
    closePreview(p);
    const g = gifOf(it) || {};
    const pv = el('div', 'pv');
    pv.setAttribute('role', 'dialog');
    pv.setAttribute('aria-label', 'תצוגה מקדימה');
    pv.innerHTML =
      '<div class="pv-top"><button type="button" class="icon pv-back" title="חזרה" aria-label="חזרה">' + svg(P_BACK) + '</button><span class="pv-title"></span>' +
      '<button type="button" class="icon pv-star"></button></div>' +
      '<div class="pv-media"><img alt="" referrerpolicy="no-referrer"></div>' +
      '<div class="pv-actions"><button type="button" class="pv-add">הוספה</button></div>';
    pv.querySelector('.pv-title').textContent = it.title || F.gifTitle(g);
    const img = pv.querySelector('img');
    img.src = it.url ? F.gifSrc(g, 480) : it.thumb || '';
    img.alt = it.title || '';
    const star = pv.querySelector('.pv-star');
    const drawStar = () => {
      const on = isFav(it);
      star.innerHTML = svg(on ? P_STAR : P_STAR_O);
      star.classList.toggle('on', on);
      star.title = on ? 'הסרה מהמועדפים' : 'הוספה למועדפים';
      star.setAttribute('aria-label', star.title);
      star.setAttribute('aria-pressed', String(on));
    };
    drawStar();
    star.addEventListener('click', () => {
      starCell(p, cell);
      drawStar();
    });
    pv.querySelector('.pv-back').addEventListener('click', () => closePreview(p, cell));
    pv.querySelector('.pv-add').addEventListener('click', () => pick(p, it));
    p.panel.appendChild(pv);
    p.preview = pv;
    requestAnimationFrame(() => pv.classList.add('on'));
    pv.querySelector('.pv-add').focus({ preventScroll: true });
  }

  function closePreview(p, back) {
    if (!p.preview) return false;
    p.preview.remove();
    p.preview = null;
    if (back && back.isConnected) back.focus({ preventScroll: true });
    return true;
  }

  // ------------------------------------------------- GIFs pasted or dropped ---

  /**
   * A GIF in pasted or dropped data: { url, title }, { page } or null.
   * Every kind of data is read: what Windows' emoji panel (Win+.), browsers,
   * GIF sites and apps put there differs (an <img> in HTML, a link list, plain
   * text, Firefox's link type, sometimes only an address inside the HTML).
   */
  function gifFromTransfer(dt) {
    if (!dt) return null;
    const get = (t) => {
      try {
        return dt.getData(t) || '';
      } catch (e) {
        return '';
      }
    };
    const found = (u, title) => {
      const g = F.parseGifUrl(String(u || '').trim());
      return g ? { url: g.src, title: F.tidy(title || '', 60) } : null;
    };
    const html = get('text/html');
    if (html) {
      // an inert copy of what was pasted, only to read its addresses
      const doc = new DOMParser().parseFromString(html, 'text/html');
      for (const img of doc.querySelectorAll('img')) {
        const title = img.getAttribute('alt') || img.getAttribute('title') || '';
        const srcs = [img.getAttribute('src'), img.getAttribute('data-src'), ...(img.getAttribute('srcset') || '').split(',').map((x) => x.trim().split(/\s+/)[0])];
        for (const u of srcs) {
          const g = u && found(u, title);
          if (g) return g;
        }
      }
      for (const a of doc.querySelectorAll('a[href], video[src], source[src]')) {
        const g = found(a.getAttribute('href') || a.getAttribute('src'));
        if (g) return g;
      }
      // any address written in the HTML
      for (const m of html.matchAll(/https?:\/\/[^\s"'<>()]+/g)) {
        const g = found(m[0].replace(/&amp;/g, '&'));
        if (g) return g;
      }
    }
    const types = Array.from(dt.types || []).filter((t) => t !== 'Files' && t !== 'text/html');
    for (const t of ['text/uri-list', 'text/x-moz-url', 'text/plain', ...types]) {
      const v = get(t).trim();
      if (!v) continue;
      const lines = v.split(/\r?\n/).filter((l) => l && l[0] !== '#');
      // a link alone (text with a link in it is pasted as text)
      if (t === 'text/plain' && (lines.length !== 1 || /\s/.test(lines[0]))) continue;
      const one = lines[0];
      const g = found(one, t === 'text/x-moz-url' ? lines[1] : '');
      if (g) return g;
      if (F.isGifPage(one)) return { page: one };
    }
    return null;
  }

  /** Pictures in the data (a GIF that came without its address). */
  const filesIn = (dt) => {
    const files = Array.from((dt && dt.files) || []);
    if (!files.length && dt && dt.items) {
      for (const it of dt.items) {
        if (it.kind !== 'file' || !/^image\//.test(it.type)) continue;
        let file = null;
        try {
          file = it.getAsFile();
        } catch (e) {
          /* not readable here */
        }
        files.push(file || { type: it.type });
      }
    }
    return files.filter((f) => /^image\//.test(f.type || ''));
  };

  /** A name that came with the pasted picture (its HTML's alt or title, else the file's name). */
  function pictureName(dt, file) {
    try {
      const html = dt.getData('text/html');
      if (html) {
        const img = new DOMParser().parseFromString(html, 'text/html').querySelector('img[alt], img[title]');
        const t = img && (img.getAttribute('alt') || img.getAttribute('title'));
        if (t && nameToWords(t)) return t;
      }
    } catch (e) {
      /* no HTML */
    }
    return (file && file.name) || '';
  }

  /** A picture kept on this device only: { url (to show it), hash (a promise), revoke }. */
  function localPicture(file) {
    if (!(file instanceof Blob)) return { url: '', hash: Promise.resolve(''), revoke: null };
    const url = URL.createObjectURL(file);
    const hash =
      K && typeof createImageBitmap === 'function'
        ? createImageBitmap(file)
            .then((bmp) => {
              const h = K.hashOf(bmp);
              if (bmp.close) bmp.close();
              return h;
            })
            .catch(() => K.hashUrl(url))
        : Promise.resolve('');
    return { url, hash, revoke: () => URL.revokeObjectURL(url) };
  }

  // A GIF's page (Tenor's "copy link"): the page names its GIF, but reading
  // another site takes the app or the userscript (the add-on has no permission for it).
  const canReadPages = () => !!(globalThis.StipsPlusHost && globalThis.StipsPlusHost.fetchText);
  function gifFromPage(url) {
    return globalThis.StipsPlusHost.fetchText(url)
      .then((r) => (r && r.status >= 200 && r.status < 300 ? F.gifOfPage(r.body) : null))
      .catch(() => null)
      .then((g) => (g ? { url: g.src, title: g.title || '' } : null));
  }
  const PAGE_HINT = 'זה קישור לעמוד של הגיף. כדי שיוצג כגיף: לחיצה ימנית על הגיף ← העתקת כתובת התמונה, ולהדביק.';

  /** The box of ours a text field belongs to. */
  function composerFor(t) {
    if (t && t.nodeType === 3) t = t.parentNode;
    if (!t || !t.closest) return null;
    const rich = t.closest('.stx-rb');
    if (rich && rich.__stxTa) t = rich.__stxTa;
    if (t.__stxGf && t.__stxGf.c) return t.__stxGf.c;
    const bar = t.closest('app-message-bar .message-bar');
    return bar && bar.__stxGf ? bar.__stxGf.c : null;
  }

  let lastComposer = null;
  document.addEventListener(
    'focusin',
    (e) => {
      const c = composerFor(e.target);
      if (!c) return;
      lastComposer = c;
      if (waiting && Date.now() - waiting.at < 10 * 60e3) addGif(c, waiting.g);
      waiting = null;
    },
    true
  );
  let waiting = null; // a GIF shared to the app before any box was open

  function addGif(c, g) {
    if (!c || !g) return false;
    const ok = insertItem(c, { k: 'g', url: g.url, title: g.title || '' });
    if (ok) toast('הגיף נוסף');
    return ok;
  }

  /** Handles a GIF pasted or dropped into box c (or into the picker's search, for box c). */
  function takeTransfer(e, c, inPicker) {
    const dt = e.clipboardData || e.dataTransfer;
    const g = gifFromTransfer(dt);
    if (g && g.page) {
      if (!canReadPages()) {
        if (!inPicker) toast(PAGE_HINT); // the link goes in as it is
        return false;
      }
      e.preventDefault();
      e.stopPropagation();
      gifFromPage(g.page).then((x) => (x ? addGif(c, x) && inPicker && closePicker() : toast('לא מצאנו גיף בקישור הזה.')));
      return true;
    }
    if (g) {
      e.preventDefault();
      e.stopPropagation();
      if (addGif(c, g) && inPicker) closePicker();
      return true;
    }
    // A picture alone, with no address: a post can't hold it. Never let the
    // browser open a dropped picture in a new tab: find it in the GIF search.
    const files = filesIn(dt);
    if (files.length) {
      e.preventDefault();
      e.stopPropagation();
      findPicture(c, localPicture(files[0]), pictureName(dt, files[0]), inPicker);
      return true;
    }
    return false;
  }

  function onPasteOrDrop(e) {
    if (!settings.gifs) return;
    const t = e.composedPath ? e.composedPath()[0] : e.target;
    const c = composerFor(t);
    if (c) takeTransfer(e, c, false);
  }
  document.addEventListener('paste', onPasteOrDrop, true);
  document.addEventListener('drop', onPasteOrDrop, true);
  // a picture dragged over a box: show it can be dropped there (and not opened)
  document.addEventListener(
    'dragover',
    (e) => {
      if (settings.gifs && composerFor(e.composedPath ? e.composedPath()[0] : e.target) && e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault();
    },
    true
  );

  /**
   * A GIF from outside the page (the Stips++ app: the keyboard's GIF button, or
   * a GIF shared to the app): into the box in use. url may be the GIF, a GIF
   * page, or nothing (some keyboards send only the picture).
   */
  function gifFromOutside(url, title, picture) {
    url = String(url || '').trim();
    if (/^(image|video|text)\/|\.(gif|webp|png|jpe?g|mp4)$|^gif$/i.test(String(title || '').trim())) title = '';
    if (!url) {
      // the keyboard sent only the picture (the app passes a small copy of it, made on the phone)
      const c0 = composerFor(document.activeElement) || lastComposer;
      const pic = typeof picture === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(picture) && picture.length < 400000
        ? { url: picture, hash: K ? K.hashUrl(picture) : Promise.resolve(''), revoke: null }
        : { url: '', hash: Promise.resolve(''), revoke: null };
      findPicture(c0, pic, title, false);
      return false;
    }
    const g = F.parseGifUrl(url);
    if (!g && F.isGifPage(url) && canReadPages()) {
      return gifFromPage(url).then((x) => (x ? gifFromOutside(x.url, title || x.title) : (toast('לא מצאנו גיף בקישור הזה.'), false)));
    }
    if (!g) {
      const c1 = composerFor(document.activeElement) || lastComposer;
      toast('את התמונה הזאת אי אפשר לשים בסטיפס: היא לא מאתר גיפים שסטיפס++ מכיר. אפשר לחפש גיף או סטיקר כאן.', c1 && c1.btn && c1.btn.isConnected ? { action: { label: 'חיפוש', run: () => openPicker(c1, c1.btn, 'gifs') } } : null);
      return false;
    }
    const c = composerFor(document.activeElement) || (lastComposer && lastComposer.field() && lastComposer.field().isConnected ? lastComposer : null);
    const it = { url: g.src, title: F.tidy(title || '', 60) };
    if (!c) {
      waiting = { g: it, at: Date.now() };
      toast('הגיף מחכה: לחצו בתיבת כתיבה והוא ייכנס אליה.');
      return true;
    }
    return addGif(c, it);
  }

  function renderPrefs(p) {
    const rows = [
      ['gifs', 'הצגת גיפים', 'בהודעות, בשאלות ובתשובות. כשכבוי רואים את הקישור.'],
      ['stickers', 'הצגת סטיקרים', 'כשכבוי רואים את שם הסטיקר והקישור.'],
      ['autoplay', 'הנפשה אוטומטית', reduceMotion && reduceMotion.matches && settings.autoplay === 'auto'
        ? 'כבויה כי במכשיר שלכם מופעלת הפחתת תנועה. כשכבוי, מעבירים עכבר או לוחצים כדי להפעיל.'
        : 'גיפים וסטיקרים זזים לבד. כשכבוי, מעבירים עכבר או לוחצים כדי להפעיל.'],
    ];
    p.prefs.textContent = '';
    for (const [key, title, sub] of rows) {
      const b = el('button', 'row', '<span class="t"><b></b><span></span></span><span class="sw"></span>');
      b.type = 'button';
      b.setAttribute('role', 'switch');
      b.querySelector('b').textContent = title;
      b.querySelector('.t span').textContent = sub;
      const on = key === 'autoplay' ? autoplay() : !!settings[key];
      b.setAttribute('aria-checked', String(on));
      b.addEventListener('click', () => {
        const now = b.getAttribute('aria-checked') !== 'true';
        setSetting(key, key === 'autoplay' ? (now ? 'on' : 'off') : now);
        renderPrefs(p);
        p.shadow.querySelectorAll('.tab').forEach((t) => (t.hidden = !(t.dataset.tab === 'stickers' ? settings.stickers : settings.gifs)));
        if (p.tab === 'stickers' && !settings.stickers && settings.gifs) p.tab = 'gifs';
        if (p.tab === 'gifs' && !settings.gifs && settings.stickers) p.tab = 'stickers';
      });
      p.prefs.appendChild(b);
    }
  }

  // ================================================================== run ===

  function scan() {
    timer = 0;
    try {
      // Stips takes the question's details box away when the title gets short
      // and makes a new one when it's long again: a row left without its box goes
      document.querySelectorAll('.stx-gf-row').forEach((row) => {
        const ta = row.__stxTa;
        if (!ta || !ta.isConnected || row.previousElementSibling !== ta) row.remove();
      });
      if (settings.gifs || settings.stickers) {
        document.querySelectorAll('app-message-bar .message-bar').forEach(mountChat);
        document.querySelectorAll('app-add-item-form textarea').forEach((ta) => {
          if (ta.closest('.hidden-input-area')) return;
          mountText(ta, 'answer');
        });
        document.querySelectorAll('textarea.text-content[name="textContent"]').forEach((ta) => mountText(ta, 'question'));
      }
      document.querySelectorAll('.stx-gf-btn, .stx-gf-row').forEach((n) => (n.hidden = !(settings.gifs || settings.stickers)));

      // posts: the question, answers (when threads.js isn't drawing them), messages
      const posts = [];
      document.querySelectorAll('app-item-screen .page-item-card .text-content > section').forEach((sec) => {
        if (!sec.closest('app-item-list')) posts.push(sec);
      });
      if (!T) document.querySelectorAll('app-item-list app-item .item-card .content > section').forEach((sec) => posts.push(sec));
      document.querySelectorAll('.chat-message-area .msg-content-text').forEach((m) => posts.push(m));
      for (const p of posts) {
        unconvert(p);
        convert(p);
      }
      document.querySelectorAll('stx-gif').forEach(hydrate);
      if (picker && !picker.anchor.isConnected) closePicker();
    } finally {
      observer.takeRecords();
    }
  }

  let timer = 0;
  function schedule() {
    if (!timer) timer = (globalThis.StipsIdle ? globalThis.StipsIdle.later(scan, 140) : setTimeout(scan, 140)); // after a scroll stops (idle.js)
  }
  const observer = new MutationObserver((records) => {
    // our own picker and pictures don't need a new look at the page
    for (const r of records) {
      const t = r.target;
      if (t.nodeType === 1 && (t.closest('stx-gif-picker') || t.nodeName === 'STX-GIF')) continue;
      return schedule();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  window.addEventListener('popstate', () => closePicker());
  schedule();

  globalThis.StipsGifs = { convertHtml, settings: () => Object.assign({}, settings), autoplay, gifFromOutside, gifFromTransfer, notice: toast };
})();
