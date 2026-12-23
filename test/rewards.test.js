// Stips++ — the flower path: rewards, eligibility, checking someone's look.
const assert = require('assert');
const RF = require('../src/rewards-format.js');
const FR = require('../src/profile-frames.js');
const AN = require('../src/profile-anim.js');
for (let i = 1; i <= 6; i++) require('../src/profile-scenes-' + i + '.js');
const QB = require('../src/question-borders.js');
const PT = require('../src/profile-patterns.js');
const PF = require('../src/profile-format.js');
const SP = require('../src/profile-sparkles.js');

// --- the path: twenty-one rewards, in order, at the numbers asked for
assert.deepStrictEqual(RF.REWARDS.map((r) => r.at), [25, 100, 150, 200, 225, 250, 300, 500, 600, 750, 800, 850, 900, 1000, 1100, 1150, 1250, 1300, 1350, 1450, 1500]);
assert.deepStrictEqual(RF.REWARDS.map((r) => r.id), ['frames1', 'anim1', 'anim2', 'agree', 'anim3', 'frames2', 'anim4', 'patterns', 'grads', 'spotify', 'patterns2', 'anim5', 'theme', 'gold', 'qcards', 'frames3', 'question', 'qborders1', 'live2', 'qborders2', 'entrance']);
// the bits saved in profiles are fixed forever
assert.deepStrictEqual(RF.REWARDS.map((r) => r.bit), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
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
// the developer can turn "everything" off: then it's their flowers, like anyone
assert.ok(RF.allOpen(424050) && !RF.allOpen(424050, true) && !RF.allOpen(5));
assert.ok(!RF.eligible('gold', 300, 424050, true) && RF.eligible('frames1', 300, 424050, true));
assert.ok(RF.eligible('gold', 1000, 5) && !RF.eligible('gold', 999, 5));

// --- claims in a profile: reward ids <-> bits
assert.strictEqual(RF.maskOf([]), 0);
assert.strictEqual(RF.maskOf(['frames1', 'gold', 'nope']), 1 | (1 << 13));
assert.deepStrictEqual(RF.idsOf(RF.maskOf(['gold', 'agree', 'theme'])), ['agree', 'theme', 'gold']);
assert.deepStrictEqual(RF.idsOf(0xffffff), RF.REWARDS.map((r) => r.id));
assert.ok(RF.maskOf(RF.REWARDS.map((r) => r.id)) <= 0xffffff, 'fits in the profile (3 bytes)');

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
assert.strictEqual(RF.owner('bg', 145), 'anim5');
assert.strictEqual(RF.owner('bg', 155), 'gold');
assert.strictEqual(RF.owner('frame', 143), 'gold');
assert.strictEqual(RF.owner('grad', 63), 'gold');
assert.strictEqual(RF.owner('pattern', 5), 'patterns');
assert.strictEqual(RF.owner('pattern', 45), 'patterns2');
assert.strictEqual(RF.owner('pattern', 105), 'gold');
assert.strictEqual(RF.owner('sparkle', 3), 'gold');
for (const f of FR.list) assert.strictEqual(f.reward || null, RF.owner('frame', f.id), 'frame ' + f.id);
for (const g of FR.NAME_GRADS) assert.strictEqual(g.reward || null, RF.owner('grad', g.id), 'name style ' + g.id);
for (const b of AN.list) assert.strictEqual(b.group, RF.owner('bg', b.id), 'animated background ' + b.id);
assert.strictEqual(AN.list.length, 90, 'six collections of 15 live backgrounds');
for (const g of AN.GROUPS) assert.strictEqual(AN.list.filter((b) => b.group === g.id).length, 15, 'collection ' + g.id);
assert.strictEqual(new Set(AN.list.map((b) => b.name)).size, 90, 'no two live backgrounds share a name');
{
  // every live background draws, at several moments, with nothing that isn't a number
  const bad = [];
  const grad = { addColorStop: (at) => { if (!(at >= 0 && at <= 1)) bad.push('stop ' + at); } };
  for (const b of AN.list) {
    const ctx = new Proxy({ canvas: { width: 1300, height: 200 } }, {
      get(t, k) {
        if (k in t) return t[k];
        return (...a) => {
          if (a.some((x) => typeof x === 'number' && !Number.isFinite(x))) bad.push(b.id + ' ' + b.name + ' ' + String(k));
          return /Gradient|Pattern/.test(String(k)) ? grad : { width: 10, data: new Uint8ClampedArray(4) };
        };
      },
      set: (t, k, v) => ((t[k] = v), true),
    });
    global.Path2D = global.Path2D || function () { return new Proxy({}, { get: () => () => {} }); };
    global.document = global.document || {};
    document.createElement = () => ({ width: 0, height: 0, style: {}, getContext: () => ctx });
    assert.ok(b.css && b.name && typeof b.draw === 'function', 'scene ' + b.id);
    for (const sec of [0, 3.3, 47, 1234.5]) AN.paint(b.id, { width: 1300, height: 200, getContext: () => ctx }, sec);
  }
  assert.deepStrictEqual([...new Set(bad)], [], 'only real numbers are drawn');
}
assert.strictEqual(RF.owner('bg', 161), 'anim1');
assert.strictEqual(RF.owner('bg', 190), 'gold');
assert.strictEqual(AN.byId(176).name, 'מנגנון שעון');
assert.ok(['frames1', 'frames2', 'frames3', 'gold'].every((r) => FR.list.filter((f) => f.reward === r).length === 10), 'ten frames in each collection');
assert.strictEqual(new Set(FR.list.map((f) => f.name)).size, FR.list.length, 'frame names unique');
// reward frames sit in the ordinary groups (no group of their own)
assert.ok(FR.list.every((f) => FR.GROUPS.some((g) => g.id === f.group)) && FR.GROUPS.every((g) => !g.reward));
assert.ok(FR.NAME_GRADS.filter((g) => g.reward === 'grads').length >= 10 && FR.NAME_GRADS.filter((g) => g.reward === 'gold').length >= 6, 'new name styles');
for (const r of ['patterns', 'patterns2', 'gold']) assert.ok(PT.list.filter((p) => RF.owner('pattern', p.id) === r).length >= 8, 'wallpapers ' + r);
assert.ok(PT.list.filter((p) => PT.isLive(p.id)).every((p) => ['gold', 'live2'].includes(RF.owner('pattern', p.id))), 'live wallpapers are gold, or the next collection');
assert.strictEqual(PT.list.filter((p) => RF.owner('pattern', p.id) === 'live2').length, 10);
// question borders: ten with the reward itself, and twice ten more
assert.strictEqual(QB.list.length, 30);
for (const id of ['question', 'qborders1', 'qborders2']) assert.strictEqual(QB.list.filter((b) => (RF.owner('qborder', b.id) || 'question') === id).length, 10, 'borders ' + id);
assert.strictEqual(new Set(QB.list.map((b) => b.id)).size, 30);
assert.strictEqual(new Set(QB.list.map((b) => b.name)).size, 30);
assert.ok(QB.list.every((b) => b.id > 0 && b.id < 256), 'fits in a question');
assert.ok(PT.list.every((p) => p.id < 256) && SP.list.every((k) => k.id >= 1 && k.id <= 60), 'numbers fit in a profile');
assert.strictEqual(new Set(SP.list.map((k) => k.id)).size, SP.list.length);
assert.ok(SP.list.length >= 6, 'kinds of sparkles');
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
assert.deepStrictEqual(RF.needs({ sparkle: { id: 2, color: 0 }, theme: 4, pattern: { id: 45, color: 0, level: 2 } }), ['patterns2', 'theme', 'gold']);
assert.deepStrictEqual(RF.needs({ gold: true, header: { kind: 'bg', id: 147 } }), ['anim5', 'gold']);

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
assert.deepStrictEqual(v.style.header, { kind: 'bg', id: 221 }, '121 was a still background before 1.3: that one is shown');
assert.ok(!v.style.frame && !v.style.name && !v.style.pattern && !v.style.spotify, 'the rest is gone');
assert.ok(PF.isPlain(RF.sanitize({ header: { kind: 'bg', id: 147 } }, () => false).style), 'a live background that was never a still one: nothing left');

// --- 1.4.1: live and still backgrounds never share a number
{
  const BG = require('../src/profile-backgrounds.js');
  const still = new Set(BG.list.map((b) => b.id));
  const clash = AN.list.filter((a) => still.has(a.id)).map((a) => a.id);
  assert.deepStrictEqual(clash, [], 'live and still backgrounds have their own numbers');
  for (const a of AN.list) assert.ok(RF.owner('bg', a.id), 'every live background belongs to a reward: ' + a.id);
  for (const b of BG.list) assert.strictEqual(RF.owner('bg', b.id), null, 'still backgrounds are free: ' + b.id);
  for (const n of [101, 111, 120, 127]) assert.ok(still.has(n + 100), 'the old still ' + n + ' lives on as ' + (n + 100));
}
v = at(0, 424050);
assert.deepStrictEqual(v.removed, [], 'the developer keeps everything');
assert.deepStrictEqual(v.style, big);
assert.deepStrictEqual(RF.sanitize({ frame: 7 }, () => false).style, { frame: 7 }, 'free parts are never touched');
assert.ok(big.frame === 101 && big.spotify === true, 'the look itself is not changed');
const fancy = { header: { kind: 'bg', id: 155 }, frame: 143, name: { kind: 'grad', id: 63 }, pattern: { id: 105, color: 0, level: 2 }, sparkle: { id: 1, color: 2 }, theme: 5, gold: true };
v = RF.sanitize(fancy, (r) => RF.eligible(r, 950, 9));
assert.deepStrictEqual(v.removed, ['gold']);
assert.ok(!v.style.gold && !v.style.sparkle && !v.style.header && !v.style.frame && !v.style.name && !v.style.pattern && v.style.theme === 5);
v = RF.sanitize(fancy, (r) => RF.eligible(r, 0, 424050, true));
assert.strictEqual(v.style.theme, 0, 'the developer with "everything" off: like anyone');

// --- progress
let p = RF.progress(130, 5);
assert.strictEqual(p.done, 2);
assert.strictEqual(p.next.id, 'anim2');
assert.strictEqual(p.toNext, 20);
assert.strictEqual(p.prevAt, 100);
assert.strictEqual(Math.round(p.stepPct), 60);
p = RF.progress(900, 5);
assert.strictEqual(p.done, 13);
assert.strictEqual(p.next.id, 'gold');
p = RF.progress(1000, 5);
assert.strictEqual(p.done, 14);
assert.strictEqual(p.next.id, 'qcards');
p = RF.progress(1500, 5);
assert.strictEqual(p.done, 21);
assert.strictEqual(p.next, null);
assert.strictEqual(p.pct, 100);
p = RF.progress(0, 424050);
assert.strictEqual(p.done, 21);
assert.strictEqual(p.next, null);
assert.strictEqual(RF.progress(0, 424050, true).done, 0);
assert.strictEqual(RF.trackPos(0, 5), 0);
assert.strictEqual(RF.trackPos(25, 5), 1);
assert.strictEqual(RF.trackPos(175, 5), 3.5);
assert.strictEqual(RF.trackPos(5000, 5), 21);
assert.strictEqual(RF.trackPos(0, 424050, true), 0);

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
assert.strictEqual(RF.spotifyLinks(Array(6).fill(0).map((_, i) => 'https://open.spotify.com/track/' + String(i).repeat(22)).join(' '), 5).length, 5, 'or as many as asked');

// --- patterns draw in both themes, and fade with the level
const img = PT.imageOf(1, 0, 2, false);
assert.ok(/^url\("data:image\/svg\+xml,/.test(img));
assert.ok(decodeURIComponent(img).includes('#000000'), 'dark lines on a light page');
assert.ok(decodeURIComponent(PT.imageOf(1, 0, 2, true)).includes('#ffffff'), 'light lines on a dark page');
assert.ok(decodeURIComponent(PT.imageOf(1, 6, 2, true)).includes(PT.COLORS[6]));
assert.strictEqual(PT.imageOf(999, 0, 2, false), '');
const op = (l) => Number(/opacity='([\d.]+)'/.exec(decodeURIComponent(PT.imageOf(3, 0, l, false)))[1]);
assert.ok(op(1) < op(2) && op(2) < op(3) && op(3) <= 0.2, 'always faint');
for (const p of PT.list.filter((q) => !PT.isLive(q.id))) assert.ok(PT.imageOf(p.id, 6, 2, false).length > 50, 'draws ' + p.id);
assert.ok(PT.isLive(101) && !PT.isLive(41) && !PT.isLive(3));

console.log('rewards tests passed');
