/*
 * Stips++ — @mentions.
 *
 * - Typing "@" in the answer box opens a searchable list of people. First the
 *   people of this question, your Stips contacts and people you have chats
 *   with, then everyone on Stips (the site's own people search).
 * - "@name" in an answer becomes a link to that user's profile, but only when
 *   it was in the answer as first published: a mention added by editing is
 *   plain text (Stips keeps the older versions, so we can check).
 * - After the answer is published, and only if you turned it on, each
 *   mentioned user gets a short private message through Stips that says it was
 *   sent automatically by Stips++. The answer is never held back by this.
 *
 * Everything goes through Stips' own API with your own session: no server of
 * ours, and only the questions you open are read.
 */
(function () {
  'use strict';

  const F = globalThis.StipsMentionFormat;
  const T = globalThis.StipsThreads;
  const EMO = globalThis.StipsEmoji || null;
  const NET = globalThis.StipsNet || { fetch: (u, o) => fetch(u, o) };
  if (!F || !T || globalThis.__stipsPlusMentions) return;
  globalThis.__stipsPlusMentions = true;

  const PEOPLE_KEY = 'stipsPlusPeople2'; // v1 could hold wrong photos
  const DEBUG_KEY = 'stipsPlusMentionDebug';
  const LOG_KEY = 'stipsPlusMentionLog';
  // Every mention message this browser sent (kept longer than the log), so the
  // page hook never takes one of them for a mention *to* you.
  const SENT_KEY = 'stipsPlusMentionSent';
  const INTRO_KEY = 'stipsPlusMentionIntro'; // set once you've seen what the update is
  const GOTO_KEY = 'stipsPlusGoto';
  const CDN = 'https://cdn.stips.co.il';

  // Anti-spam limits for the notification messages we send for you.
  const LIMITS = {
    perAnswer: 5, // people notified per answer
    perHour: 12,
    perDay: 30,
    sameQuestionMs: 12 * 3600e3, // one notification per person per question per 12h
    unreachableMs: 3 * 24 * 3600e3, // after a failed send (blocked etc.) don't try again for 3 days
    gapMs: 1500, // between messages
  };

  const ICON_BELL =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.1-1.6-5.6-4.5-6.3V4a1.5 1.5 0 0 0-3 0v.7C7.6 5.4 6 7.9 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>';

  // ------------------------------------------------------------- helpers ---

  const store = {
    get(k, d) {
      try {
        const v = JSON.parse(localStorage.getItem(k));
        return v == null ? d : v;
      } catch (e) {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch (e) {
        // storage full: features keep working for this page view
      }
    },
  };

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function askId() {
    const m = location.pathname.match(/\/ask\/(\d+)/);
    return m ? m[1] : '';
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

  function photoUrl(id, stamp) {
    return id && stamp ? CDN + '/photos/user_profile/t/' + id + '/' + stamp + '.jpg' : '';
  }

  /** Call the Stips API the way the site does (GET, or POST for long params). */
  async function api(name, params, post) {
    const body = new URLSearchParams();
    body.set('name', name);
    let p = '';
    if (params) {
      // The site sends "+" as a special token (its server turns it back).
      p = JSON.stringify(params).replace(/\+/g, '~MODU_PLUS_SIGN~');
      if (EMO) p = EMO.encode(p); // Stips drops most emoji: send them as short codes
      body.set('api_params', p);
    }
    let res;
    if (post || p.length > 200) {
      const headers = { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' };
      const x = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
      if (x) headers['X-XSRF-TOKEN'] = decodeURIComponent(x[1]);
      res = await NET.fetch('/api', { method: 'POST', credentials: 'include', headers, body: body.toString() });
    } else {
      res = await NET.fetch('/api?' + body.toString(), { credentials: 'include' });
    }
    const text = await res.text();
    const d = EMO ? EMO.decode(text) : text;
    return JSON.parse(globalThis.StipsRepeat ? globalThis.StipsRepeat.decode(d) : d);
  }

  // The logged-in user, or null.
  let mePromise = null;
  let meAt = 0;
  let meOk = false;
  function me() {
    // A good answer is kept 5 minutes, a failed one (not loaded yet) 10 seconds.
    if (mePromise && Date.now() - meAt < (meOk ? 5 * 60e3 : 10e3)) return mePromise;
    // the site's own login said it a moment ago (page-hook.js)
    const said = savedMe(5 * 60e3);
    if (said) {
      meNow = said;
      return Promise.resolve(said);
    }
    meAt = Date.now();
    meOk = false;
    mePromise = api('user.get_app_user')
      .then((j) => {
        const m = F.appUserOf(j) || savedMe();
        if (!m) {
          trace('user.get_app_user gave no user', {
            status: j && j.status,
            error: j && j.error_code,
            keys: j && j.data ? Object.keys(j.data).join(',') : '',
          });
          return null;
        }
        meOk = true;
        meNow = m;
        return m;
      })
      .catch((e) => {
        const m = savedMe();
        if (!m) trace('user.get_app_user failed', { error: String(e) });
        return m;
      });
    return mePromise;
  }
  let meNow = null; // last known, for synchronous checks

  // The page hook also notes the user from the site's own request.
  function savedMe(within = 864e5) {
    const b = store.get('stipsPlusMentionInbox', null);
    const m = b && b.me;
    return m && Number(m.id) && Date.now() - (m.at || 0) < within ? { id: Number(m.id), name: m.name || '' } : null;
  }
  // who you are comes with the site's login; asked for only if that didn't tell
  meNow = savedMe();
  window.addEventListener('stx:me', () => (meNow = savedMe() || meNow));
  setTimeout(() => me().then((m) => (meNow = m || meNow)), 6000);

  // -------------------------------------------------------------- people ---
  //
  // Who can be mentioned. "thread" = asked or answered here, "contact" = your
  // Stips contacts, "chat" = you have private messages with them, "seen" = met
  // in questions you opened before (or mentioned there). Anyone else comes
  // from the site's people search and is kept apart until chosen.

  const SRC_RANK = { asker: 5, thread: 4, contact: 3, chat: 3, seen: 1 };
  const CLOSE_RANK = 3; // question, contacts and chats go first
  const people = new Map(); // id -> { id, name, photo, src, order }
  let peopleVersion = 0;
  let threadOrder = 0;

  function addPerson(p, src) {
    if (!p || !p.id || !p.name || p.anon) return;
    const id = Number(p.id);
    const cur = people.get(id);
    const t = src === 'seen' ? p.t || 0 : Date.now();
    if (!cur) {
      people.set(id, { id, name: p.name, photo: p.photo || '', src, order: p.order || 0, t });
      peopleVersion++;
      return;
    }
    if (t > (cur.t || 0)) cur.t = t;
    if ((SRC_RANK[src] || 0) > (SRC_RANK[cur.src] || 0)) cur.src = src;
    if (p.photo && cur.photo !== p.photo) cur.photo = p.photo;
    if (p.order && p.order > cur.order) cur.order = p.order;
    if (cur.name !== p.name) {
      cur.name = p.name;
      peopleVersion++;
    }
  }

  // People met before (only from questions you opened).
  try {
    localStorage.removeItem('stipsPlusPeople');
  } catch (e) {
    // ignore
  }
  for (const p of store.get(PEOPLE_KEY, [])) addPerson(p, 'seen');

  /** What happened with the last notification run (also in the console). */
  function trace(step, extra) {
    const entry = Object.assign({ step, t: new Date().toISOString() }, extra || {});
    try {
      console.info('[Stips++ mentions]', step, extra || '');
    } catch (e) {
      // ignore
    }
    const list = store.get(DEBUG_KEY, []);
    list.push(entry);
    store.set(DEBUG_KEY, list.slice(-30));
  }

  let saveTimer = 0;
  function savePeople() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const list = Array.from(people.values())
        .sort((a, b) => (b.t || 0) - (a.t || 0))
        .slice(0, 400)
        .map((p) => ({ id: p.id, name: p.name, photo: p.photo, t: p.t || Date.now() }));
      store.set(PEOPLE_KEY, list);
    }, 1000);
  }

  /** Every {userid, nickname} profile inside an API answer. */
  function profilesIn(data) {
    const found = [];
    (function walk(o, depth) {
      if (!o || typeof o !== 'object' || depth > 6) return;
      const id = o.userid || (o.nickname ? o.id : 0);
      if (id && o.nickname && !o.anonflg) {
        found.push({ id: Number(id), name: String(o.nickname).trim(), photo: photoUrl(id, o.photostamp) });
      }
      for (const k of Object.keys(o)) walk(o[k], depth + 1);
    })(data, 0);
    return found;
  }

  // Your contacts and the people you have chats with (the site's own lists).
  // Loaded once, when you first type "@".
  let contactsLoaded = false;
  async function loadContacts() {
    if (contactsLoaded) return;
    contactsLoaded = true;
    const mine = (await me()) || {};
    const lists = [
      ['contact', api('objectlist', { method: 'contacts.most_active', no_pagination: true })],
      ['chat', api('messages.list', { page: 1 })],
      ['chat', api('messages.list', { page: 2 })],
    ];
    for (const [src, req] of lists) {
      try {
        const j = await req;
        if (!j || j.status !== 'ok') continue;
        const found = profilesIn(j.data).filter((p) => p.id !== mine.id);
        found.forEach((p) => addPerson(p, src));
        if (found.length) refreshMenu();
      } catch (e) {
        // not logged in / network: the question's people are still there
      }
    }
  }

  // Everyone else: the site's people search (what the search bar uses).
  // Results stay out of `people` until you pick one, so a stranger is never
  // treated as mentioned just because their name came up in a search.
  const searchCache = new Map(); // query -> { list: [...] | null, at }
  let searchTimer = 0;

  function searchKey(query) {
    return query.trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function searchUsers(query) {
    const k = searchKey(query);
    const hit = searchCache.get(k);
    if (hit && (hit.list === null || Date.now() - hit.at < 10 * 60e3)) return Promise.resolve(hit.list || []);
    const entry = { list: null, at: Date.now() };
    searchCache.set(k, entry);
    if (searchCache.size > 200) searchCache.delete(searchCache.keys().next().value);
    return api('smartdata.get', { namespace: 'users', unit: 'Search', q: query.trim() })
      .then((j) => {
        const profiles = (j && j.data && j.data.results && j.data.results.profiles) || [];
        entry.list = profilesIn(profiles).filter((p) => p.name);
        entry.at = Date.now();
        return entry.list;
      })
      .catch(() => {
        // Remember the failure for a minute, so the same name isn't asked
        // again on every page change (that would hammer a rate-limited site).
        entry.list = [];
        entry.at = Date.now() - 9 * 60e3;
        return [];
      });
  }

  /** Search results for what is typed now (or the closest earlier search while it loads). */
  function searchResults(query) {
    const k = searchKey(query);
    if (!k) return { list: [], loading: false };
    const hit = searchCache.get(k);
    if (hit && hit.list) return { list: hit.list, loading: false };
    for (let n = k.length - 1; n > 0; n--) {
      const prev = searchCache.get(k.slice(0, n));
      if (prev && prev.list) {
        return { list: prev.list.filter((p) => F.matchScore(p.name, query) > 0), loading: true };
      }
    }
    return { list: [], loading: true };
  }

  function scheduleSearch(query) {
    clearTimeout(searchTimer);
    const k = searchKey(query);
    if (!k) return;
    const hit = searchCache.get(k);
    if (hit && hit.list) return;
    searchTimer = setTimeout(() => {
      searchUsers(query).then(() => {
        if (menu.q && searchKey(menu.q.query) === k) refreshMenu();
      });
    }, 180);
  }

  /**
   * Mentions of people we don't know yet (for readers of an answer): look the
   * name up with the same people search, and keep exact matches only.
   */
  const resolving = new Set();
  function resolveUnknown(text) {
    const known = new Set(F.findMentions(text, knownNames()).map((m) => m.index));
    for (const w of F.mentionWords(text)) {
      if (known.has(w.index)) continue;
      const tries = [w.words.slice(0, 1), w.words.slice(0, 2), w.words.slice(0, 3)]
        .filter((x, i) => x.length === i + 1)
        .map((x) => x.join(' '));
      for (const query of tries) {
        const k = searchKey(query);
        if (resolving.has(k)) continue;
        resolving.add(k);
        searchUsers(query).then((list) => {
          const names = list.map((p) => p.name);
          let added = false;
          for (const m of F.findMentions(text, names)) {
            const p = list.find((x) => x.name.toLowerCase() === m.name.toLowerCase());
            if (p && !people.has(p.id)) {
              addPerson(p, 'seen');
              added = true;
            }
          }
          if (added) {
            savePeople();
            T.schedule();
          }
        });
      }
    }
  }

  // ------------------------------------------------------- this question ---
  //
  // The site's API gives each answer's author id and whether it was edited.

  const q = { id: '', answers: null, loading: null, revisions: new Map(), version: 0 };

  /** The answers as the site itself loaded them, when all of them are there (page-hook.js). */
  function answersHere(id, shown) {
    const A = globalThis.StipsAnswers;
    if (!A || !A.state(String(id)).complete) return null;
    let got = null;
    const take = (e) => {
      try {
        const d = JSON.parse(e.detail);
        if (d.ask === String(id)) got = d.list;
      } catch (err) {
        got = null;
      }
    };
    window.addEventListener('stx:answers', take);
    window.dispatchEvent(new CustomEvent('stx:answers?', { detail: String(id) }));
    window.removeEventListener('stx:answers', take);
    if (!Array.isArray(got) || got.length < shown) return null;
    return got.map((a) => ({ id: a.id, text: a.text, revised: a.revised, anon: a.anon, userid: a.userid, name: a.name, photo: photoUrl(a.userid, a.stamp) }));
  }

  async function fetchAnswers(id, shown) {
    const here = answersHere(id, shown);
    if (here) return here;
    const all = [];
    for (let page = 1; page <= 40; page++) {
      const j = await api('objectlist', { askid: Number(id), method: 'ans.for_item', page });
      const data = j && Array.isArray(j.data) ? j.data : [];
      if (!data.length) break;
      for (const x of data) {
        if (!x || !x.data) continue;
        const prof = (x.extra && x.extra.item_profile) || {};
        all.push({
          id: x.data.id,
          text: String(x.data.a || ''),
          revised: !!x.data.revision_flg,
          anon: !!(x.data.anonflg || prof.anonflg),
          userid: prof.anonflg ? 0 : Number(prof.userid || 0),
          name: prof.nickname || x.data.name || '',
          photo: photoUrl(prof.userid, prof.photostamp),
        });
      }
    }
    return all;
  }

  function loadQuestion(id, shown) {
    if (q.loading) return q.loading;
    q.loading = fetchAnswers(id, shown)
      .then((answers) => {
        if (askId() !== id) return;
        q.answers = answers;
        answers.forEach((a, i) => {
          if (!a.anon && a.userid) addPerson({ id: a.userid, name: a.name, photo: a.photo, order: i + 1 }, 'thread');
        });
        q.version++;
        savePeople();
        T.schedule();
        gotoPendingAnswer();
      })
      .catch(() => {})
      .finally(() => {
        q.loading = null;
      });
    return q.loading;
  }

  /** The API record of a rendered answer (same order as the page). */
  function answerOf(node) {
    const a = q.answers;
    if (!a) return null;
    const text = norm(node.orig.text).slice(0, 60);
    const same = (x) => x && norm(x.text).slice(0, 60) === text;
    if (same(a[node.i])) return a[node.i];
    return a.find(same) || null;
  }

  /**
   * The answer as first published. Edited answers: the oldest saved version.
   * Returns the text, or null while loading / if unknown.
   */
  function originalText(ans) {
    if (!ans.revised) return ans.text;
    const r = q.revisions.get(ans.id);
    if (r !== undefined) return r;
    q.revisions.set(ans.id, null);
    api('objectlist', { method: 'omniobj_revision.for_item', itemid: ans.id, itemObjType: 'ans' })
      .then((j) => {
        const revs = (j && Array.isArray(j.data) ? j.data : [])
          .map((x) => x && x.data)
          .filter(Boolean)
          .sort((a, b) => String(a.time).localeCompare(String(b.time)) || a.id - b.id);
        let text = null;
        if (revs.length) {
          try {
            text = String(JSON.parse(revs[0].jsonstring).a || '');
          } catch (e) {
            text = null;
          }
        }
        q.revisions.set(ans.id, text == null ? '' : text);
        q.version++;
        T.schedule();
      })
      .catch(() => q.revisions.delete(ans.id));
    return null;
  }

  // People who asked/answered in the question on screen (also the asker,
  // who isn't in the answers API).
  function readPagePeople(list) {
    const screen = list.closest('app-item-screen') || document;
    screen.querySelectorAll('a.profile_link[href^="/profile/"]').forEach((a) => {
      const id = Number((a.getAttribute('href').match(/\/profile\/(\d+)/) || [])[1]);
      const name = a.textContent.trim();
      if (!id || !name) return;
      const inAnswer = !!a.closest('app-item-list');
      // The photo next to this name only (the answer box shows your own photo).
      const box = a.closest('app-item-profile');
      const img = box && box.querySelector('app-profile-avatar img, img');
      const photo = img && /\/photos\/user_profile\//.test(img.src) && img.src.indexOf('/' + id + '/') !== -1 ? img.src : '';
      addPerson({ id, name, photo }, inAnswer ? 'thread' : 'asker');
    });
  }

  // --------------------------------------------------- render (threads) ---

  let lastCount = -1;
  T.plugins.push({
    version: () => q.version * 1000 + (peopleVersion % 1000),
    listRead(list, nodes, aid) {
      if (aid !== q.id) {
        q.id = aid;
        q.answers = null;
        q.revisions.clear();
        lastCount = -1;
        // People of the previous question are just people you met now.
        for (const p of people.values()) {
          if (p.src === 'asker' || p.src === 'thread') {
            p.src = 'seen';
            p.order = 0;
          }
        }
        peopleVersion++;
      }
      readPagePeople(list);
      // (nothing drawn yet: Stips is still asking for the answers itself)
      if (aid && nodes.length && nodes.length !== lastCount) {
        lastCount = nodes.length;
        loadQuestion(aid, nodes.length);
      }
    },
    decorateHtml(node, html) {
      if (html.indexOf('@') === -1) return html;
      const ans = answerOf(node);
      if (!ans) return html;
      const original = originalText(ans);
      if (original == null || original.indexOf('@') === -1) return html;
      resolveUnknown(original);
      return linkMentions(html, original, ans);
    },
  });

  function knownNames() {
    return Array.from(people.values(), (p) => p.name);
  }

  function personByName(name) {
    const n = name.toLowerCase();
    for (const p of people.values()) if (p.name.toLowerCase() === n) return p;
    return null;
  }

  /** Turn "@name" into a profile link, for names that were in the original answer. */
  function linkMentions(html, original, ans) {
    const valid = new Set(F.findMentions(original, knownNames()).map((m) => m.name.toLowerCase()));
    if (!valid.size) return html;
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    const walker = document.createTreeWalker(tpl.content, NodeFilter.SHOW_TEXT);
    const texts = [];
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      if (!t.parentElement || !t.parentElement.closest('a')) texts.push(t);
    }
    let changed = false;
    for (const t of texts) {
      const found = F.findMentions(t.nodeValue, knownNames()).filter((m) => valid.has(m.name.toLowerCase()));
      if (!found.length) continue;
      const frag = document.createDocumentFragment();
      let pos = 0;
      for (const m of found) {
        const p = personByName(m.name);
        if (!p || p.id === ans.userid) continue; // no self-mention links
        frag.appendChild(document.createTextNode(t.nodeValue.slice(pos, m.index)));
        const a = document.createElement('a');
        a.className = 'stx-mention';
        a.href = '/profile/' + p.id;
        a.dataset.uid = String(p.id);
        a.dir = 'auto'; // "@.bar." must read as written inside Hebrew text
        a.title = 'לפרופיל של ' + p.name;
        a.textContent = t.nodeValue.substr(m.index, m.length);
        frag.appendChild(a);
        pos = m.index + m.length;
      }
      if (!pos) continue;
      frag.appendChild(document.createTextNode(t.nodeValue.slice(pos)));
      t.replaceWith(frag);
      changed = true;
    }
    return changed ? tpl.innerHTML : html;
  }

  // Mention links open the profile inside the app, like the site's own links.
  document.addEventListener(
    'click',
    (e) => {
      const a = e.target.closest && e.target.closest('a.stx-mention');
      if (!a || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      navigate(a.getAttribute('href'));
    },
    true
  );

  // page-hook.js opens it through the site's own links service (as a layer,
  // like the site's links). Without it, a normal page load still works.
  function navigate(path) {
    if (document.documentElement.getAttribute('data-stx-nav') === '1') {
      window.dispatchEvent(new CustomEvent('stx:navigate', { detail: path }));
    } else {
      location.assign(path);
    }
  }

  // ------------------------------------------- go to a mentioned answer ---
  //
  // The message links to /ask/ID#answer-ANSID; notifications carry the answer
  // id too. Open its thread and flash it once the question is loaded.

  document.addEventListener(
    'click',
    (e) => {
      const n = e.target.closest && e.target.closest('a.notification');
      const mark = n && n.querySelector('.stx-ans[data-ask]');
      if (!mark) return;
      sessionStorage.setItem(
        GOTO_KEY,
        JSON.stringify({ askId: mark.dataset.ask, ansId: Number(mark.dataset.ans || 0), at: Date.now() })
      );
    },
    true
  );

  function gotoPendingAnswer() {
    const id = askId();
    if (!id || !q.answers) return;
    let ansId = 0;
    const h = location.hash.match(/^#answer-(\d+)$/);
    if (h) ansId = Number(h[1]);
    let g = null;
    try {
      g = JSON.parse(sessionStorage.getItem(GOTO_KEY) || 'null');
    } catch (e) {
      g = null;
    }
    if (!ansId && g && String(g.askId) === id && Date.now() - g.at < 120e3) ansId = g.ansId;
    if (!ansId) return;
    sessionStorage.removeItem(GOTO_KEY);
    if (h) history.replaceState(history.state, '', location.pathname + location.search);
    const idx = q.answers.findIndex((a) => a.id === ansId);
    const list = document.querySelector(T.LIST_SEL);
    if (idx < 0 || !list) return;
    setTimeout(() => {
      const nodes = T.readList(list);
      const n = nodes[idx] && norm(nodes[idx].orig.text).slice(0, 40) === norm(q.answers[idx].text).slice(0, 40)
        ? nodes[idx]
        : nodes.find((x) => norm(x.orig.text).slice(0, 40) === norm(q.answers[idx].text).slice(0, 40));
      if (n) T.reveal(n.item);
    }, 300);
  }

  // ------------------------------------------------------ autocomplete ---

  /** The new-answer box (not edit dialogs: an edit can't add a mention). */
  function isAnswerBox(t) {
    return (
      t && t.tagName === 'TEXTAREA' && !!t.closest('app-add-item-form') &&
      !!t.closest('.add-item-footer, app-action-fab') && !!askId()
    );
  }

  const menu = { el: null, ta: null, q: null, items: [], active: 0 };

  const MAX_ITEMS = 7;

  /**
   * People for the list: first the question, your contacts and your chats,
   * then people you met before, then everyone else from the site's search.
   * Within a group, names that start with what you typed come first.
   */
  function candidates(query) {
    const mine = meNow && meNow.id;
    const reply = T.replyingTo();
    const scored = [];
    const ids = new Set();
    for (const p of people.values()) {
      if (p.id === mine) continue;
      const s = F.matchScore(p.name, query);
      if (!s) continue;
      const r = SRC_RANK[p.src] || 0;
      if (r < CLOSE_RANK && !query.trim()) continue; // "@" alone: this question and your people
      const bonus = reply && reply.name === p.name ? 1 : 0; // the one you're replying to first
      scored.push({ p, g: (r >= CLOSE_RANK ? 2 : 1) + bonus, s, r });
      ids.add(p.id);
    }
    const found = searchResults(query);
    found.list.forEach((p, i) => {
      if (p.id === mine || ids.has(p.id)) return;
      const s = F.matchScore(p.name, query);
      if (s) scored.push({ p: Object.assign({ src: 'search' }, p), g: 0, s, r: -i });
    });
    scored.sort(
      (a, b) =>
        b.g - a.g || b.s - a.s || b.r - a.r || (b.p.order || 0) - (a.p.order || 0) || a.p.name.localeCompare(b.p.name)
    );
    const items = scored.slice(0, MAX_ITEMS).map((x) => x.p);
    items.loading = found.loading;
    return items;
  }

  const SRC_LABEL = {
    asker: 'שאל/ה את השאלה',
    thread: 'בשאלה הזו',
    contact: 'איש/אשת קשר',
    chat: 'יש לכם שיחה בהודעות',
    seen: '',
    search: '',
  };
  const COLORS = ['#e57373', '#f06292', '#ba68c8', '#7986cb', '#4fc3f7', '#4db6ac', '#81c784', '#ffb74d', '#a1887f', '#90a4ae'];

  function avatar(p) {
    const a = el('span', 'stx-mm-avatar');
    a.style.background = COLORS[p.id % COLORS.length];
    a.textContent = p.name.trim().charAt(0);
    if (p.photo) {
      const img = new Image();
      img.alt = '';
      img.onload = () => a.appendChild(img);
      img.src = p.photo;
    }
    return a;
  }

  function closeMenu() {
    if (menu.el) menu.el.remove();
    menu.el = null;
    menu.q = null;
    menu.items = [];
  }

  function refreshMenu() {
    if (menu.ta) updateMenu(menu.ta);
  }

  const SETTING = (k) => !globalThis.StipsSettings || globalThis.StipsSettings.on(k);
  function updateMenu(ta) {
    if (!SETTING('mentions')) return closeMenu();
    const q2 = F.activeQuery(ta.value, ta.selectionStart);
    if (!q2 || ta.selectionStart !== ta.selectionEnd) return closeMenu();
    menu.ta = ta;
    menu.q = q2;
    loadContacts();
    scheduleSearch(q2.query);
    const items = candidates(q2.query);
    const same =
      items.length === menu.items.length &&
      items.every((p, i) => p.id === menu.items[i].id) &&
      !!items.loading === !!menu.items.loading;
    if (!same) menu.active = 0;
    menu.items = items;
    if (!items.length && !items.loading && q2.query.length < 2) return closeMenu();
    if (!items.length && items.loading && !q2.query.trim()) return closeMenu();

    if (!menu.el) {
      menu.el = el('div', 'stx-mention-menu');
      menu.el.setAttribute('role', 'listbox');
      menu.el.addEventListener('mousedown', (e) => e.preventDefault()); // keep the focus in the box
      document.body.appendChild(menu.el);
    }
    if (!same || !menu.el.childElementCount) {
      menu.el.textContent = '';
      if (!items.length) {
        menu.el.appendChild(el('div', 'stx-mm-empty', items.loading ? 'מחפש בסטיפס…' : 'לא נמצאו משתמשים בשם הזה'));
      }
      items.forEach((p, i) => {
        const row = el('div', 'stx-mm-item');
        row.setAttribute('role', 'option');
        row.appendChild(avatar(p));
        const text = el('span', 'stx-mm-text');
        const name = el('span', 'stx-mm-name');
        // <bdi>: "@.bar." reads as written, the row stays right-aligned
        name.appendChild(document.createElement('bdi')).textContent = p.name;
        text.appendChild(name);
        if (SRC_LABEL[p.src]) text.appendChild(el('span', 'stx-mm-src', SRC_LABEL[p.src]));
        row.appendChild(text);
        row.addEventListener('mouseenter', () => setActive(i));
        row.addEventListener('click', () => choose(p));
        menu.el.appendChild(row);
      });
    }
    setActive(menu.active);
    placeMenu();
  }

  function setActive(i) {
    if (!menu.el) return;
    menu.active = Math.max(0, Math.min(i, menu.items.length - 1));
    Array.from(menu.el.querySelectorAll('.stx-mm-item')).forEach((r, k) => {
      r.classList.toggle('stx-active', k === menu.active);
      r.setAttribute('aria-selected', String(k === menu.active));
    });
  }

  function placeMenu() {
    if (!menu.el || !menu.ta) return;
    const r = menu.ta.getBoundingClientRect();
    // Only the part of the page you can see: on a phone the keyboard
    // covers the bottom, and the page may be zoomed in.
    const vv = window.visualViewport;
    const top0 = vv ? vv.offsetTop : 0;
    const left0 = vv ? vv.offsetLeft : 0;
    const vw = vv ? vv.width : window.innerWidth;
    const vh = vv ? vv.height : window.innerHeight;
    const w = Math.max(160, Math.min(300, Math.max(220, r.width), vw - 16));
    menu.el.style.width = w + 'px';
    const left = Math.min(Math.max(r.right - w, left0 + 8), left0 + vw - w - 8);
    menu.el.style.left = Math.round(left) + 'px';
    menu.el.style.right = 'auto';
    const above = r.top - top0;
    const below = top0 + vh - r.bottom;
    // short on room (keyboard open): the list gets shorter, not hidden
    menu.el.style.maxHeight = Math.max(120, Math.min(290, Math.max(above, below) - 14)) + 'px';
    const h = menu.el.offsetHeight;
    let top;
    if (above >= h + 8) top = r.top - h - 6;
    else if (below >= h + 8) top = r.bottom + 6;
    else top = above > below ? top0 + 8 : top0 + vh - h - 8;
    top = Math.min(Math.max(top, top0 + 8), top0 + vh - h - 8);
    menu.el.style.top = Math.round(top) + 'px';
  }

  function choose(p) {
    const ta = menu.ta;
    const q2 = menu.q;
    if (!ta || !q2) return;
    const v = ta.value;
    const before = v.slice(0, q2.at);
    let after = v.slice(ta.selectionStart);
    if (after.startsWith(' ')) after = after.slice(1);
    if (p.src === 'search' || !people.has(p.id)) {
      // Picked from the site's search: now it's someone you mentioned.
      addPerson({ id: p.id, name: p.name, photo: p.photo }, 'seen');
      savePeople();
    }
    const ins = '@' + p.name + ' ';
    T.setFieldValue(ta, before + ins + after, false);
    const c = before.length + ins.length;
    ta.focus();
    ta.setSelectionRange(c, c);
    closeMenu();
    updateBar(ta);
  }

  document.addEventListener(
    'input',
    (e) => {
      if (!isAnswerBox(e.target)) return;
      updateMenu(e.target);
      updateBar(e.target);
    },
    true
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (!menu.el || e.target !== menu.ta) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        const n = menu.items.length;
        if (n) setActive((menu.active + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
      } else if ((e.key === 'Enter' || e.key === 'Tab') && menu.items.length && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        choose(menu.items[menu.active]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu();
      }
    },
    true
  );
  document.addEventListener(
    'keyup',
    (e) => {
      if (isAnswerBox(e.target) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End')) {
        updateMenu(e.target);
      }
    },
    true
  );
  document.addEventListener(
    'click',
    (e) => {
      if (isAnswerBox(e.target)) updateMenu(e.target);
      else if (menu.el && !menu.el.contains(e.target)) closeMenu();
    },
    true
  );
  document.addEventListener('focusout', (e) => {
    if (e.target === menu.ta) setTimeout(() => document.activeElement !== menu.ta && closeMenu(), 150);
  }, true);
  window.addEventListener('resize', placeMenu);
  window.addEventListener('scroll', placeMenu, true);
  if (window.visualViewport) {
    // the phone keyboard opening or closing, and pinch zoom
    window.visualViewport.addEventListener('resize', placeMenu);
    window.visualViewport.addEventListener('scroll', placeMenu);
  }

  // ---------------------------------------------- mention bar (consent) ---

  /** Mentioned people in a draft: known names only, no self, no duplicates. */
  function draftMentions(text) {
    const mine = meNow && meNow.id;
    const seen = new Set();
    const out = [];
    for (const m of F.findMentions(text, knownNames())) {
      const p = personByName(m.name);
      if (!p || p.id === mine || seen.has(p.id)) continue;
      seen.add(p.id);
      out.push(p);
    }
    return out;
  }

  /**
   * Is this answer going out anonymously? The box shows the name it will be
   * posted under: "אנונימי"/"אנונימית" (or the admin name) instead of yours,
   * and no photo.
   */
  function isAnonymous(form) {
    const nick = form.querySelector('.add-item-profile .user-nickname');
    if (!nick) return false;
    const name = norm(nick.textContent);
    if (/^אנונימי/.test(name)) return true;
    const mine = meNow && meNow.name;
    return !!(mine && name && name !== norm(mine));
  }

  /**
   * Send updates for this answer? On by default; switching it off counts for
   * this answer only. Never when posting anonymously: the message would come
   * from your account and reveal you.
   */
  function notifyOn(form) {
    return !isAnonymous(form) && form.__stxNotify !== false;
  }

  function namesLabel(list) {
    const names = list.map((p) => p.name);
    if (names.length <= 2) return names.join(' ו');
    return names.slice(0, 2).join(', ') + ' ועוד ' + (names.length - 2);
  }

  function updateBar(ta) {
    if (!SETTING('mentions')) return;
    const form = ta.closest('app-add-item-form');
    if (!form) return;
    let bar = form.querySelector(':scope > .stx-mention-bar');
    const list = draftMentions(ta.value);
    if (!list.length) {
      if (bar) bar.remove();
      return;
    }
    if (!bar) {
      bar = el('div', 'stx-mention-bar');
      bar.innerHTML =
        ICON_BELL +
        '<div class="stx-mb-text"><span class="stx-mb-main"></span><span class="stx-mb-help"></span></div>' +
        '<button type="button" class="stx-switch" role="switch"><span></span></button>';
      bar.querySelector('.stx-switch').addEventListener('click', (e) => {
        e.preventDefault();
        if (isAnonymous(form)) return; // locked
        form.__stxNotify = !notifyOn(form);
        updateBar(ta);
        ta.focus();
      });
      const banner = form.querySelector(':scope > .stx-compose-banner');
      form.insertBefore(bar, banner ? banner.nextSibling : form.firstChild);
    }
    const anon = isAnonymous(form);
    const on = notifyOn(form);
    const sw = bar.querySelector('.stx-switch');
    sw.setAttribute('aria-checked', String(on));
    sw.setAttribute('aria-disabled', String(anon));
    sw.disabled = anon;
    sw.title = anon ? 'בתשובה אנונימית אי אפשר לשלוח עדכון' : on ? 'כיבוי שליחת העדכון' : 'הפעלת שליחת העדכון';
    bar.classList.toggle('stx-on', on);
    bar.classList.toggle('stx-anon', anon);
    const capped = list.slice(0, LIMITS.perAnswer);
    const plural = capped.length > 1;
    const main = anon
      ? 'תשובה אנונימית: ' + namesLabel(capped) + ' לא יקבל' + (plural ? 'ו' : '/ה') + ' עדכון'
      : on
        ? namesLabel(capped) + ' יקבל' + (plural ? 'ו' : '/ה') + ' עדכון בהודעה פרטית'
        : namesLabel(capped) + ' לא יקבל' + (plural ? 'ו' : '/ה') + ' עדכון';
    const help = anon
      ? 'העדכון נשלח מהחשבון שלך, ולכן היה חושף אותך.'
      : on && list.length > LIMITS.perAnswer
        ? 'רק ' + LIMITS.perAnswer + ' הראשונים יקבלו עדכון.'
        : on && !store.get(INTRO_KEY, false)
          ? 'אחרי שהתשובה תתפרסם, Stips++ ישלח מהחשבון שלך הודעה קצרה שכתוב בה שהיא אוטומטית.'
          : '';
    bar.querySelector('.stx-mb-main').textContent = main;
    const h = bar.querySelector('.stx-mb-help');
    h.textContent = help;
    h.hidden = !help;
  }

  // Keep the bar in step with the box: removed when the box is emptied or
  // closed, locked/unlocked when you switch to or from anonymous.
  setInterval(() => {
    document.querySelectorAll('.stx-mention-bar').forEach((bar) => {
      const form = bar.closest('app-add-item-form');
      const ta = form && form.querySelector('textarea');
      if (!ta || !T.composerOpen(ta) || !draftMentions(ta.value).length) {
        bar.remove();
        if (form && (!ta || !ta.value.trim())) delete form.__stxNotify; // next answer starts on again
        return;
      }
      if (bar.classList.contains('stx-anon') !== isAnonymous(form)) updateBar(ta);
    });
  }, 500);

  // ------------------------------------------- send after publishing ---

  let pendingPost = null;

  function notePost(form) {
    const ta = form.querySelector('textarea');
    if (!isAnswerBox(ta) || !ta.value.trim()) return;
    if (pendingPost && Date.now() - pendingPost.at < 3000) return;
    const list = draftMentions(ta.value);
    closeMenu();
    if (!list.length) return;
    const notifyThis = notifyOn(form);
    delete form.__stxNotify; // the next answer starts on again
    if (notifyThis) store.set(INTRO_KEY, true);
    pendingPost = {
      askId: askId(),
      text: ta.value,
      mentions: list,
      notify: notifyThis,
      anonymous: isAnonymous(form),
      known: q.answers && q.id === askId() ? new Set(q.answers.map((a) => a.id)) : null,
      title: questionTitle(),
      at: Date.now(),
    };
    trace('send clicked', {
      ask: pendingPost.askId,
      mentions: list.map((p) => p.name + '#' + p.id),
      notify: pendingPost.notify,
      knownAnswers: pendingPost.known ? pendingPost.known.size : null,
      anonymous: pendingPost.anonymous,
    });
    if (pendingPost.notify) findPublished(pendingPost);
    else pendingPost = null;
  }

  const plainText = (t) => norm(F.plain(t));

  /** My new answer in the list, or null. */
  function pickPublished(post, answers, mine) {
    const fresh = answers.filter((a) => (post.known ? !post.known.has(a.id) : true));
    const want = plainText(post.text);
    const same = (a) => {
      const t = plainText(a.text);
      return t === want || t.slice(0, 40) === want.slice(0, 40);
    };
    // Mine by user id; an anonymous answer can only be told by its text.
    const byMe = fresh.filter((a) => a.userid === mine.id);
    const found =
      byMe.reverse().find(same) ||
      (post.known && byMe.length ? byMe[0] : null) ||
      fresh.filter((a) => a.anon).reverse().find(same) ||
      null;
    return found;
  }

  function questionTitle() {
    const t = document.querySelector('app-item-screen .title');
    return norm(t ? t.textContent : document.title.replace(/\s*-\s*סטיפס\s*$/, ''));
  }

  // Wait for the answer to show up in Stips (it is published by the site
  // itself), then notify. If it never shows up (send failed), nothing is sent.
  async function findPublished(post) {
    const mine = await me();
    if (!mine) {
      trace('not logged in (user.get_app_user failed)');
      if (post.notify) T.toast('לא נשלח עדכון: לא הצלחנו לזהות את המשתמש שלך');
      return;
    }
    for (let i = 0; i < 15; i++) {
      await sleep(i ? 2000 : 1500);
      if (pendingPost !== post) return;
      let answers;
      try {
        answers = await fetchAnswers(post.askId);
      } catch (e) {
        continue;
      }
      const ans = pickPublished(post, answers, mine);
      if (!ans) continue;
      pendingPost = null;
      trace('answer published', { ans: ans.id, anon: ans.anon });
      if (ans.anon || ans.userid !== mine.id) {
        // A private message comes from your account and would reveal you.
        T.toast('התשובה פורסמה באנונימיות, לכן לא נשלח עדכון למתויגים');
        return;
      }
      await notify(post, ans.id, mine);
      return;
    }
    trace('answer not found after sending', { ask: post.askId });
    if (pendingPost === post) pendingPost = null;
  }

  async function notify(post, ansId, mine) {
    const now = Date.now();
    const log = store.get(LOG_KEY, { sent: [], bad: {} });
    log.sent = (log.sent || []).filter((s) => now - s.t < 24 * 3600e3);
    if (log.v !== 2) log.bad = {}; // older versions marked people too eagerly
    log.v = 2;
    log.bad = log.bad || {};
    const ok = [];
    const failed = [];
    let limited = false;
    const recipients = post.mentions.filter((p) => p.id !== mine.id).slice(0, LIMITS.perAnswer);
    for (const p of recipients) {
      if (log.sent.some((s) => s.to === p.id && (s.ans === ansId || (s.ask === post.askId && now - s.t < LIMITS.sameQuestionMs)))) {
        trace('skipped: already notified about this question', { to: p.id });
        continue;
      }
      if (log.bad[p.id] && now - log.bad[p.id] < LIMITS.unreachableMs) {
        failed.push(p.name);
        continue;
      }
      const hour = log.sent.filter((s) => Date.now() - s.t < 3600e3).length;
      if (hour >= LIMITS.perHour || log.sent.length >= LIMITS.perDay) {
        limited = true;
        break;
      }
      if (ok.length || failed.length) await sleep(LIMITS.gapMs);
      const msg = F.buildMessage({ toName: p.name, askId: post.askId, ansId, title: post.title });
      let j = null;
      try {
        j = await api('messages.send', { touserid: p.id, msg }, true);
      } catch (e) {
        j = null;
      }
      trace('messages.send', { to: p.id, status: j && j.status, error: j && j.error_code, newid: j && j.data && j.data.newid });
      if (j && j.status === 'ok' && j.data && j.data.newid) {
        ok.push(p.name);
        log.sent.push({ to: p.id, ask: post.askId, ans: ansId, t: Date.now() });
        const sent = store.get(SENT_KEY, []);
        sent.push({ id: Number(j.data.newid) || 0, from: (meNow && meNow.id) || 0, to: p.id, ask: post.askId, ans: ansId || 0 });
        store.set(SENT_KEY, sent.slice(-300));
      } else {
        failed.push(p.name);
        const code = String((j && j.error_code) || '');
        // Blocked / can't receive: don't try this person again for a while.
        if (/BLOCK|NOT_ALLOWED|PRIVATE|DISABLED/i.test(code)) log.bad[p.id] = Date.now();
        // The site says slow down (or the account is limited): stop here.
        if (/BANNED|LIMIT|FLOOD|SPAM|TOO_MANY/i.test(code)) {
          limited = true;
          break;
        }
      }
    }
    store.set(LOG_KEY, log);

    const parts = [];
    if (ok.length) parts.push('נשלח עדכון ל' + namesLabel(ok.map((name) => ({ name }))));
    if (failed.length) parts.push('לא ניתן לשלוח עדכון ל' + namesLabel(failed.map((name) => ({ name }))));
    if (limited) parts.push('הגעת למגבלת העדכונים, נסו שוב מאוחר יותר');
    if (parts.length) T.toast(parts.join(' · '));
  }

  document.addEventListener(
    'click',
    (e) => {
      const btn = e.target.closest && e.target.closest('app-add-item-form button[type="submit"]');
      if (btn) notePost(btn.closest('app-add-item-form'));
    },
    true
  );
})();
