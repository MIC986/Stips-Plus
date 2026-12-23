// node test/browser/run.js [shots folder] — the add-on on a stand-in Stips page, in headless Chrome.
//   STX_UA=...   run as another device (the GIF tab's steps depend on it)
'use strict';
const path = require('path');
const fs = require('fs');
const { launch, sleep } = require('./cdp.js');
const StipsProfileBackgroundsGroups = () => require('../../src/profile-backgrounds.js').GROUPS.map((g) => g.name).join('|');
const { start, GIPHY, MODE } = require('./server.js');
const T = require('../../src/time-format.js');

//   STX_MODE=bundle|userscript   the app's single script / the userscript instead of the add-on's files
const SHOTS = path.join(process.argv[2] || path.join(require('os').tmpdir(), 'stips-plus-shots'), MODE);
fs.mkdirSync(SHOTS, { recursive: true });
// each mode has a server and a browser of its own, so the three can run at the same time
const NTH = { ext: 0, bundle: 1, userscript: 2 }[MODE] || 0;
const PORT = 8790 + NTH;
const URL0 = 'http://stips.co.il:' + PORT + '/ask/900/x'; // stips.co.il is the test server here (see cdp.js)

let fails = 0;
let passes = 0;
function check(ok, what, extra) {
  if (ok) passes++;
  else fails++;
  console.log((ok ? '  ok   ' : '  FAIL ') + what + (!ok && extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 500) : ''));
}

// a paste the way Windows's Win + . GIF picker sends it (seen on a real Windows 11)
const WIN_PASTE = (sel) => `
  const t = ${sel};
  t.focus();
  const dt = new DataTransfer();
  dt.setData('text/html', '<HTML><HEAD></HEAD><BODY><!--StartFragment --><img src="https://media4.giphy.com/media/v1.Y2lkPTkwOWYyMGI3ZHZvY2g2NGx2NHl4MXVtNzY2MHo3a2lnc3FreXZueG94NjBnNms4MSZlcD12MV9naWZzX3RyZW5kaW5nJmN0PWc/HYhn2apjEJhOCIOibB/giphy.gif"><!--EndFragment --></BODY></HTML>');
  dt.items.add(new File([new Uint8Array([137, 80, 78, 71])], 'image.png', { type: 'image/png' }));
  const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
  t.dispatchEvent(ev);
  return { prevented: ev.defaultPrevented, value: t.value };`;

(async () => {
  const srv = await start(PORT);
  const b = await launch({ port: 9334 + NTH, profileName: 'stips-plus-test-profile-' + MODE });
  const timer = setTimeout(() => {
    console.log('TIMEOUT');
    process.exit(2);
  }, 300000);
  try {
    if (process.env.STX_UA) await b.userAgent(process.env.STX_UA);
    await b.size(1280, 900, false);
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: "try { if (!localStorage.getItem('stipsPlusMentionInbox')) localStorage.setItem('stipsPlusMentionInbox', JSON.stringify({ me: { id: 77 } })); localStorage.removeItem('stipsPlusLookCache'); localStorage.setItem('stipsPlusKlipyTest', '1'); localStorage.setItem('stipsPlusSeenVersion', '" + require('../../manifest.json').version + "'); if (!localStorage.getItem('stipsPlusSettings')) localStorage.setItem('stipsPlusSettings', JSON.stringify({ times: true, votesShare: true })); } catch (e) {}" });
    await b.go(URL0);
    check(await b.waitFor('document.body.hasAttribute("data-ready")'), 'the page loaded');
    const D = srv.data();

    console.log('— notifications seen live');
    const ns = await b.ev(`localStorage.setItem('stipsPlusNtfSeen', JSON.stringify([502]));
      const j = await new Promise((ok) => { const x = new XMLHttpRequest(); x.open('GET', '/api?name=notifications.list&api_params=' + encodeURIComponent(JSON.stringify({ page: 1 }))); x.onload = () => ok(JSON.parse(x.responseText)); x.send(); });
      localStorage.removeItem('stipsPlusNtfSeen');
      return j.data.map((n) => n.id + ':' + n.viewed).join(',')`);
    check(ns === '501:false,502:true', 'a notification already seen live is not new again; the others still are', ns);

    console.log('— exact times');
    check(await b.waitFor('document.querySelector(".page-item-card .time .stx-time")'), 'the question has its exact time');
    const want = T.label(D.question.data.time);
    const qt = await b.ev(`const n = document.querySelector('.page-item-card .time .stx-time'); return { text: n.textContent, title: n.title, stips: n.parentElement.firstChild.nodeValue }`);
    check(qt.text === want.long.replace(' · ', ', ') && qt.title === want.full, 'the long label on the question, the full date in its tooltip', qt);
    check(qt.stips === 'יום', "Stips's own label stays", qt);
    console.log('  (the add-on as: ' + MODE + ')');
    check(await b.waitFor('document.querySelectorAll("#answers app-item .time .stx-time").length === ' + D.answers.length), 'every answer has its time');
    const at = await b.ev(`return Array.from(document.querySelectorAll('#answers app-item .time .stx-time')).map((n) => n.textContent)`);
    check(JSON.stringify(at) === JSON.stringify(D.answers.map((x) => T.label(x.data.time).short)), 'the right time on each answer', at);
    const mt = await b.ev(`return Array.from(document.querySelectorAll('#more app-item .time .stx-time')).map((n) => n.textContent)`);
    check(JSON.stringify(mt) === JSON.stringify(D.more.map((x) => T.label(x.data.time).short)), 'and on lists of questions', mt);
    await b.shot(path.join(SHOTS, '01-times.png'), { x: 300, y: 50, width: 680, height: 620 });

    console.log('— daily question limit');
    check(await b.waitFor('document.querySelector("#ask-form .stx-limit")'), 'the question form shows the limit');
    const lim = await b.ev(`const n = document.querySelector('#ask-form .stx-limit'); return { text: n.textContent, level: n.dataset.level, title: n.title, under: n.parentElement.className, inAnswer: !!document.querySelector('#answer-form .stx-limit') }`);
    check(lim.text === 'נשארו 7 שאלות היום' && lim.level === 'ok' && /3 מתוך 10/.test(lim.title), 'how many are left', lim);
    check(lim.under === 'form-user-profile' && !lim.inAnswer, 'in the row with your name, and only in the question form', lim);
    await b.shotOf(path.join(SHOTS, '02-limit.png'), '#ask-form');
    await fetch('http://127.0.0.1:' + PORT + '/__state?count=9');
    await b.ev(`document.querySelector('#ask-form .go-to-next-step').click()`);
    check(await b.waitFor('document.querySelector("#ask-form .stx-limit").dataset.level === "low"', 6000), 'after asking, the number is asked again');
    check((await b.ev(`return document.querySelector('#ask-form .stx-limit').textContent`)) === 'נשארה שאלה אחת היום', 'one left');
    await fetch('http://127.0.0.1:' + PORT + '/__state?count=10');
    await b.ev(`document.querySelector('#ask-form .go-to-next-step').click()`);
    check(await b.waitFor('document.querySelector("#ask-form .stx-limit").dataset.level === "none"', 6000), 'none left: red');
    await b.shotOf(path.join(SHOTS, '03-limit-none.png'), '#ask-form .form-user-profile');
    await fetch('http://127.0.0.1:' + PORT + '/__state?count=3');

    console.log('— the GIF button on the question form (not doubled)');
    await b.ev(`document.getElementById('ask-title').focus()`);
    await b.type('איך מתחילים לתכנת');
    check(await b.waitFor('document.querySelectorAll("#ask-form .stx-gf-row").length === 1'), 'one button when the details box shows up');
    for (let k = 0; k < 3; k++) {
      await b.ev(`const t = document.getElementById('ask-title'); t.value = t.value.slice(0, 5); t.dispatchEvent(new Event('input', { bubbles: true }));`);
      await sleep(300);
      await b.ev(`const t = document.getElementById('ask-title'); t.value = 'איך מתחילים לתכנת ' + ${k}; t.dispatchEvent(new Event('input', { bubbles: true }));`);
      await sleep(300);
    }
    await b.waitFor('document.querySelectorAll("#ask-form .stx-gf-row").length === 1', 2000);
    const rows = await b.ev(`return { rows: document.querySelectorAll('#ask-form .stx-gf-row').length, chips: document.querySelectorAll('#ask-form .stx-gf-chip').length, boxes: document.querySelectorAll('#ask-form textarea.text-content').length }`);
    check(rows.rows === 1 && rows.chips === 1 && rows.boxes === 1, 'still one button after the title got short and long again 3 times', rows);

    console.log('— GIFs in posts');
    check(await b.waitFor('document.querySelectorAll("#answers stx-gif[data-kind=gif]").length === 2'), 'a GIPHY GIF and an old Wikimedia GIF are drawn');
    const posts = await b.ev(`return Array.from(document.querySelectorAll('#answers stx-gif')).map((h) => ({ src: h.getAttribute('data-src'), file: h.getAttribute('data-file'), cap: h.shadowRoot && h.shadowRoot.querySelector('.cap') && h.shadowRoot.querySelector('.cap').title }))`);
    check(posts[0].src === GIPHY && /GIPHY/.test(posts[0].cap), 'GIPHY, opening on GIPHY', posts[0]);
    check(posts[1].file === 'Cat_fall_150x300_6fps.gif' && /Wikimedia/.test(posts[1].cap), 'the old one still opens on Wikimedia Commons', posts[1]);

    console.log("— Stips's own links on answers (צירוף קישור)");
    await sleep(600);
    const nl = await b.ev(`const at = (i) => document.querySelectorAll('#answers app-item')[i];
      const vis = (n) => !!n && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden';
      const a1 = at(0).querySelector('app-item-links a'); const a3 = at(2).querySelector('app-item-links a');
      return { shown: vis(a1), href: a1 && a1.href, title: a1 && a1.textContent.replace('link', '').trim(), order: a1 && Array.from(at(0).querySelector('.content').children).map((n) => n.tagName.toLowerCase()).join(','), credit: vis(a3) }`);
    check(nl.shown && nl.href === 'https://www.python.org/' && nl.title === 'האתר של פייתון', "an answer's own link shows, with its title and address", nl);
    check(/section.*app-item-links/.test(nl.order || ''), 'right under the answer, where Stips puts it', nl);
    check(!nl.credit, 'the Stips++ link on a GIF answer stays hidden', nl);

    console.log('— a live answer on the plain question page keeps its link');
    const pl = await b.ev(`const box = StipsLive.plainAnswer({ data: { id: 1, a: 'שורה', link1: 'https://example.com/a', link1name: 'דוגמה' }, extra: { item_profile: { userid: 5, nickname: 'x' } } });
      const bad = StipsLive.plainAnswer({ data: { id: 2, a: 'שורה', link1: 'javascript:alert(1)' }, extra: {} });
      const a = box.querySelector('.textWrapper > .answer-links a');
      return { href: a && a.href, text: a && a.textContent, target: a && a.target, bad: !!bad.querySelector('.answer-links') }`);
    check(pl.href === 'https://example.com/a' && pl.text === 'דוגמה' && pl.target === '_blank' && !pl.bad, 'drawn the way that page draws links (only real web addresses)', pl);

    console.log('— "תשובה חדשה": goes away once the new answers are seen');
    const lv = await b.ev(`
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const pillText = () => { const p = document.querySelector('.stx-live-pill'); return p && p.classList.contains('stx-show') ? p.textContent : ''; };
      scrollTo(0, 0);
      const zone = document.createElement('div'); zone.id = 'live-zone'; zone.style.cssText = 'padding-top: 2400px';
      const mk = (t) => { const n = document.createElement('div'); n.className = 'live-ans'; n.style.cssText = 'height: 300px; margin-bottom: 600px'; n.textContent = t; zone.appendChild(n); return n; };
      document.body.appendChild(zone);
      const out = {};
      const a = mk('א'); StipsLive.noteBelow([a]); await wait(300); out.one = [StipsLive.unseen(), pillText()];
      const b2 = mk('ב'), c = mk('ג'); StipsLive.noteBelow([b2, c]); await wait(300); out.three = [StipsLive.unseen(), pillText()];
      a.scrollIntoView({ block: 'center' }); await wait(400); out.afterA = [StipsLive.unseen(), pillText()];
      scrollTo(0, document.documentElement.scrollHeight); await wait(400); out.end = [StipsLive.unseen(), pillText()];
      // already in view when it arrives: nothing to show
      const d = mk('ד'); d.scrollIntoView({ block: 'center' }); await wait(100); StipsLive.noteBelow([d]); await wait(300); out.inView = [StipsLive.unseen(), pillText()];
      // a click takes you to the first one and the button goes
      scrollTo(0, 0); await wait(200);
      const e2 = mk('ה'); StipsLive.noteBelow([e2]); await wait(300);
      document.querySelector('.stx-live-pill').click();
      for (let i = 0; i < 30; i++) { await wait(100); const q = e2.getBoundingClientRect(); if (q.top < innerHeight && q.bottom > 0) break; }
      const r = e2.getBoundingClientRect(); out.click = [StipsLive.unseen(), pillText(), r.top < innerHeight && r.bottom > 0, Math.round(r.top), scrollY];
      zone.remove(); scrollTo(0, 0); await wait(300); out.gone = [StipsLive.unseen(), pillText()];
      return out;`);
    check(lv.one[0] === 1 && /תשובה חדשה/.test(lv.one[1]), 'a new answer below you: the button', lv.one);
    check(lv.three[0] === 3 && /3/.test(lv.three[1]), 'more arriving later are added to it', lv.three);
    check(lv.afterA[0] === 2 && /2/.test(lv.afterA[1]), 'scrolling to one counts it as seen', lv.afterA);
    check(lv.end[0] === 0 && lv.end[1] === '', 'scrolling down to all of them: the button goes, no click needed', lv.end);
    check(lv.inView[0] === 0 && lv.inView[1] === '', 'one already in view is not "new"', lv.inView);
    check(lv.click[0] === 0 && lv.click[1] === '' && lv.click[2], 'a click goes to it, and the button goes', lv.click);
    check(lv.gone[0] === 0 && lv.gone[1] === '', 'answers taken off the page are not counted', lv.gone);

    console.log('— pictures from picture pages (ibb.co)');
    const canRead = MODE !== 'ext'; // the add-on reads them in its background worker, which this page doesn't have
    if (canRead) {
      check(await b.waitFor('document.querySelector("#answers .stx-mi-img img[src]")', 6000), 'the picture page becomes its picture');
      const src = await b.ev(`const i = document.querySelector('#answers .stx-mi-img img'); return i && i.getAttribute('src')`);
      check(src === 'https://i.ibb.co/Zx8Kd2m/screen.png', 'the right picture', src);
    } else check(await b.waitFor('document.querySelector("#answers .stx-mi-img")'), 'the picture page gets its place');

    console.log('— videos and music (YouTube, Spotify)');
    check(await b.waitFor(`document.querySelector('#answers app-item:nth-child(7) .stx-media-box .stx-mi-video')`), 'a YouTube link shows a video to play');
    const yt = await b.ev(`
      const box = document.querySelector('#answers app-item:nth-child(7) .stx-media-box');
      const before = !!box.querySelector('iframe');
      box.querySelector('.stx-mi-video .stx-mi-play').click();
      const f = box.querySelector('.stx-mi-video iframe');
      const bar = box.querySelector('.stx-mi-audiobar');
      return { before, src: f && f.src, audio: !!bar, link: !!document.querySelector('#answers app-item:nth-child(7) a.stx-mlink[href*="youtu.be"]') };`);
    check(!yt.before && /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?autoplay=1/.test(yt.src || ''), "nothing from YouTube runs until it's played, then its privacy-mode player", yt);
    check(yt.audio && yt.link, 'the Spotify link gets a play bar, and the YouTube link is clickable', yt);
    await b.shotOf(path.join(SHOTS, '03b-video-music.png'), '#answers app-item:nth-child(7)', 6);
    // stop it: one look is enough, it shouldn't keep playing while the rest runs
    await b.ev(`document.querySelectorAll('#answers iframe').forEach((f) => { f.src = 'about:blank'; }); return 1`);

    console.log('— a GIF from Win + . (paste)');
    const p1 = await b.ev(WIN_PASTE(`document.querySelector('#answer-form textarea')`));
    check(p1.prevented && p1.value === 'גיף\n' + GIPHY, 'goes straight into the answer, as a GIF', p1);
    check(await b.waitFor('document.querySelectorAll("#answer-form .stx-gf-att").length === 1'), 'and shows in the strip under the box');
    const p2 = await b.ev(WIN_PASTE(`document.querySelector('app-message-bar textarea')`));
    check(p2.prevented && p2.value.endsWith(GIPHY), 'also in a private message', p2);
    const p3 = await b.ev(`
      const t = document.querySelector('#answer-form textarea');
      t.value = 'שלום';
      const dt = new DataTransfer();
      dt.setData('text/plain', 'https://giphy.com/gifs/funny-cat-dance-HYhn2apjEJhOCIOibB');
      const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      t.dispatchEvent(ev);
      return { prevented: ev.defaultPrevented, value: t.value };`);
    check(p3.prevented && p3.value === 'שלום\nגיף\n' + GIPHY, 'a GIPHY page link pasted becomes the GIF', p3);
    const p4 = await b.ev(`
      const t = document.querySelector('#answer-form textarea');
      const dt = new DataTransfer();
      dt.setData('text/plain', 'בדיקה https://giphy.com/gifs/HYhn2apjEJhOCIOibB');
      const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      t.dispatchEvent(ev);
      return ev.defaultPrevented;`);
    check(p4 === false, 'text with a link in it is pasted as text');
    const p7 = await b.ev(`
      const t = document.querySelector('#answer-form textarea');
      t.value = '';
      const dt = new DataTransfer();
      dt.setData('text/plain', 'https://tenor.com/view/rickroll-roll-rick-never-gonna-give-you-up-gif-22954713');
      const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      t.dispatchEvent(ev);
      await new Promise((r) => setTimeout(r, 800));
      return { prevented: ev.defaultPrevented, value: t.value, toast: (document.querySelector('.stx-toast') || {}).textContent || '' };`);
    check(p7.prevented && p7.value === 'גיף\nhttps://tenor.com/view/rickroll-roll-rick-never-gonna-give-you-up-gif-22954713.gif', 'a Tenor page link becomes its GIF (no page reading needed)', p7);
    const p8 = await b.ev(`
      const t = document.querySelector('#answer-form textarea');
      t.value = '';
      const dt = new DataTransfer();
      dt.items.add(new File([new Uint8Array([71, 73, 70, 56, 57, 97])], 'image.gif', { type: 'image/gif' }));
      const ev = new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true });
      t.dispatchEvent(ev);
      await new Promise((r) => setTimeout(r, 400));
      const pk = document.querySelector('stx-gif-picker');
      const s = pk && pk.shadowRoot;
      const out = { prevented: ev.defaultPrevented, value: t.value, open: !!pk, tab: s && s.querySelector('.tab[aria-selected=true]').dataset.tab, bar: s && s.querySelector('.findbar') ? s.querySelector('.findbar').textContent : '', q: s && s.querySelector('.search input').value };
      if (pk) s.querySelector('.close').click();
      await new Promise((r) => setTimeout(r, 250));
      return out;`);
    check(p8.prevented && !p8.value && p8.open && p8.tab === 'gifs' && /בלי הקישור/.test(p8.bar) && p8.q === '', 'a GIF picture with no link: not opened in a new tab; the GIF search opens to find it', p8);
    const p9 = await b.ev(`
      const t = document.querySelector('#answer-form textarea');
      const dt = new DataTransfer();
      dt.setData('text/html', '<meta charset="utf-8"><div><span>https://media4.giphy.com/media/v1.Y2lkPTc5MGI3NjExa/HYhn2apjEJhOCIOibB/giphy.gif</span></div>');
      const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      t.dispatchEvent(ev);
      return { prevented: ev.defaultPrevented, value: t.value };`);
    check(p9.prevented && p9.value.endsWith(GIPHY), 'a GIF address only written inside the pasted HTML', p9);
    await b.ev(`document.querySelector('#answer-form textarea').value = ''; document.querySelector('#answer-form textarea').dispatchEvent(new Event('input'))`);
    const p5 = await b.ev(`
      const t = document.querySelector('#answer-form textarea');
      t.value = '';
      const dt = new DataTransfer();
      dt.setData('text/html', '<img src="https://media.tenor.com/x8v1oNUOmg4AAAAC/rickroll-roll.gif" alt="Rick Astley">');
      const ev = new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true });
      t.dispatchEvent(ev);
      return { prevented: ev.defaultPrevented, value: t.value };`);
    check(p5.prevented && p5.value === 'גיף: Rick Astley\nhttps://media.tenor.com/x8v1oNUOmg4AAAAC/rickroll-roll.gif', 'a Tenor GIF dragged in, with its name', p5);
    const p6 = await b.ev(`
      const t = document.querySelector('#answer-form textarea');
      t.value = '';
      t.focus();
      return { ok: StipsGifs.gifFromOutside('https://media.tenor.com/x8v1oNUOmg4AAAAC/rickroll-roll.gif', 'מהמקלדת'), value: t.value };`);
    check(p6.ok && /^גיף: מהמקלדת/.test(p6.value), 'a GIF from the app keyboard goes into the box in use', p6);
    await b.ev(`document.querySelector('#answer-form textarea').value = ''; document.querySelector('#answer-form textarea').dispatchEvent(new Event('input'))`);

    console.log('— the GIF tab: GIF search (KLIPY)');
    const KF = require('./klipy-fixture.json').data.data;
    const sr = (js) => b.ev('const s = document.querySelector("stx-gif-picker").shadowRoot; ' + js);
    await b.ev(`document.querySelector('#answer-form .stx-gf-chip').click()`);
    check(await b.waitFor('document.querySelector("stx-gif-picker")'), 'the picker opens');
    await sr(`s.querySelector('.tab[data-tab=gifs]').click()`);
    check(await b.waitFor('document.querySelector("stx-gif-picker").shadowRoot.querySelectorAll(".klipy .gf").length === ' + KF.length, 6000), "what's popular now, from KLIPY");
    const tab = await sr(`return { ph: s.querySelector('.search input').placeholder, secs: Array.from(s.querySelectorAll('.sec')).map((n) => n.textContent), recent: s.querySelectorAll('.gifs:not(.klipy) .gf').length, foot: s.querySelector('.foot').textContent, src: s.querySelector('.klipy .gf img').src }`);
    check(tab.ph === 'חיפוש ב-KLIPY', 'the search says it is KLIPY\'s', tab);
    check(tab.secs.join('|') === 'בשימוש לאחרונה|פופולרי עכשיו' && tab.recent >= 2, 'the GIFs used recently, then the popular ones', tab);
    check(/Powered by KLIPY/.test(tab.foot) && /^https:\/\/static\.klipy\.com\//.test(tab.src), "KLIPY's pictures from KLIPY, and its name at the bottom", tab);
    let asked = await (await fetch('http://127.0.0.1:' + PORT + '/__klipy')).json();
    check(asked.length === 1 && asked[0].kind === 'trending' && /^[a-f0-9]{24}$/.test(asked[0].customer), 'one request, with a random number for this install (nothing about the user)', asked);
    await sleep(400);
    await b.shot(path.join(SHOTS, '04-gif-tab.png'));
    await sr(`const body = s.querySelector('.body'); body.scrollTop = body.scrollHeight; body.dispatchEvent(new Event('scroll'))`);
    check(await b.waitFor('document.querySelector("stx-gif-picker").shadowRoot.querySelectorAll(".klipy .gf").length === ' + 2 * KF.length, 6000), 'more as you scroll down');
    await sleep(500);
    await sr(`const body = s.querySelector('.body'); body.scrollTop = body.scrollHeight; body.dispatchEvent(new Event('scroll'))`);
    await sleep(500);
    asked = await (await fetch('http://127.0.0.1:' + PORT + '/__klipy')).json();
    check(asked.length === 2 && asked[1].page === 2, 'and no more once KLIPY says that was all', asked);
    const cols = await sr(`const c = s.querySelectorAll('.klipy .col'); return [c[0].children.length, c[1].children.length, c[0].getBoundingClientRect().height, c[1].getBoundingClientRect().height]`);
    check(cols[0] > 0 && cols[1] > 0 && Math.abs(cols[2] - cols[3]) < 260, 'two even columns', cols);
    await sr(`const i = s.querySelector('.search input'); i.value = 'חתול רוקד'; i.dispatchEvent(new Event('input'))`);
    check(await b.waitFor('(() => { const s = document.querySelector("stx-gif-picker").shadowRoot; return !s.querySelector(".sec") && s.querySelectorAll(".klipy .gf").length === ' + KF.length + '; })()', 6000), 'a search: only its results');
    asked = await (await fetch('http://127.0.0.1:' + PORT + '/__klipy')).json();
    check(asked[asked.length - 1].kind === 'search' && asked[asked.length - 1].q === 'חתול רוקד', 'searched in Hebrew', asked[asked.length - 1]);
    await b.shot(path.join(SHOTS, '05-gif-search.png'));
    await sr(`const i = s.querySelector('.search input'); i.value = 'אין כלום'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`);
    check(await b.waitFor('/לא מצאנו גיפים/.test(document.querySelector("stx-gif-picker").shadowRoot.querySelector(".kfoot").textContent)', 6000), 'nothing found: says so');
    await sr(`const i = s.querySelector('.search input'); i.value = 'חתול'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`);
    await b.waitFor('document.querySelector("stx-gif-picker").shadowRoot.querySelectorAll(".klipy .gf.ready").length > 2', 6000);
    const pv = await sr(`
      const cell = s.querySelectorAll('.klipy .col')[0].children[0];
      cell.querySelector('.zoom').click();
      await new Promise((r) => setTimeout(r, 200));
      const v = s.querySelector('.pv');
      return { open: !!v, title: v && v.querySelector('.pv-title').textContent, slug: cell.__item.slug, src: cell.__item.url };`);
    check(pv.open && pv.title === KF[0].title, 'a preview, big, with its name', pv);
    await b.shot(path.join(SHOTS, '05b-gif-preview.png'));
    const ins = await sr(`
      s.querySelector('.pv-add').click();
      await new Promise((r) => setTimeout(r, 500));
      return { value: document.querySelector('#answer-form textarea').value, open: !!document.querySelector('stx-gif-picker') };`);
    check(ins.value === 'גיף: ' + KF[0].title + '\n' + pv.src && /^https:\/\/static\.klipy\.com\/.+\.webp$/.test(pv.src) && !ins.open, 'added from the preview: its name and link (the light WebP), and the picker closes', ins);
    asked = await (await fetch('http://127.0.0.1:' + PORT + '/__klipy')).json();
    const share = asked.find((x) => x.kind === 'share' && x.method === 'POST');
    check(share && share.slug === pv.slug && /"q":"חתול"/.test(share.body), 'KLIPY is told which GIF was used (for its ranking)', share);
    await b.ev(`const t = document.querySelector('#answer-form textarea'); t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })); return 1`);

    console.log('— a GIF with no link (Win + ., Samsung Keyboard): found in the search');
    const fd = await b.ev(`
      const t = document.querySelector('#answer-form textarea');
      t.focus();
      // the picture alone, as some keyboards send it: here, the first frame of one of KLIPY's GIFs
      const blob = await fetch(${JSON.stringify(KF[3].file.xs.jpg.url)}).then((r) => r.blob());
      const dt = new DataTransfer();
      dt.items.add(new File([blob], 'image.jpg', { type: 'image/jpeg' }));
      const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      t.dispatchEvent(ev);
      return ev.defaultPrevented;`);
    check(fd, 'the paste is taken (not a broken picture in the box)');
    check(await b.waitFor('(() => { const p = document.querySelector("stx-gif-picker"); return p && p.shadowRoot.querySelector(".gf.match"); })()', 8000), 'the GIF that looks the same is marked');
    const fm = await sr(`const m = s.querySelector('.gf.match'); return { slug: m.__item.slug, n: s.querySelectorAll('.gf.match').length, tag: m.querySelector('.tag').textContent, bar: s.querySelector('.findbar').textContent, img: !!s.querySelector('.findbar img'), q: s.querySelector('.search input').value }`);
    check(fm.slug === KF[3].slug && fm.n === 1 && /שלכם/.test(fm.tag), 'the right one, and only one', fm);
    check(fm.img && /מצאנו גיף/.test(fm.bar) && fm.q === '', 'the pasted picture is shown (from this device only), with a way to see the match', fm);
    await b.shot(path.join(SHOTS, '05c-gif-find.png'));
    await sr(`s.querySelector('.close').click()`);
    await sleep(250);
    const fn = await b.ev(`
      const t = document.querySelector('#answer-form textarea');
      const dt = new DataTransfer();
      dt.items.add(new File([new Uint8Array([71, 73, 70])], 'dancing_cat.gif', { type: 'image/gif' }));
      t.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 900));
      const s = document.querySelector('stx-gif-picker').shadowRoot;
      return s.querySelector('.search input').value;`);
    asked = await (await fetch('http://127.0.0.1:' + PORT + '/__klipy')).json();
    check(fn === 'dancing cat' && asked[asked.length - 1].q === 'dancing cat', 'a name that came with it is searched for', { fn, last: asked[asked.length - 1] });
    await sr(`s.querySelector('.close').click()`);
    await sleep(250);
    const kb = await b.ev(`
      const t = document.querySelector('#answer-form textarea'); t.focus();
      const c = document.createElement('canvas'); c.width = 40; c.height = 40; const g = c.getContext('2d'); g.fillStyle = '#09c286'; g.fillRect(0, 0, 40, 20);
      StipsGifs.gifFromOutside('', 'image/gif', c.toDataURL('image/jpeg'));
      await new Promise((r) => setTimeout(r, 500));
      const p = document.querySelector('stx-gif-picker'); const s = p && p.shadowRoot;
      const out = { open: !!p, img: !!(s && s.querySelector('.findbar img')), q: s && s.querySelector('.search input').value };
      if (p) s.querySelector('.close').click();
      return out;`);
    check(kb.open && kb.img && kb.q === '', 'from the app keyboard: the same (the app passes a small copy of the picture)', kb);
    await sleep(250);

    console.log('— the GIF tab: a GIF pasted in it');
    await b.ev(`document.querySelector('#answer-form .stx-gf-chip').click()`);
    await sleep(300);
    await sr(`s.querySelector('.tab[data-tab=gifs]').click()`);
    await sleep(200);
    const pick = await b.ev(`
      const s = document.querySelector('stx-gif-picker').shadowRoot;
      const i = s.querySelector('.search input');
      const dt = new DataTransfer();
      dt.setData('text/plain', 'https://media.tenor.com/x8v1oNUOmg4AAAAC/rickroll-roll.gif');
      i.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true, composed: true }));
      await new Promise((r) => setTimeout(r, 300));
      return { open: !!document.querySelector('stx-gif-picker .open, stx-gif-picker') && !!document.querySelector('stx-gif-picker') && document.querySelector('stx-gif-picker').shadowRoot.querySelector('.open') != null, value: document.querySelector('#answer-form textarea').value };`);
    check(/media\.tenor\.com/.test(pick.value), 'a GIF pasted in the picker goes in', pick);
    await b.ev(`document.querySelector('#answer-form textarea').value = ''; document.querySelector('#answer-form textarea').dispatchEvent(new Event('input')); document.querySelector('#answer-form .stx-gf-chip').click()`);
    await sleep(300);
    const pick2 = await b.ev(`
      const s = document.querySelector('stx-gif-picker').shadowRoot;
      const i = s.querySelector('.search input');
      i.focus();
      const dt = new DataTransfer();
      dt.setData('text/html', '<img src="https://media4.giphy.com/media/v1.Y2lkPTc5MGI3NjExa/HYhn2apjEJhOCIOibB/giphy.gif">');
      dt.items.add(new File([new Uint8Array([137, 80, 78, 71])], 'image.png', { type: 'image/png' }));
      const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true, composed: true });
      i.dispatchEvent(ev);
      await new Promise((r) => setTimeout(r, 300));
      return { prevented: ev.defaultPrevented, value: document.querySelector('#answer-form textarea').value, open: !!document.querySelector('stx-gif-picker') };`);
    check(pick2.prevented && pick2.value.endsWith(GIPHY), 'Win + . in the picker\'s search box puts the GIF in', pick2);

    console.log('— profile looks next to names, and in the side menu');
    check(await b.waitFor(`document.querySelector('#answers a[href="/profile/33"].stx-pf-member .stx-pf-badge')`), 'a Stips++ user who answered has the ++ tag by the name');
    const lk = await b.ev(`
      const ip = document.querySelector('#answers a[href="/profile/33"]').closest('.item-profile');
      const fr = ip.querySelector('.stx-pf-mini');
      const others = [...document.querySelectorAll('#answers .item-profile')].filter((x) => x !== ip);
      return {
        color: getComputedStyle(ip.querySelector('.name a')).color,
        frame: !!fr && fr.offsetWidth > 38 && fr.offsetWidth < 60,
        others: others.filter((x) => x.querySelector('.stx-pf-badge, .stx-pf-mini')).length,
        asked: performance.getEntriesByType("resource").filter((e) => /profile\.page_data/.test(e.name)).length,
        urls: performance.getEntriesByType("resource").filter((e) => /profile\.page_data/.test(e.name)).map((e) => decodeURIComponent(e.name.split("api_params=")[1] || "") + " " + e.initiatorType),
      };`);
    check(lk.color === 'rgb(216, 27, 96)' && lk.frame, 'with their name color and a small frame', lk);
    check(lk.others === 0, 'people without Stips++ and anonymous answers stay as they are', lk);
    const others = lk.urls.filter((u) => !/"userid":77\b/.test(u));
    check(others.length >= 1 && others.length === new Set(others).size && others.length <= 6, 'at most one request per person with a name', lk);
    await b.shotOf(path.join(SHOTS, '07b-looks.png'), '#answers app-item:nth-child(3)', 6);
    const mn = await b.ev(`
      const area = document.querySelector('app-navigation-menu .profile-area');
      document.querySelector('app-navigation-menu').scrollIntoView({ block: 'center' });
      const btn = area.querySelector('.stx-pf-menu-btn');
      if (btn) btn.click();
      await new Promise((r) => setTimeout(r, 300));
      const dlg = document.querySelector('.stx-pf-dialog');
      const hit = (id) => { const r = document.getElementById(id).getBoundingClientRect(); const n = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return (!!n && !!n.closest('#' + id)) || [Math.round(r.top), Math.round(r.left), n && (n.tagName + '.' + n.className)].join(' '); };
      const nick = area.querySelector('.nickname');
      const out = { plain: !nick.querySelector('.stx-pf-badge') && !/stx-pf/.test(nick.className) && nick.style.color === 'rgba(255, 255, 255, 0.9)', btn: !!btn, dialog: !!dlg };
      const x = dlg && dlg.querySelector('.stx-pf-x');
      if (x) x.click();
      await new Promise((r) => setTimeout(r, 400));
      out.closed = !document.querySelector('.stx-pf-dialog');
      out.settings = hit('menu-settings');
      out.search = hit('menu-search');
      return out;`);
    check(mn.plain && mn.btn && mn.dialog && mn.closed, "the side menu's button opens the profile designer, and your name there stays plain", mn);
    check(mn.settings === true && mn.search === true, "Stips's settings and search buttons in the side menu can still be clicked", mn);
    await b.shotOf(path.join(SHOTS, '07c-side-menu.png'), 'app-navigation-menu', 0);
    // the designer: every group of backgrounds and frames, each drawn
    await b.ev(`document.querySelector('app-navigation-menu .profile-area .stx-pf-menu-btn').click(); await new Promise((r) => setTimeout(r, 400)); return 1`);
    const dz = await b.ev(`
      const dlg = document.querySelector('.stx-pf-dialog');
      const chips = Array.from(dlg.querySelectorAll('.stx-pf-chips')[0].children).map((c) => c.textContent);
      const sw = dlg.querySelectorAll('.stx-pf-grid .stx-pf-tile').length - 1;
      return { chips, sw };`);
    check(dz.chips.join('|') === 'הכל|רקעים חיים ✦|' + StipsProfileBackgroundsGroups() && dz.sw >= 110, 'the designer shows all the backgrounds, by group, the animated ones too', dz);
    await b.shotOf(path.join(SHOTS, '07d-designer.png'), '.stx-pf-dialog', 0);
    await b.ev(`const t = Array.from(document.querySelectorAll('.stx-pf-dialog .stx-pf-tab')).find((x) => /מסגרת/.test(x.textContent)); if (t) t.click(); await new Promise((r) => setTimeout(r, 300)); return 1`);
    await b.shotOf(path.join(SHOTS, '07e-designer-frames.png'), '.stx-pf-dialog', 0);
    await b.ev(`document.querySelector('.stx-pf-dialog .stx-pf-x').click(); await new Promise((r) => setTimeout(r, 400)); return 1`);

    console.log('— the flower path');
    const setMe = (me) => b.ev(`localStorage.setItem('stipsPlusMentionInbox', JSON.stringify({ me: ${JSON.stringify(me)} })); localStorage.removeItem('stipsPlusRewards'); window.dispatchEvent(new CustomEvent('stx:me', { detail: '{}' })); await new Promise((r) => setTimeout(r, 200)); return 1`);
    await setMe({ id: 77, flowers: 230 });
    const fp = await b.ev(`
      const R = StipsRewards;
      const dot = document.querySelector('app-navigation-menu .stx-pf-menu-btn .stx-rw-dot');
      return { f: R.flowers(), n: R.count(), waiting: R.claimable().map((r) => r.id).join(','), agree: R.usable('agree'), dot: dot && !dot.hidden && dot.textContent };`);
    check(fp.f === 230 && fp.n === 5 && fp.waiting === 'frames1,anim1,anim2,agree,anim3', 'your flowers open the rewards up to them', fp);
    check(!fp.dot, "no red number on the side menu's small design button (it was too crowded)", fp);
    check(fp.agree === false, 'the agreement percentage waits until it is claimed', fp);
    const fo = await b.ev(`
      StipsRewards.open('frames2');
      await new Promise((r) => setTimeout(r, 600));
      const d = document.querySelector('.stx-rw');
      const on = d.querySelector('.stx-rw-row.stx-on');
      return { nodes: d.querySelectorAll('.stx-rw-row').length, on: on && on.dataset.id, title: on && on.querySelector('.stx-rw-rtitle').textContent, claim: !!d.querySelector('.stx-rw-claim'), lock: !!d.querySelector('.stx-rw-nope'), num: d.querySelector('.stx-rw-sum-num b').textContent, pv: !!(on && on.querySelector('.stx-rw-stage .stx-rw-pv')) };`);
    check(fo.nodes === require('../../src/rewards-format.js').REWARDS.length && fo.on === 'frames2' && fo.title === 'מסגרות אגדיות' && !fo.claim && fo.lock && fo.pv && /230/.test(fo.num), 'the path opens at a reward: still locked at 230 flowers', fo);
    const fc = await b.ev(`
      document.querySelector('.stx-rw-row[data-id="anim1"] .stx-rw-rowhead').click();
      await new Promise((r) => setTimeout(r, 300));
      document.querySelector('.stx-rw-claim').click();
      await new Promise((r) => setTimeout(r, 400));
      const n = document.querySelector('.stx-rw-row[data-id="anim1"]');
      const saved = JSON.parse(localStorage.getItem('stipsPlusRewards') || '{}');
      return { claimed: n.classList.contains('stx-rw-claimed'), got: !!n.querySelector('.stx-rw-ok') && !!n.querySelector('.stx-rw-use'), n: StipsRewards.count(), wait: (document.querySelector('.stx-rw-claimall:not([hidden])') || {}).textContent, chips: document.querySelectorAll('.stx-rw-chip-go').length, saved: !!(saved[77] && saved[77].claimed.anim1), usable: StipsRewards.usable('anim1') };`);
    check(fc.claimed && fc.got && fc.n === 4 && /\(4\)/.test(fc.wait || '') && fc.chips === 4 && fc.saved && fc.usable, 'claiming a reward: it opens, the number goes down, and it is kept for this account', fc);
    await b.shotOf(path.join(SHOTS, '07f-flower-path.png'), '.stx-rw', 0);
    await b.ev(`document.querySelector('.stx-rw-x').click(); await new Promise((r) => setTimeout(r, 300)); return 1`);
    const fl2 = await b.ev(`
      document.querySelector('app-navigation-menu .profile-area .stx-pf-menu-btn').click();
      await new Promise((r) => setTimeout(r, 400));
      const t = Array.from(document.querySelectorAll('.stx-pf-dialog .stx-pf-tab')).find((x) => /מסגרת/.test(x.textContent));
      t.click();
      await new Promise((r) => setTimeout(r, 300));
      const tiles = [...document.querySelectorAll('.stx-pf-dialog .stx-pf-ftile')];
      const legend = tiles.filter((x) => x.classList.contains('stx-pf-locked') && !x.classList.contains('stx-pf-claimable'));
      const prism = tiles.filter((x) => x.classList.contains('stx-pf-claimable'));
      const free = tiles.filter((x) => !x.classList.contains('stx-pf-locked'));
      legend[0].click();
      await new Promise((r) => setTimeout(r, 500));
      const on = document.querySelector('.stx-rw-row.stx-on');
      const out = { legend: legend.length, prism: prism.length, free: free.length, path: !!document.querySelector('.stx-rw'), on: on && on.dataset.id, frame: StipsProfileFrames && 1 };
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await new Promise((r) => setTimeout(r, 300));
      out.pathClosed = !document.querySelector('.stx-rw');
      out.menuStill = !!document.querySelector('.stx-pf-dialog');
      document.querySelector('.stx-pf-dialog .stx-pf-x').click();
      await new Promise((r) => setTimeout(r, 400));
      return out;`);
    check(fl2.legend >= 6 && fl2.prism >= 6 && fl2.free >= 50, 'the designer shows the rewards locked, with what they need', fl2);
    check(fl2.path && (fl2.on === 'frames2' || fl2.on === 'gold') && fl2.pathClosed && fl2.menuStill, 'a locked frame opens the path at its reward; Esc closes only the path', fl2);
    const fv = await b.ev(`
      const tell = (style, flowers) => window.dispatchEvent(new CustomEvent('stx:profile-look', { detail: JSON.stringify({ userid: 33, style, flowers }) }));
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const ip = () => document.querySelector('#answers a[href="/profile/33"]').closest('.item-profile');
      const look = { header: null, frame: 121, name: { kind: 'grad', id: 44 }, pattern: null, hideBadge: false, spotify: false };
      tell(look, 10);
      await wait(700);
      const a = { mini: ip().querySelector('.stx-pf-mini') ? ip().querySelector('.stx-pf-mini').getAttribute('data-stx-frame') : null, name: ip().querySelector('.name a').getAttribute('data-stx-name'), badge: !!ip().querySelector('.stx-pf-badge') };
      tell(look, 300);
      await wait(700);
      const c = { mini: ip().querySelector('.stx-pf-mini') ? ip().querySelector('.stx-pf-mini').getAttribute('data-stx-frame') : null, name: ip().querySelector('.name a').getAttribute('data-stx-name') };
      tell({ header: null, frame: 3, name: { kind: 'color', color: '#d81b60' }, hideBadge: false }, null);
      await wait(500);
      return { a, c };`);
    check(fv.a.mini === null && !fv.a.name && fv.a.badge, "someone's rewards are hidden when their flowers don't reach them (they still have the ++ tag)", fv);
    check(fv.c.mini === '121' && !fv.c.name, 'and shown once they do, each reward by its own number of flowers', fv);
    await setMe({ id: 424050, flowers: 0 });
    const dv = await b.ev(`return { n: StipsRewards.count(), all: ['frames1', 'agree', 'patterns', 'spotify', 'theme', 'gold'].every((r) => StipsRewards.usable(r)), off: StipsRewards.devOff() }`);
    check(dv.n === 0 && dv.all && !dv.off, "the developer's account has every reward, nothing to collect", dv);
    await setMe({ id: 77 });

    console.log('— Stips\'s "שלח פרח" on answers to your own question');
    const fl = await b.ev(`
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const bottom = [...document.querySelectorAll('#answers app-item .item-card .bottom')].find((x) => x.querySelector(':scope > .stx-reply-btn') && x.querySelector(':scope > .profile-area'));
      if (!bottom) return { none: true };
      // Stips's votes, as the site draws them
      bottom.style.position = 'relative';
      bottom.insertAdjacentHTML('beforeend', '<app-item-votes><div class="votesArea" style="position:absolute;left:6px;top:8px;display:flex;align-items:center;gap:6px;width:110px;height:30px"><span class="voteButton"><span class="voteIcon up">▲</span></span><span class="voteButton"><span class="voteIcon down">▼</span></span><span class="score">5</span></div></app-item-votes>');
      await wait(500);
      const pa = bottom.querySelector(':scope > .profile-area');
      const f = document.createElement('app-item-flower');
      f.className = 'send-flower-button';
      f.innerHTML = '<div class="ans-flower-button" style="display:inline-block;height:32px;padding:0 10px;box-sizing:border-box"><span class="answer-flower" style="display:inline-block;width:24px"></span><span class="send-text" style="display:inline-block;width:' + Math.round(bottom.clientWidth * 0.5) + 'px">שלח פרח</span></div>';
      pa.appendChild(f);
      await wait(500);
      const below = bottom.hasAttribute('data-stx-flower-tight');
      const rf = f.getBoundingClientRect(), rr = bottom.querySelector('.stx-reply-btn').getBoundingClientRect();
      const clear = rf.right <= rr.left || rf.left >= rr.right || rf.bottom <= rr.top || rf.top >= rr.bottom;
      // after sending, Stips marks the button "after-send": the row goes back to normal
      f.querySelector('.ans-flower-button').classList.add('after-send');
      await wait(500);
      const after = bottom.hasAttribute('data-stx-flower-tight');
      f.remove();
      bottom.querySelector('app-item-votes').remove();
      return { below, clear, after };`);
    check(!fl.none && fl.below && fl.clear && !fl.after, 'a flower button that does not fit keeps only its flower, clear of "הגב"', fl);

    console.log('— a reply sent after someone else answered still points at the right answer');
    const rp = await b.ev(`
      const send = (how, a) => new Promise((done) => {
        const om = encodeURIComponent(JSON.stringify({ objType: 'ans', data: { askid: 900, a } }));
        const x = new XMLHttpRequest();
        const q = 'name=omniobj&rest_action=PUT&omniobj=' + om;
        x.open(how, how === 'GET' ? '/api?' + q : '/api');
        if (how === 'POST') x.setRequestHeader('content-type', 'application/x-www-form-urlencoded');
        x.onload = () => done(x.status);
        x.send(how === 'POST' ? q : null);
      });
      // replying to answer 5 of 7: the reply is 8th, so 3 up ("^^^"), even if the box said 1 up
      document.documentElement.setAttribute('data-stx-reply-to', '900:5');
      const s1 = await send('GET', '^ אני מסכים');
      const s2 = await send('POST', '^2 גם אני מסכים');
      document.documentElement.removeAttribute('data-stx-reply-to');
      const s3 = await send('GET', '^ רגיל');
      const got = await fetch('/__sent').then((r) => r.json());
      return { status: [s1, s2, s3], texts: got.slice(-3).map((o) => o.data.a) };`);
    check(rp.status.join() === '200,200,200' && rp.texts[0] === '^^^ אני מסכים' && rp.texts[1] === '^^^ גם אני מסכים' && rp.texts[2] === '^ רגיל', 'the "^" is counted again right before sending (in the address and in the body)', rp);

    console.log('— the same letter up to 5 times in a row');
    const rr = await b.ev(`
      const send = (a) => new Promise((done) => {
        const x = new XMLHttpRequest();
        x.open('GET', '/api?name=omniobj&rest_action=PUT&omniobj=' + encodeURIComponent(JSON.stringify({ objType: 'ans', data: { askid: 900, a } })));
        x.onload = () => done(x.status);
        x.send(null);
      });
      // Stips's own check (C_.doubleLetters)
      const he = /([\\u05d0-\\u05d6\\u05d8-\\u05ea])\\1{2,}/;
      const check = { five: he.test('כןןןןן'.slice(0, 5)), six: he.test('כןןןןןן'), two: he.test('כןן') };
      await send('כןןןן נוווו www.youtube.com');
      const got = await fetch('/__sent').then((r) => r.json());
      const shown = [...document.querySelectorAll('#answers app-item')].some((x) => x.textContent.includes('בהצלחהההה'));
      const raw = [...document.querySelectorAll('#answers app-item')].some((x) => x.textContent.includes('(ה*4)'));
      // typing a 6th one does nothing
      const ta = document.createElement('textarea');
      document.body.appendChild(ta);
      ta.value = 'אאאאא';
      ta.setSelectionRange(5, 5);
      const ev = new InputEvent('beforeinput', { inputType: 'insertText', data: 'א', bubbles: true, cancelable: true });
      const blocked = !ta.dispatchEvent(ev);
      ta.value = 'בבבבבבבבב';
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      const pasted = ta.value;
      ta.remove();
      return { check, sent: got[got.length - 1].data.a, shown, raw, blocked, pasted };`);
    check(rr.check.five === false && rr.check.six === true && rr.check.two === false, "Stips's check lets 3 to 5 through, not 6", rr.check);
    check(rr.sent === 'כ(ן*4) נ(ו*4) www.youtube.com', 'sent as "(a*5)", links as they are', rr.sent);
    check(rr.shown && !rr.raw, 'shown as the letters again', rr);
    check(rr.blocked && rr.pasted === 'בבבבב', 'no 6th one in a row, a paste is cut to 5', rr);

    console.log("— updates: what's new, and a new version");
    const up = await b.ev(`
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      if (!window.StipsUpdates) return { none: true };
      if (!StipsUpdates.version()) window.__stipsPlusWeb = '1.0.0'; // the test page as the add-on: no manifest to read
      StipsUpdates.whatsNew(true);
      await wait(400);
      const card = document.querySelector('.stx-up-card');
      const items = card ? card.querySelectorAll('.stx-up-list li').length : 0;
      const want = StipsUpdateFormat.story(StipsUpdates.version()).flatMap((s) => s.notes).filter((n) => n[3]).length;
      const list = card && card.querySelector('.stx-up-list');
      if (list) for (let y = 0; y <= list.scrollHeight; y += 200) (list.scrollTop = y), await wait(60);
      const pics = card ? [...card.querySelectorAll('.stx-up-pic')].filter((p) => p.firstChild && p.offsetHeight > 60).length : 0;
      if (list) list.scrollTop = 0;
      return { items, want, pics, title: card && card.querySelector('.stx-up-title').textContent };`);
    check(!up.none && up.items >= 3 && up.title === 'מה חדש בסטיפס++' && up.pics === up.want, "the what's new card, with a live picture of each big feature", up);
    await b.shotOf(path.join(SHOTS, '09-whats-new.png'), '.stx-up-card');
    const up2 = await b.ev(`
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      document.querySelector('.stx-up-ok').click();
      await wait(350);
      const closed = !document.querySelector('.stx-up-scrim');
      localStorage.setItem('stipsPlusUpdateCheck', JSON.stringify({ at: Date.now(), version: '9.9.9', apk: null, page: 'https://github.com/MIC986/Stips-Plus/releases/tag/v9.9.9' }));
      localStorage.removeItem('stipsPlusUpdateSkip');
      await StipsUpdates.check(false);
      await wait(400);
      const bar = document.querySelector('.stx-up-bar');
      const r = { closed, bar: !!bar, text: bar && bar.textContent };
      if (bar) {
        bar.querySelector('.stx-up-later').click();
        await wait(350);
        r.later = !document.querySelector('.stx-up-bar');
        await StipsUpdates.check(false);
        await wait(300);
        r.quiet = !document.querySelector('.stx-up-bar');
      }
      localStorage.removeItem('stipsPlusUpdateCheck');
      return r;`);
    if (MODE === 'userscript') check(up2.closed && !up2.bar, 'the userscript updates through its manager: no bar', up2);
    else check(up2.closed && up2.bar && /9\.9\.9/.test(up2.text) && up2.later && up2.quiet, 'a bar for a new version; "later" keeps it away for a day', up2);

    console.log('— updating from the app: one window until Android asks');
    const upf = await b.ev(`
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const realHost = window.StipsPlusHost;
      const told = [];
      window.StipsPlusHost = { kind: 'app', device: { samsung: true, sdk: 34 }, tell: (m) => told.push(m.t) };
      localStorage.removeItem('stipsPlusInstallOk');
      const title = () => document.querySelector('.stx-up-flow .stx-up-title').textContent;
      const acts = () => Array.from(document.querySelectorAll('.stx-up-flow .stx-up-actions button')).map((x) => x.dataset.act).join(',');
      const send = (st) => window.dispatchEvent(new CustomEvent('stx:update-status', { detail: st }));
      StipsUpdates.install({ version: '9.9.9', apk: 'https://github.com/MIC986/Stips-Plus/releases/download/v9.9.9/stips-plus-9.9.9.apk' });
      await wait(300);
      const r = { first: title(), firstActs: acts() };
      document.querySelector('.stx-up-flow').click(); // a tap on the dark part
      await wait(250);
      r.stays = !!document.querySelector('.stx-up-flow');
      document.querySelector('.stx-up-flow [data-act=go]').click();
      r.dl = title();
      r.dlActs = acts();
      send('asking'); r.asking = title();
      send('cancelled'); r.cancelled = title(); r.cancelActs = acts();
      document.querySelector('.stx-up-flow [data-act=settings]').click();
      document.querySelector('.stx-up-flow [data-act=go]').click();
      r.told = told.join(',');
      send('same');
      document.querySelector('.stx-up-flow [data-act=close]').click();
      await wait(300);
      r.closed = !document.querySelector('.stx-up-flow');
      // not a Samsung: straight to downloading
      window.StipsPlusHost = { kind: 'app', device: { samsung: false, sdk: 34 }, tell: (m) => told.push(m.t) };
      StipsUpdates.install({ version: '9.9.9', apk: 'https://github.com/MIC986/Stips-Plus/releases/download/v9.9.9/stips-plus-9.9.9.apk' });
      await wait(100);
      r.other = title();
      send('failed'); document.querySelector('.stx-up-flow [data-act=close]').click();
      await wait(300);
      window.StipsPlusHost = realHost;
      localStorage.removeItem('stipsPlusUpdating');
      return r;`);
    check(upf.first === 'לפני העדכון' && upf.firstActs === 'settings,go' && upf.stays, 'on a Galaxy phone: Auto Blocker first; a tap on the dark part does nothing', upf);
    check(upf.dl === 'מוריד את העדכון…' && upf.dlActs === '' && upf.asking === 'Android שואל אם להתקין', 'downloading, with nothing to tap, then Android asks', upf);
    check(upf.cancelled === 'ההתקנה בוטלה' && upf.cancelActs === 'settings,go' && upf.told === 'update,security-settings,update', 'cancelled: the settings and "try again"', upf);
    check(upf.closed && upf.other === 'מוריד את העדכון…', 'another phone goes straight to downloading', upf);

    console.log('— settings: updates');
    const su = await b.ev(`
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      StipsSettingsUi.open();
      await wait(400);
      const sec = document.querySelector('.stx-s-sec[data-sec=updates]');
      const r = { rows: sec ? Array.from(sec.querySelectorAll('.stx-s-row')).map((x) => x.dataset.key || 'version').join(',') : null, btn: !!(sec && sec.querySelector('[data-act=check-updates]')) };
      StipsSettings.set('whatsNewPopup', false);
      localStorage.setItem('stipsPlusSeenVersion', '0.0.1');
      StipsUpdates.whatsNew(false);
      await wait(300);
      r.noPopup = !document.querySelector('.stx-up-list');
      StipsSettings.set('whatsNewPopup', true);
      StipsSettingsUi.close();
      await wait(300);
      return r;`);
    check(su.rows === 'version,updateCheck,whatsNewPopup' && su.btn, 'the updates section: version with "check now", and the two switches', su);
    check(su.noPopup, 'with "what\'s new" off, no window after an update', su);

    console.log('— settings: saving and restoring settings (on your account)');
    const sy = await b.ev(`
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const until = async (f, ms) => { const end = Date.now() + ms; while (Date.now() < end) { const v = f(); if (v) return v; await wait(100); } return null; };
      StipsSettingsUi.open();
      await wait(400);
      const row = document.querySelector('.stx-s-sec[data-sec=sync] [data-act=sync]');
      const r = { row: !!row };
      if (row) {
        row.click();
        const me = await until(() => document.querySelector('.stx-sy-me'), 4000);
        r.me = me ? me.querySelector('.stx-sy-tag').textContent : null;
        r.save = !!(me && me.querySelector('[data-act=save]'));
        const foot = document.querySelector('.stx-sy-foot');
        r.foot = !!foot && /בלי סיסמאות/.test(foot.textContent);
        r.popped = StipsSync.popView();
        await wait(300);
        r.gone = !document.querySelector('.stx-sy-me');
      }
      StipsSettingsUi.close();
      await wait(300);
      return r;`);
    check(sy.row && sy.me === 'המכשיר הזה' && sy.save, 'the page opens with this device and "save to the account"', sy);
    check(sy.foot, 'it says passwords and personal details are never saved', sy);
    check(sy.popped && sy.gone, 'back closes it', sy);

    console.log('— the welcome (the app shows it the first time)');
    const ob = await b.ev(`
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      if (!window.StipsOnboarding) return { none: true };
      const theme0 = StipsSettings.get('theme');
      StipsOnboarding.open();
      await wait(450);
      const pages = [];
      let bg = '';
      for (let i = 0; i < 4; i++) {
        const r = document.querySelector('.stx-ob');
        pages.push(r.getAttribute('data-page'));
        if (pages[i] === 'theme') {
          const before = getComputedStyle(r).backgroundColor;
          r.querySelector('.stx-tc[data-id="' + (theme0 === 'midnight' ? 'cream' : 'midnight') + '"]').click();
          await wait(450);
          bg = before + ' -> ' + getComputedStyle(r).backgroundColor;
        }
        if (i < 3) { r.querySelector('.stx-ob-next').click(); await wait(450); }
      }
      const r = document.querySelector('.stx-ob');
      const out = { pages: pages.join(','), bg, leftOver: r.querySelectorAll('.stx-ob-page').length, last: r.querySelector('.stx-ob-next').textContent, signedIn: !!r.querySelector('.stx-ob-me'), steps: r.querySelectorAll('.stx-ob-dots .stx-on').length, title: r.querySelector('.stx-ob-title').textContent };
      r.querySelector('.stx-ob-next').click();
      await wait(450);
      out.closed = !document.querySelector('.stx-ob');
      out.flag = localStorage.getItem('stipsPlusOnboarded');
      StipsSettings.set('theme', theme0);
      return out;`);
    if (!ob.none) {
      check(ob.pages === 'hello,theme,settings,account' && ob.leftOver === 1 && ob.steps === 1 && ob.title === 'חשבון סטיפס', 'the welcome goes through its four pages', ob);
      const [b0, b1] = ob.bg.split(' -> ');
      check(b0 && b1 && b0 !== b1, 'picking a theme changes the welcome itself', ob);
      check(ob.signedIn && ob.last === 'סיום' && ob.closed && ob.flag === '1', 'signed in, the last page says so; it closes and is not shown again', ob);
    }

    console.log('— GIFs as pictures in the box (before sending)');
    await b.ev(`const ta = document.querySelector('#answer-form textarea'); ta.value = ''; ta.dispatchEvent(new Event('input', { bubbles: true })); return 1`);
    await sleep(200);
    const r1 = await b.ev(`
      const ta = document.querySelector('#answer-form textarea');
      ta.focus();
      ta.value = 'שלום';
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      StipsGifs.gifFromOutside('https://media.giphy.com/media/HYhn2apjEJhOCIOibB/giphy.gif', 'חתול');
      await new Promise((r) => setTimeout(r, 400));
      const ed = document.querySelector('#answer-form .stx-rb');
      return { ed: !!ed, chips: ed ? ed.querySelectorAll('.stx-rb-chip img').length : 0, text: ed ? ed.textContent.replace(/\u200b/g, '') : '', hidden: ta.classList.contains('stx-rb-hidden'), value: ta.value, strip: getComputedStyle(document.querySelector('#answer-form .stx-gf-strip')).display };`);
    check(r1.ed && r1.chips === 1 && r1.text === 'שלום' && r1.hidden && r1.strip === 'none', 'the GIF shows as a picture in the box, not as its text', r1);
    check(/^שלום\nגיף: חתול\nhttps:\/\/media\.giphy\.com/.test(r1.value), "Stips's box still holds the full text that is sent", r1.value);
    const r2 = await b.ev(`
      const ed = document.querySelector('#answer-form .stx-rb');
      ed.focus();
      const sel = getSelection(); sel.removeAllRanges(); const rg = document.createRange(); rg.selectNodeContents(ed); rg.collapse(false); sel.addRange(rg);
      document.execCommand('insertText', false, 'עוד טקסט');
      await new Promise((r) => setTimeout(r, 100));
      return document.querySelector('#answer-form textarea').value;`);
    check(/HYhn2apjEJhOCIOibB\/giphy\.gif\nעוד טקסט$/.test(r2), 'typing after it goes on a line of its own after the GIF', r2);
    await b.shotOf(path.join(SHOTS, '08-rich-box.png'), '#answer-form', 6);
    const r3 = await b.ev(`
      document.querySelector('#answer-form .stx-rb-x').click();
      await new Promise((r) => setTimeout(r, 200));
      const ta = document.querySelector('#answer-form textarea');
      return { value: ta.value, ed: !!document.querySelector('#answer-form .stx-rb'), hidden: ta.classList.contains('stx-rb-hidden'), h: ta.offsetHeight, need: (() => { const c = ta.cloneNode(); c.removeAttribute('style'); c.style.height = 'auto'; c.value = ta.value; ta.after(c); const n = c.scrollHeight; c.remove(); return n; })() };`);
    check(r3.value === 'שלום\nעוד טקסט' && !r3.ed && !r3.hidden, 'its × takes it out, and the box is Stips\'s own again', r3);
    check(r3.h <= r3.need + 4, 'no empty space left where the GIF was (the box is as tall as its text)', r3);
    await b.ev(`const ta = document.querySelector('#answer-form textarea'); ta.value = ''; ta.dispatchEvent(new Event('input', { bubbles: true })); return 1`);

    console.log('— polls: "הוספת סקר" in the question form\'s menu');
    const PF = require('../../src/poll-format.js');
    await b.ev(`const t = document.getElementById('ask-title'); t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })); return 1`);
    const openMenu = `const t = document.querySelector('#ask-form .item-actions'); t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); t.click(); return 1`;
    await b.ev(openMenu);
    check(await b.waitFor('document.querySelector(".mat-menu-panel .stx-poll-mi")', 3000), 'the menu has a poll item');
    const mi = await b.ev(`const m = document.querySelector('.stx-poll-mi'); const shown = Array.from(m.querySelectorAll('span')).filter((s) => getComputedStyle(s).display !== 'none').map((s) => s.textContent).join(''); return { text: shown, icon: m.querySelector('mat-icon').textContent, after: m.previousElementSibling && m.previousElementSibling.id, cls: m.classList.contains('mat-menu-item'), dir: m.getAttribute('dir') }`);
    check(mi.text === 'הוספת סקר' && mi.icon === 'poll' && mi.after === 'mi-link' && mi.cls && mi.dir === 'rtl', 'like Stips\'s own items, after "צירוף קישור"', mi);
    await b.ev(`document.querySelector('.stx-poll-mi').click(); return 1`);
    check(await b.waitFor('document.querySelector(".stx-poll-back.stx-show .stx-poll-dialog")', 2000), 'it opens the poll editor');
    const d0 = await b.ev(`return { menu: !!document.querySelector('.mat-menu-panel'), title: document.querySelector('.stx-poll-dtitle').textContent, rows: document.querySelectorAll('.stx-poll-orow').length, focus: document.activeElement && document.activeElement.className, del: document.querySelector('.stx-poll-del').hidden }`);
    check(!d0.menu && d0.title === 'הוספת סקר' && d0.rows === 2 && /stx-poll-qin/.test(d0.focus) && d0.del, 'the menu closes; a new poll: two empty options, the question first', d0);
    const fill = (sel, v) => `{ const n = ${sel}; n.value = ${JSON.stringify(v)}; n.dispatchEvent(new Event('input', { bubbles: true })); }`;
    await b.ev(fill(`document.querySelector('.stx-poll-qin')`, 'מה המשקה האהוב עליכם?') + fill(`document.querySelectorAll('.stx-poll-oin')[0]`, 'קפה') + fill(`document.querySelectorAll('.stx-poll-oin')[1]`, 'תה') + `
      document.querySelector('.stx-poll-add').click();` + fill(`document.querySelectorAll('.stx-poll-oin')[2]`, 'שוקו') + `return 1`);
    const opts = () => b.ev(`return Array.from(document.querySelectorAll('.stx-poll-oin')).map((i) => i.value).join('|')`);
    check((await opts()) === 'קפה|תה|שוקו', 'options are added', await opts());
    await b.ev(`const g = document.querySelectorAll('.stx-poll-grip')[2]; g.focus(); g.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); return 1`);
    check((await opts()) === 'קפה|שוקו|תה', 'reordered with the keyboard (arrows on the handle)', await opts());
    const dragged = await b.ev(`
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const rows = document.querySelectorAll('.stx-poll-orow'), g = rows[0].querySelector('.stx-poll-grip');
      const y0 = g.getBoundingClientRect().top + 10, h = rows[0].offsetHeight;
      const ev = (type, y) => g.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: 20, clientY: y, isPrimary: true }));
      ev('pointerdown', y0); await wait(30);
      for (let k = 1; k <= 8; k++) { ev('pointermove', y0 + (h * 2.2 * k) / 8); await wait(16); }
      ev('pointerup', y0 + h * 2.2); await wait(60);
      return Array.from(document.querySelectorAll('.stx-poll-oin')).map((i) => i.value).join('|') + (document.querySelector('.stx-poll-dragging') ? ' (still dragging)' : '');`);
    check(dragged === 'שוקו|תה|קפה', 'reordered by dragging the handle (touch)', dragged);
    await b.ev(`document.querySelectorAll('.stx-poll-segb')[1].click(); return 1`);
    await sleep(80);
    const pvw = await b.ev(`return { checked: document.querySelectorAll('.stx-poll-segb')[1].getAttribute('aria-checked'), boxes: document.querySelectorAll('.stx-poll-prev .stx-poll input[type=checkbox]').length, q: document.querySelector('.stx-poll-prev .stx-poll-q').textContent }`);
    check(pvw.checked === 'true' && pvw.boxes === 3 && pvw.q === 'מה המשקה האהוב עליכם?', 'several answers: the preview has check boxes', pvw);
    await b.shot(path.join(SHOTS, '08-poll-editor.png'), { x: 380, y: await b.ev('return scrollY'), width: 520, height: 900 });
    await b.ev(`document.querySelectorAll('.stx-poll-ptab')[1].click(); return 1`);
    await sleep(80);
    const plain = await b.ev(`return document.querySelector('.stx-poll-plain').textContent`);
    check(plain === PF.build({ question: 'מה המשקה האהוב עליכם?', options: ['שוקו', 'תה', 'קפה'], multi: true }) && plain.startsWith('מהות: סקר\n\n'), 'and how it reads without Stips++ (starts with "מהות: סקר")', plain);
    // the purpose (optional): right under "מהות: סקר"
    const whyField = await b.ev(`const w = document.querySelector('.stx-poll-win'); return w ? { label: w.closest('label').querySelector('.stx-poll-label').textContent, hint: w.closest('label').querySelector('.stx-poll-whint').textContent } : null`);
    check(whyField && /לא חובה/.test(whyField.label) && /פחות צפויה להימחק/.test(whyField.hint), 'an optional "מטרת הסקר" field, saying it makes removal less likely', whyField);
    await b.ev(fill(`document.querySelector('.stx-poll-win')`, 'רוצה לדעת מה להגיש באירוע') + 'return 1');
    await sleep(80);
    const plainWhy = await b.ev(`return document.querySelector('.stx-poll-plain').textContent`);
    check(plainWhy.startsWith('מהות: סקר\nמטרת הסקר: רוצה לדעת מה להגיש באירוע\n\nמה המשקה'), 'the purpose goes right under "מהות: סקר"', plainWhy);
    await b.ev(`document.querySelectorAll('.stx-poll-ptab')[0].click(); return 1`);
    await sleep(80);
    check((await b.ev(`const n = document.querySelector('.stx-poll-prev .stx-poll-why'); return n && n.textContent`)) === 'רוצה לדעת מה להגיש באירוע', 'and shows under the question with Stips++');
    await b.ev(fill(`document.querySelector('.stx-poll-win')`, '') + 'return 1');
    await b.ev(`document.querySelectorAll('.stx-poll-segb')[0].click(); document.querySelectorAll('.stx-poll-ptab')[0].click(); return 1`);
    await b.ev(fill(`document.querySelector('.stx-poll-qin')`, '') + `document.querySelector('.stx-poll-save').click(); return 1`);
    await sleep(80);
    check((await b.ev(`return document.querySelector('.stx-poll-err').textContent`)) === 'צריך לכתוב את שאלת הסקר', 'no question: it says so, and stays open');
    await b.ev(fill(`document.querySelector('.stx-poll-qin')`, 'מה המשקה האהוב עליכם?') + `document.querySelector('.stx-poll-save').click(); return 1`);
    check(await b.waitFor('!document.querySelector(".stx-poll-back") && document.querySelector("#ask-form .stx-poll-att")', 3000), 'saved: the editor closes, a card shows the poll');
    const POLL_A = { question: 'מה המשקה האהוב עליכם?', options: ['שוקו', 'תה', 'קפה'], multi: false };
    const saved = await b.ev(`const box = document.querySelector('#ask-form textarea[name=textContent]'); const card = document.querySelector('#ask-form .stx-poll-att'); return { title: document.getElementById('ask-title').value, text: box.value, before: (() => { let n = card.nextElementSibling; while (n && n !== box && /stx-/.test(n.className)) n = n.nextElementSibling; return n === (box.closest('.line') || box); })(), q: card.querySelector('.stx-poll-att-q').textContent, opts: card.querySelectorAll('li').length }`);
    check(saved.title === 'מה המשקה האהוב עליכם?', 'an empty title gets the poll\'s question (so the details box shows up)', saved);
    check(saved.text === PF.build(POLL_A), 'the poll goes into the details, as text', saved);
    check(saved.before && saved.q === POLL_A.question && saved.opts === 3, 'the card is above the details box', saved);
    await b.shotOf(path.join(SHOTS, '09-poll-card.png'), '#ask-form');
    await b.ev(openMenu);
    await b.waitFor('document.querySelector(".mat-menu-panel .stx-poll-mi")', 3000);
    const mi2 = await b.ev(`const m = document.querySelector('.stx-poll-mi'); return Array.from(m.querySelectorAll('span')).filter((s) => getComputedStyle(s).display !== 'none').map((s) => s.textContent).join('')`);
    check(mi2 === 'עריכת סקר', 'with a poll the item says "עריכת סקר"', mi2);
    await b.ev(`document.querySelector('.stx-poll-mi').click(); return 1`);
    await b.waitFor('document.querySelector(".stx-poll-dialog")', 2000);
    const d1 = await b.ev(`return { title: document.querySelector('.stx-poll-dtitle').textContent, q: document.querySelector('.stx-poll-qin').value, opts: Array.from(document.querySelectorAll('.stx-poll-oin')).map((i) => i.value).join('|'), del: !document.querySelector('.stx-poll-del').hidden }`);
    check(d1.title === 'עריכת סקר' && d1.q === POLL_A.question && d1.opts === 'שוקו|תה|קפה' && d1.del, 'editing: the poll as it is', d1);
    await b.ev(`document.querySelectorAll('.stx-poll-segb')[1].click(); document.querySelector('.stx-poll-save').click(); return 1`);
    await b.waitFor('!document.querySelector(".stx-poll-back")', 2000);
    await b.ev(`const box = document.querySelector('#ask-form textarea[name=textContent]'); box.value = box.value + '\\n\\nאני שואל כי אני סקרן'; box.dispatchEvent(new Event('input', { bubbles: true })); return 1`);
    await sleep(300);
    const pollEd = await b.ev(`return { text: document.querySelector('#ask-form textarea[name=textContent]').value, kind: document.querySelector('#ask-form .stx-poll-att .stx-poll-kind').textContent }`);
    check(pollEd.text === PF.build(Object.assign({}, POLL_A, { multi: true })) + '\n\nאני שואל כי אני סקרן' && /כמה/.test(pollEd.kind), 'saved as several answers; text after the poll stays its own', pollEd);
    await b.ev(`document.querySelector('#ask-form .stx-poll-att-edit').click(); return 1`);
    await b.waitFor('document.querySelector(".stx-poll-dialog")', 2000);
    await b.ev(`document.querySelector('.stx-poll-del').click(); return 1`);
    await b.waitFor('!document.querySelector(".stx-poll-back")', 2000);
    const rm = await b.ev(`return { text: document.querySelector('#ask-form textarea[name=textContent]').value, card: !!document.querySelector('#ask-form .stx-poll-att') }`);
    check(rm.text === 'אני שואל כי אני סקרן' && !rm.card, '"הסרת הסקר": the poll goes, the rest of the details stay', rm);
    await b.ev(`const t = document.getElementById('ask-title'); t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })); return 1`);

    console.log('— polls: voting in a question (one choice)');
    await b.go('http://stips.co.il:' + PORT + '/ask/910/x');
    check(await b.waitFor('document.querySelector(".page-item-card .text-content .stx-poll")', 6000), 'the question shows its poll');
    const pq = await b.ev(`
      const sec = document.querySelector('.page-item-card .text-content > section'), v = sec.querySelector('.stx-poll');
      return { src: sec.querySelector('.stx-poll-src[hidden]').textContent.startsWith('מהות: סקר'), seen: sec.innerText.replace(v.innerText, ''), radios: v.querySelectorAll('input[type=radio]').length,
        q: v.querySelector('.stx-poll-q').textContent, pct: Array.from(v.querySelectorAll('.stx-poll-pct')).map((p) => p.textContent).join('|'), count: v.querySelector('.stx-poll-count').textContent, go: !!v.querySelector('.stx-poll-go') }`);
    check(pq.src && !/מהות|סטיפס\+\+/.test(pq.seen) && /תודה לכל מי שעונה!/.test(pq.seen), 'the poll\'s text is out of sight; the rest of the details show', pq);
    check(pq.radios === 3 && pq.q === 'איזו שפה הכי כדאי ללמוד ראשונה?' && !pq.go, 'one choice: radio buttons, no button', pq);
    check(pq.pct === '75%|25%|0%' && pq.count === '4 הצבעות', 'results from the answers: one vote a person, anonymous ones count, other answers don\'t', pq);
    const sentBefore = (await (await fetch('http://127.0.0.1:' + PORT + '/__sent')).json()).length;
    const pollPick = (i) => b.ev(`document.querySelectorAll('.page-item-card .stx-poll input')[${i}].click(); return 1`);
    const ans = () => b.ev(`const t = document.querySelector('#answer-form textarea'); return { v: t.value, focus: document.activeElement === t, caret: t.selectionStart }`);
    await pollPick(1);
    await sleep(250);
    let pa1 = await ans();
    check(pa1.v === 'ג׳אווהסקריפט\n' && pa1.focus && pa1.caret === pa1.v.length, 'picking an option writes it into the answer box, with a new line to say more', pa1);
    check(await b.ev(`return document.querySelector('.page-item-card .stx-poll-hint').classList.contains('stx-show')`), 'and says so under the poll');
    await b.ev(`const t = document.querySelector('#answer-form textarea'); t.value = 'ג׳אווהסקריפט\\nכי ככה'; t.dispatchEvent(new Event('input', { bubbles: true })); return 1`);
    await pollPick(2);
    await sleep(250);
    pa1 = await ans();
    check(pa1.v === 'C++\nכי ככה' && pa1.caret === 4, 'picking another one replaces it; what was written after stays', pa1);
    const sentNow = (await (await fetch('http://127.0.0.1:' + PORT + '/__sent')).json()).length;
    check(sentNow === sentBefore, 'nothing is sent: the answer is yours to send', sentNow - sentBefore);
    await b.shotOf(path.join(SHOTS, '10-poll.png'), '.page-item-card');
    await b.ev(`localStorage.setItem('stipsPlusMentionInbox', JSON.stringify({ me: { id: 41 } })); StipsPoll.refresh(); return 1`);
    const mine = await b.ev(`const v = document.querySelector('.page-item-card .stx-poll'); return { mine: Array.from(v.querySelectorAll('.stx-poll-opt')).map((r) => r.classList.contains('stx-poll-mine') ? 1 : 0).join(''), count: v.querySelector('.stx-poll-count').textContent }`);
    check(mine.mine === '100' && /הצבעת/.test(mine.count), 'your own vote is marked (your first answer that is a vote)', mine);
    await b.ev(`localStorage.setItem('stipsPlusMentionInbox', JSON.stringify({ me: { id: 77 } })); StipsPoll.refresh(); const t = document.querySelector('#answer-form textarea'); t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })); return 1`);
    await b.ev(`StipsSettings.set('polls', false); return 1`);
    check(await b.waitFor('!document.querySelector(".stx-poll") && /מהות: סקר/.test(document.querySelector(".page-item-card .text-content > section").textContent) && !document.querySelector(".stx-poll-src")', 3000), 'with polls off, the question is plain text again');
    await b.ev(`StipsSettings.set('polls', true); return 1`);
    check(await b.waitFor('document.querySelector(".page-item-card .stx-poll")', 3000), 'and back on');

    console.log('— polls: publishing the results (your own question)');
    await sleep(400);
    check(!(await b.ev(`return !!document.querySelector('.page-item-card .stx-poll-pub')`)), 'someone else\'s question: no button');
    // the asker's link is you (77); a change in the page so the add-on looks again
    await b.ev(`document.querySelector('.page-item-card .bottom .item-profile a').setAttribute('href', '/profile/77'); document.querySelector('.page-item-card .bottom').appendChild(document.createElement('i')); return 1`);
    check(await b.waitFor('document.querySelector(".page-item-card .bottom > .stx-poll-pub")', 3000), 'your question: a "פרסום תוצאות" button in the row with the pin');
    const pubAt = await b.ev(`const x = document.querySelector('.page-item-card .bottom > .stx-poll-pub'); return { next: x.nextElementSibling && x.nextElementSibling.className, label: x.getAttribute('aria-label') }`);
    check(/stx-ex-btn|pin-area/.test(pubAt.next) && pubAt.label === 'פרסום תוצאות הסקר בתשובה', 'beside the export and pin buttons', pubAt);
    const sentPub = (await (await fetch('http://127.0.0.1:' + PORT + '/__sent')).json()).length;
    await b.ev(`document.querySelector('.stx-poll-pub').click(); return 1`);
    await b.waitFor(`document.querySelector('#answer-form textarea').value.startsWith('${PF.RES_HEAD}')`, 3000);
    const pubText = await b.ev(`return document.querySelector('#answer-form textarea').value`);
    const pubRes = PF.parseResults(pubText);
    check(pubRes && pubRes.question === 'איזו שפה הכי כדאי ללמוד ראשונה?' && pubRes.counts.join('|') === '3|1|0' && pubRes.voters === 4 && /עד עכשיו הצביעו 4 אנשים/.test(pubText) && /עדיין פתוח/.test(pubText), 'it writes the results into the answer box, as plain text: each option, how many, the share, how many voted, still open', pubText);
    check((await (await fetch('http://127.0.0.1:' + PORT + '/__sent')).json()).length === sentPub, 'nothing is sent: you send it yourself');
    // a results answer in the list shows as a card
    await b.ev(`const a = document.querySelector('#answers app-item').cloneNode(true); a.querySelector('.content > section').textContent = document.querySelector('#answer-form textarea').value; a.id = 'res-ans'; document.getElementById('answers').appendChild(a); return 1`);
    check(await b.waitFor('document.querySelector("#res-ans .stx-poll-res")', 3000), 'a results answer shows as a results card');
    const rc = await b.ev(`const c = document.querySelector('#res-ans .stx-poll-res'); return { badge: c.querySelector('.stx-poll-badge').textContent, kind: c.querySelector('.stx-poll-kind').textContent, pct: Array.from(c.querySelectorAll('.stx-poll-pct')).map((p) => p.textContent).join('|'), inputs: c.querySelectorAll('input').length, open: c.querySelector('.stx-poll-open').textContent, src: c.parentNode.querySelector('.stx-poll-src[hidden]') && c.parentNode.querySelector('.stx-poll-src').textContent.startsWith('${PF.RES_HEAD}') }`);
    check(rc.badge === 'תוצאות הסקר' && rc.kind === 'הצביעו 4 אנשים' && rc.pct === '75%|25%|0%' && !rc.inputs && /עדיין פתוח/.test(rc.open) && /להצבעה/.test(rc.open) && rc.src, 'the card: results, how many voted, that it is still open, and a button to vote', rc);
    const live0 = await b.ev(`return document.querySelector('.page-item-card .stx-poll-count').textContent`);
    check(live0 === '4 הצבעות', 'the results answer is not counted as a vote', live0);
    await b.shotOf(path.join(SHOTS, '10b-poll-results.png'), '#res-ans');
    await b.ev(`document.getElementById('res-ans').remove(); const t = document.querySelector('#answer-form textarea'); t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })); return 1`);

    console.log('— polls: several answers');
    await b.go('http://stips.co.il:' + PORT + '/ask/911/x');
    check(await b.waitFor('document.querySelector(".page-item-card .stx-poll")', 6000), 'the question shows its poll');
    const pm = await b.ev(`const v = document.querySelector('.page-item-card .stx-poll'); return { boxes: v.querySelectorAll('input[type=checkbox]').length, pct: Array.from(v.querySelectorAll('.stx-poll-pct')).map((p) => p.textContent).join('|'), go: v.querySelector('.stx-poll-go').disabled }`);
    check(pm.boxes === 4 && pm.go, 'check boxes, and a "בחירה" button (nothing picked yet)', pm);
    check(pm.pct === '33%|33%|100%|0%', 'results: options on lines of their own, or with commas', pm);
    await b.ev(`const i = document.querySelectorAll('.page-item-card .stx-poll input'); i[0].click(); i[2].click(); return 1`);
    const go = await b.ev(`const g = document.querySelector('.page-item-card .stx-poll-go'); return { dis: g.disabled, text: g.textContent }`);
    check(!go.dis && go.text === 'בחירה (2)', 'two picked: the button says so', go);
    const boxBefore = await b.ev(`return document.querySelector('#answer-form textarea').value`);
    check(boxBefore === '', 'ticking alone doesn\'t touch the answer box', boxBefore);
    await b.ev(`document.querySelector('.page-item-card .stx-poll-go').click(); return 1`);
    await sleep(250);
    const a2 = await ans();
    check(a2.v === 'אינסטגרם\nיוטיוב\n' && a2.focus, '"בחירה": each option on its own line, then a line to say more', a2);
    await b.shotOf(path.join(SHOTS, '11-poll-multi.png'), '.page-item-card');
    await b.ev(`const t = document.querySelector('#answer-form textarea'); t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })); return 1`);

    console.log('— ratings: picking a score, and the results');
    {
      const RF = require('../../src/rating-format.js');
      await b.go('http://stips.co.il:' + PORT + '/ask/912/x');
      const V = '.page-item-card .text-content .stx-rate';
      check(await b.waitFor(`document.querySelector('${V} .stx-rate-avg') && document.querySelector('${V} .stx-rate-avg').textContent === '8'`, 6000), 'the question shows its rating, with the average of the answers');
      const rq = await b.ev(`const v = document.querySelector('${V}'), sec = v.closest('section'); return { seen: sec.innerText.replace(v.innerText, ''), cols: v.querySelectorAll('.stx-rate-col').length, foot: v.querySelector('.stx-rate-foot').textContent, chips: [...document.querySelectorAll('#answers .stx-rate-chip')].map((c) => c.textContent.replace(/\\s/g, '')).join('|'), poll: !!document.querySelector('.stx-poll') }`);
      check(!/מהות|סטיפס\+\+/.test(rq.seen) && /תודה לכל מי שמדרג!/.test(rq.seen) && rq.cols === 10 && /3 דירוגים/.test(rq.foot) && !rq.poll, 'its text is out of sight, ten scores, one rating a person', rq);
      await b.ev(`document.querySelectorAll('${V} .stx-rate-col')[7].click(); return 1`);
      await sleep(250);
      const ra = await ans();
      check(/^([38])\/10\n$/.test(ra.v) && ra.focus && ra.caret === ra.v.length, 'a score goes into the answer box, with a new line to say more', ra);
      const first = ra.v[0];
      await b.ev(`const t = document.querySelector('#answer-form textarea'); t.value = '${first}/10\\nכי ככה'; t.dispatchEvent(new Event('input', { bubbles: true })); document.querySelectorAll('${V} .stx-rate-col')[8].click(); return 1`);
      await sleep(250);
      const rb = await ans();
      check(/^[29]\/10\nכי ככה$/.test(rb.v), 'another score replaces it; the explanation stays', rb);
      await b.shotOf(path.join(SHOTS, '11b-rating.png'), '.page-item-card');
      // your own question: the results, as an answer
      await b.ev(`document.querySelector('.page-item-card .bottom .item-profile a').setAttribute('href', '/profile/77'); document.querySelector('.page-item-card .bottom').appendChild(document.createElement('i')); return 1`);
      check(await b.waitFor('document.querySelector(".page-item-card .bottom > .stx-rate-pub")', 3000), 'your question: a button that writes the results');
      await b.ev(`const t = document.querySelector('#answer-form textarea'); t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('.stx-rate-pub').click(); return 1`);
      await b.waitFor(`document.querySelector('#answer-form textarea').value.startsWith('${RF.RES_HEAD}')`, 3000);
      const rt = await b.ev(`return document.querySelector('#answer-form textarea').value`);
      const rr = RF.parseResults(rt);
      check(rr && rr.res.avg === 8 && rr.res.count === 3 && rr.subject === 'הציור שלי', 'the results, as plain text', rt);
      await b.ev(`const a = document.querySelector('#answers app-item').cloneNode(true); a.querySelector('.content > section').textContent = document.querySelector('#answer-form textarea').value; a.id = 'res-rate'; document.getElementById('answers').appendChild(a); return 1`);
      check(await b.waitFor('document.querySelector("#res-rate .stx-rate-res")', 3000), 'a results answer shows as a results card');
      await b.shotOf(path.join(SHOTS, '11c-rating-results.png'), '#res-rate');
      await b.ev(`StipsSettings.set('ratings', false); return 1`);
      check(await b.waitFor('!document.querySelector(".stx-rate") && /הדירוג נוסף באמצעות/.test(document.querySelector(".page-item-card .text-content > section").textContent)', 3000), 'with ratings off, the question is plain text again');
      await b.ev(`StipsSettings.set('ratings', true); return 1`);
      check(await b.waitFor(`document.querySelector('${V}')`, 3000), 'and back on');
      // the second page of the answers never comes
      await b.go('http://stips.co.il:' + PORT + '/ask/913/x');
      check(await b.waitFor(`document.querySelector('${V} .stx-rate-retry')`, 8000), 'not every answer could be read: it says so, with a way to try again');
      const rp = await b.ev(`const v = document.querySelector('${V}'); return { foot: v.querySelector('.stx-rate-foot').textContent, avg: (v.querySelector('.stx-rate-avg') || {}).textContent }`);
      check(!/^\d/.test(rp.avg || '') || /חלק|עד כה|מתוך/.test(rp.foot), 'and a part is not shown as the result', rp);
      await b.shotOf(path.join(SHOTS, '11d-rating-partial.png'), '.page-item-card');
    }
    await b.go(URL0);
    await b.waitFor('document.body.hasAttribute("data-ready")');

    console.log('— phone (375px)');
    await b.size(375, 760, true);
    await b.go(URL0);
    await b.waitFor('document.querySelectorAll("#answers app-item .time .stx-time").length === 5');
    await b.waitFor('document.querySelector("#ask-form .stx-limit")');
    const over = await b.ev(`
      const r = (n) => n.getBoundingClientRect();
      const lim = document.querySelector('#ask-form .stx-limit'), send = document.querySelector('#ask-form .form-user-profile .user-nickname');
      const a = r(lim), s = r(send);
      const overlap = !(a.right <= s.left || a.left >= s.right || a.bottom <= s.top || a.top >= s.bottom);
      const wide = Array.from(document.querySelectorAll('.stx-time')).some((n) => r(n).right > innerWidth || r(n).left < 0);
      return { overlap, wide };`);
    check(!over.overlap && !over.wide, 'nothing overlaps the send button or leaves the screen', over);
    await b.shot(path.join(SHOTS, '06-phone-times.png'), { x: 0, y: 40, width: 375, height: 700 });
    await b.shotOf(path.join(SHOTS, '07-phone-limit.png'), '#ask-form', 0);

    console.log('— phone: GIFs in the box, then taken out (no empty space)');
    const sp = await b.ev(`
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const ta = document.querySelector('#answer-form textarea');
      const need = () => { const c = ta.cloneNode(); c.removeAttribute('style'); c.className = ''; c.value = ta.value; ta.after(c); c.style.height = 'auto'; const n = c.scrollHeight; c.remove(); return n; };
      const edH = () => { const ed = document.querySelector('#answer-form .stx-rb'); return ed ? ed.offsetHeight : 0; };
      const content = () => { const ed = document.querySelector('#answer-form .stx-rb'); if (!ed) return 0; const r = document.createRange(); r.selectNodeContents(ed); const cs = getComputedStyle(ed); return r.getBoundingClientRect().height + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth); };
      ta.focus(); ta.value = 'שלום לכולם'; ta.dispatchEvent(new Event('input', { bubbles: true }));
      // the first GIF goes in as text (the box grows to fit its long link), then the editor takes over
      StipsGifs.gifFromOutside('https://media.giphy.com/media/HYhn2apjEJhOCIOibB/giphy.gif', 'חתול רוקד'); await wait(400);
      StipsGifs.gifFromOutside('https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/giphy.gif', 'כלב'); await wait(400);
      const two = [edH(), Math.round(content())];
      document.querySelector('#answer-form .stx-rb-x').click(); await wait(300);
      const one = [edH(), Math.round(content())];
      document.querySelector('#answer-form .stx-rb-x').click(); await wait(300);
      const none = [ta.offsetHeight, need(), JSON.stringify(ta.value)];
      ta.value = ''; ta.dispatchEvent(new Event('input', { bubbles: true }));
      return { two, one, none };`);
    check(sp.two[0] > 0 && sp.two[0] <= Math.max(sp.two[1] + 2 * 12, 80) + 26, 'with two GIFs the box is as tall as what is in it', sp);
    check(sp.one[0] > 0 && sp.one[0] <= Math.max(sp.one[1] + 12, 80) + 26 && sp.one[0] < sp.two[0], 'one taken out: the box gets shorter', sp);
    check(sp.none[0] <= sp.none[1] + 4, "the last taken out: Stips's box is as tall as its text", sp);

    console.log('— phone: a poll, and its editor');
    await b.go('http://stips.co.il:' + PORT + '/ask/910/x');
    await b.waitFor('document.querySelector(".page-item-card .stx-poll")', 6000);
    const pw = await b.ev(`const r = document.querySelector('.page-item-card .stx-poll').getBoundingClientRect(); return { right: r.right, left: r.left, w: innerWidth, sw: document.documentElement.scrollWidth }`);
    check(pw.left >= 0 && pw.right <= pw.w && pw.sw <= pw.w, 'the poll fits the screen', pw);
    await b.shotOf(path.join(SHOTS, '12-phone-poll.png'), '.page-item-card', 0);
    await b.ev(`document.getElementById('ask-title').scrollIntoView(); const t = document.querySelector('#ask-form .item-actions'); t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); t.click(); return 1`);
    await b.waitFor('document.querySelector(".stx-poll-mi")', 3000);
    await b.ev(`document.querySelector('.stx-poll-mi').click(); return 1`);
    await b.waitFor('document.querySelector(".stx-poll-back.stx-show")', 2000);
    await sleep(250);
    const full = await b.ev(`const r = document.querySelector('.stx-poll-dialog').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), iw: innerWidth, ih: innerHeight }`);
    check(full.w === full.iw - 32 && full.h <= full.ih - 32, 'on a phone the editor is a dialog that fits the screen', full);
    await b.shot(path.join(SHOTS, '13-phone-poll-editor.png'), { x: 0, y: await b.ev('return scrollY'), width: 375, height: 760 });
    await b.ev(`document.querySelector('.stx-poll-x').click(); return 1`);
    check(await b.waitFor('!document.querySelector(".stx-poll-back")', 2000), 'and closes');

    const errs = b.errors.filter((e) => !/favicon|net::|Failed to load resource/.test(e || ''));
    check(!errs.length, 'no errors in the page', errs);
  } catch (e) {
    fails++;
    console.log('  FAIL ' + (e && e.stack));
  } finally {
    clearTimeout(timer);
    await b.close();
    srv.server.close();
  }
  console.log((fails ? fails + ' FAILED, ' : 'all passed, ') + passes + ' checks · screenshots in ' + SHOTS);
  process.exit(fails ? 1 : 0);
})();
