/* Stips++ — pictures, videos and music inside posts.
 *
 * A link to a picture, a video or a song from a known site, in a question, its
 * attached link, an answer or a private message, is shown right under the text:
 * the picture itself (click to enlarge), or the video / song (click to play).
 * The link stays in the text and becomes clickable.
 *
 *   pictures   ImgBB, Postimages, Imgur, Reddit, X (Twitter), Discord, Wikimedia,
 *              Pinterest, Tumblr, imgbox, Gyazo, Google Photos, Unsplash
 *   videos     YouTube (and Shorts), Streamable, Vimeo, TikTok, Instagram,
 *              Twitch clips, Dailymotion, short clips (Imgur .gifv, Discord .mp4)
 *   music      Spotify, SoundCloud
 *
 * Only well-known sites: a picture from any address would tell that site who
 * reads the post. Nothing from a video or music site loads until it's played
 * (only YouTube's and Dailymotion's preview pictures show before that).
 * ibb.co / postimg.cc picture *pages* and Streamable's preview are read by
 * background.js; everything else needs no reading of other sites.
 */
(function () {
  'use strict';
  if (window.top !== window) return;

  const T = globalThis.StipsThreads;
  const MAX_PER_POST = 4;

  // Where links can be. Leading "https://" / "www." are optional; people often paste
  // "ibb.co/abc" by hand.
  const MORE_SITES =
    '(?:[a-z0-9-]+\\.)*(?:imgur\\.com|redd\\.it|twimg\\.com|discordapp\\.(?:com|net)|wikimedia\\.org|pinimg\\.com|tumblr\\.com|imgbox\\.com|gyazo\\.com|googleusercontent\\.com|unsplash\\.com|youtube\\.com|youtu\\.be|vimeo\\.com|tiktok\\.com|instagram\\.com|twitch\\.tv|dailymotion\\.com|dai\\.ly|spotify\\.com|soundcloud\\.com)' +
    '\\/[^\\s<>"\']*[^\\s<>"\'().,!?;:\u05f3\u05f4]';
  const URL_RX = new RegExp(
    '(?<![A-Za-z0-9.\\/@_-])(?:https?:\\/\\/)?(?:www\\.)?(?:i\\.(?:ibb\\.co(?:\\.com)?|postimg\\.cc)\\/[A-Za-z0-9]+\\/[^\\s<>"\']+?\\.(?:jpe?g|png|gif|webp)(?:\\?[^\\s<>"\']*)?|(?:ibb\\.co(?:\\.com)?|postimg\\.cc)\\/(?:image\\/)?[A-Za-z0-9]{5,16}(?![A-Za-z0-9\\/])|streamable\\.com\\/(?:[eos]\\/)?[A-Za-z0-9]{3,16}(?![A-Za-z0-9\\/])|' +
      MORE_SITES +
      ')',
    'gi'
  );

  const HOSTS = { 'ibb.co': 'ImgBB', 'ibb.co.com': 'ImgBB', 'postimg.cc': 'Postimages', 'streamable.com': 'Streamable' };
  const IMG_EXT = /\.(?:jpe?g|png|gif|webp|avif)$/i;
  const CLIP_EXT = /\.(?:mp4|webm)$/i;

  /** "1h2m3s", "90s" or "90" → seconds. */
  function seconds(t) {
    if (!t) return 0;
    if (/^\d+$/.test(t)) return Number(t);
    const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
    return m ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : 0;
  }

  const image = (u, host, srcs) => ({ kind: 'image', key: u, src: srcs ? srcs[0] : u, srcs: srcs || null, open: u, host });
  const clip = (u, src, host) => ({ kind: 'clip', key: u, src, open: u, host });
  const embed = (u, host, o) => Object.assign({ kind: 'embed', key: u, open: u, host, ratio: [16, 9] }, o);

  /** The other sites (see the top of this file). */
  function classifyMore(u) {
    let url;
    try {
      url = new URL(u);
    } catch (e) {
      return null;
    }
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const h = url.hostname.toLowerCase();
    const path = url.pathname;
    const q = url.searchParams;
    let m;
    // pictures
    if (h === 'i.imgur.com' && (m = /^\/([A-Za-z0-9]{5,10})\.(gifv|mp4|webm)$/i.exec(path))) return clip(u, 'https://i.imgur.com/' + m[1] + '.mp4', 'Imgur');
    if (h === 'i.imgur.com' && /^\/[A-Za-z0-9]{5,10}\.(?:jpe?g|png|gif|webp)$/i.test(path)) return image(u, 'Imgur');
    if ((h === 'imgur.com' || h === 'm.imgur.com') && (m = /^\/([A-Za-z0-9]{5,10})\/?$/.exec(path)))
      return image('https://imgur.com/' + m[1], 'Imgur', ['https://i.imgur.com/' + m[1] + '.jpg']);
    if ((h === 'i.redd.it' || h === 'preview.redd.it') && IMG_EXT.test(path)) return image(u, 'Reddit');
    if (h === 'pbs.twimg.com' && /^\/media\/[A-Za-z0-9_-]+/.test(path) && (IMG_EXT.test(path) || /^(?:jpg|png|webp)$/.test(q.get('format') || '')))
      return image(u, 'X');
    if ((h === 'cdn.discordapp.com' || h === 'media.discordapp.net') && /^\/attachments\//.test(path)) {
      if (IMG_EXT.test(path)) return image(u, 'Discord');
      if (CLIP_EXT.test(path)) return clip(u, u, 'Discord');
      return null;
    }
    if (h === 'upload.wikimedia.org' && IMG_EXT.test(path)) return image(u, 'Wikimedia');
    if (h === 'i.pinimg.com' && IMG_EXT.test(path)) return image(u, 'Pinterest');
    if (/^(?:\d+\.)?media\.tumblr\.com$/.test(h) && IMG_EXT.test(path)) return image(u, 'Tumblr');
    if (/^(?:images|thumbs)\d*\.imgbox\.com$/.test(h) && IMG_EXT.test(path)) return image(u, 'imgbox');
    if (h === 'i.gyazo.com' && (m = /^\/([a-f0-9]{32})\.(png|jpe?g|gif|mp4)$/i.exec(path))) return m[2].toLowerCase() === 'mp4' ? clip(u, u, 'Gyazo') : image(u, 'Gyazo');
    if (h === 'gyazo.com' && (m = /^\/([a-f0-9]{32})\/?$/i.exec(path)))
      return image('https://gyazo.com/' + m[1], 'Gyazo', ['png', 'jpg', 'gif'].map((x) => 'https://i.gyazo.com/' + m[1] + '.' + x));
    if (/^lh\d\.googleusercontent\.com$/.test(h) && /^\/(?:pw\/)?[A-Za-z0-9_-]{20,}/.test(path)) return image(u, 'Google Photos');
    if (h === 'images.unsplash.com' && /^\/photo-[A-Za-z0-9_-]+$/.test(path)) return image(u, 'Unsplash');
    // videos
    if (/^(?:m\.|music\.)?youtube(?:-nocookie)?\.com$/.test(h) || h === 'youtu.be') {
      let id = null;
      let tall = false;
      if (h === 'youtu.be') id = path.slice(1);
      else if (path === '/watch') id = q.get('v');
      else if ((m = /^\/(shorts|embed|live|v)\/([^/]+)\/?$/.exec(path))) {
        id = m[2];
        tall = m[1] === 'shorts';
      }
      if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
      const start = seconds(q.get('t') || q.get('start'));
      return embed(u, 'YouTube', {
        key: 'yt:' + id,
        ratio: tall ? [9, 16] : [16, 9],
        tall,
        poster: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg',
        // a Short's own tall picture first (no black bars), else the usual one
        posters: tall ? ['https://i.ytimg.com/vi/' + id + '/oar2.jpg', 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'] : null,
        player: 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1' + (start ? '&start=' + start : ''),
      });
    }
    if ((h === 'vimeo.com' || h === 'player.vimeo.com') && (m = /^\/(?:video\/)?(\d{5,12})\/?$/.exec(path)))
      return embed(u, 'Vimeo', { key: 'vimeo:' + m[1], player: 'https://player.vimeo.com/video/' + m[1] + '?autoplay=1&dnt=1' });
    if ((h === 'dailymotion.com' || h === 'dai.ly') && (m = (h === 'dai.ly' ? /^\/(x[a-z0-9]{4,10})$/i : /^\/video\/(x[a-z0-9]{4,10})/i).exec(path)))
      return embed(u, 'Dailymotion', {
        key: 'dm:' + m[1],
        poster: 'https://www.dailymotion.com/thumbnail/video/' + m[1],
        player: 'https://www.dailymotion.com/embed/video/' + m[1] + '?autoplay=1',
      });
    if ((h === 'tiktok.com' || h === 'm.tiktok.com') && (m = /^\/@[A-Za-z0-9._]{1,40}\/video\/(\d{8,25})\/?$/.exec(path)))
      return embed(u, 'TikTok', { key: 'tt:' + m[1], ratio: [9, 16], tall: true, player: 'https://www.tiktok.com/player/v1/' + m[1] + '?autoplay=1&music_info=1&description=1&rel=0' });
    if (h === 'instagram.com' && (m = /^\/(?:[A-Za-z0-9._]{1,30}\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]{5,40})\/?$/.exec(path)))
      return embed(u, 'Instagram', { key: 'ig:' + m[2], ratio: [4, 5.8], tall: true, player: 'https://www.instagram.com/' + (m[1] === 'p' ? 'p' : 'reel') + '/' + m[2] + '/embed/' });
    if ((h === 'clips.twitch.tv' && (m = /^\/([A-Za-z0-9_-]{5,100})\/?$/.exec(path))) || ((h === 'twitch.tv' || h === 'm.twitch.tv') && (m = /^\/[A-Za-z0-9_]{2,30}\/clip\/([A-Za-z0-9_-]{5,100})\/?$/.exec(path))))
      return embed(u, 'Twitch', { key: 'twc:' + m[1], twitch: 'clip=' + m[1] });
    if ((h === 'twitch.tv' || h === 'm.twitch.tv') && (m = /^\/videos\/(\d{5,12})\/?$/.exec(path)))
      return embed(u, 'Twitch', { key: 'twv:' + m[1], twitch: 'video=' + m[1] });
    // music
    if (h === 'open.spotify.com' && (m = /^\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{22})\/?$/.exec(path)))
      return embed(u, 'Spotify', {
        kind: 'audio',
        key: 'sp:' + m[1] + ':' + m[2],
        height: m[1] === 'track' || m[1] === 'episode' ? 152 : 352,
        player: 'https://open.spotify.com/embed/' + m[1] + '/' + m[2] + '?autoplay=1',
      });
    if (h === 'soundcloud.com' && /^\/[A-Za-z0-9_-]{2,60}\/(?!(?:tracks|albums|reposts|likes|followers|following|popular-tracks)\/?$)[A-Za-z0-9_-]{2,120}(?:\/s-[A-Za-z0-9]+)?\/?$/.test(path))
      return embed(u, 'SoundCloud', {
        kind: 'audio',
        key: 'sc:' + path,
        height: 166,
        player: 'https://w.soundcloud.com/player/?url=' + encodeURIComponent('https://soundcloud.com' + path) + '&auto_play=true&visual=false',
      });
    return null;
  }

  /** What a link points to, or null if it's not one of ours. */
  function classify(raw) {
    if (!raw) return null;
    const u = String(raw)
      .trim()
      .replace(/^(?:https?:\/\/)?(?:www\.)?/i, 'https://');
    let m = u.match(/^https:\/\/i\.(ibb\.co(?:\.com)?|postimg\.cc)\/[A-Za-z0-9]+\/[^\s<>"']+\.(?:jpe?g|png|gif|webp)(?:\?[^\s<>"']*)?$/i);
    if (m) {
      const host = m[1].toLowerCase();
      return { kind: 'image', key: u, src: u, open: u, host: HOSTS[host] };
    }
    m = u.match(/^https:\/\/(ibb\.co(?:\.com)?|postimg\.cc)\/(image\/)?([A-Za-z0-9]{5,16})\/?$/i);
    if (m) {
      const host = m[1].toLowerCase();
      // ImgBB's newer "ibb.co.com" links are the same pictures as "ibb.co" (read from there)
      const read = host === 'ibb.co.com' ? 'ibb.co' : host;
      const page = 'https://' + read + '/' + (m[2] ? 'image/' : '') + m[3];
      return { kind: 'page', key: page, open: 'https://' + host + '/' + (m[2] ? 'image/' : '') + m[3], host: HOSTS[host] };
    }
    m = u.match(/^https:\/\/streamable\.com\/(?:[eos]\/)?([A-Za-z0-9]{3,16})\/?(?:\?.*)?$/i);
    if (m) {
      const page = 'https://streamable.com/' + m[1];
      return { kind: 'video', key: page, id: m[1], open: page, host: HOSTS['streamable.com'] };
    }
    return classifyMore(u);
  }

  /** Videos and music (not pictures). */
  const isPlayable = (info) => info.kind === 'video' || info.kind === 'embed' || info.kind === 'audio' || info.kind === 'clip';

  // ------------------------------------------------------------ linkify ---

  /** Wrap our media links that are plain text into <a>, inside `root`. */
  function linkify(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const texts = [];
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const p = t.parentElement;
      if (p && p.closest('a, .stx-media-box, textarea, stx-gif')) continue;
      URL_RX.lastIndex = 0;
      if (URL_RX.test(t.nodeValue)) texts.push(t);
    }
    let changed = false;
    for (const t of texts) {
      const s = t.nodeValue;
      const frag = document.createDocumentFragment();
      let pos = 0;
      URL_RX.lastIndex = 0;
      for (let m = URL_RX.exec(s); m; m = URL_RX.exec(s)) {
        const info = classify(m[0]);
        if (!info) continue;
        frag.appendChild(document.createTextNode(s.slice(pos, m.index)));
        const a = document.createElement('a');
        a.className = 'stx-mlink';
        a.href = info.kind === 'image' ? info.src : info.open;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.dir = 'ltr';
        a.textContent = m[0];
        frag.appendChild(a);
        pos = m.index + m[0].length;
      }
      if (!pos) continue;
      frag.appendChild(document.createTextNode(s.slice(pos)));
      t.replaceWith(frag);
      changed = true;
    }
    return changed;
  }

  function linkifyHtml(html) {
    URL_RX.lastIndex = 0;
    if (!URL_RX.test(html.replace(/<[^>]*>/g, ' '))) return html;
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    return linkify(tpl.content) ? tpl.innerHTML : html;
  }

  // Answers are rendered by threads.js from the site's original HTML; make the links
  // part of that, so the two never fight over the answer's text.
  if (T && T.plugins) {
    T.plugins.push({
      decorateHtml: (node, html) => linkifyHtml(html),
      version: () => 1,
    });
  }

  // ------------------------------------------------- resolve (background) ---

  const asked = new Map();
  function ask(url) {
    if (asked.has(url)) return asked.get(url);
    const key = 'stxMedia:' + url;
    let p;
    try {
      const hit = sessionStorage.getItem(key);
      if (hit) p = Promise.resolve(JSON.parse(hit));
    } catch (e) {
      /* ignore */
    }
    if (!p) {
      p = new Promise((resolve) => {
        try {
          if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage({ type: 'stx-media', url }, (r) => {
              void (chrome.runtime && chrome.runtime.lastError);
              resolve(r || null);
            });
          } else resolve(null);
        } catch (e) {
          resolve(null);
        }
      }).then((r) => {
        if (r) {
          try {
            sessionStorage.setItem(key, JSON.stringify(r));
          } catch (e) {
            /* full */
          }
        } else asked.delete(url); // try again later
        return r;
      });
    }
    asked.set(url, p);
    return p;
  }

  // ------------------------------------- title and picture, from the site ---
  // The site's own public "oEmbed" answer (title, cover picture), asked only
  // when the post comes near the screen, like the pictures themselves.

  const OEMBED = {
    YouTube: (i) => 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + i.key.slice(3)),
    Vimeo: (i) => 'https://vimeo.com/api/oembed.json?width=640&url=' + encodeURIComponent(i.open),
    Spotify: (i) => 'https://open.spotify.com/oembed?url=' + encodeURIComponent(i.open),
    SoundCloud: (i) => 'https://soundcloud.com/oembed?format=json&url=' + encodeURIComponent(i.open),
    TikTok: (i) => 'https://www.tiktok.com/oembed?url=' + encodeURIComponent(i.open),
  };
  const THUMB_HOSTS = /(?:^|\.)(?:ytimg\.com|vimeocdn\.com|scdn\.co|spotifycdn\.com|sndcdn\.com|tiktokcdn\.com|tiktokcdn-us\.com|tiktokcdn-eu\.com|ibyteimg\.com)$/i;
  const told = new Map();
  function about(info) {
    const make = OEMBED[info.host];
    if (!make) return Promise.resolve(null);
    if (told.has(info.key)) return told.get(info.key);
    const key = 'stxAbout:' + info.key;
    let p = null;
    try {
      const hit = sessionStorage.getItem(key);
      if (hit) p = Promise.resolve(JSON.parse(hit));
    } catch (e) {
      /* ignore */
    }
    if (!p) {
      p = fetch(make(info), { credentials: 'omit', referrerPolicy: 'no-referrer' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (!j) return null;
          let thumb = typeof j.thumbnail_url === 'string' ? j.thumbnail_url : '';
          try {
            const t = new URL(thumb);
            if (t.protocol !== 'https:' || !THUMB_HOSTS.test(t.hostname)) thumb = '';
          } catch (e) {
            thumb = '';
          }
          const clean = (x) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, 140) : '');
          const out = { title: clean(j.title), author: clean(j.author_name), thumb };
          try {
            sessionStorage.setItem(key, JSON.stringify(out));
          } catch (e) {
            /* full */
          }
          return out;
        })
        .catch(() => null);
    }
    told.set(info.key, p);
    return p;
  }

  // ----------------------------------------------------------- building ---

  const ICON_OPEN =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 3h7v7h-2V6.41l-9.29 9.3-1.42-1.42L17.59 5H14V3zM5 5h6v2H7v10h10v-4h2v6H5V5z"/></svg>';
  const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13l11-6.5z"/></svg>';
  const ICON_ZOOM =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.5 14h-.79l-.28-.27A6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14zm.5-7H9v2H7v1h2v2h1v-2h2V9h-2z"/></svg>';

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function caption(info, label) {
    const a = el('a', 'stx-mi-cap');
    a.href = info.open;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.title = 'פתיחה ב-' + info.host;
    const host = el('span', 'stx-mi-host stx-h-' + info.host.toLowerCase().replace(/[^a-z]/g, ''));
    host.textContent = info.host;
    a.appendChild(host);
    const txt = el('span', 'stx-mi-label');
    txt.dir = 'auto';
    txt.textContent = label;
    a.appendChild(txt);
    a.insertAdjacentHTML('beforeend', ICON_OPEN);
    return a;
  }

  function setRatio(frame, w, h) {
    if (w > 0 && h > 0) frame.style.aspectRatio = w + ' / ' + h;
  }

  function buildImage(info) {
    const item = el('div', 'stx-mi stx-mi-img stx-loading');
    const frame = el('button', 'stx-mi-frame');
    frame.type = 'button';
    frame.title = 'הגדלת התמונה';
    frame.setAttribute('aria-label', 'הגדלת התמונה');
    const img = el('img');
    img.alt = 'תמונה מ-' + info.host;
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('load', () => {
      item.classList.remove('stx-loading');
      frame.style.aspectRatio = ''; // the picture sizes itself now
    });
    let tries = 0;
    img.addEventListener('error', () => {
      // Gyazo: the picture's file type isn't in the link, so try the others
      if (info.srcs && ++tries < info.srcs.length) {
        img.src = info.srcs[tries];
        item.__stxFull = img.src;
      } else item.classList.add('stx-failed');
    });
    frame.appendChild(img);
    frame.insertAdjacentHTML('beforeend', '<span class="stx-mi-zoom">' + ICON_ZOOM + '</span>');
    item.appendChild(frame);
    item.appendChild(caption(info, 'תמונה'));
    item.__stxLoad = () => {
      if (info.kind === 'image') {
        img.src = info.src;
        item.__stxFull = info.src;
        return;
      }
      ask(info.key).then((r) => {
        if (!r || !r.image) {
          item.classList.add('stx-failed');
          return;
        }
        setRatio(frame, r.width, r.height);
        img.src = r.image;
        item.__stxFull = r.image;
      });
    };
    return item;
  }

  function buildVideo(info) {
    const item = el('div', 'stx-mi stx-mi-video');
    const frame = el('button', 'stx-mi-frame stx-mi-play');
    frame.type = 'button';
    frame.title = 'הפעלת הסרטון';
    frame.setAttribute('aria-label', 'הפעלת הסרטון');
    setRatio(frame, 16, 9);
    const poster = el('img', 'stx-mi-poster');
    poster.alt = '';
    poster.referrerPolicy = 'no-referrer';
    poster.addEventListener('error', () => poster.remove());
    frame.appendChild(poster);
    frame.insertAdjacentHTML('beforeend', '<span class="stx-mi-playbtn">' + ICON_PLAY + '</span>');
    item.appendChild(frame);
    const cap = caption(info, 'סרטון');
    item.appendChild(cap);
    item.__stxLoad = () => {
      ask(info.key).then((r) => {
        if (!r) return;
        setRatio(frame, r.width, r.height);
        if (r.poster) poster.src = r.poster;
        if (r.title) cap.querySelector('.stx-mi-label').textContent = r.title;
      });
    };
    frame.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const holder = el('div', 'stx-mi-frame stx-mi-player');
      holder.style.aspectRatio = frame.style.aspectRatio;
      const iframe = el('iframe');
      iframe.src = 'https://streamable.com/e/' + encodeURIComponent(info.id) + '?autoplay=1';
      iframe.allow = 'autoplay; fullscreen; picture-in-picture';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'no-referrer';
      iframe.title = 'סרטון מ-Streamable';
      holder.appendChild(iframe);
      frame.replaceWith(holder);
    });
    return item;
  }

  /** The site's player in place of the preview (only after a click). */
  function playerFor(info) {
    if (info.kind === 'video') return 'https://streamable.com/e/' + encodeURIComponent(info.id) + '?autoplay=1';
    if (info.twitch) return 'https://' + (info.twitch.startsWith('clip=') ? 'clips.twitch.tv/embed?' : 'player.twitch.tv/?') + info.twitch + '&parent=' + encodeURIComponent(location.hostname) + '&autoplay=true';
    return info.player;
  }

  function iframeOf(info) {
    const iframe = el('iframe');
    iframe.src = playerFor(info);
    iframe.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = info.host === 'YouTube' ? 'strict-origin-when-cross-origin' : 'no-referrer';
    iframe.title = (info.kind === 'audio' ? 'שיר מ-' : 'סרטון מ-') + info.host;
    iframe.loading = 'lazy';
    return iframe;
  }

  /** A video from YouTube, Vimeo, TikTok, Instagram, Twitch or Dailymotion: preview + play. */
  function buildEmbed(info) {
    const item = el('div', 'stx-mi stx-mi-video' + (info.tall ? ' stx-mi-tall' : ''));
    const frame = el('button', 'stx-mi-frame stx-mi-play stx-mi-site-' + info.host.toLowerCase().replace(/[^a-z]/g, ''));
    frame.type = 'button';
    frame.title = 'הפעלת הסרטון';
    frame.setAttribute('aria-label', 'הפעלת הסרטון מ-' + info.host);
    setRatio(frame, info.ratio[0], info.ratio[1]);
    const poster = el('img', 'stx-mi-poster');
    poster.alt = '';
    poster.referrerPolicy = 'no-referrer';
    let tried = 0;
    poster.addEventListener('error', () => {
      if (info.posters && ++tried < info.posters.length) poster.src = info.posters[tried];
      else poster.remove();
    });
    poster.addEventListener('load', () => frame.classList.add('stx-mi-has-poster'));
    frame.appendChild(poster);
    const mark = el('span', 'stx-mi-sitemark');
    mark.textContent = info.host;
    frame.appendChild(mark);
    frame.insertAdjacentHTML('beforeend', '<span class="stx-mi-playbtn">' + ICON_PLAY + '</span>');
    item.appendChild(frame);
    const cap = caption(info, 'סרטון');
    item.appendChild(cap);
    item.__stxLoad = () => {
      if (info.posters) poster.src = info.posters[0];
      else if (info.poster) poster.src = info.poster;
      about(info).then((a) => {
        if (!a) return;
        if (a.thumb && !info.poster) poster.src = a.thumb;
        if (a.title) cap.querySelector('.stx-mi-label').textContent = a.title;
      });
    };
    frame.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const holder = el('div', 'stx-mi-frame stx-mi-player');
      holder.style.aspectRatio = frame.style.aspectRatio;
      holder.appendChild(iframeOf(info));
      frame.replaceWith(holder);
    });
    return item;
  }

  /** A song / album from Spotify or SoundCloud: its cover, name and artist; the site's player on play. */
  function buildAudio(info) {
    const item = el('div', 'stx-mi stx-mi-audio');
    const bar = el('button', 'stx-mi-audiobar stx-mi-site-' + info.host.toLowerCase());
    bar.type = 'button';
    bar.setAttribute('aria-label', 'האזנה ב-' + info.host);
    const cover = el('span', 'stx-mi-cover');
    const img = el('img');
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('load', () => cover.classList.add('stx-mi-has-cover'));
    img.addEventListener('error', () => img.remove());
    cover.appendChild(img);
    cover.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg>');
    bar.appendChild(cover);
    const words = el('span', 'stx-mi-audiowords');
    const t = el('span', 'stx-mi-audiotxt');
    t.dir = 'auto';
    t.textContent = info.host === 'Spotify' ? 'מוזיקה ב-Spotify' : 'שיר ב-SoundCloud';
    const by = el('span', 'stx-mi-audioby');
    by.dir = 'auto';
    by.textContent = 'לחצו להאזנה';
    words.append(t, by);
    bar.appendChild(words);
    bar.insertAdjacentHTML('beforeend', '<span class="stx-mi-audioplay">' + ICON_PLAY + '</span>');
    item.appendChild(bar);
    item.__stxLoad = () =>
      about(info).then((a) => {
        if (!a) return;
        if (a.thumb) img.src = a.thumb;
        if (a.title) t.textContent = a.title;
        if (a.author) by.textContent = a.author;
        bar.setAttribute('aria-label', 'האזנה ל-' + (a.title || '') + ' ב-' + info.host);
      });
    bar.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const holder = el('div', 'stx-mi-audioplayer');
      holder.style.height = info.height + 'px';
      holder.appendChild(iframeOf(info));
      bar.replaceWith(holder);
    });
    item.appendChild(caption(info, info.host === 'Spotify' ? 'מוזיקה' : 'שיר'));
    return item;
  }

  /** A short clip (Imgur .gifv, Discord / Gyazo .mp4): plays silently in a loop, like a GIF. */
  function buildClip(info) {
    const item = el('div', 'stx-mi stx-mi-img stx-mi-clip');
    const frame = el('div', 'stx-mi-frame');
    const v = el('video');
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.controls = true;
    v.preload = 'metadata';
    v.setAttribute('aria-label', 'סרטון קצר מ-' + info.host);
    v.addEventListener('error', () => item.classList.add('stx-failed'));
    frame.appendChild(v);
    item.appendChild(frame);
    item.appendChild(caption(info, 'סרטון קצר'));
    item.__stxLoad = () => {
      v.src = info.src;
      const auto = !globalThis.StipsSettings || globalThis.StipsSettings.get('autoplay') !== 'off';
      if (auto && !matchMedia('(prefers-reduced-motion: reduce)').matches) v.autoplay = true;
    };
    return item;
  }

  // load pictures / posters only when the post is close to the screen
  const io =
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          (entries) => {
            for (const en of entries) {
              if (!en.isIntersecting) continue;
              io.unobserve(en.target);
              const f = en.target.__stxLoad;
              en.target.__stxLoad = null;
              if (f) f();
            }
          },
          { rootMargin: '600px 0px' }
        )
      : null;

  function buildBox(infos, compact) {
    const pictures = infos.filter((i) => i.kind === 'image').length;
    const box = el('div', 'stx-media-box' + (compact ? ' stx-compact' : '') + (pictures > 1 ? ' stx-multi' : ''));
    box.dataset.key = infos.map((i) => i.key).join(' ');
    for (const info of infos) {
      const build = { video: buildVideo, embed: buildEmbed, audio: buildAudio, clip: buildClip }[info.kind] || buildImage;
      const item = build(info);
      box.appendChild(item);
      if (!item.__stxLoad) continue;
      if (io) io.observe(item);
      else item.__stxLoad();
    }
    // Clicks here are ours: don't let the card or chat bubble act on them.
    box.addEventListener('click', (e) => {
      const frame = e.target.closest('.stx-mi-img .stx-mi-frame');
      if (frame) {
        e.preventDefault();
        const item = frame.closest('.stx-mi');
        if (item.__stxFull) openLightbox(item.__stxFull, infoOf(item));
      }
      e.stopPropagation();
    });
    infos.forEach((info, i) => (box.children[i].__stxInfo = info));
    return box;
  }
  const infoOf = (item) => item.__stxInfo;

  // ------------------------------------------------------------ lightbox ---

  let lightbox = null;
  function openLightbox(src, info) {
    closeLightbox();
    lightbox = el('div', 'stx-lightbox');
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-label', 'תמונה');
    const img = el('img');
    img.src = src;
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    const close = el('button', 'stx-lb-close', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>');
    close.type = 'button';
    close.title = 'סגירה';
    close.setAttribute('aria-label', 'סגירה');
    const open = el('a', 'stx-lb-open');
    open.href = info ? info.open : src;
    open.target = '_blank';
    open.rel = 'noopener noreferrer';
    open.innerHTML = 'פתיחה ב-' + (info ? info.host : 'אתר המקור') + ' ' + ICON_OPEN;
    lightbox.append(img, close, open);
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox || e.target.closest('.stx-lb-close')) closeLightbox();
    });
    document.body.appendChild(lightbox);
    requestAnimationFrame(() => lightbox && lightbox.classList.add('stx-show'));
    close.focus();
  }
  function closeLightbox() {
    if (lightbox) lightbox.remove();
    lightbox = null;
  }
  document.addEventListener(
    'keydown',
    (e) => {
      if (lightbox && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeLightbox();
      }
    },
    true
  );
  window.addEventListener('popstate', closeLightbox);

  // ------------------------------------------------------------- posts ---

  function mediaIn(nodes) {
    const seen = new Set();
    const out = [];
    const videos = SETTING('mediaVideos');
    for (const n of nodes) {
      n.querySelectorAll('a[href]').forEach((a) => {
        if (a.closest('.stx-media-box, stx-gif')) return;
        const info = classify(a.getAttribute('href'));
        if (info && !videos && isPlayable(info)) return;
        if (info && !seen.has(info.key) && out.length < MAX_PER_POST) {
          seen.add(info.key);
          out.push(info);
        }
      });
    }
    return out;
  }

  /** Put (or update) the media box right after `after`. */
  function place(after, infos, compact) {
    let box = after.nextElementSibling;
    if (box && !box.classList.contains('stx-media-box')) box = null;
    const key = infos.map((i) => i.key).join(' ');
    if (!infos.length) {
      if (box) box.remove();
      return;
    }
    if (box && box.dataset.key === key) return;
    const fresh = buildBox(infos, compact);
    if (box) box.replaceWith(fresh);
    else after.after(fresh);
  }

  function last(nodes) {
    return nodes.reduce((a, b) => (!a || a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? b : a), null);
  }

  // a post is looked at again only when its text changed (or its box went away)
  const done = new WeakMap(); // node -> its text when last done
  function fresh(node) {
    const t = node.textContent;
    const next = node.nextElementSibling;
    const hasBox = next && next.classList.contains('stx-media-box');
    URL_RX.lastIndex = 0;
    const links = URL_RX.test(t);
    URL_RX.lastIndex = 0;
    if (done.get(node) === t && (hasBox || !links)) return false;
    done.set(node, t);
    return true;
  }

  function run() {
    timer = 0;
    if (!SETTING('media')) return;
    // answers (and pen-friend posts)
    document.querySelectorAll('app-item-list app-item .item-card .content > section').forEach((section) => {
      if (!fresh(section)) return;
      if (!T) linkify(section);
      place(section, mediaIn([section]), false);
    });
    // a question opened from a link: Stips's plain page (answers in .article)
    document.querySelectorAll('.article .paragraph:not(.pirs) .textWrapper > .text').forEach((text) => {
      if (!fresh(text)) return;
      linkify(text);
      place(text, mediaIn([text]), false);
    });
    // the question: its text and its attached link
    document.querySelectorAll('app-item-screen .page-item-card').forEach((card) => {
      const parts = Array.from(card.querySelectorAll('.text-content > section, .item-links')).filter(
        (n) => !n.closest('app-item-list')
      );
      if (!parts.length) return;
      parts.forEach((p) => {
        if (p.tagName === 'SECTION') linkify(p);
      });
      place(last(parts), mediaIn(parts), false);
    });
    // private messages
    document.querySelectorAll('.chat-message-area .msg-content-text').forEach((msg) => {
      if (!fresh(msg)) return;
      linkify(msg);
      place(msg, mediaIn([msg]), true);
    });
    observer.takeRecords();
  }

  const SETTING = (k) => !globalThis.StipsSettings || globalThis.StipsSettings.on(k);
  let timer = 0;
  function schedule() {
    if (!timer) timer = (globalThis.StipsIdle ? globalThis.StipsIdle.later(run, 120) : setTimeout(run, 120)); // after a scroll stops (idle.js)
  }
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  schedule();

  globalThis.StipsMedia = { classify, linkifyHtml, URL_RX, openLightbox, isPlayable };
})();
