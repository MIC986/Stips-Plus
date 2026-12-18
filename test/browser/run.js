// node test/browser/run.js [shots folder] — the add-on on a stand-in Stips page, in headless Chrome.
//   STX_UA=...   run as another device (the GIF tab's steps depend on it)
'use strict';
const path = require('path');
const fs = require('fs');
const { launch, sleep } = require('./cdp.js');
const { start, GIPHY, MODE } = require('./server.js');
const T = require('../../src/time-format.js');

//   STX_MODE=bundle|userscript   the app's single script / the userscript instead of the add-on's files
const SHOTS = path.join(process.argv[2] || path.join(require('os').tmpdir(), 'stips-plus-shots'), MODE);
fs.mkdirSync(SHOTS, { recursive: true });
const PORT = 8790;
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
  const b = await launch({ port: 9334 });
  const timer = setTimeout(() => {
    console.log('TIMEOUT');
    process.exit(2);
  }, 120000);
  try {
    if (process.env.STX_UA) await b.userAgent(process.env.STX_UA);
    await b.size(1280, 900, false);
    await b.send('Page.addScriptToEvaluateOnNewDocument', { source: "try { if (!localStorage.getItem('stipsPlusMentionInbox')) localStorage.setItem('stipsPlusMentionInbox', JSON.stringify({ me: { id: 77 } })); localStorage.removeItem('stipsPlusLookCache'); localStorage.setItem('stipsPlusSeenVersion', '" + require('../../manifest.json').version + "'); if (!localStorage.getItem('stipsPlusSettings')) localStorage.setItem('stipsPlusSettings', JSON.stringify({ times: true, votesShare: true })); } catch (e) {}" });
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
    check(lim.under === 'add-item-profile' && !lim.inAnswer, 'under the name, and only in the question form', lim);
    await b.shotOf(path.join(SHOTS, '02-limit.png'), '#ask-form');
    await fetch('http://127.0.0.1:' + PORT + '/__state?count=9');
    await b.ev(`document.querySelector('#ask-form button[type=submit]').click()`);
    check(await b.waitFor('document.querySelector("#ask-form .stx-limit").dataset.level === "low"', 6000), 'after asking, the number is asked again');
    check((await b.ev(`return document.querySelector('#ask-form .stx-limit').textContent`)) === 'נשארה שאלה אחת היום', 'one left');
    await fetch('http://127.0.0.1:' + PORT + '/__state?count=10');
    await b.ev(`document.querySelector('#ask-form button[type=submit]').click()`);
    check(await b.waitFor('document.querySelector("#ask-form .stx-limit").dataset.level === "none"', 6000), 'none left: red');
    await b.shotOf(path.join(SHOTS, '03-limit-none.png'), '#ask-form .bottom');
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
    check(p1.prevented && p1.value === 'גיף: נוסף על ידי סטיפס++\n' + GIPHY, 'goes straight into the answer, as a GIF', p1);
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
    check(p3.prevented && p3.value === 'שלום\nגיף: נוסף על ידי סטיפס++\n' + GIPHY, 'a GIPHY page link pasted becomes the GIF', p3);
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
    check(p7.prevented && p7.value === 'גיף: נוסף על ידי סטיפס++\nhttps://tenor.com/view/rickroll-roll-rick-never-gonna-give-you-up-gif-22954713.gif', 'a Tenor page link becomes its GIF (no page reading needed)', p7);
    const p8 = await b.ev(`
      const t = document.querySelector('#answer-form textarea');
      t.value = '';
      const dt = new DataTransfer();
      dt.items.add(new File([new Uint8Array([71, 73, 70, 56, 57, 97])], 'image.gif', { type: 'image/gif' }));
      const ev = new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true });
      t.dispatchEvent(ev);
      await new Promise((r) => setTimeout(r, 100));
      const bar = document.querySelector('.stx-toast');
      return { prevented: ev.defaultPrevented, value: t.value, toast: bar ? bar.textContent : '', act: !!(bar && bar.querySelector('.stx-toast-act')) };`);
    check(p8.prevented && !p8.value && /בלי הקישור/.test(p8.toast) && p8.act, 'a GIF picture with no link: not opened in a new tab, and a search is offered', p8);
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
    check(p5.prevented && p5.value === 'גיף: Rick Astley · נוסף על ידי סטיפס++\nhttps://media.tenor.com/x8v1oNUOmg4AAAAC/rickroll-roll.gif', 'a Tenor GIF dragged in, with its name', p5);
    const p6 = await b.ev(`
      const t = document.querySelector('#answer-form textarea');
      t.value = '';
      t.focus();
      return { ok: StipsGifs.gifFromOutside('https://media.tenor.com/x8v1oNUOmg4AAAAC/rickroll-roll.gif', 'מהמקלדת'), value: t.value };`);
    check(p6.ok && /^גיף: מהמקלדת/.test(p6.value), 'a GIF from the app keyboard goes into the box in use', p6);
    await b.ev(`document.querySelector('#answer-form textarea').value = ''; document.querySelector('#answer-form textarea').dispatchEvent(new Event('input'))`);

    console.log('— the GIF tab');
    await b.ev(`document.querySelector('#answer-form .stx-gf-chip').click()`);
    check(await b.waitFor('document.querySelector("stx-gif-picker")'), 'the picker opens');
    await b.ev(`const s = document.querySelector('stx-gif-picker').shadowRoot; s.querySelector('.tab[data-tab=gifs]').click()`);
    await sleep(300);
    const how = await b.ev(`const s = document.querySelector('stx-gif-picker').shadowRoot; const h = s.querySelector('.how'); return { how: h && h.textContent, recent: s.querySelectorAll('.gf').length, wiki: /wikimedia/i.test(s.innerHTML) && !/Wikimedia Commons/.test(s.querySelector('.foot').textContent) }`);
    check(how.how && /Win.*\./.test(how.how) && /GIF/.test(how.how), 'how to get a GIF on this device (Windows: Win + .)', how);
    check(how.recent >= 2, 'the GIFs used recently are there', how);
    await b.shot(path.join(SHOTS, '04-gif-tab.png'));
    await b.ev(`const s = document.querySelector('stx-gif-picker').shadowRoot; const i = s.querySelector('.search input'); i.value = 'חתול רוקד'; i.dispatchEvent(new Event('input'))`);
    await sleep(900);
    const find = await b.ev(`const s = document.querySelector('stx-gif-picker').shadowRoot; return Array.from(s.querySelectorAll('.site')).map((a) => [a.textContent, a.href])`);
    check(find.length === 2 && find[0][1] === 'https://giphy.com/search/' + encodeURIComponent('חתול-רוקד') && /tenor\.com\/search\//.test(find[1][1]), 'a search opens GIPHY or Tenor, in Hebrew', find);
    await b.shot(path.join(SHOTS, '05-gif-search.png'));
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
      return { items, title: card && card.querySelector('.stx-up-title').textContent };`);
    check(!up.none && up.items >= 3 && up.title === 'מה חדש בסטיפס++', "the what's new card", up);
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
    check(/^שלום\nגיף: חתול · נוסף על ידי סטיפס\+\+\nhttps:\/\/media\.giphy\.com/.test(r1.value), "Stips's box still holds the full text that is sent", r1.value);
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
      return { value: ta.value, ed: !!document.querySelector('#answer-form .stx-rb'), hidden: ta.classList.contains('stx-rb-hidden') };`);
    check(r3.value === 'שלום\nעוד טקסט' && !r3.ed && !r3.hidden, 'its × takes it out, and the box is Stips\'s own again', r3);
    await b.ev(`const ta = document.querySelector('#answer-form textarea'); ta.value = ''; ta.dispatchEvent(new Event('input', { bubbles: true })); return 1`);

    console.log('— phone (375px)');
    await b.size(375, 760, true);
    await b.go(URL0);
    await b.waitFor('document.querySelectorAll("#answers app-item .time .stx-time").length === 5');
    await b.waitFor('document.querySelector("#ask-form .stx-limit")');
    const over = await b.ev(`
      const r = (n) => n.getBoundingClientRect();
      const lim = document.querySelector('#ask-form .stx-limit'), send = document.querySelector('#ask-form .action-submit-button-area');
      const a = r(lim), s = r(send);
      const overlap = !(a.right <= s.left || a.left >= s.right || a.bottom <= s.top || a.top >= s.bottom);
      const wide = Array.from(document.querySelectorAll('.stx-time')).some((n) => r(n).right > innerWidth || r(n).left < 0);
      return { overlap, wide };`);
    check(!over.overlap && !over.wide, 'nothing overlaps the send button or leaves the screen', over);
    await b.shot(path.join(SHOTS, '06-phone-times.png'), { x: 0, y: 40, width: 375, height: 700 });
    await b.shotOf(path.join(SHOTS, '07-phone-limit.png'), '#ask-form', 0);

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
