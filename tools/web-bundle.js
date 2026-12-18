// Builds the add-on as one script for places that aren't browser add-ons:
// the Stips++ Android app and the userscript (Safari on iPhone / iPad / Mac with
// the free "Userscripts" app, or Tampermonkey anywhere).
//
// The same files the manifest lists, in the same order:
//   - the "document_start" scripts run at once, the others when the page is ready;
//   - the CSS goes in first, so Stips's own styles still win a tie, as with the add-on;
//   - the background worker (it reads image pages on ibb.co / postimg.cc) runs in
//     the page too, and asks the app / the userscript for those pages.
// Everything runs in the page's own world. Each file keeps to itself (they are all
// wrapped in a function, and talk through window.Stips*), so nothing changes for them.
//
// The place gives a window.StipsPlusHost (see the userscript below, and the app's
// part inside the bundle): { kind, fetchText(url) -> {status, body}, saveFile?, printHtml? }.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

// Other sites the page may ask the app / userscript to read (GET, no cookies).
const READ_RX = '^https://(?:ibb\\.co|postimg\\.cc|api\\.streamable\\.com|(?:www\\.)?tenor\\.com)/';

function parts() {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const seen = new Set();
  const early = [];
  const late = [];
  const css = [];
  // document_start lists first, so a file in both runs early (settings.js)
  const start = (cs) => (cs.run_at === 'document_start' ? 0 : 1);
  for (const cs of m.content_scripts.slice().sort((a, b) => start(a) - start(b))) {
    const list = cs.run_at === 'document_start' ? early : late;
    for (const f of cs.js || []) if (!seen.has(f) && seen.add(f)) list.push(f);
    for (const c of cs.css || []) if (!css.includes(c)) css.push(c);
  }
  return { version: m.version, early, late, css, background: m.background.service_worker || m.background.scripts[0] };
}

const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^﻿/, '');
const wrap = (f) => `  run(${JSON.stringify(f)}, function (chrome) {\n${read(f)}\n  });\n`;

/** The page part: the same for the app and the userscript. */
function bundle() {
  const p = parts();
  const css = p.css.map((c) => '/* ' + c + ' */\n' + read(c)).join('\n');
  return `/* Stips++ ${p.version} for the Stips++ app and the userscript. Made by tools/build.js from src/: don't edit. */
(function () {
  'use strict';
  if (window.top !== window || window.__stipsPlusWeb) return;
  if (!/^(?:www\\.)?stips\\.co\\.il$/.test(location.hostname)) return;
  window.__stipsPlusWeb = ${JSON.stringify(p.version)};

  // ------------------------------------------------- the app's part (Android) ---
  // The app gives "StipsPlusNative" to stips.co.il only. Messages are JSON.
  const N = window.StipsPlusNative;
  if (N && !window.StipsPlusHost) {
    const waiting = new Map();
    let next = 1;
    N.addEventListener('message', (e) => {
      let d = null;
      try {
        d = JSON.parse(e.data);
      } catch (x) {
        return;
      }
      if (d && d.t === 'gif' && window.StipsGifs) return window.StipsGifs.gifFromOutside(d.url, d.title);
      const w = d && waiting.get(d.id);
      if (w) {
        waiting.delete(d.id);
        w(d);
      }
    });
    const tell = (msg) => N.postMessage(JSON.stringify(msg));
    const ask = (msg) =>
      new Promise((ok) => {
        const id = next++;
        waiting.set(id, ok);
        tell(Object.assign({ id }, msg));
        setTimeout(() => waiting.delete(id) && ok({ status: 0, body: '' }), 20000);
      });
    window.StipsPlusHost = {
      kind: 'app',
      device: window.__stxDevice || {},
      fetchText: (url) => ask({ t: 'fetch', url }),
      saveFile: (blob, name) =>
        new Promise((ok) => {
          const r = new FileReader();
          r.onload = () => {
            tell({ t: 'save', name, type: blob.type || 'application/octet-stream', data: String(r.result).split(',')[1] || '' });
            ok();
          };
          r.onerror = () => ok();
          r.readAsDataURL(blob);
        }),
      printHtml: (html) => tell({ t: 'print', html }),
      tell,
    };
    // the status bar takes the colors of Stips's top bar (and of the theme)
    let colors = '';
    const report = () => {
      const bar = document.querySelector('.navigation-topbar mat-toolbar, .navigation-topbar');
      const b = bar ? getComputedStyle(bar).backgroundColor : '';
      const bg = document.body ? getComputedStyle(document.body).backgroundColor : '';
      if (b + bg !== colors && b) {
        colors = b + bg;
        tell({ t: 'colors', bar: b, bg });
      }
    };
    // "ready" once Stips has drawn something (the app shows its own splash until then)
    const ready = () => {
      let n = 0;
      const t = setInterval(() => {
        if (document.querySelector('.navigation-topbar, app-root > *') || ++n > 60) {
          clearInterval(t);
          report();
          tell({ t: 'ready' });
          setInterval(report, 1500);
        }
      }, 100);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, { once: true });
    else ready();
  }

  const HOST = window.StipsPlusHost || {};
  const READ = new RegExp(${JSON.stringify(READ_RX)});

  // ---------------------------------------- the background worker, in the page ---
  function hostFetch(url) {
    if (!READ.test(String(url)) || !HOST.fetchText) return Promise.reject(new Error('Stips++: no reading ' + url));
    return Promise.resolve(HOST.fetchText(String(url))).then((r) => {
      const body = String((r && r.body) || '');
      const status = Number(r && r.status) || 0;
      return { ok: status >= 200 && status < 300, status, text: () => Promise.resolve(body), json: () => Promise.resolve(JSON.parse(body)) };
    });
  }
  let onMessage = null;
  const background = { runtime: { onMessage: { addListener: (fn) => (onMessage = fn) } } };
  // what the page scripts see as "chrome" (only media.js asks; threads.js keeps to localStorage)
  const page = {
    runtime: {
      id: 'stips-plus-web',
      lastError: undefined,
      sendMessage(msg, cb) {
        if (!onMessage || !HOST.fetchText) return cb && cb(null);
        onMessage(msg, {}, (r) => cb && cb(r));
      },
    },
  };

  function run(name, fn) {
    try {
      fn.call(window, page);
    } catch (e) {
      console.error('Stips++ (' + name + '):', e);
    }
  }

  // ------------------------------------------------------------------- CSS ---
  const CSS = ${JSON.stringify(css)};
  function addCss() {
    const root = document.documentElement;
    if (!root) return requestAnimationFrame(addCss);
    if (document.getElementById('stips-plus-css')) return;
    const st = document.createElement('style');
    st.id = 'stips-plus-css';
    st.textContent = CSS;
    root.insertBefore(st, root.firstChild);
  }
  addCss();

  // ------------------------------------------------------------- scripts ---
  (function (chrome, fetch) {
${read(p.background)}
  })(background, hostFetch);

${p.early.map(wrap).join('')}
  function late() {
${p.late.map(wrap).join('')}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', late, { once: true });
  else late();
})();
`;
}

/** The userscript: the bundle, put in the page; other sites are read here (GM.xmlHttpRequest). */
function userscript() {
  const p = parts();
  const page = `(function () {
  // the userscript reads other sites for the page (images on ibb.co / postimg.cc, Tenor GIF pages)
  if (window.StipsPlusHost) return;
  const waiting = new Map();
  let next = 1;
  window.addEventListener('stx:host-done', (e) => {
    let d = null;
    try { d = JSON.parse(e.detail); } catch (x) { return; }
    const w = d && waiting.get(d.id);
    if (w) { waiting.delete(d.id); w(d); }
  });
  window.StipsPlusHost = {
    kind: 'userscript',
    fetchText: (url) => new Promise((ok) => {
      const id = next++;
      waiting.set(id, ok);
      window.dispatchEvent(new CustomEvent('stx:host-fetch', { detail: JSON.stringify({ id, url }) }));
      setTimeout(() => waiting.delete(id) && ok({ status: 0, body: '' }), 20000);
    }),
  };
})();
` + bundle();
  return `// ==UserScript==
// @name         Stips++
// @name:he      סטיפס++
// @namespace    https://github.com/stips-plus
// @version      ${p.version}
// @updateURL    https://github.com/MIC986/Stips-Plus/releases/latest/download/stips-plus.user.js
// @downloadURL  https://github.com/MIC986/Stips-Plus/releases/latest/download/stips-plus.user.js
// @description  Stips++ for Safari (iPhone, iPad, Mac) and other browsers: replies, mentions, emoji, GIFs, themes, exact times and more on stips.co.il.
// @description:he  סטיפס++ לספארי (אייפון, אייפד, מק) ולדפדפנים אחרים: תגובה לתגובה, תיוג, אימוג'י, גיפים, ערכות נושא, שעות מדויקות ועוד.
// @match        https://stips.co.il/*
// @match        https://www.stips.co.il/*
// @run-at       document-start
// @inject-into  content
// @noframes
// @grant        GM.xmlHttpRequest
// @grant        GM_xmlhttpRequest
// @connect      ibb.co
// @connect      postimg.cc
// @connect      api.streamable.com
// @connect      tenor.com
// ==/UserScript==

/* Made by tools/build.js from the add-on's files: don't edit. */
(function () {
  'use strict';
  const READ = new RegExp(${JSON.stringify(READ_RX)});
  const gm =
    (typeof GM !== 'undefined' && GM && GM.xmlHttpRequest) ||
    (typeof GM_xmlhttpRequest !== 'undefined' ? GM_xmlhttpRequest : null);
  const done = (id, status, body) =>
    window.dispatchEvent(new CustomEvent('stx:host-done', { detail: JSON.stringify({ id, status, body }) }));
  window.addEventListener('stx:host-fetch', (e) => {
    let d = null;
    try { d = JSON.parse(e.detail); } catch (x) { return; }
    if (!d || !READ.test(String(d.url)) || !gm) return d && done(d.id, 0, '');
    try {
      gm({
        method: 'GET',
        url: d.url,
        anonymous: true,
        timeout: 15000,
        onload: (r) => done(d.id, r.status, String(r.responseText || '').slice(0, 400000)),
        onerror: () => done(d.id, 0, ''),
        ontimeout: () => done(d.id, 0, ''),
      });
    } catch (x) {
      done(d.id, 0, '');
    }
  });
  const s = document.createElement('script');
  s.textContent = ${JSON.stringify(page)};
  (document.head || document.documentElement).appendChild(s);
  s.remove();
})();
`;
}

module.exports = { bundle, userscript, parts, READ_RX };
