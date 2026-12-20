/*
 * Stips++ — saving this device's settings to your Stips account, and restoring
 * them on any other device (the page "שמירה ושחזור" in the settings screen).
 *
 * Everything here is done only when you ask: nothing is saved, restored or
 * applied by itself. The configurations live in your profile description,
 * invisible, next to your profile look; the page hook reads and writes them
 * (page-hook.js, sync-format.js), here is only the screen:
 *
 *   - "המכשיר הזה": save it, update its saved copy, or save it again as new
 *   - every saved configuration: what is different from this device, restore
 *     all of it or only what you pick (with undo), rename, delete
 *
 * Settings this device has no use for (the app's own settings on a computer)
 * and settings from a newer Stips++ are shown as such and never applied, and
 * updating a configuration never drops them.
 *
 *   StipsSync.open(dialog)   draw the page over the settings screen
 *   StipsSync.popView()      the phone's back button: close it (true if it was open)
 *   StipsSync.hint(fn)       fn(text) with a short line for the settings row
 */
(function () {
  'use strict';
  if (window.top !== window) return;
  if (globalThis.StipsSync) return;
  const S = globalThis.StipsSettings;
  const SF = globalThis.StipsSyncFormat;
  if (!S || !SF) return;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ico = (name, cls) => `<span class="material-icons${cls ? ' ' + cls : ''}" aria-hidden="true">${name}</span>`;

  // ------------------------------------------------------------ device ---

  const HOST = () => (globalThis.StipsPlusHost && globalThis.StipsPlusHost.kind) || 'extension';
  const IS_APP = () => HOST() === 'app';
  function device() {
    const ua = navigator.userAgent || '';
    let phone = false;
    try {
      phone = /Android|iPhone|iPod|Mobile/i.test(ua) || matchMedia('(hover: none) and (pointer: coarse)').matches;
    } catch (e) {
      /* a computer */
    }
    const kind = HOST() === 'app' ? 'app' : HOST() === 'userscript' ? 'userscript' : 'extension';
    const browser =
      kind === 'app' ? 'chrome'
        : /SamsungBrowser/i.test(ua) ? 'samsung'
          : /OPR\/|Opera/i.test(ua) ? 'opera'
            : /Edg(A|iOS)?\//i.test(ua) ? 'edge'
              : /Firefox|FxiOS/i.test(ua) ? 'firefox'
                : /Chrome|CriOS|Chromium/i.test(ua) ? 'chrome'
                  : /Safari/i.test(ua) ? 'safari'
                    : 'other';
    return SF.normPlat({ kind, phone: kind === 'app' || phone, browser });
  }
  const platIcon = (p) => (p.kind === 'app' ? 'phone_android' : p.phone ? 'smartphone' : 'laptop');
  const nameOf = (c) => c.name || SF.platName(c.plat);

  /** This device's settings, as they would be saved. */
  function mine() {
    const me = device();
    return SF.fromSettings((k) => {
      const s = SF.BY_KEY.get(k);
      if (s && s.app && !IS_APP()) return undefined;
      return S.get(k);
    }, me.phone);
  }

  // what a configuration would set here: [{ s, now, then, ok, why }]
  function differences(c) {
    const out = [];
    for (const s of SF.SETTINGS) {
      if (!S.DEFS[s.key]) continue;
      const then = SF.valueOf(c.values, s, c.plat.phone, S.defaultOf(s.key));
      const now = S.get(s.key);
      if (then === undefined) {
        out.push({ s, now, then, ok: false, why: 'newer' });
        continue;
      }
      if (then === now) continue;
      if (s.app && !IS_APP()) {
        // only worth a word if the configuration actually changed it
        if (c.values.has(s.id)) out.push({ s, now, then, ok: false, why: 'app' });
        continue;
      }
      out.push({ s, now, then, ok: true });
    }
    return out;
  }
  const unknownCount = (c) => Array.from(c.values.keys()).filter((id) => !SF.BY_ID.has(id)).length;

  // the settings screen's own titles and labels (settings-ui.js)
  function rowInfo(key) {
    const UI = globalThis.StipsSettingsUi;
    if (UI && UI.SECTIONS) {
      for (const sec of UI.SECTIONS) {
        for (const r of sec.rows) if (r[0] === key) return { icon: r[1], title: r[2], choices: r[4] && r[4].choices ? r[4].choices : null, section: sec.title };
      }
    }
    return { icon: 'tune', title: key, choices: null, section: '' };
  }
  function label(key, v) {
    if (typeof v === 'boolean') return v ? 'פועל' : 'כבוי';
    if (key === 'theme') {
      const T = globalThis.StipsThemes;
      const t = T && T.THEMES && T.THEMES.find((x) => x.id === v);
      return t ? t.name : String(v);
    }
    const info = rowInfo(key);
    const c = info.choices && info.choices.find((x) => x[0] === v);
    return c ? c[1] : String(v);
  }

  function when(day) {
    const d = SF.today() - day;
    if (d <= 0) return 'היום';
    if (d === 1) return 'אתמול';
    if (d === 2) return 'שלשום';
    if (d < 7) return 'לפני ' + d + ' ימים';
    if (d < 14) return 'לפני שבוע';
    if (d < 31) return 'לפני ' + Math.floor(d / 7) + ' שבועות';
    if (d < 61) return 'לפני חודש';
    if (d < 365) return 'לפני ' + Math.floor(d / 30) + ' חודשים';
    return new Date(SF.dayToTime(day)).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  const many = (n, one, more) => (n === 1 ? one : n + ' ' + more);

  // ------------------------------------------------------------ bridge ---

  let reqN = 0;
  const waiting = new Map();
  window.addEventListener('stx:sync-done', (e) => {
    let d = null;
    try {
      d = JSON.parse(String(e.detail));
    } catch (err) {
      return;
    }
    const w = d && waiting.get(d.req);
    if (!w) return;
    waiting.delete(d.req);
    if (d.ok) w.ok(d.state);
    else w.bad(new Error(d.error || 'save'));
  });
  function ask(op, args) {
    return new Promise((ok, bad) => {
      const req = 'sync' + Date.now().toString(36) + ++reqN;
      waiting.set(req, { ok, bad });
      window.dispatchEvent(new CustomEvent('stx:sync', { detail: JSON.stringify({ req, op, args: args || {} }) }));
      setTimeout(() => {
        if (!waiting.has(req)) return;
        waiting.delete(req);
        bad(new Error('timeout'));
      }, 30000);
    });
  }

  // which saved configuration is this device's (kept here, per account)
  const LINK = 'stipsPlusSyncLink';
  function readLink(me) {
    try {
      const all = JSON.parse(localStorage.getItem(LINK) || '{}') || {};
      return all[me] || null;
    } catch (e) {
      return null;
    }
  }
  function writeLink(me, id) {
    try {
      const all = JSON.parse(localStorage.getItem(LINK) || '{}') || {};
      if (id == null) delete all[me];
      else all[me] = { id, plat: device() };
      localStorage.setItem(LINK, JSON.stringify(all));
    } catch (e) {
      /* then it is just not marked */
    }
  }

  const ERRORS = {
    signin: 'צריך להתחבר לסטיפס כדי לשמור הגדרות בחשבון',
    too_long: 'אין מקום לשמירה נוספת בחשבון. אפשר למחוק שמירה ישנה, או לקצר את התיאור בפרופיל',
    full: 'אפשר לשמור עד 24 מכשירים. אפשר למחוק שמירה ישנה ולנסות שוב',
    newer: 'השמירות נוצרו בגרסה חדשה יותר של סטיפס++. כדי לשנות אותן צריך לעדכן',
    corrupt: 'השמירות בחשבון נפגמו',
    gone: 'השמירה הזו כבר נמחקה במכשיר אחר',
    busy: 'השמירות השתנו בזמן הזה במכשיר אחר. כדאי לנסות שוב',
  };
  const errText = (e) => ERRORS[e && e.message] || 'לא הצלחתי להגיע לסטיפס. כדאי לבדוק את החיבור ולנסות שוב';

  // ------------------------------------------------------------- state ---

  let state = null; // { me, status, configs, used, room }
  let view = null;
  let under = [];
  let open_ = null; // the configuration that is open
  let picked = null; // Set of keys picked for restoring (null = all)
  let mode = null; // { kind: 'rename' | 'delete', id }
  let busy = '';
  let loadErr = null;
  const hints = new Set();

  function take(st) {
    const store = st.store ? SF.fromJson(st.store) : { configs: [] };
    state = { me: st.me, status: st.status, configs: store.configs, used: st.used, room: st.room };
    const link = readLink(st.me);
    if (link && (!state.configs.some((c) => c.id === link.id) || (state.status === 'ok' && !SF.samePlat(SF.normPlat(link.plat), device())))) {
      if (state.status === 'ok' || state.status === 'none') writeLink(st.me, null);
    }
    tellHints();
  }
  const linked = () => {
    if (!state) return null;
    const l = readLink(state.me);
    return l ? state.configs.find((c) => c.id === l.id) || null : null;
  };

  window.addEventListener('stx:sync-state', (e) => {
    try {
      take(JSON.parse(String(e.detail)));
      if (view) draw();
    } catch (err) {
      /* ignore */
    }
  });

  function hintText() {
    if (!state || state.status === 'none' || !state.configs.length) return 'שומרים כאן את ההגדרות, ומשחזרים בכל מכשיר';
    const n = state.configs.length;
    const l = linked();
    return many(n, 'שמירה אחת בחשבון', 'שמירות בחשבון') + (l ? ' · המכשיר הזה נשמר ' + when(l.day) : '');
  }
  function tellHints() {
    const t = hintText();
    hints.forEach((fn) => {
      try {
        fn(t);
      } catch (e) {
        /* gone */
      }
    });
  }
  function hint(fn) {
    hints.add(fn);
    fn(hintText());
    if (!state) ask('get').then(take, () => {});
    return () => hints.delete(fn);
  }

  // -------------------------------------------------------------- view ---

  function open(dialog) {
    if (view && view.isConnected) return;
    view = document.createElement('div');
    view.className = 'stx-sy';
    view.setAttribute('role', 'region');
    view.setAttribute('aria-labelledby', 'stx-sy-h');
    view.innerHTML =
      '<div class="stx-s-bar">' +
      '<button type="button" class="stx-s-back stx-sy-back" aria-label="חזרה להגדרות">' + ico('arrow_forward') + '</button>' +
      '<h2 id="stx-sy-h">שמירה ושחזור הגדרות</h2>' +
      '</div>' +
      '<div class="stx-sy-body" tabindex="-1"></div>' +
      '<div class="stx-sy-snack" role="status" aria-live="polite"></div>';
    dialog.appendChild(view);
    // what is under it can't be reached by Tab or a screen reader meanwhile
    under = Array.from(dialog.children).filter((n) => n !== view && !n.classList.contains('stx-s-reload'));
    under.forEach((n) => (n.inert = true));
    open_ = null;
    picked = null;
    mode = null;
    loadErr = null;
    view.addEventListener('click', onClick);
    view.addEventListener('change', onChange);
    view.addEventListener('keydown', onKey);
    draw();
    const v = view;
    requestAnimationFrame(() => {
      if (view !== v) return; // closed before its first frame (a quick back)
      v.classList.add('stx-sy-in');
      v.querySelector('.stx-sy-back').focus({ preventScroll: true });
    });
    try {
      history.pushState(Object.assign({}, history.state, { stxSync: true }), '');
    } catch (e) {
      /* fine without */
    }
    refresh();
  }

  function shut() {
    if (!view) return;
    const v = view;
    view = null;
    under.forEach((n) => (n.inert = false));
    under = [];
    v.classList.remove('stx-sy-in');
    setTimeout(() => v.remove(), 220);
    const row = document.querySelector('[data-act="sync"]');
    if (row) row.focus({ preventScroll: true });
  }
  /** The back arrow: through history, so the phone's back button and the arrow are one way. */
  function back() {
    if (history.state && history.state.stxSync) history.back();
    else shut();
  }
  function popView() {
    if (!view) return false;
    shut();
    return true;
  }

  function refresh() {
    loadErr = null;
    if (!state) draw();
    return ask('get').then(
      (st) => {
        take(st);
        if (view) draw();
      },
      (e) => {
        loadErr = e;
        if (view) draw();
      }
    );
  }

  let snackTimer = 0;
  let undo = null;
  function snack(text, undoFn) {
    if (!view) return;
    const box = view.querySelector('.stx-sy-snack');
    undo = undoFn || null;
    box.innerHTML = `<span>${esc(text)}</span>` + (undo ? '<button type="button" data-act="undo">ביטול</button>' : '');
    box.classList.remove('stx-sy-snack-in');
    void box.offsetWidth;
    box.classList.add('stx-sy-snack-in');
    clearTimeout(snackTimer);
    snackTimer = setTimeout(() => box.classList.remove('stx-sy-snack-in'), undo ? 7000 : 3200);
  }

  // ------------------------------------------------------------ drawing ---

  function draw() {
    if (!view) return;
    const body = view.querySelector('.stx-sy-body');
    const keepScroll = body.scrollTop;
    const focusId = document.activeElement && view.contains(document.activeElement) ? document.activeElement.getAttribute('data-focus') : null;
    body.innerHTML = content();
    body.scrollTop = keepScroll;
    if (focusId) {
      const f = body.querySelector(`[data-focus="${focusId}"]`);
      if (f) f.focus({ preventScroll: true });
    }
    const input = body.querySelector('.stx-sy-rename input');
    if (input && document.activeElement !== input) {
      input.focus();
      input.select();
    }
  }

  function content() {
    if (!state && !loadErr) return skeleton();
    if (loadErr && !state) {
      if (loadErr.message === 'signin') return empty('account_circle', 'צריך להתחבר', ERRORS.signin, '');
      return empty('cloud_off', 'לא הצלחתי לטעון את השמירות', errText(loadErr), '<button type="button" class="stx-sy-btn stx-sy-pri" data-act="retry" data-focus="retry">לנסות שוב</button>');
    }
    let h = thisDevice();
    if (state.status === 'unsupported') h += banner('system_update', ERRORS.newer, '');
    else if (state.status === 'corrupt') h += banner('report', 'השמירות בחשבון נפגמו ואי אפשר לקרוא אותן. ההגדרות במכשיר הזה לא השתנו.', '<button type="button" class="stx-sy-btn" data-act="clear" data-focus="clear">ניקוי השמירות</button>');
    if (state.status === 'ok' && state.configs.length) {
      const list = state.configs.slice().sort((a, b) => b.day - a.day || b.id - a.id);
      h += `<h3 class="stx-sy-h3">שמורות בחשבון <span>${list.length}</span></h3>`;
      h += '<div class="stx-sy-list">' + list.map(card).join('') + '</div>';
    } else if (state.status === 'none' || (state.status === 'ok' && !state.configs.length)) {
      h += empty('devices', 'עוד אין הגדרות שמורות', 'שומרים בחשבון הסטיפס את ההגדרות של המכשיר, ומשחזרים אותן בכל מכשיר אחר: מחשב, טלפון או האפליקציה.', '');
    }
    h += '<p class="stx-sy-foot">' + ico('lock_outline') + '<span>רק הגדרות סטיפס++ נשמרות, בלי סיסמאות ובלי פרטים אישיים. שום דבר לא נשמר או משתנה לבד: רק כשבוחרים לשמור או לשחזר.</span></p>';
    return h;
  }

  function skeleton() {
    return '<div class="stx-sy-skel" aria-busy="true" aria-label="טוען"><i></i><i></i><i></i></div>';
  }
  function empty(icon, title, text, action) {
    return `<div class="stx-sy-empty"><div class="stx-sy-art">${ico(icon)}</div><h4>${esc(title)}</h4><p>${esc(text)}</p>${action}</div>`;
  }
  function banner(icon, text, action) {
    return `<div class="stx-sy-banner">${ico(icon)}<span>${esc(text)}</span>${action}</div>`;
  }

  function thisDevice() {
    const me = device();
    const l = state && state.status === 'ok' ? linked() : null;
    const now = mine();
    const changed = now.size;
    let sub;
    let actions;
    const canWrite = state && (state.status === 'ok' || state.status === 'none');
    if (l) {
      const diff = differences(l).filter((d) => d.ok).length;
      const same = diff === 0;
      sub = `שמור בשם <b>${esc(nameOf(l))}</b> · עודכן ${esc(when(l.day))}` + (same ? '' : ' · <em>יש שינויים שלא נשמרו</em>');
      actions =
        `<button type="button" class="stx-sy-btn stx-sy-pri" data-act="update" data-id="${l.id}" data-focus="update"${same || !canWrite ? ' disabled' : ''}>${same ? ico('check') + 'הכל שמור' : ico('cloud_upload') + 'עדכון השמירה'}</button>` +
        `<button type="button" class="stx-sy-btn" data-act="save" data-focus="save-new"${canWrite ? '' : ' disabled'}>שמירה כחדשה</button>`;
    } else {
      sub = 'ההגדרות של המכשיר הזה עוד לא שמורות בחשבון';
      actions = `<button type="button" class="stx-sy-btn stx-sy-pri" data-act="save" data-focus="save"${canWrite ? '' : ' disabled'}>${ico('cloud_upload')}שמירה בחשבון</button>`;
    }
    return (
      `<section class="stx-sy-me${busy === 'save' || busy === 'update' ? ' stx-sy-busy' : ''}">` +
      `<div class="stx-sy-me-top"><span class="stx-sy-dev">${ico(platIcon(me))}</span>` +
      `<span class="stx-sy-me-txt"><span class="stx-sy-tag">המכשיר הזה</span><b class="stx-sy-me-name">${esc(SF.platName(me))}</b>` +
      `<span class="stx-sy-sub">${sub}</span>` +
      `<span class="stx-sy-sub stx-sy-faint">${changed ? many(changed, 'הגדרה אחת שונתה', 'הגדרות שונו') + ' מברירת המחדל' : 'כל ההגדרות בברירת המחדל'}</span></span></div>` +
      `<div class="stx-sy-actions">${actions}</div></section>`
    );
  }

  function card(c) {
    const isOpen = open_ === c.id;
    const l = linked();
    const isMe = l && l.id === c.id;
    const diffs = differences(c);
    const ok = diffs.filter((d) => d.ok);
    const unk = unknownCount(c);
    const renaming = mode && mode.kind === 'rename' && mode.id === c.id;
    const deleting = mode && mode.kind === 'delete' && mode.id === c.id;
    const title = renaming
      ? `<span class="stx-sy-rename"><input type="text" maxlength="${SF.NAME_MAX}" value="${esc(c.name || '')}" placeholder="${esc(SF.platName(c.plat))}" aria-label="שם חדש" data-id="${c.id}"></span>`
      : `<b class="stx-sy-name">${esc(nameOf(c))}</b>`;
    const meta = `${esc(c.name ? SF.platName(c.plat) + ' · ' : '')}${esc(when(c.day))}`;
    let summary;
    if (state.status !== 'ok') summary = '';
    else if (!ok.length) summary = `<span class="stx-sy-same">${ico('check_circle')}זהה למכשיר הזה</span>`;
    else summary = `<span class="stx-sy-count">${many(ok.length, 'הבדל אחד', 'הבדלים')}</span>`;
    let h =
      `<article class="stx-sy-card${isOpen ? ' stx-sy-open' : ''}${isMe ? ' stx-sy-mine' : ''}${busy === 'c' + c.id ? ' stx-sy-busy' : ''}" data-id="${c.id}">` +
      `<div class="stx-sy-head"${renaming ? '' : ` role="button" tabindex="0" aria-expanded="${isOpen}" data-act="toggle" data-id="${c.id}" data-focus="t${c.id}"`}>` +
      `<span class="stx-sy-dev">${ico(platIcon(c.plat))}</span>` +
      `<span class="stx-sy-txt">${title}<span class="stx-sy-meta">${meta}${isMe ? ' · <span class="stx-sy-tag">המכשיר הזה</span>' : ''}</span></span>` +
      (renaming ? '' : summary + ico('expand_more', 'stx-sy-chev')) +
      '</div>';
    if (renaming) {
      h += `<div class="stx-sy-actions stx-sy-inline"><button type="button" class="stx-sy-btn stx-sy-pri" data-act="rename-ok" data-id="${c.id}">שמירת השם</button><button type="button" class="stx-sy-btn" data-act="cancel">ביטול</button></div>`;
    }
    h += `<div class="stx-sy-more"><div class="stx-sy-more-in">`;
    if (isOpen && !renaming) {
      if (deleting) {
        h += `<div class="stx-sy-confirm" role="alertdialog" aria-label="מחיקה">${ico('delete_outline')}<span>למחוק את <b>${esc(nameOf(c))}</b> מהחשבון? ההגדרות במכשירים לא ישתנו.</span>` +
          `<button type="button" class="stx-sy-btn stx-sy-danger" data-act="delete-ok" data-id="${c.id}" data-focus="del-ok">מחיקה</button><button type="button" class="stx-sy-btn" data-act="cancel" data-focus="del-no">ביטול</button></div>`;
      } else {
        h += diffList(c, diffs, unk);
        const sel = picked ? ok.filter((d) => picked.has(d.s.key)).length : ok.length;
        h += '<div class="stx-sy-actions">';
        if (ok.length) {
          const all = sel === ok.length;
          h += `<button type="button" class="stx-sy-btn stx-sy-pri" data-act="restore" data-id="${c.id}" data-focus="restore"${sel ? '' : ' disabled'}>${ico('settings_backup_restore')}${all ? 'שחזור הכל' : 'שחזור ' + many(sel, 'הגדרה אחת', 'הגדרות')}</button>`;
        }
        if (!isMe && state.status === 'ok') h += `<button type="button" class="stx-sy-btn" data-act="update" data-id="${c.id}" title="לשמור כאן את ההגדרות של המכשיר הזה">החלפה בהגדרות של המכשיר הזה</button>`;
        if (state.status === 'ok') {
          h += `<span class="stx-sy-grow"></span><button type="button" class="stx-sy-icon" data-act="rename" data-id="${c.id}" aria-label="שינוי שם" title="שינוי שם">${ico('edit')}</button>`;
          h += `<button type="button" class="stx-sy-icon stx-sy-icon-del" data-act="delete" data-id="${c.id}" aria-label="מחיקה" title="מחיקה">${ico('delete_outline')}</button>`;
        }
        h += '</div>';
      }
    }
    h += '</div></div></article>';
    return h;
  }

  function diffList(c, diffs, unk) {
    const ok = diffs.filter((d) => d.ok);
    const no = diffs.filter((d) => !d.ok);
    let h = '';
    if (!ok.length && !no.length && !unk) return '<p class="stx-sy-note">' + ico('check_circle') + 'ההגדרות כאן זהות לשמירה הזו. אין מה לשחזר.</p>';
    if (ok.length) {
      const allOn = !picked || ok.every((d) => picked.has(d.s.key));
      h += `<div class="stx-sy-dhead"><span>מה ישתנה במכשיר הזה</span>` +
        (ok.length > 1 ? `<button type="button" class="stx-sy-link" data-act="pick-all" data-focus="pick-all">${allOn ? 'ניקוי הבחירה' : 'בחירת הכל'}</button>` : '') + '</div>';
      h += '<ul class="stx-sy-diff">';
      for (const d of ok) {
        const info = rowInfo(d.s.key);
        const on = !picked || picked.has(d.s.key);
        h += `<li><label class="stx-sy-ditem${on ? '' : ' stx-sy-off'}">` +
          `<input type="checkbox" data-key="${d.s.key}"${on ? ' checked' : ''}><span class="stx-sy-box">${ico('check')}</span>` +
          `${ico(info.icon, 'stx-sy-dico')}<span class="stx-sy-dtitle">${esc(info.title)}</span>` +
          `<span class="stx-sy-dval"><s>${esc(label(d.s.key, d.now))}</s>${ico('arrow_back', 'stx-sy-arrow')}<b>${esc(label(d.s.key, d.then))}</b></span></label></li>`;
      }
      h += '</ul>';
    }
    const app = no.filter((d) => d.why === 'app');
    const newer = no.filter((d) => d.why === 'newer').length + unk;
    if (app.length) h += `<p class="stx-sy-note">${ico('phone_android')}${esc(many(app.length, 'הגדרה אחת שייכת', 'הגדרות שייכות'))} לאפליקציה בלבד ${app.length === 1 ? 'ולא תשוחזר' : 'ולא ישוחזרו'} כאן: ${esc(app.map((d) => rowInfo(d.s.key).title).join(', '))}. ${app.length === 1 ? 'היא נשמרת' : 'הן נשמרות'} בחשבון כמו שהן.</p>`;
    if (newer) h += `<p class="stx-sy-note">${ico('new_releases')}${esc(many(newer, 'הגדרה אחת', 'הגדרות'))} מגרסה חדשה יותר של סטיפס++. ${newer === 1 ? 'היא נשמרת' : 'הן נשמרות'} בחשבון, ותשוחזרנה אחרי עדכון.</p>`;
    return h;
  }

  // ------------------------------------------------------------ actions ---

  function onKey(e) {
    if (e.key === 'Escape') {
      if (mode) {
        e.stopPropagation();
        mode = null;
        draw();
        return;
      }
      e.stopPropagation();
      back();
      return;
    }
    if (e.key === 'Enter' && e.target.matches('.stx-sy-rename input')) {
      e.preventDefault();
      rename(Number(e.target.dataset.id), e.target.value);
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.stx-sy-head[role="button"]')) {
      e.preventDefault();
      e.target.click();
    }
  }

  function onChange(e) {
    const box = e.target.closest('input[type="checkbox"][data-key]');
    if (!box) return;
    const c = state.configs.find((x) => x.id === open_);
    if (!c) return;
    const ok = differences(c).filter((d) => d.ok).map((d) => d.s.key);
    if (!picked) picked = new Set(ok);
    if (box.checked) picked.add(box.dataset.key);
    else picked.delete(box.dataset.key);
    box.closest('.stx-sy-ditem').setAttribute('data-focus', 'k' + box.dataset.key);
    box.setAttribute('data-focus', 'k' + box.dataset.key);
    draw();
  }

  function onClick(e) {
    if (e.target.closest('.stx-sy-back')) return back();
    const a = e.target.closest('[data-act]');
    if (!a || a.disabled) return;
    const id = a.dataset.id != null ? Number(a.dataset.id) : null;
    const act = a.dataset.act;
    if (act === 'retry') return refresh();
    if (act === 'undo') {
      const fn = undo;
      undo = null;
      view.querySelector('.stx-sy-snack').classList.remove('stx-sy-snack-in');
      if (fn) fn();
      return;
    }
    if (act === 'toggle') {
      open_ = open_ === id ? null : id;
      picked = null;
      mode = null;
      draw();
      if (open_ != null) {
        const el = view.querySelector(`.stx-sy-card[data-id="${id}"]`);
        if (el) setTimeout(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
      }
      return;
    }
    if (act === 'pick-all') {
      const c = state.configs.find((x) => x.id === open_);
      const ok = differences(c).filter((d) => d.ok).map((d) => d.s.key);
      const allOn = !picked || ok.every((k) => picked.has(k));
      picked = allOn ? new Set() : null;
      draw();
      return;
    }
    if (act === 'cancel') {
      mode = null;
      draw();
      return;
    }
    if (act === 'rename') {
      mode = { kind: 'rename', id };
      draw();
      return;
    }
    if (act === 'rename-ok') {
      const input = view.querySelector('.stx-sy-rename input');
      rename(id, input ? input.value : '');
      return;
    }
    if (act === 'delete') {
      mode = { kind: 'delete', id };
      draw();
      const ok = view.querySelector('[data-act="delete-ok"]');
      if (ok) ok.focus({ preventScroll: true });
      return;
    }
    if (act === 'delete-ok') return remove(id);
    if (act === 'save') return save();
    if (act === 'update') return update(id);
    if (act === 'restore') return restore(id);
    if (act === 'clear') {
      if (window.confirm('לנקות את השמירות שנפגמו? ההגדרות במכשיר הזה לא ישתנו.')) run('clear', {}, 'clear', () => snack('השמירות נוקו'));
    }
  }

  function run(op, args, tag, done) {
    if (busy) return Promise.resolve();
    busy = tag;
    draw();
    return ask(op, args).then(
      (st) => {
        busy = '';
        take(st);
        if (done) done(st);
        draw();
      },
      (e) => {
        busy = '';
        if (e.message === 'gone' || e.message === 'busy') refresh();
        draw();
        snack(errText(e));
      }
    );
  }

  const values = () => Array.from(mine().entries());

  function save() {
    run('save', { plat: device(), values: values() }, 'save', (st) => {
      writeLink(st.me, st.id);
      open_ = null;
      snack('ההגדרות של המכשיר הזה נשמרו בחשבון');
    });
  }
  function update(id) {
    const c = state.configs.find((x) => x.id === id);
    run('update', { id, plat: device(), values: values() }, id === (linked() || {}).id ? 'update' : 'c' + id, (st) => {
      writeLink(st.me, id);
      snack(c ? `"${nameOf(c)}" עודכנה עם ההגדרות של המכשיר הזה` : 'עודכן');
    });
  }
  function rename(id, name) {
    mode = null;
    const c = state.configs.find((x) => x.id === id);
    const clean = SF.cleanName(name);
    if (c && (clean || null) === (c.name || null)) return draw();
    run('rename', { id, name: clean }, 'c' + id, () => snack('השם נשמר'));
  }
  function remove(id) {
    const c = state.configs.find((x) => x.id === id);
    mode = null;
    run('delete', { id }, 'c' + id, (st) => {
      if ((readLink(st.me) || {}).id === id) writeLink(st.me, null);
      open_ = null;
      snack(c ? `"${nameOf(c)}" נמחקה מהחשבון` : 'נמחקה');
    });
  }

  function restore(id) {
    const c = state.configs.find((x) => x.id === id);
    if (!c) return;
    const todo = differences(c).filter((d) => d.ok && (!picked || picked.has(d.s.key)));
    if (!todo.length) return;
    const before = todo.map((d) => [d.s.key, S.get(d.s.key)]);
    for (const d of todo) S.set(d.s.key, d.then);
    picked = null;
    draw();
    snack(`${many(todo.length, 'הגדרה אחת שוחזרה', 'הגדרות שוחזרו')} מ"${nameOf(c)}"`, () => {
      for (const [k, v] of before) S.set(k, v);
      draw();
      snack('השחזור בוטל');
    });
  }

  // the screen follows the settings (a restore, or a change in another tab)
  S.watch('*', () => {
    if (view) draw();
  });

  globalThis.StipsSync = { open, popView, hint, isOpen: () => !!view, _device: device, _differences: differences };
})();
