/*
 * Stips++ — reply to one private message, with a quote of it (like WhatsApp).
 *
 *   start   the reply arrow next to a message (computer: on hover), or swipe
 *           the message (touch screens, quick.js)
 *   write   a bar above the box shows what you reply to, with × to cancel
 *   send    the quote line goes first in the message, with the "^" mark people
 *           use for a reply to an answer ("^^" = two messages up), then the
 *           start of that message (chat-quote-format.js; lists.js adds it
 *           when Stips sends). People without Stips++ see what you answered.
 *   read    a message that starts with a quote line shows it as a quote box;
 *           a tap on it goes to the message it quotes
 *
 * Setting: chatReply.
 */
(function () {
  'use strict';
  if (globalThis.__stipsPlusChatReply) return;
  globalThis.__stipsPlusChatReply = true;
  const Q = globalThis.StipsChatQuote;
  if (!Q) return;

  const S = globalThis.StipsSettings;
  const on = () => !S || S.get('chatReply') !== false;

  const ICON_REPLY =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z"/></svg>';
  const ICON_CLOSE =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>';

  const CHAT = 'app-messages';
  const MSG = 'app-messages .chat-messages-list .msg app-message .chat-message';
  const el = (tag, cls) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  };

  // ------------------------------------------------------------- reading ---

  /** The text of a node: Stips shows emoji (and "↩") as pictures, whose alt is the character. */
  function plainText(n) {
    if (n.nodeType === 3) return n.data;
    if (n.nodeType !== 1) return '';
    if (n.nodeName === 'IMG') return n.getAttribute('alt') || '';
    if (n.nodeName === 'BR') return '\n';
    if (n.classList.contains('stx-cq')) return '';
    let s = '';
    for (const c of n.childNodes) s += plainText(c);
    return s;
  }
  /** The text of a message box as written (line breaks kept, our quote box left out). */
  const textOf = (box) => plainText(box);

  /** The other person's name, from the chat's top bar. */
  function otherName() {
    const a = document.querySelector('app-messages .messages-toolbar .user-nickname a');
    if (!a) return '';
    let s = '';
    for (const n of a.childNodes) if (n.nodeType === 3) s += n.data;
    return s.trim();
  }

  /** The message a quote quotes: the one its "^" points at, else the closest above with that text, or null. */
  function findQuoted(quote, from, distance) {
    const all = Array.from(document.querySelectorAll(MSG + ' .msg-content-text'));
    let at = from ? all.indexOf(from) : all.length;
    if (at < 0) at = all.length;
    const d = Number(distance) || 0;
    if (d > 0 && at - d >= 0 && Q.matches(quote, textOf(all[at - d]))) return all[at - d];
    for (let i = at - 1; i >= 0; i--) if (Q.matches(quote, textOf(all[i]))) return all[i];
    return null;
  }

  /** How many messages up this one is from the reply about to be sent (1 = the last one). */
  function distanceTo(msg) {
    const all = Array.from(document.querySelectorAll(MSG));
    const i = all.indexOf(msg);
    return i < 0 ? 0 : all.length - i;
  }

  /** A message that starts with a quote line: that line becomes a quote box. */
  function paintQuote(box) {
    if (box.firstChild && box.firstChild.nodeType === 1 && box.firstChild.classList.contains('stx-cq')) return;
    // the first line, as nodes
    let line = '';
    const nodes = [];
    let cut = null;
    let br = null;
    for (const n of Array.from(box.childNodes)) {
      if (n.nodeType === 3) {
        const i = n.data.indexOf('\n');
        if (i >= 0 && (line + n.data.slice(0, i)).trim()) {
          line += n.data.slice(0, i);
          cut = { n, i };
          break;
        }
        line += n.data;
        nodes.push(n);
      } else if (n.nodeName === 'BR') {
        if (!line.trim()) {
          nodes.push(n);
          continue;
        }
        br = n;
        break;
      } else {
        line += plainText(n);
        nodes.push(n);
      }
      if (line.length > 400) return;
    }
    const p = Q.parse(line.trim());
    if (!p || (!cut && !br)) return;
    for (const n of nodes) n.remove();
    if (br) br.remove();
    if (cut) cut.n.data = cut.n.data.slice(cut.i + 1);
    const q = el('div', 'stx-cq');
    q.setAttribute('role', 'button');
    q.tabIndex = 0;
    q.setAttribute('data-stx', 'chat-reply');
    const who = el('span', 'stx-cq-who');
    const txt = el('span', 'stx-cq-text');
    txt.textContent = p.quote;
    q.append(who, txt);
    q.dataset.quote = p.quote;
    q.dataset.d = String(p.distance || 0);
    box.insertBefore(q, box.firstChild);
    nameQuote(q, box);
  }

  function nameQuote(q, box) {
    const orig = findQuoted(q.dataset.quote, box, q.dataset.d);
    const who = q.querySelector('.stx-cq-who');
    if (!orig) {
      who.textContent = '';
      q.classList.remove('stx-cq-mine');
      return;
    }
    const mine = !!orig.closest('.chat-message-area.user-msg');
    who.textContent = mine ? 'את/ה' : otherName();
    q.classList.toggle('stx-cq-mine', mine);
  }

  let flashEnd = 0;
  function flashMessage(box) {
    const m = box.closest('.chat-message') || box;
    // the bubble itself lights up (its round corners, not the whole row's box)
    const b = box.closest('.msg-content') || m;
    m.scrollIntoView({ behavior: 'smooth', block: 'center' });
    clearTimeout(flashEnd);
    for (const o of document.querySelectorAll('.stx-cq-flash')) o.classList.remove('stx-cq-flash');
    // once it has scrolled into view
    let lit = false;
    const light = () => {
      if (lit) return;
      lit = true;
      seen.disconnect();
      void b.offsetWidth;
      b.classList.add('stx-cq-flash');
      flashEnd = setTimeout(() => b.classList.remove('stx-cq-flash'), 1700);
    };
    const seen = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && light(), { threshold: 0.6 });
    seen.observe(b);
    setTimeout(light, 900);
  }

  document.addEventListener(
    'click',
    (e) => {
      const q = e.target.closest && e.target.closest('.stx-cq');
      if (q) {
        e.preventDefault();
        e.stopPropagation();
        const orig = findQuoted(q.dataset.quote, q.closest('.msg-content-text'), q.dataset.d);
        if (orig) flashMessage(orig);
        return;
      }
      const b = e.target.closest && e.target.closest('.stx-cr-btn');
      if (b) {
        e.preventDefault();
        e.stopPropagation();
        const m = b.closest('.chat-message');
        if (m) start(m);
      }
    },
    true
  );
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('stx-cq')) {
      e.preventDefault();
      e.target.click();
    }
    if (e.key === 'Escape' && pending && document.querySelector('.stx-cr-bar')) cancel();
  });

  // ------------------------------------------------------------ replying ---

  let pending = null; // { path, line, quote, who, mine }

  function start(msg) {
    if (!on()) return;
    const box = msg.querySelector('.msg-content-text');
    if (!box) return;
    const text = textOf(box);
    const line = Q.line(text, distanceTo(msg));
    if (!line) return;
    const mine = !!msg.closest('.chat-message-area.user-msg');
    pending = { path: location.pathname, line, text, msg, quote: Q.snippet(text), who: mine ? 'את/ה' : otherName(), mine };
    document.documentElement.setAttribute('data-stx-chat-quote', JSON.stringify({ path: pending.path, line }));
    paintBar();
    const ta = document.querySelector('app-message-bar textarea.message-input:not(.hide)') || document.querySelector('app-message-bar .message-input:not(.hide)');
    if (ta) {
      try {
        ta.focus();
      } catch (e) {
        // fine
      }
    }
  }

  function cancel() {
    pending = null;
    document.documentElement.removeAttribute('data-stx-chat-quote');
    const bar = document.querySelector('.stx-cr-bar');
    if (bar) bar.remove();
  }
  window.addEventListener('stx:chat-quote-used', () => {
    pending = null;
    const bar = document.querySelector('.stx-cr-bar');
    if (bar) bar.remove();
  });

  function paintBar() {
    const area = document.querySelector('app-message-bar .message-bar-area');
    let bar = document.querySelector('.stx-cr-bar');
    if (!pending || !area) {
      if (bar) bar.remove();
      return;
    }
    if (!bar || bar.parentNode !== area) {
      if (bar) bar.remove();
      bar = el('div', 'stx-cr-bar');
      bar.setAttribute('data-stx', 'chat-reply');
      bar.innerHTML =
        '<span class="stx-cr-ico">' + ICON_REPLY + '</span>' +
        '<div class="stx-cq stx-cq-bar"><span class="stx-cq-who"></span><span class="stx-cq-text"></span></div>' +
        '<button type="button" class="stx-cr-x" title="ביטול התגובה" aria-label="ביטול התגובה">' + ICON_CLOSE + '</button>';
      bar.querySelector('.stx-cr-x').addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        cancel();
      });
      area.insertBefore(bar, area.firstChild);
    }
    bar.querySelector('.stx-cq-who').textContent = pending.who ? 'תגובה ל' + (pending.mine ? 'הודעה שלך' : pending.who) : 'תגובה להודעה';
    bar.querySelector('.stx-cq-text').textContent = pending.quote;
    bar.querySelector('.stx-cq').classList.toggle('stx-cq-mine', pending.mine);
  }

  // ------------------------------------------------------------ the page ---

  function paint() {
    scheduled = 0;
    const chat = document.querySelector(CHAT);
    if (pending && (!chat || location.pathname !== pending.path || !on())) cancel();
    if (!chat || !on()) return;
    for (const m of document.querySelectorAll(MSG)) {
      const box = m.querySelector('.msg-content-text');
      if (box) paintQuote(box);
      if (!m.querySelector(':scope > .stx-cr-btn')) {
        const b = el('button', 'stx-cr-btn');
        b.type = 'button';
        b.title = 'תגובה להודעה';
        b.setAttribute('aria-label', 'תגובה להודעה');
        b.setAttribute('data-stx', 'chat-reply');
        b.innerHTML = ICON_REPLY;
        m.appendChild(b);
      }
    }
    // a quote box whose message wasn't loaded yet may find it now
    for (const q of document.querySelectorAll(MSG + ' .stx-cq')) if (!q.querySelector('.stx-cq-who').textContent) nameQuote(q, q.closest('.msg-content-text'));
    if (pending) {
      // a new message came in meanwhile: the "^" counts one more
      if (pending.msg && pending.msg.isConnected) {
        const line = Q.line(pending.text, distanceTo(pending.msg));
        if (line && line !== pending.line) {
          pending.line = line;
          document.documentElement.setAttribute('data-stx-chat-quote', JSON.stringify({ path: pending.path, line }));
        }
      }
      paintBar();
    }
  }
  let scheduled = 0;
  const schedule = () => {
    if (!scheduled) scheduled = setTimeout(paint, 80);
  };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true });
  schedule();
  if (S && S.watch) S.watch('chatReply', (v) => {
    if (!v) {
      cancel();
      document.querySelectorAll('.stx-cr-btn').forEach((b) => b.remove());
    }
    schedule();
  });

  // swipe a message to reply (touch screens, like WhatsApp)
  const QK = globalThis.StipsQuick;
  if (QK && QK.swipe) {
    QK.swipe({
      on,
      find: (t) => t.closest(MSG),
      go: (m) => start(m),
    });
  }

  globalThis.StipsChatReply = { start, cancel };
})();
