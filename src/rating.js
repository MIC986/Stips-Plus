/*
 * Stips++ — rating questions.
 *
 * Works like the polls (poll.js), and shares their tools (StipsPollKit).
 *
 * Asking: "הוספת דירוג" in the form's own options menu opens a small window:
 * what is rated, a score out of 10 or stars out of 5, and a preview with and
 * without Stips++. The rating is written into the question's details as plain
 * text that says how to answer (rating-format.js).
 *
 * Reading: the question shows the average, how many gave each score, and the
 * scores to pick from. Picking one opens Stips's own answer box with "8/10" on
 * its first line and the caret on the next. You send the answer yourself.
 * Scores count from anyone, with or without Stips++, one per person.
 *
 * The average shows only once every answer of the question was read
 * (answers.js). Until then it says how many were, and if some can't be read
 * it offers to try again.
 *
 * Setting: ratings.
 */
(function () {
  'use strict';
  const F = globalThis.StipsRatingFormat;
  const K = globalThis.StipsPollKit;
  const AN = globalThis.StipsAnswers;
  if (!F || !K || !AN || globalThis.StipsRating) return;
  const S = globalThis.StipsSettings;
  const enabled = () => !S || S.on('ratings');
  const { el, iconButton, toast } = K;

  const svg = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="' + d + '"/></svg>';
  const STAR = svg('M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z');
  const scaleText = (max) => (max === 5 ? 'מ-1 עד 5 כוכבים' : 'ציון מ-1 עד 10');

  // ------------------------------------------------------ the rating view ---

  function badge(text) {
    const b = el('span', 'stx-poll-badge');
    b.innerHTML = STAR;
    b.appendChild(el('span', '', text));
    return b;
  }

  /**
   * The rating as people with Stips++ see it. mode: 'live' | 'preview' | 'card'.
   * One column for each score: how many gave it (a bar), and the score itself.
   */
  function rateView(r, mode) {
    const live = mode === 'live';
    const v = el('div', 'stx-rate stx-rate-' + r.max + (live ? '' : ' stx-rate-still'));
    v.dir = 'rtl';
    v.setAttribute('role', 'group');
    v.setAttribute('aria-label', 'דירוג: ' + r.subject);

    const top = el('div', 'stx-rate-top');
    const words = el('div', 'stx-rate-words');
    const head = el('div', 'stx-poll-head');
    head.append(badge(mode === 'card' ? 'תוצאות הדירוג' : 'דירוג'), el('span', 'stx-poll-kind', scaleText(r.max)));
    const q = el('div', 'stx-rate-q', r.subject);
    q.dir = 'auto';
    words.append(head, q);
    const gauge = el('div', 'stx-rate-gauge');
    gauge.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28"/><circle class="stx-rate-arc" cx="32" cy="32" r="28" pathLength="100"/></svg>';
    gauge.append(el('b', 'stx-rate-avg'), el('span', 'stx-rate-of', 'מתוך ' + r.max));
    top.append(words, gauge);
    v.appendChild(top);

    const cols = el('div', 'stx-rate-cols');
    cols.setAttribute('role', live ? 'radiogroup' : 'presentation');
    if (live) cols.setAttribute('aria-label', 'בחירת ציון');
    for (let i = 1; i <= r.max; i++) {
      const c = el(live ? 'button' : 'div', 'stx-rate-col');
      if (live) {
        c.type = 'button';
        c.setAttribute('role', 'radio');
        c.setAttribute('aria-checked', 'false');
        c.tabIndex = i === 1 ? 0 : -1;
      }
      c.dataset.v = String(i);
      const bar = el('span', 'stx-rate-bar');
      bar.appendChild(el('i'));
      const n = el('span', 'stx-rate-n');
      if (r.max === 5) n.innerHTML = STAR;
      n.appendChild(el('span', '', String(i)));
      c.append(bar, n);
      cols.appendChild(c);
    }
    v.appendChild(cols);

    const foot = el('div', 'stx-rate-foot');
    foot.setAttribute('role', 'status');
    v.appendChild(foot);
    if (live) {
      const hint = el('div', 'stx-poll-hint');
      hint.setAttribute('role', 'status');
      v.appendChild(hint);
      wire(v, r, cols);
    }
    return v;
  }

  /** The results on a view. st: { complete, busy, failed, known, total } of the answers. */
  function show(v, r, res, st, mine) {
    const full = st.complete;
    const has = full && res.count > 0;
    v.classList.toggle('stx-rate-has', has);
    v.classList.toggle('stx-rate-wait', !full && !st.failed);
    v.querySelector('.stx-rate-avg').textContent = has ? F.avgText(res.avg) : '';
    v.querySelector('.stx-rate-gauge').setAttribute('aria-label', has ? 'ממוצע ' + F.avgText(res.avg) + ' מתוך ' + r.max : '');
    v.style.setProperty('--stx-avg', String(has ? (res.avg / r.max) * 100 : 0));
    const most = Math.max(1, ...res.buckets);
    v.querySelectorAll('.stx-rate-col').forEach((c, i) => {
      const n = has ? res.buckets[i] : 0;
      c.style.setProperty('--stx-h', String(n / most));
      c.classList.toggle('stx-rate-some', n > 0);
      c.classList.toggle('stx-rate-mine', !!mine && Math.min(r.max, Math.round(mine)) === i + 1);
      const label = i + 1 + '/' + r.max + (has ? ', ' + F.ratingsText(n).replace('עדיין אין', 'אין') : '');
      c.title = label;
      if (c.tagName === 'BUTTON') c.setAttribute('aria-label', label);
    });
    const foot = v.querySelector('.stx-rate-foot');
    const parts = [];
    let retry = false;
    if (full) {
      parts.push(F.ratingsText(res.count));
      if (mine) parts.push('נתת ' + F.avgText(mine) + '/' + r.max);
      else if (!v.classList.contains('stx-rate-still')) parts.push(res.count ? 'בוחרים ציון כדי לדרג' : 'אפשר להיות הראשונים');
    } else if (st.failed) {
      parts.push('נקראו ' + st.known + ' מתוך ' + st.total + ' תשובות, אז אין עדיין ממוצע');
      retry = true;
    } else {
      parts.push(st.known && st.total > st.known ? 'סופרים את כל התשובות: ' + st.known + ' מתוך ' + st.total : 'סופרים את התשובות');
    }
    const text = parts.join(' · ');
    if (foot.dataset.t === text) return;
    foot.dataset.t = text;
    foot.textContent = '';
    foot.appendChild(el('span', '', text));
    if (retry) {
      const b = el('button', 'stx-rate-retry', 'לנסות שוב');
      b.type = 'button';
      b.addEventListener('click', () => AN.collect(v.__stxAsk, { again: true }));
      foot.appendChild(b);
    }
  }

  /** The rating with made-up results: how it will look. */
  function demoView(r) {
    const demo = r.max === 5 ? [0, 1, 1, 4, 6] : [0, 0, 0, 1, 1, 2, 3, 6, 4, 2];
    const count = demo.reduce((a, b) => a + b, 0);
    const v = rateView(r, 'preview');
    show(v, r, { count, avg: demo.reduce((a, n, i) => a + n * (i + 1), 0) / count, buckets: demo }, { complete: true }, 0);
    v.querySelector('.stx-rate-foot').textContent = 'תוצאות לדוגמה';
    return v;
  }

  function wire(v, r, cols) {
    const all = Array.from(cols.children);
    const reach = (n) => all.forEach((c, i) => c.classList.toggle('stx-rate-under', i < n));
    const pick = (n) => {
      v.__stxPick = n;
      all.forEach((c, i) => {
        c.setAttribute('aria-checked', String(i + 1 === n));
        c.classList.toggle('stx-rate-in', r.max === 5 ? i < n : i + 1 === n);
        c.tabIndex = i + 1 === n ? 0 : -1;
      });
    };
    cols.addEventListener('pointerover', (e) => {
      const c = e.target.closest('.stx-rate-col');
      if (c && e.pointerType === 'mouse') reach(Number(c.dataset.v));
    });
    cols.addEventListener('pointerleave', () => reach(0));
    cols.addEventListener('keydown', (e) => {
      const at = all.indexOf(document.activeElement);
      const d = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1 }[e.key];
      const to = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : d && at >= 0 ? Math.min(all.length - 1, Math.max(0, at + d)) : -1;
      if (to < 0) return;
      e.preventDefault();
      all.forEach((c, i) => (c.tabIndex = i === to ? 0 : -1));
      all[to].focus();
    });
    cols.addEventListener('click', async (e) => {
      const c = e.target.closest('.stx-rate-col');
      if (!c) return;
      e.preventDefault();
      e.stopPropagation();
      reach(0);
      const n = Number(c.dataset.v);
      const before = v.__stxPick || 0;
      pick(n);
      if (!(await K.intoAnswer(v, F.answerFor(r, n), (text) => withoutScore(r, text)))) return pick(before);
      // not counted yet: only a sent answer counts
      K.showHint(v.querySelector('.stx-poll-hint'), 'הציון נכתב בשורה הראשונה של התשובה, ואפשר להוסיף הסבר מתחתיו. הוא ייספר אחרי שתשלחו');
    });
  }

  /** The answer box's text without a score already on its first line. */
  function withoutScore(r, text) {
    const ls = String(text || '').split('\n');
    let i = 0;
    while (i < ls.length && !ls[i].trim()) i++;
    return i < ls.length && F.score(r, ls[i]) ? ls.slice(i + 1).join('\n') : text;
  }

  // --------------------------------------------------- in the question ---

  function resultsOf(r, ask) {
    const answers = AN.list(ask);
    const me = AN.myId();
    const own = me ? answers.filter((a) => !a.anon && Number(a.userid) === me).sort((a, b) => Number(a.id) - Number(b.id)).map((a) => F.score(r, a.text)).find(Boolean) : 0;
    return { res: F.tally(r, answers), mine: own || 0 };
  }
  function refresh(v) {
    const ask = v.__stxAsk;
    const x = resultsOf(v.__stxRate, ask);
    const st = AN.state(ask);
    show(v, v.__stxRate, x.res, st, x.mine);
    if (!st.complete && !st.busy && !st.failed) AN.collect(ask);
  }
  const liveViews = () => Array.from(document.querySelectorAll('.stx-rate:not(.stx-rate-still)')).filter((v) => v.__stxRate);
  AN.onChange((ask) => liveViews().forEach((v) => (!ask || v.__stxAsk === ask) && refresh(v)));

  function decorate(sec) {
    const t = K.textOf(sec);
    if (t.str.indexOf('דירוג') < 0) return;
    const r = F.parse(t.str);
    if (!r) return;
    const src = K.hideLines(sec, t, r, 'stx-rate-src');
    const v = rateView(r, 'live');
    v.__stxRate = r;
    v.__stxAsk = K.askId();
    src.before(v);
    // answers read a while ago are read again
    AN.collect(v.__stxAsk);
    refresh(v);
  }
  function undecorate(sec) {
    sec.querySelectorAll(':scope > .stx-rate').forEach((v) => v.remove());
    sec.querySelectorAll(':scope > .stx-rate-src, :scope > .stx-rate-chip').forEach((s) => s.replaceWith(...Array.from(s.childNodes)));
    sec.normalize();
  }

  /** In an answer: the score on its first line stands out (the text stays as it is). */
  function markScore(sec, r) {
    const t = K.textOf(sec);
    if (t.str.indexOf(F.RES_HEAD) >= 0) {
      const p = F.parseResults(t.str);
      if (p) {
        const v = rateView(p, 'card');
        show(v, p, p.res, { complete: true }, 0);
        v.classList.add('stx-rate-res');
        K.hideLines(sec, t, p, 'stx-rate-src').before(v);
        return;
      }
    }
    if (!r || !F.score(r, t.str)) return;
    const n = Array.from(sec.childNodes).find((x) => x.nodeType === 3 && x.nodeValue.trim());
    if (!n) return;
    const m = /^(\s*)([^\n]*\S)/.exec(n.nodeValue);
    if (!m || !F.score(r, m[2])) return;
    const at = m[1].length ? n.splitText(m[1].length) : n;
    if (at.nodeValue.length > m[2].length) at.splitText(m[2].length);
    const chip = el('span', 'stx-rate-chip');
    chip.dir = 'ltr';
    at.before(chip);
    chip.appendChild(at);
  }

  // ------------------------------------------------ publishing results ---

  function syncPublish() {
    document.querySelectorAll('app-item-screen .page-item-card').forEach((card) => {
      if (card.closest('app-item-list')) return;
      const btn = card.querySelector('.bottom > .stx-rate-pub');
      const v = card.querySelector('.text-content > section > .stx-rate:not(.stx-rate-still)');
      const pin = card.querySelector('.bottom > .pin-area');
      if (!enabled() || !v || !pin || !K.isMine(card)) return void (btn && btn.remove());
      if (btn) return;
      const b = iconButton('stx-poll-pub stx-rate-pub', K.I.publish, 'פרסום תוצאות הדירוג בתשובה');
      b.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        b.disabled = true;
        try {
          const st = AN.state(v.__stxAsk);
          await AN.collect(v.__stxAsk, { again: st.failed });
          const { res } = resultsOf(v.__stxRate, v.__stxAsk);
          if (!AN.state(v.__stxAsk).complete) toast('עוד לא כל התשובות נקראו, אז אין תוצאה מלאה לפרסם. כדאי לנסות שוב בעוד רגע');
          else if (!res.count) toast('עדיין אין דירוגים, אז אין תוצאות לפרסם');
          else if (await K.intoAnswer(card, F.resultsText(v.__stxRate, res), (old) => (old.trim() && !F.parseResults(old) ? '\n\n' + old : ''))) toast('התוצאות נכתבו בתיבת התשובה. בודקים ושולחים');
        } finally {
          b.disabled = false;
        }
      });
      (card.querySelector('.bottom > .stx-ex-btn') || pin).before(b);
    });
  }

  // -------------------------------------------------- the question form ---

  async function write(host, rating) {
    const r = F.clean(rating);
    if (r.error) return r.error;
    const problem = await K.writeDetails(host, (text) => F.put(text, r.rating), 'דירוג', r.rating.subject);
    if (!problem) syncForms();
    return problem;
  }
  function removeRating(host) {
    const box = K.detailsBox(host);
    if (!box || !F.parse(box.value)) return;
    K.setBox(box, F.without(box.value).replace(/^\s+/, ''));
    syncForms();
  }

  function formCard(host, box, r) {
    const line = K.lineOf(box);
    let card = host.querySelector('.stx-rate-att');
    const sig = r.max + r.subject;
    if (card && card.dataset.sig === sig && card.nextElementSibling === line) return;
    if (!card) {
      card = el('div', 'stx-rate-att');
      card.addEventListener('click', (e) => {
        if (e.target.closest('.stx-poll-att-del')) {
          e.preventDefault();
          removeRating(host);
          toast('הדירוג הוסר');
          return;
        }
        openEditor(host, F.parse((K.detailsBox(host) || {}).value || ''));
      });
    }
    card.dataset.sig = sig;
    card.textContent = '';
    const head = el('div', 'stx-poll-att-head');
    const edit = iconButton('stx-poll-att-edit', K.I.edit, 'עריכת הדירוג');
    edit.appendChild(el('span', '', 'עריכה'));
    head.append(badge('דירוג'), el('span', 'stx-poll-kind', scaleText(r.max)), edit, iconButton('stx-poll-att-del', K.I.del, 'הסרת הדירוג'));
    const q = el('div', 'stx-poll-att-q', r.subject);
    q.dir = 'auto';
    card.append(head, q);
    if (card.nextElementSibling !== line) line.before(card);
  }
  function syncForms() {
    for (const host of K.askHosts()) {
      const box = K.detailsBox(host);
      const r = enabled() && box ? F.parse(box.value) : null;
      if (r) formCard(host, box, r);
      else host.querySelectorAll('.stx-rate-att').forEach((c) => c.remove());
    }
  }

  K.menus.push((panel) => {
    if (!enabled()) return;
    K.menuItem(panel, {
      cls: 'stx-rate-mi',
      icon: 'star',
      add: 'הוספת דירוג',
      edit: 'עריכת דירוג',
      has: (text) => !!F.parse(text),
      open: (host, text) => {
        const clash = K.otherKind(text, 'דירוג');
        if (clash) toast(clash);
        else openEditor(host, F.parse(text));
      },
    });
  });

  // ------------------------------------------------------------ the editor ---

  let editor = null;
  function openEditor(host, existing) {
    if (editor) editor.close();
    const title = K.titleBox(host);
    let max = existing ? existing.max : 10;
    let tab = 'plus';

    const back = el('div', 'stx-poll-back');
    const dlg = el('div', 'stx-poll-dialog stx-rate-dialog');
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-modal', 'true');
    dlg.setAttribute('aria-labelledby', 'stx-rate-dlg-title');
    dlg.dir = 'rtl';
    back.appendChild(dlg);
    const head = el('div', 'stx-poll-dhead');
    const h = el('h2', 'stx-poll-dtitle', existing ? 'עריכת דירוג' : 'הוספת דירוג');
    h.id = 'stx-rate-dlg-title';
    head.appendChild(h);

    const body = el('div', 'stx-poll-dbody');
    const field = el('label', 'stx-poll-field');
    field.appendChild(el('span', 'stx-poll-label', 'מה מדרגים?'));
    const q = el('input', 'stx-poll-input stx-poll-qin');
    q.type = 'text';
    q.maxLength = F.MAX_SUBJECT;
    q.placeholder = 'למשל: הציור החדש שלי';
    q.dir = 'auto';
    q.value = existing ? existing.subject : (title && title.value.trim()) || '';
    field.appendChild(q);
    body.appendChild(field);

    const group = (label, right) => {
      const s = el('div', 'stx-poll-sec');
      s.appendChild(el('span', 'stx-poll-label', label));
      if (right) s.appendChild(right);
      body.appendChild(s);
    };
    group('סולם');
    const seg = el('div', 'stx-poll-seg');
    seg.setAttribute('role', 'radiogroup');
    seg.setAttribute('aria-label', 'סולם');
    const kinds = [
      [10, 'ציון', 'מ-1 עד 10'],
      [5, 'כוכבים', 'מ-1 עד 5'],
    ].map(([m, label, sub]) => {
      const b = el('button', 'stx-poll-segb');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.dataset.max = String(m);
      b.append(el('span', 'stx-poll-segl', label), el('span', 'stx-poll-segs', sub));
      seg.appendChild(b);
      return b;
    });
    body.appendChild(seg);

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
    group('תצוגה מקדימה', pTabs);
    const prev = el('div', 'stx-poll-prev');
    prev.setAttribute('role', 'tabpanel');
    body.appendChild(prev);

    const err = el('div', 'stx-poll-err');
    err.setAttribute('role', 'alert');
    const foot = el('div', 'stx-poll-dfoot');
    const button = (cls, text) => {
      const b = el('button', 'stx-poll-btn' + cls, text);
      b.type = 'button';
      return b;
    };
    const del = button(' stx-poll-del', 'הסרת הדירוג');
    del.hidden = !existing;
    const cancel = button('', 'ביטול');
    const save = button(' stx-poll-save', 'אישור');
    foot.append(del, el('span', 'stx-poll-grow'), cancel, save);
    dlg.append(head, body, err, foot);

    function update() {
      kinds.forEach((b) => {
        const on = Number(b.dataset.max) === max;
        b.setAttribute('aria-checked', String(on));
        b.tabIndex = on ? 0 : -1;
      });
      tabs.forEach((b) => {
        const on = b.dataset.tab === tab;
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
      });
      const r = { subject: F.tidyLine(q.value, F.MAX_SUBJECT) || 'מה מדרגים?', max };
      prev.textContent = '';
      if (tab === 'plain') prev.appendChild(el('div', 'stx-poll-plain', F.build(r)));
      else {
        const v = demoView(r);
        prev.appendChild(v);
      }
      if (q.value.trim()) err.textContent = '';
    }

    q.addEventListener('input', update);
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('.stx-poll-segb');
      if (b) (max = Number(b.dataset.max)), update();
    });
    pTabs.addEventListener('click', (e) => {
      const b = e.target.closest('.stx-poll-ptab');
      if (b) (tab = b.dataset.tab), update();
    });
    const flip = (box, fn) =>
      box.addEventListener('keydown', (e) => {
        if (!/^Arrow/.test(e.key)) return;
        e.preventDefault();
        fn();
        update();
        box.querySelector('[tabindex="0"]').focus();
      });
    flip(seg, () => (max = max === 10 ? 5 : 10));
    flip(pTabs, () => (tab = tab === 'plus' ? 'plain' : 'plus'));

    async function doSave() {
      const c = F.clean({ subject: q.value, max });
      if (c.error) {
        err.textContent = c.error;
        q.focus();
        return;
      }
      save.disabled = true;
      const problem = await write(host, c.rating);
      save.disabled = false;
      if (problem) return void (err.textContent = problem);
      close();
      toast(existing ? 'הדירוג עודכן' : 'הדירוג נוסף לשאלה');
    }
    save.addEventListener('click', doSave);
    cancel.addEventListener('click', () => close());
    del.addEventListener('click', () => {
      removeRating(host);
      close();
      toast('הדירוג הוסר');
    });
    back.addEventListener('mousedown', (e) => (back.__down = e.target === back));
    back.addEventListener('click', (e) => e.target === back && back.__down && close());
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close();
      } else if (e.key === 'Enter' && (e.target === q || e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        doSave();
      } else if (e.key === 'Tab') {
        const f = Array.from(dlg.querySelectorAll('button:not([disabled]):not([hidden]), input')).filter((n) => n.offsetParent !== null && n.tabIndex !== -1);
        const to = e.shiftKey && document.activeElement === f[0] ? f[f.length - 1] : !e.shiftKey && document.activeElement === f[f.length - 1] ? f[0] : null;
        if (to) (e.preventDefault(), to.focus());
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
      const box = K.detailsBox(host);
      if (box && box.isConnected) box.focus({ preventScroll: true });
      else if (returnTo && returnTo.isConnected && returnTo.focus) returnTo.focus({ preventScroll: true });
    }
    editor = { close };
    document.body.appendChild(back);
    document.documentElement.classList.add('stx-poll-lock');
    update();
    requestAnimationFrame(() => back.classList.add('stx-show'));
    q.focus({ preventScroll: true });
  }

  // ----------------------------------------------------------------- loop ---

  K.scans.push(() => {
    const on = enabled();
    let rating = null;
    for (const sec of K.questionSections()) {
      const v = sec.querySelector(':scope > .stx-rate');
      if (v && on) {
        rating = v.__stxRate || rating;
        continue;
      }
      // turned off, or the site wrote the text again
      if (v || sec.querySelector(':scope > .stx-rate-src')) undecorate(sec);
      if (!on) continue;
      decorate(sec);
      const made = sec.querySelector(':scope > .stx-rate');
      if (made) rating = made.__stxRate;
    }
    for (const sec of K.answerSections()) {
      const done = sec.querySelector(':scope > .stx-rate-chip, :scope > .stx-rate');
      if (!on) {
        if (done || sec.querySelector(':scope > .stx-rate-src')) undecorate(sec);
      } else if (!done) {
        if (sec.querySelector(':scope > .stx-rate-src')) undecorate(sec);
        markScore(sec, rating);
      } else if (done.classList.contains('stx-rate-chip') && (!rating || !F.score(rating, done.textContent))) undecorate(sec);
    }
    // the number of answers on the page may have changed
    liveViews().forEach(refresh);
    syncPublish();
    syncForms();
    if (!on && editor) editor.close();
  });
  if (S && S.watch) S.watch('ratings', K.schedule);
  K.schedule();

  globalThis.StipsRating = { open: (host) => openEditor(host || K.askHosts()[0], null), view: rateView, demo: demoView };
})();
