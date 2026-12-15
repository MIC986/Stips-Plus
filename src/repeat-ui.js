/*
 * Stips++ — writing the same letter many times: up to 5 in a row.
 *
 * A 6th one in a row is simply not typed; a paste with more is cut down to 5.
 * (Sending "aaaaa" as "(a*5)" and showing it again is repeat.js + page-hook.js.)
 */
(function () {
  'use strict';
  const R = globalThis.StipsRepeat;
  if (!R || globalThis.__stipsPlusRepeatUi) return;
  globalThis.__stipsPlusRepeatUi = true;

  const field = (t) => t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && (t.type === 'text' || t.type === 'search' || !t.type)));

  document.addEventListener(
    'beforeinput',
    (e) => {
      const t = e.target;
      if (!field(t) || e.inputType !== 'insertText' || typeof e.data !== 'string') return;
      const at = t.selectionStart;
      if (at == null || at !== t.selectionEnd) return;
      if (R.tooMany(t.value.slice(0, at), e.data)) e.preventDefault();
    },
    true
  );

  // a paste (or a phone keyboard that doesn't say what it types): cut to 5
  document.addEventListener(
    'input',
    (e) => {
      const t = e.target;
      if (!field(t)) return;
      const v = t.value;
      if (v.length < 6) return;
      const c = R.cap(v);
      if (c === v) return;
      const at = Math.max(0, (t.selectionStart || v.length) - (v.length - c.length));
      t.value = c;
      try {
        t.setSelectionRange(at, at);
      } catch (err) {
        // some fields have no caret
      }
    },
    true
  );
})();
