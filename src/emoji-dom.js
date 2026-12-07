/*
 * Stips+ — emoji in text that didn't come through the site's API.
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
    if (!v || v.indexOf(':') === -1) return;
    const d = E.decode(v);
    if (d !== v) node.nodeValue = d;
  }

  function fixTree(rootNode) {
    if (!rootNode) return;
    if (rootNode.nodeType === 3) {
      if (!SKIP.has(rootNode.parentNode && rootNode.parentNode.nodeName)) fixText(rootNode);
      return;
    }
    if (rootNode.nodeType !== 1 || SKIP.has(rootNode.nodeName) || rootNode.isContentEditable) return;
    if (rootNode.textContent.indexOf(':') === -1) return;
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

  // The plain server page (no app): decode it once it's there, and anything
  // it adds later. Inside the app the API answers are already decoded, and
  // touching the app's text here would fight its rendering.
  if (!document.querySelector('app-root')) {
    fixTree(document.body);
    new MutationObserver((records) => {
      if (document.querySelector('app-root')) return;
      for (const r of records) {
        if (r.type === 'characterData') fixTree(r.target);
        else r.addedNodes.forEach(fixTree);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
})();
