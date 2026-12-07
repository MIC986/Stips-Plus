/*
 * Stips+ — the extension's own requests to Stips.
 *
 * If Stips (its Cloudflare) answers "too many requests", every request of
 * ours makes the block last longer. So on a 429 / 503 the extension stops all of its own background requests
 * for 15 minutes, in every tab (the pause is kept in localStorage, which the
 * page and the content scripts share). The site's own requests are never
 * touched.
 */
(function (root) {
  'use strict';

  if (root.StipsNet) return;

  const KEY = 'stipsPlusPauseUntil';
  const PAUSE_MS = 15 * 60e3;

  function pausedFor() {
    try {
      const until = Number(localStorage.getItem(KEY) || 0);
      return until > Date.now() ? until - Date.now() : 0;
    } catch (e) {
      return 0;
    }
  }

  function pause() {
    try {
      localStorage.setItem(KEY, String(Date.now() + PAUSE_MS));
    } catch (e) {
      // ignore
    }
    try {
      console.info('[Stips+] Stips is limiting requests: the extension pauses its own requests for 15 minutes.');
    } catch (e) {
      // ignore
    }
  }

  /** fetch(), but refused while paused, and pausing on a rate limit. */
  function stipsFetch(url, opts) {
    if (pausedFor()) return Promise.reject(new Error('Stips+ paused (rate limit)'));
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
