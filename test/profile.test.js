// node test/profile.test.js — the invisible profile look, without a browser.
const assert = require('assert');

const mem = {};
globalThis.localStorage = {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => (mem[k] = String(v)),
  removeItem: (k) => delete mem[k],
};
const smem = {};
globalThis.sessionStorage = {
  getItem: (k) => (k in smem ? smem[k] : null),
  setItem: (k, v) => (smem[k] = String(v)),
  removeItem: (k) => delete smem[k],
};
const PF = require('../src/profile-format.js');
globalThis.StipsProfileFormat = PF;
globalThis.StipsMentionFormat = require('../src/mention-format.js');
globalThis.StipsMarkers = require('../src/markers.js');
const B = require('../src/profile-backgrounds.js');

const INVISIBLE = /^[​‌‍⁠﻿]*$/;

// --- format: round trips
const S = (o) => PF.normalize(o);
const looksToTry = [
  {},
  { header: { kind: 'color', color: '#5a6bd0' } },
  { header: { kind: 'color', color: '#000000' }, name: { kind: 'color', color: '#FFFFFF' } },
  { header: { kind: 'bg', id: 1 }, frame: 7 },
  { header: { kind: 'bg', id: 255 }, frame: 255, name: { kind: 'grad', id: 3 }, hideBadge: true },
  { hideBadge: true },
  { pattern: { id: 7, color: 15, level: 1 }, spotify: true },
];
for (const look of looksToTry) {
  const block = PF.encode(look);
  assert.ok(block.length > 0 && INVISIBLE.test(block), 'only invisible characters');
  assert.ok(block.length <= 90, 'short: ' + block.length);
  const text = 'שלום לכולם\nhttps://example.com\n~מישהו~';
  const p = PF.parse(block + text);
  assert.strictEqual(p.status, 'ok');
  assert.deepStrictEqual(p.style, S(look), JSON.stringify([p.style, look]));
  assert.ok(PF.same(p.style, look));
  assert.strictEqual(p.clean, text, 'the visible text is untouched');
  assert.strictEqual(PF.strip(block + text), text);
}
assert.strictEqual(PF.encode({}).length, 14, 'the bare Stips+ mark is tiny');
assert.strictEqual(PF.encode(null), '');
assert.deepStrictEqual(S({ header: { kind: 'color', color: 'blue' }, frame: 0, name: { kind: 'grad', id: 300 } }), S(null), 'bad parts dropped');
assert.ok(PF.isPlain({ hideBadge: true }));
assert.ok(!PF.isPlain({ frame: 2 }));
assert.ok(!PF.same({ frame: 2 }, { frame: 3 }));
assert.ok(PF.same({ frame: 2 }, { frame: 2, header: null }));

// --- format: text without a block, or with someone's own invisible characters
assert.deepStrictEqual(PF.parse('hello'), { status: 'none', style: null, block: '', clean: 'hello' });
assert.strictEqual(PF.parse('').status, 'none');
assert.strictEqual(PF.parse(undefined).clean, '');
const zwj = '👩\u200D💻 מתכנתת\u200B';
assert.strictEqual(PF.parse(zwj).clean, zwj, "an emoji's own ZWJ is never touched");
assert.strictEqual(PF.parse('\uFEFFhello').clean, '\uFEFFhello', 'a lone BOM is not ours');

// --- format: damaged blocks are reported, not thrown
const good = PF.encode({ header: { kind: 'bg', id: 7 } });
const flip = good.slice(0, 5) + (good[5] === '\u200B' ? '\u200C' : '\u200B') + good.slice(6);
assert.strictEqual(PF.parse(flip + 'x').status, 'corrupt', 'a changed digit fails the check');
assert.strictEqual(PF.parse(flip + 'x').clean, 'x');
assert.strictEqual(PF.parse(good.slice(0, -1) + 'x').status, 'corrupt', 'lost its end');
assert.strictEqual(PF.parse(good.slice(0, -1) + 'x').clean, 'x');
assert.strictEqual(PF.parse(good.slice(0, 3) + good.slice(4) + 'x').status, 'corrupt', 'a digit missing');
assert.strictEqual(PF.parse('\uFEFF\uFEFFx').status, 'corrupt', 'empty block');
assert.strictEqual(PF.parse('\uFEFF\uFEFFx').clean, 'x');

// --- format: newer data is kept or skipped, never breaks
function rawBlock(bytes) {
  const D = ['\u200B', '\u200C', '\u200D', '\u2060'];
  const all = [...bytes, PF.crc8(bytes)];
  let s = '';
  for (const b of all) for (let sh = 6; sh >= 0; sh -= 2) s += D[(b >> sh) & 3];
  return '\uFEFF' + s + '\uFEFF';
}
assert.strictEqual(PF.parse(rawBlock([0xa7, 2 << 4, 0x11, 9]) + 'x').status, 'unsupported', 'a newer version');
const newer = PF.parse(rawBlock([0xa7, 1 << 4, (9 << 4) | 2, 4, 4, (3 << 4) | 1, 5]) + 'x');
assert.strictEqual(newer.status, 'ok', 'an unknown field is skipped');
assert.strictEqual(newer.style.frame, 5, '...and the rest still read');
assert.strictEqual(PF.parse(rawBlock([0xa7, 1 << 4, (1 << 4) | 3, 4]) + 'x').status, 'corrupt', 'a field cut short');
assert.strictEqual(PF.parse(rawBlock([0x11, 1 << 4]) + 'x').status, 'corrupt', 'not ours');

// --- backgrounds: stable, unique ids that fit in a byte, each drawable
const ids = new Set();
for (const bg of B.list) {
  assert.ok(Number.isInteger(bg.id) && bg.id > 0 && bg.id < 256, 'id ' + bg.id);
  assert.ok(!ids.has(bg.id), 'duplicate id ' + bg.id);
  ids.add(bg.id);
  assert.ok(bg.name && bg.group && typeof bg.css === 'string' && bg.css.length > 10, 'bg ' + bg.id);
  assert.ok(!/url\(/.test(bg.css.replace(/url\("data:[^"]*"\)/g, '')), 'no outside images: ' + bg.id);
  assert.strictEqual(typeof bg.light, 'boolean');
}
assert.ok(B.list.length >= 40, 'a large collection: ' + B.list.length);
assert.strictEqual(B.byId(B.list[0].id), B.list[0]);
assert.strictEqual(B.byId(254), null);
assert.strictEqual(B.isLight('#ffffff'), true);
assert.strictEqual(B.isLight('#596bd0'), false);

// --- frames and name styles: same rules, and every frame stays still for reduced motion
const F = require('../src/profile-frames.js');
const fids = new Set();
for (const f of F.list) {
  assert.ok(Number.isInteger(f.id) && f.id > 0 && f.id < 256, 'frame id ' + f.id);
  assert.ok(!fids.has(f.id), 'duplicate frame id ' + f.id);
  fids.add(f.id);
  assert.ok(f.name && /^url\("data:image\/svg\+xml,/.test(f.css), 'frame ' + f.id);
  const svg = decodeURIComponent(f.css.slice(24, -2));
  assert.ok(!/(href|url)\(?=?['"]?(https?:|\/\/)/.test(svg), 'no outside images: frame ' + f.id);
  if (/animation/.test(svg)) assert.ok(/prefers-reduced-motion/.test(svg), 'frame ' + f.id + ' can stand still');
  assert.ok(svg.length < 40000, 'frame ' + f.id + ' stays small');
}
assert.ok(F.list.length >= 30, 'frames: ' + F.list.length);
// every frame sits in a known group, and every group has frames
const groupIds = new Set(F.GROUPS.map((g) => g.id));
assert.strictEqual(groupIds.size, F.GROUPS.length, 'group ids are unique');
for (const g of F.GROUPS) assert.ok(g.name, 'group ' + g.id + ' has a name');
for (const f of F.list) assert.ok(groupIds.has(f.group), 'frame ' + f.id + ' group ' + f.group);
for (const g of F.GROUPS) assert.ok(F.list.some((f) => f.group === g.id), 'group ' + g.id + ' is empty');
assert.strictEqual(F.frameById(F.list[0].id), F.list[0]);
assert.strictEqual(F.frameById(250), null);
const gids = new Set();
for (const g of F.NAME_GRADS) {
  assert.ok(Number.isInteger(g.id) && g.id > 0 && g.id < 256 && !gids.has(g.id), 'name style ' + g.id);
  gids.add(g.id);
  assert.ok(g.stops.every((c) => /^#[0-9a-f]{6}$/.test(c)), 'name style colors ' + g.id);
  assert.strictEqual(g.stops[0], g.stops[g.stops.length - 1], 'name style ' + g.id + ' loops smoothly');
  assert.ok(/^linear-gradient\(/.test(F.gradCss(g)));
}
assert.strictEqual(F.gradById(250), null);
assert.ok(F.NAME_GRADS.length >= 20, 'name styles: ' + F.NAME_GRADS.length);
// a full look fits in the description with room to spare
const full = { header: { kind: 'color', color: '#123456' }, frame: 13, name: { kind: 'color', color: '#abcdef' }, hideBadge: true };
assert.ok(PF.encode(full).length < 120, 'full look is short: ' + PF.encode(full).length);
assert.deepStrictEqual(PF.parse(PF.encode(full) + 'x').style, PF.normalize(full));
// 1.3: a pattern and the Spotify switch, read back; older blocks read the same
const full13 = { header: { kind: 'bg', id: 105 }, frame: 101, name: { kind: 'grad', id: 44 }, pattern: { id: 3, color: 5, level: 3 }, hideBadge: true, spotify: true };
assert.deepStrictEqual(PF.parse(PF.encode(full13) + 'x').style, PF.normalize(full13));
// 1.3.1: sparkles, a profile theme, the golden tag, claimed rewards and the developer's switch
const full131 = { ...full13, frame: 141, sparkle: { id: 4, color: 12 }, theme: 5, claims: 0x3fff, gold: true, devOff: true };
assert.deepStrictEqual(PF.parse(PF.encode(full131) + 'x').style, PF.normalize(full131));
assert.strictEqual(PF.parse(PF.encode({ claims: 0x10203 })).style.claims, 0x10203, 'claims: three bytes');
assert.ok(PF.encode(full131).length < 140, '1.3.1 look is short: ' + PF.encode(full131).length);
assert.ok(PF.isPlain({ claims: 7, devOff: true }), 'claims alone change nothing you see');
assert.ok(!PF.isPlain({ gold: true }) && !PF.isPlain({ theme: 2 }) && !PF.isPlain({ sparkle: { id: 1 } }));
// an older Stips++ reading a 1.3.1 block keeps what it knows (unknown fields are skipped)
assert.strictEqual(PF.parse(PF.encode(full131)).status, 'ok');
assert.ok(PF.encode(full13).length < 120, '1.3 look is short: ' + PF.encode(full13).length);
assert.deepStrictEqual(PF.normalize({ pattern: { id: 2 } }).pattern, { id: 2, color: 0, level: 2, spots: 15 }, 'pattern defaults');
// 1.4: where the pattern shows; a block from before 1.4 (no spots) shows everywhere
{
  const only = { pattern: { id: 5, color: 3, level: 2, spots: PF.SPOTS.top | PF.SPOTS.about } };
  const back = PF.parse(PF.encode(only) + 'hi');
  assert.deepStrictEqual(back.style.pattern, { id: 5, color: 3, level: 2, spots: 9 }, 'spots kept');
  const all = PF.encode({ pattern: { id: 5, color: 3, level: 2 } });
  const allSp = PF.encode({ pattern: { id: 5, color: 3, level: 2, spots: 15 } });
  assert.strictEqual(all, allSp, 'all spots: same block as before 1.4');
  assert.ok(PF.encode(only).length > all.length, 'one more byte only when not everywhere');
  assert.strictEqual(PF.parse(all + 'x').style.pattern.spots, 15);
  assert.strictEqual(PF.normalize({ pattern: { id: 1, spots: 0 } }).pattern.spots, 15, 'no spots: all');
  assert.strictEqual(PF.normalize({ pattern: { id: 1, spots: 99 } }).pattern.spots, 15);
}
assert.ok(!PF.isPlain({ pattern: { id: 1 } }) && !PF.isPlain({ spotify: true }));

// --- page hook
const H = require('../src/page-hook.js');
const ME = 424050;
mem[H.INBOX_KEY] = JSON.stringify({ me: { id: ME, name: 'אני', at: Date.now() } });
const page = (text) => ({ status: 'ok', data: { user_profile_page: { data: { userid: ME, text_status: text } } } });
const looks = () => JSON.parse(smem.stipsPlusProfileLooks || '{}');

// someone else's profile: the block is taken out, the look published
const other = page(PF.encode({ header: { kind: 'bg', id: 3 }, frame: 2 }) + 'היי');
assert.strictEqual(H.onProfile(other, { userid: 77 }), true);
assert.strictEqual(other.data.user_profile_page.data.text_status, 'היי');
assert.deepStrictEqual(looks()['77'], S({ header: { kind: 'bg', id: 3 }, frame: 2 }));
// just the mark: a Stips+ user with nothing chosen
const member = page(PF.encode({}) + 'שלום');
assert.strictEqual(H.onProfile(member, { userid: 81 }), true);
assert.deepStrictEqual(looks()['81'], S(null), 'a Stips+ user (badge), default look');
// no block: nothing changes, not a Stips+ user
const plain = page('רגיל');
assert.strictEqual(H.onProfile(plain, { userid: 78 }), false);
assert.strictEqual(plain.data.user_profile_page.data.text_status, 'רגיל');
assert.strictEqual(looks()['78'], null);
// a damaged block is hidden too
const broken = page(flip + 'טקסט');
assert.strictEqual(H.onProfile(broken, { userid: 79 }), true);
assert.strictEqual(broken.data.user_profile_page.data.text_status, 'טקסט');
assert.strictEqual(looks()['79'], null);
// no description at all
assert.strictEqual(H.onProfile({ status: 'ok', data: { profile_quote: {} } }, { userid: 80 }), false);

// my profile: the look is remembered
const red = { header: { kind: 'color', color: '#d93a3a' }, frame: 4 };
const mine = page(PF.encode(red) + 'אני');
H.onProfile(mine, { userid: ME });
let st = JSON.parse(mem[H.MINE_KEY + ':' + ME]);
assert.strictEqual(st.block, PF.encode(red));
assert.strictEqual(st.clean, 'אני');
assert.ok(PF.same(st.style, red));

// what to do with my own description
const D = H.mineDecision;
assert.strictEqual(D(PF.parse(PF.encode(red) + 'אני'), st), 'adopt');
assert.strictEqual(D(PF.parse('אני עם טקסט חדש'), st), 'restore', 'removed: put back');
assert.strictEqual(D(PF.parse('אני'), st), 'restore', 'removed, same text: still put back');
assert.strictEqual(D(PF.parse(flip + 'אני'), st), 'restore', 'damaged: put back');
assert.strictEqual(D(PF.parse('אני חדש'), null), 'mark', 'a new Stips+ user gets the mark');
assert.strictEqual(D(PF.parse(''), null), 'mark', 'even with an empty description');
assert.strictEqual(D(PF.parse(PF.encode({}) + 'x'), null), 'adopt');

// the site saves my description: my look goes back in front
const enc = (o) => encodeURIComponent(JSON.stringify(o).replace(/\+/g, '~MODU_PLUS_SIGN~'));
const form = (text, userid = ME, objType = 'user_profile_page') =>
  'name=omniobj&rest_action=POST&api_params=' + enc({ createIfNotExist: true }) +
  '&omniobj=' + enc({ data: { userid, text_status: text }, objType }) + '&origin=devenv';
const sentText = (qs) => {
  const v = new URLSearchParams(qs).get('omniobj');
  return JSON.parse(v.replace(/~MODU_PLUS_SIGN~/g, '+')).data.text_status;
};
const out = H.withMyBlock(form('טקסט חדש 1+1'));
assert.strictEqual(sentText(out), PF.encode(red) + 'טקסט חדש 1+1', 'look added, "+" kept');
assert.ok(out.includes('~MODU_PLUS_SIGN~'), 'plus sign written the way Stips expects');
st = JSON.parse(mem[H.MINE_KEY + ':' + ME]);
assert.strictEqual(st.clean, 'טקסט חדש 1+1');
assert.strictEqual(H.withMyBlock(form(PF.encode(red) + 'כבר')), form(PF.encode(red) + 'כבר'), 'already there');
assert.strictEqual(H.withMyBlock(form('של מישהו אחר', 5)), form('של מישהו אחר', 5), 'not my profile');
assert.strictEqual(H.withMyBlock(form('x', ME, 'ans')), form('x', ME, 'ans'), 'not a description');
assert.strictEqual(H.withMyBlock('name=objectlist&api_params=%7B%7D'), 'name=objectlist&api_params=%7B%7D');
assert.strictEqual(sentText(H.withMyBlock(form(flip + 'נקי'))), PF.encode(red) + 'נקי', 'a damaged block is replaced');

// nothing saved here yet: the Stips+ mark goes in
delete mem[H.MINE_KEY + ':' + ME];
assert.strictEqual(sentText(H.withMyBlock(form('חדש'))), PF.encode({}) + 'חדש');

console.log('profile tests passed');
