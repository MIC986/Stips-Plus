// node test/saved.test.js
'use strict';
const SF = require('../src/saved-format.js');
const Q = require('../src/chat-quote-format.js');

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

// ---- saved questions and answers ----------------------------------------------
const ask = (id) => ({ objType: 'ask', meta: { active: true }, data: { id, q: 'שאלה ' + id, answer_count: 2 }, extra: { hebrew_time: '5 דקות' } });
const ans = (id, askid) => ({ objType: 'ans', meta: { active: true }, data: { id, a: 'תשובה ' + id, askid }, extra: {} });

let s = SF.empty();
SF.add(s, 'ask', ask(10), null, 1000);
SF.add(s, 'ask', ask(11), null, 2000);
eq(s.ask.map((e) => e.id), [11, 10], 'the newest saved question is first');
SF.add(s, 'ask', ask(10), null, 3000);
eq(s.ask.map((e) => e.id), [10, 11], 'saving again moves it to the top, once');
eq(SF.has(s, 'ask', '10'), true, 'has() takes an id as text too');
SF.remove(s, 'ask', 10);
eq(s.ask.map((e) => e.id), [11], 'removing it');
eq(SF.has(s, 'ask', 10), false, 'removed is not saved');

SF.add(s, 'ans', ans(500, 77), { askid: 77, q: '  איך   מתחילים?  ' }, 4000);
eq([s.ans[0].askid, s.ans[0].q], [77, 'איך מתחילים?'], 'an answer keeps its question and title (tidied)');
SF.add(s, 'ans', ans(501, 0), {}, 5000);
eq(s.ans.length, 1, 'an answer with no question is not saved');
SF.add(s, 'ans', ans(502, 88), null, 6000);
eq(s.ans[0].askid, 88, 'the question can come from the answer itself');

// class instances and functions become plain data
class Thing { constructor() { this.data = { id: 900, q: 'x' }; this.fn = () => 1; } }
SF.add(s, 'ask', new Thing(), null, 7000);
eq(Object.keys(s.ask[0].raw), ['data'], 'kept as plain data');

// what comes back from storage is checked
const messy = { ask: [{ id: 1, at: 5, raw: ask(1) }, { id: 1, at: 9, raw: ask(1) }, { id: 0, raw: ask(0) }, null, { id: 3 }], ans: [{ id: 4, raw: ans(4, 0) }, { id: 5, at: 1, raw: ans(5, 9) }], junk: 1 };
const clean = SF.normalize(messy);
eq(clean.ask.map((e) => e.id), [1], 'duplicates and broken entries are dropped');
eq(clean.ans.map((e) => [e.id, e.askid]), [[5, 9]], 'an answer without a question is dropped');
eq(SF.normalize(null), SF.empty(), 'nothing stored');
eq(SF.normalize('oops'), SF.empty(), 'garbage stored');

// a fake localStorage
const mem = { v: {}, getItem(k) { return k in this.v ? this.v[k] : null; }, setItem(k, x) { this.v[k] = String(x); } };
eq(SF.save(s, mem), true, 'saved');
eq(SF.load(mem).ask.map((e) => e.id), s.ask.map((e) => e.id), 'and read back');
const many = SF.empty();
for (let i = 1; i <= SF.MAX + 20; i++) SF.add(many, 'ask', ask(i), null, i);
eq(many.ask.length, SF.MAX, 'at most MAX of a kind');
eq(many.ask[0].id, SF.MAX + 20, 'the oldest go first');

// ---- chat reply quotes -----------------------------------------------------------
// marked like a reply to an answer: "^" one message up, "^^" two, "^7" seven
eq(Q.line('היי, מה קורה?', 1), '^ "היי, מה קורה?"', 'the quote line: the last message');
eq(Q.line('היי, מה קורה?', 3), '^^^ "היי, מה קורה?"', 'three up');
eq(Q.line('היי, מה קורה?', 12), '^12 "היי, מה קורה?"', 'far up: the number');
eq(Q.line('היי', 0), '^ "היי"', 'unknown distance: one caret');
eq(Q.build('היי, מה קורה?', 'הכל טוב!', 2), '^^ "היי, מה קורה?"\nהכל טוב!', 'a reply: the quote line, then the reply');
eq(Q.build('היי', '   ', 1), '   ', 'nothing written: nothing quoted');
eq(Q.line('', 1), '', 'an empty message has nothing to quote');
eq(Q.snippet('שורה ראשונה\nשורה שנייה'), 'שורה ראשונה שורה שנייה', 'lines become one');
const long = 'מילה '.repeat(40);
const sn = Q.snippet(long);
eq(sn.length <= Q.MAX + 1 && sn.endsWith('…'), true, 'a long message is cut with …');
eq(sn.includes('מיל…'), false, 'cut between words');
eq(Q.line('^ "היי"\nהכל טוב', 1), '^ "הכל טוב"', 'a reply to a reply quotes the reply');
eq(Q.parse('^^ "היי, מה קורה?"\nהכל טוב!\nואצלך?'), { quote: 'היי, מה קורה?', distance: 2, text: 'הכל טוב!\nואצלך?' }, 'reading a reply');
eq(Q.parse('^15 "x"\ny').distance, 15, '"^15"');
eq(Q.parse('15^ "x"\ny').distance, 15, '"15^"');
eq(Q.parse('↩ "היי"\nכן'), { quote: 'היי', distance: 0, text: 'כן' }, 'the older "↩" is still read');
eq(Q.parse('^ "ציטוט עם "מרכאות" בפנים"\nכן'), { quote: 'ציטוט עם "מרכאות" בפנים', distance: 1, text: 'כן' }, 'quotes inside the quote');
eq(Q.parse('היי\n^ "x"'), null, 'only the first line counts');
eq(Q.parse('^^ אבל בלי מרכאות\nטקסט'), null, 'a plain "^" reply is not a quote');
eq(Q.parse('^_^ "x"'), null, 'a smiley is not a mark');
eq(Q.parse('^ ""\nטקסט'), null, 'an empty quote is not a quote');
eq(Q.matches('היי, מה קורה?', 'היי, מה קורה?'), true, 'the quoted message');
eq(Q.matches(Q.snippet(long), long), true, 'a cut quote matches its message');
eq(Q.matches('היי', 'ביי'), false, 'another message');
eq(Q.matches('הכל טוב', '^ "היי"\nהכל טוב'), true, 'a quoted reply is matched by its own text');
eq(Q.parse(Q.build('ההודעה', 'תשובה', 4)), { quote: Q.snippet('ההודעה'), distance: 4, text: 'תשובה' }, 'build and parse agree');

console.log(bad ? `${bad} of ${n} failed` : `all ${n} passed`);
process.exit(bad ? 1 : 0);
