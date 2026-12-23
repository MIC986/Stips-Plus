// Stips++ — a question's look, ratings, and question cards in a profile.
const assert = require('assert');
const QF = require('../src/question-format.js');
const PF = require('../src/profile-format.js');
const R = require('../src/rating-format.js');
const PL = require('../src/poll-format.js');
const CF = require('../src/card-format.js');
const X = require('../src/export-format.js');

// --- the look in a question's details
{
  const look = { border: 118, pattern: { id: 105, color: 9, level: 3 }, theme: 5 };
  const text = 'מה דעתכם?\nשורה שנייה https://i.ibb.co/x/a.png';
  const kept = QF.put(text, look);
  const p = QF.parse(kept);
  assert.strictEqual(p.status, 'ok');
  assert.deepStrictEqual(p.look, look);
  assert.strictEqual(p.clean, text, 'the visible text is untouched');
  assert.ok(kept.endsWith(text) && /^[\u200b\u200c\u200d\u2060\ufeff]+$/.test(kept.slice(0, -text.length)), 'all that is added is invisible');
  assert.ok(QF.encode(look).length <= 60, 'small: ' + QF.encode(look).length);
  assert.strictEqual(QF.put(text, null), text, 'no look: nothing added');
  assert.strictEqual(QF.put(kept, null), text, 'taking a look off');
  assert.deepStrictEqual(QF.parse(QF.put(kept, { border: 3 })).look, { border: 3, pattern: null, theme: 0 }, 'one look at a time');
  assert.strictEqual(QF.strip(kept), text);
  assert.strictEqual(QF.parse('').status, 'none');
  assert.strictEqual(QF.parse(null).clean, '');
  assert.deepStrictEqual(QF.parse(QF.encode(look)).look, look, 'a question with no words in its details');
  // broken: hidden, and no look
  const b = kept.slice(0, 9) + (kept[9] === '\u200b' ? '\u200c' : '\u200b') + kept.slice(10);
  assert.deepStrictEqual([QF.parse(b).status, QF.parse(b).look, QF.parse(b).clean], ['corrupt', null, text]);
  // a profile's block isn't a question's, and the other way round
  const prof = PF.encode({ frame: 7 });
  assert.strictEqual(QF.parse(prof + 'שלום').status, 'none');
  assert.ok(!(PF.parse(kept).look || PF.parse(kept).style), 'a profile does not read a question');
  // every part alone, and nonsense
  for (const l of [{ border: 1 }, { theme: 11 }, { pattern: { id: 1, color: 0, level: 1 } }]) assert.ok(QF.same(QF.parse(QF.encode(l)).look, l));
  assert.ok(QF.isPlain({ border: -1, theme: 'x', pattern: { id: 0 } }) && QF.isPlain(null));
  // together with a poll or a rating
  const poll = PL.build({ question: 'מה עדיף?', options: ['ים', 'הרים'], multi: false });
  assert.deepStrictEqual(PL.parse(QF.parse(QF.put(poll, look)).clean).options.map((o) => o.text || o), ['ים', 'הרים']);
  assert.ok(PL.parse(QF.put(poll, look)), 'a poll is read even with the look before it');
  assert.ok(R.parse(QF.put(R.build({ subject: 'הציור שלי', max: 10 }), look)), 'and a rating');
  // an exported question has no invisible leftovers
  assert.ok(!/[\u200b\u200d\u2060\ufeff]/.test(X.cleanText ? X.cleanText(kept) : ''), 'export: clean');
}

// --- a rating in the details
{
  const t = R.build({ subject: 'הציור שלי', max: 10 });
  assert.ok(t.startsWith('מהות: דירוג\n') && t.includes('8/10') && t.includes('מהשורה השנייה'), 'clear to anyone');
  assert.deepStrictEqual((({ subject, max }) => ({ subject, max }))(R.parse(t)), { subject: 'הציור שלי', max: 10 });
  const all = R.put('עוד פרטים\nhttps://youtu.be/abc', { subject: 'א', max: 5 });
  assert.strictEqual(R.without(all), 'עוד פרטים\nhttps://youtu.be/abc');
  assert.strictEqual(R.parse(R.put(all, { subject: 'ב', max: 10 })).max, 10, 'an edited rating replaces the old one');
  assert.strictEqual((R.put(all, { subject: 'ב', max: 10 }).match(/מהות/g) || []).length, 1);
  assert.strictEqual(R.parse('סתם שאלה'), null);
  assert.strictEqual(R.parse('מהות: דירוג\n\nבלי הסבר'), null);
  assert.ok(R.clean({ subject: '  ' }).error && !R.clean({ subject: 'x' }).error);
  assert.strictEqual(PL.parse(t), null, 'a rating is not a poll');
  assert.strictEqual(R.parse(R.build({ subject: 'המשפחה 👨‍👩‍👧', max: 5 })).subject, 'המשפחה 👨‍👩‍👧', 'an emoji of several parts stays whole');
  // people without Stips++ read who added it and how to answer, in polls and in ratings
  for (const x of [R.build({ subject: 'א', max: 5 }), t, PL.build({ question: 'א', options: ['ב', 'ג'], multi: false }), PL.build({ question: 'א', options: ['ב', 'ג'], multi: true })]) {
    assert.ok(/ נוסף באמצעות סטיפס\+\+\. איך עונים: /.test(x) && /בשורה/.test(x) && /הסבר/.test(x), 'explained: ' + x);
  }

  const r = { subject: 'x', max: 10 };
  const s = (a) => R.score(r, a);
  assert.strictEqual(s('8/10\nממש אהבתי את הצבעים'), 8);
  assert.deepStrictEqual(['8 / 10', '8', ' 10/10!', '7.5/10', '7,5/10', '8 מתוך 10', 'ציון: 9', '\n\n6/10'].map(s), [8, 8, 10, 7.5, 7.5, 8, 9, 6]);
  assert.deepStrictEqual(['', 'יפה 8/10', '11/10', '0/10', '4/5', '8/10 אהבתי', '2026', 'אהבתי\n8/10', '-3'].map(s), [0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.strictEqual(R.answerFor(r, 8), '8/10\n');
  assert.strictEqual(s(R.answerFor(r, 8) + 'כי ככה'), 8, 'what the buttons write counts like what people write');

  const res = R.tally(r, [
    { id: 3, text: '10/10', userid: 5 },
    { id: 1, text: '6/10\nככה', userid: 5 },
    { id: 2, text: '8', userid: 6 },
    { id: 4, text: '9/10', anon: true, userid: 0 },
    { id: 5, text: '9/10', anon: true, userid: 0 },
    { id: 6, text: 'סתם', userid: 7 },
  ]);
  assert.strictEqual(res.count, 4, 'one for a person, each anonymous one');
  assert.strictEqual(res.avg, 8);
  assert.deepStrictEqual(res.buckets, [0, 0, 0, 0, 0, 1, 0, 1, 2, 0]);
  const out = R.resultsText(r, res);
  const back = R.parseResults(out + '\n\nתודה לכולם');
  assert.deepStrictEqual([back.max, back.res.avg, back.res.count, back.res.buckets], [10, 8, 4, res.buckets]);
  assert.strictEqual(R.score(r, out), 0, 'the results are not a score');
  assert.strictEqual(R.parseResults(out.replace('4 דירוגים', '5 דירוגים')), null, 'numbers that do not add up');
  assert.deepStrictEqual(R.tally(r, []), { count: 0, avg: 0, buckets: Array(10).fill(0) });
}

// --- cards in a profile
{
  assert.strictEqual(CF.askIn('https://stips.co.il/ask/16543210'), 16543210);
  assert.strictEqual(CF.askIn('תראו stips.co.il/ask/123456/כותרת?x=1'), 123456);
  assert.strictEqual(CF.askIn('https://evil.com/ask/16543210'), 0);
  const a = CF.apply('שלום', [], [{ ask: 11111 }, { ask: 22222, ans: 9 }]);
  assert.strictEqual(a, 'שלום\nhttps://stips.co.il/ask/11111\nhttps://stips.co.il/ask/22222', 'a link everyone can use');
  assert.strictEqual(CF.apply(a, [{ ask: 11111 }, { ask: 22222, ans: 9 }], [{ ask: 22222, ans: 9 }]), 'שלום\nhttps://stips.co.il/ask/22222');
  assert.strictEqual(CF.apply(a, [{ ask: 11111 }], [{ ask: 11111 }]), a, 'nothing changes twice');
  assert.strictEqual(CF.cost('שלום', [], [{ ask: 11111 }]), a.indexOf('\n', 6) - 4);
  assert.strictEqual(CF.normalize([{ ask: 1 }, { ask: 1, ans: 4 }, { ask: 0 }, null, { ask: 2 }, { ask: 3 }, { ask: 4 }, { ask: 5 }, { ask: 6 }]).length, CF.MAX);
  // kept in the profile's block, next to everything else; older looks read as before
  const st = { frame: 7, cards: [{ ask: 16543210, ans: 98765432 }, { ask: 5, ans: 0 }], entrance: 4 };
  const back = PF.parse(PF.encode(st) + 'היי');
  assert.strictEqual(back.status, 'ok');
  const got = back.style || back.look;
  assert.deepStrictEqual([got.cards, got.entrance, got.frame], [st.cards, 4, 7]);
}

console.log('question tests passed');
