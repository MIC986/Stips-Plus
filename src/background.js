/* Stips+ — background worker.
 *
 * Only one job: an imgbb or postimg *page* link (ibb.co/abc, postimg.cc/abc) is a web
 * page, not an image. The page names its picture in <meta property="og:image">, so we
 * read that here (a content script can't read other sites) and hand back the image
 * address. Streamable links get their size and poster from Streamable's oEmbed.
 *
 * Nothing is sent anywhere else, and only these three sites are ever asked.
 */
'use strict';

const PAGE_RX = /^https:\/\/(ibb\.co|postimg\.cc)\/(?:image\/)?([A-Za-z0-9]{5,16})$/;
const VIDEO_RX = /^https:\/\/streamable\.com\/([A-Za-z0-9]{3,16})$/;
const IMAGE_RX = /^https:\/\/i\.(ibb\.co|postimg\.cc)\/[^\s"'<>]+$/;

const cache = new Map(); // url -> Promise<result|null>
const MAX_CACHE = 300;

function remember(url, promise) {
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
  cache.set(url, promise);
  return promise;
}

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function meta(html, prop) {
  const a = html.match(new RegExp('<meta[^>]+property="' + prop + '"[^>]+content="([^"]*)"', 'i'));
  if (a) return decodeEntities(a[1]);
  const b = html.match(new RegExp('<meta[^>]+content="([^"]*)"[^>]+property="' + prop + '"', 'i'));
  return b ? decodeEntities(b[1]) : '';
}

async function resolvePage(url) {
  const res = await fetch(url, { credentials: 'omit', redirect: 'follow' });
  if (!res.ok) return null;
  const html = (await res.text()).slice(0, 200000);
  const image = meta(html, 'og:image');
  if (!IMAGE_RX.test(image)) return null;
  return {
    kind: 'image',
    image,
    width: Number(meta(html, 'og:image:width')) || 0,
    height: Number(meta(html, 'og:image:height')) || 0,
  };
}

async function resolveVideo(url, id) {
  const res = await fetch('https://api.streamable.com/oembed.json?url=' + encodeURIComponent(url), {
    credentials: 'omit',
  });
  if (!res.ok) return { kind: 'video', id, width: 16, height: 9, poster: '' };
  const j = await res.json();
  const poster = typeof j.thumbnail_url === 'string' ? j.thumbnail_url.replace(/^\/\//, 'https://') : '';
  return {
    kind: 'video',
    id,
    width: Number(j.width) || 16,
    height: Number(j.height) || 9,
    poster: /^https:\/\/[a-z0-9.-]+\.streamable\.com\//i.test(poster) || /^https:\/\/[a-z0-9.-]*streamablevideo\.com\//i.test(poster) ? poster : '',
    title: typeof j.title === 'string' ? j.title.slice(0, 120) : '',
  };
}

function resolve(url) {
  if (cache.has(url)) return cache.get(url);
  let p = null;
  const page = url.match(PAGE_RX);
  const video = url.match(VIDEO_RX);
  if (page) p = resolvePage(url);
  else if (video) p = resolveVideo(url, video[1]);
  else return Promise.resolve(null);
  return remember(
    url,
    p.catch(() => {
      cache.delete(url); // try again next time
      return null;
    })
  );
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== 'stx-media' || typeof msg.url !== 'string') return false;
  resolve(msg.url).then(sendResponse, () => sendResponse(null));
  return true; // answer comes later
});
