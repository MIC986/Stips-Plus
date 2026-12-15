/*
 * Stips++ — work that can wait, waits for a quiet moment.
 *
 * Every part of Stips++ looks over the page after Stips changes it (new posts,
 * a scroll that loads more…). Done in the middle of a scroll or a tap, that
 * work is what makes a phone stutter. StipsIdle.later(fn, ms) runs fn after
 * ms, and also only once the page has been still for a moment (no scrolling,
 * no finger moving), in the browser's idle time.
 */
(function (root) {
  'use strict';
  if (root.StipsIdle) return;

  const STILL_MS = 160;
  let busyUntil = 0;
  const mark = () => {
    busyUntil = performance.now() + STILL_MS;
  };
  for (const type of ['scroll', 'wheel', 'touchmove', 'touchstart']) {
    root.addEventListener(type, mark, { capture: true, passive: true });
  }

  const idle = root.requestIdleCallback ? (fn) => root.requestIdleCallback(fn, { timeout: 120 }) : (fn) => setTimeout(fn, 0);

  /** Run fn after ms, once the page is still. */
  function later(fn, ms) {
    const go = () => {
      const wait = busyUntil - performance.now();
      if (wait > 0) return setTimeout(go, wait + 16);
      idle(() => fn());
    };
    setTimeout(go, ms || 0);
    return 1;
  }

  root.StipsIdle = { later, busy: () => performance.now() < busyUntil };
})(typeof window !== 'undefined' ? window : globalThis);
