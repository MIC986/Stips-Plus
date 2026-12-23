// Profile entrances (entrance.js) move only what a phone's graphics chip can move
// alone (transform and opacity): anything else stutters. Run: node test/entrance.test.js
'use strict';
const assert = require('assert');

const seen = [];
class El {
  constructor() {
    this.style = {};
    this.classList = { add() {}, remove() {} };
    this.offsetHeight = 146;
    this.parentElement = null;
  }
  animate(frames, opts) {
    seen.push({ frames, opts });
    return { pause() {}, play() {}, cancel() {}, finished: new Promise(() => {}) };
  }
  appendChild(n) { return n; }
  after() {}
  remove() {}
  removeAttribute() {}
  setAttribute() {}
  cloneNode() { return new El(); }
  querySelector() { return null; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 98, height: 98 }; }
}
global.Element = El;
global.window = { addEventListener() {}, removeEventListener() {} };
global.document = { createElement: () => new El() };
global.getComputedStyle = () => ({ backgroundColor: 'rgb(1, 2, 3)' });
global.matchMedia = () => ({ matches: false });
global.requestAnimationFrame = () => 0;
require('../src/entrance.js');
const E = global.StipsEntrance;
const F = require('../src/profile-format.js');

assert.strictEqual(E.list.length, 10);
assert.strictEqual(new Set(E.list.map((e) => e.id)).size, 10);
const part = () => [new El()];
for (const e of E.list) {
  seen.length = 0;
  E.play({ card: new El(), bg: part(), pic: [new El(), new El()], name: part(), stats: [new El(), new El(), new El()], bio: part(), tabs: part() }, e.id, { wait: 100 });
  assert.ok(seen.length >= e.moves.length, e.name + ' moves');
  for (const { frames, opts } of seen) {
    for (const f of frames) for (const k of Object.keys(f)) assert.ok(['transform', 'opacity', 'offset'].includes(k), e.name + ' animates ' + k);
    assert.ok(opts.duration + (opts.delay || 0) <= 1700, e.name + ' is over in time');
  }
  // the picture and its frame go together
  const pics = seen.filter((s) => s.frames[0] === (e.moves.find((m) => m[0] === 'pic') || [])[1]);
  assert.ok(pics.every((p) => p.opts.delay === pics[0].opts.delay), e.name + ': the frame moves with the picture');
}
assert.ok(F);
console.log('entrance: ok');
