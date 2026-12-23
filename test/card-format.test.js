// Questions and answers in a profile's description (card-format.js). Run: node test/card-format.test.js
'use strict';
const assert = require('assert');
const C = require('../src/card-format.js');
const eq = assert.deepStrictEqual;
const L = (n) => 'https://stips.co.il/ask/' + n;
const q = { ask: 1001, ans: 0 };
const a = { ask: 1002, ans: 77 };

// --- new cards, and the answer's text for people without Stips++ ---
eq(C.apply('שלום', [], [q]), 'שלום\n' + L(1001));
eq(C.apply('', [], [{ ...a, say: 'כן\nבטח' }]), L(1002) + '\nתשובה מוצגת: כן בטח');
eq(C.apply('אני\n~איינשטיין~', [], [q]), 'אני\n' + L(1001) + '\n~איינשטיין~', "a quote's name stays last");

// --- where they stand ---
const text = 'אחת\nשתיים\n\nשלוש';
const placed = C.apply(text, [], [{ ...q, at: 0 }, { ...a, at: 2, say: 'תשובה' }]);
eq(placed, [L(1001), 'אחת', 'שתיים', L(1002), 'תשובה מוצגת: תשובה', '', 'שלוש'].join('\n'));
const lay = C.layout(placed, [q, a]);
eq(lay.lines, text.split('\n'), 'your own lines come back as they were');
eq(lay.cards.map((c) => [c.ask, c.at, c.say]), [[1001, 0, undefined], [1002, 2, 'תשובה']]);
eq(C.apply(placed, [q, a], [q, a]), placed, 'saved again with nothing said about places: nothing moves');
eq(C.apply(placed, [q, a], [{ ...a, at: 0, say: 'חדש' }, { ...q, at: 0 }]), [L(1002), 'תשובה מוצגת: חדש', L(1001), ...text.split('\n')].join('\n'), 'moved, in the order given, with the text as it is now');
eq(C.apply(placed, [q, a], [q]), [L(1001), ...text.split('\n')].join('\n'), 'taken out with its text');
eq(C.apply(placed, [q, a], []), text);
eq(C.apply(text, [], []), text);
eq(C.apply(text, [], [{ ...q, at: 99 }]), text + '\n' + L(1001), 'a place past the end');

// --- a link inside a line of yours ---
const inl = 'תראו ' + L(1001) + ' יפה\nסוף';
eq(C.layout(inl, [q]).cards, [{ ask: 1001, ans: 0, at: 1, inline: true }]);
eq(C.apply(inl, [q], [{ ...q, at: 1 }]), inl, 'left where it is');
eq(C.apply(inl, [q], [{ ...q, at: 2 }]), 'תראו יפה\nסוף\n' + L(1001), 'moved: out of the line');
eq(C.layout('בלי קישור', [q]).cards, [], 'its link was deleted: no card');

// --- what an answer says is never taken for yours ---
const tricky = C.apply('היי', [], [{ ...a, say: 'ראו ' + L(1001) + ' <b>' }]);
eq(C.links(tricky).map((l) => l.ask), [1002], 'a link in an answer is no card');
assert.ok(!/[<>]/.test(tricky));

// --- room ---
const long = 'מילה '.repeat(200);
const two = [{ ...a, say: long }, { ask: 1003, ans: 5, say: long }];
const own = 'ט'.repeat(500);
const full = C.apply(own, [], two, 900);
assert.ok(full.length <= 900 - 40 && full.startsWith(own), 'fits: ' + full.length);
const says = full.split('\n').filter(C.isSay);
assert.ok(says.length === 2 && says.every((s) => s.length > 60 && s.endsWith('…')), 'both shortened alike');
eq(C.apply('ט'.repeat(880), [], two, 940).split('\n').filter(C.isSay), [], 'no room: the links alone');
assert.ok(C.apply('', [], [two[0]], 1000).split('\n')[1].length <= 320, 'one answer never takes the whole description');
assert.ok(!/[\ud800-\udbff](?![\udc00-\udfff])/.test(C.apply('', [], [{ ...a, say: '😀'.repeat(400) }], 1000)), 'no half emoji');
eq(C.normalize([{ ...a, say: 'x', at: 3 }]), [{ ...a, at: 3, say: 'x' }]);
console.log('card format: ok');
