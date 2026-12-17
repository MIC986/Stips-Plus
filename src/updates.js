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
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest) {
        const m = chrome.runtime.getManifest();
        if (m.update_url) return true; // the Chrome Web Store / Edge Add-ons
      }
    } catch (e) {
      // ignore
    }
    // Firefox Add-ons: its pages are moz-extension:// and it updates itself too
    return typeof browser !== 'undefined' && !!(browser.runtime && browser.runtime.getURL) && /^moz-extension:/.test(browser.runtime.getURL(''));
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

  function whatsNew(force) {
    const now = version();
    if (!U.parse(now)) return;
    const seen = localStorage.getItem(SEEN_KEY);
    if (!force && (!seen || seen === now || !U.newer(now, seen))) return write(SEEN_KEY, now);
    if (document.documentElement.classList.contains('stx-ob-open')) return setTimeout(() => whatsNew(force), 3000);
    const notes = U.NOTES[now];
    write(SEEN_KEY, now);
    if (!notes || document.querySelector('.stx-up-scrim')) return; // one at a time
    const scrim = document.createElement('div');
    scrim.className = 'stx-up-scrim';
    scrim.innerHTML =
      '<div class="stx-up-card" role="dialog" aria-modal="true" aria-labelledby="stx-up-title">' +
      '<div class="stx-up-head"><div class="stx-up-title" id="stx-up-title">מה חדש בסטיפס++</div>' +
      '<div class="stx-up-sub">גרסה ' + esc(now) + '</div></div>' +
      '<ul class="stx-up-list" data-stx-raw>' +
      notes.map(([icon, title, line]) => '<li>' + mi(icon) + '<div><b>' + esc(title) + '</b><span>' + esc(line) + '</span></div></li>').join('') +
      '</ul>' +
      '<div class="stx-up-actions"><a class="stx-up-more" target="_blank" rel="noopener" href="' + esc(U.RELEASES + '/tag/v' + now) + '">כל השינויים</a>' +
      '<button type="button" class="stx-up-ok">הבנתי</button></div>' +
      '</div>';
    const close = () => {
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
    scrim.querySelector('.stx-up-ok').focus();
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
      if (app && rel.apk && host().tell) {
        host().tell({ t: 'update', url: rel.apk, version: rel.version });
        const s = bar.querySelector('.stx-up-bar-text span');
        s.textContent = 'מוריד… אחר כך Android ישאל אם להתקין';
        bar.querySelector('.stx-up-go').disabled = true;
      } else {
        window.open(rel.page || U.RELEASES, '_blank', 'noopener');
        hideBar();
      }
    });
    document.body.appendChild(bar);
    requestAnimationFrame(() => bar && bar.classList.add('stx-up-in'));
  }

  // the app tells how the update goes
  window.addEventListener('stx:update-status', (e) => {
    if (!bar) return;
    const t = bar.querySelector('.stx-up-bar-text span');
    const go = bar.querySelector('.stx-up-go');
    const say = {
      downloading: 'מוריד…',
      installing: 'Android שואל אם להתקין',
      failed: 'לא הצליח. אפשר לנסות שוב',
      cancelled: 'ההתקנה בוטלה',
      same: 'כבר מעודכן',
    }[e.detail];
    if (say) t.textContent = say;
    go.disabled = e.detail === 'downloading' || e.detail === 'installing';
    if (e.detail === 'same') setTimeout(hideBar, 2000);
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

  globalThis.StipsUpdates = { check, whatsNew, version };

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
