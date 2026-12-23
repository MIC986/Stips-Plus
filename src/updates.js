/*
 * Stips++ — updates.
 *
 *  - "What's new": the first time Stips++ runs after an update, a short card
 *    with what changed (once per version; not on the very first run, which
 *    has the welcome instead).
 *  - A new version on GitHub (checked at most once an hour, and when the app comes back): a small bar.
 *      the app:        "עדכון" downloads it and opens Android's installer
 *                      (Android installs it only if it is signed like this one);
 *      the add-on:     a link to the new version (the Chrome Web Store and
 *                      Firefox Add-ons update by themselves: no bar there);
 *      the userscript: its manager updates it (@updateURL): no bar.
 */
(function () {
  'use strict';
  if (window.top !== window || globalThis.StipsUpdates) return;
  const U = globalThis.StipsUpdateFormat;
  const S = globalThis.StipsSettings;
  if (!U) return;

  const SEEN_KEY = 'stipsPlusSeenVersion';
  const CHECK_KEY = 'stipsPlusUpdateCheck'; // { at, version, apk, page }
  const SKIP_KEY = 'stipsPlusUpdateSkip'; // a version the user said "later" to (for a day)
  const UPDATING_KEY = 'stipsPlusUpdating'; // the version an update was started to
  const INSTALL_OK_KEY = 'stipsPlusInstallOk'; // an update from the app went through once on this phone
  // at most once an hour (GitHub lets anyone ask 60 times an hour)
  const EVERY = 3600e3;

  const host = () => globalThis.StipsPlusHost || null;
  const kind = () => (host() ? host().kind : 'extension');

  function version() {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest) return chrome.runtime.getManifest().version;
    } catch (e) {
      // not the add-on
    }
    return String(window.__stipsPlusWeb || '');
  }

  /** The add-on from a store updates by itself. */
  function fromStore() {
    // After the add-on is updated or reloaded, this old copy on an open page
    // can't reach it any more ("Extension context invalidated"): every call
    // into it throws. The new copy takes over there, so this one stays quiet.
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime) {
        if (!chrome.runtime.id) return true; // cut off from the add-on: no bar from here
        const m = chrome.runtime.getManifest && chrome.runtime.getManifest();
        if (m && m.update_url) return true; // the Chrome Web Store / Edge Add-ons
      }
    } catch (e) {
      return true;
    }
    // Firefox Add-ons: its pages are moz-extension:// and it updates itself too
    try {
      return typeof browser !== 'undefined' && !!(browser && browser.runtime && browser.runtime.getURL) && /^moz-extension:/.test(browser.runtime.getURL(''));
    } catch (e) {
      return true;
    }
  }

  const readJson = (k) => {
    try {
      return JSON.parse(localStorage.getItem(k) || 'null');
    } catch (e) {
      return null;
    }
  };
  const write = (k, v) => {
    try {
      localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
    } catch (e) {
      // full
    }
  };

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const mi = (name) => `<span class="material-icons" aria-hidden="true">${name}</span>`;

  // ------------------------------------------------------- what's new ---

  /**
   * The pictures of a version's big features: each is the thing itself, small
   * and alive (a question's borders, a rating, ...), made when it comes on
   * screen. Returns { node, start, stop }, or null when it can't be shown.
   */
  function pictureOf(kind) {
    const RW = globalThis.StipsRewards;
    const still = (node) => ({ node, start() {}, stop() {} });
    const box = (cls) => {
      const n = document.createElement('div');
      n.className = cls;
      return n;
    };
    if (kind === 'rating') {
      const R = globalThis.StipsRating;
      return R && R.demo ? still(R.demo({ subject: 'הציור החדש שלי', max: 10 })) : null;
    }
    if (kind === 'question') return RW && RW.previewOf('question');
    if (kind === 'cards') return RW && RW.previewOf('qcards');
    if (kind === 'entrance') return RW && RW.previewOf('entrance');
    if (kind === 'path') {
      const RF = globalThis.StipsRewardsFormat;
      if (!RW || !RF) return null;
      const n = box('stx-up-path7');
      for (const r of RF.REWARDS.filter((x) => x.at > 1000)) {
        const c = box('stx-up-p1');
        const name = document.createElement('span');
        name.textContent = r.title;
        const at = document.createElement('b');
        at.textContent = r.at.toLocaleString('en-US');
        c.append(RW.thumbOf(r.id), at, name);
        n.appendChild(c);
      }
      return still(n);
    }
    if (kind === 'backgrounds') {
      const A = globalThis.StipsProfileAnim;
      if (!A) return null;
      const n = box('stx-up-bgs');
      for (const id of [100, 115, 142, 202]) {
        const c = document.createElement('canvas');
        c.width = 380;
        c.height = 170;
        A.paint(id, c, 7);
        n.appendChild(c);
      }
      return still(n);
    }
    return null;
  }

  function whatsNew(force) {
    const now = version();
    if (!U.parse(now)) return;
    const seen = localStorage.getItem(SEEN_KEY);
    if (!force && (!seen || seen === now || !U.newer(now, seen))) return write(SEEN_KEY, now);
    if (!force && S && !S.on('whatsNewPopup')) return write(SEEN_KEY, now);
    if (document.documentElement.classList.contains('stx-ob-open')) return setTimeout(() => whatsNew(force), 3000);
    const story = U.story(now); // this version, then the small ones before it
    write(SEEN_KEY, now);
    if (!story.length || document.querySelector('.stx-up-scrim')) return; // one at a time
    const scrim = document.createElement('div');
    scrim.className = 'stx-up-scrim';
    const big = story.some((s) => s.notes.some((n) => n[3]));
    scrim.innerHTML =
      '<div class="stx-up-card' + (big ? ' stx-up-big' : '') + '" role="dialog" aria-modal="true" aria-labelledby="stx-up-title">' +
      '<div class="stx-up-head"><div class="stx-up-title" id="stx-up-title">מה חדש בסטיפס++</div>' +
      '<div class="stx-up-sub">גרסה ' + esc(now) + '</div></div>' +
      '<ul class="stx-up-list" data-stx-raw>' +
      story.map(({ version: v, notes }, k) => (story.length > 1 ? '<li class="stx-up-ver"><b>' + (k ? 'גרסה ' : 'חדש בגרסה ') + esc(v) + '</b></li>' : '') + notes.map(([icon, title, line, pic], i) =>
        (big && !pic && i && notes[i - 1][3] ? '<li class="stx-up-also">ועוד</li>' : '') +
        '<li' + (pic ? ' class="stx-up-feat"><div class="stx-up-pic" data-pic="' + esc(pic) + '" aria-hidden="true"></div><div class="stx-up-row">' : '>') +
        mi(icon) + '<div class="stx-up-words"><b>' + esc(title) + '</b><span>' + esc(line) + '</span></div>' + (pic ? '</div>' : '') + '</li>').join('')).join('') +
      '</ul>' +
      '<div class="stx-up-actions"><a class="stx-up-more" target="_blank" rel="noopener" href="' + esc(U.RELEASES + '/tag/v' + now) + '">כל השינויים</a>' +
      '<button type="button" class="stx-up-ok">הבנתי</button></div>' +
      '</div>';
    // pictures are made as they come near, and only move while they're on screen
    const pics = new Map();
    const near = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          if (e.isIntersecting && !pics.has(e.target)) {
            let p = null;
            try {
              p = pictureOf(e.target.dataset.pic);
            } catch (err) {
              // the words say it all
            }
            pics.set(e.target, p);
            if (p) e.target.appendChild(p.node);
            else e.target.remove();
          }
          const p = pics.get(e.target);
          if (p) p[e.isIntersecting ? 'start' : 'stop']();
        }
      },
      { root: scrim, rootMargin: '60px' }
    );
    const close = () => {
      near.disconnect();
      for (const p of pics.values()) if (p) p.stop();
      scrim.classList.remove('stx-up-in');
      document.removeEventListener('keydown', onKey, true);
      setTimeout(() => scrim.remove(), 200);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') close();
    };
    scrim.addEventListener('click', (e) => {
      if (e.target === scrim || e.target.closest('.stx-up-ok')) close();
    });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(scrim);
    requestAnimationFrame(() => scrim.classList.add('stx-up-in'));
    scrim.querySelector('.stx-up-ok').focus({ preventScroll: true });
    for (const n of scrim.querySelectorAll('.stx-up-pic')) near.observe(n);
  }

  // ----------------------------------------------------- new version ---

  async function latest(force) {
    const last = readJson(CHECK_KEY);
    if (!force && last && Date.now() - last.at < EVERY) return last;
    // GitHub's public API (anyone may read it, no cookies, nothing of yours is sent)
    const r = await fetch(U.LATEST_API, { credentials: 'omit', cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error('http ' + r.status);
    const rel = U.release(await r.json());
    const out = Object.assign({ at: Date.now() }, rel || {});
    write(CHECK_KEY, out);
    return out;
  }

  let bar = null;
  function showBar(rel) {
    if (bar || !document.body) return;
    // not over the app's welcome: once it's closed
    if (document.documentElement.classList.contains('stx-ob-open')) {
      window.addEventListener('stx:onboarded', () => setTimeout(() => showBar(rel), 1500), { once: true });
      return;
    }
    const app = kind() === 'app';
    bar = document.createElement('div');
    bar.className = 'stx-up-bar';
    bar.setAttribute('role', 'status');
    bar.innerHTML =
      '<div class="stx-up-bar-text"><b>גרסה חדשה של סטיפס++ (' + esc(rel.version) + ')</b><span>' + (app ? 'ההתקנה לוקחת כמה שניות' : 'מה חדש ואיך מעדכנים, בעמוד הגרסה') + '</span></div>' +
      '<button type="button" class="stx-up-go">' + (app ? 'עדכון' : 'להורדה') + '</button>' +
      '<button type="button" class="stx-up-later" title="אחר כך" aria-label="אחר כך">' + mi('close') + '</button>';
    bar.querySelector('.stx-up-later').addEventListener('click', () => {
      write(SKIP_KEY, { version: rel.version, at: Date.now() });
      hideBar();
    });
    bar.querySelector('.stx-up-go').addEventListener('click', () => {
      hideBar();
      install(rel);
    });
    document.body.appendChild(bar);
    requestAnimationFrame(() => bar && bar.classList.add('stx-up-in'));
  }

  // ------------------------------------------------- installing (the app) ---
  //
  // One window from "עדכון" until Android's own question: it says what comes
  // next and covers the page, so a tap meant for Stips can't land on Android's
  // question the moment it shows up (a tap outside it cancels it).

  const device = () => (host() && host().device) || {};
  // Samsung's Auto Blocker (One UI 6, Android 14+) refuses apps that aren't
  // from a store, and there is no way for an app to read whether it's on
  const maybeAutoBlocker = () => !!device().samsung && Number(device().sdk) >= 34;

  let flow = null; // { scrim, rel, state }

  const AB_STEPS = 'הגדרות ← אבטחה ופרטיות ← <b><bdi>Auto Blocker</bdi></b> ← כיבוי';
  const PP_HINT = 'אם <bdi>Android</bdi> כותב <b>"אפליקציה מזיקה נחסמה"</b>: <b>פרטים נוספים</b> ← <b>להתקין בכל זאת</b>. זה קורה לכל אפליקציה שלא מגיעה מ-<bdi>Google Play</bdi>.';

  function view(state) {
    const v = flow && flow.rel ? flow.rel.version : '';
    const btn = (act, text, main) => '<button type="button" class="' + (main ? 'stx-up-ok' : 'stx-up-more') + '" data-act="' + act + '">' + text + '</button>';
    const wait = '<div class="stx-up-wait"><span class="stx-up-spin" aria-hidden="true"></span>';
    switch (state) {
      case 'autoblocker':
        return {
          title: 'לפני העדכון',
          body:
            '<p>בטלפוני <bdi>Galaxy</bdi> יש הגדרה בשם <b><bdi>Auto Blocker</bdi></b>. כשהיא דלוקה, היא חוסמת כל התקנה שלא מגיעה מ-<bdi>Google Play</bdi> או מ-<bdi>Galaxy Store</bdi>, גם עדכון של סטיפס++, ואז ההורדה פשוט "מבוטלת".</p>' +
            '<p>אם היא דלוקה אצלך, צריך לכבות אותה לפני העדכון (אפשר להדליק שוב אחרי):</p>' +
            '<p class="stx-up-path">' + AB_STEPS + '</p>',
          actions: btn('settings', 'לפתיחת ההגדרות') + btn('go', 'כבוי, לעדכן', true),
        };
      case 'downloading':
      case 'installing':
        return {
          title: state === 'downloading' ? 'מוריד את העדכון…' : 'מכין את ההתקנה…',
          body: wait + '<p><b>עוד רגע <bdi>Android</bdi> ישאל אם להתקין.</b> כדאי לא לגעת במסך עד שהשאלה מופיעה.</p></div><p class="stx-up-note">' + PP_HINT + '</p>',
          actions: '',
        };
      case 'asking':
        return {
          title: 'Android שואל אם להתקין',
          body: '<p>לוחצים <b>עדכון</b> (או <b>התקנה</b>) בחלון של <bdi>Android</bdi>. סטיפס++ ייפתח מחדש בגרסה ' + esc(v) + '.</p><p class="stx-up-note">' + PP_HINT + '</p>',
          actions: btn('close', 'סגירה'),
        };
      case 'cancelled':
      case 'blocked':
      case 'failed': {
        const ab = maybeAutoBlocker();
        const why =
          state === 'failed'
            ? '<p>משהו השתבש בהורדה או בהתקנה. בדרך כלל זה עובר בניסיון נוסף.</p>'
            : state === 'blocked'
              ? '<p>הטלפון חסם את ההתקנה.</p>'
              : '<p>ההתקנה בוטלה. אם לא ביטלת אותה בעצמך, אולי נגיעה במסך סגרה את השאלה של <bdi>Android</bdi>.</p>';
        return {
          title: state === 'cancelled' ? 'ההתקנה בוטלה' : 'העדכון לא הותקן',
          body: why + (ab && state !== 'failed' ? '<p>בטלפוני <bdi>Galaxy</bdi>, הסיבה הנפוצה היא <b><bdi>Auto Blocker</bdi></b>. אם הוא דלוק, צריך לכבות אותו:</p><p class="stx-up-path">' + AB_STEPS + '</p>' : ''),
          actions: (ab && state !== 'failed' ? btn('settings', 'לפתיחת ההגדרות') : btn('close', 'סגירה')) + btn('go', 'לנסות שוב', true),
        };
      }
      case 'same':
        return { title: 'כבר מעודכן', body: '<p>יש לך כבר את הגרסה הכי חדשה של סטיפס++.</p>', actions: btn('close', 'הבנתי', true) };
      default:
        return null;
    }
  }

  function show(state) {
    if (!flow) return;
    const v = view(state);
    if (!v) return;
    flow.state = state;
    const card = flow.scrim.querySelector('.stx-up-card');
    card.querySelector('.stx-up-title').textContent = v.title;
    card.querySelector('.stx-up-body').innerHTML = v.body;
    const acts = card.querySelector('.stx-up-actions');
    acts.innerHTML = v.actions;
    acts.hidden = !v.actions;
    const main = acts.querySelector('.stx-up-ok');
    if (main) main.focus();
  }

  function closeFlow() {
    if (!flow) return;
    const s = flow.scrim;
    flow = null;
    s.classList.remove('stx-up-in');
    setTimeout(() => s.remove(), 200);
  }

  function startInstall() {
    if (!flow) return;
    write(UPDATING_KEY, flow.rel.version);
    show('downloading');
    host().tell({ t: 'update', url: flow.rel.apk, version: flow.rel.version });
  }

  /** "עדכון": in the app, the steps above; elsewhere, the version's page. */
  function install(rel) {
    if (!rel) return;
    const h = host();
    if (!(kind() === 'app' && rel.apk && h && h.tell)) {
      window.open(rel.page || U.RELEASES, '_blank', 'noopener');
      return;
    }
    if (flow) return;
    const scrim = document.createElement('div');
    scrim.className = 'stx-up-scrim stx-up-flow';
    scrim.innerHTML =
      '<div class="stx-up-card" role="dialog" aria-modal="true" aria-labelledby="stx-up-ftitle">' +
      '<div class="stx-up-head"><div class="stx-up-title" id="stx-up-ftitle"></div><div class="stx-up-sub">סטיפס++ ' + esc(rel.version) + '</div></div>' +
      '<div class="stx-up-body" aria-live="polite"></div>' +
      '<div class="stx-up-actions"></div></div>';
    // taps on the dark part do nothing: that's the point
    scrim.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'go') startInstall();
      else if (b.dataset.act === 'settings') h.tell({ t: 'security-settings' });
      else if (b.dataset.act === 'close') closeFlow();
    });
    document.body.appendChild(scrim);
    flow = { scrim, rel, state: '' };
    requestAnimationFrame(() => scrim.classList.add('stx-up-in'));
    if (maybeAutoBlocker() && !localStorage.getItem(INSTALL_OK_KEY)) show('autoblocker');
    else startInstall();
  }

  // the app tells how the update goes
  window.addEventListener('stx:update-status', (e) => {
    if (flow) show(e.detail);
  });

  function hideBar() {
    if (!bar) return;
    const b = bar;
    bar = null;
    b.classList.remove('stx-up-in');
    setTimeout(() => b.remove(), 250);
  }

  async function check(force) {
    if (!force && S && !S.on('updateCheck')) return null;
    const k = kind();
    if (k === 'userscript' || (k === 'extension' && fromStore())) return null;
    const now = version();
    let rel;
    try {
      rel = await latest(force);
    } catch (e) {
      return null; // offline, or GitHub said no: next time
    }
    if (!rel || !rel.version || !U.newer(rel.version, now)) return rel;
    const skip = readJson(SKIP_KEY);
    if (!force && skip && skip.version === rel.version && Date.now() - skip.at < 24 * 3600e3) return rel;
    if (k === 'app' && !rel.apk) return rel; // nothing for the app in it
    showBar(rel);
    return rel;
  }

  /** "לבדוק עכשיו" in the settings: { state: 'new'|'latest'|'store'|'script'|'error', rel } */
  async function checkNow() {
    const k = kind();
    if (k === 'userscript') return { state: 'script' };
    if (k === 'extension' && fromStore()) return { state: 'store' };
    let rel;
    try {
      rel = await latest(true);
    } catch (e) {
      return { state: 'error' };
    }
    if (!rel || !rel.version) return { state: 'error' };
    if (!U.newer(rel.version, version()) || (k === 'app' && !rel.apk)) return { state: 'latest', rel };
    return { state: 'new', rel };
  }

  globalThis.StipsUpdates = { check, checkNow, install, whatsNew, version };

  // came back after an update from the app: it works on this phone
  try {
    const was = localStorage.getItem(UPDATING_KEY);
    if (was && U.parse(version()) && !U.newer(was, version())) {
      write(INSTALL_OK_KEY, '1');
      localStorage.removeItem(UPDATING_KEY);
    }
  } catch (e) {
    // no storage
  }

  // Remember the version at once. Someone who already had Stips++ (from before
  // this was kept) gets "what's new"; someone new gets the welcome instead.
  try {
    if (!localStorage.getItem(SEEN_KEY) && U.parse(version())) {
      write(SEEN_KEY, localStorage.getItem('stipsPlusOnboarded') ? '0.0.0' : version());
    }
  } catch (e) {
    // no storage
  }

  function start() {
    // after the page has settled: never in the way of Stips loading
    setTimeout(() => {
      whatsNew(false);
      check(false);
    }, 4000);
  }
  // the app is usually brought back, not opened fresh: look again then too
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') setTimeout(() => check(false), 1500);
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
