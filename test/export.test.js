// node test/export.test.js — the question export: what goes in, and every format.
'use strict';
const assert = require('assert');
const X = require('../src/export-format.js');
const G = require('../src/gif-format.js');

let n = 0;
function ok(v, msg) {
  assert.ok(v, msg);
  n++;
}
function eq(a, b, msg) {
  assert.deepStrictEqual(a, b, msg);
  n++;
}

// A made-up question, in the shape Stips's API gives it.
const ans = (id, a, extra, data) => ({
  objType: 'ans',
  data: Object.assign(
    { id, a, name: 'שם', link: '', link1: '', link1name: '', time: '2026/07/01 12:0' + (id % 10) + ':00', askid: 500, anonflg: false, super_anonflg: false, archive: false, votes_count: 0, votes_score: 0 },
    data || {}
  ),
  extra: Object.assign({ userVote: 1, flowered: false, hebrew_time: 'שעה', item_profile: { nickname: 'נועה ', userid: 11, online: true, photostamp: '1' } }, extra || {}),
  meta: { active: true, permissions: { edit: true } },
});
const raw = {
  exportedAt: Date.UTC(2026, 6, 1, 10, 30, 0),
  question: {
    objType: 'ask',
    data: {
      id: 500, q: 'מה עדיף, חתול או כלב?', text_content: 'תעזרו לי להחליט\nיש לי מקום קטן', name: 'סתם שם', tagslist: ['חיות', 'בית'],
      time: '2026/07/01 11:58:00', anonflg: true, super_anonflg: false, q_link: '', answer_count: 6, pin_count: 4, user_pinned: 1,
    },
    extra: {
      url: 'ask/500/x', hebrew_time: 'שעה',
      item_profile: { nickname: 'לא אמור להופיע', userid: 99 },
      content_image: { url_medium: 'https://images.unsplash.com/photo-1?w=680', creator_name: 'צלם' },
    },
  },
  answers: [
    ans(1, 'חתול! הם עצמאיים', null, { votes_count: 5, votes_score: 3 }),
    ans(2, '^ מסכים, וגם שקטים\n' + G.buildSticker('1f602', 'פרצוף עם דמעות שמחה'), { item_profile: { nickname: 'איתי', userid: 12 } }, { votes_count: 2, votes_score: 2 }),
    ans(3, 'כלב, תמיד', { flowered: true, item_profile: { nickname: 'מאיה', userid: 13 } }, { votes_count: 4, votes_score: 4, link1: 'https://example.com/dogs', link1name: 'מאמר' }),
    ans(4, '^^^ לא נכון', { parentItemCreatorResponse: true, item_profile: { nickname: 'לא אמור להופיע', userid: 99 } }, { anonflg: true, name: 'אנונימי' }),
    ans(5, 'נמחקה', null, { archive: true }),
    ans(6, 'תמונה: https://i.ibb.co/abc/x.jpg ו-' + G.buildGif({ file: 'Cat_fall.gif', title: 'Cat fall', creator: 'Someone', license: 'CC BY-SA 3.0' }) + '\nבתגובה ל^', { item_profile: { nickname: 'רון', userid: 14 } }),
  ],
};
const classify = (u) => (/ibb\.co/.test(u) ? { kind: 'image' } : null);
const m = X.build(raw, { classify });

// --- the model ---
eq(m.question.title, 'מה עדיף, חתול או כלב?');
eq(m.question.author, { name: 'סתם שם', anonymous: true }, 'an anonymous asker: the name the site shows, no profile');
eq(m.question.url, 'https://stips.co.il/ask/500/x');
eq(m.question.followers, 4);
eq(m.question.timeIso, '2026-07-01T11:58:00+03:00', 'Israel summer time');
eq(m.question.photo.credit, 'צלם · Unsplash');
eq(m.answers.length, 5, 'the archived answer is left out');
eq(m.answers.map((a) => a.n), [1, 2, 3, 4, 5]);
eq(m.answers[0].author, { name: 'נועה', anonymous: false, id: '11', url: 'https://stips.co.il/profile/11' });
eq([m.answers[0].likes, m.answers[0].dislikes, m.answers[0].score], [4, 1, 3]);
eq(m.answers[1].parent, 1);
// exact numbers: 5 votes at +3 = 4 likes and 1 dislike
eq([m.answers[0].votes, m.answers[0].percent], [5, 80]);
eq([m.answers[1].likes, m.answers[1].dislikes, m.answers[1].votes, m.answers[1].score, m.answers[1].percent], [2, 0, 2, 2, 100]);
const odd = X.build(Object.assign({}, raw, { answers: [ans(9, 'x', null, { votes_count: 4, votes_score: 3 })] }), {});
eq([odd.answers[0].likes, odd.answers[0].votes, odd.answers[0].percent], [null, null, null], "numbers that don't add up are left out, never guessed");
const none = X.build(Object.assign({}, raw, { answers: [ans(9, 'x')] }), {});
eq([none.answers[0].votes, none.answers[0].percent], [0, null], 'no votes: no share');
eq(m.answers[1].body.startsWith('מסכים'), true, 'the "^" is taken out of a reply');
eq(m.answers[3].author, { name: 'אנונימי', anonymous: true }, 'an anonymous answer has no profile, even when the API has one');
eq(m.answers[3].byAsker, true);
eq(m.answers[3].parent, 1, '^^^ on the 4th answer is the 1st');
eq(m.answers[2].flower, true);
eq(m.answers[2].media, [{ type: 'link', url: 'https://example.com/dogs', title: 'מאמר' }]);
eq(m.answers[1].media[0].type, 'sticker');
eq(m.answers[4].media.map((x) => x.type), ['gif', 'image']);
eq(m.answers[4].parent, 4, 'a "^" at the end: the answer right above');
eq(m.answers[0].replies, [2, 4]);
eq(m.stats.answers, 5);
eq(m.stats.replies, 3);
eq(m.stats.people, 4);
eq(m.stats.anonymousAnswers, 1);
eq(m.stats.flowers, 1);
eq(m.stats.top, { n: 3, author: 'מאיה', score: 4 });
eq(m.stats.firstAfter, '3 דקות');

const all = X.defaults();
const strings = {};
for (const id of Object.keys(X.formats)) {
  strings[id] = X.formats[id].render(m, all);
  ok(typeof strings[id] === 'string' && strings[id].length > 100, id + ' renders');
}
const everything = Object.values(strings).join('\n');
ok(!everything.includes('לא אמור להופיע'), 'hidden names of anonymous people never show up');
ok(!/profile\/99/.test(everything), 'nor their profiles');
ok(!everything.includes('נמחקה'), 'nor deleted answers');
ok(!/userVote|online|photostamp|permissions/.test(everything), 'nor private details');

// --- text ---
ok(strings.text.includes('❓ מה עדיף, חתול או כלב?'));
ok(strings.text.includes('↳ #2'), 'replies are nested');
ok(strings.text.includes('🌸 פרח'));
ok(strings.text.includes('השואל/ת'));
ok(strings.txt.indexOf('❓') === -1 && strings.txt.indexOf('👍') === -1, 'TXT has no symbols');
ok(strings.text.includes('מקור: https://stips.co.il/ask/500/x'));
eq(strings.text.split('i.ibb.co/abc/x.jpg').length - 1, 1, 'a link written in the text is not listed again');
eq(strings.html.split('href="https://i.ibb.co/abc/x.jpg"').length - 1, 1, 'nor in the page');
ok(strings.text.includes('• קישור (מאמר): https://example.com/dogs'), 'a link only in the link fields is listed');

// --- JSON ---
const j = JSON.parse(strings.json);
eq(j.question.author, { name: 'סתם שם', anonymous: true });
eq(j.answers.length, 5);
eq(j.answers.find((a) => a.n === 4).reply_to, 1);
eq(j.answers.find((a) => a.n === 1).likes, 4);
eq(j.stats.flowers, 1);
{
  const a1 = j.answers.find((a) => a.n === 1);
  eq([a1.likes, a1.dislikes, a1.votes, a1.score, a1.positive_percent], [4, 1, 5, 3, 80], 'JSON: every vote number');
  eq([j.stats.likes, j.stats.dislikes, j.stats.votes], [m.stats.likes, m.stats.dislikes, m.stats.likes + m.stats.dislikes]);
}
ok(strings.text.includes('👍 4  👎 1 (5 קולות, +3, 80% חיוביים)'), 'text: every vote number');
ok(strings.txt.includes('לייקים: 4, דיסלייקים: 1, סך הכול קולות: 5, ניקוד: +3, 80% חיוביים'), 'plain text: every vote number');
ok(/<answer [^>]*likes="4" dislikes="1" votes="5" score="3" positive_percent="80"/.test(strings.ai), 'for AI: every vote number');
ok(strings.html.includes('👍 4 &nbsp;👎 1 &nbsp;·&nbsp; 80%') && strings.html.includes('title="5 קולות, ניקוד +3"'), 'page: every vote number');
eq(j.question.id, undefined, 'no ids unless asked');
const j2 = JSON.parse(X.formats.json.render(m, Object.assign({}, all, { ids: true, authors: false, votes: false })));
eq(j2.question.id, 500);
eq(j2.answers[0].author, undefined);
eq(j2.answers[0].likes, undefined);

// --- CSV ---
const rows = strings.csv.replace(/^﻿/, '').trim().split('\r\n');
ok(strings.csv.startsWith('﻿'), 'BOM, so Excel reads Hebrew');
ok(rows[0].startsWith('סוג,מספר'));
ok(rows[0].includes('לייקים,דיסלייקים,סך הכול קולות,ניקוד,אחוז חיוביים'), 'CSV: every vote number has a column');
ok(rows.some((r) => r.includes(',4,1,5,3,80%,')), 'CSV: the numbers of answer 1');
eq(rows.length >= 7, true);
ok(X.formats.csv.render(m, all).includes('"מסכים, וגם שקטים'), 'cells with commas are quoted');

// --- HTML ---
ok(strings.html.startsWith('<!doctype html>'));
ok(strings.html.includes('dir="rtl"'));
ok(strings.html.includes('class="sticker"'), 'stickers become pictures');
ok(!strings.image.includes('<img'), 'the image export has no outside pictures');
const evil = X.build({ question: { data: { id: 1, q: '<script>alert(1)</script>', text_content: '' }, extra: {} }, answers: [ans(1, '<img src=x onerror=alert(1)> javascript:alert(1)')] });
const evilHtml = X.formats.html.render(evil, all);
ok(!/<script>alert|<img src=x/.test(evilHtml), 'text is escaped');

// --- Markdown ---
ok(strings.markdown.startsWith('# מה עדיף'));
ok(strings.markdown.includes('> **#2**'), 'replies are quoted under their answer');

// --- AI ---
ok(strings.ai.includes('<stips_discussion>'));
ok(strings.ai.includes('reply_to="1"'));
ok(strings.ai.includes('by_asker="yes"'));

// --- order ---
const top = X.formats.text.render(m, Object.assign({}, all, { order: 'top', threads: false }));
ok(top.indexOf('#3') < top.indexOf('#1'), 'most liked first');

// --- no answers, no votes known ---
const bare = X.build({ question: { data: { id: 2, q: 'שאלה', time: 'לא זמן' }, extra: {} }, answers: [] });
eq(bare.question.timeIso, '', 'a time Stips did not give is left empty');
ok(X.formats.text.render(bare, all).includes('אין עדיין תשובות'));
eq(bare.stats.likes, null);

eq(X.fileName(m, 'md'), 'סטיפס - מה עדיף, חתול או כלב (500).md');
eq(X.parseTime('2026/01/15 08:00:00').iso, '2026-01-15T08:00:00+02:00', 'Israel winter time');

console.log('export: ' + n + ' checks passed');
