/*
 * Stips+ — @mention text format. No DOM, no network: shared by the content
 * script, the page hook and the node tests.
 *
 * In an answer a mention is plain text: "@" + the user's Stips nickname, so it
 * reads naturally for everyone. Nicknames may contain spaces ("פינגווין הבת"),
 * so a mention is matched against known nicknames, longest first.
 *
 * The notification is a normal Stips private message, written in Hebrew, that
 * says it was sent automatically by the extension. The extension recognizes it
 * by its signature line and shows it as a notification instead of a chat.
 */
(function (root) {
  'use strict';

  const ORIGIN = 'https://stips.co.il';
  const SIGNATURE = 'הודעה אוטומטית מהתוסף Stips+';
  const MAX_NAME = 30;

  function clip(s, n) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }

  function answerLink(askId, ansId) {
    return ORIGIN + '/ask/' + askId + (ansId ? '#answer-' + ansId : '');
  }

  /** The private message sent to a mentioned user. */
  function buildMessage(o) {
    return [
      'היי ' + clip(o.toName, 40) + ',',
      'תייגתי אותך בתשובה שכתבתי בשאלה "' + clip(o.title, 70) + '":',
      answerLink(o.askId, o.ansId),
      '',
      '(' + SIGNATURE + '. היא נשלחה כי תייגתי אותך, ולא נכתבה ידנית)',
    ].join('\n');
  }

  const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#34': '"' };

  /** Message text as plain text (the API may send it with <br> and entities). */
  function plain(msg) {
    return String(msg || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&(#?\w+);/g, (m, e) => (e in ENTITIES ? ENTITIES[e] : m));
  }

  /** A mention notification message -> its details, or null for any other message. */
  function parseMessage(msg) {
    const t = plain(msg);
    if (t.indexOf(SIGNATURE) === -1) return null;
    const m = t.match(/stips\.co\.il\/ask\/(\d+)[^\s#]*(?:#answer-(\d+))?/);
    if (!m) return null;
    const to = t.match(/^\s*היי\s+(.+?),?\s*$/m);
    const title = t.match(/בשאלה\s+"(.*)":\s*$/m);
    return {
      askId: Number(m[1]),
      ansId: m[2] ? Number(m[2]) : 0,
      toName: to ? to[1].trim() : '',
      title: title ? title[1] : '',
    };
  }

  // A mention starts after a space, a line start or punctuation, never inside
  // a word or an e-mail address ("a@b.com").
  const WORD = /[0-9A-Za-z֐-׿_]/;
  const PREFIX = /[ולבכמשה]/; // "תודה ל@דנה", "ו@רון"

  /** Can a mention start at text[i] (the "@")? */
  function canStart(text, i) {
    if (i === 0 || !WORD.test(text[i - 1])) return true;
    return PREFIX.test(text[i - 1]) && (i === 1 || !WORD.test(text[i - 2]));
  }

  function sameName(a, b) {
    return a.toLowerCase() === b.toLowerCase();
  }

  /**
   * Find mentions of known nicknames in text.
   * names: array of nicknames. Returns [{ index, length, name }] ("@" included).
   */
  function findMentions(text, names) {
    const out = [];
    if (!text || text.indexOf('@') === -1 || !names || !names.length) return out;
    const sorted = names
      .filter((n) => n && n.length <= MAX_NAME)
      .slice()
      .sort((a, b) => b.length - a.length);
    for (let i = text.indexOf('@'); i !== -1; i = text.indexOf('@', i + 1)) {
      if (!canStart(text, i)) continue;
      for (const name of sorted) {
        const cand = text.substr(i + 1, name.length);
        if (cand.length !== name.length || !sameName(cand, name)) continue;
        const after = text[i + 1 + name.length];
        if (after && WORD.test(after) && WORD.test(name[name.length - 1])) continue;
        out.push({ index: i, length: name.length + 1, name });
        i += name.length;
        break;
      }
    }
    return out;
  }

  /**
   * Every place a mention could start, with the words after the "@" (up to
   * three, for nicknames with spaces). For looking up names we don't know.
   * Returns [{ index, words }].
   */
  function mentionWords(text) {
    const out = [];
    if (!text) return out;
    for (let i = text.indexOf('@'); i !== -1; i = text.indexOf('@', i + 1)) {
      if (!canStart(text, i)) continue;
      const rest = text.slice(i + 1, i + 1 + MAX_NAME).split(/\r?\n/)[0];
      if (!rest || /^\s/.test(rest)) continue;
      const words = rest
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 3)
        .map((w) => w.replace(/[,!?:;)"'״׳]+$/, ''));
      const end = words.findIndex((w) => !w || w.indexOf('@') !== -1);
      const clean = end === -1 ? words : words.slice(0, end);
      if (clean.length) out.push({ index: i, words: clean });
    }
    return out;
  }

  /**
   * The "@query" being typed right before the caret, for the autocomplete.
   * Returns { at, query } or null. A query may hold one space (two-word names).
   */
  function activeQuery(text, caret) {
    const start = Math.max(0, caret - (MAX_NAME + 1));
    const before = text.slice(start, caret);
    const at = before.lastIndexOf('@');
    if (at === -1) return null;
    const abs = start + at;
    if (!canStart(text, abs)) return null;
    const query = before.slice(at + 1);
    if (/[\n@]/.test(query) || /^\s/.test(query) || (query.match(/ /g) || []).length > 2) return null;
    return { at: abs, query };
  }

  /** How well a nickname matches a query: 3 prefix, 2 word prefix, 1 inside, 0 none. */
  function matchScore(name, query) {
    const n = name.toLowerCase();
    const q = query.toLowerCase().trim();
    if (!q) return 1;
    if (n.startsWith(q)) return 3;
    if (n.split(/\s+/).some((w) => w.startsWith(q))) return 2;
    return n.indexOf(q) !== -1 ? 1 : 0;
  }

  /**
   * The signed-in user from a user.get_app_user answer, or null. Stips keeps
   * the id in appUser.id (userProfile.userid can be missing).
   */
  function appUserOf(j) {
    const u = j && j.status === 'ok' && j.data && j.data.appUser;
    if (!u || typeof u !== 'object') return null;
    const p = u.userProfile || {};
    const id = Number(u.id || u.userid || p.userid || 0);
    if (!id) return null;
    return { id, name: String(p.nickname || u.nickname || '').trim() };
  }

  const api = {
    appUserOf,
    SIGNATURE, buildMessage, parseMessage, plain, findMentions, mentionWords, activeQuery, matchScore, answerLink, clip,
  };
  root.StipsMentionFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
