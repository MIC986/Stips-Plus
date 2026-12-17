/*
 * Stips++ — export and copy a whole question.
 *
 * A button on every question opens a window: pick a format (text, for AI,
 * Markdown, TXT, JSON, CSV, HTML, PDF, image), choose what goes in, see the
 * result as it will be, then copy it or save it. The discussion is read from
 * Stips's own API (the same answers the page shows, two or three requests),
 * through the extension's request guard (net.js). See export-format.js for
 * what each format holds.
 */
(function () {
  'use strict';
  if (window.top !== window) return;

  const X = globalThis.StipsExportFormat;
  const T = globalThis.StipsThreads;
  if (!X || globalThis.__stipsPlusExport) return;
  globalThis.__stipsPlusExport = true;

  const NET = globalThis.StipsNet || { fetch: (u, o) => fetch(u, o), pausedFor: () => 0 };
  const OPT_KEY = 'stipsPlusExport';

  const svg = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + d + '"/></svg>';
  const P_EXPORT = 'M16 5l-1.42 1.42-1.59-1.59V16h-1.98V4.83L9.42 6.42 8 5l4-4 4 4zm4 5v11c0 1.1-.9 2-2 2H6a2 2 0 0 1-2-2V10c0-1.11.89-2 2-2h3v2H6v11h12V10h-3V8h3a2 2 0 0 1 2 2z';
  const P_CLOSE = 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z';
  const P_COPY = 'M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z';
  const P_SAVE = 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z';
  const P_CHECK = 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z';
  const P_PRINT = 'M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z';

  // icon, short line under the name
  const FORMATS = [
    ['text', 'M5 4v3h5.5v12h3V7H19V4z', 'מסודר וקריא, להדבקה בכל מקום'],
    ['ai', 'M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z', 'מסודר לצ׳אטבוטים כמו ChatGPT ו-Claude'],
    ['markdown', 'M20.56 18H3.44C2.65 18 2 17.37 2 16.59V7.41C2 6.63 2.65 6 3.44 6h17.12c.79 0 1.44.63 1.44 1.41v9.18c0 .78-.65 1.41-1.44 1.41zM6.81 15.19v-3.66l1.92 2.35 1.92-2.35v3.66h1.93V8.81h-1.93l-1.92 2.35-1.92-2.35H4.89v6.38h1.92zM19.69 12h-1.92V8.81h-1.92V12h-1.93l2.89 3.28L19.69 12z', 'לגיטהאב, לנוטשן ולאובסידיאן'],
    ['txt', 'M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zM16 18H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z', 'טקסט פשוט, בלי סמלים'],
    ['json', 'M8 3a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2H3v2h1a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h2v-2H8v-5a2 2 0 0 0-2-2 2 2 0 0 0 2-2V5h2V3H8zm8 0a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h1v2h-1a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-2v-2h2v-5a2 2 0 0 1 2-2 2 2 0 0 1-2-2V5h-2V3h2z', 'כל הנתונים, למתכנתים'],
    ['csv', 'M10 10.02h5V21h-5zM17 21h3c1.1 0 2-.9 2-2v-9h-5v11zm3-18H5c-1.1 0-2 .9-2 2v3h19V5c0-1.1-.9-2-2-2zM3 19c0 1.1.9 2 2 2h3V10H3v9z', 'טבלה לאקסל ולגוגל שיטס'],
    ['html', 'M9.4 16.6 4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0 4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z', 'דף מעוצב שנפתח בכל דפדפן'],
    ['pdf', 'M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8.5 7.5c0 .83-.67 1.5-1.5 1.5H9v2H7.5V7H10c.83 0 1.5.67 1.5 1.5v1zm5 2c0 .83-.67 1.5-1.5 1.5h-2.5V7H15c.83 0 1.5.67 1.5 1.5v3zm4-3H19v1h1.5V11H19v2h-1.5V7h3v1.5zM9 9.5h1v-1H9v1zM4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm10 5.5h1v-3h-1v3z', 'להדפסה ולשמירה כקובץ'],
    ['image', 'M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z', 'תמונה אחת לשיתוף'],
  ];

  // ---------------------------------------------------------------- data ---

  function askId() {
    const m = location.pathname.match(/\/ask\/(\d+)/);
    return m ? m[1] : '';
  }

  function getJson(url) {
    return NET.fetch(url, { credentials: 'include' })
      .then((r) => {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.text();
      })
      .then((t) => {
        const E = globalThis.StipsEmoji;
        const R = globalThis.StipsRepeat;
        const d = E && E.decode ? E.decode(t) : t;
        return JSON.parse(R ? R.decode(d) : d);
      });
  }

  const cache = new Map(); // askId -> { at, promise }

  /** The question and all its answers, as Stips's API gives them. */
  function loadDiscussion(id) {
    const hit = cache.get(id);
    if (hit && Date.now() - hit.at < 60e3) return hit.promise;
    const promise = (async () => {
      const o = encodeURIComponent(JSON.stringify({ objType: 'ask', data: { id: String(id) } }));
      const qj = await getJson('/api?name=omniobj&rest_action=GET&omniobj=' + o);
      const question = qj && qj.data && qj.data.omniOmniObj;
      if (!question || !question.data) throw new Error('missing');
      const answers = [];
      const ids = new Set();
      for (let page = 1; page <= 60; page++) {
        const params = encodeURIComponent(JSON.stringify({ askid: Number(id), method: 'ans.for_item', page }));
        const j = await getJson('/api?name=objectlist&api_params=' + params);
        const data = j && Array.isArray(j.data) ? j.data : [];
        let added = 0;
        for (const x of data) {
          if (!x || !x.data || ids.has(x.data.id)) continue;
          ids.add(x.data.id);
          answers.push(x);
          added++;
        }
        if (!data.length || !added) break;
        const total = Number(question.data.answer_count) || 0;
        if (total && answers.length >= total) break;
      }
      return { question, answers };
    })();
    cache.set(id, { at: Date.now(), promise });
    promise.catch(() => cache.delete(id));
    return promise;
  }

  // ------------------------------------------------------------- options ---

  function readOptions() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(OPT_KEY) || '{}') || {};
    } catch (e) {
      /* ignore */
    }
    const o = Object.assign(X.defaults(), saved.options || {});
    return { options: o, format: FORMATS.some((f) => f[0] === saved.format) ? saved.format : 'text' };
  }

  function saveOptions(state) {
    try {
      localStorage.setItem(OPT_KEY, JSON.stringify({ options: state.options, format: state.format }));
    } catch (e) {
      /* ignore */
    }
  }

  // --------------------------------------------------------------- output ---

  function copyText(text, html) {
    if (navigator.clipboard && window.ClipboardItem && html) {
      const item = new ClipboardItem({
        'text/plain': new Blob([text], { type: 'text/plain' }),
        'text/html': new Blob([html], { type: 'text/html' }),
      });
      return navigator.clipboard.write([item]).catch(() => copyText(text));
    }
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).catch(() => legacyCopy(text));
    return legacyCopy(text);
  }

  function legacyCopy(text) {
    return new Promise((resolve, reject) => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      ta.remove();
      ok ? resolve() : reject(new Error('copy'));
    });
  }

  // In the Stips++ app (and wherever a page can't download or print by itself)
  // the app gives a StipsPlusHost that does it.
  const HOST = () => globalThis.StipsPlusHost || null;

  function download(blob, name) {
    if (HOST() && HOST().saveFile) return HOST().saveFile(blob, name);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 4000);
  }

  /** A hidden frame holding an HTML document, ready to measure or print. */
  function frameOf(html, width) {
    return new Promise((resolve) => {
      const f = document.createElement('iframe');
      f.setAttribute('aria-hidden', 'true');
      f.tabIndex = -1;
      f.style.cssText =
        'position:fixed;top:0;left:-20000px;width:' + (width || 800) + 'px;height:600px;border:0;opacity:0;pointer-events:none';
      f.addEventListener('load', () => resolve(f), { once: true });
      f.srcdoc = html;
      document.body.appendChild(f);
    });
  }

  const LIGHT = ':root{color-scheme:light;--bg:#f2f2f2;--card:#fff;--text:#2f2f2f;--dim:#7a7a7a;--line:#e6e6e6;--soft:#f6f6f6}body{background:var(--bg)}main{padding:22px 18px 26px}';

  /** The image export: the HTML page, drawn into a PNG. */
  async function renderImage(html) {
    const W = 720;
    const doc = html.replace('</style>', LIGHT + '</style>');
    const f = await frameOf(doc, W);
    try {
      const d = f.contentDocument;
      if (d.fonts && d.fonts.ready) await d.fonts.ready;
      const H = Math.ceil(d.documentElement.scrollHeight);
      const maxH = 30000;
      const scale = H * 2 <= maxH ? 2 : 1;
      const height = Math.min(H, maxH);
      const cut = H > maxH;
      const xhtml = new XMLSerializer().serializeToString(d.documentElement);
      const svgText =
        '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + height + '"><foreignObject x="0" y="0" width="100%" height="100%">' +
        xhtml +
        '</foreignObject></svg>';
      const img = new Image();
      img.decoding = 'sync';
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('draw'));
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText);
      });
      const canvas = document.createElement('canvas');
      canvas.width = W * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/png'));
      return { blob, cut, width: W * scale, height: height * scale };
    } finally {
      f.remove();
    }
  }

  async function printPdf(html) {
    if (HOST() && HOST().printHtml) return HOST().printHtml(html);
    const f = await frameOf(html, 800);
    const w = f.contentWindow;
    const done = () => setTimeout(() => f.remove(), 500);
    w.addEventListener('afterprint', done, { once: true });
    setTimeout(() => f.isConnected && f.remove(), 120e3);
    // wait for the pictures in the page, a little
    const imgs = Array.from(f.contentDocument.images);
    await Promise.race([
      Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((r) => ((i.onload = r), (i.onerror = r)))))),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
    w.focus();
    w.print();
  }

  // --------------------------------------------------------------- dialog ---

  const CSS = `
[hidden] { display: none !important; }
:host { all: initial; position: fixed; inset: 0; z-index: 1002; direction: rtl; font: 14px/1.4 Arial, "Segoe UI", sans-serif;
  --d-surface: var(--st-surface, #fff); --d-bg: var(--st-bg, #f2f2f2); --d-text: var(--st-text, #3d3d3d); --d-dim: var(--st-text-dim, #858585);
  --d-faint: var(--st-text-faint, #b0b0b0); --d-border: var(--st-border, rgba(0,0,0,.1)); --d-accent: var(--st-accent, #09c286);
  --d-on-accent: var(--st-on-accent, #fff); --d-hover: var(--st-hover, rgba(0,0,0,.05)); --d-soft: var(--st-surface-2, #f4f4f4);
  --d-tint: var(--st-accent-tint, rgba(9,194,134,.09)); }
* { box-sizing: border-box; }
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
button:focus-visible, input:focus-visible { outline: 2px solid var(--d-accent); outline-offset: 2px; }
.back { position: absolute; inset: 0; background: rgba(0,0,0,.4); opacity: 0; transition: opacity .2s; }
.open .back { opacity: 1; }
.dlg { position: absolute; top: 50%; left: 50%; width: min(940px, calc(100vw - 32px)); height: min(680px, calc(100vh - 32px));
  transform: translate(-50%, -48%) scale(.98); opacity: 0; transition: opacity .18s, transform .18s;
  display: flex; flex-direction: column; overflow: hidden; border-radius: 2px; background: var(--d-surface); color: var(--d-text);
  box-shadow: 0 11px 15px -7px rgba(0,0,0,.2), 0 24px 38px 3px rgba(0,0,0,.14), 0 9px 46px 8px rgba(0,0,0,.12); }
.open .dlg { opacity: 1; transform: translate(-50%, -50%); }
header { position: relative; z-index: 1; display: flex; align-items: center; gap: 12px; min-height: 64px; padding: 8px 20px 8px 8px;
  background: var(--st-header-bg, #09c286); color: var(--st-header-text, #fff); }
.badge { display: none; }
.ttl { flex: 1; min-width: 0; }
h2 { margin: 0; font-size: 20px; font-weight: 500; line-height: 1.2; }
.sub { margin-top: 2px; font-size: 13px; opacity: .85; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.x { flex: none; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: inherit; }
.x:hover { background: rgba(255,255,255,.12); }
.x svg { width: 24px; height: 24px; }
header button:focus-visible { outline-color: currentColor; outline-offset: -2px; }
.fmts { display: flex; overflow-x: auto; scrollbar-width: none; flex: none; background: var(--d-surface); box-shadow: 0 1px 1px rgba(0,0,0,.12); position: relative; }
.fmts::-webkit-scrollbar { display: none; }
.fmt { position: relative; flex: 1 0 auto; display: flex; align-items: center; justify-content: center; gap: 8px; height: 48px; min-width: 96px; padding: 0 16px;
  color: var(--d-dim); font-weight: 500; font-size: 14px; transition: background .15s, color .15s; }
.fmt::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: var(--d-accent); transform: scaleX(0); transition: transform .2s; }
.fmt svg { width: 20px; height: 20px; opacity: .8; }
.fmt:hover { background: var(--d-hover); }
.fmt[aria-selected="true"] { color: var(--d-accent); }
.fmt[aria-selected="true"]::after { transform: none; }
.fmt[aria-selected="true"] svg { opacity: 1; }
.fmt:focus-visible { outline-offset: -2px; }
.main { flex: 1; min-height: 0; display: flex; overflow: hidden; }
.opts { flex: none; width: 262px; overflow-y: auto; padding: 12px 16px 16px; border-left: 1px solid var(--d-border); }
.opts h3 { margin: 8px 0 6px; font-size: 13px; color: var(--d-accent); font-weight: bold; }
.opts h3:not(:first-child) { margin-top: 16px; }
.opts .what { margin: 0 0 10px; color: var(--d-dim); font-size: 12.5px; line-height: 1.5; }
.opt { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 40px; padding: 6px 4px; text-align: right; border-radius: 2px; font-size: 14px; }
.opt:hover { background: var(--d-hover); }
.opt[disabled] { opacity: .45; cursor: default; }
.opt[disabled]:hover { background: none; }
.box { flex: none; width: 18px; height: 18px; border-radius: 2px; border: 2px solid var(--d-dim); display: flex; align-items: center; justify-content: center; transition: background .12s, border-color .12s; }
.box svg { width: 14px; height: 14px; color: var(--d-on-accent); opacity: 0; }
.opt[aria-checked="true"] .box { background: var(--d-accent); border-color: var(--d-accent); }
.opt[aria-checked="true"] .box svg { opacity: 1; }
.seg { display: flex; gap: 6px; }
.seg button { flex: 1; height: 32px; border-radius: 16px; font-size: 13px; background: var(--d-hover); color: var(--d-text); transition: background .15s, color .15s; }
.seg button[aria-pressed="true"] { background: var(--d-accent); color: var(--d-on-accent); box-shadow: 0 1px 2px rgba(0,0,0,.2); }
.pv { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; background: var(--d-bg); }
.pv-head { flex: none; display: flex; align-items: center; gap: 8px; padding: 9px 16px; color: var(--d-dim); font-size: 12.5px; }
.pv-head b { color: var(--d-text); }
.pv-body { flex: 1; min-height: 0; overflow: auto; margin: 0 16px 16px; border-radius: 2px; background: var(--d-surface); box-shadow: 0 1px 1px rgba(0,0,0,.23); position: relative; }
pre { margin: 0; padding: 14px 16px; font: 12.5px/1.6 Consolas, "Courier New", monospace; white-space: pre-wrap; word-break: break-word; color: var(--d-text); unicode-bidi: plaintext; text-align: start; }
.pv-body.rtl pre { font-family: Arial, "Segoe UI", sans-serif; font-size: 13.5px; }
iframe { display: block; width: 100%; height: 100%; border: 0; background: #fff; }
.pv-img { display: flex; justify-content: center; padding: 14px; }
.pv-img img { max-width: 100%; height: auto; box-shadow: 0 1px 3px rgba(0,0,0,.2); border-radius: 2px; }
.state { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 24px; text-align: center; color: var(--d-dim); }
.state b { color: var(--d-text); font-size: 15px; }
.state button { margin-top: 4px; height: 36px; padding: 0 16px; border-radius: 2px; color: var(--d-accent); font-weight: 500; }
.state button:hover { background: var(--d-tint); }
.spin { width: 28px; height: 28px; border-radius: 50%; border: 3px solid var(--d-soft); border-top-color: var(--d-accent); animation: r .8s linear infinite; }
@keyframes r { to { transform: rotate(360deg); } }
footer { flex: none; display: flex; align-items: center; gap: 8px; padding: 8px 16px; border-top: 1px solid var(--d-border); }
.info { flex: 1; min-width: 0; color: var(--d-dim); font-size: 12.5px; }
.act { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 36px; padding: 0 16px; border-radius: 2px; font-weight: 500; font-size: 15px; white-space: nowrap;
  transition: background .15s, box-shadow .15s; }
.act svg { width: 20px; height: 20px; }
.act.sec { color: var(--d-accent); }
.act.sec:hover { background: var(--d-tint); }
.act.pri { background: var(--d-accent); color: var(--d-on-accent); min-width: 120px;
  box-shadow: 0 3px 1px -2px rgba(0,0,0,.2), 0 2px 2px 0 rgba(0,0,0,.14), 0 1px 5px 0 rgba(0,0,0,.12); }
.act.pri:hover { box-shadow: 0 2px 4px -1px rgba(0,0,0,.2), 0 4px 5px 0 rgba(0,0,0,.14), 0 1px 10px 0 rgba(0,0,0,.12); }
.act[disabled] { opacity: .5; cursor: default; box-shadow: none; }
.act.done { background: #323232; color: #fff; }
details.more { display: contents; }
details.more > summary { display: none; }
@media (max-width: 700px) {
  .dlg { top: 0; left: 0; width: 100%; height: 100%; border-radius: 0; transform: translateY(16px); }
  .open .dlg { transform: none; }
  header { min-height: 56px; padding: 4px 16px 4px 4px; }
  .fmt { min-width: 0; padding: 0 12px; }
  .main { flex-direction: column; }
  .opts { width: auto; max-height: 46vh; border-left: 0; border-bottom: 1px solid var(--d-border); padding: 0 14px; flex: none; }
  details.more { display: block; }
  details.more > summary { display: flex; align-items: center; justify-content: space-between; list-style: none; padding: 12px 2px; font-weight: bold; cursor: pointer; }
  details.more > summary::-webkit-details-marker { display: none; }
  details.more > summary::after { content: "▾"; color: var(--d-dim); transition: transform .15s; }
  details.more[open] > summary::after { transform: rotate(180deg); }
  details.more[open] { padding-bottom: 12px; }
  .pv-body { margin: 0 10px 10px; }
  footer { padding: 10px 12px max(10px, env(safe-area-inset-bottom)); }
  .info { display: none; }
  .act { flex: 1; }
}
@media (prefers-reduced-motion: reduce) { .back, .dlg, .fmt, .box { transition: none; } .spin { animation-duration: 2s; } }
`;

  let open = null;

  function openExport(trigger) {
    const id = askId();
    if (!id) return;
    if (open) closeExport();
    const saved = readOptions();
    const state = {
      id,
      format: saved.format,
      options: saved.options,
      model: null,
      trigger,
      gen: 0,
      out: null, // { text, html, blob }
    };
    const host = document.createElement('stx-export');
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = CSS;
    shadow.appendChild(style);
    const wrap = document.createElement('div');
    wrap.className = 'wrap';
    wrap.innerHTML = `
<div class="back"></div>
<div class="dlg" role="dialog" aria-modal="true" aria-labelledby="stx-ex-t">
  <header>
    <span class="badge">${svg(P_EXPORT)}</span>
    <div class="ttl"><h2 id="stx-ex-t">ייצוא והעתקה של השאלה</h2><div class="sub"></div></div>
    <button class="x" title="סגירה" aria-label="סגירה">${svg(P_CLOSE)}</button>
  </header>
  <div class="fmts" role="tablist" aria-label="פורמט"></div>
  <div class="main">
    <div class="opts"><details class="more"><summary>מה לכלול</summary><div class="opts-in"></div></details></div>
    <div class="pv" role="tabpanel">
      <div class="pv-head"><span>תצוגה מקדימה</span><span class="pv-size"></span></div>
      <div class="pv-body"></div>
    </div>
  </div>
  <footer>
    <span class="info"></span>
    <button class="act sec save"></button>
    <button class="act pri go"></button>
  </footer>
</div>`;
    shadow.appendChild(wrap);
    document.body.appendChild(host);
    const q = (s) => shadow.querySelector(s);
    const ui = {
      host, shadow, wrap,
      sub: q('.sub'), fmts: q('.fmts'), opts: q('.opts-in'), body: q('.pv-body'), size: q('.pv-size'),
      info: q('.info'), save: q('.save'), go: q('.go'), dlg: q('.dlg'),
    };
    state.ui = ui;
    open = state;

    const title = document.querySelector('app-item-screen .page-item-card .title, app-item-screen h1');
    ui.sub.textContent = (title && title.textContent.trim()) || 'שאלה ' + id;

    for (const [fid, icon, desc] of FORMATS) {
      const b = document.createElement('button');
      b.className = 'fmt';
      b.setAttribute('role', 'tab');
      b.dataset.f = fid;
      b.title = desc;
      b.innerHTML = svg(icon) + '<span></span>';
      b.querySelector('span').textContent = X.formats[fid].name;
      b.addEventListener('click', () => {
        state.format = fid;
        saveOptions(state);
        update(state);
      });
      ui.fmts.appendChild(b);
    }
    ui.fmts.addEventListener('keydown', (e) => {
      const tabs = Array.from(ui.fmts.children);
      const i = tabs.indexOf(e.target);
      if (i < 0) return;
      const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const n = tabs[(i + d + tabs.length) % tabs.length];
      n.focus();
      n.click();
    });

    renderOptions(state);
    if (window.innerWidth > 700) q('details.more').open = true;

    q('.x').addEventListener('click', () => closeExport());
    q('.back').addEventListener('click', () => closeExport());
    ui.go.addEventListener('click', () => primary(state));
    ui.save.addEventListener('click', () => secondary(state));
    state.keys = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeExport();
      } else if (e.key === 'Tab') {
        // keep the keyboard inside the window
        const items = Array.from(shadow.querySelectorAll('button:not([disabled]), summary, iframe')).filter((n) => n.getClientRects().length);
        if (!items.length) return;
        const cur = shadow.activeElement;
        const i = items.indexOf(cur);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          items[items.length - 1].focus();
        } else if (!e.shiftKey && i === items.length - 1) {
          e.preventDefault();
          items[0].focus();
        }
      }
    };
    document.addEventListener('keydown', state.keys, true);
    state.prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    requestAnimationFrame(() => {
      wrap.classList.add('open');
      const sel = ui.fmts.querySelector('[aria-selected="true"]') || ui.fmts.firstChild;
      if (sel) sel.focus({ preventScroll: true });
    });
    update(state);
    load(state);
  }

  function closeExport() {
    const s = open;
    if (!s) return;
    open = null;
    s.gen++;
    document.removeEventListener('keydown', s.keys, true);
    document.documentElement.style.overflow = s.prevOverflow || '';
    s.ui.wrap.classList.remove('open');
    setTimeout(() => s.ui.host.remove(), 200);
    if (s.trigger && s.trigger.isConnected) s.trigger.focus();
  }

  function load(state) {
    const ui = state.ui;
    state.model = null;
    showState(ui, '<div class="spin"></div><span>טוען את השאלה ואת כל התשובות…</span>');
    if (NET.pausedFor && NET.pausedFor()) {
      const min = Math.ceil(NET.pausedFor() / 60e3);
      showState(ui, '<b>סטיפס ביקש להאט</b><span>Stips++ עוצר את הבקשות שלו כדי לא להעמיס על האתר. אפשר לייצא שוב בעוד ' + (min === 1 ? 'דקה' : min + ' דקות') + '.</span>');
      return;
    }
    const gen = ++state.gen;
    loadDiscussion(state.id).then(
      (raw) => {
        if (gen !== state.gen || open !== state) return;
        const M = globalThis.StipsMedia;
        state.model = X.build(Object.assign({ exportedAt: Date.now() }, raw), { classify: M && M.classify });
        if (!state.ui.sub.textContent || /^שאלה \d+$/.test(state.ui.sub.textContent)) state.ui.sub.textContent = state.model.question.title;
        update(state);
      },
      (e) => {
        if (gen !== state.gen || open !== state) return;
        const paused = NET.pausedFor && NET.pausedFor();
        showState(
          ui,
          paused
            ? '<b>סטיפס ביקש להאט</b><span>נסו שוב בעוד כמה דקות.</span>'
            : e && e.message === 'missing'
              ? '<b>השאלה לא נמצאה</b><span>ייתכן שהיא נמחקה.</span>'
              : '<b>לא הצלחנו לטעון את הדיון</b><span>בדקו את החיבור ונסו שוב.</span><button type="button" class="retry">נסו שוב</button>'
        );
        const r = ui.body.querySelector('.retry');
        if (r) r.addEventListener('click', () => load(state));
      }
    );
  }

  function showState(ui, html) {
    ui.body.className = 'pv-body';
    ui.body.innerHTML = '<div class="state" role="status">' + html + '</div>';
    ui.size.textContent = '';
    ui.info.textContent = '';
    ui.go.disabled = true;
    ui.save.disabled = true;
  }

  const CHECK = svg(P_CHECK);

  function renderOptions(state) {
    const ui = state.ui;
    const o = state.options;
    ui.opts.textContent = '';
    const h = (t) => {
      const e = document.createElement('h3');
      e.textContent = t;
      ui.opts.appendChild(e);
    };
    h('מה לכלול');
    for (const [key, label] of X.OPTIONS) {
      const b = document.createElement('button');
      b.className = 'opt';
      b.setAttribute('role', 'checkbox');
      b.dataset.k = key;
      b.innerHTML = '<span class="box">' + CHECK + '</span><span></span>';
      b.lastChild.textContent = label;
      b.addEventListener('click', () => {
        o[key] = !o[key];
        saveOptions(state);
        syncOptions(state);
        update(state);
      });
      ui.opts.appendChild(b);
    }
    h('סדר התשובות');
    const seg = document.createElement('div');
    seg.className = 'seg';
    for (const [v, label] of [['site', 'כמו באתר'], ['top', 'הכי אהובות קודם']]) {
      const b = document.createElement('button');
      b.dataset.v = v;
      b.textContent = label;
      b.addEventListener('click', () => {
        o.order = v;
        saveOptions(state);
        syncOptions(state);
        update(state);
      });
      seg.appendChild(b);
    }
    ui.opts.appendChild(seg);
    const note = document.createElement('p');
    note.className = 'what';
    note.style.marginTop = '14px';
    note.textContent = 'רק מה שמופיע באתר לכולם. אנונימיים נשארים אנונימיים, ותשובות שנמחקו לא נכללות.';
    ui.opts.appendChild(note);
    syncOptions(state);
  }

  function syncOptions(state) {
    const o = state.options;
    state.ui.opts.querySelectorAll('.opt').forEach((b) => {
      const k = b.dataset.k;
      b.setAttribute('aria-checked', String(!!o[k]));
      const off = k === 'threads' && !o.answers;
      b.disabled = off;
    });
    state.ui.opts.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(o.order === b.dataset.v)));
  }

  const kb = (n) => (n < 1024 ? n + ' בתים' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB');

  let updateTimer = 0;
  function update(state) {
    const ui = state.ui;
    ui.fmts.querySelectorAll('.fmt').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.f === state.format)));
    const f = state.format;
    // the buttons
    const labels = {
      pdf: [P_PRINT, 'שמירה כ-PDF', null, null],
      image: [P_COPY, 'העתקת התמונה', P_SAVE, 'הורדה'],
    };
    const [pi, pl, si, sl] = labels[f] || [P_COPY, 'העתקה', P_SAVE, 'הורדה'];
    ui.go.innerHTML = svg(pi) + '<span></span>';
    ui.go.lastChild.textContent = pl;
    ui.go.classList.remove('done');
    if (si) {
      ui.save.hidden = false;
      ui.save.innerHTML = svg(si) + '<span></span>';
      ui.save.lastChild.textContent = sl;
    } else ui.save.hidden = true;
    if (f === 'image' && !(navigator.clipboard && window.ClipboardItem)) {
      // no way to copy a picture here: saving is the main button
      ui.save.hidden = true;
      ui.go.innerHTML = svg(P_SAVE) + '<span>הורדת התמונה</span>';
      state.imageSaveOnly = true;
    } else state.imageSaveOnly = false;
    if (!state.model) return;
    clearTimeout(updateTimer);
    updateTimer = setTimeout(() => preview(state), 60);
  }

  async function preview(state) {
    const ui = state.ui;
    const f = state.format;
    const gen = ++state.gen;
    const o = state.options;
    const fmt = X.formats[f];
    let text;
    try {
      text = fmt.render(state.model, o);
    } catch (e) {
      showState(ui, '<b>משהו השתבש ביצירת הקובץ</b><span>נסו פורמט אחר.</span>');
      return;
    }
    state.out = { text, html: f === 'text' || f === 'html' ? X.formats.html.render(state.model, o) : null };
    ui.go.disabled = false;
    ui.save.disabled = false;
    const n = state.model.answers.length;
    ui.info.textContent = (o.answers ? (n === 1 ? 'תשובה אחת' : n + ' תשובות') : 'בלי התשובות') + ' · ' + fmt.name;
    if (f === 'html' || f === 'pdf') {
      ui.body.className = 'pv-body';
      ui.body.textContent = '';
      const frame = document.createElement('iframe');
      frame.setAttribute('sandbox', '');
      frame.setAttribute('title', 'תצוגה מקדימה');
      frame.srcdoc = text;
      ui.body.appendChild(frame);
      ui.size.textContent = f === 'pdf' ? '· כך זה ייראה בהדפסה' : '· ' + kb(new Blob([text]).size);
      return;
    }
    if (f === 'image') {
      ui.body.className = 'pv-body';
      ui.body.innerHTML = '<div class="state" role="status"><div class="spin"></div><span>מצייר את התמונה…</span></div>';
      ui.go.disabled = true;
      ui.save.disabled = true;
      try {
        const r = await renderImage(text);
        if (gen !== state.gen || open !== state) return;
        state.out.blob = r.blob;
        const url = URL.createObjectURL(r.blob);
        if (state.imgUrl) URL.revokeObjectURL(state.imgUrl);
        state.imgUrl = url;
        ui.body.innerHTML = '<div class="pv-img"><img alt="התמונה שתיווצר"></div>';
        ui.body.querySelector('img').src = url;
        ui.size.textContent = '· ' + Math.round(r.width) + '×' + Math.round(r.height) + ' · ' + kb(r.blob.size);
        ui.info.textContent = r.cut ? 'הדיון ארוך מדי לתמונה אחת, ולכן היא נחתכה. אפשר לכבות חלקים כדי לקצר.' : ui.info.textContent;
        ui.go.disabled = false;
        ui.save.disabled = false;
      } catch (e) {
        if (gen !== state.gen) return;
        showState(ui, '<b>הדפדפן לא הצליח לצייר את התמונה</b><span>אפשר לשמור כ-PDF או כ-HTML במקום.</span>');
      }
      return;
    }
    ui.body.className = 'pv-body' + (f === 'text' || f === 'txt' ? ' rtl' : '');
    const pre = document.createElement('pre');
    const LIMIT = 80000;
    pre.textContent = text.length > LIMIT ? text.slice(0, LIMIT) + '\n…' : text;
    if (f === 'csv') pre.textContent = pre.textContent.replace(/^﻿/, '');
    ui.body.textContent = '';
    ui.body.appendChild(pre);
    ui.body.scrollTop = 0;
    ui.size.textContent = '· ' + kb(new Blob([text]).size) + (text.length > LIMIT ? ' · בתצוגה רק ההתחלה' : '');
  }

  function flash(btn, label) {
    const old = btn.innerHTML;
    btn.classList.add('done');
    btn.innerHTML = svg(P_CHECK) + '<span></span>';
    btn.lastChild.textContent = label;
    setTimeout(() => {
      if (!btn.isConnected) return;
      btn.classList.remove('done');
      btn.innerHTML = old;
    }, 1800);
  }

  async function primary(state) {
    const f = state.format;
    const out = state.out;
    if (!out || !state.model) return;
    const btn = state.ui.go;
    try {
      if (f === 'pdf') {
        await printPdf(out.text);
        return;
      }
      if (f === 'image') {
        if (state.imageSaveOnly) return secondary(state);
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': out.blob })]);
        flash(btn, 'התמונה הועתקה');
        return;
      }
      await copyText(f === 'csv' ? out.text.replace(/^﻿/, '') : out.text, f === 'text' || f === 'html' ? out.html : null);
      flash(btn, 'הועתק');
    } catch (e) {
      toast(f === 'image' ? 'הדפדפן לא מאפשר להעתיק תמונה. אפשר להוריד אותה.' : 'ההעתקה לא הצליחה. אפשר להוריד במקום.');
    }
  }

  function secondary(state) {
    const f = state.format;
    const out = state.out;
    if (!out || !state.model) return;
    const fmt = X.formats[f];
    const name = X.fileName(state.model, fmt.ext);
    const blob = f === 'image' ? out.blob : new Blob([out.text], { type: fmt.mime + ';charset=utf-8' });
    if (!blob) return;
    download(blob, name);
    flash(state.ui.save, 'נשמר');
  }

  function toast(msg) {
    if (T && T.toast) return T.toast(msg);
    alert(msg); // eslint-disable-line no-alert
  }

  // ------------------------------------------------------------- the button ---

  function makeButton(cls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.title = 'ייצוא והעתקה של השאלה';
    b.setAttribute('aria-label', 'ייצוא והעתקה של השאלה');
    b.setAttribute('aria-haspopup', 'dialog');
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openExport(b);
    });
    return b;
  }

  function mount() {
    timer = 0;
    try {
      if (!askId()) return;
      document.querySelectorAll('app-item-screen .page-item-card').forEach((card) => {
        if (card.closest('app-item-list')) return;
        // next to the question's pin button, in the row under it (the one with the asker's name)
        const pin = card.querySelector('.bottom > .pin-area');
        if (pin) {
          if (!pin.parentNode.querySelector(':scope > .stx-ex-btn')) {
            const b = makeButton('stx-ex-btn');
            b.innerHTML = svg(P_EXPORT);
            pin.before(b);
          }
          const chip = card.querySelector('.stx-ex-chip');
          if (chip) chip.remove();
          return;
        }
        // no menu area on this card: a small chip under the question instead
        if (card.querySelector('.stx-ex-chip')) return;
        const after = card.querySelector('.item-links') || card.querySelector('.text-content') || card.lastElementChild;
        if (!after) return;
        const b = makeButton('stx-ex-chip');
        b.innerHTML = svg(P_EXPORT) + '<span>ייצוא והעתקה</span>';
        after.after(b);
      });
    } finally {
      observer.takeRecords();
    }
  }

  let timer = 0;
  const observer = new MutationObserver(() => {
    if (!timer) timer = setTimeout(mount, 200);
  });
  observer.observe(document.body, { childList: true, subtree: true });
  mount();
  window.addEventListener('popstate', () => closeExport());

  globalThis.StipsExport = { open: () => openExport(null) };
})();
