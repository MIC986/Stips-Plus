// node test/klipy.test.js
'use strict';
const K = require('../src/klipy.js');
const fixture = require('./browser/klipy-fixture.json'); // a real answer of KLIPY's search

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

// ---- reading KLIPY's answer ---------------------------------------------------
const r = K.parse(fixture);
eq(r.items.length, fixture.data.data.length, 'every GIF of the answer');
eq([r.page, r.more], [1, true], 'its page, and that there are more');
eq(r.items.map((x) => x.slug), fixture.data.data.map((x) => x.slug), "in KLIPY's order");
const first = r.items[0];
eq(/^https:\/\/static\.klipy\.com\/.+\.webp$/.test(first.src) && /^https:\/\/static\.klipy\.com\/.+\.webp$/.test(first.thumb), true, 'WebP (a fraction of the GIF size)');
eq(first.w <= 520 && first.h <= 520 && first.w > 0, true, 'a size that fits a post');
eq(/\.jpg$/.test(first.still), true, 'a still for the "same picture" test');
// "md" is not always smaller than "hd": the biggest that fits is taken
const odd = r.items[1];
eq([odd.w, odd.h], [496, 498], 'the right size when KLIPY\'s "md" is bigger than its "hd"');

const ad = JSON.parse(JSON.stringify(fixture));
ad.data.data[0].type = 'ad';
ad.data.data[1].file = { md: { webp: { url: 'https://evil.example/x.webp', width: 10, height: 10 } } };
ad.data.data[2].slug = '../../x';
const r2 = K.parse(ad);
eq(r2.items.length, fixture.data.data.length - 2, 'ads and addresses not on KLIPY are left out');
eq(r2.items[0].slug, '', 'a strange slug is dropped (the GIF stays)');
eq(K.parse({ result: false }).items, [], 'a failed answer: nothing');
eq(K.parse(null).items, [], 'no answer: nothing');
eq(K.parse({ result: true, data: { data: [{ type: 'gif', file: {} }] } }).items, [], 'a GIF with no files: left out');
const long = JSON.parse(JSON.stringify(fixture));
long.data.data[0].title = 'א'.repeat(200);
eq(K.parse(long).items[0].title.length, 60, 'long names are cut');

// ---- the same picture ---------------------------------------------------------
const grad = Array.from({ length: 72 }, (_, i) => (i % 9) * 20 + Math.floor(i / 9));
const h1 = K.dhash(grad);
eq(h1.length, 16, '64 bits as 16 hex digits');
eq(K.distance(h1, h1), 0, 'the same picture');
const noisy = grad.map((v, i) => v + (i % 7 === 0 ? 3 : 0));
eq(K.distance(h1, K.dhash(noisy)) <= 4, true, 'a little noise (another size, JPEG) is still the same');
const other = Array.from({ length: 72 }, (_, i) => ((i * 37) % 11) * 15);
eq(K.distance(h1, K.dhash(other)) > K.SAME, true, 'a different picture is not');
eq(K.distance('', h1), 64, 'no fingerprint: as far as can be');
eq(K.closest(h1, [{ key: 'a', hash: K.dhash(other) }, { key: 'b', hash: K.dhash(noisy) }]), 'b', 'the closest is found');
eq(K.closest(h1, [{ key: 'a', hash: K.dhash(other) }]), '', 'none close enough: none');

console.log(bad ? bad + ' of ' + n + ' FAILED' : 'klipy: all ' + n + ' passed');
process.exit(bad ? 1 : 0);
