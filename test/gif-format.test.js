// node test/gif-format.test.js — how GIFs and stickers are written into posts, and read back.
'use strict';
const assert = require('assert');
const G = require('../src/gif-format.js');
const L = require('../src/sticker-list.js');

let n = 0;
const eq = (a, b, msg) => {
  assert.deepStrictEqual(a, b, msg);
  n++;
};
const ok = (v, msg) => {
  assert.ok(v, msg);
  n++;
};

// --- stickers ---
eq(G.stickerUrl('1f602'), 'https://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.gif');
eq(G.stickerChar('1f602'), '😂');
eq(G.stickerChar('1f469_200d_1f4bb'), '👩‍💻');
eq(G.buildSticker('1f602', 'צוחק'), 'סטיקר: צוחק\nhttps://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.gif');

// --- GIFs ---
eq(G.gifPage('Cat (fall)!.gif'), 'https://commons.wikimedia.org/wiki/File:Cat_%28fall%29%21.gif', 'a link that survives being pasted anywhere');
eq(G.gifAt('A b.gif', 320.4), 'https://commons.wikimedia.org/wiki/Special:FilePath/A_b.gif?width=320');
eq(G.licenseName('by-sa', '3.0'), 'CC BY-SA 3.0');
eq(G.licenseName('cc0', '1.0'), 'CC0');
const gif = G.buildGif({ file: 'Dancing cat.gif', title: 'Dancing cat', creator: 'Someone', license: 'CC BY 4.0' });
eq(gif, 'גיף: Dancing cat · יוצר: Someone · רישיון: CC BY 4.0\nhttps://commons.wikimedia.org/wiki/File:Dancing_cat.gif');

// --- in a post ---
eq(G.append('', 'X'), 'X');
let post = G.append('שלום לכולם', G.buildSticker('1f44b', 'יד מנופפת'));
post = G.append(post, gif);
const found = G.find(post);
eq(found.map((f) => f.kind), ['sticker', 'gif']);
eq(found[0].cp, '1f44b');
eq(found[0].label, 'יד מנופפת');
eq(found[1].file, 'Dancing_cat.gif');
eq(post.slice(found[0].start, found[0].end), G.buildSticker('1f44b', 'יד מנופפת'), 'the whole block, label and link');
eq(post.slice(0, found[0].start).trim(), 'שלום לכולם', 'the text before is untouched');

// a bare link (label removed by hand) is still a sticker
eq(G.find('https://fonts.gstatic.com/s/e/notoemoji/latest/2764_fe0f/512.gif').length, 1);
// a label naming the other kind is not taken as the label
eq(G.find('גיף: x\nhttps://fonts.gstatic.com/s/e/notoemoji/latest/1f44d/512.gif')[0].start, 7);
// other links are not GIFs or stickers
eq(G.find('https://commons.wikimedia.org/wiki/Main_Page https://example.com/a.gif').length, 0);
eq(G.find('https://fonts.gstatic.com/s/e/notoemoji/latest/<script>/512.gif').length, 0);


// --- the sticker list ---
ok(L.categories.length === 9);
ok(L.stickers.length > 800);
ok(L.stickers.every(([cp, cat]) => G.CP_RX.test(cp) && cat >= 0 && cat < L.categories.length), 'every row is well formed');

// --- the old "נוסף על ידי סטיפס++" note (up to 1.1): no longer written, never part of the name
{
  const t = 'שלום\n' + G.buildSticker('1f602', 'צוחק') + '\n' + G.buildGif({ file: 'A b.gif', title: 'חתול', creator: 'X', license: 'CC0' });
  eq(G.find(t).map((f) => f.label), ['צוחק', 'חתול · יוצר: X · רישיון: CC0']);
  eq(G.find('סטיקר: צוחק\nhttps://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.gif')[0].label, 'צוחק', 'older posts still read');
  ok(!G.buildGif({ file: 'A.gif' }).includes(G.CREDIT), 'not written any more');
  const v11 = 'שלום\nסטיקר: צוחק · ' + G.CREDIT + '\nhttps://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.gif\nגיף: חתול רוקד · ' + G.CREDIT + '\nhttps://media.giphy.com/media/HYhn2apjEJhOCIOibB/giphy.gif';
  eq(G.find(v11).map((f) => f.kind + ':' + f.label), ['sticker:צוחק', 'gif:חתול רוקד'], 'posts from 1.1 read the same');
  eq(G.find(v11)[0].start, 5, 'the old label line is part of the block (hidden with it)');
}



// --- GIFs from the GIF sites (Win + ., keyboards, copied) ---
{
  const giphy = 'https://media.giphy.com/media/HYhn2apjEJhOCIOibB/giphy.gif';
  // what Windows's Win + . picker puts in: a tracking part before the id
  eq(G.parseGifUrl('https://media4.giphy.com/media/v1.Y2lkPTkwOWYyMGI3ZHZvY2g2NGx2NHl4MXVtNzY2MHo3a2lnc3FreXZueG94NjBnNms4MSZlcD12MV9naWZzX3RyZW5kaW5nJmN0PWc/HYhn2apjEJhOCIOibB/giphy.gif').src, giphy, 'one form for each GIF');
  eq(G.parseGifUrl('https://i.giphy.com/HYhn2apjEJhOCIOibB.gif').src, giphy);
  eq(G.parseGifUrl('https://giphy.com/gifs/funny-cat-dance-HYhn2apjEJhOCIOibB').src, giphy, 'a GIPHY page');
  eq(G.parseGifUrl('https://giphy.com/stickers/HYhn2apjEJhOCIOibB').key, 'giphy:HYhn2apjEJhOCIOibB');
  eq(G.parseGifUrl('https://media2.giphy.com/media/HYhn2apjEJhOCIOibB/200w.webp?cid=abc&rid=200w.webp').src, giphy);
  eq(G.parseGifUrl('https://media.tenor.com/x8v1oNUOmg4AAAAC/rickroll-roll.gif').src, 'https://media.tenor.com/x8v1oNUOmg4AAAAC/rickroll-roll.gif');
  eq(G.parseGifUrl('https://c.tenor.com/x8v1oNUOmg4AAAAC/rickroll-roll.gif').host, 'tenor');
  eq(G.parseGifUrl('https://i.imgur.com/AbC12xy.gif').src, 'https://i.imgur.com/AbC12xy.gif');
  eq(G.parseGifUrl('https://static1.klipy.com/ii/abc/def/cat.gif').host, 'klipy');
  for (const bad of ['https://evil.example/a.gif', 'https://media.giphy.com.evil.example/media/HYhn2apjEJhOCIOibB/giphy.gif', 'javascript:alert(1)', 'https://giphy.com/gifs/', 'https://i.imgur.com/AbC12xy.png', ''])
    eq(G.parseGifUrl(bad), null, 'not a GIF site: ' + bad);

  const block = G.buildGif({ url: 'https://giphy.com/gifs/funny-cat-HYhn2apjEJhOCIOibB', title: 'חתול רוקד' });
  eq(block, 'גיף: חתול רוקד\n' + giphy);
  eq(G.buildGif({ url: giphy }), 'גיף\n' + giphy, 'no name: the word alone');
  eq(G.find('טקסט\nגיף\n' + giphy)[0].start, 5, 'a label with no name is found with its link');
  eq(G.buildGif({ url: 'https://evil.example/a.gif' }), '');
  const found = G.find('שלום\n' + block + '\nועוד אחד: https://media.tenor.com/x8v1oNUOmg4AAAAC/rickroll-roll.gif');
  eq(found.map((f) => [f.kind, f.key, f.label]), [['gif', 'giphy:HYhn2apjEJhOCIOibB', 'חתול רוקד'], ['gif', 'tenor:x8v1oNUOmg4AAAAC', '']]);
  eq(G.gifSrc(found[0], 120), 'https://media.giphy.com/media/HYhn2apjEJhOCIOibB/200w.gif', 'a small copy for small previews');
  eq(G.gifSrc(found[0], 480), giphy);
  eq(G.gifLink(found[1]), 'https://media.tenor.com/x8v1oNUOmg4AAAAC/rickroll-roll.gif');
  eq([G.gifHost(found[0]), G.gifTitle(found[0]), G.gifTitle(found[1])], ['GIPHY', 'חתול רוקד', 'גיף מ-Tenor']);
  // older posts: GIFs on Wikimedia Commons still read
  const old = G.find('גיף: Cat fall\nhttps://commons.wikimedia.org/wiki/File:Cat_fall_150x300_6fps.gif');
  eq([old[0].file, G.gifHost(old[0]), G.gifKey(old[0])], ['Cat_fall_150x300_6fps.gif', 'Wikimedia Commons', 'commons:Cat_fall_150x300_6fps.gif']);
  eq(G.gifSrc(old[0], 200), G.gifAt('Cat_fall_150x300_6fps.gif', 200));
}

// Tenor's own "copy link" forms, and GIF pages
{
  eq(G.parseGifUrl('https://media1.tenor.com/m/x8v1oNUOmg4AAAAC/rickroll-roll.gif').src, 'https://media.tenor.com/x8v1oNUOmg4AAAAC/rickroll-roll.gif');
  eq(G.isGifPage('https://tenor.com/view/rickroll-roll-rick-never-gonna-give-you-up-gif-22954713'), true);
  eq(G.isGifPage('https://tenor.com/he/view/cat-dance-gif-1234567'), true);
  eq(G.isGifPage('https://tenor.com/search/cat-gifs'), false);
  eq(G.isGifPage('https://evil.example/tenor.com/view/x-gif-1'), false);
  const page = '<html><head><meta property="og:title" content="Rickroll Roll GIF - Rickroll Roll Rick - Discover &amp; Share GIFs"><meta property="og:image" content="https://media1.tenor.com/m/x8v1oNUOmg4AAAAC/rickroll-roll.gif"></head>';
  const g = G.gifOfPage(page);
  eq(g.src, 'https://media.tenor.com/x8v1oNUOmg4AAAAC/rickroll-roll.gif');
  eq(g.title, 'Rickroll Roll GIF - Rickroll Roll Rick');
  eq(G.gifOfPage('<meta content="https://media.giphy.com/media/HYhn2apjEJhOCIOibB/giphy.gif" property="og:image">').src, 'https://media.giphy.com/media/HYhn2apjEJhOCIOibB/giphy.gif');
  eq(G.gifOfPage('<meta property="og:image" content="https://evil.example/x.gif">'), null, 'only GIF sites');
  eq(G.gifOfPage(''), null);
}

// posts from before the rename (סטיפס+) still read the same
{
  const old = 'גיף: חתול רוקד · נוסף על ידי סטיפס+\nhttps://media.giphy.com/media/HYhn2apjEJhOCIOibB/giphy.gif';
  const f = G.find(old);
  eq(f.length, 1);
  eq(f[0].label, 'חתול רוקד', 'the old credit is not part of the name');
}

// Gboard's stickers (sent by the keyboard with a gstatic link)
{
  const g = G.parseGifUrl('https://www.gstatic.com/allo/stickers/pack-5/v3/xxhdpi/2.png');
  eq(g && g.host, 'gboard');
  eq(g && g.src, 'https://www.gstatic.com/allo/stickers/pack-5/v3/xxhdpi/2.png');
  eq(G.parseGifUrl('https://www.gstatic.com/allo/stickers/../../evil.png') && 'x', null);
  eq(G.parseGifUrl('https://www.gstatic.com/images/branding/logo.png'), null);
}
// KLIPY (Stips++'s GIF search): its WebP and GIF addresses
{
  const k = 'https://static.klipy.com/ii/4493325008d34b7bf8cd6813cd5c1619/2b/90/4GnjblZ1ipQZ2.webp';
  const g = G.parseGifUrl(k);
  eq(g && [g.host, g.src], ['klipy', k]);
  eq(G.buildGif({ url: k, title: 'Cat' }), 'גיף: Cat\n' + k);
  eq(G.find('גיף: Cat\n' + k)[0].src, k, 'read back');
  eq(G.parseGifUrl('https://static.klipy.com/../x.exe'), null);
  eq(G.parseGifUrl('https://static.klipy.com.evil.example/a.gif'), null);
}
console.log('gif-format: ' + n + ' checks passed');
