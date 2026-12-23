/*
 * Stips++ — questions and answers shown as cards in a profile's description
 * (pure: used by the page hook, cards.js and the tests).
 *
 * What everyone sees is an ordinary link to the question, on a line of its
 * own in the description:
 *
 *   https://stips.co.il/ask/16543210
 *
 * and for an answer, one more line with what it says, shortened to what the
 * description still has room for:
 *
 *   תשובה מוצגת: היא אומרת ש...
 *
 * With Stips++ the card is drawn in their place, so where the link stands is
 * where the card is: at the top, between two lines or at the end.
 *
 * Which links are cards, and which answer a card shows, is kept in the
 * profile's invisible block (profile-format.js, field 12): the question's
 * number, and for an answer also the answer's. A card whose link was deleted
 * from the description isn't shown; its entry goes away the next time the
 * look is saved.
 *
 * A card: { ask, ans } (ans: 0 for the question itself). While a look is being
 * edited it may also have `at` (how many lines of your own text come before
 * it) and `say` (the answer's text); neither is kept in the block.
 */
(function (root) {
  'use strict';
  if (root.StipsCardFormat) return;

  const MAX = 5;
  const SAY = 'תשובה מוצגת: ';
  const SAY_MAX = 300; // of one answer, in the text everyone sees
  const SAY_MIN = 12; // shorter than this says nothing
  const SPARE = 60; // left free in the description, so there is still room to write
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
      if (Number.isInteger(c.at) && c.at >= 0) card.at = c.at;
      if (card.ans && typeof c.say === 'string') card.say = c.say.slice(0, 1000);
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

  const isSay = (line) => /^\s*תשובה מוצגת:/.test(line);

  /** The links to questions in a text: [{ ask, at, len }] (not those an answer's own text has). */
  function links(text) {
    const out = [];
    let from = 0;
    for (const line of String(text || '').split('\n')) {
      if (!isSay(line)) for (const m of line.matchAll(linkRx())) if (okId(m[1])) out.push({ ask: Number(m[1]), at: from + m.index, len: m[0].length });
      from += line.length + 1;
    }
    return out;
  }

  /** The question a line links to, when it is nothing but that link; else 0. */
  function linkLine(line) {
    const t = line.trim();
    const f = links(t);
    return f.length === 1 && f[0].len === t.length ? f[0].ask : 0;
  }

  /**
   * A description taken apart: your own lines, and where each card stands
   * among them. { lines, cards: [{ ask, ans, at, say?, inline? }] } in the
   * order of the text. `inline`: the link is inside a line of yours. A card
   * with no link in the text isn't there.
   */
  function layout(visible, cards) {
    const known = new Map(normalize(cards).map((c) => [c.ask, c]));
    const lines = [];
    const out = [];
    const src = String(visible || '') ? String(visible).split('\n') : [];
    for (let i = 0; i < src.length; i++) {
      const own = known.get(linkLine(src[i]));
      if (own) {
        known.delete(own.ask);
        const card = { ask: own.ask, ans: own.ans, at: lines.length };
        if (i + 1 < src.length && isSay(src[i + 1])) {
          card.say = src[++i].replace(/^\s*תשובה מוצגת:\s*/, '');
          card.said = true;
        }
        out.push(card);
        continue;
      }
      lines.push(src[i]);
      for (const l of links(src[i])) {
        const c = known.get(l.ask);
        if (!c) continue;
        known.delete(l.ask);
        out.push({ ask: c.ask, ans: c.ans, at: lines.length, inline: true });
      }
    }
    return { lines, cards: out };
  }

  /** Where a new card goes: the end, but before a quote's "~name~" and before empty lines. */
  function lastSpot(lines) {
    let n = lines.length;
    while (n && !lines[n - 1].trim()) n--;
    if (n > 1 && /^\s*~.+~\s*$/.test(lines[n - 1])) n--;
    return n;
  }

  /** An answer's text on one line, at most `max` long. */
  function short(text, max) {
    const t = String(text || '').replace(/[\u200b\u2060\ufeff]/g, '').replace(/</g, '‹').replace(/>/g, '›').replace(/\s+/g, ' ').trim();
    if (t.length <= max) return t;
    let cut = t.slice(0, Math.max(0, max - 1));
    const space = cut.lastIndexOf(' ');
    if (space > max * 0.7) cut = cut.slice(0, space);
    return cut.replace(/[\ud800-\udbff]$/, '').replace(/[\s,.;:–-]+$/, '') + '…';
  }

  /** How long each text may be so that together they fit in `room`: short ones whole, the long ones alike. */
  function share(lengths, room) {
    let cap = SAY_MAX;
    const total = () => lengths.reduce((n, l) => n + (l ? Math.min(l, cap) : 0), 0);
    while (cap > SAY_MIN && total() > room) cap--;
    return total() <= room ? cap : 0;
  }

  /**
   * The visible description for these cards. Each card is its link, on a line
   * of its own, at its place (`at`; without one it stays where it is, and a new
   * one goes to the end), and an answer's text under it. The lines of a card
   * that was taken out are removed. `max`: how long the text may be.
   */
  function apply(visible, before, after, max) {
    const now = normalize(after);
    const L = layout(visible, normalize(before).filter((b) => !now.some((c) => c.ask === b.ask)).concat(now));
    const lines = L.lines.slice();
    const last = lastSpot(lines);
    const blocks = [];
    now.forEach((c, i) => {
      const old = L.cards.find((x) => x.ask === c.ask);
      const at = c.at != null ? Math.min(c.at, lines.length) : old ? old.at : last;
      if (old && old.inline) {
        if (at === old.at) return; // stays inside its line
        const l = links(lines[old.at - 1]).find((x) => x.ask === c.ask);
        lines[old.at - 1] = (lines[old.at - 1].slice(0, l.at) + lines[old.at - 1].slice(l.at + l.len)).replace(/ {2,}/g, ' ').trim();
      }
      const say = c.ans ? (c.say != null ? c.say : (old && old.say) || '') : '';
      blocks.push({ ask: c.ask, at, say: short(say, SAY_MAX), order: c.at != null ? i : old ? L.cards.indexOf(old) : 100 + i });
    });
    if (!blocks.length && !L.cards.some((c) => !c.inline)) return String(visible || '');
    blocks.sort((a, b) => a.at - b.at || a.order - b.order);
    const build = (cap) => {
      const out = [];
      for (let i = 0; i <= lines.length; i++) {
        for (const b of blocks) {
          if (b.at !== i) continue;
          out.push(link(b.ask));
          if (cap && b.say) out.push(SAY + short(b.say, cap));
        }
        if (i < lines.length) out.push(lines[i]);
      }
      return out.join('\n').replace(/\n+$/, '');
    };
    const says = blocks.map((b) => b.say.length);
    const room = (max == null ? 1e6 : max - SPARE) - build(0).length - says.filter(Boolean).length * (SAY.length + 1);
    return build(share(says, room));
  }

  /** How many characters a change of cards adds to the description's text. */
  const cost = (visible, before, after) => apply(visible, before, after).length - String(visible || '').length;

  const api = { MAX, SAY, normalize, link, askIn, links, layout, lastSpot, isSay, apply, cost };
  root.StipsCardFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
