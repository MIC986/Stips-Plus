/*
 * Stips++ — "how will the question look": the step of our own in Stips's
 * question form (what shows; question-form.js is the page side that opens it
 * between the details and the tags, and hands the look on when the question
 * is saved).
 *
 * It is one more page of Stips's own form: the same bar with its back arrow
 * and "שליחה" lead back and on from it, and nothing has to be chosen. On top a small
 * copy of the question shows the choice at once; under it three tabs,
 * the border, the wallpaper and the theme.
 *
 * It shows for whoever has the question reward (1,250 flowers), unless they
 * turned it off (settings: questionStep), and never for an anonymous question.
 *
 * Editing a question of yours has the same choices: a line in Stips's edit
 * form ("עיצוב השאלה") opens them in a window, and Stips's own "שמירה" saves.
 */
(function () {
  'use strict';
  const RF = globalThis.StipsRewardsFormat;
  const QF = globalThis.StipsQuestionFormat;
  const QB = globalThis.StipsQuestionBorders;
  const PT = globalThis.StipsProfilePatterns;
  const UI = globalThis.StipsProfileUI;
  if (!RF || !QF || !QB || !UI || globalThis.StipsQuestionStep) return;

  const S = globalThis.StipsSettings;
  const RW = () => globalThis.StipsRewards;
  const TOLD_KEY = 'stipsPlusAnonLookTold'; // the note about anonymous questions was shown once

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function button(cls, text) {
    const b = el('button', cls, text);
    b.type = 'button';
    return b;
  }

  // ---------------------------------------------------- is the step wanted ---

  function mark() {
    const on = !!RW() && RW().usable('question') && (!S || S.on('questionStep'));
    const root = document.documentElement;
    if (!root || (root.getAttribute('data-stx-qstep') === '1') === on) return;
    if (on) root.setAttribute('data-stx-qstep', '1');
    else root.removeAttribute('data-stx-qstep');
  }
  mark();
  if (RW()) RW().onChange(mark);
  if (S) S.watch('questionStep', mark);

  // ----------------------------------------------------------- the picker ---

  let open = null; // { host, node, close }

  /** The borders, the wallpapers and the themes, in tabs. get() -> look, set(look). */
  function picker(get, set, onTab) {
    const TABS = [
      { id: 'border', name: 'מסגרת', icon: 'tabBorder' },
      { id: 'pattern', name: 'דפוס רקע', icon: 'tabBg' },
      { id: 'theme', name: 'ערכת נושא', icon: 'tabTheme' },
    ];
    let tab = 'border';
    const node = el('div', 'stx-qs-picker');
    const bar = el('div', 'stx-pf-tabs');
    bar.setAttribute('role', 'tablist');
    const ink = el('span', 'stx-pf-ink');
    ink.style.width = 100 / TABS.length + '%';
    const tabEls = TABS.map((t) => {
      const b = button('stx-pf-tab');
      b.setAttribute('role', 'tab');
      b.append(UI.icon(t.icon), el('span', 'stx-pf-tab-t', t.name));
      b.addEventListener('click', () => {
        tab = t.id;
        if (onTab) onTab(tab);
        render();
      });
      bar.appendChild(b);
      return b;
    });
    bar.appendChild(ink);

    // tiles off the screen aren't drawn, and a live wallpaper rests there
    const paints = new WeakMap();
    const io = new IntersectionObserver(
      (list) => {
        for (const e of list) {
          const f = paints.get(e.target);
          if (f) f(e.isIntersecting);
        }
      },
      { rootMargin: '120px 0px' }
    );
    const whileNear = (n, fn) => {
      paints.set(n, fn);
      io.observe(n);
    };
    const tiles = []; // { t, reward, on: (look) -> true }
    function tile(cls, name, reward, isOn, pick) {
      const t = button(cls);
      t.title = name;
      t.setAttribute('aria-label', name);
      t.addEventListener('click', () => {
        if (reward && !UI.canUse(reward)) return UI.openPath(reward);
        set(Object.assign({}, get(), pick()));
      });
      tiles.push({ t, reward, isOn });
      return t;
    }

    // --- borders
    const paneBorder = el('div', 'stx-qs-pane');
    const SETS = [
      { reward: 'question', from: 1, to: 40, name: 'קלאסיות' },
      { reward: 'qborders1', from: 41, to: 80, name: 'מאוירות' },
      { reward: 'qborders2', from: 81, to: 120, name: 'יוקרתיות' },
    ];
    for (const s of SETS) {
      const head = el('div', 'stx-qs-h');
      head.append(el('b', '', s.name));
      const r = RF.rewardById(s.reward);
      if (r && s.reward !== 'question') {
        const at = button('stx-qs-hs', 'נפתח ב-' + r.at.toLocaleString('he-IL') + ' פרחים');
        at.addEventListener('click', () => UI.openPath(s.reward));
        head.appendChild(at);
        tiles.push({ t: at, head: true, reward: s.reward });
      }
      const grid = el('div', 'stx-qs-bgrid');
      if (s.from === 1) {
        const none = tile('stx-qs-btile', 'בלי מסגרת', null, (l) => !l.border, () => ({ border: 0 }));
        const card = el('span', 'stx-qs-bcard stx-qs-none');
        card.appendChild(UI.icon('none'));
        none.append(card, el('span', 'stx-pf-tile-name', 'בלי מסגרת'));
        grid.appendChild(none);
      }
      for (const b of QB.list.filter((x) => x.id >= s.from && x.id <= s.to)) {
        const t = tile('stx-qs-btile', b.name, s.reward, (l) => l.border === b.id, () => ({ border: b.id }));
        const card = el('span', 'stx-qs-bcard stx-qb-host');
        const ring = el('span', 'stx-qb');
        card.append(el('i', 'stx-qs-ln'), el('i', 'stx-qs-ln stx-qs-ln2'), ring);
        let done = false;
        whileNear(t, (near) => {
          if (near && !done) done = QB.paint(ring, b.id, 0.75);
        });
        t.append(card, el('span', 'stx-pf-tile-name', b.name));
        grid.appendChild(t);
      }
      paneBorder.append(head, grid);
    }

    // --- wallpapers: the ones of the profile, live ones too
    const panePattern = el('div', 'stx-qs-pane');
    const colorsRow = el('div', 'stx-pf-pcolors');
    const levels = el('div', 'stx-pf-plevel');
    const tune = el('div', 'stx-qs-tune');
    const pgrid = el('div', 'stx-pf-pgrid');
    const patTiles = [];
    const withPattern = (change) => {
      const cur = get().pattern;
      if (cur) set(Object.assign({}, get(), { pattern: Object.assign({}, cur, change) }));
    };
    const colorEls = PT.COLORS.map((c, i) => {
      const b = button('stx-pf-pcolor' + (i === 0 ? ' stx-auto' : ''));
      b.title = PT.COLOR_NAMES[i];
      b.setAttribute('aria-label', PT.COLOR_NAMES[i]);
      if (c) b.style.background = c;
      b.addEventListener('click', () => withPattern({ color: i }));
      colorsRow.appendChild(b);
      return b;
    });
    const levelEls = ['עדינה', 'בינונית', 'בולטת'].map((name, i) => {
      const b = button('', name);
      b.addEventListener('click', () => withPattern({ level: i + 1 }));
      levels.appendChild(b);
      return b;
    });
    tune.append(el('div', 'stx-pf-sub', 'צבע'), colorsRow, el('div', 'stx-pf-sub', 'עוצמה'), levels);
    {
      const none = tile('stx-pf-ptile', 'בלי דפוס', null, (l) => !l.pattern, () => ({ pattern: null }));
      const no = el('span', 'stx-pf-ft-none');
      no.appendChild(UI.icon('none'));
      none.append(no, el('span', 'stx-pf-pt-name', 'בלי דפוס'));
      pgrid.appendChild(none);
    }
    for (const p of PT.list) {
      const reward = UI.ownerOf('pattern', p.id);
      const t = tile('stx-pf-ptile' + (PT.isLive(p.id) ? ' stx-pf-ptile-live' : ''), p.name, reward, (l) => !!l.pattern && l.pattern.id === p.id, () => {
        const cur = get().pattern || { color: 0, level: 2 };
        return { pattern: { id: p.id, color: cur.color, level: cur.level } };
      });
      if (PT.isLive(p.id)) t.appendChild(el('span', 'stx-pf-tile-live'));
      t.appendChild(el('span', 'stx-pf-pt-name', p.name));
      const x = { p, t, near: false };
      whileNear(t, (near) => {
        x.near = near;
        paintPat(x);
      });
      patTiles.push(x);
      pgrid.appendChild(t);
    }
    function paintPat(x) {
      const cur = get().pattern || { color: 0, level: 2 };
      const live = PT.isLive(x.p.id);
      if (!x.near && !live) return;
      UI.setWallpaper(x.t, x.near && !node.hidden && tab === 'pattern' ? { id: x.p.id, color: cur.color, level: Math.max(2, cur.level) } : null, UI.isDark(node), { auto: true, active: () => true });
    }
    panePattern.append(pgrid, tune);

    // --- themes
    const paneTheme = el('div', 'stx-qs-pane');
    paneTheme.appendChild(el('div', 'stx-pf-note-sm', 'מי שפותח את השאלה רואה את האתר בערכה הזאת, אלא אם כיבה את זה בהגדרות. כבוי: כל אחד רואה בערכה שלו.'));
    const tgrid = el('div', 'stx-pf-tgrid');
    const T = globalThis.StipsThemes;
    for (let n = 0; T && n <= UI.THEME_IDS.length; n++) {
      const th = n ? T.THEMES.find((x) => x.id === UI.THEME_IDS[n - 1]) : null;
      const name = n ? (th ? th.name : '') : 'כבוי';
      const t = tile('stx-pf-ttile', name, null, (l) => (l.theme || 0) === n, () => ({ theme: n }));
      t.append(UI.themeSwatch(th), el('span', 'stx-pf-tile-name', name));
      tgrid.appendChild(t);
    }
    paneTheme.appendChild(tgrid);

    const PANES = { border: paneBorder, pattern: panePattern, theme: paneTheme };
    node.append(bar, paneBorder, panePattern, paneTheme);

    function render() {
      const look = get();
      TABS.forEach((t, i) => {
        const on = t.id === tab;
        tabEls[i].classList.toggle('stx-on', on);
        tabEls[i].setAttribute('aria-selected', String(on));
        if (on) ink.style.transform = `translateX(${-100 * i}%)`;
        PANES[t.id].hidden = !on;
      });
      for (const x of tiles) {
        if (x.head) {
          x.t.hidden = UI.canUse(x.reward);
          continue;
        }
        const on = x.isOn(look);
        x.t.classList.toggle('stx-on', on);
        x.t.setAttribute('aria-pressed', String(on));
        UI.lockTile(x.t, x.reward);
      }
      tune.classList.toggle('stx-qs-off', !look.pattern);
      colorEls.forEach((b, i) => b.classList.toggle('stx-on', !!look.pattern && look.pattern.color === i));
      levelEls.forEach((b, i) => b.classList.toggle('stx-on', !!look.pattern && look.pattern.level === i + 1));
      patTiles.forEach(paintPat);
    }

    return {
      node,
      render,
      stop() {
        io.disconnect();
        for (const x of patTiles) UI.setWallpaper(x.t, null);
      },
    };
  }

  // ---------------------------------------------------------- the preview ---

  /**
   * A small copy of what the choice changes: the question's card in a list
   * (the border), or its page (the wallpaper and the theme).
   */
  function previewOf(title) {
    const node = el('div', 'stx-qs-pv');
    node.setAttribute('aria-hidden', 'true');
    const label = el('div', 'stx-qs-pv-l');
    const card = el('div', 'stx-qs-pv-card');
    const by = el('div', 'stx-qs-pv-by');
    by.append(el('i', 'stx-qs-pv-pic'), el('span', '', 'השאלה שלך'), el('span', 'stx-qs-pv-time', 'עכשיו'));
    card.append(el('div', 'stx-qs-pv-q', title), by);
    const under = el('div', 'stx-qs-pv-under');
    const ans = el('div', 'stx-qs-pv-ans');
    ans.append(el('i', 'stx-qs-pv-pic'), el('i', 'stx-qs-ln'), el('i', 'stx-qs-ln stx-qs-ln2'));
    under.append(ans, el('span', 'stx-qs-pv-btn', 'הוסף תשובה'));
    // the next question in the list, for the card to stand next to
    const other = el('div', 'stx-qs-pv-card stx-qs-pv-other');
    other.append(el('i', 'stx-qs-ln'), el('i', 'stx-qs-ln stx-qs-ln2'));
    node.append(label, card, other, under);
    let inList = true;
    const vars = [];
    let themed = null;
    return {
      node,
      setTab(tab) {
        inList = tab === 'border';
      },
      render(look) {
        node.classList.toggle('stx-qs-inlist', inList);
        label.textContent = inList ? 'ברשימות השאלות' : 'בתוך השאלה';
        const T = globalThis.StipsThemes;
        const th = look.theme && !inList && T ? T.THEMES.find((x) => x.id === UI.THEME_IDS[look.theme - 1]) || null : null;
        const key = th ? th.id : '';
        if (key !== themed) {
          themed = key;
          for (const k of vars) node.style.removeProperty(k);
          vars.length = 0;
          if (th) {
            const c = th.colors || { bg: '#f5f5f5', surface: '#ffffff', text: 'rgba(0, 0, 0, 0.87)', 'text-dim': 'rgba(0, 0, 0, 0.55)', accent: '#09c286' };
            for (const k of Object.keys(c)) {
              node.style.setProperty('--st-' + k, c[k]);
              vars.push('--st-' + k);
            }
          }
        }
        const dark = th ? th.scheme === 'dark' : UI.isDark(under);
        globalThis.StipsQuestionLook.setBorder(card, inList ? look.border : 0);
        UI.setWallpaper(under, inList ? null : look.pattern, dark, { auto: true });
      },
      stop: () => UI.setWallpaper(under, null),
    };
  }

  // -------------------------------------------------------------- the step ---

  const tell = (type, detail) => window.dispatchEvent(new CustomEvent(type, { detail: JSON.stringify(detail || {}) }));

  let waiting = 0;
  /** `tries`: coming back from the tags, Stips needs a moment to draw its first page again. */
  function show(info, tries) {
    clearTimeout(waiting);
    const host = [...document.querySelectorAll('.add-ask-screen')].filter((n) => n.getClientRects().length).pop();
    const form = host && host.querySelector('form.modu-basic-form');
    if (!form) {
      if ((tries || 0) < 40) waiting = setTimeout(() => show(info, (tries || 0) + 1), 50);
      else tell('stx:qstep-next'); // nowhere to show it: Stips's next step
      return;
    }
    if (open) hide();
    // the way on and the way back are the bar's own: Stips's "שליחה" and its arrow
    const text = String(info.text || '');
    const d = designer({
      title: info.title,
      look: info.look,
      over: (look) => QF.over(text, look),
      overNote: (n) => 'הפירוט ארוך מדי בשביל העיצוב הזה. אפשר לחזור ולקצר אותו ב-' + n + ' תווים, או להמשיך: השאלה תישלח בלי עיצוב.',
      onLook: (look, fits) => tell('stx:qstep-look', { look: fits ? look : null }),
    });
    const node = d.node;
    form.after(node);
    host.classList.add('stx-qs-on');
    if (document.activeElement && form.contains(document.activeElement)) document.activeElement.blur();
    open = {
      host,
      node,
      close() {
        d.stop();
        node.remove();
        host.classList.remove('stx-qs-on');
      },
    };
    // on a computer the form scrolls in a box with room around it: the copy and
    // the note stay at its very edges
    for (let n = host; n && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (!/auto|scroll/.test(cs.overflowY)) continue;
      node.style.setProperty('--stx-qs-top', '-' + (parseFloat(cs.paddingTop) || 0) + 'px');
      node.style.setProperty('--stx-qs-bottom', '-' + (parseFloat(cs.paddingBottom) || 0) + 'px');
      n.scrollTop = 0;
      break;
    }
    d.render();
  }

  /**
   * The whole choice: the copy of the question, the tabs, and what is wrong.
   * o: { title, look, over(look) -> characters missing, overNote(n), onLook(look | null, fits) }
   */
  function designer(o) {
    let look = QF.normalize(o.look || {});
    const node = el('div', 'stx-qstep');
    node.setAttribute('role', 'group');
    node.setAttribute('aria-label', 'איך השאלה תיראה');
    const head = el('div', 'stx-qs-title');
    const plainBtn = button('stx-qs-plainbtn', 'בלי עיצוב');
    head.append(el('span', '', 'איך השאלה תיראה?'), el('small', '', 'לא חובה'), plainBtn, el('small', 'stx-qs-who', 'את העיצוב רואים עם סטיפס++. בלי התוסף רואים רק שורה קצרה עליו בסוף הפירוט.'));
    const pv = previewOf(o.title || 'השאלה שלך');
    const pick = picker(
      () => look,
      (next) => {
        look = QF.normalize(next);
        render();
      },
      (tab) => {
        pv.setTab(tab);
        pv.render(look);
      }
    );
    const note = el('div', 'stx-qs-note');
    note.setAttribute('role', 'status');
    plainBtn.addEventListener('click', () => {
      look = QF.normalize({});
      render();
    });

    // Stips keeps 2,000 characters for the details, and the look needs about 50 of them
    function render() {
      const plain = QF.isPlain(look);
      const over = o.over(look);
      note.hidden = !over;
      if (over) note.textContent = o.overNote(over);
      plainBtn.hidden = plain;
      pick.render();
      pv.render(look);
      o.onLook(plain ? null : look, !over);
    }

    const body = el('div', 'stx-qs-body');
    body.append(head, pv.node, pick.node);
    node.append(body, note);
    const unwatch = RW() ? RW().onChange(render) : null;
    return {
      node,
      render,
      stop() {
        if (typeof unwatch === 'function') unwatch();
        pick.stop();
        pv.stop();
      },
    };
  }

  function hide() {
    clearTimeout(waiting);
    if (!open) return;
    const o = open;
    open = null;
    o.close();
  }

  window.addEventListener('stx:qstep', (e) => {
    let info = {};
    try {
      info = JSON.parse(String(e.detail)) || {};
    } catch (err) {
      return;
    }
    if (info.anon) {
      // said when a look was already chosen, and once to whoever has the step
      let told = false;
      try {
        told = localStorage.getItem(TOLD_KEY) === '1';
        localStorage.setItem(TOLD_KEY, '1');
      } catch (err) {
        // no storage: it is said again
      }
      if (UI.toast && (info.had || !told)) UI.toast('שאלה אנונימית נשלחת בלי עיצוב, כדי שהוא לא ירמז מי שאל');
      return;
    }
    if (info.open) show(info);
    else hide();
  });

  // ------------------------------------------------- editing a question ---

  let line = null; // our line in the edit form: { id, node, close }
  let lineWait = 0;

  function mayEdit(info) {
    if (!info.uid || info.uid !== UI.myId() || !RW() || !RW().usable('question')) return false;
    return !S || S.on('questionStep') || !QF.isPlain(globalThis.StipsQuestionLook.rawOf(info.id));
  }

  /** What a look has, in a few words. */
  function inWords(look) {
    const T = globalThis.StipsThemes;
    const b = QB.byId(look.border);
    const p = look.pattern && PT.byId(look.pattern.id);
    const th = look.theme && T ? T.THEMES.find((x) => x.id === UI.THEME_IDS[look.theme - 1]) : null;
    return [b && 'מסגרת ' + b.name, p && 'דפוס ' + p.name, th && 'ערכת ' + th.name].filter(Boolean).join(' · ');
  }

  function showLine(info, tries) {
    clearTimeout(lineWait);
    if (line) line.close();
    if (!mayEdit(info)) return;
    const box = [...document.querySelectorAll('app-item-editor form textarea[name="text_content"]')].find((n) => {
      const q = n.form && n.form.querySelector('textarea[name="q"]');
      return q && n.getClientRects().length && (tries > 30 || q.value.trim() === String(info.title).trim());
    });
    if (!box) {
      if ((tries || 0) < 40) lineWait = setTimeout(() => showLine(info, (tries || 0) + 1), 50);
      return;
    }
    const was = QF.normalize(globalThis.StipsQuestionLook.rawOf(info.id) || {});
    let look = was;
    const node = button('stx-qe');
    const pic = el('span', 'stx-qe-pic');
    const words = el('span', 'stx-qe-t');
    const sub = el('small');
    words.append(el('b', '', 'עיצוב השאלה'), sub);
    node.append(pic, words, el('span', 'stx-qe-go', 'שינוי'));
    const render = () => {
      const plain = QF.isPlain(look);
      sub.textContent = (plain ? 'בלי עיצוב' : inWords(look)) + (QF.same(look, was) ? '' : ' (יישמר עם השאלה)');
      node.classList.toggle('stx-qe-new', !QF.same(look, was));
      pic.classList.toggle('stx-qe-none', plain);
      pic.textContent = '';
      UI.setWallpaper(pic, plain ? null : look.pattern, UI.isDark(node), { auto: true });
      if (plain) pic.appendChild(UI.icon('tabTheme'));
      else globalThis.StipsQuestionLook.setBorder(pic, look.border, 0.55);
    };
    node.addEventListener('click', () => {
      const text = () => QF.strip(box.value || '');
      openWindow({
        title: (box.form.querySelector('textarea[name="q"]') || {}).value || info.title,
        look,
        over: (l) => QF.over(text(), l),
        done(next) {
          look = QF.normalize(next || {});
          tell('stx:qedit-look', { id: info.id, look: QF.isPlain(look) ? null : look });
          render();
        },
        back: node,
      });
    });
    box.form.after(node);
    render();
    line = {
      id: info.id,
      node,
      close() {
        line = null;
        if (win) win.close();
        UI.setWallpaper(pic, null);
        node.remove();
      },
    };
  }

  let win = null; // the open window: { node, close }

  /** The choices in a window over the page. o: { title, look, over(look), done(look), back: focus goes back there } */
  function openWindow(o) {
    if (win) win.close();
    let look = o.look;
    let fits = true;
    const back = el('div', 'stx-poll-back stx-qe-back');
    const dlg = el('div', 'stx-poll-dialog stx-qe-dialog');
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-modal', 'true');
    dlg.setAttribute('aria-label', 'עיצוב השאלה');
    const foot = el('div', 'stx-poll-dfoot');
    const cancel = button('stx-poll-btn stx-qe-cancel', 'ביטול');
    const ok = button('stx-poll-btn stx-poll-save', 'אישור');
    foot.append(cancel, ok);
    const d = designer({
      title: o.title,
      look,
      over: o.over,
      overNote: (n) => 'הפירוט ארוך מדי בשביל עיצוב. צריך לקצר אותו ב-' + n + ' תווים, או לבחור "בלי עיצוב".',
      onLook(next, room) {
        look = next;
        fits = room;
        ok.disabled = !fits;
      },
    });
    const scroll = el('div', 'stx-qe-body');
    scroll.appendChild(d.node);
    dlg.append(scroll, foot);
    back.appendChild(dlg);
    const close = () => {
      if (!win) return;
      win = null;
      document.removeEventListener('keydown', onKey, true);
      d.stop();
      back.classList.remove('stx-show');
      document.documentElement.classList.remove('stx-poll-lock');
      setTimeout(() => back.remove(), 180);
      if (o.back && o.back.isConnected) o.back.focus({ preventScroll: true });
    };
    const onKey = (e) => {
      if (document.querySelector('.stx-rw-back')) return; // the flower path is open over it
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close();
      } else if (e.key === 'Tab') {
        const f = [...dlg.querySelectorAll('button:not([disabled])')].filter((n) => n.offsetParent !== null);
        const at = f.indexOf(document.activeElement);
        if (e.shiftKey ? at <= 0 : at === f.length - 1) {
          e.preventDefault();
          f[e.shiftKey ? f.length - 1 : 0].focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);
    cancel.addEventListener('click', close);
    ok.addEventListener('click', () => {
      const chosen = look;
      close();
      o.done(chosen);
    });
    back.addEventListener('mousedown', (e) => (back.__down = e.target === back));
    back.addEventListener('click', (e) => e.target === back && back.__down && close());
    win = { node: back, close };
    document.body.appendChild(back);
    document.documentElement.classList.add('stx-poll-lock');
    d.render();
    requestAnimationFrame(() => back.classList.add('stx-show'));
    cancel.focus({ preventScroll: true });
  }

  window.addEventListener('stx:qedit', (e) => {
    let info = null;
    try {
      info = JSON.parse(String(e.detail));
    } catch (err) {
      return;
    }
    if (!info) return;
    if (info.open) showLine(info, 0);
    else {
      clearTimeout(lineWait);
      if (line && line.id === info.id) line.close();
    }
  });

  // the form closed with our step (or our line) open in it
  new MutationObserver(() => {
    if (open && !open.node.isConnected) hide();
    if (line && !line.node.isConnected) line.close();
  }).observe(document.documentElement, { childList: true, subtree: true });

  globalThis.StipsQuestionStep = { picker, previewOf };
})();
