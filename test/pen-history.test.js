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

// bad data
eq(H.list(null), []);
eq(H.normalize({ x: 1 }), { items: {} });
eq(H.keyOf('7'), 'stipsPlusPenHistory:7');

console.log('pen-history: ' + n + ' checks passed');
