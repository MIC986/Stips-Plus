// Your own questions and answers in the profile-card picker (cards.js). Run: node test/cards.test.js
'use strict';
const assert = require('assert');
global.StipsCardFormat = require('../src/card-format.js');
global.StipsMarkers = require('../src/markers.js');
// clean() only needs a textarea that gives its text back
global.document = { createElement: () => ({ set innerHTML(v) { this.value = String(v).replace(/&lt;/g, '<'); }, value: '' }) };
require('../src/cards.js');
const { mineSource } = global.StipsCards;

const ME = 77;
const who = (uid, anon) => ({ item_profile: { userid: uid, nickname: 'n' + uid, anonflg: !!anon } });
const ask = (id, count, uid = 5, anon) => ({ objType: 'ask', data: { id, q: 'שאלה ' + id, answer_count: count, anonflg: !!anon }, extra: who(uid, anon) });
const ans = (id, uid, a, anon) => ({ objType: 'ans', data: { id, a, anonflg: !!anon }, extra: who(uid, anon) });

/** A made-up Stips: 60 questions I answered, 20 to a page. */
function site(opts = {}) {
  const log = [];
  const all = Array.from({ length: 60 }, (_, i) => ask(1000 - i, i === 3 ? 45 : 3, i % 4 ? 5 : ME, i % 8 === 0));
  return {
    log,
    list: async (p) => {
      log.push(p);
      if (opts.fail && opts.fail(p, log.length)) throw new Error('api');
      if (p.method === 'ask.user_activity') return all.slice((p.page - 1) * 20, p.page * 20);
      const i = 1000 - p.askid;
      if (i === 3) return p.page === 1 ? Array.from({ length: 30 }, (_, k) => ans(9000 + k, 5, 'x')) : p.page === 2 ? [ans(9100, ME, 'בעמוד השני')] : [];
      if (p.page > 1) return [];
      if (i === 1) return [ans(1, 5, 'x'), ans(2, ME, '^^ תגובה שלי')];
      if (i === 2) return [ans(3, ME, 'אנונימית', true)]; // never offered
      return [ans(p.askid * 10, ME, 'תשובה ' + p.askid), ans(p.askid * 10 + 1, 5, 'x')];
    },
  };
}
async function all(step) {
  const got = [];
  let steps = 0;
  while (await step((it) => got.push(it))) if (++steps > 30) throw new Error('never ends');
  return { got, steps };
}

(async () => {
  let s = site();
  const first = [];
  assert.strictEqual(await mineSource('ans', ME, s.list)((it) => first.push(it)), true, 'more after the first step');
  assert.ok(first.length >= 10, 'a handful at once, not 3: ' + first.length);

  s = site();
  const a = await all(mineSource('ans', ME, s.list));
  assert.strictEqual(a.got.length, 59, 'every answer with my name, on every page');
  assert.ok(a.got.some((x) => x.d.a.text === 'בעמוד השני'), "an answer on a question's second page");
  assert.ok(a.got.some((x) => x.d.a.text === 'תגובה שלי' && x.d.a.reply), 'a reply, without its ^^');
  assert.ok(!a.got.some((x) => x.d.a.text === 'אנונימית'), 'an anonymous answer is never offered');

  // asked: pages of anonymous questions in between don't end it, and none of them is offered
  s = site();
  const q = await all(mineSource('ask', ME, s.list));
  assert.strictEqual(q.got.length, 7);
  assert.ok(q.got.every((x) => !x.d.q.anon && x.d.q.uid === ME));

  // Stips refuses once: the same question is read again, nothing is lost or doubled
  let bad = 0;
  s = site({ fail: (p) => p.askid === 995 && bad++ === 0 });
  const step = mineSource('ans', ME, s.list);
  const got = [];
  await assert.rejects(step((it) => got.push(it)));
  while (await step((it) => got.push(it)));
  assert.strictEqual(got.length, 59);
  assert.strictEqual(new Set(got.map((x) => x.card.ans)).size, 59);

  // a list that gives the same page forever ends
  const same = await all(mineSource('ask', ME, async () => [ask(1, 0, ME)]));
  assert.strictEqual(same.got.length, 1);
  console.log('cards: ok');
})();
