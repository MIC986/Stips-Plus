'use strict';
// node test/pen-history.test.js
const H = require('../src/pen-history-format.js');

let n = 0;
function eq(a, b, what) {
  n++;
  const A = JSON.stringify(a);
  const B = JSON.stringify(b);
  if (A !== B) {
    console.error('FAIL ' + (what || '') + '\n  got  ' + A + '\n  want ' + B);
    process.exit(1);
  }
}

const post = (id, msg, owner, userid, more) => ({
  objType: 'penfriendsitem',
  data: Object.assign({ id, msg, time: '2026/12/15 17:00:0' + (id % 10), addtime: '2026/12/15 17:00:0' + (id % 10), jumpcount: 0, active: true }, more || {}),
  extra: { hebrew_time: '1 דקות', item_profile: { nickname: 'x', userid } },
  meta: { active: true, permissions: { itemOwner: owner } },
});

// which ones are mine
eq(H.mine(post(1, 'a', true, 5), 0), true, 'Stips says it is mine');
eq(H.mine(post(1, 'a', false, 7), 7), true, 'my user id');
eq(H.mine(post(1, 'a', false, 8), 7), false, 'someone else');
eq(H.mine({ objType: 'ask', data: { id: 1 } }, 7), false, 'not a post');

// kept as they pass by
const st = H.empty();
eq(H.merge(st, [post(11, 'שלום', true, 7), post(12, 'לא שלי', false, 8)], 7, 1000), 1);
eq(Object.keys(st.items), ['11']);
eq(st.items[11].msg, 'שלום');
eq(st.items[11].first, 1000);
eq(H.merge(st, [post(11, 'שלום', true, 7, { jumpcount: 2, addtime: '2026/12/15 18:00:00' })], 7, 2000), 1, 'bumped');
eq(st.items[11].jumps, 2);
eq(st.items[11].first, 1000, 'first seen stays');
eq(st.items[11].addtime, '2026/12/15 18:00:00');

// one I just posted
eq(H.posted(st, 13, 'חדש', '2026/12/15 18:30:00', 3000), true);
eq(H.list(st).map((x) => x.id), [13, 11], 'newest first');
eq(H.status(st.items[13]), 'board');

// off the board / deleted
H.boardSeen(st, [13], '2026/12/15 18:10:00');
eq(H.status(st.items[11]), 'off', 'older than the board and not on it');
eq(H.status(st.items[13]), 'board');
H.boardSeen(st, [], '2026/12/15 18:00:00');
eq(H.status(st.items[13]), 'board', 'newer than the oldest on the board: not marked');
st.items[13].active = false;
eq(H.status(st.items[13]), 'deleted');
eq(H.merge(st, [post(11, 'שלום', true, 7, { jumpcount: 2, addtime: '2026/12/15 18:00:00' })], 7, 4000) >= 0 && st.items[11].gone, false, 'seen again: back on the board');

// one post per person: a new post takes the old one off the board
{
  const s = H.empty();
  H.merge(s, [post(20, 'ראשון', true, 7)], 7, 1000);
  eq(H.status(s.items[20]), 'board', 'my only post is on the board');
  H.posted(s, 21, 'שני', '2026/12/15 19:00:00', 2000);
  eq([H.status(s.items[20]), !!s.items[20].replaced, H.status(s.items[21])], ['off', true, 'board'], 'posting a new one: the old one was replaced');
  const r = H.list(s);
  eq(r.map((i) => H.status(i)), ['board', 'off'], 'newest first, only it on the board');
  // seen on the board after the new one came: trust what was seen
  H.merge(s, [post(20, 'ראשון', true, 7)], 7, 3000);
  eq(H.status(s.items[20]), 'board', 'an old post still seen on the board after the new one stays on it');
  // a deleted post stays deleted, not replaced
  const d = H.empty();
  H.merge(d, [post(30, 'א', true, 7, { active: false }), post(31, 'ב', true, 7)], 7, 1000);
  eq([H.status(d.items[30]), H.status(d.items[31])], ['deleted', 'board'], 'deleted stays deleted');
  // what was kept before this rule is fixed when listed
  const old = { items: { 40: { id: 40, msg: 'a', last: 1000, first: 1000 }, 41: { id: 41, msg: 'b', last: 2000, first: 2000 } } };
  eq(H.list(old).map((i) => H.status(i)), ['board', 'off'], 'kept posts from before: only the newest on the board');
}

// bad data
eq(H.list(null), []);
eq(H.normalize({ x: 1 }), { items: {} });
eq(H.keyOf('7'), 'stipsPlusPenHistory:7');

console.log('pen-history: ' + n + ' checks passed');
