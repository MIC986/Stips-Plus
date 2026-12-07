/*
 * Stips+ — notifications (runs in the page, before the site's app).
 *
 * 1. Mentions
 * A mention reaches people as a normal Stips private message that says it was
 * sent automatically by Stips+ (see mention-format.js). For users of the
 * extension we move those messages out of the chats and into Stips' own
 * notifications screen ("עדכונים"):
 *
 *   notifications.list  -> mention messages are added as notifications
 *   messages.list       -> conversations that only hold mentions are hidden
 *   messages.from_user  -> mention messages are hidden inside a chat
 *   messages.count      -> unread mentions count as notifications, not messages
 *
 * 2. Replies to your answers. Stips already tells you when a question you
 *    answered gets a new answer. When such a notification arrives we read
 *    that question's answers, and every answer whose "^" points at one of
 *    yours becomes its own notification: "X replied to your answer".
 *
 * 3. Emoji. Stips drops 4-byte characters (most emoji). Everything the site
 *    sends goes out with those emoji as short codes (see emoji.js), and every
 *    answer from the API comes back with the codes turned into emoji, so the
 *    whole site (answers, questions, chats, notifications) shows them.
 *
 * We only change the site's own API answers in this tab, nothing is sent
 * anywhere. Any error leaves the site's answer as it was.
 */
(function () {
  'use strict';

  const root = typeof window !== 'undefined' ? window : globalThis;
  const F = root.StipsMentionFormat;
  const M = root.StipsMarkers;
  const E = root.StipsEmoji || null;
  const NET = root.StipsNet || { fetch: (u, o) => fetch(u, o) };

  /** Read an API answer, with emoji codes turned back into emoji. */
  function readJson(r) {
    return r.text().then((t) => JSON.parse(E ? E.decode(t) : t));
  }
  if (!F || !M || root.__stipsPlusHook) return;
  root.__stipsPlusHook = true;

  const INBOX_KEY = 'stipsPlusMentionInbox';
  const KEEP_DAYS = 60;
  const MAX_ITEMS = 200;
  const WATCH = new Set(['notifications.list', 'messages.list', 'messages.from_user', 'messages.count', 'user.get_app_user']);

  // ---------------------------------------------------------------- inbox ---
  //
  // { me: {id, name}, items: { msgId: mention }, regular: { userId: 1 },
  //   hidden: { userId: unreadCount }, lastRawCount, lastRawNtf,
  //   replies: { answerId: reply }, scanned: { askId: {at, ntf} }, since }

  function load() {
    let b = null;
    try {
      b = JSON.parse(localStorage.getItem(INBOX_KEY));
    } catch (e) {
      b = null;
    }
    b = b && typeof b === 'object' ? b : {};
    b.items = b.items || {};
    b.regular = b.regular || {};
    b.hidden = b.hidden || {};
    b.replies = b.replies || {};
    b.scanned = b.scanned || {};
    if (!b.since) b.since = Date.now(); // replies older than this aren't "new"
    return b;
  }

  function save(b) {
    const cutoff = Date.now() - KEEP_DAYS * 864e5;
    for (const box of [b.items, b.replies]) {
      const ids = Object.keys(box).sort((x, y) => timeOf(box[y]) - timeOf(box[x]));
      ids.forEach((id, i) => {
        if (i >= MAX_ITEMS || timeOf(box[id]) < cutoff) delete box[id];
      });
    }
    for (const id of Object.keys(b.scanned)) {
      if (b.scanned[id].at < cutoff) delete b.scanned[id];
    }
    try {
      localStorage.setItem(INBOX_KEY, JSON.stringify(b));
    } catch (e) {
      // ignore
    }
  }

  function timeOf(x) {
    const t = Date.parse(String((x && x.time) || '').replace(/\//g, '-').replace(' ', 'T'));
    return isNaN(t) ? 0 : t;
  }

  /** Keep the signed-in user (from our own request or the site's). */
  function rememberMe(j) {
    const m = F.appUserOf(j);
    if (!m) return false;
    const box = load();
    box.me = { id: m.id, name: m.name, at: Date.now() };
    save(box);
    return false; // the site's answer itself is not changed
  }

  // Who am I (to tell mentions I got from ones I sent).
  let meLoading = null;
  function ensureMe() {
    const b = load();
    if (b.me && b.me.id && Date.now() - (b.me.at || 0) < 864e5) return Promise.resolve();
    if (meLoading) return meLoading;
    meLoading = NET.fetch('/api?name=user.get_app_user', { credentials: 'include' })
      .then(readJson)
      .then(rememberMe)
      .catch(() => {})
      .finally(() => {
        meLoading = null;
      });
    return meLoading;
  }

  function peerOf(m) {
    const p = m.itemProfile || m.item_profile || {};
    return { id: Number(p.userid || 0), name: p.nickname || '', photostamp: p.photostamp || '' };
  }

  /** Is this message a mention notification, and is it to me? */
  function classify(m, b) {
    const parsed = F.parseMessage(m.msg);
    if (!parsed) return null;
    const peer = peerOf(m);
    let incoming;
    if (b.me && b.me.name) incoming = parsed.toName === b.me.name;
    else incoming = !(peer.name && parsed.toName === peer.name); // addressed to the other side = I sent it
    return { parsed, peer, incoming };
  }

  function remember(b, m, c) {
    if (!c.incoming || !m.id) return;
    const id = String(m.id);
    const old = b.items[id];
    b.items[id] = {
      id,
      fromId: c.peer.id,
      fromName: c.peer.name,
      askId: c.parsed.askId,
      ansId: c.parsed.ansId,
      title: c.parsed.title,
      time: m.time || (old && old.time) || '',
      viewed: old ? old.viewed : false,
    };
  }

  // ------------------------------------------------------------ handlers ---

  function onMessagesList(j) {
    const list = j.data && j.data.messages;
    if (!Array.isArray(list)) return false;
    const b = load();
    const out = [];
    for (const m of list) {
      const c = classify(m, b);
      const peer = peerOf(m);
      if (!c) {
        if (peer.id) {
          b.regular[peer.id] = 1;
          delete b.hidden[peer.id];
        }
        out.push(m);
        continue;
      }
      remember(b, m, c);
      const unread = Number(m.newCount || (m.new ? 1 : 0)) || 0;
      if (!b.regular[peer.id] && unread <= 1) {
        // A conversation of mentions only: it lives in notifications.
        if (peer.id) b.hidden[peer.id] = unread;
        continue;
      }
      // A real chat whose last message is a mention: keep the chat, show a
      // short line instead of the automatic message.
      if (peer.id) b.hidden[peer.id] = unread <= 1 ? unread : 0;
      if (unread <= 1) {
        m.new = false;
        if ('newCount' in m) m.newCount = 0;
      }
      m.msg = c.incoming ? '🔔 תייג/ה אותך בתשובה' : '🔔 תייגת בתשובה';
      out.push(m);
    }
    j.data.messages = out;
    save(b);
    return true;
  }

  function onConversation(j) {
    const list = j.data && j.data.messages;
    if (!Array.isArray(list)) return false;
    const b = load();
    const out = list.filter((m) => {
      const c = classify(m, b);
      if (c) remember(b, m, c);
      return !c;
    });
    const peers = list.map(peerOf).filter((p) => p.id && (!b.me || p.id !== b.me.id));
    // Opening a chat marks it read on Stips, so nothing of it is unread any more.
    peers.forEach((p) => delete b.hidden[p.id]);
    if (out.length && peers.length) b.regular[peers[0].id] = 1;
    j.data.messages = out;
    save(b);
    return out.length !== list.length;
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  function asNotification(x) {
    return {
      id: 'stx-mention-' + x.id,
      type: 'stx_mention',
      viewed: !!x.viewed,
      time: x.time,
      linkPageName: 'ask',
      linkItemId: x.askId,
      msgText: '',
      pointsRemoved: 0,
      contentHtml:
        '<span class="stx-ntf-at" aria-hidden="true">@</span>' +
        '<em>' + esc(x.fromName || 'מישהו') + '</em> תייג/ה אותך בתשובה בשאלה ' +
        '<cite>' + esc(F.clip(x.title, 80)) + '</cite>' +
        '<span class="stx-ans" hidden data-ask="' + Number(x.askId) + '" data-ans="' + Number(x.ansId || 0) + '"></span>',
    };
  }

  const ICON_REPLY =
    '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z"/></svg>';

  function replyNotification(x) {
    return {
      id: 'stx-reply-' + x.id,
      type: 'stx_reply',
      viewed: !!x.viewed,
      time: x.time,
      linkPageName: 'ask',
      linkItemId: x.askId,
      msgText: '',
      pointsRemoved: 0,
      contentHtml:
        '<span class="stx-ntf-re" aria-hidden="true">' + ICON_REPLY + '</span>' +
        '<em>' + esc(x.fromName || 'מישהו') + '</em> הגיב/ה לתשובה שלך' +
        (x.title ? ' בשאלה <cite>' + esc(F.clip(x.title, 80)) + '</cite>' : '') +
        (x.text ? '<span class="stx-ntf-quote">' + esc(F.clip(x.text, 90)) + '</span>' : '') +
        '<span class="stx-ans" hidden data-ask="' + Number(x.askId) + '" data-ans="' + Number(x.id || 0) + '"></span>',
    };
  }

  function onNotifications(j, params) {
    if (!Array.isArray(j.data)) return false;
    const page = Number((params && params.page) || 1);
    if (page !== 1) return false;
    const b = load();
    const mentions = Object.values(b.items).filter((x) => x.askId);
    const replies = Object.values(b.replies).filter((x) => x.askId);
    if (!mentions.length && !replies.length) return false;
    const merged = j.data
      .filter((x) => !/^stx-/.test(String(x && x.id)))
      .concat(mentions.map(asNotification), replies.map(replyNotification));
    merged.sort((x, y) => timeOf(y) - timeOf(x));
    j.data = merged;
    // The list is on screen now: like Stips, count them as seen.
    mentions.forEach((x) => (x.viewed = true));
    replies.forEach((x) => (x.viewed = true));
    save(b);
    return true;
  }

  function unseenMentions(b) {
    return (
      Object.values(b.items).filter((x) => !x.viewed).length +
      Object.values(b.replies).filter((x) => !x.viewed).length
    );
  }

  // ------------------------------------------------ replies to my answers ---

  /**
   * Replies to my answers in one question. answers: [{id, text, time, userid,
   * name}] oldest first, as the site lists them. Pure, for the tests too.
   */
  function findReplies(answers, myId) {
    const out = [];
    if (!myId) return out;
    answers.forEach((a, i) => {
      const t = M.parentIndex(i, M.parseMarker(a.text));
      if (t < 0) return;
      const parent = answers[t];
      if (parent.userid !== myId || a.userid === myId) return;
      out.push({ reply: a, parent });
    });
    return out;
  }

  /** Add newly found replies to the inbox. Returns how many were new. */
  function rememberReplies(b, askId, title, found) {
    let added = 0;
    for (const { reply: a, parent } of found) {
      const id = String(a.id);
      if (b.replies[id]) continue;
      b.replies[id] = {
        id: a.id,
        askId: Number(askId),
        parentId: parent.id,
        fromId: a.userid || 0,
        fromName: a.name || '',
        title: title || '',
        text: String(a.text || '').replace(/^\s*\^+\d*\s*|\s*\d*\^+\s*$/g, ''),
        time: a.time || '',
        // Replies from before the extension was installed aren't news.
        viewed: timeOf(a) < b.since,
      };
      added++;
    }
    return added;
  }

  function apiGet(name, params) {
    return NET.fetch('/api?name=' + name + '&api_params=' + encodeURIComponent(JSON.stringify(params)), {
      credentials: 'include',
    }).then(readJson);
  }

  async function fetchAnswers(askId) {
    const all = [];
    for (let page = 1; page <= 10; page++) {
      const j = await apiGet('objectlist', { askid: Number(askId), method: 'ans.for_item', page });
      const data = j && Array.isArray(j.data) ? j.data : [];
      if (!data.length) break;
      for (const x of data) {
        if (!x || !x.data) continue;
        const p = (x.extra && x.extra.item_profile) || {};
        const anon = !!(x.data.anonflg || p.anonflg);
        all.push({
          id: x.data.id,
          text: String(x.data.a || ''),
          time: x.data.time || '',
          userid: anon ? 0 : Number(p.userid || 0),
          name: anon ? x.data.name || 'אנונימי' : p.nickname || x.data.name || '',
        });
      }
    }
    return all;
  }

  function fetchTitle(askId) {
    const o = encodeURIComponent(JSON.stringify({ objType: 'ask', data: { id: String(askId) } }));
    return NET.fetch('/api?name=omniobj&rest_action=GET&omniobj=' + o, { credentials: 'include' })
      .then(readJson)
      .then((j) => {
        const d = j && j.data && j.data.omniOmniObj && j.data.omniOmniObj.data;
        return (d && d.q) || '';
      })
      .catch(() => '');
  }

  // Which questions to look at: the ones Stips just notified about.
  function asksToScan(list, b) {
    const latest = new Map();
    for (const x of list || []) {
      if (!x || x.linkPageName !== 'ask' || !x.linkItemId || /^stx-/.test(String(x.id))) continue;
      const id = String(x.linkItemId);
      const t = timeOf(x);
      if (!latest.has(id) || t > latest.get(id)) latest.set(id, t);
    }
    return Array.from(latest, ([id, t]) => ({ id, t }))
      .sort((a, c) => c.t - a.t)
      .slice(0, 8)
      .filter((x) => !b.scanned[x.id] || b.scanned[x.id].ntf < x.t);
  }

  // Only ever with the list the site itself just loaded: never load the
  // notification list ourselves, because Stips then counts them as seen.
  let scanning = null;
  function refreshReplies(list) {
    if (!Array.isArray(list)) return Promise.resolve();
    if (scanning) return scanning;
    scanning = (async () => {
      await ensureMe();
      if (!load().me) return;
      for (const ask of asksToScan(list, load())) {
        const answers = await fetchAnswers(ask.id);
        const b = load();
        const found = findReplies(answers, b.me && b.me.id).filter((r) => !b.replies[String(r.reply.id)]);
        const title = found.length ? await fetchTitle(ask.id) : '';
        const box = load();
        rememberReplies(box, ask.id, title, found);
        box.scanned[ask.id] = { at: Date.now(), ntf: ask.t };
        save(box);
      }
    })()
      .catch(() => {})
      .finally(() => {
        scanning = null;
      });
    return scanning;
  }

  function onCount(j) {
    const d = j.data;
    if (!d || typeof d !== 'object') return false;
    const b = load();
    let changed = false;
    if (typeof d.messagesCount === 'number') {
      const hidden = Object.values(b.hidden).reduce((s, n) => s + (Number(n) || 0), 0);
      if (hidden) {
        d.messagesCount = Math.max(0, d.messagesCount - hidden);
        changed = true;
      }
    }
    const extra = unseenMentions(b);
    if (extra && typeof d.notificationsCount === 'number') {
      d.notificationsCount += extra;
      changed = true;
    }
    return changed;
  }

  // ------------------------------------------- read new messages first ---
  //
  // When the unread count goes up we look at the newest conversations before
  // the site shows the count, so a mention doesn't ring as a new message.

  function rawCounts(text) {
    try {
      const d = JSON.parse(text).data || {};
      return {
        msg: typeof d.messagesCount === 'number' ? d.messagesCount : null,
        ntf: typeof d.notificationsCount === 'number' ? d.notificationsCount : null,
      };
    } catch (e) {
      return { msg: null, ntf: null };
    }
  }

  function refreshInbox() {
    const p = encodeURIComponent(JSON.stringify({ page: 1 }));
    return NET.fetch('/api?name=messages.list&api_params=' + p, { credentials: 'include' })
      .then(readJson)
      .then((j) => {
        if (j && j.status === 'ok') onMessagesList(j);
      })
      .catch(() => {});
  }

  // In node (tests) there is no page to hook: hand out the handlers.
  if (typeof XMLHttpRequest === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) {
      module.exports = {
        onMessagesList, onConversation, onNotifications, onCount, load, save, INBOX_KEY, rememberMe,
        findReplies, rememberReplies, asksToScan, replyNotification,
      };
    }
    return;
  }

  // ------------------------------------------------------- XHR plumbing ---

  function requestInfo(url, body) {
    let name = '';
    let params = null;
    const read = (sp) => {
      name = name || sp.get('name') || '';
      const ap = sp.get('api_params');
      if (ap && !params) {
        try {
          params = JSON.parse(ap.replace(/~MODU_PLUS_SIGN~/g, '+'));
        } catch (e) {
          params = null;
        }
      }
    };
    try {
      const u = new URL(url, location.href);
      if (!/\/api$/.test(u.pathname)) return null;
      read(u.searchParams);
      if (typeof body === 'string') read(new URLSearchParams(body));
    } catch (e) {
      return null;
    }
    return name ? { name, params } : null;
  }

  function transform(info, raw) {
    const j = JSON.parse(raw);
    if (!j || j.status !== 'ok') return raw;
    let changed = false;
    if (info.name === 'messages.list') changed = onMessagesList(j);
    else if (info.name === 'messages.from_user') changed = onConversation(j);
    else if (info.name === 'notifications.list') changed = onNotifications(j, info.params);
    else if (info.name === 'messages.count') changed = onCount(j);
    else if (info.name === 'user.get_app_user') changed = rememberMe(j);
    return changed ? JSON.stringify(j) : raw;
  }

  const XP = XMLHttpRequest.prototype;
  const origOpen = XP.open;
  const origSend = XP.send;
  // The site's zone.js patches addEventListener after us: always call the
  // current one up the chain, so the site's handlers stay inside its zone.
  const parentAdd = function (target, type, listener, opts) {
    return Object.getPrototypeOf(XP).addEventListener.call(target, type, listener, opts);
  };
  const dResponse = Object.getOwnPropertyDescriptor(XP, 'response');
  const dText = Object.getOwnPropertyDescriptor(XP, 'responseText');
  if (!dResponse || !dText) return;

  function isApi(url) {
    try {
      const u = new URL(url, location.href);
      return /(^|\.)stips\.co\.il$/.test(u.hostname) || u.origin === location.origin ? /\/api$/.test(u.pathname) : false;
    } catch (e) {
      return false;
    }
  }

  XP.open = function (method, url) {
    this.__stxUrl = String(url);
    this.__stx = null;
    this.__stxOut = undefined;
    this.__stxApi = isApi(this.__stxUrl);
    if (this.__stxApi && E) {
      // Emoji in the query (short requests are sent as GET).
      try {
        const q = this.__stxUrl.indexOf('?');
        if (q !== -1) {
          const enc = E.encodeForm(this.__stxUrl.slice(q + 1));
          if (enc !== this.__stxUrl.slice(q + 1)) {
            this.__stxUrl = this.__stxUrl.slice(0, q + 1) + enc;
            const args = Array.prototype.slice.call(arguments);
            args[1] = this.__stxUrl;
            return origOpen.apply(this, args);
          }
        }
      } catch (e) {
        // send as it was
      }
    }
    return origOpen.apply(this, arguments);
  };

  XP.send = function (body) {
    if (this.__stxApi && E && typeof body === 'string') {
      // Emoji in the body (long requests are sent as POST).
      try {
        const enc = E.encodeForm(body);
        if (enc !== body) {
          body = enc;
          arguments[0] = enc;
        }
      } catch (e) {
        // send as it was
      }
    }
    try {
      const info = requestInfo(this.__stxUrl, body);
      if (info && WATCH.has(info.name)) {
        this.__stx = info;
        ensureMe();
      }
    } catch (e) {
      this.__stx = null;
    }
    return origSend.apply(this, arguments);
  };

  function patched(xhr, raw) {
    if (!(xhr.__stx || xhr.__stxApi) || xhr.readyState !== 4 || typeof raw !== 'string' || !raw) return raw;
    if (xhr.__stxOut !== undefined && xhr.__stxRaw === raw) return xhr.__stxOut;
    let out = raw;
    try {
      if (E) out = E.decode(out);
    } catch (e) {
      out = raw;
    }
    if (xhr.__stx) {
      try {
        out = transform(xhr.__stx, out);
      } catch (e) {
        // keep what we have
      }
    }
    xhr.__stxRaw = raw;
    xhr.__stxOut = out;
    return out;
  }

  Object.defineProperty(XP, 'response', {
    configurable: true,
    enumerable: dResponse.enumerable,
    get() {
      return patched(this, dResponse.get.call(this));
    },
  });
  Object.defineProperty(XP, 'responseText', {
    configurable: true,
    enumerable: dText.enumerable,
    get() {
      return patched(this, dText.get.call(this));
    },
  });

  /** What to check before the site sees this answer (a promise), or null. */
  function workBefore(xhr) {
    const info = xhr.__stx;
    if (!info) return null;
    let raw = '';
    try {
      raw = dText.get.call(xhr);
    } catch (e) {
      return null;
    }
    if (info.name === 'messages.count') {
      const n = rawCounts(raw);
      const b = load();
      const msgGrew = n.msg != null && n.msg > (b.lastRawCount || 0);
      if (n.msg != null) b.lastRawCount = n.msg;
      if (n.ntf != null) b.lastRawNtf = n.ntf;
      save(b);
      // Is the new message a mention? (Notifications are not looked at here:
      // loading the notification list makes Stips count them as seen, so
      // replies to your answers are checked when you open the list yourself.)
      return msgGrew ? refreshInbox() : null;
    }
    if (info.name === 'notifications.list' && Number((info.params && info.params.page) || 1) === 1) {
      let list = null;
      try {
        const j = JSON.parse(raw);
        list = j && j.status === 'ok' && Array.isArray(j.data) ? j.data : null;
      } catch (e) {
        list = null;
      }
      return list ? refreshReplies(list) : null;
    }
    return null;
  }

  // Hold the site's "load" handler of messages.count / notifications.list
  // while we check what's new (at most a moment; on any error it goes
  // through at once).
  const HOLD = new Set(['messages.count', 'notifications.list']);
  XP.addEventListener = function (type, listener, opts) {
    let hold = false;
    if (type === 'load' && typeof listener === 'function') {
      try {
        const info = requestInfo(this.__stxUrl || '');
        hold = !!info && HOLD.has(info.name);
      } catch (e) {
        hold = false;
      }
    }
    if (!hold) return parentAdd(this, type, listener, opts);
    const xhr = this;
    const wrapped = function (ev) {
      const ctx = this;
      const go = () => {
        xhr.__stxOut = undefined; // recompute with what we now know
        listener.call(ctx, ev);
      };
      let work = null;
      try {
        work = workBefore(xhr);
      } catch (e) {
        work = null;
      }
      if (!work) return go();
      let done = false;
      const once = () => {
        if (!done) {
          done = true;
          go();
        }
      };
      setTimeout(once, 4000);
      work.then(once, once);
      return undefined;
    };
    return parentAdd(this, type, wrapped, opts);
  };
})();
