/*
 * Stips++ — the app's welcome (only in the app, the first time it opens).
 *
 * Five short pages, drawn like Stips itself (its bar, its cards, its green
 * buttons) and in the colors of the chosen theme: pick another theme and the
 * whole welcome changes with Stips behind it.
 *
 *   hello     what Stips++ is
 *   what      what it adds
 *   theme     how it looks
 *   settings  the main choices (the rest are in the settings screen)
 *   account   sign in or sign up, on Stips's own pages (Stips++ never sees a
 *             password), or "later"
 *
 * Every choice is saved as it is made (settings.js), so leaving in the middle
 * keeps what was chosen. Swipe or use the buttons; Escape or "דילוג" leaves.
 * It can be opened again from the settings screen ("מסך הפתיחה").
 */
(function () {
  'use strict';
  if (window.top !== window || globalThis.StipsOnboarding) return;
  const S = globalThis.StipsSettings;
  const UI = globalThis.StipsSettingsUi;
  if (!S || !UI) return;

  const DONE_KEY = 'stipsPlusOnboarded';
  const IS_APP = () => !!(globalThis.StipsPlusHost && globalThis.StipsPlusHost.kind === 'app');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const mi = (name, cls) => `<span class="material-icons${cls ? ' ' + cls : ''}" aria-hidden="true">${name}</span>`;

  // [Material icon, title, line]
  const FEATURES = [
    ['bolt', 'עדכונים חיים', 'מה שחדש נכנס לבד'],
    ['schedule', 'שעות מדויקות', '21:05 ליד "9 דקות", בהדלקה'],
    ['gif_box', 'גיפים וסטיקרים', 'גם מהמקלדת'],
    ['smart_display', 'סרטונים ומוזיקה', 'YouTube, ‏TikTok, ‏Spotify'],
    ['palette', 'עיצוב פרופיל', 'צבע לשם ומסגרת'],
    ['dark_mode', 'ערכות נושא', 'כהה, קרם, לבנדר…'],
  ];
  const MORE = 'ועוד: שרשורי תשובות, תיוג עם @, ייצוא של שאלה וניקוי קיר התודות.';

  // the settings asked about here, in two groups (the rest are in the settings screen)
  // (what you'd notice and want to decide on, not the fine print)
  const GROUPS = [
    ['בשאלות ובתשובות', ['times', 'threads', 'votesSplit']],
    ['כתיבה', ['gifButton', 'mentions']],
    ['מראה ועדכונים', ['themeButton', 'liveMode']],
  ];

  function rowFor(key) {
    for (const sec of UI.SECTIONS) for (const r of sec.rows) if (r[0] === key) return r;
    return null;
  }

  function logo(cls) {
    const w = document.createElement('div');
    w.className = 'stx-ob-logo' + (cls ? ' ' + cls : '');
    w.innerHTML = '<span class="stx-ob-word">סטיפס</span>';
    w.appendChild(UI.chip('stx-ob-chip'));
    return w;
  }

  /** Signed in to Stips? From Stips's own side menu, else what page-hook learned. */
  function account() {
    const nav = document.querySelector('app-navigation-menu .navigation-menu');
    const nick = document.querySelector('app-navigation-menu .profile-area .nickname');
    const img = document.querySelector('app-navigation-menu .profile-area app-profile-avatar img');
    if (nav) {
      if (nav.classList.contains('not-logged')) return null;
      if (nick) return { name: nick.textContent.trim(), src: img && img.getAttribute('src') };
    }
    try {
      const me = (JSON.parse(localStorage.getItem('stipsPlusMentionInbox') || '{}') || {}).me;
      if (me && me.id) return { name: me.nick || me.name || '', src: '' };
    } catch (e) {
      // nothing kept
    }
    return null;
  }

  // a small Stips question card, drawn in the theme's colors
  const SAMPLE =
    '<div class="stx-ob-art" aria-hidden="true">' +
    '<div class="stx-ob-mock stx-ob-mock-back"><i class="stx-ob-l1"></i><i class="stx-ob-l2"></i></div>' +
    '<div class="stx-ob-mock">' +
    '<div class="stx-ob-mock-who"><span class="stx-ob-mock-av"></span><span class="stx-ob-mock-name">נועה <span class="stx-ob-mock-tag">++</span></span><span class="stx-ob-mock-time">21:05</span></div>' +
    '<div class="stx-ob-mock-q">איזה שיר הכי מתאים לנסיעה ארוכה?</div>' +
    '<div class="stx-ob-mock-gif"><span>GIF</span></div>' +
    '</div>' +
    '<div class="stx-ob-pill">' + mi('arrow_upward') + 'שאלה חדשה</div>' +
    '</div>';

  const PAGES = [
    {
      id: 'hello',
      html: () =>
        SAMPLE +
        '<h1 class="stx-ob-h">ברוכים הבאים לסטיפס++</h1>' +
        '<p class="stx-ob-p">אותו סטיפס, עם תוספות קטנות שעושות אותו נוח, חי ויפה יותר.</p>' +
        '<p class="stx-ob-note">' + mi('info') + 'לא רשמי, ולא קשור לצוות סטיפס</p>',
      next: 'בואו נתחיל',
    },
    {
      id: 'what',
      html: () =>
        '<h1 class="stx-ob-h">מה מחכה לכם</h1>' +
        '<p class="stx-ob-p">כמעט הכל כבר פועל. מדליקים ומכבים בהגדרות.</p>' +
        '<ul class="stx-ob-grid">' +
        FEATURES.map(([icon, t, line], i) => `<li style="--i:${i}">${mi(icon, 'stx-ob-ico')}<b>${esc(t)}</b><span>${esc(line)}</span></li>`).join('') +
        '</ul>' +
        `<p class="stx-ob-more">${esc(MORE)}</p>`,
    },
    {
      id: 'theme',
      html: () => {
        const T = globalThis.StipsThemes;
        return (
          '<h1 class="stx-ob-h">בחרו איך זה ייראה</h1>' +
          '<p class="stx-ob-p">המסך הזה וכל סטיפס משתנים איתכם.</p>' +
          (T ? `<div class="stx-s-tg stx-ob-tg" role="radiogroup" aria-label="ערכת נושא">${T.THEMES.map((t) => T.card(t)).join('')}</div>` : '')
        );
      },
    },
    {
      id: 'settings',
      html: () =>
        '<h1 class="stx-ob-h">כמה בחירות מהירות</h1>' +
        '<p class="stx-ob-p">אפשר לשנות הכל גם אחר כך.</p>' +
        GROUPS.map(
          ([title, keys]) =>
            `<section class="stx-ob-group"><h2>${esc(title)}</h2>` +
            keys
              .map(rowFor)
              .filter(Boolean)
              .map((r) => UI.rowHtml(r))
              .join('') +
            '</section>'
        ).join(''),
    },
    {
      id: 'account',
      html: () => {
        const me = account();
        const where =
          '<p class="stx-ob-path">' + mi('tune') + '<span>כל ההגדרות: ' + mi('menu', 'stx-ob-inl') + ' התפריט ' + mi('arrow_back', 'stx-ob-inl') + ' <b>הגדרות סטיפס++</b></span></p>';
        if (me) {
          const av = me.src && /^https:\/\//.test(me.src) ? `<img src="${esc(me.src)}" alt="">` : mi('person');
          return (
            `<div class="stx-ob-acc stx-ob-acc-in"><span class="stx-ob-acc-av">${av}</span><span class="stx-ob-acc-ok">${mi('check')}</span></div>` +
            '<h1 class="stx-ob-h">הכל מוכן</h1>' +
            `<p class="stx-ob-p">${me.name ? 'מחוברים לסטיפס בתור <b>' + esc(me.name) + '</b>.' : 'אתם כבר מחוברים לסטיפס.'}</p>` +
            where
          );
        }
        return (
          `<div class="stx-ob-acc"><span class="stx-ob-acc-av">${mi('person')}</span></div>` +
          '<h1 class="stx-ob-h">מתחברים לסטיפס?</h1>' +
          '<p class="stx-ob-p">עם חשבון אפשר לשאול, לענות, לכתוב בחברים לעט ולעצב את הפרופיל.</p>' +
          '<div class="stx-ob-auth">' +
          '<button type="button" class="stx-ob-btn stx-ob-primary" data-go="/login">' + mi('login') + 'התחברות</button>' +
          '<button type="button" class="stx-ob-btn stx-ob-outline" data-go="/signup">' + mi('person_add') + 'הרשמה</button>' +
          '</div>' +
          '<p class="stx-ob-note">' + mi('lock') + 'ההתחברות נעשית בעמוד של סטיפס עצמו. סטיפס++ לא רואה ולא שומר סיסמאות.</p>' +
          where
        );
      },
      next: () => (account() ? 'לסטיפס' : 'אחר כך'),
      ghost: () => !account(),
    },
  ];

  let root = null;
  let page = 0;
  let unwatch = null;
  let lastFocus = null;

  function build() {
    const r = document.createElement('div');
    r.className = 'stx-ob';
    r.setAttribute('role', 'dialog');
    r.setAttribute('aria-modal', 'true');
    r.setAttribute('aria-label', 'ברוכים הבאים לסטיפס++');
    r.setAttribute('data-stx', 'onboarding');
    r.dir = 'rtl';
    r.innerHTML =
      '<header class="stx-ob-bar"><div class="stx-ob-bar-in"><button type="button" class="stx-ob-skip">דילוג</button></div>' +
      '<div class="stx-ob-steps" aria-hidden="true">' + PAGES.map(() => '<i><b></b></i>').join('') + '</div></header>' +
      '<main class="stx-ob-stage"></main>' +
      '<footer class="stx-ob-foot"><div class="stx-ob-foot-in">' +
      '<button type="button" class="stx-ob-back" aria-label="הקודם">' + mi('arrow_forward') + '</button>' +
      '<button type="button" class="stx-ob-btn stx-ob-next"></button>' +
      '</div></footer>';
    r.querySelector('.stx-ob-bar-in').prepend(logo());
    r.addEventListener('click', onClick);
    r.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        finish();
      } else if (e.key === 'Tab') trap(e);
      else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.target.closest('.stx-s-seg, .stx-s-tg')) {
        // right to left: the next page is to the left
        if (e.key === 'ArrowLeft') next();
        else back();
      }
    });
    swipes(r.querySelector('.stx-ob-stage'));
    return r;
  }

  function next() {
    if (page < PAGES.length - 1) show(page + 1, 1);
    else finish();
  }
  function back() {
    if (page > 0) show(page - 1, -1);
  }

  function swipes(stage) {
    let x0 = 0;
    let y0 = 0;
    let on = false;
    stage.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1 || e.target.closest('.stx-s-seg, .stx-s-tg')) return (on = false);
        on = true;
        x0 = e.touches[0].clientX;
        y0 = e.touches[0].clientY;
      },
      { passive: true }
    );
    stage.addEventListener(
      'touchend',
      (e) => {
        if (!on) return;
        on = false;
        const t = e.changedTouches[0];
        const dx = t.clientX - x0;
        const dy = t.clientY - y0;
        if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        // right to left: a swipe to the right brings the next page
        if (dx > 0) {
          if (page < PAGES.length - 1) next();
        } else back();
      },
      { passive: true }
    );
  }

  function onClick(e) {
    const t = e.target;
    if (t.closest('.stx-ob-skip')) return finish();
    if (t.closest('.stx-ob-next')) return next();
    if (t.closest('.stx-ob-back')) return back();
    const go = t.closest('[data-go]');
    if (go) {
      const path = go.dataset.go;
      finish();
      // Stips's own sign-in and sign-up screens: its own button in the top bar
      // opens them; going to the address alone only changes the address
      const own = document.querySelector('a.top-navbar-button.' + (path === '/signup' ? 'signup' : 'login'));
      if (own) own.click();
      else window.dispatchEvent(new CustomEvent('stx:navigate', { detail: path }));
      return;
    }
    const card = t.closest('.stx-tc');
    if (card) return S.set('theme', card.dataset.id);
    const seg = t.closest('.stx-s-seg button');
    if (seg) return S.set(seg.parentNode.dataset.key, seg.dataset.v);
    const row = t.closest('label.stx-s-row');
    if (row) {
      e.preventDefault();
      if (!row.classList.contains('stx-s-dis')) S.set(row.dataset.key, !S.get(row.dataset.key));
    }
  }

  function trap(e) {
    const f = Array.from(root.querySelectorAll('button, a[href]')).filter((n) => !n.disabled && n.offsetParent && !n.closest('.stx-ob-leave'));
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) {
      f[f.length - 1].focus();
      e.preventDefault();
    } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
      f[0].focus();
      e.preventDefault();
    }
  }

  function sync() {
    if (!root) return;
    root.querySelectorAll('label.stx-s-row').forEach((row) => {
      const sw = row.querySelector('.stx-switch');
      sw.setAttribute('aria-checked', String(!!S.get(row.dataset.key)));
      const dis = row.dataset.need && !S.get(row.dataset.need);
      row.classList.toggle('stx-s-dis', !!dis);
      sw.disabled = !!dis;
    });
    root.querySelectorAll('.stx-s-seg').forEach((seg) => {
      const v = S.get(seg.dataset.key);
      seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === v)));
    });
    const theme = S.get('theme');
    root.querySelectorAll('.stx-tc').forEach((c) => c.setAttribute('aria-checked', String(c.dataset.id === theme)));
  }

  const val = (v) => (typeof v === 'function' ? v() : v);

  function show(i, dir) {
    const stage = root.querySelector('.stx-ob-stage');
    const old = stage.querySelector('.stx-ob-page:not(.stx-ob-leave)');
    page = i;
    const p = PAGES[i];
    const box = document.createElement('section');
    box.className = 'stx-ob-page stx-ob-' + p.id;
    box.tabIndex = -1;
    box.innerHTML = '<div class="stx-ob-inner">' + p.html() + '</div>';
    if (dir) box.classList.add(dir > 0 ? 'stx-ob-from-next' : 'stx-ob-from-back');
    stage.appendChild(box);
    if (old) {
      old.classList.add('stx-ob-leave', dir > 0 ? 'stx-ob-to-back' : 'stx-ob-to-next');
      old.setAttribute('aria-hidden', 'true');
      setTimeout(() => old.remove(), 380);
    }
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.remove('stx-ob-from-next', 'stx-ob-from-back')));
    root.querySelectorAll('.stx-ob-steps i').forEach((d, k) => {
      d.classList.toggle('stx-done', k < i);
      d.classList.toggle('stx-on', k === i);
    });
    root.querySelector('.stx-ob-back').classList.toggle('stx-ob-hide', !i);
    const nextBtn = root.querySelector('.stx-ob-next');
    nextBtn.textContent = val(p.next) || 'הבא';
    nextBtn.classList.toggle('stx-ob-ghost', !!val(p.ghost));
    root.querySelector('.stx-ob-skip').classList.toggle('stx-ob-hide', i === PAGES.length - 1);
    root.setAttribute('data-page', p.id);
    sync();
    box.focus({ preventScroll: true });
  }

  function open() {
    if (root || !document.body) return;
    lastFocus = document.activeElement;
    root = build();
    document.body.appendChild(root);
    document.documentElement.classList.add('stx-ob-open');
    requestAnimationFrame(() => root && root.classList.add('stx-ob-in'));
    unwatch = S.watch('*', sync);
    show(0, 0);
  }

  function finish() {
    try {
      localStorage.setItem(DONE_KEY, '1');
    } catch (e) {
      // ignore
    }
    if (!root) return;
    const r = root;
    root = null;
    if (typeof unwatch === 'function') unwatch();
    unwatch = null;
    document.documentElement.classList.remove('stx-ob-open');
    r.classList.remove('stx-ob-in');
    setTimeout(() => r.remove(), 300);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  globalThis.StipsOnboarding = { open, close: finish };

  // the first time the app opens
  function first() {
    let done = true;
    try {
      done = !!localStorage.getItem(DONE_KEY);
    } catch (e) {
      done = true;
    }
    if (!done && IS_APP()) setTimeout(open, 900);
  }
  if (document.readyState === 'complete') first();
  else window.addEventListener('load', first, { once: true });
})();
