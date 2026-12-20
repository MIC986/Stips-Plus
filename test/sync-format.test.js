// node test/sync-format.test.js — saved settings inside the profile description, without a browser.
const assert = require('assert');
const SF = require('../src/sync-format.js');
const PF = require('../src/profile-format.js');

const M = (o) => new Map(Object.entries(o).map(([k, v]) => [Number(k), v]));
const cfg = (id, values, extra) => Object.assign({ id, name: null, plat: { kind: 'extension', phone: false, browser: 'chrome' }, day: 20, values: M(values) }, extra);
const sameStore = (a, b) => assert.deepStrictEqual(SF.toJson(a), SF.toJson(b));

// --- nothing saved: nothing written
assert.strictEqual(SF.encode({ configs: [] }), '');
assert.strictEqual(SF.parse('שלום').status, 'none');
assert.strictEqual(SF.parse('שלום').rest, 'שלום');
assert.strictEqual(SF.parse('').status, 'none');

// --- round trips
const stores = [
  { configs: [cfg(0, {})] },
  { configs: [cfg(0, { 2: true, 80: 4 })] },
  { configs: [cfg(0, { 2: true, 80: 4, 65: 1 }), cfg(1, { 2: true, 80: 4, 65: 1 }, { plat: { kind: 'app', phone: true, browser: 'chrome' }, day: 25, name: 'הטלפון של מיכאל' })] },
  { configs: [cfg(3, { 0: true, 1: true, 13: true, 64: 1, 67: 2 }, { name: 'Work laptop 2', day: 400 }), cfg(9, { 5: true }, { day: 380, plat: { kind: 'userscript', phone: true, browser: 'safari' } })] },
  // a platform with no short number, every setting changed, a name with everything
  { configs: [cfg(0, Object.fromEntries(SF.SETTINGS.map((s) => [s.id, s.choices ? 1 : true])), { plat: { kind: 'extension', phone: true, browser: 'samsung' }, name: 'A-b (ג) 9׳ 😀 é' })] },
  // settings from a newer version (numbers this one doesn't know) are kept
  { configs: [cfg(0, { 2: true, 50: true, 70: 3, 85: 31, 90: 200, 140: 65535 }), cfg(1, { 50: true, 140: 7 })] },
  // many
  { configs: Array.from({ length: 12 }, (_, i) => cfg(i * 2, { [i % 30]: true, 80: i % 11 }, { day: 30 + i })) },
];
for (const st of stores) {
  const block = SF.encode(st);
  assert.ok(/^\ufeff[^\ufeff]+\ufeff$/.test(block), 'block shape');
  const p = SF.parse(block + 'טקסט');
  assert.strictEqual(p.status, 'ok', JSON.stringify(SF.toJson(st)));
  assert.strictEqual(p.rest, 'טקסט');
  assert.strictEqual(p.block, block);
  sameStore(p.store, st);
  // the fallback characters too
  const b4 = SF.encode(st, { base4: true });
  assert.ok(b4.startsWith('\ufeff\ufeff'));
  assert.ok(/^[\u200b-\u200d\u2060\ufeff]+$/.test(b4), 'base 4 uses only the look block characters');
  const p4 = SF.parse(b4 + 'x');
  assert.strictEqual(p4.status, 'ok');
  assert.strictEqual(p4.base4, true);
  sameStore(p4.store, st);
  // base 30 is well over twice as short
  assert.ok(block.length * 2 <= b4.length + 4, block.length + ' vs ' + b4.length);
}

// names: kept as given, trimmed; the platform's own name costs nothing
assert.strictEqual(SF.cleanName('  שם   עם\u200b רווחים  '), 'שם עם רווחים');
assert.strictEqual(Array.from(SF.cleanName('א'.repeat(40))).length, SF.NAME_MAX);
{
  const a = SF.encode({ configs: [cfg(0, {}, { name: null })] });
  const b = SF.encode({ configs: [cfg(0, {}, { name: SF.platName({ kind: 'extension', phone: false, browser: 'chrome' }) })] });
  assert.strictEqual(a, b);
  assert.strictEqual(SF.parse(b).store.configs[0].name, null);
}

// --- tiny: one configuration with a few changes is a handful of characters
{
  const one = SF.encode({ configs: [cfg(0, { 2: true, 4: true, 80: 4, 65: 1 }, { day: 365 })] });
  assert.ok(one.length <= 20, 'one config: ' + one.length + ' characters');
  // an identical second one (another device, same settings) adds very little
  const two = SF.encode({ configs: [cfg(0, { 2: true, 4: true, 80: 4, 65: 1 }, { day: 365 }), cfg(1, { 2: true, 4: true, 80: 4, 65: 1 }, { day: 366, plat: { kind: 'app', phone: true, browser: 'chrome' } })] });
  assert.ok(two.length - one.length <= 3, 'a duplicate costs ' + (two.length - one.length));
}

// --- corrupt and cut blocks are reported, never thrown
{
  const block = SF.encode(stores[2]);
  const sym = SF._bits.A30;
  // one symbol changed
  const chars = Array.from(block);
  chars[3] = sym[(sym.indexOf(chars[3]) + 7) % 30];
  assert.strictEqual(SF.parse(chars.join('') + 'x').status, 'corrupt');
  // cut in the middle (the closing mark is gone)
  const cut = SF.parse(block.slice(0, 6) + 'שלום');
  assert.strictEqual(cut.status, 'corrupt');
  assert.strictEqual(cut.rest, 'שלום');
  // garbage of the right characters
  assert.ok(['corrupt', 'ok'].includes(SF.parse('\ufeff' + sym[5] + sym[9] + '\ufeff').status));
}

// --- a newer format version: kept, not read
{
  const { toBits, bitsToSymbols, A30 } = SF._bits;
  const bits = [0, 1, 0]; // version 1 (EG)
  let c = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let k = 0; k < 8; k++) b = (b << 1) | (bits[i + k] || 0);
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff;
  }
  for (let i = 7; i >= 0; i--) bits.push((c >> i) & 1);
  const block = '\ufeff' + bitsToSymbols(bits, A30) + '\ufeff';
  const p = SF.parse(block + 'x');
  assert.strictEqual(p.status, 'unsupported');
  assert.strictEqual(p.block, block);
  assert.ok(toBits);
}

// --- next to the look block: older versions see it as part of the description and keep it
{
  const look = PF.encode(PF.normalize({ frame: 5, theme: 2 }));
  const sync = SF.encode(stores[3]);
  const text = look + sync + 'התיאור שלי';
  const p = PF.parse(text);
  assert.strictEqual(p.status, 'ok');
  assert.strictEqual(p.clean, sync + 'התיאור שלי');
  // an older version saving its look writes block + clean: the saved settings stay
  const again = PF.encode(PF.normalize({ frame: 6 })) + p.clean;
  assert.strictEqual(SF.parse(PF.parse(again).clean).status, 'ok');
  // the fallback block can never be taken for a look block once the look block is there
  const s4 = SF.encode(stores[3], { base4: true });
  assert.strictEqual(PF.parse(look + s4 + 'x').clean, s4 + 'x');
}

// --- settings <-> stored values
{
  const vals = { times: true, theme: 'midnight', liveMode: 'button', themeButton: true, logoMark: true, swipeSide: 'right' };
  const get = (k) => (k in vals ? vals[k] : SF.BY_KEY.get(k).def === 'device' ? undefined : SF.BY_KEY.get(k).def);
  const pc = SF.fromSettings(get, false);
  assert.deepStrictEqual(Array.from(pc.entries()).sort((a, b) => a[0] - b[0]), [[2, true], [65, 1], [80, 4]]); // themeButton on a computer is the default
  const phone = SF.fromSettings(get, true);
  assert.ok(phone.get(0) === true); // on a phone it is not
  // reading back
  const s = (k) => SF.BY_KEY.get(k);
  assert.strictEqual(SF.valueOf(pc, s('times'), false, undefined), true);
  assert.strictEqual(SF.valueOf(pc, s('theme'), false, undefined), 'midnight');
  assert.strictEqual(SF.valueOf(pc, s('limit'), false, undefined), true);
  // themeButton not stored: the device it is restored on decides
  assert.strictEqual(SF.valueOf(pc, s('themeButton'), false, false), false);
  assert.strictEqual(SF.valueOf(phone, s('themeButton'), true, true), true);
  // an unknown theme can't be applied
  assert.strictEqual(SF.valueOf(new Map([[80, 30]]), s('theme'), false, undefined), undefined);
  // unknown theme names aren't written
  assert.strictEqual(SF.fromSettings((k) => (k === 'theme' ? 'mine' : undefined), false).has(80), false);
}

// --- the numbers match the settings (settings.js) and never collide
{
  const ids = SF.SETTINGS.map((s) => s.id);
  assert.strictEqual(new Set(ids).size, ids.length);
  for (const s of SF.SETTINGS) {
    if (s.choices) {
      assert.ok(s.id >= 64, s.key);
      assert.ok(s.choices.length <= 1 << SF.widthOf(s.id), s.key);
      assert.strictEqual(s.choices[0] === s.def || s.choices.includes(s.def), true, s.key);
    } else assert.ok(s.id < 64, s.key);
  }
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  globalThis.window = { addEventListener() {} };
  globalThis.document = { documentElement: { setAttribute() {}, removeAttribute() {} } };
  globalThis.navigator = { userAgent: 'node' };
  globalThis.matchMedia = () => ({ matches: false });
  require('../src/settings.js');
  const DEFS = globalThis.StipsSettings.DEFS;
  for (const s of SF.SETTINGS) {
    assert.ok(DEFS[s.key], 'unknown setting ' + s.key);
    if (s.def !== 'device') assert.strictEqual(DEFS[s.key][0], s.def, 'default of ' + s.key);
  }
  for (const key of Object.keys(DEFS)) assert.ok(SF.BY_KEY.has(key), 'setting without a number: ' + key);
  // every theme can be written
  const T = require('fs').readFileSync(require('path').join(__dirname, '../src/themes.js'), 'utf8');
  const themeIds = Array.from(T.matchAll(/^\s+(?:\{ )?id: '([a-z0-9-]+)'/gm)).map((m) => m[1]);
  assert.ok(themeIds.length >= 10);
  for (const t of themeIds) assert.ok(SF.THEMES.includes(t), 'theme without a number: ' + t);
}

// --- JSON (messages between the page and the add-on) keeps everything
for (const st of stores) sameStore(SF.fromJson(JSON.parse(JSON.stringify(SF.toJson(st)))), st);

// --- the date
assert.strictEqual(SF.today(Date.UTC(2026, 11, 1, 12)), 0);
assert.strictEqual(SF.today(Date.UTC(2026, 11, 20)), 19);

console.log('sync format tests passed');
