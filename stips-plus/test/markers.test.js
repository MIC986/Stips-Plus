// Run: node test/markers.test.js
const assert = require('assert');
const { parseMarker, formatMarker, hasLeadingMarker, stripMarkerFromHtml } = require('../src/markers.js');

const d = (t) => { const m = parseMarker(t); return m ? m.distance : null; };
const w = (t) => { const m = parseMarker(t); return m ? m.where : null; };

const cases = [
  // [text, distance, where]
  // glued to the first word — the most common way on the site
  ['^^אבל נגיד איך אפשר למדוד את זה?', 2, 'start'],
  ['^^^הכוונה לצרף ימי מחלה', 3, 'start'],
  ['^כן מאוד', 1, 'start'],
  // with a space
  ['^ אבל זה לא כל הנשים', 1, 'start'],
  ['^^ כן חיה בסרט', 2, 'start'],
  ['^ Lila\nלבוש זה חלק מכבוד עצמי', 1, 'start'],
  // numbers
  ['^18 לא מסכים', 18, 'start'],
  ['18^ לא מסכים', 18, 'start'],
  ['^18לא מסכים', 18, 'start'],
  // several carets + digits: the carets count, the digits are text
  ['^^2 דברים', 2, 'start'],
  // alone on the first line
  ['  ^^\nטקסט בשורה הבאה', 2, 'start'],
  ['\n\n^^^ ריק לפני', 3, 'start'],
  // at the end, glued or not
  ['בול^^', 2, 'end'],
  ['בטיקטוק^^', 2, 'end'],
  ['שתקי שתקי לא לנבוח קחי עצם ^^', 2, 'end'],
  ['לא יפה ^', 1, 'end'],
  ['מסכים!^', 1, 'end'],
  ['אני מסכים איתך ^7', 7, 'end'],
  ['אני מסכים איתך 12^', 12, 'end'],
  // somewhere in the middle
  ['שורה ראשונה\n^^ שורה שנייה', 2, 'middle'],
  ['לא מחייב גם ^\nאולי קהס\nזה תלוי', 1, 'middle'],
  // not markers
  ['^_^ חמוד', null, null],
  ['^-^', null, null],
  ['^o^ יאיי', null, null],
  ['חמוד ^_^', null, null],
  ['חמוד ^-^', null, null],
  ['יאיי ^o^', null, null],
  ['חמוד ^ ^', null, null],
  ['x^2 + y^2', null, null],
  ['(a+b)^2', null, null],
  ['בלי כלום', null, null],
  ['', null, null],
];

let ok = 0;
for (const [text, dist, where] of cases) {
  assert.strictEqual(d(text), dist, `distance for ${JSON.stringify(text)}`);
  assert.strictEqual(w(text), where, `where for ${JSON.stringify(text)}`);
  ok++;
}

// "^5 שקל" on an early answer: the number may be text; the caret count is kept as a fallback.
assert.deepStrictEqual(
  [parseMarker('^5 שקל').distance, parseMarker('^5 שקל').carets],
  [5, 1]
);

assert.strictEqual(formatMarker(1), '^');
assert.strictEqual(formatMarker(3), '^^^');
assert.strictEqual(formatMarker(4), '^4');
assert.strictEqual(formatMarker(18), '^18');
// What we write is read back the same way.
for (let n = 1; n <= 60; n++) assert.strictEqual(d(formatMarker(n) + ' תשובה'), n);

assert.ok(hasLeadingMarker('^^ היי'));
assert.ok(hasLeadingMarker('^^היי'));
assert.ok(!hasLeadingMarker('היי ^'));

assert.strictEqual(stripMarkerFromHtml('^^אבל נגיד', 'start'), 'אבל נגיד');
assert.strictEqual(stripMarkerFromHtml('^18 לא', 'start'), 'לא');
assert.strictEqual(stripMarkerFromHtml('^^<br>שורה', 'start'), 'שורה');
assert.strictEqual(stripMarkerFromHtml('מסכים ^', 'end'), 'מסכים');
assert.strictEqual(stripMarkerFromHtml('בול^^', 'end'), 'בול');
assert.strictEqual(stripMarkerFromHtml('קחי עצם ^^', 'end'), 'קחי עצם');
assert.strictEqual(stripMarkerFromHtml('מסכים<br>^3', 'end'), 'מסכים');
assert.strictEqual(stripMarkerFromHtml('a ^^ b', 'middle'), 'a ^^ b');
assert.strictEqual(stripMarkerFromHtml('^20 שקל זה הרבה', 'start', true), '20 שקל זה הרבה');
assert.strictEqual(stripMarkerFromHtml('זה עלה 20^', 'end', true), 'זה עלה 20');

// parentIndex: which answer a reply points at
const { parentIndex, parseMarker: pm } = require('../src/markers.js');
assert.strictEqual(parentIndex(5, pm('^^ כן')), 3);
assert.strictEqual(parentIndex(2, pm('^20 שקל')), 1, 'number is text when that far up does not exist');
assert.strictEqual(parentIndex(0, pm('^ כן')), -1);
assert.strictEqual(parentIndex(3, null), -1);

console.log(`ok: ${ok} parse cases + format/strip checks passed`);
