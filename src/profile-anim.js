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

  const GOLD = ['#fff3c4', '#f6d57a', '#e0aa3e', '#b07a1c'];

  const GROUPS = [
    { id: 'anim1', name: 'אורות' },
    { id: 'anim2', name: 'שמיים' },
    { id: 'anim3', name: 'אנרגיה' },
    { id: 'anim4', name: 'יוקרה' },
    { id: 'anim5', name: 'טבע' },
    { id: 'gold', name: 'זהב' },
  ];

  // -------------------------------------------------------------- scenes ---
  //
  // The scenes live in profile-scenes.js, in collections that register here.
  // A collection is drawn the first time one of its backgrounds is needed: a
  // profile shows one; only the designer and the path need them all. When two
  // collections name the same id, the one registered last draws it.
  const REG = [];
  const OWNER = new Map();
  const SCENES = new Map();
  let all = null;
  function register(ids, make, group) {
    const r = { make, group: group || null, done: false };
    REG.push(r);
    for (const id of ids) OWNER.set(Number(id), r);
    all = null;
  }
  /**
   * Is a scene's top light (so buttons over it go dark)? From its own colors:
   * the first two of its background (the top), by how bright they look.
   */
  function topIsLight(css) {
    const hex = String(css || '').match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) || [];
    const lum = hex.slice(0, 2).map((h) => {
      const x = h.length === 4 ? h.slice(1).split('').map((c) => parseInt(c + c, 16)) : [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      return (0.299 * x[0] + 0.587 * x[1] + 0.114 * x[2]) / 255;
    });
    return lum.length ? lum.reduce((a, b) => a + b, 0) / lum.length > 0.62 : false;
  }
  function build(r) {
    if (r.done) return;
    r.done = true;
    let out = [];
    try {
      out = r.make(kit) || [];
    } catch (e) {
      out = [];
    }
    for (const s of out) {
      if (!s || OWNER.get(s.id) !== r) continue;
      if (!s.group) s.group = r.group;
      if (typeof s.light !== 'boolean') s.light = topIsLight(s.css);
      SCENES.set(s.id, s);
    }
  }
  const byId = (id) => {
    const r = OWNER.get(Number(id));
    if (!r) return null;
    build(r);
    return SCENES.get(Number(id)) || null;
  };
  /** Every scene, by collection and then by id (draws them all). */
  function list() {
    if (all) return all;
    REG.forEach(build);
    const at = (s) => {
      const i = GROUPS.findIndex((g) => g.id === s.group);
      return i < 0 ? GROUPS.length : i;
    };
    all = [...SCENES.values()].sort((a, b) => at(a) - at(b) || a.id - b.id);
    return all;
  }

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
    // the group itself can move too (a flock that glides while its wings beat)
    g.className = 'stx-anim-l stx-anim-items' + (L.anim ? ' stx-a-' + L.anim : '');
    if (L.anim && L.dur) g.style.animationDuration = L.dur + 's';
    if (L.anim && L.delay) g.style.animationDelay = L.delay + 's';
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
    const bg = id && typeof id === 'object' ? id : byId(id);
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

  // the drawing kit, for building scenes (tools/ and tests)
  const kit = { r1, svgUrl, pic, stretch, lin, rad, stopsOf, grad, radial, blur, rng, mix, noise1, fbm, ridged, band, pine, roundTree, treesAlong, land, skyline, clouds, streaks, mist, aurora, waves, glitter, beams, sparkPath, starfield, dotsTile, rainTile, snowTile, SH, spread, one, B, T, stars, drift, depth, GOLD };
  const api = {
    GROUPS,
    byId,
    layersFor,
    kit,
    register,
    get list() {
      return list();
    },
  };
  root.StipsProfileAnim = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
