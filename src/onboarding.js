/*
 * Stips++ — the app's welcome (only in the app, the first time it opens).
 *
 * Four short pages, built the way Stips builds its own screens: its green bar
 * on top, flat white cards on its light grey, grey Material icons, its fonts
 * and its buttons. Everything takes the chosen theme's colors, so picking a
 * theme on the second page changes the welcome itself, with Stips behind it.
 *
 *   hello     what Stips++ is and what it adds
 *   theme     how it looks
 *   settings  the main choices (the rest are in the settings screen)
 *   account   sign in or sign up, on Stips's own pages (Stips++ never sees a
 *             password), or "later"
 *
 * Every choice is saved as it is made (settings.js), so leaving in the middle
 * keeps what was chosen. Swipe or use the buttons; Escape or "דלג" leaves.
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

  // the app's own icon (the launcher icon, drawn here so it needs no file)
  const ICON =
    '<svg class="stx-ob-icon" viewBox="14 14 80 80" aria-hidden="true">' +
    '<rect x="14" y="14" width="80" height="80" rx="18" fill="var(--ob-accent)"/>' +
    '<path fill="#fff" d="M33.1 32.55H69.4a4.4 4.4 0 0 1 4.4 4.4v9.9a4.4 4.4 0 0 1-4.4 4.4H33.1a4.4 4.4 0 0 1-4.4-4.4v-9.9a4.4 4.4 0 0 1 4.4-4.4z' +
    'M33.1 58.95H56.2a4.4 4.4 0 0 1 4.4 4.4v7.7a4.4 4.4 0 0 1-4.4 4.4H33.1a4.4 4.4 0 0 1-4.4-4.4v-7.7a4.4 4.4 0 0 1 4.4-4.4z' +
    'M77.1 45.75h2.2v22h-2.2zM63.9 65.55h15.4v2.2H63.9z"/></svg>';

  // [Material icon, title, line]
  const FEATURES = [
    ['bolt', 'עדכונים חיים', 'שאלות, תשובות ומספרים מתעדכנים בלי לרענן'],
    ['gif_box', 'גיפים וסטיקרים', 'בתשובות ובצ\'אט, וגם מהמקלדת של הטלפון'],
    ['forum', 'שרשורי תגובות ותיוג @', 'שיחות מסודרות, ותיוג שמודיע לאנשים'],
    ['smart_display', 'תמונות, סרטונים ומוזיקה', 'YouTube, ‏TikTok, ‏Spotify ועוד, ישר בתשובה'],
    ['palette', 'ערכות נושא ועיצוב פרופיל', 'מצב כהה, צבעים, מסגרות ורקעים לפרופיל'],
  ];

  // the settings asked about here (the rest are in the settings screen):
  // what you'd notice and want to decide on, not the fine print
  const GROUPS = [
    ['שאלות ותשובות', ['times', 'threads', 'votesSplit']],
    ['כתיבה', ['gifButton', 'mentions']],
    ['עדכונים חיים', ['liveCounts', 'liveMode']],
  ];

  function rowFor(key) {
    for (const sec of UI.SECTIONS) for (const r of sec.rows) if (r[0] === key) return r;
    return null;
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

  const card = (inner, cls) => `<div class="stx-ob-card${cls ? ' ' + cls : ''}">${inner}</div>`;
  const label = (t) => `<h2 class="stx-ob-label">${esc(t)}</h2>`;
  const intro = (t) => `<p class="stx-ob-intro">${t}</p>`;
  const where =
    card(
      '<div class="stx-ob-row stx-ob-path">' + mi('tune', 'stx-ob-ico') +
        '<span class="stx-ob-txt"><span class="stx-ob-t">כל ההגדרות של סטיפס++</span>' +
        '<span class="stx-ob-s">' + mi('menu', 'stx-ob-inl') + ' התפריט ' + mi('arrow_back', 'stx-ob-inl') + ' הגדרות סטיפס++</span></span></div>'
    );

  const PAGES = [
    {
      id: 'hello',
      title: 'ברוכים הבאים',
      html: () =>
        card(
          '<div class="stx-ob-hero">' + ICON +
            '<h1 class="stx-ob-name">סטיפס++</h1>' +
            '<p class="stx-ob-tag">כל מה שאהבתם בסטיפס, עם עדכונים חיים, גיפים, ערכות נושא ועוד.</p></div>'
        ) +
        label('מה מקבלים') +
        card(
          FEATURES.map(([icon, t, line], i) =>
            `<div class="stx-ob-row" style="--i:${i}">${mi(icon, 'stx-ob-ico')}<span class="stx-ob-txt"><span class="stx-ob-t">${esc(t)}</span><span class="stx-ob-s">${esc(line)}</span></span></div>`
          ).join('')
        ) +
        '<p class="stx-ob-note">' + mi('info_outline') + '<span>סטיפס++ הוא פרויקט עצמאי, ולא קשור לצוות סטיפס.</span></p>',
    },
    {
      id: 'theme',
      title: 'ערכת נושא',
      html: () => {
        const T = globalThis.StipsThemes;
        return (
          intro('בחרו איך סטיפס ייראה. המסך הזה משתנה איתכם, ואפשר להחליף בכל זמן.') +
          (T ? card(`<div class="stx-s-tg stx-ob-tg" role="radiogroup" aria-label="ערכת נושא">${T.THEMES.map((t) => T.card(t)).join('')}</div>`) : '')
        );
      },
    },
    {
      id: 'settings',
      title: 'הגדרות מהירות',
      html: () =>
        intro('ההגדרות המומלצות כבר מוכנות. אפשר לשנות כאן, או בכל זמן אחר בהגדרות.') +
        GROUPS.map(
          ([title, keys]) =>
            label(title) +
            card(
              keys
                .map(rowFor)
                .filter(Boolean)
                .map((r) => UI.rowHtml(r))
                .join(''),
              'stx-ob-set'
            )
        ).join(''),
    },
    {
      id: 'account',
      title: 'חשבון סטיפס',
      html: () => {
        const me = account();
        if (me) {
          const av = me.src && /^https:\/\//.test(me.src) ? `<img src="${esc(me.src)}" alt="">` : mi('person');
          return (
            card(
              '<div class="stx-ob-hero stx-ob-me">' +
                `<span class="stx-ob-av">${av}<span class="stx-ob-ok">${mi('check')}</span></span>` +
                '<h1 class="stx-ob-name stx-ob-name-sm">הכל מוכן</h1>' +
                `<p class="stx-ob-tag">${me.name ? 'מחוברים לסטיפס בתור <b>' + esc(me.name) + '</b>.' : 'אתם כבר מחוברים לסטיפס.'}</p></div>`
            ) + where
          );
        }
        return (
          card(
            '<div class="stx-ob-hero">' +
              `<span class="stx-ob-av">${mi('person')}</span>` +
              '<h1 class="stx-ob-name stx-ob-name-sm">מתחברים לסטיפס?</h1>' +
              '<p class="stx-ob-tag">עם חשבון אפשר לשאול, לענות, לכתוב בחברים לעט ולעצב את הפרופיל.</p>' +
              '<div class="stx-ob-auth">' +
              '<button type="button" class="stx-ob-btn stx-ob-raised" data-go="/login">התחברות</button>' +
              '<button type="button" class="stx-ob-btn stx-ob-flat" data-go="/signup">הרשמה</button>' +
              '</div></div>' +
              '<p class="stx-ob-lock">' + mi('lock_outline') + '<span>ההתחברות נעשית בעמוד של סטיפס עצמו. סטיפס++ לא רואה ולא שומר סיסמאות.</span></p>'
          ) + where
        );
      },
      next: () => (account() ? 'סיום' : 'אחר כך'),
      flat: () => !account(),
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
      '<header class="stx-ob-bar"><div class="stx-ob-bar-in">' +
      '<h2 class="stx-ob-title"></h2>' +
      '<button type="button" class="stx-ob-skip">דלג</button>' +
      '</div></header>' +
      '<main class="stx-ob-stage"></main>' +
      '<footer class="stx-ob-foot"><div class="stx-ob-foot-in">' +
      '<button type="button" class="stx-ob-btn stx-ob-flat stx-ob-back">חזרה</button>' +
      '<div class="stx-ob-dots" aria-hidden="true">' + PAGES.map(() => '<i></i>').join('') + '</div>' +
      '<button type="button" class="stx-ob-btn stx-ob-raised stx-ob-next"></button>' +
      '</div></footer>';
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
    const tc = t.closest('.stx-tc');
    if (tc) return S.set('theme', tc.dataset.id);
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
    box.setAttribute('aria-label', p.title);
    box.innerHTML = '<div class="stx-ob-inner">' + p.html() + '</div>';
    if (dir) box.classList.add(dir > 0 ? 'stx-ob-from-next' : 'stx-ob-from-back');
    stage.appendChild(box);
    if (old) {
      old.classList.add('stx-ob-leave', dir > 0 ? 'stx-ob-to-back' : 'stx-ob-to-next');
      old.setAttribute('aria-hidden', 'true');
      setTimeout(() => old.remove(), 260);
    }
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.remove('stx-ob-from-next', 'stx-ob-from-back')));
    root.querySelector('.stx-ob-title').textContent = p.title;
    root.querySelectorAll('.stx-ob-dots i').forEach((d, k) => d.classList.toggle('stx-on', k === i));
    root.querySelector('.stx-ob-back').classList.toggle('stx-ob-hide', !i);
    const nextBtn = root.querySelector('.stx-ob-next');
    nextBtn.textContent = val(p.next) || 'הבא';
    nextBtn.classList.toggle('stx-ob-flat', !!val(p.flat));
    nextBtn.classList.toggle('stx-ob-raised', !val(p.flat));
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
    setTimeout(() => r.remove(), 250);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    window.dispatchEvent(new CustomEvent('stx:onboarded'));
  }

  globalThis.StipsOnboarding = { open, close: finish, isOpen: () => !!root };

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
