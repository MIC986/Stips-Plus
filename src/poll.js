/*
 * Stips++ — polls in questions.
 *
 * Asking: "הוספת סקר" in the form's own options menu (next to "שאלה
 * אנונימית" and "צירוף קישור") opens a small editor: the poll's question, its
 * options (add, edit, remove, drag to reorder), one choice or several, and a
 * preview, with and without Stips++. The poll is written into the question's
 * details as plain text (poll-format.js), so everyone can read it and nothing
 * is kept anywhere but in Stips. Above the box a card shows the poll, with
 * "עריכה" and "הסרה".
 *
 * Reading: a question whose details start with a poll shows it as a poll
 * (the text itself stays in the page, out of sight). One choice: picking an
 * option writes it into the answer box, on its own line, with a line under it
 * to say more. Several: tick them and press "בחירה". You send the answer
 * yourself. Results count the answers (anyone's, with or without Stips++),
 * one vote per person; anonymous answers can't be told apart, so each counts.
 *
 * Publishing: on your own question, a button by the pin and export buttons
 * writes the results into the answer box as plain text (poll-format.js). You
 * send it yourself. A results answer shows as a results card with Stips++.
 *
 * Answers come from what Stips already loaded (page-hook.js keeps them for
 * this tab). Only when the question says it has more answers than were loaded
 * are the missing pages asked for, once, slowly, and never while Stips is
 * limiting requests (net.js).
 *
 * Setting: polls.
 */
(function () {
  'use strict';
  const P = globalThis.StipsPollFormat;
  if (!P || typeof document === 'undefined' || globalThis.__stipsPlusPoll) return;
  globalThis.__stipsPlusPoll = true;

  const T = globalThis.StipsThreads;
  const S = globalThis.StipsSettings;
  const AN = globalThis.StipsAnswers; // the question's answers (answers.js)
  const enabled = () => !S || S.on('polls');

  const TITLE_MIN = 10; // Stips shows the details box once the title is this long
  const TITLE_MAX = 120;
  const TEXT_MAX = 2000; // Stips's limit on the details

  const svg = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="' + d + '"/></svg>';
  const I = {
    close: svg('M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z'),
    drag: svg('M11 18c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2zm-2-8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z'),
    add: svg('M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z'),
    del: svg('M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM8 9h8v10H8V9zm7.5-5-1-1h-5l-1 1H5v2h14V4z'),
    edit: svg('M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z'),
    publish: svg('M4 20h16v2H4zM5 9.2h3V18H5zm5.6-4.2h2.8v13h-2.8zm5.6 7H19v6h-2.8z'), // results: bars on a base line
    info: svg('M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z'),
    poll: svg('M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z'),
  };

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function iconButton(cls, icon, label) {
    const b = el('button', cls);
    b.type = 'button';
    b.innerHTML = icon;
    b.title = label;
    b.setAttribute('aria-label', label);
    return b;
  }
  const kindText = (multi) => (multi ? 'אפשר לבחור כמה' : 'בחירה אחת');
  const votersText = (n) => (n === 0 ? 'עדיין אין הצבעות' : n === 1 ? 'הצבעה אחת' : n + ' הצבעות');
  const toast = (msg) => (T && T.toast ? T.toast(msg) : null);

  // ------------------------------------------------------------ the boxes ---

  /** Sets a box's text so Stips's form sees it (it updates on "input" and on "blur"). */
  function setBox(box, value) {
    if (T && T.setFieldValue && box.tagName === 'TEXTAREA') return T.setFieldValue(box, value, true);
    const proto = box.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const set = Object.getOwnPropertyDescriptor(proto, 'value').set;
    set.call(box, value);
    box.dispatchEvent(new Event('input', { bubbles: true }));
    box.dispatchEvent(new Event('change', { bubbles: true }));
    box.dispatchEvent(new Event('blur'));
  }

  const askHosts = () =>
    Array.from(document.querySelectorAll('app-add-ask-form, app-add-item-form')).filter((h) =>
      !!(h.tagName === 'APP-ADD-ASK-FORM' || (!h.closest('app-add-ask-form') && h.closest('app-add-ask')) || h.querySelector('form.ask, [formcontrolname="q"], [formcontrolname="qLink"], textarea[name="textContent"]'))
    );
  const titleBox = (host) => host.querySelector('[formcontrolname="q"], input[name="q"], textarea[name="q"]');
  const detailsBox = (host) => host.querySelector('textarea.text-content[name="textContent"], textarea[name="textContent"]');

  function waitFor(get, ms) {
    return new Promise((done) => {
      const t0 = Date.now();
      const look = () => {
        const v = get();
        if (v || Date.now() - t0 > ms) return done(v || null);
        setTimeout(look, 50);
      };
      look();
    });
  }

  /**
   * A question has a poll or a rating, never both. What to say (in Hebrew)
   * when `text` already has the other one, anywhere in it; '' when it doesn't.
   */
  function otherKind(text, what) {
    const other = what === 'סקר' ? 'דירוג' : 'סקר';
    const has = String(text || '').split('\n').some((l) => {
      // "מהות: סקר" on top; and the line on how to answer, which both have (a rating has only that)
      const m = /^(?:מהות\s*[:：]\s*|ה)(סקר|דירוג)(?![\u05d0-\u05ea])(.*)/.exec(l.replace(/[\u200b-\u200f\u2060\ufeff]/g, '').trim());
      return !!m && m[1] === other && (l.includes('מהות') || m[2].startsWith(' נוסף באמצעות סטיפס++'));
    });
    return has ? 'בשאלה הזאת כבר יש ' + other + '. אפשר להסיר אותו ואז להוסיף ' + what : '';
  }

  /**
   * Writes something into the question's details: `make(text)` gives the new
   * text; `what` it is and a title for a question that has none yet. Returns
   * '' or what went wrong, in Hebrew.
   */
  async function writeDetails(host, make, what, titleText) {
    let box = detailsBox(host);
    const clash = box && otherKind(box.value, what);
    if (clash) return clash;
    if (!box) {
      // the details box comes with a long enough title
      const short = 'כדי להוסיף ' + what + ' צריך כותרת לשאלה, באורך ' + TITLE_MIN + ' תווים לפחות';
      const title = titleBox(host);
      if (!title) return 'לא מצאנו את טופס השאלה';
      if (!title.value.trim()) setBox(title, titleText.slice(0, TITLE_MAX));
      if (title.value.trim().length < TITLE_MIN) return short;
      box = await waitFor(() => detailsBox(host), 1500);
      if (!box) return short;
    }
    const text = make(box.value);
    if (text.length > TEXT_MAX) return 'הפירוט ארוך מדי יחד עם ה' + what + '. כדאי לקצר אותו';
    setBox(box, text);
    schedule();
    return '';
  }

  /** Writes the poll into the question's details. Returns '' or what went wrong. */
  async function writePoll(host, poll) {
    const r = P.clean(poll);
    if (r.error) return r.error;
    const problem = await writeDetails(host, (text) => P.put(text, r.poll), 'סקר', r.poll.question);
    if (!problem) syncForms();
    return problem;
  }

  function removePoll(host) {
    const box = detailsBox(host);
    if (!box || !P.parse(box.value)) return;
    setBox(box, P.without(box.value).replace(/^\s+/, ''));
    syncForms();
  }

  // -------------------------------------------------------- the poll view ---

  /**
   * The poll as people with Stips++ see it.
   * opts: { mode: 'live' | 'preview' | 'card', results, mine[], picked[] }
   */
  function pollView(poll, opts) {
    const live = opts.mode === 'live';
    const v = el('div', 'stx-poll' + (poll.multi ? ' stx-poll-multi' : '') + (live ? '' : ' stx-poll-still'));
    v.dir = 'rtl';
    v.setAttribute('role', 'group');
    v.setAttribute('aria-label', 'סקר: ' + poll.question);
    const head = el('div', 'stx-poll-head');
    const badge = el('span', 'stx-poll-badge');
    badge.innerHTML = I.poll;
    badge.appendChild(el('span', '', 'סקר'));
    head.append(badge, el('span', 'stx-poll-kind', kindText(poll.multi)));
    v.appendChild(head);
    const q = el('div', 'stx-poll-q', poll.question);
    q.dir = 'auto';
    v.appendChild(q);
    if (poll.purpose) {
      const why = el('div', 'stx-poll-why', poll.purpose);
      why.dir = 'auto';
      v.appendChild(why);
    }

    const list = el('div', 'stx-poll-opts');
    const name = 'stx-poll-' + Math.random().toString(36).slice(2, 8);
    poll.options.forEach((o, i) => {
      const row = el('label', 'stx-poll-opt');
      row.dataset.i = String(i);
      const input = el('input');
      input.type = poll.multi ? 'checkbox' : 'radio';
      input.name = name;
      input.value = String(i);
      input.disabled = !live;
      if (opts.picked && opts.picked.includes(i)) input.checked = true;
      const bar = el('span', 'stx-poll-bar');
      bar.setAttribute('aria-hidden', 'true');
      const text = el('span', 'stx-poll-text', o);
      text.dir = 'auto'; // "C++" reads as C++
      const pct = el('span', 'stx-poll-pct');
      row.append(bar, input, text, pct);
      list.appendChild(row);
    });
    v.appendChild(list);

    const foot = el('div', 'stx-poll-foot');
    foot.appendChild(el('span', 'stx-poll-count', live ? '' : poll.multi ? 'מסמנים ולוחצים "בחירה"' : 'בוחרים אפשרות, והיא נכנסת לתשובה'));
    if (poll.multi) {
      const go = el('button', 'stx-poll-go', 'בחירה');
      go.type = 'button';
      go.disabled = true;
      foot.appendChild(go);
    }
    v.appendChild(foot);
    const hint = el('div', 'stx-poll-hint');
    hint.setAttribute('role', 'status');
    v.appendChild(hint);
    if (opts.results) showResults(v, poll, opts.results, opts.mine || []);
    if (live) wire(v, poll);
    return v;
  }

  /** Results on the options: a bar and a share for each; your own vote marked. */
  function showResults(v, poll, res, mine) {
    const rows = v.querySelectorAll('.stx-poll-opt');
    const max = Math.max(1, ...res.counts);
    rows.forEach((row, i) => {
      const n = res.counts[i] || 0;
      const share = res.voters ? Math.round((n / res.voters) * 100) : 0;
      row.style.setProperty('--stx-p', (res.voters ? (n / res.voters) * 100 : 0) + '%');
      row.classList.toggle('stx-poll-top', res.voters > 0 && n === max);
      row.classList.toggle('stx-poll-mine', mine.includes(i));
      const pct = row.querySelector('.stx-poll-pct');
      pct.textContent = res.voters ? share + '%' : '';
      pct.title = n === 1 ? 'הצבעה אחת' : n + ' הצבעות';
      const input = row.querySelector('input');
      input.setAttribute('aria-describedby', '');
      input.setAttribute('aria-label', poll.options[i] + (res.voters ? ', ' + share + '%' : '') + (mine.includes(i) ? ', הבחירה שלך' : ''));
    });
    v.classList.toggle('stx-poll-has', res.voters > 0);
    const count = v.querySelector('.stx-poll-count');
    if (count && !v.classList.contains('stx-poll-still')) {
      count.textContent = votersText(res.voters) + (mine.length ? ' · הצבעת' : '');
    }
  }

  /** Picking: into the answer box (you send it yourself). */
  function wire(v, poll) {
    const go = v.querySelector('.stx-poll-go');
    const picked = () => Array.from(v.querySelectorAll('input:checked')).map((x) => Number(x.value));
    v.addEventListener('change', (e) => {
      if (!e.target.matches('input')) return;
      const p = picked();
      v.__stxPicked = p;
      if (poll.multi) {
        go.disabled = !p.length;
        go.textContent = p.length > 1 ? 'בחירה (' + p.length + ')' : 'בחירה';
      } else fillAnswer(v, poll, p);
    });
    if (go) go.addEventListener('click', () => fillAnswer(v, poll, picked()));
  }

  /** The lines at the start of the answer box that are already options (an earlier pick) go. */
  function withoutPick(poll, text) {
    const keys = new Set(poll.options.map(P.key));
    const ls = String(text || '').split('\n');
    let i = 0;
    while (i < ls.length && (!ls[i].trim() || keys.has(P.key(ls[i])))) i++;
    return ls.slice(i).join('\n');
  }

  /**
   * Opens Stips's own answer box and writes `head` at its start, before what
   * `rest(text)` leaves of the text already there. You send it yourself.
   */
  async function intoAnswer(v, head, rest) {
    const where = v.closest('app-full-modal-dialog') || v.closest('app-item-screen') || document;
    let box = null;
    if (T && T.openComposer) box = await T.openComposer(where);
    if (!box) box = where.querySelector('app-add-item-form textarea:not([name="textContent"])');
    if (!box) {
      toast('כדי לענות צריך להתחבר לסטיפס');
      return false;
    }
    const left = rest(box.value);
    setBox(box, left.trim() ? head + left : head);
    const rb = box.__stxRb;
    if (rb && rb.sync) rb.sync(true);
    if (!(rb && rb.active && rb.active())) {
      box.focus({ preventScroll: true });
      try {
        box.setSelectionRange(head.length, head.length);
      } catch (e) {
        /* fine */
      }
    }
    box.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    return true;
  }
  function showHint(hint, text) {
    hint.innerHTML = I.edit;
    hint.appendChild(el('span', '', text));
    hint.classList.add('stx-show');
    clearTimeout(hint.__t);
    hint.__t = setTimeout(() => hint.classList.remove('stx-show'), 10000);
  }

  async function fillAnswer(v, poll, chosen) {
    if (!chosen.length) return;
    if (!(await intoAnswer(v, P.answerFor(poll, chosen), (text) => withoutPick(poll, text)))) return;
    // not counted yet: only a sent answer counts in the poll
    showHint(v.querySelector('.stx-poll-hint'), chosen.length > 1 ? 'הבחירות נכתבו בתיבת התשובה. הן ייספרו בסקר רק אחרי שתשלחו את התשובה' : 'הבחירה נכתבה בתיבת התשובה. היא תיספר בסקר רק אחרי שתשלחו את התשובה');
  }

  // ------------------------------------------------------------- results ---

  const askId = () => {
    const m = location.pathname.match(/\/ask\/(\d+)/);
    return m ? m[1] : '';
  };
  function resultsOf(poll, ask) {
    const answers = AN.list(ask);
    const res = P.tally(poll, answers);
    const me = AN.myId();
    let mine = [];
    if (me) {
      const own = answers
        .filter((a) => !a.anon && Number(a.userid) === me)
        .sort((a, b) => Number(a.id) - Number(b.id))
        .map((a) => P.choice(poll, a.text))
        .find((c) => c.length);
      if (own) mine = own;
    }
    return { res, mine, known: answers.length };
  }

  /** The answers Stips didn't load (a long question): asked for once, a page at a time (answers.js). */
  const topUp = (ask) => AN.collect(ask);

  // --------------------------------------------------- in the question ---

  /** A post's text as one string (a <br> is a new line), and where each node starts in it. */
  function textOf(sec) {
    const nodes = Array.from(sec.childNodes);
    const starts = [];
    let str = '';
    for (const n of nodes) {
      starts.push(str.length);
      if (n.nodeType === 3) str += n.nodeValue;
      else if (n.nodeName === 'BR') str += '\n';
      else if (n.nodeName === 'A') str += n.textContent;
      else if (n.nodeType === 1) str += '￼';
    }
    return { nodes, starts, str };
  }

  /** Puts one end of a range at a place in the text from textOf(). */
  function setEnd(range, which, off, t, sec) {
    for (let i = 0; i < t.nodes.length; i++) {
      const n = t.nodes[i];
      const s = t.starts[i];
      const len = n.nodeType === 3 ? n.nodeValue.length : n.nodeName === 'A' ? n.textContent.length : 1;
      if (off < s + len) {
        if (n.nodeType === 3) range['set' + which](n, off - s);
        else range['set' + which + 'Before'](n);
        return;
      }
    }
    range['set' + which](sec, sec.childNodes.length);
  }

  /** Lines start..end of a post go out of sight (kept in the page as they are), with the empty lines after them. */
  function hideLines(sec, t, { start, end }, cls) {
    const lineStart = [0];
    for (let i = 0; i < t.str.length; i++) if (t.str[i] === '\n') lineStart.push(i + 1);
    const a = lineStart[start];
    let b = end < lineStart.length ? lineStart[end] : t.str.length;
    while (b < t.str.length && /\s/.test(t.str[b])) b++;
    const range = document.createRange();
    setEnd(range, 'Start', a, t, sec);
    setEnd(range, 'End', b, t, sec);
    const src = el('span', cls);
    src.hidden = true;
    src.appendChild(range.extractContents());
    range.insertNode(src);
    return src;
  }

  /** The poll's lines go out of sight, the poll goes in their place. */
  function decorate(sec) {
    const t = textOf(sec);
    if (t.str.indexOf('סקר') < 0) return;
    const poll = P.parse(t.str);
    if (!poll) return;
    const src = hideLines(sec, t, poll, 'stx-poll-src');
    const ask = askId();
    const r = resultsOf(poll, ask);
    const v = pollView(poll, { mode: 'live', results: r.res, mine: r.mine });
    v.__stxPoll = poll;
    v.__stxAsk = ask;
    src.before(v);
    topUp(ask);
  }

  function undecorate(sec) {
    sec.querySelectorAll(':scope > .stx-poll').forEach((v) => v.remove());
    sec.querySelectorAll(':scope > .stx-poll-src').forEach((s) => s.replaceWith(...Array.from(s.childNodes)));
    sec.normalize();
  }

  function refreshViews() {
    document.querySelectorAll('.stx-poll[role="group"]:not(.stx-poll-still)').forEach((v) => {
      if (!v.__stxPoll) return;
      const r = resultsOf(v.__stxPoll, v.__stxAsk);
      showResults(v, v.__stxPoll, r.res, r.mine);
    });
  }

  function questionSections() {
    return Array.from(document.querySelectorAll('app-item-screen .page-item-card .text-content > section')).filter((s) => !s.closest('app-item-list'));
  }

  // ------------------------------------------------ publishing results ---

  /** Is the question on screen yours? (its asker's profile link is you) */
  function isMine(card) {
    const me = AN.myId();
    if (!me) return false;
    const a = card.querySelector('.bottom a[href*="/profile/"]');
    const m = a && /\/profile\/(\d+)/.exec(a.getAttribute('href') || '');
    return !!m && Number(m[1]) === me;
  }

  /** The button on your own poll question, by the pin and export buttons. */
  function syncPublish() {
    const on = enabled();
    document.querySelectorAll('app-item-screen .page-item-card').forEach((card) => {
      if (card.closest('app-item-list')) return;
      const btn = card.querySelector('.bottom > .stx-poll-pub');
      const v = card.querySelector('.text-content > section > .stx-poll[role="group"]');
      const pin = card.querySelector('.bottom > .pin-area');
      if (!on || !v || !pin || !isMine(card)) {
        if (btn) btn.remove();
        return;
      }
      if (btn) return;
      const b = iconButton('stx-poll-pub', I.publish, 'פרסום תוצאות הסקר בתשובה');
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        publishResults(card, b);
      });
      (card.querySelector('.bottom > .stx-ex-btn') || pin).before(b);
    });
  }

  async function publishResults(card, btn) {
    const v = card.querySelector('.text-content > section > .stx-poll[role="group"]');
    if (!v || !v.__stxPoll) return;
    const poll = v.__stxPoll;
    btn.disabled = true;
    try {
      await topUp(v.__stxAsk); // a long question: count every answer first
      const r = resultsOf(poll, v.__stxAsk);
      if (!r.res.voters) {
        toast('עדיין אין הצבעות בסקר, אז אין תוצאות לפרסם');
        return;
      }
      if (await intoAnswer(card, P.resultsText(poll, r.res), (old) => (old.trim() && !P.parseResults(old) ? '\n\n' + old : ''))) toast('התוצאות נכתבו בתיבת התשובה. בודקים ושולחים');
    } finally {
      btn.disabled = false;
    }
  }

  /** A results answer as a card (its text stays in the page, out of sight). */
  function decorateResults(sec) {
    const t = textOf(sec);
    if (t.str.indexOf(P.RES_HEAD) < 0) return;
    const res = P.parseResults(t.str);
    if (!res) return;
    hideLines(sec, t, res, 'stx-poll-src').before(resultsCard(res));
  }

  function resultsCard(res) {
    const poll = { question: res.question, options: res.options, multi: res.multi };
    const v = pollView(poll, { mode: 'card', results: { counts: res.counts, voters: res.voters }, mine: [] });
    v.classList.add('stx-poll-res');
    v.setAttribute('aria-label', 'תוצאות הסקר: ' + res.question);
    const badge = v.querySelector('.stx-poll-badge span');
    if (badge) badge.textContent = 'תוצאות הסקר';
    const kind = v.querySelector('.stx-poll-kind');
    if (kind) kind.textContent = res.voters === 1 ? 'הצביע אדם אחד' : 'הצביעו ' + res.voters + ' אנשים';
    v.querySelectorAll('.stx-poll-opt').forEach((row, i) => {
      const n = res.counts[i] || 0;
      row.querySelector('.stx-poll-pct').title = '';
      const c = el('span', 'stx-poll-n', n === 1 ? 'הצבעה אחת' : n + ' הצבעות');
      row.querySelector('.stx-poll-text').after(c);
    });
    const foot = v.querySelector('.stx-poll-foot');
    foot.textContent = '';
    foot.appendChild(el('span', 'stx-poll-count', res.multi ? 'אפשר היה לבחור כמה אפשרויות, ולכן הסכום יכול לעבור 100%' : 'כך נראו התוצאות כשהן פורסמו'));
    const open = el('div', 'stx-poll-open');
    open.innerHTML = I.info;
    open.appendChild(el('span', '', 'הסקר עדיין פתוח. אפשר להמשיך להצביע בשאלה, והתוצאות שם מתעדכנות.'));
    const go = el('button', 'stx-poll-tovote', 'להצבעה');
    go.type = 'button';
    go.addEventListener('click', () => {
      const live = document.querySelector('app-item-screen .page-item-card .text-content > section > .stx-poll[role="group"]');
      if (!live) return;
      live.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      const first = live.querySelector('input');
      if (first) first.focus({ preventScroll: true });
    });
    open.appendChild(go);
    v.appendChild(open);
    v.querySelectorAll('input').forEach((x) => x.remove());
    return v;
  }

  function answerSections() {
    return Array.from(document.querySelectorAll('app-item-screen app-item-list app-item .item-card .content > section'));
  }

  // -------------------------------------------------- the question form ---

  /** What a card above the details box goes before (the box, or the GIF editor that stands in its place). */
  function lineOf(box) {
    let line = box.closest('.line');
    if (!line) {
      line = box;
      while (line.previousElementSibling && line.previousElementSibling.classList.contains('stx-rb')) line = line.previousElementSibling;
    }
    return line;
  }

  /** The card above the details box: the poll, with "עריכה" and "הסרה". */
  function formCard(host, box, poll) {
    const line = lineOf(box);
    let card = host.querySelector('.stx-poll-att');
    const sig = JSON.stringify(poll);
    if (card && card.dataset.sig === sig && card.nextElementSibling === line) return;
    if (!card) {
      card = el('div', 'stx-poll-att');
      card.addEventListener('click', (e) => {
        if (e.target.closest('.stx-poll-att-del')) {
          e.preventDefault();
          removePoll(host);
          toast('הסקר הוסר');
          return;
        }
        const p = P.parse((detailsBox(host) || {}).value || '');
        if (p) openEditor(host, p);
      });
    }
    card.dataset.sig = sig;
    card.textContent = '';
    const head = el('div', 'stx-poll-att-head');
    const badge = el('span', 'stx-poll-badge');
    badge.innerHTML = I.poll;
    badge.appendChild(el('span', '', 'סקר'));
    head.append(badge, el('span', 'stx-poll-kind', kindText(poll.multi) + ' · ' + poll.options.length + ' אפשרויות'));
    const edit = iconButton('stx-poll-att-edit', I.edit, 'עריכת הסקר');
    edit.appendChild(el('span', '', 'עריכה'));
    const del = iconButton('stx-poll-att-del', I.del, 'הסרת הסקר');
    head.append(edit, del);
    card.appendChild(head);
    const q = el('div', 'stx-poll-att-q', poll.question);
    q.dir = 'auto';
    card.appendChild(q);
    if (poll.purpose) {
      const why = el('div', 'stx-poll-att-why', 'מטרה: ' + poll.purpose);
      why.dir = 'auto';
      card.appendChild(why);
    }
    const ul = el('ul', 'stx-poll-att-opts');
    for (const o of poll.options) {
      const li = el('li');
      li.appendChild(el('span', 'stx-poll-att-mark' + (poll.multi ? ' stx-sq' : '')));
      const t = el('span', '', o);
      t.dir = 'auto';
      li.appendChild(t);
      ul.appendChild(li);
    }
    card.appendChild(ul);
    if (card.nextElementSibling !== line) line.before(card);
  }

  function syncForms() {
    for (const host of askHosts()) {
      const box = detailsBox(host);
      const poll = enabled() && box ? P.parse(box.value) : null;
      if (poll) formCard(host, box, poll);
      else host.querySelectorAll('.stx-poll-att').forEach((c) => c.remove());
    }
  }

  // ------------------------------------------------------- the menu item ---

  let lastTrigger = null; // { host, at }: the form whose options menu was opened last
  document.addEventListener(
    'pointerdown',
    (e) => {
      const b = e.target.closest && e.target.closest('.item-actions, [mattriggerfor], .mat-menu-trigger');
      if (!b) return;
      const host = b.closest('app-add-ask-form, app-add-item-form');
      lastTrigger = host && askHosts().includes(host) ? { host, at: Date.now() } : null;
    },
    true
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const b = e.target.closest && e.target.closest('.item-actions, .mat-menu-trigger');
      const host = b && b.closest('app-add-ask-form, app-add-item-form');
      if (host) lastTrigger = askHosts().includes(host) ? { host, at: Date.now() } : null;
    },
    true
  );

  function menuHost(panel) {
    if (lastTrigger && Date.now() - lastTrigger.at < 4000 && lastTrigger.host.isConnected) return lastTrigger.host;
    // opened some other way: the question form's menu is the one with "שאלה אנונימית"
    if (/שאלה אנונימית|שאלה בשמי/.test(panel.textContent || '')) return askHosts()[0] || null;
    return null;
  }

  function closeMenu(panel) {
    const back = document.querySelector('.cdk-overlay-backdrop');
    if (back) back.click();
    else panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
  }

  /**
   * An item in the question form's options menu, drawn like Stips's own.
   * o: { cls, icon, add, edit, has(text), open(host, text) }
   */
  function menuItem(panel, o) {
    if (panel.querySelector('.' + o.cls)) return;
    const host = menuHost(panel);
    if (!host) return;
    const items = panel.querySelectorAll('.mat-menu-item');
    if (!items.length) return;
    // a copy of the last item, so it looks just like Stips's own
    const ref = items[items.length - 1];
    const mi = ref.cloneNode(true);
    mi.classList.remove('stx-poll-mi', 'stx-rate-mi', 'mat-menu-item-highlighted', 'cdk-focused', 'cdk-mouse-focused', 'cdk-keyboard-focused', 'cdk-program-focused');
    mi.classList.add(o.cls);
    mi.removeAttribute('id');
    mi.removeAttribute('aria-disabled');
    mi.removeAttribute('disabled');
    const text = () => (detailsBox(host) || {}).value || '';
    const has = o.has(text());
    const sec = mi.querySelector('section') || mi;
    sec.classList.toggle('active-menu-item-content', has);
    const icon = mi.querySelector('mat-icon, .mat-icon, .material-icons');
    if (icon) icon.textContent = o.icon;
    const off = sec.querySelector('.not-active-label');
    const onL = sec.querySelector('.active-label');
    if (off && onL) {
      off.textContent = o.add;
      onL.textContent = o.edit;
    } else {
      const spans = Array.from(sec.querySelectorAll('span')).filter((s) => !s.closest('mat-icon'));
      spans.slice(1).forEach((s) => s.remove());
      const label = spans[0] || sec.appendChild(el('span'));
      label.textContent = has ? o.edit : o.add;
    }
    mi.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeMenu(panel);
      o.open(host, text());
    });
    ref.after(mi);
  }

  const menus = [
    (panel) => {
      if (!enabled()) return;
      menuItem(panel, {
        cls: 'stx-poll-mi',
        icon: 'poll',
        add: 'הוספת סקר',
        edit: 'עריכת סקר',
        has: (text) => !!P.parse(text),
        open: (host, text) => {
          const clash = otherKind(text, 'סקר');
          if (clash) toast(clash);
          else openEditor(host, P.parse(text));
        },
      });
    },
  ];
  const scans = []; // rating.js looks at the page along with us

  function lookForMenus() {
    document.querySelectorAll('.cdk-overlay-container .mat-menu-panel').forEach((panel) => menus.forEach((fn) => fn(panel)));
  }

  // ------------------------------------------------------------ the editor ---

  let editor = null;

  function openEditor(host, existing) {
    if (editor) editor.close(false);
    const title = titleBox(host);
    const start = existing
      ? { question: existing.question, options: existing.options.slice(), multi: existing.multi, purpose: existing.purpose || '' }
      : { question: (title && title.value.trim()) || '', options: ['', ''], multi: false, purpose: '' };

    const back = el('div', 'stx-poll-back');
    const dlg = el('div', 'stx-poll-dialog');
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-modal', 'true');
    dlg.setAttribute('aria-labelledby', 'stx-poll-dlg-title');
    dlg.dir = 'rtl';
    back.appendChild(dlg);

    const head = el('div', 'stx-poll-dhead');
    const h = el('h2', 'stx-poll-dtitle', existing ? 'עריכת סקר' : 'הוספת סקר');
    h.id = 'stx-poll-dlg-title';
    const x = iconButton('stx-poll-x', I.close, 'סגירה');
    head.append(h, x);

    const body = el('div', 'stx-poll-dbody');
    // the question
    const qLabel = el('label', 'stx-poll-field');
    qLabel.appendChild(el('span', 'stx-poll-label', 'שאלת הסקר'));
    const q = el('input', 'stx-poll-input stx-poll-qin');
    q.type = 'text';
    q.maxLength = P.MAX_QUESTION;
    q.placeholder = 'על מה שואלים?';
    q.value = start.question;
    q.dir = 'auto';
    qLabel.appendChild(q);
    body.appendChild(qLabel);

    // why it's asked (optional): written right under "מהות: סקר"
    const wLabel = el('label', 'stx-poll-field stx-poll-wfield');
    wLabel.appendChild(el('span', 'stx-poll-label', 'מטרת הסקר (לא חובה)'));
    const why = el('textarea', 'stx-poll-input stx-poll-win');
    why.rows = 2;
    why.maxLength = P.MAX_PURPOSE;
    why.placeholder = 'למה שואלים, ומה רוצים לדעת מהסקר?';
    why.value = start.purpose;
    why.dir = 'auto';
    wLabel.appendChild(why);
    wLabel.appendChild(el('span', 'stx-poll-whint', 'לא חובה, אבל כדאי: שאלה שמסבירה למה היא נשאלת פחות צפויה להימחק.'));
    body.appendChild(wLabel);

    // the options
    const oHead = el('div', 'stx-poll-sec');
    oHead.appendChild(el('span', 'stx-poll-label', 'אפשרויות'));
    const counter = el('span', 'stx-poll-counter');
    oHead.appendChild(counter);
    body.appendChild(oHead);
    const list = el('ol', 'stx-poll-olist');
    body.appendChild(list);
    const add = el('button', 'stx-poll-add');
    add.type = 'button';
    add.innerHTML = I.add;
    add.appendChild(el('span', '', 'הוספת אפשרות'));
    body.appendChild(add);

    // one or several
    const kHead = el('div', 'stx-poll-sec');
    kHead.appendChild(el('span', 'stx-poll-label', 'סוג הסקר'));
    body.appendChild(kHead);
    const seg = el('div', 'stx-poll-seg');
    seg.setAttribute('role', 'radiogroup');
    seg.setAttribute('aria-label', 'סוג הסקר');
    const kinds = [
      [false, 'בחירה אחת', 'כל אחד בוחר אפשרות אחת'],
      [true, 'כמה תשובות', 'אפשר לבחור יותר מאפשרות אחת'],
    ].map(([multi, label, sub]) => {
      const b = el('button', 'stx-poll-segb');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.dataset.multi = String(multi);
      b.appendChild(el('span', 'stx-poll-segl', label));
      b.appendChild(el('span', 'stx-poll-segs', sub));
      seg.appendChild(b);
      return b;
    });
    body.appendChild(seg);

    // preview
    const pHead = el('div', 'stx-poll-sec');
    pHead.appendChild(el('span', 'stx-poll-label', 'תצוגה מקדימה'));
    const pTabs = el('div', 'stx-poll-ptabs');
    pTabs.setAttribute('role', 'tablist');
    const tabs = [
      ['plus', 'עם סטיפס++'],
      ['plain', 'בלי סטיפס++'],
    ].map(([id, label]) => {
      const b = el('button', 'stx-poll-ptab', label);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.dataset.tab = id;
      pTabs.appendChild(b);
      return b;
    });
    pHead.appendChild(pTabs);
    body.appendChild(pHead);
    const prev = el('div', 'stx-poll-prev');
    prev.setAttribute('role', 'tabpanel');
    prev.setAttribute('aria-live', 'polite');
    body.appendChild(prev);

    const err = el('div', 'stx-poll-err');
    err.setAttribute('role', 'alert');

    const foot = el('div', 'stx-poll-dfoot');
    const del = el('button', 'stx-poll-btn stx-poll-del', 'הסרת הסקר');
    del.type = 'button';
    del.hidden = !existing;
    const cancel = el('button', 'stx-poll-btn', 'ביטול');
    cancel.type = 'button';
    const save = el('button', 'stx-poll-btn stx-poll-save', 'אישור');
    save.type = 'button';
    foot.append(del, el('span', 'stx-poll-grow'), cancel, save);

    dlg.append(head, body, err, foot);

    // ---- state
    let multi = !!start.multi;
    let tab = 'plus';

    function optionRow(value) {
      const li = el('li', 'stx-poll-orow');
      const grip = iconButton('stx-poll-grip', I.drag, 'גרירה לשינוי הסדר');
      grip.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown');
      const input = el('input', 'stx-poll-input stx-poll-oin');
      input.type = 'text';
      input.maxLength = P.MAX_OPTION;
      input.value = value || '';
      input.dir = 'auto';
      const rm = iconButton('stx-poll-orm', I.close, 'הסרת האפשרות');
      li.append(grip, input, rm);
      return li;
    }
    const rows = () => Array.from(list.children);
    function renumber() {
      const rs = rows();
      rs.forEach((li, i) => {
        const input = li.querySelector('input');
        input.placeholder = 'אפשרות ' + (i + 1);
        input.setAttribute('aria-label', 'אפשרות ' + (i + 1));
        li.querySelector('.stx-poll-orm').disabled = rs.length <= P.MIN_OPTIONS;
      });
      add.disabled = rs.length >= P.MAX_OPTIONS;
      counter.textContent = rs.length + '/' + P.MAX_OPTIONS;
    }
    function addRow(value, after, focus) {
      if (rows().length >= P.MAX_OPTIONS) return null;
      const li = optionRow(value);
      if (after) after.after(li);
      else list.appendChild(li);
      renumber();
      if (focus) li.querySelector('input').focus();
      return li;
    }
    function current() {
      return { question: q.value, options: rows().map((li) => li.querySelector('input').value), multi, purpose: why.value };
    }
    function setKind(m) {
      multi = m;
      kinds.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.multi === String(m))));
      kinds.forEach((b) => (b.tabIndex = b.dataset.multi === String(m) ? 0 : -1));
      update();
    }
    function setTab(t) {
      tab = t;
      tabs.forEach((b) => {
        b.setAttribute('aria-selected', String(b.dataset.tab === t));
        b.tabIndex = b.dataset.tab === t ? 0 : -1;
      });
      update();
    }
    let raf = 0;
    function update() {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const c = P.clean(current());
        prev.textContent = '';
        const filled = c.poll.question || c.poll.options.length;
        if (!filled) {
          prev.appendChild(el('div', 'stx-poll-empty', 'כאן יופיע הסקר'));
          return;
        }
        const shown = {
          question: c.poll.question || 'שאלת הסקר',
          options: c.poll.options.length ? c.poll.options : ['אפשרות 1', 'אפשרות 2'],
          multi,
          purpose: c.poll.purpose,
        };
        if (tab === 'plus') prev.appendChild(pollView(shown, { mode: 'preview' }));
        else prev.appendChild(el('div', 'stx-poll-plain', P.build(shown)));
        if (err.textContent && !c.error) err.textContent = '';
      });
    }

    start.options.forEach((o) => addRow(o));
    while (rows().length < P.MIN_OPTIONS) addRow('');
    setKind(multi);
    setTab('plus');

    // ---- events
    body.addEventListener('input', update);
    add.addEventListener('click', () => addRow('', null, true));
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('.stx-poll-segb');
      if (b) setKind(b.dataset.multi === 'true');
    });
    seg.addEventListener('keydown', (e) => {
      if (!/^Arrow(Left|Right|Up|Down)$/.test(e.key)) return;
      e.preventDefault();
      setKind(!multi);
      kinds.find((b) => b.dataset.multi === String(multi)).focus();
    });
    pTabs.addEventListener('click', (e) => {
      const b = e.target.closest('.stx-poll-ptab');
      if (b) setTab(b.dataset.tab);
    });
    pTabs.addEventListener('keydown', (e) => {
      if (!/^Arrow(Left|Right)$/.test(e.key)) return;
      e.preventDefault();
      setTab(tab === 'plus' ? 'plain' : 'plus');
      tabs.find((b) => b.dataset.tab === tab).focus();
    });
    list.addEventListener('click', (e) => {
      const rm = e.target.closest('.stx-poll-orm');
      if (!rm || rows().length <= P.MIN_OPTIONS) return;
      const li = rm.closest('li');
      const next = li.nextElementSibling || li.previousElementSibling;
      li.remove();
      renumber();
      update();
      if (next) next.querySelector('input').focus();
    });
    list.addEventListener('keydown', (e) => {
      const li = e.target.closest('li');
      if (!li) return;
      if (e.target.classList.contains('stx-poll-grip') && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        const to = e.key === 'ArrowUp' ? li.previousElementSibling : li.nextElementSibling;
        if (!to) return;
        if (e.key === 'ArrowUp') to.before(li);
        else to.after(li);
        renumber();
        update();
        e.target.focus();
        return;
      }
      if (!e.target.classList.contains('stx-poll-oin')) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        const next = li.nextElementSibling;
        if (next) next.querySelector('input').focus();
        else if (!addRow('', li, true)) save.focus();
      } else if (e.key === 'Backspace' && !e.target.value && rows().length > P.MIN_OPTIONS) {
        e.preventDefault();
        const to = li.previousElementSibling || li.nextElementSibling;
        li.remove();
        renumber();
        update();
        if (to) {
          const input = to.querySelector('input');
          input.focus();
          input.setSelectionRange(input.value.length, input.value.length);
        }
      }
    });
    // the purpose is one paragraph: Enter goes on to the options
    why.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const first = list.querySelector('input');
        if (first) first.focus();
      }
    });
    q.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const first = list.querySelector('input');
        if (first) first.focus();
      }
    });

    // dragging an option by its handle (mouse, touch and pen)
    let drag = null;
    list.addEventListener('pointerdown', (e) => {
      const grip = e.target.closest('.stx-poll-grip');
      if (!grip || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      const li = grip.closest('li');
      drag = { li, id: e.pointerId, y: e.clientY };
      try {
        grip.setPointerCapture(e.pointerId);
      } catch (err) {
        /* the events still come to the list */
      }
      li.classList.add('stx-poll-dragging');
      list.classList.add('stx-poll-sorting');
    });
    list.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const li = drag.li;
      li.style.transform = 'translateY(' + (e.clientY - drag.y) + 'px)';
      // past the middle of the one above / below: they swap (the row stays under the pointer)
      const mid = li.getBoundingClientRect().top + li.offsetHeight / 2;
      const up = li.previousElementSibling;
      const down = li.nextElementSibling;
      let moved = false;
      const top0 = li.offsetTop;
      if (up && mid < up.getBoundingClientRect().top + up.offsetHeight / 2) {
        up.before(li);
        moved = true;
      } else if (down && mid > down.getBoundingClientRect().top + down.offsetHeight / 2) {
        down.after(li);
        moved = true;
      }
      if (moved) {
        drag.y += li.offsetTop - top0;
        li.style.transform = 'translateY(' + (e.clientY - drag.y) + 'px)';
        renumber();
      }
    });
    const endDrag = (e) => {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      drag.li.classList.remove('stx-poll-dragging');
      drag.li.style.transform = '';
      list.classList.remove('stx-poll-sorting');
      drag = null;
      update();
    };
    list.addEventListener('pointerup', endDrag);
    list.addEventListener('pointercancel', endDrag);

    async function doSave() {
      const c = P.clean(current());
      if (c.error) {
        err.textContent = c.error;
        return;
      }
      save.disabled = true;
      const problem = await writePoll(host, c.poll);
      save.disabled = false;
      if (problem) {
        err.textContent = problem;
        return;
      }
      close(true);
      toast(existing ? 'הסקר עודכן' : 'הסקר נוסף לשאלה');
    }
    save.addEventListener('click', doSave);
    cancel.addEventListener('click', () => close(false));
    x.addEventListener('click', () => close(false));
    del.addEventListener('click', () => {
      removePoll(host);
      close(true);
      toast('הסקר הוסר');
    });
    back.addEventListener('mousedown', (e) => {
      if (e.target === back) back.__down = true;
    });
    back.addEventListener('click', (e) => {
      if (e.target === back && back.__down) close(false);
      back.__down = false;
    });
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close(false);
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        doSave();
      } else if (e.key === 'Tab') {
        // the keyboard stays in the window
        const f = Array.from(dlg.querySelectorAll('button:not([disabled]):not([hidden]), input')).filter((n) => n.offsetParent !== null && n.tabIndex !== -1);
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);

    const returnTo = document.activeElement;
    function close() {
      if (!back.isConnected) return;
      document.removeEventListener('keydown', onKey, true);
      back.classList.remove('stx-show');
      document.documentElement.classList.remove('stx-poll-lock');
      setTimeout(() => back.remove(), 180);
      editor = null;
      const box = detailsBox(host);
      if (box && box.isConnected) box.focus({ preventScroll: true });
      else if (returnTo && returnTo.isConnected && returnTo.focus) returnTo.focus({ preventScroll: true });
    }
    editor = { close, root: back };

    document.body.appendChild(back);
    document.documentElement.classList.add('stx-poll-lock');
    requestAnimationFrame(() => back.classList.add('stx-show'));
    renumber();
    update();
    const firstEmpty = !q.value ? q : rows().map((li) => li.querySelector('input')).find((i) => !i.value) || q;
    firstEmpty.focus({ preventScroll: true });
  }

  // ----------------------------------------------------------------- loop ---

  function scan() {
    timer = 0;
    try {
      const on = enabled();
      for (const sec of questionSections()) {
        const has = sec.querySelector(':scope > .stx-poll');
        if (!on) {
          if (has || sec.querySelector(':scope > .stx-poll-src')) undecorate(sec);
          continue;
        }
        if (!has) {
          // the site wrote the text again: start over
          if (sec.querySelector(':scope > .stx-poll-src')) undecorate(sec);
          decorate(sec);
        }
      }
      for (const sec of answerSections()) {
        const has = sec.querySelector(':scope > .stx-poll-res');
        if (!on) {
          if (has || sec.querySelector(':scope > .stx-poll-src')) undecorate(sec);
          continue;
        }
        if (!has) {
          if (sec.querySelector(':scope > .stx-poll-src')) undecorate(sec);
          decorateResults(sec);
        }
      }
      syncPublish();
      syncForms();
      if (!on && editor) editor.close();
      scans.forEach((fn) => fn());
    } finally {
      observer.takeRecords();
    }
  }

  let timer = 0;
  function schedule() {
    if (!timer) timer = globalThis.StipsIdle ? globalThis.StipsIdle.later(scan, 120) : setTimeout(scan, 120);
  }
  const ours = (n) => n && n.nodeType === 1 && n.closest && n.closest('.stx-poll, .stx-poll-att, .stx-poll-back, .stx-rate, .stx-rate-att');
  const observer = new MutationObserver((records) => {
    let menu = false;
    let other = false;
    for (const r of records) {
      if (ours(r.target)) continue;
      for (const n of r.addedNodes) {
        if (n.nodeType === 1 && (n.matches('.cdk-overlay-pane, .mat-menu-panel') || n.querySelector('.mat-menu-panel'))) menu = true;
      }
      other = true;
    }
    if (menu) {
      lookForMenus();
      requestAnimationFrame(lookForMenus); // the items may come a frame later
    }
    if (other) schedule();
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  document.addEventListener('input', (e) => {
    if (e.target && e.target.matches && e.target.matches('textarea[name="textContent"]')) schedule();
  });
  AN.onChange(refreshViews);
  if (S && S.watch) S.watch('polls', schedule);
  schedule();

  // for rating.js, which works the same way
  globalThis.StipsPollKit = {
    I, el, iconButton, toast, askId, askHosts, titleBox, detailsBox, setBox, lineOf, writeDetails, otherKind, intoAnswer, showHint, textOf, setEnd, hideLines,
    questionSections, answerSections, isMine, menuItem, menus, scans, schedule,
  };
  globalThis.StipsPoll = { open: (host) => openEditor(host || askHosts()[0], null), refresh: refreshViews };
})();
