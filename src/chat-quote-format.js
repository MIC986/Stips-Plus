/*
 * Stips++ — a reply to one private message, with a quote of it.
 *
 * Stips has no replies in chats, so the reply is marked the way people
 * already mark a reply to an answer, with "^" (markers.js): "^" is the
 * message right above mine, "^^" two up, "^7" seven up. After the mark comes
 * the start of the message it answers, so everyone can read it, with or
 * without Stips++:
 *
 *   ^^ "היי, מה קורה?"
 *   הכל טוב!
 *
 * Stips++ shows that line as a quote box above the reply, like WhatsApp,
 * and a tap on it goes to the message it quotes.
 * (1.2.2 test builds wrote "↩" instead of the "^": still read.)
 *
 * No DOM here, so it can be tested in Node.
 */
(function (root) {
  'use strict';

  const MAX = 80; // characters of the quoted message
  const MAX_DISTANCE = 9999;
  // the mark: "^", "^^^", "^12", "12^", or the old "↩"
  const LINE_RX = /^[ \t\u00a0]*(?:(\^{1,3})|\^(\d{1,4})|(\d{1,4})\^|↩)[ \t\u00a0]*"(.+)"[ \t\u00a0]*$/;

  /** How many messages up, as the "^" says it (the same as an answer's reply). */
  function marker(distance) {
    const d = Math.floor(Number(distance));
    if (!(d >= 1) || d > MAX_DISTANCE) return '^';
    return d <= 3 ? '^'.repeat(d) : '^' + d;
  }

  /** The text of a message without its own quote line (a reply to a reply quotes the reply). */
  function bodyOf(text) {
    const t = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    const nl = t.indexOf('\n');
    const first = nl === -1 ? t : t.slice(0, nl);
    return LINE_RX.test(first) ? (nl === -1 ? '' : t.slice(nl + 1)) : t;
  }

  /** What is quoted: the message's first words, on one line. */
  function snippet(text) {
    let s = bodyOf(text).replace(/\s+/g, ' ').trim();
    if (s.length > MAX) {
      s = s.slice(0, MAX);
      const sp = s.lastIndexOf(' ');
      if (sp > MAX * 0.6) s = s.slice(0, sp);
      s = s.replace(/[\s.,!?-]+$/, '') + '…';
    }
    return s;
  }

  /**
   * The line put first in the reply, or '' when there is nothing to quote.
   * distance: how many messages up the quoted one is, counting my reply's
   * place (1 = the last message in the chat).
   */
  function line(text, distance) {
    const s = snippet(text);
    return s ? marker(distance) + ' "' + s + '"' : '';
  }

  /** The reply as sent: the quote line, then what was written. */
  function build(quotedText, reply, distance) {
    const l = line(quotedText, distance);
    const r = String(reply == null ? '' : reply);
    if (!l || !r.trim()) return r;
    return l + '\n' + r;
  }

  /** A message -> { quote, distance, text } when it starts with a quote line, else null (distance 0: not said). */
  function parse(text) {
    const t = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    const nl = t.indexOf('\n');
    const first = nl === -1 ? t : t.slice(0, nl);
    const m = first.match(LINE_RX);
    if (!m) return null;
    const distance = m[1] ? m[1].length : m[2] ? parseInt(m[2], 10) : m[3] ? parseInt(m[3], 10) : 0;
    return { quote: m[4].trim(), distance, text: nl === -1 ? '' : t.slice(nl + 1) };
  }

  /** Is this message the one quoted? (the quote is its start, maybe cut with "…") */
  function matches(quote, text) {
    const q = String(quote || '').replace(/…$/, '').replace(/\s+/g, ' ').trim();
    if (!q) return false;
    const s = bodyOf(text).replace(/\s+/g, ' ').trim();
    return s === q || s.startsWith(q);
  }

  const api = { MAX, marker, snippet, line, build, parse, matches, bodyOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StipsChatQuote = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
