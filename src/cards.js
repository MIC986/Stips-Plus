/*
 * Stips++ — questions and answers as cards in a profile's description
 * (a reward at 1,100 flowers).
 *
 * The description holds an ordinary link to each question (card-format.js);
 * here the link is drawn as a card, the way Stips draws a question or an
 * answer in its lists, and here is the picker for choosing them.
 *
 * What a card shows is read from Stips when it is drawn, so an edited
 * question shows as it is now. One that was deleted (or can't be read) stays
 * the plain link it is in the text.
 *
 * Your own anonymous questions and answers are never offered in the picker:
 * a card in your profile would say they are yours.
 *
 * API (globalThis.StipsCards): node(card), picker(opts), load(card).
 */
(function () {
  'use strict';
  const CF = globalThis.StipsCardFormat;
  const SF = globalThis.StipsSavedFormat;
  if (!CF || globalThis.StipsCards) return;

  const CACHE_KEY = 'stipsPlusCards'; // sessionStorage: { 'ask/ans': { at, d } }
  const FRESH_MS = 10 * 60e3;
  const GAP_MS = 300; // between questions to Stips
  const ANS_PAGES = 12; // how far to look for an answer in its question
  const CDN = 'https://cdn.stips.co.il';

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function svg(d, cls) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    if (cls) s.setAttribute('class', cls);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    s.appendChild(p);
    return s;
  }
  const I = {
    ask: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z',
    ans: 'M21.99 4c0-1.1-.89-2-1.99-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14l4 4-.01-18zM18 14H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z',
    up: 'M7.4 15.4L12 10.8l4.6 4.6L18 14l-6-6-6 6z',
    x: 'M19 6.4L17.6 5 12 10.6 6.4 5 5 6.4l5.6 5.6L5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6z',
    plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z',
    check: 'M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
    link: 'M3.9 12a3.1 3.1 0 0 1 3.1-3.1h4V7H7a5 5 0 0 0 0 10h4v-1.9H7A3.1 3.1 0 0 1 3.9 12zM8 13h8v-2H8v2zm9-6h-4v1.9h4a3.1 3.1 0 0 1 0 6.2h-4V17h4a5 5 0 0 0 0-10z',
  };

  // --------------------------------------------------------------- the data ---

  /** Text as Stips keeps it -> plain text, without anything invisible of ours. */
  function clean(s) {
    let t = String(s == null ? '' : s);
    const QF = globalThis.StipsQuestionFormat;
    try {
      if (QF) t = QF.strip(t);
      if (globalThis.StipsRepeat && globalThis.StipsRepeat.decode) t = globalThis.StipsRepeat.decode(t);
      if (globalThis.StipsMentionFormat && globalThis.StipsMentionFormat.plain) t = globalThis.StipsMentionFormat.plain(t);
    } catch (e) {
      // as it is
    }
    const box = document.createElement('textarea'); // entities only: nothing here is drawn or run
    box.innerHTML = t.replace(/<br\s*\/?>/gi, '\n').replace(/</g, '&lt;');
    return box.value
      .replace(/<[^>\n]{1,200}>/g, ' ')
      .replace(/[\u200b\u2060\ufeff]/g, '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\s*\n\s*/g, '\n')
      .trim();
  }

  /** What a card needs from the site's own object (a question or an answer), or null when it's gone. */
  function digest(o, kind) {
    const d = o && o.data;
    if (!d || !d.id || (o.meta && o.meta.active === false)) return null;
    const x = o.extra || {};
    const p = x.item_profile || {};
    const anon = !!(d.anonflg || d.super_anonflg || p.anonflg);
    const img = x.content_image && (x.content_image.url_small || x.content_image.url_medium);
    const out = {
      id: Number(d.id),
      text: clean(kind === 'ask' ? d.q : d.a).slice(0, 400),
      more: kind === 'ask' ? clean(d.text_content).slice(0, 300) : '',
      anon,
      uid: anon ? 0 : Number(p.userid) || 0,
      name: (anon ? d.name || '' : p.nickname || d.name || '') || 'אנונימי',
      stamp: !anon && /^\d{1,20}$/.test(String(p.photostamp || '')) ? String(p.photostamp) : '',
      ago: String(x.hebrew_time || ''),
    };
    if (kind === 'ask') {
      out.answers = Number(d.answer_count) || 0;
      out.img = typeof img === 'string' && /^https:\/\/[\w.-]+\//.test(img) ? img : '';
      const QF = globalThis.StipsQuestionFormat;
      const l = QF && !anon ? QF.parse(String(d.text_content || '')) : null;
      if (l && l.look) out.look = l.look;
    } else {
      out.score = Number(d.votes_score) || 0;
      out.askid = Number(d.askid) || 0;
    }
    return out;
  }

  let line = Promise.resolve();
  /** One question to Stips at a time, with a pause between them. */
  function get(url) {
    const net = globalThis.StipsNet;
    const run = line.then(() => (net ? net.fetch : fetch)(url, { credentials: 'include' })).then((r) => r.json());
    line = run.catch(() => {}).then(() => new Promise((r) => setTimeout(r, GAP_MS)));
    return run;
  }
  const list = (params) =>
    get('/api?name=objectlist&api_params=' + encodeURIComponent(JSON.stringify(params))).then((j) => {
      if (!j || j.status !== 'ok') throw new Error('api');
      return Array.isArray(j.data) ? j.data : [];
    });
  const askOf = (id) =>
    get('/api?name=omniobj&rest_action=GET&omniobj=' + encodeURIComponent(JSON.stringify({ objType: 'ask', data: { id: String(id) } }))).then((j) => {
      if (!j || j.status !== 'ok') throw new Error('api');
      return digest(j.data && j.data.omniOmniObj, 'ask');
    });
  async function ansOf(ask, id) {
    for (let page = 1; page <= ANS_PAGES; page++) {
      const l = await list({ askid: Number(ask), method: 'ans.for_item', page });
      if (!l.length) return null;
      const hit = l.find((o) => o && o.data && Number(o.data.id) === Number(id));
      if (hit) return digest(hit, 'ans');
    }
    return null;
  }

  function cache() {
    try {
      return JSON.parse(sessionStorage.getItem(CACHE_KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }
  const keyOf = (c) => c.ask + '/' + (c.ans || 0);
  function keep(c, d) {
    const all = cache();
    all[keyOf(c)] = { at: Date.now(), d };
    const keys = Object.keys(all);
    if (keys.length > 60) for (const k of keys.sort((a, b) => all[a].at - all[b].at).slice(0, 20)) delete all[k];
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(all));
    } catch (e) {
      // full: it is asked again next time
    }
  }
  const loading = new Map();
  /** A card's question (and its answer): { q, a } | null when it is gone. Rejects when Stips can't be asked. */
  function load(card) {
    const k = keyOf(card);
    const hit = cache()[k];
    if (hit && Date.now() - hit.at < FRESH_MS) return Promise.resolve(hit.d);
    if (loading.has(k)) return loading.get(k);
    const p = (async () => {
      const q = await askOf(card.ask);
      const a = q && card.ans ? await ansOf(card.ask, card.ans) : null;
      const d = !q || (card.ans && !a) ? null : { q, a };
      keep(card, d);
      return d;
    })();
    loading.set(k, p);
    p.catch(() => {}).then(() => loading.delete(k));
    return p;
  }

  // --------------------------------------------------------------- the card ---

  const num = (n) => Number(n || 0).toLocaleString('he-IL');

  function avatar(x) {
    const a = el('span', 'stx-qc-av');
    a.textContent = (x.name || '?').charAt(0).toUpperCase();
    if (x.uid && x.stamp) {
      const im = document.createElement('img');
      im.src = CDN + '/photos/user_profile/t/' + x.uid + '/' + x.stamp + '.jpg';
      im.alt = '';
      im.loading = 'lazy';
      im.addEventListener('error', () => im.remove());
      a.appendChild(im);
    }
    return a;
  }

  /** The inside of a card, for loaded data. */
  function fill(box, card, d) {
    box.textContent = '';
    const { q, a } = d;
    const x = a || q;
    box.classList.remove('stx-qc-wait');
    box.classList.toggle('stx-qc-ans', !!a);
    box.setAttribute('aria-label', a ? 'תשובה לשאלה: ' + q.text : 'שאלה: ' + q.text);
    const main = el('span', 'stx-qc-main');
    if (a) {
      const of = el('span', 'stx-qc-of');
      of.append(svg(I.ans), el('b', '', 'תשובה לשאלה:'), el('span', '', q.text));
      main.append(of, el('span', 'stx-qc-a', a.text || '…'));
    } else {
      if (q.img) {
        const pic = el('span', 'stx-qc-img');
        pic.style.backgroundImage = 'url("' + encodeURI(decodeURI(q.img)).replace(/"/g, '%22') + '")';
        box.appendChild(pic);
      }
      main.append(el('span', 'stx-qc-q', q.text));
      if (q.more) main.append(el('span', 'stx-qc-more', q.more));
    }
    const foot = el('span', 'stx-qc-foot');
    const by = el('span', 'stx-qc-by');
    by.append(el('b', '', x.name), el('small', '', x.ago));
    if (!x.anon) foot.append(avatar(x));
    foot.append(by);
    const n = el('span', 'stx-qc-n');
    if (a) {
      n.append(svg(I.up), document.createTextNode(num(a.score)));
      n.title = 'ניקוד התשובה';
    } else {
      n.append(svg(I.ask), document.createTextNode(num(q.answers)));
      n.title = q.answers === 1 ? 'תשובה אחת' : num(q.answers) + ' תשובות';
    }
    foot.append(n);
    box.append(main, foot);
    // the question's own border, as in every list
    const QL = globalThis.StipsQuestionLook;
    if (QL && !a && q.look && QL.allowed) {
      const draw = () => {
        if (!box.isConnected && box.dataset.stxDrawn) return;
        box.dataset.stxDrawn = '1';
        const l = !globalThis.StipsSettings || globalThis.StipsSettings.on('questionLooks') ? QL.allowed(q.look, q.uid) : null;
        QL.setBorder(box, l ? l.border : 0);
      };
      draw();
      globalThis.StipsProfileUI.onPeople(draw);
    }
  }

  function goTo(card) {
    if (card.ans) {
      try {
        sessionStorage.setItem('stipsPlusGoTo', JSON.stringify({ ask: card.ask, ans: card.ans, at: Date.now() }));
      } catch (e) {
        // it opens at the top
      }
    }
    // after this tap is over: Stips closes a layer on a tap outside it
    setTimeout(() => window.dispatchEvent(new CustomEvent('stx:navigate', { detail: '/ask/' + card.ask })), 0);
  }

  /** A card. It is a real link, so it can be opened in a new tab like any question. */
  function node(card) {
    const box = el('a', 'stx-qc stx-qc-wait');
    box.href = '/ask/' + card.ask;
    box.setAttribute('data-stx', 'card');
    box.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      e.preventDefault();
      e.stopPropagation();
      goTo(card);
    });
    box.append(el('i', 'stx-qs-ln'), el('i', 'stx-qs-ln stx-qs-ln2'));
    load(card).then(
      (d) => {
        if (d) return fill(box, card, d);
        gone(box, card);
      },
      () => gone(box, card, true)
    );
    return box;
  }
  /** Deleted, or can't be read now: the plain link that is in the text. */
  function gone(box, card, retry) {
    box.className = 'stx-qc-link';
    box.dir = 'ltr';
    box.textContent = CF.link(card.ask);
    if (!retry) box.title = card.ans ? 'התשובה כבר לא באתר' : 'השאלה כבר לא באתר';
  }

  // -------------------------------------------------------------- the picker ---

  /** Your own questions and answers from Stips's "שלי" list, a page at a time. */
  function mineSource(kind, me) {
    let page = 0;
    let done = false;
    return async () => {
      if (done) return [];
      page++;
      const asks = (await list({ method: 'ask.user_activity', for_current_user: true, filter_section_name: kind === 'ask' ? 'asked' : 'ansed', page })).filter((o) => o && o.objType === 'ask' && o.data);
      if (!asks.length) {
        done = true;
        return [];
      }
      const out = [];
      if (kind === 'ask') {
        for (const o of asks) {
          const q = digest(o, 'ask');
          // only what already shows your name
          if (q && !q.anon && q.uid === me) out.push({ card: { ask: q.id, ans: 0 }, d: { q, a: null } });
        }
        return out;
      }
      // the list has the questions you answered: your answer is inside each
      for (const o of asks.slice(0, 8)) {
        const q = digest(o, 'ask');
        if (!q) continue;
        const l = await list({ askid: q.id, method: 'ans.for_item', page: 1 });
        for (const x of l) {
          const a = digest(x, 'ans');
          if (a && !a.anon && a.uid === me && !/^\s*\^/.test(String(x.data.a || ''))) {
            out.push({ card: { ask: q.id, ans: a.id }, d: { q, a } });
            break;
          }
        }
      }
      if (asks.length > 8) done = true;
      return out;
    };
  }
  /** What you saved on this device ("שמרתי"): others' and yours, but none of your anonymous ones. */
  function savedItems(me) {
    if (!SF) return [];
    const s = SF.load();
    const mine = (raw) => !!(raw.meta && raw.meta.permissions && raw.meta.permissions.itemOwner);
    const out = [];
    for (const e of s.ask) {
      const q = digest(e.raw, 'ask');
      if (q && !(q.anon && mine(e.raw))) out.push({ at: e.at, card: { ask: q.id, ans: 0 }, d: { q, a: null } });
    }
    for (const e of s.ans) {
      const a = digest(e.raw, 'ans');
      if (a && !(a.anon && mine(e.raw))) out.push({ at: e.at, card: { ask: e.askid, ans: a.id }, d: { q: { id: e.askid, text: clean(e.q) || 'שאלה' }, a } });
    }
    return out.sort((x, y) => y.at - x.at);
  }

  /**
   * The picker: the cards chosen now, and where to add more from.
   * opts: { me, get() -> cards, set(cards), note(text) }
   */
  function picker(opts) {
    const root = el('div', 'stx-qk');
    const chosen = el('div', 'stx-qk-list');
    const add = el('button', 'stx-qk-add');
    add.type = 'button';
    add.append(svg(I.plus), el('span', '', 'הוספת שאלה או תשובה'));
    const from = el('div', 'stx-qk-from');
    from.hidden = true;
    root.append(chosen, add, from);

    const SRC = [
      { id: 'saved', name: 'שמרתי' },
      { id: 'asked', name: 'השאלות שלי' },
      { id: 'ansed', name: 'התשובות שלי' },
      { id: 'link', name: 'קישור לשאלה' },
    ];
    let src = 'saved';
    const chips = el('div', 'stx-pf-chips');
    const chipEls = SRC.map((s) => {
      const c = el('button', 'stx-pf-chip', s.name);
      c.type = 'button';
      c.addEventListener('click', () => openSource(s.id));
      chips.appendChild(c);
      return { s, c };
    });
    const box = el('div', 'stx-qk-box');
    from.append(chips, box);

    add.addEventListener('click', () => {
      from.hidden = !from.hidden;
      add.classList.toggle('stx-on', !from.hidden);
      if (!from.hidden) openSource(src);
    });

    const isOn = (c) => opts.get().some((x) => x.ask === c.ask && (x.ans || 0) === (c.ans || 0));
    function toggle(c) {
      const now = opts.get();
      if (isOn(c)) return opts.set(now.filter((x) => x.ask !== c.ask));
      const others = now.filter((x) => x.ask !== c.ask); // one card for each question
      if (others.length >= CF.MAX) return opts.note('אפשר עד ' + CF.MAX + ' כרטיסים. כדי להוסיף, צריך קודם להוריד אחד.');
      opts.set(others.concat([{ ask: c.ask, ans: c.ans || 0 }]));
    }

    const rows = []; // { row, card }
    function rowOf(it) {
      const row = el('button', 'stx-qk-row');
      row.type = 'button';
      const txt = el('span', 'stx-qk-txt');
      const x = it.d.a || it.d.q;
      txt.append(el('small', '', it.d.a ? 'תשובה · ' + it.d.q.text : 'שאלה' + (x.answers != null ? ' · ' + (x.answers === 1 ? 'תשובה אחת' : num(x.answers) + ' תשובות') : '')), el('b', '', x.text || '…'));
      const mark = el('span', 'stx-qk-mark');
      mark.append(svg(I.plus, 'stx-a'), svg(I.check, 'stx-b'));
      row.append(txt, mark);
      row.addEventListener('click', () => {
        if (it.d.q.name || it.d.a) keepPicked(it);
        toggle(it.card);
      });
      rows.push({ row, card: it.card });
      return row;
    }
    // what the picker already knows is drawn at once in the preview
    function keepPicked(it) {
      if (it.d.q && it.d.q.name && (!it.card.ans || it.d.a)) keep(it.card, it.d);
    }

    let turn = 0;
    function openSource(id) {
      src = id;
      const mine = ++turn;
      for (const { s, c } of chipEls) {
        c.classList.toggle('stx-on', s.id === id);
        c.setAttribute('aria-pressed', String(s.id === id));
      }
      rows.length = 0;
      box.textContent = '';
      if (id === 'link') return linkSource(mine);
      const listBox = el('div', 'stx-qk-rows');
      const foot = el('div', 'stx-qk-foot');
      box.append(listBox, foot);
      if (id === 'saved') {
        const all = savedItems(opts.me);
        for (const it of all) listBox.appendChild(rowOf(it));
        foot.textContent = all.length ? 'השמורים נמצאים במכשיר הזה בלבד. הכרטיסים עצמם נשמרים בפרופיל ויופיעו לכולם.' : 'אין כאן שמורים. שומרים שאלה או תשובה מהחץ הקטן שלה, והשמירה היא במכשיר הזה בלבד.';
        render();
        return;
      }
      const next = mineSource(id === 'asked' ? 'ask' : 'ans', opts.me);
      let any = false;
      const more = el('button', 'stx-qk-more', 'עוד');
      more.type = 'button';
      const step = async () => {
        foot.textContent = '';
        foot.append(el('span', 'stx-qk-spin'), el('span', '', 'טוען…'));
        try {
          const got = await next();
          if (mine !== turn) return;
          for (const it of got) listBox.appendChild(rowOf(it));
          any = any || got.length > 0;
          render();
          foot.textContent = '';
          if (got.length) foot.append(more);
          else foot.textContent = any ? 'זה הכול' : id === 'asked' ? 'לא נמצאו שאלות עם השם שלך. שאלות אנונימיות לא מוצעות כאן, כדי שלא ייחשף שהן שלך.' : 'לא נמצאו תשובות עם השם שלך. תשובות אנונימיות לא מוצעות כאן, כדי שלא ייחשף שהן שלך.';
        } catch (e) {
          if (mine !== turn) return;
          foot.textContent = 'סטיפס לא ענה כרגע. ';
          more.textContent = 'לנסות שוב';
          foot.append(more);
        }
      };
      more.addEventListener('click', () => {
        more.textContent = 'עוד';
        step();
      });
      step();
    }

    function linkSource(mine) {
      const f = el('div', 'stx-qk-link');
      const inp = document.createElement('input');
      inp.type = 'url';
      inp.dir = 'ltr';
      inp.placeholder = 'https://stips.co.il/ask/…';
      inp.setAttribute('aria-label', 'קישור לשאלה');
      f.append(svg(I.link), inp);
      const out = el('div', 'stx-qk-rows');
      const foot = el('div', 'stx-qk-foot', 'מדביקים קישור לשאלה מסטיפס, והיא תופיע כאן.');
      box.append(f, out, foot);
      let last = 0;
      let t = 0;
      const look = async () => {
        const id = CF.askIn(inp.value);
        if (!id) {
          last = 0;
          out.textContent = '';
          rows.length = 0;
          foot.textContent = inp.value.trim() ? 'זה לא נראה כמו קישור לשאלה בסטיפס.' : 'מדביקים קישור לשאלה מסטיפס, והיא תופיע כאן.';
          return;
        }
        if (id === last) return;
        last = id;
        out.textContent = '';
        rows.length = 0;
        foot.textContent = 'טוען…';
        try {
          const d = await load({ ask: id, ans: 0 });
          if (mine !== turn || last !== id) return;
          if (!d) {
            foot.textContent = 'השאלה הזאת לא נמצאה, אולי היא נמחקה.';
            return;
          }
          foot.textContent = '';
          out.appendChild(rowOf({ card: { ask: id, ans: 0 }, d }));
          render();
        } catch (e) {
          if (mine === turn) foot.textContent = 'סטיפס לא ענה כרגע, אפשר לנסות שוב.';
          last = 0;
        }
      };
      inp.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(look, 350);
      });
      inp.focus({ preventScroll: true });
    }

    let drawn = null;
    function render() {
      const now = opts.get();
      const key = now.map(keyOf).join(',');
      if (key !== drawn) {
        drawn = key;
        chosen.textContent = '';
        for (const c of now) {
          const it = el('div', 'stx-qk-item');
          const n = node(c);
          n.addEventListener('click', (e) => e.preventDefault(), true);
          n.tabIndex = -1;
          n.classList.add('stx-qk-still');
          const x = el('button', 'stx-qk-x');
          x.type = 'button';
          x.title = 'הורדה מהפרופיל';
          x.setAttribute('aria-label', 'הורדת הכרטיס מהפרופיל');
          x.appendChild(svg(I.x));
          x.addEventListener('click', () => toggle(c));
          it.append(n, x);
          chosen.appendChild(it);
        }
      }
      for (const { row, card } of rows) {
        const on = isOn(card);
        row.classList.toggle('stx-on', on);
        row.setAttribute('aria-pressed', String(on));
      }
    }
    render();
    return { node: root, render };
  }

  globalThis.StipsCards = { node, picker, load, digest };
})();
