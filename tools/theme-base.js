#!/usr/bin/env node
/*
 * Makes src/theme-base.js: Stips's global stylesheet (Angular Material and the
 * site's own global rules), recolored for the themes by src/theme-map.js.
 * The components' own styles are recolored in the page (themes.js).
 *
 *   node tools/theme-base.js path/to/styles.css
 *
 * Get styles.css from the <link rel="stylesheet"> in stips.co.il's page
 * (https://cdn.stips.co.il/webserver-dist/styles.<hash>.css).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { themeCss } = require('../src/theme-map.js');

const src = process.argv[2];
if (!src) {
  console.error('usage: node tools/theme-base.js styles.css');
  process.exit(1);
}
const css = themeCss(fs.readFileSync(src, 'utf8'), '__ON__');
const name = path.basename(src);
const out = `/* Stips++ — Stips's global stylesheet (${name}), recolored for the themes.
   Made by tools/theme-base.js: don't edit. __ON__ is the "a theme is on" selector. */
globalThis.StipsThemeBase = ${JSON.stringify(css)};
`;
fs.writeFileSync(path.join(__dirname, '..', 'src', 'theme-base.js'), out);
console.log('src/theme-base.js:', css.split('\n').length, 'lines from', name);
