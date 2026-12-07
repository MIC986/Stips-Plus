// node test/page-hook.test.js — the notification/message handling, without a browser.
const assert = require('assert');

const mem = {};
globalThis.localStorage = {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => (mem[k] = String(v)),
  removeItem: (k) => delete mem[k],
};
globalThis.StipsMentionFormat = require('../src/mention-format.js');
const F = globalThis.StipsMentionFormat;
globalThis.StipsMarkers = require('../src/markers.js');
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

console.log('ok: page hook tests passed');
