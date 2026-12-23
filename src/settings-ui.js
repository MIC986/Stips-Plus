/*
 * Stips++ — the settings screen.
 *
 * One screen with every setting of the add-on (settings.js), drawn like Stips's
 * own settings page: its green bar with the back arrow, white rows with a grey
 * icon on the right and a green switch on the left. On a phone it covers the
 * page like Stips's own screens; on a computer it is a window in the middle.
 *
 * It opens from:
 *   - one "סטיפס++" row in Stips's settings page (instead of the separate rows
 *     earlier versions added there),
 *   - "הגדרות סטיפס++" in Stips's side menu (the ☰ button),
 *   - StipsSettingsUi.open() (the app's first-run setup, the theme button).
 */
(function () {
  'use strict';
  if (window.top !== window) return;
  if (globalThis.StipsSettingsUi) return;
  const S = globalThis.StipsSettings;
  if (!S) return;

  const IS_APP = () => !!(globalThis.StipsPlusHost && globalThis.StipsPlusHost.kind === 'app');
  const version = () => {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest) return chrome.runtime.getManifest().version;
    } catch (e) {
      /* the app */
    }
    return globalThis.__stipsPlusWeb || '';
  };

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const NS = 'http://www.w3.org/2000/svg';

  /** The "++" chip (the same one as after names). */
  function chip(cls) {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 26 16');
    s.setAttribute('class', cls || 'stx-chip');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML =
      '<rect x=".5" y=".5" width="25" height="15" rx="7.5" fill="currentColor"/>' +
      '<path d="M8.6 4.9v6.2M5.5 8h6.2M17.4 4.9v6.2M14.3 8h6.2" stroke="var(--stx-chip-ink, #fff)" stroke-width="2.3" stroke-linecap="round" fill="none"/>';
    return s;
  }

  // ------------------------------------------------------------ the list ---
  //
  // [key, icon (Material Icons, which Stips already loads), title, hint, kind]
  // kind: 'switch' (default) | {choices: [[value, label], ...]} | 'themes'
  // need: another key that must be on for this one to mean anything

  // settings that are rewards of the flower path (rewards-format.js)
  const REWARD_ROWS = { votesShare: 'agree' };
  const RW = () => globalThis.StipsRewards || null;

  const SECTIONS = [
    {
      id: 'path', title: 'מסלול הפרחים', path: true,
      rows: [['flowerPath', 'local_florist', 'מסלול הפרחים', '', 'path']],
    },
    {
      id: 'sync', title: 'בכל המכשירים', sync: true,
      rows: [['sync', 'devices', 'שמירה ושחזור הגדרות', '', 'sync']],
    },
    {
      id: 'look', title: 'מראה',
      rows: [
        ['theme', 'palette', 'ערכת נושא', '', 'themes'],
        ['themeButton', 'colorize', 'כפתור ערכות נושא', 'כפתור קטן בפינת המסך להחלפה מהירה'],
        ['logoMark', 'add_circle_outline', 'סימן ++ ליד הלוגו', 'בפס העליון, ליד "סטיפס"'],
      ],
    },
    {
      id: 'updates', title: 'עדכוני סטיפס++',
      rows: [
        ['version', 'system_update', 'גרסה', '', 'updates'],
        ['updateCheck', 'notifications_active', 'לבדוק לבד אם יש גרסה חדשה', 'ולהציג הודעה קטנה כשיוצאת אחת'],
        ['whatsNewPopup', 'new_releases', 'חלון "מה חדש" אחרי עדכון', 'פעם אחת בכל גרסה חדשה'],
      ],
    },
    {
      id: 'live', title: 'עדכונים חיים',
      hint: 'מה שחדש מופיע בעמוד בלי לרענן',
      rows: [
        ['liveQuestions', 'dynamic_feed', 'שאלות חדשות', 'בראשי, בכל השאלות ובכל הקטגוריות'],
        ['liveAnswers', 'forum', 'תשובות חדשות', 'בתוך שאלה פתוחה'],
        ['livePen', 'people', 'מסרים חדשים בחברים לעט', ''],
        ['liveNotifications', 'notifications', 'עדכונים חדשים', 'נכנסים למסך העדכונים בזמן שהוא פתוח'],
        ['liveSeenRead', 'mark_email_read', 'מה שראית בעדכון חי נחשב כנקרא', 'עדכון על תשובה שכבר ראית בשאלה לא נספר בפעמון ומופיע כנקרא'],
        ['liveCounts', 'update', 'מספרים מתעדכנים', 'תשובות, נעיצות, לייקים, פרחים והזמן שעבר'],
        ['liveMode', 'bolt', 'איך מוצג מה שחדש', '', { choices: [['auto', 'נכנס לבד'], ['button', 'כפתור "חדשות"']] }],
        ['liveEvery', 'speed', 'כל כמה זמן לבדוק', '', { choices: [['fast', 'מהר'], ['normal', 'רגיל'], ['saver', 'חוסך נתונים']] }],
      ],
    },
    {
      id: 'posts', title: 'שאלות ותשובות',
      rows: [
        ['times', 'schedule', 'שעה מדויקת', 'ליד "לפני 9 דקות": 21:05, אתמול 21:05'],
        ['limit', 'donut_large', 'כמה שאלות נשארו היום', 'בטופס שאלה חדשה'],
        ['polls', 'poll', 'סקרים', 'הוספת סקר לשאלה, הצבעה ותוצאות'],
        ['ratings', 'star_half', 'דירוגים', 'הוספת דירוג לשאלה, בחירת ציון ותוצאות'],
        ['questionLooks', 'filter_frames', 'עיצובים של שאלות', 'המסגרת והדפוס שמי ששאל בחר לשאלה'],
        ['questionThemes', 'contrast', 'ערכות נושא של שאלות', 'שאלה עם ערכת נושא משלה: האתר יוצג בה כל עוד היא פתוחה. כשזה כבוי נשארת הערכה שלך'],
        ['questionStep', 'format_paint', 'עיצוב השאלה כששואלים', 'שלב אחרי הכותרת והפירוט, למי שפתח אותו במסלול הפרחים'],
        ['threads', 'subdirectory_arrow_left', 'שרשורי תגובות', 'תגובות "^" מסודרות מתחת לתשובה שהן עונות לה'],
        ['newMarks', 'fiber_new', 'סימון תשובות חדשות', 'מה שנוסף מאז הביקור הקודם בשאלה'],
        ['savedItems', 'bookmark_border', 'שמירת שאלות ותשובות', 'בחץ של שאלה או תשובה. הן נמצאות בשאלות > שלי > שמרתי, ורק במכשיר הזה'],
        ['noAnswersTab', 'mark_chat_unread', 'לשונית "ללא תשובות"', 'בשאלות, ליד "חדשות": שאלות שעוד לא ענו עליהן'],
        ['pinnedMark', 'push_pin', 'הנעיצות שלך בירוק', 'סימן הנעיצה של שאלות שנעצת, בכל הרשימות'],
        ['votesSplit', 'thumbs_up_down', 'לייקים ודיסלייקים בנפרד', 'מספר ליד כל חץ'],
        ['votesShare', 'percent', 'אחוז ההסכמה', 'כמה מהמצביעים הסכימו עם תשובה, בתשובות עם הרבה הצבעות'],
        ['exportButton', 'ios_share', 'ייצוא שאלה', 'שמירה והעתקה של שאלה עם כל התשובות'],
      ],
    },
    {
      id: 'media', title: 'גיפים, סטיקרים ומדיה',
      rows: [
        ['gifs', 'gif', 'הצגת גיפים', ''],
        ['stickers', 'insert_emoticon', 'הצגת סטיקרים', ''],
        ['autoplay', 'play_circle_outline', 'הנפשה', '', { choices: [['auto', 'אוטומטית'], ['on', 'תמיד'], ['off', 'בלחיצה']] }],
        ['gifButton', 'add_reaction', 'כפתור גיפים וסטיקרים', 'ליד תיבות הכתיבה'],
        ['richBox', 'wallpaper', 'גיפים כתמונות בתיבת הכתיבה', 'במקום הטקסט שלהם, עד השליחה. אפשר לגרור אותם למקום אחר'],
        ['media', 'image', 'תמונות מקישורים', 'קישור לתמונה מוצג כתמונה'],
        ['mediaVideos', 'smart_display', 'סרטונים מקישורים', 'YouTube, TikTok, Streamable ועוד, נטענים בלחיצה', null, 'media'],
      ],
    },
    {
      id: 'messages', title: 'מסרים',
      rows: [
        ['chatReply', 'reply', 'תגובה להודעה', 'עם ציטוט של ההודעה, כמו בוואטסאפ. בהחלקה על ההודעה או בחץ שלידה'],
      ],
    },
    {
      id: 'app', title: 'באפליקציה', app: true,
      rows: [
        ['swipeReply', 'swipe', 'החלקה על תשובה כדי להגיב לה', 'כמו הכפתור "הגב"', null, 'threads'],
        ['swipeSide', 'swap_horiz', 'כיוון ההחלקה', '', { choices: [['right', 'ימינה'], ['left', 'שמאלה']] }, 'swipeReply'],
        ['doubleTapPin', 'push_pin', 'הקשה כפולה על שאלה נועצת אותה', 'בכל רשימה ובשאלה עצמה'],
      ],
    },
    {
      id: 'people', title: 'אנשים ופרופיל',
      rows: [
        ['mentions', 'alternate_email', 'תיוג עם @', 'רשימת אנשים כשכותבים @ בתשובה'],
        ['looks', 'face', 'עיצובי פרופיל', 'צבע שם, מסגרת ורקע של משתמשי סטיפס++'],
        ['looksInPosts', 'badge', 'עיצובים גם בשאלות ובתשובות', 'צבע השם, המסגרת והתג ++ ליד השם', null, 'looks'],
        ['profileThemes', 'contrast', 'ערכות נושא של פרופילים', 'מי שבחר ערכת נושא לפרופיל שלו: האתר יוצג בה כל עוד הפרופיל פתוח', null, 'looks'],
        ['profileEntrance', 'motion_photos_on', 'כניסה לפרופיל', 'תנועה קצרה כשפותחים פרופיל של מי שבחר אחת', null, 'looks'],
        ['profileCards', 'style', 'שאלות ותשובות בתיאור פרופיל', 'כרטיסים במקום קישורים לשאלות'],
        ['thanksTools', 'delete_sweep', 'מחיקת כל התודות', 'כפתור בקיר התודות שלך'],
      ],
    },
  ];

  // --------------------------------------------------------------- panel ---

  let panel = null;
  let lastFocus = null;
  let unwatch = null;

  function rowHtml([key, icon, title, hint, kind, need]) {
    const id = 'stx-s-' + key;
    const head =
      `<span class="material-icons stx-s-ico" aria-hidden="true">${icon}</span>` +
      `<span class="stx-s-txt"><span class="stx-s-title" id="${id}">${esc(title)}</span>` +
      (hint ? `<span class="stx-s-hint">${esc(hint)}</span>` : '') +
      '</span>';
    if (kind === 'themes') {
      const T = globalThis.StipsThemes;
      if (!T) return '';
      return `<div class="stx-s-row stx-s-themes" data-key="${key}">${head}</div>` +
        `<div class="stx-s-tg" role="radiogroup" aria-labelledby="${id}">${T.THEMES.map((t) => T.card(t)).join('')}</div>` +
        '<div class="stx-s-credit">ערכות הנושא מבוססות על Stips Themes של <a href="https://gitlab.com/Uribij/stips-theme-selector" target="_blank" rel="noopener">uribij</a>.</div>';
    }
    if (kind === 'path') {
      return '<button type="button" class="stx-s-row stx-s-link stx-s-path" data-act="path">' +
        '<span class="material-icons stx-s-ico" aria-hidden="true">' + icon + '</span>' +
        '<span class="stx-s-txt"><span class="stx-s-title">' + esc(title) + '</span>' +
        '<span class="stx-s-hint" data-path-say></span></span>' +
        '<span class="material-icons stx-s-chev" aria-hidden="true">chevron_left</span>' +
        '</button>';
    }
    if (kind === 'sync') {
      return '<button type="button" class="stx-s-row stx-s-link stx-s-sync" data-act="sync">' +
        '<span class="material-icons stx-s-ico" aria-hidden="true">' + icon + '</span>' +
        '<span class="stx-s-txt"><span class="stx-s-title">' + esc(title) + '</span>' +
        '<span class="stx-s-hint" data-sync-say></span></span>' +
        '<span class="material-icons stx-s-chev" aria-hidden="true">chevron_left</span>' +
        '</button>';
    }
    if (kind === 'updates') {
      return '<div class="stx-s-row stx-s-upd">' +
        '<span class="material-icons stx-s-ico" aria-hidden="true">' + icon + '</span>' +
        '<span class="stx-s-txt"><span class="stx-s-title">סטיפס++ ' + esc(version()) + '</span>' +
        '<span class="stx-s-hint" data-upd-say>' + esc(updatesHint()) + '</span></span>' +
        '<button type="button" class="stx-s-btn" data-act="check-updates">לבדוק עכשיו</button>' +
        '</div>';
    }
    if (kind && kind.choices) {
      return `<div class="stx-s-row stx-s-choice" data-key="${key}"${need ? ` data-need="${need}"` : ''}>${head}</div>` +
        `<div class="stx-s-seg" role="radiogroup" aria-labelledby="${id}" data-key="${key}">` +
        kind.choices.map(([v, label]) => `<button type="button" role="radio" data-v="${esc(v)}">${esc(label)}</button>`).join('') +
        '</div>';
    }
    const rw = REWARD_ROWS[key];
    return `<label class="stx-s-row" data-key="${key}"${need ? ` data-need="${need}"` : ''}${rw ? ` data-reward="${rw}"` : ''}>${head}` +
      `<button type="button" class="stx-switch" role="switch" aria-labelledby="${id}"><span></span></button></label>`;
  }

  // ------------------------------------------------------------- updates ---

  let lastRel = null;
  function updatesHint() {
    const k = globalThis.StipsPlusHost ? globalThis.StipsPlusHost.kind : 'extension';
    if (k === 'userscript') return 'מנהל הסקריפטים מעדכן אותו לבד';
    return 'אפשר לבדוק ולעדכן מכאן בכל זמן';
  }
  async function checkUpdates(btn) {
    const UP = globalThis.StipsUpdates;
    const say = panel && panel.querySelector('[data-upd-say]');
    if (!UP || !say) return;
    btn.disabled = true;
    say.textContent = 'בודק…';
    const r = await UP.checkNow();
    if (!panel) return;
    btn.disabled = false;
    lastRel = r.rel || null;
    if (r.state === 'new') {
      say.textContent = 'יש גרסה חדשה: ' + r.rel.version;
      btn.textContent = IS_APP() ? 'לעדכן עכשיו' : 'להורדה';
      btn.dataset.act = 'install-update';
    } else if (r.state === 'latest') say.textContent = 'זו הגרסה הכי חדשה';
    else if (r.state === 'store') say.textContent = 'החנות מעדכנת את התוסף לבד';
    else if (r.state === 'script') say.textContent = 'מנהל הסקריפטים מעדכן אותו לבד';
    else say.textContent = 'לא הצלחתי לבדוק. אולי אין חיבור לאינטרנט';
  }

  function build() {
    const p = document.createElement('div');
    p.className = 'stx-s-scrim';
    p.setAttribute('data-stx', 'settings');
    p.innerHTML =
      '<div class="stx-s" role="dialog" aria-modal="true" aria-labelledby="stx-s-heading" dir="rtl">' +
      '<div class="stx-s-bar">' +
      '<button type="button" class="stx-s-back" aria-label="סגירה"><span class="material-icons" aria-hidden="true">arrow_forward</span></button>' +
      '<h2 id="stx-s-heading">הגדרות סטיפס++</h2>' +
      '</div>' +
      '<div class="stx-s-body">' +
      SECTIONS.filter((sec) => (!sec.app || IS_APP()) && (!sec.path || RW()) && (!sec.sync || globalThis.StipsSync)).map(
        (sec) =>
          `<section class="stx-s-sec" data-sec="${sec.id}"><h3>${esc(sec.title)}</h3>` +
          (sec.hint ? `<p class="stx-s-sechint">${esc(sec.hint)}</p>` : '') +
          sec.rows.map(rowHtml).join('') +
          '</section>'
      ).join('') +
      '<section class="stx-s-sec stx-s-about"><h3>סטיפס++</h3>' +
      (IS_APP()
        ? '<button type="button" class="stx-s-row stx-s-link" data-act="intro"><span class="material-icons stx-s-ico" aria-hidden="true">auto_awesome</span><span class="stx-s-txt"><span class="stx-s-title">מסך הפתיחה</span><span class="stx-s-hint">ההיכרות עם סטיפס++ מההתחלה</span></span></button>'
        : '') +
      '<button type="button" class="stx-s-row stx-s-link" data-act="reset"><span class="material-icons stx-s-ico" aria-hidden="true">restart_alt</span><span class="stx-s-txt"><span class="stx-s-title">החזרת כל ההגדרות לברירת המחדל</span></span></button>' +
      `<p class="stx-s-ver">סטיפס++ ${esc(version())} · לא קשור לצוות סטיפס</p>` +
      '</section>' +
      '</div></div>';

    p.addEventListener('click', (e) => {
      if (e.target === p) return close();
      if (e.target.closest('.stx-s-back')) return close();
      const card = e.target.closest('.stx-tc');
      if (card) {
        S.set('theme', card.dataset.id);
        return;
      }
      const seg = e.target.closest('.stx-s-seg button');
      if (seg) {
        const key = seg.parentNode.dataset.key;
        S.set(key, seg.dataset.v);
        return;
      }
      const row = e.target.closest('label.stx-s-row');
      if (row) {
        e.preventDefault();
        if (row.dataset.reward && RW() && !RW().usable(row.dataset.reward)) {
          RW().open(row.dataset.reward);
          return;
        }
        if (row.classList.contains('stx-s-dis')) return;
        const key = row.dataset.key;
        S.set(key, !S.get(key));
        return;
      }
      const act = e.target.closest('[data-act]');
      if (act && act.dataset.act === 'sync') {
        if (globalThis.StipsSync) globalThis.StipsSync.open(p.querySelector('.stx-s'));
        return;
      }
      if (act && act.dataset.act === 'path') {
        if (RW()) RW().open();
        return;
      }
      if (act && act.dataset.act === 'check-updates') {
        checkUpdates(act);
        return;
      }
      if (act && act.dataset.act === 'install-update') {
        const UP = globalThis.StipsUpdates;
        if (UP && lastRel) {
          close();
          UP.install(lastRel);
        }
        return;
      }
      if (act && act.dataset.act === 'reset') {
        if (window.confirm('להחזיר את כל ההגדרות של סטיפס++ לברירת המחדל? (ערכת הנושא, הגיפים וכל השאר)')) S.reset();
      } else if (act && act.dataset.act === 'intro') {
        close();
        if (globalThis.StipsOnboarding) globalThis.StipsOnboarding.open();
      }
    });
    p.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      } else if (e.key === 'Tab') trapFocus(e);
      else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.closest('[role="radio"]')) {
        const group = Array.from(e.target.closest('[role="radiogroup"]').querySelectorAll('[role="radio"]'));
        const i = group.indexOf(e.target.closest('[role="radio"]'));
        const next = group[(i + (e.key === 'ArrowLeft' ? 1 : -1) + group.length) % group.length];
        next.focus();
        next.click();
        e.preventDefault();
      }
    });
    return p;
  }

  function trapFocus(e) {
    const f = Array.from(panel.querySelectorAll('button, a[href], [tabindex="0"]')).filter((n) => !n.disabled && n.offsetParent);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) {
      f[f.length - 1].focus();
      e.preventDefault();
    } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
      f[0].focus();
      e.preventDefault();
    }
  }

  // turning these off leaves what is already drawn until the page is reloaded
  const RELOAD = ['threads', 'mentions', 'looks', 'looksInPosts', 'media', 'mediaVideos'];
  let reloadAsked = false;

  function update(changedKey) {
    if (!panel) return;
    if (RELOAD.includes(changedKey) && !reloadAsked) {
      reloadAsked = true;
      const bar = document.createElement('div');
      bar.className = 'stx-s-reload';
      bar.innerHTML = '<span>השינוי יחול במלואו אחרי רענון העמוד</span><button type="button">רענון</button>';
      bar.querySelector('button').addEventListener('click', () => location.reload());
      panel.querySelector('.stx-s').appendChild(bar);
    }
    const R = RW();
    panel.querySelectorAll('label.stx-s-row').forEach((row) => {
      const rw = row.dataset.reward;
      const locked = !!(rw && R && !R.usable(rw));
      const on = !!S.get(row.dataset.key) && !locked;
      row.querySelector('.stx-switch').setAttribute('aria-checked', String(on));
      const need = row.dataset.need;
      const dis = need && !S.get(need);
      row.classList.toggle('stx-s-dis', !!dis);
      row.classList.toggle('stx-s-locked', locked);
      row.querySelector('.stx-switch').disabled = !!dis || locked;
      if (rw && R) {
        let tag = row.querySelector('.stx-s-lock');
        if (locked && !tag) {
          tag = document.createElement('span');
          tag.className = 'stx-s-lock';
          row.querySelector('.stx-s-title').appendChild(tag);
        }
        if (tag && !locked) tag.remove();
        if (tag) {
          const r = globalThis.StipsRewardsFormat.rewardById(rw);
          tag.textContent = R.state(rw) === 'claimable' ? 'לאסוף במסלול' : '🌸 ' + r.at;
          tag.classList.toggle('stx-s-lock-go', R.state(rw) === 'claimable');
        }
      }
    });
    const say = panel.querySelector('[data-path-say]');
    if (say && R) {
      const n = R.count();
      const f = R.flowers();
      const RF = globalThis.StipsRewardsFormat;
      const p = RF.progress(f, R.myId());
      say.textContent = (f != null ? f + ' פרחים · ' : '') + (n ? (n === 1 ? 'פרס אחד מחכה לאיסוף' : n + ' פרסים מחכים לאיסוף') : p.next ? 'הפרס הבא ב-' + p.next.at + ' פרחים' : 'כל הפרסים נפתחו');
      R.dot(panel.querySelector('.stx-s-path .stx-s-ico'));
    }
    panel.querySelectorAll('.stx-s-seg').forEach((seg) => {
      const v = S.get(seg.dataset.key);
      seg.querySelectorAll('button').forEach((b) => {
        b.setAttribute('aria-checked', String(b.dataset.v === v));
        b.tabIndex = b.dataset.v === v ? 0 : -1;
      });
    });
    const theme = S.get('theme');
    panel.querySelectorAll('.stx-tc').forEach((c) => {
      c.setAttribute('aria-checked', String(c.dataset.id === theme));
      c.tabIndex = c.dataset.id === theme ? 0 : -1;
    });
  }

  function open(section) {
    if (panel && panel.isConnected) return;
    lastFocus = document.activeElement;
    panel = build();
    reloadAsked = false;
    document.body.appendChild(panel);
    document.documentElement.classList.add('stx-s-open');
    update();
    const unS = S.watch('*', update);
    const unR = RW() ? RW().onChange(() => update()) : null;
    const say = panel.querySelector('[data-sync-say]');
    const unY = say && globalThis.StipsSync ? globalThis.StipsSync.hint((t) => (say.textContent = t)) : null;
    unwatch = () => {
      unS();
      if (unR) unR();
      if (unY) unY();
    };
    requestAnimationFrame(() => {
      panel.classList.add('stx-s-in');
      const target = section && panel.querySelector(`[data-sec="${section}"]`);
      if (target) target.scrollIntoView({ block: 'start' });
      panel.querySelector('.stx-s-back').focus({ preventScroll: true });
    });
    // the phone's back button closes it, like Stips's own screens
    try {
      history.pushState(Object.assign({}, history.state, { stxSettings: true }), '');
      window.addEventListener('popstate', onPop);
    } catch (e) {
      /* fine without */
    }
  }

  function onPop() {
    // the page inside (שמירה ושחזור) goes first
    if (globalThis.StipsSync && globalThis.StipsSync.popView()) return;
    window.removeEventListener('popstate', onPop);
    close(true);
  }

  function close(fromHistory) {
    if (!panel) return;
    const p = panel;
    panel = null;
    if (unwatch) unwatch();
    document.documentElement.classList.remove('stx-s-open');
    p.classList.remove('stx-s-in');
    setTimeout(() => p.remove(), 180);
    if (fromHistory !== true) {
      window.removeEventListener('popstate', onPop);
      if (globalThis.StipsSync && globalThis.StipsSync.popView() && history.state && history.state.stxSync) history.go(-2);
      else if (history.state && history.state.stxSettings) history.back();
    }
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  // ------------------------------------------------- the ways in: settings ---

  /** A copy of one of the site's own rows, so ours looks exactly like them. */
  function cleanClone(li) {
    const copy = li.cloneNode(true);
    copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    copy.querySelectorAll('.mat-ripple-element').forEach((n) => n.remove());
    copy.querySelectorAll('a').forEach((a) => {
      a.removeAttribute('href');
      a.removeAttribute('target');
      a.removeAttribute('routerlink');
      a.setAttribute('role', 'button');
      a.tabIndex = 0;
    });
    return copy;
  }

  function setLabel(a, text) {
    const mi = a.querySelector('mat-icon');
    // one of Stips's own icons, like every other row there
    if (mi) mi.textContent = 'tune';
    const holder = (mi && mi.parentNode) || a.querySelector('.mat-button-wrapper') || a;
    Array.from(holder.childNodes).forEach((n) => {
      if (n.nodeType === 3) n.remove();
    });
    holder.insertBefore(document.createTextNode(' ' + text + ' '), mi ? mi.nextSibling : null);
  }

  function onActivate(node, fn) {
    node.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      fn();
    });
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fn();
      }
    });
  }

  function addSettingsRow(list) {
    const rows = Array.from(list.children).filter((n) => n.tagName === 'LI' && !n.hasAttribute('data-stx-row'));
    const linkRow = rows.find((li) => li.querySelector('a.single-line:not(.toggle-line) mat-icon'));
    if (!linkRow) return;
    const li = cleanClone(linkRow);
    li.setAttribute('data-stx-row', 'settings');
    const a = li.querySelector('a.single-line');
    setLabel(a, 'הגדרות סטיפס++');
    a.classList.add('stx-s-entry');
    onActivate(a, () => open());
    // after Stips's own switches, before the links (download the app, contact…)
    const lastToggle = rows.filter((r) => r.querySelector('.toggle-line')).pop();
    (lastToggle || rows[rows.length - 1]).after(li);
  }

  // ------------------------------------------------ the ways in: side menu ---

  function addMenuItem(ul) {
    const items = Array.from(ul.children).filter((n) => n.tagName === 'LI' && !n.hasAttribute('data-stx-row'));
    const model = items.find((li) => /חיפוש/.test(li.textContent)) || items[items.length - 1];
    if (!model) return;
    const li = cleanClone(model);
    li.setAttribute('data-stx-row', 'menu');
    li.classList.remove('active-link');
    li.querySelectorAll('.active-link').forEach((n) => n.classList.remove('active-link'));
    const a = li.querySelector('a');
    setLabel(a, 'הגדרות סטיפס++');
    onActivate(a, () => {
      // close the side menu first (on a phone it covers the page)
      const backdrop = document.querySelector('.mat-drawer-backdrop.mat-drawer-shown');
      if (backdrop) backdrop.click();
      setTimeout(open, backdrop ? 120 : 0);
    });
    model.after(li);
  }

  function scan() {
    document.querySelectorAll('app-settings ul.action-list').forEach((list) => {
      if (!list.querySelector(':scope > [data-stx-row]')) addSettingsRow(list);
    });
    document.querySelectorAll('app-navigation-menu ul.navigation-links').forEach((ul) => {
      if (!ul.querySelector(':scope > [data-stx-row]')) addMenuItem(ul);
    });
  }

  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      scan();
    });
  }

  function start() {
    new MutationObserver((muts) => {
      for (const m of muts) {
        for (const n of m.addedNodes) {
          if (n.nodeType === 1 && !(n.closest && n.closest('[data-stx-row], [data-stx]'))) return schedule();
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
    scan();
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });

  globalThis.StipsSettingsUi = { open, close, chip, SECTIONS, rowHtml };
})();
