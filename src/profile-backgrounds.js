/*
 * Stips++ — the profile header backgrounds and colors.
 *
 * Everything is drawn here (CSS gradients and small SVGs), nothing is
 * downloaded. Each background has a fixed number: that number is what is
 * saved in the profile, so numbers are never reused or changed. New ones get
 * new numbers; a number this version doesn't know shows Stips' default.
 *
 *   light: the top of the background is light, so icons on it go dark.
 */
(function (root) {
  'use strict';

  if (root.StipsProfileBackgrounds) return;

  const GROUPS = [
    { id: 'gradient', name: 'מעברי צבע' },
    { id: 'glow', name: 'זוהר' },
    { id: 'scene', name: 'נופים' },
    { id: 'pattern', name: 'דוגמאות' },
  ];

  // A fixed random sequence, so a background looks the same everywhere.
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const r1 = (n) => Math.round(n * 10) / 10;

  function svgUrl(body, w = 600, h = 220, slice = true) {
    const svg =
      `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' width='${w}' height='${h}'` +
      (slice ? ` preserveAspectRatio='xMidYMid slice'` : '') +
      `>${body}</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }
  const scene = (body, base) => `${svgUrl(body)} center / cover no-repeat, ${base}`;
  const tile = (body, w, h, under) => `${svgUrl(body, w, h, false)} 0 0 / ${w}px ${h}px repeat, ${under}`;
  const vgrad = (id, stops) =>
    `<linearGradient id='${id}' x1='0' y1='0' x2='0' y2='1'>` +
    stops.map(([o, c]) => `<stop offset='${o}' stop-color='${c}'/>`).join('') +
    `</linearGradient>`;

  // -------------------------------------------------------- drawing tools ---

  /** Smooth curve through points (Catmull-Rom as cubic Béziers). */
  function smooth(pts) {
    let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      d +=
        `C${r1(p1[0] + (p2[0] - p0[0]) / 6)} ${r1(p1[1] + (p2[1] - p0[1]) / 6)} ` +
        `${r1(p2[0] - (p3[0] - p1[0]) / 6)} ${r1(p2[1] - (p3[1] - p1[1]) / 6)} ${r1(p2[0])} ${r1(p2[1])}`;
    }
    return d;
  }

  /** A natural skyline: a few layered waves. peaky = mountain crests. */
  function ridgePts(seed, y0, amp, { step = 22, peaky = false, from = -30, to = 630 } = {}) {
    const r = rng(seed);
    const waves = [[0.0065, 1], [0.014, 0.5], [0.033, 0.22], [0.075, 0.08]].map(([f, a]) => [f * (0.8 + r() * 0.4), a, r() * 6.283]);
    const pts = [];
    for (let x = from; x <= to; x += step) {
      let v = 0;
      for (const [f, a, p] of waves) v += a * (peaky ? 1 - 2 * Math.abs(Math.sin(x * f + p)) : Math.sin(x * f + p));
      pts.push([x, y0 - (amp * v) / 1.8]);
    }
    return pts;
  }
  const ridge = (seed, y0, amp, fill, opts) => `<path d='${smooth(ridgePts(seed, y0, amp, opts))}L630 240L-30 240Z' fill='${fill}'/>`;

  /** A soft band of mist (uses the 'hz' gradient). */
  const haze = (y, h, op = 1) => `<rect x='-10' y='${y - h / 2}' width='620' height='${h}' fill='url(#hz)' opacity='${op}'/>`;
  const hazeDef = (color) =>
    `<linearGradient id='hz' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${color}' stop-opacity='0'/>` +
    `<stop offset='.5' stop-color='${color}' stop-opacity='.55'/><stop offset='1' stop-color='${color}' stop-opacity='0'/></linearGradient>`;

  /** Fine film grain over the whole picture. */
  const GRAIN_DEF =
    `<filter id='gr' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' seed='7' stitchTiles='stitch'/>` +
    `<feColorMatrix type='saturate' values='0'/></filter>`;
  const grain = (op = 0.07) => `<rect width='600' height='220' filter='url(#gr)' opacity='${op}'/>`;

  const soft = (id, sd) => `<filter id='${id}' x='-50%' y='-50%' width='200%' height='200%'><feGaussianBlur stdDeviation='${sd}'/></filter>`;
  const glowDef = (id, color, op = 0.6) =>
    `<radialGradient id='${id}'><stop offset='0' stop-color='${color}' stop-opacity='${op}'/>` +
    `<stop offset='.35' stop-color='${color}' stop-opacity='${r1(op * 0.4)}'/><stop offset='1' stop-color='${color}' stop-opacity='0'/></radialGradient>`;

  /** One pine: drooping tiers and a short trunk (path data). */
  function pine(x, base, h) {
    let d = '';
    for (let i = 0; i < 4; i++) {
      const top = base - h + i * h * 0.19;
      const bot = top + h * 0.36;
      const hw = h * (0.09 + i * 0.05);
      const mid = top + (bot - top) * 0.55;
      d +=
        `M${r1(x)} ${r1(top)}Q${r1(x + hw * 0.3)} ${r1(mid)} ${r1(x + hw)} ${r1(bot)}` +
        `Q${r1(x)} ${r1(bot - h * 0.06)} ${r1(x - hw)} ${r1(bot)}Q${r1(x - hw * 0.3)} ${r1(mid)} ${r1(x)} ${r1(top)}Z`;
    }
    return d + `M${r1(x - h * 0.025)} ${r1(base - h * 0.12)}h${r1(h * 0.05)}V${base + 2}h${r1(-h * 0.05)}Z`;
  }
  /** A row of pines on a ground line (skipping 'avoid', where the avatar sits). */
  function forest(seed, base, minH, maxH, gap, fill, ground = true, avoid = null) {
    const r = rng(seed);
    let d = '';
    for (let x = -10 + r() * gap; x < 615; x += gap * (0.3 + r() * 1.4)) {
      if (avoid && x > avoid[0] && x < avoid[1]) continue;
      const h = minH + Math.pow(r(), 1.6) * (maxH - minH);
      d += pine(x, base + r() * 5, h);
      if (r() > 0.7) d += pine(x + gap * 0.35, base + 3, h * (0.45 + r() * 0.2));
    }
    return `<path d='${d}' fill='${fill}'/>` + (ground ? `<rect x='-10' y='${base + 2}' width='620' height='${240 - base}' fill='${fill}'/>` : '');
  }

  /** Stars: a scatter, denser along a band (the Milky Way) if given. */
  function starfield(seed, n, maxY, band) {
    const r = rng(seed);
    const gauss = () => (r() + r() + r() - 1.5) / 1.5;
    let s = '';
    for (let i = 0; i < n; i++) {
      let x = r() * 620 - 10;
      let y = r() * maxY;
      if (band && i % 3 !== 0) {
        const t = r();
        x = band[0] + (band[2] - band[0]) * t;
        y = band[1] + (band[3] - band[1]) * t + gauss() * band[4];
      }
      const big = r();
      const rad = big > 0.97 ? 1.3 : big > 0.85 ? 0.85 : 0.45 + r() * 0.3;
      s += `<circle cx='${r1(x)}' cy='${r1(y)}' r='${r1(rad)}' fill='${r() > 0.85 ? '#ffe9c4' : r() > 0.8 ? '#cfe0ff' : '#fff'}' opacity='${r1(0.35 + r() * 0.65)}'/>`;
    }
    return s;
  }
  /** A bright star with a soft glow and a thin cross glint. */
  const glint = (x, y, k = 1) =>
    `<circle cx='${x}' cy='${y}' r='${5 * k}' fill='#fff' opacity='.12'/>` +
    `<path d='M${x - 7 * k} ${y}h${14 * k}M${x} ${y - 7 * k}v${14 * k}' stroke='#fff' stroke-width='.5' opacity='.7'/>` +
    `<circle cx='${x}' cy='${y}' r='${1.3 * k}' fill='#fff'/>`;

  /** Soft cloud: overlapping puffs with a flat base, lit top and shaded bottom. */
  function cloud(x, y, w, light, shade, op = 1, id = 'cl') {
    const r = rng(Math.round(x * 7 + y * 13 + w));
    const n = 6 + Math.floor(w / 35);
    let s = '';
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const bump = Math.sin(t * Math.PI);
      const rad = w * (0.07 + 0.15 * bump) * (0.75 + r() * 0.5);
      s += `<circle cx='${r1(x + (t - 0.5) * w * 0.9)}' cy='${r1(y - rad * 0.55)}' r='${r1(rad)}'/>`;
    }
    return (
      `<linearGradient id='${id}' x1='0' y1='0' x2='0' y2='1'><stop offset='.35' stop-color='${light}'/><stop offset='1' stop-color='${shade}'/></linearGradient>` +
      `<clipPath id='${id}c'><rect x='${r1(x - w)}' y='${r1(y - w)}' width='${r1(2 * w)}' height='${r1(w)}'/></clipPath>` +
      `<g fill='url(#${id})' opacity='${op}' clip-path='url(#${id}c)'>${s}</g>`
    );
  }

  // ---------------------------------------------------------------- scenes ---

  const SCENES = {
    // Layered ridges fading into a warm dusk, the sun sinking behind them.
    dusk: () =>
      `<defs>${vgrad('s', [[0, '#1c1442'], [0.32, '#4a2566'], [0.62, '#b04a7c'], [0.84, '#f08d6c'], [1, '#ffc78f']])}` +
      `${glowDef('sun', '#ffd9a6', 0.75)}${hazeDef('#ffd2b4')}${GRAIN_DEF}</defs>` +
      `<rect width='600' height='220' fill='url(#s)'/>` +
      starfield(401, 26, 60) +
      `<circle cx='432' cy='116' r='150' fill='url(#sun)'/>` +
      `<circle cx='432' cy='116' r='22' fill='#fff2d6'/>` +
      ridge(41, 126, 22, '#d06b8a', { peaky: true }) +
      haze(134, 34, 0.7) +
      ridge(42, 144, 26, '#9c4677', { peaky: true }) +
      haze(152, 30, 0.45) +
      ridge(43, 162, 24, '#6b2d64', { peaky: true }) +
      haze(170, 26, 0.3) +
      ridge(44, 182, 18, '#41194a') +
      ridge(45, 202, 12, '#230d2c') +
      grain(),

    // A calm sea under soft clouds, the sun sparkling on the water.
    sea: () => {
      const r = rng(41);
      let glitter = '';
      for (let i = 0; i < 70; i++) {
        const t = r();
        const y = 133 + t * t * 86;
        const spread = 6 + t * 60;
        const x = 470 + (r() - 0.5) * 2 * spread;
        glitter += `<rect x='${r1(x)}' y='${r1(y)}' width='${r1(3 + t * 14 * r())}' height='${r1(0.8 + t * 1.2)}' rx='.8' fill='#fffbea' opacity='${r1(0.35 + (1 - t) * 0.5)}'/>`;
      }
      let swell = '';
      for (let i = 0; i < 9; i++) {
        const y = 140 + i * 9 + i * i * 0.6;
        swell += `<path d='M${r1(r() * 300 - 40)} ${r1(y)}q${r1(40 + r() * 40)} -2 ${r1(90 + r() * 80)} 0' stroke='#fff' stroke-width='.8' fill='none' opacity='${r1(0.12 + r() * 0.12)}'/>`;
      }
      return (
        `<defs>${vgrad('s', [[0, '#7fbde8'], [0.45, '#b8dcf3'], [0.6, '#fdebd8']])}${vgrad('w', [[0, '#8cc6e4'], [0.25, '#3f95c8'], [1, '#174e86']])}` +
        `${glowDef('sun', '#fff6d8', 0.9)}${GRAIN_DEF}</defs>` +
        `<rect width='600' height='134' fill='url(#s)'/>` +
        `<circle cx='470' cy='70' r='90' fill='url(#sun)'/><circle cx='470' cy='70' r='15' fill='#fffdf4'/>` +
        cloud(150, 92, 150, '#ffffff', '#dfe7f3', 0.95, 'c1') +
        cloud(320, 112, 100, '#ffffff', '#e8e2ee', 0.75, 'c2') +
        cloud(560, 122, 120, '#ffffff', '#f2e0da', 0.85, 'c3') +
        `<rect y='132' width='600' height='88' fill='url(#w)'/>` +
        `<rect y='132' width='600' height='1.2' fill='#fff' opacity='.6'/>` +
        swell +
        glitter +
        grain(0.05)
      );
    },

    // Golden dunes: each one lit on one side, in shadow on the other.
    dunes: () =>
      `<defs>${vgrad('s', [[0, '#f2a868'], [0.55, '#fbd09a'], [1, '#fde7c4']])}${glowDef('sun', '#fff4dc', 0.95)}${GRAIN_DEF}</defs>` +
      `<rect width='600' height='220' fill='url(#s)'/>` +
      `<circle cx='140' cy='86' r='110' fill='url(#sun)'/><circle cx='140' cy='86' r='19' fill='#fffaf0'/>` +
      `<path d='M-10 128C90 112 180 104 280 116S470 132 610 120V220H-10Z' fill='#efbf86' opacity='.8'/>` +
      // back dune
      `<path d='M-10 150C80 132 160 112 250 116C330 120 420 142 610 136V220H-10Z' fill='#eaa866'/>` +
      `<path d='M250 116C330 120 420 142 610 136V156C470 158 360 146 250 116Z' fill='#c98247'/>` +
      // middle dune
      `<path d='M-10 182C90 166 200 134 320 138C420 142 510 170 610 164V220H-10Z' fill='#e2914a'/>` +
      `<path d='M320 138C420 142 510 170 610 164V190C500 190 400 172 320 138Z' fill='#b96a33'/>` +
      `<g fill='none' stroke='#b96a33' stroke-width='1' opacity='.28'><path d='M40 182C110 170 180 156 260 150'/><path d='M70 194C150 182 220 170 300 162'/><path d='M120 204C190 196 250 186 330 176'/></g>` +
      // front dune
      `<path d='M-10 204C110 188 210 176 300 182C390 188 480 206 610 200V220H-10Z' fill='#cf7738'/>` +
      `<path d='M300 182C390 188 480 206 610 200V220H520C450 214 380 206 300 182Z' fill='#a65a2a'/>` +
      grain(0.08),

    // A quiet night: the Milky Way, a crescent moon and a cabin with a light on.
    night: () =>
      `<defs>${vgrad('s', [[0, '#04060f'], [0.55, '#0e1736'], [1, '#22305f']])}${glowDef('mw', '#9fb4ff', 0.28)}${glowDef('mw2', '#ffd9f0', 0.16)}` +
      `${glowDef('moon', '#fff3c9', 0.35)}${glowDef('win', '#ffcf73', 0.8)}${soft('b', 6)}${GRAIN_DEF}` +
      `<mask id='m'><circle cx='500' cy='50' r='15' fill='#fff'/><circle cx='507' cy='45' r='13' fill='#000'/></mask></defs>` +
      `<rect width='600' height='220' fill='url(#s)'/>` +
      `<ellipse cx='300' cy='105' rx='380' ry='44' fill='url(#mw)' transform='rotate(-14 300 105)'/>` +
      `<ellipse cx='290' cy='108' rx='240' ry='18' fill='url(#mw2)' transform='rotate(-14 300 105)' filter='url(#b)'/>` +
      starfield(43, 260, 190, [-20, 180, 620, 30, 22]) +
      glint(118, 42, 1.1) + glint(372, 30, 0.8) + glint(560, 120, 0.9) + glint(240, 150, 0.7) +
      `<circle cx='500' cy='50' r='60' fill='url(#moon)'/><circle cx='500' cy='50' r='15' fill='#fff6d8' mask='url(#m)'/>` +
      ridge(431, 186, 16, '#0b1028') +
      forest(432, 188, 10, 34, 20, '#070a1a', false, [220, 380]) +
      // the cabin
      `<circle cx='137' cy='183' r='26' fill='url(#win)'/>` +
      `<path d='M118 194V180L132 170L146 180V194Z' fill='#05070f'/><rect x='127' y='183' width='6' height='5' fill='#ffd27a'/>` +
      `<rect x='138' y='168' width='3' height='8' fill='#05070f'/>` +
      ridge(433, 204, 8, '#04060f') +
      grain(0.06),

    // Northern lights: curtains of light over mountains and a still lake.
    aurora: () => {
      const r = rng(44);
      const curtain = (y0, a1, f1, p1, hBase, hVar, gid, k) => {
        let s = '';
        for (let x = -10; x < 612; x += 3) {
          const yb = y0 + a1 * Math.sin(x * f1 + p1) + 7 * Math.sin(x * 0.031 + p1 * 2);
          const h = hBase + hVar * Math.sin(x * 0.017 + p1) + r() * 10;
          const fold = 0.45 + 0.55 * Math.abs(Math.sin(x * 0.045 + p1 + Math.sin(x * 0.01) * 2));
          const op = Math.min(1, fold * (0.55 + r() * 0.45)) * k;
          s += `<rect x='${r1(x)}' y='${r1(yb - h)}' width='3.2' height='${Math.round(h)}' fill='url(#${gid})' opacity='${r1(op)}'/>`;
        }
        return s;
      };
      const lights = curtain(96, 16, 0.011, 1.2, 62, 20, 'a1', 1) + curtain(66, 12, 0.014, 3.1, 40, 14, 'a2', 0.7);
      // light spilling below the lower edge, so it reads as glow, not hills
      const edge = [];
      for (let x = -20; x <= 620; x += 20) edge.push([x, 100 + 16 * Math.sin(x * 0.011 + 1.2) + 7 * Math.sin(x * 0.031 + 2.4)]);
      const spill = `<path d='${smooth(edge)}' fill='none' stroke='#3dffb0' stroke-width='26' opacity='.2' filter='url(#bb)'/>`;
      return (
        `<defs>${vgrad('s', [[0, '#01040b'], [0.4, '#04122a'], [0.7, '#082a44'], [1, '#0d3a52']])}` +
        `<linearGradient id='a1' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#8a5cff' stop-opacity='0'/><stop offset='.45' stop-color='#4f7dff' stop-opacity='.28'/><stop offset='.82' stop-color='#33f0a6' stop-opacity='.85'/><stop offset='1' stop-color='#d8fff0'/></linearGradient>` +
        `<linearGradient id='a2' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#ff5fc8' stop-opacity='0'/><stop offset='.5' stop-color='#b46bff' stop-opacity='.3'/><stop offset='.9' stop-color='#3de8c0' stop-opacity='.7'/><stop offset='1' stop-color='#c9fff0' stop-opacity='.8'/></linearGradient>` +
        `${vgrad('lake', [[0, '#0b2a42'], [1, '#020912']])}${soft('b', 1.1)}${soft('bb', 14)}${soft('br', 2.5)}${GRAIN_DEF}<g id='L' filter='url(#b)'>${lights}</g></defs>` +
        `<rect width='600' height='220' fill='url(#s)'/>` +
        starfield(441, 150, 150) +
        spill +
        `<use href='#L'/>` +
        ridge(442, 156, 22, '#03080f', { peaky: true, step: 18 }) +
        `<path d='${smooth(ridgePts(442, 156, 22, { peaky: true, step: 18 }))}' fill='none' stroke='#8dffd8' stroke-width='.9' opacity='.22'/>` +
        `<rect y='162' width='600' height='58' fill='url(#lake)'/>` +
        `<g transform='matrix(1 0 0 -.5 0 216)' opacity='.3' filter='url(#br)'><use href='#L'/></g>` +
        `<rect y='162' width='600' height='.8' fill='#9dffe0' opacity='.3'/>` +
        forest(443, 164, 8, 34, 14, '#01060c', false, [230, 370]) +
        `<rect y='164' width='600' height='2' fill='#01060c'/>` +
        grain(0.06)
      );
    },

    // Misty pine forest in layers, morning light falling through.
    forest: () =>
      `<defs>${vgrad('s', [[0, '#f4f2e6'], [0.6, '#dfe8de'], [1, '#c5d6cc']])}${hazeDef('#f3f6f0')}${soft('b', 8)}${GRAIN_DEF}` +
      `<linearGradient id='ray' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='#fff8dc' stop-opacity='.8'/><stop offset='1' stop-color='#fff8dc' stop-opacity='0'/></linearGradient></defs>` +
      `<rect width='600' height='220' fill='url(#s)'/>` +
      `<g filter='url(#b)' opacity='.75'><path d='M60 -10L130 -10L330 220L230 220Z' fill='url(#ray)'/><path d='M160 -10L200 -10L380 220L320 220Z' fill='url(#ray)'/><path d='M250 -10L270 -10L430 220L400 220Z' fill='url(#ray)'/></g>` +
      forest(451, 118, 16, 40, 12, '#c3d3c9') +
      haze(122, 44, 0.95) +
      forest(452, 146, 24, 56, 17, '#9db8aa') +
      haze(150, 40, 0.85) +
      forest(453, 176, 34, 72, 24, '#678f7e', true, [230, 370]) +
      haze(182, 26, 0.55) +
      forest(454, 214, 80, 130, 40, '#2b4c42', true, [140, 460]) +
      grain(0.05),

    // A city at dusk, windows lighting up, reflected in the river.
    city: () => {
      const r = rng(46);
      let far = '';
      for (let x = -6; x < 610; ) {
        const w = 12 + r() * 22;
        const h = 18 + r() * 40;
        far += `<rect x='${r1(x)}' y='${r1(176 - h)}' width='${r1(w)}' height='${r1(h)}'/>`;
        x += w + 1;
      }
      let near = '';
      let lights = '';
      let glow = '';
      const warm = ['#ffd27a', '#ffe7a8', '#ffbf6b', '#fff1c8'];
      for (let x = -4; x < 610; ) {
        const w = 20 + r() * 30;
        const edge = x < 170 || x > 430;
        const h = 22 + Math.pow(r(), 1.8) * (edge ? 96 : 52);
        const top = 186 - h;
        const kind = r();
        near += `<rect x='${r1(x)}' y='${r1(top)}' width='${r1(w)}' height='${r1(h + 4)}'/>`;
        if (kind > 0.82) near += `<rect x='${r1(x + w * 0.22)}' y='${r1(top - 8)}' width='${r1(w * 0.56)}' height='9'/>`;
        else if (kind > 0.7 && h > 60) {
          near += `<path d='M${r1(x + w / 2 - 0.8)} ${r1(top - 16)}h1.6V${r1(top)}h-1.6Z'/>`;
          lights += `<circle cx='${r1(x + w / 2)}' cy='${r1(top - 16)}' r='1.5' fill='#ff5a5a'/>`;
        } else if (kind > 0.62) near += `<path d='M${r1(x)} ${r1(top)}L${r1(x + w / 2)} ${r1(top - w * 0.35)}L${r1(x + w)} ${r1(top)}Z'/>`;
        const cols = Math.max(2, Math.floor((w - 6) / 6.5));
        const lit = 0.12 + r() * 0.3;
        for (let wy = top + 6; wy < 182; wy += 7.5) {
          const floorOn = r() > 0.9;
          for (let c = 0; c < cols; c++) {
            if (floorOn || r() < lit) {
              const col = warm[Math.floor(r() * warm.length)];
              const wx = x + 4 + c * ((w - 8) / cols);
              lights += `<rect x='${r1(wx)}' y='${r1(wy)}' width='2.6' height='3.2' fill='${col}' opacity='${r1(0.6 + r() * 0.4)}'/>`;
              if (r() > 0.8) glow += `<rect x='${r1(wx)}' y='${r1(196 + (186 - wy) * 0.18)}' width='2.4' height='${r1(4 + r() * 10)}' fill='${col}'/>`;
            }
          }
        }
        x += w + 1 + r() * 4;
      }
      return (
        `<defs>${vgrad('s', [[0, '#0d0b2c'], [0.3, '#2c1b57'], [0.55, '#7a3a72'], [0.78, '#e2766a'], [1, '#f9b67c']])}` +
        `${vgrad('river', [[0, '#41294f'], [1, '#0b0a1d']])}${glowDef('hz2', '#ffa27a', 0.55)}${soft('bl', 1.6)}${GRAIN_DEF}` +
        `<mask id='m'><circle cx='470' cy='46' r='11' fill='#fff'/><circle cx='475' cy='41' r='10' fill='#000'/></mask></defs>` +
        `<rect width='600' height='220' fill='url(#s)'/>` +
        starfield(461, 46, 80) +
        `<circle cx='470' cy='46' r='11' fill='#fff1d0' mask='url(#m)'/>` +
        `<ellipse cx='300' cy='178' rx='420' ry='54' fill='url(#hz2)'/>` +
        `<g fill='#6a3767' opacity='.6'>${far}</g>` +
        `<g fill='#170f2e'>${near}</g>` +
        lights +
        `<rect y='188' width='600' height='32' fill='url(#river)'/>` +
        `<g opacity='.45' filter='url(#bl)'>${glow}</g>` +
        `<rect y='188' width='600' height='1' fill='#ffcf9a' opacity='.4'/>` +
        grain(0.06)
      );
    },

    // Pastel sky with banks of soft clouds.
    clouds: () =>
      `<defs>${vgrad('s', [[0, '#8ec3f2'], [0.55, '#cfe0f7'], [1, '#fbdcee']])}${glowDef('sun', '#fff8e6', 0.9)}${GRAIN_DEF}</defs>` +
      `<rect width='600' height='220' fill='url(#s)'/>` +
      `<circle cx='470' cy='46' r='100' fill='url(#sun)'/>` +
      cloud(500, 92, 120, '#ffffff', '#efe3f4', 0.7, 'c1') +
      cloud(120, 82, 150, '#ffffff', '#e9d8f0', 0.85, 'c2') +
      cloud(320, 150, 220, '#ffffff', '#f0d6ea', 0.95, 'c3') +
      cloud(560, 178, 230, '#ffffff', '#f4d8e6', 1, 'c4') +
      cloud(50, 192, 250, '#ffffff', '#efd3e6', 1, 'c5') +
      cloud(300, 214, 300, '#ffffff', '#f6e2ee', 1, 'c6') +
      grain(0.04),

    // Rolling green hills, a few trees and a row of cypresses.
    hills: () => {
      const tree = (x, y, s) =>
        `<rect x='${x - 1.2 * s}' y='${y - 4 * s}' width='${2.4 * s}' height='${6 * s}' fill='#4a3a2a'/>` +
        `<circle cx='${x}' cy='${y - 9 * s}' r='${7 * s}' fill='#3f7f3a'/><circle cx='${x - 2.5 * s}' cy='${y - 11 * s}' r='${3.5 * s}' fill='#5aa04d'/>`;
      let cypress = '';
      for (let i = 0; i < 7; i++) {
        const x = 392 + i * 13;
        const y = 132 + i * 2.4;
        cypress += `<ellipse cx='${x}' cy='${r1(y - 13)}' rx='4' ry='14' fill='#2f5f34'/><ellipse cx='${x - 1.2}' cy='${r1(y - 15)}' rx='1.8' ry='10' fill='#467d45'/>`;
      }
      return (
        `<defs>${vgrad('s', [[0, '#a9d8f5'], [0.6, '#e4f3ee'], [1, '#fbf7dc']])}${glowDef('sun', '#fff6c8', 0.95)}` +
        `<linearGradient id='h1' x1='0' y1='0' x2='.4' y2='1'><stop offset='0' stop-color='#b8dd8e'/><stop offset='1' stop-color='#8cc06a'/></linearGradient>` +
        `<linearGradient id='h2' x1='0' y1='0' x2='.3' y2='1'><stop offset='0' stop-color='#9fd06b'/><stop offset='1' stop-color='#5f9a45'/></linearGradient>` +
        `<linearGradient id='h3' x1='0' y1='0' x2='.2' y2='1'><stop offset='0' stop-color='#79b552'/><stop offset='1' stop-color='#3e7434'/></linearGradient>` +
        `${hazeDef('#f2f8ee')}${GRAIN_DEF}</defs>` +
        `<rect width='600' height='220' fill='url(#s)'/>` +
        `<circle cx='110' cy='54' r='90' fill='url(#sun)'/><circle cx='110' cy='54' r='16' fill='#fffbe8'/>` +
        `<path d='M-10 124C80 104 150 100 240 112S420 96 610 112V220H-10Z' fill='#bcd8c2'/>` +
        haze(122, 30, 0.8) +
        `<path d='M-10 150C110 118 220 118 320 140S500 124 610 134V220H-10Z' fill='url(#h1)'/>` +
        cypress +
        tree(200, 138, 1) + tree(222, 140, 0.8) +
        `<path d='M-10 182C120 152 250 158 370 178S540 166 610 170V220H-10Z' fill='url(#h2)'/>` +
        `<path d='M250 220C290 196 330 184 390 178' stroke='#e9dcb4' stroke-width='5' fill='none' opacity='.8'/>` +
        `<path d='M-10 206C140 186 280 190 420 204S560 198 610 200V220H-10Z' fill='url(#h3)'/>` +
        tree(520, 196, 1.3) +
        grain(0.05)
      );
    },

    // The sun sets into the sea; clouds lit from below, a path of light.
    sunset: () => {
      const r = rng(49);
      let path = '';
      for (let y = 142; y < 220; y += 3.2) {
        const t = (y - 142) / 78;
        const half = 14 + t * 70 * (0.6 + r() * 0.5);
        const segs = 1 + Math.floor(r() * 3);
        for (let k = 0; k < segs; k++) {
          const w = half * (0.3 + r() * 0.5);
          const x = 430 + (r() - 0.5) * 2 * (half - w / 2) - w / 2;
          path += `<rect x='${r1(x)}' y='${r1(y)}' width='${r1(w)}' height='${r1(0.8 + t * 1.6)}' rx='1' fill='#ffd39a' opacity='${r1(0.25 + (1 - t) * 0.55)}'/>`;
        }
      }
      const streak = (x, y, w, c, op) => `<path d='M${x} ${y}q${w * 0.3} -5 ${w} -2q-${w * 0.4} 6 -${w} 2Z' fill='${c}' opacity='${op}'/>`;
      return (
        `<defs>${vgrad('s', [[0, '#26184d'], [0.3, '#6c3570'], [0.58, '#d56a6c'], [0.8, '#ffa56a'], [1, '#ffd49a']])}` +
        `${vgrad('w', [[0, '#6a3b6e'], [0.3, '#3b2453'], [1, '#120c28']])}${glowDef('sun', '#ffd59a', 0.8)}${GRAIN_DEF}</defs>` +
        `<rect width='600' height='142' fill='url(#s)'/>` +
        `<circle cx='430' cy='140' r='160' fill='url(#sun)'/>` +
        streak(40, 60, 220, '#ff9e86', 0.35) + streak(290, 44, 180, '#ffb08a', 0.3) + streak(120, 96, 260, '#ffc08e', 0.45) +
        streak(380, 84, 200, '#ffd6a0', 0.5) + streak(20, 120, 180, '#ffd0a0', 0.4) +
        `<circle cx='430' cy='141' r='30' fill='#fff1cf'/>` +
        `<rect y='141' width='600' height='79' fill='url(#w)'/>` +
        `<rect x='360' y='141' width='140' height='1.4' fill='#ffe6b8' opacity='.8'/>` +
        path +
        grain(0.06)
      );
    },

    // Snowy peaks in clear light: sunlit faces and blue shadows.
    snow: () =>
      `<defs>${vgrad('s', [[0, '#7fb6ee'], [0.55, '#cfe5fb'], [1, '#f3f8ff']])}${hazeDef('#f4f9ff')}${GRAIN_DEF}` +
      `<linearGradient id='lit' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#ffffff'/><stop offset='1' stop-color='#dbe7f5'/></linearGradient>` +
      `<linearGradient id='sh' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#a9c1e0'/><stop offset='1' stop-color='#7f9cc4'/></linearGradient></defs>` +
      `<rect width='600' height='220' fill='url(#s)'/>` +
      ridge(501, 118, 22, '#c3d6ee', { peaky: true }) +
      // main peak and its neighbours: lit left faces, shaded right faces
      `<path d='M150 150L262 52L300 80L332 62L450 150Z' fill='url(#lit)'/>` +
      `<path d='M262 52L292 102L282 150L450 150L332 62L300 80Z' fill='url(#sh)'/>` +
      `<path d='M262 52L250 78L262 74L272 90L280 70Z' fill='#ffffff'/>` +
      `<path d='M-10 150L70 92L120 120L180 150Z' fill='url(#lit)'/><path d='M70 92L96 130L110 150L180 150L120 120Z' fill='url(#sh)'/>` +
      `<path d='M420 150L520 84L610 140V150Z' fill='url(#lit)'/><path d='M520 84L540 120L560 150L610 150V140Z' fill='url(#sh)'/>` +
      haze(150, 40, 0.9) +
      forest(502, 176, 18, 44, 15, '#3d6a6c') +
      haze(182, 20, 0.6) +
      forest(503, 206, 38, 76, 26, '#1d3d42', true, [190, 410]) +
      grain(0.05),

    // A ringed planet in deep space, with a soft nebula.
    planet: () => {
      const bands = [['#f8d39c', 0], ['#f1b276', 18], ['#e48e5c', 30], ['#f6c58e', 44], ['#c8665a', 58], ['#e9a46c', 70], ['#a94a5e', 88], ['#d98a64', 100], ['#7e3557', 118]];
      let stripes = '';
      for (const [c, y] of bands) stripes += `<path d='M360 ${30 + y}q90 ${6 + (y % 5)} 180 0V${70 + y}q-90 -6 -180 0Z' fill='${c}'/>`;
      return (
        `<defs><radialGradient id='s' cx='.25' cy='.3' r='1'><stop offset='0' stop-color='#1e1650'/><stop offset='.6' stop-color='#0a0722'/><stop offset='1' stop-color='#03020b'/></radialGradient>` +
        `${glowDef('n1', '#b04bd6', 0.35)}${glowDef('n2', '#3a7bd5', 0.3)}${glowDef('pg', '#f6b07a', 0.35)}${GRAIN_DEF}` +
        `<radialGradient id='shade' cx='.75' cy='.25' r='.95'><stop offset='.45' stop-color='#000' stop-opacity='0'/><stop offset='1' stop-color='#05030f' stop-opacity='.85'/></radialGradient>` +
        `<linearGradient id='ring' x1='0' x2='1'><stop offset='0' stop-color='#f4d7b0' stop-opacity='.2'/><stop offset='.5' stop-color='#ffe5c4' stop-opacity='.9'/><stop offset='1' stop-color='#f4d7b0' stop-opacity='.3'/></linearGradient>` +
        `<clipPath id='pc'><circle cx='450' cy='104' r='62'/></clipPath>` +
        `<clipPath id='front'><rect x='300' y='104' width='300' height='120'/></clipPath></defs>` +
        `<rect width='600' height='220' fill='url(#s)'/>` +
        `<ellipse cx='160' cy='90' rx='200' ry='90' fill='url(#n1)'/><ellipse cx='300' cy='170' rx='220' ry='70' fill='url(#n2)'/>` +
        starfield(51, 170, 220) + glint(90, 50, 1) + glint(250, 26, 0.7) + glint(580, 190, 0.8) +
        `<circle cx='450' cy='104' r='110' fill='url(#pg)'/>` +
        `<ellipse cx='450' cy='104' rx='118' ry='22' fill='none' stroke='url(#ring)' stroke-width='9' transform='rotate(-14 450 104)'/>` +
        `<g clip-path='url(#pc)'><rect x='380' y='30' width='140' height='150' fill='#f6c58e'/>${stripes}<circle cx='450' cy='104' r='62' fill='url(#shade)'/></g>` +
        `<g clip-path='url(#front)'><ellipse cx='450' cy='104' rx='118' ry='22' fill='none' stroke='url(#ring)' stroke-width='9' transform='rotate(-14 450 104)'/></g>` +
        `<circle cx='138' cy='164' r='9' fill='#8fb6e8'/><circle cx='141' cy='161' r='9' fill='#03020b' opacity='.55'/>` +
        grain(0.06)
      );
    },
  };

  // -------------------------------------------------------------- patterns ---

  // Isometric cubes: three shades make each one look solid.
  function cubesTile() {
    const w = 36;
    const s = 21;
    const cube = (cx, cy) => {
      const L = cx - w / 2;
      const R = cx + w / 2;
      return (
        `<path d='M${cx} ${cy - s}L${R} ${cy - s / 2}L${cx} ${cy}L${L} ${cy - s / 2}Z' fill='#a3b4ff'/>` +
        `<path d='M${L} ${cy - s / 2}L${cx} ${cy}L${cx} ${cy + s}L${L} ${cy + s / 2}Z' fill='#5c6ee0'/>` +
        `<path d='M${cx} ${cy}L${R} ${cy - s / 2}L${R} ${cy + s / 2}L${cx} ${cy + s}Z' fill='#3a46a8'/>`
      );
    };
    let s2 = '';
    for (const [x, y] of [[0, 0], [w, 0], [w / 2, 1.5 * s], [0, 3 * s], [w, 3 * s]]) s2 += cube(x, y);
    return { body: s2, w, h: 3 * s };
  }

  // Topographic map: contour lines, every fifth one bolder, like real maps.
  function contours() {
    let s = '';
    const ring = (cx, cy, base, k, ph, sx) => {
      let d = '';
      for (let i = 0; i <= 72; i++) {
        const t = (i / 72) * Math.PI * 2;
        const rad = base + k * Math.sin(3 * t + ph) + k * 0.55 * Math.cos(5 * t - ph * 1.3) + k * 0.3 * Math.sin(7 * t + ph * 0.7);
        d += (i ? 'L' : 'M') + r1(cx + rad * sx * Math.cos(t)) + ' ' + r1(cy + rad * Math.sin(t));
      }
      return d + 'Z';
    };
    const hill = (cx, cy, n, step, sx, ph0) => {
      for (let i = 1; i <= n; i++) {
        const major = i % 5 === 0;
        s += `<path d='${ring(cx, cy, i * step, 2 + i * 0.7, ph0 + i * 0.22, sx)}' stroke-width='${major ? 1.6 : 0.8}' opacity='${major ? 0.5 : 0.28}'/>`;
      }
    };
    hill(160, 128, 15, 9, 1.5, 0.3);
    hill(470, 64, 12, 8.5, 1.35, 1.4);
    hill(520, 210, 7, 9, 1.4, 2.2);
    return `<g fill='none' stroke='#e9fff6'>${s}</g>`;
  }

  // Seigaiha: Japanese wave scales.
  function seigaihaTile() {
    const W = 40;
    let s = '';
    const scale = (x, y) => {
      for (const [r, c] of [[20, '#1f4f7a'], [15, '#f5efe3'], [10, '#2f6d9e'], [5, '#f5efe3']]) {
        s += `<circle cx='${x}' cy='${y}' r='${r}' fill='${c}' stroke='#f5efe3' stroke-width='1.2'/>`;
      }
    };
    for (let k = -1; k <= 3; k++) for (const x of k % 2 ? [-20, 20, 60] : [0, 40]) scale(x, k * 10);
    return { body: s, w: W, h: 20 };
  }

  // Bokeh: out-of-focus city lights.
  function bokeh() {
    const spots = [
      [40, 50, 26, '#ffcf7a', 0.5], [120, 150, 34, '#ff7eb6', 0.35], [190, 70, 18, '#ffe2a6', 0.55], [250, 180, 40, '#7ad8ff', 0.25],
      [300, 40, 22, '#ff9f7a', 0.45], [350, 120, 30, '#ffd27a', 0.4], [420, 60, 16, '#ffffff', 0.5], [455, 170, 36, '#c69bff', 0.3],
      [520, 100, 24, '#ffb46b', 0.45], [575, 30, 30, '#7ad8ff', 0.3], [585, 190, 20, '#ffe2a6', 0.5], [80, 205, 22, '#ffd27a', 0.4],
      [160, 20, 12, '#ffffff', 0.45], [230, 120, 10, '#ffcf7a', 0.6], [390, 200, 14, '#ff7eb6', 0.45], [480, 20, 10, '#ffe2a6', 0.6],
      [12, 120, 14, '#c69bff', 0.4], [330, 210, 9, '#ffffff', 0.5],
    ];
    let defs = '';
    let s = '';
    spots.forEach(([x, y, r, c, op], i) => {
      defs += `<radialGradient id='k${i}'><stop offset='0' stop-color='${c}' stop-opacity='${r1(op * 0.55)}'/><stop offset='.8' stop-color='${c}' stop-opacity='${op}'/><stop offset='1' stop-color='${c}' stop-opacity='0'/></radialGradient>`;
      s += `<circle cx='${x}' cy='${y}' r='${r}' fill='url(#k${i})'/>`;
    });
    return `<defs>${defs}${vgrad('s', [[0, '#120a2e'], [0.6, '#24124a'], [1, '#0d2342']])}${GRAIN_DEF}</defs><rect width='600' height='220' fill='url(#s)'/>${s}${grain(0.05)}`;
  }

  // Art deco fans in gold on deep teal.
  function decoTile() {
    const W = 48;
    let s = '';
    const fan = (x, y) => {
      s += `<circle cx='${x}' cy='${y}' r='24' fill='#0e2b2f' stroke='#d8b56a' stroke-width='1.3'/>`;
      for (const r of [18, 12]) s += `<circle cx='${x}' cy='${y}' r='${r}' fill='none' stroke='#d8b56a' stroke-width='.8' opacity='.8'/>`;
      for (let a = -150; a <= -30; a += 15) {
        const t = (a * Math.PI) / 180;
        s += `<path d='M${r1(x + 6 * Math.cos(t))} ${r1(y + 6 * Math.sin(t))}L${r1(x + 24 * Math.cos(t))} ${r1(y + 24 * Math.sin(t))}' stroke='#d8b56a' stroke-width='.7' opacity='.7'/>`;
      }
      s += `<circle cx='${x}' cy='${y}' r='5' fill='#d8b56a'/>`;
    };
    for (let k = -1; k <= 3; k++) for (const x of k % 2 ? [-24, 24, 72] : [0, 48]) fan(x, k * 12 + 12);
    return { body: s, w: W, h: 24 };
  }

  // Moroccan stars: eight-pointed stars set in a tiled lattice.
  function moroccoTile() {
    const W = 40;
    const star = (cx, cy, r) => {
      let d = '';
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8 - Math.PI / 2;
        const rad = i % 2 ? r * 0.62 : r;
        d += (i ? 'L' : 'M') + r1(cx + rad * Math.cos(a)) + ' ' + r1(cy + rad * Math.sin(a));
      }
      return d + 'Z';
    };
    let s = `<rect width='${W}' height='${W}' fill='#f4ece0'/>`;
    s += `<path d='${star(20, 20, 13)}' fill='#c8643b' stroke='#7c3a22' stroke-width='.8'/>`;
    s += `<path d='${star(20, 20, 6.5)}' fill='#f4ece0'/><circle cx='20' cy='20' r='2.4' fill='#2a7f7a'/>`;
    for (const [x, y] of [[0, 0], [40, 0], [0, 40], [40, 40]]) s += `<path d='${star(x, y, 9)}' fill='#2a7f7a' stroke='#1d5752' stroke-width='.8'/><circle cx='${x}' cy='${y}' r='2.6' fill='#f4ece0'/>`;
    s += `<path d='M20 0V7M20 33V40M0 20H7M33 20H40' stroke='#c9a77a' stroke-width='1.2'/>`;
    return { body: s, w: W, h: W };
  }

  // ------------------------------------------------------------------ list ---

  // css may be a function: the drawn ones (scenes, tiles) are made the first time they're needed
  const L = (id, group, name, light, css) => {
    let v = typeof css === 'function' ? null : css;
    return { id, group, name, light, get css() { return v === null ? (v = css()) : v; } };
  };
  const lin = (a, ...c) => `linear-gradient(${a}, ${c.join(', ')})`;
  const glow = (base, ...spots) => spots.map(([at, c, end]) => `radial-gradient(at ${at}, ${c} 0, transparent ${end || 50}%)`).join(', ') + `, ${base}`;

  const list = [
    // gradients
    L(1, 'gradient', 'אוקיינוס', false, lin('135deg', '#2e3192', '#1bffff')),
    L(2, 'gradient', 'שקיעה', false, lin('135deg', '#ff512f', '#f09819')),
    L(3, 'gradient', 'אפרסק', true, lin('135deg', '#ffecd2', '#fcb69f')),
    L(4, 'gradient', 'לבנדר', true, lin('135deg', '#a18cd1', '#fbc2eb')),
    L(5, 'gradient', 'מנטה', true, lin('135deg', '#43e97b', '#38f9d7')),
    L(6, 'gradient', 'לילה', false, lin('135deg', '#141e30', '#243b55')),
    L(7, 'gradient', 'סיגלית', false, lin('135deg', '#8e2de2', '#4a00e0')),
    L(8, 'gradient', 'פלמינגו', false, lin('135deg', '#f857a6', '#ff5858')),
    L(9, 'gradient', 'מעמקים', false, lin('160deg', '#0f2027', '#203a43', '#2c5364')),
    L(10, 'gradient', 'הדר', true, lin('135deg', '#f6d365', '#fda085')),
    L(11, 'gradient', 'טורקיז', false, lin('135deg', '#13547a', '#80d0c7')),
    L(12, 'gradient', 'שזיף', false, lin('135deg', '#654ea3', '#eaafc8')),
    L(13, 'gradient', 'יער', false, lin('135deg', '#134e5e', '#71b280')),
    L(14, 'gradient', 'שמיים', true, lin('135deg', '#89f7fe', '#66a6ff')),
    L(15, 'gradient', 'גחלים', false, lin('135deg', '#200122', '#6f0000')),
    L(16, 'gradient', 'תכלת', true, lin('180deg', '#a1c4fd', '#c2e9fb')),
    // glows
    L(17, 'glow', 'אורורה', false, glow('#312e81', ['12% 18%', '#5eead4'], ['88% 22%', '#a78bfa'], ['55% 95%', '#f472b6', 55])),
    L(18, 'glow', 'שחר', true, glow('#ffeef2', ['0% 0%', '#ffd1dc', 55], ['100% 0%', '#ffe5b4'], ['70% 100%', '#c9b6ff', 55])),
    L(19, 'glow', 'לגונה', false, glow('#003a6b', ['20% 80%', '#00d4ff'], ['80% 20%', '#00ffa3', 45], ['60% 60%', '#0061ff', 60])),
    L(20, 'glow', 'לבה', false, glow('#3d0008', ['15% 90%', '#ff4e00', 55], ['85% 15%', '#ec9f05'], ['50% 50%', '#c1121f', 70])),
    L(21, 'glow', 'גלקסיה', false, glow('#0d0221', ['30% 40%', '#7b2ff7', 45], ['75% 65%', '#f107a3', 45], ['90% 10%', '#2d6cdf', 40])),
    L(22, 'glow', 'פסטל', true, glow('#e8e4ff', ['10% 30%', '#b8f2e6'], ['90% 20%', '#ffd6e8'], ['50% 100%', '#fff1b8', 60])),
    L(23, 'glow', 'ערפל ירוק', false, glow('#0f3d2e', ['20% 20%', '#a8e063'], ['80% 80%', '#11998e', 55], ['70% 10%', '#56ab2f', 45])),
    L(24, 'glow', 'זהב', true, glow('#f2b134', ['25% 25%', '#fff3b0', 45], ['80% 70%', '#e09f3e', 55], ['50% 100%', '#9e2a2b', 60])),
    L(25, 'glow', 'קרח', true, glow('#dbeafe', ['15% 15%', '#ffffff'], ['85% 60%', '#a5d8ff', 55], ['40% 100%', '#c5b4ff', 55])),
    L(26, 'glow', 'נאון', false, glow('#07001a', ['0% 100%', '#ff00c8'], ['100% 0%', '#00f0ff'], ['50% 50%', '#3a0ca3', 70])),
    // scenes
    L(40, 'scene', 'רכסים בשקיעה', false, () => scene(SCENES.dusk(), '#2e1a5c')),
    L(41, 'scene', 'חוף שקט', true, () => scene(SCENES.sea(), '#8fd3f4')),
    L(42, 'scene', 'דיונות זהב', true, () => scene(SCENES.dunes(), '#ffc08c')),
    L(43, 'scene', 'ליל כוכבים', false, () => scene(SCENES.night(), '#0b1026')),
    L(44, 'scene', 'זוהר צפוני', false, () => scene(SCENES.aurora(), '#03101f')),
    L(45, 'scene', 'יער בערפל', true, () => scene(SCENES.forest(), '#e6efe9')),
    L(46, 'scene', 'עיר בדמדומים', false, () => scene(SCENES.city(), '#1a1240')),
    L(47, 'scene', 'עננים ורודים', true, () => scene(SCENES.clouds(), '#a8d8ff')),
    L(48, 'scene', 'גבעות מוריקות', true, () => scene(SCENES.hills(), '#bfe9ff')),
    L(49, 'scene', 'שקיעה בים', false, () => scene(SCENES.sunset(), '#3a1c71')),
    L(50, 'scene', 'פסגות מושלגות', true, () => scene(SCENES.snow(), '#d6ebff')),
    L(51, 'scene', 'כוכב לכת', false, () => scene(SCENES.planet(), '#05030f')),
    // patterns
    L(60, 'pattern', 'נקודות', false,
      `radial-gradient(rgba(255,255,255,.35) 2px, transparent 2.6px) 0 0 / 18px 18px, ${lin('135deg', '#667eea', '#764ba2')}`),
    L(61, 'pattern', 'פסים', false,
      `repeating-linear-gradient(45deg, rgba(255,255,255,.13) 0 12px, transparent 12px 24px), ${lin('135deg', '#f093fb', '#f5576c')}`),
    L(62, 'pattern', 'שרטוט', false,
      'linear-gradient(rgba(255,255,255,.16) 1px, transparent 1px) 0 0 / 24px 24px, ' +
      'linear-gradient(90deg, rgba(255,255,255,.16) 1px, transparent 1px) 0 0 / 24px 24px, ' +
      'linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px) 0 0 / 6px 6px, ' +
      'linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px) 0 0 / 6px 6px, #1f4e9c'),
    L(63, 'pattern', 'גלים', false,
      () => tile(`<path d='M0 10 Q10 2 20 10 T40 10' fill='none' stroke='#fff' stroke-width='2' opacity='.35'/>`, 40, 20, lin('135deg', '#43cea2', '#185a9d'))),
    L(64, 'pattern', 'חלת דבש', true,
      () => tile(`<path d='M28 66L0 50L0 16L28 0L56 16L56 50L28 66L28 100' fill='none' stroke='#fff' stroke-width='2' opacity='.4'/>`, 56, 100, lin('135deg', '#f7971e', '#ffd200'))),
    L(65, 'pattern', 'קוביות', false, () => { const t = cubesTile(); return tile(t.body, t.w, t.h, '#3a46a8'); }),
    L(66, 'pattern', 'קווי גובה', false, () => scene(contours(), lin('135deg', '#1d3b45', '#2f6e6a'))),
    L(67, 'pattern', 'גלים יפניים', false, () => { const t = seigaihaTile(); return tile(t.body, t.w, t.h, '#1f4f7a'); }),
    L(68, 'pattern', 'זיגזג', false,
      'linear-gradient(135deg, #ffb199 25%, transparent 25%) -20px 0 / 40px 40px, ' +
      'linear-gradient(225deg, #ffb199 25%, transparent 25%) -20px 0 / 40px 40px, ' +
      'linear-gradient(315deg, #ffb199 25%, transparent 25%) 0 0 / 40px 40px, ' +
      'linear-gradient(45deg, #ffb199 25%, transparent 25%) 0 0 / 40px 40px, #ff6a88'),
    L(69, 'pattern', 'אורות בוקה', false, () => scene(bokeh(), '#120a2e')),
    L(70, 'pattern', 'ארט דקו', false, () => { const t = decoTile(); return tile(t.body, t.w, t.h, '#0e2b2f'); }),
    L(71, 'pattern', 'משבצות', false,
      `conic-gradient(rgba(255,255,255,.13) 25%, transparent 0 50%, rgba(255,255,255,.13) 0 75%, transparent 0) 0 0 / 28px 28px, ${lin('135deg', '#11998e', '#38ef7d')}`),
    L(72, 'pattern', 'פלוסים', false,
      () => tile(`<path d='M15 9v12M9 15h12' stroke='#fff' stroke-width='2.4' stroke-linecap='round' opacity='.35'/>`, 30, 30, lin('135deg', '#fc5c7d', '#6a82fb'))),
    L(73, 'pattern', 'כוכבים מרוקאיים', true, () => { const t = moroccoTile(); return tile(t.body, t.w, t.h, '#f4ece0'); }),
  ];

  const COLORS = [
    '#d93a3a', '#ef5350', '#f2994a', '#f2c94c', '#8bc34a', '#27ae60',
    '#09c286', '#16a085', '#00acc1', '#2d9cdb', '#1e88e5', '#3949ab',
    '#596bd0', '#7e57c2', '#9b51e0', '#ab47bc', '#e91e63', '#f06292',
    '#a1887f', '#6d4c41', '#607d8b', '#37474f', '#212121', '#bdbdbd',
  ];
  const DEFAULT_COLOR = '#596bd0'; // Stips' own header

  const byIdMap = new Map(list.map((b) => [b.id, b]));
  function byId(id) {
    return byIdMap.get(Number(id)) || null;
  }

  function isLight(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return false;
    const n = parseInt(m[1], 16);
    const yiq = (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
    return yiq > 170;
  }

  /** How to draw a look: { css, light, name } — or null for Stips' default. */
  function styleOf(look) {
    if (!look) return null;
    if (look.kind === 'color' && /^#[0-9a-f]{6}$/i.test(look.color)) {
      return { css: look.color, light: isLight(look.color), name: look.color.toUpperCase() };
    }
    if (look.kind === 'bg') {
      const bg = byId(look.id);
      return bg ? { css: bg.css, light: bg.light, name: bg.name } : null;
    }
    return null;
  }

  const api = { list, GROUPS, COLORS, DEFAULT_COLOR, byId, isLight, styleOf };
  root.StipsProfileBackgrounds = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
