// A stand-in for stips.co.il: one question page with Stips's structure, Stips's
// API answers, and the add-on's scripts loaded the way the manifest loads them.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));

// Israel's time, n minutes before the server started, as Stips writes it
const BASE = Date.now();
function ago(min) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const p = {};
  for (const x of f.formatToParts(new Date(BASE - min * 60e3))) p[x.type] = x.value;
  return p.year + '/' + p.month + '/' + p.day + ' ' + p.hour + ':' + p.minute + ':' + p.second;
}

const GIPHY = 'https://media.giphy.com/media/HYhn2apjEJhOCIOibB/giphy.gif';
const prof = (id, name) => ({ nickname: name, anonflg: false, active: true, userid: id, photostamp: '', online: false });
const ans = (id, a, who, min, votes, link) => ({
  objType: 'ans',
  data: { id, a, name: who ? who.nickname : 'אנונימי', time: ago(min), askid: 900, anonflg: !who, archive: false, super_anonflg: false, votes_count: votes[0], votes_score: votes[1], revision_flg: false, link: '', link1: link ? link[0] : '', link1name: link ? link[1] : '' },
  extra: { userVote: 0, flowered: false, hebrew_time: min < 60 ? min + ' דקות' : Math.round(min / 60) + ' שעות', item_profile: who || { nickname: 'אנונימי', anonflg: true } },
});
const state = { count: 3, max: 10 };
function data() {
  return {
    question: {
      objType: 'ask',
      data: { id: 900, q: 'איך כדאי להתחיל ללמוד תכנות?', text_content: 'אני בכיתה ט׳ ורוצה להתחיל.', name: 'שואל', time: ago(26 * 60), anonflg: true, answer_count: 5, pin_count: 3 },
      extra: { hebrew_time: 'יום', item_profile: { nickname: 'אנונימי', anonflg: true } },
    },
    answers: [
      ans(1, 'הכי טוב זה פשוט להתחיל עם פייתון. יש המון חומר חינמי.', prof(31, 'טל'), 300, [9, 7], ['https://www.python.org/', 'האתר של פייתון']),
      ans(2, '^ מסכים לגמרי', prof(32, 'נוי'), 200, [3, 3]),
      ans(3, 'ככה אני נראה כשאני מתכנת:\nגיף: חתול רוקד · נוסף על ידי סטיפס++\n' + GIPHY, prof(33, 'עומר'), 90, [4, 2], ['https://github.com/MIC986/Stips-Plus', 'סטיפס++']),
      ans(4, 'גיף ישן:\nגיף: Cat fall · נוסף על ידי סטיפס++\nhttps://commons.wikimedia.org/wiki/File:Cat_fall_150x300_6fps.gif', prof(34, 'דניאל'), 30, [2, 2]),
      ans(5, 'תעשו פרויקט קטן משלכם, ככה לומדים הכי מהר. בהצלח(ה*4)', null, 4, [1, 1]),
      ans(6, 'ככה נראה המסך שלי: https://ibb.co/Zx8Kd2m', prof(35, 'יעל'), 2, [0, 0]),
      ans(7, 'שיר טוב ללמידה: youtu.be/dQw4w9WgXcQ\nוגם https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC', prof(36, 'רון'), 1, [0, 0]),
    ],
    more: [
      { objType: 'ask', data: { id: 901, q: 'מה זה סניפס?', time: ago(3), answer_count: 2 }, extra: {} },
      { objType: 'ask', data: { id: 902, q: 'משפטים יפים לשים בביו', time: ago(60 * 24 * 3), answer_count: 7 }, extra: {} },
      { objType: 'ask', data: { id: 903, q: 'מה דעתכם על השיר?', time: ago(60 * 24 * 40), answer_count: 1 }, extra: {} },
    ],
  };
}

// questions with a poll (poll.js): 910 one choice, 911 several
const PF_POLL = require('../../src/poll-format.js');
const RATE1 = { subject: 'הציור שלי', max: 10 };
const pollQ = (id, poll, extra) => ({
  objType: 'ask',
  data: { id, q: poll.subject ? 'מה דעתכם על הציור?' : 'סקר: ' + poll.question, text_content: (poll.subject ? require('../../src/rating-format.js') : PF_POLL).build(poll) + (extra || ''), name: 'שואל', time: ago(60), anonflg: true, answer_count: 0, pin_count: 0 },
  extra: { hebrew_time: 'שעה', item_profile: { nickname: 'אנונימי', anonflg: true } },
});
const pollAns = (id, a, who, askid) => {
  const x = ans(id, a, who, 50 - id, [0, 0]);
  x.data.askid = askid;
  return x;
};
const POLL1 = { question: 'איזו שפה הכי כדאי ללמוד ראשונה?', options: ['פייתון', 'ג׳אווהסקריפט', 'C++'], multi: false };
const POLL2 = { question: 'באילו רשתות אתם משתמשים?', options: ['אינסטגרם', 'טיקטוק', 'יוטיוב', 'סנאפצ׳אט'], multi: true };
const POLLS = {
  910: {
    question: pollQ(910, POLL1, '\n\nתודה לכל מי שעונה!'),
    answers: [
      pollAns(11, 'פייתון\nהכי קל להתחיל איתה', prof(41, 'אור'), 910),
      pollAns(12, 'פייתון', prof(42, 'גל'), 910),
      pollAns(13, 'ג׳אווהסקריפט\nכי אפשר לבנות אתרים', prof(43, 'שי'), 910),
      pollAns(14, 'C++', prof(41, 'אור'), 910), // the same person again: counted once
      pollAns(15, 'פייתון!', null, 910), // anonymous: counted
      pollAns(16, 'לא יודע, תלוי מה רוצים לעשות', prof(44, 'עדי'), 910), // not a vote
    ],
  },
  // questions with a rating (rating.js): 912 all its answers come, 913 the second page never does
  912: {
    question: pollQ(912, RATE1, '\n\nתודה לכל מי שמדרג!'),
    answers: [
      pollAns(31, '8/10\nממש אהבתי את הצבעים', prof(61, 'אור'), 912),
      pollAns(32, '10', prof(62, 'גל'), 912),
      pollAns(33, '6 מתוך 10', null, 912),
      pollAns(34, '2/10', prof(61, 'אור'), 912), // the same person again: counted once
      pollAns(35, 'יפה מאוד 9/10', prof(63, 'שי'), 912), // not a score
    ],
  },
  913: { question: ((q) => ((q.data.answer_count = 12), q))(pollQ(913, RATE1)), answers: [pollAns(41, '4/10', prof(71, 'נועה'), 913)], broken: true },
  911: {
    question: pollQ(911, POLL2),
    answers: [
      pollAns(21, 'אינסטגרם\nיוטיוב\nבעיקר בערב', prof(51, 'נועה'), 911),
      pollAns(22, 'טיקטוק, יוטיוב', prof(52, 'איתי'), 911),
      pollAns(23, 'יוטיוב', null, 911),
    ],
  },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Other sites, as the app / userscript would read them (tests only see these)
const PAGES = {
  'https://ibb.co/Zx8Kd2m': '<html><head><meta property="og:image" content="https://i.ibb.co/Zx8Kd2m/screen.png"><meta property="og:image:width" content="640"><meta property="og:image:height" content="360"></head></html>',
  'https://tenor.com/view/rickroll-roll-rick-never-gonna-give-you-up-gif-22954713': '<html><head><meta property="og:title" content="Rickroll Roll GIF - Rickroll Roll Rick - Discover &amp; Share GIFs"><meta property="og:image" content="https://media1.tenor.com/m/x8v1oNUOmg4AAAAC/rickroll-roll.gif"></head></html>',
};

// How the add-on is put in the page:
//   ext         the files, as the browser add-on loads them (default)
//   bundle      the app's single script (tools/web-bundle.js), with a stand-in for the app
//   userscript  the userscript, with a stand-in for GM.xmlHttpRequest
const MODE = process.env.STX_MODE || 'ext';
const proxyFetch = `(url) => fetch('/__proxy?url=' + encodeURIComponent(url)).then((r) => r.text().then((body) => ({ status: r.status, body })))`;

function page() {
  const html = fs.readFileSync(path.join(__dirname, 'page.html'), 'utf8');
  if (MODE === 'bundle') {
    const host = '<script>window.StipsPlusHost = { kind: "test", fetchText: ' + proxyFetch + ' };</script>';
    return html.replace('<!--HEAD-->', host + '<script src="/__bundle.js"></script>').replace('<!--IDLE-->', '');
  }
  if (MODE === 'userscript') {
    const gm = '<script>window.GM = { xmlHttpRequest: (o) => (' + proxyFetch + ')(o.url).then((r) => o.onload({ status: r.status, responseText: r.body })) };</script>';
    return html.replace('<!--HEAD-->', gm + '<script src="/__userscript.js"></script>').replace('<!--IDLE-->', '');
  }
  const [early, idle, theme] = manifest.content_scripts;
  const tag = (s) => '<script src="/' + s + '"></script>';
  const seen = new Set();
  const once = (list) => list.filter((s) => !seen.has(s) && seen.add(s));
  const head = once(early.js).map(tag).join('\n') + '\n' + once(theme.js).map(tag).join('\n');
  const tail = idle.css.map((c) => '<link rel="stylesheet" href="/' + c + '">').join('\n') + '\n' + once(idle.js).map(tag).join('\n');
  return html.replace('<!--HEAD-->', head).replace('<!--IDLE-->', tail);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };

function start(port) {
  const hits = [];
  const sent = []; // answers "posted" (omniobj PUT), as the server got them
  const klipyAsked = [];
  const server = http.createServer((req, res) => {
    if (req.method === 'POST' && !req.__body) {
      let raw = '';
      req.on('data', (c) => (raw += c));
      req.on('end', () => {
        req.__body = raw || ' ';
        server.emit('request', req, res);
      });
      return;
    }
    const u = new URL(req.url, 'http://x');
    if (req.__body) for (const [k, v] of new URLSearchParams(req.__body)) u.searchParams.set(k, v);
    if (u.pathname === '/__sent') return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(sent));
    if (u.pathname === '/__state') {
      for (const [k, v] of u.searchParams) state[k] = Number(v);
      return res.end('ok');
    }
    // KLIPY's GIF search, from a saved real answer (klipy.js asks here while testing)
    const kl = u.pathname.match(/^\/klipy\/[^/]+\/gifs\/(search|trending)$/);
    if (kl) {
      const fx = JSON.parse(fs.readFileSync(path.join(__dirname, 'klipy-fixture.json'), 'utf8'));
      const page = Number(u.searchParams.get('page') || 1);
      const q = u.searchParams.get('q') || '';
      klipyAsked.push({ kind: kl[1], q, page, customer: u.searchParams.get('customer_id') || '' });
      let items = fx.data.data;
      if (q === 'אין כלום') items = [];
      // page 2: the same GIFs in reverse (as new ones), and that's all
      if (page === 2) items = items.slice().reverse().map((x) => Object.assign({}, x, { id: x.id + 1, slug: x.slug + '-2' }));
      if (page > 2) items = [];
      fx.data = Object.assign({}, fx.data, { data: items, current_page: page, has_next: page < 2 && items.length > 0 });
      return res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }).end(JSON.stringify(fx));
    }
    const ks = u.pathname.match(/^\/klipy\/[^/]+\/gifs\/share\/([A-Za-z0-9_-]+)$/);
    if (ks) {
      klipyAsked.push({ kind: 'share', slug: ks[1], method: req.method, body: req.__body || '' });
      return res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }).end('{"result":true}');
    }
    if (u.pathname === '/__klipy') return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(klipyAsked));
    if (u.pathname === '/api') {
      const name = u.searchParams.get('name');
      hits.push(name);
      const D = data();
      let body = { status: 'ok', data: [] };
      const p = JSON.parse(u.searchParams.get('api_params') || '{}');
      if (name === 'omniobj' && (u.searchParams.get('rest_action') || '').toUpperCase() === 'PUT') {
        sent.push(JSON.parse((u.searchParams.get('omniobj') || '{}').replace(/~MODU_PLUS_SIGN~/g, '+')));
        body.data = {};
      } else if (name === 'omniobj') {
        const id = String((JSON.parse(u.searchParams.get('omniobj') || '{}').data || {}).id || '900');
        body.data = { omniOmniObj: POLLS[id] ? POLLS[id].question : D.question };
      } else if (name === 'objectlist' && p.method === 'ans.for_item') {
        const list = POLLS[String(p.askid)] ? POLLS[String(p.askid)].answers : D.answers;
        body.data = p.page === 1 ? list : [];
        if (p.page > 1 && POLLS[String(p.askid)] && POLLS[String(p.askid)].broken) {
          body.status = 'error';
          delete body.data;
        }
      }
      else if (name === 'objectlist' && p.method === 'ask.hot') body.data = D.more;
      else if (name === 'profile.page_data') {
        // user 33 has Stips++ with a look; the others don't
        const PF = require('../../src/profile-format.js');
        const look = { header: null, frame: 3, name: { kind: 'color', color: '#d81b60' }, hideBadge: false };
        const text = Number(p.userid) === 33 ? PF.encode(look) + 'שלום, אני עומר' : 'סתם תיאור';
        body.data = { questions: 3, answers: 9, user_profile_page: { objType: 'user_profile_page', data: { userid: Number(p.userid), text_status: text } } };
      } else if (name === 'notifications.list') body.data = [{ id: 501, time: '2026/12/17 10:02', contentHtml: 'a', viewed: false }, { id: 502, time: '2026/12/17 10:01', contentHtml: 'b', viewed: false }];
      else if (name === 'smartdata.get' && p.unit === 'DailyAskCount') body.data = { results: { count: state.count, maxPerDay: state.max, allowed: state.count < state.max } };
      return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    }
    if (u.pathname === '/__bundle.js' || u.pathname === '/__userscript.js') {
      const web = require('../../tools/web-bundle.js');
      return res.writeHead(200, { 'content-type': TYPES['.js'] }).end(u.pathname === '/__bundle.js' ? web.bundle() : web.userscript());
    }
    if (u.pathname === '/__proxy') {
      const body = PAGES[u.searchParams.get('url')];
      hits.push('proxy ' + u.searchParams.get('url'));
      return res.writeHead(body ? 200 : 404, { 'content-type': TYPES['.html'] }).end(body || '');
    }
    if (u.pathname.startsWith('/ask/')) return res.writeHead(200, { 'content-type': TYPES['.html'] }).end(page());
    const file = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!file.startsWith(ROOT)) return res.writeHead(403).end();
    fs.readFile(file, (err, buf) => {
      if (err) return res.writeHead(404).end();
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(buf);
    });
  });
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r({ server, hits, state, data, esc })));
}

module.exports = { start, GIPHY, MODE };
