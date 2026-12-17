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
const ans = (id, a, who, min, votes) => ({
  objType: 'ans',
  data: { id, a, name: who ? who.nickname : 'אנונימי', time: ago(min), askid: 900, anonflg: !who, archive: false, super_anonflg: false, votes_count: votes[0], votes_score: votes[1], revision_flg: false, link: '', link1: '', link1name: '' },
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
      ans(1, 'הכי טוב זה פשוט להתחיל עם פייתון. יש המון חומר חינמי.', prof(31, 'טל'), 300, [9, 7]),
      ans(2, '^ מסכים לגמרי', prof(32, 'נוי'), 200, [3, 3]),
      ans(3, 'ככה אני נראה כשאני מתכנת:\nגיף: חתול רוקד · נוסף על ידי סטיפס++\n' + GIPHY, prof(33, 'עומר'), 90, [4, 2]),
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
    if (u.pathname === '/api') {
      const name = u.searchParams.get('name');
      hits.push(name);
      const D = data();
      let body = { status: 'ok', data: [] };
      const p = JSON.parse(u.searchParams.get('api_params') || '{}');
      if (name === 'omniobj' && (u.searchParams.get('rest_action') || '').toUpperCase() === 'PUT') {
        sent.push(JSON.parse((u.searchParams.get('omniobj') || '{}').replace(/~MODU_PLUS_SIGN~/g, '+')));
        body.data = {};
      } else if (name === 'omniobj') body.data = { omniOmniObj: D.question };
      else if (name === 'objectlist' && p.method === 'ans.for_item') body.data = p.page === 1 ? D.answers : [];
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
