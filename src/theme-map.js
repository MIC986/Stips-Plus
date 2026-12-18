/*
 * Stips++ — themes: Stips's own CSS, recolored.
 *
 * A theme can't be a list of hand-picked selectors: Stips has hundreds of
 * parts, and whatever the list misses stays white with light text on it. So
 * instead every rule of Stips's own stylesheets is read, and each color in it
 * is replaced by the theme's color for that role:
 *
 *   background #fff            -> var(--st-surface)      (cards, menus, dialogs)
 *   background #ededed         -> var(--st-bg)           (the page)
 *   color rgba(0,0,0,.87)      -> var(--st-text)
 *   color #8a8a8a              -> var(--st-text-dim)
 *   border rgba(0,0,0,.08)     -> var(--st-border)
 *   background #09c286 (bar)   -> var(--st-header-bg)
 *   color #09c286              -> var(--st-accent)
 *   ...
 *
 * themeCss(css, prefix) returns only the declarations that change, under
 * `prefix selector`, so they win over the originals while a theme is on and do
 * nothing otherwise. Used at build time for Stips's global stylesheet
 * (tools/theme-base.js) and in the page for each component's own <style>.
 *
 * No DOM: shared with the node tests.
 */
(function () {
  'use strict';

  // ------------------------------------------------------------ colors ---

  const NAMED = {
    white: [255, 255, 255, 1], black: [0, 0, 0, 1], transparent: [0, 0, 0, 0],
    whitesmoke: [245, 245, 245, 1], gainsboro: [220, 220, 220, 1], lightgray: [211, 211, 211, 1], lightgrey: [211, 211, 211, 1],
    silver: [192, 192, 192, 1], darkgray: [169, 169, 169, 1], darkgrey: [169, 169, 169, 1], gray: [128, 128, 128, 1], grey: [128, 128, 128, 1],
    dimgray: [105, 105, 105, 1], dimgrey: [105, 105, 105, 1],
  };
  const COLOR_RX = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|(?<![\w-])(?:white|black|transparent|whitesmoke|gainsboro|light-?gr[ae]y|silver|darkgr[ae]y|dimgr[ae]y|gr[ae]y)(?![\w-])/gi;

  function parseColor(s) {
    s = s.trim().toLowerCase();
    if (NAMED[s.replace('-', '')]) return NAMED[s.replace('-', '')].slice();
    if (s[0] === '#') {
      let h = s.slice(1);
      if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
      if (h.length !== 6 && h.length !== 8) return null;
      const n = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
      n.push(h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1);
      return n.some((v) => isNaN(v)) ? null : n;
    }
    const m = /^rgba?\(([^)]*)\)$/.exec(s);
    if (!m) return null;
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    if (p.length < 3) return null;
    const n = p.slice(0, 3).map((v) => (v.endsWith('%') ? (parseFloat(v) * 255) / 100 : parseFloat(v)));
    n.push(p[3] == null ? 1 : p[3].endsWith('%') ? parseFloat(p[3]) / 100 : parseFloat(p[3]));
    return n.some((v) => isNaN(v)) ? null : n;
  }

  /** hue 0..360, saturation and lightness 0..1 (HSL) */
  function hsl([r, g, b]) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
    return [h, s, l];
  }

  const isGreen = (h, s, l) => h >= 140 && h <= 178 && s > 0.45 && l > 0.25 && l < 0.6;
  const isBlue = (h, s, l) => h >= 195 && h <= 235 && s > 0.45 && l > 0.3 && l < 0.65;
  // Stips's second color (#596bd0, Material's indigo): your own chat bubbles,
  // the round + button, the profile header, raised "accent" buttons
  const isIndigo = (h, s, l) => h >= 222 && h <= 242 && s > 0.3 && l > 0.35 && l < 0.7;

  /**
   * The theme token for one color, or null to keep it.
   *   role: 'bg' (backgrounds), 'fg' (text, icons), 'line' (borders, outlines)
   *   head: the rule is part of the top bar or the side menu
   *   self: the rule paints the bar itself (not something inside it)
   */
  function tokenFor(c, role, head, self, whiteText) {
    const [r, g, b, a] = c;
    if (a === 0) return null;
    const [h, s, l] = hsl(c);
    const neutral = s < 0.12 || Math.max(r, g, b) - Math.min(r, g, b) < 20;
    const dark = Math.max(r, g, b) < 40;
    const light = Math.min(r, g, b) > 225;

    if (neutral && a < 1) {
      // see-through black or white: shades, hovers, lines
      if (dark) {
        if (role === 'fg') return a >= 0.75 ? 'var(--st-text)' : a >= 0.5 ? 'var(--st-text-dim)' : 'var(--st-text-faint)';
        if (role === 'line') return a >= 0.3 ? 'var(--st-border-strong)' : 'var(--st-border)';
        // a dark see-through layer over the page, or a shade behind white text
        // (on a picture): keep
        if (head || whiteText || a >= 0.3) return null;
        return `rgba(var(--st-ink-rgb), ${+a.toFixed(3)})`;
      }
      if (light) {
        if (head) return role === 'bg' ? null : `rgba(var(--st-header-ink-rgb), ${+a.toFixed(3)})`;
        if (role === 'bg' && a >= 0.85) return 'var(--st-surface)';
        // a pale see-through highlight (an unread notification): the theme's own tint
        if (role === 'bg' && a >= 0.3) return 'var(--st-accent-tint)';
        return null;
      }
      // a see-through grey (text at 70%, say): as it looks on white
      const w = [0, 1, 2].map((i) => c[i] * a + 255 * (1 - a));
      return tokenFor([w[0], w[1], w[2], 1], role, head, self, whiteText);
    }

    if (neutral) {
      if (role === 'bg') {
        // a light bar (Material's plain toolbar, the search bar) is a surface;
        // a light thing inside the colored bar (a white button) takes the bar's text color
        if (head) return light ? (self ? 'var(--st-surface)' : 'var(--st-header-text)') : null;
        if (l >= 0.985) return 'var(--st-surface)';
        if (l >= 0.974) return 'var(--st-surface-2)'; // #f9f9f9; Stips's page grey (#f6f6f6) is the page
        if (l >= 0.86) return 'var(--st-bg)';
        if (l >= 0.55) return 'var(--st-surface-3)';
        return null; // dark boxes (tooltips, snack bars) stay dark
      }
      if (role === 'fg') {
        if (head) return light ? 'var(--st-header-text)' : null;
        if (l < 0.35) return 'var(--st-text)';
        if (l < 0.6) return 'var(--st-text-dim)';
        if (l < 0.86) return 'var(--st-text-faint)';
        // a very light grey on the page (quiet counts, arrows): seen, but quiet.
        // White itself (and the rule's own white text) is on something colored: keep
        if (l < 0.92 && !whiteText) return 'var(--st-text-ghost)';
        return null;
      }
      if (l >= 0.86) return 'var(--st-border)';
      if (l >= 0.6) return 'var(--st-border-strong)';
      return null;
    }

    // colors
    if (isGreen(h, s, l)) {
      if (role === 'bg') return head ? 'var(--st-header-bg)' : 'var(--st-accent)';
      if (role === 'fg') return head ? 'var(--st-header-bg)' : 'var(--st-accent)';
      return 'var(--st-accent)';
    }
    if (isIndigo(h, s, l) && role !== 'fg') return 'var(--st-secondary)';
    if (head && role === 'bg' && s > 0.4) return 'var(--st-header-bg-2)';
    if (role === 'bg' && l > 0.9) return 'var(--st-accent-tint)'; // a very light tint (highlights)
    if (role === 'fg' && isBlue(h, s, l)) return 'var(--st-link)';
    return null;
  }

  // ---------------------------------------------------------- the CSS ---

  const ROLE = (prop) => {
    if (/^(?:color|fill|stroke|caret-color|-webkit-text-fill-color|text-decoration-color)$/.test(prop)) return 'fg';
    if (/^background(?:-color|-image)?$/.test(prop)) return 'bg';
    if (/^(?:border(?:-(?:top|right|bottom|left|inline-start|inline-end|block-start|block-end))?(?:-color)?|outline(?:-color)?|column-rule(?:-color)?)$/.test(prop)) return 'line';
    return null;
  };
  const HEAD_RX = /toolbar|topbar|top-bar|navigation-menu|nav-?bar|header-bar|app-bar|tabbed/;

  /** Splits on `sep` outside of (), [] and quotes. */
  function splitTop(s, sep) {
    const out = [];
    let depth = 0;
    let q = '';
    let start = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (q) {
        if (ch === '\\') i++;
        else if (ch === q) q = '';
      } else if (ch === '"' || ch === "'") q = ch;
      else if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      else if (ch === sep && depth === 0) {
        out.push(s.slice(start, i));
        start = i + 1;
      }
    }
    out.push(s.slice(start));
    return out;
  }

  /**
   * The rule's color declarations, recolored, and the unchanged ones too:
   * every override is !important, so a more specific rule of Stips's that sets,
   * say, "transparent" must be repeated to keep winning, as it did before.
   * (A rule with no colors to recolor at all is left out only when nothing in
   * the whole stylesheet changed.)
   */
  function mapDecls(body, head, self, onPicture, isPicture) {
    const out = [];
    const strong = []; // Stips marked it !important itself: it must keep beating the others
    // the rule's own text is white, or it lies on a picture: what's behind it is meant to be dark
    const whiteText = onPicture || /(?:^|;)\s*color\s*:\s*(?:#fff(?:fff)?\b|white\b|rgba?\(\s*255\s*,\s*255\s*,\s*255)/i.test(body);
    for (const decl of splitTop(body, ';')) {
      const i = decl.indexOf(':');
      if (i < 0) continue;
      const prop = decl.slice(0, i).trim().toLowerCase();
      const role = ROLE(prop);
      if (!role) continue;
      const raw = decl.slice(i + 1).trim();
      let value = raw.replace(/!\s*important\s*$/i, '').trim();
      if (!value) continue;
      const mapped = value.replace(COLOR_RX, (m) => {
        const c = parseColor(m);
        const t = c && tokenFor(c, role, head, self, whiteText);
        if (!t) return m;
        return t;
      });
      // a picture's own background: the color Stips puts on the element itself
      // (a placeholder for a question's picture) must still win
      out.push(isPicture && role === 'bg' ? `${prop}: ${mapped}` : `${prop}: ${mapped} !important`);
      strong.push(value !== raw);
    }
    // white text on Stips's green (a count badge): on the theme's accent it takes
    // the color made to read on it
    if (out.some((d) => /^background(?:-color)?: var\(--st-accent\)/.test(d))) {
      for (let k = 0; k < out.length; k++) {
        if (/^color: (?:#fff(?:fff)?|white|rgba?\(\s*255\s*,\s*255\s*,\s*255\s*(?:,\s*1\s*)?\)) !important$/i.test(out[k])) out[k] = 'color: var(--st-on-primary) !important';
      }
    }
    out.strong = strong;
    return out;
  }

  /** CSS text -> the overrides for a theme, each selector under `prefix`. */
  function themeCss(css, prefix) {
    // Kept even when no color changed: its plain values ("transparent", "none")
    // must still beat the theme's !important rules for the same parts.
    return walk(css, prefix);
  }
  // Each person's letter picture keeps Stips's color for them.
  const KEEP_RX = /\.bg-[a-z]+\b|\.text-icon\b/;
  const PICTURE_RX = /image|photo|picture|video|overlay|gallery|media/;
  const lastPart = (sel) => sel.trim().split(/[\s>+~]+/).pop() || '';

  function walk(css, prefix) {
    css = String(css).replace(/\/\*[\s\S]*?\*\//g, '');
    let out = '';
    let i = 0;
    while (i < css.length) {
      const open = css.indexOf('{', i);
      if (open < 0) break;
      let depth = 1;
      let close = open + 1;
      for (; depth > 0 && close < css.length; close++) {
        if (css[close] === '{') depth++;
        else if (css[close] === '}') depth--;
      }
      const head = css.slice(i, open).trim();
      const body = css.slice(open + 1, close - 1);
      i = close;
      // a stray ";" before a selector (after an @import or @charset line)
      const sel = head.replace(/^[\s\S]*;/, '').trim();
      if (!sel) continue;
      if (sel[0] === '@') {
        if (/^@(?:media|supports|document)/i.test(sel)) {
          const inner = walk(body, prefix);
          if (inner) out += `${sel} {\n${inner}}\n`;
        }
        continue; // @keyframes, @font-face, @page: nothing to recolor
      }
      const all = splitTop(sel, ',').map((s) => s.trim()).filter(Boolean).filter((s) => !KEEP_RX.test(s));
      if (!all.length) continue;
      const inBar = all.some((s) => HEAD_RX.test(s));
      const self = inBar && all.every((s) => HEAD_RX.test(lastPart(s)));
      const decls = mapDecls(body, inBar, self, all.some((x) => PICTURE_RX.test(x)), all.length > 0 && all.every((x) => PICTURE_RX.test(lastPart(x))));
      if (!decls.length) continue;
      const sels = all
        .map((s) => (/^(?:html|:root)\b/.test(s) ? prefix + s.replace(/^(?:html|:root)/, '') : `${prefix} ${s}`));
      const normal = decls.filter((d, k) => !decls.strong[k]);
      const firm = decls.filter((d, k) => decls.strong[k]);
      if (normal.length) out += `${sels.join(',\n')} { ${normal.join('; ')}; }\n`;
      // one id's weight more, the way Stips's own !important beat its other rules
      if (firm.length) out += `${sels.map((x) => x.replace(prefix, prefix + ':not(#stx-firm)')).join(',\n')} { ${firm.join('; ')}; }\n`;
    }
    return out;
  }

  const api = { themeCss, tokenFor, parseColor, hsl, splitTop };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.StipsThemeMap = api;
})();
