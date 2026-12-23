/*
 * Stips++ — a question and its discussion, written out in many formats (no DOM, tested).
 *
 *   build(raw, options)  -> the model: only what Stips itself shows, cleaned up
 *   formats[id].render(model, options) -> the text of that format
 *
 * Only what the site shows to everyone goes in: anonymous people stay
 * "אנונימי" with no profile, deleted or archived answers are left out, and the
 * reader's own votes are not included. Nothing is guessed: a detail Stips
 * doesn't give is left out, never filled in.
 */
(function (root) {
  'use strict';

  // Exact likes and dislikes (see vote-format.js); null when Stips's numbers don't add up.
  const VF = root.StipsVoteFormat || (typeof require === 'function' ? require('./vote-format.js') : null);
  function votesOf(count, score) {
    const s = VF && VF.split(count, score);
    return s ? VF.numbers(s.up, s.down) : null;
  }

  const inNode = typeof module !== 'undefined' && module.exports;
  const M = root.StipsMarkers || (inNode ? require('./markers.js') : null);
  const G = root.StipsGifFormat || (inNode ? require('./gif-format.js') : null);

  const SITE = 'https://stips.co.il';
  const TZ = 'Asia/Jerusalem';

  // -------------------------------------------------------------- options ---

  const OPTIONS = [
    ['description', 'תיאור השאלה', true],
    ['answers', 'תשובות', true],
    ['threads', 'תגובות מקוננות (לפי ^)', true],
    ['authors', 'שמות הכותבים', true],
    ['times', 'זמנים', true],
    ['votes', 'לייקים ודיסלייקים', true],
    ['flowers', 'פרחים ותגובות השואל/ת', true],
    ['media', 'קישורים, תמונות, גיפים וסטיקרים', true],
    ['stats', 'סטטיסטיקה של הדיון', true],
    ['source', 'קישור למקור ותאריך הייצוא', true],
    ['ids', 'מספרים מזהים', false],
  ];
  const defaults = () => Object.fromEntries(OPTIONS.map(([k, , v]) => [k, v]).concat([['order', 'site']]));

  // ---------------------------------------------------------------- time ---

  const pad = (n) => String(n).padStart(2, '0');

  /** Stips's "2026/12/11 20:03:50" (Israel time) -> { date, iso, text } or null. */
  function parseTime(s) {
    const m = String(s || '').match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (!m) return null;
    const [y, mo, d, h, mi, se] = m.slice(1).map((x) => Number(x || 0));
    const guess = Date.UTC(y, mo - 1, d, h, mi, se);
    let off = offsetAt(guess);
    off = offsetAt(guess - off * 60e3); // near a clock change, look again
    const date = new Date(guess - off * 60e3);
    const sign = off >= 0 ? '+' : '-';
    const iso = y + '-' + pad(mo) + '-' + pad(d) + 'T' + pad(h) + ':' + pad(mi) + ':' + pad(se) + sign + pad(Math.floor(Math.abs(off) / 60)) + ':' + pad(Math.abs(off) % 60);
    return { date, iso, text: pad(d) + '.' + pad(mo) + '.' + y + ' ' + pad(h) + ':' + pad(mi), ms: date.getTime() };
  }

  /** Minutes Israel time is ahead of UTC at this moment. */
  function offsetAt(ms) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
      }).formatToParts(new Date(ms));
      const v = {};
      for (const p of parts) v[p.type] = Number(p.value);
      const asUtc = Date.UTC(v.year, v.month - 1, v.day, v.hour % 24, v.minute, v.second);
      return Math.round((asUtc - ms) / 60e3);
    } catch (e) {
      return 120;
    }
  }

  /** A moment, written in Israel time. */
  function formatMoment(ms) {
    const off = offsetAt(ms);
    const d = new Date(ms + off * 60e3);
    const sign = off >= 0 ? '+' : '-';
    return {
      iso: d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':' + pad(d.getUTCSeconds()) + sign + pad(Math.floor(Math.abs(off) / 60)) + ':' + pad(Math.abs(off) % 60),
      text: pad(d.getUTCDate()) + '.' + pad(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear() + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()),
    };
  }

  function duration(min) {
    if (min < 1) return 'פחות מדקה';
    if (min < 60) return min === 1 ? 'דקה' : min + ' דקות';
    const h = Math.round(min / 60);
    if (h < 48) return h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : h + ' שעות';
    const d = Math.round(h / 24);
    return d === 2 ? 'יומיים' : d + ' ימים';
  }

  // ---------------------------------------------------------------- text ---

  function cleanText(s) {
    return String(s == null ? '' : s)
      .replace(/\uFEFF[\u200B-\u200D\u2060]+\uFEFF/g, '') // what Stips++ keeps in the text (a question's look)
      .replace(/\r\n?/g, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  const URL_RX = /\bhttps?:\/\/[^\s<>"'‏‎]+[^\s<>"'.,;:!?)\]}‏‎]/gi;

  /** Links, pictures, videos, GIFs and stickers in a text (and in the answer's link fields). */
  function mediaOf(text, extraLinks, classify) {
    const out = [];
    const seen = new Set();
    const add = (o) => {
      if (seen.has(o.url)) return;
      seen.add(o.url);
      out.push(o);
    };
    const gifs = G ? G.find(text) : [];
    for (const g of gifs) {
      if (g.kind === 'sticker') add({ type: 'sticker', url: G.stickerUrl(g.cp), title: g.label || '' });
      else add({ type: 'gif', url: G.gifLink(g), image: G.gifSrc(g, 480), title: G.gifTitle(g) });
    }
    const inGif = (i) => gifs.some((g) => i >= g.urlStart && i < g.end);
    URL_RX.lastIndex = 0;
    for (let m = URL_RX.exec(text); m; m = URL_RX.exec(text)) {
      if (inGif(m.index)) continue;
      add(linkInfo(m[0], '', classify));
    }
    for (const l of extraLinks || []) if (l && /^https?:\/\//i.test(l.url)) add(linkInfo(l.url, l.title, classify));
    return out;
  }

  function linkInfo(url, title, classify) {
    const c = classify ? classify(url) : null;
    const o = { type: 'link', url };
    if (c && c.kind === 'video') o.type = 'video';
    else if (c) o.type = 'image';
    else if (/\.(?:jpe?g|png|webp|gif)(?:\?|$)/i.test(url)) o.type = 'image';
    if (title) o.title = cleanText(title);
    return o;
  }

  // --------------------------------------------------------------- model ---

  /**
   * raw: { question: omniOmniObj ({data, extra}), answers: [ {data, extra, meta} ], exportedAt?: ms }
   * opts.classify(url): optional, Stips++'s media classifier.
   */
  function build(raw, opts) {
    opts = opts || {};
    const qd = (raw.question && raw.question.data) || {};
    const qx = (raw.question && raw.question.extra) || {};
    const qAnon = !!(qd.anonflg || qd.super_anonflg);
    const qp = qx.item_profile || {};
    const qTime = parseTime(qd.time);
    const photo = qx.content_image && (qx.content_image.url_medium || qx.content_image.url_small);
    const question = {
      id: qd.id != null ? String(qd.id) : '',
      title: cleanText(qd.q),
      text: cleanText(root.StipsQuestionFormat ? root.StipsQuestionFormat.strip(qd.text_content) : qd.text_content),
      author: person(qAnon, qd.name, qp),
      tags: Array.isArray(qd.tagslist) ? qd.tagslist.map((t) => cleanText(t)).filter(Boolean) : [],
      time: qd.time || '',
      timeIso: qTime ? qTime.iso : '',
      timeText: qTime ? qTime.text : '',
      url: qx.url ? SITE + '/' + String(qx.url).replace(/^\/+/, '') : qd.id ? SITE + '/ask/' + qd.id : '',
      link: qd.q_link && /^https?:\/\//i.test(qd.q_link) ? qd.q_link : '',
      photo: photo && /^https:\/\//.test(photo)
        ? { url: photo, credit: qx.content_image.creator_name ? cleanText(qx.content_image.creator_name) + ' · Unsplash' : '' }
        : null,
      followers: Number.isFinite(qd.pin_count) ? qd.pin_count : null,
      answerCountSite: Number.isFinite(qd.answer_count) ? qd.answer_count : null,
    };
    question.media = mediaOf(question.text, question.link ? [{ url: question.link }] : [], opts.classify);

    const list = (raw.answers || []).filter(
      (x) => x && x.data && !x.data.archive && !(x.meta && x.meta.active === false)
    );
    const answers = list.map((x, i) => {
      const d = x.data;
      const ex = x.extra || {};
      const anon = !!(d.anonflg || d.super_anonflg);
      const t = parseTime(d.time);
      const v = votesOf(d.votes_count, d.votes_score);
      const text = cleanText(d.a);
      const links = [1, 2, 3].map((k) => ({ url: d['link' + k], title: d['link' + k + 'name'] })).filter((l) => l.url);
      if (d.link && !links.some((l) => l.url === d.link)) links.unshift({ url: d.link, title: '' });
      return {
        n: i + 1,
        id: d.id != null ? String(d.id) : '',
        text,
        author: person(anon, d.name, ex.item_profile || {}),
        byAsker: !!ex.parentItemCreatorResponse,
        flower: !!ex.flowered,
        time: d.time || '',
        timeIso: t ? t.iso : '',
        timeText: t ? t.text : '',
        ms: t ? t.ms : null,
        likes: v ? v.up : null,
        dislikes: v ? v.down : null,
        votes: v ? v.total : null,
        score: v ? v.net : null,
        percent: v ? v.percent : null,
        media: mediaOf(text, links, opts.classify),
        parent: null,
        depth: 0,
        replies: [],
      };
    });

    // replies ("^"), the way threads.js reads them
    if (M) {
      answers.forEach((a, i) => {
        const mk = M.parseMarker(a.text);
        if (!mk) return;
        const p = M.parentIndex(i, mk);
        if (p < 0) return;
        a.parent = answers[p].n;
        a.depth = answers[p].depth + 1;
        answers[p].replies.push(a.n);
        // the marker said who it answers; the export says it in words instead
        if (mk.where === 'start' || mk.where === 'end') {
          const numberIsText = mk.carets !== mk.distance && i - mk.distance < 0;
          a.body = cleanText(M.stripMarkerFromHtml(a.text, mk.where, numberIsText));
        }
      });
    }
    answers.forEach((a) => {
      if (a.body == null) a.body = a.text;
    });

    return {
      source: 'Stips (stips.co.il)',
      exportedAt: formatMoment(raw.exportedAt || Date.now()),
      question,
      answers,
      stats: stats(question, answers),
    };
  }

  function person(anon, name, profile) {
    if (anon) return { name: cleanText(name) || 'אנונימי', anonymous: true };
    const nick = cleanText(profile.nickname || name) || 'אנונימי';
    const id = Number(profile.userid) || 0;
    return id ? { name: nick, anonymous: false, id: String(id), url: SITE + '/profile/' + id } : { name: nick, anonymous: false };
  }

  function stats(q, answers) {
    const named = new Set();
    let anonymous = 0;
    let likes = 0;
    let dislikes = 0;
    let votesKnown = false;
    for (const a of answers) {
      if (a.author.anonymous) anonymous++;
      else named.add(a.author.id || a.author.name);
      if (a.likes != null) {
        votesKnown = true;
        likes += a.likes;
        dislikes += a.dislikes;
      }
    }
    const top = votesKnown
      ? answers.reduce((b, a) => (a.score != null && (!b || a.score > b.score) ? a : b), null)
      : null;
    const times = answers.map((a) => a.ms).filter((x) => x != null);
    const qTime = parseTime(q.time);
    const first = times.length ? Math.min(...times) : null;
    const last = times.length ? Math.max(...times) : null;
    return {
      answers: answers.length,
      topLevel: answers.filter((a) => !a.parent).length,
      replies: answers.filter((a) => a.parent).length,
      threads: answers.filter((a) => !a.parent && a.replies.length).length,
      people: named.size,
      anonymousAnswers: anonymous,
      askerAnswers: answers.filter((a) => a.byAsker).length,
      flowers: answers.filter((a) => a.flower).length,
      likes: votesKnown ? likes : null,
      dislikes: votesKnown ? dislikes : null,
      votes: votesKnown ? likes + dislikes : null,
      percent: votesKnown && likes + dislikes > 0 ? Math.round((likes / (likes + dislikes)) * 100) : null,
      top: top && top.score > 0 ? { n: top.n, author: top.author.name, score: top.score } : null,
      firstAnswer: first != null ? formatMoment(first).text : '',
      lastAnswer: last != null ? formatMoment(last).text : '',
      firstAfter: first != null && qTime ? duration(Math.max(0, Math.round((first - qTime.ms) / 60e3))) : '',
      span: first != null && qTime && last != null ? duration(Math.max(0, Math.round((last - qTime.ms) / 60e3))) : '',
    };
  }

  // ----------------------------------------------------- what goes in, how ---

  /** The answers in the order they are written out: [{ a, depth }] */
  function ordered(model, o) {
    if (!o.answers) return [];
    const byN = new Map(model.answers.map((a) => [a.n, a]));
    const sortTop = (arr) => (o.order === 'top' ? arr.slice().sort((x, y) => (y.score || 0) - (x.score || 0) || x.n - y.n) : arr);
    if (!o.threads) return sortTop(model.answers).map((a) => ({ a, depth: 0 }));
    const out = [];
    const walk = (a, depth) => {
      out.push({ a, depth });
      a.replies.forEach((n) => walk(byN.get(n), depth + 1));
    };
    sortTop(model.answers.filter((a) => !a.parent)).forEach((a) => walk(a, 0));
    return out;
  }

  const rawOf = (a, o) => (o.threads ? a.body : a.text);

  /** GIFs and stickers in a text, as a short note ("[סטיקר: …]"); `fn(g, name)` may write them another way. */
  function shortMedia(text, fn) {
    const found = G ? G.find(text) : [];
    let out = text;
    for (let i = found.length - 1; i >= 0; i--) {
      const g = found[i];
      const name = g.label || (g.kind === 'gif' ? G.gifTitle(g) : '');
      const rep = fn ? fn(g, name) : '[' + (g.kind === 'sticker' ? 'סטיקר' : 'גיף') + (name ? ': ' + name : '') + ']';
      out = out.slice(0, g.start) + rep + out.slice(g.end);
    }
    return out;
  }
  const textOf = (a, o) => shortMedia(rawOf(a, o));

  const signed = (n) => (n > 0 ? '+' + n : String(n));
  function votesLine(a, plain) {
    if (a.likes == null) return '';
    const pct = a.percent != null ? a.percent + '% חיוביים' : '';
    if (plain) {
      return 'לייקים: ' + a.likes + ', דיסלייקים: ' + a.dislikes + ', סך הכול קולות: ' + a.votes + ', ניקוד: ' + signed(a.score) + (pct ? ', ' + pct : '');
    }
    return '👍 ' + a.likes + '  👎 ' + a.dislikes + ' (' + a.votes + ' קולות, ' + signed(a.score) + (pct ? ', ' + pct : '') + ')';
  }

  /** What the text doesn't already show (a link written in it is there for everyone to see). */
  const notIn = (media, text) => media.filter((m) => !text || !text.includes(m.url));

  function mediaLines(media, plain) {
    const names = { link: 'קישור', image: 'תמונה', video: 'סרטון', gif: 'גיף', sticker: 'סטיקר' };
    return media.map((m) => (plain ? '' : '• ') + names[m.type] + (m.title ? ' (' + m.title + ')' : '') + ': ' + m.url);
  }

  function statsLines(s) {
    const L = [];
    L.push('תשובות: ' + s.answers + (s.replies ? ' (' + s.topLevel + ' ראשיות, ' + s.replies + ' תגובות)' : ''));
    if (s.threads) L.push('שרשורים: ' + s.threads);
    L.push('משתתפים בשמם: ' + s.people + (s.anonymousAnswers ? ', ותשובות אנונימיות: ' + s.anonymousAnswers : ''));
    if (s.askerAnswers) L.push('תגובות של השואל/ת: ' + s.askerAnswers);
    if (s.likes != null) {
      L.push('לייקים: ' + s.likes + ', דיסלייקים: ' + s.dislikes + ', סך הכול קולות: ' + s.votes + (s.percent != null ? ', ' + s.percent + '% חיוביים' : ''));
    }
    if (s.flowers) L.push('פרחים: ' + s.flowers);
    if (s.top) L.push('התשובה הכי אהובה: #' + s.top.n + ' של ' + s.top.author + ' (' + (s.top.score > 0 ? '+' : '') + s.top.score + ')');
    if (s.firstAfter) L.push('תשובה ראשונה אחרי ' + s.firstAfter);
    if (s.span && s.answers > 1) L.push('הדיון נמשך ' + s.span);
    return L;
  }

  function metaBits(a, o, plain) {
    const bits = [];
    if (o.authors) bits.push(a.author.name + (o.flowers && a.byAsker ? (plain ? ' (השואל/ת)' : ' · השואל/ת') : ''));
    else if (o.flowers && a.byAsker) bits.push('השואל/ת');
    if (o.times && a.timeText) bits.push(a.timeText);
    if (o.votes) {
      const v = votesLine(a, plain);
      if (v) bits.push(v);
    }
    if (o.flowers && a.flower) bits.push(plain ? 'קיבלה פרח' : '🌸 פרח');
    if (o.ids && a.id) bits.push('id ' + a.id);
    return bits;
  }

  // ------------------------------------------------------------- formats ---

  /** Clean, readable text (for pasting anywhere). */
  function renderText(model, o, plain) {
    const q = model.question;
    const L = [];
    const rule = plain ? '------------------------------' : '━━━━━━━━━━━━━━━━━━━━';
    L.push((plain ? '' : '❓ ') + q.title);
    const qm = [];
    if (o.authors) qm.push((plain ? 'נשאל על ידי ' : 'שואל/ת: ') + q.author.name);
    if (o.times && q.timeText) qm.push(q.timeText);
    if (q.tags.length) qm.push((plain ? 'תגיות: ' : '🏷️ ') + q.tags.join(', '));
    if (q.followers != null && o.stats) qm.push((plain ? 'עוקבים: ' : '📌 ') + q.followers);
    if (o.ids && q.id) qm.push('id ' + q.id);
    if (qm.length) L.push(qm.join(' · '));
    if (o.description && q.text) L.push('', shortMedia(q.text));
    if (o.media) {
      const ml = mediaLines(notIn(q.media, o.description ? q.text : ''), plain);
      if (q.photo) ml.push((plain ? '' : '• ') + 'תמונת השאלה' + (q.photo.credit ? ' (' + q.photo.credit + ')' : '') + ': ' + q.photo.url);
      if (ml.length) L.push('', ...ml);
    }
    const items = ordered(model, o);
    if (o.answers) {
      L.push('', rule, (plain ? 'תשובות' : '💬 תשובות') + ' (' + model.answers.length + ')', rule);
      if (!items.length) L.push('', 'אין עדיין תשובות.');
      for (const { a, depth } of items) {
        const ind = plain ? '    '.repeat(depth) : '   '.repeat(depth);
        const head = (depth ? (plain ? '> ' : '↳ ') : '') + '#' + a.n + (o.threads && a.parent && !depth ? ' (בתגובה ל-#' + a.parent + ')' : '') +
          (!o.threads && a.parent ? ' (בתגובה ל-#' + a.parent + ')' : '');
        const meta = metaBits(a, o, plain);
        L.push('', ind + head + (meta.length ? ' · ' + meta.join(' · ') : ''));
        for (const line of textOf(a, o).split('\n')) L.push(ind + (depth ? (plain ? '  ' : '   ') : '') + line);
        if (o.media) for (const m of mediaLines(notIn(a.media, textOf(a, o)), plain)) L.push(ind + (depth ? '   ' : '') + m);
      }
    }
    if (o.stats) L.push('', rule, (plain ? 'סטטיסטיקה' : '📊 סטטיסטיקה'), ...statsLines(model.stats));
    if (o.source) L.push('', rule, 'מקור: ' + q.url, 'יוצא ב-' + model.exportedAt.text + ' עם Stips++');
    return L.join('\n').replace(/\n{3,}/g, '\n\n') + '\n';
  }

  const mdEsc = (s) => String(s).replace(/([\\`*_[\]#<>|])/g, '\\$1');

  /** Markdown text: escaped, with links left whole (so they stay clickable). */
  function mdText(s) {
    let r = '';
    let p = 0;
    URL_RX.lastIndex = 0;
    for (let m = URL_RX.exec(s); m; m = URL_RX.exec(s)) {
      r += mdEsc(s.slice(p, m.index)) + '<' + m[0] + '>';
      p = m.index + m[0].length;
    }
    return r + mdEsc(s.slice(p));
  }

  /** Markdown of an answer's text, its GIFs and stickers drawn as pictures. */
  function mdBody(text) {
    const found = G ? G.find(text) : [];
    let out = '';
    let pos = 0;
    for (const g of found) {
      out += mdText(text.slice(pos, g.start));
      const name = g.label || (g.kind === 'gif' ? G.gifTitle(g) : '');
      out +=
        g.kind === 'sticker'
          ? '![סטיקר' + (name ? ': ' + mdEsc(name) : '') + '](' + G.stickerStill(g.cp) + ')'
          : '![גיף' + (name ? ': ' + mdEsc(name) : '') + '](' + G.gifSrc(g, 480) + ')';
      pos = g.end;
    }
    return out + mdText(text.slice(pos));
  }

  function renderMarkdown(model, o) {
    const q = model.question;
    const L = ['# ' + mdEsc(q.title), ''];
    const qm = [];
    if (o.authors) qm.push('**שואל/ת:** ' + (q.author.url ? '[' + mdEsc(q.author.name) + '](' + q.author.url + ')' : mdEsc(q.author.name)));
    if (o.times && q.timeText) qm.push('**זמן:** ' + q.timeText);
    if (q.tags.length) qm.push('**תגיות:** ' + q.tags.map(mdEsc).join(', '));
    if (q.followers != null && o.stats) qm.push('**עוקבים:** ' + q.followers);
    if (o.ids && q.id) qm.push('**מזהה:** ' + q.id);
    if (qm.length) L.push(qm.join(' · '), '');
    if (o.description && q.text) L.push(mdBody(q.text).split('\n').map((l) => '> ' + l).join('\n'), '');
    if (o.media) {
      if (q.photo) L.push('![תמונת השאלה](' + q.photo.url + ')' + (q.photo.credit ? ' _' + mdEsc(q.photo.credit) + '_' : ''), '');
      for (const m of q.media) if (m.type !== 'gif' && m.type !== 'sticker') L.push(mdMedia(m), '');
    }
    if (o.answers) {
      L.push('---', '', '## תשובות (' + model.answers.length + ')', '');
      const items = ordered(model, o);
      if (!items.length) L.push('_אין עדיין תשובות._', '');
      for (const { a, depth } of items) {
        const pre = '> '.repeat(depth);
        const meta = metaBits(a, o, false).map(mdEsc);
        const reply = !o.threads && a.parent ? ' ↩ #' + a.parent : '';
        L.push(pre + '**#' + a.n + '**' + reply + (meta.length ? ' · ' + meta.join(' · ') : ''));
        L.push(pre);
        for (const line of mdBody(rawOf(a, o)).split('\n')) L.push(pre + line);
        const links = a.media.filter((m) => m.type !== 'gif' && m.type !== 'sticker' && (m.type === 'image' || !rawOf(a, o).includes(m.url)));
        if (o.media && links.length) {
          L.push(pre);
          for (const m of links) L.push(pre + mdMedia(m));
        }
        L.push('');
      }
    }
    if (o.stats) L.push('---', '', '## סטטיסטיקה', '', ...statsLines(model.stats).map((l) => '- ' + mdEsc(l)), '');
    if (o.source) L.push('---', '', '_מקור: [' + mdEsc(q.title) + '](' + q.url + ') · יוצא ב-' + model.exportedAt.text + ' עם Stips+_', '');
    return L.join('\n').replace(/\n{3,}/g, '\n\n');
  }

  function mdMedia(m) {
    const t = m.title ? mdEsc(m.title) : '';
    if (m.type === 'image') return '![תמונה](' + m.url + ')';
    return '[' + (t || (m.type === 'video' ? 'סרטון' : m.url)) + '](' + m.url + ')';
  }

  function csvCell(v) {
    const s = v == null ? '' : String(v);
    return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s;
  }

  function renderCsv(model, o) {
    const cols = [['type', 'סוג'], ['n', 'מספר']];
    if (o.ids) cols.push(['id', 'מזהה']);
    if (o.answers) cols.push(['parent', 'בתגובה ל'], ['depth', 'עומק']);
    if (o.authors) cols.push(['author', 'כותב/ת'], ['anonymous', 'אנונימי'], ['profile', 'פרופיל']);
    if (o.flowers) cols.push(['asker', 'השואל/ת'], ['flower', 'פרח']);
    if (o.times) cols.push(['time', 'זמן']);
    if (o.votes) cols.push(['likes', 'לייקים'], ['dislikes', 'דיסלייקים'], ['votes', 'סך הכול קולות'], ['score', 'ניקוד'], ['percent', 'אחוז חיוביים']);
    cols.push(['text', 'טקסט']);
    if (o.media) cols.push(['media', 'קישורים ומדיה']);
    const q = model.question;
    const rows = [];
    const qRow = {
      type: 'שאלה', n: 0, id: q.id, parent: '', depth: '', author: q.author.name, anonymous: q.author.anonymous ? 'כן' : 'לא',
      profile: q.author.url || '', asker: '', flower: '', time: q.timeIso, likes: '', dislikes: '', votes: '', score: '', percent: '',
      text: q.title + (o.description && q.text ? '\n\n' + shortMedia(q.text) : ''),
      media: q.media.map((m) => m.url).concat(q.photo ? [q.photo.url] : []).join(' '),
    };
    rows.push(qRow);
    for (const { a, depth } of ordered(model, o)) {
      rows.push({
        type: a.parent ? 'תגובה' : 'תשובה', n: a.n, id: a.id, parent: a.parent || '', depth,
        author: a.author.name, anonymous: a.author.anonymous ? 'כן' : 'לא', profile: a.author.url || '',
        asker: a.byAsker ? 'כן' : '', flower: a.flower ? 'כן' : '', time: a.timeIso,
        likes: a.likes, dislikes: a.dislikes, votes: a.votes, score: a.score,
        percent: a.percent != null ? a.percent + '%' : '', text: textOf(a, o), media: a.media.map((m) => m.url).join(' '),
      });
    }
    const lines = [cols.map((c) => csvCell(c[1])).join(',')];
    for (const r of rows) lines.push(cols.map((c) => csvCell(r[c[0]])).join(','));
    return '﻿' + lines.join('\r\n') + '\r\n';
  }

  function renderJson(model, o) {
    const q = model.question;
    const who = (p) => (o.authors ? Object.assign({ name: p.name, anonymous: p.anonymous }, p.url ? { profile: p.url } : {}, o.ids && p.id ? { id: Number(p.id) } : {}) : undefined);
    const out = {
      format: 'stips-plus-export',
      version: 1,
    };
    if (o.source) {
      out.source = { site: model.source, url: q.url };
      out.exported_at = model.exportedAt.iso;
    }
    out.question = clean({
      id: o.ids && q.id ? Number(q.id) : undefined,
      title: q.title,
      description: o.description ? shortMedia(q.text) : undefined,
      author: who(q.author),
      tags: q.tags,
      time: o.times ? q.timeIso || undefined : undefined,
      followers: q.followers != null ? q.followers : undefined,
      answer_count: model.answers.length,
      url: o.source ? q.url : undefined,
      attached_link: o.media && q.link ? q.link : undefined,
      photo: o.media && q.photo ? q.photo : undefined,
      media: o.media && q.media.length ? q.media : undefined,
    });
    if (o.answers) {
      out.answers = ordered(model, o).map(({ a, depth }) =>
        clean({
          n: a.n,
          id: o.ids && a.id ? Number(a.id) : undefined,
          reply_to: a.parent || undefined,
          depth: o.threads ? depth : undefined,
          replies: o.threads && a.replies.length ? a.replies : undefined,
          author: who(a.author),
          by_asker: o.flowers && a.byAsker ? true : undefined,
          time: o.times ? a.timeIso || undefined : undefined,
          likes: o.votes && a.likes != null ? a.likes : undefined,
          dislikes: o.votes && a.dislikes != null ? a.dislikes : undefined,
          votes: o.votes && a.votes != null ? a.votes : undefined,
          score: o.votes && a.score != null ? a.score : undefined,
          positive_percent: o.votes && a.percent != null ? a.percent : undefined,
          flower: o.flowers && a.flower ? true : undefined,
          text: textOf(a, o),
          media: o.media && a.media.length ? a.media : undefined,
        })
      );
    }
    if (o.stats) {
      const s = model.stats;
      out.stats = clean({
        answers: s.answers, top_level: s.topLevel, replies: s.replies, threads: s.threads,
        people: s.people, anonymous_answers: s.anonymousAnswers, asker_answers: s.askerAnswers,
        likes: s.likes != null ? s.likes : undefined, dislikes: s.dislikes != null ? s.dislikes : undefined,
        votes: s.votes != null ? s.votes : undefined, positive_percent: s.percent != null ? s.percent : undefined,
        flowers: s.flowers, top_answer: s.top || undefined,
      });
    }
    return JSON.stringify(out, null, 2) + '\n';
  }

  function clean(obj) {
    for (const k of Object.keys(obj)) if (obj[k] === undefined || (Array.isArray(obj[k]) && !obj[k].length && k !== 'tags')) delete obj[k];
    return obj;
  }

  /** For AI assistants: clear structure, every reply says what it answers. */
  function renderAi(model, o) {
    const q = model.question;
    const x = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const at = (k, v) => (v === '' || v == null ? '' : ' ' + k + '="' + x(v).replace(/"/g, '&quot;') + '"');
    const L = [];
    L.push('<stips_discussion>');
    L.push(
      '<context>A question and its answers from Stips (stips.co.il), an Israeli Q&A community, mostly teenagers. The text is in Hebrew. ' +
        (o.answers
          ? 'Answers are numbered in posting order. "reply_to" is the number of the answer being replied to (people mark this with "^"). '
          : '') +
        (o.votes ? 'likes/dislikes are votes from readers; votes is their total, score is likes minus dislikes, positive_percent is likes out of all votes. ' : '') +
        (o.flowers ? 'by_asker="yes" means the person who asked wrote it; flower="yes" means the asker gave it a flower (their pick). ' : '') +
        '"אנונימי" is an anonymous user.</context>'
    );
    if (o.source) L.push('<source url="' + x(q.url) + '" exported="' + x(model.exportedAt.iso) + '"/>');
    L.push(
      '<question' + at('id', o.ids ? q.id : '') + at('author', o.authors ? q.author.name : '') + at('time', o.times ? q.timeIso : '') +
        at('tags', q.tags.join(', ')) + at('followers', o.stats && q.followers != null ? q.followers : '') + '>'
    );
    L.push('<title>' + x(q.title) + '</title>');
    if (o.description && q.text) L.push('<description>\n' + x(shortMedia(q.text)) + '\n</description>');
    if (o.media && (q.media.length || q.link)) L.push(...q.media.map((m) => '<' + m.type + at('title', m.title) + ' url="' + x(m.url) + '"/>'));
    L.push('</question>');
    if (o.answers) {
      L.push('<answers count="' + model.answers.length + '">');
      for (const { a } of ordered(model, Object.assign({}, o, { threads: false, order: 'site' }))) {
        const attrs =
          at('n', a.n) + at('reply_to', a.parent || '') + at('id', o.ids ? a.id : '') + at('author', o.authors ? a.author.name : '') +
          at('by_asker', o.flowers && a.byAsker ? 'yes' : '') + at('time', o.times ? a.timeIso : '') +
          at('likes', o.votes && a.likes != null ? a.likes : '') + at('dislikes', o.votes && a.dislikes != null ? a.dislikes : '') +
          at('votes', o.votes && a.votes != null ? a.votes : '') + at('score', o.votes && a.score != null ? a.score : '') +
          at('positive_percent', o.votes && a.percent != null ? a.percent : '') +
          at('flower', o.flowers && a.flower ? 'yes' : '');
        const media = o.media && a.media.length ? '\n' + a.media.map((m) => '<' + m.type + at('title', m.title) + ' url="' + x(m.url) + '"/>').join('\n') : '';
        L.push('<answer' + attrs + '>' + x(shortMedia(a.parent ? a.body : a.text)) + media + '</answer>');
      }
      L.push('</answers>');
    }
    if (o.stats) {
      const s = model.stats;
      L.push(
        '<stats' + at('answers', s.answers) + at('replies', s.replies) + at('people', s.people) + at('anonymous_answers', s.anonymousAnswers) +
          at('likes', s.likes != null ? s.likes : '') + at('dislikes', s.dislikes != null ? s.dislikes : '') +
          at('votes', s.votes != null ? s.votes : '') + at('positive_percent', s.percent != null ? s.percent : '') + at('flowers', s.flowers) +
          at('top_answer', s.top ? s.top.n : '') + '/>'
      );
    }
    L.push('</stips_discussion>');
    return L.join('\n') + '\n';
  }

  // ---------------------------------------------------------------- HTML ---

  const h = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const safeUrl = (u) => (/^https?:\/\//i.test(u) ? h(u) : '#');

  /** Text with its links clickable and line breaks kept. GIFs and stickers become pictures when `pictures`. */
  function richText(text, pictures) {
    const gifs = G ? G.find(text) : [];
    let out = '';
    let pos = 0;
    const plain = (s) => {
      let r = '';
      let p = 0;
      URL_RX.lastIndex = 0;
      for (let m = URL_RX.exec(s); m; m = URL_RX.exec(s)) {
        r += h(s.slice(p, m.index)) + '<a href="' + safeUrl(m[0]) + '" dir="ltr">' + h(m[0]) + '</a>';
        p = m.index + m[0].length;
      }
      return r + h(s.slice(p));
    };
    for (const g of gifs) {
      out += plain(text.slice(pos, g.start));
      if (pictures) {
        if (g.kind === 'sticker') out += '<img class="sticker" src="' + h(G.stickerStill(g.cp)) + '" alt="סטיקר: ' + h(g.label) + '" title="' + h(g.label) + '">';
        else out += '<figure class="gif"><img src="' + h(G.gifSrc(g, 480)) + '" alt="גיף: ' + h(G.gifTitle(g)) + '"><figcaption><a href="' + h(G.gifLink(g)) + '">' + h(G.gifTitle(g)) + '</a></figcaption></figure>';
      } else {
        out += '<span class="chip">' + (g.kind === 'sticker' ? 'סטיקר' : 'גיף') + (g.label ? ': ' + h(g.label) : '') + '</span>';
      }
      pos = g.end;
    }
    out += plain(text.slice(pos));
    return out.replace(/\n/g, '<br>');
  }

  const HTML_CSS = `
:root { color-scheme: light dark; --bg: #f2f2f2; --card: #fff; --text: #2f2f2f; --dim: #7a7a7a; --line: #e6e6e6; --accent: #09c286; --soft: #f6f6f6; }
@media (prefers-color-scheme: dark) { :root { --bg: #15181b; --card: #1f2327; --text: #e8e8e8; --dim: #9aa0a6; --line: #2e3338; --soft: #262b30; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.6 Arial, "Segoe UI", sans-serif; }
main { max-width: 760px; margin: 0 auto; padding: 24px 16px 40px; }
a { color: var(--accent); word-break: break-word; }
.q { background: var(--card); border-radius: 14px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
.q .photo { display: block; width: 100%; max-height: 260px; object-fit: cover; }
.q .in { padding: 18px 20px 20px; }
h1 { margin: 0 0 8px; font-size: 24px; line-height: 1.3; }
.meta { color: var(--dim); font-size: 13px; display: flex; flex-wrap: wrap; gap: 4px 12px; }
.tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.tag { padding: 2px 10px; border-radius: 12px; background: var(--soft); color: var(--dim); font-size: 12.5px; }
.desc { margin-top: 14px; }
h2 { font-size: 17px; margin: 28px 4px 10px; color: var(--dim); }
.a { position: relative; background: var(--card); border-radius: 12px; padding: 12px 16px 13px; margin: 8px 0; box-shadow: 0 1px 2px rgba(0,0,0,.06); }
.a.r { margin-right: calc(var(--d) * 22px); border-right: 3px solid var(--accent); }
.a .head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; font-size: 13px; color: var(--dim); margin-bottom: 4px; }
.a .head b { color: var(--text); font-size: 14px; }
.n { font-weight: bold; color: var(--accent); }
.badge { padding: 0 7px; border-radius: 9px; background: var(--accent); color: #fff; font-size: 11.5px; line-height: 18px; }
.votes { margin-right: auto; white-space: nowrap; }
.flower { white-space: nowrap; }
.media { margin-top: 8px; font-size: 13px; color: var(--dim); }
.media div { overflow-wrap: anywhere; }
img.sticker { width: 96px; height: 96px; vertical-align: middle; }
figure.gif { margin: 8px 0; display: inline-block; max-width: 100%; background: var(--soft); border-radius: 10px; overflow: hidden; }
figure.gif img { display: block; max-width: 320px; width: 100%; }
figure.gif figcaption { padding: 4px 10px; font-size: 12px; }
.chip { display: inline-block; padding: 0 8px; border-radius: 9px; background: var(--soft); color: var(--dim); font-size: 12.5px; }
.stats { background: var(--card); border-radius: 12px; padding: 12px 18px; }
.stats li { margin: 3px 0; }
footer { margin-top: 26px; text-align: center; color: var(--dim); font-size: 12.5px; }
.empty { color: var(--dim); padding: 6px 4px; }
@media print {
  body { background: #fff; color: #000; font-size: 12pt; }
  main { padding: 0; max-width: none; }
  .q, .a, .stats { box-shadow: none; border: 1px solid #ddd; break-inside: avoid; }
  a { color: #000; }
}`;

  function renderHtml(model, o, forImage) {
    const q = model.question;
    const pics = o.media && !forImage;
    const P = [];
    P.push('<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">');
    P.push('<title>' + h(q.title) + ' – סטיפס</title><style>' + HTML_CSS + '</style></head><body><main>');
    P.push('<article class="q">');
    if (pics && q.photo) P.push('<img class="photo" src="' + safeUrl(q.photo.url) + '" alt="">');
    P.push('<div class="in"><h1>' + h(q.title) + '</h1><div class="meta">');
    if (o.authors) P.push('<span>' + (q.author.url ? '<a href="' + h(q.author.url) + '">' + h(q.author.name) + '</a>' : h(q.author.name)) + '</span>');
    if (o.times && q.timeText) P.push('<time datetime="' + h(q.timeIso) + '">' + h(q.timeText) + '</time>');
    if (o.stats && q.followers != null) P.push('<span>📌 ' + q.followers + ' עוקבים</span>');
    if (o.ids && q.id) P.push('<span>#' + h(q.id) + '</span>');
    P.push('</div>');
    if (q.tags.length) P.push('<div class="tags">' + q.tags.map((t) => '<span class="tag">' + h(t) + '</span>').join('') + '</div>');
    if (o.description && q.text) P.push('<div class="desc">' + richText(q.text, pics) + '</div>');
    if (o.media && (q.media.length || q.photo)) {
      const ms = notIn(q.media, o.description ? q.text : '').filter((m) => m.type !== 'gif' && m.type !== 'sticker');
      if (ms.length || (q.photo && q.photo.credit)) {
        P.push('<div class="media">' + ms.map((m) => '<div><a href="' + safeUrl(m.url) + '" dir="ltr">' + h(m.title || m.url) + '</a></div>').join('') +
          (q.photo && q.photo.credit ? '<div>תמונה: ' + h(q.photo.credit) + '</div>' : '') + '</div>');
      }
    }
    P.push('</div></article>');
    if (o.answers) {
      P.push('<h2>' + model.answers.length + ' תשובות</h2>');
      const items = ordered(model, o);
      if (!items.length) P.push('<div class="empty">אין עדיין תשובות.</div>');
      for (const { a, depth } of items) {
        P.push('<section class="a' + (depth ? ' r' : '') + '"' + (depth ? ' style="--d:' + Math.min(depth, 4) + '"' : '') + ' id="a' + a.n + '"><div class="head">');
        P.push('<span class="n">#' + a.n + '</span>');
        if (!o.threads && a.parent) P.push('<a href="#a' + a.parent + '">↩ #' + a.parent + '</a>');
        if (o.authors) P.push('<b>' + (a.author.url ? '<a href="' + h(a.author.url) + '" style="color:inherit;text-decoration:none">' + h(a.author.name) + '</a>' : h(a.author.name)) + '</b>');
        if (o.flowers && a.byAsker) P.push('<span class="badge">השואל/ת</span>');
        if (o.times && a.timeText) P.push('<time datetime="' + h(a.timeIso) + '">' + h(a.timeText) + '</time>');
        if (o.flowers && a.flower) P.push('<span class="flower">🌸 פרח</span>');
        if (o.ids && a.id) P.push('<span>id ' + h(a.id) + '</span>');
        if (o.votes && a.likes != null) {
          P.push(
            '<span class="votes" title="' + a.votes + ' קולות, ניקוד ' + signed(a.score) + '">👍 ' + a.likes + ' &nbsp;👎 ' + a.dislikes +
              (a.percent != null ? ' &nbsp;·&nbsp; ' + a.percent + '%' : '') + '</span>'
          );
        }
        P.push('</div><div class="t">' + richText(rawOf(a, o), pics) + '</div>');
        if (o.media) {
          const ms = notIn(a.media, rawOf(a, o)).filter((m) => m.type !== 'gif' && m.type !== 'sticker');
          if (ms.length) P.push('<div class="media">' + ms.map((m) => '<div><a href="' + safeUrl(m.url) + '" dir="ltr">' + h(m.title || m.url) + '</a></div>').join('') + '</div>');
        }
        P.push('</section>');
      }
    }
    if (o.stats) P.push('<h2>סטטיסטיקה</h2><ul class="stats">' + statsLines(model.stats).map((l) => '<li>' + h(l) + '</li>').join('') + '</ul>');
    if (o.source) P.push('<footer>מקור: <a href="' + safeUrl(q.url) + '">' + h(q.url) + '</a><br>יוצא ב-' + h(model.exportedAt.text) + ' עם Stips++</footer>');
    P.push('</main></body></html>');
    return P.join('\n');
  }

  // -------------------------------------------------------------- catalog ---

  const formats = {
    text: { name: 'טקסט', ext: 'txt', mime: 'text/plain', render: (m, o) => renderText(m, o, false) },
    ai: { name: 'ל-AI', ext: 'txt', mime: 'text/plain', render: renderAi },
    markdown: { name: 'Markdown', ext: 'md', mime: 'text/markdown', render: renderMarkdown },
    txt: { name: 'TXT', ext: 'txt', mime: 'text/plain', render: (m, o) => renderText(m, o, true) },
    json: { name: 'JSON', ext: 'json', mime: 'application/json', render: renderJson },
    csv: { name: 'CSV', ext: 'csv', mime: 'text/csv', render: renderCsv },
    html: { name: 'HTML', ext: 'html', mime: 'text/html', render: (m, o) => renderHtml(m, o, false) },
    pdf: { name: 'PDF', ext: 'pdf', mime: 'application/pdf', render: (m, o) => renderHtml(m, o, false) },
    image: { name: 'תמונה', ext: 'png', mime: 'image/png', render: (m, o) => renderHtml(m, o, true) },
  };

  /** A file name from the question's title. */
  function fileName(model, ext) {
    const t = (model.question.title || 'שאלה').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    return 'סטיפס - ' + t + (model.question.id ? ' (' + model.question.id + ')' : '') + '.' + ext;
  }

  const api = { OPTIONS, defaults, build, formats, fileName, parseTime, cleanText, renderHtml };
  root.StipsExportFormat = api;
  if (inNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
