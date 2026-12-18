/*
 * Stips++ — GIFs and stickers as pictures in the box, before sending.
 *
 * In a post a GIF is two lines of text (gif-format.js): what people without
 * Stips++ read. While writing, that text is noise, so once a box holds a GIF
 * or a sticker it is shown as an editor in which each one is its picture:
 * drag it to another place in the text, or take it out with its ×. Text is
 * typed as usual.
 *
 * Stips's own box stays in the page, out of sight, and always holds the full
 * text (pictures written back as their two lines), so sending, drafts and
 * everything else of Stips's works as before. A box with no GIF is never
 * touched: the editor comes with the first GIF and goes with the last.
 */
(function () {
  'use strict';
  if (globalThis.StipsRichBox) return;
  const F = globalThis.StipsGifFormat;
  if (!F) return;

  const DRAG = 'application/x-stips-plus-block';

  function el(tag, cls) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    return e;
  }

  // ------------------------------------------------------ text <-> editor ---

  /** One GIF or sticker, as a picture that can't be typed into. */
  function chip(block, f, opts) {
    const c = el('span', 'stx-rb-chip stx-rb-' + f.kind);
    c.contentEditable = 'false';
    c.draggable = true;
    c.dataset.block = block;
    const img = el('img');
    img.alt = f.kind === 'sticker' ? F.stickerChar(f.cp) : F.gifTitle(f);
    img.referrerPolicy = 'no-referrer';
    img.draggable = false;
    img.src = f.kind === 'sticker' ? (opts.moving() ? F.stickerMoving(f.cp) : F.stickerStill(f.cp)) : F.gifSrc(f, 240);
    img.addEventListener('error', () => {
      if (f.kind === 'sticker' && img.src !== F.stickerStill(f.cp)) img.src = F.stickerStill(f.cp);
    });
    const x = el('button', 'stx-rb-x');
    x.type = 'button';
    x.tabIndex = -1;
    x.title = f.kind === 'sticker' ? 'הסרת הסטיקר' : 'הסרת הגיף';
    x.setAttribute('aria-label', x.title);
    x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';
    c.append(img, x);
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', img.alt || (f.kind === 'sticker' ? 'סטיקר' : 'גיף'));
    return c;
  }

  /** Fills the editor from text: text as it is, each GIF / sticker as its picture. */
  function render(ed, text, opts) {
    ed.textContent = '';
    let at = 0;
    for (const f of F.find(text)) {
      let before = text.slice(at, f.start);
      // the line breaks around a picture are only there to keep it on its own lines
      if (at > 0) before = before.replace(/^\n/, '');
      before = before.replace(/\n$/, '');
      if (before) ed.appendChild(document.createTextNode(before));
      ed.appendChild(chip(text.slice(f.start, f.end), f, opts));
      at = f.end;
    }
    let rest = text.slice(at);
    if (at > 0) rest = rest.replace(/^\n/, '');
    if (rest) ed.appendChild(document.createTextNode(rest));
    fixEnds(ed);
  }

  /** Text before or after a picture at the very start / end, so the caret has somewhere to go. */
  function fixEnds(ed) {
    const ZW = '​';
    if (ed.firstChild && ed.firstChild.nodeType === 1) ed.insertBefore(document.createTextNode(ZW), ed.firstChild);
    if (ed.lastChild && ed.lastChild.nodeType === 1) ed.appendChild(document.createTextNode(ZW));
  }

  /**
   * The editor back to text (pictures as their lines, each on lines of its own),
   * and where the caret is in it.
   */
  function serialize(ed) {
    let out = '';
    let caret = -1;
    const sel = document.getSelection();
    const focusNode = sel && sel.rangeCount ? sel.focusNode : null;
    const focusOffset = sel && sel.rangeCount ? sel.focusOffset : 0;
    const add = (s) => {
      out += s;
    };
    const walk = (node) => {
      for (let i = 0; i < node.childNodes.length; i++) {
        if (node === focusNode && i === focusOffset) caret = out.length;
        const n = node.childNodes[i];
        if (n.nodeType === 3) {
          const t = n.data.replace(/​/g, '').replace(/ /g, ' ');
          if (n === focusNode) caret = out.length + n.data.slice(0, focusOffset).replace(/​/g, '').length;
          add(t);
        } else if (n.nodeType === 1) {
          if (n.classList.contains('stx-rb-chip')) {
            if (out && !out.endsWith('\n')) add('\n');
            add(n.dataset.block);
            add('\n');
          } else if (n.tagName === 'BR') add('\n');
          else if (/^(DIV|P)$/.test(n.tagName)) {
            if (out && !out.endsWith('\n')) add('\n');
            walk(n);
            if (!out.endsWith('\n')) add('\n');
          } else walk(n);
        }
      }
      if (node === focusNode && focusOffset >= node.childNodes.length) caret = out.length;
    };
    walk(ed);
    out = out.replace(/\n+$/, (m) => (m.length > 1 ? '\n' : '')).replace(/\n$/, '');
    if (caret > out.length) caret = out.length;
    return { text: out, caret };
  }

  /** Where `caret` (in the box's text) falls in the editor's typed text (render() drops the pictures' lines). */
  function visibleOffset(text, caret) {
    let vis = 0;
    let at = 0;
    for (const f of F.find(text)) {
      const s = at + (at > 0 && text[at] === '\n' ? 1 : 0);
      const e = Math.max(s, f.start - (text[f.start - 1] === '\n' ? 1 : 0));
      if (caret <= e) return vis + Math.max(0, caret - s);
      vis += e - s;
      if (caret < f.end) return vis;
      at = f.end;
    }
    const s = at + (at > 0 && text[at] === '\n' ? 1 : 0);
    return vis + Math.max(0, caret - s);
  }

  /** Puts the caret at a place in the editor's typed text. */
  function placeCaret(ed, index) {
    let left = index;
    const range = document.createRange();
    const texts = [];
    const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (!n.parentNode.closest('.stx-rb-chip')) texts.push(n);
    // approximate: count only typed text (pictures' lines are not where a caret goes)
    for (const n of texts) {
      const len = n.data.replace(/​/g, '').length;
      if (left <= len) {
        range.setStart(n, Math.min(n.data.length, left + (n.data.slice(0, left + 1).match(/​/g) || []).length));
        range.collapse(true);
        const sel = document.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        return;
      }
      left -= len;
    }
    range.selectNodeContents(ed);
    range.collapse(false);
    const sel = document.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  // ----------------------------------------------------------- the editor ---

  const COPY = ['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'color', 'text-align', 'direction',
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'border-top-width', 'border-right-width', 'border-bottom-width',
    'border-left-width', 'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style', 'border-top-color',
    'border-right-color', 'border-bottom-color', 'border-left-color', 'border-radius', 'background-color', 'box-sizing'];

  /**
   * Keeps textarea `ta` in an editor while it holds pictures.
   *   opts.set(ta, value)   how to change the box so the site sees it
   *   opts.moving()         do pictures move by themselves
   *   opts.onChange()       after the text changed
   */
  function attach(ta, opts) {
    if (ta.__stxRb) return ta.__stxRb;
    const st = { ta, ed: null, last: null, timer: 0, on: false };
    ta.__stxRb = st;

    const write = (text, caret) => {
      st.last = text;
      opts.set(ta, text);
      try {
        if (caret >= 0) ta.setSelectionRange(caret, caret);
      } catch (e) {
        /* fine */
      }
      // once more, now with the caret where it is (the @ list reads it)
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      if (opts.onChange) opts.onChange();
    };

    const onInput = () => {
      if (!st.on) return;
      fixEnds(st.ed);
      const { text, caret } = serialize(st.ed);
      if (!F.find(text).length) {
        // the last picture is gone: back to Stips's own box
        write(text, caret);
        off(true, caret);
        return;
      }
      write(text, caret);
    };

    function build() {
      const ed = el('div', 'stx-rb');
      ed.__stxTa = ta;
      ed.contentEditable = 'true';
      ed.setAttribute('role', 'textbox');
      ed.setAttribute('aria-multiline', 'true');
      const label = ta.getAttribute('aria-label') || ta.placeholder || '';
      if (label) ed.setAttribute('aria-label', label);
      ed.dataset.placeholder = ta.placeholder || '';
      ed.spellcheck = true;

      ed.addEventListener('input', onInput);
      ed.addEventListener('beforeinput', (e) => {
        // new lines as "\n" (not the <div>s an editor makes), and only plain text pasted
        if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') {
          e.preventDefault();
          document.execCommand('insertText', false, '\n');
        }
      });
      ed.addEventListener('keydown', (e) => {
        // the site's and Stips++'s keys on the box (Enter to send, the @ list) still work
        if (['Enter', 'ArrowUp', 'ArrowDown', 'Tab', 'Escape'].includes(e.key) && (e.key === 'Enter' || document.querySelector('.stx-mention-menu'))) {
          const copy = new KeyboardEvent('keydown', { key: e.key, code: e.code, keyCode: e.keyCode, which: e.which, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, bubbles: true, cancelable: true });
          onInput();
          if (!ta.dispatchEvent(copy)) e.preventDefault();
        }
      });
      ed.addEventListener('paste', (e) => {
        const dt = e.clipboardData;
        if (!dt || e.defaultPrevented) return; // a GIF link: gifs.js already took it
        const html = dt.getData('text/html');
        const m = html && /data-block="([^"]+)"/.exec(html);
        e.preventDefault();
        if (m) {
          const block = new DOMParser().parseFromString('<i data-b="' + m[1] + '"></i>', 'text/html').querySelector('i').dataset.b;
          insertBlock(block);
        } else document.execCommand('insertText', false, dt.getData('text/plain'));
      });
      ed.addEventListener('copy', (e) => copyOut(e, false));
      ed.addEventListener('cut', (e) => copyOut(e, true));
      ed.addEventListener('click', (e) => {
        const x = e.target.closest('.stx-rb-x');
        if (!x) return;
        e.preventDefault();
        const c = x.closest('.stx-rb-chip');
        // the text before and after it were on lines of their own: keep them apart
        const side = (n) => (n && n.nodeType === 3 ? n.data.replace(/\u200b/g, '') : n ? 'x' : '');
        const before = side(c.previousSibling);
        const after = side(c.nextSibling);
        if (before && after && !before.endsWith('\n') && !after.startsWith('\n')) c.replaceWith(document.createTextNode('\n'));
        else c.remove();
        onInput();
      });
      // moving a picture: drag it to another place in the text
      let dragged = null;
      ed.addEventListener('dragstart', (e) => {
        const c = e.target.closest && e.target.closest('.stx-rb-chip');
        if (!c) return;
        dragged = c;
        c.classList.add('stx-rb-dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData(DRAG, c.dataset.block);
        e.dataTransfer.setData('text/plain', c.dataset.block);
      });
      ed.addEventListener('dragend', () => {
        if (dragged) dragged.classList.remove('stx-rb-dragging');
        dragged = null;
      });
      ed.addEventListener('dragover', (e) => {
        if (dragged) e.preventDefault();
      });
      ed.addEventListener('drop', (e) => {
        if (!dragged) return;
        e.preventDefault();
        e.stopPropagation();
        const range = caretRangeAt(e.clientX, e.clientY);
        if (range && ed.contains(range.startContainer) && !(range.startContainer.parentNode && range.startContainer.parentNode.closest && range.startContainer.parentNode.closest('.stx-rb-chip'))) {
          const c = dragged;
          c.classList.remove('stx-rb-dragging');
          range.insertNode(c);
          dragged = null;
          onInput();
        }
      });
      ed.addEventListener('focus', () => ed.classList.add('stx-rb-focus'));
      ed.addEventListener('blur', () => ed.classList.remove('stx-rb-focus'));
      return ed;
    }

    function copyOut(e, cut) {
      const sel = document.getSelection();
      if (!sel.rangeCount) return;
      const frag = sel.getRangeAt(0).cloneContents();
      const box = el('div');
      box.appendChild(frag);
      const text = serialize(box).text;
      e.preventDefault();
      e.clipboardData.setData('text/plain', text);
      const holder = el('div');
      holder.appendChild(box.cloneNode(true));
      e.clipboardData.setData('text/html', holder.innerHTML);
      if (cut) {
        sel.deleteFromDocument();
        onInput();
      }
    }

    function insertBlock(block) {
      const f = F.find(block)[0];
      if (!f) return;
      const sel = document.getSelection();
      const c = chip(block, f, opts);
      if (sel.rangeCount && st.ed.contains(sel.anchorNode)) {
        const r = sel.getRangeAt(0);
        r.deleteContents();
        r.insertNode(c);
        r.setStartAfter(c);
        r.collapse(true);
        sel.removeAllRanges();
        sel.addRange(r);
      } else st.ed.appendChild(c);
      onInput();
    }

    function style() {
      const cs = getComputedStyle(ta);
      for (const p of COPY) st.ed.style.setProperty(p, cs.getPropertyValue(p));
      // The editor grows with what's in it. Not Stips's box's height right now:
      // its "autosize" made it as tall as the GIF's long link lines, and that
      // space would stay, even after the GIF is taken out.
      st.ed.style.minHeight = Math.max(parseFloat(cs.minHeight) || 0, 40) + 'px';
    }

    /**
     * Stips's box is as tall as its text (Stips's "autosize", on each input).
     * Measured while hidden it can be far off, so once it shows again it is
     * measured again, the way Stips does it.
     */
    function fit() {
      if (!ta.style.height || ta.classList.contains('stx-rb-hidden')) return;
      const keep = window.scrollY;
      ta.style.height = 'auto';
      ta.style.height = ta.scrollHeight + 'px';
      if (window.scrollY !== keep) window.scrollTo(window.scrollX, keep);
    }

    function on(focus) {
      if (!st.ed) st.ed = build();
      if (!st.ed.isConnected) ta.before(st.ed);
      const hadFocus = document.activeElement === ta;
      const caret = ta.selectionStart;
      style();
      render(st.ed, ta.value, opts);
      st.last = ta.value;
      st.on = true;
      // hidden at the width it has now (see rich-box.css)
      st.width = ta.style.width;
      ta.style.width = ta.offsetWidth + 'px';
      ta.classList.add('stx-rb-hidden');
      ta.setAttribute('aria-hidden', 'true');
      ta.tabIndex = -1;
      if (focus || hadFocus) {
        st.ed.focus({ preventScroll: true });
        placeCaret(st.ed, visibleOffset(ta.value, caret >= 0 ? caret : ta.value.length));
      }
      if (!st.timer) st.timer = setInterval(watch, 300);
    }

    function off(focus, caret) {
      st.on = false;
      if (st.ed) st.ed.remove();
      ta.classList.remove('stx-rb-hidden');
      if (st.width != null) ta.style.width = st.width;
      st.width = null;
      ta.removeAttribute('aria-hidden');
      ta.removeAttribute('tabindex');
      fit();
      clearInterval(st.timer);
      st.timer = 0;
      if (focus) {
        ta.focus({ preventScroll: true });
        const at = caret >= 0 ? caret : ta.value.length;
        try {
          ta.setSelectionRange(at, at);
        } catch (e) {
          /* fine */
        }
      }
    }

    // The site (or Stips++) may change the box itself: emptied after sending,
    // a reply marker, an @name, a GIF from the picker.
    function watch() {
      if (!ta.isConnected) {
        off(false);
        return;
      }
      if (ta.value !== st.last) sync(document.activeElement === st.ed);
    }

    /** Shows the box as it should be now (editor or Stips's own). */
    function sync(focus) {
      const has = F.find(ta.value).length > 0;
      if (has && !st.on) on(focus);
      else if (has && ta.value !== st.last) {
        const caret = ta.selectionStart;
        render(st.ed, ta.value, opts);
        st.last = ta.value;
        if (focus || document.activeElement === st.ed) {
          st.ed.focus({ preventScroll: true });
          placeCaret(st.ed, visibleOffset(ta.value, caret));
        }
      } else if (!has && st.on) off(focus);
    }

    st.sync = sync;
    st.active = () => st.on;
    st.release = () => {
      if (st.on) off(document.activeElement === st.ed);
    };
    /** A picture where the caret is (true), or false if the editor isn't in use. */
    st.insertAtCaret = (block) => {
      if (!st.on) return false;
      const sel = document.getSelection();
      if (!(sel.rangeCount && st.ed.contains(sel.anchorNode))) return false;
      insertBlock(block);
      return true;
    };
    return st;
  }

  function caretRangeAt(x, y) {
    if (document.caretRangeFromPoint) return document.caretRangeFromPoint(x, y);
    if (document.caretPositionFromPoint) {
      const p = document.caretPositionFromPoint(x, y);
      if (!p) return null;
      const r = document.createRange();
      r.setStart(p.offsetNode, p.offset);
      r.collapse(true);
      return r;
    }
    return null;
  }

  globalThis.StipsRichBox = { attach, serialize, render };
})();
