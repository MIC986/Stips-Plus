/*
 * Stips++ — how a GIF or a sticker is written in a post (no DOM, tested).
 *
 * A post holds plain text that everyone can read: a short Hebrew line that
 * says what it is, and the link to it (people without Stips++ open it):
 *
 *   סטיקר: פרצוף עם דמעות שמחה
 *   https://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.gif
 *
 *   גיף: חתול רוקד
 *   https://static.klipy.com/ii/…/….webp
 *
 * Up to version 1.1 the line ended with " · נוסף על ידי סטיפס++"; those posts
 * (and the even older "סטיפס+") are read the same way.
 *
 * Stickers are Google's animated Noto emoji (CC BY 4.0). GIFs are links to
 * the big GIF sites: KLIPY (Stips++'s own GIF search), GIPHY, Tenor, Imgur,
 * the ones the system's GIF pickers put in (Windows's Win + ., the phone
 * keyboards), or copied from any of those sites. Older posts linked GIFs on Wikimedia Commons; those are
 * still read. Stips++ draws all of them as pictures. A link alone (no label
 * line) is drawn too.
 */
(function (root) {
  'use strict';

  const STICKER = 'סטיקר';
  // Until 1.1 the label line ended with this (not written any more, still read).
  const CREDIT = 'נוסף על ידי סטיפס++';
  const CREDIT_RX = /\s*·?\s*נוסף (?:על ידי|עם) סטיפס\+{0,2}\s*$/; // older posts say סטיפס+
  // On an answer, Stips's own link field (with a title) points here.
  const HOME = 'https://github.com/MIC986/Stips-Plus';
  const HOME_NAME = 'סטיפס++';
  const GIF = 'גיף';

  const NOTO = 'https://fonts.gstatic.com/s/e/notoemoji/latest/';
  const COMMONS = 'https://commons.wikimedia.org/wiki/';

  const CP_RX = /^[0-9a-f]{4,6}(?:_[0-9a-f]{4,6}){0,9}$/;

  // ---------------------------------------------------------- stickers ---

  const stickerUrl = (cp) => NOTO + cp + '/512.gif';
  const stickerStill = (cp) => NOTO + cp + '/emoji.svg';
  const stickerMoving = (cp) => NOTO + cp + '/512.webp';

  /** The emoji itself, for the code points of a sticker ("1f602", "1f62e_200d_1f4a8"). */
  function stickerChar(cp) {
    try {
      return String.fromCodePoint(...cp.split('_').map((h) => parseInt(h, 16)));
    } catch (e) {
      return '';
    }
  }

  /** The key the Hebrew emoji names use ("-" joins, "_" for the zero-width joiner, no FE0F). */
  function nameKey(cp) {
    return cp
      .split('_')
      .filter((h) => h !== 'fe0f')
      .join('-')
      .replace(/-200d-/g, '_');
  }

  // -------------------------------------------------------------- GIFs ---

  /** "Cat_fall 150x300.gif" -> "Cat_fall_150x300.gif" (the file's name as Commons writes it). */
  function fileName(name) {
    let n = String(name || '').trim();
    try {
      if (/%[0-9a-f]{2}/i.test(n)) n = decodeURIComponent(n);
    } catch (e) {
      /* keep it */
    }
    n = n.replace(/^(?:File|Image|קובץ):/i, '').replace(/ /g, '_');
    if (!/^[^\s/<>"#?|{}[\]]{1,200}\.gif$/i.test(n)) return '';
    return n.charAt(0).toUpperCase() + n.slice(1);
  }

  /** Characters a link can keep as they are; the rest is written as %xx (brackets, quotes, Hebrew). */
  function encodeTitle(name) {
    return encodeURIComponent(String(name).replace(/ /g, '_')).replace(/%2C/g, ',').replace(/%3A/g, ':').replace(/%40/g, '@').replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  }

  const gifPage = (file) => COMMONS + 'File:' + encodeTitle(file);
  /** A copy of the GIF at this width (Commons makes it; tiny GIFs come back as they are). */
  const gifAt = (file, width) => COMMONS + 'Special:FilePath/' + encodeTitle(file) + (width ? '?width=' + Math.round(width) : '');

  /** upload.wikimedia.org/wikipedia/commons/7/78/Name.gif -> "Name.gif" */
  function fileFromUpload(url) {
    const m = String(url || '').match(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?#]+\.gif)(?:[/?#]|$)/i);
    return m ? fileName(m[1]) : '';
  }

  const LICENSES = { by: 'CC BY', 'by-sa': 'CC BY-SA', cc0: 'CC0', pdm: 'נחלת הכלל', 'by-nd': 'CC BY-ND', 'by-nc': 'CC BY-NC', 'by-nc-sa': 'CC BY-NC-SA', 'by-nc-nd': 'CC BY-NC-ND' };
  function licenseName(code, version) {
    const c = String(code || '').toLowerCase();
    if (!LICENSES[c]) return '';
    return LICENSES[c] + (version && c !== 'cc0' && c !== 'pdm' ? ' ' + String(version).replace(/[^0-9.]/g, '') : '');
  }

  /** Text that goes on one line of a label: no links, no line breaks, not too long. */
  function tidy(s, max) {
    let t = String(s || '')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/[·|]/g, '-')
      .replace(/\s+/g, ' ')
      .trim();
    if (t.length > max) t = t.slice(0, max - 1).trim() + '…';
    return t;
  }

  /** A readable title from a file name: "File:Cat_fall_150x300_6fps.gif" -> "Cat fall 150x300 6fps". */
  function titleOf(file) {
    return tidy(String(file || '').replace(/^File:/i, '').replace(/\.gif$/i, '').replace(/_/g, ' '), 60);
  }

  // ------------------------------------------------- GIFs on GIF sites ---

  const HOSTS = { giphy: 'GIPHY', tenor: 'Tenor', imgur: 'Imgur', klipy: 'KLIPY', commons: 'Wikimedia Commons', kitchen: 'Emoji Kitchen', gboard: 'Gboard' };
  const GIPHY_ID = '[A-Za-z0-9]{6,40}';
  const SITE_RX = [
    // media.giphy.com/media/<id>/giphy.gif, media2.giphy.com/media/v1.<tracking>/<id>/200.webp, i.giphy.com/media/<id>/giphy.gif
    ['giphy', new RegExp('^https?://(?:media\\d?|i)\\.giphy\\.com/media/(?:v1\\.[A-Za-z0-9_=-]+/)?(' + GIPHY_ID + ')/[A-Za-z0-9_.-]{1,40}\\.(?:gif|webp)(?:\\?[^\\s<>"]*)?$')],
    // i.giphy.com/<id>.gif
    ['giphy', new RegExp('^https?://i\\.giphy\\.com/(' + GIPHY_ID + ')\\.(?:gif|webp)$')],
    // giphy.com/gifs/funny-cat-<id>, giphy.com/stickers/<id>, giphy.com/embed/<id>
    ['giphy', new RegExp('^https?://(?:www\\.)?giphy\\.com/(?:gifs|stickers|embed)/(?:[A-Za-z0-9-]*-)?(' + GIPHY_ID + ')/?(?:[?#][^\\s<>"]*)?$')],
    // media.tenor.com/<id>/<name>.gif (also media1, c.tenor.com, media1.tenor.com/m/<id>/...)
    ['tenor', /^https?:\/\/(?:media1?|c)\.tenor\.com\/(?:m\/)?([A-Za-z0-9_-]{8,48})\/([A-Za-z0-9_.%-]{1,120}\.(?:gif|webp))$/],
    // tenor.com/view/<name>-gif-<number>: Tenor turns the page link + ".gif" into the GIF itself
    ['tenorview', /^https?:\/\/(?:www\.)?tenor\.com\/(?:[a-z]{2}(?:-[A-Za-z]{2})?\/)?view\/([A-Za-z0-9%_-]{0,160}?-?(\d{5,15}))(?:\.gif)?\/?(?:[?#][^\s<>"]*)?$/],
    // tenor.com/<short>.gif (Tenor's short links)
    ['tenorshort', /^https?:\/\/(?:www\.)?tenor\.com\/([A-Za-z0-9]{4,12})\.gif$/],
    // i.imgur.com/<id>.gif
    ['imgur', /^https?:\/\/i\.imgur\.com\/([A-Za-z0-9]{5,10})\.gif$/],
    // Gboard's Emoji Kitchen stickers: www.gstatic.com/android/keyboard/emojikitchen/<date>/<u1f600>/<u1f600_u1f970>.png
    ['kitchen', /^https:\/\/www\.gstatic\.com\/android\/keyboard\/emojikitchen\/(\d{8}\/[a-z0-9-]{2,40}\/[a-z0-9_-]{2,90}\.png)$/],
    // Gboard's own stickers: www.gstatic.com/allo/stickers/pack-5/v3/xxhdpi/2.png (and its other sticker folders)
    ['gboard', /^https:\/\/www\.gstatic\.com\/((?:allo\/stickers|android\/keyboard\/(?:stickers|expressions))\/[A-Za-z0-9_\/-]{1,120}\.(?:png|gif|webp))$/],
    // static.klipy.com/.../<name>.gif
    ['klipy', /^https?:\/\/(static\d?\.klipy\.com\/[A-Za-z0-9_./-]{4,200}\.(?:gif|webp))$/],
  ];

  /**
   * A link to a GIF on one of the GIF sites -> { host, id, src (the GIF itself),
   * link (where it opens), key }, or null. Each GIF gets one form of its link,
   * so the same GIF is always written the same way.
   */
  function parseGifUrl(url) {
    const u = String(url || '').trim().replace(/&amp;/g, '&');
    if (u.length > 600) return null;
    for (const [host, rx] of SITE_RX) {
      const m = u.match(rx);
      if (!m) continue;
      if (host === 'giphy') {
        const src = 'https://media.giphy.com/media/' + m[1] + '/giphy.gif';
        return { host, id: m[1], key: 'giphy:' + m[1], src, link: src };
      }
      if (host === 'tenor') {
        const src = 'https://media.tenor.com/' + m[1] + '/' + m[2];
        return { host, id: m[1], key: 'tenor:' + m[1], src, link: src };
      }
      if (host === 'tenorview') {
        const src = 'https://tenor.com/view/' + m[1] + '.gif';
        return { host: 'tenor', id: m[2], key: 'tenor:' + m[2], src, link: src };
      }
      if (host === 'tenorshort') {
        const src = 'https://tenor.com/' + m[1].toLowerCase() + '.gif';
        return { host: 'tenor', id: m[1].toLowerCase(), key: 'tenor:' + m[1].toLowerCase(), src, link: src };
      }
      if (host === 'imgur') {
        const src = 'https://i.imgur.com/' + m[1] + '.gif';
        return { host, id: m[1], key: 'imgur:' + m[1], src, link: src };
      }
      if (host === 'gboard') {
        const src = 'https://www.gstatic.com/' + m[1];
        return { host, id: m[1], key: 'gboard:' + m[1], src, link: src };
      }
      if (host === 'kitchen') {
        const src = 'https://www.gstatic.com/android/keyboard/emojikitchen/' + m[1];
        return { host, id: m[1], key: 'kitchen:' + m[1], src, link: src };
      }
      const src = 'https://' + m[1];
      return { host, id: m[1], key: 'klipy:' + m[1], src, link: src };
    }
    return null;
  }

  /** The GIF of a found or saved item (Commons files by width). */
  function gifSrc(g, width) {
    if (!g) return '';
    if (g.file) return gifAt(g.file, width);
    // GIPHY keeps a copy 200 pixels wide: enough for a small preview
    if (g.host === 'giphy' && g.id && width && width <= 240) return 'https://media.giphy.com/media/' + g.id + '/200w.gif';
    return g.src || '';
  }
  /** Where the GIF opens. */
  const gifLink = (g) => (g && g.file ? gifPage(g.file) : (g && (g.link || g.src)) || '');
  /** The name of the site the GIF is on. */
  const gifHost = (g) => HOSTS[g && g.file ? 'commons' : g && g.host] || '';
  /** A short name for the GIF. */
  const gifTitle = (g) => (g && g.label) || (g && g.title) || (g && g.file ? titleOf(g.file) : 'גיף' + (gifHost(g) ? ' מ-' + gifHost(g) : ''));
  /** One key per GIF ("giphy:abc", "commons:Cat.gif"). */
  const gifKey = (g) => (g && g.file ? 'commons:' + g.file : (g && g.key) || '');

  // ------------------------------------------------------------ writing ---

  /** The label line: "גיף: חתול רוקד", or "גיף" alone. */
  const label = (kind, name) => kind + (name ? ': ' + name : '');

  /** The two lines of a sticker. */
  function buildSticker(cp, name) {
    if (!CP_RX.test(cp)) return '';
    return label(STICKER, tidy(name, 60)) + '\n' + stickerUrl(cp);
  }

  /** The two lines of a GIF: { url, title } (a GIF site link), or the old { file, title, creator, license } (Commons). */
  function buildGif(g) {
    if (g && g.url) {
      const p = parseGifUrl(g.url);
      if (!p) return '';
      return label(GIF, tidy(g.title, 60)) + '\n' + p.src;
    }
    const file = fileName(g && g.file);
    if (!file) return '';
    const parts = [tidy(g.title, 60) || titleOf(file)];
    const by = tidy(g.creator, 40);
    if (by) parts.push('יוצר: ' + by);
    const lic = tidy(g.license, 24);
    if (lic) parts.push('רישיון: ' + lic);
    return label(GIF, parts.join(' · ')) + '\n' + gifPage(file);
  }

  /** Add a block to text the user already wrote: on its own lines, at the end. */
  function append(text, block) {
    const t = String(text || '').replace(/\s+$/, '');
    return t ? t + '\n' + block : block;
  }

  // ------------------------------------------------------------ reading ---

  const URL_PART =
    '(https?:\\/\\/(?:fonts\\.gstatic\\.com\\/s\\/e\\/notoemoji\\/(?:latest|[0-9.]+)\\/([0-9a-f_]{4,70})\\/(?:512\\.(?:gif|webp)|emoji\\.svg|lottie\\.json)' +
    '|commons\\.wikimedia\\.org\\/wiki\\/(?:File:|Special:FilePath\\/)([^\\s<>"?#]+?\\.gif)(?:\\?[^\\s<>"]*)?' +
    '|upload\\.wikimedia\\.org\\/wikipedia\\/commons\\/(?:thumb\\/)?[0-9a-f]\\/[0-9a-f]{2}\\/([^\\s<>"/?#]+?\\.gif)(?:\\/[^\\s<>"]*)?' +
    '|(?:(?:media\\d?|i)\\.giphy\\.com|(?:www\\.)?giphy\\.com\\/(?:gifs|stickers|embed)|(?:media1?|c)\\.tenor\\.com|i\\.imgur\\.com|static\\d?\\.klipy\\.com)\\/[^\\s<>"]+))';
  const LABEL_PART = '(?:(?:^|\\n)([ \\t]*(' + STICKER + '|' + GIF + ')(?::[^\\n]{0,240})?)\\n[ \\t]*)?';
  const RX = new RegExp(LABEL_PART + URL_PART + '(?![^\\s<>"])', 'gi');

  /**
   * GIFs and stickers in a text. Each: { start, end, kind: 'sticker'|'gif', cp | file,
   * label (the text after "סטיקר:" / "גיף:"), url }. `start` is where the label
   * line starts (or the link, if there is no label). A line break before the
   * label is not part of it.
   */
  function find(text) {
    const s = String(text || '');
    const out = [];
    RX.lastIndex = 0;
    for (let m = RX.exec(s); m; m = RX.exec(s)) {
      const url = m[3];
      let start = m.index;
      if (m[1] != null && s.charAt(start) === '\n') start++;
      const urlStart = m.index + m[0].length - url.length;
      let item = null;
      if (m[4]) {
        const cp = m[4].toLowerCase();
        if (CP_RX.test(cp)) item = { kind: 'sticker', cp };
      } else if (m[5] || m[6]) {
        const file = fileName(m[5] || m[6]);
        if (file) item = { kind: 'gif', file, host: 'commons', key: 'commons:' + file };
      } else {
        const p = parseGifUrl(url);
        if (p) item = { kind: 'gif', host: p.host, id: p.id, key: p.key, src: p.src, link: p.link };
      }
      if (!item) continue;
      // a label line that names the other kind is just text
      const labelKind = m[2] ? (m[2] === STICKER ? 'sticker' : 'gif') : null;
      if (labelKind && labelKind !== item.kind) start = urlStart;
      item.start = start;
      item.end = m.index + m[0].length;
      item.urlStart = urlStart;
      item.url = url;
      item.label = labelKind === item.kind ? m[1].trim().replace(/^[^:]*:?\s*/, '').replace(CREDIT_RX, '') : '';
      out.push(item);
    }
    return out;
  }

  // A GIF's page on a GIF site (not the GIF itself): tenor.com/view/..., tenor.com/he/view/...
  const PAGE_RX = /^https:\/\/(?:www\.)?tenor\.com\/(?:[a-z]{2}(?:-[A-Za-z]{2})?\/)?view\/[A-Za-z0-9%_.-]{3,200}$/;
  const isGifPage = (url) => PAGE_RX.test(String(url || '').trim());

  /** The GIF a GIF page shows (its og:image), from the page's HTML: as parseGifUrl, or null. */
  function gifOfPage(html) {
    const s = String(html || '').slice(0, 300000);
    const m =
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i.exec(s) ||
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i.exec(s);
    if (!m) return null;
    const g = parseGifUrl(m[1].replace(/&amp;/g, '&'));
    if (!g) return null;
    const t = /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i.exec(s);
    g.title = t ? tidy(t[1].replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s*-\s*Discover & Share GIFs$/i, '').replace(/\s*GIF$/i, ''), 60) : '';
    return g;
  }

  const api = {
    STICKER, GIF, CP_RX, CREDIT, HOME, HOME_NAME, HOSTS,
    stickerUrl, stickerStill, stickerMoving, stickerChar, nameKey,
    fileName, gifPage, gifAt, fileFromUpload, licenseName, titleOf, tidy,
    parseGifUrl, gifSrc, gifLink, gifHost, gifTitle, gifKey,
    buildSticker, buildGif, append, find, isGifPage, gifOfPage,
  };
  root.StipsGifFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
