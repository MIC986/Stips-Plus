#!/usr/bin/env node
// Draws docs/images/profile.svg (the README picture of profile looks) from the
// real backgrounds in src/profile-backgrounds.js.   node tools/profile-art.js
'use strict';
const fs = require('fs');
const path = require('path');
const B = require('../src/profile-backgrounds.js');
const F = require('../src/profile-frames.js');

// the Stips+ badge outline, the same shape the extension draws
const SEAL = (() => {
  const n = 9;
  const pt = (a, r) => [12 + r * Math.sin(a), 12 - r * Math.cos(a)].map((v) => Math.round(v * 100) / 100).join(' ');
  let d = 'M' + pt(0, 9.7);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * 2 * Math.PI;
    const step = (2 * Math.PI) / n;
    d += 'Q' + pt(a0 + step / 2, 13.1) + ' ' + pt(a0 + step, 9.7);
  }
  return d + 'Z';
})();

/** A scene background as an inner <svg> at x,y,w,h (ids made unique). */
function scene(id, x, y, w, h, clip) {
  const css = B.byId(id).css;
  const m = /url\("data:image\/svg\+xml,([^"]+)"\)/.exec(css);
  let svg = decodeURIComponent(m[1]);
  const body = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const p = 's' + id + '_';
  const fixed = body.replace(/id='([^']+)'/g, `id='${p}$1'`).replace(/url\(#([^)]+)\)/g, `url(#${p}$1)`).replace(/href='#([^']+)'/g, `href='#${p}$1'`);
  const inner = `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 600 220" preserveAspectRatio="xMidYMid slice">${fixed}</svg>`;
  return clip ? `<g clip-path="url(#${clip})">${inner}</g>` : inner;
}

/** A picture frame as an inner <svg> around a picture of radius r at cx,cy. */
function frame(id, cx, cy, r) {
  const m = /url\("data:image\/svg\+xml,([^"]+)"\)/.exec(F.frameById(id).css);
  const body = decodeURIComponent(m[1]).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const p = 'f' + id + '_';
  const fixed = body.replace(/id='([^']+)'/g, `id='${p}$1'`).replace(/url\(#([^)]+)\)/g, `url(#${p}$1)`).replace(/href='#([^']+)'/g, `href='#${p}$1'`);
  const s = (r * 200) / 70;
  return `<svg x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" viewBox="0 0 200 200" overflow="visible">${fixed}</svg>`;
}

const PALETTE = 'M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z';
const CHECK = 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z';
const MSG = 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z';

const steps = [
  ['רקע, מסגרת וצבע לשם', `עשרות רקעים, ${F.list.length} מסגרות ומעברי צבע`],
  ['תג סטיפס+ ליד השם', 'רואים מי עוד משתמש בתוסף'],
  ['כל משתמשי סטיפס+ רואים אותו', 'בלי קשר לערכת הנושא שלהם'],
  ['בלי סטיפס+? פרופיל רגיל', 'מי שאין לו את התוסף לא רואה שינוי'],
];

// the card
const CX = 500, CY = 52, CW = 640, CH = 300, HH = 190;
const tiles = [40, 44, 49, 46];
const TW = 128, TH = 54, TG = 14;
const tilesW = tiles.length * TW + (tiles.length) * TG + TH;
let tx = CX + (CW - tilesW) / 2;
let tilesSvg = '';
tiles.forEach((id, i) => {
  tilesSvg += `<clipPath id="t${i}"><rect x="${tx}" y="430" width="${TW}" height="${TH}" rx="8"/></clipPath>` + scene(id, tx, 430, TW, TH, 't' + i);
  if (i === 1) {
    tilesSvg +=
      `<rect x="${tx - 4}" y="426" width="${TW + 8}" height="${TH + 8}" rx="11" fill="none" stroke="#09c286" stroke-width="3"/>` +
      `<circle cx="${tx + TW - 13}" cy="443" r="11" fill="#09c286"/>` +
      `<path transform="translate(${tx + TW - 21} 435) scale(.68)" fill="#fff" d="${CHECK}"/>`;
  }
  tx += TW + TG;
});
tilesSvg += `<rect x="${tx}" y="430" width="${TH}" height="${TH}" rx="27" fill="#f06292"/>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="580" viewBox="0 0 1200 580" font-family="Arial, 'Segoe UI', Helvetica, sans-serif">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3fcf8"/><stop offset="1" stop-color="#e2f7ee"/></linearGradient>
    <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.4" fill="#09c286" fill-opacity="0.13"/></pattern>
    <filter id="lift" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="14" stdDeviation="18" flood-color="#0a5c40" flood-opacity="0.16"/></filter>
    <clipPath id="frame"><rect width="1200" height="580" rx="28"/></clipPath>
    <clipPath id="head"><path d="M${CX} ${CY + 16}a16 16 0 0 1 16 -16h${CW - 32}a16 16 0 0 1 16 16v${HH - 16}h-${CW}z"/></clipPath>
    <clipPath id="av"><circle cx="${CX + CW / 2}" cy="${CY + HH}" r="50"/></clipPath>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a12"/><stop offset=".5" stop-color="#e8bd55"/><stop offset="1" stop-color="#8a5a12"/></linearGradient>
    <linearGradient id="badge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2fe0a3"/><stop offset="1" stop-color="#07a874"/></linearGradient>
  </defs>
  <g clip-path="url(#frame)">
    <rect width="1200" height="580" fill="url(#bg)"/>
    <rect width="1200" height="580" fill="url(#dots)"/>
    <circle cx="80" cy="560" r="190" fill="#09c286" fill-opacity="0.06"/>
  </g>

  <!-- explanation column -->
  <g>
    <rect x="352" y="62" width="58" height="58" rx="16" fill="#09c286"/>
    <path transform="translate(366 76) scale(1.25)" fill="#ffffff" d="${PALETTE}"/>
    <text x="410" y="158" direction="rtl" text-anchor="start" font-size="34" font-weight="700" fill="#2b2b2b">עיצוב הפרופיל</text>
    <text x="410" y="190" direction="rtl" text-anchor="start" font-size="18" fill="#6f6f6f">רקע, מסגרת וצבע לשם בפרופיל שלכם</text>
    <g font-size="19" font-weight="700" fill="#2b2b2b">
${steps.map(([a, b], i) => {
  const y = 250 + i * 80;
  return `      <circle cx="396" cy="${y}" r="14" fill="#05996a"/>
      <text x="396" y="${y + 6}" text-anchor="middle" font-size="15" fill="#ffffff">${i + 1}</text>
      <text x="372" y="${y + 6}" direction="rtl" text-anchor="start">${a}</text>
      <text x="372" y="${y + 32}" direction="rtl" text-anchor="start" font-size="15.5" font-weight="400" fill="#6f6f6f">${b}</text>`;
}).join('\n')}
    </g>
  </g>

  <!-- a profile card with the northern lights -->
  <g filter="url(#lift)"><rect x="${CX}" y="${CY}" width="${CW}" height="${CH}" rx="16" fill="#ffffff"/></g>
  ${scene(44, CX, CY, CW, HH, 'head')}
  <path transform="translate(${CX + 22} ${CY + 20}) scale(1.15)" fill="#ffffff" fill-opacity=".85" d="${MSG}"/>
  <circle cx="${CX + CW - 34}" cy="${CY + 34}" r="22" fill="#ffffff" fill-opacity=".16"/>
  <path transform="translate(${CX + CW - 48} ${CY + 20}) scale(1.15)" fill="#ffffff" d="${PALETTE}"/>
  <g clip-path="url(#av)">
    <rect x="${CX + CW / 2 - 50}" y="${CY + HH - 50}" width="100" height="100" fill="#ffd166"/>
    <circle cx="${CX + CW / 2}" cy="${CY + HH - 12}" r="20" fill="#5c4a2e"/>
    <ellipse cx="${CX + CW / 2}" cy="${CY + HH + 44}" rx="38" ry="30" fill="#5c4a2e"/>
  </g>
  ${frame(1, CX + CW / 2, CY + HH, 50)}
  <text x="${CX + CW / 2}" y="${CY + HH + 88}" text-anchor="middle" font-size="25" font-weight="700" fill="url(#gold)">נועה</text>
  <g transform="translate(${CX + CW / 2 - 59} ${CY + HH + 67})">
    <path d="${SEAL}" fill="url(#badge)" stroke="#06925f" stroke-width="1.1"/>
    <path d="M12 7v10M7 12h10" stroke="#fff" stroke-width="3.1" stroke-linecap="round"/>
  </g>

  <!-- the picker -->
  <text x="${CX + CW}" y="408" direction="rtl" text-anchor="start" font-size="16" font-weight="700" fill="#4a4a4a">בוחרים, רואים מיד, ושומרים</text>
  ${tilesSvg}
</svg>
`;
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'images', 'profile.svg'), svg);
console.log('docs/images/profile.svg', svg.length, 'bytes');
