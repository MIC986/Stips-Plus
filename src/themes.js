/* Stips++ — themes (ערכות נושא).
 *
 * Based on "Stips Themes" by uribij (https://gitlab.com/Uribij/stips-theme-selector):
 * the first palettes and the color math come from it. Stips's own stylesheet is
 * recolored from theme tokens (src/theme-map.js, src/theme-base.js, and the page's
 * inline component styles at run time), so every part of the site follows the theme.
 * Stips++ adds a Hebrew picker, the settings screen's cards, and theme colors for
 * the extension's own parts (threads, mentions, media).
 *
 * Runs at document_start, so the theme is on before the page paints. The choice is
 * kept in localStorage (read synchronously, so no flash of the default look) and
 * other open Stips tabs follow through the "storage" event.
 */
(function () {
  'use strict';
  if (window.top !== window) return;
  if (globalThis.StipsThemes) return;

  // The chart in a profile's "פעילות" is drawn by Google with colors of its own:
  // black numbers, and a white box when you point at a day, on any theme.
  const CHART = `
__ON__ .google-visualization-tooltip { background: var(--st-surface) !important; border-color: var(--st-border-strong) !important; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35) !important; }
__ON__ .google-visualization-tooltip, __ON__ .google-visualization-tooltip * { color: var(--st-text) !important; }
__ON__ google-chart svg text { fill: var(--st-text-dim) !important; }
__ON__ google-chart svg rect[fill="#333333"] { fill: var(--st-border-strong) !important; }
__ON__ google-chart svg rect[fill="#3f51b5"] { fill: var(--st-accent) !important; }
`;

  const KEY_THEME = 'stipsPlusTheme';
  const KEY_FAB = 'stipsPlusThemeButton'; // "off" hides the floating button

  /**
   * Tokens every theme sets (see the original script for what each one paints):
   * bg, surface, surface-2, text, text-dim, text-faint, border, accent, accent-2,
   * on-accent, header-bg, header-text, link, shadow.
   */
  const THEMES = [
    { id: 'default', name: 'ברירת מחדל', scheme: 'light' },
    {
      id: 'cream', name: 'קרם', scheme: 'light',
      colors: {
        'bg': '#ede5d3', 'surface': '#fbf7ee', 'surface-2': '#f4eddf',
        'text': '#3a3128', 'text-dim': '#665848', 'text-faint': '#8f8069',
        'border': '#e2d7c0', 'accent': '#1d7f5b', 'accent-2': '#a8632f', 'on-accent': '#ffffff',
        'header-bg': '#2a7356', 'header-text': '#fffaf0', 'link': '#8a5627',
      },
    },
    {
      id: 'frost', name: 'כפור', scheme: 'light',
      colors: {
        'bg': '#e4e9f0', 'surface': '#ffffff', 'surface-2': '#f3f6fa',
        'text': '#243041', 'text-dim': '#536075', 'text-faint': '#7f8ba0',
        'border': '#d8e0ea', 'accent': '#2770b5', 'accent-2': '#3f8f86', 'on-accent': '#ffffff',
        'header-bg': '#3a6896', 'header-text': '#ffffff', 'link': '#2266a8',
      },
    },
    {
      id: 'lavender', name: 'לבנדר', scheme: 'light',
      colors: {
        'bg': '#ebe8f4', 'surface': '#ffffff', 'surface-2': '#f6f4fb',
        'text': '#2e2a3f', 'text-dim': '#5d5775', 'text-faint': '#8a84a1',
        'border': '#e0dcee', 'accent': '#6550b5', 'accent-2': '#b8507e', 'on-accent': '#ffffff',
        'header-bg': '#6a55b8', 'header-text': '#ffffff', 'link': '#5a46ad',
      },
    },
    {
      id: 'midnight', name: 'חצות', scheme: 'dark',
      colors: {
        'bg': '#111214', 'surface': '#1d1e21', 'surface-2': '#18191b',
        'text': '#e7e8ea', 'text-dim': '#aeb2b8', 'text-faint': '#80858d',
        'border': '#2d2f33', 'accent': '#1fd09a', 'accent-2': '#5b8def', 'on-accent': '#0b2a1f',
        'header-bg': '#0d5a43', 'header-text': '#eafff7', 'link': '#7cb8ff',
      },
    },
    {
      id: 'amoled', name: 'שחור מלא', scheme: 'dark',
      colors: {
        'bg': '#000000', 'surface': '#0d0d0d', 'surface-2': '#080808',
        'text': '#ededed', 'text-dim': '#a3a3a3', 'text-faint': '#747474',
        'border': '#222222', 'accent': '#1fd09a', 'accent-2': '#5b8def', 'on-accent': '#04140e',
        'header-bg': '#000000', 'header-text': '#ededed', 'link': '#7cb8ff',
      },
    },
    {
      id: 'slate', name: 'כחול לילה', scheme: 'dark',
      colors: {
        'bg': '#10182a', 'surface': '#1a2436', 'surface-2': '#151e2f',
        'text': '#e3e9f3', 'text-dim': '#a2afc4', 'text-faint': '#75839c',
        'border': '#29354b', 'accent': '#58a8ff', 'accent-2': '#8a7dff', 'on-accent': '#071a33',
        'header-bg': '#1b2d4f', 'header-text': '#e8eefa', 'link': '#8cc4ff',
      },
    },
    {
      id: 'tomorrow', name: 'פחם', scheme: 'dark',
      colors: {
        'bg': '#191a1c', 'surface': '#242629', 'surface-2': '#1f2023',
        'text': '#e2e2df', 'text-dim': '#aaaaa5', 'text-faint': '#7f807c',
        'border': '#35373b', 'accent': '#e6b85c', 'accent-2': '#d9825b', 'on-accent': '#2a1f08',
        'header-bg': '#2b2d31', 'header-text': '#f0efe9', 'link': '#e8c07a',
      },
    },
    {
      id: 'forest', name: 'יער', scheme: 'dark',
      colors: {
        'bg': '#0d1611', 'surface': '#15231b', 'surface-2': '#111d16',
        'text': '#dcebe1', 'text-dim': '#9db9a7', 'text-faint': '#71917d',
        'border': '#22372a', 'accent': '#43dc9c', 'accent-2': '#c9b45a', 'on-accent': '#06210f',
        'header-bg': '#163c2a', 'header-text': '#e5f6ec', 'link': '#86e3b8',
      },
    },
    {
      id: 'solarized', name: 'ים עמוק', scheme: 'dark',
      colors: {
        'bg': '#03212a', 'surface': '#0a323e', 'surface-2': '#072a34',
        'text': '#d6e6e9', 'text-dim': '#96b5bb', 'text-faint': '#6b8f96',
        'border': '#124453', 'accent': '#33cbbd', 'accent-2': '#e3a84f', 'on-accent': '#022420',
        'header-bg': '#0b3c4b', 'header-text': '#e4f4f6', 'link': '#7cc9ff',
      },
    },
    {
      id: 'dracula', name: 'דרקולה', scheme: 'dark',
      colors: {
        'bg': '#1d1e28', 'surface': '#282a36', 'surface-2': '#22242f',
        'text': '#f8f8f2', 'text-dim': '#bcbfd4', 'text-faint': '#8b8fad',
        'border': '#393c50', 'accent': '#bd93f9', 'accent-2': '#ff79c6', 'on-accent': '#1d1230',
        'header-bg': '#363a4f', 'header-text': '#f8f8f2', 'link': '#8be9fd',
      },
    },
  ];
  const DEFAULT_COLORS = {
    'bg': '#f6f6f6', 'surface': '#ffffff', 'surface-2': '#f9f9f9', 'text': '#3d3d3d',
    'text-dim': '#8a8a8a', 'border': '#e4e4e4', 'accent': '#09c286', 'header-bg': '#09c286',
  };

  // In the app the add-on can start before the page has its <html> element.
  const rootEl = () => document.documentElement;
  function whenRoot(fn) {
    if (document.documentElement) return fn();
    const mo = new MutationObserver(() => {
      if (!document.documentElement) return;
      mo.disconnect();
      fn();
    });
    mo.observe(document, { childList: true });
  }
  const byId = (id) => THEMES.find((t) => t.id === id) || THEMES[0];

  // ------------------------------------------------------------ storage ---

  function read(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      /* private mode etc. */
    }
  }

  // --------------------------------------------- color math (from the original) ---

  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const brandFill = (c) => (luminance(c['header-text']) > 0.5 ? c['header-bg'] : c['accent-2']);
  const onPrimary = (c, scheme) =>
    contrast(c['on-accent'], c.accent) >= 4.5 ? c['on-accent'] : scheme === 'dark' ? c.bg : c.text;
  const mix = (a, b, t) =>
    '#' +
    [1, 3, 5]
      .map((i) => {
        const from = parseInt(a.slice(i, i + 2), 16);
        const to = parseInt(b.slice(i, i + 2), 16);
        return Math.round(from + (to - from) * t).toString(16).padStart(2, '0');
      })
      .join('');
  const errorColor = (c, scheme) => {
    const toward = scheme === 'dark' ? '#ffffff' : '#000000';
    for (let step = 0; step <= 20; step++) {
      const red = mix('#f44336', toward, step / 20);
      if ([c.bg, c.surface, c['surface-2']].every((bg) => contrast(red, bg) >= 4.5)) return red;
    }
    return toward;
  };
  const alpha = (hex, a) =>
    `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')}, ${a})`;
  const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ');
  /** `fg` moved toward `toward` until it stands out enough on every one of `bgs`. */
  const readable = (fg, bgs, min, toward) => {
    for (let step = 0; step <= 20; step++) {
      const x = mix(fg, toward, step / 20);
      if (bgs.every((bg) => contrast(x, bg) >= min)) return x;
    }
    return toward;
  };
  /** Stips's second color (its indigo) in this theme: white text must read on it. */
  const secondaryOf = (c) => readable(c['accent-2'], ['#ffffff'], 4.5, '#000000');
  /** The theme's own colors, with the two quieter text colors made readable. */
  const fixedColors = (c, scheme) => {
    const bgs = [c.bg, c.surface, c['surface-2']];
    return Object.assign({}, c, {
      'text-dim': readable(c['text-dim'], bgs, 6, c.text),
      'text-faint': readable(c['text-faint'], bgs, 4.6, c.text),
      'accent': readable(c.accent, [c.surface], 3, scheme === 'dark' ? '#ffffff' : '#000000'),
    });
  };
  const derivedTokens = ({ colors: c, scheme }) => ({
    'secondary': secondaryOf(c),
    'surface-3': mix(c.surface, c.text, 0.1),
    // Stips's very light grey for quiet things (pin and comment counts, an arrow not voted):
    // quiet, but still seen on every theme
    'text-ghost': readable(mix(c.surface, c.text, 0.3), [c.bg, c.surface, c['surface-2']], 3, c.text),
    'unread': alpha(c.accent, scheme === 'dark' ? 0.1 : 0.08),
    'hover': alpha(c.text, 0.07),
    'border-strong': alpha(c.text, 0.38),
    'highlight': alpha(c['accent-2'], 0.16),
    'accent-soft': alpha(c.accent, 0.55),
    'accent-tint': alpha(c.accent, scheme === 'dark' ? 0.16 : 0.12),
    'toggle-thumb': mix(c.surface, c.text, 0.8),
    'on-accent-dim': alpha(c['on-accent'], 0.72),
    'header-text-dim': alpha(c['header-text'], 0.9),
    'header-ink': alpha(c['header-text'], 0.45),
    'header-hover': alpha(c['header-text'], 0.1),
    // a lighter part of the bar ("שליחה" in a new question): the bar's text still reads on it
    'header-bg-2': readable(mix(c['header-bg'], scheme === 'dark' ? c.bg : c.accent, 0.45), [c['header-text']], 4.5, luminance(c['header-text']) > 0.5 ? '#000000' : '#ffffff'),
    'brand-fill': brandFill(c),
    'on-primary': onPrimary(c, scheme),
    'error': errorColor(c, scheme),
    'ink-rgb': rgbOf(c.text),
    'header-ink-rgb': rgbOf(c['header-text']),
    'shadow': scheme === 'dark' ? `0 0 0 1px ${c.border}` : '0 1px 2px rgba(0, 0, 0, .12)',
  });

  // ------------------------------------------------- scope (from the original) ---

  const ON = ':root[data-stips-theme]:not([data-stips-theme="default"])';

  const splitSelectors = (list) => {
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < list.length; i++) {
      const ch = list[i];
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth--;
      else if (ch === ',' && depth === 0) {
        parts.push(list.slice(start, i).trim());
        start = i + 1;
      }
    }
    parts.push(list.slice(start).trim());
    return parts;
  };

  function scope(css) {
    css = css.replace(/\/\*[\s\S]*?\*\//g, '');
    let out = '';
    let i = 0;
    for (let open = css.indexOf('{'); open !== -1; open = css.indexOf('{', i)) {
      let depth = 1;
      let close = open + 1;
      for (; depth > 0 && close < css.length; close++) {
        if (css[close] === '{') depth++;
        else if (css[close] === '}') depth--;
      }
      const head = css.slice(i, open).trim();
      const body = css.slice(open + 1, close - 1);
      out += head.startsWith('@')
        ? head.startsWith('@keyframes')
          ? `${head} {${body}}\n`
          : `${head} {\n${scope(body)}}\n`
        : `${splitSelectors(head)
            .map((s) => (s === '&' ? ON : `${ON} ${s}`))
            .join(',\n')} {${body}}\n`;
      i = close;
    }
    return out;
  }

  // ----------------------------------------------- what recoloring misses ---
  //
  // Colors Stips sets in its HTML (style="...") or in pictures, and a few
  // places where the same color means two things.

  const FIXES = `
  /* The theme says "dark" to the browser (for scroll bars), and Chrome then
     paints text boxes it isn't told about grey. Stips leaves them see-through. */
  textarea, input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]) {
    background-color: transparent;
    color: inherit;
  }
  /* the time on an update not read yet sits on the accent's tint */
  .msg .msg-content .msg-content-text .time.time.time,
  .notification.not-viewed .msg .msg-content .desktop-time.desktop-time { color: var(--st-text-dim) !important; }

  /* (":not(#stx-firm)" weighs like an id: these win over the recolored Stips rules) */

  /* An update not read yet: a light tint and a bar of the accent on its side,
     the same on every theme (Stips's blue-grey tint turned muddy on some) */
  :not(#stx-firm) .notifications-list .notification.not-viewed {
    background: var(--st-unread) !important;
    box-shadow: inset -3px 0 0 var(--st-accent) !important;
  }
  :not(#stx-firm) .notifications-list .notification { border-bottom-color: var(--st-border) !important; }
  :not(#stx-firm) .notifications-list .notification .msg { color: var(--st-text-dim) !important; }
  :not(#stx-firm) .notifications-list .notification .msg em,
  :not(#stx-firm) .notifications-list .notification .msg cite { color: var(--st-text) !important; }

  /* Tags on a question's picture: chips that read on any picture */
  :not(#stx-firm) .page-item-card .topics .list .topic {
    background: var(--st-surface) !important;
    color: var(--st-text) !important;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
  }
  /* Tags under a question in a list */
  :not(#stx-firm) .topics .topic:not(.page-item-card .topic) {
    background: var(--st-surface-3) !important;
    color: var(--st-text-dim) !important;
  }
  /* Tags in a new question: the suggested ones and the chosen ones */
  :not(#stx-firm) .item-tags-area .item-tags-suggestions .tag {
    background: transparent !important;
    color: var(--st-text) !important;
    box-shadow: inset 0 0 0 1px var(--st-border-strong) !important;
  }
  :not(#stx-firm) .item-tags-area .item-tags-suggestions .tag:hover { background: var(--st-hover) !important; }
  :not(#stx-firm) tag-input tag { background: var(--st-surface-3) !important; color: var(--st-text) !important; }
  :not(#stx-firm) tag-input tag:hover, :not(#stx-firm) tag-input tag:focus { background: var(--st-surface-3) !important; color: var(--st-text) !important; box-shadow: inset 0 0 0 1px var(--st-accent) !important; }
  :not(#stx-firm) tag-input tag delete-icon svg path { fill: currentColor !important; }
  :not(#stx-firm) tag-input .ng2-tag-input { border-bottom-color: var(--st-border-strong) !important; }
  :not(#stx-firm) tag-input .ng2-tag-input.ng2-tag-input--focused { border-bottom-color: var(--st-accent) !important; }
  :not(#stx-firm) rl-tag-input-item { background: var(--st-surface-3) !important; color: var(--st-text) !important; }
  :not(#stx-firm) rl-tag-input-item.ng2-tag-input-item-selected { background: var(--st-accent) !important; color: var(--st-on-primary) !important; }
  :not(#stx-firm) rl-tag-input-item .ng2-tag-input-remove { background: var(--st-text-faint) !important; color: var(--st-surface) !important; }
  :not(#stx-firm) rl-tag-input { box-shadow: 0 1px var(--st-border-strong) !important; }
  :not(#stx-firm) rl-tag-input.ng2-tag-input-focus { box-shadow: 0 2px var(--st-accent) !important; }

  /* The search in the photo picker of a new question, and the one in the list's
     bar: Stips paints them white while you type, whatever is behind the words */
  :not(#stx-firm) .second-navbar .search-area.active,
  :not(#stx-firm) .sections-navbar .search-plugin .search-area.active { background: var(--st-surface) !important; }
  :not(#stx-firm) .second-navbar .search-area.active .search-photo-input,
  :not(#stx-firm) .sections-navbar .search-plugin .search-area.active input { color: var(--st-text) !important; caret-color: var(--st-accent) !important; }
  :not(#stx-firm) .second-navbar .search-area.active .search-photo-input::placeholder,
  :not(#stx-firm) .sections-navbar .search-plugin .search-area.active input::placeholder { color: var(--st-text-dim) !important; opacity: 1; }
  :not(#stx-firm) .second-navbar .search-area.active .search-button,
  :not(#stx-firm) .sections-navbar .search-plugin .search-area.active :is(.clear-search, mat-icon) { color: var(--st-text) !important; }

  /* Pin and comment counts, and an answer's score: numbers that read on every theme */
  :not(#stx-firm) .info-icons:not(.theme-two-column-squares .info-icons) { color: var(--st-text-faint) !important; }
  :not(#stx-firm) app-item-votes .score { color: var(--st-text-dim) !important; }
  `;

  // ------------------------------------------- the extension's own parts ---

  const OWN_CSS = scope(`
  app-item-list.stx-threaded {
    --stx-accent: var(--st-accent);
    --stx-accent-dark: var(--st-accent);
    --stx-muted: var(--st-text-dim);
    --stx-icon: var(--st-text-faint);
    --stx-line: var(--st-border);
  }
  .stx-replyto, .stx-cb-text .stx-snip, .stx-mm-src, .stx-mm-empty, .stx-mb-help, .stx-ntf-quote,
  .stx-cb-close { color: var(--st-text-dim) !important; }
  .stx-replyto svg, .stx-replyto .stx-snip::before, .stx-cb-text .stx-snip::before,
  .stx-link.stx-hide { color: var(--st-text-faint) !important; }
  .stx-toggle .stx-dash, .item-card .bottom > .stx-reply-btn::before { border-color: var(--st-border) !important; }
  .stx-toggle.stx-has-new .stx-dash { border-color: var(--st-accent) !important; }
  .stx-new-count, .stx-new-dot { background: var(--st-accent) !important; color: var(--st-on-primary) !important; }
  .stx-new-pill { background: var(--st-accent-tint) !important; color: var(--st-accent) !important; }
  .stx-new-summary, .stx-compose-banner, .stx-mention-bar.stx-on {
    background: var(--st-accent-tint) !important;
    color: var(--st-text) !important;
    border-right-color: var(--st-accent) !important;
  }
  .stx-new-summary { box-shadow: inset -3px 0 0 var(--st-accent) !important; }
  .stx-mention-bar, .stx-mention-bar.stx-anon {
    background: var(--st-surface-2) !important;
    color: var(--st-text) !important;
    border-right-color: var(--st-border) !important;
  }
  .stx-ns-open, .stx-cb-text b, .stx-marker, a.stx-mention, .stx-mm-item.stx-active .stx-mm-name,
  .stx-replyto b, app-item.stx-target .item-card .bottom > .stx-reply-btn { color: var(--st-accent) !important; }
  .stx-marker { background: var(--st-surface) !important; }
  .stx-mention-menu { background: var(--st-surface) !important; }
  .stx-mm-name { color: var(--st-text) !important; }
  .stx-mm-item.stx-active, .stx-cb-close:hover { background: var(--st-hover) !important; }
  .stx-switch > span { background: var(--st-toggle-thumb) !important; }
  .stx-switch[aria-checked="true"]::before { background: var(--st-accent-soft) !important; }
  .stx-switch[aria-checked="true"] > span { background: var(--st-accent) !important; }
  app-item.stx-new .item-card { box-shadow: inset -3px 0 0 var(--st-accent), var(--st-shadow) !important; }
  app-item.stx-target .item-card, app-item.stx-new.stx-target .item-card { box-shadow: 0 0 0 2px var(--st-accent) !important; }
  app-item.stx-flash .item-card { animation-name: stx-flash-themed !important; }
  `) +
    `@keyframes stx-flash-themed {
  0%, 30% { box-shadow: 0 0 0 2px var(--st-accent); background-color: var(--st-surface-3); }
  100% { box-shadow: var(--st-shadow); }
}
`;

  // ----------------------------------------------------------- apply ---

  function themeBlocks() {
    return THEMES.filter((t) => t.colors)
      .map(
        (t) =>
          `:root[data-stips-theme="${t.id}"] {\n  --st-scheme: ${t.scheme};\n  color-scheme: ${t.scheme};\n` +
          Object.entries(Object.assign({}, fixedColors(t.colors, t.scheme), derivedTokens({ colors: fixedColors(t.colors, t.scheme), scheme: t.scheme })))
            .map(([k, v]) => `  --st-${k}: ${v};`)
            .join('\n') +
          '\n}'
      )
      .join('\n');
  }

  // Stips's own stylesheets, recolored (theme-map.js): the global one comes
  // ready-made (theme-base.js); each component's own <style> is recolored here
  // when Angular adds it, which is when the component is first shown.
  const M = globalThis.StipsThemeMap;
  const seen = new WeakSet();
  let recolorOn = false;

  function recolor(style) {
    if (seen.has(style) || style.hasAttribute('data-stx-theme')) return;
    if (style.id === 'stips-plus-css' || style.id === 'stx-themes') return;
    seen.add(style);
    const css = M ? M.themeCss(style.textContent || '', ON) : '';
    if (!css) return;
    const out = document.createElement('style');
    out.setAttribute('data-stx-theme', 'auto');
    out.textContent = css;
    style.after(out);
  }
  function recolorAll() {
    if (recolorOn) document.querySelectorAll('style').forEach(recolor);
  }
  function startRecolor() {
    if (recolorOn) return;
    recolorOn = true;
    recolorAll();
    // styles come into <head> (Angular) and sometimes into the page (ads, embeds)
    new MutationObserver((muts) => {
      for (const m of muts) {
        for (const n of m.addedNodes) {
          if (n.nodeName === 'STYLE') recolor(n);
          else if (n.nodeType === 1 && n.firstElementChild && n.querySelector('style')) n.querySelectorAll('style').forEach(recolor);
        }
      }
    }).observe(document, { childList: true, subtree: true });
  }

  // Only once a theme is chosen: with Stips's own look nothing here applies,
  // and a large stylesheet costs every page some time even when nothing matches.
  let styleAdded = false;
  function addStyle() {
    if (styleAdded) return;
    styleAdded = true;
    const style = document.createElement('style');
    style.id = 'stx-themes';
    style.setAttribute('data-stx-theme', 'base');
    style.textContent =
      themeBlocks() + '\n' +
      (globalThis.StipsThemeBase || '').split('__ON__').join(ON) + '\n' +
      CHART.split('__ON__').join(ON) + '\n' +
      scope(FIXES) + '\n' +
      OWN_CSS;
    (document.head || rootEl()).appendChild(style);
    // The site appends its own styles to <head> later; keep ours last so it wins ties.
    const keepLast = () => {
      if (document.head && style.parentNode !== document.head) document.head.appendChild(style);
      else if (document.head && document.head.lastElementChild !== style) document.head.appendChild(style);
    };
    document.addEventListener('DOMContentLoaded', keepLast, { once: true });
    window.addEventListener('load', keepLast, { once: true });
  }

  let current = byId(read(KEY_THEME, 'default')).id;
  let originalThemeColor = null;
  const listeners = new Set();

  // a profile's own theme while it is open (profile.js): shown, never saved as yours
  let previewing = null;

  function applyTheme(id) {
    current = byId(id).id;
    paintTheme(byId(previewing || current));
  }

  function paintTheme(theme) {
    const root = rootEl();
    if (!root) return;
    if (theme.colors) {
      addStyle();
      root.setAttribute('data-stips-theme', theme.id);
      startRecolor();
    } else root.removeAttribute('data-stips-theme');
    syncThemeColorMeta(theme);
    listeners.forEach((fn) => fn());
  }

  /**
   * Show the site in a theme for now (a profile's or a question's); null: back
   * to yours. `who` asks: 'question' goes before 'profile', and each one takes
   * back only its own.
   */
  const asking = { question: null, profile: null };
  function preview(id, who) {
    asking[who === 'question' ? 'question' : 'profile'] = id && THEMES.some((t) => t.id === id) ? id : null;
    const next = asking.question || asking.profile;
    if (next === previewing) return;
    previewing = next;
    paintTheme(byId(previewing || current));
  }

  function setTheme(id) {
    applyTheme(id);
    write(KEY_THEME, current);
  }

  function syncThemeColorMeta(theme) {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    if (originalThemeColor === null) originalThemeColor = meta.getAttribute('content') || '';
    meta.setAttribute('content', theme.colors ? theme.colors['header-bg'] : originalThemeColor);
  }

  // Phones: the corner button starts off (the screen is small, and the theme
  // row in Stips's settings does the same job). Computers: on. Either way,
  // the switch in Stips's settings keeps whatever you choose.
  const isPhone = () => {
    try {
      return /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent) ||
        window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    } catch {
      return false;
    }
  };
  const fabShown = () => read(KEY_FAB, isPhone() ? 'off' : 'on') !== 'off';
  function setFabShown(on) {
    write(KEY_FAB, on ? 'on' : 'off');
    listeners.forEach((fn) => fn());
  }

  const swatchOf = (t) => {
    const c = t.colors || DEFAULT_COLORS;
    return [c.bg, c.surface, c['header-bg'] === c.surface ? c.accent : c['header-bg']];
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

  // -------------------------------------------- floating picker button ---

  const PICKER_CSS = `
:host {
  all: initial;
  position: fixed;
  right: 12px;
  bottom: 76px;
  z-index: 900;
  font: 14px/1.3 Arial, "Segoe UI", sans-serif;
  direction: rtl;
  --p-surface: var(--st-surface, #ffffff);
  --p-text: var(--st-text, #3d3d3d);
  --p-dim: var(--st-text-dim, #8a8a8a);
  --p-border: var(--st-border, rgba(0, 0, 0, .12));
  --p-accent: var(--st-accent, #09c286);
  --p-hover: var(--st-hover, rgba(0, 0, 0, .05));
}
:host([hidden]) { display: none; }
/* computers: a little further from the edge (away from the scroll bar) */
@media (min-width: 900px) and (pointer: fine) { :host { right: 34px; } }
.fab {
  width: 40px; height: 40px;
  display: grid; place-items: center;
  padding: 0; margin: 0;
  border: 1px solid var(--p-border);
  border-radius: 50%;
  background: var(--p-surface);
  color: var(--p-text);
  box-shadow: 0 2px 6px rgba(0, 0, 0, .25);
  cursor: pointer;
  opacity: .6;
  transition: opacity .15s, transform .15s;
  -webkit-tap-highlight-color: transparent;
}
.fab:hover, .fab:focus-visible, .fab[aria-expanded="true"] { opacity: 1; }
.fab:focus-visible, .opt:focus-visible { outline: 2px solid var(--p-accent); outline-offset: 2px; }
.fab svg { width: 22px; height: 22px; fill: currentColor; }
.menu {
  position: absolute;
  right: 0;
  bottom: 50px;
  width: 220px;
  max-height: min(72vh, 520px);
  overflow-y: auto;
  padding: 6px;
  box-sizing: border-box;
  border: 1px solid var(--p-border);
  border-radius: 12px;
  background: var(--p-surface);
  color: var(--p-text);
  box-shadow: 0 8px 28px rgba(0, 0, 0, .3);
}
.menu[hidden] { display: none; }
.title { padding: 8px 10px 4px; font-size: 15px; font-weight: bold; }
.group { padding: 8px 10px 4px; font-size: 12px; font-weight: bold; color: var(--p-dim); }
.opt {
  display: flex; align-items: center; gap: 10px;
  width: 100%;
  margin: 0;
  padding: 8px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: right;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.opt:hover { background: var(--p-hover); }
.opt[aria-selected="true"] { font-weight: bold; }
.sw {
  display: flex;
  flex: none;
  width: 42px; height: 20px;
  overflow: hidden;
  border-radius: 5px;
  box-shadow: inset 0 0 0 1px rgba(127, 127, 127, .45);
}
.sw i { flex: 1; }
.name { flex: 1; }
.check { width: 16px; flex: none; color: var(--p-accent); visibility: hidden; font-weight: bold; }
.opt[aria-selected="true"] .check { visibility: visible; }
.foot { padding: 8px 10px 4px; font-size: 11.5px; line-height: 1.4; color: var(--p-dim); border-top: 1px solid var(--p-border); margin-top: 6px; }
/* touch screens: bigger targets, and no hover to wake the button up */
@media (pointer: coarse) {
  .fab { width: 44px; height: 44px; opacity: .85; }
  .opt { padding: 11px 10px; }
}
`;

  const PALETTE_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 0 0 0 18c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/></svg>';

  function optionsHtml() {
    const row = (t) =>
      `<button class="opt" type="button" role="option" data-id="${t.id}" aria-selected="false">
        <span class="sw">${swatchOf(t).map((c) => `<i style="background:${c}"></i>`).join('')}</span>
        <span class="name">${esc(t.name)}</span>
        <span class="check">✓</span>
      </button>`;
    return (
      THEMES.filter((t) => t.scheme === 'light').map(row).join('') +
      '<div class="group">כהות</div>' +
      THEMES.filter((t) => t.scheme === 'dark').map(row).join('')
    );
  }

  let picker = null;

  function createPicker() {
    const host = document.createElement('stips-plus-theme-picker');
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>${PICKER_CSS}</style>
      <div class="menu" role="listbox" aria-label="ערכת נושא" hidden>
        <div class="title">ערכת נושא</div>
        <div class="group">בהירות</div>
        ${optionsHtml()}
        <div class="foot">אפשר להסתיר את הכפתור הזה בהגדרות של סטיפס.</div>
      </div>
      <button class="fab" type="button" title="ערכת נושא" aria-label="בחירת ערכת נושא" aria-haspopup="listbox" aria-expanded="false">${PALETTE_ICON}</button>`;

    const fab = shadow.querySelector('.fab');
    const menu = shadow.querySelector('.menu');
    const opts = Array.from(shadow.querySelectorAll('.opt'));

    const open = () => {
      menu.hidden = false;
      fab.setAttribute('aria-expanded', 'true');
      (opts.find((o) => o.dataset.id === current) || opts[0]).focus();
    };
    const close = (refocus) => {
      menu.hidden = true;
      fab.setAttribute('aria-expanded', 'false');
      if (refocus) fab.focus();
    };

    fab.addEventListener('click', () => (menu.hidden ? open() : close(false)));
    opts.forEach((o) =>
      o.addEventListener('click', () => {
        setTheme(o.dataset.id);
        close(true);
      })
    );
    menu.addEventListener('keydown', (e) => {
      const i = opts.findIndex((o) => o === shadow.activeElement);
      if (e.key === 'Escape') {
        e.preventDefault();
        close(true);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        opts[(i + 1) % opts.length].focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        opts[(i - 1 + opts.length) % opts.length].focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        opts[0].focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        opts[opts.length - 1].focus();
      } else if (e.key === 'Tab') close(false);
    });
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (!menu.hidden && !e.composedPath().includes(host)) close(false);
      },
      true
    );
    host.addEventListener('keydown', (e) => e.stopPropagation());

    host.update = () => {
      opts.forEach((o) => o.setAttribute('aria-selected', String(o.dataset.id === current)));
      host.hidden = !fabShown();
      if (host.hidden) close(false);
    };
    host.update();
    return host;
  }

  function mountPicker() {
    picker = createPicker();
    document.body.appendChild(picker);
    listeners.add(picker.update);
    new MutationObserver(() => {
      if (!picker.isConnected) document.body.appendChild(picker);
    }).observe(document.body, { childList: true });
  }

  // ------------------------------------------------ the theme previews ---
  //
  // Small previews of each theme, for the settings screen (settings-ui.js).

  const SETTINGS_CSS = `
.stx-set-value {
  margin-right: auto;
  padding-left: 4px;
  font-size: 13px;
  color: var(--st-text-dim, #9a9a9a);
}
.stx-set-theme .mat-button-wrapper { display: flex; align-items: center; width: 100%; }
.stx-set-theme .stx-set-chev { margin: 0 !important; opacity: .55; transition: transform .2s; }
.stx-set-theme[aria-expanded="true"] .stx-set-chev { transform: rotate(180deg); }
li.stx-set-panel { padding: 4px 16px 14px; }
.stx-tg {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: 10px;
}
.stx-tc {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0;
  border: 0;
  background: none;
  font: 13px Arial, sans-serif;
  color: var(--st-text, #3d3d3d);
  text-align: center;
  cursor: pointer;
}
.stx-tc-prev {
  position: relative;
  display: block;
  height: 64px;
  border-radius: 3px;
  overflow: hidden;
  box-shadow: 0 0 0 1px rgba(127, 127, 127, .28);
  transition: box-shadow .15s, transform .15s;
}
.stx-tc:hover .stx-tc-prev { box-shadow: 0 0 0 1px rgba(127, 127, 127, .5), 0 2px 4px rgba(0, 0, 0, .14); }
.stx-tc[aria-checked="true"] .stx-tc-prev { box-shadow: 0 0 0 2px var(--st-accent, #09c286); }
.stx-tc[aria-checked="true"] { font-weight: bold; }
.stx-tc:focus-visible { outline: none; }
.stx-tc:focus-visible .stx-tc-prev { box-shadow: 0 0 0 2px var(--st-accent, #09c286), 0 0 0 4px rgba(127, 127, 127, .35); }
.stx-tc-bar { position: absolute; top: 0; left: 0; right: 0; height: 14px; }
.stx-tc-card { position: absolute; top: 22px; left: 10px; right: 10px; bottom: 8px; border-radius: 2px; box-shadow: 0 1px 1px rgba(0, 0, 0, .15); }
.stx-tc-line { position: absolute; right: 8px; height: 4px; border-radius: 2px; }
.stx-tc-dot { position: absolute; left: 7px; bottom: 7px; width: 9px; height: 9px; border-radius: 50%; }
.stx-tc-check {
  position: absolute; top: 18px; left: 6px;
  width: 18px; height: 18px; border-radius: 50%;
  display: none; align-items: center; justify-content: center;
  background: var(--st-accent, #09c286); color: #fff; font: bold 12px/1 Arial, sans-serif;
}
.stx-tc[aria-checked="true"] .stx-tc-check { display: flex; }
.stx-tg-head { margin: 10px 0 8px; font: bold 12px Arial, sans-serif; color: var(--st-text-dim, #9a9a9a); }
.stx-tg-head:first-child { margin-top: 2px; }
.stx-set-credit { margin-top: 12px; font: 11.5px/1.5 Arial, sans-serif; color: var(--st-text-faint, #aaa); }
.stx-set-credit a { color: inherit !important; text-decoration: underline; }
`;

  function themeCard(t) {
    const c = t.colors || DEFAULT_COLORS;
    const header = c['header-bg'];
    return `<button type="button" class="stx-tc" role="radio" data-id="${t.id}" aria-checked="false">
      <span class="stx-tc-prev" style="background:${c.bg}">
        <span class="stx-tc-bar" style="background:${header}"></span>
        <span class="stx-tc-card" style="background:${c.surface}">
          <span class="stx-tc-line" style="top:9px;width:55%;background:${c.text};opacity:.75"></span>
          <span class="stx-tc-line" style="top:19px;width:35%;background:${c['text-dim']};opacity:.7"></span>
          <span class="stx-tc-dot" style="background:${c.accent}"></span>
        </span>
        <span class="stx-tc-check">✓</span>
      </span>
      <span class="stx-tc-name">${esc(t.name)}</span>
    </button>`;
  }

  function watchSettings() {
    const style = document.createElement('style');
    style.textContent = SETTINGS_CSS;
    document.head.appendChild(style);
  }

  // ------------------------------------------------------------ boot ---

  whenRoot(() => applyTheme(current));

  function onReady() {
    mountPicker();
    watchSettings();
    syncThemeColorMeta(byId(current));
  }
  if (document.body) onReady();
  else document.addEventListener('DOMContentLoaded', onReady, { once: true });

  // other Stips tabs
  window.addEventListener('storage', (e) => {
    if (e.key === KEY_THEME) applyTheme(e.newValue || 'default');
    else if (e.key === KEY_FAB) listeners.forEach((fn) => fn());
  });

  globalThis.StipsThemes = {
    THEMES,
    get current() {
      return current;
    },
    set: setTheme,
    preview,
    get previewing() {
      return previewing;
    },
    card: themeCard,
    fabShown,
    setFabShown,
  };
})();
