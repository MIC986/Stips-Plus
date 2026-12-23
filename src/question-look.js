/*
 * Stips++ — a question's own look, as everyone with Stips++ sees it.
 *
 * Whoever asked can give the question a border, a wallpaper and a theme (the
 * step in the question form, question-step.js). The page hook takes the look
 * out of the question's details (question-format.js) and keeps it for this
 * tab; here it is drawn:
 *
 *   border   on the question's card wherever it shows: the homepage and its
 *            hot questions, "כל השאלות", topics, searches, profiles, related
 *            questions. Not on the question's own page
 *   pattern  behind everything under the question's header on its page: the
 *            answers, the comment button and the related questions
 *   theme    the whole site, while the question is open
 *
 * All of it needs its owner's flowers (rewards-format.js), checked here from
 * Stips's own number, like a profile's look. An anonymous question has none.
 *
 * Cards are told apart by the link Stips puts on a question's card (an answer
 * has no such link). The lists reuse their cards while you scroll, so each
 * pass looks at the link again.
 *
 * Settings: questionLooks (borders and patterns), questionThemes.
 */
(function () {
  'use strict';
  const RF = globalThis.StipsRewardsFormat;
  const QF = globalThis.StipsQuestionFormat;
  const QB = globalThis.StipsQuestionBorders;
  const UI = globalThis.StipsProfileUI;
  if (!RF || !QF || !QB || !UI || globalThis.StipsQuestionLook) return;

  const LOOKS_KEY = 'stipsPlusQuestionLooks'; // page-hook.js: { q<id>: { l, u } }
  const S = globalThis.StipsSettings;
  const on = (k) => !S || S.on(k);
  const T = () => globalThis.StipsThemes;

  let looks = read();
  function read() {
    try {
      return JSON.parse(sessionStorage.getItem(LOOKS_KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }

  /** A question's look with only what its owner's flowers allow (null: none, or not known yet). */
  function lookOf(id) {
    const x = looks['q' + id];
    if (!x || !x.l || !x.u) return null;
    return allowed(x.l, x.u);
  }
  function allowed(raw, uid) {
    if (!raw || !uid) return null;
    // asked once: their flowers are the same for every part
    if (UI.mayUse(uid, 'question') === 'wait') return null;
    const l = RF.sanitizeQuestion(QF.normalize(raw), (r) => UI.mayUse(uid, r) === 'yes');
    return QF.isPlain(l) ? null : l;
  }

  const idIn = (href) => {
    const m = /^(?:https?:\/\/(?:www\.)?stips\.co\.il)?\/ask\/(\d+)/.exec(href || '');
    return m ? Number(m[1]) : 0;
  };
  /** The question a card shows (0: an answer, a message…). */
  function askOf(card) {
    const a = card.querySelector(':scope > a[href*="/ask/"], :scope > .item-image-content > a[href*="/ask/"]');
    return a && !/#/.test(a.getAttribute('href') || '') ? idIn(a.getAttribute('href')) : 0;
  }

  /** The border over a card (0: none). */
  function setBorder(card, id, scale) {
    let b = card.querySelector(':scope > .stx-qb');
    if (!id || !QB.byId(id)) {
      if (b) {
        b.remove();
        card.classList.remove('stx-qb-host');
      }
      return;
    }
    if (!b) {
      b = document.createElement('span');
      b.className = 'stx-qb';
      b.setAttribute('aria-hidden', 'true');
      card.appendChild(b);
      card.classList.add('stx-qb-host');
    }
    QB.paint(b, id, scale);
  }

  // ------------------------------------------------------ the open question ---

  // Pages open one over the other, and only the top one's question is in the
  // address: each page keeps the number it had while it was on top.
  const pageIds = new WeakMap();
  const shown = (n) => n.getClientRects().length > 0;

  function pages() {
    const all = [...document.querySelectorAll('app-item-screen')];
    const top = all.filter(shown).pop();
    const here = idIn(location.pathname);
    if (top && here) pageIds.set(top, here);
    return { all, top: top && here ? top : null };
  }

  function paintPages() {
    const { all, top } = pages();
    const looksOn = on('questionLooks');
    let theme = '';
    for (const p of all) {
      const l = lookOf(pageIds.get(p) || 0);
      if (p === top && l && l.theme && on('questionThemes')) theme = UI.THEME_IDS[l.theme - 1] || '';
    }
    if (T() && T().preview) T().preview(theme || null, 'question');
    // after the theme: the wallpaper is dark or light like the page behind it
    for (const p of all) {
      const l = lookOf(pageIds.get(p) || 0);
      const box = p.querySelector('.item-screen-content-below-card');
      if (!box) continue;
      const pat = looksOn && l ? l.pattern : null;
      box.classList.toggle('stx-ql-under', !!pat);
      UI.setWallpaper(box, pat, !!pat && UI.isDark(box));
    }
  }

  function paintCards() {
    const looksOn = on('questionLooks');
    const any = looksOn && Object.keys(looks).length > 0;
    if (!any && !document.querySelector('.stx-qb-host')) return;
    for (const card of document.querySelectorAll('.item-card')) {
      const id = any ? askOf(card) : 0;
      const l = id ? lookOf(id) : null;
      if (!l || !l.border) {
        if (card.classList.contains('stx-qb-host')) setBorder(card, 0);
        continue;
      }
      setBorder(card, l.border);
    }
  }

  function refresh() {
    paintCards();
    paintPages();
  }

  let queued = false;
  function schedule(now) {
    if (now === true) return refresh();
    if (queued) return;
    queued = true;
    const go = () => {
      queued = false;
      refresh();
    };
    if (globalThis.StipsIdle) globalThis.StipsIdle.later(go, 40);
    else setTimeout(go, 40);
  }

  window.addEventListener('stx:question-looks', () => {
    looks = read();
    schedule();
  });
  UI.onPeople(schedule);
  if (globalThis.StipsRewards) globalThis.StipsRewards.onChange(schedule);
  if (S) S.watch('*', schedule);

  // A list that reuses its cards changes a card's link without adding anything.
  function start() {
    refresh();
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'childList' || (m.target.classList && !m.target.classList.contains('stx-qb'))) return schedule();
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
    new MutationObserver(schedule).observe(document.documentElement, { attributes: true, attributeFilter: ['data-stips-theme'] });
    window.addEventListener('popstate', schedule);
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });

  /** The look a question was saved with, whatever its owner may use (null: none). */
  const rawOf = (id) => (looks['q' + id] && looks['q' + id].l) || null;

  globalThis.StipsQuestionLook = { lookOf, rawOf, allowed, setBorder, refresh };
})();
