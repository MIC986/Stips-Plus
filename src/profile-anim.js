/*
 * Stips++ — the live profile backgrounds (rewards of the flower path).
 *
 * Each one is a still background (`css`: also what anyone who asks for less
 * motion sees) plus layers that move on top of it, drawn as clean flat
 * pictures: skies, hills, waves, birds, lights. Layers move only with
 * transform and opacity, so nothing is drawn again while they move.
 *
 * Kinds of layer:
 *   tile   - a repeating picture (stars, rain) that moves by exactly one
 *            tile, so the loop has no seam;
 *   band   - a strip of scenery along the bottom or top (hills, waves, a
 *            city), sized by the header's height (cqh), moving sideways by
 *            exactly one picture;
 *   items  - separate things (birds, lanterns, leaves) that cross, rise,
 *            fall or stay and twinkle, also sized by the header's height;
 *   big / wide / round - a gradient or picture that drifts, slides or turns.
 *
 * Numbers are saved in profiles like the still backgrounds' (which use
 * 1–100): ten per collection, 101–110 … 141–150, and 151–160 gold
 * (rewards-format.js). Never reuse or renumber one.
 *
 * The keyframes live in profile-anim.css.
 */
(function (root) {
  'use strict';
  if (root.StipsProfileAnim) return;

  const r1 = (n) => Math.round(n * 10) / 10;
  const svgUrl = (body, w, h, extra = '') =>
    `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'${extra}>${body}</svg>`)}")`;
  /** A picture that scales to its box. */
  const pic = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}")`;
  const lin = (deg, ...stops) => `linear-gradient(${deg}, ${stops.join(', ')})`;
  const grad = (id, stops, x2 = 0, y2 = 1) =>
    `<linearGradient id='${id}' x1='0' y1='0' x2='${x2}' y2='${y2}'>${stops.map(([o, c, a]) => `<stop offset='${o}' stop-color='${c}'${a != null ? ` stop-opacity='${a}'` : ''}/>`).join('')}</linearGradient>`;
  const radial = (id, stops) =>
    `<radialGradient id='${id}'>${stops.map(([o, c, a]) => `<stop offset='${o}' stop-color='${c}'${a != null ? ` stop-opacity='${a}'` : ''}/>`).join('')}</radialGradient>`;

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

  // ------------------------------------------------------------- tiles ---

  /** Crisp dots over a tile (stars, dust); copies across the edges so it wraps. */
  function dots(seed, w, h, n, color, rMin, rMax) {
    const r = rng(seed);
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = r1(r() * w);
      const y = r1(r() * h);
      const s = r1(rMin + r() * (rMax - rMin));
      const o = r1(0.45 + r() * 0.55);
      const one = (cx, cy) => `<circle cx='${cx}' cy='${cy}' r='${s}' fill='${color}' opacity='${o}'/>`;
      out += one(x, y);
      if (x < s) out += one(r1(x + w), y);
      if (x > w - s) out += one(r1(x - w), y);
      if (y < s) out += one(x, r1(y + h));
      if (y > h - s) out += one(x, r1(y - h));
    }
    return svgUrl(out, w, h);
  }
  const sparkPath = (x, y, s) => {
    const q = r1(s * 0.22);
    return `M${x} ${r1(y - s)}Q${r1(x + q)} ${r1(y - q)} ${r1(x + s)} ${y}Q${r1(x + q)} ${r1(y + q)} ${x} ${r1(y + s)}Q${r1(x - q)} ${r1(y + q)} ${r1(x - s)} ${y}Q${r1(x - q)} ${r1(y - q)} ${x} ${r1(y - s)}Z`;
  };
  /** Small stars with a few four-point ones. */
  function starfield(seed, w, h, n, color = '#fff') {
    const r = rng(seed);
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = r1(4 + r() * (w - 8));
      const y = r1(4 + r() * (h - 8));
      if (i % 9 === 0) out += `<path d='${sparkPath(x, y, r1(2.2 + r() * 1.6))}' fill='${color}'/>`;
      else out += `<circle cx='${x}' cy='${y}' r='${r1(0.4 + r() * 0.8)}' fill='${color}' opacity='${r1(0.5 + r() * 0.5)}'/>`;
    }
    return svgUrl(out, w, h);
  }
  /** Slanted lines (rain). */
  function rain(seed, w, h, n, color, len, op) {
    const r = rng(seed);
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = r1(r() * w);
      const y = r1(r() * h);
      const one = (cx, cy) => `<path d='M${cx} ${cy}l-${r1(len * 0.18)} ${len}' stroke='${color}' stroke-width='1.2' stroke-linecap='round' opacity='${op}'/>`;
      out += one(x, y) + (y > h - len ? one(x, r1(y - h)) : '') + (x < len * 0.2 ? one(r1(x + w), y) : '');
    }
    return svgUrl(out, w, h);
  }
  function snow(seed, w, h, n, rMin, rMax) {
    const r = rng(seed);
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = r1(6 + r() * (w - 12));
      const y = r1(6 + r() * (h - 12));
      out += `<circle cx='${x}' cy='${y}' r='${r1(rMin + r() * (rMax - rMin))}' fill='#fff' opacity='${r1(0.7 + r() * 0.3)}'/>`;
    }
    return svgUrl(out, w, h);
  }
  /** Whole periods of a sine across a tile (so it wraps). */
  function sineLines(w, h, lines) {
    let out = '';
    for (const [y, amp, periods, color, width, op] of lines) {
      let d = `M0 ${r1(y)}`;
      const steps = periods * 24;
      for (let i = 1; i <= steps; i++) d += `L${r1((i / steps) * w)} ${r1(y + amp * Math.sin((i / steps) * periods * 2 * Math.PI))}`;
      out += `<path d='${d}' fill='none' stroke='${color}' stroke-width='${width}' opacity='${op}' stroke-linecap='round'/>`;
    }
    return svgUrl(out, w, h);
  }

  // ------------------------------------------------------- scenery bands ---
  // A band is W x H; y = 0 is its top. Its two ends meet, so it repeats.

  /** Soft hills: a sum of whole-period sines. */
  function hills(seed, W, H, base, waves, fill) {
    const r = rng(seed);
    const ph = waves.map(() => r() * Math.PI * 2);
    const N = 96;
    let d = `M0 ${H}`;
    for (let i = 0; i <= N; i++) {
      const x = (i / N) * W;
      let y = base;
      waves.forEach(([k, a], j) => (y += a * Math.sin((2 * Math.PI * k * x) / W + ph[j])));
      d += `L${r1(x)} ${r1(y * H)}`;
    }
    return `<path d='${d}L${W} ${H}Z' fill='${fill}'/>`;
  }
  /** Mountains: straight slopes, peaks spread evenly (with snow caps if asked). */
  function peaks(seed, W, H, n, lo, hi, fill, cap) {
    const r = rng(seed);
    const pts = [[0, lo]];
    for (let i = 0; i < n; i++) {
      pts.push([((i + 0.5 + (r() - 0.5) * 0.35) / n) * W, hi + r() * (lo - hi) * 0.45]);
      if (i < n - 1) pts.push([((i + 1 + (r() - 0.5) * 0.25) / n) * W, lo - r() * 0.15]);
    }
    pts.push([W, lo]);
    let out = `<path d='M0 ${H}${pts.map(([x, y]) => `L${r1(x)} ${r1(y * H)}`).join('')}L${W} ${H}Z' fill='${fill}'/>`;
    if (cap) {
      for (let i = 1; i < pts.length - 1; i += 2) {
        const [px, py] = pts[i];
        const [ax, ay] = pts[i - 1];
        const [bx, by] = pts[i + 1];
        const t = 0.28;
        const l = [px + (ax - px) * t, py + (ay - py) * t];
        const rr = [px + (bx - px) * t, py + (by - py) * t];
        const m = (rr[0] - l[0]) / 3;
        const yb = Math.max(l[1], rr[1]);
        out += `<path d='M${r1(px)} ${r1(py * H)}L${r1(rr[0])} ${r1(rr[1] * H)}L${r1(l[0] + m * 2)} ${r1(yb * H - 2)}L${r1(l[0] + m * 1.5)} ${r1(yb * H + 2)}L${r1(l[0] + m)} ${r1(yb * H - 1)}L${r1(l[0])} ${r1(l[1] * H)}Z' fill='${cap}'/>`;
      }
    }
    return out;
  }
  /** A row of pines on the ground. */
  function pines(seed, W, H, n, fill, hMin, hMax, snowCap) {
    const r = rng(seed);
    const g = H * 0.92;
    let out = `<rect x='0' y='${r1(g)}' width='${W}' height='${r1(H - g)}' fill='${fill}'/>`;
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.2 + r() * 0.6) / n) * W;
      const h = H * (hMin + r() * (hMax - hMin));
      const w = h * 0.42;
      const tree = (cx) => {
        const p = (dx, dy) => `${r1(cx + dx * w)} ${r1(g - dy * h)}`;
        let t = `<path d='M${p(0, 1)}L${p(0.34, 0.66)}L${p(0.2, 0.66)}L${p(0.5, 0.33)}L${p(0.32, 0.33)}L${p(0.62, 0)}L${p(-0.62, 0)}L${p(-0.32, 0.33)}L${p(-0.5, 0.33)}L${p(-0.2, 0.66)}L${p(-0.34, 0.66)}Z' fill='${fill}'/>`;
        if (snowCap) t += `<path d='M${p(0, 1)}L${p(0.2, 0.8)}L${p(0.07, 0.83)}L${p(0, 0.78)}L${p(-0.08, 0.83)}L${p(-0.2, 0.8)}Z M${p(0.2, 0.6)}L${p(0.36, 0.47)}L${p(0.15, 0.5)}L${p(0, 0.46)}L${p(-0.16, 0.5)}L${p(-0.36, 0.47)}L${p(-0.2, 0.6)}Z' fill='${snowCap}'/>`;
        return t;
      };
      out += tree(x);
      if (x < w) out += tree(x + W);
      if (x > W - w) out += tree(x - W);
    }
    return out;
  }
  /** A city: blocks with windows (lit ones in `lit`, or only the lit windows if `only`). */
  function city(seed, W, H, fill, lit, litShare, only) {
    const r = rng(seed);
    let out = '';
    let x = 0;
    while (x < W - 6) {
      const bw = Math.min(W - x, 16 + Math.floor(r() * 26));
      const bh = H * (0.32 + r() * 0.6);
      const top = H - bh;
      if (!only) {
        out += `<rect x='${x}' y='${r1(top)}' width='${bw}' height='${r1(bh)}' fill='${fill}'/>`;
        if (r() < 0.25) out += `<rect x='${r1(x + bw / 2 - 1)}' y='${r1(top - 8)}' width='2' height='8' fill='${fill}'/>`;
      }
      for (let wy = top + 5; wy < H - 4; wy += 7) {
        for (let wx = x + 4; wx < x + bw - 5; wx += 6) {
          const on = r() < litShare;
          if (on) out += `<rect x='${r1(wx)}' y='${r1(wy)}' width='2.6' height='3.4' fill='${lit}'/>`;
        }
      }
      x += bw + (r() < 0.3 ? 3 : 0);
    }
    return out;
  }
  /** Water: a wave line across the band, filled below. */
  function wave(W, H, y, amp, k, fill, phase = 0, crest) {
    const N = 96;
    let d = `M0 ${H}`;
    let line = '';
    for (let i = 0; i <= N; i++) {
      const x = (i / N) * W;
      const yy = r1(y * H + amp * Math.sin((2 * Math.PI * k * x) / W + phase));
      d += `L${r1(x)} ${yy}`;
      line += (i ? 'L' : 'M') + r1(x) + ' ' + yy;
    }
    return `<path d='${d}L${W} ${H}Z' fill='${fill}'/>` + (crest ? `<path d='${line}' fill='none' stroke='${crest}' stroke-width='1.6' stroke-linecap='round'/>` : '');
  }
  /** Blades of grass along the bottom. */
  function grass(seed, W, H, n, colors) {
    const r = rng(seed);
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = r1((i / n) * W + r() * (W / n));
      const h = H * (0.45 + r() * 0.55);
      const lean = (r() - 0.5) * 14;
      const c = colors[i % colors.length];
      out += `<path d='M${r1(x - 2.2)} ${H}Q${r1(x + lean * 0.3)} ${r1(H - h * 0.55)} ${r1(x + lean)} ${r1(H - h)}Q${r1(x + lean * 0.2 + 1)} ${r1(H - h * 0.5)} ${r1(x + 2.2)} ${H}Z' fill='${c}'/>`;
    }
    return out;
  }
  /** Flat clouds: rounded shapes on a flat bottom. */
  function cloudRow(seed, W, H, n, fill) {
    const r = rng(seed);
    let out = '';
    for (let i = 0; i < n; i++) {
      const cx = ((i + 0.25 + r() * 0.5) / n) * W;
      const y = H * (0.35 + r() * 0.45);
      const s = H * (0.12 + r() * 0.12);
      const one = (x) =>
        `<path d='M${r1(x - s * 2.4)} ${r1(y)}a${r1(s * 0.8)} ${r1(s * 0.8)} 0 0 1 ${r1(s * 0.9)}-${r1(s * 0.9)}a${r1(s * 1.1)} ${r1(s * 1.1)} 0 0 1 ${r1(s * 1.9)}-${r1(s * 0.5)}a${r1(s * 0.9)} ${r1(s * 0.9)} 0 0 1 ${r1(s * 1.6)} ${r1(s * 0.5)}a${r1(s * 0.6)} ${r1(s * 0.6)} 0 0 1 ${r1(s * 0.4)} ${r1(s * 0.9)}Z' fill='${fill}'/>`;
      out += one(cx);
      if (cx < s * 2.5) out += one(cx + W);
      if (cx > W - s * 2.5) out += one(cx - W);
    }
    return out;
  }
  const band = (W, H, body) => ({ img: svgUrl(body, W, H), ar: W / H });

  // ---------------------------------------------------------- small pictures ---

  const SH = {
    moon: (c = '#f6efd2') => pic(40, 40, `<path d='M25 3A17 17 0 1 0 37 28 13.5 13.5 0 0 1 25 3Z' fill='${c}'/>`),
    fullMoon: () => pic(40, 40, `<circle cx='20' cy='20' r='18' fill='#f3eed9'/><circle cx='14' cy='15' r='3.4' fill='#e2dcc2'/><circle cx='25' cy='25' r='4.6' fill='#e2dcc2'/><circle cx='26' cy='12' r='2' fill='#e2dcc2'/>`),
    sun: (a = '#fff3b0', b = '#ffc83d') => pic(40, 40, `<defs>${radial('s', [[0, a], [1, b]])}</defs><circle cx='20' cy='20' r='19' fill='url(#s)'/>`),
    glowSun: (c1, c2) => pic(60, 60, `<defs>${radial('h', [[0, c1, 0.55], [1, c1, 0]])}${radial('s', [[0, '#fffbe6'], [1, c2]])}</defs><circle cx='30' cy='30' r='30' fill='url(#h)'/><circle cx='30' cy='30' r='14' fill='url(#s)'/>`),
    bird: (c = '#2b2f3a') => pic(24, 10, `<path d='M0 4Q6 0 12 5Q18 0 24 4Q18 2.6 12 7.4Q6 2.6 0 4Z' fill='${c}'/>`),
    lantern: () =>
      pic(24, 34, `<defs>${radial('g', [[0, '#ffcf6e', 0.7], [1, '#ff9a3c', 0]])}${grad('b', [[0, '#ffdd8a'], [1, '#f2832f']])}</defs><circle cx='12' cy='15' r='12' fill='url(#g)'/><path d='M6 6h12l2 16H4Z' fill='url(#b)'/><rect x='5' y='21' width='14' height='2.4' rx='1' fill='#b8541c'/><ellipse cx='12' cy='19' rx='2.4' ry='3' fill='#fff6cf'/>`),
    fish: (a, b) => pic(32, 16, `<path d='M2 8Q10 0 20 4L28 1Q26 8 28 15L20 12Q10 16 2 8Z' fill='${a}'/><path d='M12 4.5Q15 8 12 11.5' fill='none' stroke='${b}' stroke-width='1.4'/><circle cx='6.5' cy='7' r='1.2' fill='#1b1b1b'/>`),
    koi: () => pic(40, 16, `<path d='M2 8Q10 1 22 4.5L32 2Q36 5 38 2L36 8L38 14Q36 11 32 14L22 11.5Q10 15 2 8Z' fill='#fdf6ee'/><path d='M8 4.4Q14 3 18 6Q14 9 9 8Z M20 9Q24 11 27 9.6L25 12Q22 12 20 9Z' fill='#f2662e'/><circle cx='5.5' cy='7' r='1' fill='#1b1b1b'/>`),
    leaf: (c, v) => pic(24, 24, `<path d='M12 1C19 5 22 12 18 19 15 23 9 23 6 19 2 12 5 5 12 1Z' fill='${c}'/><path d='M12 3V22M12 9L16 6M12 13L7 10M12 16L16 13' stroke='${v}' stroke-width='1' fill='none' stroke-linecap='round'/>`),
    maple: (c) => pic(24, 24, `<path d='M12 0L14 6 18 4 17 9 23 8 19 13 22 15 15 16 16 21 12 18 8 21 9 16 2 15 5 13 1 8 7 9 6 4 10 6Z' fill='${c}'/><path d='M12 18V24' stroke='${c}' stroke-width='1.4'/>`),
    butterfly: (a, b) => pic(28, 22, `<path d='M14 11C10 2 2 0 2 6 2 10 7 12 14 11Z M14 11C18 2 26 0 26 6 26 10 21 12 14 11Z' fill='${a}'/><path d='M14 11C9 13 5 18 8 20 11 21 13 16 14 11Z M14 11C19 13 23 18 20 20 17 21 15 16 14 11Z' fill='${b}'/><rect x='13.3' y='6' width='1.4' height='12' rx='.7' fill='#2b2420'/>`),
    petal: (c) => pic(20, 24, `<path d='M10 0C16 5 19 11 17 17 15 22 12 24 10 21 8 24 5 22 3 17 1 11 4 5 10 0Z' fill='${c}'/>`),
    feather: () =>
      pic(16, 40, `<defs>${grad('f', [[0, '#fff1b8'], [0.5, '#e8b64a'], [1, '#b07a1c']], 1, 1)}</defs><path d='M8 1C14 8 15 22 9 36 3 24 2 10 8 1Z' fill='url(#f)'/><path d='M8.5 4V39' stroke='#8a5c12' stroke-width='.9'/>`),
    bubble: () => pic(20, 20, `<circle cx='10' cy='10' r='8.6' fill='rgba(255,255,255,.12)' stroke='rgba(255,255,255,.75)' stroke-width='1.2'/><path d='M5.6 7.4A5 5 0 0 1 8.4 4.8' stroke='#fff' stroke-width='1.6' fill='none' stroke-linecap='round'/>`),
    pearl: () => pic(20, 20, `<defs><radialGradient id='p' cx='.36' cy='.32' r='.75'><stop offset='0' stop-color='#ffffff'/><stop offset='.55' stop-color='#f2ece6'/><stop offset='1' stop-color='#c9bdb3'/></radialGradient></defs><circle cx='10' cy='10' r='9.4' fill='url(#p)'/>`),
    fizz: () => pic(10, 10, `<circle cx='5' cy='5' r='4.2' fill='rgba(255,255,255,.25)' stroke='rgba(255,255,255,.9)' stroke-width='1'/>`),
    spark: (c) => pic(24, 24, `<path d='${sparkPath(12, 12, 11.5)}' fill='${c}'/>`),
    glow: (c) => pic(20, 20, `<defs>${radial('g', [[0, c], [0.3, c, 0.9], [1, c, 0]])}</defs><circle cx='10' cy='10' r='10' fill='url(#g)'/>`),
    dot: (c) => pic(10, 10, `<circle cx='5' cy='5' r='5' fill='${c}'/>`),
    blob: (a, b) => pic(40, 40, `<defs><radialGradient id='b' cx='.38' cy='.34' r='.7'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></radialGradient></defs><circle cx='20' cy='20' r='19.5' fill='url(#b)'/>`),
    ring: (c, w = 1.2) => pic(100, 100, `<circle cx='50' cy='50' r='${r1(49 - w)}' fill='none' stroke='${c}' stroke-width='${w}'/>`),
    lily: () => pic(30, 30, `<path d='M15 15L28 11A13.5 13.5 0 1 1 26 8Z' fill='#3f9b5a'/><path d='M15 15L5 9M15 15L9 25M15 15L24 23' stroke='#2f7d47' stroke-width='.8'/>`),
    planet: () =>
      pic(80, 50, `<defs>${grad('p', [[0, '#ffcf8a'], [1, '#e2735b']], 1, 1)}</defs><ellipse cx='40' cy='25' rx='38' ry='9' fill='none' stroke='#f6dcae' stroke-width='3' opacity='.55'/><circle cx='40' cy='25' r='16' fill='url(#p)'/><path d='M24.5 21Q40 25 55.6 21' stroke='#c95e4b' stroke-width='2.4' fill='none' opacity='.5'/><path d='M2.5 26A38 9 0 0 0 77.5 26' fill='none' stroke='#f6dcae' stroke-width='3'/>`),
    orbitDot: (c, r = 4) => pic(100, 100, `<circle cx='50' cy='${r + 1}' r='${r}' fill='${c}'/>`),
    lighthouse: () =>
      pic(30, 80, `<path d='M10 18H20L23 76H7Z' fill='#f3f3f3'/><path d='M8.6 40H21.4L22 50H8Z M7.6 60H22.4L23 70H7Z' fill='#d9433a'/><rect x='9' y='10' width='12' height='8' fill='#ffe79a'/><path d='M7 10H23L15 3Z' fill='#d9433a'/><rect x='4' y='76' width='22' height='4' fill='#3a4152'/>`),
    burst: (c) => {
      let d = '';
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        d += `<circle cx='${r1(50 + Math.cos(a) * 40)}' cy='${r1(50 + Math.sin(a) * 40)}' r='3' fill='${c}'/><path d='M${r1(50 + Math.cos(a) * 14)} ${r1(50 + Math.sin(a) * 14)}L${r1(50 + Math.cos(a) * 32)} ${r1(50 + Math.sin(a) * 32)}' stroke='${c}' stroke-width='2' stroke-linecap='round' opacity='.7'/>`;
      }
      return pic(100, 100, d);
    },
    star5: (c) => pic(24, 24, `<path d='M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.6l-6.4 3.5L7 14l-5.3-5 7.2-.9z' fill='${c}'/>`),
    plane: () => pic(40, 14, `<path d='M2 7L30 5Q38 6 38 7T30 9L2 7Z' fill='#ffffff'/><path d='M16 6L22 0H25L21 6Z M16 8L22 14H25L21 8Z M4 6.6L6 2H8L7.4 6.4Z' fill='#e6edf5'/>`),
  };

  // --------------------------------------------------------------- items ---
  //
  // n things spread across the box: x/y in %, size in % of the header's
  // height, a duration and a start point in the loop.
  function spread(seed, n, o) {
    const r = rng(seed);
    const out = [];
    for (let i = 0; i < n; i++) {
      const d = o.dur[0] + r() * (o.dur[1] - o.dur[0]);
      const pick = (v) => (Array.isArray(v) ? v[i % v.length] : v);
      out.push({
        x: r1(((i + 0.15 + r() * 0.7) / n) * 100),
        y: r1(o.y ? o.y[0] + r() * (o.y[1] - o.y[0]) : r() * 100),
        s: r1(o.size[0] + r() * (o.size[1] - o.size[0])),
        d: r1(d),
        w: r1(-r() * d),
        img: pick(o.img),
        d2: o.d2 ? r1(o.d2[0] + r() * (o.d2[1] - o.d2[0])) : 0,
        w2: r1(-r() * 4),
        h: o.h || 1,
      });
    }
    return out;
  }

  // ---------------------------------------------------------------- list ---
  //
  // Layer fields: kind (tile, band, items, big, wide, round, streak), bg
  // (the picture), anim (a class in profile-anim.css), dur, delay, op,
  // blend, mask; tile: size, tx, ty; band: band {img, ar}, bh (height, % of
  // the header), at ('top' or 'bottom' + offset), dir; items: move (rise,
  // fall, cross, crossr, stay, lava), child (the thing's own movement),
  // items; round: at, sz.

  // the koi swim round the pond: their picture is the orbit's
  const KOI = pic(100, 100, `<g transform='translate(50 5) rotate(90) scale(.8) translate(-20 -8)'><path d='M2 8Q10 1 22 4.5L32 2Q36 5 38 2L36 8L38 14Q36 11 32 14L22 11.5Q10 15 2 8Z' fill='#fdf6ee'/><path d='M8 4.4Q14 3 18 6Q14 9 9 8Z M20 9Q24 11 27 9.6L25 12Q22 12 20 9Z' fill='#f2662e'/></g><g transform='translate(50 95) rotate(-90) scale(.66) translate(-20 -8)'><path d='M2 8Q10 1 22 4.5L32 2Q36 5 38 2L36 8L38 14Q36 11 32 14L22 11.5Q10 15 2 8Z' fill='#f2662e'/><path d='M8 4.4Q14 3 18 6Q14 9 9 8Z' fill='#fdf6ee'/></g>`);

  const stars = (seed, n, dur, op = 1) => ({ kind: 'tile', bg: starfield(seed, 220, 150, n), size: [220, 150], anim: 'twinkle', dur, op });

  const LIST = [
    // ================================================ 1: אורות (lights)
    {
      id: 101, group: 'anim1', name: 'זוהר צפוני',
      css: lin('180deg', '#071226', '#0d2744 60%', '#123a4f'),
      layers: [
        stars(1011, 34, 4.5),
        {
          kind: 'band', bh: 70, at: 'top:6', dir: -1, dur: 46, blend: 'screen',
          band: band(400, 140, `<defs>${grad('a', [[0, '#2bffb6', 0], [0.55, '#2bffb6', 0.75], [1, '#2bffb6', 0]])}</defs>` + `<path d='M0 70C60 30 120 30 200 70S340 110 400 70V100C340 140 260 120 200 100S60 70 0 100Z' fill='url(#a)'/>`),
        },
        {
          kind: 'band', bh: 60, at: 'top:2', dir: 1, dur: 64, blend: 'screen', op: 0.8,
          band: band(500, 140, `<defs>${grad('a', [[0, '#9b7bff', 0], [0.6, '#9b7bff', 0.6], [1, '#5ad1ff', 0]])}</defs>` + `<path d='M0 60C90 100 160 20 250 60S410 100 500 60V86C410 126 330 46 250 86S90 126 0 86Z' fill='url(#a)'/>`),
        },
        { kind: 'band', bh: 26, at: 'bottom', dir: 0, band: band(300, 60, peaks(1012, 300, 60, 4, 0.75, 0.15, '#0a1a2a')) },
      ],
    },
    {
      id: 102, group: 'anim1', name: 'מנורת לבה',
      css: lin('180deg', '#3a1457', '#7a2a6e'),
      layers: [
        {
          kind: 'items', move: 'lava',
          items: spread(1021, 6, { size: [26, 46], dur: [11, 19], y: [55, 85], img: [SH.blob('#ffb27a', '#ff6a2c'), SH.blob('#ff8fb0', '#e8336f'), SH.blob('#ffe08a', '#f5a524')] }),
          blend: 'screen', op: 0.92,
        },
      ],
    },
    {
      id: 103, group: 'anim1', name: 'גחליליות',
      css: lin('180deg', '#0a1a22', '#13332c 70%', '#1a4232'),
      layers: [
        stars(1031, 14, 5, 0.6),
        { kind: 'band', bh: 34, at: 'bottom', dir: 0, band: band(300, 60, grass(1032, 300, 60, 70, ['#0f2a1f', '#123222', '#0c241a'])) },
        { kind: 'items', move: 'stay', child: 'wander', items: spread(1033, 12, { size: [4, 7], dur: [6, 11], y: [25, 85], d2: [5, 9], img: SH.glow('#f5ff8a') }) },
      ],
    },
    {
      id: 104, group: 'anim1', name: 'סינתוויב',
      css: lin('180deg', '#1b0a3c 0%', '#4a1466 48%', '#ff6e8a 62%', '#160828 62.5%', '#160828 100%'),
      layers: [
        {
          kind: 'items', move: 'stay', child: 'bob',
          items: [{ x: 50, y: 50, s: 44, d: 0, w: 0, d2: 6, w2: 0, img: pic(100, 100, `<defs>${grad('s', [[0, '#ffe76a'], [1, '#ff3d8b']])}</defs><clipPath id='c'><rect width='100' height='56'/><rect y='60' width='100' height='5'/><rect y='69' width='100' height='4'/><rect y='77' width='100' height='3'/><rect y='84' width='100' height='2'/></clipPath><circle cx='50' cy='50' r='48' fill='url(#s)' clip-path='url(#c)'/>`) }],
        },
        { kind: 'band', bh: 22, at: 'bottom:38', dir: 0, band: band(300, 50, peaks(1041, 300, 50, 5, 1, 0.1, '#2a0d47')) },
        { kind: 'tile', bg: svgUrl(`<path d='M0 .8H48' stroke='#ff3fd0' stroke-width='1.6'/>`, 48, 18), size: [48, 18], anim: 'pan', dur: 1.6, tx: 0, ty: 18, persp: true },
        { kind: 'wide', bg: svgUrl(Array.from({ length: 23 }, (_, i) => `<path d='M${300 + (i - 11) * 10} 0L${300 + (i - 11) * 120} 100' stroke='#ff3fd0' stroke-width='1.4'/>`).join(''), 600, 100, " preserveAspectRatio='none'"), anim: 'none', fixed: 'bottom', op: 0.9 },
      ],
    },
    {
      id: 105, group: 'anim1', name: 'קרני אור במים',
      css: lin('180deg', '#25b6c9', '#0e6e93 60%', '#0a4870'),
      layers: [
        {
          kind: 'big', anim: 'sway', dur: 10, blend: 'screen', op: 0.55,
          bg: svgUrl(`<defs>${grad('r', [[0, '#ffffff', 0.7], [1, '#ffffff', 0]])}</defs>` + [[60, 14], [130, 24], [210, 12], [290, 20], [360, 10], [430, 22]].map(([x, w]) => `<path d='M${x} 0h${w}l${w * 2.2} 200h-${w * 2.6}Z' fill='url(#r)'/>`).join(''), 500, 200, " preserveAspectRatio='none'"),
        },
        { kind: 'items', move: 'rise', child: 'sway', items: spread(1051, 10, { size: [3, 7], dur: [6, 11], d2: [2, 3.5], img: SH.bubble() }) },
        { kind: 'band', bh: 18, at: 'bottom', dir: 0, band: band(300, 40, hills(1052, 300, 40, 0.5, [[1, 0.15], [3, 0.08]], '#0a3e5c')) },
      ],
    },
    {
      id: 106, group: 'anim1', name: 'פנסים מעופפים',
      css: lin('180deg', '#1a1f4d', '#4b2a6b 60%', '#c0567a'),
      layers: [
        stars(1061, 16, 4.6, 0.7),
        { kind: 'items', move: 'rise', child: 'sway', items: spread(1062, 9, { size: [9, 17], dur: [14, 24], d2: [3, 5], img: SH.lantern(), h: 1.4 }) },
        { kind: 'band', bh: 20, at: 'bottom', dir: 0, band: band(300, 40, hills(1063, 300, 40, 0.55, [[1, 0.18], [2, 0.08]], '#251838')) },
      ],
    },
    {
      id: 107, group: 'anim1', name: 'עיר בלילה',
      css: lin('180deg', '#0b1030', '#262a5c 70%', '#3e3a73'),
      layers: [
        stars(1071, 20, 4.2, 0.8),
        { kind: 'items', move: 'stay', child: 'bob', items: [{ x: 82, y: 22, s: 18, d: 0, w: 0, d2: 7, w2: 0, img: SH.fullMoon() }] },
        { kind: 'band', bh: 46, at: 'bottom', dir: 1, dur: 120, band: band(360, 90, city(1072, 360, 90, '#1c2050', '#2c3170', 0.05)) },
        { kind: 'band', bh: 34, at: 'bottom', dir: 1, dur: 70, band: band(300, 70, city(1073, 300, 70, '#0e1130', '#ffd76a', 0.22)) },
        { kind: 'band', bh: 34, at: 'bottom', dir: 1, dur: 70, anim2: 'twinkle', band: band(300, 70, city(1073, 300, 70, '#0e1130', '#fff3b8', 0.22, true)) },
      ],
    },
    {
      id: 108, group: 'anim1', name: 'קרני שמש',
      css: lin('180deg', '#ffb347', '#ff7a45'),
      layers: [
        { kind: 'round', at: '50% 110%', sz: '420cqh', anim: 'spin', dur: 70, bg: 'repeating-conic-gradient(from 0deg, rgba(255,246,200,.42) 0 7.5deg, rgba(255,246,200,0) 7.5deg 15deg)' },
        { kind: 'items', move: 'stay', child: 'pulse', items: [{ x: 50, y: 104, s: 70, d: 0, w: 0, d2: 4, w2: 0, img: SH.sun('#fff7d1', '#ffd34d') }] },
      ],
    },
    {
      id: 109, group: 'anim1', name: 'שבילי אור',
      css: lin('180deg', '#0b0f24', '#1a2148'),
      layers: [
        { kind: 'band', bh: 40, at: 'bottom', dir: 1, dur: 90, band: band(360, 80, city(1091, 360, 80, '#121736', '#3b4a8a', 0.12)) },
        ...[[28, 3.4, 0, '#ff5a5a'], [40, 2.8, -1.3, '#ffffff'], [55, 4.2, -2.1, '#ff8a3d'], [66, 3.1, -0.6, '#7fd3ff'], [78, 2.5, -1.8, '#ffffff'], [88, 3.8, -2.9, '#ff5a5a']].map(([top, dur, delay, c]) => ({ kind: 'streak', top, dur, delay, anim: 'dash', bg: `linear-gradient(90deg, transparent, ${c})` })),
      ],
    },
    {
      id: 110, group: 'anim1', name: 'מגדלור',
      css: lin('180deg', '#0c1838', '#1f3566 70%', '#29457a'),
      layers: [
        stars(1101, 22, 4.4, 0.85),
        { kind: 'round', at: '80% 38%', sz: '300cqh', anim: 'spin', dur: 9, blend: 'screen', bg: 'conic-gradient(from 0deg, rgba(255,240,170,.55), rgba(255,240,170,0) 9%, rgba(255,240,170,0) 91%, rgba(255,240,170,.55))', mask: 'radial-gradient(circle, #000 0, transparent 70%)' },
        { kind: 'items', move: 'stay', items: [{ x: 80, y: 62, s: 56, d: 0, w: 0, img: SH.lighthouse(), h: 2.67 }] },
        { kind: 'band', bh: 20, at: 'bottom', dir: -1, dur: 14, band: band(240, 40, wave(240, 40, 0.35, 3, 3, '#16294f', 0, '#3f6aa8')) },
        { kind: 'band', bh: 12, at: 'bottom', dir: 1, dur: 9, band: band(200, 30, wave(200, 30, 0.3, 2.5, 2, '#0f1f40', 1, '#2d548f')) },
      ],
    },

    // ================================================ 2: שמיים (skies)
    {
      id: 111, group: 'anim2', name: 'שמי לילה',
      css: lin('180deg', '#050a1f', '#14204a 75%', '#22336b'),
      layers: [
        stars(1111, 40, 3.4),
        { ...stars(1112, 26, 5.2), delay: -2 },
        { kind: 'items', move: 'stay', child: 'bob', items: [{ x: 20, y: 26, s: 20, d: 0, w: 0, d2: 8, w2: 0, img: SH.moon() }] },
        { kind: 'band', bh: 18, at: 'bottom', dir: 0, band: band(300, 40, hills(1113, 300, 40, 0.5, [[1, 0.2], [3, 0.06]], '#0a1230')) },
      ],
    },
    {
      id: 112, group: 'anim2', name: 'כוכבים נופלים',
      css: lin('170deg', '#060a1e', '#1b2150'),
      layers: [
        stars(1121, 36, 4),
        { kind: 'streak', top: 12, anim: 'shoot', dur: 5.5, bg: 'linear-gradient(90deg, rgba(255,255,255,0), #fff)' },
        { kind: 'streak', top: 6, anim: 'shoot2', dur: 7.5, delay: -3, bg: 'linear-gradient(90deg, rgba(190,215,255,0), #dfe9ff)' },
        { kind: 'streak', top: 30, anim: 'shoot', dur: 9, delay: -6, bg: 'linear-gradient(90deg, rgba(255,230,190,0), #ffe9c2)' },
      ],
    },
    {
      id: 113, group: 'anim2', name: 'שקיעה',
      css: lin('180deg', '#3b2a6b', '#a3477d 45%', '#f47b5e 75%', '#ffc46b'),
      layers: [
        { kind: 'items', move: 'stay', child: 'sink', items: [{ x: 50, y: 70, s: 40, d: 0, w: 0, d2: 14, w2: 0, img: SH.sun('#fff1c4', '#ffb14d') }] },
        { kind: 'band', bh: 60, at: 'top:4', dir: -1, dur: 80, op: 0.75, band: band(500, 100, cloudRow(1131, 500, 100, 3, '#ffb0a0')) },
        { kind: 'band', bh: 34, at: 'bottom', dir: 1, dur: 160, band: band(300, 60, peaks(1132, 300, 60, 4, 0.7, 0.1, '#6b2d5c')) },
        { kind: 'band', bh: 20, at: 'bottom', dir: 1, dur: 90, band: band(300, 40, hills(1133, 300, 40, 0.45, [[1, 0.2], [2, 0.1]], '#3d1a45')) },
      ],
    },
    {
      id: 114, group: 'anim2', name: 'עננים',
      css: lin('180deg', '#4aa8ff', '#9ed3ff'),
      layers: [
        { kind: 'band', bh: 80, at: 'top:0', dir: -1, dur: 90, op: 0.7, band: band(500, 100, cloudRow(1141, 500, 100, 3, '#e9f5ff')) },
        { kind: 'items', move: 'cross', items: [{ x: 0, y: 28, s: 12, d: 26, w: -9, img: SH.plane(), h: 0.35 }] },
        { kind: 'band', bh: 70, at: 'top:24', dir: -1, dur: 48, band: band(400, 100, cloudRow(1142, 400, 100, 2, '#ffffff')) },
        { kind: 'band', bh: 16, at: 'bottom', dir: 0, band: band(300, 30, hills(1143, 300, 30, 0.45, [[1, 0.2], [2, 0.1]], '#7ccf7a')) },
      ],
    },
    {
      id: 115, group: 'anim2', name: 'הרים בלילה',
      css: lin('180deg', '#1b2a52', '#3b5a8c 70%', '#5c7fae'),
      layers: [
        stars(1151, 26, 4.6, 0.85),
        { kind: 'items', move: 'stay', child: 'bob', items: [{ x: 26, y: 30, s: 24, d: 0, w: 0, d2: 9, w2: 0, img: SH.fullMoon() }] },
        { kind: 'band', bh: 62, at: 'bottom', dir: 1, dur: 200, band: band(300, 90, peaks(1152, 300, 90, 3, 0.8, 0.1, '#5470a0', '#e9f0ff')) },
        { kind: 'band', bh: 42, at: 'bottom', dir: 1, dur: 120, band: band(300, 70, peaks(1153, 300, 70, 4, 0.8, 0.15, '#34507e')) },
        { kind: 'band', bh: 24, at: 'bottom', dir: 1, dur: 60, band: band(300, 40, pines(1154, 300, 40, 12, '#1b2d4f', 0.5, 0.95)) },
      ],
    },
    {
      id: 116, group: 'anim2', name: 'להקת ציפורים',
      css: lin('180deg', '#ffd6a5', '#ffb4a2 55%', '#e5989b'),
      layers: [
        { kind: 'items', move: 'stay', items: [{ x: 70, y: 62, s: 36, d: 0, w: 0, img: SH.sun('#fff4dc', '#ffd28a') }] },
        { kind: 'items', move: 'cross', child: 'flap', items: spread(1161, 7, { size: [6, 10], dur: [16, 22], y: [15, 55], d2: [0.5, 0.8], img: SH.bird('#5a3a4a'), h: 0.42 }) },
        { kind: 'band', bh: 24, at: 'bottom', dir: 1, dur: 120, band: band(300, 40, hills(1162, 300, 40, 0.45, [[1, 0.2], [2, 0.08]], '#b5737b')) },
      ],
    },
    {
      id: 117, group: 'anim2', name: 'גשם',
      css: lin('180deg', '#3e4a5e', '#6b7a90'),
      layers: [
        { kind: 'tile', bg: rain(1171, 120, 120, 26, '#d8e4f2', 14, 0.55), size: [120, 120], anim: 'pan', dur: 0.9, tx: -22, ty: 120 },
        { kind: 'tile', bg: rain(1172, 160, 160, 18, '#ffffff', 20, 0.7), size: [160, 160], anim: 'pan', dur: 0.65, tx: -36, ty: 160 },
        { kind: 'band', bh: 46, at: 'top:-6', dir: -1, dur: 70, band: band(400, 80, `<g transform='scale(1 -1) translate(0 -80)'>${cloudRow(1173, 400, 80, 4, '#4d5a70')}</g><rect width='400' height='20' fill='#4d5a70'/>`) },
      ],
    },
    {
      id: 118, group: 'anim2', name: 'שלג',
      css: lin('180deg', '#1d2d55', '#4a6a9c'),
      layers: [
        { kind: 'tile', bg: snow(1181, 160, 160, 18, 0.8, 1.6), size: [160, 160], anim: 'pan', dur: 9, tx: 40, ty: 160 },
        { kind: 'tile', bg: snow(1182, 220, 220, 12, 1.6, 2.8), size: [220, 220], anim: 'pan', dur: 7, tx: -55, ty: 220 },
        { kind: 'band', bh: 22, at: 'bottom', dir: 0, band: band(300, 40, hills(1183, 300, 40, 0.45, [[1, 0.18], [2, 0.08]], '#eef4ff')) },
      ],
    },
    {
      id: 119, group: 'anim2', name: 'כוכב לכת',
      css: lin('160deg', '#0b0820', '#231a4d'),
      layers: [
        stars(1191, 34, 4),
        { kind: 'items', move: 'stay', child: 'bob', items: [{ x: 50, y: 52, s: 54, d: 0, w: 0, d2: 8, w2: 0, img: SH.planet(), h: 0.625 }] },
        { kind: 'round', at: '50% 52%', sz: '120cqh', anim: 'spin', dur: 16, tilt: 'rotate(-14deg) scaleY(.34)', bg: SH.orbitDot('#cfe3ff', 3.4) },
      ],
    },
    {
      id: 120, group: 'anim2', name: 'זריחה',
      css: lin('180deg', '#7ec8f5', '#ffd9a0 70%', '#ffb36b'),
      layers: [
        { kind: 'round', at: '50% 100%', sz: '360cqh', anim: 'spin', dur: 90, bg: 'repeating-conic-gradient(from 0deg, rgba(255,255,255,.28) 0 6deg, rgba(255,255,255,0) 6deg 18deg)', mask: 'radial-gradient(circle, #000 10%, transparent 65%)' },
        { kind: 'items', move: 'stay', child: 'rise2', items: [{ x: 50, y: 92, s: 46, d: 0, w: 0, d2: 12, w2: 0, img: SH.sun('#fffbe0', '#ffc24a') }] },
        { kind: 'band', bh: 26, at: 'bottom', dir: 1, dur: 140, band: band(300, 50, hills(1201, 300, 50, 0.5, [[1, 0.2], [2, 0.1]], '#6aa864')) },
        { kind: 'band', bh: 16, at: 'bottom', dir: 1, dur: 80, band: band(300, 30, hills(1202, 300, 30, 0.45, [[1, 0.25], [3, 0.08]], '#4a8a4a')) },
      ],
    },

    // ================================================ 3: אנרגיה (energy)
    {
      id: 121, group: 'anim3', name: 'אדוות',
      css: lin('135deg', '#4f46e5', '#7c3aed'),
      layers: [{ kind: 'items', move: 'stay', child: 'ripple', items: [0, 1, 2, 3, 4].map((i) => ({ x: 50, y: 50, s: 240, d: 0, w: 0, d2: 6, w2: -i * 1.2, img: SH.ring('rgba(255,255,255,.75)', 0.8) })) }],
    },
    {
      id: 122, group: 'anim3', name: 'אקולייזר',
      css: lin('180deg', '#0d0b26', '#1e1650'),
      layers: [
        {
          kind: 'items', move: 'bar', child: 'eq',
          items: Array.from({ length: 22 }, (_, i) => ({ x: r1(2.3 + i * 4.55), y: 100, s: 6, d: 0, w: 0, d2: r1(0.5 + ((i * 37) % 9) / 10), w2: r1(-((i * 53) % 10) / 10), img: pic(10, 100, `<defs>${grad('b', [[0, '#ff4fd8'], [0.5, '#7b6cff'], [1, '#2bd9ff']])}</defs><rect x='1' width='8' height='100' rx='2' fill='url(#b)'/>`), h: 11.7 })),
        },
      ],
    },
    {
      id: 123, group: 'anim3', name: 'דופק',
      css: lin('180deg', '#04121a', '#0a2430'),
      layers: [
        { kind: 'tile', bg: svgUrl(`<path d='M0 .5H40M.5 0V40' stroke='rgba(60,255,180,.12)' stroke-width='1'/>`, 40, 40), size: [40, 40], anim: 'none' },
        {
          kind: 'band', bh: 60, at: 'top:20', dir: -1, dur: 3.2, mask: 'linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent)',
          band: band(300, 100, `<path d='M0 55H90L100 40L110 70L122 10L136 92L146 55H200L210 47L220 55H300' fill='none' stroke='#3dffb0' stroke-width='3' stroke-linejoin='round' stroke-linecap='round'/>`),
        },
      ],
    },
    {
      id: 124, group: 'anim3', name: 'סרטי משי',
      css: lin('135deg', '#ff9a8b', '#ff6a88 50%', '#ff99ac'),
      layers: [
        { kind: 'band', bh: 100, at: 'top:0', dir: -1, dur: 22, op: 0.55, band: band(400, 100, `<path d='M0 30C100 0 200 60 300 30S400 30 400 30V52C300 82 200 22 100 52S0 52 0 52Z' fill='#ffffff'/>`) },
        { kind: 'band', bh: 100, at: 'top:0', dir: 1, dur: 30, op: 0.4, band: band(500, 100, `<path d='M0 60C125 100 250 20 375 60S500 60 500 60V74C375 114 250 34 125 74S0 74 0 74Z' fill='#ffe3ea'/>`) },
        { kind: 'band', bh: 100, at: 'top:0', dir: -1, dur: 16, op: 0.35, band: band(300, 100, `<path d='M0 76C75 56 150 96 225 76S300 76 300 76V84C225 104 150 64 75 84S0 84 0 84Z' fill='#fff7d6'/>`) },
      ],
    },
    {
      id: 125, group: 'anim3', name: 'פסים',
      css: '#ff4f6d',
      layers: [{ kind: 'tile', bg: svgUrl(`<path d='M-10 40L30 0H50L10 40ZM30 40L70 0H90L50 40Z' fill='#ffffff' opacity='.9'/><path d='M10 40L50 0H60L20 40ZM50 40L90 0H100L60 40Z' fill='#3fb6ff' opacity='.85'/>`, 80, 40), size: [80, 40], anim: 'pan', dur: 2.4, tx: 80, ty: 0 }],
    },
    {
      id: 126, group: 'anim3', name: 'אטום',
      css: lin('160deg', '#08142e', '#13305e'),
      layers: [
        { kind: 'items', move: 'stay', child: 'pulse', items: [{ x: 50, y: 50, s: 14, d: 0, w: 0, d2: 2.4, w2: 0, img: SH.glow('#7fe3ff') }] },
        ...[0, 60, 120].map((rot, i) => ({ kind: 'round', at: '50% 50%', sz: '86cqh', anim: 'spin', dur: 3 + i, tilt: `rotate(${rot}deg) scaleY(.34)`, bg: `${SH.orbitDot('#9df0ff', 5)}, ${SH.ring('rgba(157,240,255,.45)', 0.9)}` })),
      ],
    },
    {
      id: 127, group: 'anim3', name: 'גלי סינוס',
      css: lin('180deg', '#090b1e', '#16183e'),
      layers: [
        { kind: 'tile', bg: sineLines(320, 150, [[58, 16, 2, '#29d6ff', 2, 0.9], [92, 22, 1, '#7b8cff', 1.6, 0.7]]), size: [320, 150], anim: 'pan', dur: 6, tx: -320, ty: 0, blend: 'screen' },
        { kind: 'tile', bg: sineLines(240, 150, [[76, 20, 2, '#ff4fd8', 1.8, 0.8], [110, 10, 3, '#ffd24a', 1.2, 0.6]]), size: [240, 150], anim: 'pan', dur: 4.4, tx: 240, ty: 0, blend: 'screen' },
      ],
    },
    {
      id: 128, group: 'anim3', name: 'מכ״ם',
      css: lin('180deg', '#03140d', '#06231a'),
      layers: [
        { kind: 'items', move: 'stay', items: [{ x: 50, y: 50, s: 170, d: 0, w: 0, img: pic(100, 100, `<g fill='none' stroke='rgba(60,255,160,.45)' stroke-width='.5'><circle cx='50' cy='50' r='16'/><circle cx='50' cy='50' r='32'/><circle cx='50' cy='50' r='48'/><path d='M50 0V100M0 50H100'/></g>`) }] },
        { kind: 'round', at: '50% 50%', sz: '170cqh', anim: 'spin', dur: 5, blend: 'screen', bg: 'conic-gradient(from 0deg, rgba(60,255,160,.6), rgba(60,255,160,0) 20%, rgba(60,255,160,0))', mask: 'radial-gradient(circle, #000 69%, transparent 70%)' },
        { kind: 'items', move: 'stay', child: 'blip', items: [[38, 30, 0], [64, 62, -1.7], [56, 24, -3.1], [32, 66, -4.2]].map(([x, y, w2]) => ({ x, y, s: 4, d: 0, w: 0, d2: 5, w2, img: SH.glow('#6dffbf') })) },
      ],
    },
    {
      id: 129, group: 'anim3', name: 'ממפיס',
      css: '#fff6e5',
      layers: [
        {
          kind: 'tile', anim: 'pan', dur: 30, tx: 160, ty: -160, size: [160, 160],
          bg: svgUrl(`<path d='M14 26q6-8 12 0t12 0 12 0' fill='none' stroke='#ff5c8a' stroke-width='3' stroke-linecap='round'/><path d='M110 30l14 24h-28z' fill='#3fc1c9'/><circle cx='60' cy='92' r='9' fill='none' stroke='#364fc7' stroke-width='3'/><rect x='118' y='104' width='16' height='16' fill='#ffc93c' transform='rotate(20 126 112)'/><path d='M20 130l10 10M30 130l-10 10' stroke='#2b2b2b' stroke-width='3' stroke-linecap='round'/><circle cx='86' cy='40' r='3' fill='#2b2b2b'/><circle cx='140' cy='70' r='3' fill='#ff5c8a'/>`, 160, 160),
        },
      ],
    },
    {
      id: 130, group: 'anim3', name: 'מעבר צבעים',
      css: lin('120deg', '#ff6b6b', '#845ec2', '#2c73d2', '#00c9a7'),
      layers: [{ kind: 'wide', anim: 'slide', dur: 20, bg: lin('120deg', '#ff6b6b', '#ffc75f', '#845ec2', '#2c73d2', '#00c9a7', '#ff6b6b', '#ffc75f', '#845ec2') }],
    },

    // ================================================ 4: יוקרה (luxury)
    {
      id: 131, group: 'anim4', name: 'נצנוצי זהב',
      css: lin('180deg', '#14110b', '#2a2416'),
      layers: [
        { kind: 'tile', bg: dots(1311, 160, 110, 22, '#e8c26a', 0.4, 1), size: [160, 110], anim: 'pan', dur: 22, tx: 0, ty: -110 },
        { kind: 'items', move: 'stay', child: 'tw', items: spread(1312, 11, { size: [7, 14], dur: [1, 1], y: [10, 90], d2: [2.2, 3.8], img: SH.spark('#f6d27a') }) },
      ],
    },
    {
      id: 132, group: 'anim4', name: 'הולוגרמה',
      css: lin('120deg', '#e0f7ff', '#f6e3ff', '#fff3d6', '#dcfff1'),
      layers: [
        { kind: 'wide', anim: 'slide', dur: 12, op: 0.85, bg: lin('120deg', '#bdf3ff', '#f2c8ff', '#ffe8a8', '#c4ffe4', '#bdf3ff', '#f2c8ff', '#ffe8a8') },
        { kind: 'tile', bg: svgUrl(`<path d='M12 0L24 12L12 24L0 12Z' fill='none' stroke='#fff' stroke-width='.8' opacity='.7'/>`, 24, 24), size: [24, 24], anim: 'none' },
        { kind: 'wide', anim: 'sheen', dur: 5, bg: 'linear-gradient(105deg, transparent 35%, rgba(255,255,255,.85) 50%, transparent 65%)' },
      ],
    },
    {
      id: 133, group: 'anim4', name: 'עלי כותרת',
      css: lin('180deg', '#fde7f0', '#efe2fb'),
      layers: [{ kind: 'items', move: 'fall', child: 'flutter', items: spread(1331, 12, { size: [7, 11], dur: [9, 15], d2: [2.5, 4], img: [SH.petal('#f7a8c4'), SH.petal('#f4bfd3'), SH.petal('#ef8fb4')], h: 1.2 }) }],
    },
    {
      id: 134, group: 'anim4', name: 'כרום',
      css: lin('180deg', '#3a4552', '#c9d3de 48%', '#7d8a99 52%', '#2b3440'),
      layers: [{ kind: 'wide', anim: 'sheen', dur: 4.5, bg: 'linear-gradient(100deg, transparent 38%, rgba(255,255,255,.75) 47%, rgba(255,255,255,.1) 52%, transparent 60%)' }],
    },
    {
      id: 135, group: 'anim4', name: 'יהלומים',
      css: lin('160deg', '#071640', '#0e2a6b'),
      layers: [
        { kind: 'tile', bg: svgUrl(`<path d='M20 0L40 20L20 40L0 20Z M0 20H40 M20 0V40' fill='none' stroke='#8fb8ff' stroke-width='.7' opacity='.35'/>`, 40, 40), size: [40, 40], anim: 'none' },
        { kind: 'items', move: 'stay', child: 'tw', items: spread(1351, 9, { size: [6, 12], dur: [1, 1], y: [10, 90], d2: [2, 3.4], img: SH.spark('#ffffff') }) },
        { kind: 'wide', anim: 'sheen', dur: 7, bg: 'linear-gradient(105deg, transparent 40%, rgba(255,255,255,.22) 50%, transparent 60%)' },
      ],
    },
    {
      id: 136, group: 'anim4', name: 'משי שחור וזהב',
      css: lin('180deg', '#0b0b0d', '#17161a'),
      layers: [
        { kind: 'tile', bg: sineLines(400, 160, Array.from({ length: 9 }, (_, i) => [30 + i * 12, 14 + i * 1.5, 1, i % 3 ? '#b8913f' : '#f2d28a', 0.9, 0.35 + (i % 3) * 0.2])), size: [400, 160], anim: 'pan', dur: 18, tx: -400, ty: 0 },
      ],
    },
    {
      id: 137, group: 'anim4', name: 'שיש',
      css: lin('135deg', '#fbfbfa', '#ecebe8'),
      layers: [
        {
          kind: 'big', anim: 'none',
          bg: svgUrl(`<g fill='none' stroke-linecap='round'><path d='M-10 40C60 30 90 80 160 70S260 20 330 50' stroke='#b9b6ae' stroke-width='1.2'/><path d='M40 140C100 110 140 150 210 120S300 90 360 110' stroke='#c8c4bb' stroke-width='.9'/><path d='M120 -10C130 30 110 60 150 90' stroke='#d2a24c' stroke-width='1.4' opacity='.8'/><path d='M200 160C230 120 220 100 260 80' stroke='#cfcac0' stroke-width='.8'/></g>`, 320, 160, " preserveAspectRatio='xMidYMid slice'"),
        },
        { kind: 'wide', anim: 'sheen', dur: 6, bg: 'linear-gradient(105deg, transparent 40%, rgba(255,255,255,.8) 50%, transparent 60%)' },
      ],
    },
    {
      id: 138, group: 'anim4', name: 'ארט דקו',
      css: '#0f3d35',
      layers: [
        {
          kind: 'tile', anim: 'none', size: [60, 30],
          bg: svgUrl(`<g fill='none' stroke='#d8b56a' stroke-width='1'><path d='M0 30A30 30 0 0 1 60 30M8 30A22 22 0 0 1 52 30M16 30A14 14 0 0 1 44 30M24 30A6 6 0 0 1 36 30'/><path d='M-30 0A30 30 0 0 1 30 0M30 0A30 30 0 0 1 90 0'/></g>`, 60, 30),
        },
        { kind: 'wide', anim: 'sheen', dur: 6.5, bg: 'linear-gradient(105deg, transparent 40%, rgba(255,236,180,.35) 50%, transparent 60%)' },
      ],
    },
    {
      id: 139, group: 'anim4', name: 'פנינים',
      css: lin('180deg', '#f3ece8', '#e2d6dc'),
      layers: [{ kind: 'items', move: 'rise', child: 'sway', items: spread(1391, 10, { size: [7, 14], dur: [10, 16], d2: [3, 5], img: SH.pearl() }) }],
    },
    {
      id: 140, group: 'anim4', name: 'שמפניה',
      css: lin('180deg', '#f7e3a8', '#d9b25e'),
      layers: [
        { kind: 'items', move: 'rise', child: 'sway', items: spread(1401, 26, { size: [2.6, 5.5], dur: [3.5, 7], d2: [0.8, 1.6], img: SH.fizz() }) },
        { kind: 'wide', anim: 'sheen', dur: 7, bg: 'linear-gradient(105deg, transparent 40%, rgba(255,255,255,.4) 50%, transparent 60%)' },
      ],
    },

    // ================================================ 5: טבע (nature)
    {
      id: 141, group: 'anim5', name: 'גלי ים',
      css: lin('180deg', '#8fd3ff', '#d7f0ff 55%', '#3aa0d8 56%'),
      layers: [
        { kind: 'items', move: 'stay', items: [{ x: 78, y: 26, s: 26, d: 0, w: 0, img: SH.sun('#fffbe0', '#ffd65a') }] },
        { kind: 'band', bh: 50, at: 'bottom', dir: -1, dur: 18, band: band(300, 60, wave(300, 60, 0.25, 4, 3, '#3a9ad6', 0, '#bfe8ff')) },
        { kind: 'band', bh: 38, at: 'bottom', dir: 1, dur: 12, band: band(240, 50, wave(240, 50, 0.25, 4, 2, '#2580c0', 1, '#9ad8ff')) },
        { kind: 'band', bh: 24, at: 'bottom', dir: -1, dur: 8, band: band(200, 40, wave(200, 40, 0.25, 3.5, 2, '#1b66a3', 2, '#7cc6f5')) },
      ],
    },
    {
      id: 142, group: 'anim5', name: 'עלי שלכת',
      css: lin('180deg', '#ffe2b8', '#ffc58a'),
      layers: [{ kind: 'items', move: 'fall', child: 'flutter', items: spread(1421, 11, { size: [10, 16], dur: [9, 15], d2: [2.4, 4], img: [SH.maple('#e8592c'), SH.maple('#f29f2e'), SH.leaf('#d6452a', '#a52f1b'), SH.maple('#c43c22')] }) }],
    },
    {
      id: 143, group: 'anim5', name: 'דיונות',
      css: lin('180deg', '#ffd59e', '#ffb37a 60%', '#f5a15f'),
      layers: [
        { kind: 'items', move: 'stay', child: 'pulse', items: [{ x: 30, y: 30, s: 30, d: 0, w: 0, d2: 5, w2: 0, img: SH.sun('#fff4cf', '#ffdb6e') }] },
        { kind: 'band', bh: 46, at: 'bottom', dir: 1, dur: 150, band: band(400, 70, hills(1431, 400, 70, 0.45, [[1, 0.25], [2, 0.12]], '#e8934f')) },
        { kind: 'band', bh: 30, at: 'bottom', dir: 1, dur: 80, band: band(300, 50, hills(1432, 300, 50, 0.4, [[1, 0.3], [3, 0.08]], '#d77a3d')) },
        { kind: 'band', bh: 16, at: 'bottom', dir: 1, dur: 40, band: band(260, 30, hills(1433, 260, 30, 0.35, [[2, 0.25]], '#bf6430')) },
      ],
    },
    {
      id: 144, group: 'anim5', name: 'יער',
      css: lin('180deg', '#bfe3d6', '#e8f4ea'),
      layers: [
        { kind: 'band', bh: 56, at: 'bottom', dir: 1, dur: 160, band: band(300, 80, pines(1441, 300, 80, 14, '#8fc4ae', 0.5, 0.9)) },
        { kind: 'band', bh: 44, at: 'bottom', dir: 1, dur: 90, band: band(300, 70, pines(1442, 300, 70, 11, '#4f9a7d', 0.55, 1)) },
        { kind: 'band', bh: 32, at: 'bottom', dir: 1, dur: 45, band: band(300, 60, pines(1443, 300, 60, 8, '#22604a', 0.6, 1)) },
      ],
    },
    {
      id: 145, group: 'anim5', name: 'דגים',
      css: lin('180deg', '#2fb5d6', '#13739e'),
      layers: [
        { kind: 'items', move: 'rise', child: 'sway', items: spread(1451, 7, { size: [2.5, 5], dur: [7, 11], d2: [2, 3], img: SH.bubble() }) },
        { kind: 'items', move: 'cross', child: 'bob', items: spread(1452, 5, { size: [13, 20], dur: [12, 20], y: [20, 70], d2: [1.6, 2.6], img: [SH.fish('#ffb238', '#fff'), SH.fish('#ff6f61', '#ffd0c8'), SH.fish('#ffe14d', '#3a6fd8')], h: 0.5 }) },
        { kind: 'band', bh: 36, at: 'bottom', dir: 0, anim: 'swayb', dur: 5, band: band(300, 60, grass(1453, 300, 60, 26, ['#1e8f5e', '#2aa46c', '#177a4f'])) },
      ],
    },
    {
      id: 146, group: 'anim5', name: 'פרפרים',
      css: lin('180deg', '#d8f3ff', '#f1fbe9'),
      layers: [
        { kind: 'band', bh: 26, at: 'bottom', dir: 0, band: band(300, 40, grass(1461, 300, 40, 80, ['#7cc96b', '#5fb556', '#93d77c'])) },
        { kind: 'items', move: 'stay', child: 'wander', items: spread(1462, 6, { size: [11, 16], dur: [1, 1], y: [20, 70], d2: [6, 10], img: [SH.butterfly('#ff8fb8', '#ffc2d6'), SH.butterfly('#ffb23e', '#ffd88a'), SH.butterfly('#7b8cff', '#b9c2ff')], h: 0.8 }) },
      ],
    },
    {
      id: 147, group: 'anim5', name: 'שדה',
      css: lin('180deg', '#9fd8ff', '#e2f6ff'),
      layers: [
        { kind: 'band', bh: 60, at: 'top:0', dir: -1, dur: 100, op: 0.85, band: band(500, 100, cloudRow(1471, 500, 100, 3, '#ffffff')) },
        { kind: 'band', bh: 60, at: 'bottom', dir: 0, anim: 'swayb', dur: 4.5, band: band(300, 80, grass(1472, 300, 80, 90, ['#4caf50', '#66bb6a', '#3d9a40', '#81c784'])) },
        { kind: 'band', bh: 44, at: 'bottom', dir: 0, anim: 'swayb', dur: 3.6, delay: -1.2, band: band(300, 60, grass(1473, 300, 60, 70, ['#2e7d32', '#388e3c', '#43a047'])) },
      ],
    },
    {
      id: 148, group: 'anim5', name: 'בריכת דגי קוי',
      css: lin('160deg', '#1f6f6b', '#0f4d55'),
      layers: [
        { kind: 'items', move: 'stay', child: 'ripple', items: [[30, 40, 0], [70, 64, -2.5]].map(([x, y, w2]) => ({ x, y, s: 60, d: 0, w: 0, d2: 5, w2, img: SH.ring('rgba(255,255,255,.4)', 1) })) },
        { kind: 'round', at: '50% 50%', sz: '110cqh', anim: 'spin', dur: 22, tilt: 'scaleY(.7)', bg: KOI },
        { kind: 'items', move: 'stay', child: 'bob', items: [[18, 26, 14], [82, 30, 11], [72, 82, 16], [26, 78, 10]].map(([x, y, s], i) => ({ x, y, s, d: 0, w: 0, d2: 4 + i, w2: -i, img: SH.lily() })) },
      ],
    },
    {
      id: 149, group: 'anim5', name: 'מפל',
      css: lin('90deg', '#3d5a4f 0%', '#3d5a4f 38%', '#5aa9c7 38%', '#5aa9c7 62%', '#3d5a4f 62%'),
      layers: [
        { kind: 'tile', bg: svgUrl(`<g stroke='#e6f7ff' stroke-linecap='round'><path d='M6 0V22' stroke-width='2' opacity='.8'/><path d='M18 10V40' stroke-width='1.4' opacity='.6'/><path d='M30 4V30' stroke-width='2.2' opacity='.75'/><path d='M42 16V48' stroke-width='1.2' opacity='.55'/></g>`, 48, 48), size: [48, 48], anim: 'pan', dur: 0.8, tx: 0, ty: 48, mask: 'linear-gradient(90deg, transparent 38%, #000 40%, #000 60%, transparent 62%)' },
        { kind: 'band', bh: 30, at: 'bottom', dir: 0, band: band(300, 50, hills(1491, 300, 50, 0.55, [[2, 0.12], [5, 0.05]], '#2c4a3f')) },
        { kind: 'items', move: 'stay', child: 'pulse', items: spread(1492, 6, { size: [8, 14], dur: [1, 1], y: [80, 94], d2: [1.6, 2.6], img: SH.glow('rgba(255,255,255,.85)') }).map((it) => ({ ...it, x: r1(40 + (it.x / 100) * 20) })) },
      ],
    },
    {
      id: 150, group: 'anim5', name: 'אורנים מושלגים',
      css: lin('180deg', '#9cc3e6', '#e6f1fb'),
      layers: [
        { kind: 'band', bh: 52, at: 'bottom', dir: 1, dur: 150, band: band(300, 80, pines(1501, 300, 80, 13, '#7fa4c4', 0.5, 0.9, '#ffffff')) },
        { kind: 'band', bh: 38, at: 'bottom', dir: 1, dur: 80, band: band(300, 60, pines(1502, 300, 60, 9, '#3f6b8c', 0.6, 1, '#ffffff')) },
        { kind: 'tile', bg: snow(1503, 180, 180, 16, 0.9, 2), size: [180, 180], anim: 'pan', dur: 10, tx: 30, ty: 180 },
        { kind: 'band', bh: 10, at: 'bottom', dir: 0, band: band(300, 20, hills(1504, 300, 20, 0.4, [[2, 0.2]], '#ffffff')) },
      ],
    },

    // ================================================ gold (1,000 flowers)
    {
      id: 151, group: 'gold', name: 'זהב נוזלי',
      css: lin('180deg', '#3a2606', '#7a5212'),
      layers: [
        { kind: 'band', bh: 80, at: 'bottom', dir: -1, dur: 20, band: band(400, 100, `<defs>${grad('g', [[0, '#ffe9a6'], [0.4, '#e3ad3c'], [1, '#8a5a12']])}</defs>` + wave(400, 100, 0.2, 8, 2, 'url(#g)')) },
        { kind: 'band', bh: 56, at: 'bottom', dir: 1, dur: 14, band: band(300, 80, `<defs>${grad('g', [[0, '#fff2c4'], [0.35, '#f2c255'], [1, '#a06c16']])}</defs>` + wave(300, 80, 0.2, 7, 2, 'url(#g)', 1.4)) },
        { kind: 'wide', anim: 'sheen', dur: 5, bg: 'linear-gradient(105deg, transparent 40%, rgba(255,250,220,.55) 50%, transparent 60%)' },
      ],
    },
    {
      id: 152, group: 'gold', name: 'קבוצת כוכבים',
      css: lin('180deg', '#07070c', '#15141f'),
      layers: [
        stars(1521, 20, 4.4, 0.6),
        {
          kind: 'big', anim: 'drift', dur: 30, op: 0.9,
          bg: svgUrl(`<g stroke='#d9b25e' stroke-width='.8' fill='none' opacity='.7'><path d='M60 40L110 60L150 46L200 80L240 70M110 60L120 110L170 120M200 80L210 130'/></g><g fill='#ffe4a0'><circle cx='60' cy='40' r='2.4'/><circle cx='110' cy='60' r='2'/><circle cx='150' cy='46' r='2.6'/><circle cx='200' cy='80' r='2.2'/><circle cx='240' cy='70' r='1.8'/><circle cx='120' cy='110' r='2'/><circle cx='170' cy='120' r='2.4'/><circle cx='210' cy='130' r='1.8'/></g>`, 300, 170, " preserveAspectRatio='xMidYMid meet'"),
        },
        { kind: 'items', move: 'stay', child: 'tw', items: spread(1522, 7, { size: [5, 9], dur: [1, 1], y: [10, 90], d2: [2.4, 3.6], img: SH.spark('#ffe4a0') }) },
      ],
    },
    {
      id: 153, group: 'gold', name: 'נצנצים',
      css: lin('135deg', '#1a1308', '#3d2c0c 50%', '#1a1308'),
      layers: [
        { kind: 'tile', bg: dots(1531, 120, 120, 40, '#f2c96a', 0.5, 1.3), size: [120, 120], anim: 'pan', dur: 16, tx: 120, ty: -120, twinkle: true },
        { kind: 'tile', bg: dots(1532, 90, 90, 18, '#fff1c4', 0.4, 0.9), size: [90, 90], anim: 'pan', dur: 11, tx: -90, ty: -90 },
        { kind: 'wide', anim: 'sheen', dur: 4.5, bg: 'linear-gradient(105deg, transparent 40%, rgba(255,240,200,.35) 50%, transparent 60%)' },
      ],
    },
    {
      id: 154, group: 'gold', name: 'שמש זהב',
      css: lin('180deg', '#8a5a12', '#d9a33a'),
      layers: [
        { kind: 'round', at: '50% 50%', sz: '520cqh', anim: 'spin', dur: 60, bg: 'repeating-conic-gradient(from 0deg, rgba(255,240,190,.35) 0 5deg, rgba(255,240,190,0) 5deg 10deg)' },
        { kind: 'items', move: 'stay', child: 'pulse', items: [{ x: 50, y: 50, s: 52, d: 0, w: 0, d2: 4, w2: 0, img: SH.glowSun('#ffe9a6', '#f2b733') }] },
      ],
    },
    {
      id: 155, group: 'gold', name: 'חלת דבש זהובה',
      css: lin('180deg', '#2b1d06', '#4a3410'),
      layers: [
        { kind: 'tile', anim: 'none', size: [28, 48.5], bg: svgUrl(`<path d='M14 0L28 8.1V24.3L14 32.3L0 24.3V8.1ZM14 32.3V48.5M0 48.5V56.6M28 48.5V56.6' fill='none' stroke='#d6a542' stroke-width='1.1' opacity='.7'/>`, 28, 48.5) },
        { kind: 'wide', anim: 'sheen', dur: 5, blend: 'screen', bg: 'linear-gradient(105deg, transparent 40%, rgba(255,214,120,.5) 50%, transparent 60%)' },
      ],
    },
    {
      id: 156, group: 'gold', name: 'נוצות זהב',
      css: lin('180deg', '#1b1408', '#3a2b10'),
      layers: [
        { kind: 'tile', bg: dots(1561, 160, 110, 16, '#e8c26a', 0.4, 0.9), size: [160, 110], anim: 'twinkle', dur: 4 },
        { kind: 'items', move: 'fall', child: 'flutter', items: spread(1562, 7, { size: [8, 12], dur: [10, 16], d2: [3, 4.5], img: SH.feather(), h: 2.5 }) },
      ],
    },
    {
      id: 157, group: 'gold', name: 'גלים יפניים',
      css: '#0c1f3a',
      layers: [
        { kind: 'tile', anim: 'pan', dur: 14, tx: -40, ty: 0, size: [40, 20], bg: svgUrl(`<g fill='#0c1f3a' stroke='#d9b25e' stroke-width='1'>${[[20, 20], [0, 30], [40, 30], [20, 40], [0, 10], [40, 10]].map(([x, y]) => `<circle cx='${x}' cy='${y}' r='19'/><circle cx='${x}' cy='${y}' r='14'/><circle cx='${x}' cy='${y}' r='9'/><circle cx='${x}' cy='${y}' r='4'/>`).join('')}</g>`, 40, 20) },
        { kind: 'wide', anim: 'sheen', dur: 6, blend: 'screen', bg: 'linear-gradient(105deg, transparent 40%, rgba(255,220,140,.35) 50%, transparent 60%)' },
      ],
    },
    {
      id: 158, group: 'gold', name: 'זיקוקים',
      css: lin('180deg', '#07081a', '#1b1640'),
      layers: [
        stars(1581, 18, 4, 0.6),
        { kind: 'items', move: 'stay', child: 'burst', items: [[24, 34, 0, '#ffd36b'], [70, 26, -1.1, '#ff8fb8'], [50, 52, -2.3, '#fff1b8'], [84, 56, -3.2, '#ffd36b'], [14, 62, -0.6, '#9fd8ff']].map(([x, y, w2, c]) => ({ x, y, s: 46, d: 0, w: 0, d2: 3.4, w2, img: SH.burst(c) })) },
      ],
    },
    {
      id: 159, group: 'gold', name: 'זריחה מלכותית',
      css: lin('180deg', '#0e0c08', '#1f1a10'),
      layers: [
        { kind: 'items', move: 'stay', items: [{ x: 50, y: 52.5, s: 190, d: 0, w: 0, img: pic(200, 100, `<g fill='none' stroke='#d9b25e' stroke-width='1.2'>${Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (i / 12); return `<path d='M100 100L${r1(100 - Math.cos(a) * 100)} ${r1(100 - Math.sin(a) * 100)}'/>`; }).join('')}<path d='M30 100A70 70 0 0 1 170 100M50 100A50 50 0 0 1 150 100'/></g><path d='M70 100A30 30 0 0 1 130 100Z' fill='#d9b25e'/>`), h: 0.5 }] },
        { kind: 'wide', anim: 'sheen', dur: 5.5, blend: 'screen', bg: 'linear-gradient(105deg, transparent 40%, rgba(255,226,150,.45) 50%, transparent 60%)' },
      ],
    },
    {
      id: 160, group: 'gold', name: 'שמש וירח',
      css: lin('180deg', '#1e2a5a', '#6b4f8f 55%', '#e8a65a'),
      layers: [
        stars(1601, 16, 4.6, 0.6),
        { kind: 'round', at: '50% 100%', sz: '170cqh', anim: 'spin', dur: 24, bg: `${pic(100, 100, `<defs>${radial('s', [[0, '#fff7d6'], [1, '#f2b733']])}</defs><circle cx='50' cy='9' r='8' fill='url(#s)'/><path d='M53 85A8 8 0 1 0 58 97 6.4 6.4 0 0 1 53 85Z' fill='#eef0ff'/>`)}` },
        { kind: 'band', bh: 20, at: 'bottom', dir: 0, band: band(300, 40, hills(1602, 300, 40, 0.5, [[1, 0.2], [2, 0.08]], '#2a1f3d')) },
      ],
    },
  ];

  const GROUPS = [
    { id: 'anim1', name: 'אורות' },
    { id: 'anim2', name: 'שמיים' },
    { id: 'anim3', name: 'אנרגיה' },
    { id: 'anim4', name: 'יוקרה' },
    { id: 'anim5', name: 'טבע' },
    { id: 'gold', name: 'זהב' },
  ];

  const byIdMap = new Map(LIST.map((b) => [b.id, b]));
  const byId = (id) => byIdMap.get(Number(id)) || null;

  // ------------------------------------------------------------- drawing ---

  function setMask(st, mask) {
    if (!mask) return;
    st.webkitMaskImage = mask;
    st.maskImage = mask;
  }
  function common(n, L) {
    const st = n.style;
    if (L.op != null) st.opacity = String(L.op);
    if (L.blend) st.mixBlendMode = L.blend;
    setMask(st, L.mask);
  }

  function tileLayer(L) {
    const n = document.createElement('i');
    n.className = 'stx-anim-l stx-anim-tile stx-a-' + (L.anim || 'none') + (L.twinkle ? ' stx-a-tw' : '');
    const st = n.style;
    st.backgroundImage = L.bg;
    const [w, h] = L.size;
    st.backgroundSize = w + 'px ' + h + 'px';
    st.setProperty('--tw', w + 'px');
    st.setProperty('--th', h + 'px');
    st.setProperty('--tx', (L.tx || 0) + 'px');
    st.setProperty('--ty', (L.ty || 0) + 'px');
    st.animationDuration = L.twinkle ? L.dur + 's, 3.2s' : (L.dur || 1) + 's';
    if (L.delay) st.animationDelay = L.delay + 's';
    common(n, L);
    if (!L.persp) return n;
    // a floor that runs toward you (the synthwave grid)
    const w2 = document.createElement('span');
    w2.className = 'stx-anim-persp';
    w2.appendChild(n);
    return w2;
  }

  function bandLayer(L) {
    const n = document.createElement('i');
    const anim = L.anim || (L.dir ? 'pan' : 'none');
    n.className = 'stx-anim-l stx-anim-band stx-a-' + anim + (L.anim2 ? ' stx-a2-' + L.anim2 : '');
    const st = n.style;
    st.backgroundImage = L.band.img;
    st.setProperty('--bh', String(L.bh));
    st.setProperty('--ar', String(r1(L.band.ar * 1000) / 1000));
    st.setProperty('--dir', String(L.dir || 0));
    const [where, off] = String(L.at || 'bottom').split(':');
    if (where === 'top') st.top = (Number(off) || 0) + '%';
    else st.bottom = (Number(off) || 0) + '%';
    if (L.dur) st.animationDuration = L.anim2 ? L.dur + 's, 3.4s' : L.dur + 's';
    if (L.delay) st.animationDelay = L.delay + 's';
    common(n, L);
    return n;
  }

  function itemsLayer(L) {
    const g = document.createElement('i');
    g.className = 'stx-anim-l stx-anim-items';
    common(g, L);
    for (const it of L.items) {
      const w = document.createElement('i');
      w.className = 'stx-anim-sp stx-mv-' + (L.move || 'stay');
      const b = document.createElement('b');
      if (L.child) b.className = 'stx-ch-' + L.child;
      const ws = w.style;
      const bs = b.style;
      ws.left = it.x + '%';
      if (L.move === 'cross' || L.move === 'crossr' || L.move === 'stay') ws.top = it.y + '%';
      if (L.move === 'lava') ws.setProperty('--y0', it.y + '%');
      if (it.d) {
        ws.animationDuration = it.d + 's';
        ws.animationDelay = it.w + 's';
      }
      const hh = it.s * (it.h || 1);
      bs.width = it.s + 'cqh';
      bs.height = hh + 'cqh';
      bs.marginLeft = -it.s / 2 + 'cqh';
      if (L.move === 'stay') bs.marginTop = -hh / 2 + 'cqh';
      if (L.move === 'cross' || L.move === 'crossr') bs.marginTop = -hh / 2 + 'cqh';
      bs.backgroundImage = it.img;
      if (it.d2) {
        bs.animationDuration = it.d2 + 's';
        bs.animationDelay = (it.w2 || 0) + 's';
      }
      w.appendChild(b);
      g.appendChild(w);
    }
    return g;
  }

  function plainLayer(L) {
    const n = document.createElement('i');
    const kind = L.kind === 'streak' ? 'streak' : L.kind === 'round' ? 'round' : L.kind === 'wide' ? 'wide' : 'big';
    n.className = 'stx-anim-l stx-anim-' + kind + ' stx-a-' + (L.anim || 'none') + (L.fixed ? ' stx-anim-fix-' + L.fixed : '');
    const st = n.style;
    st.backgroundImage = L.bg;
    if (L.dur) st.animationDuration = L.dur + 's';
    if (L.delay) st.animationDelay = L.delay + 's';
    if (L.top != null) st.top = L.top + '%';
    if (kind === 'round') {
      if (L.sz) st.width = L.sz;
      if (L.at) {
        const [x, y] = L.at.split(' ');
        st.left = x;
        st.top = y;
      }
    }
    common(n, L);
    if (!L.tilt) return n;
    // an orbit seen at an angle: the turning layer inside a tilted one
    const w = document.createElement('span');
    w.className = 'stx-anim-tilt';
    const [x, y] = (L.at || '50% 50%').split(' ');
    w.style.left = x;
    w.style.top = y;
    w.style.transform = 'translate(-50%, -50%) ' + L.tilt;
    n.style.left = '0';
    n.style.top = '0';
    n.classList.add('stx-anim-in-tilt');
    w.appendChild(n);
    return w;
  }

  /** The moving layers for a background, as one element (or null). */
  function layersFor(id) {
    const bg = byId(id);
    if (!bg || typeof document === 'undefined') return null;
    const wrap = document.createElement('span');
    wrap.className = 'stx-anim';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.setAttribute('data-stx-anim', String(bg.id));
    for (const L of bg.layers) {
      const k = L.kind || 'big';
      wrap.appendChild(k === 'tile' ? tileLayer(L) : k === 'band' ? bandLayer(L) : k === 'items' ? itemsLayer(L) : plainLayer(L));
    }
    return wrap;
  }

  const api = { list: LIST, GROUPS, byId, layersFor };
  root.StipsProfileAnim = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
