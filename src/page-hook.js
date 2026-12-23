/*
 * Stips++ — notifications (runs in the page, before the site's app).
 *
 * 1. Mentions
 * A mention reaches people as a normal Stips private message that says it was
 * sent automatically by Stips++ (see mention-format.js). For users of the
 * extension we move those messages out of the chats and into Stips' own
 * notifications screen ("עדכונים"):
 *
 *   notifications.list  -> mention messages are added as notifications
 *   messages.list       -> conversations that only hold mentions are hidden
 *   messages.from_user  -> mention messages are hidden inside a chat
 *   messages.count      -> unread mentions count as notifications, not messages
 *
 * 2. Replies to your answers. We keep a list of the questions you answered
 *    (seen when you post an answer or open a question). When Stips' count of
 *    notifications goes up (answering turns on "קבלת עדכונים", so every new
 *    answer there rings), we read those questions' answers before the bell
 *    updates, and every answer whose "^" points at one of yours becomes its
 *    own notification: "X replied to your answer". Opening the notification
 *    list also checks the questions it links to.
 *
 * 4. Answers you already saw live. Stips marks notifications read only when
 *    the "עדכונים" screen opens. A new answer that live.js showed you on a
 *    question you follow is read already, so its notification isn't counted
 *    on the bell and shows as read in the list (nothing is sent to Stips).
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
  const R = root.StipsRepeat || null; // "(a*5)" <-> "aaaaa" (repeat.js)
  const NET = root.StipsNet || { fetch: (u, o) => fetch(u, o) };
  const PF = root.StipsProfileFormat || null;
  const SF = root.StipsSyncFormat || null; // saved settings, right after the look (sync-format.js)
  const QF = root.StipsQuestionFormat || null; // a question's own look (question-format.js)
  const CF = root.StipsCardFormat || null; // questions and answers in a profile's text (card-format.js)
  let profilePage = null; // Stips's profile page component, the last one opened

  /** Read an API answer, with emoji codes turned back into emoji. */
  function readJson(r) {
    return r.text().then((t) => JSON.parse(R ? R.decode(E ? E.decode(t) : t) : E ? E.decode(t) : t));
  }
  if (!F || !M || root.__stipsPlusHook) return;
  root.__stipsPlusHook = true;

  // Stips's check that refuses a letter 3 times in a row (C_.doubleLetters,
  // a few regular expressions): a run of up to 5 is fine, it is sent as
  // "(a*5)" (repeat.js). 6 and more: Stips still says no, with its own message.
  if (R) {
    const origTest = RegExp.prototype.test;
    // is this one of those checks? (asked once per expression: the page tests a lot)
    const isCheck = new WeakMap();
    RegExp.prototype.test = function (str) {
      if (typeof str === 'string' && str.length > 2) {
        let c = isCheck.get(this);
        if (c === undefined) {
          const src = this.source;
          c = src.length < 64 && src.indexOf('\\1{') !== -1 && src.indexOf('u05d') !== -1;
          isCheck.set(this, c);
        }
        if (c && R.hasRun(str)) return origTest.call(this, R.forCheck(str));
      }
      return origTest.apply(this, arguments);
    };
  }

  const INBOX_KEY = 'stipsPlusMentionInbox';
  const NTF_SEEN_KEY = 'stipsPlusNtfSeen'; // notifications already seen on the live screen (live.js)
  const SENT_KEY = 'stipsPlusMentionSent'; // written by mentions.js when it sends one
  const KEEP_DAYS = 60;
  const MAX_ITEMS = 200;
  const WATCH = new Set([
    'notifications.list', 'messages.list', 'messages.from_user', 'messages.count', 'user.get_app_user',
    'objectlist', 'omniobj', 'profile.page_data', 'user.login',
  ]);
  const MINE_DAYS = 21; // questions you answered are watched this long
  const MINE_SCAN = 5; // at most this many are checked when the bell rings

  // ---------------------------------------------------------------- inbox ---
  //
  // { me: {id, name}, items: { msgId: mention }, regular: { userId: 1 },
  //   hidden: { userId: unreadCount }, lastRawCount, lastRawNtf,
  //   replies: { answerId: reply }, scanned: { askId: {at, ntf} }, since,
  //   mine: { askId: lastTime }, myAns: { answerId: 1 },
  //   pend: { userId: { msgId: 1 } } = unread mention messages per chat }

  function read(key) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return v && typeof v === 'object' ? v : null;
    } catch (e) {
      return null;
    }
  }

  function load() {
    return normalize(read(INBOX_KEY) || {});
  }

  function normalize(b) {
    b.items = b.items || {};
    b.regular = b.regular || {};
    b.hidden = b.hidden || {};
    b.pend = b.pend || {};
    b.replies = b.replies || {};
    b.scanned = b.scanned || {};
    b.mine = b.mine || {};
    b.myAns = b.myAns || {};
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
    const mineCut = Date.now() - MINE_DAYS * 864e5;
    for (const id of Object.keys(b.mine)) {
      if (b.mine[id] < mineCut) delete b.mine[id];
    }
    const ans = Object.keys(b.myAns);
    if (ans.length > 300) ans.slice(0, ans.length - 300).forEach((id) => delete b.myAns[id]);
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

  // ------------------------------------------- answers already seen live ---
  //
  // live.js writes each new answer it showed on screen to LIVE_READ_KEY:
  // { ask, ans, t (the answer's time), at (when shown), ring (its question
  // rings for you and it isn't yours) }. The bell gets one notification per
  // such answer, a moment before or after we show it, so each answer that
  // rings is paired with one rise of Stips's count, and the pairs aren't
  // counted. Stips clears all when the "עדכונים" screen opens.
  const LIVE_READ_KEY = 'stipsPlusLiveRead';
  /** The setting (off by default, as in Stips: they stay unread). */
  function liveSeenReadOn() {
    try {
      if (root.StipsSettings && root.StipsSettings.get) return root.StipsSettings.get('liveSeenRead') === true;
      const s = JSON.parse(localStorage.getItem('stipsPlusSettings') || '{}') || {};
      return s.liveSeenRead === true;
    } catch (e) {
      return false;
    }
  }
  const PAIR_MS = 5 * 60e3; // an answer and its notification come this close together
  const LIVE_KEEP_MS = 3 * 864e5;

  function liveSeen() {
    try {
      const a = JSON.parse(localStorage.getItem(LIVE_READ_KEY) || '[]');
      return Array.isArray(a) ? a.filter((x) => x && x.ask) : [];
    } catch (e) {
      return [];
    }
  }

  /**
   * The count as Stips sent it, against what we know (pure, for the tests).
   * st: { hidden, owed: [at], rises: [at], last } ; prev/cur: Stips's raw
   * count before and now ; seen: liveSeen() ; now: Date.now().
   * Returns the new st; st.hidden is how many of cur are already read.
   */
  function liveLedger(st, prev, cur, seen, now) {
    const s = {
      hidden: Number(st && st.hidden) || 0,
      owed: ((st && st.owed) || []).slice(),
      rises: ((st && st.rises) || []).slice(),
      last: Number(st && st.last) || 0,
    };
    for (const x of seen) {
      if (!(x.at > s.last)) continue;
      if (x.ring) s.owed.push(x.at);
      s.last = Math.max(s.last, x.at);
    }
    if (prev != null && cur != null) {
      for (let i = prev; i < cur; i++) s.rises.push(now);
      // read somewhere else (or the screen opened): fewer to hide
      if (cur < prev) s.hidden = Math.min(s.hidden, cur);
    }
    s.owed = s.owed.filter((t) => now - t < PAIR_MS);
    s.rises = s.rises.filter((t) => now - t < PAIR_MS);
    while (s.owed.length && s.rises.length) {
      s.owed.shift();
      s.rises.shift();
      s.hidden++;
    }
    if (cur != null) s.hidden = Math.min(s.hidden, cur);
    return s;
  }

  /** Notifications in the list for answers already seen live show as read (pure). */
  function markLiveRead(list, seen) {
    if (!Array.isArray(list) || !seen.length) return false;
    let changed = false;
    for (const x of list) {
      if (!x || x.viewed || /^stx-/.test(String(x.id)) || x.linkPageName !== 'ask') continue;
      const at = timeOf(x);
      if (!at) continue;
      const hit = seen.some((s) => {
        if (String(s.ask) !== String(x.linkItemId) || !s.t) return false;
        const t = timeOf({ time: s.t });
        return t && Math.abs(t - at) <= 90e3;
      });
      if (hit) {
        x.viewed = true;
        changed = true;
      }
    }
    return changed;
  }

  function dropOldLiveSeen() {
    const keep = liveSeen().filter((x) => Date.now() - (Number(x.at) || 0) < LIVE_KEEP_MS);
    try {
      localStorage.setItem(LIVE_READ_KEY, JSON.stringify(keep.slice(-300)));
    } catch (e) {
      // they're dropped next time
    }
  }

  /** Keep the signed-in user (from our own request or the site's). */
  // Each Stips account in this browser has its own inbox: when another
  // account signs in, the current one is put aside and the other's comes back.
  function rememberMe(j) {
    const m = F.appUserOf(j);
    if (!m) return false;
    let box = load();
    if (box.me && box.me.id && Number(box.me.id) !== m.id) {
      const theirs = read(INBOX_KEY + ':' + m.id);
      try {
        localStorage.setItem(INBOX_KEY + ':' + box.me.id, JSON.stringify(box));
        localStorage.removeItem(INBOX_KEY + ':' + m.id);
      } catch (e) {
        // ignore
      }
      box = normalize(theirs || {});
    }
    box.me = { id: m.id, name: m.name, at: Date.now() };
    // your flowers, for the flower path (rewards.js): Stips's own count
    const fl = flowersIn(j.data.appUser.flowersCount);
    if (fl != null) box.me.flowers = fl;
    else if (theirsFlowers(box, m.id) != null) box.me.flowers = theirsFlowers(box, m.id);
    save(box);
    tell('stx:me', { id: m.id });
    return false; // the site's answer itself is not changed
  }

  /** A flower count as Stips sends it (a number or a numeric string), or null. */
  function flowersIn(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
  }
  const theirsFlowers = (box, id) => (box.me && Number(box.me.id) === id && box.me.flowers != null ? box.me.flowers : null);

  /** Your flower count from your own profile page (when the site shows it). */
  function rememberMyFlowers(n) {
    const box = load();
    if (!box.me || !box.me.id || box.me.flowers === n) return;
    box.me.flowers = n;
    save(box);
    tell('stx:me', { id: box.me.id });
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

  /** Did this browser send this mention message? */
  function sentByMe(m, parsed, peer, myId) {
    let sent = null;
    try {
      sent = JSON.parse(localStorage.getItem(SENT_KEY));
    } catch (e) {
      sent = null;
    }
    if (!Array.isArray(sent)) return false;
    const id = Number(m.id || 0);
    return sent.some(
      (s) =>
        !(myId && s.from && s.from !== myId) && // sent by another account here
        ((id && s.id === id) ||
          (s.ask === parsed.askId && (s.ans || 0) === (parsed.ansId || 0) && (!peer.id || s.to === peer.id)))
    );
  }

  /** Is this message a mention notification, and is it to me? */
  function classify(m, b) {
    const parsed = F.parseMessage(m.msg);
    if (!parsed) return null;
    const peer = peerOf(m);
    if (sentByMe(m, parsed, peer, b.me ? Number(b.me.id) || 0 : 0)) return { parsed, peer, incoming: false };
    const myId = b.me ? Number(b.me.id) || 0 : 0;
    const from = Number(m.fromuserid || 0);
    const to = Number(m.touserid || 0);
    let incoming;
    // Who sent it is known by id: the safest way.
    if (myId && (from || to)) incoming = to ? to === myId : from !== myId;
    else if (b.me && b.me.name) incoming = parsed.toName === b.me.name;
    else incoming = !(peer.name && parsed.toName === peer.name); // addressed to the other side = I sent it
    return { parsed, peer, incoming };
  }

  function remember(b, m, c) {
    if (!c.incoming || !m.id) return;
    const id = String(m.id);
    const old = b.items[id];
    b.items[id] = {
      id,
      to: (b.me && Number(b.me.id)) || 0,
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

  // Each chat's unread count, minus its unread mention messages: the list
  // only shows a chat's last message, so every mention we see arrive while
  // the chat is unread is kept in b.pend until the chat is read.
  function onMessagesList(j) {
    const list = j.data && j.data.messages;
    if (!Array.isArray(list)) return false;
    const b = load();
    const out = [];
    for (const m of list) {
      const c = classify(m, b);
      const peer = peerOf(m);
      const unread = Number(m.newCount || (m.new ? 1 : 0)) || 0;
      const key = peer.id ? String(peer.id) : '';
      if (key && !unread) delete b.pend[key];
      if (c) remember(b, m, c);
      if (key && c && c.incoming && unread && m.id) {
        b.pend[key] = b.pend[key] || {};
        b.pend[key][String(m.id)] = 1;
      }
      const pend = key && b.pend[key] ? Object.keys(b.pend[key]).length : 0;
      if (!c) {
        // A real message is the last one; earlier unread may still be mentions.
        if (key) b.regular[key] = 1;
        const mentions = Math.min(pend, Math.max(0, unread - 1));
        if (key) {
          if (mentions) b.hidden[key] = mentions;
          else delete b.hidden[key];
        }
        if (mentions && 'newCount' in m) m.newCount = unread - mentions;
        // a reply with a quote (chat-reply.js): the list shows the reply, as WhatsApp does
        const QF = root.StipsChatQuote;
        const qp = QF && typeof m.msg === 'string' ? QF.parse(m.msg) : null;
        if (qp && qp.text.trim()) m.msg = qp.text;
        out.push(m);
        continue;
      }
      // A chat that never had a real message holds only mentions.
      const mentions = b.regular[key] ? Math.min(pend, unread) : unread;
      if (key) b.hidden[key] = mentions;
      const real = unread - mentions;
      if (!b.regular[key] && !real) {
        // A conversation of mentions only: it lives in notifications.
        continue;
      }
      // A real chat whose last message is a mention: keep the chat, show a
      // short line instead of the automatic message, and count only the rest.
      if (!real) m.new = false;
      if ('newCount' in m) m.newCount = real;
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
    peers.forEach((p) => {
      delete b.hidden[p.id];
      delete b.pend[p.id];
    });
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

  /** A notification of ours that is really for the signed-in user. */
  function forMe(x, b) {
    const myId = b.me ? Number(b.me.id) || 0 : 0;
    if (!x || !x.askId) return false;
    if (myId && Number(x.fromId) === myId) return false; // I sent it myself
    if (myId && x.to && Number(x.to) !== myId) return false; // another account's
    return true;
  }

  /** Notifications already seen (came in live while the screen was open) aren't new any more. */
  function markSeen(list) {
    let seen = null;
    try {
      seen = JSON.parse(localStorage.getItem(NTF_SEEN_KEY) || 'null');
    } catch (e) {
      seen = null;
    }
    if (!Array.isArray(seen) || !seen.length) return false;
    const ids = new Set(seen.map(String));
    let changed = false;
    for (const x of list) {
      if (x && !x.viewed && ids.has(String(x.id))) {
        x.viewed = true;
        changed = true;
      }
    }
    return changed;
  }

  function onNotifications(j, params) {
    if (!Array.isArray(j.data)) return false;
    const seenChanged = markSeen(j.data);
    const liveChanged = liveSeenReadOn() && markLiveRead(j.data, liveSeen());
    if (Number((params && params.page) || 1) === 1) {
      // Stips marks them all read now: nothing left to hide
      const b = load();
      const st = liveLedger(b.liveRead, null, null, liveSeen(), Date.now());
      b.liveRead = { hidden: 0, owed: [], rises: [], last: st.last };
      save(b);
    }
    return onNotificationsInner(j, params) || seenChanged || liveChanged;
  }

  function onNotificationsInner(j, params) {
    const page = Number((params && params.page) || 1);
    if (page !== 1) return false;
    const b = load();
    const mentions = Object.values(b.items).filter((x) => forMe(x, b));
    const replies = Object.values(b.replies).filter((x) => forMe(x, b));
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
      Object.values(b.items).filter((x) => !x.viewed && forMe(x, b)).length +
      Object.values(b.replies).filter((x) => !x.viewed && forMe(x, b)).length
    );
  }

  // ------------------------------------------------ replies to my answers ---

  /**
   * Replies to my answers in one question. answers: [{id, text, time, userid,
   * name}] oldest first, as the site lists them. Pure, for the tests too.
   */
  function findReplies(answers, myId, myAns) {
    const out = [];
    const own = myAns || {};
    const isMine = (a) => (myId && a.userid === myId) || !!own[String(a.id)];
    answers.forEach((a, i) => {
      const t = M.parentIndex(i, M.parseMarker(a.text));
      if (t < 0) return;
      const parent = answers[t];
      if (!isMine(parent) || isMine(a)) return;
      out.push({ reply: a, parent });
    });
    return out;
  }

  /** Did I answer in this list? (answers as from fetchAnswers) */
  function answeredIn(answers, b) {
    const myId = b.me && b.me.id;
    return answers.some((a) => (myId && a.userid === myId) || b.myAns[String(a.id)]);
  }

  /** The site loaded a question's answers: remember it if I answered there. */
  function onAnswerList(j, params) {
    if (!params || params.method !== 'ans.for_item' || !params.askid || !Array.isArray(j.data)) return false;
    const b = load();
    if (!b.me || !b.me.id) return false;
    const mine = j.data.some((x) => {
      const p = (x && x.extra && x.extra.item_profile) || {};
      return x && x.data && (Number(p.userid || 0) === b.me.id || b.myAns[String(x.data.id)]);
    });
    if (mine) {
      b.mine[String(params.askid)] = Date.now();
      save(b);
    }
    return false;
  }

  /**
   * The vote numbers of a question's answers, as Stips sent them (for votes.js,
   * which can't see Stips's data): kept for this tab, by question and page.
   */
  const VOTES_KEY = 'stipsPlusVoteData';
  /** The lines at the start of an answer that could be a poll vote (each one short), up to 10. */
  function pollHead(a) {
    const out = [];
    for (const l of String(a || '').replace(/\r\n?/g, '\n').split('\n')) {
      const t = l.trim();
      if (!t && !out.length) continue;
      if (!t || t.length > 120 || out.length >= 10) break;
      out.push(t);
    }
    return out.join('\n');
  }
  let voteStamp = 0;
  // your own vote, just made (vote-ledger.js): the numbers kept follow at once
  const VL = root.StipsVoteLedger || null;
  if (VL)
    VL.onVote((id, v) => {
      try {
        const all = JSON.parse(sessionStorage.getItem(VOTES_KEY) || '{}') || {};
        let hit = '';
        for (const a of Object.keys(all)) {
          for (const k of Object.keys((all[a] && all[a].pages) || {})) {
            for (const e of all[a].pages[k] || []) if (e && Number(e.id) === id) Object.assign(e, v), (hit = a);
          }
        }
        if (!hit) return;
        sessionStorage.setItem(VOTES_KEY, JSON.stringify(all));
        tell('stx:votes', { ask: hit, gone: [] });
      } catch (e) {
        // full or blocked
      }
    });
  // The answers Stips loaded for the last few questions, whole, for the parts
  // that need more than the numbers (mentions.js): not asked for again.
  const answersHere = new Map(); // ask -> Map(id -> { id, text, revised, anon, userid, name, stamp })
  function keepAnswers(j, params) {
    const ask = String(params.askid);
    const all = (!params.fromid && Number(params.page || 1) === 1) || !answersHere.has(ask) ? new Map() : answersHere.get(ask);
    for (const x of j.data) {
      const d = x && x.data;
      if (!d || (x.objType && x.objType !== 'ans')) continue;
      const p = (x.extra && x.extra.item_profile) || {};
      all.set(Number(d.id), { id: d.id, text: String(d.a || ''), revised: !!d.revision_flg, anon: !!(d.anonflg || p.anonflg), userid: p.anonflg ? 0 : Number(p.userid || 0), name: p.nickname || d.name || '', stamp: p.photostamp || '' });
    }
    answersHere.delete(ask);
    answersHere.set(ask, all);
    if (answersHere.size > 6) answersHere.delete(answersHere.keys().next().value);
  }
  root.addEventListener && root.addEventListener('stx:answers?', (e) => {
    const all = answersHere.get(String(e.detail));
    if (all) tell('stx:answers', { ask: String(e.detail), list: Array.from(all.values()).sort((a, b) => a.id - b.id) });
  });

  function keepVotes(j, params, live) {
    if (!params || params.method !== 'ans.for_item' || !params.askid || !Array.isArray(j.data)) return false;
    if (!live) keepAnswers(j, params);
    const items = [];
    for (const x of j.data) {
      const d = x && x.data;
      if (!d || (x.objType && x.objType !== 'ans') || d.votes_count == null || d.votes_score == null) continue;
      const ex = x.extra || {};
      items.push({
        id: d.id,
        name: d.name || '',
        nick: (ex.item_profile && ex.item_profile.nickname) || '',
        text: String(d.a || '').slice(0, 160),
        count: d.votes_count,
        score: d.votes_score,
        vote: ex.userVote || 0,
        time: typeof d.time === 'string' ? d.time : '',
        // for polls (poll.js): the first short lines (a vote), and who, only for
        // answers in someone's name, so a person counts once; anonymous stay anonymous
        head: pollHead(d.a),
        uid: !d.anonflg && ex.item_profile && !ex.item_profile.anonflg && ex.item_profile.userid ? Number(ex.item_profile.userid) : 0,
        anon: !!d.anonflg,
      });
    }
    const ask = String(params.askid);
    // "after answer N" (new answers coming in live, live.js) adds to what is kept
    const page = params.fromid ? 'from' + params.fromid : String(params.page || 1);
    let gone = [];
    let restart = false;
    try {
      const all = JSON.parse(sessionStorage.getItem(VOTES_KEY) || '{}') || {};
      const q = all[ask] && typeof all[ask] === 'object' ? all[ask] : { pages: {} };
      const known = new Map();
      for (const k of Object.keys(q.pages || {})) for (const e of q.pages[k] || []) known.set(String(e.id), e);
      if (live && !params.fromid && known.size) {
        // live.js looking again (fresh likes): new numbers for the answers kept, in
        // their places, and new words for one that was edited
        for (const e of items) {
          const old = known.get(String(e.id));
          if (old) Object.assign(old, { count: e.count, score: e.score, vote: e.vote, text: e.text, head: e.head });
        }
        // one that should be among these and isn't was deleted
        const ids = j.data.map((x) => Number(x && x.data && x.data.id)).filter(Boolean);
        const here = new Set(ids);
        const lo = Math.min(...ids);
        const hi = Math.max(...ids);
        if (ids.length > 1) gone = Array.from(known.keys()).filter((id) => Number(id) > lo && Number(id) < hi && !here.has(Number(id)));
        dropVotes(q, gone);
      } else {
        // the first page again means the list was loaded again from the start
        if (page === '1') {
          q.pages = {};
          restart = true;
        }
        if (items.length || !params.fromid) q.pages[page] = items;
      }
      // always later than the last one, so the order holds even within one millisecond
      q.at = voteStamp = Math.max(Date.now(), voteStamp + 1);
      all[ask] = q;
      // the 30 questions opened last (number-like keys keep no order of their own)
      const asks = Object.keys(all).sort((a, b) => ((all[b] && all[b].at) || 0) - ((all[a] && all[a].at) || 0));
      for (const k of asks.slice(30)) delete all[k];
      sessionStorage.setItem(VOTES_KEY, JSON.stringify(all));
    } catch (e) {
      // full or blocked
    }
    tell('stx:votes', { ask, gone, restart });
    return false;
  }
  function dropVotes(q, ids) {
    if (!ids.length) return;
    const out = new Set(ids.map(String));
    for (const k of Object.keys(q.pages || {})) q.pages[k] = (q.pages[k] || []).filter((e) => !out.has(String(e && e.id)));
  }

  /** An answer was edited, deleted or written here: the answers kept follow. */
  function followAnswer(j, info) {
    const o = info.omni;
    const id = Number(o && o.data && o.data.id) || 0;
    if (!o || o.objType !== 'ans' || !o.data || !/^(PUT|POST|DELETE)$/.test(info.rest)) return;
    const obj = j && j.data && (j.data.omniOmniObj || j.data);
    const d = (obj && obj.data) || {};
    const text = typeof d.a === 'string' ? d.a : typeof o.data.a === 'string' ? o.data.a : null;
    try {
      const all = JSON.parse(sessionStorage.getItem(VOTES_KEY) || '{}') || {};
      const ofId = (a) => Object.keys((all[a] && all[a].pages) || {}).some((k) => (all[a].pages[k] || []).some((e) => e && Number(e.id) === id));
      const ask = String(o.data.askid || d.askid || Object.keys(all).find((a) => id && ofId(a)) || '');
      if (!ask) return;
      const q = all[ask] && all[ask].pages ? all[ask] : null;
      const gone = info.rest === 'DELETE' && id ? [String(id)] : [];
      let edited = null;
      if (gone.length) {
        if (q) dropVotes(q, gone);
      } else if (id && text != null) {
        edited = { id, text };
        if (q) for (const k of Object.keys(q.pages)) for (const e of q.pages[k] || []) if (Number(e.id) === id) Object.assign(e, { text: text.slice(0, 160), head: pollHead(text) });
      } else if (!id && Number(d.id) && text != null && q) {
        // a new answer of mine
        const known = Object.keys(q.pages).some((k) => (q.pages[k] || []).some((e) => Number(e.id) === Number(d.id)));
        const b = load();
        if (!known) {
          const ex = (obj && obj.extra) || {};
          const anon = !!(d.anonflg || o.data.anonflg);
          q.pages['me' + d.id] = [{ id: d.id, name: d.name || '', nick: (ex.item_profile && ex.item_profile.nickname) || '', text: text.slice(0, 160), count: d.votes_count || 0, score: d.votes_score || 0, vote: 0, time: typeof d.time === 'string' ? d.time : '', head: pollHead(text), uid: !anon && b.me ? Number(b.me.id) || 0 : 0, anon }];
        }
      } else return;
      if (q) sessionStorage.setItem(VOTES_KEY, JSON.stringify(all));
      tell('stx:votes', { ask, gone, edited });
    } catch (e) {
      // full or blocked
    }
  }

  // Exact times of questions, as Stips sends them (for times.js): { q<askId>: "2026/12/12 21:05:48" }.
  // The "q" keeps the keys in the order they came, so the oldest seen go first.
  const TIMES_KEY = 'stipsPlusTimes';
  // How many answers each question has, the same way (for answers.js): { q<askId>: 12 }
  const COUNTS_KEY = 'stipsPlusAnswerCounts';

  /** Every question in any of Stips's answers (lists, the home feed's topics, one question...). */
  function keepTimes(j) {
    const found = {};
    const counts = {};
    let seen = 0;
    const walk = (x, depth) => {
      if (!x || typeof x !== 'object' || depth > 7 || ++seen > 5000) return;
      if (x.objType === 'ask' && x.data && x.data.id && typeof x.data.time === 'string') {
        found[x.data.id] = x.data.time;
        if (Number.isFinite(x.data.answer_count)) counts[x.data.id] = x.data.answer_count;
        return;
      }
      for (const k in x) if (x[k] && typeof x[k] === 'object') walk(x[k], depth + 1);
    };
    walk(j && j.data, 0);
    const ids = Object.keys(found);
    if (!ids.length) return false;
    try {
      for (const [key, now] of [[TIMES_KEY, found], [COUNTS_KEY, counts]]) {
        const all = JSON.parse(sessionStorage.getItem(key) || '{}') || {};
        for (const id of Object.keys(now)) {
          delete all['q' + id];
          all['q' + id] = now[id];
        }
        const keys = Object.keys(all);
        for (const k of keys.slice(0, Math.max(0, keys.length - 800))) delete all[k];
        sessionStorage.setItem(key, JSON.stringify(all));
      }
    } catch (e) {
      // full or blocked
    }
    tell('stx:times', {});
    return false;
  }

  // ---------------------------------------------- my pen-friend posts ---
  // Kept as they pass by (pen-history-format.js; shown by pen-history.js).

  function penStore(fn) {
    const H = root.StipsPenHistory;
    const me = myId();
    if (!H || !me) return;
    try {
      const st = H.normalize(JSON.parse(localStorage.getItem(H.keyOf(me)) || 'null'));
      if (fn(st, H, me)) localStorage.setItem(H.keyOf(me), JSON.stringify(st));
    } catch (e) {
      // full or blocked
    }
  }

  function keepPen(j) {
    const raws = [];
    let seen = 0;
    const walk = (x, depth) => {
      if (!x || typeof x !== 'object' || depth > 6 || ++seen > 4000) return;
      if (x.objType === 'penfriendsitem' && x.data) return void raws.push(x);
      for (const k in x) if (x[k] && typeof x[k] === 'object') walk(x[k], depth + 1);
    };
    walk(j && j.data, 0);
    if (raws.length) penStore((st, H, me) => H.merge(st, raws, me, Date.now()) > 0);
  }

  // ---------------------------------------------- how questions look ---
  //
  // A question's own look (its border, wallpaper and theme) is one line at the
  // end of its details (question-format.js). It's taken out of whatever
  // brings questions before the site shows the text, and kept for this tab
  // (question-look.js draws it): { q<askId>: { l: look, u: the asker } }.
  // An anonymous question never has one. When the site saves a question's
  // details (its edit form), the look goes back in; a new question gets the
  // look chosen while asking it (question-form.js).

  const QLOOKS_KEY = 'stipsPlusQuestionLooks';

  function askLooks() {
    try {
      return JSON.parse(sessionStorage.getItem(QLOOKS_KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }

  /** Take the looks out of every question in an answer of Stips's. True = the text changed. */
  function takeAskLooks(j) {
    if (!QF) return false;
    const found = {};
    let changed = false;
    let seen = 0;
    const walk = (x, depth) => {
      if (!x || typeof x !== 'object' || depth > 8 || ++seen > 6000) return;
      if (x.objType === 'ask' && x.data) {
        const d = x.data;
        if (typeof d.text_content !== 'string') return;
        const p = QF.parse(d.text_content);
        if (p.block) {
          d.text_content = p.clean;
          changed = true;
        }
        const prof = (x.extra && x.extra.item_profile) || {};
        const anon = !!(d.anonflg || d.super_anonflg || prof.anonflg);
        const uid = anon ? 0 : Number(prof.userid) || 0;
        if (d.id) found[d.id] = p.status === 'ok' && uid && !QF.isPlain(p.look) ? { l: p.look, u: uid } : p.block && !anon ? { k: p.block } : null;
        return;
      }
      for (const k in x) if (x[k] && typeof x[k] === 'object') walk(x[k], depth + 1);
    };
    walk(j && j.data, 0);
    const all = askLooks();
    let news = false;
    for (const id of Object.keys(found)) {
      const k = 'q' + id;
      if (JSON.stringify(all[k] || null) === JSON.stringify(found[id])) continue;
      delete all[k];
      if (found[id]) all[k] = found[id];
      news = true;
    }
    if (news) {
      try {
        const keys = Object.keys(all);
        for (const k of keys.slice(0, Math.max(0, keys.length - 400))) delete all[k];
        sessionStorage.setItem(QLOOKS_KEY, JSON.stringify(all));
      } catch (e) {
        // full or blocked
      }
      tell('stx:question-looks', { ids: Object.keys(found).filter((id) => found[id]).map(Number) });
    }
    return changed;
  }

  /** The site saves a question: its look goes with it. Works on a query string or a form body. */
  function withAskLook(qs) {
    if (!QF || typeof qs !== 'string' || qs.indexOf('omniobj') === -1) return qs;
    const parts = qs.split('&');
    const dec = (s) => decodeURIComponent(s.replace(/\+/g, ' '));
    let isOmni = false;
    let rest = '';
    let at = -1;
    for (let i = 0; i < parts.length; i++) {
      const eq = parts[i].indexOf('=');
      if (eq === -1) continue;
      const key = dec(parts[i].slice(0, eq));
      if (key === 'name' && dec(parts[i].slice(eq + 1)) === 'omniobj') isOmni = true;
      else if (key === 'rest_action') rest = dec(parts[i].slice(eq + 1)).toUpperCase();
      else if (key === 'omniobj') at = i;
    }
    if (!isOmni || at < 0 || (rest !== 'PUT' && rest !== 'POST')) return qs;
    const om = JSON.parse(dec(parts[at].slice(parts[at].indexOf('=') + 1)).replace(/~MODU_PLUS_SIGN~/g, '+'));
    const d = om && om.objType === 'ask' && om.data;
    if (!d) return qs;
    let block = '';
    if (!d.id) {
      const look = root.StipsAskForm && root.StipsAskForm.takeLook ? root.StipsAskForm.takeLook() : null;
      if (look && !d.anonflg) block = QF.encode(look);
    } else {
      if (typeof d.text_content !== 'string') return qs;
      // chosen in the edit form just now (undefined: not touched there), or the one it has
      const now = root.StipsAskForm && root.StipsAskForm.takeEdit ? root.StipsAskForm.takeEdit(d.id) : undefined;
      const kept = askLooks()['q' + d.id];
      block = now !== undefined ? QF.encode(now) : kept ? kept.k || QF.encode(kept.l) : '';
    }
    const text = typeof d.text_content === 'string' ? d.text_content : '';
    if (!block || QF.parse(text).block) return qs;
    const whole = QF.join(text, block);
    if (whole.length > QF.MAX_TEXT) return qs;
    d.text_content = whole;
    parts[at] = 'omniobj=' + encodeURIComponent(JSON.stringify(om).replace(/\+/g, '~MODU_PLUS_SIGN~'));
    return parts.join('&');
  }

  /** I posted on the board: keep it right away. */
  function onPenPost(j, info) {
    const o = info && info.omni;
    if (!o || o.objType !== 'penfriendsitem' || !o.data) return;
    if (info.rest === 'DELETE') {
      const gone = Number(o.data.id) || 0;
      if (gone) penStore((st) => (st.items[String(gone)] ? ((st.items[String(gone)].active = false), true) : false));
      return;
    }
    const d = j && j.data;
    const obj = d && (d.omniOmniObj || d);
    const id = Number((obj && obj.data && obj.data.id) || (obj && obj.id) || o.data.id || 0);
    const time = (obj && obj.data && obj.data.time) || '';
    if (id && (o.data.msg || (obj && obj.data && obj.data.msg))) {
      penStore((st, H) => H.posted(st, id, (obj && obj.data && obj.data.msg) || o.data.msg, time, Date.now()));
    }
  }

  /** I posted an answer: watch its question (and keep the answer id). */
  function onOmni(j, info) {
    const o = info && info.omni;
    if (!o || o.objType !== 'ans' || info.rest !== 'PUT' || !o.data) return false;
    const askId = Number(o.data.askid || o.data.askId || 0);
    if (!askId) return false;
    const b = load();
    b.mine[String(askId)] = Date.now();
    const d = j && j.data;
    const obj = d && (d.omniOmniObj || d);
    const id = Number((obj && obj.data && obj.data.id) || (obj && obj.id) || o.data.id || 0);
    if (id) b.myAns[String(id)] = 1;
    save(b);
    return false;
  }

  /** Add newly found replies to the inbox. Returns how many were new. */
  function rememberReplies(b, askId, title, found) {
    let added = 0;
    for (const { reply: a, parent } of found) {
      const id = String(a.id);
      if (b.replies[id]) continue;
      b.replies[id] = {
        id: a.id,
        to: (b.me && Number(b.me.id)) || 0,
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

  // Questions I answered, newest first, not checked in the last minute.
  function mineToScan(b, now) {
    const t = now || Date.now();
    return Object.keys(b.mine)
      .sort((x, y) => b.mine[y] - b.mine[x])
      .filter((id) => !b.scanned[id] || t - b.scanned[id].at > 60e3)
      .slice(0, MINE_SCAN)
      .map((id) => ({ id, t: (b.scanned[id] && b.scanned[id].ntf) || 0 }));
  }

  // One scan at a time; a new one waits for the one before it.
  let scanning = Promise.resolve();
  function scanAsks(pick) {
    const run = scanning.then(async () => {
      if (NET.pausedFor && NET.pausedFor()) return;
      await ensureMe();
      if (!load().me) return;
      for (const ask of pick(load())) {
        const answers = await fetchAnswers(ask.id);
        const b = load();
        const found = findReplies(answers, b.me && b.me.id, b.myAns).filter((r) => !b.replies[String(r.reply.id)]);
        const title = found.length ? await fetchTitle(ask.id) : '';
        const box = load();
        rememberReplies(box, ask.id, title, found);
        if (answeredIn(answers, box)) box.mine[String(ask.id)] = Math.max(box.mine[String(ask.id)] || 0, Date.now() - 864e5);
        box.scanned[ask.id] = { at: Date.now(), ntf: Math.max(ask.t || 0, (box.scanned[ask.id] && box.scanned[ask.id].ntf) || 0) };
        save(box);
      }
    });
    scanning = run.catch(() => {});
    return scanning;
  }

  // Only ever with the list the site itself just loaded: never load the
  // notification list ourselves, because Stips then counts them as seen.
  function refreshReplies(list) {
    if (!Array.isArray(list)) return Promise.resolve();
    return scanAsks((b) => asksToScan(list, b));
  }

  /** The bell is about to ring: look for replies in questions I answered. */
  function refreshMine() {
    return scanAsks((b) => mineToScan(b));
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
    const read = (liveSeenReadOn() && b.liveRead && b.liveRead.hidden) || 0;
    if (read && typeof d.notificationsCount === 'number') {
      d.notificationsCount = Math.max(0, d.notificationsCount - read);
      changed = true;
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

  // One small request per new message, right after the site's own count came
  // through, so it runs even during the extension's rate-limit pause (else a
  // mention would ring as a message). A 429 here still starts the pause.
  function refreshInbox() {
    const p = encodeURIComponent(JSON.stringify({ page: 1 }));
    return fetch('/api?name=messages.list&api_params=' + p, { credentials: 'include' })
      .then((res) => {
        if ((res.status === 429 || res.status === 503) && NET.pause) NET.pause();
        if (!res.ok) throw new Error('messages.list ' + res.status);
        return res;
      })
      .then(readJson)
      .then((j) => {
        if (j && j.status === 'ok') onMessagesList(j);
      })
      .catch(() => {});
  }

  // ------------------------------------------------------ profile looks ---
  //
  // A profile's look (header, picture frame, name color, Stips++ badge) rides
  // invisibly at the start of its description (profile-format.js). When the
  // site loads a profile we take it out before the site shows the text, and
  // hand it to profile.js (event + session cache, which the content scripts
  // share with the page).
  //
  // Every Stips++ user carries at least an empty block, which is what shows the
  // Stips++ badge to others. Your own look is also kept in this browser: if it
  // goes missing from your description (say you edited it somewhere without
  // Stips++), it is put back as soon as Stips++ sees your profile. When the site
  // saves your description (its own edit box), the look is added back to what
  // it sends.

  const LOOKS_KEY = 'stipsPlusProfileLooks'; // sessionStorage: { userid: style|null }
  const MINE_KEY = 'stipsPlusMyProfile'; // localStorage, per account: { block, clean, style, at }
  const RESTORE_GAP = 60e3;

  function myId() {
    const b = load();
    return b.me && b.me.id ? Number(b.me.id) : 0;
  }

  function readMine(id) {
    return id ? read(MINE_KEY + ':' + id) : null;
  }

  function writeMine(id, st) {
    try {
      localStorage.setItem(MINE_KEY + ':' + id, JSON.stringify({ ...st, at: Date.now() }));
    } catch (e) {
      // ignore
    }
  }

  /**
   * My description in its three parts: the look (p), the saved settings (s) and
   * the text people see. A look that is cut can swallow the first mark of the
   * saved settings: they are looked for there too.
   */
  function splitMine(raw) {
    const text = typeof raw === 'string' ? raw : '';
    const p = PF.parse(text);
    const lookOk = p.status === 'ok' || p.status === 'unsupported';
    if (!SF) return { p, s: { status: 'none', block: '', rest: p.clean }, visible: p.clean, lookOk };
    let s = SF.parse(lookOk ? p.clean : text);
    if (!lookOk && s.status === 'none') {
      s = SF.parse(p.clean);
      if (s.status === 'none' && p.status === 'corrupt') {
        const again = SF.parse('\ufeff' + p.clean);
        if (again.status === 'ok') s = again;
      }
    }
    return { p, s, visible: s.rest, lookOk };
  }
  const syncOk = (s) => s.status === 'ok' || s.status === 'unsupported';

  /**
   * What to do with my saved settings as the server has them: 'adopt' them,
   * 'restore' my copy (they were lost by accident), or 'keep' what is there.
   * Gone with the look, or gone while the description was edited: an accident.
   * Gone with the look and the text untouched: deleted on another device.
   */
  function syncDecision(sp, st) {
    if (!SF) return 'keep';
    if (syncOk(sp.s)) return 'adopt';
    const had = st && typeof st.sync === 'string' && st.sync;
    if (!had) return sp.s.status === 'none' ? 'adopt' : 'keep';
    if (sp.s.status === 'corrupt') return 'restore';
    if (!sp.lookOk || (typeof st.vis === 'string' && st.vis !== sp.visible)) return 'restore';
    return 'adopt';
  }

  /** Keep my copy: the look block, my look, the saved settings block, the visible text. */
  function saveMine(me, block, style, sync, vis) {
    writeMine(me, { block, style, clean: (sync || '') + vis, sync: sync || '', vis });
  }

  function tell(type, detail) {
    try {
      root.dispatchEvent(new CustomEvent(type, { detail: JSON.stringify(detail) }));
    } catch (e) {
      // no page (tests)
    }
  }

  const FLOWERS_KEY = 'stipsPlusProfileFlowers'; // sessionStorage: { userid: flowers }

  /** Tell the page about a profile's look, and its flowers (what the look may use). */
  function publishLook(userid, style, flowers) {
    const keep = (key, v) => {
      try {
        const all = JSON.parse(sessionStorage.getItem(key) || '{}') || {};
        all[userid] = v;
        const ids = Object.keys(all);
        if (ids.length > 200) delete all[ids[0]];
        sessionStorage.setItem(key, JSON.stringify(all));
      } catch (e) {
        // ignore
      }
    };
    keep(LOOKS_KEY, style || null);
    if (flowers != null) keep(FLOWERS_KEY, flowers);
    tell('stx:profile-look', { userid, style: style || null, flowers: flowers == null ? null : flowers });
  }

  /**
   * What to do with my own description as the server has it:
   * 'adopt' it, 'restore' my saved look, or 'mark' it as a Stips++ user.
   */
  function mineDecision(p, st) {
    if (p.status === 'ok' || p.status === 'unsupported') return 'adopt';
    return st && st.block ? 'restore' : 'mark';
  }

  function adoptMine(me, sp) {
    saveMine(me, sp.p.block, sp.p.style, syncOk(sp.s) ? sp.s.block : '', sp.visible);
  }

  /** profile.page_data: take the look out of the description. */
  function onProfile(j, params) {
    if (!PF) return false;
    const uid = Number(params && params.userid);
    const page = j.data && j.data.user_profile_page;
    const d = page && page.data;
    const text = d && typeof d.text_status === 'string' ? d.text_status : '';
    const sp = splitMine(text);
    const p = sp.p;
    const me = myId();
    let style = p.style;
    if (uid && me && uid === me) {
      const st = readMine(me);
      const what = mineDecision(p, st);
      const sw = syncDecision(sp, st);
      if (what === 'adopt' && sw !== 'restore') {
        adoptMine(me, sp);
        if (sw === 'keep') saveMine(me, p.block, p.style, (st && st.sync) || '', sp.visible);
      } else {
        if (what !== 'adopt') style = what === 'restore' ? st.style || PF.normalize(null) : PF.normalize(null);
        fixMine(me);
      }
      tellSync(me, sp);
    }
    const flowers = d ? flowersIn(j.data.flowers) : null;
    if (uid && me && uid === me && flowers != null) rememberMyFlowers(flowers);
    if (uid) publishLook(uid, style, flowers);
    if (p.status === 'none' && sp.s.status === 'none') return false;
    if (d) d.text_status = sp.visible;
    return true;
  }

  /**
   * The site saves my description (omniobj, user_profile_page): put my look
   * (or at least the Stips++ mark) back at its start. Works on a query string
   * or a form body; anything else is returned as it was.
   */
  function withMyBlock(qs) {
    if (!PF || typeof qs !== 'string' || qs.indexOf('omniobj') === -1) return qs;
    const parts = qs.split('&');
    const dec = (s) => decodeURIComponent(s.replace(/\+/g, ' '));
    let isOmni = false;
    let at = -1;
    for (let i = 0; i < parts.length; i++) {
      const eq = parts[i].indexOf('=');
      const key = dec(eq === -1 ? parts[i] : parts[i].slice(0, eq));
      if (key === 'name' && eq !== -1 && dec(parts[i].slice(eq + 1)) === 'omniobj') isOmni = true;
      if (key === 'omniobj' && eq !== -1) at = i;
    }
    if (!isOmni || at < 0) return qs;
    const om = JSON.parse(dec(parts[at].slice(parts[at].indexOf('=') + 1)).replace(/~MODU_PLUS_SIGN~/g, '+'));
    const d = om && om.objType === 'user_profile_page' && om.data;
    if (!d || typeof d.text_status !== 'string') return qs;
    const me = myId();
    if (!me || Number(d.userid) !== me) return qs;
    const sp = splitMine(d.text_status);
    const st = readMine(me) || {};
    const kept = typeof st.sync === 'string' ? st.sync : '';
    // the site sends what it showed (the visible text): the look and the saved settings go back in front
    if (sp.lookOk && (syncOk(sp.s) || !kept)) return qs;
    const block = sp.lookOk ? sp.p.block : st.block || PF.encode({});
    const style = sp.lookOk ? sp.p.style : st.style || PF.normalize(null);
    const sync = syncOk(sp.s) ? sp.s.block : kept || sp.s.block;
    d.text_status = block + sync + sp.visible;
    saveMine(me, block, style, sync, sp.visible);
    parts[at] = 'omniobj=' + encodeURIComponent(JSON.stringify(om).replace(/\+/g, '~MODU_PLUS_SIGN~'));
    return parts.join('&');
  }

  /**
   * A new answer with a Stips++ GIF or sticker in it, and no link of its own:
   * Stips's link field (the one link Stips shows with a title) gets "סטיפס++",
   * leading to the Stips++ page, so people without Stips++ see where it came
   * from. Only new answers (an edit could replace a link the writer chose).
   */
  const HOME_URL = 'https://github.com/MIC986/Stips-Plus';
  const HOME_TITLE = 'סטיפס++';
  // a GIF or sticker block of Stips++ (gif-format.js): its label line, then its link on the next line
  const MEDIA_BLOCK = /(?:^|\n)[ \t]*(?:גיף|סטיקר)(?::[^\n]*)?\n[ \t]*https:\/\/(?:fonts\.gstatic\.com\/s\/e\/notoemoji\/|commons\.wikimedia\.org\/wiki\/File:|static\d?\.klipy\.com\/|(?:media\d?|i)\.giphy\.com\/|(?:media1?|c)\.tenor\.com\/|tenor\.com\/|i\.imgur\.com\/|www\.gstatic\.com\/(?:allo|android\/keyboard)\/)/;
  function withCredit(qs) {
    if (typeof qs !== 'string' || qs.indexOf('omniobj') === -1) return qs;
    const parts = qs.split('&');
    const dec = (s) => decodeURIComponent(s.replace(/\+/g, ' '));
    let isOmni = false;
    let rest = '';
    let at = -1;
    for (let i = 0; i < parts.length; i++) {
      const eq = parts[i].indexOf('=');
      if (eq === -1) continue;
      const key = dec(parts[i].slice(0, eq));
      const val = parts[i].slice(eq + 1);
      if (key === 'name' && dec(val) === 'omniobj') isOmni = true;
      else if (key === 'rest_action') rest = dec(val).toUpperCase();
      else if (key === 'omniobj') at = i;
    }
    if (!isOmni || at < 0 || rest !== 'PUT') return qs;
    const om = JSON.parse(dec(parts[at].slice(parts[at].indexOf('=') + 1)).replace(/~MODU_PLUS_SIGN~/g, '+'));
    const d = om && om.objType === 'ans' && om.data;
    if (!d || d.id || typeof d.a !== 'string' || d.link1) return qs;
    if (!MEDIA_BLOCK.test(d.a)) return qs;
    d.link1 = HOME_URL;
    d.link1name = HOME_TITLE;
    parts[at] = 'omniobj=' + encodeURIComponent(JSON.stringify(om).replace(/\+/g, '~MODU_PLUS_SIGN~'));
    return parts.join('&');
  }

  // Our own reads and writes go around the site (raw text, emoji codes kept
  // exactly as stored).
  async function readMyRaw(me) {
    const url = '/api?name=profile.page_data&api_params=' + encodeURIComponent(JSON.stringify({ userid: me }));
    const r = await NET.fetch(url, { credentials: 'include' });
    if (!r.ok) throw new Error('http ' + r.status);
    const j = await r.json();
    if (!j || j.status !== 'ok') throw new Error('api');
    const d = j.data && j.data.user_profile_page && j.data.user_profile_page.data;
    return d && typeof d.text_status === 'string' ? d.text_status : '';
  }

  async function writeMyRaw(me, text) {
    const fix = (s) => s.replace(/\+/g, '~MODU_PLUS_SIGN~');
    const body = new URLSearchParams();
    body.append('name', 'omniobj');
    body.append('rest_action', 'POST');
    body.append('api_params', fix(JSON.stringify({ createIfNotExist: true })));
    body.append('omniobj', fix(JSON.stringify({ data: { userid: me, text_status: text }, objType: 'user_profile_page' })));
    body.append('origin', 'devenv');
    const r = await NET.fetch('/api', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: body.toString(),
    });
    const j = await r.json().catch(() => null);
    if (!j || j.status !== 'ok') throw new Error('save');
  }

  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  let profileQueue = Promise.resolve();
  function queued(job) {
    const run = profileQueue.then(job, job);
    profileQueue = run.catch(() => {});
    return run;
  }

  /** Save my look. Keeps the visible text exactly as it is. */
  function setMyLook(style) {
    return queued(async () => {
      await ensureMe();
      const me = myId();
      if (!me) throw new Error('signin');
      const before = await readMyRaw(me);
      const p = PF.parse(before);
      const s = PF.normalize(style);
      // rewards claimed on another device stay claimed, and so does what a newer Stips++ wrote
      if (p.status === 'ok') {
        s.claims = (s.claims | p.style.claims) >>> 0;
        s.rest = p.style.rest;
      }
      // cards of questions and answers: each one's link is in the text itself (card-format.js)
      const sp = splitMine(before);
      const was = p.status === 'ok' ? p.style.cards : [];
      const cards = s.cards;
      s.cards = CF ? cards.map((c) => ({ ask: c.ask, ans: c.ans })) : cards; // their places and texts are in the description
      const text = (list) => (CF ? CF.apply(sp.visible, was, list, PF.MAX_TEXT - PF.encode(s).length - sp.s.block.length) : sp.visible);
      const write = (vis) => writeMyLook(me, s, before, p, vis !== sp.visible ? sp.s.block + vis : null);
      let vis = text(cards);
      let done;
      try {
        done = await write(vis);
      } catch (e) {
        // an answer with something Stips doesn't keep in a description: the links alone
        const bare = text(cards.map((c) => (c.ans ? { ...c, say: '' } : c)));
        if (String(e && e.message) !== 'verify' || bare === vis) throw e;
        vis = bare;
        done = await write(vis);
      }
      if (vis !== sp.visible) reloadProfile();
      return done;
    });
  }

  /** The description's text changed: Stips's open profile page loads it again. */
  function reloadProfile() {
    const live = root.StipsLive;
    const c = profilePage;
    if (!c || typeof c.loadProfilePageData !== 'function') return;
    try {
      if (live && typeof live.inZone === 'function') live.inZone(() => c.loadProfilePageData());
      else c.loadProfilePageData();
    } catch (e) {
      // it shows the next time the profile opens
    }
  }

  /** Write my look over what the server has now (checked, put back if it didn't take). */
  async function writeMyLook(me, s, before, p, clean) {
    const block = PF.encode(s);
    const next = block + (clean == null ? p.clean : clean);
    if (next.length > PF.MAX_TEXT) throw new Error('too_long');
    if (next !== before) {
      await writeMyRaw(me, next);
      await pause(600);
      const after = await readMyRaw(me);
      if (after !== next) {
        try {
          await writeMyRaw(me, before);
        } catch (e) {
          // nothing more we can do
        }
        throw new Error('verify');
      }
    }
    const sp = splitMine(next);
    saveMine(me, block, s, syncOk(sp.s) ? sp.s.block : sp.s.block || '', sp.visible);
    publishLook(me, s);
    return s;
  }

  /**
   * Change only what rides along with my look, on top of the look the server
   * has right now (so a look chosen on another device is never undone):
   * { claims: bits to add, devOff: true/false }.
   */
  function patchMyLook(patch) {
    return queued(async () => {
      await ensureMe();
      const me = myId();
      if (!me) throw new Error('signin');
      const before = await readMyRaw(me);
      const p = PF.parse(before);
      if (p.status === 'unsupported') return PF.normalize(p.style); // a newer Stips++ wrote it: leave it
      const st = readMine(me);
      const base = p.status === 'ok' ? p.style : PF.normalize(st && st.style);
      const s = PF.normalize({ ...base, claims: (base.claims | (Number(patch && patch.claims) || 0)) >>> 0 });
      if (patch && typeof patch.devOff === 'boolean') s.devOff = patch.devOff;
      if (p.status === 'ok' && PF.same(s, p.style)) {
        adoptMine(me, splitMine(before));
        return s;
      }
      return writeMyLook(me, s, before, p);
    });
  }

  /** My block is missing or damaged: put back my look, or the Stips++ mark. */
  let lastFix = 0;
  function fixMine(me, now) {
    if ((!now && Date.now() - lastFix < RESTORE_GAP) || (NET.pausedFor && NET.pausedFor())) return;
    lastFix = Date.now();
    queued(async () => {
      const st = readMine(me);
      const raw = await readMyRaw(me);
      const sp = splitMine(raw);
      const what = mineDecision(sp.p, st);
      const sw = syncDecision(sp, st);
      const style = what === 'adopt' ? sp.p.style : what === 'restore' ? PF.normalize(st.style) : PF.normalize(null);
      const block = what === 'adopt' ? sp.p.block : what === 'restore' ? st.block : PF.encode(style);
      // the saved settings: brought back, or as the server has them (a damaged block without a copy stays)
      const sync = sw === 'restore' ? st.sync : sp.s.block;
      const next = block + sync + sp.visible;
      if (next !== raw) {
        if (next.length > PF.MAX_TEXT) return;
        await writeMyRaw(me, next);
      }
      saveMine(me, block, style, syncOk(sp.s) || sw === 'restore' ? sync : '', sp.visible);
      publishLook(me, style);
      if (what !== 'adopt' && !PF.isPlain(style)) tell('stx:profile-restored', { style });
      if (sw === 'restore') tellSync(me, splitMine(next), true);
    }).catch(() => {});
  }

  // ------------------------------------------- saved settings (sync-format.js) ---
  //
  // The settings screen saves, updates, renames and deletes configurations here.
  // Each change goes through the same queue as the look, is made on top of what
  // the server has right now (so another device's change is never undone), and
  // is read back after it is written. If the server ever changes our characters,
  // the block is written again with the look block's four (and kept that way).

  const BASE4_KEY = 'stipsPlusSyncBase4';
  const SYNC_MAX = 24; // configurations

  function syncState(me, sp, restored) {
    const s = sp.s;
    const look = sp.lookOk ? sp.p.block.length : PF.encode({}).length;
    return {
      me,
      status: s.status,
      store: s.status === 'ok' ? SF.toJson(s.store) : null,
      used: s.status === 'none' ? 0 : s.block.length,
      room: PF.MAX_TEXT - look - sp.visible.length,
      restored: !!restored,
    };
  }
  function tellSync(me, sp, restored) {
    if (SF) tell('stx:sync-state', syncState(me, sp, restored));
  }

  /** One change to the store (a copy). */
  function applySync(store, op, a) {
    const list = store.configs.map((c) => Object.assign({}, c, { values: new Map(c.values) }));
    const find = (id) => {
      const c = list.find((x) => x.id === Number(id));
      if (!c) throw new Error('gone');
      return c;
    };
    const plat = SF.normPlat(a && a.plat);
    const values = () => SF.fromJson({ configs: [{ values: (a && a.values) || [] }] }).configs[0].values;
    if (op === 'save') {
      if (list.length >= SYNC_MAX) throw new Error('full');
      const id = list.reduce((m, c) => Math.max(m, c.id + 1), 0);
      list.push({ id, name: a && a.name ? SF.cleanName(a.name) || null : null, plat, day: SF.today(), values: values() });
      return { store: { configs: list }, id };
    }
    if (op === 'update') {
      const c = find(a.id);
      const next = values();
      // what this device can't say anything about stays as it was: settings this
      // version doesn't know, and the app's own settings when this isn't the app
      for (const [id, v] of c.values) {
        const s = SF.BY_ID.get(id);
        if (!s || (s.app && plat.kind !== 'app')) next.set(id, v);
      }
      c.values = next;
      c.plat = plat;
      c.day = SF.today();
      return { store: { configs: list }, id: c.id };
    }
    if (op === 'rename') {
      const c = find(a.id);
      c.name = SF.cleanName(a.name) || null;
      return { store: { configs: list }, id: c.id };
    }
    if (op === 'delete') {
      find(a.id);
      return { store: { configs: list.filter((c) => c.id !== Number(a.id)) }, id: Number(a.id) };
    }
    if (op === 'clear') return { store: { configs: [] }, id: -1 };
    throw new Error('op');
  }

  function syncOp(op, args) {
    return queued(async () => {
      if (!SF) throw new Error('op');
      await ensureMe();
      const me = myId();
      if (!me) throw new Error('signin');
      for (let attempt = 0; attempt < 3; attempt++) {
        const before = await readMyRaw(me);
        const sp = splitMine(before);
        const st = readMine(me);
        if (op === 'get') {
          const sw = syncDecision(sp, st);
          if (sw === 'restore' || mineDecision(sp.p, st) !== 'adopt') fixMine(me, true);
          else adoptMine(me, sp);
          return syncState(me, sp);
        }
        if (sp.s.status === 'unsupported') throw new Error('newer');
        if (sp.s.status === 'corrupt' && op !== 'clear') throw new Error('corrupt');
        const store = sp.s.status === 'ok' ? sp.s.store : { configs: [] };
        const done = applySync(store, op, args || {});
        const base4 = (() => {
          try {
            return localStorage.getItem(BASE4_KEY) === '1';
          } catch (e) {
            return false;
          }
        })();
        const sync = SF.encode(done.store, { base4 });
        const block = sp.lookOk ? sp.p.block : (st && st.block) || PF.encode({});
        const style = sp.lookOk ? sp.p.style : PF.normalize(st && st.style);
        const next = block + sync + sp.visible;
        if (next.length > PF.MAX_TEXT) throw new Error('too_long');
        if (next !== before) {
          await writeMyRaw(me, next);
          await pause(600);
          const after = await readMyRaw(me);
          if (after !== next) {
            if (after === before) throw new Error('save');
            const asp = splitMine(after);
            if (!base4 && asp.visible === sp.visible && asp.p.block === block && !syncOk(asp.s)) {
              // our characters came back changed: put it back, and use the four safe ones from now on
              await writeMyRaw(me, before).catch(() => {});
              try {
                localStorage.setItem(BASE4_KEY, '1');
              } catch (e) {
                /* then it tries again next time */
              }
            }
            continue; // or another device changed it meanwhile: again, on top of that
          }
        }
        const nsp = splitMine(next);
        saveMine(me, block, style, sync, sp.visible);
        tellSync(me, nsp);
        return Object.assign(syncState(me, nsp), { id: done.id });
      }
      throw new Error('busy');
    });
  }

  /** Once per browser session: does my description still carry my look? */
  function checkMineSoon() {
    if (!PF) return;
    try {
      if (sessionStorage.getItem(MINE_KEY + ':checked')) return;
      sessionStorage.setItem(MINE_KEY + ':checked', '1');
    } catch (e) {
      return;
    }
    setTimeout(() => {
      ensureMe().then(() => {
        const me = myId();
        if (!me) return;
        queued(async () => {
          const sp = splitMine(await readMyRaw(me));
          const st = readMine(me);
          if (mineDecision(sp.p, st) === 'adopt' && syncDecision(sp, st) === 'adopt') adoptMine(me, sp);
          else fixMine(me);
        }).catch(() => {});
      });
    }, 8000);
  }

  // In node (tests) there is no page to hook: hand out the handlers.
  if (typeof XMLHttpRequest === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) {
      module.exports = {
        onMessagesList, onConversation, onNotifications, onCount, load, save, INBOX_KEY, rememberMe,
        findReplies, rememberReplies, asksToScan, replyNotification, onAnswerList, onOmni, mineToScan,
        onProfile, withMyBlock, withCredit, withAskLook, takeAskLooks, QLOOKS_KEY, splitMine, syncDecision, applySync, syncOp, readMine, keepVotes, followAnswer, VOTES_KEY, liveLedger, markLiveRead, LIVE_READ_KEY, pollHead, keepTimes, TIMES_KEY, mineDecision, MINE_KEY,
      };
    }
    return;
  }

  // -------------------------------------------- open pages like the site ---
  //
  // Profiles, questions etc. open as layers over the page through the site's
  // own links service; changing the address ourselves leaves a gray screen.
  // The service isn't reachable from outside, so we catch it while it is
  // built: its constructor sets "allRoutesForScan", a name nothing else uses.
  // The isolated scripts ask for a page with a "stx:navigate" event.

  let links = null;
  const TRAP = 'allRoutesForScan';
  try {
    Object.defineProperty(Object.prototype, TRAP, {
      configurable: true,
      set(v) {
        Object.defineProperty(this, TRAP, { value: v, writable: true, configurable: true, enumerable: true });
        if (!links && this && typeof this.navigateToUrl === 'function') {
          links = this;
          delete Object.prototype[TRAP];
          document.documentElement.setAttribute('data-stx-nav', '1');
          setTimeout(askBeforeLeaving, 0, this);
        }
      },
    });
    // Never leave the trap behind if the site changes.
    setTimeout(() => {
      if (!links) delete Object.prototype[TRAP];
    }, 30e3);
  } catch (e) {
    links = null;
  }

  /**
   * Stips asks "האם ברצונך לסגור את המסך הנוכחי?" before a question being
   * written is closed, but only when it was opened over one of the main pages.
   * Over a profile or a question (another layer), "back" just showed that one
   * and what was written was gone. Here it asks there too, the same way.
   */
  function askBeforeLeaving(l) {
    const m = l.modalService;
    const proto = m && Object.getPrototypeOf(m);
    if (!proto || proto.__stxAsk || typeof proto.displayLayer !== 'function' || typeof proto.open !== 'function') return;
    Object.defineProperty(proto, '__stxAsk', { value: true });
    const show = proto.displayLayer;
    const open = proto.open;
    let opening = false; // a new page, not the way back
    proto.open = function () {
      opening = true;
      try {
        return open.apply(this, arguments);
      } finally {
        opening = false;
      }
    };
    proto.displayLayer = function (layer) {
      const here = this.elasticLayer;
      if (opening || !this.closeLock || !this.openFlg || !here || !layer || here === layer || !/^\/post\/ask/.test(String(here.url)) || !this.dialogsService || !this.genderTextPipe) return show.apply(this, arguments);
      const stay = () => setTimeout(() => this.location.forward(), 40); // (the site fixes the address 10 ms from now)
      if (this.closeLockConfirmOpen) return stay();
      this.closeLockConfirmOpen = true;
      const message = this.genderTextPipe.transform('האם ברצונך לסגור את המסך הנוכחי?');
      this.dialogsService.showConfirm({ message, noHistoryStatePush: true }).subscribe((yes) => {
        if (yes) {
          this.deactivateCloseLock();
          show.call(this, layer);
        } else stay();
        setTimeout(() => (this.closeLockConfirmOpen = false), 100);
      });
      return undefined;
    };
  }

  // Stips's profile page, the same way: its constructor sets a name of its own.
  const TRAP2 = 'USERS_POINTS_ENDLESS_BLOCKED_BAR';
  try {
    Object.defineProperty(Object.prototype, TRAP2, {
      configurable: true,
      set(v) {
        Object.defineProperty(this, TRAP2, { value: v, writable: true, configurable: true, enumerable: true });
        profilePage = this;
      },
    });
  } catch (e) {
    profilePage = null;
  }

  window.addEventListener('stx:navigate', (e) => {
    const path = String((e && e.detail) || '');
    if (!/^\/[^/]/.test(path)) return;
    try {
      const go = () => links.navigateToUrl(path);
      // in the site's Angular zone, so it draws what opens (a question's layer is
      // not drawn otherwise, until something else happens on the page)
      const zone = links.router && links.router.ngZone;
      const live = root.StipsLive;
      if (zone && typeof zone.run === 'function') zone.run(go);
      else if (live && typeof live.inZone === 'function') live.inZone(go);
      else go();
    } catch (err) {
      location.assign(path);
    }
  });

  // profile.js asks to save a look: { req, style } -> stx:profile-saved { req, ok, style, error }
  window.addEventListener('stx:profile-save', (e) => {
    let ask = null;
    try {
      ask = JSON.parse(String(e.detail));
    } catch (err) {
      ask = null;
    }
    if (!ask || !PF) return;
    setMyLook(ask.style).then(
      (style) => tell('stx:profile-saved', { req: ask.req, ok: true, style }),
      (err) => tell('stx:profile-saved', { req: ask.req, ok: false, error: String((err && err.message) || err) })
    );
  });
  // rewards.js: claims and the developer's switch -> stx:profile-saved { req, ok, style, error }
  window.addEventListener('stx:profile-patch', (e) => {
    let ask = null;
    try {
      ask = JSON.parse(String(e.detail));
    } catch (err) {
      ask = null;
    }
    if (!ask || !PF) return;
    patchMyLook(ask.patch).then(
      (style) => tell('stx:profile-saved', { req: ask.req, ok: true, style }),
      (err) => tell('stx:profile-saved', { req: ask.req, ok: false, error: String((err && err.message) || err) })
    );
  });
  // the settings screen: saved settings -> stx:sync-done { req, ok, state, error }
  window.addEventListener('stx:sync', (e) => {
    let ask = null;
    try {
      ask = JSON.parse(String(e.detail));
    } catch (err) {
      ask = null;
    }
    if (!ask || !PF || !SF) return;
    syncOp(String(ask.op), ask.args).then(
      (state) => tell('stx:sync-done', { req: ask.req, ok: true, state }),
      (err) => tell('stx:sync-done', { req: ask.req, ok: false, error: String((err && err.message) || err) })
    );
  });
  checkMineSoon();

  // ------------------------------------------------------- XHR plumbing ---

  function requestInfo(url, body) {
    let name = '';
    let params = null;
    let rest = '';
    let omni = null;
    const read = (sp) => {
      name = name || sp.get('name') || '';
      rest = rest || sp.get('rest_action') || '';
      const om = sp.get('omniobj');
      if (om && !omni) {
        try {
          omni = JSON.parse(om.replace(/~MODU_PLUS_SIGN~/g, '+'));
        } catch (e) {
          omni = null;
        }
      }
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
    return name ? { name, params, rest, omni } : null;
  }

  function transform(info, raw) {
    const j = JSON.parse(raw);
    if (!j || j.status !== 'ok') return raw;
    let changed = false;
    if (info.name === 'messages.list') changed = onMessagesList(j);
    else if (info.name === 'messages.from_user') changed = onConversation(j);
    else if (info.name === 'notifications.list') changed = onNotifications(j, info.params);
    else if (info.name === 'messages.count') changed = onCount(j);
    else if (info.name === 'user.get_app_user' || info.name === 'user.login') changed = rememberMe(j); // (the login says who you are too)
    else if (info.name === 'objectlist') {
      const fixed = !!VL && !!info.params && info.params.method === 'ans.for_item' && VL.fix(j.data, info.at);
      keepVotes(j, info.params, info.live);
      if (info.params && /^penfriendsitem/.test(String(info.params.method || ''))) keepPen(j);
      changed = onAnswerList(j, info.params) || fixed;
    }
    else if (info.name === 'omniobj') {
      onPenPost(j, info);
      followAnswer(j, info);
      changed = onOmni(j, info);
    }
    else if (info.name === 'profile.page_data') changed = onProfile(j, info.params);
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

  /*
   * A reply ("^^ ...") counts answers up to the one it answers. Someone may
   * have answered in the meantime, and then the count points one too high. So
   * right before a reply is sent we count again on Stips's own list and fix
   * the "^" if needed. threads.js says which answer it is:
   * <html data-stx-reply-to="askid:answerid">.
   */
  function replyAt(qs) {
    if (!M || typeof qs !== 'string' || qs.indexOf('omniobj') === -1) return null;
    const to = (document.documentElement.getAttribute('data-stx-reply-to') || '').split(':');
    if (to.length !== 2) return null;
    const parts = qs.split('&');
    const dec = (x) => decodeURIComponent(x.replace(/\+/g, ' '));
    let isOmni = false;
    let rest = '';
    let at = -1;
    for (let i = 0; i < parts.length; i++) {
      const eq = parts[i].indexOf('=');
      if (eq === -1) continue;
      const key = dec(parts[i].slice(0, eq));
      if (key === 'name' && dec(parts[i].slice(eq + 1)) === 'omniobj') isOmni = true;
      else if (key === 'rest_action') rest = dec(parts[i].slice(eq + 1)).toUpperCase();
      else if (key === 'omniobj') at = i;
    }
    if (!isOmni || at < 0 || rest !== 'PUT') return null;
    const om = JSON.parse(dec(parts[at].slice(parts[at].indexOf('=') + 1)).replace(/~MODU_PLUS_SIGN~/g, '+'));
    const d = om && om.objType === 'ans' && om.data;
    if (!d || d.id || typeof d.a !== 'string' || String(d.askid) !== to[0]) return null;
    const mk = M.parseMarker(d.a);
    if (!mk || mk.where !== 'start') return null;
    return { parts, at, om, d, mk, askId: to[0], target: Number(to[1]) };
  }

  async function fixReply(r) {
    const ids = [];
    for (let page = 1; page <= 40; page++) {
      const j = await apiGet('objectlist', { askid: Number(r.askId), method: 'ans.for_item', page });
      const data = j && Array.isArray(j.data) ? j.data : [];
      if (!data.length) break;
      for (const x of data) if (x && x.data) ids.push(Number(x.data.id));
    }
    const idx = ids.indexOf(r.target);
    if (idx < 0) return null;
    const dist = ids.length - idx; // my reply is the next answer
    if (dist === r.mk.distance) return null;
    r.d.a = r.d.a.replace(/^([ \t\u00a0]*)(?:\d{1,4}\^+|\^+\d{1,4}(?!\d)|\^+)/, '$1' + M.formatMarker(dist));
    r.parts[r.at] = 'omniobj=' + encodeURIComponent(JSON.stringify(r.om).replace(/\+/g, '~MODU_PLUS_SIGN~'));
    return r.parts.join('&');
  }

  const origHeader = XP.setRequestHeader;
  XP.setRequestHeader = function (k, v) {
    if (this.__stxApi) (this.__stxHeaders || (this.__stxHeaders = [])).push([k, v]);
    return origHeader.apply(this, arguments);
  };

  /** Send a reply once its "^" is counted again (at most ~3 s; then as it was). */
  function sendReplyLater(xhr, args, r, inUrl) {
    let done = false;
    const go = (fixed) => {
      if (done) return;
      done = true;
      try {
        if (fixed && inUrl) {
          const q = xhr.__stxUrl.indexOf('?');
          xhr.__stxUrl = xhr.__stxUrl.slice(0, q + 1) + fixed;
          origOpen.call(xhr, xhr.__stxMethod || 'GET', xhr.__stxUrl, true);
          for (const [k, v] of xhr.__stxHeaders || []) origHeader.call(xhr, k, v);
        } else if (fixed) args[0] = fixed;
      } catch (e) {
        // send as it was
      }
      origSend.apply(xhr, args);
    };
    setTimeout(() => go(null), 3000);
    fixReply(r).then(go, () => go(null));
  }

  XP.open = function (method, url) {
    this.__stxUrl = String(url);
    this.__stxMethod = String(method || 'GET');
    this.__stxHeaders = null;
    this.__stx = null;
    this.__stxOut = undefined;
    this.__stxApi = isApi(this.__stxUrl);
    if (this.__stxApi) {
      // Emoji in the query (short requests are sent as GET), and my profile
      // look when the site saves my description that way.
      try {
        const q = this.__stxUrl.indexOf('?');
        if (q !== -1) {
          let enc = this.__stxUrl.slice(q + 1);
          if (E) enc = E.encodeForm(enc);
          if (R) enc = R.encodeForm(enc);
          try {
            enc = withMyBlock(enc);
          } catch (err) {
            // as it was
          }
          try {
            enc = withAskLook(withCredit(enc));
          } catch (err) {
            // as it was
          }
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
    if (this.__stxApi && typeof body === 'string') {
      // Emoji in the body (long requests are sent as POST), my profile look,
      // and the Stips++ link on a new answer with a GIF or sticker.
      try {
        let enc = E ? E.encodeForm(body) : body;
        if (R) enc = R.encodeForm(enc);
        try {
          enc = withMyBlock(enc);
        } catch (err) {
          // as it was
        }
        try {
          enc = withAskLook(withCredit(enc));
        } catch (err) {
          // as it was
        }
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
        info.at = performance.now(); // when it was asked for (vote-ledger.js)
        if (info.name !== 'user.login') ensureMe();
      }
      if (info && VL && info.name === 'item.vote' && info.params && info.params.objType === 'ans') {
        const args = arguments;
        return void VL.send(this, info.params.id, () => origSend.apply(this, args));
      }
    } catch (e) {
      this.__stx = null;
    }
    if (this.__stxApi) {
      try {
        const q = this.__stxUrl.indexOf('?');
        const inBody = typeof body === 'string' ? replyAt(body) : null;
        const inUrl = inBody ? null : q !== -1 ? replyAt(this.__stxUrl.slice(q + 1)) : null;
        if (inBody || inUrl) return void sendReplyLater(this, Array.prototype.slice.call(arguments), inBody || inUrl, !!inUrl);
      } catch (e) {
        // send as it was
      }
    }
    return origSend.apply(this, arguments);
  };

  function patched(xhr, raw) {
    if (!(xhr.__stx || xhr.__stxApi) || xhr.readyState !== 4 || typeof raw !== 'string' || !raw) return raw;
    if (xhr.__stxOut !== undefined && xhr.__stxRaw === raw) return xhr.__stxOut;
    let out = raw;
    try {
      if (E) out = E.decode(out);
      if (R) out = R.decode(out);
    } catch (e) {
      out = raw;
    }
    if (xhr.__stx) {
      try {
        xhr.__stx.live = !!xhr.__stxLive;
        out = transform(xhr.__stx, out);
      } catch (e) {
        // keep what we have
      }
    }
    // exact times of questions, from whatever brought questions (times.js shows
    // them), and their own looks (question-look.js), taken out of the text
    if (raw.indexOf('"objType":"ask"') !== -1) {
      try {
        const j = JSON.parse(out);
        keepTimes(j);
        if (takeAskLooks(j)) out = JSON.stringify(j);
      } catch (e) {
        // not JSON after all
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
      const ntfGrew = n.ntf != null && n.ntf > (b.lastRawNtf || 0);
      if (n.ntf != null) {
        b.liveRead = liveLedger(b.liveRead, b.lastRawNtf == null ? null : b.lastRawNtf, n.ntf, liveSeen(), Date.now());
        if (Math.random() < 0.05) dropOldLiveSeen();
      }
      if (n.msg != null) b.lastRawCount = n.msg;
      if (n.ntf != null) b.lastRawNtf = n.ntf;
      save(b);
      // A new message: is it a mention? A new notification: maybe someone
      // answered in a question I answered, so check those for replies to me
      // (the notification list itself isn't loaded: Stips would mark it seen).
      const work = [];
      if (msgGrew) work.push(refreshInbox());
      if (ntfGrew && Object.keys(b.mine).length) work.push(refreshMine());
      // an answer in the question you're looking at: it rings now, and the
      // live update would show it a moment later and pair the two only on
      // Stips's next count; so it looks now, and the pairs are made again
      const live = ntfGrew && liveSeenReadOn() && root.StipsLive && root.StipsLive.checkNow;
      if (live) work.push(Promise.resolve(root.StipsLive.checkNow()).catch(() => false));
      if (!work.length) return null;
      const all = Promise.all(work);
      return live
        ? all.then(() => {
            const b2 = load();
            b2.liveRead = liveLedger(b2.liveRead, null, null, liveSeen(), Date.now());
            save(b2);
          })
        : all;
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
