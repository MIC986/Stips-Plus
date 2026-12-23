/*
 * Stips++ — the still backgrounds' pictures: landscapes, textures, patterns.
 * Drawn with the paint box of profile-anim.js (see profile-stills-1.js).
 */
(function (root) {
  'use strict';
  const A = root.StipsProfileAnim;
  const B = root.StipsProfileBackgrounds;
  if (!A || !B) return;
  const { TAU, rnd, mod, clamp, lerp, smooth, n1, fbm, n2, fbm2, rgba, rgb, mix, along } = A.kit;
  const { sin, cos, PI, max, min, abs, floor, exp, sqrt, hypot, round } = Math;

  // ---------------------------------------------------------- landscapes ---

  /** A mountain: a jagged crest line, one side in the light, snow at the top. */
  function mountain(g, x, y, w, h, C, seed, snow = 0.42) {
    const L = [];
    const R = [];
    const M = [];
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const e = u ** 1.12;
      L.push([x - w * e + n1(i * 0.9, seed) * w * 0.05 * (u > 0 ? 1 : 0), y - h * (1 - u) - n1(i * 1.3, seed + 1) * h * 0.035 * sin(u * PI)]);
      R.push([x + w * e + n1(i * 0.9, seed + 2) * w * 0.05 * (u > 0 ? 1 : 0), y - h * (1 - u) - n1(i * 1.3, seed + 3) * h * 0.035 * sin(u * PI)]);
      M.push([x + (n1(i * 0.8, seed + 4) * 0.2 + 0.1 * sin(i * 0.7 + seed)) * w * u, y - h * (1 - u)]);
    }
    g.shape([...L, ...[...M].reverse()], g.v(y - h, y, [C[0], C[2]]));
    g.shape([...M, ...[...R].reverse()], g.v(y - h, y, [C[1], C[2]]));
    // ribs down the slopes
    for (let i = 3; i < n; i += 2) {
      const [mx, my] = M[i];
      const d = w * 0.3 * (i / n);
      g.shape([[mx, my], [mx - d, my + h * 0.16], [mx - d * 0.3, my + h * 0.1]], rgba(C[1], 0.4));
      g.shape([[mx, my], [mx + d, my + h * 0.17], [mx + d * 0.35, my + h * 0.1]], rgba(C[0], 0.28));
    }
    if (!snow) return;
    const c = g.c;
    c.save();
    c.beginPath();
    [...L, ...[...R].reverse()].forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)));
    c.clip();
    const edge = (side) => {
      const p = [[x, y - h - 2]];
      const k = 9;
      for (let i = 0; i <= k; i++) {
        const u = i / k;
        const yy = y - h + h * snow * (0.62 + 0.42 * (1 - u) + (i % 2 ? 0.3 : -0.16) * (0.6 + 0.6 * rnd(i, seed + side)));
        p.push([x + side * w * snow * 1.35 * u, yy]);
      }
      p.push([x + side * w * snow * 1.5, y - h - 2]);
      return p;
    };
    const mid = M.filter(([, b]) => b < y - h * (1 - snow * 1.4));
    g.shape(edge(-1), '#ffffff');
    g.shape(edge(1), mix(C[1], '#e8f0fc', 0.7));
    // the snow's light side reaches the crest line
    g.shape([[x, y - h], ...mid, [x - w * 0.1, y - h * (1 - snow)]], rgba('#ffffff', 0.9));
    c.restore();
  }
  /** Things above a line of water, seen again in it. */
  function mirror(g, y, fn, a = 0.5, squash = 1) {
    const c = g.c;
    fn();
    c.save();
    c.beginPath();
    c.rect(0, y, g.W, 101 - y);
    c.clip();
    g.a(a, () => g.at(0, y * (1 + squash), 0, 1, fn, -squash));
    c.restore();
  }
  const row = (g, seed, y, h, gap, color, skip) => {
    for (let x = -8, i = 0; x < g.W + 10; i++) {
      x += gap * (0.4 + 1.2 * rnd(i, seed));
      if (skip && skip(x / g.W)) continue;
      const q = h * (0.5 + 0.7 * rnd(i, seed + 1));
      g.pine(x, y(x) + 1, q, color);
    }
  };
  /** A sky of small stars, each its own size and tint; a few shine. */
  const stars = (g, seed, n, y1, big = 4) => {
    const m = round((n * g.W) / 300);
    for (let i = 0; i < m; i++) {
      const k = rnd(i, seed + 3) ** 3;
      g.dot(rnd(i, seed + 1) * g.W, rnd(i, seed + 2) * y1, 0.14 + 0.42 * k, rgba(['#ffffff', '#cfdcff', '#fff0d4'][i % 3], 0.35 + 0.6 * k));
    }
    for (let i = 0; i < big; i++) {
      const x = ((i + 0.2 + 0.6 * rnd(i, seed + 5)) / big) * g.W;
      const y = 5 + rnd(i, seed + 6) * (y1 - 14);
      g.glow(x, y, 4.5, '#cfdcff', 0.5);
      g.spark(x, y, 2.1 + 1.3 * rnd(i, seed + 7), '#ffffff', 0.9);
    }
  };
  const sides = (a = 0.36, b = 0.64) => (u) => u > a && u < b;
  const moon = (g, x, y, r, a = 0.7) => {
    g.glow(x, y, r * 7, '#dfe8ff', a * 0.6);
    g.glow(x, y, r * 2.6, '#f4f2e4', a);
    g.dot(x, y, r, g.rad(x - r * 0.3, y - r * 0.3, r * 1.4, ['#fffef4', '#f4eed8', '#d8d0b8']));
    for (const [a1, b, s] of [[-0.3, -0.25, 0.22], [0.3, 0.1, 0.17], [-0.1, 0.4, 0.14], [0.35, -0.42, 0.1]]) g.dot(x + a1 * r, y + b * r, s * r, 'rgba(180,168,140,.4)');
  };

  B.draw({
    40(g) {
      const { W } = g;
      g.sky('#2c1f5c', '#7a3a7c', '#e0607a', '#ffa572', '#ffd79a');
      g.stars(5, 26, 26);
      const x = W * 0.74;
      g.glow(x, 47, 80, '#ffe6a8', 0.95);
      g.dot(x, 47, 11, '#fff5d0');
      g.clouds('a', 3, 6, 34, { top: '#ff9a8a', low: '#7a3a84', cover: -0.04, a: 0.7, squash: 4 });
      const C = [['#e8808a', '#f4a088', 58, 12], ['#b85484', '#d87488', 69, 14], ['#7c3a7a', '#a2507f', 80, 14], ['#4a2464', '#6c346f', 91, 13], ['#28143f', '#3c1d52', 101, 11]];
      C.forEach(([a, b, y, h], i) => g.peaks('p' + i, 3 + i * 7, y, h, { top: a, low: b, per: 4 + i, len: 330 + i * 50, off: i * 61 }));
      g.birds(5, W * 0.3, 24, 1.8, '#4a2464');
    },
    54(g) {
      const { W } = g;
      g.sky('#d5e4f2', '#e9eff4', '#f8f0e6', '#dfe6ec');
      const x = W * 0.76;
      g.glow(x, 26, 56, '#fffaf0', 0.95);
      g.dot(x, 26, 9, '#fffdf6');
      const C = [['#b3c9dc', '#d3e0ea', 54, 16], ['#8fadc8', '#bcd0e0', 66, 17], ['#6a8db0', '#a3bdd2', 78, 16], ['#446a90', '#7fa0bc', 90, 15]];
      C.forEach(([a, b, y, h], i) => {
        g.peaks('p' + i, 11 + i * 9, y, h, { top: a, low: b, per: 5, len: 340 + i * 45, off: i * 80 + 30 });
        g.clouds('f' + i, 21 + i, y - 6, 24, { top: '#ffffff', low: '#eaf1f6', off: i * 130, cover: 0.12, a: 0.72, squash: 4, edge: 0.6 });
      });
      row(g, 5, (q) => 101 - 5 * sin(q * 0.02), 22, 8, '#28486a', sides());
      g.birds(5, W * 0.42, 24, 1.7, '#5a7a98');
    },
    52(g) {
      const { W } = g;
      const Y = 62;
      g.rect(g.v(0, Y, ['#7fb8ec', '#bcdcf4', '#fbe6dc']), 0, Y + 1);
      g.clouds('a', 13, 0, 34, { top: '#ffffff', low: '#c8dcf0', cover: -0.02, squash: 3 });
      g.rect(g.v(Y, 100, ['#d8e0e8', '#7fb0d8', '#3f7fb0']), Y);
      mirror(g, Y, () => {
        mountain(g, W * 0.5, Y, 74, 30, ['#a9bcd8', '#8ba4c8', '#c0cfe2'], 9);
        mountain(g, W * 0.18, Y, 70, 46, ['#8fa8cc', '#5f7fae', '#a5b9d4'], 3);
        mountain(g, W * 0.86, Y, 78, 52, ['#8aa4ca', '#587aac', '#a0b6d2'], 6);
        g.rect(g.v(Y - 6, Y + 0.4, ['#3f6f6a', '#24504e']), Y - 1.4, Y + 0.2);
        row(g, 7, () => Y - 0.6, 11, 3.6, '#2c5a58', sides(0.3, 0.7));
      }, 0.55, 0.8);
      g.rect(g.v(Y, 100, [[0, '#ffffff', 0.35], [0.12, '#ffffff', 0], [1, '#1f5a8c', 0.35]]), Y);
      for (let i = 0; i < 34; i++) {
        const d = rnd(i, 4) ** 1.4;
        const x = rnd(i, 5) * W;
        g.seg(x, Y + 2 + 34 * d, x + 5 + 18 * d, Y + 2 + 34 * d, rgba('#ffffff', 0.16 + 0.2 * rnd(i, 6)), 0.3 + 0.4 * d);
      }
    },
    41(g) {
      const { W } = g;
      const Y = 42;
      g.rect(g.v(0, Y, ['#58bdf0', '#a6e0f6', '#f0fbf4']), 0, Y + 1);
      g.glow(W * 0.8, 14, 50, '#fffbe0', 0.95);
      g.dot(W * 0.8, 14, 6, '#fffef2');
      g.clouds('a', 5, 2, 38, { top: '#ffffff', low: '#bfe2f2', off: 60, cover: -0.02, squash: 2.4 });
      g.rect(g.v(Y, 86, ['#1f8fc4', '#2fb4cc', '#7fe0d8', '#c8f4e4']), Y);
      for (let i = 0; i < 30; i++) {
        const d = rnd(i, 4);
        g.seg(rnd(i, 5) * W, Y + 1 + 24 * d * d, rnd(i, 5) * W + 4 + 14 * d, Y + 1 + 24 * d * d, 'rgba(255,255,255,.4)', 0.3 + 0.4 * d);
      }
      // the water's edge, in layers of foam
      const f = (k) => (x) => 78 + k + 7 * sin(x * 0.014 + 1 + k * 0.03) + 2.4 * sin(x * 0.04 + k * 0.2) + 1 * sin(x * 0.12);
      g.under(f(-5), 'rgba(255,255,255,.35)');
      g.under(f(-2.6), 'rgba(170,236,226,.9)');
      g.under(f(0), '#ffffff');
      g.under((x) => f(0)(x) + 2 + 0.8 * sin(x * 0.3), g.v(76, 102, ['#e2c48c', '#f4dfb0', '#fbeccb']));
      g.line((x) => f(5)(x) + 1.5, 'rgba(190,150,96,.35)', 1.4);
      for (let i = 0; i < 90; i++) g.dot(rnd(i, 7) * W, 89 + 11 * rnd(i, 8), 0.25 + 0.3 * rnd(i, 9), rgba(i % 2 ? '#c49a5c' : '#ffffff', 0.6));
      // palms lean in from the side
      const palm = (x, y, h, lean, s) => {
        const tx = x + lean;
        const ty = y - h;
        g.shape(`M${x - 1.8 * s} ${y}Q${x + lean * 0.15} ${y - h * 0.55} ${tx - 0.8 * s} ${ty}L${tx + 0.8 * s} ${ty}Q${x + lean * 0.3 + 2 * s} ${y - h * 0.55} ${x + 1.8 * s} ${y}Z`, g.lin(x - 2, 0, x + 3, 0, ['#8a5f3c', '#b98a5c', '#7a5232']));
        [[-2.9, 26], [-2.45, 24], [-0.25, 26], [-0.7, 24], [-1.2, 20], [-1.9, 20], [0.25, 22], [2.85, 22]].forEach(([m, L], i) => {
          const ex = tx + cos(m) * L * s;
          const ey = ty + sin(m) * L * 0.55 * s + 8 * s;
          const mx = tx + cos(m) * L * 0.5 * s;
          const my = ty + sin(m) * L * 0.75 * s - 3 * s;
          g.shape(`M${tx} ${ty}Q${mx} ${my - 2.6 * s} ${ex} ${ey}Q${mx} ${my + 3.6 * s} ${tx} ${ty}Z`, i % 2 ? '#2f8a5c' : '#46a86a');
          g.shape(`M${tx} ${ty}Q${mx} ${my} ${ex} ${ey}`, null, 'rgba(200,240,170,.5)', 0.3);
        });
        for (const q of [-1.4, 0.2, 1.6]) g.dot(tx + q * s, ty + 1.8 * s, 1.3 * s, '#7a4a2a');
      };
      palm(W * 0.045, 96, 62, 13, 1);
      palm(W * 0.09, 99, 44, 14, 0.8);
      palm(W * 0.965, 98, 56, -12, 0.95);
    },
    42(g) {
      const { W } = g;
      g.sky('#ffd58a', '#ffe6b0', '#fff0cc');
      const x = W * 0.2;
      g.glow(x, 26, 70, '#fffbe4', 1);
      g.dot(x, 26, 9.5, '#fffdf0');
      const D = [[50, 10, 0.0125, 0.4, '#f8cf94', '#eab878'], [62, 13, 0.0105, 2.5, '#f4b86c', '#dd9850'], [77, 14, 0.0115, 4.4, '#ec9e4c', '#c97a34'], [93, 13, 0.0095, 0.9, '#dd8238', '#a85a22']];
      D.forEach(([y, a, f, p, hi, lo], i) => {
        const q = (v) => y + a * sin(v * f + p) + a * 0.3 * sin(v * f * 2.2 + p * 1.6);
        // the sun is on the left: what rises to it is lit, what falls away is in shade
        const lit = (u) => clamp(0.5 - ((q(u * W + 3) - q(u * W - 3)) / 6) * 3.1);
        const side = (k) => g.lin(0, 0, W, 0, Array.from({ length: 25 }, (_, n) => mix(mix(lo, '#8a4218', 0.3), mix(hi, '#fff0c4', 0.42), lit(n / 24) * k + (1 - k) * 0.5)));
        g.under(q, side(1));
        g.under((v) => q(v) + 9 + 5 * sin(v * 0.02 + i), g.v(y - a + 8, y + 28, [[0, hi, 0.1], [1, lo, 0.75]]));
        g.line(q, 'rgba(255,246,214,.8)', 0.45);
        for (let k = 1; k < 8; k++) g.line((v) => q(v) + k * (1.6 + i * 0.7) + 0.4 * sin(v * 0.35 + k) + k * 0.35 * sin(v * 0.021 + i * 2), 'rgba(255,240,200,.17)', 0.3 + i * 0.05);
      });
      // a small caravan on the ridge
      const cam = (u, s) => {
        const [y, a, f, p] = D[1];
        const v = u * W;
        g.at(v, y + a * sin(v * f + p) + a * 0.3 * sin(v * f * 2.2 + p * 1.6) + 0.4, 0, s, () => {
          g.shape('M-5 -5C-4 -8 -2 -9.4 -.6 -6.6C.6 -9.8 3 -8.6 3.6 -5.4C5 -5.2 5.6 -7 6 -9.4L8.6 -9.8L8.4 -8.4L6.9 -8.2C6.8 -5 6 -3.4 4 -3.2L4.2 0H3.3L2.8 -3H-3L-3.4 0H-4.3L-4.4 -3Z', '#7a4320');
        });
      };
      cam(0.79, 0.9);
      cam(0.835, 0.9);
      cam(0.88, 0.9);
    },
    53(g) {
      const { W } = g;
      g.sky('#080d2c', '#1c2160', '#4a3a84', '#8a5a94');
      stars(g, 8, 170, 72, 4);
      moon(g, W * 0.22, 24, 7.5);
      g.peaks('m', 4, 66, 14, { top: '#3f3478', low: '#5c4488', per: 4 });
      const mesa = (x, y, w, h) => g.shape(`M${x - w} ${y}L${x - w * 0.72} ${y - h * 0.5}L${x - w * 0.6} ${y - h * 0.55}L${x - w * 0.52} ${y - h}H${x + w * 0.48}L${x + w * 0.56} ${y - h * 0.6}L${x + w * 0.7} ${y - h * 0.5}L${x + w} ${y}Z`, g.lin(x - w, 0, x + w, 0, ['#5a4488', '#3a2c6c', '#2a2058']));
      mesa(W * 0.84, 70, 34, 26);
      mesa(W * 0.64, 70, 17, 15);
      const q = (y, a, f, p) => (x) => y + a * sin(x * f + p);
      g.under(q(72, 5, 0.012, 1), g.v(66, 90, ['#5a4690', '#3a2c6c']));
      g.line(q(72, 5, 0.012, 1), 'rgba(200,190,255,.4)', 0.4);
      g.under(q(84, 5, 0.015, 3.4), g.v(78, 102, ['#3f3176', '#241a4c']));
      g.line(q(84, 5, 0.015, 3.4), 'rgba(190,180,250,.3)', 0.4);
      const cactus = (x, y, s) => g.at(x, y, 0, s, () => {
        const f = g.lin(-6, 0, 6, 0, ['#4a4488', '#221a4c']);
        g.shape('M-2 0V-24A2 2 0 0 1 2 -24V0Z', f);
        g.shape('M-2 -8H-5.4A2.2 2.2 0 0 1 -7.6 -10.4V-16.4A1.4 1.4 0 0 1 -4.8 -16.4V-11.2H-2Z', f);
        g.shape('M2 -11.4H4.8V-18.6A1.4 1.4 0 0 1 7.6 -18.6V-10.6A2.2 2.2 0 0 1 5.4 -8.4H2Z', f);
        g.shape('M-1 -1V-23M-6.6 -11V-16M5.8 -12V-18', null, 'rgba(190,185,255,.4)', 0.4);
      });
      cactus(W * 0.07, 86, 1.35);
      cactus(W * 0.93, 90, 1.1);
      cactus(W * 0.14, 82, 0.62);
      g.under(q(96, 3, 0.02, 0.5), '#1a1238');
    },
    43(g) {
      const { W } = g;
      g.sky('#050818', '#0f1c48', '#24407c', '#5a78a8');
      const asp = W / 100;
      g.field('mw', 380, 140, (u, v, o) => {
        const x = u * asp;
        const d = (v - 0.62 + x * 0.24) * 2.5 + 0.2 * n2(x * 2, v * 2, 3);
        const n = 0.5 + 0.5 * fbm2(x * 3.4, v * 4.4, 5, 5);
        const lane = smooth(0.02, 0.2, abs(d + 0.05 + 0.16 * fbm2(x * 3, v * 5, 9, 4)));
        const k = exp(-d * d * 5) * (0.25 + 0.95 * n * n) * (0.35 + 0.65 * lane);
        o[0] = lerp(120, 255, k); o[1] = lerp(130, 226, k); o[2] = lerp(226, 226, k);
        o[3] = 235 * clamp(k * 1.15);
      });
      stars(g, 4, 420, 84, 5);
      g.hills('a', 5, 84, 7, { top: '#16264e', low: '#0e1a3a', trees: { gap: 4, h: 10, color: '#14234a' } });
      const f = (x) => 93 - 3.4 * sin(x * 0.014 + 1);
      g.under(f, '#070d20');
      row(g, 9, f, 34, 9, '#070d20', sides(0.22, 0.78));
      // a tent, lit from inside
      const tx = W * 0.29;
      g.glow(tx, 87, 22, '#ffb35a', 0.65, 13);
      g.at(tx, f(tx) + 0.6, 0, 1, () => {
        g.shape('M-9 0L0 -11.4L9 0Z', g.rad(0, -2, 11, ['#ffe9a8', '#ffb24a', '#c8641f']));
        g.shape('M-2.6 0L0 -7.4L2.6 0Z', '#7a3412');
        g.shape('M-9 0L.7 -12.4M9 0L-.7 -12.4', null, '#2a1410', 0.4);
      });
    },
    44(g) {
      const { W } = g;
      const Y = 76;
      g.sky('#050e22', '#0b2440', '#12405a', '#0a2236');
      stars(g, 6, 160, 72, 4);
      const asp = W / 100;
      const C = [rgb('#4dffb4'), rgb('#38d8e8'), rgb('#a06bff'), rgb('#ff6bc0')];
      const sky = () => g.field('c', 330, 110, (u, v, o) => {
        const x = u * asp;
        let r = 0;
        let q = 0;
        let b = 0;
        for (let i = 0; i < 3; i++) {
          const y0 = 0.66 - i * 0.13 + 0.11 * sin(x * (1.35 + i * 0.35) + i * 2.3 + 0.6) + 0.045 * sin(x * 3.8 + i * 1.3);
          const d = y0 - v;
          const e = d > 0 ? exp(-d * 2.7) : exp(d * 30);
          const s = x + 0.12 * sin(x * 3 + i);
          const rib = 0.5 + 0.34 * n1(s * 12, i + 3) + 0.24 * n1(s * 31, i + 6) + 0.3 * n1(s * 2.4, i + 9);
          const k = e * max(0, rib) * (0.9 - i * 0.14);
          const h = clamp(d * 2.1) * (C.length - 1.001);
          const z = floor(h);
          r += lerp(C[z][0], C[z + 1][0], h - z) * k;
          q += lerp(C[z][1], C[z + 1][1], h - z) * k;
          b += lerp(C[z][2], C[z + 1][2], h - z) * k;
        }
        const m = max(r, q, b);
        o[0] = m ? (r / m) * 255 : 0; o[1] = m ? (q / m) * 255 : 0; o[2] = m ? (b / m) * 255 : 0; o[3] = min(250, m);
      }, { y: 0, h: Y });
      mirror(g, Y, () => {
        sky();
        mountain(g, W * 0.15, Y, 62, 25, ['#16384e', '#0c2438', '#0f2c40'], 4, 0.34);
        mountain(g, W * 0.86, Y, 70, 30, ['#16384e', '#0c2438', '#0f2c40'], 8, 0.34);
        g.peaks('p', 9, Y + 1, 10, { top: '#0c2234', low: '#0a1c2c', per: 6 });
        row(g, 4, () => Y, 11, 5, '#06131f', sides(0.24, 0.76));
      }, 0.6, 0.5);
      g.rect(g.v(Y, 100, [[0, '#8fffe0', 0.28], [0.06, '#0a2236', 0.1], [1, '#04101c', 0.6]]), Y);
    },
    45(g) {
      const { W } = g;
      g.sky('#f2f7e8', '#d5e8da', '#a8cabb', '#7fa898');
      g.glow(W * 0.62, 6, 90, '#fffdec', 1, 60);
      const L = [[52, 22, 6, '#b4d0c2'], [64, 30, 8, '#86b0a0'], [79, 40, 11, '#518576'], [98, 56, 17, '#23564a']];
      L.forEach(([y, h, gap, col], i) => {
        const f = (x) => y - 5 * sin(x * 0.012 + i * 2.1) - 2 * sin(x * 0.03 + i);
        g.under(f, g.v(y - 6, y + 26, [col, mix(col, '#d8eae0', 0.6 - i * 0.16)]));
        row(g, 5 + i * 4, f, h, gap, col, i === 3 ? sides(0.27, 0.73) : null);
        if (i < 3) g.clouds('f' + i, 7 + i * 3, y - 12, 34, { top: '#ffffff', low: '#e2efe8', off: i * 90, cover: 0.14, a: 0.8, squash: 3.4, edge: 0.7 });
        if (i === 1) g.rays(W * 0.62, -16, 140, 10, '#fffdea', 0.55, 0.12, 0.5);
      });
    },
    46(g) {
      const { W, c } = g;
      const Y = 82;
      g.rect(g.v(0, Y, ['#251a56', '#6a3480', '#d65a7c', '#ff9a6c', '#ffd090']), 0, Y + 1);
      g.stars(5, 34, 28);
      g.glow(W * 0.5, Y, W * 0.5, '#ffd89a', 0.75, 44);
      g.clouds('a', 7, 8, 34, { top: '#ff9e94', low: '#6a3484', cover: -0.05, a: 0.65, squash: 4 });
      moon(g, W * 0.14, 17, 4.6, 0.5);
      g.rect(g.v(Y, 100, ['#e88a78', '#7a3a7a', '#2a1c54']), Y);
      const blocks = (seed, h0, h1, w0, w1, col, lit) => {
        for (let x = -4, i = 0; x < W + 4; i++) {
          const w = w0 + (w1 - w0) * rnd(i, seed);
          const e = 0.55 + 0.6 * abs(x / W - 0.5) * 2; // lower in the middle
          const h = (h0 + (h1 - h0) * rnd(i, seed + 1) ** 1.3) * e;
          const y = Y - h;
          const t = floor(rnd(i, seed + 2) * 6);
          c.fillStyle = g.lin(x, 0, x + w, 0, [mix(col, '#ff9a80', 0.12), col]);
          c.fillRect(x, y, w + 0.2, h + 0.4);
          if (t === 0) g.shape([[x, y + 0.2], [x + w / 2, y - w * 0.7], [x + w, y + 0.2]], col);
          else if (t === 1) (c.fillRect(x + w * 0.2, y - 3, w * 0.6, 3.2), g.seg(x + w / 2, y - 3, x + w / 2, y - 10, col, 0.6));
          else if (t === 2) g.shape(`M${x} ${y + 0.2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + 0.2}Z`, col);
          else if (t === 3) g.shape([[x, y + 0.2], [x, y - w * 0.45], [x + w, y + 0.2]], col);
          if (lit) for (let b = y + 2.6; b < Y - 2.4; b += 3) for (let a = x + 1.5; a < x + w - 1.6; a += 2.5) if (rnd(round(a * 7 + b * 31), seed + 3) > 0.48) (c.fillStyle = rnd(round(a * 3 + b * 5), 9) > 0.3 ? '#ffdb8c' : '#ffb06c', c.fillRect(a, b, 1.2, 1.5));
          x += w + 0.35 + (rnd(i, seed + 4) > 0.7 ? 1.6 : 0);
        }
      };
      mirror(g, Y, () => {
        blocks(3, 18, 44, 6, 12, '#a8507e');
        blocks(11, 12, 50, 7, 14, '#5f2f6c');
        blocks(21, 9, 42, 9, 17, '#2a1a4c', true);
      }, 0.5, 0.42);
      g.rect(g.v(Y, 100, [[0, '#ffd8a8', 0.3], [0.1, '#2a1c54', 0], [1, '#1c1240', 0.6]]), Y);
      for (let i = 0; i < 26; i++) g.seg(rnd(i, 5) * W, Y + 2 + 15 * rnd(i, 6), rnd(i, 5) * W + 5 + 11 * rnd(i, 7), Y + 2 + 15 * rnd(i, 6), 'rgba(255,220,180,.24)', 0.4);
    },
    47(g) {
      const { W } = g;
      g.sky('#86b9f6', '#bcc8f8', '#f4c4e2', '#ffdcd0', '#fff0dc');
      g.glow(W * 0.78, 62, 90, '#fff4dc', 0.95);
      const cl = (k, s, y, h, top, low, off, cover) => g.clouds(k, s, y, h, { top, low, off, cover, a: 0.96, squash: 1.9, len: 470, edge: 0.2, dots: 520 });
      cl('a', 5, -4, 58, '#ffffff', '#c0b4ec', 40, -0.06);
      cl('b', 11, 22, 66, '#fff4f4', '#dba4d8', 210, 0.02);
      cl('c', 17, 52, 70, '#fffaf6', '#f0a8c8', 330, 0.2);
      g.birds(5, W * 0.45, 22, 1.7, '#7a6ab0');
    },
    48(g) {
      const { W } = g;
      g.sky('#6cc0f2', '#b4e2f8', '#f4fadc');
      g.glow(W * 0.78, 18, 60, '#fffbdc', 1);
      g.dot(W * 0.78, 18, 7.5, '#fffef0');
      g.clouds('a', 8, 2, 46, { top: '#ffffff', low: '#c4e2f0', cover: 0, squash: 2.2, len: 460, edge: 0.2, dots: 420 });
      const H = [[56, 7, 0.013, 1, '#bce08c', '#94ca6e'], [68, 9, 0.0115, 3.6, '#98d468', '#68b050'], [82, 10, 0.0105, 5.4, '#74c050', '#409a44'], [98, 9, 0.012, 1.6, '#4fa846', '#237a3a']];
      const f = H.map(([y, a, q, p]) => (x) => y + a * sin(x * q + p) + a * 0.25 * sin(x * q * 2.4 + p));
      const tree = (x, y, s, C) => {
        g.rect('#7a5234', y - 5 * s, y + 0.5, x - 0.5 * s + 1, x + 0.5 * s - 1);
        g.dot(x, y - 8 * s, 4.6 * s, C[1]);
        g.dot(x - 2.6 * s, y - 6 * s, 3.2 * s, C[1]);
        g.dot(x + 2.7 * s, y - 6.2 * s, 3.2 * s, C[1]);
        g.dot(x - 1 * s, y - 8.8 * s, 3.2 * s, C[0]);
        g.dot(x - 2.8 * s, y - 6.8 * s, 1.9 * s, C[0]);
      };
      H.forEach(([y, a, , , hi, lo], i) => {
        g.under(f[i], g.v(y - a, y + 22, [mix(hi, '#f4ffc8', 0.32), hi, lo]));
        g.line(f[i], 'rgba(250,255,214,.6)', 0.45);
        if (i === 1) {
          // mown rows
          for (let k = 1; k < 8; k++) g.line((x) => f[1](x) + k * 2.6 + k * 0.8 * sin(x * 0.02 + k * 0.2), k % 2 ? 'rgba(74,150,64,.28)' : 'rgba(236,255,190,.24)', 1);
          for (const u of [0.1, 0.135, 0.17, 0.62, 0.65]) tree(u * W, f[1](u * W) + 0.6, 0.62, ['#7ec45c', '#4d9a4a']);
        }
        if (i === 2) {
          const x = W * 0.86;
          g.at(x, f[2](x) + 1.4, 0, 1, () => {
            g.rect('#fff6e4', -10, 1, -7, 6);
            g.rect('#e4d4c0', -10, 1, 7, 12);
            g.shape('M-9.4 -9.4L-1 -17.4L8 -9.4Z', '#d8583f');
            g.shape('M-1 -17.4L11 -17.4L16 -9.4H8Z', '#b8452f');
            g.rect('#8a5a3c', -6, 1, -1.4, 0.4);
            g.rect('#8fc8e4', -7, -4, -4.8, -3.6);
            g.rect('#8fc8e4', -7, -4, 4, 5);
          });
          for (const [u, s] of [[0.08, 1.35], [0.15, 1], [0.79, 1.05], [0.95, 1.2]]) tree(u * W, f[2](u * W) + 1, s, ['#5fb04e', '#2f8040']);
        }
      });
      for (let i = 0; i < W / 5; i++) {
        const x = rnd(i, 3) * W;
        const y = f[3](x) + 2 + 9 * rnd(i, 4);
        g.dot(x, y, 0.7, ['#ffffff', '#ffe06a', '#ff9ab4'][i % 3]);
      }
      g.birds(4, W * 0.34, 24, 1.6, '#4a7a94');
    },
    49(g) {
      const { W } = g;
      const Y = 60;
      const x = W * 0.5;
      g.rect(g.v(0, Y, ['#3a2a70', '#9a4684', '#f0686a', '#ffa862', '#ffe09a']), 0, Y + 1);
      g.glow(x, Y - 8, W * 0.42, '#fff0b4', 0.95, 62);
      g.clouds('a', 21, 4, 40, { top: '#ffb494', low: '#8a4488', cover: 0, a: 0.85, squash: 3.6 });
      g.dot(x, Y - 7, 17, g.v(Y - 24, Y + 8, ['#fffbe0', '#ffe48a', '#ffb85c']));
      g.clouds('b', 25, 30, 22, { top: '#ffd2a0', low: '#d8607c', off: 160, cover: -0.03, a: 0.9, squash: 5 });
      g.water(Y, '#f8946a', '#3a2464', { glint: '#ffe0b4', ga: 0.55, n: 120, sun: x, sc: '#fff2b8', sw: 30, sa: 0.95 });
      const boat = (bx, by, s, a = 1) => g.at(bx, by, 0, s, () => {
        g.shape('M-9 0H10Q8 5 3 5H-4Q-8 4 -9 0Z', '#3a1c48');
        g.seg(0, 0, 0, -22, '#3a1c48', 0.6);
        g.shape('M.8 -21.4Q9 -11 8.6 -1.6H.8Z', '#5c2c5c');
        g.shape('M-.8 -19Q-7 -9 -7 -1.6H-.8Z', '#7a3c68');
      }, s * a);
      g.a(0.3, () => boat(W * 0.82, Y + 14.4, 1, -0.6));
      boat(W * 0.82, Y + 9, 1);
      g.birds(5, W * 0.2, 28, 2, '#4a2458');
    },
    50(g) {
      const { W } = g;
      g.sky('#4f9be4', '#a4d0f4', '#eaf4fa');
      g.glow(W * 0.62, 10, 60, '#ffffff', 0.9);
      g.clouds('a', 15, 0, 40, { top: '#ffffff', low: '#c0d8ee', cover: -0.02, squash: 2.8 });
      mountain(g, W * 0.48, 82, 82, 46, ['#a4bcdc', '#7f9cc4', '#c4d4e6'], 12, 0.5);
      mountain(g, W * 0.17, 88, 84, 74, ['#7f9cc8', '#4a6a9e', '#93accc'], 3, 0.5);
      mountain(g, W * 0.84, 90, 92, 80, ['#7a98c6', '#44659a', '#8ea8ca'], 7, 0.5);
      g.clouds('f', 5, 62, 28, { top: '#ffffff', low: '#dfeaf4', cover: 0.1, a: 0.85, squash: 4, edge: 0.6 });
      const f = (x) => 92 - 4 * sin(x * 0.015 + 1);
      row(g, 3, (x) => f(x) - 3, 20, 5, '#4a7f8c', null);
      g.under(f, g.v(86, 102, ['#2f6470', '#173f4c']));
      row(g, 8, f, 34, 9, '#1f4e5c', sides(0.3, 0.7));
    },
    51(g) {
      const { W } = g;
      g.rect(g.lin(0, 0, W, 100, ['#080a26', '#1c1a52', '#3a2460', '#0e0a26']));
      g.clouds('n', 7, 0, 100, { top: '#8a5ad0', low: '#2a3a94', cover: 0.02, a: 0.45, squash: 1.6, edge: 0.9 });
      stars(g, 9, 200, 100, 5);
      const X = W * 0.8;
      const Y = 45;
      const R = 27;
      const band = (r0, r1, col, a) => {
        const c = g.c;
        c.fillStyle = rgba(col, a);
        c.beginPath();
        c.ellipse(0, 0, r1, r1 * 0.24, 0, 0, TAU);
        c.ellipse(0, 0, r0, r0 * 0.24, 0, 0, TAU, true);
        c.fill();
      };
      const rings = () => g.at(X, Y, -0.34, 1, () => {
        band(R * 1.32, R * 1.5, '#e8c8a0', 0.65);
        band(R * 1.53, R * 1.78, '#fbe4bc', 0.92);
        band(R * 1.81, R * 1.86, '#d8a87c', 0.6);
        band(R * 1.89, R * 2.08, '#f0c898', 0.75);
      });
      const half = (y0, y1, fn) => {
        const c = g.c;
        c.save();
        c.translate(X, Y);
        c.rotate(-0.34);
        c.beginPath();
        c.rect(-90, y0, 180, y1 - y0);
        c.rotate(0.34);
        c.translate(-X, -Y);
        c.clip();
        fn();
        c.restore();
      };
      g.glow(X, Y, 66, '#ffb27a', 0.4);
      half(-60, 0, rings);
      const c = g.c;
      c.save();
      c.beginPath();
      c.arc(X, Y, R, 0, TAU);
      c.clip();
      g.at(X, Y, -0.34, 1, () => {
        const C = ['#f8d8a8', '#eab07c', '#f4c690', '#d08a5c', '#f0ba84', '#fbe0b4', '#d8925f', '#c07850', '#e8aa78', '#f4cc98'];
        g.rect(g.v(-R, R, C), -R, R, -R - 2, R + 2);
        for (let i = 0; i < 16; i++) {
          const y = -R + (i / 16) * R * 2;
          g.c.fillStyle = rgba(i % 2 ? '#fff0d0' : '#a85a38', 0.22);
          g.c.beginPath();
          for (let x = -R; x <= R; x += 1.5) g.c.lineTo(x, y + 0.9 * sin(x * 0.3 + i * 2) + 0.5 * sin(x * 0.7 + i));
          for (let x = R; x >= -R; x -= 1.5) g.c.lineTo(x, y + 1.7 + 0.8 * sin(x * 0.24 + i * 3));
          g.c.fill();
        }
        g.oval(9, 8, 5, 2.4, '#c06a48');
        g.oval(9, 8, 3.4, 1.5, '#e09a70');
        g.oval(0, -5, R * 1.1, 3.4, 'rgba(90,40,50,.28)');
      });
      g.dot(X, Y, R + 1, g.rad(X - 10, Y - 12, R * 2, [[0, '#ffffff', 0.32], [0.35, '#ffffff', 0], [0.6, '#1a0a30', 0.3], [1, '#0c0620', 0.95]]));
      c.restore();
      half(0, 60, rings);
      const ball = (x, y, r, C) => (g.glow(x, y, r * 2.6, C[0], 0.35), g.dot(x, y, r, g.rad(x - r * 0.4, y - r * 0.4, r * 1.7, C)));
      ball(W * 0.17, 42, 13, ['#c4f0ff', '#58a4e0', '#23418f', '#0c1440']);
      g.dot(W * 0.17 - 4, 38, 2.4, 'rgba(255,255,255,.14)');
      g.dot(W * 0.17 + 3, 46, 3.2, 'rgba(12,24,80,.2)');
      ball(W * 0.29, 20, 4, ['#ffe6d0', '#d89a7a', '#5a2c4a']);
      ball(W * 0.56, 18, 2.6, ['#ffffff', '#b4b4d8', '#3a3464']);
    },
    55(g) {
      const { W } = g;
      g.rect('#070618');
      const asp = W / 100;
      const C = ['#0a0820', '#2a1a6a', '#7a2f9c', '#e0508f', '#ffa47a', '#fff2dc'].map(rgb);
      const T = ['#0a1230', '#17507f', '#38b4c0'].map(rgb);
      g.field('n', 420, 154, (u, v, o) => {
        const x = u * asp;
        const a = fbm2(x * 1.5, v * 1.9, 4, 5);
        const b = fbm2(x * 1.7 + 4 + a * 1.4, v * 2.1 + a, 8, 5);
        const d = fbm2(x * 3.2 + b * 1.6, v * 3.6 - a, 12, 5);
        let k = clamp(0.4 + 0.75 * b + 0.42 * d - 0.42 * abs(v - 0.46) * 2);
        const dust = smooth(-0.3, 0.12, fbm2(x * 2.6 + 9 + a, v * 3.2, 15, 5));
        k *= 0.42 + 0.58 * dust;
        const q = k * (C.length - 1.001);
        const i = floor(q);
        const f = q - i;
        const w = clamp(0.5 + a * 1.1 + (0.5 - u) * 0.5) * (1 - k);
        const z = clamp(k * 2.4) * (T.length - 1.001);
        const j = floor(z);
        for (let p = 0; p < 3; p++) o[p] = lerp(lerp(C[i][p], C[i + 1][p], f), lerp(T[j][p], T[j + 1][p], z - j), clamp(w * 1.15));
      });
      stars(g, 14, 300, 100, 2);
      for (let i = 0; i < 4; i++) {
        const x = rnd(i, 3) * W;
        const y = 8 + rnd(i, 4) * 80;
        g.glow(x, y, 8, '#d8e4ff', 0.6);
        g.spark(x, y, 4.4, '#ffffff', 0.95);
      }
    },
  });

  // ------------------------------------------------------------ textures ---

  /** Veins across a stone: [step, main color, thin color, gold color, strength]. */
  function veins(g, step, C, w = 1) {
    const { W, c } = g;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const one = (k, x0, lean, wide, col, width, a) => {
      const X = (y) => x0 + (y - 50) * lean + wide * (1.2 * n1(y * 0.026, k) + 0.45 * n1(y * 0.08, k + 3) + 0.16 * n1(y * 0.23, k + 5) + 0.05 * n1(y * 0.7, k + 6));
      for (const [m, q] of [[9, 0.05], [4, 0.12], [1, 1]])
        for (let y = -4; y < 104; y += 1.5) {
          const z = clamp(0.5 + 0.85 * n1(y * 0.05, k + 8), 0.05, 1);
          c.strokeStyle = rgba(col, a * q * (0.25 + 0.75 * z));
          c.lineWidth = width * m * z + 0.1;
          c.beginPath();
          c.moveTo(X(y), y);
          c.lineTo(X(y + 0.8), y + 0.8);
          c.lineTo(X(y + 1.7), y + 1.7);
          c.stroke();
        }
      return X;
    };
    const n = Math.ceil(W / step) + 3;
    for (let i = 0; i < n; i++) {
      const x = (i - 1) * step + 16 * (rnd(i, 3) - 0.5);
      one(i * 11, x, -1.05, 19, C[0], 0.9 * w, 0.8);
      one(i * 11 + 4, x + step * 0.3, -0.62, 15, C[1], 0.4 * w, 0.65);
      one(i * 11 + 5, x + step * 0.62, -1.5, 13, C[1], 0.28 * w, 0.6);
      if (C[2] && i % 2) one(i * 11 + 7, x + 5, -1.1, 17, C[2], 0.75 * w, 0.95);
    }
  }
  const small = (g, a, b) => (g.small ? a : b);

  B.draw({
    220(g) {
      const { W } = g;
      const asp = W / 100;
      g.field('m', small(g, 120, 300), small(g, 44, 110), (u, v, o) => {
        const x = u * asp * 1.2 + v;
        const a = fbm2(x * 1.3, v * 2 - x * 0.6, 3, 4);
        const q = clamp(0.36 + 0.9 * a) ** 1.3;
        o[0] = lerp(254, 206, q); o[1] = lerp(253, 207, q); o[2] = lerp(251, 214, q);
      });
      veins(g, 46, ['#7f8496', '#a2a6b4', '#c99a45']);
      g.rect(g.lin(0, 0, W, 100, [[0, '#ffffff', 0.5], [0.45, '#ffffff', 0], [1, '#ffffff', 0.18]]));
    },
    221(g) {
      const { W } = g;
      const asp = W / 100;
      g.field('m', small(g, 120, 300), small(g, 44, 110), (u, v, o) => {
        const x = u * asp * 1.2 + v;
        const q = clamp(0.3 + 0.9 * fbm2(x * 1.3, v * 2 - x * 0.6, 7, 4)) ** 1.5;
        o[0] = lerp(12, 62, q); o[1] = lerp(12, 64, q); o[2] = lerp(16, 74, q);
      });
      veins(g, 50, ['#d8a550', '#7c7f8c', '#fbe2a0'], 0.95);
      g.rect(g.lin(0, 0, W, 100, [[0, '#ffffff', 0.12], [0.4, '#ffffff', 0], [1, '#000000', 0.25]]));
    },
    222(g) {
      const { W } = g;
      const asp = W / 100;
      g.field('c', small(g, 160, 520), small(g, 58, 190), (u, v, o) => {
        const x = u * asp;
        const q = 196 + 20 * fbm2(x * 2.2, v * 2.2, 3, 4) + 9 * n2(x * 38, v * 38, 5) + 5 * n2(x * 90, v * 90, 6) + 14 * (0.5 - v);
        o[0] = q; o[1] = q + 1.5; o[2] = q + 3;
      });
      for (let i = 0; i < W / 3; i++) {
        const r = 0.18 + 0.55 * rnd(i, 5) ** 3;
        const x = rnd(i, 3) * W;
        const y = rnd(i, 4) * 100;
        g.oval(x, y, r * 1.3, r, 'rgba(90,94,100,.6)', rnd(i, 6) * 3);
        g.oval(x + 0.12, y + r * 0.5, r, r * 0.4, 'rgba(255,255,255,.35)');
      }
      // cast in panels: joints and tie holes
      const p = 74;
      for (let x = (W / 2) % p; x < W; x += p) (g.seg(x, -1, x, 101, 'rgba(84,88,94,.55)', 0.55), g.seg(x + 0.55, -1, x + 0.55, 101, 'rgba(255,255,255,.5)', 0.35));
      g.seg(-1, 52, W + 1, 52, 'rgba(84,88,94,.55)', 0.55);
      g.seg(-1, 52.55, W + 1, 52.55, 'rgba(255,255,255,.5)', 0.35);
      for (let x = ((W / 2) % p) - p; x < W; x += p) for (const a of [13, p - 13]) for (const y of [15, 38, 66, 89]) (g.dot(x + a, y, 1.6, g.v(y - 1.6, y + 1.6, ['#6a6e74', '#9a9ea4'])), g.ring(x + a, y + 0.25, 1.7, 'rgba(255,255,255,.4)', 0.25));
    },
    223(g) {
      const { W, c } = g;
      g.rect(g.lin(0, 0, W, 100, ['#f4ecdf', '#eadfcc', '#dccdb4']));
      const s = small(g, 1.7, 0.95);
      const thread = (n, across) => {
        for (let i = 0; i < n; i++) {
          const p = i * s;
          const l = rnd(i, across ? 3 : 4);
          c.strokeStyle = l > 0.5 ? rgba('#ffffff', 0.12 + 0.36 * (l - 0.5)) : rgba('#8f774f', 0.08 + 0.3 * (0.5 - l));
          c.lineWidth = s * (0.5 + 0.35 * rnd(i, 7));
          c.setLineDash([s * 1.05, s * 0.95]);
          c.lineDashOffset = (i % 2) * s;
          c.beginPath();
          if (across) (c.moveTo(0, p), c.lineTo(W, p));
          else (c.moveTo(p, 0), c.lineTo(p, 100));
          c.stroke();
        }
      };
      c.lineCap = 'butt';
      thread(100 / s + 1, true);
      thread(W / s + 1, false);
      c.setLineDash([]);
      // thicker threads here and there
      for (let i = 0; i < 60; i++) {
        const a = rnd(i, 13) * W;
        const b = rnd(i, 14) * 100;
        const L = 6 + 22 * rnd(i, 15);
        i % 2 ? g.seg(a, b, a + L, b, 'rgba(146,120,78,.22)', 0.5) : g.seg(a, b, a, b + L * 0.7, 'rgba(255,255,255,.45)', 0.5);
      }
      g.rect(g.lin(0, 0, W, 100, [[0, '#ffffff', 0.25], [0.5, '#ffffff', 0], [1, '#8a6c3c', 0.12]]));
    },
    224(g) {
      const { W, c } = g;
      g.rect('#0e0f12');
      const s = 4.6;
      for (let j = 0; j < 100 / s + 1; j++)
        for (let i = 0; i < W / s + 1; i++) {
          const k = mod(i + j, 4);
          const x = i * s;
          const y = j * s;
          const up = k < 2;
          const sh = 0.5 + 0.5 * sin(x * 0.018 - y * 0.03 + 1.2);
          c.fillStyle = up ? g.lin(x, 0, x + s, 0, [mix('#1a1c20', '#5a5e68', sh * 0.6), mix('#2c2f35', '#8a909c', sh * 0.7), mix('#15161a', '#43474f', sh * 0.6)]) : g.lin(0, y, 0, y + s, ['#121316', mix('#202227', '#50545e', (1 - sh) * 0.6), '#0d0e10']);
          c.fillRect(x, y, s + 0.06, s + 0.06);
          c.fillStyle = 'rgba(255,255,255,.045)';
          for (let q = 1; q < 4; q++) up ? c.fillRect(x + (q * s) / 4, y, 0.18, s) : c.fillRect(x, y + (q * s) / 4, s, 0.18);
        }
      g.rect(g.lin(0, 0, W, 90, [[0, '#ffffff', 0.1], [0.3, '#ffffff', 0], [0.52, '#ffffff', 0.16], [0.62, '#ffffff', 0], [1, '#000000', 0.35]]));
    },
    225(g) {
      const { W } = g;
      g.rect('#f7f2e9');
      const C = ['#e0785a', '#2f6f7a', '#f0b454', '#8fb09a', '#d8a8a0', '#3f4a68', '#c4b49c', '#ffffff'];
      const put = [];
      for (let i = 0, n = 0; i < 6000 && n < W * 1.05; i++) {
        const big = n < W / 11;
        const r = big ? 4 + 4 * rnd(i, 5) : n < W / 3 ? 1.7 + 1.7 * rnd(i, 5) : 0.4 + 0.8 * rnd(i, 5);
        const x = rnd(i, 3) * (W + 10) - 5;
        const y = rnd(i, 4) * 108 - 4;
        if (put.some(([a, b, q]) => (a - x) ** 2 + (b - y) ** 2 < (q + r + (big ? 1.8 : 0.7)) ** 2)) continue;
        put.push([x, y, r]);
        n++;
        // a broken chip: straight sides, no two alike
        const k = 5 + floor(rnd(i, 6) * 3);
        const m0 = rnd(i, 7) * TAU;
        const p = [];
        for (let q = 0; q < k; q++) {
          const m = m0 + ((q + 0.6 * (rnd(i * 9 + q, 8) - 0.5)) / k) * TAU;
          const e = r * (0.72 + 0.4 * rnd(i * 9 + q, 9));
          p.push([x + cos(m) * e * 1.15, y + sin(m) * e * 0.92]);
        }
        const col = C[floor(rnd(i, 10) * C.length)];
        g.shape(p, g.lin(x - r, y - r, x + r, y + r, [mix(col, '#ffffff', 0.18), mix(col, '#3a2a20', 0.06)]), rgba(mix(col, '#5a4636', 0.3), 0.35), 0.18);
      }
      g.rect(g.lin(0, 0, W, 100, [[0, '#ffffff', 0.28], [0.4, '#ffffff', 0], [1, '#a08a68', 0.1]]));
    },
    226(g) {
      const { W } = g;
      const asp = W / 100;
      const n = 5;
      const C = ['#6a3a1c', '#8f5630', '#b57a48', '#d29c68'].map(rgb);
      g.field('w', small(g, 200, 620), small(g, 74, 226), (u, v, o) => {
        const j = floor(v * n);
        const y = v * n - j;
        const x = u * asp + j * 3.7;
        // rings cut along: long stretched waves round a knot
        const kx = 1.1 + 2.2 * rnd(j, 5);
        const ky = 0.3 + 0.4 * rnd(j, 6);
        const d = hypot((mod(x, 3.6) - kx) * 0.55, (y - ky) * 0.62);
        const r = y * 1.15 + 0.22 * fbm2(x * 0.75, y * 1.4 + j * 5, 3, 3) + 0.42 * exp(-d * 7) + rnd(j, 8);
        const ring = 0.5 + 0.5 * sin(r * 32);
        const fine = n2(x * 5, v * 210, 9) * 0.5 + n2(x * 14, v * 420, 7) * 0.3;
        const q = clamp(0.5 + 0.26 * (ring ** 2 - 0.4) + 0.15 * fine + 0.24 * (rnd(j, 9) - 0.5) - 0.42 * exp(-d * 26)) * (C.length - 1.001);
        const i = floor(q);
        for (let p = 0; p < 3; p++) o[p] = lerp(C[i][p], C[i + 1][p], q - i);
      });
      for (let j = 0; j <= n; j++) {
        const y = (j * 100) / n;
        g.rect('rgba(40,18,6,.75)', y - 0.35, y + 0.35);
        g.rect('rgba(255,226,180,.3)', y + 0.35, y + 0.65);
        for (let x = 40 + rnd(j, 3) * 90; x < W; x += 120 + 80 * rnd(j, 4)) (g.seg(x, y + 0.6, x, y + 100 / n - 0.6, 'rgba(40,18,6,.7)', 0.5), g.seg(x + 0.5, y + 0.8, x + 0.5, y + 100 / n - 0.8, 'rgba(255,226,180,.25)', 0.3));
      }
      g.rect(g.lin(0, 0, W, 100, [[0, '#ffe8c0', 0.2], [0.45, '#ffe8c0', 0], [1, '#2a1004', 0.28]]));
    },
    227(g) {
      const { W } = g;
      const asp = W / 100;
      g.field('b', small(g, 200, 640), small(g, 76, 236), (u, v, o) => {
        const x = u * asp;
        const s = 9 * n2(x * 1.6, v * 150, 3) + 7 * n2(x * 4, v * 320, 5) + 5 * n2(x * 0.7, v * 60, 7);
        const l = 196 + 38 * cos((u - 0.3) * 6.2 + 0.4 * sin(v * 2)) + 12 * (0.5 - v) + s;
        o[0] = l - 2; o[1] = l; o[2] = l + 4;
      });
      for (const x of [7, W - 7]) for (const y of [9, 91]) {
        g.dot(x + 0.3, y + 0.5, 2.9, 'rgba(50,56,66,.4)');
        g.dot(x, y, 2.7, g.lin(x - 2, y - 2, x + 2, y + 2, ['#ffffff', '#b4bac2', '#7f868f']));
        g.seg(x - 1.6, y + 0.9, x + 1.6, y - 0.9, '#5a616b', 0.6);
      }
    },
  });

  // ------------------------------------------------------------ patterns ---

  /** A field of color with light falling from one corner, under a pattern. */
  const base = (g, ...stops) => g.rect(g.lin(0, 0, g.W, 100, stops));
  const sheen = (g, a = 0.16, b = 0.16) => g.rect(g.lin(0, 0, g.W, 100, [[0, '#ffffff', a], [0.45, '#ffffff', 0], [1, '#000000', b]]));
  const dots = (g, list, fill) => {
    const c = g.c;
    c.fillStyle = fill;
    c.beginPath();
    for (const [x, y, r] of list) (c.moveTo(x + r, y), c.arc(x, y, r, 0, TAU));
    c.fill();
  };

  B.draw({
    60(g) {
      const { W } = g;
      base(g, '#3f5ce8', '#6a4fe0', '#a44ad0');
      const s = 11;
      const p = [];
      const q = [];
      for (let j = 0; j < 100 / (s / 2) + 1; j++) for (let i = 0; i < W / s + 1; i++) (j % 2 ? p : q).push([i * s + (j % 2) * s * 0.5, j * s * 0.5, j % 2 ? 1.05 : 2.1]);
      dots(g, q, 'rgba(255,255,255,.26)');
      dots(g, p, 'rgba(255,255,255,.5)');
      sheen(g, 0.1);
    },
    61(g) {
      const { W } = g;
      base(g, '#e03f78', '#ff7a78', '#ffae7a');
      const w = [9, 3, 1.4, 3];
      for (let x = -110, i = 0; x < W + 10; i++) {
        const k = i % 4;
        g.shape([[x + 104, -2], [x + 104 + w[k], -2], [x + w[k], 102], [x, 102]], ['rgba(255,255,255,.2)', 'rgba(150,16,80,.16)', 'rgba(255,255,255,.6)', 'rgba(150,16,80,.16)'][k]);
        x += w[k] + (k === 0 ? 3 : k === 3 ? 9 : 2.4);
      }
      sheen(g, 0.1, 0.1);
    },
    62(g) {
      const { W, c } = g;
      base(g, '#1b4f9e', '#164488', '#103468');
      const grid = (s, a, w) => {
        c.strokeStyle = `rgba(190,220,255,${a})`;
        c.lineWidth = w;
        c.beginPath();
        for (let x = (W / 2) % s; x < W; x += s) (c.moveTo(x, 0), c.lineTo(x, 100));
        for (let y = 50 % s; y < 100; y += s) (c.moveTo(0, y), c.lineTo(W, y));
        c.stroke();
      };
      grid(4, 0.13, 0.2);
      grid(20, 0.3, 0.3);
      const L = 'rgba(236,246,255,.92)';
      const D = 'rgba(200,226,255,.7)';
      // a house drawn to measure
      const x = W * 0.05;
      g.shape(`M${x + 4} 82V46L${x + 27} 26L${x + 50} 46V82Z`, null, L, 0.8);
      g.shape(`M${x} 49.5L${x + 27} 26L${x + 54} 49.5`, null, L, 0.8);
      g.shape(`M${x + 21} 82V62h12V82M${x + 27} 62V82M${x + 10} 56h7v8h-7zM${x + 37} 56h7v8h-7zM${x + 13.5} 56v8M${x + 40.5} 56v8M${x + 10} 60h7M${x + 37} 60h7`, null, L, 0.5);
      g.ring(x + 27, 44, 4.6, L, 0.5);
      g.shape(`M${x + 38} 35.6V27h5v13`, null, L, 0.6);
      const dim = (a, b, y) => (g.seg(a, y, b, y, D, 0.35), g.shape(`M${a} ${y - 1.6}v3.2M${b} ${y - 1.6}v3.2M${a + 2} ${y - 1}L${a} ${y}L${a + 2} ${y + 1}M${b - 2} ${y - 1}L${b} ${y}L${b - 2} ${y + 1}`, null, D, 0.35));
      dim(x + 4, x + 50, 88);
      // and a gear with its circles
      const X = W * 0.86;
      const Y = 46;
      let p = '';
      for (let i = 0; i < 48; i++) {
        const m = (floor(i / 4) * TAU) / 12 + [-0.17, -0.1, 0.1, 0.17][i % 4];
        const r = i % 4 === 1 || i % 4 === 2 ? 27 : 22;
        p += (i ? 'L' : 'M') + (X + cos(m) * r).toFixed(2) + ' ' + (Y + sin(m) * r).toFixed(2);
      }
      g.shape(p + 'Z', null, L, 0.8);
      g.ring(X, Y, 8, L, 0.7);
      g.ring(X, Y, 15.5, L, 0.4);
      c.setLineDash([3, 1.2, 0.6, 1.2]);
      g.ring(X, Y, 24.5, D, 0.3);
      c.lineCap = 'butt';
      c.strokeStyle = D;
      c.lineWidth = 0.3;
      c.beginPath();
      c.moveTo(X - 33, Y);
      c.lineTo(X + 33, Y);
      c.moveTo(X, Y - 33);
      c.lineTo(X, Y + 33);
      c.stroke();
      c.setLineDash([]);
      dim(X - 27, X + 27, 84);
      g.ring(W * 0.5, 22, 11, D, 0.35);
      g.shape(`M${W * 0.5} 8V36M${W * 0.5 - 14} 22h28M${W * 0.5} 11l11 11M${W * 0.5 - 11} 22l11 11`, null, D, 0.3);
    },
    63(g) {
      const { W } = g;
      base(g, '#23b0a4', '#2288b0', '#2160a8');
      for (let j = 0; j < 14; j++) {
        const f = (x) => j * 8.4 - 3 + 3.2 * sin(x * 0.155 + (j % 2) * PI);
        g.under(f, `rgba(255,255,255,${j % 2 ? 0.05 : 0.02})`, (x) => f(x) + 30);
        g.line(f, `rgba(255,255,255,${j % 2 ? 0.62 : 0.3})`, j % 2 ? 1 : 0.6, -2, W + 2, 1.5);
      }
      sheen(g, 0.1);
    },
    64(g) {
      const { W } = g;
      base(g, '#ffd968', '#fbbd48', '#f0982c');
      const R = 11;
      const w = R * sqrt(3);
      const hex = (x, y, r) => Array.from({ length: 6 }, (_, i) => [x + sin((i * PI) / 3) * r, y - cos((i * PI) / 3) * r]);
      for (let j = -1; j < 8; j++)
        for (let i = -1; i < W / w + 1; i++) {
          const x = i * w + (j % 2 ? w / 2 : 0);
          const y = j * R * 1.5 + 4;
          const k = rnd(i * 13 + j, 5);
          g.shape(hex(x, y, R * 0.94), g.v(y - R, y + R, k > 0.72 ? ['rgba(255,250,220,.75)', 'rgba(255,240,180,.35)'] : k < 0.22 ? ['rgba(214,118,20,.5)', 'rgba(230,140,30,.3)'] : ['rgba(255,255,255,.24)', 'rgba(255,255,255,.04)']));
          g.shape(hex(x, y, R * 0.94), null, 'rgba(255,252,232,.75)', 0.5);
        }
    },
    65(g) {
      const { W } = g;
      const s = 13;
      const w = s * sqrt(3);
      for (let j = -1; j < 100 / (s * 1.5) + 1; j++)
        for (let i = -1; i < W / w + 1; i++) {
          const x = i * w + (j % 2 ? w / 2 : 0);
          const y = j * s * 1.5 + s;
          const u = clamp(x / W);
          const T = along(['#8f9cff', '#a48aff', '#d09aff'], u);
          const L = along(['#4f5fe0', '#6a4fe0', '#9a55dc'], u);
          const R = along(['#2c38a8', '#40289e', '#64309c'], u);
          g.shape([[x, y - s], [x + w / 2, y - s / 2], [x, y], [x - w / 2, y - s / 2]], g.v(y - s, y, [mix(T, '#ffffff', 0.3), T]), T, 0.15);
          g.shape([[x - w / 2, y - s / 2], [x, y], [x, y + s], [x - w / 2, y + s / 2]], g.v(y - s / 2, y + s, [L, mix(L, '#1c1c70', 0.22)]), L, 0.15);
          g.shape([[x, y], [x + w / 2, y - s / 2], [x + w / 2, y + s / 2], [x, y + s]], g.v(y - s / 2, y + s, [R, mix(R, '#0c0c40', 0.25)]), R, 0.15);
        }
      sheen(g, 0.08, 0.1);
    },
    66(g) {
      const { W, c } = g;
      base(g, '#0c3038', '#1c5c5c', '#2f8a74');
      // height lines through a real relief (marching squares)
      const s = small(g, 2.4, 1.4);
      const nx = Math.ceil(W / s) + 1;
      const ny = Math.ceil(100 / s) + 1;
      const H = [];
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) H.push(fbm2(i * s * 0.0165 + 3, j * s * 0.0195, 4, 3) + 0.24 * sin(i * s * 0.018));
      const at = (i, j) => H[j * (nx + 1) + i];
      for (let q = -13; q < 14; q++) {
        const h = q * 0.075;
        c.strokeStyle = q % 4 === 0 ? 'rgba(226,255,238,.8)' : 'rgba(206,248,228,.36)';
        c.lineWidth = q % 4 === 0 ? 0.65 : 0.35;
        c.lineCap = 'round';
        c.beginPath();
        for (let j = 0; j < ny; j++)
          for (let i = 0; i < nx; i++) {
            const a = at(i, j);
            const b = at(i + 1, j);
            const d = at(i + 1, j + 1);
            const e = at(i, j + 1);
            const P = [];
            if (a > h !== b > h) P.push([i + (h - a) / (b - a), j]);
            if (b > h !== d > h) P.push([i + 1, j + (h - b) / (d - b)]);
            if (e > h !== d > h) P.push([i + (h - e) / (d - e), j + 1]);
            if (a > h !== e > h) P.push([i, j + (h - a) / (e - a)]);
            for (let k = 0; k + 1 < P.length; k += 2) (c.moveTo(P[k][0] * s, P[k][1] * s), c.lineTo(P[k + 1][0] * s, P[k + 1][1] * s));
          }
        c.stroke();
      }
      sheen(g, 0.08);
    },
    67(g) {
      const { W } = g;
      const R = 12.5;
      base(g, '#123a70', '#1f5a98', '#2f7cb8');
      for (let j = 0; j < 100 / (R * 0.5) + 3; j++)
        for (let i = -1; i < W / (R * 2) + 1; i++) {
          const x = i * R * 2 + (j % 2 ? R : 0);
          const y = j * R * 0.5;
          const u = clamp(x / W);
          const D = along(['#143c74', '#1c5490', '#2a74b0'], u);
          for (const [q, col] of [[1, '#eaf6ff'], [0.92, D], [0.74, '#cfe8fb'], [0.66, mix(D, '#ffffff', 0.1)], [0.48, '#cfe8fb'], [0.4, D], [0.2, '#eaf6ff']]) g.dot(x, y, R * q, col);
        }
      g.rect(g.lin(0, 0, W, 100, [[0, '#0c2c5c', 0.25], [0.5, '#0c2c5c', 0.08], [1, '#0c2c5c', 0.3]]));
    },
    68(g) {
      const { W } = g;
      const C = ['#e2456e', '#f0607a', '#fb8078', '#ffa07c', '#ffbf8c', '#ffdcae', '#ffbf8c', '#ffa07c', '#fb8078', '#f0607a'];
      const w = 12;
      g.rect(C[0]);
      for (let j = -2; j < 13; j++) {
        const y = j * 9;
        const p = [];
        for (let x = -w; x <= W + w * 2; x += w) p.push([x, y + (round(x / w) % 2 ? 9 : 0)]);
        const q = [...p, [W + w * 2, 112], [-w, 112]];
        g.a(0.2, () => g.at(0, -0.8, 0, 1, () => g.shape(q, '#8a1c44')));
        g.shape(q, C[mod(j, C.length)]);
        // each fold has its light side
        for (let i = 0; i < p.length - 1; i++) if (p[i][1] < p[i + 1][1]) g.shape([p[i], p[i + 1], [p[i + 1][0], p[i + 1][1] + 9.3], [p[i][0], p[i][1] + 9.3]], 'rgba(120,16,60,.1)');
      }
    },
    69(g) {
      const { W } = g;
      base(g, '#160a38', '#3a1658', '#1c1448');
      g.glow(W * 0.18, 70, 70, '#ff7a5a', 0.4);
      g.glow(W * 0.84, 30, 80, '#5a6aff', 0.42);
      const C = ['#ffb45c', '#ff7a8f', '#ffe0a0', '#8f9cff', '#5fd8e8', '#ff9ad8'];
      g.add(() => {
        for (let i = 0; i < W / 6; i++) {
          const d = rnd(i, 5);
          const r = 1.6 + 9.5 * d ** 1.8;
          const x = rnd(i, 3) * W;
          const y = rnd(i, 4) * 100;
          const col = C[i % 6];
          const a = 0.62 - 0.34 * d;
          g.dot(x, y, r, g.rad(x, y, r, [[0, col, a * 0.55], [0.8, col, a * 0.75], [0.93, mix(col, '#ffffff', 0.4), a], [1, col, 0]]));
        }
        for (let i = 0; i < W / 9; i++) g.glow(rnd(i, 13) * W, rnd(i, 14) * 100, 1.8, '#fff2d8', 0.9);
      });
    },
    70(g) {
      const { W, c } = g;
      base(g, '#0a2429', '#134348', '#0c2c31');
      const gold = (y) => g.lin(0, y, W, y + 40, ['#fbe6a4', '#c8943c', '#ffe9ac', '#b98330', '#f4d284']);
      const R = 16;
      for (let j = 0; j < 100 / (R * 0.5) + 3; j++)
        for (let i = -1; i < W / (R * 2) + 1; i++) {
          const x = i * R * 2 + (j % 2 ? R : 0);
          const y = j * R * 0.5 + 2;
          c.save();
          c.beginPath();
          c.arc(x, y, R, PI, TAU);
          c.closePath();
          c.fillStyle = g.v(y - R, y, ['#1c5a5e', '#0c2c31']);
          c.fill();
          c.clip();
          c.strokeStyle = gold(y - 20);
          for (const [q, w] of [[0.985, 0.9], [0.84, 0.35], [0.36, 0.7]]) {
            c.lineWidth = w;
            c.beginPath();
            c.arc(x, y, R * q, PI, TAU);
            c.stroke();
          }
          c.lineWidth = 0.4;
          c.beginPath();
          for (let k = 0; k <= 12; k++) {
            const m = PI + (k * PI) / 12;
            c.moveTo(x + cos(m) * R * 0.36, y + sin(m) * R * 0.36);
            c.lineTo(x + cos(m) * R * 0.84, y + sin(m) * R * 0.84);
          }
          c.stroke();
          g.dot(x, y, R * 0.2, gold(y - 20));
          c.restore();
        }
      g.rect(g.lin(0, 0, W, 100, [[0, '#04161a', 0.15], [0.5, '#04161a', 0], [1, '#04161a', 0.35]]));
    },
    71(g) {
      const { W } = g;
      base(g, '#0c8a88', '#22a884', '#6ccc7a');
      const s = 12.5;
      // woven squares: bands across and down, brighter where they cross
      for (let x = -s * 0.5; x < W; x += s * 2) g.rect('rgba(255,255,255,.17)', 0, 100, x + 1, x + s - 1);
      for (let y = -s * 0.5; y < 100; y += s * 2) g.rect('rgba(255,255,255,.17)', y, y + s);
      for (let x = -s * 0.5; x < W; x += s * 2) for (let y = -s * 0.5; y < 100; y += s * 2) g.rect('rgba(255,255,255,.22)', y, y + s, x + 1, x + s - 1);
      for (let x = -s * 0.5 - s; x < W; x += s * 2) g.rect('rgba(255,255,255,.4)', 0, 100, x + s / 2 + 0.8, x + s / 2 - 0.8);
      for (let y = -s * 1.5; y < 100; y += s * 2) g.rect('rgba(255,255,255,.4)', y + s / 2 - 0.2, y + s / 2 + 0.1);
      sheen(g, 0.08);
    },
    72(g) {
      const { W } = g;
      base(g, '#f0608c', '#b86ad0', '#6c80f4');
      const s = 10.5;
      for (let j = 0; j < 100 / s + 1; j++)
        for (let i = 0; i < W / s + 1; i++) {
          const x = i * s + (j % 2) * s * 0.5;
          const y = j * s;
          const k = rnd(i * 7 + j, 4);
          const r = k > 0.7 ? 3.1 : 2.1;
          const w = r * 0.32;
          g.shape(`M${x - w} ${y - r}h${w * 2}v${r - w}h${r - w}v${w * 2}h${w - r}v${r - w}h${-w * 2}v${w - r}h${w - r}v${-w * 2}h${r - w}z`, `rgba(255,255,255,${k > 0.7 ? 0.85 : 0.3 + 0.2 * k})`);
        }
      sheen(g, 0.08, 0.08);
    },
    73(g) {
      const { W } = g;
      g.rect('#fbf6ea');
      const s = 25;
      const star = (x, y, r, k = 0.76) => {
        let p = '';
        for (let i = 0; i < 16; i++) {
          const m = (i * PI) / 8;
          const q = i % 2 ? r * k : r;
          p += (i ? 'L' : 'M') + (x + sin(m) * q).toFixed(2) + ' ' + (y - cos(m) * q).toFixed(2);
        }
        return p + 'Z';
      };
      const x0 = ((W / 2) % s) - s;
      const E = [['#1f6f8c', '#e8a93c', '#c8553c'], ['#2f8a78', '#f0c060', '#1c4f7a']];
      for (let j = -1; j < 5; j++)
        for (let i = 0; i < W / s + 2; i++) {
          const x = x0 + i * s;
          const y = j * s + 12.5;
          const C = E[mod(i + j, 2)];
          // the crosses between the stars
          g.shape(`M${x + s / 2} ${y + s / 2 - 10.4}L${x + s / 2 + 3.6} ${y + s / 2 - 3.6}L${x + s / 2 + 10.4} ${y + s / 2}L${x + s / 2 + 3.6} ${y + s / 2 + 3.6}L${x + s / 2} ${y + s / 2 + 10.4}L${x + s / 2 - 3.6} ${y + s / 2 + 3.6}L${x + s / 2 - 10.4} ${y + s / 2}L${x + s / 2 - 3.6} ${y + s / 2 - 3.6}Z`, '#f0dfc0', '#d8bf94', 0.4);
          g.dot(x + s / 2, y + s / 2, 2, C[2]);
          g.shape(star(x, y, 12.1), C[0]);
          g.shape(star(x, y, 9.6), '#fbf6ea');
          g.shape(star(x, y, 8.3), C[1]);
          g.shape(star(x, y, 5.6, 0.6), C[2]);
          g.shape(star(x, y, 3.2), '#fbf6ea');
          g.dot(x, y, 1.2, C[0]);
        }
      g.rect(g.lin(0, 0, W, 100, [[0, '#fffaf0', 0.62], [1, '#fff4e0', 0.42]]));
    },
    74(g) {
      const { W } = g;
      const w = 6.2;
      const L = w * 4;
      g.rect('#2c3644');
      const C = ['#5c6c84', '#6c7d96', '#7e90a8', '#50607a', '#64768e'];
      const block = (x, y, m, i) => g.at(x, y, m, 1, () => g.shape(`M.25 .25H${L - 0.25}V${w - 0.25}H.25Z`, g.lin(0, 0, L, w, [mix(C[floor(rnd(i, 3) * 5)], '#ffffff', 0.12), C[floor(rnd(i, 3) * 5)], mix(C[floor(rnd(i, 3) * 5)], '#18202c', 0.2)])));
      // pairs of planks, each end against the next one's side
      g.at(W / 2, 50, PI / 4, 1, () => {
        const m1 = Math.ceil(W / 2 / (L * Math.SQRT2)) + 1;
        const k1 = Math.ceil(50 / (w * Math.SQRT2)) + 4;
        for (let m = -m1; m <= m1; m++)
          for (let k = -k1; k <= k1; k++) {
            const x = k * w + m * L;
            const y = k * w - m * L;
            block(x, y, 0, m * 91 + k);
            block(x + L + w, y + w - L, PI / 2, m * 57 + k + 500);
          }
      });
      sheen(g, 0.14, 0.24);
    },
    75(g) {
      const { W, c } = g;
      base(g, '#a03558', '#7a2448', '#4c1434');
      const w = 26;
      const h = 36;
      for (let j = -1; j < 5; j++)
        for (let i = -1; i < W / w + 2; i++) {
          const x = i * w + (j % 2 ? w / 2 : 0);
          const y = (j * h) / 2 + 5;
          const D = [[x, y - h / 2], [x + w / 2, y], [x, y + h / 2], [x - w / 2, y]];
          if (j % 2) g.shape(D, g.v(y - h / 2, y + h / 2, ['rgba(255,190,200,.24)', 'rgba(255,190,200,.1)']));
          else if (i % 2) g.shape(D, g.v(y - h / 2, y + h / 2, ['rgba(40,4,24,.34)', 'rgba(40,4,24,.18)']));
        }
      c.setLineDash([1.7, 1.3]);
      c.lineCap = 'butt';
      c.strokeStyle = 'rgba(255,228,214,.75)';
      c.lineWidth = 0.42;
      c.beginPath();
      const k = h / w;
      for (let x = -w * 8; x < W + w * 8; x += w) {
        const o = x + w / 2;
        c.moveTo(o, 5 - h / 2);
        c.lineTo(o + 140 / k, 5 - h / 2 + 140);
        c.moveTo(o, 5 - h / 2);
        c.lineTo(o - 140 / k, 5 - h / 2 + 140);
      }
      c.stroke();
      c.setLineDash([]);
      sheen(g, 0.08, 0.1);
    },
    76(g) {
      const { W } = g;
      const s = 17;
      const h = s * 0.866;
      const C = ['#0c5468', '#127a84', '#1f9a98', '#4cbcae', '#94dcc4', '#f4d8a0'];
      for (let j = 0; j < 100 / h + 1; j++)
        for (let i = -1; i < (W / s) * 2 + 2; i++) {
          const up = mod(i + j, 2);
          const x = (i * s) / 2;
          const y = j * h;
          const k = rnd(i * 31 + j, 6);
          const u = clamp(x / W);
          const col = k > 0.95 ? C[5] : along(C.slice(0, 5), clamp(0.14 + 0.45 * u + 0.62 * (k - 0.42)));
          const p = up ? [[x, y + h], [x + s / 2, y], [x + s, y + h]] : [[x, y], [x + s, y], [x + s / 2, y + h]];
          g.shape(p, g.lin(x, y, x + s, y + h, [mix(col, '#ffffff', 0.12), col]), rgba('#ffffff', 0.16), 0.25);
        }
      sheen(g, 0.06, 0.14);
    },
    77(g) {
      const { W } = g;
      base(g, '#1c4a64', '#1f5c78', '#153a54');
      const s = 14;
      const x0 = (W / 2) % s;
      for (let j = -1; j < 100 / s + 2; j++)
        for (let i = -1; i < W / s + 2; i++) {
          const x = x0 + i * s;
          const y = j * s + 1;
          const u = along(['#7fd8e8', '#b8f0e4', '#8fc4f0'], clamp(x / W));
          // petals where the circles cross
          for (const m of [0, PI / 2]) g.at(x + (m ? 0 : s / 2), y + (m ? s / 2 : 0), m, 1, () => g.shape(`M${-s / 2} 0Q0 ${-s * 0.42} ${s / 2} 0Q0 ${s * 0.42} ${-s / 2} 0Z`, rgba(u, 0.2), rgba(u, 0.85), 0.42));
          g.dot(x, y, 1, rgba(u, 0.95));
          g.dot(x + s / 2, y + s / 2, 1.5, rgba('#ffe0a0', 0.75));
        }
      sheen(g, 0.06, 0.16);
    },
    78(g) {
      const { W } = g;
      base(g, '#1c1c22', '#2a2a32', '#121216');
      const gold = g.lin(0, 0, W, 100, ['#fff0b8', '#c8943c', '#ffe7a0', '#b07c2c', '#fbdc90', '#c8943c']);
      const p = [];
      const s = 8;
      for (let j = 0; j < 100 / s + 1; j++)
        for (let i = 0; i < W / s + 1; i++) {
          const x = i * s + (j % 2) * s * 0.5;
          const y = j * s;
          // thick at both sides, thinning to the middle
          const e = abs(x / W - 0.5) * 2;
          const r = 0.4 + 2.3 * smooth(0.15, 1.05, e + 0.18 * sin(y * 0.05 + x * 0.01));
          p.push([x, y, r]);
        }
      dots(g, p, gold);
      dots(g, p.map(([x, y, r]) => [x - r * 0.28, y - r * 0.3, r * 0.3]), 'rgba(255,255,255,.55)');
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
