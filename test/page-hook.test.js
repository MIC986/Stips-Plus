// node test/page-hook.test.js — the notification/message handling, without a browser.
const assert = require('assert');

const mem = {};
globalThis.localStorage = {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => (mem[k] = String(v)),
  removeItem: (k) => delete mem[k],
};
const ses = {};
globalThis.sessionStorage = {
  getItem: (k) => (k in ses ? ses[k] : null),
  setItem: (k, v) => (ses[k] = String(v)),
  removeItem: (k) => delete ses[k],
};
globalThis.StipsMentionFormat = require('../src/mention-format.js');
const F = globalThis.StipsMentionFormat;
globalThis.StipsMarkers = require('../src/markers.js');
globalThis.StipsQuestionFormat = require('../src/question-format.js');
const H = require('../src/page-hook.js');

const ME = { id: 1, name: 'אני' };
mem[H.INBOX_KEY] = JSON.stringify({ me: ME });

const mention = (to, ask, ans) => F.buildMessage({ toName: to, askId: ask, ansId: ans, title: 'שאלה "טובה"' });
const prof = (id, name) => ({ userid: id, nickname: name });

// --- messages.list: mention-only chat hidden, real chat kept, my own sent mention hidden
const list = {
  status: 'ok',
  data: {
    messages: [
      { id: 11, msg: mention('אני', 500, 900), time: '2026/12/07 10:00:00', itemProfile: prof(2, 'דנה'), new: true, newCount: 1 },
      { id: 12, msg: 'היי מה קורה', time: '2026/12/07 09:00:00', itemProfile: prof(3, 'רון'), new: false, newCount: 0 },
      { id: 13, msg: mention('יוסי', 501, 901).replace(/\n/g, '<br>'), time: '2026/12/07 08:00:00', itemProfile: prof(4, 'יוסי'), new: false, newCount: 0 },
    ],
  },
};
assert.strictEqual(H.onMessagesList(list), true);
assert.deepStrictEqual(list.data.messages.map((m) => m.id), [12], 'only the real chat stays');
let box = H.load();
assert.deepStrictEqual(Object.keys(box.items), ['11'], 'only mentions to me become notifications');
assert.strictEqual(box.items['11'].fromName, 'דנה');
assert.strictEqual(box.items['11'].askId, 500);
assert.strictEqual(box.items['11'].ansId, 900);
assert.strictEqual(box.hidden['2'], 1, 'its unread is counted as hidden');
assert.strictEqual(box.regular['3'], 1);

// --- a real chat whose last message is a mention keeps the chat, with a short line
const list2 = {
  status: 'ok',
  data: { messages: [{ id: 14, msg: mention('אני', 502, 902), time: '2026/12/07 11:00:00', itemProfile: prof(3, 'רון'), new: true, newCount: 1 }] },
};
H.onMessagesList(list2);
assert.strictEqual(list2.data.messages.length, 1, 'chat with רון stays');
assert.strictEqual(list2.data.messages[0].msg, '🔔 תייג/ה אותך בתשובה');
assert.strictEqual(list2.data.messages[0].new, false, 'not an unread message');

// --- messages.count: hidden unread move to notifications
const count = { status: 'ok', data: { messagesCount: 3, notificationsCount: 1 } };
assert.strictEqual(H.onCount(count), true);
box = H.load();
const hidden = Object.values(box.hidden).reduce((s, n) => s + n, 0);
assert.strictEqual(count.data.messagesCount, 3 - hidden);
assert.strictEqual(count.data.notificationsCount, 1 + 2, 'two unseen mentions');

// --- conversation: mention messages are taken out
const conv = {
  status: 'ok',
  data: {
    messages: [
      { id: 20, msg: 'שלום', time: '2026/12/06 10:00:00', itemProfile: prof(2, 'דנה') },
      { id: 11, msg: mention('אני', 500, 900), time: '2026/12/07 10:00:00', itemProfile: prof(2, 'דנה') },
    ],
  },
};
assert.strictEqual(H.onConversation(conv), true);
assert.deepStrictEqual(conv.data.messages.map((m) => m.id), [20]);
assert.strictEqual(H.load().regular['2'], 1, 'דנה is now a real chat too');

// --- notifications.list page 1: mentions merged by time, then marked seen
const notifs = {
  status: 'ok',
  data: [
    { id: 1, type: 'new_answer', contentHtml: 'x', time: '2026/12/07 12:00:00', viewed: false },
    { id: 2, type: 'new_answer', contentHtml: 'y', time: '2026/12/07 09:30:00', viewed: true },
  ],
};
assert.strictEqual(H.onNotifications(notifs, { page: 1 }), true);
assert.deepStrictEqual(notifs.data.map((n) => n.id), [1, 'stx-mention-14', 'stx-mention-11', 2], 'sorted by time');
const n11 = notifs.data.find((n) => n.id === 'stx-mention-11');
assert.strictEqual(n11.linkPageName, 'ask');
assert.strictEqual(n11.linkItemId, 500);
assert.strictEqual(n11.viewed, false);
assert.ok(n11.contentHtml.includes('<em>דנה</em>'));
assert.ok(n11.contentHtml.includes('&quot;טובה&quot;'), 'title is escaped');
assert.ok(n11.contentHtml.includes('data-ans="900"'));
assert.ok(Object.values(H.load().items).every((x) => x.viewed), 'seen after showing the list');
assert.strictEqual(H.onNotifications({ status: 'ok', data: [] }, { page: 2 }), false, 'only on page 1');

const count2 = { status: 'ok', data: { messagesCount: 0, notificationsCount: 0 } };
H.onCount(count2);
assert.strictEqual(count2.data.notificationsCount, 0, 'nothing unseen any more');

// --- replies to my answers
const A = (id, userid, name, text, time) => ({ id, userid, name, text, time });
const answers = [
  A(100, 1, 'אני', 'התשובה שלי', '2026/12/07 10:00:00'),
  A(101, 5, 'נועה', 'משהו אחר', '2026/12/07 10:05:00'),
  A(102, 6, 'עידו', '^^ לא מסכים איתך', '2026/12/07 10:10:00'), // -> 100 (mine)
  A(103, 1, 'אני', '^ למה?', '2026/12/07 10:11:00'), // my own reply: not a notification
  A(104, 0, 'אנונימי', 'צודק^^^^', '2026/12/07 10:12:00'), // -> 100, anonymous
  A(105, 5, 'נועה', '^4 בדיוק', '2026/12/07 10:13:00'), // -> 101 (not mine)
  A(106, 7, 'שירה', '^_^ חמוד', '2026/12/07 10:14:00'), // smiley, not a reply
];
const found = H.findReplies(answers, 1);
assert.deepStrictEqual(found.map((r) => [r.reply.id, r.parent.id]), [[102, 100], [104, 100]]);
assert.deepStrictEqual(H.findReplies(answers, 0), [], 'no user, no replies');

const rbox = H.load();
rbox.since = Date.parse('2026-12-07T10:11:00');
const added = H.rememberReplies(rbox, 777, 'מה דעתכם <על> זה?', found);
assert.strictEqual(added, 2);
assert.strictEqual(H.rememberReplies(rbox, 777, '', found), 0, 'no duplicates');
assert.strictEqual(rbox.replies['102'].viewed, true, 'from before install: not news');
assert.strictEqual(rbox.replies['104'].viewed, false);
assert.strictEqual(rbox.replies['102'].text, 'לא מסכים איתך', 'marker left out of the quote');
assert.strictEqual(rbox.replies['104'].text, 'צודק');
H.save(rbox);

const rn = H.replyNotification(rbox.replies['104']);
assert.strictEqual(rn.linkPageName, 'ask');
assert.strictEqual(rn.linkItemId, 777);
assert.ok(rn.contentHtml.includes('<em>אנונימי</em> הגיב/ה לתשובה שלך'));
assert.ok(rn.contentHtml.includes('&lt;על&gt;'), 'title escaped');
assert.ok(rn.contentHtml.includes('data-ans="104"'), 'opens the reply itself');

const count3 = { status: 'ok', data: { messagesCount: 0, notificationsCount: 2 } };
H.onCount(count3);
assert.strictEqual(count3.data.notificationsCount, 3, 'one unseen reply adds one');

const notifs2 = {
  status: 'ok',
  data: [{ id: 50, linkPageName: 'ask', linkItemId: 777, contentHtml: 'תשובה חדשה', time: '2026/12/07 10:12:30', viewed: false }],
};
H.onNotifications(notifs2, { page: 1 });
assert.deepStrictEqual(notifs2.data.map((n) => n.id).filter((id) => !/mention/.test(id)), [50, 'stx-reply-104', 'stx-reply-102'], 'by time');
assert.ok(Object.values(H.load().replies).every((x) => x.viewed), 'replies seen after the list was shown');

// which questions to scan: newest per question, skip ones already checked
const scanBox = H.load();
scanBox.scanned = { 777: { at: 1, ntf: Date.parse('2026-12-07T10:12:30') } };
const toScan = H.asksToScan(
  [
    { id: 1, linkPageName: 'ask', linkItemId: 777, time: '2026/12/07 10:12:30' },
    { id: 2, linkPageName: 'ask', linkItemId: 888, time: '2026/12/07 11:00:00' },
    { id: 3, linkPageName: 'profile', linkItemId: 5, time: '2026/12/07 12:00:00' },
    { id: 'stx-reply-9', linkPageName: 'ask', linkItemId: 999, time: '2026/12/07 12:00:00' },
  ],
  scanBox
);
assert.deepStrictEqual(toScan.map((x) => x.id), ['888']);

// the site's own user request fills in who I am
const before = H.load();
before.me = null;
H.save(before);
assert.strictEqual(H.rememberMe({ status: 'ok', data: { appUser: { id: 424050, userProfile: { nickname: 'דני' } } } }), false, 'answer unchanged');
assert.strictEqual(H.load().me.id, 424050);
assert.strictEqual(H.load().me.name, 'דני');

// --- questions I answered are watched, and checked when the bell rings
{
  const b0 = H.load();
  b0.me = { id: 50, name: 'אני' };
  b0.mine = {};
  b0.myAns = {};
  b0.scanned = {};
  H.save(b0);
  const ansList = (askid, uid) => ({ status: 'ok', data: [{ data: { id: 1 }, extra: { item_profile: { userid: 9 } } }, { data: { id: 2 }, extra: { item_profile: { userid: uid } } }] });
  assert.strictEqual(H.onAnswerList(ansList(4001, 50), { method: 'ans.for_item', askid: 4001, page: 1 }), false, 'answer unchanged');
  H.onAnswerList(ansList(4002, 77), { method: 'ans.for_item', askid: 4002, page: 1 });
  assert.deepStrictEqual(Object.keys(H.load().mine), ['4001'], 'only questions I answered');

  // posting an answer (the site creates it with PUT)
  const posted = { status: 'ok', data: { omniOmniObj: { objType: 'ans', data: { id: 9100, askid: 4003 } } } };
  H.onOmni(posted, { rest: 'PUT', omni: { objType: 'ans', data: { askid: 4003, a: 'תשובה' } } });
  assert.ok(H.load().mine['4003'], 'posted answer: question watched');
  assert.strictEqual(H.load().myAns['9100'], 1, 'and the answer id kept');
  H.onOmni(posted, { rest: 'DELETE', omni: { objType: 'ans', data: { id: 5 } } });
  H.onOmni(posted, { rest: 'PUT', omni: { objType: 'thanksmsg', data: { touserid: 3 } } });
  assert.deepStrictEqual(Object.keys(H.load().mine).sort(), ['4001', '4003']);

  // newest first, skipping ones checked a moment ago
  const b1 = H.load();
  b1.mine = { 1: 1000, 2: 3000, 3: 2000 };
  b1.scanned = { 2: { at: 10000 - 5000, ntf: 7 } };
  assert.deepStrictEqual(H.mineToScan(b1, 10000).map((x) => x.id), ['3', '1']);
  assert.deepStrictEqual(H.mineToScan(b1, 10000 + 120e3).map((x) => x.id), ['2', '3', '1']);

  // an anonymous answer of mine (no user id) is found by its id
  const anon = [A(9100, 0, 'אנונימי', 'השאלה שלי'), A(9101, 8, 'רון', '^ לא מסכים')];
  assert.strictEqual(H.findReplies(anon, 50, { 9100: 1 }).length, 1);
  assert.strictEqual(H.findReplies(anon, 50, {}).length, 0);
}

// --- unread mentions are counted exactly, never as messages
{
  const b0 = H.load();
  b0.regular = {};
  b0.hidden = {};
  b0.pend = {};
  b0.me = { id: 1, name: 'אני' };
  H.save(b0);
  const M1 = (id, peer, name, unread, text) => ({
    id, msg: text || mention('אני', 600 + id, 700 + id), time: '2026/12/08 10:0' + (id % 10) + ':00',
    itemProfile: prof(peer, name), new: unread > 0, newCount: unread,
  });
  // a second mention from the same person (2 unread, both mentions)
  H.onMessagesList({ status: 'ok', data: { messages: [M1(31, 40, 'גל', 1)] } });
  const l2 = { status: 'ok', data: { messages: [M1(32, 40, 'גל', 2)] } };
  H.onMessagesList(l2);
  assert.strictEqual(l2.data.messages.length, 0, 'mention-only chat stays hidden');
  assert.strictEqual(H.load().hidden['40'], 2, 'both unread are mentions');
  const c1 = { status: 'ok', data: { messagesCount: 2, notificationsCount: 0 } };
  H.onCount(c1);
  assert.strictEqual(c1.data.messagesCount, 0, 'no message badge for mentions');

  // a real chat: a real unread message, then a mention
  H.onMessagesList({ status: 'ok', data: { messages: [M1(33, 41, 'נועה', 1, 'מה קורה?')] } });
  const l3 = { status: 'ok', data: { messages: [M1(34, 41, 'נועה', 2)] } };
  H.onMessagesList(l3);
  assert.strictEqual(l3.data.messages[0].newCount, 1, 'only the real message is unread');
  assert.strictEqual(l3.data.messages[0].new, true);
  assert.strictEqual(H.load().hidden['41'], 1);
  // then another real message on top: still only the mention is hidden
  const l4 = { status: 'ok', data: { messages: [M1(35, 41, 'נועה', 3, 'ענית?')] } };
  H.onMessagesList(l4);
  assert.strictEqual(l4.data.messages[0].newCount, 2);
  assert.strictEqual(H.load().hidden['41'], 1);
  // read on another device: nothing pending
  H.onMessagesList({ status: 'ok', data: { messages: [M1(35, 41, 'נועה', 0, 'ענית?')] } });
  assert.ok(!H.load().pend['41'] && !H.load().hidden['41'], 'cleared once read');
}

// --- my own mention never becomes a notification to me
{
  const fresh = (me) => H.save(Object.assign(H.load(), { me, items: {}, replies: {}, regular: {}, hidden: {}, pend: {} }));
  fresh({ id: 100, name: 'אלון' });
  // I (100) mentioned רון (200); Stips lists the chat with him. Even if the
  // name in the message happens to equal mine, the ids decide.
  const sent = { id: 51, msg: mention('אלון', 800, 900), fromuserid: 100, touserid: 200, time: '2026/12/08 12:00:00', itemProfile: prof(200, 'רון'), new: false, newCount: 0 };
  H.onMessagesList({ status: 'ok', data: { messages: [sent] } });
  assert.deepStrictEqual(Object.keys(H.load().items), [], 'my sent mention is not for me');
  // and one sent to me is, by id
  const got = { id: 52, msg: mention('שם אחר', 801, 901), fromuserid: 200, touserid: 100, time: '2026/12/08 12:01:00', itemProfile: prof(200, 'רון'), new: true, newCount: 1 };
  H.onMessagesList({ status: 'ok', data: { messages: [got] } });
  assert.deepStrictEqual(Object.keys(H.load().items), ['52']);
  assert.strictEqual(H.load().items['52'].to, 100);

  // an old item that I sent myself (stored before this fix) is never shown
  const b = H.load();
  b.items['53'] = { id: '53', fromId: 100, askId: 5, title: 'x', time: '2026/12/08 12:02:00', viewed: false };
  H.save(b);
  const nl = { status: 'ok', data: [] };
  H.onNotifications(nl, { page: 1 });
  assert.deepStrictEqual(nl.data.map((x) => x.id), ['stx-mention-52']);
  const cnt = { status: 'ok', data: { messagesCount: 0, notificationsCount: 0 } };
  H.onCount(cnt);
  assert.strictEqual(cnt.data.notificationsCount, 0, 'all seen, and my own one not counted');

  // switching accounts in the same browser: each has its own inbox
  H.rememberMe({ status: 'ok', data: { appUser: { id: 200, userProfile: { nickname: 'רון' } } } });
  assert.strictEqual(H.load().me.id, 200);
  assert.deepStrictEqual(Object.keys(H.load().items), [], 'רון does not see אלון\'s notifications');
  H.rememberMe({ status: 'ok', data: { appUser: { id: 100, userProfile: { nickname: 'אלון' } } } });
  assert.ok(H.load().items['52'], 'back to אלון: his inbox is back');
}

// --- a mention this browser sent is never "to me", even without ids or names
{
  H.save(Object.assign(H.load(), { me: { id: 300, name: '' }, items: {}, replies: {}, regular: {}, hidden: {}, pend: {} }));
  mem.stipsPlusMentionSent = JSON.stringify([{ id: 61, from: 300, to: 400, ask: 900, ans: 950 }]);
  // no fromuserid/touserid, and my name unknown: the old name guess would say "to me"
  const mine = { id: 61, msg: mention('מישהו', 900, 950), time: '2026/12/08 13:00:00', itemProfile: prof(400, 'נוי'), new: false, newCount: 0 };
  H.onMessagesList({ status: 'ok', data: { messages: [mine] } });
  assert.deepStrictEqual(Object.keys(H.load().items), [], 'my sent mention is recognized');
  // the same message seen by the other account in this browser is a real mention to them
  H.save(Object.assign(H.load(), { me: { id: 400, name: 'נוי' }, items: {} }));
  const theirs = { id: 61, msg: mention('נוי', 900, 950), fromuserid: 300, touserid: 400, time: '2026/12/08 13:00:00', itemProfile: prof(300, 'אני'), new: true, newCount: 1 };
  H.onMessagesList({ status: 'ok', data: { messages: [theirs] } });
  assert.deepStrictEqual(Object.keys(H.load().items), ['61'], 'the receiving account still gets it');
  delete mem.stipsPlusMentionSent;
}

// --- a new answer with a Stips+ GIF gets Stips's titled link to Stips+ (and nothing else does)
{
  const form = (om, rest) =>
    'name=omniobj&rest_action=' + (rest || 'PUT') + '&omniobj=' + encodeURIComponent(JSON.stringify(om).replace(/\+/g, '~MODU_PLUS_SIGN~'));
  const read = (qs) => JSON.parse(decodeURIComponent(qs.split('&omniobj=')[1]).replace(/~MODU_PLUS_SIGN~/g, '+'));
  const text = 'הנה\nגיף: חתול · נוסף על ידי סטיפס++\nhttps://commons.wikimedia.org/wiki/File:Cat_Laptop.gif';
  const ans = (data) => ({ objType: 'ans', data: Object.assign({ askid: 5, name: 'בדיקה', anonflg: false, a: text }, data) });
  const out = read(H.withCredit(form(ans())));
  assert.strictEqual(out.data.link1, 'https://github.com/MIC986/Stips-Plus');
  assert.strictEqual(out.data.link1name, 'סטיפס++', 'the + survives the way the site sends it');
  assert.strictEqual(out.data.a, text, 'the answer itself is unchanged');
  const own = form(ans({ link1: 'https://example.com', link1name: 'שלי' }));
  assert.strictEqual(H.withCredit(own), own, 'a link the writer added stays');
  const edit = form(ans({ id: 77 }), 'POST');
  assert.strictEqual(H.withCredit(edit), edit, 'editing an answer leaves its link alone');
  const plain = form(ans({ a: 'סתם תשובה עם https://commons.wikimedia.org/wiki/File:A.gif' }));
  assert.strictEqual(H.withCredit(plain), plain, 'a link pasted by hand is not ours');
  const q = form({ objType: 'ask', data: { a: text } });
  assert.strictEqual(H.withCredit(q), q, 'only answers');
  // the clean format of 1.2 (no "נוסף על ידי"): a KLIPY GIF, a sticker, a GIF with no name
  for (const t of ['שלום\nגיף: Cat\nhttps://static.klipy.com/ii/ab/2b/90/x.webp', 'סטיקר: צוחק\nhttps://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.gif', 'גיף\nhttps://media.giphy.com/media/HYhn2apjEJhOCIOibB/giphy.gif']) {
    assert.strictEqual(read(H.withCredit(form(ans({ a: t })))).data.link1, 'https://github.com/MIC986/Stips-Plus', 'Stips++ GIF block: ' + t.slice(0, 20));
  }
  const loose = form(ans({ a: 'ראו את זה https://static.klipy.com/ii/ab/2b/90/x.webp' }));
  assert.strictEqual(H.withCredit(loose), loose, 'a GIF link in a sentence is not a Stips++ block');
}

// vote numbers, kept as Stips sends them (for votes.js)
{
  const a = (id, count, score, vote) => ({ objType: 'ans', data: { id, a: 'תשובה ' + id, name: 'שם ' + id, votes_count: count, votes_score: score }, extra: { userVote: vote, item_profile: { nickname: 'כינוי ' + id } } });
  H.keepVotes({ data: [a(1, 5, 3, 1), a(2, 0, 0, 0), { objType: 'ans', data: { id: 3, a: 'x' } }] }, { method: 'ans.for_item', askid: 77, page: 1 });
  let kept = JSON.parse(ses[H.VOTES_KEY])['77'];
  assert.deepStrictEqual(kept.pages['1'].map((e) => [e.id, e.count, e.score, e.vote, e.nick]), [[1, 5, 3, 1, 'כינוי 1'], [2, 0, 0, 0, 'כינוי 2']], 'an answer without numbers is left out');
  H.keepVotes({ data: [a(4, 2, 2, 0)] }, { method: 'ans.for_item', askid: 77, page: 2 });
  kept = JSON.parse(ses[H.VOTES_KEY])['77'];
  assert.deepStrictEqual(Object.keys(kept.pages), ['1', '2'], 'the next page is added');
  H.keepVotes({ data: [a(1, 6, 4, 1)] }, { method: 'ans.for_item', askid: 77, page: 1 });
  kept = JSON.parse(ses[H.VOTES_KEY])['77'];
  assert.deepStrictEqual(Object.keys(kept.pages), ['1'], 'loading from the start again starts over');
  assert.strictEqual(kept.pages['1'][0].count, 6);
  H.keepVotes({ data: [a(9, 1, 1, 0)] }, { method: 'ask.list', askid: 78 });
  assert.ok(!JSON.parse(ses[H.VOTES_KEY])['78'], 'only answer lists');
  H.keepVotes({ data: [a(1, 6, 4, 1)] }, { method: 'ans.for_item', askid: 77, page: 1 });
  H.keepVotes({ data: [a(5, 1, 1, 0)] }, { method: 'ans.for_item', askid: 77, page: 1, fromid: 4 });
  kept = JSON.parse(ses[H.VOTES_KEY])['77'];
  assert.deepStrictEqual(Object.keys(kept.pages), ['1', 'from4'], 'new answers coming in live are added, not a new start');
  // live.js looking at page 1 again for fresh likes: numbers change, nothing is dropped
  H.keepVotes({ data: [a(1, 9, 7, 0), a(5, 3, -1, 0), a(42, 1, 1, 0)] }, { method: 'ans.for_item', askid: 77, page: 1 }, true);
  kept = JSON.parse(ses[H.VOTES_KEY])['77'];
  assert.deepStrictEqual(Object.keys(kept.pages), ['1', 'from4'], 'a live look keeps every page');
  assert.deepStrictEqual([kept.pages['1'][0].count, kept.pages['1'][0].score, kept.pages.from4[0].score], [9, 7, -1], 'and updates the numbers in place');
  assert.ok(!JSON.stringify(kept).includes('"id":42'), 'an answer not shown yet is not added by a live look');
  for (let q = 100; q < 140; q++) H.keepVotes({ data: [a(1, 1, 1, 0)] }, { method: 'ans.for_item', askid: q, page: 1 });
  const asks = Object.keys(JSON.parse(ses[H.VOTES_KEY]));
  assert.ok(asks.length === 30 && asks.includes('139') && !asks.includes('77'), 'only the last 30 questions are kept');
  H.keepVotes({ data: [a(1, 1, 1, 0)] }, { method: 'ans.for_item', askid: 5, page: 1 });
  assert.ok(JSON.parse(ses[H.VOTES_KEY])['5'], 'an older question opened now is kept');
}

// exact times of questions (for times.js), and of answers (kept with their votes)
{
  const q = (id, time) => ({ objType: 'ask', data: { id, q: 'שאלה', time } });
  H.keepTimes({ data: [q(10, '2026/12/12 21:05:48'), q(11, '2026/12/12 21:06:00'), { objType: 'ans', data: { id: 12, time: '2026/12/12 22:00:00' } }] });
  let t = JSON.parse(ses[H.TIMES_KEY]);
  assert.deepStrictEqual(t, { q10: '2026/12/12 21:05:48', q11: '2026/12/12 21:06:00' }, 'questions only');
  H.keepTimes({ data: { omniOmniObj: q(9, '2026/12/11 08:00:00') } });
  t = JSON.parse(ses[H.TIMES_KEY]);
  assert.strictEqual(t.q9, '2026/12/11 08:00:00', 'a question opened on its own');
  for (let i = 1000; i < 1810; i++) H.keepTimes({ data: [q(i, '2026/12/12 10:00:00')] });
  t = JSON.parse(ses[H.TIMES_KEY]);
  assert.ok(Object.keys(t).length === 800 && !t.q9 && t.q1809, 'only the last 800 are kept');
  H.keepTimes({ data: [q(7, '2026/01/01 10:00:00')] });
  assert.ok(JSON.parse(ses[H.TIMES_KEY]).q7, 'an old question seen now is kept');
  // the home feed: questions inside topics
  H.keepTimes({ data: { results: [{ elementType: 'topic', items: [q(19813038, '2026/12/13 17:40:59')] }] } });
  assert.strictEqual(JSON.parse(ses[H.TIMES_KEY]).q19813038, '2026/12/13 17:40:59', 'questions in the home feed');
  H.keepVotes({ data: [{ objType: 'ans', data: { id: 5, a: 'x', votes_count: 1, votes_score: 1, time: '2026/12/12 23:00:00' }, extra: {} }] }, { method: 'ans.for_item', askid: 99, page: 1 });
  assert.strictEqual(JSON.parse(ses[H.VOTES_KEY])['99'].pages['1'][0].time, '2026/12/12 23:00:00', 'answers keep their time');
}

// polls (poll.js): each answer's first short lines, and who wrote it only when it's in their name
{
  assert.strictEqual(H.pollHead('בננה\nכי היא טעימה'), 'בננה\nכי היא טעימה', 'poll head: the first lines');
  assert.strictEqual(H.pollHead('\n\nים\nהרים\n\nועוד הסבר'), 'ים\nהרים', 'poll head: up to the first empty line');
  assert.strictEqual(H.pollHead('א'.repeat(130) + '\nים'), '', 'poll head: a long first line is not a vote');
  assert.strictEqual(H.pollHead(Array.from({ length: 14 }, (_, i) => 'שורה ' + i).join('\n')).split('\n').length, 10, 'poll head: at most 10 lines');
  assert.strictEqual(H.pollHead(null), '', 'poll head: no text');
  H.keepVotes({ data: [
    { objType: 'ans', data: { id: 7, a: 'ים\nהרים\nכי ככה', votes_count: 0, votes_score: 0, anonflg: false }, extra: { item_profile: { userid: 12, anonflg: false } } },
    { objType: 'ans', data: { id: 8, a: 'ים', votes_count: 0, votes_score: 0, anonflg: true }, extra: { item_profile: { userid: 13, anonflg: true } } },
  ] }, { method: 'ans.for_item', askid: 98, page: 1 });
  const kept = JSON.parse(ses[H.VOTES_KEY])['98'].pages['1'];
  assert.deepStrictEqual([kept[0].head, kept[0].uid, kept[0].anon], ['ים\nהרים\nכי ככה', 12, false], 'an answer in someone\'s name: its lines and who');
  assert.deepStrictEqual([kept[1].uid, kept[1].anon], [0, true], 'an anonymous answer: nobody');
}

// answers seen live: their notifications count as read (when the setting is on)
{
  const L = H.liveLedger;
  let st = L(null, null, 2, [], 1000);
  assert.strictEqual(st.hidden, 0, 'live read: the first count is only noted');
  const seen = [{ ask: '5', ans: '9', t: '2026-12-19 10:00:00', at: 2000, ring: true }];
  st = L(st, 2, 2, seen, 2500);
  assert.strictEqual(st.hidden, 0, 'live read: seen, the bell has not rung yet');
  st = L(st, 2, 3, seen, 3000);
  assert.strictEqual(st.hidden, 1, 'live read: the bell rings for it: one is read');
  st = L(st, 3, 3, seen, 4000);
  assert.strictEqual(st.hidden, 1, 'live read: counted once');
  let s2 = L({}, 0, 1, [], 1000);
  s2 = L(s2, 1, 1, [{ ask: '1', at: 1500, ring: true }], 2000);
  assert.strictEqual(s2.hidden, 1, 'live read: the bell first, then seen');
  assert.strictEqual(L({}, 0, 1, [{ ask: '1', at: 1500, ring: false }], 2000).hidden, 0, 'live read: a question that does not ring for me');
  let s4 = L({}, 0, 1, [], 0);
  s4 = L(s4, 1, 1, [{ ask: '1', at: 400000, ring: true }], 400000);
  assert.strictEqual(s4.hidden, 0, 'live read: too far apart to be the same');
  assert.strictEqual(L({ hidden: 2, last: 9 }, 3, 0, [], 5000).hidden, 0, 'live read: read somewhere else');
  const list = [
    { id: 1, viewed: false, linkPageName: 'ask', linkItemId: 5, time: '2026-12-19 10:00:20' },
    { id: 2, viewed: false, linkPageName: 'ask', linkItemId: 6, time: '2026-12-19 10:00:20' },
    { id: 3, viewed: false, linkPageName: 'ask', linkItemId: 5, time: '2026-12-19 11:00:00' },
  ];
  assert.ok(H.markLiveRead(list, seen), 'live read: the list changed');
  assert.deepStrictEqual(list.map((x) => x.viewed), [true, false, false], 'live read: only the one seen shows as read');
  // the bell: only with the setting on (off by default, as in Stips)
  const saved = mem[H.INBOX_KEY];
  const b = H.load(); b.liveRead = { hidden: 1, owed: [], rises: [], last: 0 }; H.save(b);
  const offC = { status: 'ok', data: { messagesCount: 0, notificationsCount: 3 } };
  H.onCount(offC);
  const offN = offC.data.notificationsCount;
  mem.stipsPlusSettings = JSON.stringify({ liveSeenRead: true });
  const onC = { status: 'ok', data: { messagesCount: 0, notificationsCount: 3 } };
  H.onCount(onC);
  assert.strictEqual(onC.data.notificationsCount, offN - 1, 'live read on: the one seen is not counted');
  delete mem.stipsPlusSettings;
  if (saved === undefined) delete mem[H.INBOX_KEY]; else mem[H.INBOX_KEY] = saved;
}

// answers edited, deleted and written here: what is kept follows (answers.js, for polls and ratings)
{
  const row = (id, a, uid) => ({ objType: 'ans', data: { id, a, votes_count: 0, votes_score: 0, anonflg: false }, extra: { item_profile: { userid: uid, anonflg: false } } });
  const kept = () => Object.values(JSON.parse(ses[H.VOTES_KEY])['501'].pages).flat().map((e) => [e.id, e.head]);
  H.keepVotes({ data: [row(901, '8/10', 11), row(902, '6/10\nככה', 12), row(903, '4/10', 13)] }, { method: 'ans.for_item', askid: 501, page: 1 });
  H.followAnswer({ status: 'ok', data: {} }, { rest: 'PUT', omni: { objType: 'ans', data: { id: 902, askid: 501, a: '9/10\nהתחרטתי' } } });
  assert.deepStrictEqual(kept(), [[901, '8/10'], [902, '9/10\nהתחרטתי'], [903, '4/10']], 'edited');
  H.followAnswer({ status: 'ok', data: {} }, { rest: 'DELETE', omni: { objType: 'ans', data: { id: 901 } } });
  assert.deepStrictEqual(kept().map((e) => e[0]), [902, 903], 'deleted, even when only its number is known');
  H.followAnswer({ status: 'ok', data: {} }, { rest: 'DELETE', omni: { objType: 'ask', data: { id: 902 } } });
  assert.strictEqual(kept().length, 2, 'a question with the same number is not an answer');
  H.keepVotes({ data: [row(902, '9/10', 12), row(903, '4/10', 13), row(904, '5/10', 14)] }, { method: 'ans.for_item', askid: 501, page: 1 });
  H.keepVotes({ data: [row(902, '7/10', 12), row(904, '5/10', 14)] }, { method: 'ans.for_item', askid: 501, page: 1 }, true);
  assert.deepStrictEqual(kept(), [[902, '7/10'], [904, '5/10']], 'a live look: edited by someone else, and one that is gone');
}

// a question's look: taken off what Stips sends, put back when the question is saved
{
  const QF = require('../src/question-format.js');
  const look = { border: 4, pattern: { id: 3, color: 2, level: 2 }, theme: 0 };
  const ask = (id, text, o) => ({ objType: 'ask', data: Object.assign({ id, text_content: text }, o && o.data), extra: { item_profile: Object.assign({ userid: 77 }, o && o.prof) } });
  const j = { data: [ask(71, QF.put('פירוט', look)), ask(72, 'רגיל'), ask(73, QF.put('סוד', look), { data: { anonflg: true }, prof: { userid: 0, anonflg: true } })] };
  H.takeAskLooks(j);
  assert.deepStrictEqual(j.data.map((x) => x.data.text_content), ['פירוט', 'רגיל', 'סוד'], 'the page never sees the block');
  const kept = JSON.parse(ses[H.QLOOKS_KEY]);
  assert.deepStrictEqual(kept.q71, { l: look, u: 77 });
  assert.ok(!kept.q72 && !kept.q73, 'an anonymous question has no look');
  const body = (o, rest) => 'name=omniobj&rest_action=' + rest + '&omniobj=' + encodeURIComponent(JSON.stringify(o));
  const textOf = (b) => JSON.parse(decodeURIComponent(b.split('omniobj=').pop()).replace(/~MODU_PLUS_SIGN~/g, '+')).data.text_content;
  const out = textOf(H.withAskLook(body({ objType: 'ask', data: { id: 71, text_content: 'פירוט חדש 1+1' } }, 'PUT')));
  assert.deepStrictEqual([QF.parse(out).clean, QF.parse(out).look], ['פירוט חדש 1+1', look], 'an edit keeps the look');
  const plain = body({ objType: 'ask', data: { id: 72, text_content: 'א' } }, 'PUT');
  assert.strictEqual(H.withAskLook(plain), plain, 'a question without a look is left alone');
  const del = body({ objType: 'ask', data: { id: 71 } }, 'DELETE');
  assert.strictEqual(H.withAskLook(del), del);
  const long = body({ objType: 'ask', data: { id: 71, text_content: 'א'.repeat(1995) } }, 'PUT');
  assert.strictEqual(H.withAskLook(long), long, 'no room: the words come first');
  // chosen in the edit form: a new look, or none
  const was = globalThis.StipsAskForm;
  let now = { border: 9, pattern: null, theme: 2 };
  globalThis.StipsAskForm = { takeEdit: (id) => (Number(id) === 71 || Number(id) === 72 ? now : undefined) };
  const edited = (id) => QF.parse(textOf(H.withAskLook(body({ objType: 'ask', data: { id, text_content: 'א' } }, 'POST'))));
  assert.deepStrictEqual([edited(71).look, edited(72).look, edited(71).clean], [now, now, 'א'], 'the new look goes out');
  now = null;
  assert.strictEqual(edited(71).status, 'none', 'taken off');
  globalThis.StipsAskForm = was;
}

console.log('ok: page hook tests passed');
