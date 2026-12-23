/*
 * Stips++ — the still backgrounds' pictures: minimal, gradients, glow, abstract.
 * Drawn with the paint box of profile-anim.js: 100 high, g.W wide. The profile
 * picture covers the bottom middle, so what matters sits at the sides or above.
 */
(function (root) {
  'use strict';
  const A = root.StipsProfileAnim;
  const B = root.StipsProfileBackgrounds;
  if (!A || !B) return;
  const { TAU, rnd, mod, clamp, lerp, smooth, n1, n2, fbm2, rgba, rgb, mix, along } = A.kit;
  const { sin, cos, PI, max, min, abs, floor, exp, sqrt, hypot } = Math;

  // ------------------------------------------------------------- helpers ---

  /** Colors that melt into each other: spots [u, v, size, color] over a base. */
  function mesh(g, key, base, spots, o = {}) {
    const C = rgb(base);
    const P = spots.map(([u, v, r, c]) => [u, v, r, rgb(c)]);
    g.field(key, 120, 44, (u, v, out) => {
      let w = o.base || 0.5;
      let r = C[0] * w;
      let q = C[1] * w;
      let b = C[2] * w;
      // a slight bend, so it never looks like plain circles
      const x = u + 0.07 * sin(v * 3.4 + u * 2.2);
      const y = v + 0.1 * sin(u * 5.2 + 1);
      for (const [pu, pv, pr, c] of P) {
        const d = ((x - pu) ** 2 * 1.6 + (y - pv) ** 2 * 0.6) / (pr * pr);
        const k = exp(-d * 2.4) * 1.7;
        w += k;
        r += c[0] * k;
        q += c[1] * k;
        b += c[2] * k;
      }
      out[0] = r / w;
      out[1] = q / w;
      out[2] = b / w;
    });
  }
  /** A round-cornered soft shadow under a shape: the same shape, blurred, a little lower. */
  function shadow(g, key, fn, a = 0.3, dy = 1.6, div = 6) {
    g.layer('sh' + key, () => g.a(a, () => g.at(0, dy, 0, 1, fn)), div);
  }
  const wave = (y, a, f, p) => (x) => y + a * sin(x * f + p) + a * 0.35 * sin(x * f * 2.3 + p * 2);

  // ------------------------------------------------------------- minimal ---

  // one calm shape on a clean field: `a` light, `b` deep, and the shape's own light
  function minimal(a, b, v, k = 1) {
    return (g) => {
      const { W } = g;
      const hi = mix(a, '#ffffff', 0.5 * k);
      g.rect(g.lin(0, 0, W * 0.75, 100, [mix(a, '#ffffff', 0.12 * k), a, mix(a, b, 0.55)]));
      const dark = (f, id) => shadow(g, id, () => (g.c.fillStyle = mix(b, '#000000', 0.35), f()), 0.34 * k + 0.12);
      if (v === 0) {
        // two sheets that curve across
        const f1 = wave(66, 13, 0.0125, 2.6);
        const f2 = wave(86, 11, 0.0145, 0.8);
        for (const [f, id, q] of [[f1, 'a', 0.3], [f2, 'b', 0.75]]) {
          shadow(g, id, () => g.under(f, mix(b, '#000000', 0.4)), 0.26);
          g.under(f, g.lin(0, 0, W, 60, [mix(a, b, q * 0.5), mix(a, b, q), mix(a, b, min(1, q + 0.2))]));
          g.line(f, rgba(hi, 0.7), 0.35);
        }
      } else if (v === 1) {
        // a large disc, half in
        const x = W - 34;
        for (const [r, q] of [[78, 0.22], [55, 0.5], [32, 0.85]]) {
          dark(() => g.dot(x, 34, r), 'd' + r);
          g.dot(x, 34, r, g.lin(x - r, 34 - r, x + r * 0.4, 34 + r, [mix(a, b, q * 0.7), mix(a, b, q)]));
          g.ring(x, 34, r, rgba(hi, 0.55), 0.35);
        }
      } else if (v === 2) {
        // folded planes
        const p = [[[W * 0.52, -4], [W + 4, -4], [W + 4, 104], [W * 0.78, 104]], [[W * 0.7, -4], [W + 4, -4], [W + 4, 70]], [[-4, 62], [W * 0.3, 104], [-4, 104]]];
        p.forEach((q, i) => {
          shadow(g, 'p' + i, () => g.shape(q, mix(b, '#000000', 0.4)), 0.26);
          g.shape(q, g.lin(q[0][0], 0, W, 100, [mix(a, b, 0.24 + i * 0.12), mix(a, b, 0.7 + i * 0.12)]));
          g.seg(q[0][0], q[0][1], q[q.length - 1][0], q[q.length - 1][1], rgba(hi, 0.55), 0.35);
        });
      } else {
        // arches at both sides
        for (const [x, y, s] of [[W * 0.1, 104, 1], [W * 0.92, 104, 1.15]])
          for (let i = 3; i >= 0; i--) {
            const r = (14 + i * 13) * s;
            dark(() => g.dot(x, y, r), 'r' + x + i);
            g.dot(x, y, r, g.v(y - r, y, [mix(a, b, 0.72 - i * 0.17), mix(a, b, 0.95 - i * 0.17)]));
            g.ring(x, y, r, rgba(hi, 0.5), 0.35);
          }
      }
    };
  }
  B.draw({
    80: minimal('#fbf9f5', '#e2d9ca', 0),
    81: minimal('#f6ead6', '#d8bd92', 2),
    83: minimal('#f1f5f9', '#b9c9d8', 1),
    89: minimal('#fce9e6', '#dfa9a6', 3),
    82: minimal('#e2ebdb', '#93ae89', 0),
    91: minimal('#f6d47a', '#c98f22', 1),
    90: minimal('#dd8a68', '#97412a', 3, 0.5),
    87: minimal('#8f3149', '#3d0f1c', 1, 0.35),
    88: minimal('#357a5f', '#0f2f23', 2, 0.35),
    86: minimal('#35528e', '#0f1936', 0, 0.35),
    84: minimal('#75879b', '#333e4c', 3, 0.4),
    85: minimal('#50525a', '#131418', 2, 0.3),
  });

  // ----------------------------------------------------------- gradients ---

  // melted colors, and over them a sheet of light (0 none, 1 waves, 2 a large bubble, 3 beams)
  function melt(base, spots, over, light = 0.16) {
    return (g) => {
      const { W } = g;
      mesh(g, 'm', base, spots);
      if (over === 1) {
        for (let i = 0; i < 3; i++) {
          const f = wave(48 + i * 19, 15 - i * 2, 0.0105 + i * 0.002, 1 + i * 1.5);
          g.under(f, g.v(30 + i * 18, 78 + i * 18, [[0, '#ffffff', light], [1, '#ffffff', 0]]));
          g.line(f, rgba('#ffffff', light * 1.7), 0.35);
        }
      } else if (over === 2) {
        for (const [u, y, r] of [[0.86, 26, 44], [0.12, 92, 32], [0.7, 88, 12]]) {
          g.dot(u * W, y, r, g.lin(u * W - r, y - r, u * W + r, y + r, [[0, '#ffffff', light * 1.6], [0.6, '#ffffff', light * 0.25], [1, '#ffffff', 0]]));
          g.ring(u * W, y, r, rgba('#ffffff', light * 1.3), 0.35);
        }
      } else if (over === 3) {
        for (let i = 0; i < 5; i++) {
          const x = W * (0.06 + i * 0.22);
          g.shape([[x, -4], [x + 26 + i * 5, -4], [x - 34 + i * 5, 104], [x - 60, 104]], g.lin(x - 40, 60, x + 20, 80, [[0, '#ffffff', 0], [1, '#ffffff', light]]));
        }
      }
    };
  }
  B.draw({
    1: melt('#1f6cc8', [[0, 0, 0.6, '#142a80'], [0.95, 0.95, 0.6, '#4fdcea'], [0.55, 0.2, 0.4, '#1f8fe0'], [0.1, 1, 0.4, '#2a50c8']], 1),
    2: melt('#f27a4a', [[0, 0.1, 0.55, '#c72f70'], [1, 0.9, 0.6, '#ffcf70'], [0.6, 0, 0.4, '#ff6a50'], [0.15, 1, 0.4, '#8f2f7a']], 1),
    3: melt('#ffd9c0', [[0, 0, 0.6, '#fff4e6'], [1, 1, 0.55, '#ff9f8a'], [0.75, 0, 0.4, '#ffe2b8'], [0.2, 1, 0.4, '#ffc2b8']], 2, 0.4),
    4: melt('#e2d0f8', [[0, 0, 0.55, '#c9c4ff'], [1, 0.9, 0.55, '#ffc8e0'], [0.55, 0, 0.4, '#f0e2ff'], [0.2, 1, 0.45, '#c2b0f6']], 1, 0.38),
    5: melt('#b4efd6', [[0, 0, 0.6, '#e6fdf0'], [1, 1, 0.55, '#5fd0c8'], [0.7, 0, 0.4, '#a8f0c8'], [0.2, 1, 0.4, '#8fe0d8']], 1, 0.36),
    6: melt('#1c2a58', [[0, 0, 0.6, '#0b1128'], [1, 0.9, 0.55, '#4a5aa8'], [0.7, 0.1, 0.35, '#2a3f7c'], [0.1, 1, 0.4, '#241f58']], 2, 0.1),
    7: melt('#7438dc', [[0, 0, 0.55, '#3a1690'], [1, 1, 0.55, '#c492ff'], [0.65, 0, 0.4, '#8f4af4'], [0.2, 1, 0.45, '#5a1fb8']], 1),
    8: melt('#ff7088', [[0, 0, 0.55, '#d8307c'], [1, 0.9, 0.55, '#ffc49a'], [0.65, 0, 0.4, '#ff8f8f'], [0.15, 1, 0.4, '#f0508f']], 2, 0.2),
    9: melt('#0f4a5c', [[0, 0, 0.6, '#04161f'], [1, 1, 0.55, '#2fa0a8'], [0.7, 0, 0.4, '#0f3f5c'], [0.15, 1, 0.4, '#0a3040']], 3, 0.09),
    10: melt('#ffc866', [[0, 0, 0.55, '#fff09a'], [1, 1, 0.55, '#ff7a58'], [0.7, 0, 0.4, '#ffd06a'], [0.15, 1, 0.4, '#ffb04a']], 2, 0.34),
    11: melt('#1f9a9a', [[0, 0, 0.55, '#0c4470'], [1, 1, 0.55, '#7ae6bc'], [0.65, 0, 0.4, '#22aab0'], [0.15, 1, 0.4, '#13707c']], 1),
    12: melt('#7a3f94', [[0, 0, 0.55, '#2c1858'], [1, 1, 0.55, '#f08fa0'], [0.65, 0, 0.4, '#8a4ab0'], [0.15, 1, 0.45, '#4a2478']], 3, 0.12),
    13: melt('#2a7a54', [[0, 0, 0.55, '#0c3228'], [1, 1, 0.55, '#a6d870'], [0.65, 0, 0.4, '#2f8a68'], [0.15, 1, 0.4, '#1a5a40']], 1, 0.13),
    14: melt('#a8d8fc', [[0, 0, 0.6, '#e8f8ff'], [1, 1, 0.55, '#6aa4f4'], [0.7, 0, 0.4, '#bfe6ff'], [0.15, 1, 0.4, '#8fc8f8']], 2, 0.4),
    15: melt('#6a1a1e', [[0, 0, 0.6, '#14070c'], [1, 1, 0.5, '#ff8a3c'], [0.62, 0.9, 0.35, '#d83a24'], [0.75, 0, 0.35, '#4a1018']], 1, 0.1),
    16: melt('#dcecfd', [[0, 0, 0.6, '#f6fbff'], [1, 1, 0.55, '#d0c8ff'], [0.7, 0, 0.4, '#c4e4fd'], [0.15, 1, 0.45, '#bfe0f8']], 2, 0.55),
  });

  // ---------------------------------------------------------------- glow ---

  /** Curtains of light: bright at the foot, fading up. */
  function curtains(g, key, C, o = {}) {
    const asp = g.W / 100;
    const P = C.map(rgb);
    g.field(key, 260, 90, (u, v, out) => {
      const x = u * asp;
      let r = 0;
      let q = 0;
      let b = 0;
      for (let i = 0; i < P.length; i++) {
        const y0 = (o.y || 0.62) - i * 0.14 + 0.13 * sin(x * (1.5 + i * 0.4) + i * 2) + 0.05 * sin(x * 4.1 + i);
        const d = y0 - v;
        const up = d > 0 ? exp(-d * (2.6 - i * 0.3)) : exp(d * 26);
        const rib = 0.55 + 0.45 * n1(x * 13 + 2.4 * sin(x * 2 + i), i + 3) * (0.5 + 0.5 * n1(x * 3, i + 9)) + 0.18 * n1(x * 34, i + 5);
        const k = up * max(0, rib) * (0.75 + 0.25 * sin(x * 1.1 + i * 2.4));
        const c = P[i];
        const m = P[(i + 1) % P.length];
        const h = clamp(d * 1.7);
        r += lerp(c[0], m[0], h) * k;
        q += lerp(c[1], m[1], h) * k;
        b += lerp(c[2], m[2], h) * k;
      }
      const s = o.a || 0.9;
      const w = max(r, q, b) * s;
      out[0] = w ? (r * 255) / max(r, q, b) : 0;
      out[1] = w ? (q * 255) / max(r, q, b) : 0;
      out[2] = w ? (b * 255) / max(r, q, b) : 0;
      out[3] = min(245, w);
    });
  }

  B.draw({
    17(g) {
      g.sky('#071428', '#0c2c4a', '#123c5a', '#0a1e38');
      g.stars(6, 60, 70);
      curtains(g, 'c', ['#3ff0b0', '#3fa8ff', '#a45cff'], { y: 0.74 });
      g.glow(g.W * 0.4, 88, g.W * 0.4, '#2fd8a8', 0.28, 22);
    },
    18(g) {
      const { W } = g;
      g.sky('#a9bdf4', '#d8c8f2', '#fbd3dc', '#ffe6c2', '#fff6de');
      g.glow(W * 0.5, 100, W * 0.62, '#fff4cc', 1, 66);
      g.add(() => g.glow(W * 0.5, 96, W * 0.3, '#ffd69a', 0.55, 40));
      g.clouds('a', 3, 26, 50, { top: '#fff6f0', low: '#d8b8dc', cover: -0.02, a: 0.75, squash: 4.4, edge: 0.6 });
      g.clouds('b', 9, 52, 40, { top: '#ffffff', low: '#f6c8c8', off: 90, cover: -0.02, a: 0.75, squash: 5, edge: 0.6 });
    },
    19(g) {
      const { W } = g;
      g.sky('#45e0d6', '#17a6c4', '#0e6aa6', '#0a3468');
      g.glow(W * 0.62, -8, 120, '#e0fff4', 0.75, 62);
      for (let i = 0; i < 9; i++) {
        const x = W * (0.3 + i * 0.09);
        g.shape([[x, -4], [x + 7 + 5 * rnd(i, 2), -4], [x - 14 + (i - 3) * 9, 104], [x - 40 + (i - 3) * 9, 104]], g.v(0, 96, [[0, '#dcfff6', 0.2 + 0.1 * rnd(i, 3)], [1, '#dcfff6', 0]]));
      }
      // the net of light on the surface
      const asp = W / 100;
      g.field('n', 300, 110, (u, v, o) => {
        const y = 1 / (0.24 + v * 1.1);
        const x = (u - 0.62) * asp * y * 2.4;
        const a = abs(n2(x * 1.3 + 0.5 * n2(x, y * 2, 4), y * 3, 7));
        const b = abs(n2(x * 1.9 + 3, y * 4.2 + 0.4 * n2(x * 2, y, 8), 5));
        const k = max(0, 1 - a * 5) ** 2 + 0.7 * max(0, 1 - b * 5) ** 2;
        o[0] = 224; o[1] = 255; o[2] = 246; o[3] = 150 * k * (1 - smooth(0, 0.62, v));
      });
    },
    20(g) {
      const { W } = g;
      const asp = W / 100;
      const P = [];
      for (let i = 0; i < 12; i++) P.push([rnd(i, 3) * asp, i % 3 ? rnd(i, 4) : 1.02, 0.1 + 0.17 * rnd(i, 5)]);
      const C = ['#1a0510', '#3f0a16', '#8f1f18', '#ea5420', '#ffa53a', '#ffe08a'];
      const L = Array.from({ length: 256 }, (_, i) => rgb(along(C, i / 255)));
      g.field('l', 330, 120, (u, v, o) => {
        const x = u * asp;
        let k = 0.05 + 0.26 * v * v;
        for (const [a, b, r] of P) k += (r * r * 0.62) / ((x - a) ** 2 + (v - b) ** 2 + r * r * 0.4);
        const e = smooth(1, 1.12, k);
        const s = e * clamp(0.62 + (k - 1.05) * 0.42) + (1 - e) * clamp((k * 0.52) ** 1.5);
        const c = L[floor(clamp(s) * 255)];
        o[0] = c[0]; o[1] = c[1]; o[2] = c[2];
      });
    },
    21(g) {
      const { W } = g;
      g.rect(g.lin(0, 0, W, 100, ['#070618', '#17103a', '#0a0822']));
      const X = W * 0.26 / 100;
      const asp = W / 100;
      g.field('g', 420, 154, (u, v, o) => {
        // a spiral seen at a slant
        const x = u * asp - X;
        const y = (v - 0.46) * 1.9 + x * 0.32;
        const r = hypot(x, y);
        const m = Math.atan2(y, x);
        const arm = 0.5 + 0.5 * cos(2 * (m - 3.4 * Math.log(r + 0.12)));
        const dust = 0.5 + 0.5 * fbm2(x * 5 + 9, y * 5, 6, 4);
        const k = exp(-r * 2) * (0.25 + 1.15 * arm ** 1.6 * dust) + 1.1 * exp(-r * r * 70);
        const h = clamp(r * 1.25);
        o[0] = lerp(255, 122, h); o[1] = lerp(226, 92, h); o[2] = lerp(200, 255, h);
        o[3] = min(255, 330 * k);
      });
      for (let i = 0; i < W * 0.8; i++) g.dot(rnd(i, 13) * W, rnd(i, 14) * 100, 0.14 + 0.42 * rnd(i, 15) ** 3, rgba(['#ffffff', '#d4dcff', '#ffe8d0'][i % 3], 0.4 + 0.6 * rnd(i, 16)));
      for (let i = 0; i < 4; i++) g.spark(W * (0.48 + 0.14 * i), 14 + 70 * rnd(i, 17), 2.6, '#ffffff', 0.9);
      g.glow(W * 0.8, 40, 60, '#5a3fc0', 0.35);
    },
    22(g) {
      const { W } = g;
      mesh(g, 'm', '#fdf4f2', [[0, 0, 0.5, '#bff4e4'], [1, 0, 0.5, '#ffd0ea'], [0.5, 1, 0.5, '#fff0b4'], [0.1, 1, 0.35, '#d0dcff'], [0.95, 1, 0.35, '#e4d0ff']]);
      const b = [[0.1, 34, 25, '#a8f0dc'], [0.22, 78, 15, '#ffc4e2'], [0.88, 60, 29, '#cdbcff'], [0.76, 20, 13, '#ffe58f'], [0.42, 16, 8, '#b4dcff']];
      for (const [u, y, r, c] of b) {
        const x = u * W;
        g.glow(x + 2, y + r * 0.5, r * 1.5, mix(c, '#7a5a9a', 0.35), 0.35);
        g.dot(x, y, r, g.rad(x - r * 0.35, y - r * 0.4, r * 1.6, ['#ffffff', mix(c, '#ffffff', 0.35), c, mix(c, '#8a78c0', 0.35)]));
        g.oval(x - r * 0.36, y - r * 0.48, r * 0.3, r * 0.15, 'rgba(255,255,255,.75)', -0.6);
      }
    },
    23(g) {
      const { W } = g;
      mesh(g, 'm', '#1f6a4c', [[0.2, 0, 0.45, '#7ac468'], [1, 1, 0.5, '#0a3c44'], [0, 1, 0.4, '#0c3a28'], [0.8, 0.1, 0.35, '#2fa078']]);
      g.clouds('a', 5, 4, 70, { top: '#d0ffc0', low: '#3f9a74', cover: 0.02, a: 0.5, squash: 2.4, edge: 1 });
      g.clouds('b', 12, 34, 70, { top: '#bff8d8', low: '#1f6a5c', off: 140, cover: 0.02, a: 0.5, squash: 2.4, edge: 1 });
      g.add(() => {
        for (let i = 0; i < 30; i++) g.glow(rnd(i, 3) * W, rnd(i, 4) * 96, 0.8 + 2.4 * rnd(i, 5) ** 2, '#e0ffb0', 0.8);
      });
    },
    24(g) {
      const { W } = g;
      mesh(g, 'm', '#f6cd74', [[0.15, 0, 0.45, '#fffbe0'], [1, 1, 0.5, '#c8741f'], [0.7, 0.2, 0.35, '#ffdf90'], [0, 1, 0.4, '#e09a3a']]);
      g.rays(W * 0.12, -10, W * 0.95, 14, '#fffdf0', 0.42, 0.3, 0.55);
      for (let i = 0; i < 24; i++) {
        const r = 1.6 + 7 * rnd(i, 5) ** 2;
        const x = rnd(i, 3) * W;
        const y = rnd(i, 4) * 96;
        g.dot(x, y, r, g.rad(x, y, r, [[0, '#fffbe6', 0.2], [0.8, '#fffbe6', 0.3], [1, '#fffbe6', 0.55]]));
      }
    },
    25(g) {
      const { W } = g;
      g.rect(g.lin(0, 0, W, 100, ['#fafdff', '#d6ebfc', '#c4d8f8', '#dcd6fb']));
      // crystals grown from the corners
      const cr = (x, y, m, L, w, i) => {
        const p = (a, b) => [x + cos(m) * a - sin(m) * b, y + sin(m) * a + cos(m) * b];
        const T = p(L, 0);
        const a = p(L * 0.8, -w);
        const b = p(L * 0.8, w);
        const o = p(L * 0.76, w * 0.12);
        g.shape([p(0, -w), a, o, p(0, w * 0.12)], g.lin(...p(0, 0), ...T, [[0, '#8fc4f0', 0.32], [1, '#ffffff', 0.9]]));
        g.shape([p(0, w * 0.12), o, b, p(0, w)], g.lin(...p(0, 0), ...T, [[0, '#7a9ae0', 0.42], [1, '#cfe0ff', 0.85]]));
        g.shape([a, T, o], 'rgba(255,255,255,.95)');
        g.shape([o, T, b], rgba('#b4d4f8', 0.9));
        g.shape([p(0, -w), a, T, b, p(0, w)], null, 'rgba(255,255,255,.85)', 0.35);
      };
      const S = [[-0.5, 66, 7], [-0.95, 50, 6], [-0.12, 54, 6], [-1.3, 38, 5], [-0.72, 40, 9], [0.12, 34, 5]];
      S.forEach(([m, L, w], i) => cr(-6, 106, m, L, w, i));
      S.forEach(([m, L, w], i) => cr(W + 6, 106, PI - m, L * 1.1, w * 1.1, i));
      [[0.9, 34, 5], [0.5, 26, 4], [1.3, 24, 4]].forEach(([m, L, w], i) => cr(-6, -6, m, L, w, i));
      for (let i = 0; i < 16; i++) g.spark(rnd(i, 3) * W, rnd(i, 4) * 80, 1.6 + 2.4 * rnd(i, 5), '#ffffff', 0.9);
    },
    26(g) {
      const { W, c } = g;
      g.rect(g.lin(0, 0, W, 100, ['#0c0620', '#1c0a3c', '#0a1030']));
      const Y = 64;
      g.glow(W * 0.5, Y, W * 0.5, '#8a2fd8', 0.5, 34);
      // a floor that shines
      const neon = (draw, col) => {
        c.lineJoin = c.lineCap = 'round';
        g.add(() => g.layer('n' + col, () => { g.c.lineJoin = 'round'; draw(col, 5); }, 9));
        g.add(() => g.layer('m' + col, () => { g.c.lineJoin = 'round'; draw(col, 2.6); }, 4));
        draw(mix(col, '#ffffff', 0.7), 0.8);
      };
      const all = () => {
        neon((q, w) => g.ring(W * 0.14, 38, 23, q, w), '#ff2fa8');
        neon((q, w) => g.shape([[W * 0.14 - 15, 50], [W * 0.14, 24], [W * 0.14 + 15, 50]], null, q, w), '#2fd8ff');
        neon((q, w) => g.shape(`M${W * 0.8} 18h26v36h-26z`, null, q, w), '#a45cff');
        neon((q, w) => g.shape(`M${W * 0.8 + 13} 10L${W * 0.8 + 40} 36L${W * 0.8 + 13} 62L${W * 0.8 - 14} 36Z`, null, q, w), '#ff4f8a');
        neon((q, w) => (g.seg(W * 0.32, 20, W * 0.44, 20, q, w), g.seg(W * 0.58, 30, W * 0.68, 30, q, w)), '#3fffd0');
      };
      all();
      c.save();
      c.beginPath();
      c.rect(0, Y + 4, W, 40);
      c.clip();
      g.a(0.34, () => g.at(0, Y * 2 + 6, 0, 1, () => {
        g.ring(W * 0.14, 38, 23, '#ff2fa8', 2);
        g.shape([[W * 0.14 - 15, 50], [W * 0.14, 24], [W * 0.14 + 15, 50]], null, '#2fd8ff', 2);
        g.shape(`M${W * 0.8} 18h26v36h-26z`, null, '#a45cff', 2);
        g.shape(`M${W * 0.8 + 13} 10L${W * 0.8 + 40} 36L${W * 0.8 + 13} 62L${W * 0.8 - 14} 36Z`, null, '#ff4f8a', 2);
      }, -1));
      c.restore();
      g.rect(g.v(Y + 4, 100, [[0, '#0a0620', 0.2], [1, '#0a0620', 0.85]]), Y + 4);
      g.seg(-2, Y + 4, W + 2, Y + 4, 'rgba(220,170,255,.35)', 0.3);
    },
  });

  // ------------------------------------------------------------ abstract ---

  /** Folds of cloth from side to side, each lit along its slope. */
  function silk(g, C, n = 6, seed = 0) {
    const { W } = g;
    g.rect(C[1]);
    for (let j = 0; j < n; j++) {
      const f = (x) => ((j - 0.6) / (n - 0.8)) * 108 - 6 + 15 * sin(x * 0.012 + j * 1.15 + seed) + 7 * sin(x * 0.027 + j * 2 + seed * 2);
      const s = (x) => (f(x + 3) - f(x - 3)) / 6;
      const N = 16;
      const lit = (u, k) => clamp(0.44 + s(u * W) * 1.2 + 0.24 * sin(u * 7 + j * 2.2 + k + seed));
      const row = (fn) => g.lin(0, 0, W, 0, Array.from({ length: N + 1 }, (_, i) => fn(i / N)));
      shadow(g, 'k' + j, () => g.under(f, mix(C[0], '#000000', 0.35)), 0.4, -1.6, 5);
      g.under(f, row((u) => along(C, lit(u, 0))));
      for (let q = 1; q < 7; q++) g.under((x) => f(x) + q * 2.7, row((u) => rgba(q < 3 ? C[C.length - 1] : C[0], q < 3 ? 0.2 * lit(u, 1) ** 2 : 0.09)), (x) => f(x) + q * 2.7 + (q < 3 ? 5 : 34));
      g.line(f, row((u) => rgba('#ffffff', 0.75 * lit(u, 0.4) ** 1.6)), 0.4);
    }
  }
  /** Points and the triangles between them, each its own shade of the colors under it. */
  function poly(g, color, cell = 21, seed = 4) {
    const { W } = g;
    const nx = Math.ceil(W / cell) + 2;
    const ny = Math.ceil(100 / cell) + 2;
    const P = (i, j) => [(i - 0.5 + (rnd(i * 31 + j, seed) - 0.5) * 0.85 + (j % 2) * 0.5) * cell - cell * 0.5, (j - 0.5 + (rnd(i * 17 + j, seed + 1) - 0.5) * 0.8) * cell * 0.95 - 4];
    const tri = (a, b, c, i) => {
      const x = (a[0] + b[0] + c[0]) / 3;
      const y = (a[1] + b[1] + c[1]) / 3;
      const l = rnd(i, seed + 2) - 0.5;
      // each side catches the light by the way it leans
      const n = sin((b[1] - a[1]) * 0.22 + (c[0] - a[0]) * 0.07 + l * 2.4);
      const q = color(clamp(x / W), clamp(y / 100));
      const f = mix(q, n > 0 ? '#ffffff' : '#0a0a2a', abs(n) * 0.24);
      g.shape([a, b, c], g.lin(a[0], a[1], x, y + cell * 0.7, [mix(f, '#ffffff', 0.09), f]), f, 0.12);
      g.shape([a, b, c], null, 'rgba(255,255,255,.1)', 0.18);
    };
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const [a, b, c, d] = [P(i, j), P(i + 1, j), P(i, j + 1), P(i + 1, j + 1)];
        const k = i * 97 + j * 13;
        if (j % 2) (tri(a, b, d, k), tri(a, d, c, k + 1));
        else (tri(a, b, c, k), tri(b, d, c, k + 1));
      }
  }
  /** A shape with a clean drop of shadow, like a cut paper piece. */
  function piece(g, key, fn) {
    shadow(g, key, () => fn('#4a2c20'), 0.32, 1.7, 5);
    fn(null);
  }

  B.draw({
    100: (g) => silk(g, ['#2a1470', '#5a2fc0', '#a452e0', '#ff8ac4', '#ffe0ea'], 6, 1),
    201(g) {
      // lines that flow around two still points
      const { W, c } = g;
      g.rect(g.lin(0, 0, W, 100, ['#062a38', '#0f5a60', '#1f8a78', '#0c4452']));
      const C = ['#1f7a7a', '#3fb89a', '#8fe0a8', '#e6f8b8'];
      const E = [[W * 0.2, 40, 1], [W * 0.82, 52, -1], [W * 0.5, 130, 1]];
      const n = g.small ? 260 : 620;
      c.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        let x = rnd(i, 3) * (W + 40) - 20;
        let y = rnd(i, 4) * 130 - 15;
        c.beginPath();
        c.moveTo(x, y);
        for (let k = 0; k < 26; k++) {
          let vx = 1.1;
          let vy = 0.35 * sin(x * 0.025 + y * 0.03);
          for (const [a, b, s] of E) {
            const d = (x - a) ** 2 + (y - b) ** 2 + 90;
            vx += (-(y - b) * s * 95) / d;
            vy += ((x - a) * s * 95) / d;
          }
          const l = hypot(vx, vy) || 1;
          x += (vx / l) * 1.7;
          y += (vy / l) * 1.7;
          c.lineTo(x, y);
        }
        c.strokeStyle = rgba(along(C, clamp(0.15 + 0.7 * rnd(i, 5) + 0.2 * sin(x * 0.02))), 0.2 + 0.6 * rnd(i, 6));
        c.lineWidth = 0.25 + 0.65 * rnd(i, 7) ** 2;
        c.stroke();
      }
    },
    202(g) {
      // paper cut in rings, layer under layer
      const { W } = g;
      const C = ['#fff4ea', '#ffdccb', '#fcb8a8', '#f28a92', '#d65a88', '#8f3a7c', '#4a2466'];
      g.rect(C[6]);
      const cut = (x, y, r, k) => {
        const p = [];
        for (let i = 0; i <= 90; i++) {
          const m = (i / 90) * TAU;
          const q = r * (1 + 0.12 * sin(m * 3 + k) + 0.08 * sin(m * 2 - k * 2) + 0.03 * sin(m * 7 + k * 3));
          p.push([x + cos(m) * q * 1.25, y + sin(m) * q]);
        }
        return p;
      };
      const H = [[W * 0.12, 40, 1, 0], [W * 0.9, 66, 1.15, 2], [W * 0.62, -6, 0.7, 4]];
      for (let i = 5; i >= 0; i--) {
        const holes = H.map(([x, y, s, k]) => cut(x, y, s * (60 - i * 8), k + i * 0.35));
        // the sheet, with its holes cut out (they may run into each other)
        const sheet = (fill) => {
          const c = g.c;
          g.rect(fill, -6, 112);
          c.globalCompositeOperation = 'destination-out';
          holes.forEach((p) => g.shape(p, '#000000'));
          c.globalCompositeOperation = 'source-over';
        };
        g.layer('s' + i, () => (g.c.translate(0, 2.2), sheet('rgba(70,10,60,.5)')), 6);
        g.layer('p' + i, () => sheet(g.lin(0, 0, W, 100, [mix(C[i], '#ffffff', 0.12), C[i], mix(C[i], '#a03a6a', 0.1)])));
      }
    },
    203(g) {
      const { W } = g;
      g.rect(g.lin(0, 0, W, 100, ['#070b22', '#131c4a', '#1c1444', '#080818']));
      g.glow(W * 0.3, 60, W * 0.35, '#2f6ae0', 0.35, 50);
      g.glow(W * 0.78, 34, W * 0.32, '#b03fd8', 0.32, 50);
      const n = g.small ? 34 : 78;
      const col = (a) => g.lin(0, 0, W, 0, [[0, '#4fe0ff', a], [0.4, '#6a8cff', a], [0.7, '#b46cff', a], [1, '#ff7ac8', a]]);
      g.add(() => {
        for (let i = 0; i < n; i++) {
          const u = i / (n - 1);
          const f = (x) => 52 + (u - 0.5) * 84 * sin(x * 0.0085 + 0.5) * cos(x * 0.0055 - u * 0.9) + 12 * sin(x * 0.015 + u * 2.4) - 5;
          g.line(f, col(0.16 + 0.6 * (0.5 + 0.5 * cos(u * PI * 2)) ** 1.4), u === 0 || i === n - 1 ? 0.6 : 0.26);
        }
      });
    },
    204: (g) => poly(g, (u, v) => mix(along(['#14287c', '#2f3cc8', '#6a3fe8', '#b06aff'], clamp(u * 0.8 + (1 - v) * 0.25)), '#0a1040', v * 0.3)),
    205: (g) => poly(g, (u, v) => mix(along(['#ffd04a', '#ff9a34', '#f2563f', '#c4256a', '#6a1f7c'], clamp(u * 0.75 + v * 0.3)), '#3a0a3a', v * 0.12), 21, 9),
    206(g) {
      // a frieze of simple shapes
      const { W } = g;
      g.rect('#f4ecdb');
      const C = ['#d8452f', '#efb12f', '#1f4f8a', '#1c1d22', '#f4ecdb', '#3f8a78'];
      const s = 25;
      const off = (W % s) / 2 - s;
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < W / s + 2; i++) {
          const x = off + i * s;
          const y = j * s;
          const k = i * 13 + j * 7;
          const a = floor(rnd(k, 3) * 5.99);
          let b = floor(rnd(k, 4) * 5.99);
          if (b === a) b = (b + 2) % 6;
          const rot = floor(rnd(k, 5) * 4) * (PI / 2);
          g.rect(C[a], y, y + s - 0.3, x + 1, x + s - 0.8);
          g.at(x + s / 2, y + s / 2, rot, s / 2, () => {
            const q = C[b];
            const t = floor(rnd(k, 6) * 8);
            if (t === 0) g.shape('M-1 -1A2 2 0 0 1 1 1H-1Z', q);
            else if (t === 1) (g.dot(0, 0, 0.78, q), g.dot(0, 0, 0.32, C[a]));
            else if (t === 2) g.shape('M-1 1L1 -1V1Z', q);
            else if (t === 3) g.shape('M-1 0A1 1 0 0 1 1 0ZM-1 1A1 1 0 0 1 1 1Z', q);
            else if (t === 4) for (let z = 0; z < 4; z++) g.shape(`M-1 ${-1 + z * 0.5}h2v.25h-2z`, q);
            else if (t === 5) g.shape('M-1 -1A1 1 0 0 0 0 0A1 1 0 0 0 -1 1ZM1 -1A1 1 0 0 1 0 0A1 1 0 0 1 1 1Z', q);
            else if (t === 6) for (const [m, z] of [[1.9, 0], [1.35, 1], [0.8, 0]]) g.shape(`M-1 1V${1 - m}A${m} ${m} 0 0 1 ${-1 + m} 1Z`, z ? C[a] : q);
            else g.shape('M0 -.9L.9 0L0 .9L-.9 0Z', q);
          });
        }
    },
    207(g) {
      const { W } = g;
      g.sky('#fdf2dc', '#fbe2c0', '#f8cfa6');
      const x = W * 0.78;
      const Y = 70;
      [[52, '#f8c9a0'], [42, '#f4a478'], [32, '#ea7a58'], [22, '#d4503f'], [12, '#a8303a']].forEach(([r, q], i) => piece(g, 'r' + i, (s) => g.shape(`M${x - r} ${Y}A${r} ${r} 0 0 1 ${x + r} ${Y}Z`, s || q)));
      piece(g, 'm', (s) => g.dot(W * 0.16, 26, 9, s || '#d4503f'));
      const H = [[70, 7, 0.015, 1.2, '#8fb0a4'], [80, 6, 0.018, 3.4, '#4f8a86'], [91, 5, 0.02, 0.2, '#1f5560']];
      H.forEach(([y, a, f, p, q], i) => piece(g, 'h' + i, (s) => g.under(wave(y, a, f, p), s || q)));
      for (let i = 0; i < 3; i++) g.seg(W * 0.28 + i * 7, 20 + i * 5, W * 0.4 + i * 9, 20 + i * 5, '#d9956c', 0.9);
    },
    208(g) {
      const { W, c } = g;
      g.rect('#faf6ec');
      const M = (fn) => g.add(fn, 'multiply');
      const D = (x, y, r, q, dots) =>
        M(() => {
          if (!dots) return g.dot(x, y, r, q);
          // printed as a screen of dots
          c.save();
          c.beginPath();
          c.arc(x, y, r, 0, TAU);
          c.clip();
          c.fillStyle = q;
          c.beginPath();
          for (let b = -r; b < r; b += 2.4) for (let a = -r; a < r; a += 2.4) {
            const s = 0.4 + 0.85 * clamp((b + r) / (2 * r));
            const px = x + a + (Math.round((b + r) / 2.4) % 2) * 1.2;
            c.moveTo(px + s, y + b);
            c.arc(px, y + b, s, 0, TAU);
          }
          c.fill();
          c.restore();
        });
      D(W * 0.13, 40, 30, '#ff6f86');
      D(W * 0.13 + 27, 60, 23, '#3fb0dc');
      D(W * 0.13 - 6, 82, 17, '#ffcb3f', true);
      D(W * 0.86, 54, 34, '#ffcb3f');
      D(W * 0.86 - 30, 34, 20, '#ff6f86', true);
      D(W * 0.86 + 12, 84, 22, '#3fb0dc');
      D(W * 0.5, 14, 11, '#3fb0dc', true);
      D(W * 0.5 + 10, 20, 8, '#ff6f86');
      g.ring(W * 0.36, 26, 4, '#2c2f6a', 0.9);
      for (let i = 0; i < 4; i++) g.seg(W * 0.62, 72 + i * 4, W * 0.62 + 14 - i * 3, 72 + i * 4, '#2c2f6a', 0.9);
    },
    209(g) {
      const { W } = g;
      mesh(g, 'm', '#4a359a', [[0, 0, 0.5, '#182468'], [1, 0.1, 0.5, '#d05aa8'], [0.7, 0, 0.35, '#8f5ad8'], [0.1, 1, 0.45, '#1c2f7a'], [0.95, 1, 0.4, '#5a2a84']]);
      const x = W * 0.84;
      const y = -6;
      const n = 24;
      for (let i = 0; i < n; i++) {
        const a = 0.2 + (i / n) * (PI + 0.1);
        const b = a + PI / n * (i % 3 ? 0.5 : 0.68);
        const R = W * 1.05;
        g.shape([[x, y], [x + cos(a) * R, y + sin(a) * R], [x + cos(b) * R, y + sin(b) * R]], g.rad(x, y, R, [[0, '#fff0f8', 0.42], [0.35, '#ffd0f0', 0.17], [1, '#c0b0ff', 0.02]]));
      }
      g.glow(x, y, 56, '#ffe6f4', 0.85);
    },
    210(g) {
      const { W } = g;
      g.rect(g.lin(0, 0, W, 100, ['#0b3c42', '#17696a', '#2f9a86', '#125458']));
      const asp = W / 100;
      const P = [[0.16 * asp, 0.42], [0.84 * asp, 0.3], [0.62 * asp, 1.1]];
      g.field('r', 460, 168, (u, v, o) => {
        const x = u * asp;
        let h = 0;
        P.forEach(([a, b], i) => {
          const d = hypot(x - a, (v - b) * 1.5);
          h += sin(d * 46 - i) * exp(-d * (1.7 + i * 0.5));
        });
        const k = clamp(h * 0.9, -1, 1);
        o[0] = k > 0 ? 214 : 2; o[1] = k > 0 ? 255 : 30; o[2] = k > 0 ? 236 : 40;
        o[3] = abs(k) ** 1.15 * (k > 0 ? 128 : 120);
      });
      for (const [a, b] of P.slice(0, 2)) (g.glow(a * 100, b * 100, 9, '#eafff6', 0.7), g.dot(a * 100, b * 100, 1.5, '#f4fffb'));
    },
    211(g) {
      const { W, c } = g;
      mesh(g, 'm', '#1f5f8c', [[0, 0, 0.5, '#0e1838'], [1, 0.9, 0.5, '#4fd0dc'], [0.7, 0.1, 0.4, '#2a80b8'], [0.1, 1, 0.4, '#1a2f64']]);
      const s = 5;
      c.fillStyle = 'rgba(214,248,255,.5)';
      c.beginPath();
      for (let j = 0; j < 100 / (s * 0.5) + 2; j++)
        for (let i = 0; i < W / s + 2; i++) {
          const x = i * s + (j % 2) * s * 0.5;
          const y = j * s * 0.5;
          const u = clamp((x / W) * 1.05 - 0.12 + 0.17 * sin(y * 0.045 + x * 0.012));
          const r = 1.95 * u ** 1.4;
          if (r < 0.1) continue;
          c.moveTo(x + r, y);
          c.arc(x, y, r, 0, TAU);
        }
      c.fill();
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
