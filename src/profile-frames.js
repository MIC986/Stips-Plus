/*
 * Stips++ — picture frames (drawn around the profile picture) and name styles.
 *
 * Each frame is one small SVG drawn here, a few with a slow, quiet movement
 * inside (which stops for anyone whose system asks for less motion). Nothing
 * is downloaded. As with backgrounds, each frame has a fixed number that is
 * what gets saved, so numbers are never reused: a frame drawn better in a new
 * version keeps its number, and whoever chose it sees the new drawing.
 *
 * Frame drawing space: 200 x 200, the picture is the circle of radius 70 in
 * the middle, so the frame is drawn 200/140 times the picture's size.
 *
 * One design language for all of them: a band of about 3–7 units around the
 * picture, fine edges, light from the top left, ornaments small and few.
 */
(function (root) {
  'use strict';

  if (root.StipsProfileFrames) return;

  const r1 = (n) => Math.round(n * 10) / 10;
  const rad = (deg) => (deg * Math.PI) / 180;
  /** Point at angle (degrees, 0 = top, clockwise) and distance from the center. */
  const at = (deg, d) => [r1(100 + d * Math.sin(rad(deg))), r1(100 - d * Math.cos(rad(deg)))];

  const STILL = '@media (prefers-reduced-motion: reduce){*{animation:none!important}}';
  const SPIN = (name, s, dir = 1) => `@keyframes ${name}{to{transform:rotate(${dir * 360}deg)}}.${name}{transform-origin:100px 100px;animation:${name} ${s}s linear infinite}`;

  function svg(body, css = '') {
    const s =
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200' width='200' height='200'>` +
      (css ? `<style>${css}${STILL}</style>` : '') +
      body +
      `</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
  }

  // A fixed random sequence, so a frame looks the same everywhere.
  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ----------------------------------------------------------- paint kit ---

  const stopsOf = (list) => list.map(([o, c, a]) => `<stop offset='${o}' stop-color='${c}'${a != null ? ` stop-opacity='${a}'` : ''}/>`).join('');
  const lin = (id, list, x1 = 0, y1 = 0, x2 = 1, y2 = 1) => `<linearGradient id='${id}' x1='${x1}' y1='${y1}' x2='${x2}' y2='${y2}'>${stopsOf(list)}</linearGradient>`;
  const radial = (id, list, cx = 0.5, cy = 0.5, r = 0.5) => `<radialGradient id='${id}' cx='${cx}' cy='${cy}' r='${r}'>${stopsOf(list)}</radialGradient>`;
  /** A gradient in the frame's own space, centered on the picture: offset = distance / 100. */
  const around = (id, list) => `<radialGradient id='${id}' gradientUnits='userSpaceOnUse' cx='100' cy='100' r='100'>${stopsOf(list)}</radialGradient>`;
  const blur = (id, sd) => `<filter id='${id}' x='-50%' y='-50%' width='200%' height='200%'><feGaussianBlur stdDeviation='${sd}'/></filter>`;
  const SHADOW = `<filter id='ds' x='-30%' y='-30%' width='160%' height='160%'><feDropShadow dx='0' dy='.8' stdDeviation='.9' flood-color='#000' flood-opacity='.35'/></filter>`;
  const defs = (...d) => `<defs>${d.join('')}</defs>`;

  const ring = (r, color, w, extra = '') => `<circle cx='100' cy='100' r='${r}' fill='none' stroke='${color}' stroke-width='${w}' ${extra}/>`;
  /** An arc along the circle of radius d, clockwise from a0 to a1 (degrees). */
  function arc(a0, a1, d) {
    const [x0, y0] = at(a0, d);
    const [x1, y1] = at(a1, d);
    const large = (((a1 - a0) % 360) + 360) % 360 > 180 ? 1 : 0;
    return `M${x0} ${y0}A${d} ${d} 0 ${large} 1 ${x1} ${y1}`;
  }
  const near = (a, list, d) => list.some((t) => Math.abs(((((a - t) % 360) + 540) % 360) - 180) < d);
  const place = (a, d, inner, turn = 0, s = 1) => {
    const [x, y] = at(a, d);
    return `<g transform='translate(${x} ${y}) rotate(${r1(turn)})${s !== 1 ? ` scale(${r1(s * 100) / 100})` : ''}'>${inner}</g>`;
  };
  function beads(n, d, r, fill, op = 1, skip = null) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const a = (i * 360) / n;
      if (skip && skip(a)) continue;
      const [x, y] = at(a, d);
      s += `<circle cx='${x}' cy='${y}' r='${r}'/>`;
    }
    return `<g fill='${fill}'${op < 1 ? ` opacity='${op}'` : ''}>${s}</g>`;
  }
  /** A closed wavy circle: radius r + amp * sin(k * angle + phase). */
  function wavy(r, amp, k, phase = 0, step = 2) {
    let d = '';
    for (let a = 0; a < 360; a += step) {
      const [x, y] = at(a, r + amp * Math.sin(rad(a * k) + phase));
      d += (a ? 'L' : 'M') + x + ' ' + y;
    }
    return d + 'Z';
  }
  /** A whole circle as a path (to cut the middle out of a shape). */
  const circlePath = (r) => `M100 ${r1(100 - r)}A${r} ${r} 0 1 1 100 ${r1(100 + r)}A${r} ${r} 0 1 1 100 ${r1(100 - r)}Z`;
  /** Five-point star. */
  function star(x, y, R, turn = 0) {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = rad(turn + i * 36);
      const r = i % 2 ? R * 0.45 : R;
      d += (i ? 'L' : 'M') + r1(x + r * Math.sin(a)) + ' ' + r1(y - r * Math.cos(a));
    }
    return d + 'Z';
  }
  /** Four-point sparkle. */
  const sparkle = (x, y, s, fill, cls = '') =>
    `<path${cls ? ` class='${cls}'` : ''} d='M${x} ${r1(y - s)}Q${r1(x + s * 0.15)} ${r1(y - s * 0.15)} ${r1(x + s)} ${y}Q${r1(x + s * 0.15)} ${r1(y + s * 0.15)} ${x} ${r1(y + s)}` +
    `Q${r1(x - s * 0.15)} ${r1(y + s * 0.15)} ${r1(x - s)} ${y}Q${r1(x - s * 0.15)} ${r1(y - s * 0.15)} ${x} ${r1(y - s)}Z' fill='${fill}'/>`;
  const TWINKLE =
    `@keyframes tw{0%,100%{opacity:.3;transform:scale(.7)}50%{opacity:1;transform:scale(1)}}` +
    `.tw{transform-box:fill-box;transform-origin:center;animation:tw 3.6s ease-in-out infinite}.tw2{animation-delay:-1.8s}.tw3{animation-delay:-.9s}`;
  const HEART = `M0 3.4C-6.2 -1 -4.4 -7 0 -4.1C4.4 -7 6.2 -1 0 3.4Z`;

  // metals: light from the top left
  const METALS = {
    gold: { s: [[0, '#fff2c2'], [0.26, '#ddaa45'], [0.5, '#fbe5a0'], [0.76, '#a9761f'], [1, '#e8c56d']], edge: '#7a5413' },
    silver: { s: [[0, '#ffffff'], [0.26, '#b0bac4'], [0.5, '#f4f7f9'], [0.76, '#7a8590'], [1, '#d9e0e6']], edge: '#4f5963' },
    rose: { s: [[0, '#ffe6db'], [0.26, '#d79a88'], [0.5, '#f9d8cb'], [0.76, '#a8645b'], [1, '#e8b6a6']], edge: '#7d413b' },
    black: { s: [[0, '#62666d'], [0.3, '#1f2124'], [0.55, '#3b3e43'], [0.8, '#111214'], [1, '#2d2f33']], edge: '#000000' },
  };
  const metal = (kind, id = 'm') => lin(id, METALS[kind].s);
  /** A metal band: a soft shadow under it, the metal, fine edges, a light on its top left. */
  function band(r, w, kind, shadow = true) {
    const e = METALS[kind].edge;
    return (
      (shadow ? ring(r, '#000', w + 1.4, `stroke-opacity='.3' filter='url(#bs)'`) : '') +
      ring(r, 'url(#m)', w) +
      ring(r1(r - w / 2), e, 0.6, `stroke-opacity='.75'`) +
      ring(r1(r + w / 2), e, 0.6, `stroke-opacity='.75'`) +
      `<path d='${arc(292, 338, r)}' fill='none' stroke='#fff' stroke-opacity='.6' stroke-width='${r1(Math.max(0.8, w * 0.3))}' stroke-linecap='round'/>`
    );
  }
  const BAND_DEFS = blur('bs', 1.1);
  /** A slow light running round a band. */
  const shine = (r, w) =>
    `<circle class='sh' cx='100' cy='100' r='${r}' fill='none' stroke='#fff' stroke-width='${w}' stroke-dasharray='20 ${Math.ceil(2 * Math.PI * r)}' stroke-linecap='round' opacity='.5' filter='url(#sf)'/>`;
  const SHINE_DEFS = blur('sf', 1.4);
  /** A round stone in a bezel of the metal #m (needs the stone's gradient #st). */
  function gem(x, y, s, edge, stone = 'st') {
    const k = r1(s * 0.4);
    return (
      `<g transform='translate(${x} ${y})'>` +
      `<circle r='${r1(s + 1.7)}' fill='url(#m)' stroke='${edge}' stroke-width='.6' filter='url(#ds)'/>` +
      `<circle r='${s}' fill='url(#${stone})'/>` +
      `<path d='M0 ${-s}L${k} ${-k}L${s} 0L${k} ${k}L0 ${s}L${-k} ${k}L${-s} 0L${-k} ${-k}Z' fill='none' stroke='#fff' stroke-opacity='.35' stroke-width='.5'/>` +
      `<ellipse cx='${r1(-s * 0.33)}' cy='${r1(-s * 0.38)}' rx='${r1(s * 0.32)}' ry='${r1(s * 0.19)}' transform='rotate(-35 ${r1(-s * 0.33)} ${r1(-s * 0.38)})' fill='#fff' opacity='.8'/></g>`
    );
  }
  const stone = (hi, mid, lo, id = 'st') => radial(id, [[0, hi], [0.55, mid], [1, lo]], 0.38, 0.32, 0.7);
  /** A smooth gradient around the ring: n arcs, each blending one color into the next. */
  function colorWheel(r, w, colors, id = 'cw') {
    let d = '';
    let s = '';
    const n = colors.length;
    for (let i = 0; i < n; i++) {
      const a0 = (i * 360) / n;
      const a1 = ((i + 1) * 360) / n;
      const [x0, y0] = at(a0, r);
      const [x1, y1] = at(a1, r);
      d += `<linearGradient id='${id}${i}' gradientUnits='userSpaceOnUse' x1='${x0}' y1='${y0}' x2='${x1}' y2='${y1}'><stop offset='0' stop-color='${colors[i]}'/><stop offset='1' stop-color='${colors[(i + 1) % n]}'/></linearGradient>`;
      s += `<path d='${arc(a0, a1 + 0.8, r)}' fill='none' stroke='url(#${id}${i})' stroke-width='${w}'/>`;
    }
    return { defs: d, body: s };
  }

  // ------------------------------------------------------------ classic ---

  /** A plain ring of metal. */
  const plainMetal = (kind) => () => svg(defs(metal(kind), BAND_DEFS) + band(75.5, 3.6, kind));

  function matteBlack() {
    return svg(defs(metal('black'), BAND_DEFS) + band(75.5, 5, 'black') + ring(72.6, '#d9b45a', 0.7, `stroke-opacity='.9'`));
  }

  function cleanWhite() {
    return svg(
      defs(`<filter id='w' x='-20%' y='-20%' width='140%' height='140%'><feDropShadow dx='0' dy='1' stdDeviation='1.3' flood-color='#000' flood-opacity='.3'/></filter>`) +
        ring(75.5, '#ffffff', 5, `filter='url(#w)'`) +
        ring(73, '#e3e6ea', 0.6)
    );
  }

  function doubleLine() {
    return svg(defs(lin('g', [[0, '#9fb3c8'], [1, '#5f7389']])) + ring(72.8, 'url(#g)', 1.6) + ring(79.2, 'url(#g)', 1.6));
  }

  function dotted() {
    return svg(ring(72.8, '#09c286', 1.1) + beads(40, 78.5, 1.7, '#09c286'));
  }

  function dashed() {
    return svg(
      ring(72.6, '#09c286', 0.8, `stroke-opacity='.55'`) +
        `<g class='dr'>${ring(77, '#09c286', 2.6, `stroke-dasharray='9.2 6' stroke-linecap='round'`)}</g>`,
      SPIN('dr', 40)
    );
  }

  /** A ring in a gradient of two or three colors. */
  const gradientRing = (stops) => () =>
    svg(defs(lin('g', stops), blur('b', 2.2)) + ring(75.5, 'url(#g)', 7, `opacity='.35' filter='url(#b)'`) + ring(75.5, 'url(#g)', 4.6));

  // ---------------------------------------------------------------- lux ---

  /** A metal band with a fine row of beads and a stone at the top (and small ones at the sides). */
  function regal(kind, gemColors, sides = true) {
    const e = METALS[kind].edge;
    const stones = gem(...at(0, 76), 6.2, e) + (sides ? gem(...at(90, 76), 3.4, e) + gem(...at(180, 76), 3.4, e) + gem(...at(270, 76), 3.4, e) : '');
    return svg(
      defs(metal(kind), stone(...gemColors), BAND_DEFS, SHINE_DEFS, SHADOW) +
        band(76, 6.6, kind) +
        beads(90, 76, 0.7, e, 0.55, (a) => near(a, [0], 11) || (sides && near(a, [90, 180, 270], 7))) +
        shine(76, 4.5) +
        stones,
      SPIN('sh', 10)
    );
  }
  const royalGold = () => regal('gold', ['#ff9aaa', '#d0103a', '#6d0020']);
  const royalSilver = () => regal('silver', ['#b4dcff', '#1d5fd8', '#0b2a6e']);
  function emeralds() {
    const e = METALS.gold.edge;
    return svg(
      defs(metal('gold'), stone('#b8ffd9', '#0d9a5c', '#03452a'), BAND_DEFS, SHINE_DEFS, SHADOW) +
        band(76, 6, 'gold') +
        beads(90, 76, 0.7, e, 0.55, (a) => near(a, [0, 120, 240], 10)) +
        shine(76, 4) +
        gem(...at(0, 76), 6, e) + gem(...at(120, 76), 4.2, e) + gem(...at(240, 76), 4.2, e),
      SPIN('sh', 10)
    );
  }

  function diamonds() {
    let stones = '';
    for (let i = -5; i <= 5; i++) {
      const [x, y] = at(180 + i * 12.5, 76.5);
      stones += gem(x, y, r1(4.5 - Math.abs(i) * 0.3), METALS.silver.edge);
    }
    return svg(
      defs(metal('silver'), stone('#ffffff', '#e3f1ff', '#8fb0d6'), BAND_DEFS, SHADOW) +
        band(76.5, 3.4, 'silver') +
        stones +
        `<g stroke='#9db8d6' stroke-width='.4'>` +
        sparkle(...at(150, 90), 3.4, '#fff', 'tw') +
        sparkle(...at(214, 91), 2.6, '#fff', 'tw tw2') +
        `</g>`,
      TWINKLE
    );
  }

  function pearls() {
    return svg(
      defs(radial('p', [[0, '#ffffff'], [0.55, '#f1ece3'], [1, '#b9ae9d']], 0.36, 0.3, 0.75), metal('gold'), SHADOW) +
        ring(77, '#c9a24d', 0.8) +
        `<g filter='url(#ds)'>${beads(36, 77, 3.35, 'url(#p)', 1, (a) => near(a, [180], 4))}</g>` +
        `<g transform='translate(100 177)' filter='url(#ds)'><rect x='-4.6' y='-3.2' width='9.2' height='6.4' rx='2' fill='url(#m)' stroke='#7a5413' stroke-width='.6'/></g>`
    );
  }

  function laurel() {
    const LEAF =
      `<path d='M0 0C5 -5 14 -6 21 0C14 6 5 5 0 0Z' fill='url(#lf)' stroke='#7a5413' stroke-width='.5'/>` +
      `<path d='M1.5 0H18' stroke='#fff6d0' stroke-width='.5' opacity='.75'/>`;
    let out = '';
    for (const side of [1, -1]) {
      const N = 11;
      const pts = [];
      for (let i = 0; i <= N; i++) pts.push(at(180 + side * (8 + i * 13), 79));
      out += `<path d='M${pts.map((p) => p.join(' ')).join('L')}' fill='none' stroke='#a37a2a' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'/>`;
      for (let i = 0; i < N; i++) {
        const a = 180 + side * (12 + i * 13);
        const s = 1 - i * 0.03;
        const tan = side === 1 ? a : a + 180;
        out += place(a, 79, LEAF, tan - side * 34, s);
        out += place(a + side * 5, 79, LEAF, tan + side * 30, s * 0.9);
      }
      out += place(180 + side * (12 + N * 13), 79, LEAF, side === 1 ? 180 + side * (12 + N * 13) : side * (12 + N * 13), 0.75);
    }
    return svg(
      defs(metal('gold'), lin('lf', [[0, '#b8862a'], [0.45, '#f6d77a'], [1, '#d4a03d']], 0, 0, 1, 0), SHADOW) +
        ring(72.6, 'url(#m)', 1.6) +
        `<g filter='url(#ds)'>${out}` +
        // a small gold knot where the branches meet
        `<g transform='translate(100 179)'><path d='M-1.5 1L-6 9L-3.2 8.2L-2 11L1.8 2Z M1.5 1L6 9L3.2 8.2L2 11L-1.8 2Z' fill='url(#m)' stroke='#7a5413' stroke-width='.5'/>` +
        `<ellipse rx='3.2' ry='3.6' fill='url(#m)' stroke='#7a5413' stroke-width='.6'/></g></g>`
    );
  }

  function crown() {
    const e = METALS.gold.edge;
    return svg(
      defs(metal('gold'), BAND_DEFS, SHADOW, stone('#ff9aaa', '#d0103a', '#6d0020'), stone('#b4dcff', '#1d5fd8', '#0b2a6e', 'sb')) +
        band(75.5, 3.6, 'gold') +
        `<g filter='url(#ds)'>` +
        `<path d='M78 29L76.5 12.5L88.5 20.5L100 5.5L111.5 20.5L123.5 12.5L122 29Z' fill='url(#m)' stroke='${e}' stroke-width='.7' stroke-linejoin='round'/>` +
        `<rect x='77.5' y='24' width='45' height='6.4' rx='1.6' fill='url(#m)' stroke='${e}' stroke-width='.7'/>` +
        `<g fill='url(#m)' stroke='${e}' stroke-width='.6'><circle cx='76.5' cy='11.5' r='2.4'/><circle cx='100' cy='4.6' r='2.6'/><circle cx='123.5' cy='11.5' r='2.4'/></g>` +
        `<circle cx='100' cy='27.2' r='2.2' fill='url(#st)'/><circle cx='88' cy='27.2' r='1.6' fill='url(#sb)'/><circle cx='112' cy='27.2' r='1.6' fill='url(#sb)'/>` +
        `<path d='M80 25.5H120' stroke='#fff' stroke-opacity='.5' stroke-width='.6'/></g>`
    );
  }

  function goldStars() {
    const e = METALS.gold.edge;
    let stars = '';
    [[-46, 4.4], [-23, 5.8], [0, 7.6], [23, 5.8], [46, 4.4]].forEach(([a, s]) => {
      const [x, y] = at(a, 80);
      stars += `<path d='${star(x, y, s, a)}' fill='url(#m)' stroke='${e}' stroke-width='.6' stroke-linejoin='round'/>`;
    });
    return svg(
      defs(metal('gold'), BAND_DEFS, SHADOW) +
        band(75.5, 3.2, 'gold') +
        `<g filter='url(#ds)'>${stars}</g>` +
        sparkle(...at(64, 88), 2.6, '#ffe7a3', 'tw') +
        sparkle(...at(-66, 89), 2.2, '#ffe7a3', 'tw tw2'),
      TWINKLE
    );
  }

  function lace() {
    let scallops = '';
    let holes = '';
    const N = 30;
    for (let i = 0; i < N; i++) {
      const a0 = (i * 360) / N;
      const a1 = ((i + 1) * 360) / N;
      const [x0, y0] = at(a0, 80);
      const [x1, y1] = at(a1, 80);
      const r = r1(Math.hypot(x1 - x0, y1 - y0) * 0.56);
      scallops += (i ? '' : `M${x0} ${y0}`) + `A${r} ${r} 0 0 1 ${x1} ${y1}`;
      const [hx, hy] = at((a0 + a1) / 2, 83.2);
      holes += `<circle cx='${hx}' cy='${hy}' r='1.25'/>`;
    }
    const inner = circlePath(76);
    return svg(
      defs(`<filter id='w' x='-20%' y='-20%' width='140%' height='140%'><feDropShadow dx='0' dy='.8' stdDeviation='1' flood-color='#000' flood-opacity='.28'/></filter>`) +
        `<path d='${scallops}Z ${inner}' fill='#ffffff' fill-rule='evenodd' stroke='#d8d0c2' stroke-width='.6' filter='url(#w)'/>` +
        `<g fill='none' stroke='#cfc5b4' stroke-width='.5'>${holes}</g>` +
        ring(75, '#ffffff', 5, `filter='url(#w)'`) +
        ring(75, '#cfc5b4', 0.6, `stroke-dasharray='1.4 2'`)
    );
  }

  // ------------------------------------------------------------- energy ---

  /** One flame tongue, standing out from the ring at angle a. */
  const tongue = (a, d, h, w, fill) => {
    const [x, y] = at(a, d);
    return (
      `<path transform='translate(${x} ${y}) rotate(${r1(a)})' d='M${r1(-w)} 0C${r1(-w * 1.05)} ${r1(-h * 0.42)} ${r1(-w * 0.35)} ${r1(-h * 0.55)} ${r1(-w * 0.2)} ${r1(-h * 0.78)}` +
      `C${r1(-w * 0.1)} ${r1(-h * 0.9)} ${r1(w * 0.15)} ${r1(-h * 0.93)} ${r1(w * 0.45)} ${r1(-h)}C${r1(w * 0.2)} ${r1(-h * 0.78)} ${r1(w * 0.95)} ${r1(-h * 0.6)} ${r1(w)} ${r1(-h * 0.22)}L${r1(w)} 0Z' fill='${fill}'/>`
    );
  };
  function flames(c) {
    const rnd = seeded(7);
    let back = '';
    let mid = '';
    let front = '';
    const N = 26;
    for (let i = 0; i < N; i++) {
      const a = (i * 360) / N + (rnd() - 0.5) * 4;
      const up = (Math.cos(rad(a)) + 1) / 2; // taller at the top, as fire rises
      const h = 12 + 10 * up + rnd() * 4;
      back += tongue(a, 73, h, 8 + rnd() * 1.5, 'url(#fo)');
      mid += tongue(a + 180 / N, 73, h * 0.72, 6.4, 'url(#fm)');
      front += tongue(a + 90 / N, 73, h * 0.42, 4.6, 'url(#fi)');
    }
    return svg(
      defs(
        around('fo', [[0.72, c.o[0]], [0.84, c.o[1]], [0.96, c.o[2], 0.85]]),
        around('fm', [[0.72, c.i[2]], [0.84, c.o[0]], [0.92, c.o[1], 0.9]]),
        around('fi', [[0.72, c.i[0]], [0.79, c.i[1]], [0.84, c.i[2]]]),
        blur('g', 3)
      ) +
        ring(77, c.glow, 9, `opacity='.4' filter='url(#g)'`) +
        `<g class='f1'>${back}</g><g class='f2'>${mid}</g><g class='f1'>${front}</g>` +
        ring(73.2, c.ring, 3) +
        ring(71.6, c.edge, 0.7),
      `@keyframes f1{to{transform:scale(1.022) rotate(1.2deg)}}@keyframes f2{to{transform:scale(1.03) rotate(-1.4deg)}}` +
        `.f1,.f2{transform-origin:100px 100px;animation:f1 1.9s ease-in-out infinite alternate}.f2{animation-name:f2;animation-duration:1.4s}`
    );
  }
  const fire = () => flames({ o: ['#ffb02e', '#f2551d', '#a3140f'], i: ['#fff8d6', '#ffd65a', '#ff9a1f'], glow: '#ff6a1f', ring: '#ffb347', edge: '#7a1d00' });
  const blueFire = () => flames({ o: ['#59d6ff', '#2a6bff', '#2a10a8'], i: ['#ffffff', '#b8f2ff', '#4fd3ff'], glow: '#2f7bff', ring: '#8adcff', edge: '#0a1f6b' });

  function lightning() {
    const rnd = seeded(16);
    let bolts = '';
    for (const [a0, a1] of [[8, 74], [128, 186], [246, 312]]) {
      const pts = [];
      for (let a = a0; a <= a1; a += 4) pts.push(at(a, 75.5 + (rnd() - 0.5) * 7));
      const mid = pts[Math.floor(pts.length / 2)];
      const [fx, fy] = at((a0 + a1) / 2 + 6, 89);
      bolts += `<path d='M${pts.map((p) => p.join(' ')).join('L')}M${mid.join(' ')}L${fx} ${fy}'/>`;
    }
    return svg(
      defs(blur('g', 2.4)) +
        ring(75.5, '#3d8bff', 6, `opacity='.45' filter='url(#g)'`) +
        ring(75.5, '#e6f4ff', 1.3) +
        `<g class='z' fill='none' stroke-linejoin='round' stroke-linecap='round'><g stroke='#5aa9ff' stroke-width='4' opacity='.7' filter='url(#g)'>${bolts}</g><g stroke='#ffffff' stroke-width='1.2'>${bolts}</g></g>`,
      `@keyframes z{0%,100%{opacity:1}46%{opacity:1}50%{opacity:.3}54%{opacity:1}58%{opacity:.55}62%{opacity:1}}.z{animation:z 4.5s ease-in-out infinite}`
    );
  }

  function neon() {
    const c1 = Math.ceil(2 * Math.PI * 79);
    const c2 = Math.ceil(2 * Math.PI * 73);
    return svg(
      defs(blur('g', 2.6)) +
        ring(79, '#ff3fd0', 5, `opacity='.65' filter='url(#g)' stroke-dasharray='${c1 - 10} 10' stroke-dashoffset='-40'`) +
        ring(79, '#ffd8f6', 1.7, `stroke-dasharray='${c1 - 10} 10' stroke-dashoffset='-40' stroke-linecap='round'`) +
        ring(73, '#19e0ff', 5, `opacity='.65' filter='url(#g)' stroke-dasharray='${c2 - 10} 10' stroke-dashoffset='-250'`) +
        ring(73, '#d6fbff', 1.7, `stroke-dasharray='${c2 - 10} 10' stroke-dashoffset='-250' stroke-linecap='round'`)
    );
  }

  function cyber() {
    let ticks = '';
    for (let a = 0; a < 360; a += 6) {
      const [x0, y0] = at(a, 84);
      const [x1, y1] = at(a, a % 30 ? 86.2 : 88.4);
      ticks += `M${x0} ${y0}L${x1} ${y1}`;
    }
    const arcs = (list, d) => list.map(([a, b]) => `<path d='${arc(a, b, d)}'/>`).join('');
    return svg(
      defs(blur('g', 2)) +
        ring(73.5, '#19d3ff', 4, `opacity='.4' filter='url(#g)'`) +
        ring(73.5, '#19d3ff', 1.2) +
        `<path d='${ticks}' stroke='#19d3ff' stroke-width='.8' opacity='.55'/>` +
        `<g class='c1' fill='none' stroke='#19d3ff' stroke-width='3'>${arcs([[10, 70], [100, 124], [150, 214], [244, 262], [286, 338]], 79)}</g>` +
        `<g class='c2' fill='none' stroke='#ff2bd6' stroke-width='1.6' stroke-linecap='round'>${arcs([[30, 48], [196, 212]], 91)}</g>`,
      SPIN('c1', 30) + SPIN('c2', 22, -1)
    );
  }

  function gamer() {
    const cw = colorWheel(77, 5.6, ['#ff1f5a', '#ff8a00', '#ffd400', '#3ddc4a', '#00cfff', '#3a6bff', '#a23dff', '#ff3fb4']);
    return svg(
      defs(cw.defs, blur('g', 2.6)) +
        `<g class='rg'><g opacity='.5' filter='url(#g)'>${cw.body}</g>${cw.body}</g>` +
        ring(73.8, '#101218', 0.9, `stroke-opacity='.6'`) +
        ring(80.2, '#101218', 0.9, `stroke-opacity='.6'`) +
        // a small controller at the bottom
        `<g transform='translate(100 179)'><rect x='-14' y='-7' width='28' height='14' rx='7' fill='#1b1e26' stroke='#000' stroke-width='.6'/>` +
        `<path d='M-8.6 -1H-6.6V-3H-4.6V-1H-2.6V1H-4.6V3H-6.6V1H-8.6Z' fill='#cfd6e4'/>` +
        `<circle cx='5' cy='-1.6' r='1.5' fill='#3ddc4a'/><circle cx='8.6' cy='1.2' r='1.5' fill='#ff3f6b'/></g>`,
      SPIN('rg', 14)
    );
  }

  function retro() {
    let cuts = '';
    for (let i = 0; i < 6; i++) {
      const y = 112 + i * 13;
      cuts += `<rect x='0' y='${y}' width='200' height='${r1(1.2 + i * 0.9)}' fill='#000'/>`;
    }
    return svg(
      defs(lin('g', [[0, '#ffd23f'], [0.45, '#ff6b5a'], [1, '#c2188e']], 0, 0, 0, 1), `<mask id='k'><rect width='200' height='200' fill='#fff'/>${cuts}</mask>`, blur('b', 2.6)) +
        ring(76, 'url(#g)', 10, `opacity='.35' filter='url(#b)'`) +
        `<g mask='url(#k)'>${ring(76, 'url(#g)', 7)}</g>`
    );
  }

  function glitch() {
    return svg(
      `<g class='gl'>` +
        ring(75.5, '#00e5ff', 2.6, `transform='translate(-1.6 .4)' opacity='.85'`) +
        ring(75.5, '#ff2bd6', 2.6, `transform='translate(1.6 -.4)' opacity='.85'`) +
        ring(75.5, '#ffffff', 1.8) +
        `<rect x='152' y='58' width='12' height='3' fill='#00e5ff'/><rect x='30' y='128' width='16' height='2.4' fill='#ff2bd6'/><rect x='118' y='170' width='9' height='2' fill='#00e5ff'/>` +
        `</g>` +
        ring(75.5, '#1b1b1f', 0.5, `stroke-opacity='.35'`),
      `@keyframes gl{0%,88%,100%{transform:none}90%{transform:translate(1.4px,-.6px)}92%{transform:translate(-1.2px,.6px)}94%{transform:none}}.gl{animation:gl 5s steps(1) infinite}`
    );
  }

  // ------------------------------------------------------------- nature ---

  function ice() {
    const shard = (L, w) =>
      `<path d='M${-w} 0L${-w} ${r1(-L + w)}L0 ${-L}L${w} ${r1(-L + w)}L${w} 0Z' fill='url(#cr)' stroke='#6aaedc' stroke-width='.55' stroke-linejoin='round'/>` +
      `<path d='M${r1(-w * 0.35)} ${r1(-w)}V${r1(-L + w * 1.4)}' stroke='#fff' stroke-width='.7' opacity='.8'/>`;
    const cluster = (a, list) => list.map(([off, L, w]) => place(a + off * 0.45, 77, shard(L, w), a + off * 1.6)).join('');
    const flake = (x, y, s) => {
      let d = '';
      for (let i = 0; i < 6; i++) {
        const [px, py] = [r1(x + s * Math.sin(rad(i * 60))), r1(y - s * Math.cos(rad(i * 60)))];
        d += `M${x} ${y}L${px} ${py}`;
      }
      return `<path d='${d}' stroke='#cfeaff' stroke-width='.9' stroke-linecap='round'/>`;
    };
    return svg(
      defs(
        lin('ic', [[0, '#ffffff'], [0.3, '#bfe4ff'], [0.55, '#f2faff'], [0.8, '#8cc7ee'], [1, '#e6f5ff']]),
        lin('cr', [[0, '#ffffff'], [0.5, '#d6eeff'], [1, '#8fcaf0']], 0, 0, 1, 0),
        blur('g', 2.6),
        SHADOW
      ) +
        ring(76, '#bfe8ff', 8, `opacity='.55' filter='url(#g)'`) +
        ring(75.5, 'url(#ic)', 4.4) +
        ring(73.3, '#7fb7de', 0.6) +
        ring(77.7, '#7fb7de', 0.6) +
        `<g filter='url(#ds)'>${cluster(40, [[-18, 10, 2.8], [-9, 16, 3.8], [0, 23, 5], [9, 17, 4], [17, 10, 3]])}${cluster(216, [[-7, 12, 3.2], [3, 15, 3.8], [11, 8, 2.8]])}</g>` +
        `<g stroke='#7fb7de' stroke-width='.4'>${flake(...at(-38, 89), 4.2)}</g>`
    );
  }

  /** A five-petal blossom of size s (needs #pe). */
  function blossom(s, center = '#f7c948', petal = 'url(#pe)', edge = '#e48aa7') {
    let p = '';
    for (let i = 0; i < 5; i++) p += `<path transform='rotate(${i * 72})' d='M0 0C-3.4 -2.4 -4 -6.8 -1.5 -8.6L0 -7.3L1.5 -8.6C4 -6.8 3.4 -2.4 0 0Z'/>`;
    return `<g transform='scale(${r1((s / 8.6) * 100) / 100})'><g fill='${petal}' stroke='${edge}' stroke-width='.5'>${p}</g><circle r='1.9' fill='${center}'/></g>`;
  }
  function sakura() {
    const pts = [];
    for (let a = 200; a <= 338; a += 6) pts.push(at(a, 80.5 + 1.6 * Math.sin(rad(a * 5))));
    let flowers = '';
    [[214, 6.2, 83], [238, 7.6, 80], [263, 6.6, 84], [290, 8, 80.5], [318, 5.8, 83]].forEach(([a, s, d], i) => (flowers += place(a, d, blossom(s), i * 23)));
    let buds = '';
    [[226, 86.5], [276, 86], [306, 77]].forEach(([a, d]) => (buds += place(a, d, `<ellipse rx='1.6' ry='2.4' fill='#ec7c9f'/>`, a)));
    return svg(
      defs(radial('pe', [[0, '#ffffff'], [0.45, '#ffe0ea'], [1, '#f7a8c0']], 0.5, 0.9, 0.9), SHADOW) +
        ring(73.6, '#f6bdd0', 1.8) +
        `<path d='M${pts.map((p) => p.join(' ')).join('L')}' fill='none' stroke='#6e4a3a' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/>` +
        `<g filter='url(#ds)'>${buds}${flowers}</g>` +
        `<g class='fp'>${place(128, 88, `<path d='M0 0C-2.2 -1.6 -2.6 -4.4 -1 -5.6L0 -4.8L1 -5.6C2.6 -4.4 2.2 -1.6 0 0Z' fill='#f7b6c9'/>`, 30)}</g>`,
      `@keyframes fp{0%{transform:translate(0,-3px);opacity:0}30%,70%{opacity:1}100%{transform:translate(-3px,5px);opacity:0}}.fp{animation:fp 6s ease-in-out infinite}`
    );
  }

  function daisy(s) {
    let p = '';
    for (let i = 0; i < 10; i++) p += `<ellipse transform='rotate(${i * 36})' cy='-4.6' rx='1.5' ry='3.6'/>`;
    return `<g transform='scale(${r1((s / 8) * 100) / 100})'><g fill='#ffffff' stroke='#d6d3cc' stroke-width='.4'>${p}</g><circle r='2.4' fill='#f5c228' stroke='#d49b0f' stroke-width='.4'/></g>`;
  }
  function flowerCrown() {
    const LEAF = `<path d='M0 0C2.5 -3 7 -3.4 10 0C7 3 2.5 2.6 0 0Z' fill='#5fae5a' stroke='#3d7d3a' stroke-width='.45'/>`;
    let out = `<path d='${arc(-84, 84, 80)}' fill='none' stroke='#4f8f4c' stroke-width='1.3' stroke-linecap='round'/>`;
    for (let a = -76; a <= 76; a += 15.2) out += place(a + 7, 80, LEAF, a + 7 - 64) + place(a + 7, 80, LEAF, a + 7 + 64 + 180);
    const kinds = [
      (s) => daisy(s),
      (s) => blossom(s, '#ffd54f', 'url(#pk)', '#e07a9a'),
      (s) => blossom(s, '#fff3c4', 'url(#lv)', '#9c7fd6'),
    ];
    for (let i = 0; i < 11; i++) {
      const a = -76 + i * 15.2;
      const s = 6.4 + (i % 2 ? 0 : 1.4) - Math.abs(a) * 0.012;
      out += place(a, 80, kinds[i % 3](s), i * 17);
    }
    return svg(
      defs(radial('pk', [[0, '#fff'], [0.4, '#ffd3e0'], [1, '#f48fb1']], 0.5, 0.9, 0.9), radial('lv', [[0, '#fff'], [0.4, '#e6dcff'], [1, '#b39ddb']], 0.5, 0.9, 0.9), SHADOW) +
        ring(73.4, '#8fb98c', 1.1, `stroke-opacity='.8'`) +
        `<g filter='url(#ds)'>${out}</g>`
    );
  }

  function roseHead(s) {
    return (
      `<g transform='scale(${s})'><circle r='7' fill='url(#rs)' stroke='#7d0f24' stroke-width='.5'/>` +
      `<path d='M0 -1.5A1.5 1.5 0 1 1 -1.5 0A3 3 0 0 1 3 -2.2A4.6 4.6 0 0 1 -4.4 3A6 6 0 0 1 5.6 -3.6' fill='none' stroke='#8e1230' stroke-width='1' stroke-linecap='round'/>` +
      `<path d='M-4 -4.6A6 6 0 0 1 2.4 -5.8' fill='none' stroke='#ff9fb2' stroke-width='.8' stroke-linecap='round' opacity='.8'/></g>`
    );
  }
  function roses() {
    const LEAF = `<path d='M0 0C2.6 -3.4 7.4 -3.8 10.6 0C7.4 3.4 2.6 3 0 0Z' fill='#3f8a49' stroke='#235c2c' stroke-width='.5'/><path d='M1 0H9' stroke='#235c2c' stroke-width='.4'/>`;
    let vine = ring(77, '#2f6b3a', 1.6);
    for (let a = 0; a < 360; a += 24) if (!near(a, [315, 135], 26)) vine += place(a, 77, LEAF, a + (a % 48 ? 60 : 120), 0.62);
    const cluster = (a, list) => list.map(([da, dd, s]) => place(a + da, 78 + dd, roseHead(s))).join('');
    return svg(
      defs(radial('rs', [[0, '#ff6a85'], [0.7, '#d01d45'], [1, '#97102d']], 0.4, 0.35, 0.7), SHADOW) +
        vine +
        `<g filter='url(#ds)'>` +
        place(301, 82, LEAF, 250) + place(328, 81, LEAF, 20) + place(122, 82, LEAF, 70) + place(148, 81, LEAF, 200) +
        cluster(315, [[-8, 2, 0.75], [8, 2.5, 0.7], [0, 0, 1]]) +
        cluster(135, [[-7, 1.5, 0.72], [5, 0, 0.92]]) +
        `</g>`
    );
  }

  function maple(c) {
    return (
      `<path d='M0 -10L2 -5L5 -7L4.2 -2.5L8.5 -3.5L6.5 0L8 1.2L3.5 2.8L4 5.5L1 4L0 8L-1 4L-4 5.5L-3.5 2.8L-8 1.2L-6.5 0L-8.5 -3.5L-4.2 -2.5L-5 -7L-2 -5Z' fill='${c}' stroke='rgba(80,30,10,.45)' stroke-width='.5' stroke-linejoin='round'/>` +
      `<path d='M0 8V11.5M0 7V-6' stroke='rgba(80,30,10,.4)' stroke-width='.55'/>`
    );
  }
  function autumn() {
    const C = ['#e8772e', '#c2412d', '#e9b03a', '#a8502a', '#d9622b'];
    let leaves = '';
    [[192, 83, 0.95, 20], [208, 86, 0.8, -30], [222, 82, 1.05, 60], [238, 86, 0.75, 10], [176, 87, 0.65, -50], [34, 84, 0.9, 30], [50, 87, 0.7, -20]].forEach(
      ([a, d, s, t], i) => (leaves += place(a, d, maple(C[i % C.length]), a + t, s * 1.25))
    );
    return svg(
      defs(lin('g', [[0, '#d99a4e'], [1, '#8d4a22']]), SHADOW) +
        ring(75, 'url(#g)', 2.2) +
        `<g filter='url(#ds)'>${leaves}</g>` +
        `<g class='fl'>${place(150, 92, maple('#e9b03a'), 200, 0.5)}</g>`,
      `@keyframes fl{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}.fl{transform-box:fill-box;transform-origin:50% 0;animation:fl 4s ease-in-out infinite}`
    );
  }

  function ocean() {
    return svg(
      defs(lin('g', [[0, '#3fb6e8'], [0.5, '#1f6fb8'], [1, '#0d3a75']], 0, 0, 0, 1), blur('b', 2.4)) +
        ring(76, '#2b8fd6', 9, `opacity='.3' filter='url(#b)'`) +
        `<g class='w1'><path d='${wavy(80.6, 1.9, 18)} ${circlePath(75)}' fill='#8edcff' fill-rule='evenodd' stroke='#3fa6dc' stroke-width='.5'/></g>` +
        ring(76, 'url(#g)', 6.4) +
        ring(72.8, '#0b3d6b', 0.6) +
        ring(79.2, '#0b3d6b', 0.5, `stroke-opacity='.5'`),
      SPIN('w1', 90)
    );
  }

  function butterfly(c1, c2) {
    const wing = `<path d='M0 0C-3 -8 -11 -9.5 -10.4 -2.4C-10 1 -4.4 1.4 0 0Z' fill='url(#${c1})'/><path d='M0 0C-2.6 2 -8 6.2 -6 8.6C-3.6 10.2 -1 5.2 0 0Z' fill='url(#${c2})'/>`;
    return (
      `<g class='fw'><g stroke='rgba(40,20,60,.5)' stroke-width='.5'>${wing}<g transform='scale(-1 1)'>${wing}</g></g></g>` +
      `<ellipse rx='.9' ry='4.4' fill='#3a2a4a'/><path d='M0 -4L-1.8 -7.4M0 -4L1.8 -7.4' stroke='#3a2a4a' stroke-width='.5' fill='none'/>`
    );
  }
  function butterflies() {
    return svg(
      defs(
        lin('g', [[0, '#c9b6ff'], [1, '#8fd0ff']]),
        lin('w1', [[0, '#ffd1f0'], [1, '#c86dd7']]),
        lin('w2', [[0, '#ffe7b3'], [1, '#f29a3c']]),
        lin('w3', [[0, '#c4f1ff'], [1, '#3f8ef0']]),
        SHADOW
      ) +
        ring(75, 'url(#g)', 2.8) +
        `<g filter='url(#ds)'>${place(36, 87, butterfly('w1', 'w2'), 28, 1.3)}${place(152, 88, butterfly('w3', 'w1'), 160, 0.95)}${place(284, 87, butterfly('w2', 'w3'), -40, 1.1)}</g>`,
      `@keyframes fw{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.72)}}.fw{transform-box:fill-box;transform-origin:50% 50%;animation:fw 2.8s ease-in-out infinite}`
    );
  }

  function tropical() {
    const leaf = (s) =>
      `<g transform='scale(${s})'><path d='M0 0C9 -5 11 -20 0 -32C-11 -20 -9 -5 0 0Z' fill='url(#tl)' stroke='#1d5a33' stroke-width='.6'/>` +
      `<path d='M0 -1V-29M0 -8L-6 -12M0 -14L-7 -19M0 -20L-5 -25M0 -8L6 -12M0 -14L7 -19M0 -20L5 -25' stroke='#1d5a33' stroke-width='.6' opacity='.7' fill='none'/></g>`;
    return svg(
      defs(lin('tl', [[0, '#7fd38a'], [0.5, '#3fa45a'], [1, '#1f6e3c']], 0, 0, 1, 1), SHADOW) +
        ring(75, '#2f7d4a', 2.2) +
        `<g filter='url(#ds)'>` +
        place(204, 76, leaf(0.78), 188) + place(224, 76, leaf(0.92), 230) + place(244, 76, leaf(0.7), 270) +
        place(36, 76, leaf(0.74), 18) + place(58, 76, leaf(0.6), 68) +
        `</g>`
    );
  }

  function snowflakes() {
    const flake = (s) => {
      let d = '';
      for (let i = 0; i < 6; i++) {
        const a = i * 60;
        const [x, y] = [r1(s * Math.sin(rad(a))), r1(-s * Math.cos(rad(a)))];
        const [bx, by] = [r1(s * 0.55 * Math.sin(rad(a))), r1(-s * 0.55 * Math.cos(rad(a)))];
        const [l1x, l1y] = [r1(bx + s * 0.3 * Math.sin(rad(a - 45))), r1(by - s * 0.3 * Math.cos(rad(a - 45)))];
        const [l2x, l2y] = [r1(bx + s * 0.3 * Math.sin(rad(a + 45))), r1(by - s * 0.3 * Math.cos(rad(a + 45)))];
        d += `M0 0L${x} ${y}M${bx} ${by}L${l1x} ${l1y}M${bx} ${by}L${l2x} ${l2y}`;
      }
      return `<path d='${d}' stroke='#ffffff' stroke-width='1.1' stroke-linecap='round' fill='none'/><path d='${d}' stroke='#7fb7de' stroke-width='.35' stroke-linecap='round' fill='none'/>`;
    };
    let out = '';
    [[20, 87, 6.4], [62, 90, 4.2], [112, 88, 3.6], [168, 90, 5], [222, 87, 4], [276, 89, 5.6], [322, 90, 3.6]].forEach(([a, d, s]) => (out += place(a, d, flake(s), a)));
    return svg(
      defs(lin('g', [[0, '#e9f7ff'], [1, '#8ccaf2']]), SHADOW) +
        ring(75.5, 'url(#g)', 3.6) +
        ring(73.4, '#7fb7de', 0.5) +
        ring(77.6, '#7fb7de', 0.5) +
        `<g class='sn' filter='url(#ds)'>${out}</g>`,
      SPIN('sn', 120)
    );
  }

  // ---------------------------------------------------------------- sky ---

  function moonStars() {
    const rnd = seeded(24);
    let dots = '';
    for (let i = 0; i < 30; i++) {
      const [x, y] = at(rnd() * 360, 73.6 + rnd() * 4.8);
      dots += `<circle cx='${x}' cy='${y}' r='${r1(0.3 + rnd() * 0.5)}' opacity='${r1(0.5 + rnd() * 0.5)}'/>`;
    }
    return svg(
      defs(lin('g', [[0, '#2a3d8f'], [1, '#141c4d']]), lin('mo', [[0, '#fff6cf'], [1, '#f0c24f']]), blur('b', 2.6)) +
        ring(76, 'url(#g)', 5) +
        `<g fill='#fff'>${dots}</g>` +
        ring(73.5, '#0d1640', 0.6) +
        `<g transform='translate(${at(40, 84).join(' ')}) rotate(-20) scale(1.15)'>` +
        `<path d='M0 -10.5A10.5 10.5 0 1 0 0 10.5A13 13 0 0 1 0 -10.5Z' fill='#ffe58a' opacity='.6' filter='url(#b)'/>` +
        `<path d='M0 -10.5A10.5 10.5 0 1 0 0 10.5A13 13 0 0 1 0 -10.5Z' fill='url(#mo)' stroke='#c99a2e' stroke-width='.5'/></g>` +
        sparkle(...at(74, 91), 2.8, '#ffe7a3', 'tw') +
        sparkle(...at(14, 93), 2, '#ffe7a3', 'tw tw2') +
        sparkle(...at(-30, 88), 2.4, '#ffe7a3', 'tw tw3'),
      TWINKLE
    );
  }

  function orbit() {
    return svg(
      defs(lin('g', [[0, '#4facfe'], [1, '#7f5af0']]), radial('pl', [[0, '#ffd08a'], [0.6, '#f07a2a'], [1, '#a1400f']], 0.35, 0.3, 0.75), blur('b', 2.2)) +
        ring(73.8, 'url(#g)', 6, `opacity='.4' filter='url(#b)'`) +
        ring(73.8, 'url(#g)', 2.4) +
        ring(83.5, '#8c9be0', 0.7, `stroke-dasharray='1.4 3' opacity='.85'`) +
        ring(92, '#8c9be0', 0.5, `opacity='.5'`) +
        `<g class='p1'><circle cx='100' cy='16.5' r='4.6' fill='url(#pl)'/><ellipse cx='100' cy='16.5' rx='7.6' ry='1.8' fill='none' stroke='#ffd9a8' stroke-width='.7' transform='rotate(-18 100 16.5)'/></g>` +
        `<g class='p2'><circle cx='100' cy='8' r='2.4' fill='#e3e8ff' stroke='#8c9be0' stroke-width='.4'/></g>`,
      SPIN('p1', 18) + SPIN('p2', 30, -1)
    );
  }

  function galaxy() {
    const rnd = seeded(9);
    let stars = '';
    let tw = '';
    for (let i = 0; i < 42; i++) {
      const [x, y] = at(rnd() * 360, 70.5 + rnd() * 16);
      const c = `<circle cx='${x}' cy='${y}' r='${r1(0.3 + rnd() * 0.75)}'/>`;
      if (i % 7) stars += c;
      else tw += sparkle(x, y, 2, '#fff', 'tw' + (i % 2 ? ' tw2' : ''));
    }
    return svg(
      defs(lin('n', [[0, '#6a3fd8'], [0.35, '#3b82f6'], [0.7, '#ec4899'], [1, '#8b5cf6']]), blur('b', 3.4)) +
        `<g class='gx'>${ring(77, 'url(#n)', 12, `opacity='.85' filter='url(#b)'`)}</g>` +
        ring(72.3, '#d4c8ff', 0.9) +
        `<g fill='#fff'>${stars}</g>${tw}`,
      SPIN('gx', 60) + TWINKLE
    );
  }

  function sun() {
    let rays = '';
    for (let i = 0; i < 24; i++) {
      const a = i * 15;
      const L = i % 2 ? 88 : 93;
      const [x0, y0] = at(a - 3.6, 79.5);
      const [x1, y1] = at(a, L);
      const [x2, y2] = at(a + 3.6, 79.5);
      rays += `M${x0} ${y0}L${x1} ${y1}L${x2} ${y2}Z`;
    }
    return svg(
      defs(around('ry', [[0.78, '#ffb627'], [0.95, '#ffe27a']]), lin('g', [[0, '#ffe27a'], [0.5, '#ffb627'], [1, '#f2802e']]), blur('b', 3), SHADOW) +
        ring(78, '#ffc94a', 12, `opacity='.35' filter='url(#b)'`) +
        `<g class='sr'><path d='${rays}' fill='url(#ry)' stroke='#e08a1a' stroke-width='.5' stroke-linejoin='round'/></g>` +
        ring(75.5, 'url(#g)', 4.4, `filter='url(#ds)'`),
      SPIN('sr', 90)
    );
  }

  // ---------------------------------------------------------------- fun ---

  function rainbow() {
    const C = ['#ff5a5f', '#ff9f43', '#ffd93d', '#4cd07d', '#3fa9f5', '#8e6cf0'];
    return svg(
      defs(blur('b', 2.4)) +
        ring(76.5, '#ffffff', 10, `opacity='.25' filter='url(#b)'`) +
        C.map((c, i) => ring(r1(80.4 - i * 1.45), c, 1.55)).join('') +
        ring(81.3, '#ffffff', 0.6, `opacity='.9'`) +
        ring(72.2, '#ffffff', 0.6, `opacity='.9'`)
    );
  }

  function hearts() {
    const h = (s, cls = '') => `<g${cls ? ` class='${cls}'` : ''}><path transform='scale(${s})' d='${HEART}' fill='url(#h)' stroke='#c2185b' stroke-width='${r1(0.5 / s)}'/><ellipse cx='${r1(-1.6 * s)}' cy='${r1(-2.4 * s)}' rx='${r1(0.9 * s)}' ry='${r1(0.6 * s)}' fill='#fff' opacity='.7' transform='rotate(-30 ${r1(-1.6 * s)} ${r1(-2.4 * s)})'/></g>`;
    return svg(
      defs(lin('g', [[0, '#ff9ac4'], [1, '#ff4f8b']]), lin('h', [[0, '#ff8fb6'], [1, '#e91e63']], 0, 0, 0, 1), SHADOW) +
        ring(75, 'url(#g)', 3.2) +
        `<g filter='url(#ds)'>` +
        place(34, 85, h(2.1, 'pu'), 20) + place(57, 86, h(1.4), 40) + place(13, 88, h(1.05), -10) + place(214, 85, h(1.2), 200) +
        `</g>`,
      `@keyframes pu{0%,100%{transform:scale(1)}50%{transform:scale(1.1)}}.pu{transform-box:fill-box;transform-origin:center;animation:pu 2.6s ease-in-out infinite}`
    );
  }

  function catEars() {
    const ear = `<path d='M-11.5 3C-9.5 -7 -4.5 -14.5 0 -18C4.5 -14.5 9.5 -7 11.5 3Z' fill='#ffffff' stroke='#e7a3b9' stroke-width='1' stroke-linejoin='round'/>` +
      `<path d='M-6.2 1C-5.2 -5.4 -2.6 -9.6 0 -11.8C2.6 -9.6 5.2 -5.4 6.2 1Z' fill='#ffbfd1'/>`;
    return svg(
      defs(SHADOW) +
        `<g filter='url(#ds)'>${place(-38, 75, ear, -38)}${place(38, 75, ear, 38)}</g>` +
        ring(75.5, '#ffd0de', 4.6) +
        ring(73.2, '#e7a3b9', 0.6) +
        ring(77.8, '#e7a3b9', 0.6)
    );
  }

  function bunny() {
    const ear = `<path d='M-6.6 4C-8.4 -10 -5.6 -22 0 -24.5C5.6 -22 8.4 -10 6.6 4Z' fill='#fbfbfd' stroke='#d3cce3' stroke-width='1' stroke-linejoin='round'/>` +
      `<path d='M-3.2 2C-4.2 -8 -2.8 -16.6 0 -18.6C2.8 -16.6 4.2 -8 3.2 2Z' fill='#ffc8d8'/>`;
    return svg(
      defs(SHADOW) +
        `<g filter='url(#ds)'>${place(-19, 74, ear, -24)}${place(19, 74, ear, 24)}</g>` +
        ring(75.5, '#f7f5fb', 4.6, `filter='url(#ds)'`) +
        ring(73.2, '#d3cce3', 0.6) +
        ring(77.8, '#d3cce3', 0.6)
    );
  }

  function halo() {
    const wing = (() => {
      let f = '';
      for (let i = 0; i < 4; i++) {
        const L = 15 - i * 2.4;
        f += `<ellipse cx='${r1(L * 0.9)}' cy='0' rx='${r1(L)}' ry='${r1(3.4 - i * 0.3)}' transform='rotate(${-34 + i * 17})' fill='#ffffff' stroke='#d8cfb4' stroke-width='.6'/>`;
      }
      return `<g transform='translate(172 96)'>${f}</g>`;
    })();
    return svg(
      defs(lin('g', [[0, '#fff3b0'], [0.5, '#f2c94c'], [1, '#d9a62b']], 0, 0, 1, 0), blur('b', 2.2), SHADOW) +
        ring(75, '#ffe9a8', 6, `opacity='.55' filter='url(#b)'`) +
        ring(75, '#f2d27a', 1.8) +
        `<g filter='url(#ds)'>${wing}<g transform='translate(200 0) scale(-1 1)'>${wing}</g></g>` +
        `<g class='hl'><ellipse cx='100' cy='13' rx='27' ry='6' fill='none' stroke='#ffe58a' stroke-width='6' opacity='.5' filter='url(#b)'/>` +
        `<ellipse cx='100' cy='13' rx='27' ry='6' fill='none' stroke='url(#g)' stroke-width='3'/></g>`,
      `@keyframes hl{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.6px)}}.hl{animation:hl 3.2s ease-in-out infinite}`
    );
  }

  function devil() {
    const horn = `<path d='M-6 2.5C-6.2 -6 -3 -14 4.4 -19C1.4 -12 2.4 -5 5.6 2.5Z' fill='url(#hr)' stroke='#5e000e' stroke-width='.7' stroke-linejoin='round'/>`;
    return svg(
      defs(lin('g', [[0, '#ff4a4a'], [1, '#a50d1f']]), lin('hr', [[0, '#ff6b5e'], [1, '#8e0a1b']], 0, 1, 0, 0), SHADOW) +
        `<g filter='url(#ds)'>${place(-33, 75, `<g transform='scale(-1 1)'>${horn}</g>`, -33)}${place(33, 75, horn, 33)}` +
        `<path d='M${at(128, 78).join(' ')}C150 166 158 170 166 167' fill='none' stroke='#c8102e' stroke-width='2' stroke-linecap='round'/>` +
        `<path d='M166 167L164.5 161.5L172 164.6L166.6 172.4Z' fill='#c8102e' stroke='#5e000e' stroke-width='.6' stroke-linejoin='round'/></g>` +
        ring(75, 'url(#g)', 3.6) +
        ring(72.9, '#5e000e', 0.6)
    );
  }

  function candy() {
    const C = 2 * Math.PI * 76;
    const n = Math.round(C / 10);
    const dash = r1(C / n / 2);
    return svg(
      defs(SHADOW, lin('w', [[0, '#ffd3dc'], [1, '#ff7f98']])) +
        `<g filter='url(#ds)'>${ring(76, '#ffffff', 6.6)}</g>` +
        ring(76, '#e8344e', 6.6, `stroke-dasharray='${dash} ${dash}'`) +
        ring(72.6, '#cfd5dc', 0.6) +
        ring(79.4, '#cfd5dc', 0.6) +
        `<g transform='translate(${at(40, 87).join(' ')}) rotate(-20)' filter='url(#ds)'>` +
        `<path d='M-6 0L-11 -4.2L-10 0L-11 4.2Z M6 0L11 -4.2L10 0L11 4.2Z' fill='url(#w)' stroke='#d6536d' stroke-width='.5' stroke-linejoin='round'/>` +
        `<ellipse rx='6.4' ry='4.8' fill='url(#w)' stroke='#d6536d' stroke-width='.6'/><path d='M-3 -3.6L1.2 3.6M1 -4L4.4 2.4' stroke='#fff' stroke-width='1' opacity='.8'/></g>`
    );
  }

  function bubbles() {
    const rnd = seeded(30);
    let b1 = '';
    let b2 = '';
    for (let i = 0; i < 13; i++) {
      const a = 150 + rnd() * 140 + (i > 9 ? 150 : 0);
      const r = r1(1.6 + rnd() * 4.4);
      const [x, y] = at(a, 76 + r + rnd() * 7);
      const b = `<circle cx='${x}' cy='${y}' r='${r}' fill='url(#bb)' stroke='#7fcff3' stroke-width='.5'/><path d='M${r1(x - r * 0.6)} ${r1(y - r * 0.15)}A${r1(r * 0.62)} ${r1(r * 0.62)} 0 0 1 ${r1(x - r * 0.1)} ${r1(y - r * 0.62)}' fill='none' stroke='#fff' stroke-width='${r1(Math.max(0.5, r * 0.18))}' stroke-linecap='round'/>`;
      if (i % 2) b1 += b;
      else b2 += b;
    }
    return svg(
      defs(radial('bb', [[0, '#ffffff', 0], [0.72, '#bfeaff', 0.25], [1, '#7fcff3', 0.75]])) +
        ring(74.5, '#8fd8ff', 1.8) +
        ring(72.8, '#ffffff', 0.6, `opacity='.7'`) +
        `<g class='b1'>${b1}</g><g class='b2'>${b2}</g>`,
      `@keyframes bf{0%,100%{transform:translateY(0)}50%{transform:translateY(-2.4px)}}.b1,.b2{animation:bf 4.2s ease-in-out infinite}.b2{animation-delay:-2.1s}`
    );
  }

  // -------------------------------------------------------------- hobby ---

  function pixels() {
    const S = 5;
    let cells = '';
    for (let y = 0; y < 200; y += S) {
      for (let x = 0; x < 200; x += S) {
        const cx = x + S / 2 - 100;
        const cy = y + S / 2 - 100;
        const d = Math.hypot(cx, cy);
        if (d < 71.5 || d > 81) continue;
        const shade = (cx + cy) / Math.hypot(1, 1) / d; // -1 top left .. 1 bottom right
        const c = d > 78.5 ? '#14532d' : shade < -0.35 ? '#5ee08f' : shade > 0.35 ? '#1f9a52' : '#2ecc71';
        cells += `<rect x='${x}' y='${y}' width='${S}' height='${S}' fill='${c}'/>`;
      }
    }
    const H = ['01010', '11111', '11111', '01110', '00100'];
    let heart = '';
    H.forEach((row, j) => [...row].forEach((v, i) => v === '1' && (heart += `<rect x='${150 + i * 3.4}' y='${20 + j * 3.4}' width='3.4' height='3.4'/>`)));
    return svg(cells + `<g fill='#ff4d6d'>${heart}</g>`);
  }

  function music() {
    let staff = '';
    for (let i = 0; i < 5; i++) staff += `<path d='${arc(214, 326, 79.5 + i * 2.5)}'/>`;
    const note = (x, y) =>
      `<g transform='translate(${x} ${y})'><ellipse rx='3.2' ry='2.3' transform='rotate(-22)'/><path d='M2.7 -1V-13' stroke='#6c4ce0' stroke-width='1.1' fill='none'/><path d='M2.7 -13C5.6 -11 7 -9 6 -5.6C5.6 -8 4.4 -9.4 2.7 -10Z'/></g>`;
    const pair = (x, y) =>
      `<g transform='translate(${x} ${y})'><ellipse rx='3' ry='2.2' transform='rotate(-22)'/><ellipse cx='9' cy='-2' rx='3' ry='2.2' transform='rotate(-22 9 -2)'/>` +
      `<path d='M2.5 -1V-13M11.5 -3V-15' stroke='#6c4ce0' stroke-width='1.1' fill='none'/><path d='M2 -13.6L12 -15.6V-13.2L2 -11.2Z'/></g>`;
    return svg(
      defs(lin('g', [[0, '#a78bfa'], [1, '#6c4ce0']]), SHADOW) +
        ring(74, 'url(#g)', 2.6) +
        `<g fill='none' stroke='#8b6cf0' stroke-width='.55' opacity='.45'>${staff}</g>` +
        `<g fill='#6c4ce0' filter='url(#ds)'>${place(226, 86, note(0, 0), 0, 1.25)}${place(268, 85, pair(0, 0), 0, 1.25)}${place(312, 87, note(0, 0), 0, 1.25)}</g>`
    );
  }

  function football() {
    const pent = (x, y, r, t = 0) => {
      let d = '';
      for (let i = 0; i < 5; i++) d += (i ? 'L' : 'M') + r1(x + r * Math.sin(rad(t + i * 72))) + ' ' + r1(y - r * Math.cos(rad(t + i * 72)));
      return d + 'Z';
    };
    let patches = pent(0, 0, 4.4);
    for (let i = 0; i < 5; i++) {
      const a = 36 + i * 72;
      patches += pent(r1(11 * Math.sin(rad(a))), r1(-11 * Math.cos(rad(a))), 4, a + 36);
    }
    return svg(
      defs(radial('fb', [[0, '#ffffff'], [0.75, '#f1f1f1'], [1, '#c8c8c8']], 0.38, 0.32, 0.75), `<clipPath id='c'><circle r='12.6'/></clipPath>`, SHADOW) +
        ring(75.5, '#ffffff', 4, `filter='url(#ds)'`) +
        ring(73.3, '#1c1c1c', 0.7) +
        ring(77.7, '#1c1c1c', 0.7) +
        `<g transform='translate(${at(138, 82).join(' ')})' filter='url(#ds)'><circle r='12.6' fill='url(#fb)' stroke='#1c1c1c' stroke-width='.8'/>` +
        `<g clip-path='url(#c)'><path d='${patches}' fill='#1f1f1f'/></g></g>`
    );
  }

  function basketball() {
    return svg(
      defs(lin('g', [[0, '#f59a4b'], [1, '#c4561c']]), radial('bb', [[0, '#ffb06a'], [0.7, '#e8742a'], [1, '#a94713']], 0.38, 0.32, 0.75), SHADOW) +
        ring(75.5, 'url(#g)', 4.2) +
        ring(73.2, '#4a1d06', 0.6) +
        ring(77.8, '#4a1d06', 0.6) +
        `<g transform='translate(${at(138, 82).join(' ')}) rotate(20)' filter='url(#ds)'><circle r='12.6' fill='url(#bb)' stroke='#3a1604' stroke-width='.8'/>` +
        `<path d='M-12.6 0H12.6M0 -12.6V12.6M-8.6 -9.2C-4 -5 -4 5 -8.6 9.2M8.6 -9.2C4 -5 4 5 8.6 9.2' fill='none' stroke='#3a1604' stroke-width='.9'/></g>`
    );
  }

  function lens() {
    let knurl = '';
    for (let a = 0; a < 360; a += 3) {
      const [x0, y0] = at(a, 80.4);
      const [x1, y1] = at(a, 83.4);
      knurl += `M${x0} ${y0}L${x1} ${y1}`;
    }
    let marks = '';
    for (let a = -60; a <= 60; a += 15) {
      const [x0, y0] = at(a, 74.2);
      const [x1, y1] = at(a, a % 30 ? 76 : 77.4);
      marks += `M${x0} ${y0}L${x1} ${y1}`;
    }
    return svg(
      defs(lin('g', [[0, '#4a4d55'], [0.35, '#1b1c20'], [1, '#2c2e34']]), SHADOW) +
        `<g filter='url(#ds)'>${ring(77, 'url(#g)', 7.6)}</g>` +
        `<path d='${knurl}' stroke='#3a3c42' stroke-width='1.1'/>` +
        ring(83.6, '#111', 0.6) +
        ring(73.2, '#5c606a', 0.7) +
        `<path d='${marks}' stroke='#e6e8ec' stroke-width='.7' opacity='.85'/>` +
        `<circle cx='${at(96, 77).join("' cy='")}' r='1.6' fill='#e53935'/>`
    );
  }

  // ------------------------------------------- flower path: פריזמה (25) ---

  /** An annular piece between radii ri and ro, from angle a0 to a1. */
  function sector(a0, a1, ri, ro) {
    const [x0, y0] = at(a0, ro);
    const [x1, y1] = at(a1, ro);
    const [x2, y2] = at(a1, ri);
    const [x3, y3] = at(a0, ri);
    return `M${x0} ${y0}A${ro} ${ro} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${ri} ${ri} 0 0 0 ${x3} ${y3}Z`;
  }
  /** Light from the top left over a band (glass, paper). */
  const GLOSS = lin('gl', [[0, '#fff', 0.55], [0.45, '#fff', 0.08], [1, '#fff', 0]], 0.15, 0, 0.85, 1);

  function stainedGlass() {
    const C = ['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#457b9d', '#9b5de5'];
    let s = '';
    for (let i = 0; i < 18; i++) s += `<path d='${sector(i * 20, i * 20 + 20, 70.5, 77.5)}' fill='${C[i % 6]}'/>`;
    for (let i = 0; i < 12; i++) s += `<path d='${sector(i * 30 + 10, i * 30 + 40, 77.5, 85)}' fill='${C[(i * 2 + 3) % 6]}' opacity='.92'/>`;
    let lead = '';
    for (let i = 0; i < 18; i++) lead += `<path d='${sector(i * 20, i * 20 + 20, 70.5, 77.5)}'/>`;
    for (let i = 0; i < 12; i++) lead += `<path d='${sector(i * 30 + 10, i * 30 + 40, 77.5, 85)}'/>`;
    return svg(
      defs(GLOSS, BAND_DEFS) +
        ring(77.7, '#000', 16.4, `stroke-opacity='.28' filter='url(#bs)'`) +
        s +
        ring(77.7, 'url(#gl)', 14.5) +
        `<g fill='none' stroke='#23232e' stroke-width='1.3' stroke-linejoin='round'>${lead}</g>` +
        ring(70.5, '#23232e', 1.6) +
        ring(85, '#23232e', 1.6)
    );
  }

  function crystal() {
    const rnd = seeded(101);
    const shades = ['#e8f7ff', '#a9dcff', '#7fb8f0', '#cfeaff', '#93a7f5', '#bde3ff'];
    let s = '';
    const n = 24;
    for (let i = 0; i < n; i++) {
      const a0 = (i * 360) / n;
      const a1 = ((i + 1) * 360) / n;
      const am = (a0 + a1) / 2;
      const p0 = at(a0, 71);
      const p1 = at(a1, 71);
      const tip = at(am, 82 + rnd() * 6);
      const m0 = at(a0, 77 + rnd() * 2);
      const m1 = at(a1, 77 + rnd() * 2);
      s += `<path d='M${p0}L${tip}L${m0}Z' fill='${shades[i % 6]}'/>`;
      s += `<path d='M${p0}L${p1}L${tip}Z' fill='${shades[(i + 2) % 6]}'/>`;
      s += `<path d='M${p1}L${m1}L${tip}Z' fill='${shades[(i + 4) % 6]}'/>`;
    }
    let tw = '';
    [[315, 86], [40, 88], [150, 85], [230, 87]].forEach(([a, d], i) => {
      const [x, y] = at(a, d);
      tw += sparkle(x, y, 3.2, '#fff', 'tw' + (i % 2 ? ' tw2' : i === 2 ? ' tw3' : ''));
    });
    return svg(
      defs(BAND_DEFS) +
        `<g filter='url(#bs)' opacity='.35'><circle cx='100' cy='100' r='80' fill='none' stroke='#3b5fa8' stroke-width='10'/></g>` +
        `<g stroke='#fff' stroke-width='.45' stroke-opacity='.75' stroke-linejoin='round'>${s}</g>` +
        ring(71, '#5b7fcf', 1) +
        tw,
      TWINKLE
    );
  }

  function origami() {
    const C = ['#ff8fa3', '#ffb38a', '#ffd97a', '#9be3a8', '#8fd3f0', '#b9a7f5'];
    const n = 20;
    let s = '';
    for (let i = 0; i < n; i++) {
      const a0 = (i * 360) / n;
      const a1 = ((i + 1) * 360) / n;
      const am = (a0 + a1) / 2 + 4;
      const b0 = at(a0, 71);
      const b1 = at(a1, 71);
      const mid = at((a0 + a1) / 2, 74.5);
      const tip = at(am, 87);
      s += `<path d='M${b0}L${tip}L${mid}Z' fill='${C[i % 6]}'/><path d='M${mid}L${tip}L${b1}Z' fill='${C[i % 6]}'/><path d='M${mid}L${tip}L${b1}Z' fill='#000' opacity='.16'/>`;
    }
    return svg(
      defs(BAND_DEFS, SHADOW) +
        `<g filter='url(#ds)' stroke='#fff' stroke-width='.5' stroke-linejoin='round'>${s}</g>` +
        ring(71.3, '#fff', 1.6) +
        ring(71.3, '#d9d2e9', 0.5)
    );
  }

  function holoRing() {
    const cw = colorWheel(77, 8, ['#8fe9ff', '#c7a6ff', '#ffa8d9', '#ffe39a', '#9dffcf', '#8fe9ff', '#d0b3ff', '#ffb8a3']);
    return svg(
      defs(cw.defs, GLOSS, SHINE_DEFS, BAND_DEFS) +
        ring(77, '#000', 9.6, `stroke-opacity='.25' filter='url(#bs)'`) +
        `<g class='hr'>${cw.body}</g>` +
        ring(77, 'url(#gl)', 8) +
        ring(72.6, '#fff', 0.8, `stroke-opacity='.9'`) +
        ring(81.4, '#fff', 0.8, `stroke-opacity='.9'`) +
        shine(77, 6),
      SPIN('hr', 24) + SPIN('sh', 7)
    );
  }

  function prismBeam() {
    const R = ['#ff3b3b', '#ff9b2f', '#ffe14a', '#3fdc6a', '#33b6ff', '#6a5cff', '#c34dff'];
    let bands = '';
    R.forEach((c, i) => {
      const r = 76 + i * 1.5;
      const C = Math.ceil(2 * Math.PI * r);
      bands += ring(r1(r), c, 1.6, `stroke-dasharray='${r1(C * 0.36)} ${r1(C * 0.14)}' stroke-dashoffset='${i * 3}'`);
    });
    const [px, py] = at(0, 79);
    return svg(
      defs(blur('g', 1.6), lin('pg', [[0, '#ffffff'], [0.6, '#dfe9ff'], [1, '#b7c6ea']])) +
        `<g class='pb'><g opacity='.55' filter='url(#g)'>${bands}</g>${bands}</g>` +
        ring(72.4, '#ffffff', 2.2) +
        ring(72.4, '#9aa6c8', 0.5, `stroke-opacity='.7'`) +
        `<path d='M${px} ${r1(py - 9)}L${r1(px + 8.5)} ${r1(py + 6)}L${r1(px - 8.5)} ${r1(py + 6)}Z' fill='url(#pg)' stroke='#8d9bc4' stroke-width='.7' stroke-linejoin='round'/>` +
        `<path d='M${px} ${r1(py - 9)}L${r1(px - 2)} ${r1(py + 6)}' stroke='#fff' stroke-width='.9' opacity='.8'/>`,
      SPIN('pb', 40)
    );
  }

  function mosaic() {
    const C = ['#0f766e', '#d4a017', '#1e3a8a', '#14b8a6', '#b45309', '#2563eb'];
    let s = '';
    const row = (n, d, size, off, k) => {
      for (let i = 0; i < n; i++) {
        const a = (i * 360) / n + off;
        s += place(a, d, `<rect x='${-size / 2}' y='${-size / 2}' width='${size}' height='${size}' rx='.8' fill='${C[(i + k) % 6]}'/>`, a);
      }
    };
    row(40, 74, 4.6, 0, 0);
    row(48, 80.4, 4.6, 3.75, 3);
    return svg(
      defs(GLOSS, BAND_DEFS) +
        ring(77.2, '#000', 15, `stroke-opacity='.25' filter='url(#bs)'`) +
        ring(77.2, '#f3ecdc', 14) +
        s +
        ring(77.2, 'url(#gl)', 14) +
        ring(70.2, '#c8b98f', 0.8) +
        ring(84.2, '#c8b98f', 0.8)
    );
  }

  // ------------------------------------------- flower path: אגדי (250) ---

  function phoenix() {
    let back = '';
    let front = '';
    const feather = (len, w, grad) =>
      `<path d='M0 0C${w} ${r1(-len * 0.3)} ${r1(w * 0.8)} ${r1(-len * 0.8)} 0 ${-len}C${r1(-w * 0.8)} ${r1(-len * 0.8)} ${-w} ${r1(-len * 0.3)} 0 0Z' fill='url(#${grad})'/>` +
      `<path d='M0 -1L0 ${r1(-len * 0.85)}' stroke='#fff3c4' stroke-width='.5' opacity='.7'/>`;
    for (let i = 0; i < 30; i++) {
      const a = i * 12;
      const top = Math.max(0, Math.cos(rad(a)));
      back += place(a + 6, 73, feather(r1(11 + top * 9), 3.6, 'f2'), a + 6 + 18);
      front += place(a, 73.5, feather(r1(8 + top * 6), 3, 'f1'), a + 18);
    }
    let em = '';
    [[300, 90], [20, 92], [70, 88], [330, 94], [345, 86]].forEach(([a, d], i) => {
      const [x, y] = at(a, d);
      em += `<circle class='tw${i % 2 ? ' tw2' : ' tw3'}' cx='${x}' cy='${y}' r='${i % 2 ? 1 : 1.4}' fill='#ffd36b'/>`;
    });
    return svg(
      defs(
        lin('f1', [[0, '#fff1a8'], [0.45, '#ffb22e'], [1, '#e0361b']], 0, 1, 0, 0),
        lin('f2', [[0, '#ff9a3c'], [0.5, '#e0361b'], [1, '#7a0f2b']], 0, 1, 0, 0),
        metal('gold'),
        BAND_DEFS
      ) +
        back +
        front +
        band(72.4, 3.2, 'gold') +
        em,
      TWINKLE
    );
  }

  function dragonScales() {
    const scale = (s) =>
      `<path d='M${-s} 0Q${-s} ${r1(s * 1.25)} 0 ${r1(s * 1.5)}Q${s} ${r1(s * 1.25)} ${s} 0Z' fill='url(#sc)' stroke='#d8b04a' stroke-width='.55'/>` +
      `<path d='M${r1(-s * 0.55)} ${r1(s * 0.25)}Q${r1(-s * 0.4)} ${r1(s * 0.9)} 0 ${r1(s * 1.05)}' fill='none' stroke='#b9ffd9' stroke-width='.6' opacity='.55'/>`;
    let rows = '';
    [[86, 30, 0, 5.4], [81, 30, 6, 5.4], [76, 30, 0, 5]].forEach(([d, n, off, s]) => {
      for (let i = 0; i < n; i++) {
        const a = (i * 360) / n + off;
        rows += place(a, d, scale(s), a);
      }
    });
    return svg(
      defs(radial('sc', [[0, '#5fe3a1'], [0.6, '#11795a'], [1, '#053d2e']], 0.5, 0.2, 0.9), metal('gold'), BAND_DEFS) +
        ring(81, '#000', 18, `stroke-opacity='.3' filter='url(#bs)'`) +
        rows +
        band(72, 2.6, 'gold')
    );
  }

  function astrolabe() {
    let ticks = '';
    for (let a = 0; a < 360; a += 5) {
      const [x0, y0] = at(a, 79.5);
      const [x1, y1] = at(a, a % 30 ? 81.6 : 83.4);
      ticks += `M${x0} ${y0}L${x1} ${y1}`;
    }
    let marks = '';
    for (let i = 0; i < 12; i++) {
      const a = i * 30 + 15;
      marks += place(a, 88.5, i % 3 ? `<circle r='1.3'/>` : `<path d='M0 -2.6L1.6 0L0 2.6L-1.6 0Z'/>`, a);
    }
    const [sx, sy] = at(0, 92.5);
    return svg(
      defs(metal('gold'), BAND_DEFS, SHADOW) +
        band(75, 5, 'gold') +
        ring(81.5, '#7a5413', 0.6, `stroke-opacity='.7'`) +
        `<g class='as'><path d='${ticks}' stroke='#8a6418' stroke-width='.7'/></g>` +
        ring(88.5, 'url(#m)', 2.4, `filter='url(#ds)'`) +
        `<g class='as2' fill='#a87a22'>${marks}</g>` +
        `<path d='${star(sx, sy, 4.6)}' fill='url(#m)' stroke='#7a5413' stroke-width='.5' filter='url(#ds)'/>`,
      SPIN('as', 120) + SPIN('as2', 80, -1)
    );
  }

  function nebula() {
    const rnd = seeded(124);
    let clouds = '';
    const C = ['#ff4fd8', '#5b7cff', '#22d3ee', '#a855f7', '#f472b6', '#38bdf8'];
    for (let i = 0; i < 24; i++) {
      const [x, y] = at(i * 15 + rnd() * 8, 77 + rnd() * 5);
      clouds += `<circle cx='${x}' cy='${y}' r='${r1(8 + rnd() * 5)}' fill='${C[i % 6]}' opacity='.8'/>`;
    }
    let stars = '';
    let tw = '';
    for (let i = 0; i < 34; i++) {
      const [x, y] = at(rnd() * 360, 71 + rnd() * 17);
      if (i % 6) stars += `<circle cx='${x}' cy='${y}' r='${r1(0.3 + rnd() * 0.6)}'/>`;
      else tw += sparkle(x, y, 2.2, '#fff', 'tw' + (i % 12 ? ' tw2' : ''));
    }
    return svg(
      defs(blur('b', 4.2)) +
        `<g class='nb' filter='url(#b)'>${clouds}</g>` +
        ring(72, '#efe6ff', 1) +
        `<g fill='#fff'>${stars}</g>${tw}`,
      SPIN('nb', 70) + TWINKLE
    );
  }

  function angelWings() {
    const feather = (len) =>
      `<path d='M0 0C2.6 ${r1(-len * 0.35)} 2.2 ${r1(-len * 0.85)} 0 ${-len}C-2.2 ${r1(-len * 0.85)} -2.6 ${r1(-len * 0.35)} 0 0Z' fill='url(#wf)' stroke='#c9b37a' stroke-width='.35'/>`;
    let w = '';
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < 9; i++) {
          const a = side * (52 + i * 10.5 + k * 3);
          const len = 25 - Math.abs(i - 3) * 1.7 - k * 5.5;
          w += place(a, 73.5 - k * 0.5, feather(r1(len)), a + side * (30 - i * 2), 1.02);
        }
      }
    }
    return svg(
      defs(lin('wf', [[0, '#ffffff'], [0.7, '#f4efe2'], [1, '#d9ccab']], 0, 1, 0, 0), lin('hl', [[0, '#fff6cf'], [0.5, '#f2cf63'], [1, '#c99a2e']]), SHADOW, BAND_DEFS) +
        `<g filter='url(#ds)'>${w}</g>` +
        ring(72, '#f2e6c4', 1.6) +
        `<ellipse class='hb' cx='100' cy='15' rx='26' ry='5.5' fill='none' stroke='url(#hl)' stroke-width='2.6' filter='url(#ds)'/>`,
      `@keyframes hb{50%{transform:translateY(-1.5px)}}.hb{animation:hb 4s ease-in-out infinite}`
    );
  }

  function runes() {
    const G = ['M-2 -3L-2 3M-2 -3L2 0L-2 1', 'M-2 3L0 -3L2 3', 'M0 -3L0 3M-2 -1L2 1', 'M-2 -3L2 3M2 -3L-2 3', 'M-2 3L-2 -3L2 -1', 'M0 -3L0 3M0 -3L2 -1M0 -3L-2 -1', 'M-2 -3L0 0L-2 3M2 -3L0 0L2 3', 'M-2 -2L2 -2L-2 2L2 2'];
    let r = '';
    for (let i = 0; i < 16; i++) {
      const a = i * 22.5 + 11.25;
      r += place(a, 79.5, `<path d='${G[i % G.length]}'/>`, a, 1.15);
    }
    return svg(
      defs(blur('g', 1.8), metal('black'), BAND_DEFS) +
        band(79.5, 10, 'black') +
        `<g class='ru'><g fill='none' stroke='#29e6ff' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round' opacity='.6' filter='url(#g)'>${r}</g>` +
        `<g fill='none' stroke='#c8fbff' stroke-width='.9' stroke-linecap='round' stroke-linejoin='round'>${r}</g></g>` +
        ring(72.4, '#29e6ff', 1, `class='pl'`),
      SPIN('ru', 60) + `@keyframes pl{50%{opacity:.35}}.pl{animation:pl 3s ease-in-out infinite}`
    );
  }

  // --------------------------------------------- gold (1,000 flowers) ---

  /** A wide band of polished gold: two lights run round it, fine beads at both edges. */
  function goldPure() {
    const e = METALS.gold.edge;
    return svg(
      defs(metal('gold'), BAND_DEFS, SHINE_DEFS) +
        band(76.5, 8, 'gold') +
        beads(72, 73.4, 0.6, e, 0.55) +
        beads(72, 79.6, 0.6, e, 0.55) +
        shine(76.5, 6) +
        `<g transform='rotate(180 100 100)'>${shine(76.5, 6)}</g>` +
        sparkle(...at(312, 89), 4.2, '#fff8d6', 'tw') +
        sparkle(...at(48, 88), 3, '#fff8d6', 'tw tw2') +
        sparkle(...at(160, 89), 2.6, '#fff8d6', 'tw tw3'),
      SPIN('sh', 9) + TWINKLE
    );
  }

  /** Gold rays all round, long and short, turning slowly. */
  function goldSun() {
    let rays = '';
    for (let i = 0; i < 32; i++) {
      const a = i * 11.25;
      const long = i % 2 === 0;
      rays += place(a, 78.6, `<path d='M-${long ? 2.2 : 1.6} 0L0 -${long ? 12 : 7}L${long ? 2.2 : 1.6} 0Z' fill='url(#ry)'/>`, a);
    }
    return svg(
      defs(metal('gold'), lin('ry', [[0, '#fff0b3'], [0.5, '#f0b93a'], [1, '#c98a17']], 0, 1, 0, 0), BAND_DEFS, SHADOW) +
        `<g class='ry' filter='url(#ds)'>${rays}</g>` +
        band(75.5, 4.6, 'gold'),
      SPIN('ry', 80) + `@keyframes rp{50%{opacity:.75}}.ry{animation:ry 80s linear infinite,rp 4s ease-in-out infinite}`
    );
  }

  /** Twelve small diamonds set in gold, a light passing round. */
  function goldDiamonds() {
    const e = METALS.gold.edge;
    let stones = '';
    for (let i = 0; i < 12; i++) stones += gem(...at(i * 30, 76.5), i % 3 === 0 ? 4.4 : 3.2, e);
    return svg(
      defs(metal('gold'), stone('#ffffff', '#e8f3ff', '#9cb8d8'), BAND_DEFS, SHINE_DEFS, SHADOW) +
        band(76.5, 5, 'gold') +
        shine(76.5, 4) +
        stones +
        sparkle(...at(0, 76.5), 3.4, '#fff', 'tw') +
        sparkle(...at(120, 76.5), 3, '#fff', 'tw tw2') +
        sparkle(...at(240, 76.5), 3, '#fff', 'tw tw3'),
      SPIN('sh', 8) + TWINKLE
    );
  }

  /** Five gold stars over the top, twinkling one after another. */
  function goldStarsCrown() {
    let stars = '';
    [-44, -22, 0, 22, 44].forEach((a, i) => {
      const [x, y] = at(a, 85);
      const R = i === 2 ? 7.4 : i % 2 ? 5.4 : 4.4;
      stars += `<path class='tw${i % 3 === 1 ? ' tw2' : i % 3 === 2 ? ' tw3' : ''}' d='${star(x, y, R, a)}' fill='url(#m)' stroke='#7a5413' stroke-width='.6'/>`;
    });
    return svg(
      defs(metal('gold'), BAND_DEFS, SHINE_DEFS, SHADOW) +
        band(75.5, 4.2, 'gold') +
        shine(75.5, 3.4) +
        `<g filter='url(#ds)'>${stars}</g>`,
      SPIN('sh', 10) + TWINKLE
    );
  }

  /** Gold dust turning round the picture, two rings in opposite ways. */
  function goldDust() {
    const rnd = seeded(1000);
    let a1 = '';
    let a2 = '';
    for (let i = 0; i < 46; i++) {
      const [x, y] = at(i * 7.83 + rnd() * 4, 79 + rnd() * 3.5);
      a1 += `<circle cx='${x}' cy='${y}' r='${r1(0.6 + rnd() * 1.1)}' opacity='${r1(0.55 + rnd() * 0.45)}'/>`;
    }
    for (let i = 0; i < 18; i++) {
      const [x, y] = at(i * 20 + rnd() * 8, 85 + rnd() * 4);
      a2 += `<circle cx='${x}' cy='${y}' r='${r1(0.5 + rnd() * 0.8)}'/>`;
    }
    return svg(
      defs(metal('gold'), blur('gl', 1.2)) +
        ring(73.2, 'url(#m)', 2) +
        `<g class='d1' fill='#f6c453'>${a1}</g>` +
        `<g class='d2' fill='#ffe9a8' filter='url(#gl)'>${a2}</g>` +
        sparkle(...at(300, 84), 3.6, '#fff6cc', 'tw') +
        sparkle(...at(140, 86), 2.8, '#fff6cc', 'tw tw2'),
      SPIN('d1', 34) + SPIN('d2', 52, -1) + TWINKLE
    );
  }

  /** A watch bezel: black, gold marks and a gold edge. */
  function goldBezel() {
    let ticks = '';
    for (let i = 0; i < 60; i++) {
      const big = i % 5 === 0;
      if (i === 0) continue;
      ticks += place(i * 6, 77.2, `<rect x='-${big ? 0.9 : 0.4}' y='-${big ? 3.2 : 1.8}' width='${big ? 1.8 : 0.8}' height='${big ? 6.4 : 3.6}' rx='.3'/>`, i * 6);
    }
    return svg(
      defs(metal('gold'), lin('bk', METALS.black.s), BAND_DEFS, SHINE_DEFS, SHADOW) +
        ring(77.2, '#000', 11.6, `stroke-opacity='.3' filter='url(#bs)'`) +
        ring(77.2, 'url(#bk)', 10) +
        ring(71.6, 'url(#m)', 1.4) +
        ring(82.8, 'url(#m)', 1.4) +
        `<g fill='url(#m)'>${ticks}</g>` +
        place(0, 77.2, `<path d='M0 4L-4 -3.6H4Z' fill='url(#m)' stroke='#7a5413' stroke-width='.5'/>`) +
        shine(77.2, 7),
      SPIN('sh', 12)
    );
  }

  // ---------------------------------------------------------------- list ---

  const GROUPS = [
    { id: 'classic', name: 'קלאסי' },
    { id: 'lux', name: 'יוקרה' },
    { id: 'energy', name: 'אנרגיה' },
    { id: 'nature', name: 'טבע' },
    { id: 'sky', name: 'שמיים' },
    { id: 'fun', name: 'חמוד' },
    { id: 'hobby', name: 'תחביבים' },
  ];
  // ids are saved in profiles: never reuse or renumber one (1–33 came before 1.2, drawn again in it)
  // ------------------------------------- new in 1.4.0: four per set ---

  // frames 1

  /** Wildflowers on a green vine. */
  function wildflowers() {
    const petals = (n, r, c) => {
      let s = '';
      for (let i = 0; i < n; i++) s += `<ellipse cx='0' cy='${r1(-r * 0.55)}' rx='${r1(r * (n > 6 ? 0.26 : 0.38))}' ry='${r1(r * 0.55)}' fill='${c}' transform='rotate(${r1((i * 360) / n)})'/>`;
      return s;
    };
    const kinds = [['#ff8fab', '#ffd166', 5], ['#ffe066', '#c77d2a', 9], ['#9cc3ff', '#fff3b0', 5], ['#ffffff', '#ffc94a', 9], ['#d3b4f0', '#fff3b0', 5], ['#ff9f6e', '#ffe08a', 6]];
    let leaves = '';
    let flowers = '';
    for (let i = 0; i < 48; i++) {
      const a = i * 7.5 + 3;
      leaves += place(a, 77 + (i % 2 ? 2 : -2), `<path d='M0 0C3 -2.2 7 -2 9.4 0C7 2 3 2.2 0 0Z' fill='${i % 3 ? '#74b25e' : '#4f8a45'}'/><path d='M.6 0H8' stroke='#2f6b33' stroke-width='.35' opacity='.6'/>`, a + (i % 2 ? 55 : -55));
    }
    for (let i = 0; i < 14; i++) {
      const [c, mid, n] = kinds[i % kinds.length];
      const r = i % 2 === 0 ? 8 : 6.4;
      const a = (i * 360) / 14;
      flowers += place(a, 77.5, petals(n, r, c) + `<circle r='${r1(r * 0.28)}' fill='${mid}'/>` + `<circle cx='${r1(-r * 0.1)}' cy='${r1(-r * 0.1)}' r='${r1(r * 0.1)}' fill='#fff' opacity='.75'/>`, a + 12);
    }
    return svg(
      defs(SHADOW) +
        ring(77, '#4f8a45', 1.6) +
        `<g filter='url(#ds)'>${leaves}${flowers}</g>`
    );
  }


  /** A string of small bulbs on a wire, lighting up one after another. */
  function fairyLights() {
    const C = ['#ffd166', '#ff6b8b', '#5ce1ff', '#8dff8a', '#c79bff', '#ff9f4a'];
    const n = 24;
    let bulbs = '';
    let glows = '';
    for (let i = 0; i < n; i++) {
      const a = (i * 360) / n;
      const c = C[i % C.length];
      const k = 'b' + (i % 4);
      glows += place(a, 84.6, `<circle r='5.4' fill='${c}' class='${k}'/>`, a);
      bulbs += place(a, 79.4, `<rect x='-1.5' y='-.6' width='3' height='3' rx='.6' fill='#3b4150'/><path d='M0 -1C3 -1 3.4 4.6 0 8.6C-3.4 4.6 -3 -1 0 -1Z' transform='translate(0 2) scale(1 -1) translate(0 -9.6)' fill='${c}' stroke='#fff' stroke-opacity='.45' stroke-width='.4'/><ellipse cx='-.9' cy='5.4' rx='.6' ry='1.3' fill='#fff' opacity='.75'/>`, a + 180);
    }
    return svg(
      defs(blur('lg', 2.4)) +
        `<path d='${wavy(78, 1.6, 24, Math.PI / 2, 1)}' fill='none' stroke='#2b2f3a' stroke-width='1.2'/>` +
        `<path d='${wavy(78, 1.6, 24, Math.PI / 2, 1)}' fill='none' stroke='#8a93a6' stroke-width='.4' opacity='.6'/>` +
        `<g filter='url(#lg)' opacity='.75'>${glows}</g>` +
        bulbs,
      `@keyframes gl{0%,100%{opacity:.25}50%{opacity:1}}.b0,.b1,.b2,.b3{animation:gl 2.4s ease-in-out infinite}.b1{animation-delay:-.6s}.b2{animation-delay:-1.2s}.b3{animation-delay:-1.8s}`
    );
  }



  /** A sailor's twisted rope with a brass shackle. */
  function sailorRope() {
    let twist = '';
    for (let i = 0; i < 64; i++) {
      const a = (i * 360) / 64;
      twist += place(a, 76.5, `<path d='M-2.6 3.3Q0 0 2.6 -3.3' fill='none' stroke='#7d5a2c' stroke-width='1.3' stroke-linecap='round'/><path d='M-1.2 3.2Q1 0.6 3.4 -2.4' fill='none' stroke='#f2d9a6' stroke-width='.7' stroke-linecap='round' opacity='.8'/>`, a);
    }
    return svg(
      defs(lin('rp', [[0, '#e8c98f'], [0.5, '#c79b58'], [1, '#9a7038']]), metal('gold'), BAND_DEFS, SHADOW) +
        ring(76.5, '#000', 8.4, `stroke-opacity='.3' filter='url(#bs)'`) +
        ring(76.5, 'url(#rp)', 7) +
        twist +
        ring(73, '#6e4c22', 0.6, `stroke-opacity='.7'`) +
        ring(80, '#6e4c22', 0.6, `stroke-opacity='.7'`) +
        `<g filter='url(#ds)' transform='translate(100 181)'><path d='M-7 -4V3A7 7 0 0 0 7 3V-4' fill='none' stroke='url(#m)' stroke-width='3.2'/><rect x='-9.5' y='-6.5' width='19' height='3.4' rx='1.7' fill='url(#m)' stroke='#7a5413' stroke-width='.5'/></g>`
    );
  }

  /** A band of night sky with three small worlds on it. */
  function planetBand() {
    const world = (x, y, r, g, ringed) =>
      (ringed ? `<ellipse cx='${x}' cy='${y}' rx='${r1(r * 1.9)}' ry='${r1(r * 0.55)}' fill='none' stroke='#f3d9a4' stroke-width='1' transform='rotate(-20 ${x} ${y})'/>` : '') +
      `<circle cx='${x}' cy='${y}' r='${r}' fill='url(#${g})'/>` + `<circle cx='${r1(x - r * 0.35)}' cy='${r1(y - r * 0.35)}' r='${r1(r * 0.28)}' fill='#fff' opacity='.55'/>`;
    const rnd = seeded(110);
    let stars = '';
    for (let i = 0; i < 26; i++) { const [x, y] = at(rnd() * 360, 72.5 + rnd() * 9); stars += `<circle cx='${x}' cy='${y}' r='${r1(0.35 + rnd() * 0.5)}' fill='#fff' class='tw${i % 3 ? ' tw2' : i % 2 ? ' tw3' : ''}'/>`; }
    const [x1, y1] = at(20, 77);
    const [x2, y2] = at(140, 77);
    const [x3, y3] = at(255, 77);
    return svg(
      defs(around('sky', [[0.7, '#1c1a4a'], [0.77, '#2b2f7a'], [0.84, '#141236']]), radial('p1', [[0, '#bfe9ff'], [1, '#2d66c8']], 0.35, 0.3, 0.8), radial('p2', [[0, '#ffd8a8'], [1, '#c46a2a']], 0.35, 0.3, 0.8), radial('p3', [[0, '#ffc2d4'], [1, '#b0406e']], 0.35, 0.3, 0.8), BAND_DEFS, SHADOW) +
        ring(77, '#000', 12, `stroke-opacity='.3' filter='url(#bs)'`) +
        ring(77, 'url(#sky)', 10.5) +
        ring(71.9, '#9fb3ff', 0.7, `opacity='.8'`) + ring(82.1, '#9fb3ff', 0.7, `opacity='.8'`) +
        stars +
        `<g class='o1' filter='url(#ds)'>${world(x1, y1, 4.4, 'p1')}</g><g class='o2' filter='url(#ds)'>${world(x2, y2, 3.6, 'p2', true)}</g><g class='o3' filter='url(#ds)'>${world(x3, y3, 3, 'p3')}</g>`,
      SPIN('o1', 40) + SPIN('o2', 40) + SPIN('o3', 40) + TWINKLE
    );
  }


  // frames 2

  /** Seashells, starfish and small pearls on a ring of sand. */
  function seashells() {
    const scallop = (() => {
      let r = '';
      for (let k = -3; k <= 3; k++) r += `<path d='M0 4.6L${r1(k * 2.3)} -6.2' stroke='#c46a4a' stroke-width='.45' opacity='.7'/>`;
      return `<path d='M0 4.6L-8 -3.4C-6 -8 6 -8 8 -3.4Z' fill='url(#sh1)' stroke='#b0563a' stroke-width='.5' stroke-linejoin='round'/>${r}<path d='M-2.4 4.6L-3.4 6.4H3.4L2.4 4.6Z' fill='#e9a184' stroke='#b0563a' stroke-width='.4'/>`;
    })();
    const starfish = (() => {
      let d = '';
      for (let i = 0; i < 10; i++) {
        const a = rad(i * 36);
        const r = i % 2 ? 2.6 : 7.4;
        d += (i ? 'L' : 'M') + r1(r * Math.sin(a)) + ' ' + r1(-r * Math.cos(a));
      }
      let dots = '';
      for (let i = 0; i < 5; i++) dots += `<circle cx='${r1(4 * Math.sin(rad(i * 72)))}' cy='${r1(-4 * Math.cos(rad(i * 72)))}' r='.55' fill='#fff1d6'/>`;
      return `<path d='${d}Z' fill='url(#sf1)' stroke='#c4542a' stroke-width='.55' stroke-linejoin='round'/>${dots}<circle r='.8' fill='#fff1d6'/>`;
    })();
    const snail = `<path d='M-6 3C-6 -3 -1 -6.4 3 -4.4C6.4 -2.6 5.4 2.2 2 2.2C-.4 2.2 -.8 -1 1.2 -1.4' fill='none' stroke='#8a5a8c' stroke-width='1.2' stroke-linecap='round'/><path d='M-6 3C-6 -3 -1 -6.4 3 -4.4C6.4 -2.6 5.4 2.2 2 2.2L-6 3Z' fill='url(#sn1)' opacity='.9'/><path d='M-6 3C-6 -3 -1 -6.4 3 -4.4C6.4 -2.6 5.4 2.2 2 2.2C-.4 2.2 -.8 -1 1.2 -1.4' fill='none' stroke='#6e3f73' stroke-width='.6'/>`;
    const rnd = seeded(127);
    let sand = '';
    for (let i = 0; i < 60; i++) { const [x, y] = at(rnd() * 360, 72.6 + rnd() * 7.2); sand += `<circle cx='${x}' cy='${y}' r='${r1(0.3 + rnd() * 0.35)}'/>`; }
    let s = '';
    const kinds = [scallop, starfish, snail];
    for (let i = 0; i < 9; i++) {
      const a = i * 40 + 20;
      s += place(a, 82, kinds[i % 3], a + (i % 3 === 1 ? 10 : 0), i % 3 === 1 ? 1.4 : 1.55);
      s += `<circle cx='${at(a + 20, 81)[0]}' cy='${at(a + 20, 81)[1]}' r='2.1' fill='url(#pe)' filter='url(#ds)'/>`;
    }
    return svg(
      defs(around('sand', [[0.71, '#e9cf9c'], [0.76, '#f6e3b8'], [0.8, '#d9b77c']]), lin('sh1', [[0, '#ffe2cf'], [0.6, '#f5a98a'], [1, '#d4714f']], 0, 0, 0, 1), lin('sf1', [[0, '#ffb27a'], [1, '#e8613a']]), lin('sn1', [[0, '#f3d6f0'], [1, '#b788b8']]), radial('pe', [[0, '#ffffff'], [0.6, '#f2ece2'], [1, '#c9bfae']], 0.35, 0.3, 0.8), BAND_DEFS, SHADOW) +
        ring(76.2, '#000', 9, `stroke-opacity='.22' filter='url(#bs)'`) +
        ring(76.2, 'url(#sand)', 8) +
        `<g fill='#b8935a' opacity='.55'>${sand}</g>` +
        ring(72.2, '#fff6df', 0.8) +
        `<g filter='url(#ds)'>${s}</g>`
    );
  }



  /** Saturn's rings: the far half passes behind the picture, the near half in front. */
  function saturnRings() {
    const rings = (stroke) =>
      `<g transform='rotate(-18 100 100)' fill='none'>` +
      `<ellipse cx='100' cy='100' rx='95' ry='27' stroke='${stroke || '#c9a46a'}' stroke-width='4.2' opacity='.9'/>` +
      `<ellipse cx='100' cy='100' rx='89' ry='24.5' stroke='${stroke || '#f3dcae'}' stroke-width='3.4'/>` +
      `<ellipse cx='100' cy='100' rx='83.5' ry='22.4' stroke='${stroke || '#a98e6a'}' stroke-width='2' opacity='.85'/></g>`;
    return svg(
      defs(
        `<mask id='bk' maskUnits='userSpaceOnUse' x='0' y='0' width='200' height='200'><rect width='200' height='200' fill='#fff'/><circle cx='100' cy='100' r='70.5' fill='#000'/><g transform='rotate(-18 100 100)'><rect x='0' y='100' width='200' height='100' fill='#fff'/></g></mask>`,
        BAND_DEFS
      ) +
        ring(71.5, '#f3d9a4', 1.8, `opacity='.85'`) +
        ring(74, '#f3d9a4', 0.6, `opacity='.4'`) +
        `<g mask='url(#bk)'><g filter='url(#bs)' opacity='.35'>${rings('#000')}</g>${rings()}</g>` +
        sparkle(...at(300, 92), 2.6, '#fff8e0', 'tw') + sparkle(...at(110, 90), 2.2, '#fff8e0', 'tw tw2'),
      TWINKLE
    );
  }

  /** A copper band with brass gears meshing at two corners. */
  function copperGears() {
    const gear = (teeth, R) => {
      let d = '';
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * 2 * Math.PI;
        const da = Math.PI / teeth;
        [[a - da * 0.62, R * 0.8], [a - da * 0.36, R], [a + da * 0.36, R], [a + da * 0.62, R * 0.8]].forEach(([b, r], k) => { d += (i || k ? 'L' : 'M') + r1(r * Math.sin(b)) + ' ' + r1(-r * Math.cos(b)); });
      }
      let spokes = '';
      for (let k = 0; k < 4; k++) spokes += `<rect x='-.7' y='${r1(-R * 0.62)}' width='1.4' height='${r1(R * 1.24)}' fill='#7a5413' transform='rotate(${k * 45})'/>`;
      return `<path d='${d}Z' fill='url(#m)' stroke='#7a5413' stroke-width='.5'/><circle r='${r1(R * 0.62)}' fill='#c99a44' stroke='#7a5413' stroke-width='.5'/>${spokes}<circle r='${r1(R * 0.2)}' fill='url(#m)' stroke='#5a3c0e' stroke-width='.5'/>`;
    };
    const spot = (x, y, cls, teeth, R, turn = 0) => `<g transform='translate(${r1(x)} ${r1(y)}) rotate(${turn})'><g class='${cls}'>${gear(teeth, R)}</g></g>`;
    // two pairs: a big and a small gear, their teeth meshing
    const pair = (a, big, small, c1, c2) => {
      const [x, y] = at(a, 84);
      const b = rad(a + 90);
      const dist = (big + small) * 0.9;
      return spot(x, y, c1, 12, big) + spot(x + dist * Math.sin(b), y - dist * Math.cos(b), c2, 8, small, 22.5);
    };
    return svg(
      defs(metal('gold'), lin('cu', METALS.rose.s), BAND_DEFS, SHADOW) +
        ring(76, '#000', 8, `stroke-opacity='.3' filter='url(#bs)'`) +
        ring(76, 'url(#cu)', 6) +
        ring(73, '#7d413b', 0.6, `stroke-opacity='.75'`) +
        ring(79, '#7d413b', 0.6, `stroke-opacity='.75'`) +
        beads(24, 76, 0.9, '#7d413b', 0.8) +
        `<g filter='url(#ds)'>${pair(30, 11, 7.4, 'g1', 'g2')}${pair(208, 11, 7.4, 'g1', 'g2')}</g>`,
      `.g1,.g2{transform-box:fill-box;transform-origin:center}@keyframes gr{to{transform:rotate(360deg)}}@keyframes gl{to{transform:rotate(-360deg)}}.g1{animation:gr 18s linear infinite}.g2{animation:gl 12s linear infinite}`
    );
  }


  /** Peacock feathers fanning out all round, each with its eye. */
  function peacockEyes() {
    let back = '';
    let front = '';
    const feather = (len, s) => {
      let barbs = '';
      for (let k = -4; k <= 4; k++) barbs += `<path d='M0 0Q${r1(k * 1.2)} ${r1(-len * 0.5)} ${r1(k * 2.1)} ${r1(-len * 0.92)}' fill='none' stroke='#7fbf4f' stroke-width='.4' opacity='.75'/>`;
      return `<g transform='scale(${s})'>${barbs}<path d='M0 ${r1(-len * 0.45)}C5.6 ${r1(-len * 0.55)} 6 ${r1(-len - 1)} 0 ${r1(-len - 2)}C-6 ${r1(-len - 1)} -5.6 ${r1(-len * 0.55)} 0 ${r1(-len * 0.45)}Z' fill='url(#e1)'/>` +
        `<ellipse cx='0' cy='${r1(-len * 0.8)}' rx='3.4' ry='4.2' fill='#c9963a'/><ellipse cx='0' cy='${r1(-len * 0.79)}' rx='2.6' ry='3.3' fill='#14a3a0'/><ellipse cx='0' cy='${r1(-len * 0.77)}' rx='1.5' ry='2' fill='#0b2a6e'/><path d='M0 0V${r1(-len * 0.5)}' stroke='#d9e8a0' stroke-width='.5'/></g>`;
    };
    for (let i = 0; i < 18; i++) {
      const a = i * 20;
      back += place(a + 10, 72.5, `<use href='#pb'/>`, a + 10);
      front += place(a, 72.5, `<use href='#pf'/>`, a);
    }
    return svg(
      defs(lin('e1', [[0, '#d6e05a'], [0.55, '#3e9a52'], [1, '#1f6b46']], 0, 0, 0, 1), `<g id='pf'>${feather(16, 1)}</g><g id='pb'>${feather(14, 0.82)}</g>`, BAND_DEFS, SHADOW) +
        `<g filter='url(#ds)'><g opacity='.85'>${back}</g>${front}</g>` +
        ring(72.6, '#0f5f6a', 3.2) + ring(72.6, '#4fd1c5', 0.9, `opacity='.85'`) +
        sparkle(...at(318, 93), 2.6, '#f1ffe8', 'tw') + sparkle(...at(140, 93), 2.2, '#f1ffe8', 'tw tw2'),
      TWINKLE
    );
  }


  // gold

  /** Gold filigree scrolls round a fine band. */
  function goldFiligree() {
    const scroll = `<path d='M-11 0C-11 -5 -6 -8 -2.5 -5.4C0 -3.6 -1.4 -0.6 -3.6 -1.4M11 0C11 -5 6 -8 2.5 -5.4C0 -3.6 1.4 -0.6 3.6 -1.4M-11 0C-8 3 -3 2.6 0 0C3 2.6 8 3 11 0' fill='none' stroke='url(#fg)' stroke-width='1.3' stroke-linecap='round'/><circle cy='-9.4' r='1.2' fill='url(#fg)'/>`;
    let s = '';
    for (let i = 0; i < 12; i++) s += place(i * 30, 82, scroll, i * 30);
    return svg(
      defs(metal('gold'), lin('fg', [[0, '#fff2c2'], [0.5, '#d9a441'], [1, '#a9761f']]), BAND_DEFS, SHINE_DEFS, SHADOW) +
        band(75.5, 3.6, 'gold') +
        `<g filter='url(#ds)'>${s}</g>` +
        beads(12, 82, 0.9, '#fbe5a0', 1, null).replace(/<g /, `<g transform='rotate(15 100 100)' `) +
        shine(75.5, 3),
      SPIN('sh', 10)
    );
  }

  /** Ruby baguettes and small diamonds set in gold. */
  function goldRuby() {
    const e = METALS.gold.edge;
    let s = '';
    for (let i = 0; i < 8; i++) {
      const a = i * 45;
      s += place(a, 76.5, `<rect x='-5.2' y='-2.6' width='10.4' height='5.2' rx='.6' fill='url(#m)' stroke='${e}' stroke-width='.5'/><rect x='-4.2' y='-1.8' width='8.4' height='3.6' fill='url(#em)'/><path d='M-4.2 -1.8L-2.8 -.6H2.8L4.2 -1.8M-4.2 1.8L-2.8 .6H2.8L4.2 1.8M-2.8 -.6V.6M2.8 -.6V.6' fill='none' stroke='#ffd8de' stroke-width='.35' opacity='.7'/>`, a + 90);
      s += gem(...at(a + 22.5, 76.5), 2.4, e);
    }
    return svg(
      defs(metal('gold'), lin('em', [[0, '#ff9aa8'], [0.5, '#c8102e'], [1, '#5c0014']]), stone('#ffffff', '#e8f3ff', '#9cb8d8'), BAND_DEFS, SHINE_DEFS, SHADOW) +
        band(76.5, 6.4, 'gold') +
        shine(76.5, 5) +
        `<g filter='url(#ds)'>${s}</g>` +
        sparkle(...at(315, 76.5), 3, '#fff', 'tw') + sparkle(...at(135, 76.5), 2.6, '#fff', 'tw tw2'),
      SPIN('sh', 12) + TWINKLE
    );
  }

  /** Art deco: a stepped gold band with four sunburst fans. */
  function goldDeco() {
    let rays = '';
    for (let k = 0; k < 9; k++) {
      const b = rad(-80 + k * 20);
      const L = k % 2 ? 11 : 15.5;
      rays += `<path d='M0 0L${r1(L * Math.sin(b - 0.07))} ${r1(-L * Math.cos(b - 0.07))}L${r1(L * Math.sin(b + 0.07))} ${r1(-L * Math.cos(b + 0.07))}Z' fill='url(#m)' stroke='#7a5413' stroke-width='.3'/>`;
    }
    const fan = rays + `<path d='M-6 0A6 6 0 0 1 6 0Z' fill='url(#m)' stroke='#7a5413' stroke-width='.5'/>`;
    let s = '';
    for (const a of [45, 135, 225, 315]) s += place(a, 78.4, fan, a);
    for (const a of [0, 90, 180, 270]) s += place(a, 79.6, `<path d='M-6 2.4H6V0H3.6V-2.4H1.4V-4.6H-1.4V-2.4H-3.6V0H-6Z' fill='url(#m)' stroke='#7a5413' stroke-width='.4'/>`, a);
    return svg(
      defs(metal('gold'), BAND_DEFS, SHINE_DEFS, SHADOW) +
        band(74.4, 3.4, 'gold') +
        ring(78.6, 'url(#m)', 1) +
        ring(81.4, '#c99a3e', 0.6, `opacity='.8'`) +
        `<g filter='url(#ds)'>${s}</g>` +
        shine(74.4, 3),
      SPIN('sh', 9)
    );
  }


  /** A gold lotus: two rings of wide petals opening round the picture. */
  function goldLotus() {
    let back = '';
    let front = '';
    const petal = (len, w, g) => `<path d='M0 2C${w} ${r1(-len * 0.15)} ${r1(w * 0.95)} ${r1(-len * 0.7)} 0 ${-len}C${r1(-w * 0.95)} ${r1(-len * 0.7)} ${-w} ${r1(-len * 0.15)} 0 2Z' fill='url(#${g})' stroke='#8a5a14' stroke-width='.5'/><path d='M0 0V${r1(-len * 0.8)}M0 ${r1(-len * 0.2)}L${r1(w * 0.45)} ${r1(-len * 0.65)}M0 ${r1(-len * 0.2)}L${r1(-w * 0.45)} ${r1(-len * 0.65)}' fill='none' stroke='#fff3c4' stroke-width='.45' opacity='.7'/>`;
    for (let i = 0; i < 12; i++) {
      const a = i * 30;
      back += place(a + 15, 72, petal(17, 7.6, 'p2'), a + 15);
      front += place(a, 72, petal(13, 6.4, 'p1'), a);
    }
    return svg(
      defs(lin('p1', [[0, '#fff4cc'], [0.45, '#efc865'], [1, '#b07c22']], 0, 0, 0, 1), lin('p2', [[0, '#f8db8a'], [0.6, '#bf8a2c'], [1, '#7a5413']], 0, 0, 0, 1), metal('gold'), BAND_DEFS, SHADOW) +
        `<g filter='url(#ds)'>${back}${front}</g>` +
        band(72.2, 2.6, 'gold') +
        sparkle(...at(330, 92), 3, '#fff8d6', 'tw') + sparkle(...at(60, 91), 2.4, '#fff8d6', 'tw tw2') + sparkle(...at(190, 92), 2.4, '#fff8d6', 'tw tw3'),
      TWINKLE
    );
  }


  // frames 3: a lake and its forest

  /** Fern fronds curling round, with a fiddlehead where they meet. */
  function ferns() {
    let s = '';
    for (let k = 0; k < 4; k++) {
      const a0 = k * 90 + 8;
      let leaf = '';
      for (let i = 0; i < 17; i++) {
        const t = i / 16;
        const a = a0 + 4 + t * 72;
        const L = r1(4 + 9.5 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)));
        const g = i % 2 ? '#5fa958' : '#4a9150';
        const p = `<path d='M0 0C${r1(L * 0.25)} -1.9 ${r1(L * 0.7)} -1.7 ${L} 0C${r1(L * 0.7)} 1.3 ${r1(L * 0.25)} 1.4 0 0Z' fill='${g}'/><path d='M.5 0H${r1(L * 0.8)}' stroke='#d3efb0' stroke-width='.35' opacity='.65'/>`;
        leaf += place(a, 77, p, a - 38) + place(a, 77, p.replace(g, i % 2 ? '#3b7d47' : '#478d4d'), a + 40, 0.62);
      }
      const [cx, cy] = at(a0 + 81, 78.6);
      s +=
        leaf +
        `<path d='${arc(a0, a0 + 77, 77)}' fill='none' stroke='#2d6638' stroke-width='1.3' stroke-linecap='round'/>` +
        `<g transform='translate(${cx} ${cy}) rotate(${a0 + 81})'><path d='M-5 -1.2C-1 -7.6 6.4 -4.4 5.2 1C4.2 5 -1 4.8 -1.2 1.4C-1.2 -1 2.2 -1.4 2.4 .8' fill='none' stroke='#2d6638' stroke-width='2.5' stroke-linecap='round'/><path d='M-5 -1.2C-1 -7.6 6.4 -4.4 5.2 1C4.2 5 -1 4.8 -1.2 1.4C-1.2 -1 2.2 -1.4 2.4 .8' fill='none' stroke='#8ccf74' stroke-width='1.3' stroke-linecap='round'/></g>`;
    }
    return svg(defs(SHADOW) + `<g filter='url(#ds)'>${s}</g>`);
  }

  /** A reef: branching coral growing outwards, small bubbles rising. */
  function coral() {
    const rnd = seeded(162);
    const C = [['#ff7f6b', '#ffb09c'], ['#f25c7e', '#ff9db2'], ['#ff9d5c', '#ffd0a3'], ['#c86bd1', '#e9aef0']];
    const branch = (len, w, c, hi) => {
      let d = '';
      let tips = '';
      const grow = (x, y, dir, L, W, n) => {
        const x1 = r1(x + L * Math.sin(dir));
        const y1 = r1(y - L * Math.cos(dir));
        d += `<path d='M${r1(x)} ${r1(y)}Q${r1((x + x1) / 2 + (rnd() - 0.5) * 2)} ${r1((y + y1) / 2)} ${x1} ${y1}' stroke-width='${r1(W)}'/>`;
        if (n) {
          grow(x1, y1, dir - 0.35 - rnd() * 0.35, L * 0.72, W * 0.76, n - 1);
          grow(x1, y1, dir + 0.35 + rnd() * 0.35, L * 0.72, W * 0.76, n - 1);
        } else tips += `<circle cx='${x1}' cy='${y1}' r='${r1(W * 0.36)}'/>`;
      };
      grow(0, 2, 0, len, w, 2);
      return `<g fill='none' stroke='${c}' stroke-linecap='round'>${d}</g><g fill='${hi}'>${tips}</g>`;
    };
    let s = '';
    for (let i = 0; i < 20; i++) {
      const a = i * 18 + (rnd() - 0.5) * 5;
      const [c, hi] = C[i % 4];
      s += place(a, 74.5, branch(i % 2 ? 5.6 : 7.4, i % 2 ? 2.6 : 3.1, c, hi), a);
    }
    let b = '';
    for (let i = 0; i < 9; i++) {
      const a = i * 40 + 12;
      const [x, y] = at(a, 91 + rnd() * 5);
      b += `<circle class='tw${i % 3 ? ' tw2' : ''}' cx='${x}' cy='${y}' r='${r1(1 + rnd())}' fill='#bff1ff' fill-opacity='.35' stroke='#7fd6ee' stroke-width='.5'/>`;
    }
    return svg(
      defs(around('sea', [[0.7, '#0f7f96'], [0.745, '#3cc3cf'], [0.79, '#0c6d86']]), BAND_DEFS, SHADOW) +
        ring(74.5, '#000', 7.4, `stroke-opacity='.25' filter='url(#bs)'`) + ring(74.5, 'url(#sea)', 6) +
        `<g filter='url(#ds)'>${s}</g>` + b,
      TWINKLE
    );
  }

  /** Worn pieces of sea glass laid side by side. */
  function seaGlass() {
    const rnd = seeded(163);
    const C = [['#c9f3e6', '#58bfa4'], ['#d2efff', '#5aa9d2'], ['#e4f6cf', '#8dbb62'], ['#f6f4ea', '#b9b49c'], ['#d3f0ef', '#3d9aa3'], ['#ffe3cf', '#d99468']];
    let d = '';
    let s = '';
    C.forEach(([a, b], i) => (d += lin('g' + i, [[0, '#ffffff'], [0.25, a], [1, b]])));
    let a = 0;
    let i = 0;
    while (a < 356) {
      const w = Math.min(360 - a, 10 + rnd() * 9);
      const mid = a + w / 2;
      const hw = r1((w / 2 - 0.9) * 1.36);
      const t = () => r1(4.7 + rnd() * 2);
      const [q, e, r, u] = [t(), t(), t(), t()];
      const p = `M${-hw} ${r1(-q * 0.5)}Q${r1(-hw * 0.9)} ${-q} ${r1(-hw * 0.35)} ${-q}Q${r1(hw * 0.5)} ${r1(-e - 0.6)} ${r1(hw * 0.85)} ${r1(-e * 0.7)}Q${hw} 0 ${r1(hw * 0.88)} ${r1(r * 0.7)}Q${r1(hw * 0.4)} ${r} ${r1(-hw * 0.5)} ${u}Q${r1(-hw * 1.02)} ${r1(u * 0.8)} ${-hw} ${r1(-q * 0.5)}Z`;
      s += place(mid, 77.4, `<path d='${p}' fill='url(#g${i % 6})' fill-opacity='.94' stroke='#fff' stroke-opacity='.75' stroke-width='.6'/><path d='M${r1(-hw * 0.6)} ${r1(-q * 0.55)}Q0 ${r1(-q * 0.85)} ${r1(hw * 0.45)} ${r1(-e * 0.55)}' fill='none' stroke='#fff' stroke-width='1' stroke-linecap='round' opacity='.75'/>`, mid);
      a += w;
      i += rnd() > 0.7 ? 2 : 1;
    }
    return svg(defs(d, SHADOW) + `<g filter='url(#ds)'>${s}</g>`);
  }

  /** Soft feathers tucked one over the other. */
  function feathers() {
    const kinds = [['#f7f2ea', '#cdb9a0', '#8c7660'], ['#d7e6ee', '#7ea5b8', '#446a7e'], ['#f3dcc4', '#c98d5d', '#84512e']];
    let s = '';
    let d = '';
    kinds.forEach(([a, b, c], i) => (d += lin('f' + i, [[0, a], [0.6, b], [1, c]], 0, 1, 0, 0)));
    for (let i = 0; i < 30; i++) {
      const k = i % 3;
      const a = i * 12;
      let barbs = '';
      for (let j = 1; j < 7; j++) barbs += `M0 ${r1(-j * 2.7)}L3.4 ${r1(-j * 2.7 - 2.6)}M0 ${r1(-j * 2.7)}L-3.4 ${r1(-j * 2.7 - 2.6)}`;
      s += place(a, 72.5, `<path d='M0 2C4.6 -2 6.4 -12 1.4 -21.5L.4 -18.4L-.6 -22C-6 -13 -4.8 -3 0 2Z' fill='url(#f${k})' stroke='${kinds[k][2]}' stroke-width='.35' stroke-opacity='.7'/><path d='${barbs}' stroke='${kinds[k][2]}' stroke-width='.3' opacity='.55'/><path d='M0 3V-19' stroke='#fff' stroke-width='.7' opacity='.85'/>`, a + 52);
    }
    return svg(defs(d, metal('rose'), BAND_DEFS, SHADOW) + `<g filter='url(#ds)'>${s}</g>` + band(72.3, 2.6, 'rose'));
  }

  /** Dusk in tall grass, and fireflies that glow and fade. */
  function fireflies() {
    const rnd = seeded(165);
    let grass = '';
    for (let i = 0; i < 120; i++) {
      const a = i * 3 + rnd() * 2;
      const L = r1(5 + rnd() * 9);
      const lean = r1((rnd() - 0.5) * 7);
      grass += place(a, 78, `<path d='M-1 1Q${r1(lean * 0.3 - 0.4)} ${r1(-L * 0.6)} ${lean} ${-L}Q${r1(lean * 0.3 + 0.9)} ${r1(-L * 0.5)} 1 1Z' fill='${['#1f4d43', '#2d6a55', '#173b38'][i % 3]}'/>`, a);
    }
    let f = '';
    for (let i = 0; i < 13; i++) {
      const [x, y] = at(i * 27.7 + rnd() * 10, 77 + rnd() * 17);
      f += `<g class='ff f${i % 4}'><circle cx='${x}' cy='${y}' r='4.6' fill='url(#gw)'/><circle cx='${x}' cy='${y}' r='1.1' fill='#fbffd0'/></g>`;
    }
    return svg(
      defs(around('dusk', [[0.7, '#0f2b33'], [0.76, '#1f5049'], [0.81, '#12333a']]), radial('gw', [[0, '#f4ff9a', 0.95], [0.4, '#d8f25a', 0.45], [1, '#d8f25a', 0]]), BAND_DEFS, SHADOW) +
        `<g filter='url(#ds)'>${grass}</g>` + ring(75.8, 'url(#dusk)', 9) + ring(71.4, '#9fd08a', 0.6, `opacity='.55'`) + f,
      `@keyframes ff{0%,100%{opacity:.12}45%,60%{opacity:1}}.ff{animation:ff 4.4s ease-in-out infinite}.f1{animation-delay:-1.1s}.f2{animation-delay:-2.4s}.f3{animation-delay:-3.3s}`
    );
  }

  /** Lily pads and water lilies on a ring of still water. */
  function waterLilies() {
    let pads = '';
    let flowers = '';
    const pad = (s, c, turn) =>
      `<g transform='rotate(${turn}) scale(${s})'><path d='M0 0L-2 -7.8A8 8 0 1 0 2 -7.8Z' fill='${c}' stroke='#2a6b48' stroke-width='.5'/><path d='M0 0L-6.6 -3M0 0L-6.8 3M0 0L-2.6 7M0 0L2.6 7M0 0L6.8 3M0 0L6.6 -3' stroke='#cdeebb' stroke-width='.4' opacity='.6'/></g>`;
    const lily = (c1, c2) => {
      let s = '';
      for (let i = 0; i < 9; i++) s += `<path d='M0 0C3 -2.6 2.6 -6.6 0 -8.6C-2.6 -6.6 -3 -2.6 0 0Z' fill='${c1}' stroke='${c2}' stroke-width='.35' transform='rotate(${i * 40})'/>`;
      for (let i = 0; i < 7; i++) s += `<path d='M0 0C2 -1.8 1.8 -4.4 0 -5.6C-1.8 -4.4 -2 -1.8 0 0Z' fill='#fff' transform='rotate(${r1(i * 51.4 + 20)})' opacity='.92'/>`;
      return s + `<circle r='1.7' fill='#ffd24d'/><circle cx='-.4' cy='-.4' r='.6' fill='#fff3bd'/>`;
    };
    for (let i = 0; i < 16; i++) {
      const a = i * 22.5 + (i % 3) * 3;
      pads += place(a, i % 2 ? 80.6 : 75.4, pad([0.95, 0.68, 0.8][i % 3], ['#5cab68', '#7cc276', '#469463'][i % 3], (i * 77) % 360), 0);
    }
    [[24, '#ffc4d8', '#e681a5'], [97, '#fff3f7', '#e3a9bf'], [150, '#ffc4d8', '#e681a5'], [222, '#e7d3ff', '#a884d6'], [283, '#fff3f7', '#e3a9bf'], [336, '#ffc4d8', '#e681a5']].forEach(([a, c1, c2], i) => {
      flowers += place(a, 78, lily(c1, c2), a, i % 2 ? 0.86 : 1.08);
    });
    return svg(
      defs(around('w', [[0.69, '#1d6f86'], [0.76, '#58b9c4'], [0.82, '#3796aa'], [0.87, '#1d6f86']]), BAND_DEFS, SHADOW) +
        ring(78, '#000', 15.5, `stroke-opacity='.25' filter='url(#bs)'`) + ring(78, 'url(#w)', 14) +
        `<g fill='none' stroke='#e6fbff' stroke-width='.5' opacity='.6'><path d='${wavy(74, 0.6, 18)}'/><path d='${wavy(78.4, 0.7, 14, 1)}'/><path d='${wavy(82.6, 0.6, 20, 2)}'/></g>` +
        `<g filter='url(#ds)'>${pads}</g><g filter='url(#ds)'>${flowers}</g>`
    );
  }

  /** Little mushrooms on a ring of moss. */
  function mushrooms() {
    const rnd = seeded(167);
    let moss = '';
    for (let i = 0; i < 90; i++) {
      const [x, y] = at(i * 4, 74.6 + rnd() * 5);
      moss += `<circle cx='${x}' cy='${y}' r='${r1(2 + rnd() * 1.6)}' fill='${['#6d9c4a', '#86b558', '#568240', '#99c46a'][i % 4]}'/>`;
    }
    const cap = (c, dots) =>
      `<path d='M-1.7 1L-1.3 -6H1.3L1.7 1Z' fill='#f5ead6' stroke='#c9b48e' stroke-width='.35'/><path d='M-7 -5.4C-6.6 -13.6 6.6 -13.6 7 -5.4C4 -3.9 -4 -3.9 -7 -5.4Z' fill='url(#${c})' stroke='#000' stroke-opacity='.25' stroke-width='.4'/>` +
      (dots ? `<g fill='#fff' opacity='.95'><ellipse cx='-3.4' cy='-7.6' rx='1.2' ry='.9'/><ellipse cx='.4' cy='-9.7' rx='1.5' ry='1.1'/><ellipse cx='3.8' cy='-7.2' rx='1.1' ry='.9'/></g>` : `<path d='M-4.4 -8.6Q-2.4 -11 .4 -11' fill='none' stroke='#fff' stroke-width='.9' stroke-linecap='round' opacity='.6'/>`);
    let m = '';
    for (let i = 0; i < 12; i++) {
      const a = i * 30 + (i % 2 ? 6 : 0);
      m += place(a, 78.5, cap(i % 3 === 1 ? 'br' : 'rd', i % 3 !== 1), a + (i % 2 ? 7 : -5), i % 2 ? 0.8 : 1.12);
      m += place(a + 11, 78.4, cap(i % 3 === 1 ? 'rd' : 'br', i % 3 === 1), a + 21, 0.52);
    }
    return svg(
      defs(lin('rd', [[0, '#ff8d7a'], [0.5, '#e24a3f'], [1, '#a82a2c']]), lin('br', [[0, '#e8bb86'], [0.55, '#b97c46'], [1, '#7e4e29']]), BAND_DEFS, SHADOW) +
        ring(77, '#000', 9, `stroke-opacity='.25' filter='url(#bs)'`) + ring(76.4, '#4c7439', 7) + moss + `<g filter='url(#ds)'>${m}</g>`
    );
  }

  /** Sprigs of lavender tied into a wreath. */
  function lavender() {
    const V = ['#8f6fd1', '#a98ae3', '#7453b8', '#c1a7ef'];
    let s = '';
    for (let i = 0; i < 18; i++) {
      const a = i * 20;
      let buds = '';
      for (let j = 0; j < 6; j++) {
        const y = r1(-6 - j * 2.5);
        const w = r1(2.3 - j * 0.24);
        buds += `<ellipse cx='${-w}' cy='${y}' rx='1.7' ry='1.35' fill='${V[(i + j) % 4]}' transform='rotate(28 ${-w} ${y})'/><ellipse cx='${w}' cy='${y}' rx='1.7' ry='1.35' fill='${V[(i + j + 1) % 4]}' transform='rotate(-28 ${w} ${y})'/>`;
      }
      s += place(a, 74.6, `<path d='M0 5V-20' stroke='#6f9a62' stroke-width='.9' stroke-linecap='round'/><path d='M0 2C-4 0 -5.4 -4 -5 -7C-2.4 -5.4 -.6 -2.6 0 2Z' fill='#8cb57a'/>${buds}<ellipse cx='0' cy='-21.4' rx='1.3' ry='1.7' fill='${V[3]}'/>`, a + 58);
    }
    return svg(
      defs(SHADOW, lin('rb', [[0, '#fff'], [1, '#d7c8f2']])) + ring(74, '#6f9a62', 1.4) + `<g filter='url(#ds)'>${s}</g>` +
        `<g filter='url(#ds)' transform='translate(100 175.5)'><path d='M0 0C-4 -7 -13 -6.4 -12 0C-11.4 5 -4 4.4 0 0C4 -7 13 -6.4 12 0C11.4 5 4 4.4 0 0Z' fill='url(#rb)' stroke='#8f6fd1' stroke-width='.5'/><path d='M-1 1L-5.6 12L-2.4 11L-.6 13L1 2ZM1 1L6.4 11L3 11L1.8 13.4L-.6 2Z' fill='url(#rb)' stroke='#8f6fd1' stroke-width='.5'/><circle r='2.1' fill='#8f6fd1'/></g>`
    );
  }

  /** A slice of birch: pale bark outside, the year rings within. */
  function birch() {
    const rnd = seeded(169);
    let marks = '';
    for (let i = 0; i < 46; i++) {
      const a = i * 7.8 + rnd() * 4;
      const d = 78.6 + rnd() * 5.4;
      marks += `<path d='${arc(a, a + 1.6 + rnd() * 4.4, r1(d))}' fill='none' stroke='#3b3531' stroke-width='${r1(0.6 + rnd() * 1.1)}' stroke-linecap='round' opacity='${r1(0.5 + rnd() * 0.45)}'/>`;
    }
    const leaf = (c) => `<path d='M0 0C5 -2.4 6 -8.6 0 -13.4C-6 -8.6 -5 -2.4 0 0Z' fill='${c}' stroke='#44703a' stroke-width='.4'/><path d='M0 1.6V-11M0 -3L2.6 -5.4M0 -3L-2.6 -5.4M0 -6.4L2 -8.4M0 -6.4L-2 -8.4' stroke='#e6f3c4' stroke-width='.45' fill='none' opacity='.8'/>`;
    return svg(
      defs(around('bk', [[0.76, '#c9bca8'], [0.8, '#fbf7ef'], [0.85, '#d9cfbe']]), BAND_DEFS, SHADOW) +
        ring(77.8, '#000', 16, `stroke-opacity='.28' filter='url(#bs)'`) +
        ring(74, '#e9c795', 7.4) +
        `<g fill='none' stroke='#b98550' stroke-width='.55'><path d='${wavy(71.8, 0.35, 7)}' opacity='.7'/><path d='${wavy(73.6, 0.4, 6, 1)}' opacity='.85'/><path d='${wavy(75.4, 0.4, 8, 2)}' opacity='.7'/></g>` +
        ring(77.4, '#7a5334', 1.1) + `<path d='${wavy(81.2, 0.5, 11, 1)}' fill='none' stroke='url(#bk)' stroke-width='7'/>` + marks +
        `<g filter='url(#ds)'>${place(128, 81, leaf('#8dbb58'), 88)}${place(133, 80, leaf('#6ea24b'), 150)}${place(139, 82, leaf('#a9cf6a'), 200, 0.85)}${place(312, 82, leaf('#8dbb58'), 262, 0.9)}${place(318, 82, leaf('#6ea24b'), 330)}</g>`
    );
  }

  /** Two koi swimming slowly round a pond. */
  function koi() {
    const fish = (c, spots) =>
      `<path d='M-15 0C-19 -5 -23 -6 -25.6 -5C-23.4 -2 -23.4 2 -25.6 5C-23 6 -19 5 -15 0Z' fill='${c}' opacity='.9'><animateTransform attributeName='transform' type='rotate' values='-11 -14 0;11 -14 0;-11 -14 0' dur='1.6s' repeatCount='indefinite'/></path>` +
      `<path d='M3 -4C1 -9 -3 -10 -5.4 -9C-5 -6 -3 -4 -1 -3.6ZM3 4C1 9 -3 10 -5.4 9C-5 6 -3 4 -1 3.6Z' fill='${c}' opacity='.8'/>` +
      `<path d='M14 0C11 -5.4 1 -6.4 -6 -3.4C-10 -1.8 -13 -.8 -16 0C-13 .8 -10 1.8 -6 3.4C1 6.4 11 5.4 14 0Z' fill='#fffaf2' stroke='#c9b7a2' stroke-width='.4'/>` + spots +
      `<circle cx='10' cy='-2.5' r='.75' fill='#2a2420'/><circle cx='10' cy='2.5' r='.75' fill='#2a2420'/><path d='M4 -.6Q-4 -1.2 -11 0' stroke='#fff' stroke-width='.8' fill='none' opacity='.8'/>`;
    const red = `<path d='M12 -1.6C10 -4.6 6 -5 5 -3C4.4 -1 7 .8 10 .4ZM1 -5C-3 -5.4 -6 -2.6 -5 0C-3 2 1.4 1.4 2.6 -1.4ZM-8 1.6C-10 1.8 -12 .8 -12.6 0C-11 -1.4 -8.6 -1.4 -7.4 0Z' fill='#ee5a36'/>`;
    const gold = `<path d='M13 0C10.6 -4.8 1.4 -5.8 -5.4 -3.1C-9 -1.6 -12 -.8 -15 0C-12 .8 -9 1.6 -5.4 3.1C1.4 5.8 10.6 4.8 13 0Z' fill='#f7b13c'/><path d='M3 -4.8C0 -5 -3 -4 -4 -2.6C-1 -1.6 2 -2 3.6 -3ZM-2 3.8C-5 3.4 -7.4 2.4 -8.4 1.4C-6 .4 -3 1 -1.4 2Z' fill='#e27a22'/>`;
    return svg(
      defs(around('w', [[0.69, '#0f4f63'], [0.765, '#2f93a5'], [0.8, '#2a8499'], [0.88, '#0f4f63']]), BAND_DEFS, SHADOW) +
        ring(78.4, '#000', 18, `stroke-opacity='.28' filter='url(#bs)'`) + ring(78.4, 'url(#w)', 16) + ring(70.7, '#cfeff2', 0.7, `opacity='.7'`) + ring(86.1, '#cfeff2', 0.7, `opacity='.6'`) +
        `<g fill='none' stroke='#dcfbff' stroke-width='.5' opacity='.5'><path d='${wavy(74.6, 0.6, 16)}'/><path d='${wavy(82.4, 0.7, 13, 1)}'/></g>` +
        `<g fill='none' stroke='#eaffff' stroke-width='.6'><g class='tw'><circle cx='${at(200, 79)[0]}' cy='${at(200, 79)[1]}' r='4.5'/><circle cx='${at(200, 79)[0]}' cy='${at(200, 79)[1]}' r='2.2'/></g><g class='tw tw2'><circle cx='${at(20, 78)[0]}' cy='${at(20, 78)[1]}' r='4'/><circle cx='${at(20, 78)[0]}' cy='${at(20, 78)[1]}' r='1.9'/></g></g>` +
        `<g class='k1' filter='url(#ds)'>${place(318, 78.4, fish('#ee5a36', red), 318)}</g><g class='k1' filter='url(#ds)'>${place(128, 78.4, fish('#f7b13c', gold), 128)}</g>`,
      SPIN('k1', 34) + TWINKLE
    );
  }


  const FRAMES = [
    { id: 34, group: 'classic', name: 'זהב', make: plainMetal('gold') },
    { id: 35, group: 'classic', name: 'כסף', make: plainMetal('silver') },
    { id: 36, group: 'classic', name: 'זהב ורוד', make: plainMetal('rose') },
    { id: 37, group: 'classic', name: 'שחור וזהב', make: matteBlack },
    { id: 38, group: 'classic', name: 'לבן', make: cleanWhite },
    { id: 39, group: 'classic', name: 'קו כפול', make: doubleLine },
    { id: 40, group: 'classic', name: 'נקודות', make: dotted },
    { id: 41, group: 'classic', name: 'מקווקו', make: dashed },
    { id: 42, group: 'classic', name: 'ירוק מנטה', make: gradientRing([[0, '#09c286'], [1, '#00a6d6']]) },
    { id: 43, group: 'classic', name: 'שקיעה', make: gradientRing([[0, '#ffb347'], [0.5, '#ff6f61'], [1, '#d6407e']]) },
    { id: 44, group: 'classic', name: 'אוקיינוס', make: gradientRing([[0, '#6dd5ed'], [1, '#2b58a6']]) },
    { id: 1, group: 'lux', name: 'זהב מלכותי', make: royalGold },
    { id: 14, group: 'lux', name: 'כסף וספירים', make: royalSilver },
    { id: 46, group: 'lux', name: 'אזמרגדים', make: emeralds },
    { id: 15, group: 'lux', name: 'יהלומים', make: diamonds },
    { id: 45, group: 'lux', name: 'פנינים', make: pearls },
    { id: 2, group: 'lux', name: 'עלי דפנה', make: laurel },
    { id: 3, group: 'lux', name: 'כתר', make: crown },
    { id: 25, group: 'lux', name: 'כוכבי זהב', make: goldStars },
    { id: 47, group: 'lux', name: 'תחרה', make: lace },
    { id: 4, group: 'energy', name: 'להבות', make: fire },
    { id: 17, group: 'energy', name: 'אש כחולה', make: blueFire },
    { id: 16, group: 'energy', name: 'ברקים', make: lightning },
    { id: 6, group: 'energy', name: 'ניאון', make: neon },
    { id: 7, group: 'energy', name: 'סייבר', make: cyber },
    { id: 18, group: 'energy', name: 'גיימר', make: gamer },
    { id: 53, group: 'energy', name: 'רטרו', make: retro },
    { id: 54, group: 'energy', name: 'גליץ\'', make: glitch },
    { id: 5, group: 'nature', name: 'קריסטלי קרח', make: ice },
    { id: 49, group: 'nature', name: 'פתיתי שלג', make: snowflakes },
    { id: 11, group: 'nature', name: 'פריחת דובדבן', make: sakura },
    { id: 19, group: 'nature', name: 'זר פרחים', make: flowerCrown },
    { id: 23, group: 'nature', name: 'ורדים', make: roses },
    { id: 20, group: 'nature', name: 'עלי סתיו', make: autumn },
    { id: 48, group: 'nature', name: 'עלים טרופיים', make: tropical },
    { id: 21, group: 'nature', name: 'גלי ים', make: ocean },
    { id: 22, group: 'nature', name: 'פרפרים', make: butterflies },
    { id: 50, group: 'sky', name: 'שמש', make: sun },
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
    { id: 52, group: 'hobby', name: 'כדורסל', make: basketball },
    { id: 51, group: 'hobby', name: 'עדשת מצלמה', make: lens },
    { id: 101, group: 'lux', name: 'ויטראז\'', make: stainedGlass },
    { id: 102, group: 'lux', name: 'קריסטל', make: crystal },
    { id: 103, group: 'fun', name: 'אוריגמי', make: origami },
    { id: 104, group: 'energy', name: 'הולוגרמה', make: holoRing },
    { id: 105, group: 'energy', name: 'פריזמה', make: prismBeam },
    { id: 106, group: 'classic', name: 'פסיפס', make: mosaic },
    { id: 107, group: 'nature', name: 'פרחי בר', make: wildflowers },
    { id: 108, group: 'fun', name: 'שרשרת אורות', make: fairyLights },
    { id: 109, group: 'classic', name: 'חבל ימאים', make: sailorRope },
    { id: 110, group: 'sky', name: 'כוכבי לכת', make: planetBand },
    { id: 121, group: 'energy', name: 'עוף החול', make: phoenix },
    { id: 122, group: 'energy', name: 'קשקשי דרקון', make: dragonScales },
    { id: 123, group: 'sky', name: 'אסטרולב', make: astrolabe },
    { id: 124, group: 'sky', name: 'ערפילית', make: nebula },
    { id: 125, group: 'fun', name: 'כנפי מלאך', make: angelWings },
    { id: 126, group: 'hobby', name: 'רונות', make: runes },
    { id: 127, group: 'nature', name: 'צדפים', make: seashells },
    { id: 128, group: 'sky', name: 'טבעות שבתאי', make: saturnRings },
    { id: 129, group: 'hobby', name: 'גלגלי שיניים', make: copperGears },
    { id: 130, group: 'lux', name: 'נוצות טווס', make: peacockEyes },
    { id: 141, group: 'lux', name: 'זהב טהור', make: goldPure },
    { id: 142, group: 'sky', name: 'שמש זהב', make: goldSun },
    { id: 143, group: 'lux', name: 'יהלומים בזהב', make: goldDiamonds },
    { id: 144, group: 'lux', name: 'כתר כוכבים', make: goldStarsCrown },
    { id: 145, group: 'sky', name: 'אבק זהב', make: goldDust },
    { id: 146, group: 'classic', name: 'שעון זהב', make: goldBezel },
    { id: 147, group: 'lux', name: 'פיליגרן זהב', make: goldFiligree },
    { id: 148, group: 'lux', name: 'אודם וזהב', make: goldRuby },
    { id: 149, group: 'classic', name: 'ארט דקו זהב', make: goldDeco },
    { id: 150, group: 'nature', name: 'לוטוס זהב', make: goldLotus },
    { id: 161, group: 'nature', name: 'שרכים', make: ferns },
    { id: 162, group: 'nature', name: 'שונית אלמוגים', make: coral },
    { id: 163, group: 'classic', name: 'זכוכית ים', make: seaGlass },
    { id: 164, group: 'lux', name: 'נוצות', make: feathers },
    { id: 165, group: 'sky', name: 'גחליליות', make: fireflies },
    { id: 166, group: 'nature', name: 'חבצלות מים', make: waterLilies },
    { id: 167, group: 'fun', name: 'פטריות', make: mushrooms },
    { id: 168, group: 'nature', name: 'לבנדר', make: lavender },
    { id: 169, group: 'classic', name: 'גזע ליבנה', make: birch },
    { id: 170, group: 'fun', name: 'דגי קוי', make: koi },
  ];
  // each picture is drawn the first time it's needed (not all of them when the page opens)
  const lazy = (o, make) => {
    let css = null;
    return Object.defineProperty(o, 'css', { enumerable: true, get: () => (css === null ? (css = make()) : css) });
  };
  const list = FRAMES.map((f) => lazy({ id: f.id, group: f.group, name: f.name, ...(f.id > 100 ? { reward: f.id > 160 ? 'frames3' : f.id > 140 ? 'gold' : f.id > 120 ? 'frames2' : 'frames1' } : {}) }, f.make));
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
    // the flower path (600 flowers): 41–60
    { id: 41, name: 'הולוגרמה', stops: ['#2bb5d8', '#9b6cff', '#ff5fb7', '#f2a516', '#2bb5d8'], reward: 'grads' },
    { id: 42, name: 'אופל', stops: ['#5b8def', '#47c1d9', '#e07ac8', '#8cc63f', '#5b8def'], reward: 'grads' },
    { id: 43, name: 'זוהר צפוני', stops: ['#00c98d', '#00b4d8', '#7b61ff', '#00b4d8', '#00c98d'], reward: 'grads' },
    { id: 44, name: 'גחלים', stops: ['#e63900', '#ff8a00', '#f5b82e', '#ff8a00', '#e63900'], reward: 'grads' },
    { id: 45, name: 'סייבר', stops: ['#ff00c8', '#7a00ff', '#00c2e0', '#7a00ff', '#ff00c8'], reward: 'grads' },
    { id: 46, name: 'שמפניה', stops: ['#8a6a35', '#c9a464', '#e2c387', '#c9a464', '#8a6a35'], reward: 'grads' },
    { id: 47, name: 'גלקסיה', stops: ['#3a1c71', '#d76d77', '#f59a5b', '#d76d77', '#3a1c71'], reward: 'grads' },
    { id: 48, name: 'ים טרופי', stops: ['#0096c7', '#2fbf71', '#0096c7'], reward: 'grads' },
    { id: 49, name: 'ורוד ניאון', stops: ['#ff0f7b', '#f89b29', '#ff0f7b'], reward: 'grads' },
    { id: 50, name: 'פלדה כחולה', stops: ['#304352', '#5f8db5', '#9db8d3', '#5f8db5', '#304352'], reward: 'grads' },
    { id: 51, name: 'אמטיסט', stops: ['#5f2c82', '#9a5fd0', '#c98af0', '#9a5fd0', '#5f2c82'], reward: 'grads' },
    { id: 52, name: 'קרח וכסף', stops: ['#4a6fa5', '#7fb8d9', '#a9cbe0', '#7fb8d9', '#4a6fa5'], reward: 'grads' },
    // gold (1,000 flowers): 61–80
    { id: 61, name: 'זהב מלכותי', stops: ['#7a4f0a', '#d4a12a', '#fff1b8', '#d4a12a', '#7a4f0a'], reward: 'gold' },
    { id: 62, name: 'זהב לבן', stops: ['#7d8087', '#c9ccd2', '#fff6d6', '#d9b65a', '#7d8087'], reward: 'gold' },
    { id: 63, name: 'זהב ואש', stops: ['#a0430a', '#f5a524', '#ffe58a', '#f5a524', '#a0430a'], reward: 'gold' },
    { id: 64, name: 'זהב ורוד מבריק', stops: ['#9c5a5a', '#e8a59a', '#fff0e8', '#e8a59a', '#9c5a5a'], reward: 'gold' },
    { id: 65, name: 'שחור וזהב', stops: ['#1a1a1a', '#a77b1f', '#ffe08a', '#a77b1f', '#1a1a1a'], reward: 'gold' },
    { id: 66, name: 'אזמרגד וזהב', stops: ['#0b5a3c', '#d4a12a', '#fff1b8', '#d4a12a', '#0b5a3c'], reward: 'gold' },
  ];
  const gradById = (id) => NAME_GRADS.find((g) => g.id === Number(id)) || null;
  const gradCss = (g) => `linear-gradient(90deg, ${g.stops.join(', ')})`;


  // the drawing kit, for building frames (tools/ and tests)
  const kit = { r1, rad, at, svg, seeded, stopsOf, lin, radial, around, blur, SHADOW, defs, ring, arc, near, place, beads, wavy, circlePath, star, sparkle, TWINKLE, HEART, METALS, metal, band, BAND_DEFS, shine, SHINE_DEFS, gem, STILL, SPIN };
  const api = { list, GROUPS, frameById, NAME_GRADS, gradById, gradCss, kit };
  root.StipsProfileFrames = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
