// node test/vote-format.test.js — exact likes and dislikes from Stips's numbers.
'use strict';
const assert = require('assert');
const V = require('../src/vote-format.js');

let n = 0;
const eq = (a, b, msg) => {
  assert.deepStrictEqual(a, b, msg);
  n++;
};

// Stips gives the number of votes and likes minus dislikes
eq(V.split(5, 3), { up: 4, down: 1 });
eq(V.split('18', '14'), { up: 16, down: 2 }, 'numbers as text');
eq(V.split(0, 0), { up: 0, down: 0 });
eq(V.split(9, -5), { up: 2, down: 7 });
eq(V.split(4, 3), null, "numbers that don't add up are never guessed at");
eq(V.split(2, 5), null, 'more score than votes');
eq(V.split(-1, 1), null);
eq(V.split(null, 1), null);
eq(V.split('', ''), null);
eq(V.split(1.5, 0.5), null);

// the share of likes, rounded to a whole percent
eq(V.percent(16, 2), 89);
eq(V.percent(2, 7), 22);
eq(V.percent(1, 1), 50);
eq(V.percent(1, 2), 33);
eq(V.percent(2, 1), 67);
eq(V.percent(1, 7), 13, '12.5 rounds up');
eq(V.percent(0, 0), null, 'no votes, no share');
eq(V.numbers(16, 2), { up: 16, down: 2, total: 18, net: 14, percent: 89 });

// shown from +4 / -4
const show = (up, down) => V.showPercent(V.numbers(up, down));
eq([show(4, 0), show(5, 1), show(3, 0), show(10, 7), show(0, 4), show(2, 5), show(0, 0)], [true, true, false, false, true, false, false]);
eq(V.showPercent(null), false);

// your own vote: Stips sent the numbers with your vote in them; the page then changes only the net number
const e = { count: 5, score: 1, vote: 0 };
eq(V.live(e, 0), V.numbers(3, 2));
eq(V.live(e, 1), V.numbers(4, 2), 'a like');
eq(V.live(e, -1), V.numbers(3, 3), 'a dislike');
const mine = { count: 120, score: 96, vote: 1 };
eq(V.live(mine, 1), V.numbers(108, 12));
eq(V.live(mine, 0), V.numbers(107, 12), 'taking back your like');
eq(V.live(mine, -1), V.numbers(107, 13), 'changing it to a dislike');
eq(V.live({ count: 3, score: 1, vote: -1 }, 1), V.numbers(3, 0));
eq(V.live({ count: 0, score: 0, vote: 1 }, 0), null, "a vote that can't be in the numbers");
eq(V.live({ count: 4, score: 3, vote: 0 }, 0), null);
eq(V.live(null, 0), null);

// which of Stips's answers is the one on the page
const list = [
  { name: 'שירה', nick: 'שירה', text: 'הכי טוב להתחיל עם פייתון, יש המון חומר', count: 18, score: 14, vote: 0 },
  { name: 'יואב', nick: 'יואב', text: 'אני התחלתי עם <b>JavaScript</b>', count: 5, score: 1, vote: 0 },
  { name: 'נועה', nick: 'נועה', text: 'אני התחלתי עם JavaScript', count: 3, score: 1, vote: 0 },
];
const seen = (score, name, text, vote) => ({ score, vote: vote || 0, name, text });
eq(V.pick(list, 0, seen(14, 'שירה', 'הכי טוב להתחיל עם פייתון, יש המון חומר חינמי.')), list[0]);
eq(V.pick(list, 1, seen(2, 'יואב', 'אני התחלתי עם JavaScript ולא מתחרט.', 1)), list[1], 'after a like on the page');
eq(V.pick(list, 0, seen(13, 'שירה', 'הכי טוב להתחיל עם פייתון')), null, "the number on the page doesn't fit");
eq(V.pick(list, 5, seen(14, 'שירה', 'הכי טוב להתחיל עם פייתון, יש')), list[0], 'found elsewhere in the list');
eq(V.pick(list, 5, seen(1, 'דן', 'אני התחלתי עם JavaScript')), null, 'two could fit and the name is no one’s: nothing');
eq(V.pick(list, 2, seen(1, 'נועה', 'משהו אחר לגמרי')), list[2], 'same place and same name');
eq(V.pick(list, 2, seen(1, 'דן', 'משהו אחר לגמרי')), null, 'same place but nothing else fits');
eq(V.pick([], 0, seen(1, 'a', 'b')), null);

console.log('vote-format: ' + n + ' checks passed');
