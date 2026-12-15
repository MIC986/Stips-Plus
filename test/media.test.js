// node test/media.test.js — which links become pictures / videos.
'use strict';
const assert = require('assert');

// just enough of a page for src/media.js to load
globalThis.window = globalThis;
globalThis.top = globalThis;
globalThis.document = {
  body: {},
  querySelectorAll: () => [],
  addEventListener() {},
};
globalThis.addEventListener = () => {};
globalThis.MutationObserver = class {
  observe() {}
  takeRecords() {}
};
require('../src/media.js');
const { classify, URL_RX } = globalThis.StipsMedia;

let n = 0;
function eq(a, b, msg) {
  assert.deepStrictEqual(a, b, msg);
  n++;
}

// --- classify ---
eq(classify('https://i.ibb.co/G420z71D/IMG-0617.jpg').kind, 'image');
eq(classify('i.ibb.co/G420z71D/IMG-0617.jpg').src, 'https://i.ibb.co/G420z71D/IMG-0617.jpg');
eq(classify('https://i.postimg.cc/Fzvc2rRn/dogg).jpg').kind, 'image');
eq(classify('https://i.postimg.cc/abc123/x.PNG?dl=1').kind, 'image');
eq(classify('https://ibb.co/YFk3H2KS').kind, 'page');
eq(classify('ibb.co/YFk3H2KS').key, 'https://ibb.co/YFk3H2KS');
// ImgBB's newer addresses: read through ibb.co, opened where they point
eq(classify('https://ibb.co.com/YFk3H2KS').key, 'https://ibb.co/YFk3H2KS');
eq(classify('https://ibb.co.com/YFk3H2KS').open, 'https://ibb.co.com/YFk3H2KS');
eq(classify('https://ibb.co.com/YFk3H2KS').host, 'ImgBB');
eq(classify('https://i.ibb.co.com/abc1234/cat.png').kind, 'image');
eq(classify('https://i.ibb.co.com/abc1234/cat.png').src, 'https://i.ibb.co.com/abc1234/cat.png');
eq(classify('www.ibb.co/YFk3H2KS').key, 'https://ibb.co/YFk3H2KS');
eq(classify('http://postimg.cc/YGXhFwQ1').key, 'https://postimg.cc/YGXhFwQ1');
eq(classify('https://postimg.cc/image/abc1234').key, 'https://postimg.cc/image/abc1234');
eq(classify('https://streamable.com/moo').kind, 'video');
eq(classify('https://streamable.com/e/moo').key, 'https://streamable.com/moo');
eq(classify('streamable.com/s/abc12?t=3').id, 'abc12');
eq(classify('https://ibb.co/YFk3H2KS').host, 'ImgBB');
eq(classify('https://postimg.cc/YGXhFwQ1').host, 'Postimages');

// not ours
for (const bad of [
  'https://example.com/a.jpg',
  'https://ibb.co/',
  'https://ibb.co/album/abc12',
  'https://postimg.cc/gallery/abc1234/extra',
  'https://i.ibb.co/abc/notes.txt',
  'https://streamable.com/',
  'https://evilibb.co/abc123',
  'javascript:alert(1)',
  '',
]) {
  eq(classify(bad), null, bad);
}

// --- finding links in text ---
function found(text) {
  URL_RX.lastIndex = 0;
  return (text.match(URL_RX) || []).filter((m) => classify(m));
}
eq(found('תראו: ibb.co/YFk3H2KS וגם https://streamable.com/moo.'), ['ibb.co/YFk3H2KS', 'https://streamable.com/moo']);
eq(found('הנה https://i.postimg.cc/Fzvc2rRn/dogg).jpg יפה'), ['https://i.postimg.cc/Fzvc2rRn/dogg).jpg']);
eq(found('(https://ibb.co/YFk3H2KS)'), ['https://ibb.co/YFk3H2KS']);
eq(found('evilibb.co/YFk3H2KS and me@ibb.co/YFk3H2KS'), []);
eq(found('ibb.co/abc'), []); // too short to be an id
eq(found('הנה ibb.co.com/YFk3H2KS וגם https://i.ibb.co.com/abc1234/cat.png'), ['ibb.co.com/YFk3H2KS', 'https://i.ibb.co.com/abc1234/cat.png']);
eq(found('אין פה כלום'), []);

// more sites
const k = (u) => (classify(u) || {}).kind;
eq(k('https://i.imgur.com/AbCd123.png'), 'image');
eq(classify('https://imgur.com/AbCd123').src, 'https://i.imgur.com/AbCd123.jpg');
eq(classify('https://i.imgur.com/AbCd123.gifv').src, 'https://i.imgur.com/AbCd123.mp4');
eq(k('https://imgur.com/a/AbCd123'), undefined); // albums: not one picture
eq(k('https://i.redd.it/abc123xyz.jpeg'), 'image');
eq(k('https://pbs.twimg.com/media/GabcDEF123?format=jpg&name=large'), 'image');
eq(k('https://cdn.discordapp.com/attachments/1/2/cat.png?ex=1&is=2'), 'image');
eq(k('https://cdn.discordapp.com/attachments/1/2/clip.mp4'), 'clip');
eq(k('https://upload.wikimedia.org/wikipedia/commons/a/a9/Example.jpg'), 'image');
eq(k('https://i.pinimg.com/736x/aa/bb/cc/abc.jpg'), 'image');
eq(k('https://64.media.tumblr.com/abc/def/s640x960/x.png'), 'image');
eq(classify('https://gyazo.com/0123456789abcdef0123456789abcdef').srcs.length, 3);
eq(k('https://images.unsplash.com/photo-1500000000000-abcdef'), 'image');
const yt = classify('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m5s');
eq([yt.kind, yt.key, yt.host], ['embed', 'yt:dQw4w9WgXcQ', 'YouTube']);
eq(/youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?.*start=65/.test(yt.player), true);
eq(classify('youtu.be/dQw4w9WgXcQ').key, 'yt:dQw4w9WgXcQ');
eq(classify('https://m.youtube.com/shorts/dQw4w9WgXcQ').tall, true);
eq(k('https://www.youtube.com/watch?v=short'), undefined);
eq(classify('https://vimeo.com/76979871').player, 'https://player.vimeo.com/video/76979871?autoplay=1&dnt=1');
eq(classify('https://www.tiktok.com/@some.user/video/7234567890123456789').player, 'https://www.tiktok.com/player/v1/7234567890123456789?autoplay=1&music_info=1&description=1&rel=0');
eq(classify('https://www.instagram.com/reel/C1a2B3c4D5e/').player, 'https://www.instagram.com/reel/C1a2B3c4D5e/embed/');
eq(classify('https://clips.twitch.tv/FunnyClipName-abc123').twitch, 'clip=FunnyClipName-abc123');
eq(classify('https://www.dailymotion.com/video/x8abcd1').key, 'dm:x8abcd1');
eq(classify('https://open.spotify.com/intl-he/track/4uLU6hMCjMI75M1A2tKUQC').kind, 'audio');
eq(classify('https://soundcloud.com/artist-name/song-name').kind, 'audio');
eq(k('https://soundcloud.com/artist-name/tracks'), undefined);
eq(k('https://evil.com/youtube.com/watch?v=dQw4w9WgXcQ'), undefined);
eq(k('https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ'), undefined);
eq(k('http://i.imgur.com:8080/AbCd123.png'), undefined);
eq(found('שיר: https://www.youtube.com/watch?v=dQw4w9WgXcQ, תהנו'), ['https://www.youtube.com/watch?v=dQw4w9WgXcQ']);
eq(found('(youtu.be/dQw4w9WgXcQ)'), ['youtu.be/dQw4w9WgXcQ']);

console.log('media: ' + n + ' checks passed');
