/*
 * Stips++ — threaded replies ("תגובה לתגובה").
 *
 * Reads the "^" markers people already use, nests each reply under the answer
 * it points to and collapses the replies TikTok-style. The reply button writes
 * the same "^" marker, so users without the extension still understand it.
 *
 * The site is an Angular app. We never move Angular's nodes: the answer list
 * is already a flex column, so we only set CSS `order`, indentation and
 * hide/show classes, and add a few small elements of our own.
 */
(function () {
  'use strict';

  const M = globalThis.StipsMarkers;
  if (!M || globalThis.__stipsPlusThreads) return;
  globalThis.__stipsPlusThreads = true;

  const LIST_SEL = 'app-item-screen app-item-list';
  const MAX_INDENT = 3; // deeper replies stay at this indent

  // Material "reply" icon, the same icon set as the site's vote arrows.
  const ICON_REPLY =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z"/></svg>';
  const ICON_DOWN =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z"/></svg>';
  const ICON_UP =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7.4 15.4 12 10.8l4.6 4.6L18 14l-6-6-6 6z"/></svg>';
  const ICON_CLOSE =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>';

  // ---------------------------------------------------------------- state ---

  /** askId|answerKey -> number of direct replies shown (absent = collapsed) */
  const expanded = new Map();
  /** section element -> { html (original), text, shown (html we left in the DOM) } */
  const originals = new WeakMap();
  /**
   * app-item -> { orig, name, raw, key }: what an answer said when it was last
   * on screen. While you edit an answer Stips takes its text (and name) off the
   * page and shows a form instead: without this a reply lost its "^" for that
   * time and jumped out of its thread, to where the plain site would show it.
   */
  const lastKnown = new WeakMap();
  /** list element -> { sig, toggles: Map(key -> element) } */
  const listState = new WeakMap();
  /** The reply being written, or null. */
  let reply = null;
  /** Set when a reply was sent, to open its thread once it shows up. */
  let pendingSent = null;
  /** Set when any answer was sent from this page, so it isn't flagged as new. */
  let pendingOwn = null;
  /**
   * Other Stips++ features (mentions) hook into rendering here:
   * { listRead(list, nodes, aid), decorateHtml(node, html) -> html, version() }
   */
  const plugins = [];

  // ----------------------------------------------------------- seen store ---
  //
  // Per question we remember a short hash of every answer the user has seen.
  // Top-level answers count as seen when shown (as on the plain site). Replies
  // count as seen only once their thread is actually opened, so a reply hidden
  // under "הצג תגובות" stays flagged as new until the user looks at it.

  const SEEN_KEY = 'stipsPlusSeen';
  const MAX_QUESTIONS = 500;
  const hasExtStorage = !!(globalThis.chrome && chrome.storage && chrome.storage.local);
  /** { [askId]: { t: lastVisit, h: [hash, ...] } }, null until loaded */
  let seenDb = null;
  const seenSets = new Map(); // askId -> Set(hash)
  const sessionNew = new Set(); // askId|key shown with the "new" mark in this visit to the question
  let seenVersion = 0;

  function loadSeen() {
    const done = (db) => {
      seenDb = db && typeof db === 'object' ? db : {};
      seenVersion++;
      schedule();
    };
    try {
      if (hasExtStorage) chrome.storage.local.get(SEEN_KEY, (r) => done(r && r[SEEN_KEY]));
      else done(JSON.parse(localStorage.getItem(SEEN_KEY) || '{}'));
    } catch (e) {
      done({});
    }
  }

  let saveTimer = 0;
  function saveSeen() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const ids = Object.keys(seenDb);
      if (ids.length > MAX_QUESTIONS) {
        ids.sort((a, b) => seenDb[a].t - seenDb[b].t)
          .slice(0, ids.length - MAX_QUESTIONS)
          .forEach((id) => { delete seenDb[id]; seenSets.delete(id); });
      }
      try {
        if (hasExtStorage) chrome.storage.local.set({ [SEEN_KEY]: seenDb });
        else localStorage.setItem(SEEN_KEY, JSON.stringify(seenDb));
      } catch (e) {
        // storage full or blocked: "new" marks just won't persist
      }
    }, 400);
  }

  /** The seen set of a question; undefined on the first visit, null before loading. */
  function seenSetFor(aid) {
    if (!seenDb || !aid) return null;
    let s = seenSets.get(aid);
    if (!s) {
      const rec = seenDb[aid];
      if (!rec) return undefined;
      s = new Set(rec.h);
      seenSets.set(aid, s);
    }
    return s;
  }

  function markSeen(aid, hashes) {
    if (!seenDb || !aid) return;
    let s = seenSets.get(aid);
    if (!s) {
      s = new Set(seenDb[aid] ? seenDb[aid].h : []);
      seenSets.set(aid, s);
    }
    let changed = !seenDb[aid];
    for (const h of hashes) {
      if (!s.has(h)) {
        s.add(h);
        changed = true;
      }
    }
    if (changed) {
      seenDb[aid] = { t: Date.now(), h: Array.from(s) };
      saveSeen();
    }
  }

  // Another tab saw answers: merge them, so this tab doesn't save an older list.
  if (hasExtStorage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes[SEEN_KEY] || !seenDb) return;
      const other = changes[SEEN_KEY].newValue || {};
      for (const id of Object.keys(other)) {
        const s = seenSets.get(id);
        if (s) other[id].h.forEach((h) => s.add(h));
        seenDb[id] = s ? { t: Math.max(other[id].t, (seenDb[id] && seenDb[id].t) || 0), h: Array.from(s) } : other[id];
      }
    });
  }

  /** Short FNV-1a hash of an answer key. */
  function hashKey(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(36);
  }

  function newLabel(n) {
    return n === 1 ? 'חדשה' : n + ' חדשות';
  }

  // -------------------------------------------------------------- helpers ---

  function askId() {
    const m = location.pathname.match(/\/ask\/(\d+)/);
    return m ? m[1] : '';
  }

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function sectionOf(item) {
    return item.querySelector('.item-card .content > section');
  }

  function htmlToText(section) {
    const c = section.cloneNode(true);
    c.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
    return c.textContent || '';
  }

  /** The answer's text as the site rendered it, before we stripped the marker. */
  function readOriginal(section) {
    const html = section.innerHTML;
    const rec = originals.get(section);
    if (rec && html === rec.shown) return rec;
    const fresh = { html, text: htmlToText(section), shown: html };
    originals.set(section, fresh);
    return fresh;
  }

  function nameOf(item) {
    const n = item.querySelector('app-item-profile .name') || item.querySelector('app-item-profile .name-area');
    return (n && n.textContent.trim()) || 'אנונימי';
  }

  /** One-line preview of an answer, without its own "^" marker. */
  function snippet(text, max) {
    let t = text.replace(/\s+/g, ' ').trim();
    const m = M.parseMarker(t);
    if (m && (m.where === 'start' || m.where === 'end')) t = M.stripMarkerFromHtml(t, m.where).trim();
    return t.length > max ? t.slice(0, max - 1) + '…' : t;
  }

  function repliesLabel(n) {
    return n === 1 ? 'הצג תגובה אחת' : 'הצג ' + n + ' תגובות';
  }

  function flash(item) {
    item.classList.remove('stx-flash');
    void item.offsetWidth; // restart the animation
    item.classList.add('stx-flash');
    setTimeout(() => item.classList.remove('stx-flash'), 1700);
  }

  let toastTimer = 0;
  /**
   * A short message at the bottom, like Stips's own (a dark bar). It stays long
   * enough to read; with an action ({ label, run }) a button too.
   */
  function toast(msg, opts) {
    opts = opts || {};
    let t = document.querySelector('.stx-toast');
    if (!t) {
      t = el('div', 'stx-toast');
      t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.textContent = '';
    const text = el('span', 'stx-toast-text');
    text.textContent = msg;
    t.appendChild(text);
    if (opts.action) {
      const b = el('button', 'stx-toast-act');
      b.textContent = opts.action.label;
      b.type = 'button';
      b.addEventListener('mousedown', (e) => e.preventDefault()); // keep the keyboard
      b.addEventListener('click', () => {
        t.classList.remove('stx-show');
        opts.action.run();
      });
      t.appendChild(b);
    }
    t.classList.toggle('stx-toast-has-act', !!opts.action);
    t.classList.add('stx-show');
    clearTimeout(toastTimer);
    const ms = opts.ms || Math.min(9000, Math.max(2600, 1200 + String(msg).length * 55) + (opts.action ? 2500 : 0));
    toastTimer = setTimeout(() => t.classList.remove('stx-show'), ms);
  }

  // ------------------------------------------------------- build the tree ---

  /** An answer's key changed because its text was edited: what we remember of it moves along. */
  function edited(from, to) {
    const aid = askId();
    const a = aid + '|' + from;
    const b = aid + '|' + to;
    if (expanded.has(a)) {
      expanded.set(b, expanded.get(a));
      expanded.delete(a);
    }
    if (sessionNew.delete(a)) sessionNew.add(b);
    const s = seenSetFor(aid);
    if (s && s.has(hashKey(from))) markSeen(aid, [hashKey(to)]); // your own edit isn't news
    if (reply && reply.key === from) reply.key = to;
    if (pendingSent && pendingSent.key === from) pendingSent.key = to;
  }

  function readList(list) {
    const items = Array.from(list.children).filter((c) => c.tagName === 'APP-ITEM');
    const seen = new Map();
    const nodes = items.map((item, i) => {
      const section = sectionOf(item);
      const known = lastKnown.get(item);
      const orig = section ? readOriginal(section) : known ? known.orig : { html: '', text: '', shown: '' };
      const name = section || !known ? nameOf(item) : known.name;
      const raw = name + '|' + orig.text.replace(/\s+/g, ' ').trim().slice(0, 80);
      let key = raw;
      const dup = seen.get(key) || 0;
      seen.set(key, dup + 1);
      if (dup) key += '#' + dup;
      if (section) {
        // the same answer with other words: it was edited, and keeps its open thread
        const moved = known && known.raw !== raw ? known.key : null;
        lastKnown.set(item, { orig, name, raw, key });
        if (moved) edited(moved, key);
      }
      return {
        item, i, section, orig, name, key, hash: hashKey(key),
        marker: M.parseMarker(orig.text),
        parent: null, children: [], depth: 0, desc: 0,
        unseen: false, newDesc: 0,
      };
    });

    for (const n of nodes) {
      if (!n.marker) continue;
      let t = n.i - n.marker.distance;
      // "^5 שקל" on the 3rd answer: 5 up doesn't exist, so the 5 is text and it means 1 up.
      if (t < 0 && n.marker.carets !== n.marker.distance) {
        t = n.i - n.marker.carets;
        n.numberIsText = true;
      }
      if (t >= 0 && t < n.i) {
        n.parent = nodes[t];
        nodes[t].children.push(n);
        n.depth = n.parent.depth + 1;
      }
    }
    for (let k = nodes.length - 1; k >= 0; k--) {
      const n = nodes[k];
      n.desc = n.children.reduce((s, c) => s + c.desc + 1, 0);
    }
    return nodes;
  }

  // --------------------------------------------------------------- render ---

  function processList(list) {
    const nodes = readList(list);
    const aid = askId();

    // First visit to this question: everything already here counts as seen.
    if (seenSetFor(aid) === undefined && nodes.length) markSeen(aid, nodes.map((n) => n.hash));

    // An answer we just sent from this page isn't "new" to us.
    if (pendingOwn && Date.now() - pendingOwn.at > 60000) pendingOwn = null;
    if (pendingOwn && nodes.length > pendingOwn.count) {
      markSeen(aid, nodes.slice(pendingOwn.count).map((n) => n.hash));
      pendingOwn = null;
    }

    // After sending a reply, open its thread once the new answer is in the list.
    if (pendingSent && Date.now() - pendingSent.at > 60000) pendingSent = null;
    if (pendingSent && nodes.length > pendingSent.count) {
      const target = nodes.find((n) => n.key === pendingSent.key);
      if (target) {
        for (let p = target; p; p = p.parent) expanded.set(aid + '|' + p.key, Infinity);
        const mine = target.children[target.children.length - 1] || nodes[nodes.length - 1];
        setTimeout(() => {
          mine.item.scrollIntoView({ behavior: 'smooth', block: 'center' });
          flash(mine.item);
        }, 150);
      }
      pendingSent = null;
    }

    for (const p of plugins) if (p.listRead) p.listRead(list, nodes, aid);

    // What is new since the last visit.
    const seen = seenSetFor(aid);
    for (const n of nodes) n.unseen = !!seen && !seen.has(n.hash);
    for (let k = nodes.length - 1; k >= 0; k--) {
      const n = nodes[k];
      n.newDesc = n.children.reduce((s, c) => s + c.newDesc + (c.unseen ? 1 : 0), 0);
    }

    const sig =
      aid + '\n' + nodes.map((n) => n.key + (n.unseen ? '*' : '')).join('\n') + '\n' +
      nodes.map((n) => expanded.get(aid + '|' + n.key) || 0).join(',') + '\n' +
      (reply ? reply.key : '') + '\n' + seenVersion + '\n' +
      plugins.map((p) => (p.version ? p.version() : 0)).join(',');
    let st = listState.get(list);
    if (!st) {
      st = { sig: '', toggles: new Map() };
      listState.set(list, st);
    }
    // Angular may re-create an answer or its bottom bar; then decorate again.
    const intact = nodes.every(
      (n) => n.item.classList.contains('stx-item') && n.item.querySelector('.stx-reply-btn')
    );
    if (st.sig === sig && intact) return;
    st.sig = sig;

    list.classList.add('stx-threaded');
    const usedToggles = new Set();
    let order = 0;
    const nowSeen = []; // new answers that are on screen now
    const hiddenNew = []; // new replies still folded away

    const place = (node, visible) => {
      const it = node.item;
      it.classList.add('stx-item');
      it.style.order = String(order++);
      it.classList.toggle('stx-hidden', !visible);
      it.classList.toggle('stx-reply', node.depth > 0);
      it.style.setProperty('--stx-depth', String(Math.min(node.depth, MAX_INDENT)));
      it.classList.toggle('stx-target', !!reply && reply.key === node.key);

      const sk = aid + '|' + node.key;
      if (node.unseen) {
        if (visible) {
          sessionNew.add(sk);
          nowSeen.push(node.hash);
        } else {
          hiddenNew.push(node);
        }
      }
      // Keeps its "new" mark until you leave the question.
      node.isNew = visible && sessionNew.has(sk);
      it.classList.toggle('stx-new', node.isNew);

      decorate(node, list);

      if (!node.children.length) return;
      const shown = expanded.has(aid + '|' + node.key) ? node.children.length : 0;
      if (!shown) {
        toggleRow(node, list, st, usedToggles, visible, order++, 0);
        node.children.forEach((c) => place(c, false));
      } else {
        node.children.forEach((c, idx) => place(c, visible && idx < shown));
        toggleRow(node, list, st, usedToggles, visible, order++, shown);
      }
    };

    nodes.filter((n) => !n.parent).forEach((n) => place(n, true));

    for (const [k, t] of st.toggles) {
      if (!usedToggles.has(k)) {
        t.remove();
        st.toggles.delete(k);
      }
    }

    renderSummary(list, st, hiddenNew, aid);
    if (nowSeen.length) markSeen(aid, nowSeen);
    fitLockedHeight(list);
  }

  /**
   * On phones Stips fixes the answer list's height when the answers first load
   * (style.minHeight = its height then), before the replies are folded into
   * threads. The list then got shorter but kept that height, which left a big
   * empty space after the last answer. Fit the fixed height to the list as it
   * is now, the same way Stips sets it.
   */
  const locked = new Set();
  /** Once for a burst of changes, together with the frame's own layout. */
  function fitLockedHeight(list) {
    if (!locked.size) {
      requestAnimationFrame(() => {
        const all = Array.from(locked);
        locked.clear();
        for (const l of all) if (l.isConnected) fitLockedNow(l);
      });
    }
    locked.add(list);
  }
  function fitLockedNow(list) {
    const box = list.closest('.item-list');
    if (!box || !box.style.minHeight) return;
    const sc = box.closest('.item-screen-scroll-wrapper') || document.scrollingElement;
    const top = sc ? sc.scrollTop : 0;
    const was = box.style.minHeight;
    box.style.minHeight = '';
    const h = box.clientHeight + 'px';
    box.style.minHeight = h;
    if (sc && h !== was) sc.scrollTop = top;
  }

  /**
   * Bar under "N תשובות": how many new replies are folded inside threads, and
   * a button that opens all of them. Users of the plain site see every answer,
   * so nothing new may hide behind a button without saying so.
   */
  function renderSummary(list, st, hiddenNew, aid) {
    if (!hiddenNew.length) {
      if (st.summary) st.summary.remove();
      st.summary = null;
      return;
    }
    let bar = st.summary;
    if (!bar) {
      bar = el('div', 'stx-new-summary');
      bar.setAttribute('role', 'status');
      bar.innerHTML =
        '<span class="stx-new-dot"></span><span class="stx-ns-text"></span>' +
        '<button type="button" class="stx-ns-open">הצג אותן' + ICON_DOWN + '</button>';
      bar.querySelector('.stx-ns-open').addEventListener('click', (e) => {
        e.preventDefault();
        openAllNew(list, aid);
      });
      st.summary = bar;
    }
    if (bar.parentNode !== list) list.appendChild(bar);
    const n = hiddenNew.length;
    const text = n === 1 ? 'תגובה חדשה אחת מחכה בתוך שרשור' : n + ' תגובות חדשות מחכות בתוך שרשורים';
    const t = bar.querySelector('.stx-ns-text');
    if (t.textContent !== text) t.textContent = text;
  }

  /** Open every thread that has new replies and go to the first one. */
  function openAllNew(list, aid) {
    const nodes = readList(list);
    const seen = seenSetFor(aid);
    const fresh = nodes.filter((n) => seen && !seen.has(n.hash) && n.item.classList.contains('stx-hidden'));
    for (const n of fresh) {
      for (let p = n.parent; p; p = p.parent) expanded.set(aid + '|' + p.key, Infinity);
    }
    run();
    const first = fresh[0];
    if (first) {
      first.item.scrollIntoView({ behavior: 'smooth', block: 'center' });
      flash(first.item);
    }
  }

  /** Reply chip, stripped marker and reply button on one answer. */
  function decorate(node, list) {
    const it = node.item;
    const content = it.querySelector('.item-card .content');

    // "replying to" chip
    let chip = content && content.querySelector(':scope > .stx-replyto');
    if (node.parent && content) {
      if (!chip) {
        chip = el('button', 'stx-replyto');
        chip.type = 'button';
        chip.addEventListener('click', (e) => {
          e.preventDefault();
          const p = chip.__stxParent;
          if (p && p.isConnected) {
            p.scrollIntoView({ behavior: 'smooth', block: 'center' });
            flash(p);
          }
        });
        content.insertBefore(chip, content.firstChild);
      }
      chip.__stxParent = node.parent.item;
      const label = snippet(node.parent.orig.text, 60);
      // A direct reply sits right under its answer, so the name is enough.
      // Deeper replies also show what they answer.
      const withSnippet = node.depth >= 2;
      const forKey = node.parent.key + (withSnippet ? '|s' : '');
      if (chip.dataset.for !== forKey) {
        chip.innerHTML = ICON_REPLY + '<b></b>' + (withSnippet ? '<span class="stx-snip"></span>' : '');
        chip.querySelector('b').textContent = node.parent.name;
        if (withSnippet) chip.querySelector('.stx-snip').textContent = label;
        chip.title = 'בתגובה ל' + node.parent.name + ': ' + label;
        chip.dataset.for = forKey;
      }
    } else if (chip) {
      chip.remove();
    }

    // Hide the "^" marker from the text, users with the extension see the chip
    // instead; then let plugins (mentions) decorate the text.
    if (node.section) {
      let html = node.orig.html;
      if (node.parent && node.marker && node.marker.where !== 'middle') {
        html = M.stripMarkerFromHtml(html, node.marker.where, node.numberIsText);
      }
      for (const p of plugins) if (p.decorateHtml) html = p.decorateHtml(node, html);
      if (node.section.innerHTML !== html && node.orig.shownFrom !== html) {
        node.section.innerHTML = html;
        node.orig.shown = node.section.innerHTML;
        node.orig.shownFrom = html; // the browser may normalize html; don't set it again
      }
    }

    // "חדש" pill next to the time, for answers that are new since the last visit
    const time = it.querySelector('app-item-profile .time');
    let pill = it.querySelector('.stx-new-pill');
    if (node.isNew && time) {
      if (!pill || pill.parentNode !== time) {
        if (pill) pill.remove();
        pill = el('span', 'stx-new-pill', 'חדש');
        pill.title = 'חדש מאז הביקור הקודם שלך';
        time.appendChild(pill);
      }
    } else if (pill) {
      pill.remove();
    }

    // reply button, next to the votes
    const bottom = it.querySelector('.item-card .bottom');
    if (bottom && !bottom.querySelector(':scope > .stx-reply-btn')) {
      const b = el('button', 'stx-reply-btn', ICON_REPLY + '<span>הגב</span>');
      b.type = 'button';
      b.title = 'הגב לתשובה הזו';
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        startReply(it, list);
      });
      bottom.appendChild(b);
    }
  }

  function toggleRow(node, list, st, used, visible, order, shown) {
    const k = node.key;
    used.add(k);
    let row = st.toggles.get(k);
    if (!row) {
      row = el('div', 'stx-toggle');
      st.toggles.set(k, row);
    }
    if (row.parentNode !== list) list.appendChild(row);
    row.style.order = String(order);
    row.style.setProperty('--stx-depth', String(Math.min(node.depth + 1, MAX_INDENT)));
    row.classList.toggle('stx-hidden', !visible);

    const ek = askId() + '|' + k;
    const total = node.children.length; // direct replies: one click shows all of them
    const open = shown > 0;

    // New replies (since the last visit) folded behind this row, at any depth.
    const hiddenNew = open ? 0 : node.newDesc;
    row.classList.toggle('stx-has-new', hiddenNew > 0);

    const state = (open ? 'e' : 'c:' + total) + ':n' + hiddenNew;
    if (row.dataset.state === state) return;
    row.dataset.state = state;
    row.innerHTML = '<span class="stx-dash"></span>';

    const b = el('button', 'stx-link' + (open ? ' stx-hide' : ''));
    b.type = 'button';
    b.setAttribute('aria-expanded', String(open));
    b.appendChild(document.createTextNode(open ? 'הסתר תגובות' : repliesLabel(total)));
    if (hiddenNew) {
      const n = el('span', 'stx-new-count');
      n.textContent = newLabel(hiddenNew);
      b.appendChild(n);
    }
    b.insertAdjacentHTML('beforeend', open ? ICON_UP : ICON_DOWN);
    b.addEventListener('click', (e) => {
      e.preventDefault();
      if (open) {
        expanded.delete(ek);
        if (node.item.getBoundingClientRect().top < 0) node.item.scrollIntoView({ block: 'start' });
      } else {
        expanded.set(ek, Infinity);
      }
      schedule();
    });
    row.appendChild(b);
  }

  // ------------------------------------------------------------ composing ---
  //
  // The site's answer box lives in <app-action-fab>. Closing it does not remove
  // it from the page, it only drops the "active" class from .add-item-footer,
  // so "is it open" must be checked with that class, not with isConnected.

  function containerOf(list) {
    return list.closest('app-full-modal-dialog') || list.closest('app-item-screen') || document;
  }

  function findTextarea(container) {
    return (
      container.querySelector('app-add-item-form textarea') ||
      (container !== document && document.querySelector('app-item-screen app-add-item-form textarea')) ||
      null
    );
  }

  function findFab(container) {
    return (
      container.querySelector('app-action-fab .add-item-fab a') ||
      container.querySelector('app-action-fab a[mat-fab], app-action-fab button')
    );
  }

  function composerOpen(ta) {
    if (!ta || !ta.isConnected) return false;
    const footer = ta.closest('.add-item-footer');
    if (footer) return footer.classList.contains('active');
    return ta.getClientRects().length > 0;
  }

  async function openComposer(container) {
    let ta = findTextarea(container);
    if (composerOpen(ta)) return ta;
    const fab = findFab(container);
    if (!fab) return null;
    fab.click();
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 50));
      ta = findTextarea(container);
      if (composerOpen(ta)) return ta;
    }
    return null;
  }

  async function startReply(item, list) {
    const node = readList(list).find((n) => n.item === item);
    if (!node) return;

    const ta = await openComposer(containerOf(list));
    if (!ta) {
      toast('כדי להגיב צריך להתחבר לסטיפס');
      return;
    }

    const prev = reply;
    // The "^" we wrote for an earlier reply may still be in the box (the box
    // was closed with text in it): it's ours, so it gets replaced.
    let prefix = prev && prev.ta === ta ? prev.prefix : null;
    if (!prefix && lastPrefix && lastPrefix.aid === askId() && ta.value.startsWith(lastPrefix.prefix)) {
      prefix = lastPrefix.prefix;
    }
    document.documentElement.removeAttribute('data-stx-reply-to');
    reply = {
      key: node.key,
      name: node.name,
      text: node.orig.text,
      list,
      ta,
      api: null,
      prefix, // the "^^ " we wrote at the start of the box, while it is still there
      placeholder: prev && prev.ta === ta ? prev.placeholder : ta.getAttribute('placeholder'),
    };
    ta.setAttribute('placeholder', 'התגובה שלך ל' + node.name + '...');
    syncPrefix(true);
    renderBanner();
    startWatch();
    schedule();
    ta.focus();
    const end = ta.value.length;
    ta.setSelectionRange(end, end);
    refreshFromApi();
  }

  /**
   * Keep the "^" marker written at the start of the answer box, as plain text.
   * The site saves the box only from its own input/blur events, so text the
   * user types after the marker carries it to the site the normal way, and
   * what you see in the box is exactly what will be sent.
   */
  function syncPrefix(force) {
    const r = reply;
    if (!r || !composerOpen(r.ta)) return;
    const ta = r.ta;
    const d = currentDistance();
    if (!d) return;
    const want = M.formatMarker(d) + ' ';
    const v = ta.value;
    let rest;
    if (r.prefix && v.startsWith(r.prefix)) {
      if (r.prefix === want) return;
      rest = v.slice(r.prefix.length);
    } else if (r.prefix || !force) {
      // The user edited the marker: leave it to them (we check again on send).
      r.prefix = null;
      return;
    } else if (M.hasLeadingMarker(v)) {
      return; // they wrote their own "^"
    } else {
      rest = v.replace(/^\s+/, '');
    }
    const focused = document.activeElement === ta;
    const caret = ta.selectionStart;
    const delta = want.length - (v.length - rest.length);
    setFieldValue(ta, want + rest, !focused);
    r.prefix = want;
    lastPrefix = { aid: askId(), prefix: want };
    if (focused) {
      const c = Math.max(want.length, caret + delta);
      ta.setSelectionRange(c, c);
    }
  }

  // The marker we last wrote, kept after the reply ends: if the box is closed
  // with text after it, the site keeps that text, and replying to another
  // answer must replace our marker instead of taking it for the user's own.
  let lastPrefix = null; // { aid, prefix }

  /** Take our marker out of the box again (reply cancelled). */
  function removePrefix(r) {
    if (!r || !r.prefix || !r.ta.isConnected) return;
    if (r.ta.value.startsWith(r.prefix)) setFieldValue(r.ta, r.ta.value.slice(r.prefix.length), true);
    r.prefix = null;
    lastPrefix = null;
  }

  function endReply(cancelled) {
    const r = reply;
    if (cancelled) removePrefix(r);
    // Box closed with nothing written after our marker: take the marker out,
    // so the box doesn't open next time already pointing at that answer.
    else if (r && r.prefix && r.ta.isConnected && r.ta.value.trim() === r.prefix.trim()) removePrefix(r);
    reply = null;
    document.documentElement.removeAttribute('data-stx-reply-to');
    stopWatch();
    document.querySelectorAll('.stx-compose-banner').forEach((b) => b.remove());
    if (r && r.ta.isConnected && r.placeholder != null) r.ta.setAttribute('placeholder', r.placeholder);
    schedule(); // drop the outline on the answer we were replying to
  }

  // Closing the answer box only toggles a class, which our childList observer
  // doesn't see, so while replying we check it a few times a second.
  let watchTimer = 0;
  function startWatch() {
    if (!watchTimer) watchTimer = setInterval(checkReply, 250);
  }
  function stopWatch() {
    clearInterval(watchTimer);
    watchTimer = 0;
  }

  function checkReply() {
    if (!reply) return stopWatch();
    // The site rebuilds its answer form when it reloads the user's data:
    // follow the new box and list instead of losing the reply.
    if (!reply.list.isConnected) {
      const l = document.querySelector(LIST_SEL);
      if (l) reply.list = l;
    }
    if (!reply.ta.isConnected) {
      const ta = findTextarea(containerOf(reply.list));
      if (ta) {
        reply.ta = ta;
        reply.prefix = reply.prefix && ta.value.startsWith(reply.prefix) ? reply.prefix : null;
        ta.setAttribute('placeholder', 'התגובה שלך ל' + reply.name + '...');
      }
    }
    // Answer box closed (sent or cancelled): stop replying, so the next
    // ordinary answer doesn't get a marker.
    if (!composerOpen(reply.ta) || !reply.list.isConnected) return endReply();
    syncPrefix(false);
    renderBanner();
  }

  /** How many answers up the reply points, counting the reply itself as the next answer. */
  function currentDistance() {
    if (!reply) return 0;
    if (reply.api && reply.api.idx >= 0) return reply.api.total - reply.api.idx;
    const nodes = reply.list.isConnected ? readList(reply.list) : [];
    const idx = nodes.findIndex((n) => n.key === reply.key);
    return idx >= 0 ? nodes.length - idx : 0;
  }

  function renderBanner() {
    if (!reply) return;
    const form = reply.ta.closest('app-add-item-form');
    if (!form) return;
    let b = form.querySelector(':scope > .stx-compose-banner');
    if (!b) {
      b = el('div', 'stx-compose-banner');
      b.innerHTML =
        ICON_REPLY +
        '<div class="stx-cb-text">משיב/ה ל<b></b><span class="stx-snip"></span></div>' +
        '<span class="stx-marker" title="כך זה יופיע למי שאין לו את התוסף"></span>' +
        '<button type="button" class="stx-cb-close" title="ביטול התגובה (תשובה רגילה)">' + ICON_CLOSE + '</button>';
      b.querySelector('.stx-cb-close').addEventListener('click', (e) => {
        e.preventDefault();
        const ta = reply && reply.ta;
        endReply(true);
        if (ta) ta.focus();
      });
      form.insertBefore(b, form.firstChild);
    }
    const name = b.querySelector('b');
    if (name.textContent !== reply.name) name.textContent = reply.name;
    const snip = snippet(reply.text, 70);
    const s = b.querySelector('.stx-snip');
    if (s.textContent !== snip) s.textContent = snip;
    const d = currentDistance();
    const mk = d ? M.formatMarker(d) : '';
    const m = b.querySelector('.stx-marker');
    if (m.textContent !== mk) m.textContent = mk;
  }

  // The site's own API gives the up-to-date answer list, so the "^" count stays
  // right even if more answers were posted since the page was opened.
  async function fetchAnswers(id) {
    const all = [];
    for (let page = 1; page <= 40; page++) {
      const params = JSON.stringify({ askid: Number(id), method: 'ans.for_item', page });
      const res = await (globalThis.StipsNet ? globalThis.StipsNet.fetch : fetch)('/api?name=objectlist&api_params=' + encodeURIComponent(params), {
        credentials: 'include',
      });
      const json = await res.json();
      const data = json && Array.isArray(json.data) ? json.data : [];
      if (!data.length) break;
      for (const x of data) {
        if (x && x.data) all.push({ id: x.data.id, text: String(x.data.a || '') });
      }
    }
    return all;
  }

  // the page shows emoji and "aaaaa"; the list from the API has their codes
  const shownText = (s) => {
    const E = globalThis.StipsEmoji;
    const R = globalThis.StipsRepeat;
    const d = E ? E.decode(s) : s;
    return R ? R.decode(d) : d;
  };
  const norm = (s) => shownText(s).replace(/\s+/g, ' ').trim().slice(0, 120);

  async function refreshFromApi() {
    const r = reply;
    const id = askId();
    if (!r || !id) return;
    try {
      const answers = await fetchAnswers(id);
      if (reply !== r || !answers.length) return;
      const nodes = readList(r.list);
      const domIdx = nodes.findIndex((n) => n.key === r.key);
      const want = norm(r.text);
      let best = -1;
      answers.forEach((a, i) => {
        if (norm(a.text) === want && (best < 0 || Math.abs(i - domIdx) < Math.abs(best - domIdx))) best = i;
      });
      if (best < 0 && answers.length === nodes.length) best = domIdx;
      r.api = { idx: best, total: answers.length };
      // page-hook.js counts the "^" again right before sending, with this answer's id
      if (best >= 0 && answers[best].id) document.documentElement.setAttribute('data-stx-reply-to', id + ':' + answers[best].id);
      syncPrefix(false);
      renderBanner();
    } catch (e) {
      // Network problem: fall back to counting what is on the page.
    }
  }

  let inputTimer = 0;
  document.addEventListener(
    'input',
    (e) => {
      if (!reply || e.target !== reply.ta) return;
      clearTimeout(inputTimer);
      inputTimer = setTimeout(refreshFromApi, 1500);
    },
    true
  );

  /**
   * Change the answer box text so the site sends it. The site's form control
   * is set to update on "blur", not on typing: by the time the send button is
   * clicked the box has already blurred and the site holds the old text. So
   * after changing the value we fire "input" and then "blur" to commit it.
   */
  function setFieldValue(ta, v, commit) {
    ta.value = v;
    // A keyboard that is still composing a word would make the site skip "input".
    ta.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '' }));
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    if (commit !== false) ta.dispatchEvent(new Event('blur'));
  }

  /** Right before the site sends the answer, make sure the "^" marker is in front of it. */
  function applyMarker(form) {
    if (!reply) return;
    const ta = form.querySelector('textarea');
    if (!ta || !composerOpen(ta)) return;
    if (ta !== reply.ta) {
      if (reply.ta.isConnected && composerOpen(reply.ta)) return; // another box
      reply.ta = ta; // the site re-created the box
    }
    const value = ta.value;
    if (value.trim() && !M.hasLeadingMarker(value)) {
      const d = currentDistance();
      if (d > 0) setFieldValue(ta, M.formatMarker(d) + ' ' + value.replace(/^\s+/, ''));
    } else {
      // Already there: commit the box once more so the site has the exact text.
      setFieldValue(ta, value);
    }
    if (!pendingSent || pendingSent.key !== reply.key || Date.now() - pendingSent.at > 3000) {
      pendingSent = { key: reply.key, count: readList(reply.list).length, at: Date.now() };
    }
  }

  /** The user is sending an answer from this page: it shouldn't show up as "new". */
  function noteOwnSend() {
    const list = document.querySelector(LIST_SEL);
    if (!list || (pendingOwn && Date.now() - pendingOwn.at < 3000)) return;
    pendingOwn = { count: readList(list).length, at: Date.now() };
  }

  // On press (before the box loses focus and the site saves it) and on click.
  for (const type of ['pointerdown', 'touchstart']) {
    document.addEventListener(
      type,
      (e) => {
        if (!reply) return;
        const btn = e.target.closest && e.target.closest('app-add-item-form button[type="submit"]');
        if (btn) applyMarker(btn.closest('app-add-item-form'));
      },
      true
    );
  }
  document.addEventListener(
    'click',
    (e) => {
      const btn = e.target.closest && e.target.closest('app-add-item-form button[type="submit"]');
      if (!btn) return;
      noteOwnSend();
      if (reply) applyMarker(btn.closest('app-add-item-form'));
    },
    true
  );
  document.addEventListener(
    'submit',
    (e) => {
      const form = e.target.closest && e.target.closest('app-add-item-form');
      if (!form) return;
      noteOwnSend();
      if (reply) applyMarker(form);
    },
    true
  );

  /** Open the threads above an answer, then scroll to it and flash it. */
  function reveal(item) {
    const list = item.closest(LIST_SEL);
    if (!list) return;
    const aid = askId();
    const n = readList(list).find((x) => x.item === item);
    if (!n) return;
    for (let p = n.parent; p; p = p.parent) expanded.set(aid + '|' + p.key, Infinity);
    run();
    item.scrollIntoView({ behavior: 'smooth', block: 'center' });
    flash(item);
  }

  globalThis.StipsThreads = {
    plugins,
    schedule,
    readList,
    reveal,
    flash,
    toast,
    setFieldValue,
    composerOpen,
    openComposer,
    replyingTo: () => (reply ? { key: reply.key, name: reply.name } : null),
    LIST_SEL,
  };

  // ----------------------------------------------------------------- loop ---

  const SETTING = (k) => !globalThis.StipsSettings || globalThis.StipsSettings.on(k);
  let scheduled = 0;
  function schedule() {
    if (scheduled) return;
    scheduled = (globalThis.StipsIdle ? globalThis.StipsIdle.later(run, 60) : setTimeout(run, 60)); // after a scroll stops (idle.js)
  }

  let viewAid = null; // the question on screen
  function run() {
    scheduled = 0;
    if (!SETTING('threads')) return;
    // Left the question (closed it, or went to another one): the "new" marks
    // were for that visit only. Opening it again starts a new visit.
    const aid = askId();
    if (aid !== viewAid) {
      viewAid = aid;
      sessionNew.clear();
    }
    try {
      document.querySelectorAll(LIST_SEL).forEach(processList);
      if (reply) checkReply();
    } finally {
      observer.takeRecords(); // ignore the mutations we just made
    }
  }

  const observer = new MutationObserver(schedule);
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  loadSeen();
  schedule();
})();
