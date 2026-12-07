// node test/emoji.test.js — emoji short codes.
const assert = require('assert');
const E = require('../src/emoji.js');

// Sent with the official Unicode (CLDR) Hebrew name; an emoji Unicode has
// no Hebrew name for goes in English.
const cases = [
  ['😂', ':פרצוף_עם_דמעות_שמחה:'],
  ['👍', ':אגודל_למעלה:'],
  ['👍🏽', ':אגודל_למעלה_גוון_עור_בינוני:'],
  ['🇮🇱', ':דגל_ישראל:'],
  ['🇫🇯', ':דגל_פיג׳י:'],
  ['🏴󠁧󠁢󠁥󠁮󠁧󠁿', ':דגל_אנגליה:'],
  ['👨‍👩‍👧', ':משפחה_איש_אישה_בת:'],
  ['❤️‍🔥', ':לב_בלהבות:'],
  ['🏳️‍🌈', ':דגל_בצבעי_הקשת:'],
  ['👁️‍🗨️', ':עין_בבועת_דיבור:'],
  ['🏃🏽‍♀️', ':אישה_רצה_גוון_עור_בינוני:'],
  ['👨‍🦰', ':איש_שיער_ג׳ינג׳י:'],
  ['❤️', ':לב_אדום:'],
  ['☺️', ':פרצוף_מחייך:'],
  ['✌🏽', ':אצבעות_מסמנות_ניצחון_גוון_עור_בינוני:'],
  ['☀️', ':שמש:'],
  ['⭐', ':כוכב:'],
  ['☕', ':משקה_חם:'],
  ['1️⃣', ':מקש_1:'],
  ['#️⃣', ':מקש_סולמית:'],
  ['*️⃣', ':מקש_כוכבית:'],
  ['🔟', ':מקש_10:'],
  ['🦒', ':ג׳ירף:'],
  ['🍟', ':צ׳יפס:'],
  ['🆗', ':לחצן_ok:'],
  ['🤔', ':פרצוף_חושב:'],
  // two emoji share one Hebrew name: the second is written in parts
  ['👩‍🏫', ':אישה__בית_ספר:'],
];
for (const [emoji, code] of cases) {
  assert.strictEqual(E.encode(emoji), code, 'encode ' + emoji);
  assert.strictEqual(E.decode(code), emoji, 'decode ' + code);
}

// Hebrew names from 0.6.2 (written by hand) are still read back
for (const [code, emoji] of [
  [':פרצוף_צוחק_עם_דמעות:', '😂'],
  [':גבר__אישה__ילדה:', '👨‍👩‍👧'],
  [':לב_אדום__אש:', '❤️‍🔥'],
  [':דגל_il:', '🇮🇱'],
  [':יד_ניצחון:', '✌️'],
]) assert.strictEqual(E.decode(code), emoji, '0.6.2 name ' + code);

// English names (0.6.1) are still read back
const english = [
  [':face_with_tears_of_joy:', '😂'],
  [':thumbs_up_medium_skin_tone:', '👍🏽'],
  [':flag_il:', '🇮🇱'],
  [':דגל_il:', '🇮🇱'],
  [':דגל_gbeng:', '🏴󠁧󠁢󠁥󠁮󠁧󠁿'],
  [':keycap_1:', '1️⃣'],
  [':keycap_number_sign:', '#️⃣'],
  [':man__woman__girl:', '👨‍👩‍👧'],
  [':red_heart__fire:', '❤️‍🔥'],
  [':fire:', '🔥'],
];
for (const [code, emoji] of english) assert.strictEqual(E.decode(code), emoji, 'English ' + code);

// every Hebrew name is unique, Hebrew letters only, and reads back
const he = require('../src/emoji-names-he.js').names;
const heNames = Object.values(he);
assert.strictEqual(new Set(heNames).size, heNames.length, 'Hebrew names are unique');
for (const [hex, name] of Object.entries(he)) {
  assert.ok(/^[א-ת׳״a-z0-9]+(?:_[א-ת׳״a-z0-9]+)*$/.test(name) && /[א-ת]/.test(name), 'Hebrew name: ' + name);
  const back = E.decode(':' + name + ':');
  assert.notStrictEqual(back, ':' + name + ':', 'reads back: ' + name);
  assert.strictEqual(E.encode(back), ':' + name + ':', 'same name again: ' + name);
}

// codes written by 0.6.0 (code points in hex) still read back
const hex = [
  [':1f602:', '😂'],
  [':1f44d-1f3fd:', '👍🏽'],
  [':1f1ee-1f1f1:', '🇮🇱'],
  [':1f468_1f469_1f467:', '👨‍👩‍👧'],
  [':2764_1f525:', '❤️‍🔥'],
  [':2764:', '❤️'],
  [':0031-20e3:', '1️⃣'],
  [':270c-1f3fd:', '✌🏽'],
];
for (const [code, emoji] of hex) assert.strictEqual(E.decode(code), emoji, 'old code ' + code);

// in text, Hebrew and plain symbols untouched
const text = 'תודה רבה😂😂 אלופים ❤ ^^ בדיוק👍🏽!';
const enc = E.encode(text);
assert.strictEqual(enc, 'תודה רבה:פרצוף_עם_דמעות_שמחה::פרצוף_עם_דמעות_שמחה: אלופים ❤ ^^ בדיוק:אגודל_למעלה_גוון_עור_בינוני:!');
assert.ok(!/[\u{10000}-\u{10FFFF}]/u.test(enc), 'nothing Stips would drop');
assert.strictEqual(E.decode(enc), text);
assert.strictEqual(E.encode('רגיל לגמרי ❤'), 'רגיל לגמרי ❤', 'no emoji: same string');
for (const s of ['❤', '©', '™', '✔', '☺', '♥', '1', '#', 'x^2 = 4', '״גרשיים״ … – —']) {
  assert.strictEqual(E.encode(s), s, 'plain: ' + s);
}
const mixed = 'אוהבת ❤️ אותך ⭐⭐ מקום 1️⃣ ❤ סוף';
assert.strictEqual(E.encode(mixed), 'אוהבת :לב_אדום: אותך :כוכב::כוכב: מקום :מקש_1: ❤ סוף');
assert.strictEqual(E.decode(E.encode(mixed)), mixed);

// fancy letters are 4-byte too: they keep the hex form
assert.strictEqual(E.encode('𝓢'), ':1d4e2:');
assert.strictEqual(E.decode(E.encode('𝓢𝓽𝓲𝓹𝓼')), '𝓢𝓽𝓲𝓹𝓼');

// ordinary text that looks a bit like a code stays as it is
for (const s of [
  'השעה 10:30:00', ':face:', ':cafe:', ':0041:', ':1234:', ':0031:', ':0031-0032:', ':2764-2764:',
  ':cafe-babe:', 'a:ffff:b', ':d800f:', ':abcde:', ':f0000:', ':110000:', ':1f602', 'http://x.com:8080:',
  ':thumbs_up_purple_skin_tone:', ':flag_usa:', ':keycap_11:', ':red_heart___fire:', ':Fire:', '::', ':_fire:',
  ':לב_סגלגל:', ':דגל_ישראלי:', ':מקש_11:', ':לב אדום:', 'שאלה: תשובה:', 'הוא אמר:כן:', ':דגל_usa:',
  '{"a":"b","c":1}', 'נקודתיים: כך: ולא אחרת',
]) {
  assert.strictEqual(E.decode(s), s, 'kept: ' + s);
  assert.strictEqual(E.hasCode(s), false);
}
assert.strictEqual(E.hasCode('יאללה :fire:'), true);
// a colon that ends ordinary text can't swallow the next code
assert.strictEqual(E.decode('שעה 10:30:fire: סבבה'), 'שעה 10:30🔥 סבבה');
assert.strictEqual(E.decode('a:b::fire:'), 'a:b:🔥');

// form-encoded strings, as the site's Angular sends them
const params = 'name=omniobj&rest_action=POST&omniobj=' + encodeURIComponent(JSON.stringify({ data: { a: 'מצחיק😂 ~MODU_PLUS_SIGN~ 1' } }));
const out = E.encodeForm(params);
assert.ok(out.startsWith('name=omniobj&rest_action=POST&omniobj='));
const sent = JSON.parse(decodeURIComponent(out.split('omniobj=')[1]));
assert.strictEqual(sent.data.a, 'מצחיק:פרצוף_עם_דמעות_שמחה: ~MODU_PLUS_SIGN~ 1');
assert.strictEqual(E.encodeForm('name=a&api_params=%7B%7D'), 'name=a&api_params=%7B%7D', 'untouched without emoji');
assert.strictEqual(E.encodeForm('q=%F0%9F'), 'q=%F0%9F', 'broken encoding left alone');
assert.strictEqual(
  decodeURIComponent(E.encodeForm('q=' + encodeURIComponent('כוכב ⭐ לב ❤️ ...… '))),
  'q=כוכב :כוכב: לב :לב_אדום: ...… ',
  'BMP emoji in a form value'
);
assert.strictEqual(E.encodeForm('q=' + encodeURIComponent('שלום … ❤')), 'q=' + encodeURIComponent('שלום … ❤'), 'nothing to change: same string');
assert.strictEqual(E.encodeForm('q=היי😂'), 'q=היי:פרצוף_עם_דמעות_שמחה:', 'emoji sent without percent-encoding');

// JSON text from the API decodes as text
const json = JSON.stringify({ data: { q: 'מה דעתכם :thinking_face:?', t: '2026/12/07 17:49:59' } });
const back = JSON.parse(E.decode(json));
assert.strictEqual(back.data.q, 'מה דעתכם 🤔?');
assert.strictEqual(back.data.t, '2026/12/07 17:49:59');

console.log('ok: emoji tests passed');
