/* Stips++ — live profile backgrounds: luxury (400 flowers). How a scene is written: profile-anim.js. */
(function (root) {
  'use strict';
  const A = root.StipsProfileAnim;
  if (!A) return;
  const { TAU, rnd, mod, clamp, lerp, smooth, n1, fbm, n2, fbm2, rgba, rgb, mix, along, css } = A.kit;
  const { sin, cos, PI, max, min, abs, floor, exp, sqrt } = Math;
  const GOLD = ['#6b4312', '#b8842e', '#f0c869', '#fff3c4', '#e2ad4c', '#8a5a1c'];

  /** Sheets of silk, one over the other: colors dark to light, lit by their folds. */
  function silk(g, n, C, o = {}) {
    const { W, t } = g;
    const sp = o.speed || 0.5;
    for (let j = 0; j < n; j++) {
      const f = (x) => ((j - 0.4) / (n - 0.6)) * 112 - 8 + 13 * sin(x * 0.014 + t * sp + j * 1.3) + 6 * sin(x * 0.031 - t * sp * 1.3 + j * 2.1);
      const slope = (x) => (f(x + 3) - f(x - 3)) / 6;
      const N = 14;
      const lit = (u, k) => clamp(0.42 + slope(u * W) * 1.35 + 0.28 * sin(u * 9 + t * sp * 1.7 + j * 2 + k));
      g.under((x) => f(x), g.lin(0, 0, W, 0, Array.from({ length: N + 1 }, (_, i) => along(C, lit(i / N, 0)))), 101, 4);
      // the fold's belly is darker
      g.under((x) => f(x) + 10, g.v(0, 100, [[0, C[0], 0.34], [1, C[0], 0.34]]), (x) => f(x) + 34, 6);
      g.under((x) => f(x) + 4, g.lin(0, 0, W, 0, Array.from({ length: N + 1 }, (_, i) => rgba(C[C.length - 1], 0.3 * lit(i / N, 1.2) ** 2))), (x) => f(x) + 12, 6);
      if (o.edge) {
        g.line((x) => f(x), g.lin(0, 0, W, 0, Array.from({ length: N + 1 }, (_, i) => along(o.edge, lit(i / N, 0.5)))), o.edgeW || 0.8, -2, W + 2, 4);
      } else g.line((x) => f(x), rgba('#ffffff', 0.35), 0.35, -2, W + 2, 4);
    }
  }

  /** A cut stone seen from the side, its facets catching the light in turn. */
  function diamond(g, x, y, s, rot, k) {
    const { t } = g;
    g.at(x, y, rot, s, () => {
      const F = [
        [[-16, 0], [-12, -7], [-8, 0]], [[-12, -7], [-6, -10], [-8, 0]], [[-6, -10], [0, -7.6], [-8, 0]], [[0, -7.6], [0, 0], [-8, 0]],
        [[0, -7.6], [8, 0], [0, 0]], [[6, -10], [8, 0], [0, -7.6]], [[6, -10], [12, -7], [8, 0]], [[12, -7], [16, 0], [8, 0]], [[-6, -10], [6, -10], [0, -7.6]],
        [[-16, 0], [-8, 0], [0, 17]], [[-8, 0], [-2.6, 0], [0, 17]], [[-2.6, 0], [2.6, 0], [0, 17]], [[2.6, 0], [8, 0], [0, 17]], [[8, 0], [16, 0], [0, 17]],
      ];
      const C = ['#2f6fc8', '#8fd0ff', '#eaf7ff', '#5aa6ec', '#c8b8ff', '#ffffff', '#7fc4f7'];
      F.forEach((f, i) => {
        const l = 0.5 + 0.5 * sin(t * 1.5 + i * 2.4 + k + rot * 6);
        g.shape(f, mix(along(C, mod(i * 0.37 + 0.1 * sin(t * 0.8 + i), 1)), '#ffffff', 0.75 * l ** 3), 'rgba(255,255,255,.55)', 0.25);
      });
    });
    const p = max(0, sin(t * 1.3 + k * 2)) ** 8;
    g.spark(x - 6 * s, y - 8 * s, 6 * s, '#ffffff', p, t * 0.4);
  }

  A.register('anim4', [
    {
      id: 131, name: 'נצנוצי זהב', css: css('120deg', '#1a0f24', '#3a2034 50%', '#140b1c'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 100, ['#120a1e', '#2f1a36', '#3d2230', '#140b1a']));
        const mid = (x) => 48 + 17 * sin(x * 0.013 + t * 0.32) + 7 * sin(x * 0.03 - t * 0.45);
        g.soft('gl', 6, () => g.add(() => {
          for (let x = 0; x <= W; x += 14) g.glow(x, mid(x), 34, '#e8a040', 0.34 + 0.12 * sin(t + x));
        }));
        // a river of gold dust
        const n = g.small ? 150 : 420;
        g.add(() => {
          for (let i = 0; i < n; i++) {
            const d = rnd(i, 3);
            const x = mod(rnd(i, 1) * (W + 20) + t * (7 + 13 * d), W + 20) - 10;
            const s = (rnd(i, 4) + rnd(i, 5) + rnd(i, 6) - 1.5) * 1.35;
            const y = mid(x) + s * 25 * (0.7 + 0.4 * sin(x * 0.02 + t * 0.5));
            const b = 0.5 + 0.5 * sin(t * (2 + 4 * rnd(i, 7)) + i * 3);
            const r = 0.24 + 0.6 * rnd(i, 8) ** 3;
            c.globalAlpha = (1 - abs(s) * 0.45) * (0.3 + 0.7 * b);
            g.dot(x, y, r, i % 4 ? '#ffd27a' : '#fff6da');
          }
          c.globalAlpha = 1;
          for (let i = 0; i < 22; i++) {
            const x = mod(rnd(i, 21) * (W + 20) + t * 11, W + 20) - 10;
            const y = mid(x) + (rnd(i, 22) - 0.5) * 44;
            g.spark(x, y, 1.8 + 2.6 * rnd(i, 23), '#fff0c0', max(0, sin(t * 2.2 + i * 1.9)) ** 3);
          }
          g.flow(10, 31, { speed: 5, up: true, wob: 5 }, (i, x, y, d) => g.a(0.17, () => g.dot(x, y, 4 + 8 * d, '#ffb850')));
        });
      },
    },
    {
      id: 132, name: 'הולוגרמה', css: css('120deg', '#c8b6ff', '#a8e6ff 40%', '#ffd0ec 75%', '#fff3b8'), light: true,
      draw(g) {
        const { W, t } = g;
        const asp = W / 100;
        g.field('h', 90, 34, (u, v, o) => {
          const x = u * asp;
          const f = x * 0.62 + v * 0.55 + 0.42 * sin(x * 1.9 + v * 2.2 + t * 0.55) + 0.28 * sin(v * 4.6 - x * 1.1 - t * 0.75);
          const p = f * 2.4 - t * 0.55;
          const l = 0.5 + 0.5 * sin(f * 9 - t * 0.9);
          const w = 34 * l ** 5;
          o[0] = 206 + 48 * sin(p) + w; o[1] = 208 + 38 * sin(p + 2.15) + w; o[2] = 234 + 21 * sin(p + 4.1) + w;
        }, { live: true });
        // fine folds of the foil
        g.add(() => {
          for (let i = 0; i < 9; i++) {
            const f = (x) => i * 14 - 10 + 12 * sin(x * 0.019 + t * 0.55 + i * 0.6) + 5 * sin(x * 0.044 - t * 0.75 + i);
            g.under(f, g.v(0, 100, [[0, '#ffffff', 0.09], [1, '#ffffff', 0.09]]), (x) => f(x) + 7 + 4 * sin(x * 0.03 + t), 5);
            g.line(f, 'rgba(255,255,255,.55)', 0.35, -2, W + 2, 5);
          }
        }, 'source-over');
        for (let i = 0; i < 16; i++) g.spark(rnd(i, 3) * W, rnd(i, 4) * 92, 2 + 3 * rnd(i, 5), '#ffffff', max(0, sin(t * 1.9 + i * 2.3)) ** 3, t * 0.3);
      },
    },
    {
      id: 133, name: 'עלי כותרת', css: css('160deg', '#ffe3ea', '#ffc0d0 55%', '#f39ab4'), light: true,
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, W * 0.6, 100, ['#fff0f0', '#ffd6de', '#ffb3c8', '#f29ab8']));
        g.glow(W * 0.2, 12, 90, '#ffffff', 0.85, 60);
        const petal = (x, y, s, i, a) => {
          const r = t * (0.7 + rnd(i, 3)) * (i % 2 ? 1 : -1) + i * 2;
          const f = cos(t * (1.1 + rnd(i, 4)) + i); // it turns over as it falls
          g.a(a, () =>
            g.at(x, y, r, s, () => {
              g.shape('M0 7C-7 3 -7.4 -5 -2.2 -8C-1 -8.2 -.5 -7.4 0 -6.6C.5 -7.4 1 -8.2 2.2 -8C7.4 -5 7 3 0 7Z', g.v(-8, 7, f > 0 ? ['#fff4f6', '#ffb8cb', '#ec6f98'] : ['#ffd2de', '#f58fb0', '#d9547f']));
              g.shape('M0 5.4V-4M-1 5Q-4 1 -3.6 -4M1 5Q4 1 3.6 -4', null, 'rgba(255,255,255,.42)', 0.4);
            }, s * (0.22 + 0.78 * abs(f)))
          );
        };
        g.soft('far', 3, () => g.flow(12, 41, { speed: 6, wob: 8, wind: 6, grid: true }, (i, x, y, d) => petal(x, y, 0.8 + 0.5 * d, i + 60, 0.55)));
        g.flow(24, 11, { speed: 11, wob: 9, wind: 10, grid: true }, (i, x, y, d) => petal(x, y, 0.42 + 0.5 * d, i, 0.95));
        g.soft('near', 5, () => g.flow(4, 51, { speed: 22, wob: 10, wind: 18, span: 160, top: -10 }, (i, x, y) => petal(x, y, 2.1, i + 90, 0.72)));
        g.add(() => g.flow(18, 7, { speed: 4, up: true, wob: 5 }, (i, x, y, d) => g.glow(x, y, 1 + 1.6 * d, '#ffffff', 0.8)), 'source-over');
      },
    },
    {
      id: 134, name: 'כרום', css: css('180deg', '#dfe6ee', '#5c6673 45%', '#1c222b'), light: false,
      draw(g) {
        const { W, t } = g;
        const asp = W / 100;
        const C = ['#10141b', '#2c3440', '#66717f', '#c4ced9', '#ffffff', '#93a0af', '#333c49', '#e6edf4', '#4a5563'].map(rgb);
        // a mirror that ripples: the height of the metal picks what it reflects
        g.field('c', 150, 56, (u, v, o) => {
          const x = u * asp;
          const h = 0.55 * sin(x * 1.5 + v * 1.7 + t * 0.6) + 0.42 * sin(x * 2.6 - v * 2.9 - t * 0.5 + 2) + 0.3 * sin(x * 0.8 + v * 5.2 + t * 0.75) + 0.16 * sin(x * 5 + v * 3 - t * 0.9);
          const q = clamp(h * 0.33 + 0.5) * (C.length - 1.001);
          const i = floor(q);
          const f = smooth(0, 1, q - i);
          o[0] = lerp(C[i][0], C[i + 1][0], f) + 6 * v; o[1] = lerp(C[i][1], C[i + 1][1], f) + 7 * v; o[2] = lerp(C[i][2], C[i + 1][2], f) + 14 * v;
        }, { live: true });
        g.add(() => {
          const p = mod(t * 0.22, 1.6) - 0.3;
          g.at(p * W, 50, 0.35, 1, () => g.rect(g.lin(-26, 0, 26, 0, [[0, '#ffffff', 0], [0.5, '#ffffff', 0.32], [1, '#ffffff', 0]]), -90, 90, -26, 26));
          for (let i = 0; i < 6; i++) g.spark((0.08 + 0.17 * i + 0.05 * rnd(i, 2)) * W, 16 + 66 * rnd(i, 3), 5, '#ffffff', max(0, sin(t * 1.4 + i * 2.1)) ** 5, t * 0.3);
        });
      },
    },
    {
      id: 135, name: 'יהלומים', css: css('120deg', '#0c1c46', '#1f4a92 50%', '#0a1638'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 100, ['#0a1638', '#1c4388', '#2b3f94', '#0b1534']));
        g.glow(W * 0.2, 44, 80, '#5fb0ff', 0.5);
        g.glow(W * 0.84, 40, 76, '#8f7bff', 0.42);
        g.add(() => {
          // light thrown by the stones, sweeping over the wall
          const C = ['#ff7ab0', '#ffd86a', '#7dffcf', '#6ab8ff', '#b78bff'];
          for (let i = 0; i < 22; i++) {
            const m = t * 0.24 * (i % 2 ? 1 : -1) + i * 1.7;
            const r = 26 + 60 * rnd(i, 3);
            const x = (i % 2 ? 0.2 : 0.84) * W + cos(m) * r * 1.5;
            const y = 44 + sin(m) * r * 0.62;
            g.at(x, y, m, 1, () => g.shape('M-5 0L0 -1.2L5 0L0 1.2Z', rgba(C[i % 5], 0.42 * (0.5 + 0.5 * sin(t * 2 + i)))));
          }
        });
        g.flow(9, 14, { speed: 7, wob: 5, grid: true, span: 140 }, (i, x, y, d) => diamond(g, x, y, 0.22 + 0.24 * d, sin(t * 0.8 + i) * 0.7, i));
        for (const [u, y, s, k] of [[0.17, 44, 1.75, 0], [0.86, 38, 1.35, 5]]) {
          g.glow(u * W, y + 2, 40 * s, '#bfe4ff', 0.42 + 0.1 * sin(t * 1.4 + k));
          diamond(g, u * W, y + 3 * sin(t * 0.9 + k), s, 0.16 * sin(t * 0.7 + k), k);
        }
      },
    },
    {
      id: 136, name: 'משי שחור וזהב', css: css('160deg', '#1c1a1e', '#0a090b 55%', '#2a2114'),
      draw(g) {
        const { W, t } = g;
        g.rect('#0b0a0c');
        silk(g, 6, ['#050406', '#100e12', '#26232a', '#4e4954', '#87808e'], { speed: 0.48, edge: ['#7a5018', '#d9a441', '#fff0b8', '#f0c469'], edgeW: 0.95 });
        g.add(() => {
          for (let i = 0; i < 18; i++) g.spark(rnd(i, 2) * W, rnd(i, 3) * 96, 1.6 + 2.6 * rnd(i, 4), '#ffe6a0', max(0, sin(t * 1.8 + i * 2.2)) ** 4);
        });
      },
    },
    {
      id: 137, name: 'שיש', css: css('120deg', '#fbfaf8', '#e9e6e4 50%', '#f8f5f0'), light: true,
      draw(g) {
        const { W, t } = g;
        const asp = W / 100;
        g.field('m', 60, 24, (u, v, o) => {
          const x = u * asp * 1.3 + v * 0.8;
          const a = n2(x + t * 0.13, v * 2.2 - x * 0.5, 3) + 0.5 * n2(x * 2.1 - t * 0.17, v * 3 + 4, 5);
          const q = clamp(0.5 + 0.75 * a);
          o[0] = lerp(253, 214, q); o[1] = lerp(252, 213, q); o[2] = lerp(250, 219, q);
        }, { live: true });
        // veins run across the stone and drift slowly, like ink in milk
        const c = g.c;
        const vein = (k, x0, lean, wide, col, w, a) => {
          const X = (y) => x0 + (y - 50) * lean + wide * (n1(y * 0.028 + t * 0.19, k) * 1.2 + 0.42 * n1(y * 0.085 - t * 0.24, k + 3) + 0.12 * n1(y * 0.27, k + 5));
          for (const [m, q] of [[5, 0.13], [1, 1]]) {
            for (let y = -4; y < 104; y += 3) {
              const z = clamp(0.55 + 0.75 * n1(y * 0.06 + t * 0.12, k + 8), 0.08, 1);
              c.strokeStyle = rgba(col, a * q * (0.35 + 0.65 * z));
              c.lineWidth = w * m * z + 0.12;
              c.beginPath();
              c.moveTo(X(y), y);
              c.lineTo(X(y + 1.5), y + 1.5);
              c.lineTo(X(y + 3.2), y + 3.2);
              c.stroke();
            }
          }
        };
        c.lineCap = 'round';
        c.lineJoin = 'round';
        const n = Math.round(W / 34) + 2;
        for (let i = 0; i < n; i++) {
          const x = mod(i * 34 + t * 1.6, n * 34) - 34;
          vein(i * 11, x, -0.95, 17, '#6f7488', 0.95, 0.7);
          vein(i * 11 + 4, x + 11, -0.6, 13, '#8f94a6', 0.4, 0.55);
          if (i % 2) vein(i * 11 + 7, x + 5, -1.1, 15, '#c9922e', 0.85, 0.95);
        }
        const p = mod(t * 0.2, 1.7) - 0.35;
        g.at(p * W, 50, 0.4, 1, () => g.rect(g.lin(-34, 0, 34, 0, [[0, '#ffffff', 0], [0.5, '#ffffff', 0.5], [1, '#ffffff', 0]]), -90, 90, -34, 34));
        for (let i = 0; i < 10; i++) g.spark(rnd(i, 13) * W, rnd(i, 14) * 90, 2.2 + 2 * rnd(i, 5), '#e8b650', max(0, sin(t * 1.7 + i * 2.4)) ** 3);
      },
    },
    {
      id: 138, name: 'ארט דקו', css: css('180deg', '#0d2b2e', '#134a46 55%', '#0a1f24'),
      draw(g) {
        const { W, t } = g;
        g.sky('#0a2328', '#12463f', '#0e352f', '#081a1c');
        const gold = g.lin(0, 0, W, 0, Array.from({ length: 15 }, (_, i) => along(GOLD, 0.5 + 0.5 * sin(i * 1.5 - t * 1.3))));
        // rows of fans, a wave of light runs over them
        const R = 17;
        for (let j = -1; j < 7; j++)
          for (let i = -1; i < W / (R * 2) + 1; i++) {
            const x = i * R * 2 + (j % 2 ? R : 0);
            const y = 12 + j * R * 0.94;
            const l = 0.5 + 0.5 * sin(x * 0.035 - y * 0.04 - t * 1.5);
            const c = g.c;
            c.save();
            c.beginPath();
            c.arc(x, y, R, PI, 0);
            c.closePath();
            c.fillStyle = mix('#0c2f2f', '#1c665a', l * 0.85);
            c.fill();
            for (const [q, w] of [[1, 0.9], [0.8, 0.35], [0.6, 0.35], [0.4, 0.6]]) {
              c.strokeStyle = rgba(along(GOLD, l * 0.62), 0.5 + 0.5 * l);
              c.lineWidth = w;
              c.beginPath();
              c.arc(x, y, R * q - 0.5, PI, 0);
              c.stroke();
            }
            c.lineWidth = 0.3;
            c.beginPath();
            for (let k = 1; k < 8; k++) {
              const m = PI + (k * PI) / 8;
              c.moveTo(x + cos(m) * R * 0.4, y + sin(m) * R * 0.4);
              c.lineTo(x + cos(m) * R * 0.97, y + sin(m) * R * 0.97);
            }
            c.stroke();
            c.restore();
          }
        g.rect(g.v(0, 100, [[0, '#04120f', 0.55], [0.35, '#04120f', 0], [0.75, '#04120f', 0], [1, '#04120f', 0.6]]));
        // the sunburst in the middle
        const x = W / 2;
        const y = 58;
        g.glow(x, y, 80, '#f0c060', 0.35 + 0.1 * sin(t * 1.5), 60);
        g.add(() => {
          for (let i = 0; i < 25; i++) {
            const m = PI + ((i + 0.5) * PI) / 25;
            const L = (i % 2 ? 38 : 49) * (0.86 + 0.14 * sin(t * 2.2 - abs(i - 12) * 0.6));
            g.seg(x + cos(m) * 25, y + sin(m) * 25, x + cos(m) * L, y + sin(m) * L, rgba('#ffdc8a', 0.5 + 0.5 * sin(t * 2.2 - abs(i - 12) * 0.6)), i % 2 ? 0.7 : 1.3);
          }
        });
        g.shape(`M${x - 24} ${y}A24 24 0 0 1 ${x + 24} ${y}Z`, '#0c2b2c', gold, 1.2);
        for (const side of [-1, 1])
          for (let k = 0; k < 4; k++) g.seg(W / 2 + side * (W * 0.5 - 3 - k * 2.4), 3 + k * 2, W / 2 + side * (W * 0.5 - 3 - k * 2.4), 97 - k * 2, gold, k === 1 ? 1.1 : 0.45);
      },
    },
    {
      id: 139, name: 'פנינים', css: css('160deg', '#f7e6e4', '#e5c3cd 55%', '#b98fae'), light: true,
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, W, 100, ['#fbeeea', '#efd3d6', '#d9b0c4', '#b691b4']));
        g.glow(W * 0.5, 6, W * 0.5, '#ffffff', 0.7, 50);
        const pearl = (x, y, r, tint, l) => {
          g.dot(x + r * 0.16, y + r * 0.3, r * 1.02, 'rgba(120,60,100,.2)');
          g.dot(x, y, r, g.rad(x - r * 0.3, y - r * 0.38, r * 1.45, ['#ffffff', mix(tint, '#ffffff', 0.62), tint, mix(tint, '#7a4a78', 0.55)]));
          g.oval(x - r * 0.34, y - r * 0.42, r * 0.26, r * 0.17, '#ffffff', -0.6);
          g.oval(x + r * 0.3, y + r * 0.52, r * 0.36, r * 0.12, 'rgba(255,240,250,.55)', -0.5);
          if (l > 0) g.glow(x, y, r * 2.2, '#ffffff', l);
        };
        const C = ['#f3dfe2', '#e8d8ee', '#f6e8d8', '#f0d2da'];
        const strand = (x0, x1, y0, sag, r, ph) => {
          const s = sin(t * 0.85 + ph);
          const n = Math.round((abs(x1 - x0) * (1 + (sag / abs(x1 - x0)) ** 2 * 2.2)) / (r * 2.02));
          const p = mod(t * 0.45 + ph, 1.5);
          for (let i = 0; i <= n; i++) {
            const u = i / n;
            const e = u + 0.045 * sin(TAU * u);
            const x = lerp(x0, x1, e) + 5 * s * sin(PI * u);
            const y = y0 + sag * 4 * u * (1 - u) * (1 + 0.05 * sin(t * 1.3 + ph)) + 0.5 * sin(t * 2 + i * 0.5);
            pearl(x, y, r * (0.84 + 0.2 * sin(PI * u)), C[i % 4], 0.85 * exp(-(((u - p) / 0.05) ** 2)));
          }
        };
        strand(-6, W * 0.62, -8, 48, 2.3, 1);
        strand(W * 0.36, W + 8, -9, 58, 2.7, 3);
        strand(-10, W * 0.42, -10, 84, 3.9, 0);
        strand(W * 0.62, W + 10, -10, 80, 3.5, 5);
        g.flow(7, 9, { speed: 13, wob: 1, grid: true, span: 150 }, (i, x, y, d) => pearl(x, y, 1.6 + 2.2 * d, C[i % 4], 0));
      },
    },
    {
      id: 140, name: 'שמפניה', css: css('180deg', '#ffeec2', '#f3c876 50%', '#c98a35'), light: true,
      draw(g) {
        const { W, t, c } = g;
        g.sky('#fff6da', '#fbdf9f', '#eebb5e', '#c58332');
        g.glow(W * 0.24, 20, 100, '#ffffff', 0.7, 60);
        g.soft('w', 6, () => {
          for (let i = 0; i < 5; i++) {
            const f = (x) => 20 + i * 19 + 9 * sin(x * 0.018 + t * 0.7 + i * 1.5) + 4 * sin(x * 0.04 - t * 0.9 + i);
            g.under(f, g.v(0, 100, [[0, '#fff7d8', 0.2], [1, '#ffdf90', 0.2]]), (x) => f(x) + 9);
          }
        });
        const bub = (x, y, r, a) => {
          g.dot(x, y, r, g.rad(x, y, r, [[0, '#ffffff', 0.1 * a], [0.72, '#ffffff', 0.24 * a], [0.92, '#ffffff', 0.95 * a], [1, '#fff0c0', 0.3 * a]]));
          g.oval(x - r * 0.38, y - r * 0.4, r * 0.27, r * 0.17, rgba('#ffffff', a), -0.7);
        };
        // chains of bubbles from points on the floor
        for (let i = 0; i < W / 17; i++) {
          const x = (i + 0.5) * 17 + 6 * rnd(i, 2);
          const n = 9 + floor(5 * rnd(i, 3));
          for (let k = 0; k < n; k++) {
            const p = mod(k / n + t * (0.26 + 0.12 * rnd(i, 4)), 1);
            const y = 104 - p ** 1.35 * 108;
            bub(x + sin(p * 12 + i + t * 0.6) * 1.8 * p, y, 0.4 + 1.8 * p * (0.6 + 0.6 * rnd(i, 5)), 0.9);
          }
        }
        g.flow(20, 8, { speed: 24, up: true, wob: 4, span: 130 }, (i, x, y, d) => bub(x, y, 1.6 + 4.4 * d ** 2, 0.95));
        // the foam at the top
        g.a(0.85, () => {
          for (let i = 0; i < W / 3.2; i++) {
            const r = 1.5 + 2.8 * rnd(i, 12);
            bub(i * 3.2 + 1.2 * sin(t * 0.9 + i), -0.5 + 3.4 * rnd(i, 13) + 0.7 * sin(t * 1.5 + i * 1.7), r, 0.8);
          }
        });
        for (let i = 0; i < 12; i++) g.spark(rnd(i, 23) * W, 12 + rnd(i, 24) * 80, 2.6, '#ffffff', max(0, sin(t * 2 + i * 2.1)) ** 4);
      },
    },
    {
      id: 176, name: 'מנגנון שעון', css: css('120deg', '#20191a', '#4a3526 50%', '#1a1416'),
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, W, 100, ['#17110f', '#3a291d', '#4f3823', '#1a1310']));
        g.glow(W * 0.5, 20, W * 0.55, '#ffb860', 0.34, 70);
        const gear = (x, y, r, n, rot, C, hub = 5) => {
          g.at(x + 1.2, y + 2, rot, 1, () => g.a(0.4, () => gearShape(r, n, '#000000')));
          g.at(x, y, rot, 1, () => gearShape(r, n, g.rad(-r * 0.3 * cos(rot) - r * 0.3 * sin(rot), r * 0.3 * sin(rot) - r * 0.3 * cos(rot), r * 1.6, C), hub, C));
        };
        const gearShape = (r, n, fill, hub, C) => {
          const c = g.c;
          c.beginPath();
          const w = r * 0.13;
          for (let i = 0; i < n; i++) {
            const m = (i * TAU) / n;
            const d = PI / n;
            for (const [q, a] of [[r - w, -0.62], [r, -0.34], [r, 0.34], [r - w, 0.62]]) c.lineTo(cos(m + d * a) * q, sin(m + d * a) * q);
          }
          c.closePath();
          c.moveTo(r * 0.72, 0);
          // cut out between the spokes
          const k = r > 18 ? 6 : 5;
          for (let i = 0; i < k; i++) {
            const a = (i * TAU) / k + 0.17;
            const b = ((i + 1) * TAU) / k - 0.17;
            c.moveTo(cos(a) * r * 0.72, sin(a) * r * 0.72);
            c.arc(0, 0, r * 0.72, a, b);
            c.arc(0, 0, r * 0.3, b - 0.12, a + 0.12, true);
            c.closePath();
          }
          c.fillStyle = fill;
          c.fill('evenodd');
          if (!C) return;
          c.strokeStyle = 'rgba(255,240,200,.5)';
          c.lineWidth = 0.35;
          c.stroke();
          g.ring(0, 0, r * 0.79, 'rgba(60,30,8,.45)', 0.4);
          g.dot(0, 0, r * 0.17, C[1]);
          g.dot(0, 0, r * 0.1, C[3]);
          g.dot(-r * 0.03, -r * 0.03, r * 0.055, '#ff6a7d');
        };
        const br = ['#ffe9a8', '#dfa845', '#a86f22', '#5e390f'];
        const st = ['#f4f7fb', '#b3bfcc', '#75828f', '#3a434d'];
        const co = ['#ffd0a8', '#d9824a', '#9a4a22', '#4d200f'];
        const w = 0.5; // turns: neighbors turn against each other, by their teeth
        const tick = (floor(t * 2) + smooth(0, 0.35, mod(t * 2, 1))) / 2;
        gear(W * 0.13, 56, 40, 40, tick * 0.32, br);
        gear(W * 0.13 + 53, 25, 22.6, 22, -tick * 0.32 * (40 / 22) + 0.08, st);
        gear(W * 0.13 + 49, 78, 13.6, 13, -t * w * 2.6, co);
        gear(W * 0.87, 30, 34, 34, -tick * 0.4, co);
        gear(W * 0.87 - 40, 66, 21, 21, tick * 0.4 * (34 / 21) + 0.1, br);
        gear(W * 0.87 + 10, 82, 19, 19, tick * 0.4 * (34 / 19), st);
        gear(W * 0.5, -8, 25, 25, tick * 0.36, br);
        for (const [x, y, k] of [[W * 0.13 + 29, 28, 0], [W * 0.87 - 24, 20, 2], [W * 0.13 - 20, 30, 4]]) g.spark(x, y, 4, '#fff3c8', max(0, sin(t * 1.7 + k)) ** 6);
        g.add(() => g.flow(16, 5, { speed: 3, up: true, wob: 5 }, (i, x, y, d) => g.glow(x, y, 0.8 + d, '#ffd08a', 0.6)));
      },
    },
    {
      id: 177, name: 'וילון תיאטרון', css: css('90deg', '#5a0a1c', '#1a0610 50%', '#5a0a1c'),
      draw(g) {
        const { W, t, c } = g;
        g.sky('#1b0a1e', '#2a0f26', '#35141f');
        const sw = 0.16 * sin(t * 0.55);
        g.soft('sp', 4, () =>
          g.add(() => {
            for (const [u, k, col] of [[0.34, 0, '#ffe2b0'], [0.66, 2, '#ffc8d8'], [0.5, 4, '#fff6dc']]) {
              const m = PI / 2 + 0.34 * sin(t * 0.6 + k) + (0.5 - u) * 0.5;
              const L = 130;
              g.c.fillStyle = g.rad(u * W, -14, L, [[0, col, 0.62], [0.7, col, 0.3], [1, col, 0.06]]);
              g.c.beginPath();
              g.c.moveTo(u * W, -14);
              g.c.lineTo(u * W + cos(m - 0.15) * L, -14 + sin(m - 0.15) * L);
              g.c.lineTo(u * W + cos(m + 0.15) * L, -14 + sin(m + 0.15) * L);
              g.c.fill();
              g.glow(u * W + (cos(m) / sin(m)) * 106, 92, 26, col, 0.9, 6);
            }
          })
        );
        g.rect(g.v(91, 101, ['#7a4326', '#3a1c12']), 91);
        for (const [u, k, col] of [[0.34, 0, '#ffe2b0'], [0.66, 2, '#ffc8d8'], [0.5, 4, '#fff6dc']]) {
          const m = PI / 2 + 0.34 * sin(t * 0.6 + k) + (0.5 - u) * 0.5;
          g.add(() => g.glow(u * W + (cos(m) / sin(m)) * 106, 94, 27, col, 0.6, 5));
        }
        g.add(() => g.flow(30, 4, { speed: 3, wob: 5 }, (i, x, y, d) => g.glow(x, y, 0.7 + d, '#ffe8c0', 0.75)));
        // the curtains: folds that sway
        for (const side of [-1, 1]) {
          c.save();
          if (side > 0) {
            c.translate(W, 0);
            c.scale(-1, 1);
          }
          const n = 9;
          const wide = W * 0.27;
          for (let i = n - 1; i >= 0; i--) {
            const at = (k, y) => {
              const u = k / n;
              const tie = exp(-(((y - 66) / 24) ** 2));
              return u * wide * (1 - 0.62 * tie * (y < 66 ? 1 : 0.72) - (y > 66 ? 0.16 : 0)) * (1 + 0.03 * sin(t * 0.9 + side)) + 2.2 * sin(t * 1.15 + k * 0.55 - y * 0.025 + side) * u * (0.4 + y / 130) + sw;
            };
            const l = 0.5 + 0.5 * sin(t * 1.15 + i * 0.9);
            const x0 = at(i, 40);
            const x1 = at(i + 1, 40);
            c.fillStyle = g.lin(x0, 0, x1 + 1, 0, ['#4d0618', mix('#c41f3f', '#ff5a6e', 0.45 * l), '#8f1230', '#3a0412']);
            c.beginPath();
            for (let y = -2; y <= 102; y += 6) c.lineTo(at(i, y) - 0.4, y);
            for (let y = 102; y >= -4; y -= 6) c.lineTo(at(i + 1, y) + 0.4, y);
            c.closePath();
            c.fill();
          }
          const kx = wide * 0.38 + 2 * sin(t * 1.1 + side);
          g.shape(`M-2 62Q${kx * 0.5} 69 ${kx + 1} 64.6L${kx + 1} 68Q${kx * 0.5} 73 -2 66Z`, g.v(62, 72, ['#fff0b0', '#dba53c', '#8a5c18']));
          g.at(kx, 67, 0.12 * sin(t * 1.4 + side), 1, () => {
            g.dot(0, 1, 2, '#ffdf8a');
            g.shape('M-1.6 2.6H1.6L2.6 12H-2.6Z', g.lin(-3, 0, 3, 0, ['#b07a24', '#ffe49a', '#a86f1e']));
          });
          c.restore();
        }
        // the valance on top
        const m = 7;
        for (let i = 0; i < m; i++) {
          const x = (i / m) * W;
          const w = W / m;
          const d = 17 + 1.4 * sin(t * 1.1 + i * 0.9);
          g.shape(`M${x} -2V6Q${x + w / 2} ${d * 1.75} ${x + w} 6V-2Z`, g.lin(x, 0, x + w, 0, ['#5a0719', '#d02a48', '#ff6a78', '#c41f40', '#560617']));
          g.shape(`M${x} 6Q${x + w / 2} ${d * 1.75} ${x + w} 6`, null, '#ffd878', 1);
          g.shape(`M${x + w * 0.18} -2Q${x + w / 2} ${d * 1.05} ${x + w * 0.82} -2`, null, 'rgba(70,0,20,.45)', 0.7);
        }
      },
    },
    {
      id: 178, name: 'נברשת קריסטל', css: css('120deg', '#2a1424', '#6a3040 50%', '#1c0e1a'),
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, W, 100, ['#1e0f20', '#54263a', '#7a3d42', '#241223']));
        g.soft('bk', 3, () => g.add(() => {
          for (let i = 0; i < 18; i++) g.a(0.14 + 0.18 * smooth(-1, 1, sin(t * 1.3 + i * 2)), () => g.dot(rnd(i, 3) * W + 5 * sin(t * 0.3 + i), rnd(i, 4) * 96, 3 + 6 * rnd(i, 5), '#ffc98a'));
        }));
        const lamp = (x, s, k) => {
          const sway = 0.05 * sin(t * 0.9 + k);
          g.glow(x, 30 * s, 78 * s, '#ffcf8a', 0.62 + 0.06 * n1(t * 3, k));
          g.at(x, -4, sway, s, () => {
            const gold = g.lin(-30, 0, 30, 0, ['#8a5a1c', '#ffe6a0', '#c98f36', '#fff0b8', '#8a5a1c']);
            g.rect(gold, 0, 16, -0.7, 0.7);
            g.shape('M-3.4 15Q0 11 3.4 15L2.2 22Q6 26 2.6 31Q0 34 -2.6 31Q-6 26 -2.2 22Z', gold);
            const crystal = (cx, cy, h, i) => {
              const a = 0.16 * sin(t * 1.7 + i * 0.8 + k);
              const l = 0.5 + 0.5 * sin(t * 2.6 + i * 1.9);
              g.at(cx, cy, a, 1, () => {
                g.seg(0, -1.2, 0, 0, 'rgba(255,235,200,.6)', 0.25);
                g.shape(`M0 0L1.5 ${h * 0.36}L0 ${h}L-1.5 ${h * 0.36}Z`, g.v(0, h, [mix('#cfe4ff', '#ffffff', l), mix('#e8d4ff', '#ffffff', l * 0.7), '#9fb8e8']));
                g.shape(`M0 0L0 ${h}L-1.5 ${h * 0.36}Z`, 'rgba(255,255,255,.55)');
                g.spark(0, h * 0.5, 3.2, ['#ffffff', '#ffd0ea', '#c8f0ff'][i % 3], l ** 9);
              });
            };
            for (let r = 0; r < 2; r++)
              for (let i = -4; i <= 4; i++) {
                if (r && abs(i) > 2) continue;
                crystal(i * (r ? 4.6 : 6.6), (r ? 41 : 33) + (r ? 0 : 6 - abs(i) * 0.4 * abs(i)) , r ? 10 : 7.5, i + 5 + r * 9);
              }
            crystal(0, 46, 14, 3);
            for (const i of [-3, -2, -1, 1, 2, 3]) {
              const ex = i * 9.4;
              g.shape(`M0 28Q${ex * 0.5} 40 ${ex} ${25 + abs(i) * 0.6}`, null, gold, 1.1);
              g.shape(`M${ex - 2.6} ${24.6 + abs(i) * 0.6}h5.2l-1.2 2.2h-2.8z`, gold);
              g.rect('#fff6e4', 17.5 + abs(i) * 0.6, 24.8 + abs(i) * 0.6, ex + 0.05, ex - 0.05);
              const f = 0.85 + 0.15 * n1(t * 5 + i * 3, k + 2);
              const fy = 15 + abs(i) * 0.6;
              g.add(() => g.glow(ex, fy, 11, '#ffb85a', 0.75 * f));
              g.oval(ex + 0.2 * n1(t * 3 + i, 4), fy, 1, 2.6 * f, '#fff3cc');
            }
            g.shape('M-27 27Q-14 37 0 31Q14 37 27 27', null, 'rgba(230,240,255,.8)', 0.7);
          });
        };
        lamp(W * 0.17, 1.28, 0);
        lamp(W * 0.86, 1.02, 3);
        g.add(() => {
          for (let i = 0; i < 26; i++) {
            const m = t * 0.2 + i * 0.7;
            const x = mod(rnd(i, 9) * W + 26 * sin(m), W);
            g.at(x, 20 + 76 * rnd(i, 8), m, 1, () => g.shape('M-3.4 0L0 -1L3.4 0L0 1Z', rgba(['#ffb0d0', '#b0d8ff', '#ffe6a0', '#c8ffd8'][i % 4], 0.38 * (0.5 + 0.5 * sin(t * 2.2 + i)))));
          }
        });
      },
    },
    {
      id: 179, name: 'נוצות טווס', css: css('120deg', '#04262c', '#0b5a58 50%', '#0a2440'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 100, ['#04222a', '#0a4a4c', '#0d3a5c', '#071a30']));
        g.glow(W * 0.5, 96, W * 0.6, '#12b8a0', 0.4, 70);
        // a fan that opens and breathes, with a shimmer passing over it
        const fan = (x, y, dir, R0, n, k) => {
          for (let row = 2; row >= 0; row--)
            for (let i = 0; i < n; i++) {
              const u = (i + (row % 2 ? 0.5 : 0)) / (n - 1) - 0.5;
              const m = dir + u * 2.1 * (1 + 0.05 * sin(t * 0.8 + k)) + 0.03 * sin(t * 1.4 + i * 0.7 + row);
              const L = R0 * (0.62 + row * 0.23) * (1 + 0.025 * sin(t * 1.1 + i));
              const ex = x + cos(m) * L;
              const ey = y + sin(m) * L;
              const l = 0.5 + 0.5 * sin(t * 1.9 - i * 0.55 - row * 0.9 + k);
              c.strokeStyle = 'rgba(210,190,110,.5)';
              c.lineWidth = 0.35;
              c.beginPath();
              c.moveTo(x, y);
              c.lineTo(ex, ey);
              c.stroke();
              g.at(ex, ey, m + PI / 2, R0 / 62, () => {
                g.oval(0, 1, 7.6, 12, g.rad(0, 0, 12.5, [[0, mix('#2fae72', '#e2ff9a', l * 0.6), 0.95], [0.7, '#167a5a', 0.75], [1, '#0a4a48', 0]]));
                c.strokeStyle = rgba(mix('#48c88a', '#f2ffb0', l), 0.55);
                c.lineWidth = 0.3;
                c.beginPath();
                for (let q = -4; q <= 4; q++) (c.moveTo(0, 6), c.quadraticCurveTo(q * 1.2, -2, q * 2, -9 + abs(q) * 1.2));
                c.stroke();
                g.oval(0, -1, 5, 6.4, mix('#c98a2e', '#ffe08a', l));
                g.oval(0, -0.6, 3.9, 5, mix('#0f9a9a', '#6affe8', l));
                g.oval(0, 0, 2.7, 3.5, '#1a3fb8');
                g.shape('M0 3.2C-2.4 .8 -1.8 -2.4 0 -1.2C1.8 -2.4 2.4 .8 0 3.2Z', '#0b1450');
                g.oval(-1, -1.7, 0.7, 1, 'rgba(255,255,255,.65)');
              });
            }
        };
        fan(W * 0.06, 108, -PI * 0.34, 98, 8, 0);
        fan(W * 0.95, 106, -PI * 0.66, 88, 8, 2);
        g.add(() => g.flow(22, 6, { speed: 5, up: true, wob: 6 }, (i, x, y, d) => g.glow(x, y, 0.8 + 1.4 * d, i % 2 ? '#8fffe0' : '#ffe59a', 0.4 + 0.5 * sin(t * 2 + i) ** 2)));
      },
    },
    {
      id: 180, name: 'פורצלן', css: css('180deg', '#ffffff', '#eef2f8 60%', '#dbe4f0'), light: true,
      draw(g) {
        const { W, t, c } = g;
        g.sky('#ffffff', '#f6f8fc', '#e6edf6', '#d5e0ee');
        const B = ['#173a8f', '#2f5fc4', '#7fa4e6', '#c3d6f6'];
        // rings of flowers in blue paint; they turn, and the brush keeps drawing the vine
        const rose = (x, y, r, sp, k) =>
          g.at(x, y, t * sp + k, r / 20, () => {
            for (let i = 0; i < 10; i++) g.at(0, 0, (i * TAU) / 10, 1, () => (g.shape('M0 -9C6 -11 6.6 -18 0 -20.4C-6.6 -18 -6 -11 0 -9Z', g.v(-20, -8, [B[2], B[0]]), '#ffffff', 0.5), g.shape('M0 -10V-18M-1.2 -11Q-3 -14 -2.4 -17M1.2 -11Q3 -14 2.4 -17', null, 'rgba(255,255,255,.55)', 0.35)));
            for (let i = 0; i < 8; i++) g.at(0, 0, (i * TAU) / 8 + 0.2, 1, () => g.shape('M0 -3.6C4 -5.6 4.4 -10 0 -12C-4.4 -10 -4 -5.6 0 -3.6Z', g.v(-12, -3, [B[3], B[1]]), '#ffffff', 0.5));
            g.dot(0, 0, 4.2, B[0]);
            for (let i = 0; i < 7; i++) g.dot(cos((i * TAU) / 7) * 2.6, sin((i * TAU) / 7) * 2.6, 0.55, '#ffffff');
            g.dot(0, 0, 0.9, '#ffffff');
          });
        const f = (x) => 47 + 15 * sin(x * 0.03 + 0.4) + 2.2 * sin(t * 0.9 + x * 0.02);
        g.line(f, B[1], 0.9, 0, W, 2);
        for (let i = 0; i < W / 13; i++) {
          const x = i * 13 + 5;
          const s = i % 2 ? 1 : -1;
          const y = f(x);
          const q = 0.18 * sin(t * 1.4 + i);
          g.at(x, y, s * 0.6 + q, 1, () => g.shape(`M0 0C${3} ${-s * 2} ${7.4} ${-s * 6.4} ${6.4} ${-s * 11}C${1.6} ${-s * 9.4} ${-1.4} ${-s * 4} 0 0Z`, g.v(-11, 11, [B[1], B[0]])));
          if (i % 3 === 1) {
            g.shape(`M${x + 6} ${f(x + 6)}q4 ${s * 9} 9 ${s * 5}q2 ${-s * 4} -2.4 ${-s * 3.6}`, null, B[1], 0.6);
            g.dot(x + 12, f(x + 6) + s * 11, 1.2, B[2]);
          }
        }
        rose(W * 0.16, 50, 27, 0.32, 0);
        rose(W * 0.85, 42, 24, -0.32, 1);
        rose(W * 0.5, 23, 13, 0.4, 2);
        rose(W * 0.33, 78, 10, -0.5, 3);
        rose(W * 0.69, 80, 11, 0.5, 4);
        // the painted border slides
        for (const y of [3.4, 96.6]) {
          g.seg(-2, y - 2.6, W + 2, y - 2.6, B[0], 0.5);
          g.seg(-2, y + 2.6, W + 2, y + 2.6, B[0], 0.5);
          c.strokeStyle = B[1];
          c.lineWidth = 0.6;
          c.beginPath();
          for (let x = mod(t * 3.2 * (y < 50 ? 1 : -1), 6) - 6; x < W + 6; x += 6) {
            c.moveTo(x, y + 1.6);
            c.lineTo(x, y - 1.6);
            c.lineTo(x + 4, y - 1.6);
            c.lineTo(x + 4, y + 0.7);
            c.lineTo(x + 1.8, y + 0.7);
            c.lineTo(x + 1.8, y - 0.4);
          }
          c.stroke();
        }
        const p = mod(t * 0.24, 1.6) - 0.3;
        g.at(p * W, 50, 0.4, 1, () => g.rect(g.lin(-24, 0, 24, 0, [[0, '#ffffff', 0], [0.5, '#ffffff', 0.62], [1, '#ffffff', 0]]), -90, 90, -24, 24));
      },
    },
  ]);
})(typeof window !== 'undefined' ? window : globalThis);
