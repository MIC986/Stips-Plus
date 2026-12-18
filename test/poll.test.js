// node test/poll.test.js
'use strict';
const P = require('../src/poll-format.js');

let n = 0;
let bad = 0;
function eq(got, want, what) {
  n++;
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  if (g !== w) {
    bad++;
    console.log('FAIL', what, '\n  got  ', g, '\n  want ', w);
  }
}

// ---- writing ------------------------------------------------------------------
const single = { question: 'איזה פרי הכי טעים?', options: ['תפוח', 'בננה', 'אבטיח'], multi: false };
const text1 = P.build(single);
eq(
  text1,
  'מהות: סקר\n\nאיזה פרי הכי טעים?\n\nתפוח\nבננה\nאבטיח\n\nהסקר נוסף באמצעות סטיפס++. יש לבחור אפשרות אחת ולכתוב את שמה בשורה הראשונה של התשובה. ניתן לפרט בשורות נפרדות.',
  'a one-answer poll, as people without Stips++ see it'
);
const multi = { question: 'מה אתם אוהבים?', options: ['ים', 'הרים', 'מדבר'], multi: true };
eq(P.build(multi).split('\n').pop(), P.MULTI_NOTE, 'a several-answers poll ends with its own line');
eq(P.build(multi).startsWith('מהות: סקר\n'), true, 'every poll starts with "מהות: סקר"');

// cleaning what the poll window gives
eq(P.clean({ question: '  שאלה  ', options: [' א ', 'א', '', 'ב'] }).poll.options, ['א', 'ב'], 'empty and repeated options go');
eq(P.clean({ question: 'ש', options: ['א'] }).error, 'צריך לפחות שתי אפשרויות שונות', 'one option is not a poll');
eq(P.clean({ question: '', options: ['א', 'ב'] }).error, 'צריך לכתוב את שאלת הסקר', 'a poll needs its question');
eq(P.clean({ question: 'ש', options: ['1.', '1)'] }).error, 'צריך לפחות שתי אפשרויות שונות', 'options that are only list marks are empty');
eq(P.clean({ question: 'ש', options: Array.from({ length: 12 }, (_, i) => 'אפשרות ' + i) }).poll.options.length, 10, 'at most 10 options');
eq(P.clean({ question: 'ש', options: ['שורה\nשנייה', 'ב'] }).poll.options[0], 'שורה שנייה', 'an option is one line');

// ---- reading -------------------------------------------------------------------
const p1 = P.parse(text1);
eq(p1 && [p1.question, p1.options, p1.multi, p1.start, p1.end], ['איזה פרי הכי טעים?', ['תפוח', 'בננה', 'אבטיח'], false, 0, 9], 'read back');
eq(P.parse(P.build(multi)).multi, true, 'several answers, read back');
eq(P.parse('סתם שאלה\nמהות: סקר'), null, 'not a poll');
eq(P.parse('מהות: סקר\n\nמה דעתכם?\n\nכן\nלא'), null, 'without the line on how to answer: just text (as before Stips++)');
eq(P.parse('  \nמהות : סקר\r\n\r\nשאלה?\r\n\r\nכן\r\nלא\r\n\r\n' + P.SINGLE_NOTE).options, ['כן', 'לא'], 'Windows line breaks, spaces around the colon');
eq(P.parse('מהות: סקר\nשאלה?\nכן\nלא\n' + P.SINGLE_NOTE).options, ['כן', 'לא'], 'empty lines dropped: the first line is the question');
eq(P.parse(text1 + '\n\nועוד קצת פירוט שלי').end, 9, 'text after the poll stays outside it');
eq(P.without(text1 + '\n\nועוד קצת פירוט שלי'), 'ועוד קצת פירוט שלי', 'the rest of the description');
eq(P.put('הפירוט שלי', single), text1 + '\n\nהפירוט שלי', 'a poll goes at the start of the description');
eq(P.put(text1 + '\n\nהפירוט שלי', multi), P.build(multi) + '\n\nהפירוט שלי', 'an edited poll replaces the old one');
eq(P.parse('מהות: סקר\n\nשאלה?\n\nכן\n\n' + P.SINGLE_NOTE), null, 'one option: not a poll');

// ---- answers as votes ---------------------------------------------------------------
eq(P.choice(p1, 'בננה\nכי היא מתוקה'), [1], 'one answer: the first line');
eq(P.choice(p1, '  בננה!  '), [1], 'spaces and marks around it');
eq(P.choice(p1, '2) בננה'), [1], 'a list number before it');
eq(P.choice(p1, '"אבטיח"'), [2], 'in quotes');
eq(P.choice(p1, 'אני חושב שבננה'), [], 'an option inside a sentence is not a vote');
eq(P.choice(p1, 'בננה\nתפוח'), [1], 'one answer: only the first line counts');
eq(P.choice(p1, '\n\nתפוח'), [0], 'empty lines before it');
const pm = P.parse(P.build(multi));
eq(P.choice(pm, 'ים\nמדבר\nבעיקר בקיץ'), [0, 2], 'several: lines at the start, while they are options');
eq(P.choice(pm, 'ים, הרים'), [0, 1], 'several on one line, with a comma');
eq(P.choice(pm, 'ים\nים'), [0], 'the same option twice counts once');
eq(P.choice(pm, 'בעיקר ים'), [], 'several: not an option on the first line, not a vote');

const t = P.tally(p1, [
  { id: 1, text: 'בננה', userid: 5 },
  { id: 2, text: 'תפוח\nפירוט', userid: 6 },
  { id: 3, text: 'אבטיח', userid: 5 }, // the same person again: their first vote counts
  { id: 4, text: 'בננה', anon: true }, // anonymous: can't be told apart, each counts
  { id: 5, text: 'בננה', anon: true, userid: 0 },
  { id: 6, text: 'סתם תשובה', userid: 7 },
]);
eq(t, { counts: [1, 3, 0], voters: 4, total: 4 }, 'results: one vote a person, from any answer');
eq(P.tally(pm, [{ id: 1, text: 'ים\nהרים', userid: 1 }, { id: 2, text: 'הרים', userid: 2 }]), { counts: [1, 2, 0], voters: 2, total: 3 }, 'several: each choice counts');

eq(P.answerFor(p1, [2]), 'אבטיח\n', 'the answer box: the option, then a new line');
eq(P.answerFor(pm, [0, 2]), 'ים\nמדבר\n', 'several: one a line');

console.log(bad ? bad + ' of ' + n + ' FAILED' : 'all ' + n + ' passed');
process.exit(bad ? 1 : 0);
