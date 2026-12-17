/*
 * Stips++ — emoji in text that didn't come through the site's API.
 *
 * In the app every API answer is already decoded by the page hook. Two things
 * are not: the tab title, and the plain page Stips serves when a question link
 * is opened directly (server-rendered, no app). Here we turn emoji codes into
 * emoji in those.
 */
(function () {
  'use strict';

  const E = globalThis.StipsEmoji;
  if (!E || globalThis.__stipsPlusEmojiDom) return;
  globalThis.__stipsPlusEmojiDom = true;

  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'NOSCRIPT']);

  function fixText(node) {
    const v = node.nodeValue;
    if (!v || (v.indexOf(':') === -1 && v.indexOf('*') === -1)) return;
    const R = globalThis.StipsRepeat;
    // Stips++'s own text that shows a code on purpose (e.g. "(ן*4)" in "what's new")
    if (v.indexOf('*') !== -1 && node.parentElement && node.parentElement.closest('[data-stx-raw]')) return;
    const d = R ? R.decode(E.decode(v)) : E.decode(v);
    if (d !== v) node.nodeValue = d;
  }

  function fixTree(rootNode) {
    if (!rootNode) return;
    if (rootNode.nodeType === 3) {
      if (!SKIP.has(rootNode.parentNode && rootNode.parentNode.nodeName)) fixText(rootNode);
      return;
    }
    if (rootNode.nodeType !== 1 || SKIP.has(rootNode.nodeName) || rootNode.isContentEditable) return;
    const all = rootNode.textContent;
    if (all.indexOf(':') === -1 && all.indexOf('*') === -1) return;
    const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) =>
        n.parentNode && (SKIP.has(n.parentNode.nodeName) || n.parentNode.isContentEditable)
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT,
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) fixText(n);
  }

  function fixTitle() {
    const t = document.title;
    const d = E.decode(t);
    if (d !== t) document.title = d;
  }

  fixTitle();
  const head = document.querySelector('title');
  if (head) new MutationObserver(fixTitle).observe(head, { childList: true, characterData: true, subtree: true });

  // ------------------------------------------- emoji in photo titles ---
  //
  // A question title over a photo has a heavy black glow (for white text).
  // On a color emoji it shows as a dark smudge, so each emoji there gets a
  // span with a light shadow. The app's own text node keeps its place and
  // holds the text before the first emoji; if the app changes it, we redo it.

  const EMO_RE = /(?:\p{Extended_Pictographic}|\p{Regional_Indicator})[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200D\uFE0F\u20E3]*/gu;
  const TITLE_SEL = '.item-image .title';
  const owners = new Set();

  function undo(owner) {
    (owner.__stxParts || []).forEach((n) => n.remove());
    owner.__stxParts = null;
    owners.delete(owner);
  }

  function splitTitle(el) {
    let owner = null;
    for (const n of el.childNodes) {
      if (n.nodeType === 3 && !n.__stxPart) {
        owner = n;
        break;
      }
    }
    if (!owner) return;
    if (owner.__stxParts && owner.nodeValue === owner.__stxHead) return; // still ours
    if (owner.__stxParts) undo(owner);
    const full = owner.nodeValue || '';
    EMO_RE.lastIndex = 0;
    if (!EMO_RE.test(full)) return;
    EMO_RE.lastIndex = 0;
    const parts = [];
    let pos = 0;
    let head = null;
    for (let m = EMO_RE.exec(full); m; m = EMO_RE.exec(full)) {
      const before = full.slice(pos, m.index);
      if (head === null) head = before;
      else if (before) parts.push(document.createTextNode(before));
      const span = document.createElement('span');
      span.className = 'stx-emo';
      span.textContent = m[0];
      parts.push(span);
      pos = m.index + m[0].length;
    }
    if (pos < full.length) parts.push(document.createTextNode(full.slice(pos)));
    parts.forEach((n) => (n.__stxPart = true));
    owner.nodeValue = head;
    owner.__stxHead = head;
    owner.__stxParts = parts;
    owner.after(...parts);
    owners.add(owner);
  }

  let emoQueued = false;
  function scanTitles() {
    emoQueued = false;
    for (const o of Array.from(owners)) {
      if (!o.isConnected) undo(o);
    }
    document.querySelectorAll(TITLE_SEL).forEach(splitTitle);
  }

  if (document.body) {
    new MutationObserver(() => {
      if (emoQueued) return;
      emoQueued = true;
      requestAnimationFrame(scanTitles);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    scanTitles();
  }

  // The plain server page (no app): decode it once it's there, and anything
  // it adds later. Inside the app the API answers are already decoded, and
  // touching the app's text here would fight its rendering.
  if (!document.querySelector('app-root')) {
    fixTree(document.body);
    const plainWatch = new MutationObserver((records) => {
      if (document.querySelector('app-root')) return void plainWatch.disconnect(); // the app took over
      for (const r of records) {
        if (r.type === 'characterData') fixTree(r.target);
        else r.addedNodes.forEach(fixTree);
      }
    });
    plainWatch.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
})();
