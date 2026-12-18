/*
 * Stips++ — exact times, and how many questions you can still ask today.
 *
 * Times: next to Stips's "9 דקות" each question and answer gets its exact
 * time ("21:05", "אתמול 21:05", "12.12"), and the question's own card a
 * longer one ("יום רביעי · 21:05"). The full date is in the tooltip. The times
 * are the ones Stips's server sends (page-hook.js keeps them); a time that
 * isn't known is simply not shown.
 *
 * Daily limit: Stips lets each user ask 10 questions a day, and only says so
 * once the 10th is asked. The question form shows how many are left, under
 * your name next to the send button, orange and then red near the end.
 */
(function () {
  'use strict';

  const T = globalThis.StipsTimeFormat;
  if (!T || window.top !== window || globalThis.__stipsPlusTimes) return;
  globalThis.__stipsPlusTimes = true;

  const NET = globalThis.StipsNet || { fetch: (u, o) => fetch(u, o) };
  const TIMES_KEY = 'stipsPlusTimes';
  const VOTES_KEY = 'stipsPlusVoteData';

  function readSession(key) {
    try {
      const v = JSON.parse(sessionStorage.getItem(key) || 'null');
      return v && typeof v === 'object' ? v : {};
    } catch (e) {
      return {};
    }
  }

  const askIdOfPage = () => (location.pathname.match(/^\/ask\/(\d+)/) || [])[1] || '';
  const askIdOfLink = (a) => (String((a && a.getAttribute('href')) || '').match(/^(?:https:\/\/(?:www\.)?stips\.co\.il)?\/ask\/(\d+)/) || [])[1] || '';

  /** Stips's answers of a question, in Stips's order (kept with their votes). */
  function answersOf(ask) {
    const q = ask && readSession(VOTES_KEY)[ask];
    if (!q || !q.pages) return [];
    return Object.keys(q.pages)
      .sort((a, b) => Number(a) - Number(b))
      .reduce((all, p) => all.concat(Array.isArray(q.pages[p]) ? q.pages[p] : []), []);
  }

  const CLOCK =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm.5-13H11v6l5.2 3.2.8-1.3-4.5-2.7z"/></svg>';

  // a time's words change at most once a minute: worked out once per minute
  // (the date maths is the slow part of looking over a long page)
  const labels = new Map();
  let labelsMinute = 0;
  function labelOf(time) {
    const minute = Math.floor(Date.now() / 60e3);
    if (minute !== labelsMinute) {
      labels.clear();
      labelsMinute = minute;
    }
    if (!labels.has(time)) labels.set(time, T.label(time));
    return labels.get(time);
  }

  /** Our time next to Stips's (made once, then only its text changes). */
  function show(timeEl, time, long) {
    if (!timeEl) return;
    if (time) {
      const e = ticking.get(timeEl);
      if (!e || e.time !== time) {
        const fresh = { time, wrote: '' };
        ticking.set(timeEl, fresh);
        // moved on with the others (tickAll), not while the page is still loading
        if (document.readyState === 'complete' && performance.now() > 8000) tick(timeEl, fresh);
      }
    }
    let n = timeEl.querySelector(':scope > .stx-time');
    // exact times off (the default): only Stips's "9 דקות" is kept ticking, above
    if (globalThis.StipsSettings && !globalThis.StipsSettings.on('times')) {
      if (n) n.remove();
      return;
    }
    const l = time ? labelOf(time) : null;
    if (!l) {
      if (n) n.remove();
      return;
    }
    if (!n) {
      n = document.createElement('span');
      n.className = 'stx-time';
      n.innerHTML = CLOCK + '<span></span>';
      timeEl.appendChild(n);
    }
    // the dot that joins it to Stips's time is the only one ("3 ימים · יום רביעי, 21:05")
    const text = long ? l.long.replace(' · ', ', ') : l.short;
    const span = n.lastElementChild;
    if (span.textContent !== text) span.textContent = text;
    if (n.title !== l.full) {
      n.title = l.full;
      n.setAttribute('aria-label', l.full);
    }
    n.classList.toggle('stx-time-long', !!long);
  }

  // ------------------------------------------- Stips's "9 דקות", kept fresh ---
  // Stips writes "9 דקות" once, when the page is drawn, and never again. Here
  // they move on by themselves, worded as Stips words them: from the exact
  // time when it's known, else from when we first saw "9 דקות" (pen-friend
  // posts…). Only forward, and only while they say seconds/minutes/hours.

  const ticking = new Map(); // Stips's .time element -> { time } | { base }, plus what we wrote

  /** Stips's own words in its .time element (not ours). */
  function stipsText(timeEl) {
    for (const n of timeEl.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) return n;
    return null;
  }

  /** Follow a time we have no exact time for, from what it says now. */
  function follow(timeEl) {
    const node = stipsText(timeEl);
    const shown = node ? T.agoSeconds(node.nodeValue) : NaN;
    if (!(shown >= 0)) return;
    // "9 דקות" is 9:00–9:59 ago: count from the middle
    const unit = shown < 60 ? 0 : shown < 3600 ? 30 : 1800;
    ticking.set(timeEl, { base: Date.now() - (shown + unit) * 1e3, wrote: '' });
  }

  function tick(timeEl, e, now) {
    const node = stipsText(timeEl);
    if (!node) return;
    const cur = node.nodeValue.trim();
    if (e.wrote && cur !== e.wrote && e.base) return follow(timeEl); // Stips drew something else here
    const shown = T.agoSeconds(cur);
    if (!(shown >= 0)) return; // a date, or something else: Stips's own
    const t = now || Date.now();
    const secs = e.time ? T.age(e.time, t) : (t - e.base) / 1e3;
    if (!(secs >= shown)) return; // never back
    const text = T.agoText(secs);
    if (text && cur !== text) {
      node.nodeValue = node.nodeValue.replace(/\S.*\S|\S/, text);
      e.wrote = text;
    }
  }

  function tickAll() {
    if (document.hidden) return;
    for (const el of document.querySelectorAll('app-item app-item-profile .name-area .time')) if (!ticking.has(el)) follow(el);
    const now = Date.now();
    for (const [el, e] of ticking) {
      if (!el.isConnected) ticking.delete(el);
      else tick(el, e, now);
    }
    observer.takeRecords(); // our own change: nothing to redraw
  }

  const timeIn = (box) => box && box.querySelector('app-item-profile .name-area .time');
  const nameIn = (item) => {
    const n = item.querySelector('app-item-profile .name') || item.querySelector('app-item-profile .name-area');
    return n ? n.textContent.trim() : '';
  };
  const textIn = (item) => {
    const s = item.querySelector('.item-card .content > section') || item.querySelector('.item-card .content');
    return s ? s.textContent : '';
  };

  function drawTimes() {
    const times = readSession(TIMES_KEY);
    const ask = askIdOfPage();
    // the question's own card
    document.querySelectorAll('app-item-screen .page-item-card').forEach((card) => {
      if (card.closest('app-item-list')) return;
      const t = card.querySelector(':scope .bottom app-item-profile .name-area .time');
      // a phone has no room for "יום שני · 21:05" next to the name: the short one
      show(t, ask && times['q' + ask], !(window.matchMedia && matchMedia('(max-width: 480px)').matches));
    });
    // its answers
    const answers = ask ? answersOf(ask) : [];
    document.querySelectorAll('app-item-screen app-item-list').forEach((ul) => {
      const items = Array.from(ul.children).filter((c) => c.tagName === 'APP-ITEM');
      items.forEach((item, i) => {
        if (item.querySelector('a[href*="/ask/"]')) return; // a list of questions, below the answers
        const e = answers.length ? T.matchAnswer(answers, i, { name: nameIn(item), text: textIn(item) }) : null;
        show(timeIn(item), e && e.time, false);
      });
    });
    // lists of questions (the home feed, new, hot, a topic, a profile, "more questions")
    document.querySelectorAll('app-item').forEach((item) => {
      if (item.closest('app-item-screen app-item-list') && !item.querySelector('a.content[href*="/ask/"]')) return; // an answer
      const link = item.querySelector('a.content[href*="/ask/"]') || item.querySelector('a[href*="/ask/"]');
      const id = askIdOfLink(link);
      if (id) show(timeIn(item), times['q' + id], false);
    });
  }

  // ---------------------------------------------------------- daily limit ---

  let limit = null; // { count, maxPerDay, allowed, at }
  let loading = null;

  function loadLimit(force) {
    if (loading) return loading;
    if (!force && limit && Date.now() - limit.at < 60e3) return Promise.resolve(limit);
    const params = JSON.stringify({ namespace: 'ask', unit: 'DailyAskCount' });
    loading = NET.fetch('/api?name=smartdata.get&api_params=' + encodeURIComponent(params), { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const r = j && j.status === 'ok' && j.data && j.data.results;
        const max = Number(r && r.maxPerDay);
        const count = Number(r && r.count);
        if (!(max > 0) || !(count >= 0)) return limit;
        limit = { count, maxPerDay: max, allowed: r.allowed !== false, at: Date.now() };
        return limit;
      })
      .catch(() => limit)
      .finally(() => {
        loading = null;
      });
    return loading;
  }

  // Stips's form for a new question (app-add-item-form): a card with the
  // fields (div.content > form), and beside them (not inside the <form>) the
  // row with your picture and name (div.bottom > .add-item-profile) and the
  // send button. The name row isn't there when the form hides it.
  function isAskForm(host) {
    return !!(
      host.closest('app-add-ask-form, app-add-ask') ||
      host.querySelector('form.ask, [formcontrolname="q"], [formcontrolname="qLink"], textarea[name="textContent"]')
    );
  }
  /** Each question form on the page, with the place its counter goes. */
  function askForms() {
    const out = [];
    document.querySelectorAll('app-add-item-form').forEach((host) => {
      if (!isAskForm(host) || !host.querySelector('form')) return;
      const card = host.querySelector('.add-response-area > .item-card:not(.submit-success-msg)') || host;
      const profile = card.querySelector('.bottom > .add-item-profile');
      out.push({ host, card, profile });
    });
    // Stips's own new-question screen (app-add-ask-form): green bar on top, then
    // the row with your picture and name (.form-user-profile), then the boxes
    document.querySelectorAll('app-add-ask-form').forEach((host) => {
      const row = host.querySelector('.form-user-profile');
      if (row) out.push({ host, card: host, profile: row });
    });
    return out;
  }

  function drawLimit(f) {
    // under your name; with no name row, a line of its own under the box
    let n = f.card.querySelector('.stx-limit');
    if (!limit) {
      if (n) n.remove();
      return;
    }
    const left = Math.max(0, limit.maxPerDay - limit.count);
    if (!n) {
      n = document.createElement('div');
      n.className = 'stx-limit';
      n.setAttribute('role', 'status');
      n.innerHTML = '<span class="stx-limit-ring" aria-hidden="true"></span><span class="stx-limit-text"></span>';
    }
    if (f.profile) {
      if (n.parentNode !== f.profile || n.nextSibling) f.profile.appendChild(n);
      n.removeAttribute('data-own');
    } else {
      const content = f.card.querySelector(':scope > .content') || f.card;
      if (n.parentNode !== content || n.nextSibling) content.appendChild(n);
      n.setAttribute('data-own', '');
    }
    n.toggleAttribute('data-avatar', !!(f.profile && f.profile.querySelector('.user-avatar')));
    const text = left === 0 ? 'אין עוד שאלות היום' : left === 1 ? 'נשארה שאלה אחת היום' : 'נשארו ' + left + ' שאלות היום';
    const tip =
      left === 0
        ? 'שאלת ' + limit.count + ' שאלות היום, המקסימום בסטיפס. מחר אפשר לשאול שוב.'
        : 'שאלת ' + limit.count + ' מתוך ' + limit.maxPerDay + ' שאלות שאפשר לשאול ביום.';
    const t = n.querySelector('.stx-limit-text');
    if (t.textContent !== text) t.textContent = text;
    n.title = tip;
    n.setAttribute('aria-label', tip);
    n.setAttribute('data-level', left === 0 ? 'none' : left <= 2 ? 'low' : 'ok');
    n.style.setProperty('--used', String(Math.min(1, limit.count / limit.maxPerDay)));
  }

  const drawAll = () => askForms().forEach(drawLimit);
  function scanLimit() {
    if (globalThis.StipsSettings && !globalThis.StipsSettings.on('limit')) {
      document.querySelectorAll('.stx-limit').forEach((n) => n.remove());
      return;
    }
    const forms = askForms();
    if (!forms.length) return;
    forms.forEach(drawLimit);
    // asked again each time a question form appears (it may have been a while), and after a minute
    const fresh = forms.some((f) => !f.host.__stxLimit);
    forms.forEach((f) => (f.host.__stxLimit = true));
    if (fresh || !limit || Date.now() - limit.at > 60e3) loadLimit(fresh).then(drawAll);
  }

  // a question was just sent (Stips's send button sits outside the <form>): the count goes up
  document.addEventListener(
    'click',
    (e) => {
      if (e.target.closest && e.target.closest('app-add-ask-form .action-buttons button')) {
        setTimeout(() => loadLimit(true).then(drawAll), 2500);
        setTimeout(() => loadLimit(true).then(drawAll), 8000);
        return;
      }
      const btn = e.target.closest && e.target.closest('app-add-item-form button[type="submit"]');
      const host = btn && btn.closest('app-add-item-form');
      if (!host || !isAskForm(host)) return;
      setTimeout(() => loadLimit(true).then(drawAll), 2500);
      setTimeout(() => loadLimit(true).then(drawAll), 8000);
    },
    true
  );

  // ----------------------------------------------------------------- run ---

  function scan() {
    timer = 0;
    try {
      drawTimes();
      scanLimit();
    } finally {
      observer.takeRecords();
    }
  }

  let timer = 0;
  function schedule() {
    if (!timer) timer = (globalThis.StipsIdle ? globalThis.StipsIdle.later(scan, 120) : setTimeout(scan, 120)); // after a scroll stops (idle.js)
  }
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      const t = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      if (t && t.closest('.stx-time, .stx-limit')) continue;
      return schedule();
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  window.addEventListener('stx:times', schedule);
  if (globalThis.StipsSettings && globalThis.StipsSettings.watch) globalThis.StipsSettings.watch('times', schedule);
  window.addEventListener('stx:votes', schedule);
  window.addEventListener('popstate', schedule);
  setInterval(schedule, 60e3); // "today" becomes "yesterday"
  setInterval(tickAll, 10e3); // "12 שניות" -> "22 שניות" -> "דקה"…
  schedule();

  globalThis.StipsTimes = { scan, limit: () => limit };
})();
