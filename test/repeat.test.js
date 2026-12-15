// node test/repeat.test.js
'use strict';
const R = require('../src/repeat.js');

let n = 0;
let bad = 0;
function eq(got, want, what) {
  n++;
  if (got !== want) {
    bad++;
    console.log('FAIL', what, '\n  got  ', JSON.stringify(got), '\n  want ', JSON.stringify(want));
  }
}

// sending
eq(R.encode('message1234aaaaa'), 'message1234(a*5)', "the user's example");
eq(R.encode('כןןןן'), 'כ(ן*4)', 'Hebrew');
eq(R.encode('נוווו מה'), 'נ(ו*4) מה', 'in the middle');
eq(R.encode('אאא'), '(א*3)', 'three');
eq(R.encode('אא בב'), 'אא בב', 'two stays two');
eq(R.encode('ככככככככ'), '(כ*5)', 'more than 5: 5');
eq(R.encode('!!!! ... 1111'), '!!!! ... 1111', 'not letters: as they are');
eq(R.encode('ראו www.youtube.com/watch?v=aaaa'), 'ראו www.youtube.com/watch?v=aaaa', 'links stay');
eq(R.encode('https://x.co/AAAbbb יייי'), 'https://x.co/AAAbbb (י*4)', 'a link, then text');
eq(R.encode('שינה :zzz: זזזז'), 'שינה :zzz: (ז*4)', 'emoji codes stay');
eq(R.encode('Aaa'), 'Aaa', 'a capital is another letter');
eq(R.encode(''), '', 'empty');

// showing
eq(R.decode('message1234(a*5)'), 'message1234aaaaa', 'back');
eq(R.decode('כ(ן*4)'), 'כןןןן', 'Hebrew back');
eq(R.decode('(a*6) (a*2) (ab*3) (1*3)'), '(a*6) (a*2) (ab*3) (1*3)', 'only 3-5 of one letter');
for (const s of ['נוווו מה', 'כןןןן!!', 'hellooooo world', 'אא בבב גגגג דדדדד']) eq(R.decode(R.encode(s)), s, 'round trip: ' + s);

// writing
eq(R.tooMany('אאאאא', 'א'), true, 'a 6th: no');
eq(R.tooMany('אאאא', 'א'), false, 'a 5th: yes');
eq(R.tooMany('בבבבב', 'א'), false, 'another letter');
eq(R.tooMany('!!!!!', '!'), false, 'not a letter');
eq(R.cap('אאאאאאאא ok'), 'אאאאא ok', 'pasted: cut to 5');
eq(R.forCheck('כןןןן'), 'כןן', "Stips's check sees 2");
eq(R.forCheck('כןןןןןן'), 'כןןןןןן', '6 and up: Stips still says no');
eq(R.hasRun('אאב'), false, 'no run');

// requests
const om = (o) => 'name=omniobj&rest_action=PUT&omniobj=' + encodeURIComponent(JSON.stringify(o));
const back = (qs, key) => JSON.parse(decodeURIComponent(new URLSearchParams(qs).get(key) === null ? '' : encodeURIComponent(new URLSearchParams(qs).get(key))));
let q = R.encodeForm(om({ objType: 'ans', data: { askid: 1, a: 'כןןןן' } }));
eq(back(q, 'omniobj').data.a, 'כ(ן*4)', 'an answer');
q = R.encodeForm(om({ objType: 'ask', data: { q: 'מהההה', text_content: 'נווו' } }));
eq(back(q, 'omniobj').data.text_content + '|' + back(q, 'omniobj').data.q, 'נ(ו*3)|מ(ה*4)', 'a question and its details');
q = R.encodeForm(om({ objType: 'penfriendsitem', data: { msg: 'הייייי' } }));
eq(back(q, 'omniobj').data.msg, 'ה(י*5)', 'a pen-friends post');
q = R.encodeForm('name=messages.send&api_params=' + encodeURIComponent(JSON.stringify({ touserid: 5, msg: 'תודהההה' })));
eq(back(q, 'api_params').msg, 'תוד(ה*4)', 'a private message');
const prof = om({ objType: 'user_profile_page', data: { text_status: 'אאאא' } });
eq(R.encodeForm(prof), prof, 'other things: as they are');
const plain = om({ objType: 'ans', data: { a: 'רגיל' } });
eq(R.encodeForm(plain), plain, 'nothing to change: the same string');

console.log(bad ? bad + ' FAILED of ' + n : 'repeat: ' + n + ' checks passed');
process.exit(bad ? 1 : 0);
