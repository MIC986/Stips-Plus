/*
 * Stips++ — the settings, in one place.
 *
 * Every switch of the add-on lives here, so the settings panel (settings-ui.js)
 * and the app's first-run setup can show all of them, and each part of the
 * add-on asks here whether it is on:
 *
 *   StipsSettings.get('times')            -> true / false / a value
 *   StipsSettings.set('times', false)
 *   StipsSettings.watch('times', fn)      fn(value) whenever it changes (any tab)
 *
 * Kept in localStorage ("stipsPlusSettings"), which the page, the content
 * scripts and the app share. A few settings are older and kept where they
 * always were (GIFs, votes, theme), so nobody loses them: get/set read and
 * write those keys directly, and tell their modules as if another tab had
 * changed them.
 *
 * <html data-stx-off="times limit ..."> lists the parts that are off, so CSS
 * can hide what is already drawn.
 */
(function () {
  'use strict';
  if (globalThis.StipsSettings) return;

  const KEY = 'stipsPlusSettings';
  // phones start without the floating theme button (the screen is small)
  const PHONE = (() => {
    try {
      return /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent) || matchMedia('(hover: none) and (pointer: coarse)').matches;
    } catch (e) {
      return false;
    }
  })();

  // key: [default, where] — where is KEY unless it is an older place
  const DEFS = {
    // look
    theme: ['default', { key: 'stipsPlusTheme', raw: true }],
    themeButton: [!PHONE, { key: 'stipsPlusThemeButton', raw: true, on: 'on', off: 'off' }],
    logoMark: [true],
    // questions and answers
    times: [false],
    limit: [true],
    votesSplit: [false, { key: 'stipsPlusVoteSettings', field: 'mode', on: 'detail', off: 'net' }],
    votesShare: [false], // "96%" next to the score: off at first
    threads: [true],
    polls: [true], // "הוספת סקר" when asking; questions with a poll: vote and see the results
    ratings: [true], // "הוספת דירוג" when asking; questions with a rating: rate and see the results
    questionLooks: [true], // borders and wallpapers people gave their questions (question-look.js)
    questionThemes: [true], // a question's own theme while it is open
    questionStep: [true], // the step "how will it look" when asking, for who has the reward
    newMarks: [true],
    savedItems: [true], // "שמירה" in the arrow of a question / answer, and שאלות > שלי > שמרתי (lists.js)
    noAnswersTab: [true], // the "ללא תשובות" tab next to "חדשות"
    pinnedMark: [true], // the pin of questions you pinned, in green
    // messages
    chatReply: [true], // reply to one message, with a quote of it (chat-reply.js)
    // the app only (quick.js)
    swipeReply: [true], // swipe an answer to reply to it
    swipeSide: ['right'], // 'right' | 'left'
    doubleTapPin: [true], // double tap a question to pin it
    // live
    liveQuestions: [true],
    liveAnswers: [true],
    livePen: [true],
    liveNotifications: [true], // new notifications come into the "עדכונים" screen while it's open
    liveSeenRead: [false], // a new answer you saw live: its notification counts as read (page-hook.js)
    liveCounts: [true], // answers, pins, likes and "5 דקות" keep up by themselves
    liveMode: ['auto'], // 'auto': new posts slide in by themselves; 'button': "N new" button first
    liveEvery: ['normal'], // how often to look: 'fast' | 'normal' | 'saver'
    updateCheck: [true], // a new version on GitHub: say so (updates.js)
    whatsNewPopup: [true], // after an update: the "what's new" window, once
    // gifs and media
    gifs: [true, { key: 'stipsPlusGifSettings', field: 'gifs' }],
    stickers: [true, { key: 'stipsPlusGifSettings', field: 'stickers' }],
    autoplay: ['auto', { key: 'stipsPlusGifSettings', field: 'autoplay' }],
    gifButton: [true],
    richBox: [true],
    media: [true],
    mediaVideos: [true],
    // people
    mentions: [true],
    looks: [true],
    looksInPosts: [true],
    profileThemes: [true], // a profile's own theme (a reward) while it is open
    profileCards: [true], // questions and answers as cards in a profile's description
    profileEntrance: [true], // a profile comes in with its owner's entrance (a reward) when it opens
    // tools
    exportButton: [true],
    thanksTools: [true],
  };

  // the parts that <html data-stx-off> lists when they are off
  const CSS_FLAGS = ['logoMark', 'times', 'limit', 'votesShare', 'threads', 'newMarks', 'gifButton', 'media', 'mediaVideos', 'looks', 'looksInPosts', 'exportButton', 'thanksTools', 'mentions', 'polls', 'ratings', 'savedItems', 'pinnedMark', 'chatReply'];

  function readJson(key) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || 'null');
      return v && typeof v === 'object' ? v : {};
    } catch (e) {
      return {};
    }
  }
  function writeRaw(key, value) {
    try {
      const old = localStorage.getItem(key);
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
      // the older modules listen for "storage", which a tab doesn't get for its own changes
      if (old !== value) {
        try {
          window.dispatchEvent(new StorageEvent('storage', { key, oldValue: old, newValue: value, storageArea: localStorage }));
        } catch (e) {
          /* very old browser */
        }
      }
    } catch (e) {
      /* full or blocked: it just won't be kept */
    }
  }

  function get(name) {
    const def = DEFS[name];
    if (!def) return undefined;
    const [fallback, where] = def;
    if (!where) {
      const all = readJson(KEY);
      return name in all ? all[name] : fallback;
    }
    if (where.raw) {
      let v = null;
      try {
        v = localStorage.getItem(where.key);
      } catch (e) {
        /* blocked */
      }
      if (v == null) return fallback;
      if ('on' in where) return v !== where.off;
      return v;
    }
    const obj = readJson(where.key);
    if (!(where.field in obj)) return fallback;
    const v = obj[where.field];
    if ('on' in where) return v === where.on;
    return v;
  }

  function set(name, value) {
    const def = DEFS[name];
    if (!def) return;
    const where = def[1];
    if (!where) {
      const all = readJson(KEY);
      if (value === def[0]) delete all[name];
      else all[name] = value;
      writeRaw(KEY, JSON.stringify(all));
    } else if (where.raw) {
      writeRaw(where.key, 'on' in where ? (value ? where.on : where.off) : value);
    } else {
      const obj = readJson(where.key);
      obj[where.field] = 'on' in where ? (value ? where.on : where.off) : value;
      writeRaw(where.key, JSON.stringify(obj));
    }
    changed(name);
  }

  /** Puts every setting back as it came (theme included). */
  function reset() {
    for (const name of Object.keys(DEFS)) if (get(name) !== DEFS[name][0]) set(name, DEFS[name][0]);
  }

  // ---------------------------------------------------------- listeners ---

  const watchers = new Map(); // name -> Set(fn)
  const last = {};
  for (const name of Object.keys(DEFS)) last[name] = get(name);

  function watch(name, fn) {
    if (!watchers.has(name)) watchers.set(name, new Set());
    watchers.get(name).add(fn);
    return () => watchers.get(name).delete(fn);
  }

  function changed(name) {
    const v = get(name);
    if (v === last[name]) return;
    last[name] = v;
    const set = watchers.get(name);
    if (set) set.forEach((fn) => {
      try {
        fn(v);
      } catch (e) {
        console.error('Stips++ setting', name, e);
      }
    });
    (watchers.get('*') || []).forEach((fn) => fn(name, v));
    paintFlags();
  }

  window.addEventListener('storage', (e) => {
    if (e.storageArea && e.storageArea !== localStorage) return;
    for (const name of Object.keys(DEFS)) changed(name);
  });

  function paintFlags() {
    const root = document.documentElement;
    if (!root) {
      // the app can start before the page has its <html> element
      const mo = new MutationObserver(() => {
        if (!document.documentElement) return;
        mo.disconnect();
        paintFlags();
      });
      mo.observe(document, { childList: true });
      return;
    }
    const off = CSS_FLAGS.filter((n) => get(n) === false).join(' ');
    if (off) root.setAttribute('data-stx-off', off);
    else root.removeAttribute('data-stx-off');
  }
  paintFlags();

  globalThis.StipsSettings = {
    KEY,
    DEFS,
    get,
    set,
    reset,
    watch,
    on: (name) => get(name) !== false,
    defaultOf: (name) => (DEFS[name] ? DEFS[name][0] : undefined),
  };
})();
