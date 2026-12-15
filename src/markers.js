/*
 * Stips++ — parsing and writing of the "^" reply markers.
 *
 * Stips has no reply-to-answer feature, so people mark replies with carets:
 *   "^"   → the answer right above mine (1 up)
 *   "^^^" → 3 answers up
 *   "^18" / "18^" → 18 answers up
 * Real answers write it in many ways, all handled here:
 *   "^^אבל ..."   glued to the first word (the most common)
 *   "^^ אבל ..."  with a space
 *   "בול^^"       glued to the end of the text
 *   "קחי עצם ^^"  at the end with a space
 *   "^^\nטקסט"    alone on the first line
 *
 * This file has no DOM code so it can be unit-tested in Node.
 */
(function (root) {
  'use strict';

  // Longest distance we accept. Anything bigger is almost certainly not a marker.
  const MAX_DISTANCE = 9999;

  // A marker token: digits glued to carets on either side, or carets alone.
  //   group 1: "18^"   group 2: "^18"   group 3: "^^^"
  const TOKEN = '(?:(\\d{1,4})\\^+|\\^+(\\d{1,4})(?!\\d)|(\\^+))';
  const NBSP = '\\u00a0';

  // At the start of a line. Not followed by a smiley body (^_^, ^-^, ^.^ ...).
  const LEAD_RE = new RegExp('^[ \\t' + NBSP + ']*' + TOKEN + '(?![_\\-.~^=])');
  // At the end of a line, glued to the word before it or not.
  const TAIL_RE = new RegExp(TOKEN + '[ \\t' + NBSP + ']*$');
  // "^o^", "^w^": a letter between two carets.
  const SMILEY_AFTER = /^[oOwWvVuU]\^/;
  // Characters that make a trailing caret part of a smiley: "^_^", "^-^", "-.-^", "=^".
  const SMILEY_BEFORE = /[_\-.~=*]$|\^.?[ \t ]?$/;

  /**
   * distance: how many answers up.
   * carets: the number of carets alone, used when the number turns out to be
   * part of the text ("^5 שקל" on the 3rd answer → 1 up, not 5 up).
   */
  function readToken(m) {
    const full = m[0];
    const carets = (full.match(/\^/g) || []).length;
    const digits = m[1] || m[2];
    // "^^18": several carets already say the distance; the digits are text.
    if (digits && carets === 1) return { distance: parseInt(digits, 10), carets: 1 };
    return { distance: carets, carets };
  }

  function lineBounds(lines) {
    let first = 0;
    while (first < lines.length && !lines[first].trim()) first++;
    let last = lines.length - 1;
    while (last > 0 && !lines[last].trim()) last--;
    return [first, last];
  }

  /**
   * Find the reply marker in an answer's plain text.
   * @returns {null | {distance:number, carets:number, where:'start'|'end'|'middle', raw:string}}
   */
  function parseMarker(text) {
    if (!text || text.indexOf('^') === -1) return null;
    const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    const [first, last] = lineBounds(lines);

    for (let i = first; i <= last; i++) {
      const line = lines[i];
      if (line.indexOf('^') === -1) continue;

      const lead = LEAD_RE.exec(line);
      if (lead && !(lead[3] && SMILEY_AFTER.test(line.slice(lead[0].length)))) {
        const t = readToken(lead);
        if (t.distance >= 1 && t.distance <= MAX_DISTANCE) {
          return { ...t, where: i === first ? 'start' : 'middle', raw: lead[0].trim() };
        }
      }

      const tail = TAIL_RE.exec(line);
      if (tail && tail.index > 0) {
        const before = line.slice(0, tail.index);
        const prev = before.slice(-1);
        const isMath = !tail[3] && /[A-Za-z0-9)]/.test(prev); // "x^2", "(a+b)^2"
        if (!isMath && !SMILEY_BEFORE.test(before)) {
          const t = readToken(tail);
          if (t.distance >= 1 && t.distance <= MAX_DISTANCE) {
            return { ...t, where: i === last ? 'end' : 'middle', raw: tail[0].trim() };
          }
        }
      }
    }
    return null;
  }

  /**
   * The marker to write so that users without the extension understand it.
   * Short distances use carets (easy to count), longer ones a number.
   */
  function formatMarker(distance) {
    if (distance < 1) return '';
    return distance <= 3 ? '^'.repeat(distance) : '^' + distance;
  }

  /** Does the text already start with a reply marker? */
  function hasLeadingMarker(text) {
    const m = parseMarker(text);
    return !!(m && m.where === 'start');
  }

  /**
   * Remove the marker from an answer's HTML (as rendered by the site: text
   * with <br> between lines). Only touches a marker at the very start or end.
   */
  function stripMarkerFromHtml(html, where, caretsOnly) {
    const ws = '(?:\\s|&nbsp;|' + NBSP + ')*';
    // The number next to the carets was text ("^20 שקל" → "20 שקל"): keep it.
    if (caretsOnly) {
      if (where === 'start') return html.replace(new RegExp('^' + ws + '\\^+'), '');
      if (where === 'end') return html.replace(new RegExp('\\^+' + ws + '$'), '');
      return html;
    }
    if (where === 'start') {
      const re = new RegExp(
        '^' + ws + TOKEN + '(?![_\\-.~^=])[ \\t' + NBSP + ':,\\-–—]*(?:&nbsp;)*(?:<br\\s*\\/?>)?'
      );
      return html.replace(re, '');
    }
    if (where === 'end') {
      const re = new RegExp('(?:\\s|&nbsp;|<br\\s*\\/?>)*' + TOKEN + '(?:\\s|&nbsp;)*$');
      return html.replace(re, '');
    }
    return html;
  }

  /**
   * Which answer does answer number i (0 = oldest) reply to? -1 for none.
   * "^5 שקל" on the 3rd answer: 5 up doesn't exist, so the 5 is text and it
   * means 1 up.
   */
  function parentIndex(i, marker) {
    if (!marker) return -1;
    let t = i - marker.distance;
    if (t < 0 && marker.carets !== marker.distance) t = i - marker.carets;
    return t >= 0 && t < i ? t : -1;
  }

  root.StipsMarkers = { parseMarker, formatMarker, hasLeadingMarker, stripMarkerFromHtml, parentIndex };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.StipsMarkers;
})(typeof globalThis !== 'undefined' ? globalThis : this);
