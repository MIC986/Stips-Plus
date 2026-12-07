/* Stips+ — pictures and videos inside posts.
 *
 * A link to an imgbb / postimg picture or a Streamable video, in a question, its
 * attached link, an answer or a private message, is shown right under the text:
 * the picture itself (click to enlarge) or the video (click to play). The link
 * stays in the text and becomes clickable.
 *
 *   i.ibb.co/…/x.jpg, i.postimg.cc/…/x.png   direct picture: shown as is
 *   ibb.co/abc, postimg.cc/abc               picture page: background.js reads the
 *                                            picture's address from the page
 *   streamable.com/abc                       video: poster + play, then Streamable's player
 */
(function () {
  'use strict';
  if (window.top !== window) return;

  const T = globalThis.StipsThreads;
  const MAX_PER_POST = 4;

  // Where links can be. Leading "https://" / "www." are optional; people often paste
  // "ibb.co/abc" by hand.
  const URL_RX =
    /(?<![A-Za-z0-9.\/@_-])(?:https?:\/\/)?(?:www\.)?(?:i\.(?:ibb\.co|postimg\.cc)\/[A-Za-z0-9]+\/[^\s<>"']+?\.(?:jpe?g|png|gif|webp)(?:\?[^\s<>"']*)?|(?:ibb\.co|postimg\.cc)\/(?:image\/)?[A-Za-z0-9]{5,16}(?![A-Za-z0-9\/])|streamable\.com\/(?:[eos]\/)?[A-Za-z0-9]{3,16}(?![A-Za-z0-9\/]))/gi;

  const HOSTS = { 'ibb.co': 'ImgBB', 'postimg.cc': 'Postimages', 'streamable.com': 'Streamable' };

  /** What a link points to, or null if it's not one of ours. */
  function classify(raw) {
    if (!raw) return null;
    const u = String(raw)
      .trim()
      .replace(/^(?:https?:\/\/)?(?:www\.)?/i, 'https://');
    let m = u.match(/^https:\/\/i\.(ibb\.co|postimg\.cc)\/[A-Za-z0-9]+\/[^\s<>"']+\.(?:jpe?g|png|gif|webp)(?:\?[^\s<>"']*)?$/i);
    if (m) {
      const host = m[1].toLowerCase();
      return { kind: 'image', key: u, src: u, open: u, host: HOSTS[host] };
    }
    m = u.match(/^https:\/\/(ibb\.co|postimg\.cc)\/(image\/)?([A-Za-z0-9]{5,16})\/?$/i);
    if (m) {
      const host = m[1].toLowerCase();
      const page = 'https://' + host + '/' + (m[2] ? 'image/' : '') + m[3];
      return { kind: 'page', key: page, open: page, host: HOSTS[host] };
    }
    m = u.match(/^https:\/\/streamable\.com\/(?:[eos]\/)?([A-Za-z0-9]{3,16})\/?(?:\?.*)?$/i);
    if (m) {
      const page = 'https://streamable.com/' + m[1];
      return { kind: 'video', key: page, id: m[1], open: page, host: HOSTS['streamable.com'] };
    }
    return null;
  }

  // ------------------------------------------------------------ linkify ---

  /** Wrap our media links that are plain text into <a>, inside `root`. */
  function linkify(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const texts = [];
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const p = t.parentElement;
      if (p && p.closest('a, .stx-media-box, textarea')) continue;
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
    const host = el('span', 'stx-mi-host stx-h-' + info.host.toLowerCase());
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
    img.addEventListener('error', () => item.classList.add('stx-failed'));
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
    const pictures = infos.filter((i) => i.kind !== 'video').length;
    const box = el('div', 'stx-media-box' + (compact ? ' stx-compact' : '') + (pictures > 1 ? ' stx-multi' : ''));
    box.dataset.key = infos.map((i) => i.key).join(' ');
    for (const info of infos) {
      const item = info.kind === 'video' ? buildVideo(info) : buildImage(info);
      box.appendChild(item);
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
    for (const n of nodes) {
      n.querySelectorAll('a[href]').forEach((a) => {
        if (a.closest('.stx-media-box')) return;
        const info = classify(a.getAttribute('href'));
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

  function run() {
    timer = 0;
    // answers
    document.querySelectorAll('app-item-list app-item .item-card .content > section').forEach((section) => {
      if (!T) linkify(section);
      place(section, mediaIn([section]), false);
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
      linkify(msg);
      place(msg, mediaIn([msg]), true);
    });
    observer.takeRecords();
  }

  let timer = 0;
  function schedule() {
    if (!timer) timer = setTimeout(run, 120);
  }
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  schedule();

  globalThis.StipsMedia = { classify, linkifyHtml, URL_RX };
})();
