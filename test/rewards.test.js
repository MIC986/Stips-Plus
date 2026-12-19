// Stips++ — the flower path: rewards, eligibility, checking someone's look.
const assert = require('assert');
const RF = require('../src/rewards-format.js');
const FR = require('../src/profile-frames.js');
const AN = require('../src/profile-anim.js');
const PT = require('../src/profile-patterns.js');
const PF = require('../src/profile-format.js');

// --- the path: ten rewards, in order, at the numbers asked for
assert.deepStrictEqual(RF.REWARDS.map((r) => r.at), [25, 100, 150, 200, 225, 250, 300, 500, 600, 750]);
assert.deepStrictEqual(RF.REWARDS.map((r) => r.id), ['frames1', 'anim1', 'anim2', 'agree', 'anim3', 'frames2', 'anim4', 'patterns', 'grads', 'spotify']);
for (const r of RF.REWARDS) {
  assert.ok(r.title && r.desc && r.tag, 'texts ' + r.id);
  assert.ok(r.colors.length === 2 && r.colors.every((c) => /^#[0-9a-f]{6}$/.test(c)), 'colors ' + r.id);
}
assert.strictEqual(new Set(RF.REWARDS.map((r) => r.id)).size, RF.REWARDS.length, 'ids are unique');

// --- eligibility comes from the flower count, and the developer has it all
assert.ok(!RF.eligible('frames1', 24, 5));
assert.ok(RF.eligible('frames1', 25, 5));
assert.ok(!RF.eligible('spotify', 749, 5));
assert.ok(RF.eligible('spotify', 750, 5));
assert.ok(!RF.eligible('frames1', null, 5), 'unknown flowers: nothing');
assert.ok(!RF.eligible('nope', 9999, 5), 'unknown reward');
assert.strictEqual(RF.DEV_ID, 424050);
for (const r of RF.REWARDS) assert.ok(RF.eligible(r.id, 0, 424050) && RF.eligible(r.id, null, '424050'), 'developer: ' + r.id);
assert.ok(!RF.eligible('frames1', 0, 424051));

// --- every numbered item belongs to the right reward, old ones are free
assert.strictEqual(RF.owner('frame', 7), null);
assert.strictEqual(RF.owner('frame', 101), 'frames1');
assert.strictEqual(RF.owner('frame', 126), 'frames2');
assert.strictEqual(RF.owner('bg', 78), null);
assert.strictEqual(RF.owner('bg', 105), 'anim1');
assert.strictEqual(RF.owner('bg', 112), 'anim2');
assert.strictEqual(RF.owner('bg', 124), 'anim3');
assert.strictEqual(RF.owner('bg', 135), 'anim4');
assert.strictEqual(RF.owner('grad', 24), null);
assert.strictEqual(RF.owner('grad', 41), 'grads');
for (const f of FR.list) assert.strictEqual(f.reward || null, RF.owner('frame', f.id), 'frame ' + f.id);
for (const g of FR.NAME_GRADS) assert.strictEqual(g.reward || null, RF.owner('grad', g.id), 'name style ' + g.id);
for (const b of AN.list) assert.strictEqual(b.group, RF.owner('bg', b.id), 'animated background ' + b.id);
assert.ok(FR.list.filter((f) => f.reward === 'frames1').length >= 6 && FR.list.filter((f) => f.reward === 'frames2').length >= 6, 'two frame collections');
for (const g of ['anim1', 'anim2', 'anim3', 'anim4']) assert.ok(AN.list.filter((b) => b.group === g).length >= 5, 'collection ' + g);
assert.ok(FR.NAME_GRADS.filter((g) => g.reward).length >= 10, 'new name styles');
assert.ok(PT.list.length >= 12, 'patterns');
// no number is used twice, and every animated background fits in a profile (1 byte)
assert.strictEqual(new Set(AN.list.map((b) => b.id)).size, AN.list.length);
assert.ok(AN.list.every((b) => b.id > 100 && b.id < 256));
assert.strictEqual(new Set(PT.list.map((p) => p.id)).size, PT.list.length);

// --- what a look needs
const big = { header: { kind: 'bg', id: 121 }, frame: 101, name: { kind: 'grad', id: 44 }, pattern: { id: 2, color: 3, level: 2 }, spotify: true, hideBadge: false };
assert.deepStrictEqual(RF.needs(big), ['frames1', 'anim3', 'patterns', 'grads', 'spotify']);
assert.deepStrictEqual(RF.needs({ header: { kind: 'bg', id: 3 }, frame: 7, name: { kind: 'grad', id: 2 } }), [], 'free look');
assert.deepStrictEqual(RF.needs({ header: { kind: 'color', color: '#123456' } }), []);
assert.deepStrictEqual(RF.needs(null), []);

// --- someone else's look: only what their flowers allow
const at = (f, uid = 77) => RF.sanitize(big, (r) => RF.eligible(r, f, uid));
let v = at(260);
assert.deepStrictEqual(v.removed, ['patterns', 'grads', 'spotify']);
assert.strictEqual(v.style.frame, 101);
assert.deepStrictEqual(v.style.header, { kind: 'bg', id: 121 });
assert.strictEqual(v.style.name, null);
assert.strictEqual(v.style.pattern, null);
assert.strictEqual(v.style.spotify, false);
v = at(0);
assert.deepStrictEqual(v.removed, ['frames1', 'anim3', 'patterns', 'grads', 'spotify']);
assert.ok(PF.isPlain(v.style), 'nothing left');
v = at(0, 424050);
assert.deepStrictEqual(v.removed, [], 'the developer keeps everything');
assert.deepStrictEqual(v.style, big);
assert.deepStrictEqual(RF.sanitize({ frame: 7 }, () => false).style, { frame: 7 }, 'free parts are never touched');
assert.ok(big.frame === 101 && big.spotify === true, 'the look itself is not changed');

// --- progress
let p = RF.progress(130, 5);
assert.strictEqual(p.done, 2);
assert.strictEqual(p.next.id, 'anim2');
assert.strictEqual(p.toNext, 20);
assert.strictEqual(p.prevAt, 100);
assert.strictEqual(Math.round(p.stepPct), 60);
p = RF.progress(900, 5);
assert.strictEqual(p.done, 10);
assert.strictEqual(p.next, null);
assert.strictEqual(p.pct, 100);
p = RF.progress(0, 424050);
assert.strictEqual(p.done, 10);
assert.strictEqual(p.next, null);
assert.strictEqual(RF.trackPos(0, 5), 0);
assert.strictEqual(RF.trackPos(25, 5), 1);
assert.strictEqual(RF.trackPos(175, 5), 3.5);
assert.strictEqual(RF.trackPos(5000, 5), 10);

// --- Spotify links in a description
const sp = RF.spotifyLinks('שלום https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=abc ועוד https://open.spotify.com/intl-he/playlist/37i9dQZF1DXcBWIGoYBM5M\nושוב https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC');
assert.strictEqual(sp.length, 2, 'no repeats');
assert.deepStrictEqual(sp[0], { type: 'track', id: '4uLU6hMCjMI75M1A2tKUQC', src: 'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC', tall: false });
assert.strictEqual(sp[1].type, 'playlist');
assert.strictEqual(sp[1].tall, true);
assert.ok(sp.every((l) => !/autoplay/.test(l.src)), 'never autoplay');
assert.deepStrictEqual(RF.spotifyLinks('https://open.spotify.com/track/short'), []);
assert.deepStrictEqual(RF.spotifyLinks('https://evil.com/open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC'), []);
assert.strictEqual(RF.spotifyLinks(Array(6).fill(0).map((_, i) => 'https://open.spotify.com/track/' + String(i).repeat(22)).join(' ')).length, 3, 'at most three');

// --- patterns draw in both themes, and fade with the level
const img = PT.imageOf(1, 0, 2, false);
assert.ok(/^url\("data:image\/svg\+xml,/.test(img));
assert.ok(decodeURIComponent(img).includes('#000000'), 'dark lines on a light page');
assert.ok(decodeURIComponent(PT.imageOf(1, 0, 2, true)).includes('#ffffff'), 'light lines on a dark page');
assert.ok(decodeURIComponent(PT.imageOf(1, 6, 2, true)).includes(PT.COLORS[6]));
assert.strictEqual(PT.imageOf(999, 0, 2, false), '');
const op = (l) => Number(/opacity='([\d.]+)'/.exec(decodeURIComponent(PT.imageOf(3, 0, l, false)))[1]);
assert.ok(op(1) < op(2) && op(2) < op(3) && op(3) <= 0.2, 'always faint');

console.log('rewards tests passed');
