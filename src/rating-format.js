/*
 * Stips++ — rating questions, as plain text (pure: used by rating.js and the tests).
 *
 * Like a poll (poll-format.js), a rating is written into the question's
 * description, so everyone can read it, with or without Stips++, and nothing
 * is kept anywhere but in Stips:
 *
 *   <what is rated>
 *
 *   הדירוג נוסף באמצעות סטיפס++. איך עונים: בשורה הראשונה של התשובה כותבים
 *   רק ציון מ-1 עד 10, בצורה הזאת: 8/10. ...
 *
 * (Until 2.0.1 it also started with "מהות: דירוג"; those are read too.)
 *
 * Answers are plain answers: the score alone on the first line ("8/10"), and
 * anything else from the second line on. Scores count from anyone, however
 * the answer was written.
 */
(function (root) {
  'use strict';
  if (root.StipsRatingFormat) return;

  const HEAD_RX = /^מהות\s*[:：]\s*דירוג\s*[.!]?$/;
  const NOTE_START = 'הדירוג נוסף באמצעות סטיפס++';
  const NOTE_RX = /מ-?\s*1\s+עד\s+(\d{1,3})/;
  const SCALES = [10, 5];
  const MAX_SUBJECT = 200;

  /** An example score for a scale: 8/10, 4/5. */
  const example = (max) => Math.max(1, Math.round(max * 0.8)) + '/' + max;
  const note = (max) =>
    NOTE_START + '. איך עונים: בשורה הראשונה של התשובה כותבים רק ציון מ-1 עד ' + max + ', בצורה הזאת: ' + example(max) +
    ', בלי שום דבר נוסף באותה שורה. הסבר או כל דבר אחר אפשר לכתוב מהשורה השנייה והלאה.';

  function tidyLine(s, max) {
    const t = String(s == null ? '' : s)
      .replace(/\ufeff[\u200b-\u200d\u2060]+\ufeff/g, '') // a look (question-format.js); a joiner inside an emoji stays
      .replace(/[\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return max && t.length > max ? t.slice(0, max).trim() : t;
  }
  const lines = (text) => String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');

  /** A rating to write, cleaned up: { rating: { subject, max }, error }. */
  function clean(r) {
    const subject = tidyLine(r && r.subject, MAX_SUBJECT);
    const max = SCALES.includes(Number(r && r.max)) ? Number(r.max) : SCALES[0];
    let error = '';
    if (!subject) error = 'צריך לכתוב מה מדרגים';
    else if (HEAD_RX.test(subject) || subject.startsWith(NOTE_START)) error = 'צריך לכתוב מה מדרגים';
    return { rating: { subject, max }, error };
  }

  /** The rating as the text that goes into the question's description. */
  function build(r) {
    const { rating } = clean(r);
    return [rating.subject, '', note(rating.max)].join('\n');
  }

  /** The rating in a question's description ({ subject, max, start, end }: the lines it takes), or null. */
  function parse(text) {
    const ls = lines(text).map((l) => tidyLine(l));
    const n = ls.findIndex((l) => l.startsWith(NOTE_START));
    if (n < 1) return null;
    let i = ls.findIndex(Boolean);
    const old = HEAD_RX.test(ls[i]);
    if (!old) {
      // what is rated: the line right above how to answer
      i = n - 1;
      while (i >= 0 && !ls[i]) i--;
      if (i < 0) return null;
    }
    const m = NOTE_RX.exec(ls[n]);
    const max = m ? Number(m[1]) : 0;
    if (!SCALES.includes(max)) return null;
    const subject = tidyLine(ls.slice(old ? i + 1 : i, n).filter(Boolean).join(' '), MAX_SUBJECT);
    if (!subject) return null;
    return { subject, max, start: i, end: n + 1 };
  }

  /** The text without its rating (what's left of the description). */
  function without(text) {
    const r = parse(text);
    if (!r) return String(text == null ? '' : text);
    const ls = lines(text);
    return ls.slice(0, r.start).concat(ls.slice(r.end)).join('\n').replace(/^\n+/, '');
  }
  /** The description with this rating at its start (replacing one already there). */
  function put(text, r) {
    const rest = without(text).replace(/^\s+/, '');
    return build(r) + (rest ? '\n\n' + rest : '');
  }

  /**
   * The score an answer gives (0: none). Its first line is the score alone:
   * "8/10", "8 / 10", "8.5/10", "8 מתוך 10" or just "8". Another scale ("4/5"
   * on a question of 10) and numbers outside the scale don't count.
   */
  const SCORE_RX = /^(?:ציון\s*[:：-]?\s*)?(\d{1,3}(?:[.,]\d)?)\s*(?:(?:\/|\\|מתוך)\s*(\d{1,3}))?\s*[.!]*$/;
  function score(r, answerText) {
    const first = lines(answerText).map((l) => tidyLine(l)).find(Boolean) || '';
    const m = SCORE_RX.exec(first);
    if (!m) return 0;
    if (m[2] && Number(m[2]) !== r.max) return 0;
    const v = Number(m[1].replace(',', '.'));
    return v >= 1 && v <= r.max ? v : 0;
  }

  /**
   * Results from answers [{ id, text, userid, anon }]: one score per person
   * (their first answer that is one; anonymous answers can't be told apart, so
   * each counts). { count, avg, buckets[max] (whole scores, 8.5 counts as 9) }.
   */
  function tally(r, answers) {
    const buckets = Array.from({ length: r.max }, () => 0);
    const seen = new Set();
    let count = 0;
    let sum = 0;
    for (const a of (answers || []).slice().sort((x, y) => Number(x.id) - Number(y.id))) {
      const v = score(r, a.text);
      if (!v) continue;
      const who = !a.anon && a.userid ? String(a.userid) : '';
      if (who) {
        if (seen.has(who)) continue;
        seen.add(who);
      }
      count++;
      sum += v;
      buckets[Math.min(r.max, Math.max(1, Math.round(v))) - 1]++;
    }
    return { count, avg: count ? sum / count : 0, buckets };
  }

  /** 8.25 -> "8.3", 8 -> "8". */
  const avgText = (v) => (Math.round(v * 10) / 10).toString();

  const ratingsText = (n) => (n === 0 ? 'עדיין אין דירוגים' : n === 1 ? 'דירוג אחד' : n + ' דירוגים');

  /**
   * The results as an answer (the asker sends it, if they like):
   *
   *   תוצאות הדירוג: <what is rated>
   *   ממוצע 8.3 מתוך 10, לפי 12 דירוגים
   *   10: 3 | 9: 2 | ...
   */
  const RES_HEAD = 'תוצאות הדירוג:';
  const RES_AVG = /^ממוצע\s+(\d{1,2}(?:\.\d)?)\s+מתוך\s+(\d{1,2}),\s+לפי\s+(?:דירוג אחד|(\d{1,5})\s+דירוגים)$/;
  function resultsText(r, res) {
    const rows = [];
    for (let v = r.max; v >= 1; v--) if (res.buckets[v - 1]) rows.push(v + ': ' + res.buckets[v - 1]);
    return [RES_HEAD + ' ' + r.subject, 'ממוצע ' + avgText(res.avg) + ' מתוך ' + r.max + ', לפי ' + ratingsText(res.count), 'כמה נתנו כל ציון: ' + rows.join(' | ')].join('\n');
  }
  /** A results answer: { subject, max, res: { avg, count, buckets }, start, end }, or null. */
  function parseResults(text) {
    const ls = lines(text).map((l) => tidyLine(l));
    let i = 0;
    while (i < ls.length && !ls[i]) i++;
    if (i + 2 >= ls.length || !ls[i].startsWith(RES_HEAD)) return null;
    const m = RES_AVG.exec(ls[i + 1]);
    if (!m || !SCALES.includes(Number(m[2])) || !ls[i + 2].startsWith('כמה נתנו כל ציון:')) return null;
    const max = Number(m[2]);
    const buckets = Array.from({ length: max }, () => 0);
    for (const p of ls[i + 2].slice(ls[i + 2].indexOf(':') + 1).split('|')) {
      const q = /^\s*(\d{1,2})\s*:\s*(\d{1,5})\s*$/.exec(p);
      if (!q || Number(q[1]) < 1 || Number(q[1]) > max) return null;
      buckets[Number(q[1]) - 1] = Number(q[2]);
    }
    const count = m[3] ? Number(m[3]) : 1;
    if (buckets.reduce((x, y) => x + y, 0) !== count) return null;
    return { subject: tidyLine(ls[i].slice(RES_HEAD.length), MAX_SUBJECT), max, res: { avg: Number(m[1]), count, buckets }, start: i, end: i + 3 };
  }

  /** What goes into the answer box: the score, then a line for the rest. */
  const answerFor = (r, value) => value + '/' + r.max + '\n';

  const api = { NOTE_START, SCALES, MAX_SUBJECT, example, note, tidyLine, clean, build, parse, without, put, score, tally, avgText, ratingsText, answerFor, RES_HEAD, resultsText, parseResults };
  root.StipsRatingFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
