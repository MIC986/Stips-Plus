/*
 * Stips++ — live profile backgrounds: lights (100 flowers).
 * How a scene is written: profile-anim.js. The profile's picture sits at the
 * bottom of the middle, so what matters stands at the sides or above it.
 */
(function (root) {
  'use strict';
  const A = root.StipsProfileAnim;
  if (!A) return;
  const { TAU, rnd, mod, clamp, lerp, smooth, n1, fbm, fbm2, rgba, mix, along, css } = A.kit;
  const { sin, cos, PI, max, min, abs } = Math;

  A.register('anim1', [
    {
      id: 101, name: 'זוהר צפוני', css: css('180deg', '#041322', '#0c3340 60%', '#1d5a5a'),
      draw(g) {
        const { W, t } = g;
        g.sky('#030d1c', '#07243a', '#0f4a50', '#1f6b62');
        g.stars(1, 60, 70);
        g.soft('au', 5, () => {
          g.add(() => {
            [[34, 11, '#36f5a8', '#1fb6a4', 0.011, 1], [22, 13, '#4be3c8', '#6a5cf0', 0.0085, 7], [44, 8, '#8dffb0', '#28c4a0', 0.014, 13]].forEach(([y, amp, a, b, k, s]) => {
              for (let x = -4; x < W + 4; x += 2.6) {
                const f = n1(x * k + t * 0.09, s) * amp + n1(x * k * 2.7 - t * 0.14, s + 3) * amp * 0.45;
                const p = 0.45 + 0.55 * n1(x * 0.035 - t * 0.42, s + 8) + 0.25 * n1(x * 0.17 + t * 0.9, s + 9);
                if (p <= 0.03) continue;
                const top = y + f - 30 - 12 * p;
                const bot = y + f + 7;
                g.c.fillStyle = g.v(top, bot, [[0, b, 0], [0.45, b, 0.16 * p], [0.86, a, 0.62 * p], [1, a, 0]]);
                g.c.fillRect(x, top, 3.4, bot - top);
              }
            });
          });
        });
        g.peaks('a', 5, 82, 26, { top: '#1b5560', low: '#0d3440', per: 5, len: 300 });
        g.peaks('b', 9, 96, 26, { top: '#0b2b37', low: '#061a26', per: 6, len: 330, snow: null });
        g.hills('c', 3, 97, 4, { top: '#041420', low: '#030d17', trees: { gap: 7, h: 13, color: '#041520' } });
      },
    },
    {
      id: 102, name: 'בוקה', css: css('120deg', '#1a1026', '#3a1a3c 50%', '#5a2a30'),
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, W, 100, ['#150c22', '#331638', '#5b2836', '#2a1428']));
        const C = ['#ffb35c', '#ff7a6b', '#ff5fa2', '#ffd27a', '#9d7bff'];
        g.soft('b', 3, () => {
          g.add(() => {
            g.flow(26, 4, { speed: 7, up: true, wob: 6, span: 150 }, (i, x, y, d) => {
              const r = 7 + 15 * d;
              const c = C[i % 5];
              const a = (0.2 + 0.22 * sin(t * 1.1 + i * 2)) * (0.5 + d * 0.5) + 0.08;
              g.a(a, () => {
                g.dot(x, y, r, g.rad(x, y, r, [[0, c, 0.42], [0.78, c, 0.55], [0.93, c, 0.95], [1, c, 0]]));
              });
            });
          });
        });
        g.add(() => {
          g.flow(22, 9, { speed: 11, up: true, wob: 5 }, (i, x, y, d) => {
            const r = 1.6 + 3.4 * d;
            const c = C[(i + 2) % 5];
            g.a(0.35 + 0.35 * sin(t * 2 + i), () => g.dot(x, y, r, g.rad(x, y, r, [[0, c, 0.6], [0.8, c, 0.75], [1, c, 0.1]])));
          });
        });
      },
    },
    {
      id: 103, name: 'גחליליות', css: css('180deg', '#0a2430', '#13433f 55%', '#0b2a26'),
      draw(g) {
        const { W, t } = g;
        g.sky('#071c2b', '#0f3d44', '#1b5a4c', '#0c2d28');
        g.glow(W * 0.62, 52, 90, '#7fd8a0', 0.3, 50);
        g.hills('a', 21, 74, 5, { top: '#1b5b54', low: '#124139', trees: { gap: 9, h: 40, color: '#19544e' } });
        g.field('m', 90, 24, (u, v, o) => {
          const d = fbm2(u * 4, v * 2.2, 5, 3, 4) * 0.5 + 0.5;
          o[0] = 150; o[1] = 220; o[2] = 190; o[3] = 80 * d * (1 - abs(v - 0.5) * 2);
        }, { len: 300, off: t * 5, y: 44, h: 42 });
        g.hills('b', 25, 90, 6, { top: '#0d3631', low: '#072420', trees: { gap: 19, h: 58, color: '#0b312e' } });
        g.hills('c', 28, 99, 3, { top: '#051c1a', low: '#041614' });
        // tall grass in front, in a soft wind
        g.c.lineCap = 'round';
        g.c.lineWidth = 0.9;
        for (const pass of [0, 1]) {
          g.c.strokeStyle = pass ? '#041a18' : '#0c332d';
          g.c.beginPath();
          for (let i = pass; i < W / 2.4; i += 2) {
            const x = i * 2.4 + rnd(i, 1) * 2;
            const h = 7 + 15 * rnd(i, 2) ** 2;
            g.c.moveTo(x, 101);
            g.c.quadraticCurveTo(x, 101 - h * 0.6, x + sin(t * 1.3 + x * 0.05) * 3 + sin(t * 2.1 + i) * 0.8, 101 - h);
          }
          g.c.stroke();
        }
        g.add(() => {
          const n = Math.round(W / 9);
          for (let i = 0; i < n; i++) {
            const x = rnd(i, 3) * W + 17 * n1(t * 0.23 + i, 5) + 7 * n1(t * 0.7 + i * 3, 6);
            const y = 30 + rnd(i, 4) * 60 + 13 * n1(t * 0.27 + i * 2, 7) + 4 * n1(t * 0.9 + i, 8);
            const b = smooth(-0.2, 0.9, sin(t * (1.2 + rnd(i, 9)) + i * 2.1));
            const s = 0.6 + 0.8 * rnd(i, 10);
            g.glow(x, y, 9 * s, '#d9ff6a', 0.75 * b);
            g.glow(x, y, 2.6 * s, '#fbffcf', 0.25 + 0.75 * b);
          }
        });
      },
    },
    {
      id: 104, name: 'סינתוויב', css: css('180deg', '#1a0b3c', '#5b1a6e 45%', '#ff5e9c 62%', '#16082e 63%'),
      draw(g) {
        const { W, t, c } = g;
        const hor = 62;
        g.rect(g.v(0, hor, [[0, '#12082f'], [0.45, '#4a1670'], [0.8, '#c23a8a'], [1, '#ff8a6b']]), 0, hor);
        g.stars(14, 40, 40, { speed: 0.5 });
        const sx = W * 0.5;
        const sy = 47;
        const R = 34;
        g.glow(sx, sy, 92, '#ff5ea8', 0.75);
        c.save();
        c.beginPath();
        c.rect(0, 0, W, hor);
        c.clip();
        g.layer('sun', () => {
          g.dot(sx, sy, R, g.v(sy - R, sy + R * 0.6, ['#fff08a', '#ffb347', '#ff4f8b', '#c12a9a']));
        });
        // the bands slide down through it
        for (let i = 0; i < 7; i++) {
          const p = mod(i / 7 + t * 0.055, 1);
          const y = sy - 8 + 30 * p;
          g.rect(g.v(0, hor, [[0, '#12082f'], [0.45, '#4a1670'], [0.8, '#c23a8a'], [1, '#ff8a6b']]), y, y + 0.3 + 3.2 * p, sx - R - 1, sx + R + 1);
        }
        c.restore();
        g.peaks('a', 4, hor + 1, 22, { top: '#3a1266', low: '#7a2380', per: 9, len: 300, lit: 'rgba(255,120,200,.7)' });
        g.rect(g.v(hor, 100, ['#2a0c4e', '#0c0524']), hor);
        c.save();
        c.beginPath();
        c.rect(0, hor, W, 40);
        c.clip();
        g.add(() => {
          for (let i = -26; i <= 26; i++) g.seg(sx + i * 6, hor, sx + i * 48, 102, g.v(hor, 100, [[0, '#ff4fd0', 0.15], [0.3, '#ff4fd0', 0.7], [1, '#5ee7ff', 0.95]]), 0.55);
          for (let i = 0; i < 12; i++) {
            const p = mod(i / 12 + t * 0.11, 1) ** 2.6;
            const y = hor + p * 40;
            g.seg(-2, y, W + 2, y, rgba(mix('#ff4fd0', '#5ee7ff', p), 0.2 + 0.75 * p), 0.3 + 0.8 * p);
          }
        });
        g.glow(sx, hor, W * 0.55, '#ff6db5', 0.7, 9);
        c.restore();
      },
    },
    {
      id: 105, name: 'אור במעמקים', css: css('180deg', '#4fc3d3', '#14698f 40%', '#062a4d'),
      draw(g) {
        const { W, t, c } = g;
        g.sky('#7fe3e0', '#2b9dbb', '#0e5a87', '#073257', '#041e3b');
        g.soft('r', 4, () => {
          g.add(() => {
            for (let i = 0; i < 13; i++) {
              const x = ((i + 0.5) / 13) * (W + 60) - 30 + sin(t * 0.33 + i * 1.7) * 14;
              const w = 5 + 10 * rnd(i, 2);
              const a = 0.1 + 0.26 * smooth(-0.6, 1, sin(t * 0.8 + i * 2.3));
              const lean = 26 + 8 * sin(t * 0.2 + i);
              c.fillStyle = g.v(0, 92, [[0, '#d8fff4', a], [0.5, '#8feaf0', a * 0.5], [1, '#5fc8e0', 0]]);
              c.beginPath();
              c.moveTo(x, -2);
              c.lineTo(x + w * 0.6, -2);
              c.lineTo(x + w * 2 - lean, 96);
              c.lineTo(x - w - lean, 96);
              c.fill();
            }
          });
        });
        // the surface, from below
        g.add(() => {
          for (let i = 0; i < 26; i++) {
            const x = mod(rnd(i, 7) * W + t * 5, W + 20) - 10;
            const s = 0.5 + 0.5 * sin(t * 2.2 + i * 1.3);
            g.glow(x, 0, 13, '#ffffff', 0.4 * s, 2.4);
          }
        });
        // a school goes by
        for (let i = 0; i < 26; i++) {
          const x = mod(t * 9 + rnd(i, 21) * 46, W + 120) - 60;
          const y = 38 + rnd(i, 22) * 20 + sin(t * 1.1 + i) * 1.6 + 6 * sin(t * 0.25);
          const s = 1.5 + 1.2 * rnd(i, 23);
          g.at(W - x, y, 0, s, () => {
            const w = sin(t * 9 + i) * 0.35;
            g.shape('M-1.2 0Q0 -.62 1.3 -.05Q0 .62 -1.2 0Z', '#0b3f63');
            g.at(1.2, 0, w, 1, () => g.shape('M0 0L.75 -.45L.55 0L.75 .45Z', '#0b3f63'));
          });
        }
        g.hills('s', 41, 93, 6, { top: '#0a3a5c', low: '#052440' });
        for (let k = 0; k < 9; k++) {
          const x = k < 5 ? 3 + k * 8 + rnd(k, 31) * 4 : W - 3 - (k - 5) * 9 - rnd(k, 31) * 4;
          const h = 26 + 26 * rnd(k, 32);
          c.fillStyle = k % 2 ? '#06304f' : '#0a4562';
          c.beginPath();
          const off = (q) => sin(t * 1.2 + k + q * 3.2) * 4.4 * q;
          for (let q = 0; q <= 1.001; q += 0.1) c.lineTo(x - 1.6 * (1 - q) + off(q), 101 - h * q);
          for (let q = 1; q >= -0.001; q -= 0.1) c.lineTo(x + 1.6 * (1 - q) + 1.2 * sin(q * 20) + off(q), 101 - h * q);
          c.fill();
        }
        g.flow(20, 8, { speed: 13, up: true, wob: 2 }, (i, x, y, d) => {
          const r = 0.5 + 1.2 * d;
          g.ring(x, y, r, 'rgba(220,255,255,.6)', 0.25);
          g.dot(x - r * 0.35, y - r * 0.35, r * 0.24, 'rgba(255,255,255,.85)');
        });
      },
    },
    {
      id: 106, name: 'פנסים מעופפים', css: css('180deg', '#141238', '#4a2560 45%', '#c0506a 78%', '#241433'),
      draw(g) {
        const { W, t } = g;
        g.sky('#0d1033', '#2f1f58', '#7a3468', '#d9707a', '#f5a77c');
        g.stars(31, 34, 46);
        const lantern = (x, y, s, i) => {
          const f = 0.82 + 0.18 * n1(t * 3 + i * 5, 3);
          g.add(() => g.glow(x, y, 15 * s, '#ffa040', 0.62 * f));
          g.at(x, y, sin(t * 0.9 + i) * 0.09, s, () => {
            g.shape('M-3 -4.6Q0 -5.6 3 -4.6L3.5 2.6Q3.2 4.2 1.9 4.6H-1.9Q-3.2 4.2 -3.5 2.6Z', g.v(-5, 5, ['#e2662c', '#ff9a3d', '#ffe29a', '#fff6d2']));
            g.shape('M-1 -5.1L-1.2 4.6M1 -5.1L1.2 4.6', null, 'rgba(170,60,20,.32)', 0.25);
            g.oval(0, 4.6, 1.9, 0.45, '#8a3a1c');
            g.glow(0, 3, 3.2, '#fffbe0', 0.85 * f);
          });
        };
        g.flow(24, 17, { speed: 5, up: true, wob: 4, span: 100, wind: 1.4, top: -2 }, (i, x, y, d) => d < 0.6 && lantern(x, y, 0.22 + 0.5 * d, i));
        g.hills('a', 51, 84, 6, { top: '#5b2c5e', low: '#3b1d4b', len: 380 });
        g.water(88, '#7a3a63', '#1b1033', { glint: '#ffc58a', ga: 0.5, n: 60 });
        g.flow(9, 23, { speed: 7, up: true, wob: 5, span: 134, wind: 1.6 }, (i, x, y, d) => lantern(x, y, 0.95 + 0.7 * d, i + 40));
      },
    },
    {
      id: 107, name: 'עיר בלילה', css: css('180deg', '#0a1230', '#27305e 55%', '#a5587a 78%', '#141a38'),
      draw(g) {
        const { W, t } = g;
        g.sky('#070d26', '#1a2352', '#543a72', '#c4657c', '#ff9d73');
        g.stars(61, 40, 45);
        const moon = W * 0.2;
        g.glow(moon, 22, 26, '#dfe6ff', 0.5);
        g.layer('mn', () => {
          g.dot(moon, 22, 6.4, '#f4f2e6');
          g.dot(moon + 2, 20.4, 1.3, 'rgba(180,180,170,.35)');
          g.dot(moon - 2, 23.6, 1.7, 'rgba(180,180,170,.3)');
        });
        const city = (key, seed, base, lo, hi, wall, top, off, len, win) => {
          const B = [];
          for (let x = 0, i = 0; x < len; i++) {
            const w = min(len - x, 7 + 11 * rnd(i, seed));
            B.push([x, w, base - lerp(lo, hi, rnd(i, seed + 1) ** 1.5), i]);
            x += w + (rnd(i, seed + 2) > 0.7 ? 2 : 0);
          }
          g.strip(key, len, off, () => {
            for (const [x, w, y, i] of B) {
              g.rect(g.v(y, base, [top, wall]), y, 101, x + 1, x + w - 0.6);
              if (rnd(i, seed + 3) > 0.62) g.seg(x + w / 2, y, x + w / 2, y - 7, top, 0.5);
              if (!win) continue;
              for (let yy = y + 2.4; yy < base - 2; yy += 3.1)
                for (let xx = x + 1.5; xx < x + w - 2; xx += 2.3) {
                  const r = rnd(((xx * 9) | 0) * 131 + ((yy * 9) | 0), seed);
                  if (r > 0.5) g.rect(rgba(r > 0.86 ? '#bfe3ff' : '#ffd587', 0.35 + 0.6 * rnd((xx * 7) | 0, (yy * 7) | 0)), yy, yy + 1.1, xx + 1, xx + 0.1);
                }
            }
          });
          return B;
        };
        city('far', 71, 88, 18, 46, '#4a3a68', '#352f60', t * 0.8, 300, false);
        g.glow(W / 2, 86, W * 0.7, '#ff8f70', 0.4, 20);
        const B = city('near', 77, 89, 14, 60, '#141a3a', '#0c1330', t * 2, 340, true);
        for (const [x, w, y, i] of B) {
          if (rnd(i, 80) < 0.62) continue;
          const xx = mod(x + w / 2 + t * 2, 340);
          for (let q = xx - 340; q < W; q += 340) g.glow(q, y - 7, 3.4, '#ff4a4a', 0.35 + 0.65 * smooth(-0.2, 0.7, sin(t * 2.6 + i)));
        }
        g.water(89, '#2a2450', '#0a0f28', { glint: '#ffce8a', ga: 0.75, n: 80, dir: 0.4 });
        // the lights of cars along the water
        g.add(() => {
          for (let i = 0; i < 16; i++) {
            const dir = i % 2 ? 1 : -1;
            const x = mod(rnd(i, 90) * W + dir * t * (20 + 9 * rnd(i, 91)), W + 20) - 10;
            g.glow(x, 88.4, 4, dir > 0 ? '#fff1c2' : '#ff5548', 0.95, 1.6);
          }
        });
      },
    },
    {
      id: 108, name: 'קרני שמש', css: css('180deg', '#f3e6a8', '#a8bf78 45%', '#3f6b4a'),
      draw(g) {
        const { W, t, c } = g;
        g.sky('#fff4c4', '#d9d98c', '#8fae6a', '#4c7a50');
        const sx = W * 0.7;
        g.glow(sx, 2, 95, '#fffbe0', 1, 80);
        const trunks = (key, seed, n, col, w, off) =>
          g.strip(key, 360, off, () => {
            for (let i = 0; i < n; i++) {
              const x = ((i + 0.2 + 0.6 * rnd(i, seed)) / n) * 360;
              const q = w * (0.6 + 0.8 * rnd(i, seed + 1));
              g.both(x, 20, 360, (z) => {
                g.shape(`M${z - q} 101Q${z - q * 0.55} 82 ${z - q * 0.5} 0H${z + q * 0.5}Q${z + q * 0.55} 82 ${z + q} 101Z`, col);
                if (w > 2.4) g.shape(`M${z + q * 0.3} ${20 + 20 * rnd(i, 5)}q${q * 2} -8 ${q * 4.4} -22l-.6 -.3q${-q * 2} 9 ${-q * 4.2} 15z`, col);
              });
            }
          });
        trunks('a', 3, 30, 'rgba(120,150,92,.55)', 1.6, t * 0.6);
        trunks('b', 7, 17, 'rgba(74,110,72,.8)', 2.6, t * 1.2);
        g.soft('r', 4, () => {
          g.add(() => {
            for (let i = 0; i < 15; i++) {
              const m = PI * 0.5 + (i / 14 - 0.36) * 1.9 + sin(t * 0.25 + i) * 0.05;
              const a = 0.12 + 0.3 * smooth(-0.8, 1, sin(t * 0.9 + i * 1.9));
              const L = 150;
              const d = 0.035 + 0.03 * rnd(i, 4);
              c.fillStyle = g.rad(sx, -12, L, [[0, '#fff6c8', a], [0.6, '#fff0b0', a * 0.6], [1, '#fff0b0', 0]]);
              c.beginPath();
              c.moveTo(sx, -12);
              c.lineTo(sx + cos(m - d) * L, -12 + sin(m - d) * L);
              c.lineTo(sx + cos(m + d) * L, -12 + sin(m + d) * L);
              c.fill();
            }
          });
        });
        g.hills('h', 5, 90, 5, { top: '#4d7a48', low: '#2c5638' });
        trunks('c', 11, 7, '#274a38', 5, t * 2.2);
        g.hills('h2', 8, 98, 4, { top: '#234836', low: '#183527', off: t * 2.2 });
        g.add(() =>
          g.flow(34, 13, { speed: 4, wob: 7, wind: 4 }, (i, x, y, d) => g.glow(x, y, 0.9 + 1.7 * d, '#fffbd8', 0.3 + 0.7 * smooth(-0.5, 1, sin(t * 1.7 + i * 2))))
        );
      },
    },
    {
      id: 109, name: 'שרשרת אורות', css: css('180deg', '#141b3c', '#33305e 60%', '#5b3b62'),
      draw(g) {
        const { W, t } = g;
        g.sky('#0f1636', '#2a2a5c', '#5a3c6a', '#8a5068');
        g.stars(18, 30, 60);
        g.hills('a', 15, 88, 7, { top: '#2b2350', low: '#1a1638', trees: { gap: 8, h: 20, color: '#292150' } });
        g.hills('b', 19, 99, 4, { top: '#130f2b', low: '#0e0b22' });
        const C = ['#ffcf70', '#ff8d7a', '#ffe3a0', '#8fe0c8', '#ffb4d0'];
        const wire = (y0, sag, n, ph, s, dim) => {
          const span = W / n;
          const y = (x) => {
            const q = mod(x / span, 1);
            return y0 + sag * 4 * q * (1 - q) * (1 + 0.1 * sin(t * 1.1 + ph + Math.floor(x / span) * 2));
          };
          const sway = (x) => sin(t * 1.25 + x * 0.03 + ph) * 1.6;
          g.line((x) => y(x), `rgba(10,10,28,${dim ? 0.55 : 0.9})`, 0.45, 0, W, 2);
          const m = Math.round(W / (s * 9.5));
          for (let i = 0; i < m; i++) {
            const x = ((i + 0.5) / m) * W;
            const yy = y(x);
            const col = C[i % 5];
            const b = 0.55 + 0.45 * sin(t * 1.9 - i * 0.75 + ph);
            g.at(x, yy, sway(x) * 0.09, s, () => {
              g.add(() => g.glow(0, 3.4, 10, col, (dim ? 0.35 : 0.62) * (0.35 + 0.65 * b)));
              g.rect('#171532', -0.2, 1.4, 0.4, -0.4);
              g.shape('M-.6 1.2C-2.3 2.6 -1.9 5.6 0 6.2C1.9 5.6 2.3 2.6 .6 1.2Z', mix(mix(col, '#1a1838', 0.45), '#fffdf0', 0.15 + 0.7 * b));
              g.oval(-0.6, 3, 0.35, 0.8, 'rgba(255,255,255,.7)');
            });
          }
        };
        wire(-4, 20, 4, 2, 0.6, true);
        wire(3, 28, 3, 0, 0.92, false);
        wire(-10, 58, 2, 4, 1.25, false);
      },
    },
    {
      id: 110, name: 'מגדלור', css: css('180deg', '#0a1836', '#28487a 55%', '#6d7ea4 68%', '#0b2140 69%'),
      draw(g) {
        const { W, t, c } = g;
        const hor = 68;
        g.rect(g.v(0, hor, ['#081330', '#1c3a6c', '#56689a', '#c28c9c']), 0, hor);
        g.stars(9, 44, 46);
        g.clouds('a', 4, 26, 44, { top: '#7c8bb8', low: '#33507f', off: t * 3, cover: -0.05, a: 0.65, per: 6 });
        g.water(hor, '#3b5a88', '#081a36', { glint: '#c8d8ff', ga: 0.3, n: 90 });
        const lx = W * 0.82;
        const ly = 27;
        // the beam sweeps round: wide and strong when it points at us
        const an = t * 0.95;
        g.soft('b', 4, () => {
          g.add(() => {
            for (const q of [0, PI]) {
              const dx = cos(an + q);
              const near = sin(an + q);
              const L = W * 1.05 * abs(dx) + 8;
              const w = 5 + 13 * (0.5 + 0.5 * near);
              const a = (0.35 + 0.35 * near) * smooth(0, 0.25, abs(dx)) + 0.1;
              const x1 = lx + Math.sign(dx) * L;
              c.fillStyle = g.lin(lx, 0, x1, 0, [[0, '#fff6cf', a], [0.35, '#ffeebb', a * 0.55], [1, '#ffeebb', 0]]);
              c.beginPath();
              c.moveTo(lx, ly - 1);
              c.lineTo(x1, ly - w + near * 5);
              c.lineTo(x1, ly + w + near * 5);
              c.lineTo(lx, ly + 1);
              c.fill();
            }
          });
        });
        const waves = (y, a, k, sp, top, low, lit) => {
          const f = (x) => y + a * sin(x * k + t * sp) + a * 0.5 * sin(x * k * 2.3 - t * sp * 0.7);
          g.under(f, g.v(y - a, 101, [top, low]));
          g.line(f, lit, 0.4);
        };
        waves(80, 1.3, 0.07, 1.3, '#25477a', '#0e2850', 'rgba(200,220,255,.35)');
        g.layer('lh', () => {
          g.shape(`M${lx - 34} 101Q${lx - 24} 82 ${lx - 11} 78Q${lx} 74 ${lx + 12} 79Q${lx + 30} 84 ${lx + 46} 101Z`, g.v(74, 101, ['#26364f', '#0b1526']));
          g.shape(`M${lx - 5} 79L${lx - 3.2} 32H${lx + 3.2}L${lx + 5} 79Z`, g.lin(lx - 5, 0, lx + 5, 0, ['#ffffff', '#f2ede4', '#b9b4c0']));
          for (const [a, b] of [[40, 48], [57, 65.5]]) g.shape(`M${lx - 3.2 - (a - 32) * 0.038} ${a}H${lx + 3.2 + (a - 32) * 0.038}L${lx + 3.2 + (b - 32) * 0.038} ${b}H${lx - 3.2 - (b - 32) * 0.038}Z`, g.lin(lx - 5, 0, lx + 5, 0, ['#ff6a5c', '#dc3f40', '#8d2433']));
          g.shape(`M${lx - 4.6} 31H${lx + 4.6}V32.6H${lx - 4.6}Z`, '#1d2738');
          g.shape(`M${lx - 2.6} 23.6H${lx + 2.6}V31H${lx - 2.6}Z`, '#ffe9ad');
          g.shape(`M${lx - 3.4} 23.8Q${lx} 17.4 ${lx + 3.4} 23.8Z`, '#b9343c');
          g.shape(`M${lx + 9} 80V73L${lx + 14} 69L${lx + 19} 73V82Z`, '#d9d2cf');
          g.shape(`M${lx + 8} 73.4L${lx + 14} 68L${lx + 20} 73.4Z`, '#a8343c');
          g.rect('#ffd98a', 75.4, 78, lx + 13, lx + 14.6);
        });
        g.add(() => g.glow(lx, ly, 15, '#fff3c0', 0.6 + 0.4 * max(0, sin(an) ** 2)));
        waves(90, 2, 0.05, 1.7, '#1a3a68', '#081d3e', 'rgba(210,228,255,.45)');
        waves(97, 2.2, 0.04, 2.1, '#0f2a52', '#06152e', 'rgba(210,228,255,.35)');
      },
    },
    {
      id: 161, name: 'גלגל ענק', css: css('180deg', '#141338', '#4a2a68 55%', '#a5506e 85%', '#1c1434'),
      draw(g) {
        const { W, t } = g;
        g.sky('#0e1032', '#36245f', '#7b3b72', '#d8717a');
        g.stars(22, 34, 50);
        const x = W * 0.2;
        const y = 46;
        const R = 37;
        const an = t * 0.2;
        g.strip('city', 300, t * 0.9, () => {
          for (let i = 0; i < 30; i++) {
            const h = 7 + 21 * rnd(i, 4);
            g.rect('#2c2052', 94 - h, 101, i * 10 + 1, i * 10 + 8);
            for (let k = 0; k < 7; k++) if (rnd(k, i) > 0.45) g.dot(i * 10 + 2 + 5 * rnd(k, i + 9), 96 - h + (h - 3) * rnd(k, i + 5), 0.42, 'rgba(255,214,140,.85)');
          }
        });
        g.glow(x, y, 62, '#ff7ab8', 0.42);
        g.shape([[x - 1.4, y], [x - 21, 97], [x - 17.5, 97], [x, y + 6], [x + 17.5, 97], [x + 21, 97], [x + 1.4, y]], '#3d2a63');
        g.at(x, y, an, 1, () => {
          g.ring(0, 0, R, '#f3b6d8', 0.9);
          g.ring(0, 0, R - 5, '#9a74c8', 0.5);
          g.ring(0, 0, R * 0.45, '#9a74c8', 0.4);
          for (let i = 0; i < 16; i++) {
            const m = (i * TAU) / 16;
            g.seg(0, 0, cos(m) * R, sin(m) * R, 'rgba(214,170,232,.75)', 0.45);
          }
        });
        const C = ['#ff6b8b', '#ffd166', '#5ce1e6', '#b79bff'];
        g.add(() => {
          for (let i = 0; i < 48; i++) {
            const m = an + (i * TAU) / 48;
            const on = 0.35 + 0.65 * smooth(0, 1, sin(t * 4 - i * 0.79));
            g.glow(x + cos(m) * R, y + sin(m) * R, 3, i % 2 ? '#ffe2a0' : '#ff8fc8', on);
          }
        });
        for (let i = 0; i < 8; i++) {
          const m = an + (i * TAU) / 8;
          g.at(x + cos(m) * R, y + sin(m) * R, sin(t * 1.4 + i) * 0.1, 1, () => {
            g.shape('M-3 2.6Q-3 6.6 0 6.6Q3 6.6 3 2.6Z', C[i % 4]);
            g.shape('M-3.4 1.4Q0 -1.6 3.4 1.4Z', mix(C[i % 4], '#ffffff', 0.35));
            g.seg(-2.6, 1.4, -2.6, 2.8, '#fff', 0.3);
            g.seg(2.6, 1.4, 2.6, 2.8, '#fff', 0.3);
          });
        }
        g.glow(x, y, 8, '#fff2c8', 0.9);
        g.dot(x, y, 2.6, '#ffe9b0');
        // a carousel tent and bunting on the other side
        const cx = W * 0.82;
        g.layer('tent', () => {
          for (let i = 0; i < 8; i++) g.shape([[cx, 57], [cx - 22 + i * 5.5, 73], [cx - 22 + (i + 1) * 5.5, 73]], i % 2 ? '#ffe7c4' : '#ff6b81');
          g.rect('#5a2f63', 73, 95, cx - 18, cx + 18);
          g.rect('#c9507c', 73, 76, cx - 22, cx + 22);
          g.rect('#ffd98a', 92.4, 95, cx - 20, cx + 20);
        });
        for (let i = 0; i < 6; i++) {
          const q = sin(t * 0.8 + (i * TAU) / 6);
          const z = cos(t * 0.8 + (i * TAU) / 6);
          if (z < -0.2) continue;
          const yy = 84 + 1.8 * sin(t * 2.4 + i);
          g.seg(cx + q * 15, 76, cx + q * 15, 93, '#ffe2a0', 0.4);
          g.oval(cx + q * 15, yy, 2.6, 1.5, C[i % 4]);
          g.dot(cx + q * 15 + 2.2, yy - 1.6, 1, C[i % 4]);
        }
        g.add(() => {
          for (let i = 0; i < 12; i++) g.glow(cx - 22 + i * 4, 76.6, 2.4, '#ffe0a0', 0.4 + 0.6 * smooth(-0.2, 0.8, sin(t * 5 - i)));
        });
        g.rect(g.v(94, 101, ['#1d1438', '#110c26']), 94);
      },
    },
    {
      id: 162, name: 'מדוזות זוהרות', css: css('180deg', '#071a3c', '#0d3a62 55%', '#04122b'),
      draw(g) {
        const { W, t, c } = g;
        g.sky('#0b2a5a', '#0a3a68', '#08254c', '#030f26');
        g.glow(W * 0.5, -8, W * 0.6, '#3fb6e6', 0.45, 60);
        g.add(() => g.flow(40, 3, { speed: 3, up: true, wob: 5 }, (i, x, y, d) => g.glow(x, y, 0.7 + 1.2 * d, '#8fe6ff', 0.3 + 0.4 * sin(t * 1.5 + i))));
        const jelly = (x, y, s, a, b, i) => {
          const p = t * 2.1 + i * 1.7;
          const q = sin(p);
          const wide = 1 + 0.13 * q;
          const tall = 1 - 0.13 * q;
          g.add(() => g.glow(x, y, 30 * s, a, 0.55));
          g.at(x, y, 0.13 * sin(t * 0.5 + i), s, () => {
            c.lineCap = 'round';
            for (let k = 0; k < 9; k++) {
              const x0 = (k - 4) * 2.1 * wide;
              const L = 22 + 11 * rnd(k, i + 60);
              c.strokeStyle = g.v(2, L, [[0, k % 2 ? a : b, 0.85], [1, a, 0]]);
              c.lineWidth = k % 3 === 1 ? 1.5 : 0.5;
              c.beginPath();
              for (let r = 0; r <= 1.001; r += 0.1) c.lineTo(x0 * (1 - 0.3 * r) + sin(p * 0.9 - r * 5 + k * 0.6) * 3.2 * r, 1.5 + L * r * tall);
              c.stroke();
            }
            c.scale(wide, tall);
            g.shape('M-11 2.6C-12 -13 12 -13 11 2.6C9 .8 7.6 4 5.5 2.4C3.6 4.6 1.8 2 0 4C-1.8 2 -3.6 4.6 -5.5 2.4C-7.6 4 -9 .8 -11 2.6Z', g.rad(0, -4, 15, [[0, '#ffffff', 0.85], [0.35, a, 0.75], [0.8, b, 0.55], [1, b, 0.85]]));
            g.shape('M-7 -1.6C-7 -8 7 -8 7 -1.6', null, 'rgba(255,255,255,.4)', 0.5);
            g.oval(-4, -5.6, 2.6, 1.1, 'rgba(255,255,255,.6)', -0.5);
          });
        };
        [[0.14, 58, 0.55, '#7de3ff', '#4a7bff', 0], [0.33, 30, 0.42, '#ff9be0', '#a05cff', 1], [0.9, 70, 0.5, '#8cffd8', '#2fa3d8', 2], [0.62, 26, 0.55, '#a9b4ff', '#6c5cff', 3], [0.82, 40, 1.35, '#ff9ed8', '#9a5cf5', 4], [0.17, 36, 1.25, '#7ff0ff', '#3f7bff', 5]].forEach(([u, y, s, a, b, i]) =>
          jelly(u * W + 9 * sin(t * 0.23 + i * 2), y + 11 * sin(t * 0.42 + i * 1.3), s, a, b, i)
        );
      },
    },
    {
      id: 163, name: 'לאור נרות', css: css('120deg', '#5a2f1c', '#2c1620 55%', '#150c16'),
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, W, 60, ['#4a2418', '#33191f', '#1c1019', '#2a151a']));
        const fl = (i) => 0.86 + 0.14 * n1(t * 4 + i * 9, 5) + 0.05 * n1(t * 11 + i, 6);
        g.glow(W * 0.17, 52, 105, '#ff9a3c', 0.62 * fl(0));
        g.glow(W * 0.86, 58, 80, '#ff8a35', 0.45 * fl(7));
        g.soft('bk', 3, () =>
          g.add(() => {
            for (let i = 0; i < 14; i++) {
              const x = rnd(i, 3) * W + 5 * sin(t * 0.3 + i);
              const y = 6 + rnd(i, 4) * 58 + 4 * sin(t * 0.4 + i * 2);
              const r = 3 + 6 * rnd(i, 5);
              g.a(0.16 + 0.22 * smooth(-1, 1, sin(t * 1.4 + i * 2)), () => g.dot(x, y, r, '#ffb35a'));
            }
          })
        );
        g.rect(g.v(88, 101, ['#5b2f1e', '#1e0f12']), 88);
        g.glow(W * 0.17, 90, 60, '#ffb05a', 0.7 * fl(0), 7);
        g.glow(W * 0.86, 90, 46, '#ffb05a', 0.55 * fl(7), 6);
        const candle = (x, y, w, h, i) => {
          g.layer('c' + i, () => {
            g.shape(`M${x - w} ${y}V${y - h}Q${x} ${y - h - w * 0.5} ${x + w} ${y - h}V${y}Q${x} ${y + w * 0.5} ${x - w} ${y}Z`, g.lin(x - w, 0, x + w, 0, ['#e8b98a', '#fff0d8', '#f0cfa4', '#a56b4a']));
            g.oval(x, y - h, w, w * 0.32, '#ffe9c4');
            g.oval(x, y - h, w * 0.72, w * 0.2, '#f5b765');
            g.shape(`M${x - w * 0.9} ${y - h + 1}q.4 6 1 7q.7 0 .7 -3l.5 -3z`, '#fff3dd');
            g.seg(x, y - h, x + 0.1, y - h - 1.8, '#3a1c12', 0.5);
          });
          const f = fl(i);
          const b = 0.32 * n1(t * 2.1 + i * 7, 8) + 0.12 * n1(t * 7 + i * 3, 9);
          const top = y - h - 1.4;
          g.glow(x, y - h + 2, w * 1.9, '#ff9c3c', 0.75 * f, 9);
          g.add(() => g.glow(x, top - 4, 24, '#ffa64a', 0.62 * f));
          g.at(x, top, b * 0.5, 1, () => {
            const H = 9.6 * f;
            g.shape([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map((k) => {
              const q = k / 10;
              const u = q <= 1 ? q : 2 - q;
              return [(q <= 1 ? -1 : 1) * 1.95 * sin(PI * u ** 0.62) * (1 - u * 0.25) + b * 4 * u * u, -H * u + 0.4];
            }), g.v(-H, 0, [[0, '#ffb347', 0.75], [0.35, '#ffd76a', 1], [0.75, '#fffbe6', 1], [1, '#6f9bff', 0.8]]));
          });
        };
        candle(W * 0.17 - 11, 93, 4.6, 26, 0);
        candle(W * 0.17 + 12, 95, 5.2, 18, 1);
        candle(W * 0.17 + 0.5, 96, 5.6, 37, 2);
        candle(W * 0.86 + 7, 94, 4.4, 17, 7);
        candle(W * 0.86 - 4, 96, 5.2, 29, 8);
        g.add(() => g.flow(16, 7, { speed: 9, up: true, wob: 4 }, (i, x, y, d) => g.glow(x, y, 0.7 + 0.8 * d, '#ffc27a', 0.5 * (y / 100))));
      },
    },
    {
      id: 164, name: 'חלון צבעוני', css: css('120deg', '#1a1430', '#2b2145 55%', '#120e22'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 100, ['#120e26', '#251b40', '#171230']));
        const x = W * 0.2;
        const y = 44;
        const C = ['#ff5d73', '#ffb23f', '#ffe27a', '#3fc99a', '#3f9bff', '#8a6bff', '#ff7ac0', '#5fe0e8'];
        // its colors fall across the room, turning slowly
        g.soft('l', 4, () => {
          g.add(() => {
            for (let i = 0; i < 16; i++) {
              const m = 0.12 + ((i + mod(t * 0.35, 2)) / 16) * 0.8 - 0.32;
              const a = 0.42 * smooth(0, 0.15, i / 16) * smooth(1, 0.8, i / 16) * (0.7 + 0.3 * sin(t + i));
              const L = W;
              const col = C[mod(i - Math.floor((t * 0.35) / 2) * 2, 8)];
              c.fillStyle = g.rad(x, y, L, [[0, col, a], [0.5, col, a * 0.55], [1, col, 0]]);
              c.beginPath();
              c.moveTo(x, y);
              c.lineTo(x + cos(m) * L, y + sin(m) * L);
              c.lineTo(x + cos(m + 0.052) * L, y + sin(m + 0.052) * L);
              c.fill();
            }
          });
        });
        g.glow(x, y, 66, '#fff1cc', 0.45);
        const R = 37;
        g.dot(x, y, R + 3, '#2f2747');
        g.ring(x, y, R + 2.4, '#5c4f80', 0.8);
        g.at(x, y, t * 0.09, 1, () => {
          const wave = (i, k) => 0.34 * smooth(0.1, 1, sin(t * 1.5 + i * 0.8 + k));
          for (let i = 0; i < 12; i++) {
            g.at(0, 0, (i * TAU) / 12, 1, () => {
              const seg = (r0, r1, w, col, k) => g.shape(`M${-w * r0} ${-r0}Q0 ${-r0 * 1.03} ${w * r0} ${-r0}L${w * r1} ${-r1}Q0 ${-r1 * 1.05} ${-w * r1} ${-r1}Z`, mix(col, '#ffffff', wave(i, k)));
              seg(27, 35.4, 0.235, C[(i * 3) % 8], 0);
              g.shape('M0 -10C6 -15 6 -22 0 -26.4C-6 -22 -6 -15 0 -10Z', mix(C[(i * 5 + 2) % 8], '#ffffff', wave(i, 2)));
              g.shape('M0 -25.8L5.6 -20.6L6.4 -24.6L3 -26.6ZM0 -25.8L-5.6 -20.6L-6.4 -24.6L-3 -26.6Z', mix(C[(i + 4) % 8], '#ffffff', wave(i, 1)));
            });
          }
          for (let i = 0; i < 12; i++)
            g.at(0, 0, ((i + 0.5) * TAU) / 12, 1, () => {
              g.seg(0, -9, 0, -36, '#1d1733', 0.9);
            });
          g.ring(0, 0, 26.7, '#1d1733', 1);
          g.dot(0, 0, 9.4, '#1d1733');
          for (let i = 0; i < 8; i++) g.at(0, 0, (i * TAU) / 8, 1, () => g.shape('M0 -1.8C2.6 -4 2.4 -7 0 -8.4C-2.4 -7 -2.6 -4 0 -1.8Z', mix(C[i], '#ffffff', wave(i, 3))));
          g.dot(0, 0, 1.8, '#fff4c4');
        });
        g.add(() => g.flow(30, 5, { speed: 3, wob: 6, wind: 3 }, (i, xx, yy, d) => g.glow(xx, yy, 0.7 + 1.3 * d, C[i % 8], 0.35 + 0.35 * sin(t * 1.3 + i))));
      },
    },
    {
      id: 165, name: 'מערת גבישים', css: css('180deg', '#140f33', '#2b1f63 50%', '#0b0a20'),
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, W, 100, ['#0f0c2a', '#271c5c', '#1a1446', '#0c0a22']));
        g.glow(W * 0.18, 78, 80, '#7f6bff', 0.7);
        g.glow(W * 0.84, 80, 72, '#38c8e8', 0.6);
        g.layer('rock', () => {
          g.under((x) => 13 + 9 * fbm(x * 0.05, 3, 4) - 14 * Math.exp(-(((x - W / 2) / (W * 0.3)) ** 2)), '#0a0820', -2, 1.4);
          for (let i = 0; i < 26; i++) {
            const x = rnd(i, 4) * W;
            const h = (6 + 20 * rnd(i, 5)) * (0.35 + abs(x / W - 0.5) * 1.6);
            g.shape([[x - 2.6, 5], [x + 2.6, 5], [x, 9 + h]], i % 2 ? '#0c0a26' : '#120f34');
          }
        });
        const P = ['#a58cff', '#63e2ff', '#ff8fe0', '#7ea2ff'];
        const gem = (x, y, h, w, lean, col, i) => {
          const b = 0.5 + 0.5 * sin(t * 1.5 + i * 1.3);
          g.at(x, y, lean, 1, () => {
            const T = -h;
            g.shape([[-w, 0], [-w, T + w * 1.5], [0, T], [-w * 0.15, 0]], g.v(T, 0, [mix(col, '#ffffff', 0.35 + 0.45 * b), mix(col, '#1a1250', 0.45)]));
            g.shape([[-w * 0.15, 0], [0, T], [w, T + w * 1.8], [w, 0]], g.v(T, 0, [mix(col, '#ffffff', 0.05 + 0.3 * b), mix(col, '#120d3a', 0.68)]));
            g.shape([[-w * 0.62, 0], [-w * 0.55, T + w * 1.6], [-w * 0.35, T + w * 1.1], [-w * 0.42, 0]], 'rgba(255,255,255,.28)');
            g.seg(0, T, -w * 0.15, 0, 'rgba(255,255,255,.4)', 0.3);
            // a light climbs through it
            const p = mod(t * 0.45 + i * 0.37, 1.6);
            if (p < 1) g.add(() => g.glow(-w * 0.1, T * p, w * 1.7, '#ffffff', 0.62 * sin(PI * p), w * 2.4));
          });
        };
        const bunch = (x, s, k) => {
          for (const [dx, h, w, l, c] of [[-15, 24, 3, -0.5, 1], [14, 27, 3.2, 0.44, 0], [-8, 40, 4, -0.24, 0], [8, 46, 4.2, 0.2, 2], [0, 59, 5.4, -0.02, k], [-19, 13, 2.2, -0.85, 2], [20, 15, 2.4, 0.8, 3], [3, 22, 3.4, 0.1, 3]]) gem(x + dx * s, 98, h * s, w * s, l, P[(c + k) % 4], dx + k * 9);
          g.add(() => g.glow(x, 88, 42 * s, P[k], 0.3 + 0.16 * sin(t * 1.5)));
        };
        bunch(W * 0.17, 1, 0);
        bunch(W * 0.86, 0.78, 1);
        g.under((x) => 96 + 2.4 * fbm(x * 0.07, 9, 3), '#080618');
        g.add(() => g.flow(34, 12, { speed: 5, up: true, wob: 5 }, (i, x, y, d) => g.glow(x, y, 0.8 + 1.5 * d, P[i % 4], 0.35 + 0.5 * smooth(-0.5, 1, sin(t * 2 + i)))));
        for (let i = 0; i < 7; i++) g.spark((i < 4 ? 0.17 : 0.86) * W + (rnd(i, 7) - 0.5) * 34, 40 + rnd(i, 8) * 44, 3.2, '#ffffff', max(0, sin(t * 1.7 + i * 2.2)) ** 4);
      },
    },
  ]);
})(typeof window !== 'undefined' ? window : globalThis);
