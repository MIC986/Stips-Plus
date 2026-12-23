// The speed layer (speed.js). Run: node test/speed.test.js
'use strict';
const assert = require('assert');
const S = require('../src/speed.js');

// --- what may be asked early ---
const u = (name, p, more = '') => 'https://stips.co.il/api?name=' + name + more + '&api_params=' + encodeURIComponent(JSON.stringify(p));
assert.ok(S.early(u('objectlist', { method: 'ask.new', page: 1 })));
assert.ok(S.early(u('profile.page_data', { userid: 5 })));
assert.ok(S.early('https://stips.co.il/api?name=omniobj&rest_action=GET&omniobj=%7B%7D'));
assert.ok(!S.early('https://stips.co.il/api?name=omniobj&rest_action=PUT&omniobj=%7B%7D'), 'never something that writes');
assert.ok(!S.early('https://stips.co.il/api?name=omniobj&rest_action=DELETE&omniobj=%7B%7D'));
assert.ok(!S.early(u('item.vote', { id: 1, vote: 1 })), 'never a vote');
assert.ok(!S.early(u('user.login', { auth_token: 'x' })), 'a login is never kept');
assert.ok(!S.early(u('objectlist', { method: 'ans.for_item', askid: 1, fromid: 9 })), 'only what is the same every time');
assert.ok(!S.early(u('notifications.list', { page: 1 })), 'reading the notifications marks them as read');

assert.strictEqual(S.loginUrl('https://stips.co.il/api', 'ab+c/d='), 'https://stips.co.il/api?name=user.login&api_params=%7B%22auth_token%22:%22ab~MODU_PLUS_SIGN~c/d=%22,%22auth_cookie_password%22:%22%22%7D');
assert.strictEqual(S.loginUrl('/api', 'x'.repeat(200)), null, 'a long one goes as a POST');
assert.strictEqual(S.loginUrl('/api', ''), null);

assert.deepStrictEqual(S.pageOf('/ask/123/some-title'), { kind: '/ask/{id}', id: '123' });
assert.deepStrictEqual(S.pageOf('/explore'), { kind: '/explore', id: '' });
assert.deepStrictEqual(S.pageOf('/profile/77'), { kind: '/profile/{id}', id: '77' });
const shape = S.toShape(u('objectlist', { askid: 123, method: 'ans.for_item', page: 1, x: 1234 }), '123');
assert.ok(shape.includes('{id}') && shape.includes('1234'), 'only the whole number');
assert.strictEqual(S.fromShape(shape, '55'), u('objectlist', { askid: 55, method: 'ans.for_item', page: 1, x: 1234 }));

// --- the timer that never rests ---
{
  let next = 1;
  const real = new Map();
  const w = {
    setInterval: (fn, ms) => (real.set(next, { fn, ms }), next++),
    clearInterval: (id) => void real.delete(id),
    clearTimeout: (id) => void real.delete(id),
  };
  S.calmTimers(w, 60);
  let n = 0;
  const id = w.setInterval(() => n++, 0);
  for (let i = 0; i < 4; i++) [...real.values()][0].fn();
  assert.strictEqual(n, 4);
  assert.deepStrictEqual([...real.values()].map((x) => x.ms), [60], 'calm after the first few');
  [...real.values()][0].fn();
  assert.strictEqual(n, 5, 'and still going');
  w.clearInterval(id);
  assert.strictEqual(real.size, 0, 'the number the page has still stops it');
  const one = w.setInterval(() => { n = 100; w.clearInterval(one); }, 0); // "right away", once
  [...real.values()][0].fn();
  assert.strictEqual(n, 100);
  assert.strictEqual(real.size, 0);
  w.setInterval(() => 0, 1000);
  assert.deepStrictEqual([...real.values()].map((x) => x.ms), [1000], 'others are left alone');
}

// --- one check for many events ---
{
  let task = null;
  let state = '';
  let near = '';
  const frames = [];
  const timers = [];
  let checks = 0;
  const app = {
    tick() { checks++; },
    _zone: { run(fn) { task = null; before(); fn(); app.tick(); } },
  };
  const before = S.lazyChecks(app, { task: () => task, drawn: () => state, near: () => near, frame: (f) => frames.push(f), timer: (f, ms) => timers.push({ f, ms }) });
  const event = (t, fn) => { task = t; before(); if (fn) fn(); app.tick(); task = null; };
  const scroll = { type: 'eventTask', eventName: 'scroll', source: 'Window.addEventListener:scroll' };
  const click = { type: 'eventTask', eventName: 'click', source: 'x' };
  const show = { type: 'macroTask', source: 'setTimeout', callback: function(){return e.setView("item")} }; // eslint-disable-line
  const other = { type: 'macroTask', source: 'setTimeout', callback: function () { return 1; } };

  event(click);
  assert.strictEqual(checks, 1, 'a click is checked at once');
  event(scroll); event(scroll); event(scroll);
  assert.strictEqual(checks, 1, 'a scroll that changed nothing: not now');
  assert.strictEqual(frames.length, 0);
  assert.deepStrictEqual(timers.map((t) => t.ms), [120], '... but soon');
  timers.shift().f();
  assert.strictEqual(checks, 2);

  event(scroll, () => (state = 'shadow')); event(scroll);
  assert.strictEqual(checks, 2);
  assert.strictEqual(frames.length, 1, 'one check in this frame');
  frames.shift()();
  assert.strictEqual(checks, 3);
  timers.splice(0).forEach((t) => t.f());
  assert.strictEqual(checks, 3, 'not again');

  event(scroll, () => (near = '5'));
  assert.strictEqual(frames.length, 0);
  assert.ok(timers.some((t) => t.ms === 64), 'other posts near the screen: a moment later');
  timers.splice(0).forEach((t) => t.f());
  assert.strictEqual(checks, 4);

  event(scroll, () => (state = 'none'));
  let seen = 0;
  task = other; before(); seen = checks; app.tick(); task = null;
  assert.strictEqual(seen, 5, 'what a scroll changed is drawn before anything else runs');
  assert.strictEqual(checks, 6);
  frames.splice(0).forEach((f) => f());
  assert.strictEqual(checks, 6);

  for (let i = 0; i < 25; i++) event(show);
  assert.strictEqual(checks, 6);
  frames.splice(0).forEach((f) => f());
  assert.strictEqual(checks, 7, '25 answers: one check');
  assert.strictEqual(S.kindOf(other), '');
  assert.strictEqual(S.kindOf(null), '');
}

// --- "load more" ---
{
  let now = 0;
  let calls = 0;
  let last = 5;
  const list = { infiniteScollVisibleItemIndex: 12, displayMoreItems() { calls++; } };
  S.quickMore(list, () => now, () => last);
  for (now = 100; now < 200; now += 8) list.displayMoreItems();
  assert.ok(calls >= 2 && calls <= 4, 'keeps coming while you scroll: ' + calls);
  calls = 0;
  list.infiniteScollVisibleItemIndex = 60;
  now = 1000;
  list.displayMoreItems();
  assert.strictEqual(calls, 0, 'enough is ready');
  last = 40;
  list.displayMoreItems();
  assert.strictEqual(calls, 1);
  last = null; // the computer's grid: as Stips does it
  now = 2000;
  list.displayMoreItems();
  assert.strictEqual(calls, 2);
}
console.log('speed: ok');
