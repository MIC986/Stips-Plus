/*
 * Stips+ — picture frames (drawn around the profile picture) and name styles.
 *
 * Each frame is one small SVG drawn here, some with gentle animation inside
 * it (which stops for anyone whose system asks for less motion). Nothing is
 * downloaded. As with backgrounds, each frame has a fixed number that is what
 * gets saved, so numbers are never reused.
 *
 * Frame drawing space: 200 x 200, the picture is the circle of radius 70 in
 * the middle, so the frame is drawn 200/140 times the picture's size.
 */
(function (root) {
  'use strict';

  if (root.StipsProfileFrames) return;

  const r1 = (n) => Math.round(n * 10) / 10;
  const rad = (deg) => (deg * Math.PI) / 180;
  /** Point at angle (degrees, 0 = top, clockwise) and distance from the center. */
  const at = (deg, d) => [r1(100 + d * Math.sin(rad(deg))), r1(100 - d * Math.cos(rad(deg)))];

  const STILL = '@media (prefers-reduced-motion: reduce){*{animation:none!important}}';
  const SPIN = (name, s, dir = 1) => `@keyframes ${name}{to{transform:rotate(${dir * 360}deg)}}`;
  const spinning = (cls, s) => `.${cls}{transform-origin:100px 100px;animation:${cls} ${s}s linear infinite}`;

  function svg(body, css = '') {
    const s =
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' width='200' height='200'>` +
      (css ? `<style>${css}${STILL}</style>` : '') +
      body +
      `</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
  }

  const GOLD =
    `<linearGradient id='gold' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#fff4c0'/><stop offset='.22' stop-color='#e8b64a'/>` +
    `<stop offset='.45' stop-color='#fff0a6'/><stop offset='.7' stop-color='#b07f25'/><stop offset='1' stop-color='#f5d36e'/></linearGradient>`;
  const blur = (id, sd) => `<filter id='${id}' x='-50%' y='-50%' width='200%' height='200%'><feGaussianBlur stdDeviation='${sd}'/></filter>`;
  /** Four-point sparkle. */
  const sparkle = (x, y, s, fill, cls = '') =>
    `<path class='${cls}' d='M${x} ${r1(y - s)}Q${r1(x + s * 0.15)} ${r1(y - s * 0.15)} ${r1(x + s)} ${y}Q${r1(x + s * 0.15)} ${r1(y + s * 0.15)} ${x} ${r1(y + s)}` +
    `Q${r1(x - s * 0.15)} ${r1(y + s * 0.15)} ${r1(x - s)} ${y}Q${r1(x - s * 0.15)} ${r1(y - s * 0.15)} ${x} ${r1(y - s)}Z' fill='${fill}'/>`;
  const TWINKLE = `@keyframes tw{0%,100%{opacity:.25;transform:scale(.6)}50%{opacity:1;transform:scale(1)}}.tw{transform-box:fill-box;transform-origin:center;animation:tw 2.4s ease-in-out infinite}`;

  // ------------------------------------------------------------- frames ---

  function royal(o) {
    let beads = '';
    for (let a = 0; a < 360; a += 10) {
      if (a % 90 === 0) continue;
      const [x, y] = at(a, 77);
      beads += `<circle cx='${x}' cy='${y}' r='1.7' fill='${o.bead}'/>`;
    }
    const gem = (a, s) => {
      const [x, y] = at(a, 77);
      return (
        `<g transform='translate(${x} ${y}) rotate(${a})'>` +
        `<circle r='${s + 3}' fill='url(#gold)' stroke='${o.dark}' stroke-width='1'/>` +
        `<path d='M0 ${-s}L${s * 0.8} 0L0 ${s}L${-s * 0.8} 0Z' fill='url(#ruby)'/>` +
        `<path d='M0 ${-s}L${s * 0.8} 0L0 0Z' fill='#fff' opacity='.35'/></g>`
      );
    };
    return svg(
      `<defs>${o.metal}<linearGradient id='ruby' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${o.gem[0]}'/><stop offset='.5' stop-color='${o.gem[1]}'/><stop offset='1' stop-color='${o.gem[2]}'/></linearGradient>${blur('b', 2)}</defs>` +
        `<circle cx='100' cy='100' r='77' fill='none' stroke='${o.deep}' stroke-width='14' opacity='.35'/>` +
        `<circle cx='100' cy='100' r='77' fill='none' stroke='url(#gold)' stroke-width='11'/>` +
        `<circle cx='100' cy='100' r='71' fill='none' stroke='${o.dark}' stroke-width='1.4'/>` +
        `<circle cx='100' cy='100' r='83' fill='none' stroke='${o.dark}' stroke-width='1.2'/>` +
        beads +
        `<circle class='sh' cx='100' cy='100' r='77' fill='none' stroke='${o.shine}' stroke-width='9' stroke-dasharray='34 450' opacity='.7' filter='url(#b)'/>` +
        // a small fleur crest above the top gem
        `<g transform='translate(100 0)' stroke='${o.dark}' stroke-width='.8' stroke-linejoin='round'>` +
        `<path d='M0 1C4.5 6 4.5 10 0 14C-4.5 10 -4.5 6 0 1Z' fill='url(#gold)'/>` +
        `<path d='M-1 14C-6 14 -12 10 -11 5C-10 2 -6 3 -6.5 6C-4 6 -3 10 -1 14Z' fill='url(#gold)'/>` +
        `<path d='M1 14C6 14 12 10 11 5C10 2 6 3 6.5 6C4 6 3 10 1 14Z' fill='url(#gold)'/></g>` +
        gem(0, 9) + gem(90, 6.5) + gem(180, 7.5) + gem(270, 6.5),
      SPIN('sh', 6) + spinning('sh', 6)
    );
  }

  const SILVER =
    `<linearGradient id='gold' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#ffffff'/><stop offset='.22' stop-color='#b9c3cc'/>` +
    `<stop offset='.45' stop-color='#f4f7fa'/><stop offset='.7' stop-color='#7d8893'/><stop offset='1' stop-color='#dfe5ea'/></linearGradient>`;
  const royalGold = () => royal({ metal: GOLD, dark: '#7a5413', deep: '#5a3c0c', bead: '#fff7d6', shine: '#fffbe8', gem: ['#ff8a9a', '#d0103a', '#6d0020'] });
  const royalSilver = () => royal({ metal: SILVER, dark: '#4b5560', deep: '#2b3138', bead: '#ffffff', shine: '#ffffff', gem: ['#9ad0ff', '#1d5fd8', '#0b2a6e'] });

  function laurel() {
    let out = '';
    const LEAF = `<path d='M0 0C5 -5.5 15 -6.5 23 0C15 6.5 5 5.5 0 0Z' fill='url(#leaf)'/><path d='M0 0C5 5.5 15 6.5 23 0Z' fill='#6b4a12' opacity='.28'/>` +
      `<path d='M0 0C5 -5.5 15 -6.5 23 0C15 6.5 5 5.5 0 0Z' fill='none' stroke='#6b4a12' stroke-width='.55'/><path d='M1.5 0H20' stroke='#fff3c4' stroke-width='.55' opacity='.7'/>`;
    const leaf = (x, y, rot, s) => `<g transform='translate(${x} ${y}) rotate(${r1(rot)}) scale(${r1(s * 100) / 100})'><use href='#lf'/></g>`;
    const branch = (side) => {
      const N = 12;
      const stem = [];
      for (let i = 0; i <= N; i++) stem.push(at(180 + side * (6 + i * 12.4), 79));
      out += `<path d='M${stem.map((p) => p.join(' ')).join('L')}' fill='none' stroke='#8a6420' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/>`;
      for (let i = 0; i < N; i++) {
        const a = 180 + side * (10 + i * 12.4);
        const s = 1.08 - i * 0.035;
        const tan = side === 1 ? a : a + 180;
        const [xo, yo] = at(a, 79);
        const [xi, yi] = at(a + side * 5, 79);
        out += leaf(xo, yo, tan - side * 34, s);
        out += leaf(xi, yi, tan + side * 30, s * 0.92);
        if (i % 3 === 1) {
          const [bx, by] = at(a + side * 3, 71.5);
          out += `<circle cx='${bx}' cy='${by}' r='2.3' fill='url(#berry)' stroke='#6b4a12' stroke-width='.5'/>`;
        }
      }
      const aEnd = 180 + side * (10 + N * 12.4);
      const [xe, ye] = at(aEnd, 79);
      out += leaf(xe, ye, side === 1 ? aEnd : aEnd + 180, 0.8);
    };
    branch(1);
    branch(-1);
    return svg(
      `<defs>${GOLD}<linearGradient id='leaf' x1='0' y1='0' x2='1' y2='0'><stop offset='0' stop-color='#b8862a'/><stop offset='.45' stop-color='#f6d77a'/><stop offset='1' stop-color='#d9a441'/></linearGradient>` +
        `<radialGradient id='berry' cx='.35' cy='.35'><stop offset='0' stop-color='#fff6cf'/><stop offset='1' stop-color='#c8921f'/></radialGradient>` +
        `<linearGradient id='rib' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#f0566a'/><stop offset='1' stop-color='#8f1326'/></linearGradient>` +
        `<g id='lf'>${LEAF}</g><filter id='ds' x='-10%' y='-10%' width='120%' height='120%'><feDropShadow dx='.6' dy='1.1' stdDeviation='.7' flood-color='#2a1a00' flood-opacity='.45'/></filter></defs>` +
        `<circle cx='100' cy='100' r='72.5' fill='none' stroke='url(#gold)' stroke-width='2.6'/>` +
        `<g filter='url(#ds)'>${out}</g>` +
        // ribbon bow at the bottom
        `<g transform='translate(100 180)'>` +
        `<path d='M-2 2L-13 19L-7.5 17L-5 23L3 4Z' fill='url(#rib)'/><path d='M2 2L13 19L7.5 17L5 23L-3 4Z' fill='url(#rib)'/>` +
        `<path d='M0 0C-7 -9 -19 -9 -19 -2C-19 5 -8 5 0 0Z' fill='url(#rib)' stroke='#7a0f20' stroke-width='.7'/>` +
        `<path d='M0 0C7 -9 19 -9 19 -2C19 5 8 5 0 0Z' fill='url(#rib)' stroke='#7a0f20' stroke-width='.7'/>` +
        `<path d='M-15 -3C-12 -6 -7 -5 -4 -2' fill='none' stroke='#ff9aa8' stroke-width='1' opacity='.7'/>` +
        `<ellipse rx='4.2' ry='4.6' fill='#c41e3a' stroke='#7a0f20' stroke-width='.8'/><ellipse cx='-1' cy='-1.5' rx='1.6' ry='1.2' fill='#ff9aa8' opacity='.7'/></g>`
    );
  }

  function neon() {
    return svg(
      `<defs>${blur('g', 3.2)}</defs>` +
        `<g class='p'>` +
        `<g class='r1'><circle cx='100' cy='100' r='80' fill='none' stroke='#00f0ff' stroke-width='5' stroke-dasharray='120 18 40 18' filter='url(#g)'/>` +
        `<circle cx='100' cy='100' r='80' fill='none' stroke='#d9fdff' stroke-width='1.8' stroke-dasharray='120 18 40 18'/></g>` +
        `<g class='r2'><circle cx='100' cy='100' r='73' fill='none' stroke='#ff2bd6' stroke-width='5' stroke-dasharray='70 14 150 14' filter='url(#g)'/>` +
        `<circle cx='100' cy='100' r='73' fill='none' stroke='#ffd9f6' stroke-width='1.6' stroke-dasharray='70 14 150 14'/></g></g>` +
        `<circle cx='100' cy='100' r='88' fill='none' stroke='#00f0ff' stroke-width='.8' opacity='.45' stroke-dasharray='2 6'/>`,
      SPIN('r1', 14) + SPIN('r2', 18, -1) + spinning('r1', 14) + spinning('r2', 18) +
        `@keyframes p{0%,100%{opacity:1}45%{opacity:.85}48%{opacity:.55}50%{opacity:1}}.p{animation:p 4s infinite}`
    );
  }

  function flames(c) {
    const flame = 'M-8 0C-10 -9 -4 -13 -3 -21C0 -15 3 -15 2 -29C9 -19 11 -8 8 0Z';
    const inner = 'M-4.5 0C-5.5 -6 -1.5 -9 -1 -14C1 -10 3 -9 2 -18C6 -11 6 -5 4.5 0Z';
    let outer = '';
    let core = '';
    let css = `@keyframes fl{0%,100%{transform:scale(1,1)}30%{transform:scale(.92,1.14)}60%{transform:scale(1.06,.9)}}`;
    let i = 0;
    for (let a = 0; a < 360; a += 15) {
      const tall = 0.75 + 0.45 * Math.max(0, Math.cos(rad(a))) + 0.12 * Math.sin(rad(a * 3));
      const [x, y] = at(a, 73);
      const delay = r1((i * 0.37) % 1.3);
      outer += `<g transform='translate(${x} ${y}) rotate(${a}) scale(${r1(tall * 100) / 100})'><path class='f' style='animation-delay:-${delay}s' d='${flame}' fill='url(#fo)'/></g>`;
      core += `<g transform='translate(${x} ${y}) rotate(${a}) scale(${r1(tall * 100) / 100})'><path class='f' style='animation-delay:-${r1(delay + 0.4)}s' d='${inner}' fill='url(#fi)'/></g>`;
      i++;
    }
    css += `.f{transform-box:fill-box;transform-origin:50% 100%;animation:fl 1.1s ease-in-out infinite}`;
    return svg(
      `<defs><linearGradient id='fo' x1='0' y1='1' x2='0' y2='0'><stop offset='0' stop-color='${c.o[0]}'/><stop offset='.55' stop-color='${c.o[1]}'/><stop offset='1' stop-color='${c.o[2]}' stop-opacity='.2'/></linearGradient>` +
        `<linearGradient id='fi' x1='0' y1='1' x2='0' y2='0'><stop offset='0' stop-color='${c.i[0]}'/><stop offset='.6' stop-color='${c.i[1]}'/><stop offset='1' stop-color='${c.i[2]}' stop-opacity='.3'/></linearGradient>` +
        `${blur('g', 4)}</defs>` +
        `<circle cx='100' cy='100' r='76' fill='none' stroke='${c.glow}' stroke-width='10' opacity='.55' filter='url(#g)'/>` +
        outer +
        core +
        `<circle cx='100' cy='100' r='72' fill='none' stroke='${c.ring}' stroke-width='3'/>` +
        `<circle cx='100' cy='100' r='70.5' fill='none' stroke='${c.edge}' stroke-width='1'/>`,
      css
    );
  }

  const fire = () => flames({ o: ['#ff9a1f', '#ff4b1f', '#b3001b'], i: ['#fff6c2', '#ffd23f', '#ff9a1f'], glow: '#ff5a1f', ring: '#ffb347', edge: '#7a1d00' });
  const blueFire = () => flames({ o: ['#3fd0ff', '#1f6bff', '#2a00b3'], i: ['#ffffff', '#a8f0ff', '#3fd0ff'], glow: '#2f7bff', ring: '#7fd8ff', edge: '#0a1f6b' });

  function ice() {
    const shard = (a, len, w, tilt) => {
      const [x, y] = at(a, 73);
      return (
        `<g transform='translate(${x} ${y}) rotate(${a + tilt})'>` +
        `<path d='M${-w} 2L${r1(-w * 0.85)} ${r1(-len * 0.72)}L0 ${-len}L0 2Z' fill='url(#fa)'/>` +
        `<path d='M0 2L0 ${-len}L${r1(w * 0.85)} ${r1(-len * 0.72)}L${w} 2Z' fill='url(#fb)'/>` +
        `<path d='M${r1(-w * 0.85)} ${r1(-len * 0.72)}L0 ${-len}L${r1(w * 0.85)} ${r1(-len * 0.72)}L0 ${r1(-len * 0.6)}Z' fill='#fff' opacity='.75'/>` +
        `<path d='M${-w} 2L${r1(-w * 0.85)} ${r1(-len * 0.72)}L0 ${-len}L${r1(w * 0.85)} ${r1(-len * 0.72)}L${w} 2' fill='none' stroke='#3d8fc4' stroke-width='.7' stroke-linejoin='round'/>` +
        `<path d='M${r1(-w * 0.45)} ${r1(-len * 0.15)}L${r1(-w * 0.4)} ${r1(-len * 0.6)}' stroke='#fff' stroke-width='.9' stroke-linecap='round' opacity='.9'/></g>`
      );
    };
    const cluster = (spec) => spec.map(([a, len, w, tilt]) => shard(a, len, w, tilt)).join('');
    // back shards first, the tallest last so it sits in front
    const topLeft = cluster([[-58, 12, 3.2, -22], [-14, 14, 3.5, 20], [-48, 20, 4.5, -14], [-22, 24, 5, 10], [-40, 30, 5.5, -6], [-30, 38, 6.5, 2]]);
    const bottomRight = cluster([[112, 11, 3, -20], [160, 12, 3.2, 22], [122, 19, 4.4, -12], [150, 21, 4.6, 12], [136, 30, 6, 0]]);
    const small = cluster([[48, 10, 3, 6], [62, 7, 2.4, -8], [212, 9, 2.8, 4], [252, 7, 2.4, -6], [86, 6, 2, 0]]);
    let flake = '';
    for (let k = 0; k < 6; k++) {
      flake += `<g transform='rotate(${k * 60})'><path d='M0 0V-9M0 -5L-2.6 -7.6M0 -5L2.6 -7.6M0 -2.4L-1.8 -4.2M0 -2.4L1.8 -4.2' stroke='#fff' stroke-width='1' stroke-linecap='round'/></g>`;
    }
    const [fx, fy] = at(36, 86);
    let frost = '';
    for (let a = 0; a < 360; a += 9) {
      const [x, y] = at(a + 3, 75 + ((a * 7) % 5) - 2);
      frost += `<circle cx='${x}' cy='${y}' r='${(a * 13) % 3 === 0 ? 1.1 : 0.6}' fill='#fff' opacity='.9'/>`;
    }
    return svg(
      `<defs><linearGradient id='ring' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#ffffff'/><stop offset='.35' stop-color='#b5e6fb'/><stop offset='.65' stop-color='#6cc3ec'/><stop offset='1' stop-color='#dff5ff'/></linearGradient>` +
        `<linearGradient id='fa' x1='0' y1='1' x2='0' y2='0'><stop offset='0' stop-color='#9cd9f6'/><stop offset='1' stop-color='#f4fcff'/></linearGradient>` +
        `<linearGradient id='fb' x1='0' y1='1' x2='0' y2='0'><stop offset='0' stop-color='#3f9fd6'/><stop offset='1' stop-color='#a9e1fa'/></linearGradient>${blur('g', 3.5)}</defs>` +
        `<circle cx='100' cy='100' r='75' fill='none' stroke='#7fd3ff' stroke-width='14' opacity='.4' filter='url(#g)'/>` +
        `<circle cx='100' cy='100' r='74.5' fill='none' stroke='url(#ring)' stroke-width='8'/>` +
        `<circle cx='100' cy='100' r='78.3' fill='none' stroke='#3d8fc4' stroke-width='.8' opacity='.8'/>` +
        `<circle cx='100' cy='100' r='70.6' fill='none' stroke='#3d8fc4' stroke-width='1'/>` +
        frost +
        small + topLeft + bottomRight +
        `<g transform='translate(${fx} ${fy})'><g class='sf'>${flake}<circle r='1.6' fill='#fff'/></g></g>` +
        sparkle(36, 22, 6.5, '#fff', 'tw') + sparkle(172, 172, 5.5, '#e8fbff', 'tw d2') + sparkle(14, 108, 4, '#fff', 'tw d3') + sparkle(186, 96, 4, '#e8fbff', 'tw d4'),
      TWINKLE + `.d2{animation-delay:-.8s}.d3{animation-delay:-1.4s}.d4{animation-delay:-2s}` +
        `@keyframes sf{to{transform:rotate(360deg)}}.sf{animation:sf 12s linear infinite}`
    );
  }

  function orbit() {
    return svg(
      `<defs><radialGradient id='pl' cx='.35' cy='.35'><stop offset='0' stop-color='#fff3c4'/><stop offset='.5' stop-color='#ffb347'/><stop offset='1' stop-color='#c2410c'/></radialGradient>` +
        `<radialGradient id='pl2' cx='.35' cy='.35'><stop offset='0' stop-color='#e0f2ff'/><stop offset='.6' stop-color='#60a5fa'/><stop offset='1' stop-color='#1e3a8a'/></radialGradient>` +
        `<linearGradient id='ring' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#a78bfa'/><stop offset='1' stop-color='#22d3ee'/></linearGradient>${blur('g', 2.5)}</defs>` +
        `<circle cx='100' cy='100' r='74' fill='none' stroke='url(#ring)' stroke-width='5' filter='url(#g)' opacity='.8'/>` +
        `<circle cx='100' cy='100' r='74' fill='none' stroke='url(#ring)' stroke-width='3'/>` +
        `<circle cx='100' cy='100' r='84' fill='none' stroke='#c4b5fd' stroke-width='.8' opacity='.6'/>` +
        `<circle cx='100' cy='100' r='92' fill='none' stroke='#a5f3fc' stroke-width='.7' opacity='.4' stroke-dasharray='1 5'/>` +
        `<g class='o1'><circle cx='100' cy='16' r='6' fill='url(#pl)'/><circle cx='100' cy='16' r='10' fill='#ffb347' opacity='.25' filter='url(#g)'/></g>` +
        `<g class='o2'><circle cx='100' cy='8' r='3.6' fill='url(#pl2)'/></g>` +
        `<g class='o3'><circle cx='100' cy='16' r='2' fill='#fff'/></g>` +
        sparkle(30, 40, 4, '#fff', 'tw') + sparkle(172, 150, 3.5, '#e0e7ff', 'tw d2') + sparkle(160, 30, 2.8, '#fff', 'tw d3'),
      SPIN('o1', 16) + SPIN('o2', 11, -1) + SPIN('o3', 7) + spinning('o1', 16) + spinning('o2', 11) + spinning('o3', 7) +
        `.o3{animation-delay:-3s}` + TWINKLE + `.d2{animation-delay:-.9s}.d3{animation-delay:-1.6s}`
    );
  }

  function sakura() {
    const flower = (x, y, s, rot) => {
      let p = '';
      for (let k = 0; k < 5; k++) {
        p += `<path transform='rotate(${k * 72})' d='M0 0C-5 -3 -6 -10 -2 -12L0 -10L2 -12C6 -10 5 -3 0 0Z' fill='url(#pet)'/>`;
      }
      return `<g transform='translate(${x} ${y}) rotate(${rot}) scale(${s})'>${p}<circle r='2.2' fill='#ffd54f'/><circle r='1' fill='#e65100'/></g>`;
    };
    const branchPts = [];
    for (let a = 120; a <= 300; a += 15) branchPts.push(at(a, 79 + 3 * Math.sin(rad(a * 4))));
    let flowers = '';
    const spots = [[128, 80, 1.05, 10], [150, 86, 0.9, 40], [172, 78, 1.15, 0], [198, 84, 0.85, 25], [222, 79, 1.1, 60], [246, 86, 0.8, 15], [268, 78, 1, 45], [292, 84, 0.75, 5]];
    for (const [a, d, s, rot] of spots) {
      const [x, y] = at(a, d);
      flowers += flower(x, y, s, rot);
    }
    let leaves = '';
    for (const a of [138, 186, 234, 280]) {
      const [x, y] = at(a, 72);
      leaves += `<path transform='translate(${x} ${y}) rotate(${a + 60})' d='M0 0C3 -4 10 -4 13 0C10 3 3 3 0 0Z' fill='#7cb342'/>`;
    }
    const petal = (cls, x) => `<path class='fall ${cls}' d='M${x} 0c-3 -2 -4 -6 -1 -7l1 1l1 -1c3 1 2 5 -1 7z' fill='#f8a5c2'/>`;
    return svg(
      `<defs><radialGradient id='pet' cx='.5' cy='.2' r='.9'><stop offset='0' stop-color='#ffffff'/><stop offset='.5' stop-color='#ffc1da'/><stop offset='1' stop-color='#f06292'/></radialGradient></defs>` +
        `<circle cx='100' cy='100' r='73' fill='none' stroke='#f8bbd0' stroke-width='3'/>` +
        `<circle cx='100' cy='100' r='75.5' fill='none' stroke='#fce4ec' stroke-width='1.2'/>` +
        `<path d='M${branchPts.map((p) => p.join(' ')).join('L')}' fill='none' stroke='#5d4037' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/>` +
        leaves +
        flowers +
        petal('p1', 150) + petal('p2', 172) + petal('p3', 40),
      `@keyframes fall{0%{transform:translate(0,20px) rotate(0);opacity:0}15%{opacity:1}100%{transform:translate(-30px,190px) rotate(300deg);opacity:0}}` +
        `.fall{transform-box:fill-box;transform-origin:center;animation:fall 7s linear infinite}.p2{animation-delay:-2.5s;animation-duration:8s}.p3{animation-delay:-5s;animation-duration:9s}`
    );
  }

  function rainbow() {
    let segs = '';
    const n = 72;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * 360;
      const a1 = ((i + 1.15) / n) * 360;
      const [x0, y0] = at(a0, 77);
      const [x1, y1] = at(a1, 77);
      segs += `<path d='M${x0} ${y0}A77 77 0 0 1 ${x1} ${y1}' stroke='hsl(${Math.round((i / n) * 360)},95%,60%)'/>`;
    }
    return svg(
      `<defs>${blur('g', 4)}</defs>` +
        `<g class='r' fill='none'><g stroke-width='12' opacity='.55' filter='url(#g)'>${segs}</g><g stroke-width='8'>${segs}</g></g>` +
        `<circle cx='100' cy='100' r='77' fill='none' stroke='#fff' stroke-width='1.2' opacity='.6'/>` +
        `<circle cx='100' cy='100' r='72.5' fill='none' stroke='#ffffff' stroke-width='1.5' opacity='.9'/>`,
      SPIN('r', 10) + spinning('r', 10)
    );
  }

  function crown() {
    let beads = '';
    for (let a = 6; a < 360; a += 12) {
      if (a > 300 || a < 30) continue; // the crown sits there
      const [x, y] = at(a, 75);
      beads += `<circle cx='${x}' cy='${y}' r='1.3' fill='#fff7d6' opacity='.9'/>`;
    }
    return svg(
      `<defs>${GOLD}<linearGradient id='saph' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#9ad0ff'/><stop offset='1' stop-color='#1d4ed8'/></linearGradient>` +
        `<linearGradient id='ruby' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#ff8a9a'/><stop offset='1' stop-color='#a0002a'/></linearGradient>${blur('s', 1.6)}</defs>` +
        `<circle cx='100' cy='100' r='75' fill='none' stroke='url(#gold)' stroke-width='6'/>` +
        `<circle cx='100' cy='100' r='71.5' fill='none' stroke='#7a5413' stroke-width='1'/>` +
        `<circle cx='100' cy='100' r='78.5' fill='none' stroke='#7a5413' stroke-width='1'/>` +
        beads +
        `<g transform='translate(62 34) rotate(-24)'>` +
        `<path d='M-28 6L-32 -22L-14 -8L0 -30L14 -8L32 -22L28 6Z' fill='#3a2606' opacity='.35' transform='translate(2 3)' filter='url(#s)'/>` +
        `<path d='M-28 6L-32 -22L-14 -8L0 -30L14 -8L32 -22L28 6Z' fill='url(#gold)' stroke='#7a5413' stroke-width='1.2' stroke-linejoin='round'/>` +
        `<rect x='-29' y='2' width='58' height='8' rx='2' fill='url(#gold)' stroke='#7a5413' stroke-width='1'/>` +
        `<circle cx='-32' cy='-23' r='3.2' fill='#fff3c0' stroke='#7a5413' stroke-width='.8'/><circle cx='0' cy='-31' r='3.6' fill='#fff3c0' stroke='#7a5413' stroke-width='.8'/><circle cx='32' cy='-23' r='3.2' fill='#fff3c0' stroke='#7a5413' stroke-width='.8'/>` +
        `<path d='M0 -14L5 -7L0 0L-5 -7Z' fill='url(#ruby)'/><circle cx='-16' cy='6' r='2.6' fill='url(#saph)'/><circle cx='16' cy='6' r='2.6' fill='url(#saph)'/><circle cx='0' cy='6' r='2.8' fill='url(#ruby)'/>` +
        `</g>` +
        sparkle(96, 20, 6, '#fffbe0', 'tw') + sparkle(30, 70, 4, '#fff3c0', 'tw d2'),
      TWINKLE + `.d2{animation-delay:-1.2s}`
    );
  }

  function catEars() {
    const ear = (a) => {
      const [x, y] = at(a, 70);
      return (
        `<g transform='translate(${x} ${y}) rotate(${a})'>` +
        `<path d='M-20 6C-16 -14 -8 -30 2 -36C10 -24 16 -10 18 6Z' fill='url(#fur)' stroke='#c27ba0' stroke-width='1.4' stroke-linejoin='round'/>` +
        `<path d='M-11 3C-8 -10 -3 -20 2 -25C7 -16 10 -6 10 3Z' fill='#ffb3d1'/></g>`
      );
    };
    return svg(
      `<defs><linearGradient id='fur' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#fff1f8'/><stop offset='1' stop-color='#f7c6dd'/></linearGradient></defs>` +
        ear(-38) +
        ear(38) +
        `<circle cx='100' cy='100' r='74' fill='none' stroke='#f9c9de' stroke-width='7'/>` +
        `<circle cx='100' cy='100' r='74' fill='none' stroke='#fff' stroke-width='2' stroke-dasharray='1 9' stroke-linecap='round'/>` +
        `<circle cx='100' cy='100' r='70.5' fill='none' stroke='#c27ba0' stroke-width='1.1'/>` +
        `<g class='hb' transform='translate(100 178)'><path d='M0 6C-12 -2 -10 -12 -4 -12C-1 -12 0 -9 0 -8C0 -9 1 -12 4 -12C10 -12 12 -2 0 6Z' fill='#ff6fa8' stroke='#c2185b' stroke-width='1'/></g>`,
      `@keyframes hb{0%,100%{transform:translate(100px,178px) scale(1)}50%{transform:translate(100px,178px) scale(1.15)}}.hb{animation:hb 1.6s ease-in-out infinite}`
    );
  }

  function cyber() {
    let ticks = '';
    for (let a = 0; a < 360; a += 6) {
      const [x0, y0] = at(a, a % 30 === 0 ? 84 : 86);
      const [x1, y1] = at(a, 90);
      ticks += `<path d='M${x0} ${y0}L${x1} ${y1}'/>`;
    }
    const arc = (a0, a1, d) => {
      const [x0, y0] = at(a0, d);
      const [x1, y1] = at(a1, d);
      return `M${x0} ${y0}A${d} ${d} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
    };
    return svg(
      `<defs>${blur('g', 2.5)}</defs>` +
        `<g fill='none' stroke='#22e5ff'>` +
        `<circle cx='100' cy='100' r='73' stroke-width='2' opacity='.9'/>` +
        `<g class='a'><path d='${arc(10, 80, 78)}${arc(130, 160, 78)}${arc(200, 290, 78)}' stroke-width='5' filter='url(#g)' opacity='.8'/>` +
        `<path d='${arc(10, 80, 78)}${arc(130, 160, 78)}${arc(200, 290, 78)}' stroke-width='2.5' stroke='#c9fbff'/></g>` +
        `<g class='t' stroke-width='1' opacity='.7'>${ticks}</g>` +
        `<g class='b'><path d='${arc(-20, 20, 95)}${arc(160, 200, 95)}' stroke-width='1.6' stroke='#ff3fd4'/>` +
        `<path d='M100 1L104 7H96Z' fill='#ff3fd4' stroke='none'/><path d='M100 199L96 193H104Z' fill='#ff3fd4' stroke='none'/></g>` +
        `</g>`,
      SPIN('a', 9) + SPIN('t', 30, -1) + SPIN('b', 14, -1) + spinning('a', 9) + spinning('t', 30) + spinning('b', 14)
    );
  }

  function hearts() {
    const heart = (x, y, s, c) => `<path transform='translate(${x} ${y}) scale(${s})' d='M0 6C-12 -2 -10 -12 -4 -12C-1 -12 0 -9 0 -8C0 -9 1 -12 4 -12C10 -12 12 -2 0 6Z' fill='${c}'/>`;
    let ring = '';
    for (let a = 0; a < 360; a += 45) {
      const [x, y] = at(a, 84);
      ring += heart(x, y, a % 90 ? 0.7 : 0.95, a % 90 ? '#ff8fb8' : '#ff3d7f');
    }
    return svg(
      `<defs><linearGradient id='ring' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#ff9ac2'/><stop offset='1' stop-color='#ff3d7f'/></linearGradient>${blur('g', 3)}</defs>` +
        `<circle cx='100' cy='100' r='75' fill='none' stroke='#ff3d7f' stroke-width='8' opacity='.3' filter='url(#g)'/>` +
        `<circle cx='100' cy='100' r='75' fill='none' stroke='url(#ring)' stroke-width='5'/>` +
        `<circle cx='100' cy='100' r='71' fill='none' stroke='#fff' stroke-width='1' opacity='.8'/>` +
        `<g class='o'>${ring}</g>`,
      SPIN('o', 24) + spinning('o', 24)
    );
  }

  function galaxy() {
    const r = (() => {
      let a = 77;
      return () => ((a = (a * 16807) % 2147483647) / 2147483647);
    })();
    let dust = '';
    for (let i = 0; i < 70; i++) {
      const [x, y] = at(r() * 360, 70 + r() * 22);
      dust += `<circle cx='${x}' cy='${y}' r='${r1(0.4 + r() * 1.1)}' fill='#fff' opacity='${r1(0.4 + r() * 0.6)}'/>`;
    }
    const cloud = (a0, a1, c, w, op) => {
      const [x0, y0] = at(a0, 79);
      const [x1, y1] = at(a1, 79);
      return `<path d='M${x0} ${y0}A79 79 0 0 1 ${x1} ${y1}' stroke='${c}' stroke-width='${w}' opacity='${op}' stroke-linecap='round'/>`;
    };
    return svg(
      `<defs>${blur('g', 5)}</defs>` +
        `<g class='r'><g fill='none' filter='url(#g)'>${cloud(0, 120, '#7c3aed', 18, 0.8)}${cloud(100, 230, '#ec4899', 16, 0.7)}${cloud(210, 350, '#3b82f6', 18, 0.8)}${cloud(330, 370, '#a855f7', 14, 0.8)}</g>` +
        `${dust}</g>` +
        `<circle cx='100' cy='100' r='71.5' fill='none' stroke='#c4b5fd' stroke-width='1.6'/>` +
        sparkle(160, 36, 5, '#fff', 'tw') + sparkle(40, 160, 4, '#fbcfe8', 'tw d2'),
      SPIN('r', 40) + spinning('r', 40) + TWINKLE + `.d2{animation-delay:-1s}`
    );
  }

  // ------------------------------------------------- more frames (14+) ---

  /** Arc path from angle a0 to a1 (clockwise) at distance d. */
  function arcPath(a0, a1, d) {
    const [x0, y0] = at(a0, d);
    const [x1, y1] = at(a1, d);
    return `M${x0} ${y0}A${d} ${d} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  }
  /** Something drawn around 0,0 placed at angle a, distance d, turned to face outward (+ extra turn). */
  const place = (a, d, inner, turn = 0, s = 1) => {
    const [x, y] = at(a, d);
    return `<g transform='translate(${x} ${y}) rotate(${r1(a + turn)}) scale(${s})'>${inner}</g>`;
  };
  const ring = (r, color, w, extra = '') => `<circle cx='100' cy='100' r='${r}' fill='none' stroke='${color}' stroke-width='${w}' ${extra}/>`;
  const seeded = (seed) => {
    let a = seed;
    return () => (a = (a * 16807) % 2147483647) / 2147483647;
  };

  function diamonds() {
    const gem = (s) =>
      `<path d='M0 ${-s}L${r1(s * 0.75)} 0L0 ${s}L${r1(-s * 0.75)} 0Z' fill='url(#dm)' stroke='#7aa7c7' stroke-width='.6'/>` +
      `<path d='M0 ${-s}L${r1(s * 0.75)} 0L0 0Z' fill='#fff' opacity='.85'/><path d='M0 ${s}L${r1(-s * 0.75)} 0L0 0Z' fill='#5d9ed1' opacity='.45'/>` +
      `<path d='M${r1(-s * 0.75)} 0H${r1(s * 0.75)}' stroke='#fff' stroke-width='.5' opacity='.8'/>`;
    let gems = '';
    for (let a = 0; a < 360; a += 22.5) gems += place(a, 77, gem(a % 45 ? 5.5 : 8));
    return svg(
      `<defs><linearGradient id='dm' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#ffffff'/><stop offset='.5' stop-color='#cfeaff'/><stop offset='1' stop-color='#8cc4ee'/></linearGradient>` +
        `<linearGradient id='pt' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#f8fbff'/><stop offset='.5' stop-color='#a9b7c4'/><stop offset='1' stop-color='#eef3f7'/></linearGradient>${blur('g', 3)}</defs>` +
        ring(77, '#bfe6ff', 12, "opacity='.35' filter='url(#g)'") +
        ring(77, 'url(#pt)', 4) +
        ring(72, '#8696a5', 1) +
        gems +
        sparkle(150, 26, 6, '#fff', 'tw') + sparkle(30, 150, 5, '#fff', 'tw d2') + sparkle(180, 120, 4, '#fff', 'tw d3'),
      TWINKLE + `.d2{animation-delay:-.9s}.d3{animation-delay:-1.7s}`
    );
  }

  function lightning() {
    const rnd = seeded(7);
    const bolt = (a0, a1, cls) => {
      let d = '';
      for (let a = a0; a <= a1; a += 4) {
        const [x, y] = at(a, 77 + (a === a0 || a >= a1 - 3 ? 0 : (rnd() - 0.5) * 12));
        d += (d ? 'L' : 'M') + x + ' ' + y;
      }
      return `<g class='${cls}'><path d='${d}' stroke='#5ad8ff' stroke-width='5' filter='url(#g)'/><path d='${d}' stroke='#ffffff' stroke-width='1.6'/></g>`;
    };
    return svg(
      `<defs>${blur('g', 2.4)}${blur('h', 6)}</defs>` +
        ring(76, '#1a6dff', 12, "opacity='.45' filter='url(#h)'") +
        ring(75, '#14245c', 6) +
        ring(75, '#4fb6ff', 1.5) +
        `<g fill='none' stroke-linejoin='round' stroke-linecap='round'>` +
        bolt(-30, 60, 'z1') + bolt(70, 160, 'z2') + bolt(170, 250, 'z3') + bolt(255, 330, 'z4') +
        `</g>`,
      `@keyframes z{0%,100%{opacity:1}8%{opacity:.25}12%{opacity:1}50%{opacity:.85}53%{opacity:.2}56%{opacity:1}}` +
        `.z1,.z2,.z3,.z4{animation:z 2.3s infinite}.z2{animation-delay:-.7s}.z3{animation-delay:-1.3s}.z4{animation-delay:-1.8s}`
    );
  }

  function gamer() {
    let segs = '';
    const n = 48;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * 360;
      segs += `<path d='${arcPath(a0, a0 + 360 / n + 0.6, 77)}' stroke='hsl(${Math.round((i / n) * 360)},100%,58%)'/>`;
    }
    let notches = '';
    for (const a of [45, 135, 225, 315]) {
      notches += place(a, 77, `<rect x='-5' y='-7' width='10' height='14' rx='2' fill='#2a2f3a' stroke='#596173' stroke-width='1'/><circle r='2' fill='#8a93a6'/>`);
    }
    const pad =
      `<g transform='translate(100 182)'><path d='M-16 -5C-20 -5 -23 0 -23 6C-23 11 -19 12 -16 9L-11 5H11L16 9C19 12 23 11 23 6C23 0 20 -5 16 -5Z' fill='#2a2f3a' stroke='#596173' stroke-width='1.2'/>` +
      `<path d='M-14 -1V5M-17 2H-11' stroke='#cfd6e4' stroke-width='1.6' stroke-linecap='round'/>` +
      `<circle cx='12' cy='0' r='1.7' fill='#ff4d6d'/><circle cx='16' cy='3' r='1.7' fill='#38d6ff'/><circle cx='8' cy='3' r='1.7' fill='#ffd23f'/><circle cx='12' cy='6' r='1.7' fill='#5ee07a'/></g>`;
    return svg(
      `<defs>${blur('g', 3)}</defs>` +
        ring(77, '#14171e', 13) +
        `<g class='r' fill='none'><g stroke-width='7' opacity='.7' filter='url(#g)'>${segs}</g><g stroke-width='3.2'>${segs}</g></g>` +
        ring(71.5, '#3a4150', 1.2) + ring(83, '#3a4150', 1.2) +
        notches + pad,
      SPIN('r', 6) + spinning('r', 6)
    );
  }

  const FLOWER_PETAL = `M0 0C-5 -3 -6 -10 -2 -12L0 -10L2 -12C6 -10 5 -3 0 0Z`;
  /** Five-petal flower in a color pair. */
  function bloom(c1, c2, center = '#ffd54f') {
    let p = '';
    for (let k = 0; k < 5; k++) p += `<path transform='rotate(${k * 72})' d='${FLOWER_PETAL}' fill='${c1}' stroke='${c2}' stroke-width='.7'/>`;
    return p + `<circle r='2.6' fill='${center}'/><circle r='1.1' fill='#b35400'/>`;
  }
  const LEAF_SMALL = `<path d='M0 0C3 -4 10 -4 14 0C10 3.5 3 3.5 0 0Z' fill='#5fae45' stroke='#3c7d2c' stroke-width='.6'/><path d='M1 0H12' stroke='#3c7d2c' stroke-width='.5'/>`;

  function flowerCrown() {
    let vine = '';
    let flowers = '';
    const palette = [['#ffc1da', '#e0558d'], ['#fff3a0', '#d9a400'], ['#ffffff', '#b9b9c9'], ['#d9c2ff', '#8a5bd6'], ['#ffd0a8', '#e07a3a']];
    for (let a = -100; a <= 100; a += 12) vine += place(a + 6, 77, LEAF_SMALL, a % 24 ? -150 : -30, 0.85);
    let k = 0;
    for (let a = -96; a <= 96; a += 24) {
      const [c1, c2] = palette[k++ % palette.length];
      flowers += place(a, 78, bloom(c1, c2), 0, a % 48 ? 0.85 : 1.1);
    }
    for (const a of [150, 180, 210]) flowers += place(a, 77, LEAF_SMALL, a === 180 ? -90 : a < 180 ? -60 : -120, 0.8);
    return svg(
      ring(74, '#7cb342', 2.2) + ring(77, '#558b2f', 1, "stroke-dasharray='3 5'") + vine + flowers
    );
  }

  function autumn() {
    const MAPLE = `M0 -11L2 -6L6 -8L5 -3L11 -2L6 2L8 7L2 5L1 10H-1L-2 5L-8 7L-6 2L-11 -2L-5 -3L-6 -8L-2 -6Z`;
    const leaf = (c, s) => `<path d='${MAPLE}' fill='${c}' stroke='${c}' stroke-width='1.4' stroke-linejoin='round' transform='scale(${s})'/><path d='M0 -6V11' stroke='#7a3410' stroke-width='.8' transform='scale(${s})'/>`;
    const colors = ['#e65100', '#c62828', '#f9a825', '#ef6c00', '#8d2b0b', '#fbc02d'];
    const rnd = seeded(31);
    let leaves = '';
    let i = 0;
    for (let a = 8; a < 360; a += 26) {
      leaves += place(a + rnd() * 8, 79 + rnd() * 3, leaf(colors[i++ % colors.length], 0.62 + rnd() * 0.3), rnd() * 80 - 40);
    }
    return svg(
      `<defs><linearGradient id='br' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#a0522d'/><stop offset='1' stop-color='#5d2e12'/></linearGradient></defs>` +
        ring(75, 'url(#br)', 4) + ring(72, '#d9822b', 1) +
        leaves +
        `<g class='fall'><g transform='translate(160 20) rotate(25)'>${leaf('#ef6c00', 0.5)}</g></g>` +
        `<g class='fall f2'><g transform='translate(40 10) rotate(-20)'>${leaf('#c62828', 0.45)}</g></g>`,
      `@keyframes fall{0%{transform:translate(0,0) rotate(0);opacity:0}10%{opacity:1}100%{transform:translate(-25px,185px) rotate(220deg);opacity:0}}` +
        `.fall{transform-box:fill-box;transform-origin:center;animation:fall 8s linear infinite}.f2{animation-delay:-4s;animation-duration:9s}`
    );
  }

  function ocean() {
    const curl = `<path d='M-11 2C-9 -7 3 -11 9 -4C5 -6 0 -5 1 0C2 3 6 3 8 1C6 6 -6 7 -11 2Z' fill='url(#wv)' stroke='#0b4f8a' stroke-width='.7'/><path d='M-6 -2C-3 -6 3 -7 6 -4' stroke='#fff' stroke-width='1' fill='none' opacity='.85'/>`;
    let waves = '';
    for (let a = 96; a <= 264; a += 14) waves += place(a, 79, curl, 90, 1.05);
    let bubbles = '';
    const rnd = seeded(11);
    for (let i = 0; i < 6; i++) {
      const [x, y] = at(-60 + i * 24, 84);
      bubbles += `<circle class='bb' style='animation-delay:-${r1(rnd() * 4)}s' cx='${x}' cy='${y}' r='${r1(1.6 + rnd() * 2)}' fill='none' stroke='#bfefff' stroke-width='1'/>`;
    }
    return svg(
      `<defs><linearGradient id='wv' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#7fdcff'/><stop offset='1' stop-color='#1565c0'/></linearGradient>` +
        `<linearGradient id='rg' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#9be7ff'/><stop offset='1' stop-color='#0d47a1'/></linearGradient></defs>` +
        ring(75, 'url(#rg)', 6) + ring(71.6, '#0b3d7a', 1) +
        waves + bubbles,
      `@keyframes bb{0%{transform:translateY(0);opacity:0}20%{opacity:.9}100%{transform:translateY(-18px);opacity:0}}.bb{animation:bb 4s ease-in infinite}`
    );
  }

  function butterflies() {
    const fly = (c1, c2, cls) =>
      `<g class='w ${cls}'><path d='M0 0C-6 -10 -16 -9 -14 -2C-13 2 -6 3 0 0Z' fill='${c1}' stroke='${c2}' stroke-width='.7'/><path d='M0 0C-5 3 -11 9 -8 11C-5 12 -1 6 0 0Z' fill='${c2}'/>` +
      `<path d='M0 0C6 -10 16 -9 14 -2C13 2 6 3 0 0Z' fill='${c1}' stroke='${c2}' stroke-width='.7'/><path d='M0 0C5 3 11 9 8 11C5 12 1 6 0 0Z' fill='${c2}'/>` +
      `<circle cx='-8' cy='-4' r='1.6' fill='#fff' opacity='.8'/><circle cx='8' cy='-4' r='1.6' fill='#fff' opacity='.8'/></g>` +
      `<path d='M0 -6V8' stroke='#3b2a1a' stroke-width='1.6' stroke-linecap='round'/><path d='M0 -6L-3 -10M0 -6L3 -10' stroke='#3b2a1a' stroke-width='.7'/>`;
    let dots = '';
    for (let a = 0; a < 360; a += 15) {
      const [x, y] = at(a, 75);
      dots += `<circle cx='${x}' cy='${y}' r='1' fill='#fff'/>`;
    }
    return svg(
      `<defs><linearGradient id='rg' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#ffb3d9'/><stop offset='.5' stop-color='#b39dff'/><stop offset='1' stop-color='#7fd8ff'/></linearGradient></defs>` +
        ring(75, 'url(#rg)', 4.5) + dots +
        place(-38, 80, fly('#ff9ad1', '#c2185b', 'b1'), 20, 1.7) +
        place(118, 80, fly('#8fd3ff', '#1565c0', 'b2'), -20, 1.35) +
        place(222, 80, fly('#ffd36e', '#e65100', 'b3'), 10, 1.15),
      `@keyframes w{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.35)}}.w{transform-box:fill-box;transform-origin:center;animation:w .9s ease-in-out infinite}.b2{animation-delay:-.3s}.b3{animation-delay:-.6s}`
    );
  }

  function roses() {
    const rose = (s) =>
      `<g transform='scale(${s})'><circle r='8' fill='url(#rs)'/>` +
      `<path d='M-6 2C-7 -5 1 -8 5 -3' fill='none' stroke='#7a0a22' stroke-width='1.1'/><path d='M-3 4C2 6 7 2 6 -2' fill='none' stroke='#7a0a22' stroke-width='1.1'/>` +
      `<path d='M-3 -1C-3 -4 2 -5 3 -2C3 1 0 2 -1 0' fill='none' stroke='#7a0a22' stroke-width='1'/><path d='M-5 -3C-3 -6 1 -6 3 -5' fill='none' stroke='#ff8aa5' stroke-width='.8' opacity='.8'/></g>`;
    const leaf = `<path d='M0 0C4 -5 12 -5 16 0C12 4 4 4 0 0Z' fill='#2e7d32' stroke='#1b5e20' stroke-width='.6'/><path d='M1 0H14' stroke='#1b5e20' stroke-width='.5'/>`;
    const cluster = (a) =>
      place(a - 16, 78, leaf, -150, 0.9) + place(a + 16, 78, leaf, -30, 0.9) + place(a - 9, 80, rose(0.9)) + place(a + 9, 80, rose(0.95)) + place(a, 77, rose(1.2));
    return svg(
      `<defs><radialGradient id='rs' cx='.4' cy='.35'><stop offset='0' stop-color='#ff5a7a'/><stop offset='.7' stop-color='#c2183b'/><stop offset='1' stop-color='#7a0a22'/></radialGradient></defs>` +
        ring(75, '#1b5e20', 2.4) + ring(75, '#43a047', 1, "stroke-dasharray='2 7'") +
        cluster(-35) + cluster(145)
    );
  }

  function moonStars() {
    let stars = '';
    const rnd = seeded(5);
    for (let i = 0; i < 9; i++) {
      const a = 70 + i * 31 + rnd() * 10;
      const [x, y] = at(a, 82 + rnd() * 6);
      stars += sparkle(x, y, r1(2.5 + rnd() * 3), '#fff6d0', 'tw d' + (i % 4));
    }
    return svg(
      `<defs><mask id='m'><rect x='-20' y='-20' width='40' height='40' fill='#fff'/><circle cx='6' cy='-5' r='12' fill='#000'/></mask>` +
        `<radialGradient id='mn' cx='.35' cy='.4'><stop offset='0' stop-color='#fffbe6'/><stop offset='1' stop-color='#ffd36e'/></radialGradient>` +
        `<linearGradient id='rg' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#3949ab'/><stop offset='1' stop-color='#141a4a'/></linearGradient>${blur('g', 4)}</defs>` +
        ring(75, '#7986cb', 10, "opacity='.35' filter='url(#g)'") +
        ring(75, 'url(#rg)', 6) + ring(75, '#c5cae9', 0.8, "stroke-dasharray='1 6'") +
        `<g transform='translate(36 34) rotate(-20)'><circle r='22' fill='#ffe9a8' opacity='.3' filter='url(#g)'/><circle r='15' fill='url(#mn)' mask='url(#m)'/></g>` +
        stars,
      TWINKLE + `.d1{animation-delay:-.6s}.d2{animation-delay:-1.2s}.d3{animation-delay:-1.8s}`
    );
  }

  function goldStars() {
    const star = (r) => {
      let d = '';
      for (let k = 0; k < 10; k++) {
        const rr = k % 2 ? r * 0.45 : r;
        const a = rad(k * 36);
        d += (k ? 'L' : 'M') + r1(rr * Math.sin(a)) + ' ' + r1(-rr * Math.cos(a));
      }
      return `<path d='${d}Z' fill='url(#gold)' stroke='#8a5f14' stroke-width='.8' stroke-linejoin='round'/>`;
    };
    let stars = '';
    for (let a = 0; a < 360; a += 30) stars += place(a, 78, star(a % 60 ? 7.5 : 11.5));
    return svg(
      `<defs>${GOLD}${blur('b', 2)}</defs>` +
        ring(77, '#5a3c0c', 8, "opacity='.3'") + ring(77, 'url(#gold)', 5) + ring(72.5, '#7a5413', 1) +
        `<g class='r'>${stars}</g>` +
        ring(77, '#fffbe8', 6, "class='sh' stroke-dasharray='30 450' opacity='.75' filter='url(#b)'"),
      SPIN('r', 60) + spinning('r', 60) + SPIN('sh', 5) + spinning('sh', 5)
    );
  }

  function halo() {
    const wing = (side) => {
      let f = '';
      for (let k = 0; k < 6; k++) {
        const y = -14 + k * 6;
        const len = 26 - k * 3.2;
        f += `<path d='M0 ${y}C${side * len * 0.5} ${y - 5} ${side * len} ${y - 2} ${side * len} ${y + 2}C${side * len * 0.6} ${y + 5} ${side * 6} ${y + 5} 0 ${y + 4}Z' fill='url(#wg)' stroke='#c9d3e6' stroke-width='.6'/>`;
      }
      return f;
    };
    return svg(
      `<defs>${GOLD}<linearGradient id='wg' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#ffffff'/><stop offset='1' stop-color='#e3e9f5'/></linearGradient>${blur('g', 3)}</defs>` +
        `<g transform='translate(170 100)'>${wing(1)}</g><g transform='translate(30 100)'>${wing(-1)}</g>` +
        ring(74, '#fff6d6', 7, "opacity='.6' filter='url(#g)'") +
        ring(74, '#fffaf0', 3) + ring(71.5, '#e2c26a', 1) +
        `<g class='h'><ellipse cx='100' cy='16' rx='30' ry='8' fill='none' stroke='#ffe58a' stroke-width='9' opacity='.6' filter='url(#g)'/>` +
        `<ellipse cx='100' cy='16' rx='30' ry='8' fill='none' stroke='url(#gold)' stroke-width='4'/></g>`,
      `@keyframes h{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}.h{animation:h 2.6s ease-in-out infinite}`
    );
  }

  function devil() {
    const horn = `<path d='M-9 6C-9 -6 -4 -18 8 -26C3 -15 4 -4 9 6Z' fill='url(#hn)' stroke='#5c0010' stroke-width='1' stroke-linejoin='round'/><path d='M-4 2C-4 -6 -1 -13 4 -18' stroke='#ff8a8a' stroke-width='1' fill='none' opacity='.6'/>`;
    return svg(
      `<defs><linearGradient id='hn' x1='0' y1='1' x2='0' y2='0'><stop offset='0' stop-color='#b3001b'/><stop offset='1' stop-color='#ff3d3d'/></linearGradient>${blur('g', 3)}</defs>` +
        place(-36, 70, horn, 0, 1) + place(36, 70, `<g transform='scale(-1 1)'>${horn}</g>`, 0, 1) +
        ring(75, '#ff1f3d', 8, "opacity='.35' filter='url(#g)'") +
        ring(75, '#d50000', 4) + ring(71.8, '#5c0010', 1) +
        `<g class='t'><path d='M168 140C184 150 186 170 176 182' fill='none' stroke='#d50000' stroke-width='3' stroke-linecap='round'/>` +
        `<path d='M176 182L170 175L182 174Z' fill='#d50000' stroke='#d50000' stroke-width='2' stroke-linejoin='round'/></g>`,
      `@keyframes t{0%,100%{transform:rotate(0)}50%{transform:rotate(8deg)}}.t{transform-origin:168px 140px;animation:t 2s ease-in-out infinite}`
    );
  }

  function bunny() {
    const ear = (tilt, fold) =>
      `<g transform='rotate(${tilt})'><path d='M-10 4C-14 -20 -10 -44 0 -50C10 -44 14 -20 10 4Z' fill='url(#fur)' stroke='#c9a9b8' stroke-width='1.2'/>` +
      `<path d='M-5 0C-7 -18 -5 -36 0 -42C5 -36 7 -18 5 0Z' fill='#ffc4da'/>` +
      (fold ? `<path d='M-9 -28C-4 -34 6 -34 10 -28C6 -26 -4 -26 -9 -28Z' fill='#fff' stroke='#c9a9b8' stroke-width='1'/>` : '') +
      `</g>`;
    return svg(
      `<defs><linearGradient id='fur' x1='0' y1='0' x2='1' y2='0'><stop offset='0' stop-color='#ffffff'/><stop offset='1' stop-color='#efe6ea'/></linearGradient></defs>` +
        place(-26, 70, ear(-8, false), 0, 0.78) + place(26, 70, ear(10, true), 0, 0.78) +
        ring(74, '#f6e1ea', 7) + ring(74, '#fff', 2, "stroke-dasharray='1 8' stroke-linecap='round'") + ring(70.6, '#c9a9b8', 1.1) +
        `<g transform='translate(100 176)'><circle r='7' fill='#fff' stroke='#c9a9b8'/><circle cx='-6' cy='-4' r='4' fill='#fff' stroke='#c9a9b8'/><circle cx='6' cy='-4' r='4' fill='#fff' stroke='#c9a9b8'/></g>`
    );
  }

  function candy() {
    const lolly =
      `<g transform='translate(170 160)'><path d='M0 0L14 16' stroke='#f5f5f5' stroke-width='3' stroke-linecap='round'/>` +
      `<circle r='12' fill='#ff6fa8'/><path d='M0 0m-9 0a9 9 0 1 0 9 -9a6 6 0 1 0 -6 6a3 3 0 1 0 3 -3' fill='none' stroke='#fff' stroke-width='2.2'/></g>`;
    const wrap = (c) =>
      `<path d='M-11 -5L-6 0L-11 5Z' fill='${c}'/><path d='M11 -5L6 0L11 5Z' fill='${c}'/><ellipse rx='7' ry='5' fill='${c}'/><ellipse cx='-2' cy='-2' rx='3' ry='1.4' fill='#fff' opacity='.6'/>`;
    return svg(
      ring(76, '#ffffff', 9) +
        `<g class='r'>${ring(76, '#ff3b5c', 9, "stroke-dasharray='6 6'")}</g>` +
        ring(71.3, '#d81b60', 1) + ring(80.7, '#d81b60', 1) +
        place(-40, 78, wrap('#ffd23f'), 90) + place(40, 78, wrap('#4fc3f7'), 90) + place(220, 78, wrap('#7ee081'), 90) +
        lolly,
      SPIN('r', 30) + spinning('r', 30)
    );
  }

  function bubbles() {
    const rnd = seeded(17);
    let b = '';
    for (let i = 0; i < 14; i++) {
      const a = i * 25.7 + rnd() * 10;
      const [x, y] = at(a, 78 + rnd() * 8);
      const r = r1(3 + rnd() * 6);
      b +=
        `<g class='bu' style='animation-delay:-${r1(rnd() * 3)}s'><circle cx='${x}' cy='${y}' r='${r}' fill='url(#bb)' stroke='url(#ir)' stroke-width='1.1'/>` +
        `<path d='M${r1(x - r * 0.55)} ${r1(y - r * 0.2)}A${r1(r * 0.6)} ${r1(r * 0.6)} 0 0 1 ${r1(x - r * 0.1)} ${r1(y - r * 0.6)}' stroke='#fff' stroke-width='1' fill='none'/></g>`;
    }
    return svg(
      `<defs><radialGradient id='bb' cx='.4' cy='.35'><stop offset='0' stop-color='#ffffff' stop-opacity='.05'/><stop offset='.8' stop-color='#bfefff' stop-opacity='.25'/><stop offset='1' stop-color='#ffffff' stop-opacity='.6'/></radialGradient>` +
        `<linearGradient id='ir' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#ff9ad5'/><stop offset='.5' stop-color='#8fe3ff'/><stop offset='1' stop-color='#c3ff9a'/></linearGradient></defs>` +
        ring(74, '#8fe3ff', 3, "opacity='.8'") + ring(74, 'url(#ir)', 1.2) + b,
      `@keyframes bu{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}.bu{animation:bu 3s ease-in-out infinite}`
    );
  }

  function pixels() {
    const S = 6;
    let px = '';
    for (let y = 0; y < 200; y += S) {
      for (let x = 0; x < 200; x += S) {
        const d = Math.hypot(x + S / 2 - 100, y + S / 2 - 100);
        if (d < 71 || d > 85) continue;
        const c = d < 74.5 ? '#1b5e20' : d < 78 ? '#43c35b' : d < 81.5 ? '#9cf06b' : '#1b5e20';
        px += `<rect x='${x}' y='${y}' width='${S}' height='${S}' fill='${c}'/>`;
      }
    }
    const heart = [
      '.XX.XX.',
      'XXXXXXX',
      'XXXXXXX',
      '.XXXXX.',
      '..XXX..',
      '...X...',
    ];
    let h = '';
    heart.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === 'X') h += `<rect x='${i * 3}' y='${j * 3}' width='3' height='3' fill='${j < 2 && i > 0 && i < 3 ? '#ff8aa5' : '#ff2d55'}'/>`;
    }));
    return svg(
      `<g shape-rendering='crispEdges'>${px}<g transform='translate(150 154)' class='hb'>${h}</g></g>`,
      `@keyframes hb{0%,100%{opacity:1}50%{opacity:.35}}.hb{animation:hb 1.2s steps(2) infinite}`
    );
  }

  function music() {
    const note = (c) =>
      `<ellipse cx='0' cy='0' rx='4.2' ry='3.2' transform='rotate(-20)' fill='${c}'/><path d='M3.6 -1V-16C7 -14 9 -12 8 -8' fill='none' stroke='${c}' stroke-width='1.6' stroke-linecap='round'/>`;
    const pair = (c) =>
      `<ellipse cx='-6' cy='2' rx='4' ry='3' transform='rotate(-20 -6 2)' fill='${c}'/><ellipse cx='6' cy='0' rx='4' ry='3' transform='rotate(-20 6 0)' fill='${c}'/>` +
      `<path d='M-2.5 1V-14L9.5 -16V-1' fill='none' stroke='${c}' stroke-width='1.6'/><path d='M-2.5 -14L9.5 -16' stroke='${c}' stroke-width='3'/>`;
    let notes = '';
    const cs = ['#ff4d9d', '#8b5cf6', '#22c3ee', '#ffb020'];
    for (let k = 0; k < 6; k++) notes += place(k * 60 + 20, 85, k % 2 ? pair(cs[k % 4]) : note(cs[k % 4]), -(k * 60 + 20), 0.9);
    let staff = '';
    for (const d of [73, 75.5, 78, 80.5]) staff += ring(d, '#4a3a6a', 0.7);
    return svg(
      ring(76.8, '#1d1630', 10) + staff +
        `<g class='r'>${notes}</g>`,
      SPIN('r', 20) + spinning('r', 20)
    );
  }

  function football() {
    const ball =
      `<g transform='translate(166 162)'><circle r='15' fill='#fff' stroke='#222' stroke-width='1.2'/>` +
      `<path d='M0 -5L4.8 -1.5L3 4H-3L-4.8 -1.5Z' fill='#222'/>` +
      `<path d='M0 -5V-11M4.8 -1.5L10.5 -3.5M3 4L6.5 9.5M-3 4L-6.5 9.5M-4.8 -1.5L-10.5 -3.5' stroke='#222' stroke-width='1'/>` +
      `<path d='M-4 -14L0 -11L4 -14M13 -6L10.5 -3.5L12 1M8 12L6.5 9.5L1 13M-8 12L-6.5 9.5L-1 13M-13 -6L-10.5 -3.5L-12 1' fill='none' stroke='#222' stroke-width='1'/>` +
      `<path d='M-9 -9A13 13 0 0 1 4 -13' stroke='#fff' stroke-width='2' fill='none' opacity='.0'/></g>`;
    let stripes = '';
    for (let a = 0; a < 360; a += 20) stripes += `<path d='${arcPath(a, a + 10, 77)}'/>`;
    return svg(
      ring(77, '#2e8b3a', 11) +
        `<g fill='none' stroke='#3fa84d' stroke-width='11'>${stripes}</g>` +
        ring(71.5, '#ffffff', 1.4) + ring(82.5, '#ffffff', 1.4) +
        `<g class='bl'>${ball}</g>`,
      `@keyframes bl{to{transform:rotate(360deg)}}.bl{transform-origin:166px 162px;animation:bl 6s linear infinite}`
    );
  }

  const GROUPS = [
    { id: 'lux', name: 'יוקרה' },
    { id: 'energy', name: 'אנרגיה' },
    { id: 'nature', name: 'טבע' },
    { id: 'sky', name: 'שמיים' },
    { id: 'fun', name: 'חמוד' },
    { id: 'hobby', name: 'תחביבים' },
  ];
  // ids are saved in profiles: never reuse or renumber one
  const FRAMES = [
    { id: 1, group: 'lux', name: 'זהב מלכותי', make: royalGold },
    { id: 14, group: 'lux', name: 'כסף וספירים', make: royalSilver },
    { id: 15, group: 'lux', name: 'יהלומים', make: diamonds },
    { id: 2, group: 'lux', name: 'עלי דפנה', make: laurel },
    { id: 3, group: 'lux', name: 'כתר', make: crown },
    { id: 25, group: 'lux', name: 'כוכבי זהב', make: goldStars },
    { id: 4, group: 'energy', name: 'להבות', make: fire },
    { id: 17, group: 'energy', name: 'אש כחולה', make: blueFire },
    { id: 16, group: 'energy', name: 'ברקים', make: lightning },
    { id: 6, group: 'energy', name: 'ניאון', make: neon },
    { id: 7, group: 'energy', name: 'סייבר', make: cyber },
    { id: 18, group: 'energy', name: 'גיימר', make: gamer },
    { id: 5, group: 'nature', name: 'קריסטלי קרח', make: ice },
    { id: 11, group: 'nature', name: 'פריחת דובדבן', make: sakura },
    { id: 19, group: 'nature', name: 'זר פרחים', make: flowerCrown },
    { id: 23, group: 'nature', name: 'ורדים', make: roses },
    { id: 20, group: 'nature', name: 'עלי סתיו', make: autumn },
    { id: 21, group: 'nature', name: 'גלי ים', make: ocean },
    { id: 22, group: 'nature', name: 'פרפרים', make: butterflies },
    { id: 24, group: 'sky', name: 'ירח וכוכבים', make: moonStars },
    { id: 8, group: 'sky', name: 'מסלול', make: orbit },
    { id: 9, group: 'sky', name: 'גלקסיה', make: galaxy },
    { id: 10, group: 'fun', name: 'קשת', make: rainbow },
    { id: 12, group: 'fun', name: 'לבבות', make: hearts },
    { id: 13, group: 'fun', name: 'אוזני חתול', make: catEars },
    { id: 28, group: 'fun', name: 'אוזני ארנב', make: bunny },
    { id: 26, group: 'fun', name: 'הילה', make: halo },
    { id: 27, group: 'fun', name: 'קרני שטן', make: devil },
    { id: 29, group: 'fun', name: 'סוכריות', make: candy },
    { id: 30, group: 'fun', name: 'בועות', make: bubbles },
    { id: 31, group: 'hobby', name: 'פיקסלים', make: pixels },
    { id: 32, group: 'hobby', name: 'מוזיקה', make: music },
    { id: 33, group: 'hobby', name: 'כדורגל', make: football },
  ];
  const list = FRAMES.map((f) => ({ id: f.id, group: f.group, name: f.name, css: f.make() }));
  const byIdMap = new Map(list.map((f) => [f.id, f]));
  const frameById = (id) => byIdMap.get(Number(id)) || null;

  // ------------------------------------------------------- name styles ---

  // Gradients for the name; they shimmer slowly (still for reduced motion).
  const NAME_GRADS = [
    { id: 1, name: 'זהב', stops: ['#8a5a12', '#c8922a', '#e8bd55', '#c8922a', '#8a5a12'] },
    { id: 2, name: 'קשת', stops: ['#ff5f6d', '#ffa63d', '#2ecc71', '#3fa9f5', '#b06ab3', '#ff5f6d'] },
    { id: 3, name: 'אש', stops: ['#d31027', '#ff512f', '#f09819', '#ff512f', '#d31027'] },
    { id: 4, name: 'אוקיינוס', stops: ['#0052d4', '#00a3ff', '#38d6c4', '#00a3ff', '#0052d4'] },
    { id: 5, name: 'שקיעה', stops: ['#c2185b', '#f857a6', '#ff8a5c', '#f857a6', '#c2185b'] },
    { id: 6, name: 'ניאון', stops: ['#00b8d9', '#d52bd6', '#00b8d9'] },
    { id: 7, name: 'אורורה', stops: ['#11b981', '#3fa9f5', '#8b5cf6', '#3fa9f5', '#11b981'] },
    { id: 8, name: 'סגלגל', stops: ['#6a11cb', '#c13ed1', '#f857a6', '#c13ed1', '#6a11cb'] },
    { id: 9, name: 'יער', stops: ['#0b7a5a', '#25b46a', '#8bd346', '#25b46a', '#0b7a5a'] },
    { id: 10, name: 'כסף', stops: ['#4b5560', '#8996a3', '#c0c9d1', '#8996a3', '#4b5560'] },
    { id: 11, name: 'מנטה', stops: ['#0e9f84', '#2fd39a', '#7be3b9', '#2fd39a', '#0e9f84'] },
    { id: 12, name: 'מסטיק', stops: ['#ff5fa2', '#c86dd7', '#6fa8ff', '#c86dd7', '#ff5fa2'] },
    { id: 13, name: 'לבה', stops: ['#8a0f0f', '#e0301e', '#ff8c1a', '#e0301e', '#8a0f0f'] },
    { id: 14, name: 'קרח', stops: ['#2a6fdb', '#48b6f0', '#8fd6f2', '#48b6f0', '#2a6fdb'] },
    { id: 15, name: 'חלל', stops: ['#2b2694', '#6a3fd8', '#d04ed6', '#6a3fd8', '#2b2694'] },
    { id: 16, name: 'דבש', stops: ['#b86e00', '#f0a202', '#ffc94d', '#f0a202', '#b86e00'] },
    { id: 17, name: 'פטל', stops: ['#8e0e3c', '#e0245e', '#ff6b8b', '#e0245e', '#8e0e3c'] },
    { id: 18, name: 'טורקיז', stops: ['#006d77', '#00a6a6', '#3fd1c8', '#00a6a6', '#006d77'] },
    { id: 19, name: 'זהב ורוד', stops: ['#a8606b', '#d98f8c', '#efb9a6', '#d98f8c', '#a8606b'] },
    { id: 20, name: 'חשמל', stops: ['#1e3cff', '#00b2ff', '#e6c800', '#00b2ff', '#1e3cff'] },
    { id: 21, name: 'שחר', stops: ['#ff6a4d', '#f99a5b', '#b56cd0', '#f99a5b', '#ff6a4d'] },
    { id: 22, name: 'ברונזה', stops: ['#6b3e16', '#b0773b', '#dca066', '#b0773b', '#6b3e16'] },
    { id: 23, name: 'לילה', stops: ['#1d2b4a', '#3d5f91', '#7f8fd6', '#3d5f91', '#1d2b4a'] },
    { id: 24, name: 'אבטיח', stops: ['#2e9d4a', '#ff4d6d', '#ff8fa3', '#ff4d6d', '#2e9d4a'] },
  ];
  const gradById = (id) => NAME_GRADS.find((g) => g.id === Number(id)) || null;
  const gradCss = (g) => `linear-gradient(90deg, ${g.stops.join(', ')})`;

  const api = { list, GROUPS, frameById, NAME_GRADS, gradById, gradCss };
  root.StipsProfileFrames = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
