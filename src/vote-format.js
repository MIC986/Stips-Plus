/*
 * Stips++ — answer votes: the numbers (no page, testable in node).
 *
 * Stips sends, for every answer, the number of votes (votes_count), the net
 * score (votes_score) and your own vote (userVote: 1, -1 or 0). From these the
 * likes and dislikes are exact: (count ± score) / 2. Stips itself only moves
 * the net score when you vote, so the live numbers are the ones Stips sent,
 * with your vote then swapped for the vote you have now. Anything that doesn't
 * add up gives null: nothing is ever guessed.
 */
(function (root) {
  'use strict';

  const SHOW_PERCENT_FROM = 4; // net score of +4 / -4 or more

  const vote = (v) => (Number(v) === 1 ? 1 : Number(v) === -1 ? -1 : 0);
  const int = (n) => (typeof n === 'number' || (typeof n === 'string' && n.trim() !== '') ? Number(n) : NaN);

  /** Likes and dislikes from Stips's numbers, or null if they don't add up. */
  function split(count, score) {
    const c = int(count);
    const s = int(score);
    if (!Number.isInteger(c) || !Number.isInteger(s) || c < 0 || Math.abs(s) > c || (c + s) % 2 !== 0) return null;
    return { up: (c + s) / 2, down: (c - s) / 2 };
  }

  /** Share of likes, rounded to a whole percent, or null with no votes. */
  function percent(up, down) {
    const total = up + down;
    return total > 0 ? Math.round((up / total) * 100) : null;
  }

  /** All the numbers: { up, down, total, net, percent }. */
  function numbers(up, down) {
    return { up, down, total: up + down, net: up - down, percent: percent(up, down) };
  }

  /**
   * The numbers now. entry: what Stips sent { count, score, vote }; now: your
   * vote on the page (1, -1, 0). Null if Stips's numbers don't add up.
   */
  function live(entry, now) {
    if (!entry) return null;
    const base = split(entry.count, entry.score);
    if (!base) return null;
    const was = vote(entry.vote);
    const is = vote(now);
    const up = base.up - (was === 1 ? 1 : 0) + (is === 1 ? 1 : 0);
    const down = base.down - (was === -1 ? 1 : 0) + (is === -1 ? 1 : 0);
    if (up < 0 || down < 0) return null;
    return numbers(up, down);
  }

  /** Is the percentage shown (net +4 or more, or -4 or less)? */
  const showPercent = (n) => !!n && n.total > 0 && n.percent != null && Math.abs(n.net) >= SHOW_PERCENT_FROM;

  // ------------------------------------------------ which answer is which ---

  const letters = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/<[^>]*>/g, ' ')
      .replace(/[^\p{L}\p{N}]+/gu, '');
  const sameName = (a, b) => !!a && !!b && letters(a) === letters(b);

  /**
   * Which of Stips's answers an answer on the page is. entries: in Stips's
   * order; i: the answer's place on the page; seen: { score, vote, name, text }
   * as shown. The answer at the same place is taken when its score matches
   * and its name or text does; otherwise the one answer anywhere that matches
   * everything. Null when unsure.
   */
  function pick(entries, i, seen) {
    if (!Array.isArray(entries) || !seen || !Number.isFinite(seen.score)) return null;
    const pageText = letters(seen.text);
    const fits = (e) => {
      if (!e) return false;
      const n = live(e, seen.vote);
      return !!n && n.net === seen.score;
    };
    const named = (e) => !seen.name || sameName(e.name, seen.name) || sameName(e.nick, seen.name);
    const said = (e) => {
      const t = letters(e.text).slice(0, 24);
      return !t ? !pageText : pageText.indexOf(t.slice(0, Math.min(16, t.length))) !== -1;
    };
    const here = entries[i];
    if (fits(here) && (said(here) || (seen.name && named(here)))) return here;
    const all = entries.filter((e) => fits(e) && named(e) && said(e));
    return all.length === 1 ? all[0] : null;
  }

  const api = { split, percent, numbers, live, showPercent, pick, SHOW_PERCENT_FROM };
  root.StipsVoteFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
