// node test/time-format.test.js — exact times in Hebrew.
'use strict';
const assert = require('assert');
const T = require('../src/time-format.js');

let n = 0;
const eq = (a, b, msg) => {
  assert.deepStrictEqual(a, b, msg);
  n++;
};

// "now": Sunday 13 December 2026, 14:30 in Israel (12:30 UTC, winter time)
const NOW = Date.UTC(2026, 11, 13, 12, 30, 0);
eq(T.israelNow(NOW), { y: 2026, mo: 12, d: 13, h: 14, mi: 30, s: 0 });
eq(T.israelNow(Date.UTC(2026, 6, 1, 21, 30)).d, 2, 'summer time: past midnight in Israel');

eq(T.parse('2026/12/12 21:05:48'), { y: 2026, mo: 12, d: 12, h: 21, mi: 5, s: 48 });
eq(T.parse('2026-01-05 08:00'), { y: 2026, mo: 1, d: 5, h: 8, mi: 0, s: 0 });
eq(T.parse('2026/13/01 10:00:00'), null);
eq(T.parse(''), null);
eq(T.parse(null), null);

const L = (s) => T.label(s, NOW);
eq(L('2026/12/13 09:07:03'), { short: '09:07', long: 'היום · 09:07', full: 'יום ראשון, 13 בדצמבר 2026, 09:07:03' });
eq(L('2026/12/12 21:05:48'), { short: 'אתמול 21:05', long: 'אתמול · 21:05', full: 'יום שבת, 12 בדצמבר 2026, 21:05:48' });
eq(L('2026/12/09 23:59:00').short, 'ד׳ 23:59', 'this week: the day');
eq(L('2026/12/09 23:59:00').long, 'יום רביעי · 23:59');
eq(L('2026/12/07 10:00:00').short, 'ב׳ 10:00', 'six days ago');
eq(L('2026/12/06 10:00:00').short, '6.12', 'a week ago: the date');
eq(L('2026/12/06 10:00:00').long, '6 בדצמבר · 10:00');
eq(L('2025/03/01 10:00:00').short, '1.3.25', 'another year');
eq(L('2025/03/01 10:00:00').long, '1 במרץ 2025 · 10:00');
eq(L('2026/12/13 14:31:10').short, '14:31', 'a clock a little ahead is still today');
eq(L('not a time'), null);

// answers on the page -> Stips's answers
const list = [
  { id: 1, name: 'שירה', nick: 'שירה', text: 'הכי טוב להתחיל עם פייתון', time: 't1' },
  { id: 2, name: 'אנונימי', nick: 'אנונימי', text: 'אני התחלתי עם <b>JavaScript</b>', time: 't2' },
  { id: 3, name: 'אנונימי', nick: 'אנונימי', text: 'אני התחלתי עם JavaScript', time: 't3' },
];
eq(T.matchAnswer(list, 0, { name: 'שירה', text: 'הכי טוב להתחיל עם פייתון, יש המון חומר' }).id, 1);
eq(T.matchAnswer(list, 1, { name: 'אנונימי', text: 'אני התחלתי עם JavaScript ולא מתחרט' }).id, 2, 'same place');
eq(T.matchAnswer(list, 7, { name: 'שירה', text: 'הכי טוב להתחיל עם פייתון' }).id, 1, 'elsewhere in the list');
eq(T.matchAnswer(list, 7, { name: 'אנונימי', text: 'אני התחלתי עם JavaScript' }), null, 'two could fit: none');
eq(T.matchAnswer(list, 0, { name: 'דן', text: 'משהו אחר' }), null);
eq(T.matchAnswer(null, 0, { name: 'a' }), null);

// "how long ago", worded as Stips's server words it
eq(T.agoText(12), '12 שניות');
eq(T.agoText(0), '1 שניות');
eq(T.agoText(60), '1 דקות', 'as Stips writes it');
eq(T.agoSeconds('דקה'), 60);
eq(T.agoText(150), '2 דקות');
eq(T.agoText(3599), '59 דקות');
eq(T.agoText(3600), 'שעה');
eq(T.agoText(2 * 3600), '2 שעות');
eq(T.agoText(23 * 3600 + 59), '23 שעות');
eq(T.agoText(24 * 3600), null, 'a date from a day on');
eq(T.agoSeconds('9 דקות'), 540);
eq(T.agoSeconds(' שעה '), 3600);
eq(T.agoSeconds('51 שניות'), 51);
eq(Number.isNaN(T.agoSeconds('14 בדצמבר 2026, 15:37')), true, 'a date is not "ago"');
eq(T.age('2026/12/12 21:05:00', Date.UTC(2026, 11, 12, 19, 6, 30)), 90, 'Israel is UTC+2 in December');

console.log('time-format: ' + n + ' checks passed');
