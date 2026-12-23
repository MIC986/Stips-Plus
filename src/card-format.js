/*
 * Stips++ — questions and answers shown as cards in a profile's description
 * (pure: used by the page hook, cards.js and the tests).
 *
 * What everyone sees is an ordinary link to the question, on a line of its
 * own in the description:
 *
 *   https://stips.co.il/ask/16543210
 *
 * Which links are cards, and which answer a card shows, is kept in the
 * profile's invisible block (profile-format.js, field 12): the question's
 * number, and for an answer also the answer's. A card whose link was deleted
 * from the description isn't shown; its entry goes away the next time the
 * look is saved.
 *
 * A card: { ask, ans } (ans: 0 for the question itself).
 */
(function (root) {
  'use strict';
  if (root.StipsCardFormat) return;

  const MAX = 5;
  const ID_MAX = 0xffffffff;
  // stips.co.il/ask/123, stips.co.il/explore/ask/123, with or without a title after it
  const LINK_SRC = '(?:https?:\\/\\/)?(?:www\\.)?stips\\.co\\.il\\/(?:[a-z-]+\\/)?ask\\/(\\d{1,10})(?!\\d)[^\\s<]*';
  const linkRx = () => new RegExp(LINK_SRC, 'gi');

  const okId = (n) => Number.isInteger(Number(n)) && Number(n) > 0 && Number(n) <= ID_MAX;

  /** Clean cards: known fields, no repeats, at most MAX. */
  function normalize(list) {
    const out = [];
    const seen = new Set();
    for (const c of Array.isArray(list) ? list : []) {
      if (!c || !okId(c.ask)) continue;
      const card = { ask: Number(c.ask), ans: okId(c.ans) ? Number(c.ans) : 0 };
      const k = String(card.ask); // one card for a question: its link stands for it
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(card);
      if (out.length >= MAX) break;
    }
    return out;
  }

  const link = (ask) => 'https://stips.co.il/ask/' + ask;

  /** The question's number in something pasted (a link, or just the number), or 0. */
  function askIn(text) {
    const m = linkRx().exec(String(text || ''));
    if (m && okId(m[1])) return Number(m[1]);
    const n = /^\s*(\d{4,10})\s*$/.exec(String(text || ''));
    return n && okId(n[1]) ? Number(n[1]) : 0;
  }

  /** The links to questions in a text: [{ ask, at, len }]. */
  function links(text) {
    const out = [];
    for (const m of String(text || '').matchAll(linkRx())) if (okId(m[1])) out.push({ ask: Number(m[1]), at: m.index, len: m[0].length });
    return out;
  }

  /**
   * The visible description for these cards: a link for each card that has
   * none yet is added at the end, on its own line, and the link of a card that
   * was taken out is removed (only a line that is nothing but that link).
   */
  function apply(visible, before, after) {
    const now = normalize(after);
    const gone = normalize(before).filter((c) => !now.some((x) => x.ask === c.ask));
    let text = String(visible || '');
    if (gone.length) {
      const ids = new Set(gone.map((c) => c.ask));
      text = text
        .split('\n')
        .filter((l) => {
          const t = l.trim();
          const f = links(t);
          return !(f.length === 1 && f[0].len === t.length && ids.has(f[0].ask));
        })
        .join('\n')
        .replace(/\n+$/, '');
    }
    const have = new Set(links(text).map((l) => l.ask));
    const add = now.filter((c) => !have.has(c.ask)).map((c) => link(c.ask));
    if (add.length) text = text.replace(/\s+$/, '') + (text.trim() ? '\n' : '') + add.join('\n');
    return text;
  }

  /** How many characters a change of cards adds to the description's text. */
  const cost = (visible, before, after) => apply(visible, before, after).length - String(visible || '').length;

  const api = { MAX, normalize, link, askIn, links, apply, cost };
  root.StipsCardFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
