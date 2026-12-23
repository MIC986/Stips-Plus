/*
 * Stips++ — polls, as plain text (pure: used by poll.js and the tests).
 *
 * A poll is written into the question's description, so everyone can read
 * it, with or without Stips++, and nothing is kept anywhere but in Stips:
 *
 *   מהות: סקר
 *   מטרת הסקר: <why it's asked, what the asker wants to learn>   (optional)
 *
 *   <the poll's question>
 *
 *   <option 1>
 *   <option 2>
 *   ...
 *
 *   <one line saying how to answer: one option, or several>
 *
 * "מהות: סקר" is how Stips users have always marked a poll. Answers are plain
 * answers too: the chosen option on the first line (several options: one a
 * line), then anything else. Results count those answers, from anyone.
 */
(function (root) {
  'use strict';

  const HEAD = 'מהות: סקר';
  const SINGLE_NOTE = 'הסקר נוסף באמצעות סטיפס++. איך עונים: בשורה הראשונה של התשובה כותבים רק אפשרות אחת, בדיוק כמו שהיא כתובה למעלה, בלי שום דבר נוסף באותה שורה. הסבר או פירוט כותבים מהשורה השנייה והלאה.';
  const MULTI_NOTE = 'הסקר נוסף באמצעות סטיפס++. איך עונים: אפשר לבחור כמה אפשרויות. כל אפשרות כותבים בשורה משלה, בדיוק כמו שהיא כתובה למעלה, בלי שום דבר נוסף באותה שורה. הסבר או פירוט כותבים בשורות שאחרי האפשרויות.';
  // what polls made with 1.2.0 and 1.2.1 say (still read the same way)
  const OLD_NOTES = ['הסקר נוסף באמצעות סטיפס++. יש לבחור אפשרות אחת ולכתוב את שמה בשורה הראשונה של התשובה. ניתן לפרט בשורות נפרדות.', 'הסקר נוסף באמצעות סטיפס++. ניתן לבחור כמה אפשרויות ולכתוב את שמה של כל אפשרות בשורה נפרדת. ניתן להוסיף פירוט בשורות נפרדות לאחר מכן.'];
  const NOTE_START = 'הסקר נוסף באמצעות סטיפס++';
  // optional, right under "מהות: סקר": why the poll is asked (a question with
  // a reason is less likely to be removed)
  const PURPOSE = 'מטרת הסקר: ';
  const PURPOSE_RX = /^מטרת\s+הסקר\s*[:：]\s*/;
  const MAX_PURPOSE = 300;
  const MIN_OPTIONS = 2;
  const MAX_OPTIONS = 10;
  const MAX_OPTION = 80;
  const MAX_QUESTION = 200;

  const HEAD_RX = /^מהות\s*[:：]\s*סקר\s*[.!]?$/;

  /** One line of text, tidied: no line breaks, single spaces, no marks around it. */
  function tidyLine(s, max) {
    const t = String(s == null ? '' : s)
      .replace(/\ufeff[\u200b-\u200d\u2060]+\ufeff/g, '') // a look (question-format.js); a joiner inside an emoji stays
      .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return max && t.length > max ? t.slice(0, max).trim() : t;
  }

  /** How two option texts compare: case, spaces, punctuation and list marks don't matter. */
  function key(s) {
    return tidyLine(s)
      .toLowerCase()
      .replace(/^(?:[-*•·▪◦‣⁃]|\(?\d{1,2}[.)\]:-]|[א-י][.)])\s*/, '') // "1." "-" "א)"
      .replace(/["'״׳`“”„‘’«»()[\]{}<>]/g, '')
      .replace(/[.,!?;:…\-–—_~]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * A poll to write: { question, options[], multi }, cleaned up.
   * Returns { poll, error } (error: a Hebrew sentence, or '').
   */
  function clean(p) {
    const question = tidyLine(p && p.question, MAX_QUESTION);
    const purpose = tidyLine(p && p.purpose, MAX_PURPOSE).replace(PURPOSE_RX, '');
    const seen = new Set();
    const options = [];
    for (const o of (p && p.options) || []) {
      const t = tidyLine(o, MAX_OPTION);
      const k = key(t);
      if (!t || !k || seen.has(k)) continue;
      seen.add(k);
      options.push(t);
    }
    let error = '';
    if (!question) error = 'צריך לכתוב את שאלת הסקר';
    else if (options.length < MIN_OPTIONS) error = 'צריך לפחות שתי אפשרויות שונות';
    else if (options.length > MAX_OPTIONS) error = 'אפשר עד ' + MAX_OPTIONS + ' אפשרויות';
    else if (options.some((o) => HEAD_RX.test(o) || o.startsWith(NOTE_START))) error = 'אחת האפשרויות לא תקינה';
    return { poll: { question, options: options.slice(0, MAX_OPTIONS), multi: !!(p && p.multi), purpose }, error };
  }

  /** The poll as the text that goes into the question's description. */
  function build(p) {
    const { poll } = clean(p);
    const head = poll.purpose ? [HEAD, PURPOSE + poll.purpose] : [HEAD];
    return head.concat(['', poll.question, '', poll.options.join('\n'), '', poll.multi ? MULTI_NOTE : SINGLE_NOTE]).join('\n');
  }

  const lines = (text) => String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');

  /**
   * The poll in a question's description, or null.
   * { question, options[], multi, start, end } — start/end: the lines it takes
   * (end: the line after its last), so the rest of the text can stay as it is.
   */
  function parse(text) {
    const ls = lines(text).map((l) => tidyLine(l));
    let i = 0;
    while (i < ls.length && !ls[i]) i++;
    if (i >= ls.length || !HEAD_RX.test(ls[i])) return null;
    const start = i;
    let note = -1;
    for (let j = i + 1; j < ls.length; j++) {
      if (ls[j].startsWith(NOTE_START)) {
        note = j;
        break;
      }
    }
    if (note < 0) return null;
    const multi = /כמה אפשרויות|כל אפשרות/.test(ls[note]);
    // the purpose (optional): the line(s) right under the head that start with "מטרת הסקר:"
    let from = start + 1;
    while (from < note && !ls[from]) from++;
    let purpose = '';
    if (from < note && PURPOSE_RX.test(ls[from])) {
      purpose = ls[from].replace(PURPOSE_RX, '');
      from++;
      // it may go on over more lines, until an empty one
      while (from < note && ls[from]) purpose += ' ' + ls[from++];
      purpose = tidyLine(purpose, MAX_PURPOSE);
    }
    // the question: the first paragraph; the options: the lines after it
    const body = ls.slice(from, note);
    let a = 0;
    while (a < body.length && !body[a]) a++;
    let b = a;
    while (b < body.length && body[b]) b++;
    let question;
    let rest;
    if (b < body.length) {
      question = body.slice(a, b).join(' ');
      rest = body.slice(b);
    } else {
      // no empty line in between (Stips may have dropped it): the first line is the question
      question = body[a] || '';
      rest = body.slice(a + 1);
    }
    const seen = new Set();
    const options = [];
    for (const l of rest) {
      const k = key(l);
      if (!l || !k || seen.has(k)) continue;
      seen.add(k);
      options.push(l);
    }
    if (!question || options.length < MIN_OPTIONS || options.length > MAX_OPTIONS) return null;
    return { question, options, multi, purpose, start, end: note + 1 };
  }

  /** The text with its poll taken out (what's left of the description). */
  function without(text) {
    const p = parse(text);
    if (!p) return String(text == null ? '' : text);
    const ls = lines(text);
    return ls
      .slice(0, p.start)
      .concat(ls.slice(p.end))
      .join('\n')
      .replace(/^\n+/, '');
  }

  /** The description with this poll at its start (replacing a poll already there). */
  function put(text, p) {
    const rest = without(text).replace(/^\s+/, '');
    return build(p) + (rest ? '\n\n' + rest : '');
  }

  /**
   * Which options an answer chose: an array of option indexes (empty: not a vote).
   * One option: its first line. Several: the lines at its start, while they
   * are options (the rest is the answer's own words).
   */
  function choice(poll, answerText) {
    const keys = poll.options.map(key);
    const ls = lines(answerText)
      .map((l) => tidyLine(l))
      .filter(Boolean);
    const idx = (l) => keys.indexOf(key(l));
    if (!ls.length) return [];
    if (!poll.multi) {
      const i = idx(ls[0]);
      return i < 0 ? [] : [i];
    }
    const out = [];
    for (const l of ls) {
      // several on one line, with commas ("א, ב")
      const parts = idx(l) >= 0 ? [l] : l.split(/\s*[,،]\s*/);
      const hits = parts.map(idx);
      if (!hits.length || hits.some((h) => h < 0)) break;
      for (const h of hits) if (!out.includes(h)) out.push(h);
    }
    return out.sort((x, y) => x - y);
  }

  /**
   * Results from answers [{ id, text, userid, anon }]: one vote per person
   * (their first answer that is a vote; anonymous answers can't be told apart,
   * so each counts). { counts[], voters, total } — total: all choices made.
   */
  function tally(poll, answers) {
    const counts = poll.options.map(() => 0);
    const voted = new Set();
    let voters = 0;
    const sorted = (answers || []).slice().sort((a, b) => Number(a.id) - Number(b.id));
    for (const a of sorted) {
      const c = choice(poll, a.text);
      if (!c.length) continue;
      const who = !a.anon && a.userid ? String(a.userid) : '';
      if (who) {
        if (voted.has(who)) continue;
        voted.add(who);
      }
      voters++;
      for (const i of c) counts[i]++;
    }
    return { counts, voters, total: counts.reduce((s, n) => s + n, 0) };
  }

  /** What goes into the answer box for these choices: one a line, then a line to write more. */
  function answerFor(poll, chosen) {
    const picked = chosen.filter((i) => i >= 0 && i < poll.options.length);
    return picked.map((i) => poll.options[i]).join('\n') + '\n';
  }

  // ------------------------------------------------- published results ---
  //
  // The asker can post the results as an answer. It is plain text, so it reads
  // well without Stips++; with Stips++ it shows as a results card:
  //
  //   תוצאות הסקר
  //   <the poll's question>
  //
  //   <option> – <N> הצבעות (<P>%)
  //   ...
  //
  //   עד עכשיו הצביעו <N> אנשים.
  //   אפשר היה לבחור כמה אפשרויות, ולכן הסכום יכול לעבור 100%.   (several only)
  //   הסקר עדיין פתוח, ואפשר להמשיך להצביע בתשובה לשאלה.
  //
  // Its first line is no option, so it never counts as a vote.

  const RES_HEAD = 'תוצאות הסקר';
  const RES_MULTI = 'אפשר היה לבחור כמה אפשרויות, ולכן הסכום יכול לעבור 100%.';
  const RES_OPEN = 'הסקר עדיין פתוח, ואפשר להמשיך להצביע בתשובה לשאלה.';
  const RES_ROW_RX = /^(.+?)\s+[–-]\s+(?:(\d+)\s+הצבעות|הצבעה\s+אחת|אין\s+הצבעות)\s+\((\d{1,3})%\)$/;
  const RES_VOTERS_RX = /^עד\s+עכשיו\s+הצביע(?:ו\s+(\d+)\s+אנשים|\s+אדם\s+אחד)\.?$/;

  const votesWord = (n) => (n === 1 ? 'הצבעה אחת' : n === 0 ? 'אין הצבעות' : n + ' הצבעות');
  const share = (n, voters) => (voters ? Math.round((n / voters) * 100) : 0);

  /** The answer that publishes the results: res is tally()'s { counts, voters }. */
  function resultsText(poll, res) {
    const voters = res.voters || 0;
    const rows = poll.options.map((o, i) => o + ' – ' + votesWord(res.counts[i] || 0) + ' (' + share(res.counts[i] || 0, voters) + '%)');
    const out = [RES_HEAD, tidyLine(poll.question), ''].concat(rows, ['', voters === 1 ? 'עד עכשיו הצביע אדם אחד.' : 'עד עכשיו הצביעו ' + voters + ' אנשים.']);
    if (poll.multi) out.push(RES_MULTI);
    out.push(RES_OPEN);
    return out.join('\n');
  }

  /**
   * A published results answer, read back: { question, options, counts, voters,
   * multi, start, end } (lines start..end-1 are the results), or null.
   */
  function parseResults(text) {
    const ls = lines(text).map((l) => tidyLine(l));
    let i = 0;
    while (i < ls.length && !ls[i]) i++;
    if (ls[i] !== RES_HEAD) return null;
    const start = i++;
    while (i < ls.length && !ls[i]) i++;
    const question = ls[i++];
    if (!question || RES_ROW_RX.test(question)) return null;
    const options = [];
    const counts = [];
    for (; i < ls.length; i++) {
      if (!ls[i]) continue;
      const m = RES_ROW_RX.exec(ls[i]);
      if (!m) break;
      options.push(m[1]);
      counts.push(m[2] != null ? Number(m[2]) : /אחת/.test(ls[i]) ? 1 : 0);
    }
    if (options.length < MIN_OPTIONS || options.length > MAX_OPTIONS) return null;
    const v = RES_VOTERS_RX.exec(ls[i] || '');
    if (!v) return null;
    const voters = v[1] != null ? Number(v[1]) : 1;
    let end = ++i;
    let multi = false;
    for (let k = 0; k < 2 && i < ls.length; k++, i++) {
      if (ls[i] === RES_MULTI) multi = true;
      else if (ls[i] !== RES_OPEN) break;
      end = i + 1;
    }
    return { question, options, counts, voters, multi, start, end };
  }

  const api = { HEAD, PURPOSE, MAX_PURPOSE, SINGLE_NOTE, MULTI_NOTE, OLD_NOTES, NOTE_START, MIN_OPTIONS, MAX_OPTIONS, MAX_OPTION, MAX_QUESTION, RES_HEAD, tidyLine, key, clean, build, parse, without, put, choice, tally, answerFor, resultsText, parseResults };
  root.StipsPollFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
