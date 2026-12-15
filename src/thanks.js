/*
 * Stips++ — "delete all" for your own wall of thanks (קיר התודות).
 *
 * Stips lets you delete a thank-you note one at a time (the little arrow,
 * then "מחיקה"). On your own profile this adds a bar at the top of the wall
 * with one button that deletes all of them.
 *
 * It uses the same two calls the site uses: "objectlist" to list the notes
 * (30 a page) and "omniobj" with rest_action=DELETE to delete one. A note is
 * only deleted if Stips itself says you may delete it (meta.permissions), and
 * only after you confirm.
 *
 * Pace: Stips sits behind Cloudflare, which blocks the whole connection for a
 * while (error 1015) when too many requests come too fast. Bursts of 5
 * parallel deletes did trip it, so requests now go out at a steady pace with
 * a short breather every few dozen, and the pace slows down by itself when
 * Stips answers slowly. If Stips asks to slow down (429), everything stops
 * (see net.js).
 */
(function () {
  'use strict';

  if (globalThis.__stxThanks) return;
  globalThis.__stxThanks = true;

  const NET = globalThis.StipsNet || { fetch: (u, o) => fetch(u, o), pausedFor: () => 0 };
  const F = globalThis.StipsMentionFormat;

  const WORKERS = 2; // deletes in flight at once
  const GAP_MS = 650; // at least this long between two requests (about 90 a minute)
  const BREATHER_EVERY = 40; // after this many requests...
  const BREATHER_MS = 6000; // ...wait a little
  const MAX_PAGES = 300; // 30 notes a page: up to 9,000 notes
  const MAX_FAIL_STREAK = 6;

  // -------------------------------------------------------------- pacing ---

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let gap = GAP_MS;
  let nextAt = 0;
  let sent = 0;
  /** Wait for our turn to send the next request. */
  async function turn(signal) {
    const now = Date.now();
    let at = Math.max(now, nextAt);
    if (sent > 0 && sent % BREATHER_EVERY === 0) at += BREATHER_MS;
    nextAt = at + gap;
    sent++;
    if (at > now) await sleep(at - now);
    return !(signal && signal.stop);
  }
  /** A slow answer means Stips is busy: slow down (and never speed up again in this run). */
  function tookMs(ms) {
    if (ms > 1500) gap = Math.min(gap * 1.5, 4000);
  }
  /** Rough time for n more requests at the current pace. */
  const etaMs = (count) => count * gap + Math.floor(count / BREATHER_EVERY) * BREATHER_MS;
  function resetPace() {
    gap = GAP_MS;
    sent = 0;
  }

  // ---------------------------------------------------------------- api ---

  async function getJson(url) {
    const t0 = Date.now();
    const res = await NET.fetch(url, { credentials: 'include' });
    tookMs(Date.now() - t0);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  // The signed-in user: a good answer is kept 5 minutes, a failed one 10 seconds.
  let meP = null;
  let meAt = 0;
  let meOk = false;
  function me() {
    if (meP && Date.now() - meAt < (meOk ? 5 * 60e3 : 10e3)) return meP;
    meAt = Date.now();
    meOk = false;
    meP = getJson('/api?name=user.get_app_user')
      .then((j) => {
        const m = F && F.appUserOf ? F.appUserOf(j) : null;
        meOk = !!m;
        return m;
      })
      .catch(() => null);
    return meP;
  }

  const listUrl = (userid, page) =>
    '/api?name=objectlist&api_params=' + encodeURIComponent(JSON.stringify({ page, objType: 'thanksmsg', userid }));

  const deleteUrl = (id) =>
    '/api?name=omniobj&rest_action=DELETE&omniobj=' + encodeURIComponent(JSON.stringify({ data: { id }, objType: 'thanksmsg' }));

  /** Is this list entry a live note on this wall that I'm allowed to delete? */
  function deletable(x, userid) {
    if (!x || x.objType !== 'thanksmsg' || !x.data || x.data.eof || !x.data.id) return false;
    if (Number(x.data.touserid) !== userid) return false;
    const m = x.meta || {};
    if (m.active === false) return false;
    const p = m.permissions || {};
    return !!(p.deleteWithoutMsg || p.delete);
  }

  /** Every note on the wall that can be deleted, page by page. */
  async function collect(userid, onCount, signal) {
    const out = [];
    const seen = new Set();
    for (let page = 1; page <= MAX_PAGES; page++) {
      if (!(await turn(signal))) break;
      const j = await getJson(listUrl(userid, page));
      const data = j && Array.isArray(j.data) ? j.data : [];
      let fresh = 0;
      for (const x of data) {
        if (!x || !x.data || x.data.eof) continue;
        const id = Number(x.data.id);
        if (!id || seen.has(id)) continue;
        seen.add(id);
        fresh++;
        if (deletable(x, userid)) out.push({ id, from: Number(x.data.fromuserid) || 0, msg: String(x.data.msg || '') });
      }
      onCount(out.length);
      if (!fresh || data.some((x) => x && x.data && x.data.eof)) break;
    }
    return out;
  }

  async function deleteOne(id) {
    const j = await getJson(deleteUrl(id));
    if (!j || j.status !== 'ok') throw new Error((j && j.error_code) || 'delete failed');
  }

  /** Delete all, WORKERS at a time. Stops on a rate limit or when asked. */
  async function deleteAll(items, onDone, signal) {
    let next = 0;
    const failed = [];
    let limited = false;
    let streak = 0; // failures in a row: if Stips keeps refusing, stop asking
    let broken = false;
    async function worker() {
      while (!signal.stop && !limited && !broken && next < items.length) {
        const it = items[next++];
        if (!(await turn(signal)) || limited || broken) break;
        try {
          await deleteOne(it.id);
          streak = 0;
          onDone(it);
        } catch (e) {
          if (NET.pausedFor && NET.pausedFor()) limited = true;
          else {
            failed.push(it);
            if (++streak >= MAX_FAIL_STREAK) broken = true;
          }
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(WORKERS, items.length) }, worker));
    return { failed, limited, broken };
  }

  // ---------------------------------------------------------------- dom ---

  const ICON_TRASH =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>';
  const ICON_HEART =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
  const ICON_CHECK =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>';

  const el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  const norm = (s) => String(s || '').replace(/\|/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  const n = (x) => x.toLocaleString('he-IL');
  const notes = (x) => (x === 1 ? 'תודה אחת' : n(x) + ' תודות');
  /** "פחות מדקה", "בערך 3 דקות" */
  function aboutTime(ms) {
    const min = Math.round(ms / 60e3);
    if (ms < 50e3) return 'פחות מדקה';
    if (min <= 1) return 'בערך דקה';
    if (min === 2) return 'בערך שתי דקות';
    return 'בערך ' + min + ' דקות';
  }

  function profileId() {
    const m = location.pathname.match(/^\/profile\/(\d+)/);
    return m ? Number(m[1]) : 0;
  }

  /** Fold away a deleted note if it is on the page. */
  function hideNote(wall, it) {
    const want = norm(it.msg);
    for (const w of wall.querySelectorAll('.item-wrapper:not(.stx-tw-gone)')) {
      const sec = w.querySelector('.item-card .content > section');
      if (!sec || norm(sec.textContent) !== want) continue;
      const a = w.querySelector('.bottom a[href^="/profile/"]');
      if (it.from && a && a.getAttribute('href').split('/')[2] !== String(it.from)) continue;
      fold(w);
      return;
    }
  }
  function fold(w) {
    if (w.classList.contains('stx-tw-gone')) return;
    w.style.maxHeight = w.offsetHeight + 'px';
    void w.offsetHeight;
    w.classList.add('stx-tw-gone');
    setTimeout(() => (w.style.display = 'none'), 320);
  }

  // ------------------------------------------------------------ confirm ---

  function confirmDialog(count) {
    return new Promise((resolve) => {
      const back = el('div', 'stx-tw-back');
      const box = el('div', 'stx-tw-dialog');
      box.setAttribute('role', 'alertdialog');
      box.setAttribute('aria-modal', 'true');
      box.innerHTML =
        '<div class="stx-tw-dhead"><span class="stx-tw-dicon">' + ICON_TRASH + '</span><div class="stx-tw-dtitle">למחוק את כל התודות מהקיר?</div></div>' +
        '<div class="stx-tw-dbody"></div>' +
        '<ul class="stx-tw-dlist">' +
        '<li>זה בדיוק כמו לבחור "מחיקה" בתפריט של כל תודה, רק בבת אחת.</li>' +
        '<li><b>אי אפשר להחזיר אותן אחר כך.</b></li>' +
        '<li>רק הקיר שלך מושפע. שום דבר אחר בחשבון לא משתנה.</li>' +
        '<li>אפשר לעצור באמצע בכפתור "עצירה", ולהמשיך אחר כך מאותו מקום.</li>' +
        '</ul>' +
        '<div class="stx-tw-dtime"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/></svg><div><b></b>' +
        '<span>למה זה לא מיידי? סטיפס מגביל כמה פעולות אפשר לעשות בזמן קצר, ומי שמוחק מהר מדי נחסם לכמה דקות (שגיאה 1015). לכן התוסף מוחק בקצב בטוח, בערך תודה כל שנייה.</span></div></div>' +
        '<div class="stx-tw-dactions"><button type="button" class="stx-tw-dno">ביטול</button><button type="button" class="stx-tw-dyes"></button></div>';
      box.querySelector('.stx-tw-dbody').textContent =
        count === 1
          ? 'נמצאה בקיר שלך תודה אחת, והיא תימחק.'
          : 'נמצאו בקיר שלך ' + n(count) + ' תודות, וכולן יימחקו.';
      box.querySelector('.stx-tw-dtime b').textContent = 'זמן משוער: ' + aboutTime(etaMs(count));
      box.querySelector('.stx-tw-dyes').innerHTML = ICON_TRASH + '<span>מחיקת ' + notes(count) + '</span>';
      back.appendChild(box);
      document.body.appendChild(back);
      requestAnimationFrame(() => back.classList.add('stx-show'));
      const done = (v) => {
        document.removeEventListener('keydown', onKey, true);
        back.classList.remove('stx-show');
        setTimeout(() => back.remove(), 160);
        resolve(v);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          done(false);
        }
      };
      document.addEventListener('keydown', onKey, true);
      back.addEventListener('click', (e) => {
        if (e.target === back) done(false);
      });
      box.querySelector('.stx-tw-dno').addEventListener('click', () => done(false));
      box.querySelector('.stx-tw-dyes').addEventListener('click', () => done(true));
      box.querySelector('.stx-tw-dno').focus();
    });
  }

  // ---------------------------------------------------------------- bar ---

  function makeBar(wall, userid) {
    const bar = el('div', 'stx-tw-bar');
    bar.dataset.user = String(userid);
    bar.innerHTML =
      '<div class="stx-tw-info">' + ICON_HEART + '<div class="stx-tw-lines"><span class="stx-tw-text"></span>' +
      '<span class="stx-tw-sub">לאט בכוונה: סטיפס חוסם זמנית מי שמוחק מהר מדי</span></div></div>' +
      '<button type="button" class="stx-tw-btn"></button>' +
      '<div class="stx-tw-progress" hidden><i></i></div>';
    const text = bar.querySelector('.stx-tw-text');
    const btn = bar.querySelector('.stx-tw-btn');
    const prog = bar.querySelector('.stx-tw-progress');
    let run = null; // { stop } while counting / deleting
    let resetTimer = 0;

    function set(state, msg, button) {
      bar.dataset.state = state;
      const icon = bar.querySelector('.stx-tw-info svg');
      const want = state === 'done' ? ICON_CHECK : ICON_HEART;
      if (icon && icon.dataset.k !== state) {
        icon.outerHTML = want.replace('<svg ', '<svg data-k="' + state + '" ');
      }
      text.textContent = msg;
      if (button) {
        btn.hidden = false;
        btn.disabled = !!button.disabled;
        btn.className = 'stx-tw-btn' + (button.neutral ? ' stx-neutral' : '');
        btn.innerHTML = (button.spin ? '<span class="stx-tw-spin"></span>' : button.icon || '') + '<span>' + button.label + '</span>';
        btn.onclick = button.onClick || null;
      } else {
        btn.hidden = true;
      }
      prog.hidden = state !== 'run';
    }

    function idle() {
      clearTimeout(resetTimer);
      set('idle', 'קיר התודות שלך', { icon: ICON_TRASH, label: 'מחיקת כל התודות', onClick: start });
    }

    function later(ms) {
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        if (!run) idle();
      }, ms);
    }

    async function start() {
      if (run) return;
      const wait = NET.pausedFor ? NET.pausedFor() : 0;
      if (wait) {
        set('note', 'סטיפס ביקש מהתוסף להאט. אפשר לנסות שוב בעוד ' + Math.max(1, Math.ceil(wait / 60e3)) + ' דקות.', null);
        later(6000);
        return;
      }
      run = { stop: false };
      const signal = run;
      resetPace();
      set('count', 'סופר את התודות שבקיר…', { spin: true, label: 'רגע…', disabled: true, neutral: true });
      let items;
      try {
        items = await collect(userid, (c) => (text.textContent = 'סופר את התודות שבקיר… ' + n(c)), signal);
      } catch (e) {
        run = null;
        set('note', 'לא הצלחנו לקרוא את הקיר. בדקו את החיבור ונסו שוב.', { icon: ICON_TRASH, label: 'לנסות שוב', onClick: start });
        return;
      }
      run = null;
      if (!items.length) {
        set('note', 'אין תודות למחוק.', null);
        later(4000);
        return;
      }
      if (!(await confirmDialog(items.length))) {
        idle();
        return;
      }
      run = { stop: false };
      const sig = run;
      let doneCount = 0;
      const total = items.length;
      const fill = prog.querySelector('i');
      fill.style.width = '0%';
      const progress = () => {
        const left = total - doneCount;
        text.textContent = 'מוחק… ' + n(doneCount) + ' מתוך ' + n(total) + (left > 3 ? ' · עוד ' + aboutTime(etaMs(left)).replace('בערך ', '') : '');
        fill.style.width = (100 * doneCount) / total + '%';
      };
      set('run', '', { label: 'עצירה', neutral: true, onClick: () => {
        sig.stop = true;
        btn.disabled = true;
      } });
      progress();
      const t0 = Date.now();
      const res = await deleteAll(items, (it) => {
        doneCount++;
        progress();
        hideNote(wall, it);
      }, sig);
      run = null;
      const secs = Math.max(1, Math.round((Date.now() - t0) / 1000));
      if (doneCount === total) {
        // Everything is gone: fold whatever is still showing.
        wall.querySelectorAll('.item-wrapper').forEach(fold);
        set('done', (total === 1 ? 'התודה נמחקה' : 'נמחקו כל ' + n(total) + ' התודות') + ' (' + (secs === 1 ? 'שנייה' : secs + ' שניות') + ')', null);
        later(8000);
      } else if (res.limited) {
        set('note', 'סטיפס ביקש להאט, אז המחיקה נעצרה. נמחקו ' + n(doneCount) + ' מתוך ' + n(total) + '. אפשר להמשיך בעוד כמה דקות.', null);
        later(15000);
      } else if (sig.stop) {
        set('note', 'המחיקה נעצרה. נמחקו ' + n(doneCount) + ' מתוך ' + n(total) + '.', { icon: ICON_TRASH, label: 'להמשיך', onClick: start });
      } else if (res.broken) {
        set('note', 'סטיפס לא מאשר כרגע מחיקה, אז עצרנו. נמחקו ' + n(doneCount) + ' מתוך ' + n(total) + '.', { icon: ICON_TRASH, label: 'לנסות שוב', onClick: start });
      } else {
        set('note', 'נמחקו ' + n(doneCount) + ' מתוך ' + n(total) + '. ' + notes(res.failed.length) + ' לא נמחקו.', { icon: ICON_TRASH, label: 'לנסות שוב', onClick: start });
      }
    }

    idle();
    return bar;
  }

  // ------------------------------------------------------------- mount ---

  let checking = false;
  async function scan() {
    const walls = document.querySelectorAll('app-thankswall');
    const pid = profileId();
    for (const w of walls) {
      const host = w.parentElement;
      if (!host) continue;
      const bar = host.querySelector(':scope > .stx-tw-bar');
      if (bar && (!pid || bar.dataset.user !== String(pid))) bar.remove();
    }
    if (!walls.length || !pid || checking) return;
    checking = true;
    try {
      const m = await me();
      if (!m || m.id !== pid || profileId() !== pid) return;
      for (const w of document.querySelectorAll('app-thankswall')) {
        const host = w.parentElement;
        if (host && !host.querySelector(':scope > .stx-tw-bar')) host.insertBefore(makeBar(w, pid), w);
      }
    } finally {
      checking = false;
    }
  }

  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      scan();
    });
  };
  new MutationObserver(queue).observe(document.documentElement, { childList: true, subtree: true });
  queue();

  globalThis.StipsThanks = { deletable, listUrl, deleteUrl, norm };
})();
