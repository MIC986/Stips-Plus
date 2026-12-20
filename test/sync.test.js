// node test/sync.test.js — saved settings in my description: the page hook's side, with a pretend server.
const assert = require('assert');

const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
const smem = {};
globalThis.sessionStorage = { getItem: (k) => (k in smem ? smem[k] : null), setItem: (k, v) => (smem[k] = String(v)), removeItem: (k) => delete smem[k] };

// the pretend Stips: one description, and a hook to change what it stores
const server = { text: '', writes: 0, mangle: null, beforeWrite: null };
globalThis.StipsNet = {
  async fetch(url, opts) {
    if (opts && opts.method === 'POST') {
      const body = new URLSearchParams(opts.body);
      const om = JSON.parse(body.get('omniobj').replace(/~MODU_PLUS_SIGN~/g, '+'));
      if (server.beforeWrite) server.beforeWrite();
      server.writes++;
      server.text = server.mangle ? server.mangle(om.data.text_status) : om.data.text_status;
      return { ok: true, json: async () => ({ status: 'ok' }) };
    }
    if (String(url).includes('profile.page_data')) return { ok: true, json: async () => ({ status: 'ok', data: { user_profile_page: { data: { text_status: server.text } } } }) };
    return { ok: true, json: async () => ({ status: 'ok' }), text: async () => '{}' };
  },
};
const PF = require('../src/profile-format.js');
globalThis.StipsProfileFormat = PF;
const SF = require('../src/sync-format.js');
globalThis.StipsSyncFormat = SF;
globalThis.StipsMentionFormat = require('../src/mention-format.js');
globalThis.StipsMarkers = require('../src/markers.js');
const H = require('../src/page-hook.js');
const ME = 424050;
mem[H.INBOX_KEY] = JSON.stringify({ me: { id: ME, name: 'אני', at: Date.now() } });
const mine = () => JSON.parse(mem[H.MINE_KEY + ':' + ME] || 'null');
const page = (text) => ({ status: 'ok', data: { user_profile_page: { data: { userid: ME, text_status: text } } } });
const enc = (o) => encodeURIComponent(JSON.stringify(o).replace(/\+/g, '~MODU_PLUS_SIGN~'));
const form = (text) => 'name=omniobj&rest_action=POST&api_params=' + enc({ createIfNotExist: true }) + '&omniobj=' + enc({ data: { userid: ME, text_status: text }, objType: 'user_profile_page' }) + '&origin=devenv';
const sentText = (qs) => JSON.parse(new URLSearchParams(qs).get('omniobj').replace(/~MODU_PLUS_SIGN~/g, '+')).data.text_status;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const look = PF.encode(PF.normalize({ frame: 4, theme: 2 }));
const PC = { kind: 'extension', phone: false, browser: 'chrome' };
const APP = { kind: 'app', phone: true, browser: 'chrome' };

(async () => {
  // --- nothing saved: zero extra characters, and the visible text is untouched
  server.text = look + 'התיאור שלי';
  let st = await H.syncOp('get');
  assert.strictEqual(st.status, 'none');
  assert.strictEqual(st.used, 0);
  assert.strictEqual(server.text, look + 'התיאור שלי');
  assert.strictEqual(server.writes, 0, 'reading never writes');

  // --- save this device
  st = await H.syncOp('save', { plat: PC, values: [[2, true], [80, 4]] });
  assert.strictEqual(st.status, 'ok');
  assert.strictEqual(st.id, 0);
  let sp = H.splitMine(server.text);
  assert.strictEqual(sp.p.block, look, 'the look block stays exactly as it was');
  assert.strictEqual(sp.visible, 'התיאור שלי', 'the visible text stays exactly as it was');
  assert.strictEqual(sp.s.store.configs.length, 1);
  assert.ok(st.used > 0 && st.used <= 20, 'small: ' + st.used);
  assert.strictEqual(mine().sync, sp.s.block, 'my copy is kept');
  assert.strictEqual(mine().vis, 'התיאור שלי');

  // a second device, renamed, and an update
  st = await H.syncOp('save', { plat: APP, name: 'הטלפון', values: [[13, true], [64, 1], [80, 4]] });
  assert.strictEqual(st.id, 1);
  st = await H.syncOp('rename', { id: 0, name: '  המחשב בעבודה ' });
  assert.strictEqual(st.store.configs.find((c) => c.id === 0).name, 'המחשב בעבודה');
  // updating the app's configuration from a computer keeps the app-only settings and unknown ones
  server.text = look + SF.encode({ configs: [...SF.fromJson(st.store).configs.filter((c) => c.id === 0), { id: 1, name: 'הטלפון', plat: APP, day: 3, values: new Map([[13, true], [64, 1], [80, 4], [50, true]]) }] }) + 'התיאור שלי';
  st = await H.syncOp('update', { id: 1, plat: PC, values: [[2, true]] });
  const upd = SF.fromJson(st.store).configs.find((c) => c.id === 1);
  assert.deepStrictEqual(Array.from(upd.values.keys()).sort((a, b) => a - b), [2, 13, 50, 64], 'app-only and unknown settings preserved, theme now default');
  assert.strictEqual(upd.name, 'הטלפון');

  // --- the look changes later (an older Stips++ or this one): the saved settings stay
  const p = PF.parse(server.text);
  server.text = PF.encode(PF.normalize({ frame: 9 })) + p.clean;
  sp = H.splitMine(server.text);
  assert.strictEqual(sp.s.status, 'ok');
  // and profile pages hide the block from everyone
  const view = page(server.text);
  H.onProfile(view, { userid: ME });
  assert.strictEqual(view.data.user_profile_page.data.text_status, 'התיאור שלי');
  const other = page(server.text);
  H.onProfile(other, { userid: 77 });
  assert.strictEqual(other.data.user_profile_page.data.text_status, 'התיאור שלי', 'hidden on anyone\'s profile');

  // --- the site saves my description (its own edit box, which shows only the visible text)
  const kept = mine().sync;
  assert.ok(kept);
  const out = sentText(H.withMyBlock(form('טקסט חדש')));
  assert.strictEqual(out, PF.encode(PF.normalize({ frame: 9 })) + kept + 'טקסט חדש', 'look and saved settings go back in front');
  // a damaged settings block in what is sent: replaced with my copy
  const flip = kept.slice(0, 3) + (kept[3] === '\u2061' ? '\u2062' : '\u2061') + kept.slice(4);
  assert.strictEqual(sentText(H.withMyBlock(form(flip + 'עוד'))), PF.encode(PF.normalize({ frame: 9 })) + kept + 'עוד');

  // --- lost by accident: edited somewhere without Stips++ (everything wiped): brought back
  server.text = look + kept + 'טקסט חדש';
  H.onProfile(page(server.text), { userid: ME }); // my copy is up to date
  server.text = 'נמחק הכל וכתבתי מחדש';
  assert.strictEqual(H.syncDecision(H.splitMine(server.text), mine()), 'restore');
  H.onProfile(page(server.text), { userid: ME });
  await sleep(50);
  await H.syncOp('get').catch(() => {}); // waits for the queue (the fix runs first)
  sp = H.splitMine(server.text);
  assert.strictEqual(sp.s.status, 'ok', 'saved settings brought back');
  assert.strictEqual(sp.s.block, kept);
  assert.strictEqual(sp.visible, 'נמחק הכל וכתבתי מחדש', 'the new visible text is kept');
  assert.ok(sp.lookOk);

  // cut in the middle (part of the characters deleted): brought back
  const cut = look + kept.slice(0, 5) + 'טקסט';
  assert.strictEqual(H.syncDecision(H.splitMine(cut), mine()), 'restore');
  // only the settings gone while the description was edited: an accident
  assert.strictEqual(H.syncDecision(H.splitMine(look + 'טקסט אחר'), mine()), 'restore');
  // gone with the look and the text untouched: deleted on another device, so not brought back
  assert.strictEqual(H.syncDecision(H.splitMine(look + mine().vis), mine()), 'adopt');

  // --- intentional deletion
  server.text = look + kept + 'טקסט';
  await H.syncOp('get');
  st = await H.syncOp('delete', { id: 0 });
  assert.strictEqual(st.store.configs.length, 1);
  st = await H.syncOp('delete', { id: 1 });
  assert.strictEqual(st.status, 'none');
  assert.strictEqual(server.text, look + 'טקסט', 'no configurations: not one extra character');
  assert.strictEqual(mine().sync, '');
  await assert.rejects(H.syncOp('delete', { id: 1 }), /gone/);

  // --- a newer Stips++ wrote it: never changed
  const newer = '\ufeff' + SF._bits.bitsToSymbols([0, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1], SF._bits.A30) + '\ufeff';
  server.text = look + newer + 'x';
  if (H.splitMine(server.text).s.status === 'unsupported') {
    await assert.rejects(H.syncOp('save', { plat: PC, values: [] }), /newer/);
    assert.strictEqual(server.text, look + newer + 'x');
  }

  // --- damaged, with no copy here: kept as it is until cleared
  delete mem[H.MINE_KEY + ':' + ME];
  server.text = look + '\ufeff\u2061\u2062\u2063\ufeff' + 'x';
  st = await H.syncOp('get');
  assert.strictEqual(st.status, 'corrupt');
  await assert.rejects(H.syncOp('save', { plat: PC, values: [] }), /corrupt/);
  st = await H.syncOp('clear');
  assert.strictEqual(server.text, look + 'x');

  // --- too long for the description: refused, nothing written
  server.text = look + 'א'.repeat(PF.MAX_TEXT - look.length - 3);
  const w0 = server.writes;
  await assert.rejects(H.syncOp('save', { plat: PC, values: [[2, true]] }), /too_long/);
  assert.strictEqual(server.writes, w0);

  // --- another device writes at the same moment: done again on top of it, not undone
  server.text = look + 'טקסט';
  const otherDevice = look + SF.encode({ configs: [{ id: 0, name: 'אחר', plat: APP, day: 1, values: new Map([[5, true]]) }] }) + 'טקסט';
  // (our write lands, but another device's write lands right after it: the read-back sees that and tries again)
  let n = 0;
  server.mangle = (t) => (n++ === 0 ? otherDevice : t);
  st = await H.syncOp('save', { plat: PC, values: [[2, true]] });
  server.mangle = null;
  assert.strictEqual(st.store.configs.length, 2, 'both devices\' configurations are there');
  assert.ok(st.store.configs.some((c) => c.name === 'אחר'));

  // --- the server changes our characters: back to the four safe ones, for good
  server.text = look + 'טקסט';
  server.mangle = (t) => t.replace(/[\u2061-\u2064\u206a-\u206f\ufe00-\ufe0f]/g, '');
  st = await H.syncOp('save', { plat: PC, values: [[2, true], [80, 3]] });
  server.mangle = null;
  assert.strictEqual(mem.stipsPlusSyncBase4, '1');
  sp = H.splitMine(server.text);
  assert.strictEqual(sp.s.status, 'ok');
  assert.strictEqual(sp.s.base4, true);
  assert.strictEqual(sp.visible, 'טקסט');

  // --- signed out
  mem[H.INBOX_KEY] = JSON.stringify({ me: null });
  console.log('sync tests passed');
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
