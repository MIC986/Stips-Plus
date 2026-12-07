// node test/media.test.js — which links become pictures / videos.
'use strict';
const assert = require('assert');

// just enough of a page for src/media.js to load
globalThis.window = globalThis;
globalThis.top = globalThis;
globalThis.document = {
  body: {},
  querySelectorAll: () => [],
  addEventListener() {},
};
globalThis.addEventListener = () => {};
globalThis.MutationObserver = class {
  observe() {}
  takeRecords() {}
};
require('../src/media.js');
const { classify, URL_RX } = globalThis.StipsMedia;

let n = 0;
function eq(a, b, msg) {
  assert.deepStrictEqual(a, b, msg);
  n++;
}

// --- classify ---
eq(classify('https://i.ibb.co/G420z71D/IMG-0617.jpg').kind, 'image');
eq(classify('i.ibb.co/G420z71D/IMG-0617.jpg').src, 'https://i.ibb.co/G420z71D/IMG-0617.jpg');
eq(classify('https://i.postimg.cc/Fzvc2rRn/dogg).jpg').kind, 'image');
eq(classify('https://i.postimg.cc/abc123/x.PNG?dl=1').kind, 'image');
eq(classify('https://ibb.co/YFk3H2KS').kind, 'page');
eq(classify('ibb.co/YFk3H2KS').key, 'https://ibb.co/YFk3H2KS');
eq(classify('www.ibb.co/YFk3H2KS').key, 'https://ibb.co/YFk3H2KS');
eq(classify('http://postimg.cc/YGXhFwQ1').key, 'https://postimg.cc/YGXhFwQ1');
eq(classify('https://postimg.cc/image/abc1234').key, 'https://postimg.cc/image/abc1234');
eq(classify('https://streamable.com/moo').kind, 'video');
eq(classify('https://streamable.com/e/moo').key, 'https://streamable.com/moo');
eq(classify('streamable.com/s/abc12?t=3').id, 'abc12');
eq(classify('https://ibb.co/YFk3H2KS').host, 'ImgBB');
eq(classify('https://postimg.cc/YGXhFwQ1').host, 'Postimages');

// not ours
for (const bad of [
  'https://example.com/a.jpg',
  'https://ibb.co/',
  'https://ibb.co/album/abc12',
  'https://postimg.cc/gallery/abc1234/extra',
  'https://i.ibb.co/abc/notes.txt',
  'https://streamable.com/',
  'https://evilibb.co/abc123',
  'javascript:alert(1)',
  '',
]) {
  eq(classify(bad), null, bad);
}

// --- finding links in text ---
function found(text) {
  URL_RX.lastIndex = 0;
  return (text.match(URL_RX) || []).filter((m) => classify(m));
}
eq(found('תראו: ibb.co/YFk3H2KS וגם https://streamable.com/moo.'), ['ibb.co/YFk3H2KS', 'https://streamable.com/moo']);
eq(found('הנה https://i.postimg.cc/Fzvc2rRn/dogg).jpg יפה'), ['https://i.postimg.cc/Fzvc2rRn/dogg).jpg']);
eq(found('(https://ibb.co/YFk3H2KS)'), ['https://ibb.co/YFk3H2KS']);
eq(found('evilibb.co/YFk3H2KS and me@ibb.co/YFk3H2KS'), []);
eq(found('ibb.co/abc'), []); // too short to be an id
eq(found('אין פה כלום'), []);

console.log('media: ' + n + ' checks passed');
