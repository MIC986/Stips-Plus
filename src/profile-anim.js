/*
 * Stips++ — the live profile backgrounds (rewards of the flower path).
 *
 * Each one is a still background (`css`: also what anyone who asks for less
 * motion sees) plus layers that move slowly on top of it. The scenes are
 * built like a painted landscape: a few layers of hills, trees or a city,
 * each one lighter and hazier the further away it is, under one soft light.
 * Near layers move a little faster than far ones (parallax). Everything
 * moves only with transform and opacity, so nothing is drawn again while it
 * moves.
 *
 * Kinds of layer:
 *   tile   - a repeating picture (stars, rain) that moves by exactly one
 *            tile, so the loop has no seam;
 *   band   - a strip of scenery along the bottom or top (hills, waves, a
 *            city), sized by the header's height (cqh), moving sideways by
 *            exactly one picture;
 *   items  - separate things (birds, lanterns, leaves) that cross, rise,
 *            fall or stay and drift, also sized by the header's height;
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
  const stretch = (w, h, body) => svgUrl(body, w, h, " preserveAspectRatio='none'");
  const lin = (deg, ...stops) => `linear-gradient(${deg}, ${stops.join(', ')})`;
  const rad = (at, ...stops) => `radial-gradient(${at}, ${stops.join(', ')})`;
  const stopsOf = (stops) => stops.map(([o, c, a]) => `<stop offset='${o}' stop-color='${c}'${a != null ? ` stop-opacity='${a}'` : ''}/>`).join('');
  const grad = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id='${id}' x1='0' y1='0' x2='${x2}' y2='${y2}'>${stopsOf(stops)}</linearGradient>`;
  const radial = (id, stops, extra = '') => `<radialGradient id='${id}'${extra}>${stopsOf(stops)}</radialGradient>`;
  const blur = (id, s) => `<filter id='${id}' x='-20%' y='-20%' width='140%' height='140%'><feGaussianBlur stdDeviation='${s}'/></filter>`;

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

  /** Mix two #rrggbb colors. */
  function mix(a, b, t) {
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const A = p(a);
    const B = p(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }

  // -------------------------------------------------------------- noise ---
  // Smooth "random" curves that repeat exactly over [0, 1), so scenery
  // strips meet themselves without a seam.

  function noise1(seed, period) {
    const r = rng(seed);
    const v = Array.from({ length: period }, () => r() * 2 - 1);
    return (t) => {
      const x = ((((t % 1) + 1) % 1) * period);
      const i = Math.floor(x);
      const f = x - i;
      const a = v[(i - 1 + period) % period];
      const b = v[i % period];
      const c = v[(i + 1) % period];
      const d = v[(i + 2) % period];
      return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
    };
  }
  /** Rolling: a few octaves of smooth noise, about -1..1. */
  function fbm(seed, base, oct) {
    const ns = [];
    for (let o = 0; o < oct; o++) ns.push(noise1(seed + o * 101, base * 2 ** o));
    return (t) => {
      let s = 0;
      let a = 1;
      let n = 0;
      for (const f of ns) {
        s += f(t) * a;
        n += a;
        a *= 0.5;
      }
      return s / n;
    };
  }
  /** Mountains: sharp crests, 0..1. */
  function ridged(seed, base, oct) {
    const ns = [];
    for (let o = 0; o < oct; o++) ns.push(noise1(seed + o * 131, base * 2 ** o));
    return (t) => {
      let s = 0;
      let a = 1;
      let n = 0;
      for (const f of ns) {
        const v = 1 - Math.min(1, Math.abs(f(t)));
        s += v * v * a;
        n += a;
        a *= 0.5;
      }
      return s / n;
    };
  }

  const band = (W, H, body) => ({ img: svgUrl(body, W, H), ar: W / H });

  // ------------------------------------------------------------ scenery ---

  function pine(x, g, h) {
    const w = h * 0.34;
    const p = (dx, dy) => `${r1(x + dx * w)} ${r1(g - dy * h)}`;
    return `M${p(0, 1)}L${p(0.24, 0.66)}L${p(0.14, 0.64)}L${p(0.4, 0.32)}L${p(0.26, 0.31)}L${p(0.5, 0)}L${p(-0.5, 0)}L${p(-0.26, 0.31)}L${p(-0.4, 0.32)}L${p(-0.14, 0.64)}L${p(-0.24, 0.66)}Z`;
  }
  function roundTree(x, g, h, r) {
    const c = h * 0.36;
    const a = (cx, cy, rr) => `M${r1(cx - rr)} ${r1(cy)}a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(rr * 2)} 0a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(-rr * 2)} 0Z`;
    return a(x, g - h + c, c) + a(x - c * 0.55, g - h + c * 1.6, c * 0.75 * (0.8 + r * 0.4)) + a(x + c * 0.6, g - h + c * 1.55, c * 0.7) + `M${r1(x - h * 0.04)} ${r1(g - h * 0.4)}h${r1(h * 0.08)}V${r1(g + 2)}h${r1(-h * 0.08)}Z`;
  }
  function treesAlong(seed, W, ground, t) {
    const r = rng(seed);
    let d = '';
    let x = -r() * t.gap;
    while (x < W) {
      const g = ground(x) + t.H * 0.03;
      // heights are shares of the room above the ground, so trees never hit the top
      const h = Math.min(0.96, 1.6 * (t.h[0] + r() * (t.h[1] - t.h[0]))) * (g - t.H * 0.03);
      const rr = r();
      const one = (cx) => (t.kind === 'round' ? roundTree(cx, g, h, rr) : pine(cx, g, h));
      d += one(x);
      if (x < h) d += one(x + W);
      if (x > W - h) d += one(x - W);
      x += t.gap * (0.5 + r());
    }
    return d;
  }

  /**
   * A strip of land: a smooth (or mountain) skyline filled below, with trees,
   * a lit rim or anything else drawn on it.
   * o: y (mean height, 0 top - 1 bottom), amp, base (bumps), oct, ridged,
   *    fill, defs, trees {gap, h:[min,max] of the strip's height, kind},
   *    rim, rimW, more(ground, W, H).
   */
  function land(seed, o) {
    const W = o.W || 800;
    const H = o.H || 100;
    const N = o.steps || 240;
    const f = o.ridged ? ridged(seed, o.base || 4, o.oct || 4) : fbm(seed, o.base || 3, o.oct || 3);
    const ys = [];
    let line = '';
    for (let i = 0; i <= N; i++) {
      const v = f(i / N);
      const y = (o.y - o.amp * (o.ridged ? v : v)) * H;
      ys.push(y);
      line += (i ? 'L' : 'M') + r1((i / N) * W) + ' ' + r1(y);
    }
    const ground = (x) => {
      const t = ((((x / W) % 1) + 1) % 1) * N;
      const i = Math.floor(t);
      return ys[i] + ((ys[i + 1] !== undefined ? ys[i + 1] : ys[i]) - ys[i]) * (t - i);
    };
    let d = `${line}L${W} ${H + 2}L0 ${H + 2}Z`;
    if (o.trees) d += treesAlong(seed + 9, W, ground, Object.assign({ H }, o.trees));
    let body = `<path d='${d}' fill='${o.fill}'/>`;
    if (o.rim) body += `<path d='${line}' fill='none' stroke='${o.rim}' stroke-width='${o.rimW || 1.4}' stroke-linejoin='round' opacity='${o.rimOp || 1}'/>`;
    if (o.more) body += o.more(ground, W, H);
    return band(W, H, (o.defs ? `<defs>${o.defs}</defs>` : '') + body);
  }

  /** A city skyline; `wins` are its lit windows (a twin strip that can twinkle). */
  function skyline(seed, W, H, o) {
    const r = rng(seed);
    let x = 0;
    let body = '';
    let wins = '';
    while (x < W - 4) {
      let bw = Math.round(o.w[0] + r() * (o.w[1] - o.w[0]));
      if (x + bw > W) bw = W - x;
      const bh = H * (o.h[0] + r() * (o.h[1] - o.h[0]));
      const top = H - bh;
      body += `<rect x='${x}' y='${r1(top)}' width='${bw}' height='${r1(bh + 1)}'/>`;
      const roof = r();
      if (roof < 0.16 && bw > 12) body += `<rect x='${r1(x + bw * 0.22)}' y='${r1(top - H * 0.05)}' width='${r1(bw * 0.56)}' height='${r1(H * 0.05 + 1)}'/>`;
      else if (roof < 0.28) body += `<rect x='${r1(x + bw / 2 - 0.6)}' y='${r1(top - H * 0.12)}' width='1.2' height='${r1(H * 0.12)}'/>`;
      else if (roof < 0.34 && bw > 10) body += `<path d='M${x} ${r1(top + 0.5)}L${r1(x + bw / 2)} ${r1(top - bw * 0.3)}L${x + bw} ${r1(top + 0.5)}Z'/>`;
      const cw = o.cell || 5;
      for (let wy = top + 4; wy < H - 3; wy += cw * 1.25) {
        for (let wx = x + 2.4; wx < x + bw - 3; wx += cw) if (r() < o.share) wins += `<rect x='${r1(wx)}' y='${r1(wy)}' width='${r1(cw * 0.42)}' height='${r1(cw * 0.56)}'/>`;
      }
      x += bw + (r() < 0.22 ? Math.round(2 + r() * 5) : 0);
    }
    return {
      body: band(W, H, `<g fill='${o.fill}'>${body}</g>`),
      wins: band(W, H, `<g fill='${o.lit}'>${wins}</g>`),
    };
  }

  /** Soft clouds: puffs on a flat base, lit from above. */
  function clouds(seed, W, H, n, o) {
    const r = rng(seed);
    let defs = '';
    let out = '';
    for (let i = 0; i < n; i++) {
      const w = W * (o.w[0] + r() * (o.w[1] - o.w[0]));
      const cx = ((i + 0.2 + r() * 0.6) / n) * W;
      const cy = H * (o.y[0] + r() * (o.y[1] - o.y[0]));
      const k = 6 + Math.floor(r() * 4);
      let parts = '';
      let minR = 1e9;
      let maxR = 0;
      for (let j = 0; j < k; j++) {
        const t = (j + 0.5) / k;
        const rr = w * (0.05 + 0.13 * Math.sin(Math.PI * t) ** 1.4) * (0.75 + 0.5 * r());
        minR = Math.min(minR, rr);
        maxR = Math.max(maxR, rr);
        parts += `<circle cx='${r1(cx - w / 2 + w * t + (r() - 0.5) * w * 0.05)}' cy='${r1(cy - rr * (0.75 + r() * 0.35))}' r='${r1(rr)}'/>`;
      }
      const x0 = cx - w / 2 + w / (2 * k);
      parts += `<rect x='${r1(x0)}' y='${r1(cy - minR * 0.8)}' width='${r1(w - w / k)}' height='${r1(minR * 0.8)}' rx='${r1(minR * 0.4)}'/>`;
      defs += `<linearGradient id='c${i}' gradientUnits='userSpaceOnUse' x1='0' y1='${r1(cy - maxR * 2)}' x2='0' y2='${r1(cy)}'>${stopsOf([[0, o.top], [0.55, o.top], [1, o.bot]])}</linearGradient>`;
      const op = o.op ? r1(o.op[0] + r() * (o.op[1] - o.op[0])) : 1;
      const one = (dx) => `<g fill='url(#c${i})' opacity='${op}' transform='translate(${r1(dx)} 0)'>${parts}</g>`;
      out += one(0);
      if (cx - w / 2 < 0) out += one(W);
      if (cx + w / 2 > W) out += one(-W);
    }
    return band(W, H, `<defs>${defs}${blur('b', o.blur || 0.7)}</defs><g filter='url(#b)'>${out}</g>`);
  }

  /** Long thin clouds lit from below (sunsets). */
  function streaks(seed, W, H, n, o) {
    const r = rng(seed);
    let out = `<defs>${grad('s', [[0, o.c, 0], [0.25, o.c, 0.9], [0.75, o.c, 0.9], [1, o.c, 0]], 1, 0)}${grad('e', [[0, o.edge, 0], [0.3, o.edge, 1], [0.7, o.edge, 1], [1, o.edge, 0]], 1, 0)}${blur('b', o.blur || 0.8)}</defs><g filter='url(#b)'>`;
    for (let i = 0; i < n; i++) {
      const w = W * (0.18 + r() * 0.3);
      const h = H * (0.08 + r() * 0.1);
      const x = r() * W;
      const y = H * (0.15 + r() * 0.7);
      const one = (cx) => `<rect x='${r1(cx)}' y='${r1(y)}' width='${r1(w)}' height='${r1(h)}' rx='${r1(h / 2)}' fill='url(#s)'/><rect x='${r1(cx + w * 0.1)}' y='${r1(y + h * 0.62)}' width='${r1(w * 0.8)}' height='${r1(h * 0.38)}' rx='${r1(h / 4)}' fill='url(#e)'/>`;
      out += one(x);
      if (x + w > W) out += one(x - W);
    }
    return band(W, H, out + '</g>');
  }

  /** Mist: wide soft ellipses. */
  function mist(seed, W, H, n, color, op, s = 7) {
    const r = rng(seed);
    let out = `<defs>${blur('b', s)}</defs><g filter='url(#b)' fill='${color}'>`;
    for (let i = 0; i < n; i++) {
      const rx = (W / n) * (0.6 + r() * 0.6);
      const x = ((i + r()) / n) * W;
      const y = H * (0.45 + r() * 0.2);
      const ry = H * (0.14 + r() * 0.12);
      const o = r1(op * (0.6 + r() * 0.4));
      for (const dx of [0, W, -W]) out += `<ellipse cx='${r1(x + dx)}' cy='${r1(y)}' rx='${r1(rx)}' ry='${r1(ry)}' opacity='${o}'/>`;
    }
    return band(W, H, out + '</g>');
  }

  /** Aurora: a curtain of light rising from a wavy lower edge. */
  function aurora(seed, W, H, o) {
    const f = fbm(seed, 2, 3);
    const g = fbm(seed + 5, 7, 2);
    const r = rng(seed + 9);
    const N = 110;
    let out = `<defs>${blur('b', o.blur || 1.8)}<linearGradient id='a' x1='0' y1='1' x2='0' y2='0'>${stopsOf([[0, o.c1, 0], [0.06, o.c1, 0.95], [0.3, o.c1, 0.5], [0.7, o.c2, 0.18], [1, o.c2, 0]])}</linearGradient></defs><g filter='url(#b)'>`;
    for (let i = -4; i < N + 4; i++) {
      const t0 = i / N;
      const t1 = (i + 1) / N;
      const e0 = (o.y + o.amp * f(t0)) * H;
      const e1 = (o.y + o.amp * f(t1)) * H;
      const L = o.len * H * (0.6 + 0.5 * (g(t0) + 1) * 0.5);
      out += `<path d='M${r1(t0 * W)} ${r1(e0)}L${r1(t1 * W + 0.8)} ${r1(e1)}L${r1(t1 * W + 0.8)} ${r1(e1 - L)}L${r1(t0 * W)} ${r1(e0 - L)}Z' fill='url(#a)' opacity='${r1(0.45 + 0.55 * r())}'/>`;
    }
    return band(W, H, out + '</g>');
  }

  /** Water: a wavy surface filled below, with a light crest line. */
  function waves(seed, W, H, o) {
    const f = fbm(seed, o.base || 4, 2);
    const N = 200;
    let line = '';
    for (let i = 0; i <= N; i++) line += (i ? 'L' : 'M') + r1((i / N) * W) + ' ' + r1((o.y + o.amp * f(i / N)) * H);
    let body = `<path d='${line}L${W} ${H + 2}L0 ${H + 2}Z' fill='${o.fill}'${o.filter ? ` filter='url(#${o.filter})'` : ''}/>`;
    if (o.crest) body += `<path d='${line}' fill='none' stroke='${o.crest}' stroke-width='${o.cw || 1.2}' opacity='${o.co || 0.7}' stroke-linecap='round'/>`;
    return band(W, H, (o.defs ? `<defs>${o.defs}</defs>` : '') + body);
  }

  /** Short light dashes on water that can twinkle. */
  function glitter(seed, W, H, n, color, y0 = 0.1) {
    const r = rng(seed);
    let out = `<g fill='${color}'>`;
    for (let i = 0; i < n; i++) {
      const y = H * (y0 + r() * (1 - y0 - 0.05));
      const w = 3 + r() * 10 * (y / H);
      const x = r() * (W - w);
      out += `<rect x='${r1(x)}' y='${r1(y)}' width='${r1(w)}' height='${r1(0.8 + (y / H) * 0.8)}' rx='.5' opacity='${r1(0.35 + r() * 0.6)}'/>`;
    }
    return band(W, H, out + '</g>');
  }

  /** Soft beams of light from the top. */
  function beams(W, H, list, color, op, s = 6) {
    let out = `<defs>${blur('b', s)}<linearGradient id='g' x1='0' y1='0' x2='0' y2='1'>${stopsOf([[0, color, op], [0.7, color, op * 0.35], [1, color, 0]])}</linearGradient></defs><g filter='url(#b)' fill='url(#g)'>`;
    for (const [x, w, lean, w2] of list) out += `<path d='M${x} -10h${w}L${x + w + lean + w2} ${H}H${x + lean}Z'/>`;
    return stretch(W, H, out + '</g>');
  }

  // ------------------------------------------------------------- tiles ---

  const sparkPath = (x, y, s, q = 0.22) => {
    const k = r1(s * q);
    return `M${x} ${r1(y - s)}Q${r1(x + k)} ${r1(y - k)} ${r1(x + s)} ${y}Q${r1(x + k)} ${r1(y + k)} ${x} ${r1(y + s)}Q${r1(x - k)} ${r1(y + k)} ${r1(x - s)} ${y}Q${r1(x - k)} ${r1(y - k)} ${x} ${r1(y - s)}Z`;
  };
  /** Stars: many tiny ones, a few brighter, rare glints; wraps at the edges. */
  function starfield(seed, w, h, n, color = '#fff', glints = true) {
    const r = rng(seed);
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = r1(3 + r() * (w - 6));
      const y = r1(3 + r() * (h - 6));
      const k = r();
      if (glints && i % 17 === 0) out += `<path d='${sparkPath(x, y, r1(2 + r() * 1.4), 0.12)}' fill='${color}' opacity='.9'/>`;
      else out += `<circle cx='${x}' cy='${y}' r='${r1(k < 0.85 ? 0.35 + r() * 0.45 : 0.8 + r() * 0.5)}' fill='${color}' opacity='${r1(k < 0.85 ? 0.35 + r() * 0.4 : 0.85)}'/>`;
    }
    return svgUrl(out, w, h);
  }
  function dotsTile(seed, w, h, n, color, rr, op) {
    const r = rng(seed);
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = r1(r() * w);
      const y = r1(r() * h);
      const s = r1(rr[0] + r() * (rr[1] - rr[0]));
      const o = r1(op[0] + r() * (op[1] - op[0]));
      for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        const cx = x + dx;
        const cy = y + dy;
        if (cx < -s || cx > w + s || cy < -s || cy > h + s) continue;
        out += `<circle cx='${r1(cx)}' cy='${r1(cy)}' r='${s}' fill='${color}' opacity='${o}'/>`;
      }
    }
    return svgUrl(out, w, h);
  }
  /** Rain: thin slanted strokes; the tile is w wide and h tall, the slant is w/h. */
  function rainTile(seed, w, h, n, color, len, op, width = 1) {
    const r = rng(seed);
    let out = `<defs>${grad('r', [[0, color, 0], [1, color, op]])}</defs>`;
    const dx = -w / h;
    for (let i = 0; i < n; i++) {
      const x = r() * w;
      const y = r() * h;
      const l = len * (0.7 + r() * 0.6);
      const one = (cx, cy) => `<path d='M${r1(cx)} ${r1(cy)}l${r1(dx * l)} ${r1(l)}' stroke='url(#r)' stroke-width='${width}' stroke-linecap='round'/>`;
      out += one(x, y);
      if (y + l > h) out += one(x + w, y - h);
      out += one(x - w, y);
    }
    return svgUrl(out, w, h);
  }
  function snowTile(seed, w, h, n, rr, op) {
    return dotsTile(seed, w, h, n, '#ffffff', rr, op);
  }

  // A fine film grain over the finished picture: one shared tile.
  const GRAIN = svgUrl(`<filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 1.6 -.55'/></filter><rect width='160' height='160' filter='url(#n)'/>`, 160, 160);
  const grain = (op = 0.5) => ({ kind: 'tile', bg: GRAIN, size: [160, 160], anim: 'none', op: r1(op * 0.22 * 100) / 100, blend: 'overlay' });

  // ---------------------------------------------------------- small pictures ---

  const SH = {
    crescent: (c = '#f8f1d6') =>
      pic(60, 60, `<defs>${radial('h', [[0, c, 0.35], [1, c, 0]])}</defs><circle cx='30' cy='30' r='30' fill='url(#h)'/><path d='M34 14A16 16 0 1 0 46 38 12.5 12.5 0 0 1 34 14Z' fill='${c}'/>`),
    moon: (c = '#f4efdc') =>
      pic(60, 60, `<defs>${radial('h', [[0, c, 0.4], [0.5, c, 0.12], [1, c, 0]])}${radial('m', [[0, '#ffffff'], [1, c]], " cx='.4' cy='.38' r='.7'")}</defs><circle cx='30' cy='30' r='30' fill='url(#h)'/><circle cx='30' cy='30' r='11' fill='url(#m)'/><circle cx='26' cy='27' r='2.4' fill='#000' opacity='.06'/><circle cx='33' cy='34' r='3' fill='#000' opacity='.05'/>`),
    sun: (core = '#fff8e0', edge = '#ffd27a', halo = '#ffcf7a') =>
      pic(80, 80, `<defs>${radial('h', [[0, halo, 0.55], [0.35, halo, 0.2], [1, halo, 0]])}${radial('s', [[0, core], [0.7, core], [1, edge]])}</defs><circle cx='40' cy='40' r='40' fill='url(#h)'/><circle cx='40' cy='40' r='12' fill='url(#s)'/>`),
    bird: (c = '#2d2a3a') => pic(24, 10, `<path d='M0 5.4C4 1.6 8.4 1 12 6.2 15.6 1 20 1.6 24 5.4 20 3.8 15.8 4.2 12 8.4 8.2 4.2 4 3.8 0 5.4Z' fill='${c}'/>`),
    lantern: () =>
      pic(30, 40, `<defs>${radial('g', [[0, '#ffc46b', 0.55], [0.5, '#ff9a3c', 0.18], [1, '#ff8a3c', 0]])}${grad('b', [[0, '#ffe2a0'], [0.65, '#ffad52'], [1, '#e9772e']])}</defs><circle cx='15' cy='19' r='15' fill='url(#g)'/><path d='M9.5 9Q15 7.4 20.5 9L22 25Q15 27.6 8 25Z' fill='url(#b)'/><path d='M8 25Q15 27.6 22 25' fill='none' stroke='#c0581f' stroke-width='.8'/><ellipse cx='15' cy='23' rx='2.6' ry='1.6' fill='#fff7d6'/>`),
    bokeh: (c, edge = 0.5) =>
      pic(40, 40, `<defs>${radial('b', [[0, c, 0.16], [0.82, c, 0.24], [0.94, c, edge], [1, c, 0]])}</defs><circle cx='20' cy='20' r='20' fill='url(#b)'/>`),
    glow: (c) => pic(20, 20, `<defs>${radial('g', [[0, '#ffffff'], [0.18, c], [0.45, c, 0.35], [1, c, 0]])}</defs><circle cx='10' cy='10' r='10' fill='url(#g)'/>`),
    glint: (c = '#fff6d8') =>
      pic(40, 40, `<defs>${radial('g', [[0, c, 0.7], [1, c, 0]])}</defs><circle cx='20' cy='20' r='7' fill='url(#g)'/><path d='${sparkPath(20, 20, 19, 0.06)}' fill='${c}'/><path d='${sparkPath(20, 20, 9, 0.08)}' fill='${c}' transform='rotate(45 20 20)' opacity='.6'/>`),
    dot: (c, op = 1) => pic(10, 10, `<circle cx='5' cy='5' r='5' fill='${c}' opacity='${op}'/>`),
    petal: (a = '#ffc9da', b = '#f59ab8') =>
      pic(20, 24, `<defs>${grad('p', [[0, a], [1, b]])}</defs><path d='M10 23C3.6 18.4 1.4 10 5.6 3.6 7.4 1 9.2 2 10 4 10.8 2 12.6 1 14.4 3.6 18.6 10 16.4 18.4 10 23Z' fill='url(#p)'/>`),
    maple: (a, b) =>
      pic(24, 26, `<defs>${grad('l', [[0, a], [1, b]], 1, 1)}</defs><path d='M12 1L13.8 6.6 17.6 4.6 16.8 9.6 22.6 8.4 19.2 13 22 15 15.4 16.2 16.2 21 12 18.2 7.8 21 8.6 16.2 2 15 4.8 13 1.4 8.4 7.2 9.6 6.4 4.6 10.2 6.6Z' fill='url(#l)'/><path d='M12 17V25.5' stroke='${b}' stroke-width='1.2' stroke-linecap='round'/>`),
    oak: (a, b) =>
      pic(20, 28, `<defs>${grad('l', [[0, a], [1, b]], 1, 1)}</defs><path d='M10 1C13 3 12 5 14 6 16 7 16 9 14.5 10.5 17 12 17 14.6 14.5 15.6 16.4 17.6 15 20.4 12 20.4 11.4 22 10.4 23 10 23 9.6 23 8.6 22 8 20.4 5 20.4 3.6 17.6 5.5 15.6 3 14.6 3 12 5.5 10.5 4 9 4 7 6 6 8 5 7 3 10 1Z' fill='url(#l)'/><path d='M10 4V27' stroke='${b}' stroke-width='1' stroke-linecap='round'/>`),
    butterfly: (a, b) =>
      pic(32, 24, `<defs>${grad('w', [[0, a], [1, b]], 1, 1)}</defs><path d='M16 11C12.5 3 4.5 -0.5 2.2 3.4 0.4 6.6 4.6 11.6 16 11.6Z M16 11C19.5 3 27.5 -0.5 29.8 3.4 31.6 6.6 27.4 11.6 16 11.6Z' fill='url(#w)'/><path d='M16 12C11 13.4 6.6 17.8 8.6 20.6 10.6 23 14.4 18.4 16 12Z M16 12C21 13.4 25.4 17.8 23.4 20.6 21.4 23 17.6 18.4 16 12Z' fill='${b}' opacity='.9'/><path d='M16 6.5V19' stroke='#2c2430' stroke-width='1.4' stroke-linecap='round'/>`),
    fish: (c) => pic(32, 14, `<path d='M2 7C8 1.4 16 1.2 22 5.4L29 1.6C28 5 28 9 29 12.4L22 8.6C16 12.8 8 12.6 2 7Z' fill='${c}'/>`),
    feather: () =>
      pic(16, 42, `<defs>${grad('f', [[0, '#fff0b8'], [0.5, '#e6b54c'], [1, '#a8731b']], 1, 1)}</defs><path d='M8 1C14.5 9 15 24 9 37 2.6 25 2 10 8 1Z' fill='url(#f)'/><path d='M8.4 4C8.6 15 8.8 27 8.6 41' stroke='#7d5310' stroke-width='.8' fill='none'/><path d='M8.6 14L12.6 11M8.6 20L13 17M8.6 26L12 24M8.4 17L4.4 14.6M8.5 23L4.2 21' stroke='#a8731b' stroke-width='.5' opacity='.6'/>`),
    pearl: () => pic(20, 20, `<defs><radialGradient id='p' cx='.36' cy='.32' r='.75'>${stopsOf([[0, '#ffffff'], [0.55, '#f3ede7'], [1, '#c8bcb2']])}</radialGradient></defs><circle cx='10' cy='10' r='9.4' fill='url(#p)'/>`),
    bubble: (op = 0.8) => pic(20, 20, `<circle cx='10' cy='10' r='8.6' fill='rgba(255,255,255,.08)' stroke='rgba(255,255,255,${op})' stroke-width='1'/><path d='M5.8 7.4A5 5 0 0 1 8.4 5' stroke='#fff' stroke-width='1.4' fill='none' stroke-linecap='round' opacity='${op}'/>`),
    ring: (c, w = 1.2, op = 1) => pic(100, 100, `<circle cx='50' cy='50' r='${r1(49 - w)}' fill='none' stroke='${c}' stroke-width='${w}' opacity='${op}'/>`),
    bar: (a, b) => pic(10, 100, `<defs>${grad('b', [[0, a], [1, b]])}</defs><rect x='1' y='0' width='8' height='100' rx='4' fill='url(#b)'/>`),
    lily: () => pic(30, 30, `<path d='M15 15L28.5 12A13.8 13.8 0 1 1 26.6 7.6Z' fill='#3f8f5c'/><path d='M15 15L4.6 9.6M15 15L8.6 25.6M15 15L24.6 23.4M15 15L15 1.4' stroke='#2f7449' stroke-width='.7'/>`),
    burst: (c, c2) => {
      let d = '';
      const r = rng(c.length * 97 + 5);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + r() * 0.1;
        const L = 34 + r() * 10;
        for (let k = 0; k < 4; k++) {
          const t = L - k * 6;
          d += `<circle cx='${r1(50 + Math.cos(a) * t)}' cy='${r1(50 + Math.sin(a) * t)}' r='${r1(2 - k * 0.42)}' fill='${k ? c2 : c}' opacity='${r1(1 - k * 0.22)}'/>`;
        }
      }
      return pic(100, 100, `<defs>${radial('g', [[0, c, 0.35], [1, c, 0]])}</defs><circle cx='50' cy='50' r='30' fill='url(#g)'/>` + d);
    },
    kelp: (c) => pic(20, 100, `<path d='M10 100C6 84 14 74 9 60 5 48 13 38 9 24 7 16 10 6 11 0 13 8 11 16 13 24 17 38 9 48 13 60 18 74 10 84 13 100Z' fill='${c}'/>`),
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
        w2: r1(-r() * 6),
        h: o.h || 1,
      });
    }
    return out;
  }
  const one = (x, y, s, img, more = {}) => Object.assign({ x, y, s, d: 0, w: 0, img, d2: 0, w2: 0, h: 1 }, more);

  // ------------------------------------------------------- layer helpers ---

  const B = (b, bh, o = {}) => Object.assign({ kind: 'band', band: b, bh, at: 'bottom', dir: 0 }, o);
  const T = (bg, w, h, o = {}) => Object.assign({ kind: 'tile', bg, size: [w, h], anim: 'none' }, o);
  const stars = (seed, n, o = {}) => T(starfield(seed, 240, 160, n, o.color, o.glints !== false), 240, 160, Object.assign({ anim: 'twinkle', dur: 5 }, o));
  const drift = (seed, n, size, imgs, o = {}) =>
    Object.assign({ kind: 'items', move: 'stay', child: 'drift', items: spread(seed, n, { size, dur: [1, 1], d2: [9, 16], img: imgs, y: o.y || [10, 90] }) }, o);
  /** Colors for n layers from far (hazy) to near (dark). */
  const depth = (far, near, n) => Array.from({ length: n }, (_, i) => mix(far, near, n === 1 ? 1 : i / (n - 1)));

  // ---------------------------------------------------------------- list ---
  //
  // Layer fields: kind (tile, band, items, big, wide, round, streak), bg
  // (the picture), anim (a class in profile-anim.css), dur, delay, op,
  // blend, mask; tile: size, tx, ty; band: band {img, ar}, bh (height, % of
  // the header), at ('top' or 'bottom' + offset), dir; items: move (rise,
  // fall, cross, crossr, stay, lava), child (the thing's own movement),
  // items; round: at, sz, tilt.

  const KOI = pic(100, 100, `<g transform='translate(50 9) rotate(90) scale(1.5) translate(-20 -8)'><path d='M2 8Q10 1 22 4.5L32 2Q36 5 38 2L36 8L38 14Q36 11 32 14L22 11.5Q10 15 2 8Z' fill='#fdf6ee'/><path d='M8 4.4Q14 3 18 6Q14 9 9 8Z M20 9Q24 11 27 9.6L25 12Q22 12 20 9Z' fill='#f2662e'/></g><g transform='translate(50 91) rotate(-90) scale(1.2) translate(-20 -8)'><path d='M2 8Q10 1 22 4.5L32 2Q36 5 38 2L36 8L38 14Q36 11 32 14L22 11.5Q10 15 2 8Z' fill='#f2662e'/><path d='M8 4.4Q14 3 18 6Q14 9 9 8Z' fill='#fdf6ee'/></g>`);

  const GOLD = ['#fff3c4', '#f6d57a', '#e0aa3e', '#b07a1c'];

  const LIST = [
    // ================================================ 1: אורות (lights)
    {
      id: 101, group: 'anim1', name: 'זוהר צפוני',
      css: lin('180deg', '#040a1c', '#0a1b36 55%', '#0f3044'),
      layers: [
        stars(1011, 70, { dur: 6, op: 0.9 }),
        B(aurora(1012, 900, 150, { y: 0.62, amp: 0.22, len: 0.55, c1: '#4dffc0', c2: '#4b7dff' }), 80, { at: 'top:0', dir: -1, dur: 120, anim2: 'twinkle', blend: 'screen' }),
        B(aurora(1013, 1000, 150, { y: 0.48, amp: 0.18, len: 0.4, c1: '#b17dff', c2: '#ff7ad9', blur: 2.4 }), 70, { at: 'top:0', dir: 1, dur: 170, blend: 'screen', op: 0.6 }),
        B(land(1014, { y: 0.55, amp: 0.5, ridged: true, base: 3, fill: '#0f2b3f', rim: '#7fe9d0', rimW: 0.8, rimOp: 0.35 }), 42, { dir: -1, dur: 400 }),
        B(land(1015, { y: 0.62, amp: 0.25, base: 4, fill: '#06121f', trees: { gap: 9, h: [0.14, 0.3] } }), 30, { dir: -1, dur: 220 }),
        grain(0.45),
      ],
    },
    {
      id: 102, group: 'anim1', name: 'בוקה',
      css: lin('165deg', '#231034', '#4d1c4c 50%', '#8f3a58 85%', '#b8525b'),
      layers: [
        drift(1021, 9, [26, 52], [SH.bokeh('#ffb36b', 0.35), SH.bokeh('#ff7aa8', 0.3), SH.bokeh('#c99bff', 0.3)], { blend: 'screen', op: 0.75 }),
        drift(1022, 14, [8, 18], [SH.bokeh('#ffd9a0', 0.7), SH.bokeh('#ffa3c4', 0.6), SH.bokeh('#fff1d6', 0.7)], { blend: 'screen' }),
        grain(0.5),
      ],
    },
    {
      id: 103, group: 'anim1', name: 'גחליליות',
      css: lin('180deg', '#0a1524', '#16283a 50%', '#33433f 80%', '#59573f'),
      layers: [
        stars(1031, 26, { dur: 6, op: 0.55, glints: false }),
        B(land(1032, { y: 0.62, amp: 0.3, base: 3, fill: '#1b2a2e', trees: { gap: 22, h: [0.25, 0.5], kind: 'round' } }), 55, { dir: -1, dur: 360 }),
        B(land(1033, { y: 0.55, amp: 0.25, base: 5, fill: '#0b1515', trees: { gap: 30, h: [0.3, 0.55], kind: 'round' } }), 38, { dir: -1, dur: 200 }),
        { kind: 'items', move: 'stay', child: 'wander', items: spread(1034, 12, { size: [3, 5.5], dur: [1, 1], d2: [6, 11], y: [35, 92], img: SH.glow('#e6ff7a') }) },
        grain(0.45),
      ],
    },
    {
      id: 104, group: 'anim1', name: 'סינתוויב',
      css: rad('ellipse 55% 45% at 50% 58%', 'rgba(255,80,160,.45)', 'transparent 70%') + ', ' + lin('180deg', '#100620 0%', '#2a0a48 34%', '#6a1a6a 52%', '#ff6a8e 62%', '#12071f 62.5%', '#0a0414 100%'),
      layers: [
        stars(1041, 30, { dur: 5, op: 0.6, glints: false }),
        {
          kind: 'items', move: 'stay',
          items: [one(50, 46, 40, pic(100, 100, `<defs>${grad('s', [[0, '#fff27a'], [0.55, '#ff9a5c'], [1, '#ff3d8b']])}</defs><clipPath id='c'><rect width='100' height='54'/><rect y='58' width='100' height='6'/><rect y='68' width='100' height='5'/><rect y='77' width='100' height='4'/><rect y='85' width='100' height='3'/><rect y='92' width='100' height='2'/></clipPath><circle cx='50' cy='50' r='48' fill='url(#s)' clip-path='url(#c)'/>`))],
        },
        B(land(1042, { y: 0.95, amp: 0.85, ridged: true, base: 4, fill: '#1c0a32', rim: '#ff4fd8', rimW: 1.4 }), 24, { at: 'bottom:37.5', dir: -1, dur: 160 }),
        { kind: 'tile', bg: svgUrl(`<path d='M0 .8H48' stroke='#ff3fd0' stroke-width='1.6'/>`, 48, 18), size: [48, 18], anim: 'pan', dur: 1.8, tx: 0, ty: 18, persp: true },
        { kind: 'wide', bg: stretch(600, 100, Array.from({ length: 23 }, (_, i) => `<path d='M${300 + (i - 11) * 10} 0L${300 + (i - 11) * 120} 100' stroke='#ff3fd0' stroke-width='1.4'/>`).join('')), anim: 'none', fixed: 'bottom', op: 0.85 },
      ],
    },
    {
      id: 105, group: 'anim1', name: 'קרני אור במים',
      css: lin('180deg', '#3cc7d6', '#138aae 30%', '#0a5a85 70%', '#073a5e'),
      layers: [
        B(waves(1051, 600, 60, { y: 0.35, amp: 0.25, base: 6, fill: 'rgba(255,255,255,0)', crest: '#d8fbff', cw: 1.4, co: 0.45 }), 16, { at: 'top:0', dir: -1, dur: 40, blend: 'screen' }),
        { kind: 'big', anim: 'sway', dur: 14, blend: 'screen', op: 0.6, bg: beams(500, 200, [[70, 18, 60, 30], [150, 30, 70, 50], [250, 14, 60, 26], [320, 26, 70, 46], [420, 16, 60, 30]], '#e6fdff', 0.6, 5) },
        { kind: 'items', move: 'rise', child: 'sway', items: spread(1052, 16, { size: [0.8, 1.8], dur: [14, 26], d2: [3, 5], img: SH.dot('#e6fbff', 0.8) }) },
        B(land(1053, { y: 0.6, amp: 0.3, base: 3, fill: '#0b4466' }), 26, { dir: -1, dur: 300 }),
        B(land(1054, { y: 0.7, amp: 0.25, base: 5, fill: '#052a44' }), 18, { dir: -1, dur: 180 }),
        grain(0.4),
      ],
    },
    {
      id: 106, group: 'anim1', name: 'פנסים מעופפים',
      css: lin('180deg', '#141a3d', '#352a5c 40%', '#7e4a72 68%', '#c9807a 81.5%', '#2a2147 81.5%', '#1d1735'),
      layers: [
        stars(1061, 36, { dur: 6, op: 0.6 }),
        B(land(1062, { y: 0.65, amp: 0.35, base: 3, fill: '#3b2c55' }), 30, { at: 'bottom:18', dir: -1, dur: 380 }),
        B(land(1063, { y: 0.8, amp: 0.2, base: 5, fill: '#231a3c' }), 20, { at: 'bottom:18', dir: -1, dur: 260 }),
        B(glitter(1064, 600, 60, 70, '#ffc98a', 0.05), 18, { anim: 'twinkle', dur: 3.5, op: 0.8 }),
        { kind: 'items', move: 'rise', child: 'sway', items: spread(1065, 9, { size: [5, 11], dur: [34, 56], d2: [4, 7], img: SH.lantern(), h: 1.33 }) },
        grain(0.45),
      ],
    },
    {
      id: 107, group: 'anim1', name: 'עיר בלילה',
      css: lin('180deg', '#090d2a', '#1a1f52 50%', '#38306c 80%', '#62467c'),
      layers: [
        stars(1071, 30, { dur: 6, op: 0.6, glints: false }),
        { kind: 'items', move: 'stay', child: 'pulse', items: [one(80, 26, 30, SH.moon(), { d2: 8 })] },
        ...(() => {
          const far = skyline(1072, 700, 100, { w: [10, 26], h: [0.35, 0.8], fill: '#2b2a5e', lit: '#a99ad8', share: 0.12 });
          const mid = skyline(1073, 700, 100, { w: [14, 32], h: [0.3, 0.85], fill: '#1b1a44', lit: '#ffd58a', share: 0.2 });
          const near = skyline(1074, 700, 100, { w: [18, 40], h: [0.25, 0.7], fill: '#0d0c25', lit: '#ffe6b0', share: 0.24 });
          return [
            B(far.body, 50, { dir: -1, dur: 420 }),
            B(far.wins, 50, { dir: -1, dur: 420, op: 0.5 }),
            B(mid.body, 40, { dir: -1, dur: 260 }),
            B(mid.wins, 40, { dir: -1, dur: 260, anim2: 'twinkle' }),
            B(near.body, 28, { dir: -1, dur: 150 }),
            B(near.wins, 28, { dir: -1, dur: 150 }),
          ];
        })(),
        grain(0.45),
      ],
    },
    {
      id: 108, group: 'anim1', name: 'קרני שמש',
      css: lin('180deg', '#fbe8b0', '#d8dea0 35%', '#8fb07a 65%', '#4d7a56'),
      layers: [
        B(land(1081, { y: 0.5, amp: 0.25, base: 3, fill: '#a9c28e', trees: { gap: 16, h: [0.3, 0.6] } }), 70, { dir: -1, dur: 460 }),
        { kind: 'big', anim: 'sway', dur: 18, blend: 'screen', op: 0.75, bg: beams(500, 200, [[40, 26, 120, 40], [130, 14, 120, 24], [190, 34, 120, 56], [300, 18, 120, 30], [370, 28, 120, 46]], '#fff6d0', 0.7, 6) },
        B(land(1082, { y: 0.5, amp: 0.2, base: 4, fill: '#557f58', trees: { gap: 12, h: [0.35, 0.7] } }), 52, { dir: -1, dur: 280 }),
        B(land(1083, { y: 0.55, amp: 0.2, base: 5, fill: '#24452f', trees: { gap: 10, h: [0.3, 0.55] } }), 34, { dir: -1, dur: 160 }),
        { kind: 'items', move: 'stay', child: 'wander', items: spread(1084, 12, { size: [1.2, 2.4], dur: [1, 1], d2: [8, 14], y: [15, 75], img: SH.glow('#fff4c4') }), blend: 'screen' },
        grain(0.4),
      ],
    },
    {
      id: 109, group: 'anim1', name: 'שרשרת אורות',
      css: lin('180deg', '#1a1531', '#2c2046 60%', '#43264d'),
      layers: [
        drift(1091, 8, [22, 40], [SH.bokeh('#ffcf8a', 0.3), SH.bokeh('#ff9fb8', 0.25)], { blend: 'screen', op: 0.45 }),
        ...(() => {
          const wire = (y0, sag, n) => {
            let w = `<path d='M-10 ${y0}`;
            const pts = [];
            for (let i = 0; i <= 3; i++) {
              const x0 = -10 + i * 180;
              w += `Q${x0 + 90} ${y0 + sag} ${x0 + 180} ${y0}`;
              for (let k = 1; k < n; k++) {
                const t = k / n;
                pts.push([x0 + 180 * t, y0 + 2 * sag * t * (1 - t)]);
              }
            }
            return { wire: w + `' fill='none' stroke='#120e1f' stroke-width='1.2'/>`, pts };
          };
          const a = wire(8, 34, 9);
          const b = wire(-6, 30, 8);
          const bulbs = (pts, c, every, from) => pts.filter((_, i) => i % every === from).map(([x, y]) => `<circle cx='${r1(x)}' cy='${r1(y + 4)}' r='9' fill='url(#h)'/><ellipse cx='${r1(x)}' cy='${r1(y + 4)}' rx='2.2' ry='3' fill='${c}'/>`).join('');
          const defs = (c) => `<defs>${radial('h', [[0, c, 0.6], [0.4, c, 0.15], [1, c, 0]])}</defs>`;
          const W = 540;
          return [
            B(band(W, 100, a.wire + b.wire), 100, { at: 'top:0' }),
            B(band(W, 100, defs('#ffd98a') + bulbs(a.pts, '#fff1c4', 2, 0) + bulbs(b.pts, '#fff1c4', 2, 1)), 100, { at: 'top:0', anim: 'twinkle', dur: 2.6 }),
            B(band(W, 100, defs('#ffb07a') + bulbs(a.pts, '#ffe0c0', 2, 1) + bulbs(b.pts, '#ffe0c0', 2, 0)), 100, { at: 'top:0', anim: 'twinkle', dur: 3.1, delay: -1.4 }),
          ];
        })(),
        grain(0.5),
      ],
    },
    {
      id: 110, group: 'anim1', name: 'מגדלור',
      css: lin('180deg', '#081128', '#16284e 50%', '#2f4a72 78%', '#4c6488'),
      layers: [
        stars(1101, 46, { dur: 6, op: 0.75 }),
        {
          kind: 'round', anim: 'spin', dur: 14, at: '80% 46%', sz: 'max(150%, 680px)', tilt: 'scaleY(.32)', blend: 'screen', op: 0.8,
          bg: pic(100, 100, `<defs>${grad('b', [[0, '#fff6cf', 0.9], [1, '#fff6cf', 0]], 1, 0)}${blur('f', 1.2)}</defs><path d='M50 50L100 44V56Z' fill='url(#b)' filter='url(#f)'/>`),
        },
        B(waves(1102, 600, 60, { y: 0.3, amp: 0.12, base: 5, fill: '#1d3358', crest: '#7d9cc8', co: 0.35 }), 24, { dir: -1, dur: 90 }),
        {
          kind: 'items', move: 'stay',
          items: [one(80, 62, 76, pic(100, 100, `<path d='M4 100C10 84 18 78 32 74 40 72 42 70 45 64 52 62 62 64 70 70 80 74 88 84 96 100Z' fill='#0b1428'/><path d='M45 64L46.6 32H53.4L55 64Z' fill='#0b1428'/><rect x='45.6' y='26' width='8.8' height='6.6' fill='#fff1b8'/><path d='M44 26H56L50 20Z' fill='#0b1428'/><rect x='44' y='32' width='12' height='1.6' fill='#0b1428'/>`))],
        },
        { kind: 'items', move: 'stay', child: 'pulse', items: [one(80, 46, 20, SH.glow('#fff1b8'), { d2: 2.5 })], blend: 'screen' },
        B(waves(1103, 600, 60, { y: 0.5, amp: 0.15, base: 7, fill: '#0c1830', crest: '#5d7fae', co: 0.35 }), 14, { dir: -1, dur: 60 }),
        grain(0.45),
      ],
    },

    // ================================================ 2: שמיים (skies)
    {
      id: 111, group: 'anim2', name: 'שמי לילה',
      css: lin('180deg', '#03061a', '#0a1636 55%', '#1c2d52 85%', '#2f4268'),
      layers: [
        {
          kind: 'big', anim: 'drift', dur: 40, blend: 'screen', op: 0.75,
          bg: stretch(500, 200, `<defs>${blur('b', 10)}${grad('m', [[0, '#9fb6ff', 0], [0.5, '#d7c9ff', 0.55], [1, '#9fb6ff', 0]], 1, 1)}</defs><path d='M60 200L180 0H300L170 200Z' fill='url(#m)' filter='url(#b)'/>`),
        },
        T(starfield(1111, 260, 160, 120, '#ffffff', false), 260, 160, { op: 0.6 }),
        stars(1112, 26, { dur: 4.5 }),
        B(land(1113, { y: 0.6, amp: 0.35, base: 3, fill: '#15223e' }), 34, { dir: -1, dur: 420 }),
        B(land(1114, { y: 0.6, amp: 0.2, base: 5, fill: '#080e20', trees: { gap: 8, h: [0.15, 0.35] } }), 24, { dir: -1, dur: 240 }),
        grain(0.45),
      ],
    },
    {
      id: 112, group: 'anim2', name: 'כוכבים נופלים',
      css: lin('180deg', '#050616', '#11173a 65%', '#252a52'),
      layers: [
        stars(1121, 60, { dur: 6 }),
        { kind: 'streak', anim: 'shoot', dur: 7, bg: lin('90deg', 'rgba(255,255,255,0)', 'rgba(255,255,255,.95)') },
        { kind: 'streak', anim: 'shoot2', dur: 11, delay: 3.2, bg: lin('90deg', 'rgba(200,220,255,0)', 'rgba(220,235,255,.9)') },
        { kind: 'streak', anim: 'shoot', dur: 13, delay: 7.5, top: 4, bg: lin('90deg', 'rgba(255,230,200,0)', 'rgba(255,240,220,.85)') },
        B(land(1122, { y: 0.7, amp: 0.25, base: 3, fill: '#12163a' }), 26, { dir: -1, dur: 400 }),
        B(land(1123, { y: 0.7, amp: 0.15, base: 6, fill: '#05061a', trees: { gap: 7, h: [0.2, 0.45] } }), 22, { dir: -1, dur: 240 }),
        grain(0.45),
      ],
    },
    {
      id: 113, group: 'anim2', name: 'שקיעה',
      css: rad('ellipse 40% 55% at 50% 86%', 'rgba(255,214,140,.9)', 'rgba(255,170,110,.35) 40%', 'transparent 70%') + ', ' + lin('180deg', '#2a2352', '#6e3a6c 32%', '#d0606c 60%', '#f39a5c 80%', '#ffcd7a'),
      layers: [
        B(streaks(1131, 800, 100, 7, { c: '#c85d78', edge: '#ffb380', blur: 2 }), 55, { at: 'top:8', dir: -1, dur: 240 }),
        { kind: 'items', move: 'stay', items: [one(50, 90, 22, SH.sun('#fff6dc', '#ffcf7a', '#ffd590'))] },
        B(land(1132, { y: 0.55, amp: 0.4, ridged: true, base: 3, fill: '#a65470' }), 36, { dir: -1, dur: 420 }),
        B(land(1133, { y: 0.6, amp: 0.3, base: 4, fill: '#663159' }), 28, { dir: -1, dur: 280 }),
        B(land(1134, { y: 0.6, amp: 0.2, base: 5, fill: '#2c1838', trees: { gap: 14, h: [0.2, 0.45], kind: 'round' } }), 20, { dir: -1, dur: 170 }),
        { kind: 'items', move: 'cross', child: 'flap', items: spread(1135, 3, { size: [2.6, 3.6], dur: [46, 64], y: [26, 44], d2: [0.5, 0.7], img: SH.bird('#3a2238'), h: 0.42 }) },
        grain(0.45),
      ],
    },
    {
      id: 114, group: 'anim2', name: 'עננים',
      css: lin('180deg', '#3f97e0', '#7cbdee 55%', '#cbe6f7'),
      layers: [
        B(land(1141, { y: 0.7, amp: 0.2, base: 3, fill: '#a9cbe2' }), 22, { dir: -1, dur: 500 }),
        B(clouds(1142, 900, 100, 7, { top: '#ffffff', bot: '#d4e6f5', y: [0.45, 0.8], w: [0.08, 0.16], op: [0.7, 0.9] }), 48, { at: 'top:6', dir: -1, dur: 300 }),
        B(clouds(1143, 900, 100, 5, { top: '#ffffff', bot: '#cfe0f0', y: [0.55, 0.9], w: [0.14, 0.24] }), 62, { at: 'top:22', dir: -1, dur: 170 }),
        grain(0.3),
      ],
    },
    {
      id: 115, group: 'anim2', name: 'הרים בלילה',
      css: lin('180deg', '#0a1330', '#1b2c55 55%', '#3a4d78 85%', '#4f6189'),
      layers: [
        stars(1151, 46, { dur: 6, op: 0.8 }),
        { kind: 'items', move: 'stay', child: 'pulse', items: [one(22, 28, 32, SH.moon('#f3eedc'), { d2: 9 })] },
        ...depth('#5d71a0', '#0a1430', 3).map((c, i) => B(land(1152 + i, { y: 0.45 + i * 0.1, amp: 0.55 - i * 0.12, ridged: true, base: 3 + i, fill: c, rim: i === 0 ? '#c9d6f2' : null, rimW: 0.8, rimOp: 0.5, trees: i === 2 ? { gap: 8, h: [0.12, 0.28] } : null }), 58 - i * 12, { dir: -1, dur: 520 - i * 140 })),
        B(mist(1156, 800, 100, 6, '#c8d4f0', 0.35), 40, { at: 'bottom:10', dir: 1, dur: 200 }),
        grain(0.45),
      ],
    },
    {
      id: 116, group: 'anim2', name: 'להקת ציפורים',
      css: lin('180deg', '#7ea3d4', '#c2b3d6 45%', '#f1c1a8 78%', '#ffd8a6'),
      layers: [
        ...depth('#c9a9bf', '#6a5574', 3).map((c, i) => B(land(1161 + i, { y: 0.5 + i * 0.06, amp: 0.4 - i * 0.08, base: 2 + i, fill: c, trees: i === 2 ? { gap: 26, h: [0.25, 0.45], kind: 'round' } : null }), 52 - i * 11, { dir: -1, dur: 480 - i * 130 })),
        {
          kind: 'items', move: 'cross', child: 'flap',
          items: [[0, 34], [2.2, 29], [2.2, 39], [4.4, 24], [4.4, 44], [6.6, 19], [6.6, 49], [8.8, 28], [8.8, 40]].map(([dx, y], i) => ({ x: 0, y, s: 5 - (i % 3) * 0.4, d: 56, w: -10 - dx * 0.6, img: SH.bird('#3b3550'), d2: 0.6 + (i % 3) * 0.08, w2: -i * 0.17, h: 0.42 })),
        },
        grain(0.35),
      ],
    },
    {
      id: 117, group: 'anim2', name: 'גשם',
      css: lin('180deg', '#38434f', '#56626f 55%', '#75808b'),
      layers: [
        B(clouds(1171, 900, 100, 8, { top: '#6c7783', bot: '#4a5561', y: [0.5, 0.9], w: [0.14, 0.26], blur: 3 }), 60, { at: 'top:-12', dir: -1, dur: 220 }),
        B(land(1172, { y: 0.6, amp: 0.3, base: 3, fill: '#5e6a76' }), 34, { dir: -1, dur: 420 }),
        B(land(1173, { y: 0.65, amp: 0.2, base: 5, fill: '#3e4955', trees: { gap: 11, h: [0.2, 0.4], kind: 'round' } }), 24, { dir: -1, dur: 260 }),
        T(rainTile(1174, 30, 160, 26, '#dfe8f2', 22, 0.4, 0.9), 30, 160, { anim: 'pan', dur: 0.9, tx: -30, ty: 160 }),
        T(rainTile(1175, 40, 200, 14, '#eef4fa', 34, 0.6, 1.2), 40, 200, { anim: 'pan', dur: 0.62, tx: -40, ty: 200 }),
        grain(0.4),
      ],
    },
    {
      id: 118, group: 'anim2', name: 'שלג',
      css: lin('180deg', '#5a76a2', '#8ea8cd 55%', '#c5d4ea'),
      layers: [
        T(snowTile(1181, 200, 200, 40, [0.8, 1.4], [0.5, 0.8]), 200, 200, { anim: 'pan', dur: 22, tx: 0, ty: 200 }),
        B(land(1182, { y: 0.7, amp: 0.25, base: 3, fill: '#b9c9e0', trees: { gap: 9, h: [0.3, 0.55] } }), 48, { dir: -1, dur: 460 }),
        B(land(1183, { y: 0.7, amp: 0.2, base: 4, fill: '#e6eef8', trees: { gap: 12, h: [0.35, 0.6] } }), 36, { dir: -1, dur: 300 }),
        B(land(1184, { y: 0.55, amp: 0.15, base: 5, fill: '#f7faff' }), 16, { dir: -1, dur: 190 }),
        T(snowTile(1185, 220, 220, 22, [1.6, 2.6], [0.75, 1]), 220, 220, { anim: 'pan', dur: 13, tx: 0, ty: 220 }),
        grain(0.35),
      ],
    },
    {
      id: 119, group: 'anim2', name: 'כוכב לכת',
      css: rad('ellipse 60% 50% at 25% 30%', 'rgba(120,70,190,.35)', 'transparent 70%') + ', ' + lin('165deg', '#04030e', '#110b2a 60%', '#1e1036'),
      layers: [
        T(starfield(1191, 260, 170, 90, '#ffffff'), 260, 170, { anim: 'pan', dur: 160, tx: -260, ty: 0, op: 0.85 }),
        {
          kind: 'items', move: 'stay',
          items: [one(62, 178, 230, pic(200, 200, `<defs>${radial('p', [[0, '#3a66c4'], [0.7, '#1d3576'], [1, '#0d1a44']], " cx='.45' cy='.2' r='.85'")}${radial('a', [[0.88, '#7fb4ff', 0], [0.95, '#9cc6ff', 0.9], [1, '#9cc6ff', 0]])}</defs><circle cx='100' cy='100' r='100' fill='url(#a)'/><circle cx='100' cy='100' r='92' fill='url(#p)'/><path d='M20 70Q100 50 180 70' stroke='#6f9be8' stroke-width='5' fill='none' opacity='.18'/><path d='M14 92Q100 76 186 92' stroke='#6f9be8' stroke-width='3' fill='none' opacity='.14'/>`))],
        },
        { kind: 'items', move: 'crossr', items: [{ x: 0, y: 24, s: 5, d: 90, w: -30, img: pic(20, 20, `<defs>${radial('m', [[0, '#e8e2d8'], [1, '#8b8478']], " cx='.35' cy='.35' r='.8'")}</defs><circle cx='10' cy='10' r='9' fill='url(#m)'/>`), d2: 0, w2: 0, h: 1 }] },
        grain(0.45),
      ],
    },
    {
      id: 120, group: 'anim2', name: 'זריחה',
      css: rad('ellipse 45% 60% at 38% 85%', 'rgba(255,220,160,.85)', 'transparent 70%') + ', ' + lin('180deg', '#9dbde2', '#f1d3c4 50%', '#ffcf9c 75%', '#ffe2b2'),
      layers: [
        { kind: 'items', move: 'stay', child: 'rise2', items: [one(38, 62, 40, SH.sun('#fffaf0', '#ffe0a0', '#ffe3a8'), { d2: 30 })] },
        ...depth('#b9c7c8', '#5f7f72', 3).map((c, i) => B(land(1201 + i, { y: 0.5 + i * 0.05, amp: 0.3 - i * 0.05, base: 2 + i, fill: c, trees: i === 2 ? { gap: 18, h: [0.25, 0.45], kind: 'round' } : null }), 44 - i * 10, { dir: -1, dur: 500 - i * 140 })),
        B(mist(1205, 800, 100, 7, '#fff3e6', 0.55), 34, { at: 'bottom:12', dir: 1, dur: 160 }),
        grain(0.35),
      ],
    },

    // ================================================ 3: אנרגיה (energy)
    {
      id: 121, group: 'anim3', name: 'אדוות',
      css: rad('ellipse 80% 90% at 30% 20%', '#1f7fb0', 'transparent 70%') + ', ' + lin('160deg', '#0b3157', '#114d7a 60%', '#16658f'),
      layers: [
        { kind: 'items', move: 'stay', child: 'ripple', items: [[22, 40, 0], [22, 40, -3], [70, 62, -1.5], [70, 62, -4.5], [48, 30, -2.5], [88, 25, -5]].map(([x, y, w]) => ({ x, y, s: 120, d: 0, w: 0, img: SH.ring('#c9ecff', 0.7, 0.8), d2: 6, w2: w, h: 1 })) },
        T(dotsTile(1211, 200, 140, 18, '#bfe6ff', [0.6, 1.2], [0.15, 0.4]), 200, 140, { anim: 'pan', dur: 60, tx: -200, ty: 0 }),
        grain(0.45),
      ],
    },
    {
      id: 122, group: 'anim3', name: 'אקולייזר',
      css: rad('ellipse 70% 60% at 50% 100%', 'rgba(150,80,255,.35)', 'transparent 70%') + ', ' + lin('180deg', '#0c0a22', '#1a1340 70%', '#251650'),
      layers: [
        {
          kind: 'items', move: 'bar', child: 'eq',
          items: Array.from({ length: 31 }, (_, i) => ({ x: r1(3 + i * 3.13), y: 0, s: 2.6, d: 0, w: 0, img: SH.bar('#ff7ad9', '#5cd6ff'), d2: r1(0.42 + ((i * 7) % 11) * 0.05), w2: r1(-((i * 13) % 17) * 0.09), h: r1(12 + 12 * Math.sin((i / 30) * Math.PI)) })),
        },
        grain(0.45),
      ],
    },
    {
      id: 123, group: 'anim3', name: 'דופק',
      css: rad('ellipse 70% 70% at 50% 50%', '#0b2b30', '#041417 80%'),
      layers: [
        T(svgUrl(`<path d='M0 .5H24M.5 0V24' stroke='#1f5a5a' stroke-width='1' opacity='.55'/>`, 24, 24), 24, 24, { op: 0.6 }),
        ...(() => {
          const d = `M0 60H70L76 54L82 60H96L102 66L110 18L118 92L124 60H150L160 50L172 60H300`;
          const body = (s, w, op) => `<defs>${blur('b', s)}</defs><path d='${d}' fill='none' stroke='#4dffb5' stroke-width='${w}' stroke-linejoin='round' stroke-linecap='round' opacity='${op}'${s ? " filter='url(#b)'" : ''}/>`;
          return [
            B(band(300, 110, body(3, 4, 0.7)), 80, { at: 'bottom:10', dir: -1, dur: 3.2, blend: 'screen' }),
            B(band(300, 110, body(0, 1.8, 1)), 80, { at: 'bottom:10', dir: -1, dur: 3.2 }),
          ];
        })(),
        grain(0.4),
      ],
    },
    {
      id: 124, group: 'anim3', name: 'סרטי משי',
      css: lin('150deg', '#ffe6ec', '#ffcad7 50%', '#ffb7c9'),
      layers: [
        ...[
          [1241, '#ffffff', '#ffd9e3', 0.35, 0.18, 70, 1, 120],
          [1242, '#ff9fb9', '#ff7c9f', 0.55, 0.2, 60, -1, 160],
          [1243, '#ffc2a6', '#ff9a86', 0.7, 0.16, 46, 1, 210],
        ].map(([seed, a, b, y, amp, bh, dir, dur]) => {
          const f = fbm(seed, 2, 2);
          const N = 160;
          let top = '';
          let bot = '';
          for (let i = 0; i <= N; i++) {
            const x = r1((i / N) * 800);
            const v = f(i / N);
            top += (i ? 'L' : 'M') + x + ' ' + r1((y + amp * v) * 100 - 14);
            bot = `L${x} ${r1((y + amp * v * 1.3) * 100 + 10)}` + bot;
          }
          return B(band(800, 100, `<defs>${grad('g', [[0, a], [1, b]])}<filter id='s' x='-5%' y='-20%' width='110%' height='160%'><feDropShadow dx='0' dy='2' stdDeviation='2.5' flood-color='#b0405e' flood-opacity='.22'/></filter></defs><path d='${top}${bot.replace(/^L/, 'L')}Z' fill='url(#g)' filter='url(#s)' opacity='.92'/>`), bh, { at: 'top:' + (100 - bh) / 2, dir, dur });
        }),
        grain(0.3),
      ],
    },
    {
      id: 125, group: 'anim3', name: 'גלי נייר',
      css: lin('180deg', '#fff3e4', '#ffe1c4'),
      layers: [
        ...depth('#ffc49a', '#7a3d6e', 5).map((c, i) =>
          B(waves(1251 + i, 800, 100, { y: 0.3, amp: 0.25, base: 2 + (i % 3), fill: c, filter: 's', defs: `<filter id='s' x='-2%' y='-30%' width='104%' height='160%'><feDropShadow dx='0' dy='-2' stdDeviation='2' flood-color='#5a2040' flood-opacity='.25'/></filter>` }), 92 - i * 17, { dir: i % 2 ? 1 : -1, dur: 260 - i * 36 }),
        ),
        grain(0.3),
      ],
    },
    {
      id: 126, group: 'anim3', name: 'מסלולים',
      css: rad('ellipse 60% 80% at 50% 50%', '#17305e', '#0a1530 75%'),
      layers: [
        T(starfield(1261, 240, 160, 50, '#cfe0ff', false), 240, 160, { op: 0.5 }),
        { kind: 'items', move: 'stay', child: 'pulse', items: [one(50, 50, 26, SH.glow('#8fd3ff'), { d2: 3 })], blend: 'screen' },
        ...[['scaleY(.3) rotate(0deg)', 9, '#9fdcff'], ['rotate(60deg) scaleY(.3)', 12, '#c9a6ff'], ['rotate(-60deg) scaleY(.3)', 15, '#7dffd6']].map(([tilt, dur, c]) => ({
          kind: 'round', anim: 'spin', dur, at: '50% 50%', sz: '86cqh', tilt,
          bg: pic(100, 100, `<circle cx='50' cy='50' r='48.6' fill='none' stroke='${c}' stroke-width='.7' opacity='.45'/><defs>${radial('d', [[0, '#ffffff'], [0.4, c], [1, c, 0]])}</defs><circle cx='50' cy='1.6' r='4.4' fill='url(#d)'/>`),
        })),
        grain(0.45),
      ],
    },
    {
      id: 127, group: 'anim3', name: 'גלי סינוס',
      css: rad('ellipse 80% 70% at 50% 50%', '#1a1f48', '#0b0e24 80%'),
      layers: [
        ...[['#5cd6ff', 0.5, 0.2, 1, 7], ['#ff7ad9', 0.55, 0.16, 2, 11], ['#ffd36b', 0.5, 0.1, 3, 16]].map(([c, y, amp, k, dur], i) => {
          let d = '';
          for (let s = 0; s <= 120; s++) d += (s ? 'L' : 'M') + r1((s / 120) * 300) + ' ' + r1((y + amp * Math.sin((s / 120) * k * 2 * Math.PI)) * 100);
          const body = `<defs>${blur('b', 2.6)}</defs><path d='${d}' fill='none' stroke='${c}' stroke-width='3.4' opacity='.5' filter='url(#b)'/><path d='${d}' fill='none' stroke='${c}' stroke-width='1.3'/>`;
          return B(band(300, 100, body), 90, { at: 'bottom:5', dir: i % 2 ? 1 : -1, dur, blend: 'screen' });
        }),
        grain(0.4),
      ],
    },
    {
      id: 128, group: 'anim3', name: 'מכ״ם',
      css: rad('circle at 30% 60%', '#0d3a24', '#04150c 70%'),
      layers: [
        { kind: 'items', move: 'stay', items: [one(30, 60, 150, pic(100, 100, [12, 24, 36, 48].map((r) => `<circle cx='50' cy='50' r='${r}' fill='none' stroke='#3dd68c' stroke-width='.35' opacity='.5'/>`).join('') + `<path d='M2 50H98M50 2V98' stroke='#3dd68c' stroke-width='.3' opacity='.35'/>`))] },
        {
          kind: 'round', anim: 'spin', dur: 6, at: '30% 60%', sz: '150cqh',
          bg: rad('circle at 50% 50%', 'transparent 0', 'transparent 0') + ', conic-gradient(from 0deg, rgba(61,214,140,.55), rgba(61,214,140,0) 22%, transparent 100%)',
          mask: rad('circle', '#000 70%', 'transparent 71%'),
        },
        { kind: 'items', move: 'stay', child: 'blip', items: [[20, 40, 0], [44, 74, -2], [36, 30, -4], [52, 52, -1.2]].map(([x, y, w]) => ({ x, y, s: 4, d: 0, w: 0, img: SH.glow('#7dffb8'), d2: 6, w2: w, h: 1 })) },
        grain(0.45),
      ],
    },
    {
      id: 129, group: 'anim3', name: 'ממפיס',
      css: lin('180deg', '#f7f0e4', '#f2e8d8'),
      layers: [
        T(dotsTile(1291, 90, 90, 10, '#3d405b', [0.9, 1.3], [0.12, 0.2]), 90, 90),
        {
          kind: 'items', move: 'stay', child: 'float',
          items: spread(1292, 11, {
            size: [9, 16], dur: [1, 1], d2: [6, 10], y: [16, 84],
            img: [
              pic(30, 30, `<circle cx='15' cy='15' r='11' fill='none' stroke='#e07a5f' stroke-width='3.4'/>`),
              pic(30, 30, `<path d='M15 3L27 26H3Z' fill='#81b29a'/>`),
              pic(40, 20, `<path d='M2 14Q7 4 12 14T22 14T32 14T42 14' fill='none' stroke='#3d405b' stroke-width='2.6' stroke-linecap='round'/>`),
              pic(30, 30, `<path d='M3 27A12 12 0 0 1 27 27Z' fill='#f2cc8f'/>`),
              pic(30, 30, `<rect x='6' y='6' width='18' height='18' rx='2' fill='#e07a5f' opacity='.85'/>`),
              pic(30, 30, Array.from({ length: 9 }, (_, i) => `<circle cx='${7 + (i % 3) * 8}' cy='${7 + Math.floor(i / 3) * 8}' r='2' fill='#3d405b'/>`).join('')),
            ],
          }),
        },
        grain(0.3),
      ],
    },
    {
      id: 130, group: 'anim3', name: 'מעבר צבעים',
      css: lin('135deg', '#5b6cf9', '#9b5cf6 50%', '#f472b6'),
      layers: [
        { kind: 'big', anim: 'drift2', dur: 22, blend: 'soft-light', bg: rad('circle at 30% 40%', '#ffd36b', 'transparent 45%') },
        { kind: 'big', anim: 'drift2', dur: 28, delay: -9, blend: 'screen', op: 0.55, bg: rad('circle at 70% 60%', '#5ee7ff', 'transparent 40%') },
        { kind: 'big', anim: 'drift2', dur: 34, delay: -17, blend: 'soft-light', bg: rad('circle at 50% 30%', '#ff6ba8', 'transparent 45%') },
        grain(0.5),
      ],
    },

    // ================================================ 4: יוקרה (luxury)
    {
      id: 131, group: 'anim4', name: 'נצנוצי זהב',
      css: rad('ellipse 70% 90% at 30% 20%', '#3b2b12', '#0e0a06 75%'),
      layers: [
        drift(1311, 7, [20, 36], SH.bokeh('#e9b85a', 0.25), { blend: 'screen', op: 0.5 }),
        T(dotsTile(1312, 160, 120, 40, '#f3cf7a', [0.4, 0.9], [0.3, 0.8]), 160, 120, { anim: 'twinkle', dur: 3.4 }),
        { kind: 'items', move: 'stay', child: 'tw', items: spread(1313, 8, { size: [7, 13], dur: [1, 1], d2: [2.2, 3.6], y: [15, 85], img: SH.glint('#fff0c4') }) },
        grain(0.5),
      ],
    },
    {
      id: 132, group: 'anim4', name: 'הולוגרמה',
      css: lin('120deg', '#dccbff', '#bfe4ff 25%', '#c9fbe8 50%', '#fff3c6 72%', '#ffd0ea'),
      layers: [
        T(svgUrl(`<path d='M-2 2L2 -2M0 12L12 0M10 14L14 10' stroke='#ffffff' stroke-width='.8' opacity='.7'/>`, 12, 12), 12, 12, { op: 0.35 }),
        { kind: 'wide', anim: 'sheen', dur: 7, blend: 'screen', op: 0.9, bg: lin('105deg', 'transparent 30%', 'rgba(255,255,255,0) 40%', 'rgba(255,255,255,.75) 50%', 'rgba(255,255,255,0) 60%', 'transparent 70%') },
        { kind: 'big', anim: 'drift2', dur: 16, blend: 'soft-light', op: 0.8, bg: lin('70deg', '#ff8bd1', '#7ad8ff 50%', '#a0ffcf') },
        grain(0.3),
      ],
    },
    {
      id: 133, group: 'anim4', name: 'עלי כותרת',
      css: lin('180deg', '#fdf0f4', '#f8dce7 60%', '#f2d2e2'),
      layers: [
        {
          kind: 'items', move: 'stay', child: 'swayt',
          items: [one(84, 24, 120, pic(100, 100, `<path d='M100 6C82 10 70 20 58 34 52 41 44 46 30 50M70 22C66 30 66 38 70 44M58 34C50 32 44 34 38 38' stroke='#6b4652' stroke-width='2.4' fill='none' stroke-linecap='round'/>` + [[60, 30], [70, 44], [38, 38], [30, 50], [80, 16], [48, 44], [90, 10], [66, 26]].map(([x, y], i) => `<g transform='translate(${x} ${y}) rotate(${i * 37})'>${[0, 72, 144, 216, 288].map((a) => `<ellipse cx='0' cy='-4' rx='3' ry='4.2' transform='rotate(${a})' fill='${i % 2 ? '#ffc2d6' : '#ffd7e4'}'/>`).join('')}<circle r='1.4' fill='#e8789c'/></g>`).join('')), { d2: 7 })],
        },
        { kind: 'items', move: 'fall', child: 'flutter', items: spread(1331, 12, { size: [5, 8], dur: [12, 20], d2: [2.6, 4.2], img: [SH.petal(), SH.petal('#ffe0ea', '#f7b0c8')] }) },
        grain(0.3),
      ],
    },
    {
      id: 134, group: 'anim4', name: 'כרום',
      css: lin('180deg', '#262b33', '#7f8898 34%', '#e8ecf1 49%', '#b9c1cc 52%', '#6c7584 70%', '#2a2f37'),
      layers: [
        T(svgUrl(Array.from({ length: 30 }, (_, i) => `<path d='M0 ${i * 2 + 0.5}H200' stroke='${i % 3 ? '#ffffff' : '#000000'}' stroke-width='.5' opacity='${r1(0.05 + ((i * 7) % 5) * 0.02)}'/>`).join(''), 200, 60), 200, 60),
        { kind: 'wide', anim: 'sheen', dur: 8, blend: 'overlay', op: 0.9, bg: lin('100deg', 'transparent 32%', 'rgba(255,255,255,0) 42%', 'rgba(255,255,255,.9) 50%', 'rgba(255,255,255,0) 58%', 'transparent 68%') },
        grain(0.35),
      ],
    },
    {
      id: 135, group: 'anim4', name: 'יהלומים',
      css: lin('160deg', '#0a1540', '#12245e 60%', '#1a2f74'),
      layers: [
        T(svgUrl((() => {
          const r = rng(1351);
          let o = '';
          for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) {
            const X = x * 20 + (y % 2) * 10;
            const Y = y * 18;
            o += `<path d='M${X} ${Y}L${X + 10} ${Y + 18}L${X + 20} ${Y}Z' fill='#ffffff' opacity='${r1(r() * 0.09)}'/><path d='M${X + 10} ${Y + 18}L${X + 20} ${Y}L${X + 30} ${Y + 18}Z' fill='#9ec2ff' opacity='${r1(r() * 0.08)}'/>`;
          }
          return o;
        })(), 120, 72), 120, 72),
        { kind: 'items', move: 'stay', child: 'tw', items: spread(1352, 7, { size: [8, 14], dur: [1, 1], d2: [2.4, 3.8], y: [12, 88], img: SH.glint('#e9f2ff') }) },
        { kind: 'wide', anim: 'sheen', dur: 9, blend: 'soft-light', op: 0.8, bg: lin('100deg', 'transparent 32%', 'rgba(200,225,255,0) 42%', 'rgba(220,235,255,.9) 50%', 'rgba(200,225,255,0) 58%', 'transparent 68%') },
        grain(0.4),
      ],
    },
    {
      id: 136, group: 'anim4', name: 'משי שחור וזהב',
      css: rad('ellipse 80% 80% at 70% 30%', '#1d1d22', '#08080a 75%'),
      layers: [
        ...[[1361, 0.5, 70, -1, 160, 1], [1362, 0.45, 60, 1, 230, 0.55]].map(([seed, y, bh, dir, dur, op]) => {
          const f = fbm(seed, 2, 2);
          let out = `<defs>${grad('g', [[0, GOLD[2], 0], [0.3, GOLD[1]], [0.5, GOLD[0]], [0.7, GOLD[1]], [1, GOLD[2], 0]], 0, 1)}</defs>`;
          for (let k = 0; k < 14; k++) {
            let d = '';
            for (let i = 0; i <= 160; i++) d += (i ? 'L' : 'M') + r1((i / 160) * 800) + ' ' + r1((y + 0.28 * f(i / 160) + (k - 7) * 0.022 * (1 + 0.6 * f(i / 160 + 0.3))) * 100);
            out += `<path d='${d}' fill='none' stroke='${k % 4 ? GOLD[1] : GOLD[0]}' stroke-width='${k % 4 ? 0.5 : 0.9}' opacity='${r1(0.25 + 0.6 * Math.sin((k / 13) * Math.PI))}'/>`;
          }
          return B(band(800, 100, out), bh, { at: 'top:' + (100 - bh) / 2, dir, dur, op });
        }),
        grain(0.45),
      ],
    },
    {
      id: 137, group: 'anim4', name: 'שיש',
      css: lin('160deg', '#f5f2ee', '#e9e4de'),
      layers: [
        {
          kind: 'big', anim: 'none', op: 0.95,
          bg: stretch(600, 220, `<filter id='m' x='0' y='0' width='100%' height='100%'><feTurbulence type='turbulence' baseFrequency='.004 .012' numOctaves='5' seed='7'/><feColorMatrix type='matrix' values='0 0 0 0 .32  0 0 0 0 .3  0 0 0 0 .28  -2.6 0 0 0 1.05'/></filter><rect width='600' height='220' filter='url(#m)'/>`),
        },
        {
          kind: 'big', anim: 'none', op: 0.8,
          bg: stretch(600, 220, `<filter id='g' x='0' y='0' width='100%' height='100%'><feTurbulence type='turbulence' baseFrequency='.003 .01' numOctaves='4' seed='21'/><feColorMatrix type='matrix' values='0 0 0 0 .78  0 0 0 0 .6  0 0 0 0 .3  -6 0 0 0 1.1'/></filter><rect width='600' height='220' filter='url(#g)'/>`),
        },
        { kind: 'wide', anim: 'sheen', dur: 10, blend: 'soft-light', op: 0.9, bg: lin('100deg', 'transparent 32%', 'rgba(255,255,255,0) 42%', 'rgba(255,255,255,1) 50%', 'rgba(255,255,255,0) 58%', 'transparent 68%') },
      ],
    },
    {
      id: 138, group: 'anim4', name: 'ארט דקו',
      css: lin('180deg', '#0f3a31', '#0b2c25'),
      layers: [
        T(svgUrl(`<g fill='none' stroke='#d8b25c' stroke-width='.8'>${[18, 13, 8].map((r) => `<path d='M${20 - r} 20A${r} ${r} 0 0 1 ${20 + r} 20'/><path d='M${-r} 40A${r} ${r} 0 0 1 ${r} 40M${40 - r} 40A${r} ${r} 0 0 1 ${40 + r} 40'/>`).join('')}<path d='M20 2V20M11 4.3L20 20M29 4.3L20 20' opacity='.55'/></g>`, 40, 20), 40, 20, { op: 0.85 }),
        { kind: 'wide', anim: 'sheen', dur: 9, blend: 'overlay', op: 0.9, bg: lin('100deg', 'transparent 32%', 'rgba(255,230,160,0) 42%', 'rgba(255,236,180,.95) 50%', 'rgba(255,230,160,0) 58%', 'transparent 68%') },
        grain(0.4),
      ],
    },
    {
      id: 139, group: 'anim4', name: 'פנינים',
      css: lin('180deg', '#f7ece7', '#ecdcd4 60%', '#e6d3ca'),
      layers: [
        {
          kind: 'items', move: 'stay', child: 'swayt',
          items: [[16, 0, 70, 0], [50, 0, 90, -2.4], [86, 0, 64, -4.6]].map(([x, y, s, w]) => one(x, s / 2 - 6, s, pic(100, 100, (() => {
            let o = '';
            const n = 15;
            for (let i = 0; i <= n; i++) {
              const t = i / n;
              const px = 6 + 88 * t;
              const py = 6 + 150 * t * (1 - t) * 1.1;
              o += `<circle cx='${r1(px)}' cy='${r1(py)}' r='3.4' fill='url(#p)'/>`;
            }
            return `<defs><radialGradient id='p' cx='.36' cy='.32' r='.75'>${stopsOf([[0, '#ffffff'], [0.55, '#f2ebe5'], [1, '#c7b8ae']])}</radialGradient></defs>` + o;
          })()), { d2: 6, w2: w })),
        },
        { kind: 'wide', anim: 'sheen', dur: 10, blend: 'soft-light', op: 0.8, bg: lin('100deg', 'transparent 32%', 'rgba(255,255,255,0) 42%', 'rgba(255,255,255,1) 50%', 'rgba(255,255,255,0) 58%', 'transparent 68%') },
        grain(0.3),
      ],
    },
    {
      id: 140, group: 'anim4', name: 'שמפניה',
      css: lin('180deg', '#f8e7ae', '#ebc872 55%', '#d6a845'),
      layers: [
        {
          kind: 'items', move: 'rise',
          items: (() => {
            const r = rng(1401);
            const out = [];
            for (let c = 0; c < 12; c++) {
              const x = 4 + c * 8.2 + r() * 3;
              const dur = 5 + r() * 3;
              for (let k = 0; k < 5; k++) out.push({ x: r1(x), y: 0, s: r1(3 + r() * 3), d: r1(dur), w: r1(-(k / 5) * dur - r() * 0.3), img: pic(20, 20, `<circle cx='10' cy='10' r='8' fill='rgba(255,252,235,.35)' stroke='#fffbe6' stroke-width='1.6'/><circle cx='7' cy='7' r='2' fill='#ffffff'/>`), d2: 0, w2: 0, h: 1 });
            }
            return out;
          })(),
        },
        { kind: 'wide', anim: 'sheen', dur: 9, blend: 'soft-light', op: 0.8, bg: lin('100deg', 'transparent 32%', 'rgba(255,255,255,0) 42%', 'rgba(255,255,255,1) 50%', 'rgba(255,255,255,0) 58%', 'transparent 68%') },
        grain(0.3),
      ],
    },

    // ================================================ 5: טבע (nature)
    {
      id: 141, group: 'anim5', name: 'גלי ים',
      css: rad('ellipse 30% 30% at 70% 48%', 'rgba(255,250,220,.9)', 'transparent 70%') + ', ' + lin('180deg', '#6fb8e6', '#bfe1f3 47%', '#3a8cc2 48%', '#155d93 75%', '#0c4677'),
      layers: [
        B(glitter(1411, 600, 60, 60, '#fff8dc', 0.0), 14, { at: 'bottom:38', anim: 'twinkle', dur: 2.6, op: 0.8 }),
        ...depth('#3f8fc4', '#0c4677', 4).map((c, i) => B(waves(1412 + i, 800, 60, { y: 0.35, amp: 0.25, base: 5 + i * 2, fill: c, crest: mix(c, '#ffffff', 0.45), co: 0.6 }), 44 - i * 9, { dir: i % 2 ? 1 : -1, dur: 140 - i * 26 })),
        grain(0.35),
      ],
    },
    {
      id: 142, group: 'anim5', name: 'עלי שלכת',
      css: lin('180deg', '#f7dcae', '#f1bd88 55%', '#e5a070'),
      layers: [
        ...[['#e0a072', 0.25, 0.5], ['#bd6744', 0.3, 0.6], ['#7c3a2a', 0.35, 0.7]].map(([c, a, b], i) => B(land(1421 + i, { y: 0.6, amp: 0.25, base: 3 + i, fill: c, trees: { gap: 18 - i * 3, h: [a, b], kind: 'round' } }), 58 - i * 13, { dir: -1, dur: 480 - i * 130 })),
        { kind: 'items', move: 'fall', child: 'flutter', items: spread(1424, 9, { size: [6, 9], dur: [12, 20], d2: [2.6, 4.2], img: [SH.maple('#f0912f', '#c4481f'), SH.oak('#e8b23c', '#a8681c'), SH.maple('#d4482a', '#8f2416')] }) },
        grain(0.35),
      ],
    },
    {
      id: 143, group: 'anim5', name: 'דיונות',
      css: rad('ellipse 25% 35% at 28% 40%', 'rgba(255,248,220,.95)', 'transparent 70%') + ', ' + lin('180deg', '#f6c78e', '#f3ae76 50%', '#e89c68'),
      layers: [
        ...[['#e8a06c', '#d98a58'], ['#d98450', '#bd6a3c'], ['#c06a3a', '#9a4f2a'], ['#9a4f2a', '#783a1e']].map(([a, b], i) =>
          B(land(1431 + i, { y: 0.42, amp: 0.36, base: 2 + i, fill: 'url(#d)', defs: grad('d', [[0, a], [1, b]]), more: (ground, W) => {
            let d = '';
            for (let x = 0; x <= W; x += 4) d += (x ? 'L' : 'M') + x + ' ' + r1(ground(x));
            return `<path d='${d}' fill='none' stroke='#ffe3b8' stroke-width='1' opacity='.45'/>`;
          } }), 64 - i * 12, { dir: -1, dur: 520 - i * 110 }),
        ),
        grain(0.4),
      ],
    },
    {
      id: 144, group: 'anim5', name: 'יער',
      css: lin('180deg', '#d3e3da', '#aecabd 60%', '#8bb0a2'),
      layers: [
        ...depth('#9dbdaf', '#1f3d33', 4).map((c, i) => B(land(1441 + i, { y: 0.55, amp: 0.22, base: 3 + i, fill: c, trees: { gap: 9 - i, h: [0.22, 0.5] } }), 66 - i * 12, { dir: -1, dur: 520 - i * 110 })),
        B(mist(1445, 800, 100, 6, '#eef6f1', 0.55), 40, { at: 'bottom:14', dir: 1, dur: 180 }),
        { kind: 'items', move: 'cross', child: 'flap', items: spread(1446, 3, { size: [2.4, 3.2], dur: [50, 70], y: [16, 32], d2: [0.5, 0.7], img: SH.bird('#2f4a40'), h: 0.42 }) },
        grain(0.35),
      ],
    },
    {
      id: 145, group: 'anim5', name: 'דגים',
      css: lin('180deg', '#27b0cf', '#0f789f 55%', '#0a4f75'),
      layers: [
        { kind: 'big', anim: 'sway', dur: 16, blend: 'screen', op: 0.45, bg: beams(500, 200, [[90, 20, 50, 34], [200, 30, 50, 46], [330, 18, 50, 30]], '#e6fdff', 0.6, 5) },
        { kind: 'items', move: 'cross', child: 'bob', items: Array.from({ length: 7 }, (_, i) => ({ x: 0, y: 30 + (i % 3) * 8 + (i % 2) * 3, s: 8 - (i % 3) * 1, d: 40, w: -i * 1.1, img: SH.fish('#d6f6ff'), d2: 2.6, w2: -i * 0.4, h: 0.45 })) },
        { kind: 'items', move: 'crossr', child: 'bob', items: Array.from({ length: 5 }, (_, i) => ({ x: 0, y: 60 + (i % 2) * 7, s: 6, d: 52, w: -20 - i * 1.4, img: pic(32, 14, `<g transform='scale(-1 1) translate(-32 0)'><path d='M2 7C8 1.4 16 1.2 22 5.4L29 1.6C28 5 28 9 29 12.4L22 8.6C16 12.8 8 12.6 2 7Z' fill='#ffcf7a'/></g>`), d2: 3, w2: -i * 0.5, h: 0.45 })) },
        { kind: 'items', move: 'stay', child: 'sway2', items: spread(1451, 9, { size: [14, 22], dur: [1, 1], d2: [4, 7], y: [72, 82], img: [SH.kelp('#0b5a52'), SH.kelp('#0e6b5e')], h: 3.4 }) },
        { kind: 'items', move: 'rise', child: 'sway', items: spread(1452, 8, { size: [1.2, 2.4], dur: [9, 15], d2: [2, 3.5], img: SH.bubble(0.7) }) },
        grain(0.4),
      ],
    },
    {
      id: 146, group: 'anim5', name: 'פרפרים',
      css: lin('180deg', '#bde2f6', '#e2f2e4 70%', '#eef6dc'),
      layers: [
        B(land(1461, { y: 0.6, amp: 0.25, base: 3, fill: '#bcd9b2' }), 34, { dir: -1, dur: 480 }),
        B(land(1462, { y: 0.55, amp: 0.2, base: 4, fill: '#8fc28a', more: (ground, W, H) => {
          const r = rng(1463);
          let o = '';
          for (let i = 0; i < 70; i++) {
            const x = r() * W;
            const g = ground(x);
            const y = g + r() * (H - g) * 0.8;
            const c = ['#ffffff', '#ffd36b', '#ff9fb8', '#c7a6ff'][i % 4];
            o += `<circle cx='${r1(x)}' cy='${r1(y)}' r='${r1(1 + r() * 1.4)}' fill='${c}'/>`;
          }
          return o;
        } }), 26, { dir: -1, dur: 260 }),
        { kind: 'items', move: 'stay', child: 'wander', items: spread(1464, 6, { size: [8, 11], dur: [1, 1], d2: [9, 14], y: [20, 70], img: [SH.butterfly('#ffb86b', '#ff7a59'), SH.butterfly('#8ec5ff', '#5b8cff'), SH.butterfly('#f7a6ff', '#c06bff')] }) },
        grain(0.3),
      ],
    },
    {
      id: 147, group: 'anim5', name: 'שדה',
      css: lin('180deg', '#86bde8', '#c9e4f2 55%', '#f4e6bc'),
      layers: [
        B(clouds(1471, 900, 100, 6, { top: '#ffffff', bot: '#dce9f3', y: [0.5, 0.85], w: [0.1, 0.2] }), 50, { at: 'top:4', dir: -1, dur: 280 }),
        B(land(1472, { y: 0.6, amp: 0.2, base: 3, fill: '#9fb98a', trees: { gap: 40, h: [0.3, 0.5], kind: 'round' } }), 34, { dir: -1, dur: 460 }),
        ...[[1473, '#e2b85a', '#c9963a', 30, 3.6], [1474, '#d9a548', '#b07a26', 20, 4.4]].map(([seed, a, b, bh, dur]) => {
          const r = rng(seed);
          let o = `<defs>${grad('w', [[0, a], [1, b]])}</defs><g fill='url(#w)'>`;
          for (let i = 0; i < 130; i++) {
            const x = (i / 130) * 400 + r() * 3;
            const h = 50 + r() * 45;
            o += `<path d='M${r1(x - 0.8)} 100Q${r1(x)} ${r1(100 - h * 0.5)} ${r1(x + 1)} ${r1(100 - h)}Q${r1(x + 2.6)} ${r1(100 - h + 6)} ${r1(x + 1.2)} ${r1(100 - h + 12)}Q${r1(x + 0.8)} ${r1(100 - h * 0.5)} ${r1(x + 0.8)} 100Z'/>`;
          }
          return B(band(400, 100, o + '</g>'), bh, { anim: 'swayb', dur });
        }),
        grain(0.3),
      ],
    },
    {
      id: 148, group: 'anim5', name: 'בריכת דגי קוי',
      css: rad('ellipse 80% 90% at 40% 30%', '#1f6b66', '#0f3f40 80%'),
      layers: [
        T(svgUrl(`<defs>${blur('b', 2)}</defs><g filter='url(#b)' fill='none' stroke='#9fe3d6' stroke-width='1.4' opacity='.5'><path d='M0 30Q30 10 60 34T120 28'/><path d='M10 80Q40 60 70 86T130 74'/></g>`, 120, 100), 120, 100, { anim: 'pan', dur: 30, tx: -120, ty: 0, blend: 'screen', op: 0.5 }),
        { kind: 'items', move: 'stay', child: 'ripple', items: [[30, 40, 0], [72, 64, -3]].map(([x, y, w]) => ({ x, y, s: 60, d: 0, w: 0, img: SH.ring('#bfeee4', 0.8, 0.7), d2: 6, w2: w, h: 1 })) },
        { kind: 'round', anim: 'spin', dur: 30, at: '45% 50%', sz: '96cqh', tilt: 'scaleY(.62)', bg: KOI },
        { kind: 'items', move: 'stay', child: 'bob', items: [[12, 30, 13, 0], [86, 26, 11, -2], [74, 80, 15, -4], [20, 78, 10, -1]].map(([x, y, s, w]) => ({ x, y, s, d: 0, w: 0, img: SH.lily(), d2: 6, w2: w, h: 1 })) },
        grain(0.4),
      ],
    },
    {
      id: 149, group: 'anim5', name: 'מפל',
      css: lin('180deg', '#9ccbb7', '#5f9b82 60%', '#3b6f5a'),
      layers: [
        B(land(1491, { y: 0.6, amp: 0.3, base: 3, fill: '#4e8a72', trees: { gap: 9, h: [0.2, 0.45] } }), 52, { dir: -1, dur: 520 }),
        {
          kind: 'tile', anim: 'pan', dur: 1.2, tx: 0, ty: 60, size: [60, 60],
          bg: svgUrl(`<defs>${grad('w', [[0, '#ffffff', 0], [0.5, '#ffffff', 0.9], [1, '#ffffff', 0]])}</defs>` + Array.from({ length: 15 }, (_, i) => `<rect x='${i * 4 + 0.6}' y='${(i * 23) % 60}' width='1.8' height='${20 + ((i * 7) % 16)}' fill='url(#w)'/><rect x='${i * 4 + 0.6}' y='${((i * 23) % 60) - 60}' width='1.8' height='${20 + ((i * 7) % 16)}' fill='url(#w)'/>`).join(''), 60, 60),
          mask: lin('90deg', 'transparent 44%', '#000 45.5%', '#000 54.5%', 'transparent 56%'),
          op: 0.9,
        },
        { kind: 'full', bg: lin('90deg', 'transparent 44%', 'rgba(220,245,255,.35) 46%', 'rgba(220,245,255,.35) 54%', 'transparent 56%') },
        {
          kind: 'full',
          bg: stretch(100, 100, `<path d='M0 0H43Q44 40 42 70 41 86 43 100H0Z' fill='#2f5a49'/><path d='M100 0H57Q56 40 58 70 59 86 57 100H100Z' fill='#2f5a49'/><path d='M0 0H34Q37 46 31 100H0Z M100 0H66Q63 46 69 100H100Z' fill='#234538'/><path d='M0 0H22Q26 50 18 100H0Z M100 0H78Q74 50 82 100H100Z' fill='#183329'/>`),
        },
        { kind: 'items', move: 'stay', child: 'pulse', items: [[46, 94], [50, 96], [54, 94]].map(([x, y], i) => ({ x, y, s: 30, d: 0, w: 0, img: SH.glow('#ffffff'), d2: 2.4, w2: -i * 0.8, h: 0.5 })), op: 0.8 },
        grain(0.35),
      ],
    },
    {
      id: 150, group: 'anim5', name: 'אורנים מושלגים',
      css: lin('180deg', '#9cb3d4', '#c7d6ea 60%', '#e4edf8'),
      layers: [
        T(snowTile(1501, 200, 200, 36, [0.7, 1.2], [0.5, 0.8]), 200, 200, { anim: 'pan', dur: 24, tx: 0, ty: 200 }),
        ...depth('#b3c4dc', '#3f5a80', 3).map((c, i) => B(land(1502 + i, { y: 0.6, amp: 0.2, base: 3 + i, fill: c, trees: { gap: 10 - i * 2, h: [0.22, 0.5] } }), 60 - i * 12, { dir: -1, dur: 500 - i * 130 })),
        B(land(1505, { y: 0.5, amp: 0.15, base: 4, fill: '#f6f9fe' }), 14, { dir: -1, dur: 200 }),
        T(snowTile(1506, 220, 220, 20, [1.5, 2.4], [0.8, 1]), 220, 220, { anim: 'pan', dur: 14, tx: 0, ty: 220 }),
        grain(0.3),
      ],
    },

    // ================================================ 6: זהב (gold, 1,000 flowers)
    {
      id: 151, group: 'gold', name: 'זהב נוזלי',
      css: lin('180deg', '#3a2405', '#5e3b0c'),
      layers: [
        ...[['#f6d57a', '#c48a2a'], ['#ffe9a8', '#d9a23e'], ['#e0aa3e', '#8f5c14']].map(([a, b], i) =>
          B(waves(1511 + i, 800, 100, { y: 0.4, amp: 0.3, base: 2 + i, fill: 'url(#g)', defs: grad('g', [[0, a], [1, b]]), crest: '#fff6d6', cw: 1.2, co: 0.7 }), 92 - i * 22, { dir: i % 2 ? 1 : -1, dur: 120 - i * 20 }),
        ),
        { kind: 'wide', anim: 'sheen', dur: 8, blend: 'soft-light', op: 0.9, bg: lin('100deg', 'transparent 32%', 'rgba(255,255,255,0) 42%', 'rgba(255,255,255,1) 50%', 'rgba(255,255,255,0) 58%', 'transparent 68%') },
        grain(0.4),
      ],
    },
    {
      id: 152, group: 'gold', name: 'קבוצת כוכבים',
      css: rad('ellipse 70% 90% at 40% 30%', '#14193a', '#06081a 80%'),
      layers: [
        T(starfield(1521, 240, 160, 70, '#e8dcc0', false), 240, 160, { op: 0.6 }),
        {
          kind: 'big', anim: 'drift', dur: 50, bg: stretch(600, 200, (() => {
            const sets = [
              [[60, 60], [100, 40], [140, 56], [170, 90], [120, 120], [90, 100]],
              [[260, 140], [300, 110], [340, 120], [380, 80], [420, 70]],
              [[470, 40], [500, 80], [540, 60], [560, 110], [520, 140]],
            ];
            let o = '';
            for (const s of sets) {
              o += `<path d='M${s.map((p) => p.join(' ')).join('L')}' fill='none' stroke='#e0b960' stroke-width='.9' opacity='.6'/>`;
              o += s.map(([x, y]) => `<circle cx='${x}' cy='${y}' r='2.2' fill='#fff0c4'/><circle cx='${x}' cy='${y}' r='5' fill='#f6d57a' opacity='.25'/>`).join('');
            }
            return o;
          })()),
        },
        { kind: 'items', move: 'stay', child: 'tw', items: spread(1522, 6, { size: [6, 10], dur: [1, 1], d2: [2.6, 4], y: [12, 88], img: SH.glint('#fff0c4') }) },
        grain(0.45),
      ],
    },
    {
      id: 153, group: 'gold', name: 'נצנצים',
      css: rad('ellipse 80% 90% at 60% 30%', '#4f360d', '#1a1104 80%'),
      layers: [
        T(dotsTile(1531, 140, 100, 120, '#f6d57a', [0.3, 0.7], [0.2, 0.7]), 140, 100, { op: 0.8 }),
        T(dotsTile(1532, 160, 120, 50, '#fff3c4', [0.4, 0.9], [0.5, 1]), 160, 120, { anim: 'twinkle', dur: 2.2 }),
        T(dotsTile(1533, 180, 130, 40, '#ffe08a', [0.5, 1], [0.5, 1]), 180, 130, { anim: 'twinkle', dur: 3.1, delay: -1.5 }),
        { kind: 'wide', anim: 'sheen', dur: 7, blend: 'screen', op: 0.5, bg: lin('100deg', 'transparent 32%', 'rgba(255,230,160,0) 42%', 'rgba(255,236,180,.6) 50%', 'rgba(255,230,160,0) 58%', 'transparent 68%') },
        grain(0.45),
      ],
    },
    {
      id: 154, group: 'gold', name: 'שמש זהב',
      css: rad('circle at 50% 60%', '#ffe8a0', '#e0aa3e 22%', '#8a5a14 60%', '#3d2606'),
      layers: [
        {
          kind: 'round', anim: 'spin', dur: 120, at: '50% 60%', op: 0.9,
          bg: pic(200, 200, Array.from({ length: 48 }, (_, i) => `<path d='M100 100L${r1(100 + 100 * Math.cos((i / 48) * 2 * Math.PI - 0.03))} ${r1(100 + 100 * Math.sin((i / 48) * 2 * Math.PI - 0.03))}L${r1(100 + 100 * Math.cos((i / 48) * 2 * Math.PI + 0.03))} ${r1(100 + 100 * Math.sin((i / 48) * 2 * Math.PI + 0.03))}Z' fill='${i % 2 ? '#fff6d8' : '#3d2606'}' opacity='${i % 2 ? 0.3 : 0.14}'/>`).join('')),
        },
        { kind: 'items', move: 'stay', child: 'pulse', items: [one(50, 60, 34, SH.sun('#fffbe8', '#ffe08a', '#fff0b8'), { d2: 4 })] },
        grain(0.45),
      ],
    },
    {
      id: 155, group: 'gold', name: 'חלת דבש זהובה',
      css: rad('ellipse 80% 90% at 50% 40%', '#3e2808', '#1d1203 80%'),
      layers: [
        T(svgUrl(`<path d='M15 0L30 8.66V25.98L15 34.64L0 25.98V8.66Z M15 34.64V52' fill='none' stroke='#d6a640' stroke-width='.9' opacity='.75'/>`, 30, 51.96), 30, 51.96),
        { kind: 'items', move: 'stay', child: 'glow', items: spread(1551, 7, { size: [10, 14], dur: [1, 1], d2: [3, 5], y: [15, 85], img: pic(30, 34.64, `<path d='M15 0L30 8.66V25.98L15 34.64L0 25.98V8.66Z' fill='#ffd36b' opacity='.45'/>`) }), blend: 'screen' },
        { kind: 'wide', anim: 'sheen', dur: 9, blend: 'overlay', op: 0.9, bg: lin('100deg', 'transparent 32%', 'rgba(255,230,160,0) 42%', 'rgba(255,236,180,.95) 50%', 'rgba(255,230,160,0) 58%', 'transparent 68%') },
        grain(0.45),
      ],
    },
    {
      id: 156, group: 'gold', name: 'נוצות זהב',
      css: rad('ellipse 80% 90% at 30% 20%', '#3a2a10', '#140e05 80%'),
      layers: [
        drift(1561, 6, [18, 30], SH.bokeh('#e0aa3e', 0.25), { blend: 'screen', op: 0.45 }),
        { kind: 'items', move: 'fall', child: 'flutter', items: spread(1562, 7, { size: [6, 10], dur: [16, 26], d2: [3.4, 5], img: SH.feather(), h: 2.6 }) },
        grain(0.45),
      ],
    },
    {
      id: 157, group: 'gold', name: 'גלים יפניים',
      css: lin('180deg', '#0c1b3a', '#0a1630'),
      layers: [
        T(svgUrl(`<g fill='#0c1b3a' stroke='#d8b25c' stroke-width='.8'>${[[20, 20], [0, 30], [40, 30], [20, 40]].map(([x, y]) => [19, 14, 9, 4].map((r) => `<circle cx='${x}' cy='${y}' r='${r}'/>`).join('')).join('')}</g>`, 40, 20, " overflow='visible'"), 40, 20, { op: 0.9 }),
        { kind: 'wide', anim: 'sheen', dur: 9, blend: 'overlay', op: 0.9, bg: lin('100deg', 'transparent 32%', 'rgba(255,230,160,0) 42%', 'rgba(255,236,180,.95) 50%', 'rgba(255,230,160,0) 58%', 'transparent 68%') },
        grain(0.4),
      ],
    },
    {
      id: 158, group: 'gold', name: 'זיקוקים',
      css: lin('180deg', '#060918', '#121838 70%', '#262046'),
      layers: [
        stars(1581, 30, { dur: 5, op: 0.6, glints: false }),
        { kind: 'items', move: 'stay', child: 'burst', items: [[22, 36, 56, '#ffd36b', '#ff9a4a', 0], [68, 30, 66, '#fff0c4', '#f6d57a', -1.6], [48, 46, 46, '#ff9fc4', '#ffd36b', -3.1], [88, 42, 50, '#9fe8ff', '#fff0c4', -2.3]].map(([x, y, s, a, b, w]) => ({ x, y, s, d: 0, w: 0, img: SH.burst(a, b), d2: 4.4, w2: w, h: 1 })), blend: 'screen' },
        ...(() => {
          const c = skyline(1582, 700, 100, { w: [12, 30], h: [0.3, 0.8], fill: '#070815', lit: '#ffd98a', share: 0.14 });
          return [B(c.body, 26, { dir: -1, dur: 300 }), B(c.wins, 26, { dir: -1, dur: 300, op: 0.8 })];
        })(),
        grain(0.45),
      ],
    },
    {
      id: 159, group: 'gold', name: 'זריחה מלכותית',
      css: rad('ellipse 60% 80% at 50% 100%', '#3a2a10', '#0f0c07 75%'),
      layers: [
        {
          kind: 'items', move: 'stay', child: 'glow',
          items: [one(50, 100, 120, pic(200, 200, `<g fill='none' stroke='#d8b25c'>${[90, 76, 62].map((r, i) => `<circle cx='100' cy='100' r='${r}' stroke-width='${1 - i * 0.2}' opacity='${0.8 - i * 0.15}'/>`).join('')}${Array.from({ length: 25 }, (_, i) => {
            const a = Math.PI + (i / 24) * Math.PI;
            return `<path d='M${r1(100 + 50 * Math.cos(a))} ${r1(100 + 50 * Math.sin(a))}L${r1(100 + (i % 2 ? 84 : 98) * Math.cos(a))} ${r1(100 + (i % 2 ? 84 : 98) * Math.sin(a))}' stroke-width='.8' opacity='.8'/>`;
          }).join('')}</g><defs>${grad('s', [[0, '#fff0c4'], [1, '#c8922e']])}</defs><circle cx='100' cy='100' r='40' fill='url(#s)'/>`), { d2: 5 })],
        },
        { kind: 'wide', anim: 'sheen', dur: 9, blend: 'overlay', op: 0.8, bg: lin('100deg', 'transparent 32%', 'rgba(255,230,160,0) 42%', 'rgba(255,236,180,.95) 50%', 'rgba(255,230,160,0) 58%', 'transparent 68%') },
        grain(0.45),
      ],
    },
    {
      id: 160, group: 'gold', name: 'ליקוי חמה',
      css: rad('ellipse 70% 90% at 50% 45%', '#1a1610', '#050403 75%'),
      layers: [
        T(starfield(1601, 240, 160, 60, '#f1e4c4', false), 240, 160, { op: 0.6 }),
        { kind: 'items', move: 'stay', child: 'pulse', items: [one(50, 45, 70, pic(100, 100, `<defs>${radial('c', [[0.3, '#fff3c4', 0], [0.34, '#fff3c4', 1], [0.42, '#f6d57a', 0.55], [0.7, '#e0aa3e', 0.12], [1, '#e0aa3e', 0]])}</defs><circle cx='50' cy='50' r='50' fill='url(#c)'/><circle cx='50' cy='50' r='15.6' fill='#070604'/>`), { d2: 5 })], blend: 'screen' },
        grain(0.45),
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
    if (L.dur) st.animationDuration = L.anim2 ? L.dur + 's, 4.2s' : L.dur + 's';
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
      if (L.move === 'stay' || L.move === 'cross' || L.move === 'crossr') bs.marginTop = -hh / 2 + 'cqh';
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
    const kind = ['streak', 'round', 'wide', 'full'].includes(L.kind) ? L.kind : 'big';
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
      if (!L) continue;
      const k = L.kind || 'big';
      wrap.appendChild(k === 'tile' ? tileLayer(L) : k === 'band' ? bandLayer(L) : k === 'items' ? itemsLayer(L) : plainLayer(L));
    }
    return wrap;
  }

  const api = { list: LIST, GROUPS, byId, layersFor };
  root.StipsProfileAnim = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
