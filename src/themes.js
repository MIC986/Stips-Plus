/* Stips+ — themes (ערכות נושא).
 *
 * Based on "Stips Themes" by uribij (https://gitlab.com/Uribij/stips-theme-selector):
 * the themes, the color math and the stylesheet (src/themes-css.js) come from it.
 * Stips+ adds a Hebrew picker, a row in Stips's own settings, and theme colors for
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
        'bg': '#f4ecd8', 'surface': '#fbf6e9', 'surface-2': '#efe5cc',
        'text': '#3b3226', 'text-dim': '#625543', 'text-faint': '#7a6c57',
        'border': '#ddd0b3', 'accent': '#23845f', 'accent-2': '#a0522d', 'on-accent': '#ffffff',
        'header-bg': '#1d7352', 'header-text': '#ffffff', 'link': '#7a4b1e',
        'shadow': '0 1px 2px rgba(80, 60, 20, .18)',
      },
    },
    {
      id: 'frost', name: 'כפור', scheme: 'light',
      colors: {
        'bg': '#e5e9f0', 'surface': '#f4f6f9', 'surface-2': '#e9edf3',
        'text': '#2e3440', 'text-dim': '#4c566a', 'text-faint': '#5f6b80',
        'border': '#d3d9e3', 'accent': '#4c7a6e', 'accent-2': '#4c6a92', 'on-accent': '#ffffff',
        'header-bg': '#435d82', 'header-text': '#ffffff', 'link': '#3e6596',
        'shadow': '0 1px 2px rgba(46, 52, 64, .16)',
      },
    },
    {
      id: 'midnight', name: 'חצות', scheme: 'dark',
      colors: {
        'bg': '#121212', 'surface': '#1e1e1e', 'surface-2': '#262626',
        'text': '#e4e4e4', 'text-dim': '#a8a8a8', 'text-faint': '#8a8a8a',
        'border': '#333333', 'accent': '#09c286', 'accent-2': '#5163c4', 'on-accent': '#ffffff',
        'header-bg': '#0b6e4f', 'header-text': '#ffffff', 'link': '#6cb6ff',
        'shadow': '0 0 0 1px #2a2a2a',
      },
    },
    {
      id: 'amoled', name: 'שחור מלא', scheme: 'dark',
      colors: {
        'bg': '#000000', 'surface': '#0b0b0b', 'surface-2': '#141414',
        'text': '#e6e6e6', 'text-dim': '#9a9a9a', 'text-faint': '#7d7d7d',
        'border': '#242424', 'accent': '#09c286', 'accent-2': '#4a5bbd', 'on-accent': '#ffffff',
        'header-bg': '#000000', 'header-text': '#e6e6e6', 'link': '#6cb6ff',
        'shadow': '0 0 0 1px #1c1c1c',
      },
    },
    {
      id: 'slate', name: 'כחול לילה', scheme: 'dark',
      colors: {
        'bg': '#161b26', 'surface': '#1f2636', 'surface-2': '#283046',
        'text': '#dfe6f3', 'text-dim': '#9aa7c0', 'text-faint': '#8290aa',
        'border': '#323c55', 'accent': '#5aa9ff', 'accent-2': '#4659b8', 'on-accent': '#ffffff',
        'header-bg': '#243255', 'header-text': '#dfe6f3', 'link': '#8cc0ff',
        'shadow': '0 0 0 1px #2a3349',
      },
    },
    {
      id: 'tomorrow', name: 'פחם', scheme: 'dark',
      colors: {
        'bg': '#1d1f21', 'surface': '#282a2e', 'surface-2': '#303337',
        'text': '#c5c8c6', 'text-dim': '#a7a9a8', 'text-faint': '#919492',
        'border': '#373b41', 'accent': '#b5bd68', 'accent-2': '#4f6f8f', 'on-accent': '#ffffff',
        'header-bg': '#282a2e', 'header-text': '#c5c8c6', 'link': '#81a2be',
        'shadow': '0 0 0 1px #33363b',
      },
    },
    {
      id: 'forest', name: 'יער', scheme: 'dark',
      colors: {
        'bg': '#0f1a14', 'surface': '#16251d', 'surface-2': '#1d3026',
        'text': '#d9eadf', 'text-dim': '#8fae9b', 'text-faint': '#79998a',
        'border': '#27422f', 'accent': '#09c286', 'accent-2': '#2b7353', 'on-accent': '#ffffff',
        'header-bg': '#14532d', 'header-text': '#e6f4ea', 'link': '#7fe0b0',
        'shadow': '0 0 0 1px #213a2a',
      },
    },
    {
      id: 'solarized', name: 'ים עמוק', scheme: 'dark',
      colors: {
        'bg': '#002b36', 'surface': '#073642', 'surface-2': '#0b3c48',
        'text': '#adbaba', 'text-dim': '#9aa8a8', 'text-faint': '#8c9c9e',
        'border': '#0f4a58', 'accent': '#2aa198', 'accent-2': '#1f6e8c', 'on-accent': '#ffffff',
        'header-bg': '#073642', 'header-text': '#adbaba', 'link': '#74a5fa',
        'shadow': '0 0 0 1px #0d4553',
      },
    },
    {
      id: 'dracula', name: 'דרקולה', scheme: 'dark',
      colors: {
        'bg': '#21222c', 'surface': '#282a36', 'surface-2': '#303241',
        'text': '#f8f8f2', 'text-dim': '#b8bbd0', 'text-faint': '#9298b8',
        'border': '#3c3f52', 'accent': '#50fa7b', 'accent-2': '#7457c6', 'on-accent': '#ffffff',
        'header-bg': '#191a21', 'header-text': '#f8f8f2', 'link': '#8be9fd',
        'shadow': '0 0 0 1px #343746',
      },
    },
  ];
  const DEFAULT_COLORS = {
    'bg': '#f6f6f6', 'surface': '#ffffff', 'surface-2': '#f9f9f9', 'text': '#3d3d3d',
    'text-dim': '#8a8a8a', 'border': '#e4e4e4', 'accent': '#09c286', 'header-bg': '#09c286',
  };

  const root = document.documentElement;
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
  const derivedTokens = ({ colors: c, scheme }) => ({
    'surface-3': mix(c.surface, c.text, 0.1),
    'hover': alpha(c.text, 0.07),
    'border-strong': alpha(c.text, 0.38),
    'highlight': alpha(c['accent-2'], 0.16),
    'accent-soft': alpha(c.accent, 0.55),
    'accent-tint': alpha(c.accent, 0.14),
    'toggle-thumb': mix(c.surface, c.text, 0.8),
    'on-accent-dim': alpha(c['on-accent'], 0.72),
    'header-text-dim': alpha(c['header-text'], 0.9),
    'header-ink': alpha(c['header-text'], 0.45),
    'header-hover': alpha(c['header-text'], 0.1),
    'brand-fill': brandFill(c),
    'on-primary': onPrimary(c, scheme),
    'error': errorColor(c, scheme),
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
          `:root[data-stips-theme="${t.id}"] {\n  --st-scheme: ${t.scheme};\n` +
          Object.entries(Object.assign({}, t.colors, derivedTokens(t)))
            .map(([k, v]) => `  --st-${k}: ${v};`)
            .join('\n') +
          '\n}'
      )
      .join('\n');
  }

  function addStyle() {
    const style = document.createElement('style');
    style.id = 'stx-themes';
    style.textContent =
      themeBlocks() + '\n' + (globalThis.StipsThemeCss ? globalThis.StipsThemeCss(scope, ON) : '') + '\n' + OWN_CSS;
    (document.head || root).appendChild(style);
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

  function applyTheme(id) {
    const theme = byId(id);
    current = theme.id;
    if (theme.colors) root.setAttribute('data-stips-theme', theme.id);
    else root.removeAttribute('data-stips-theme');
    syncThemeColorMeta(theme);
    listeners.forEach((fn) => fn());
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

  const fabShown = () => read(KEY_FAB, 'on') !== 'off';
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

  // -------------------------------------------- Stips settings screen ---
  //
  // The settings screen is a list of rows (app-actions-list). We add two rows that
  // are copies of the site's own rows, so they look exactly like them: "ערכת נושא",
  // which opens a grid of themes right under it, and a switch for the corner button.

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
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 0 0 1px rgba(127, 127, 127, .3);
  transition: box-shadow .15s, transform .15s;
}
.stx-tc:hover .stx-tc-prev { transform: translateY(-1px); box-shadow: 0 0 0 1px rgba(127, 127, 127, .5), 0 3px 8px rgba(0, 0, 0, .15); }
.stx-tc[aria-checked="true"] .stx-tc-prev { box-shadow: 0 0 0 2px var(--st-accent, #09c286); }
.stx-tc[aria-checked="true"] { font-weight: bold; }
.stx-tc:focus-visible { outline: none; }
.stx-tc:focus-visible .stx-tc-prev { box-shadow: 0 0 0 2px var(--st-accent, #09c286), 0 0 0 4px rgba(127, 127, 127, .35); }
.stx-tc-bar { position: absolute; top: 0; left: 0; right: 0; height: 14px; }
.stx-tc-card { position: absolute; top: 22px; left: 10px; right: 10px; bottom: 8px; border-radius: 5px; }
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

  function cleanClone(li) {
    const copy = li.cloneNode(true);
    copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    copy.querySelectorAll('.mat-ripple-element').forEach((n) => n.remove());
    const a = copy.querySelector('a.single-line');
    if (a) {
      a.removeAttribute('href');
      a.removeAttribute('target');
      a.setAttribute('role', 'button');
    }
    return copy;
  }

  function setLabel(a, icon, text) {
    const mi = a.querySelector('mat-icon');
    if (mi) mi.textContent = icon;
    const holder = (mi && mi.parentNode) || a.querySelector('.mat-button-wrapper') || a;
    Array.from(holder.childNodes).forEach((n) => {
      if (n.nodeType === 3) n.remove();
    });
    holder.insertBefore(document.createTextNode(text + ' '), mi ? mi.nextSibling : null);
  }

  function addSettingsRows(list) {
    const rows = Array.from(list.children).filter((n) => n.tagName === 'LI' && !n.hasAttribute('data-stx-set'));
    const linkRow = rows.find((li) => li.querySelector('a.single-line:not(.toggle-line) mat-icon'));
    const toggleRow = rows.find((li) => li.querySelector('a.single-line.toggle-line mat-slide-toggle'));
    if (!linkRow) return;
    const lastToggle = rows.filter((li) => li.querySelector('.toggle-line')).pop();
    const anchor = lastToggle || rows[rows.length - 1];

    // "ערכת נושא" row
    const themeLi = cleanClone(linkRow);
    themeLi.setAttribute('data-stx-set', 'theme');
    const ta = themeLi.querySelector('a.single-line');
    ta.classList.add('stx-set-theme');
    ta.setAttribute('aria-expanded', 'false');
    setLabel(ta, 'palette', 'ערכת נושא');
    const wrap = ta.querySelector('.mat-button-wrapper') || ta;
    const value = document.createElement('span');
    value.className = 'stx-set-value';
    wrap.appendChild(value);
    const chev = (ta.querySelector('mat-icon') || document.createElement('mat-icon')).cloneNode(false);
    chev.classList.add('stx-set-chev');
    chev.textContent = 'expand_more';
    wrap.appendChild(chev);

    // the grid of themes, opened under the row
    const panel = document.createElement('li');
    for (const attr of Array.from(linkRow.attributes)) if (attr.name.startsWith('_ngcontent')) panel.setAttribute(attr.name, '');
    panel.className = 'stx-set-panel';
    panel.setAttribute('data-stx-set', 'panel');
    panel.hidden = true;
    panel.innerHTML =
      '<div class="stx-tg-head">בהירות</div><div class="stx-tg" role="radiogroup" aria-label="ערכות בהירות">' +
      THEMES.filter((t) => t.scheme === 'light').map(themeCard).join('') +
      '</div><div class="stx-tg-head">כהות</div><div class="stx-tg" role="radiogroup" aria-label="ערכות כהות">' +
      THEMES.filter((t) => t.scheme === 'dark').map(themeCard).join('') +
      '</div><div class="stx-set-credit">ערכות הנושא מבוססות על Stips Themes של <a href="https://gitlab.com/Uribij/stips-theme-selector" target="_blank" rel="noopener">uribij</a>. נוספו לסטיפס על ידי <bdi>Stips+</bdi>.</div>';

    ta.addEventListener('click', (e) => {
      e.preventDefault();
      panel.hidden = !panel.hidden;
      ta.setAttribute('aria-expanded', String(!panel.hidden));
    });
    panel.addEventListener('click', (e) => {
      const card = e.target.closest('.stx-tc');
      if (card) setTheme(card.dataset.id);
    });

    // corner button switch
    let fabLi = null;
    if (toggleRow) {
      fabLi = cleanClone(toggleRow);
      fabLi.setAttribute('data-stx-set', 'fab');
      const fa = fabLi.querySelector('a.single-line');
      const content = fabLi.querySelector('.mat-slide-toggle-content') || fa;
      const mi = content.querySelector('mat-icon');
      if (mi) mi.textContent = 'colorize';
      Array.from(content.childNodes).forEach((n) => {
        if (n.nodeType === 3) n.remove();
      });
      content.appendChild(document.createTextNode('כפתור ערכת נושא בפינת המסך '));
      const input = fabLi.querySelector('input[type="checkbox"]');
      if (input) input.tabIndex = -1;
      fa.setAttribute('role', 'switch');
      fa.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        setFabShown(!fabShown());
      });
      fa.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          setFabShown(!fabShown());
        }
      });
    }

    anchor.after(themeLi);
    themeLi.after(panel);
    if (fabLi) panel.after(fabLi);

    const update = () => {
      if (!themeLi.isConnected) {
        listeners.delete(update);
        return;
      }
      value.textContent = byId(current).name;
      panel.querySelectorAll('.stx-tc').forEach((c) => c.setAttribute('aria-checked', String(c.dataset.id === current)));
      if (fabLi) {
        const on = fabShown();
        const tog = fabLi.querySelector('mat-slide-toggle');
        if (tog) tog.classList.toggle('mat-checked', on);
        const input = fabLi.querySelector('input[type="checkbox"]');
        if (input) input.checked = on;
        fabLi.querySelector('a.single-line').setAttribute('aria-checked', String(on));
      }
    };
    listeners.add(update);
    update();
  }

  function watchSettings() {
    const style = document.createElement('style');
    style.textContent = SETTINGS_CSS;
    document.head.appendChild(style);
    const check = () => {
      document.querySelectorAll('app-settings ul.action-list').forEach((list) => {
        if (!list.querySelector(':scope > [data-stx-set]')) addSettingsRows(list);
      });
    };
    new MutationObserver(check).observe(document.body, { childList: true, subtree: true });
    check();
  }

  // ------------------------------------------------------------ boot ---

  addStyle();
  applyTheme(current);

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
    fabShown,
    setFabShown,
  };
})();
