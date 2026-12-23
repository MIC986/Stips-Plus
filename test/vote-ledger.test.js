// Your votes on answers stay right (vote-ledger.js). Run: node test/vote-ledger.test.js
'use strict';
const assert = require('assert');
let clock = 1000;
Object.defineProperty(globalThis, 'performance', { value: { now: () => clock }, configurable: true });
class XHRBase {
  addEventListener(t, fn) { ((this.on = this.on || {})[t] = this.on[t] || []).push(fn); }
}
class XHR extends XHRBase {
  answer(status, text) {
    Object.assign(this, { readyState: 4, status, responseText: text });
    this.on.readystatechange.forEach((f) => f());
    Object.assign(this, { status: 0, responseText: '' }); // Stips empties it here
    this.on.loadend.forEach((f) => f());
  }
}
globalThis.XMLHttpRequest = XHR;
const L = require('../src/vote-ledger.js');

const row = (id, count, score, my) => ({ objType: 'ans', data: { id, votes_count: count, votes_score: score }, extra: { userVote: my } });
const nums = (r) => [r.data.votes_count, r.data.votes_score, r.extra.userVote];
const tick = () => new Promise((r) => setImmediate(r));

(async () => {
  // a vote that is still on its way: a list that doesn't know it keeps your numbers
  L.voted(5, { count: 2, score: 2, vote: 0 }, { count: 3, score: 3, vote: 1 });
  const sent = [];
  const a = new XHR();
  L.send(a, 5, () => sent.push('a'));
  let r = row(5, 2, 2, 0);
  assert.strictEqual(L.fix([r], clock), true);
  assert.deepStrictEqual(nums(r), [3, 3, 1]);
  const other = row(6, 2, 2, 0);
  assert.strictEqual(L.fix([other], clock), false, 'other answers are left alone');

  // changed your mind before the first one arrived: they go in order
  L.voted(5, { count: 3, score: 3, vote: 1 }, { count: 3, score: 1, vote: -1 });
  const b = new XHR();
  L.send(b, 5, () => sent.push('b'));
  assert.deepStrictEqual(sent, ['a']);
  clock += 100;
  a.answer(200, '{"status":"ok"}');
  await tick();
  assert.deepStrictEqual(sent, ['a', 'b']);
  clock += 100;
  const asked = clock;
  clock += 50;
  b.answer(200, '{"status":"ok"}');
  await tick();

  // a list asked for before the vote arrived is old, whatever it says
  r = row(5, 3, 3, 1);
  L.fix([r], asked);
  assert.deepStrictEqual(nums(r), [3, 1, -1]);
  // asked for after, and knows it: Stips's own numbers (someone else voted too)
  clock += 10;
  r = row(5, 4, 2, -1);
  assert.strictEqual(L.fix([r], clock), false);
  assert.deepStrictEqual(nums(r), [4, 2, -1]);
  assert.strictEqual(L._book.size, 0, 'nothing more to keep');

  // Stips refuses: your numbers aren't forced on the page
  L.voted(7, { count: 0, score: 0, vote: 0 }, { count: 1, score: 1, vote: 1 });
  const c = new XHR();
  L.send(c, 7, () => 0);
  c.answer(200, '{"status":"error","error_code":"X"}');
  await tick();
  r = row(7, 0, 0, 0);
  assert.strictEqual(L.fix([r], clock), false);
  assert.deepStrictEqual(nums(r), [0, 0, 0]);
  console.log('vote ledger: ok');
})().catch((e) => { console.error(e); process.exit(1); });
