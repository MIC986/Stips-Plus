/*
 * Stips++ — the exact time of a question or an answer, in Hebrew (no DOM, tested).
 *
 * Stips shows "9 דקות" or "3 ימים"; its server sends the exact time, in
 * Israel's time ("2026/12/12 21:05:48"). This turns it into a short label next
 * to Stips's own, and a full one for a tooltip:
 *
 *   today        21:05             · full: יום שישי, 12 בדצמבר 2026, 21:05:48
 *   yesterday    אתמול 21:05
 *   this week    ד׳ 21:05
 *   this year    12.12
 *   before       12.12.25
 *
 * The question's own card gets a longer label ("היום · 21:05", "יום רביעי ·
 * 21:05", "12 בדצמבר · 21:05").
 */
(function (root) {
  'use strict';

  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const DAYS_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

  const pad = (n) => String(n).padStart(2, '0');

  /** "2026/12/12 21:05:48" -> { y, mo, d, h, mi, s } (Israel's time), or null. */
  function parse(s) {
    const m = String(s || '').match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (!m) return null;
    const t = { y: +m[1], mo: +m[2], d: +m[3], h: +m[4], mi: +m[5], s: +(m[6] || 0) };
    if (t.mo < 1 || t.mo > 12 || t.d < 1 || t.d > 31 || t.h > 23 || t.mi > 59 || t.s > 59) return null;
    return t;
  }

  let fmt = null;
  /** The time now in Israel, as { y, mo, d, h, mi, s }. */
  let lastSec = -1;
  let lastNow = null;
  function israelNow(ms) {
    // the same second asked again (a long page looks it up for every post): the same answer
    const sec = Math.floor((ms == null ? Date.now() : ms) / 1e3);
    if (sec === lastSec && lastNow) return Object.assign({}, lastNow);
    if (!fmt) {
      fmt = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Jerusalem',
        year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
      });
    }
    const p = {};
    for (const x of fmt.formatToParts(new Date(sec * 1e3))) p[x.type] = x.value;
    lastSec = sec;
    lastNow = { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second };
    return Object.assign({}, lastNow);
  }

  const dayNumber = (t) => Math.floor(Date.UTC(t.y, t.mo - 1, t.d) / 864e5);
  const weekday = (t) => new Date(Date.UTC(t.y, t.mo - 1, t.d)).getUTCDay();

  /**
   * Labels for a time: { short, long, full } or null.
   * short: next to Stips's label in lists and answers; long: on the question's
   * own card; full: everything, for the tooltip.
   */
  function label(s, nowMs) {
    const t = parse(s);
    if (!t) return null;
    const now = israelNow(nowMs);
    const days = Math.max(0, dayNumber(now) - dayNumber(t)); // a clock a little ahead is still "today"
    const hm = pad(t.h) + ':' + pad(t.mi);
    const wd = weekday(t);
    const date = t.d + ' ב' + MONTHS[t.mo - 1];
    let short;
    let day;
    if (days === 0) {
      short = hm;
      day = 'היום';
    } else if (days === 1) {
      short = 'אתמול ' + hm;
      day = 'אתמול';
    } else if (days < 7) {
      short = DAYS_SHORT[wd] + ' ' + hm;
      day = 'יום ' + DAYS[wd];
    } else if (t.y === now.y) {
      short = t.d + '.' + t.mo;
      day = date;
    } else {
      short = t.d + '.' + t.mo + '.' + String(t.y).slice(2);
      day = date + ' ' + t.y;
    }
    return {
      short,
      long: day + ' · ' + hm,
      full: 'יום ' + DAYS[wd] + ', ' + date + ' ' + t.y + ', ' + hm + ':' + pad(t.s),
    };
  }

  /** Seconds from a time to now (0 when the clock is a little behind), or NaN. */
  function age(s, nowMs) {
    const t = parse(s);
    if (!t) return NaN;
    const n = israelNow(nowMs);
    const sec = (x) => Date.UTC(x.y, x.mo - 1, x.d, x.h, x.mi, x.s) / 1e3;
    return Math.max(0, sec(n) - sec(t));
  }

  /**
   * "How long ago", worded as Stips's server words it ("12 שניות", "1 דקות",
   * "9 דקות", "שעה", "3 שעות"); null from a day on (Stips shows a date then).
   */
  function agoText(secs) {
    if (!(secs >= 0)) return null;
    if (secs < 60) return Math.max(1, Math.floor(secs)) + ' שניות';
    const m = Math.floor(secs / 60);
    if (m < 60) return m + ' דקות';
    const h = Math.floor(m / 60);
    if (h < 2) return 'שעה';
    if (h < 24) return h + ' שעות';
    return null;
  }
  const ago = (s, nowMs) => agoText(age(s, nowMs));

  /** "12 שניות" / "1 דקות" / "3 שעות" back to seconds (the least it can mean), or NaN. */
  function agoSeconds(text) {
    const m = String(text || '').trim().match(/^(?:(\d+)\s+)?(שניות|שנייה|דקות|דקה|שעות|שעה|שעתיים)$/);
    if (!m) return NaN;
    const n = m[1] ? Number(m[1]) : m[2] === 'שעתיים' ? 2 : 1;
    if (m[2].startsWith('שני')) return n;
    if (m[2].startsWith('דק')) return n * 60;
    return (m[2] === 'שעתיים' ? 2 : n) * 3600;
  }

  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const letters = (s) => String(s || '').replace(/<[^>]*>/g, '').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();

  /**
   * Which of Stips's answers (in Stips's order) is the i-th answer on the page.
   * seen: { name, text } as the page shows them. Null when it isn't certain.
   */
  function matchAnswer(entries, i, seen) {
    if (!Array.isArray(entries) || !seen) return null;
    const page = letters(seen.text);
    const named = (e) => !seen.name || norm(e.name) === norm(seen.name) || norm(e.nick) === norm(seen.name);
    const said = (e) => {
      const t = letters(e.text).slice(0, 16);
      return t ? page.indexOf(t) !== -1 : !page;
    };
    const here = entries[i];
    if (here && named(here) && said(here)) return here;
    const all = entries.filter((e) => e && named(e) && said(e));
    return all.length === 1 ? all[0] : null;
  }

  const api = { parse, israelNow, label, matchAnswer, age, ago, agoText, agoSeconds, DAYS, MONTHS };
  root.StipsTimeFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
