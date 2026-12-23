/*
 * Stips++ — answer votes: likes and dislikes, and the share of likes.
 *
 * Stips shows one number next to an answer's arrows: likes minus dislikes. It
 * also sends how many votes there were, so the likes and dislikes are known
 * exactly (vote-format.js). page-hook.js keeps those numbers as Stips sends
 * them; here each answer on the page is matched to its numbers, and:
 *   - with "לייקים ודיסלייקים בנפרד" on in Stips's settings, each arrow gets
 *     its own number (Stips's single number is hidden);
 *   - whatever that setting, an answer at +4 or more, or -4 or less, shows the
 *     share of likes ("86%").
 * Your own vote changes the numbers right away. An answer whose numbers aren't
 * known (or don't add up) just keeps Stips's own number: nothing is guessed.
 */
(function () {
  'use strict';

  const V = globalThis.StipsVoteFormat;
  if (!V || globalThis.__stipsPlusVotes) return;
  globalThis.__stipsPlusVotes = true;

  const SET_KEY = 'stipsPlusVoteSettings';
  const DATA_KEY = 'stipsPlusVoteData';

  // ------------------------------------------------------------ settings ---

  function readJson(store, key, fallback) {
    try {
      const v = JSON.parse(store.getItem(key) || 'null');
      return v && typeof v === 'object' ? v : fallback;
    } catch (e) {
      return fallback;
    }
  }

  let detailed = readJson(localStorage, SET_KEY, {}).mode === 'detail';
  const listeners = new Set();

  function setDetailed(on) {
    detailed = !!on;
    try {
      localStorage.setItem(SET_KEY, JSON.stringify({ mode: detailed ? 'detail' : 'net' }));
    } catch (e) {
      /* full */
    }
    listeners.forEach((fn) => fn());
    schedule();
  }

  window.addEventListener('storage', (e) => {
    if (e.key === 'stipsPlusSettings') return void setTimeout(schedule, 50); // e.g. the percentage on/off: measure again
    if (e.key !== SET_KEY) return;
    detailed = readJson(localStorage, SET_KEY, {}).mode === 'detail';
    listeners.forEach((fn) => fn());
    schedule();
  });

  // ---------------------------------------------------------------- data ---

  function askId() {
    const m = location.pathname.match(/^\/ask\/(\d+)/);
    return m ? m[1] : '';
  }

  /** Stips's answers of this question, in Stips's order. */
  function entries(ask) {
    const q = ask && readJson(sessionStorage, DATA_KEY, {})[ask];
    if (!q || !q.pages) return [];
    // pages 1, 2, … then what came in live after them ("from<answer id>", in order)
    const rank = (k) => (/^from\d+$/.test(k) ? 1e12 + Number(k.slice(4)) : Number(k) || 0);
    return Object.keys(q.pages)
      .sort((a, b) => rank(a) - rank(b))
      .reduce((all, p) => all.concat(Array.isArray(q.pages[p]) ? q.pages[p] : []), []);
  }

  // ---------------------------------------------------------- one answer ---

  function nameOf(item) {
    const n = item.querySelector('app-item-profile .name') || item.querySelector('app-item-profile .name-area');
    return n ? n.textContent.trim() : '';
  }

  function textOf(item) {
    const s = item.querySelector('.item-card .content > section') || item.querySelector('.item-card .content');
    return s ? s.textContent : '';
  }

  /** What the page shows: { score, vote } or null. */
  function shown(area) {
    const scoreEl = area.querySelector(':scope > .score');
    const score = scoreEl ? parseInt(scoreEl.textContent.replace(/[^\d-]/g, ''), 10) : NaN;
    if (!Number.isFinite(score)) return null;
    const btn = (dir) => {
      const icon = area.querySelector(':scope > .voteButton > .voteIcon.' + dir);
      return icon ? icon.parentElement : null;
    };
    const up = btn('up');
    const down = btn('down');
    if (!up || !down) return null;
    return { score, vote: up.classList.contains('selected') ? 1 : down.classList.contains('selected') ? -1 : 0, up, down, scoreEl };
  }

  /** Our number next to Stips's pieces (made once, kept in place). */
  function piece(area, key, cls, after) {
    let n = area.querySelector(':scope > [data-stx-v="' + key + '"]');
    if (!n) {
      n = document.createElement('span');
      n.className = cls;
      n.setAttribute('data-stx-v', key);
    }
    if (after.nextElementSibling !== n) after.after(n);
    return n;
  }

  const setText = (n, t) => n.textContent !== t && (n.textContent = t);
  const setAttr = (n, k, v) => (v == null ? n.hasAttribute(k) && n.removeAttribute(k) : n.getAttribute(k) !== v && n.setAttribute(k, v));

  function draw(host, area, seen, n) {
    const both = detailed && !!n;
    setAttr(host, 'data-stx-votes', both ? 'split' : null);
    if (both) {
      const up = piece(area, 'up', 'stx-vc stx-vc-up', seen.up);
      const down = piece(area, 'down', 'stx-vc stx-vc-down', seen.down);
      setText(up, String(n.up));
      setText(down, String(n.down));
      setAttr(up, 'title', n.up === 1 ? 'לייק אחד' : n.up + ' לייקים');
      setAttr(down, 'title', n.down === 1 ? 'דיסלייק אחד' : n.down + ' דיסלייקים');
      setAttr(up, 'data-selected', seen.vote === 1 ? '' : null);
      setAttr(down, 'data-selected', seen.vote === -1 ? '' : null);
    } else {
      area.querySelectorAll(':scope > .stx-vc').forEach((x) => x.remove());
    }
    // the agreement percentage is a reward of the flower path (200 flowers)
    const R = globalThis.StipsRewards;
    if (V.showPercent(n) && (!R || R.usable('agree'))) {
      const last = area.querySelector(':scope > .score');
      const pct = piece(area, 'pct', 'stx-vpct', last);
      setText(pct, n.percent + '%');
      setAttr(pct, 'title', n.percent + '% מהקולות חיוביים (' + n.up + ' מתוך ' + n.total + ')');
      setAttr(pct, 'data-side', n.net > 0 ? 'up' : 'down');
    } else {
      const pct = area.querySelector(':scope > .stx-vpct');
      if (pct) pct.remove();
    }
    // the reply button and the name keep clear of the votes
    const bottom = host.closest('.bottom');
    if (bottom) fit(bottom, area);
  }

  const COARSE = window.matchMedia ? matchMedia('(pointer: coarse)') : null;

  /**
   * Room on the left for the votes (and the reply button), the rest for the name.
   * All the answers of one look at the page together: first everything is
   * measured, then written, so the page is laid out twice and not twice for
   * every answer (on a phone that was half the time a question took to settle).
   */
  let toFit = [];
  let wide = innerWidth; // (asking for it lays the page out: once is enough)
  window.addEventListener('resize', () => (wide = innerWidth));
  function fit(bottom, area) {
    // nothing that matters changed since the last time: no measuring (measuring is what costs)
    const flower = bottom.querySelector(':scope > .profile-area app-item-flower .ans-flower-button');
    const reply = bottom.querySelector(':scope > .stx-reply-btn');
    const sig = wide + '|' + area.textContent + '|' + area.childElementCount + '|' + !!reply + '|' + (flower ? flower.className : '') + '|' + document.documentElement.getAttribute('data-stx-off');
    if (bottom.__stxFit === sig) return;
    bottom.__stxFit = sig;
    toFit.push({ bottom, area, reply });
  }
  function fitAll() {
    const all = toFit;
    toFit = [];
    if (!all.length) return;
    // a touch screen keeps a wider gap before "הגב": threads.css
    const replyW = COARSE && COARSE.matches ? 104 : 90;
    for (const f of all) {
      f.w = Math.ceil(f.area.getBoundingClientRect().width);
      if (!(f.w > 0)) continue;
      f.room = f.bottom.clientWidth;
      f.flower = flowerRoom(f.bottom, f.w, f.room, replyW);
    }
    for (const f of all) {
      const { bottom, w } = f;
      if (!(w > 0)) {
        bottom.__stxFit = ''; // not drawn yet: measure again next time
        bottom.style.removeProperty('--stx-votes-w');
        bottom.style.removeProperty('--stx-side-w');
        setAttr(bottom, 'data-stx-fit', null);
        continue;
      }
      setVar(bottom, '--stx-votes-w', w + 'px');
      // on a narrow screen the reply button shows only its arrow, so the name still fits
      setAttr(bottom, 'data-stx-tight', f.flower || (f.reply && f.room - w - replyW < 170) ? '' : null);
      setAttr(bottom, 'data-stx-flower-tight', f.flower ? '' : null);
    }
    for (const f of all) if (f.w > 0) f.side = f.reply ? Math.ceil(f.reply.getBoundingClientRect().right - f.bottom.getBoundingClientRect().left) : f.w + 6;
    for (const f of all) {
      if (!(f.w > 0)) continue;
      setVar(f.bottom, '--stx-side-w', f.side + 'px');
      // (CSS looks for this, not for the variable in style="": matching on style="" is slow for the whole page)
      setAttr(f.bottom, 'data-stx-fit', '');
    }
  }

  /** Stips's "שלח פרח" (on answers to your own question): when the name, the
   *  flower, "הגב" and the votes don't fit in one row, the flower keeps only its
   *  picture and "הגב" only its arrow, so it all stays one row, as Stips has it. */
  function flowerRoom(bottom, w, room, replyW) {
    const pa = bottom.querySelector(':scope > .profile-area');
    const btn = pa && pa.querySelector('app-item-flower .ans-flower-button:not(.after-send):not(.after-send-2)');
    const ip = btn && pa.querySelector('app-item-profile .item-profile');
    if (!ip) return false;
    // measured once at full size, so the decision doesn't flip once it's smaller
    if (!btn.dataset.stxW && !bottom.hasAttribute('data-stx-flower-tight')) btn.dataset.stxW = String(Math.ceil(btn.getBoundingClientRect().width));
    const flowerW = Number(btn.dataset.stxW) || 0;
    const profW = Math.max(ip.scrollWidth, Math.ceil(ip.getBoundingClientRect().width));
    return flowerW > 0 && profW + flowerW + 10 > room - (w + 6 + replyW) - 6;
  }

  function setVar(n, k, v) {
    if (n.style.getPropertyValue(k) !== v) n.style.setProperty(k, v);
  }

  // ---------------------------------------------------------------- scan ---

  function scan() {
    timer = 0;
    try {
      const ask = askId();
      const list = ask ? entries(ask) : [];
      document.querySelectorAll('app-item-screen app-item-list').forEach((ul) => {
        const items = Array.from(ul.children).filter((c) => c.tagName === 'APP-ITEM');
        items.forEach((item, i) => {
          const host = item.querySelector('.item-card .bottom app-item-votes');
          const area = host && host.querySelector('.votesArea');
          if (!area) return;
          const seen = shown(area);
          if (!seen) return;
          // the answer says which one it is (vote-ledger.js); else it's found by what it shows
          const id = (item.getAttribute('data-stx-item') || '').slice(4);
          const mine = id && list.find((x) => String(x.id) === id);
          const e = mine || (list.length ? V.pick(list, i, { score: seen.score, vote: seen.vote, name: nameOf(item), text: textOf(item) }) : null);
          draw(host, area, seen, e ? V.live(e, seen.vote) : null);
        });
      });
      fitAll();
    } finally {
      toFit = [];
      observer.takeRecords();
    }
  }

  let timer = 0;
  function schedule() {
    if (!timer) timer = requestAnimationFrame(scan);
  }

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      const t = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      if (!t) continue;
      // a vote (Stips changes the number and the arrow's look), or new answers / settings on the page
      if (t.closest('app-item-votes')) return schedule();
      // Stips's "שלח פרח" showing up, or changing after it was sent
      if (t.closest('app-item-flower')) return schedule();
      if (r.type === 'childList' && r.addedNodes.length && (t.closest('app-item-list, app-settings') || t.querySelector('app-item-list, app-settings'))) {
        return schedule();
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  window.addEventListener('stx:votes', schedule);
  window.addEventListener('popstate', schedule);
  if (globalThis.StipsRewards) globalThis.StipsRewards.onChange(schedule);
  schedule();

  globalThis.StipsVotes = { detailed: () => detailed, setDetailed, refresh: schedule };
})();
