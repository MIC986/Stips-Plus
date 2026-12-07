// node test/mentions.test.js
const assert = require('assert');
const F = require('../src/mention-format.js');

const names = ['פינגווין הבת', 'פינגווין', 'חלבון?', 'רות המואביה', 'Dana', 'girls_girl'];

// findMentions
const m = (t) => F.findMentions(t, names).map((x) => x.name);
assert.deepStrictEqual(m('@פינגווין הבת מסכימה איתך'), ['פינגווין הבת'], 'longest name wins');
assert.deepStrictEqual(m('@פינגווין מה דעתך?'), ['פינגווין']);
assert.deepStrictEqual(m('תודה ל@חלבון? ול @רות המואביה'), ['חלבון?', 'רות המואביה'], 'one Hebrew prefix letter is fine');
assert.deepStrictEqual(m('אבל@חלבון?'), [], 'glued to a whole word is not a mention');
assert.deepStrictEqual(m('@חלבון?כן'), ['חלבון?'], 'name ending in punctuation');
assert.deepStrictEqual(m('mail me: a@Dana.com'), [], 'e-mail is not a mention');
assert.deepStrictEqual(m('@dana hi'), ['Dana'], 'latin is case-insensitive');
assert.deepStrictEqual(m('@Danaa'), [], 'longer word is not the name');
assert.deepStrictEqual(m('(@girls_girl) ו-@Dana, @פינגווין'), ['girls_girl', 'Dana', 'פינגווין'], 'several mentions');
assert.deepStrictEqual(m('@ אין כאן'), []);
assert.deepStrictEqual(F.findMentions('@פינגווין הבת', names)[0], { index: 0, length: 13, name: 'פינגווין הבת' });

// activeQuery
assert.deepStrictEqual(F.activeQuery('שלום @פינ', 9), { at: 5, query: 'פינ' });
assert.deepStrictEqual(F.activeQuery('שלום @', 6), { at: 5, query: '' });
assert.deepStrictEqual(F.activeQuery('@פינגווין הב', 12), { at: 0, query: 'פינגווין הב' });
assert.strictEqual(F.activeQuery('mail ab@b', 9), null, 'inside a word');
assert.deepStrictEqual(F.activeQuery('תודה ל@ד', 8), { at: 6, query: 'ד' }, 'after a prefix letter');
assert.strictEqual(F.activeQuery('@a\nb', 4), null, 'new line ends it');
assert.strictEqual(F.activeQuery('@ x', 3), null, 'space right after @');
assert.strictEqual(F.activeQuery('בלי שטרודל', 5), null);

// matchScore
assert.strictEqual(F.matchScore('פינגווין הבת', 'פינ'), 3);
assert.strictEqual(F.matchScore('פינגווין הבת', 'הב'), 2);
assert.strictEqual(F.matchScore('פינגווין הבת', 'גוו'), 1);
assert.strictEqual(F.matchScore('פינגווין הבת', 'xyz'), 0);

// message round trip
const msg = F.buildMessage({ toName: 'פינגווין הבת', askId: 19804089, ansId: 105322842, title: 'אתם חושבים שצריך "ימי מחלה" על מחזור?' });
assert.ok(msg.includes('הודעה אוטומטית מהתוסף Stips+'), 'says it is automatic');
assert.ok(msg.includes('https://stips.co.il/ask/19804089#answer-105322842'));
assert.deepStrictEqual(F.parseMessage(msg), {
  askId: 19804089, ansId: 105322842, toName: 'פינגווין הבת', title: 'אתם חושבים שצריך "ימי מחלה" על מחזור?',
});
// as the API may return it: html line breaks and entities
const html = msg.replace(/\n/g, '<br>').replace(/"/g, '&quot;');
assert.deepStrictEqual(F.parseMessage(html), F.parseMessage(msg));
assert.strictEqual(F.parseMessage('היי, תייגתי אותך https://stips.co.il/ask/1'), null, 'no signature, not ours');
assert.strictEqual(F.parseMessage('סתם הודעה'), null);
// long titles are clipped
assert.ok(F.buildMessage({ toName: 'x', askId: 1, ansId: 2, title: 'א'.repeat(200) }).length < 400);

// mentionWords: what to look up for names we don't know yet
assert.deepStrictEqual(
  F.mentionWords('תודה ל@דנה כהן, ו@.bar. אמר! a@b.com @ ריק @יוסי').map((w) => [w.index, w.words]),
  [[6, ['דנה', 'כהן']], [17, ['.bar.', 'אמר']], [43, ['יוסי']]]
);
assert.deepStrictEqual(F.mentionWords('@a\n@b'), [{ index: 0, words: ['a'] }, { index: 3, words: ['b'] }]);
assert.deepStrictEqual(F.mentionWords('אין כאן'), []);

// appUserOf: Stips keeps the user id in appUser.id (seen live: userProfile without userid)
assert.deepStrictEqual(
  F.appUserOf({ status: 'ok', data: { appUser: { id: 424050, points: 48, userProfile: { nickname: 'דני' } } } }),
  { id: 424050, name: 'דני' }
);
assert.deepStrictEqual(
  F.appUserOf({ status: 'ok', data: { appUser: { userProfile: { userid: 7, nickname: 'x ' } } } }),
  { id: 7, name: 'x' }
);
assert.strictEqual(F.appUserOf({ status: 'error', error_code: 'NOT_LOGGED_IN' }), null);
assert.strictEqual(F.appUserOf({ status: 'ok', data: { appUser: { userProfile: {} } } }), null);

console.log('ok: mention format tests passed');
