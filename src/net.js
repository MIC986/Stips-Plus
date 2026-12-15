/*
 * Stips++ — the extension's own requests to Stips.
 *
 * If Stips (its Cloudflare) answers "too many requests", every request of
 * ours makes the block last longer. So on a 429 / 503 the extension stops all
 * of its own background requests for a while, in every tab (the pause is kept
 * in localStorage, which the page and the content scripts share): 1 minute
 * first, twice as long each time Stips refuses again soon after (up to 15
 * minutes), back to 1 minute once things are calm. A single hiccup of Stips's
 * server doesn't stop live updates for long. The site's own requests are
 * never touched.
 */
(function (root) {
  'use strict';

  if (root.StipsNet) return;

  const KEY = 'stipsPlusPauseUntil';
  const LEVEL = 'stipsPlusPauseLevel';
  const FIRST_MS = 60e3;
  const MAX_MS = 15 * 60e3;
  const CALM_MS = 20 * 60e3; // no refusal for this long: start again from 1 minute

  function pausedFor() {
    try {
      const until = Number(localStorage.getItem(KEY) || 0);
      return until > Date.now() ? until - Date.now() : 0;
    } catch (e) {
      return 0;
    }
  }

  function pause() {
    let ms = FIRST_MS;
    try {
      if (pausedFor()) return; // already paused
      const prev = Number(localStorage.getItem(KEY) || 0);
      const level = Date.now() - prev < CALM_MS ? Math.min(Number(localStorage.getItem(LEVEL) || 0) + 1, 4) : 0;
      ms = Math.min(FIRST_MS * Math.pow(2, level), MAX_MS);
      localStorage.setItem(LEVEL, String(level));
      localStorage.setItem(KEY, String(Date.now() + ms));
    } catch (e) {
      // ignore
    }
    try {
      console.info('[Stips++] Stips is limiting requests: the extension pauses its own requests for ' + Math.round(ms / 60e3) + ' min.');
    } catch (e) {
      // ignore
    }
  }

  /** fetch(), but refused while paused, and pausing on a rate limit. */
  function stipsFetch(url, opts) {
    if (pausedFor()) return Promise.reject(new Error('Stips++ paused (rate limit)'));
    return fetch(url, opts).then((res) => {
      if (res.status === 429 || res.status === 503) {
        pause();
        throw new Error('Stips rate limit (' + res.status + ')');
      }
      return res;
    });
  }

  root.StipsNet = { fetch: stipsFetch, pausedFor, pause };
})(typeof window !== 'undefined' ? window : globalThis);
