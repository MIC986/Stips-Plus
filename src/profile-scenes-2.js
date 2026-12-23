/* Stips++ — live profile backgrounds: skies (200 flowers). How a scene is written: profile-anim.js. */
(function (root) {
  'use strict';
  const A = root.StipsProfileAnim;
  if (!A) return;
  const { TAU, rnd, mod, clamp, lerp, smooth, n1, fbm, fbm2, rgba, mix, css } = A.kit;
  const { sin, cos, PI, max, min, abs, floor, exp } = Math;

  /** A shooting star every `gap` seconds or so: a bright head and a long tail. */
  function meteors(g, n, seed, o = {}) {
    const { W, t, c } = g;
    g.add(() => {
      for (let i = 0; i < n; i++) {
        const T = (o.every || 5) * (0.8 + 0.5 * rnd(i, seed));
        const q = t / T + rnd(i, seed + 1);
        const p = (q - floor(q)) * T * (o.speed || 1);
        if (p > 1.25) continue;
        const k = floor(q);
        const x0 = rnd(k * 13 + i, seed + 2) * W * 1.15;
        const y0 = -6 + rnd(k * 17 + i, seed + 3) * 34;
        const L = 95 + 50 * rnd(k, seed + 4);
        const e = p / 1.25;
        const x = x0 - L * e * 1.25;
        const y = y0 + L * e * 0.52;
        const a = smooth(0, 0.12, e) * smooth(1, 0.6, e);
        const tail = 34 * min(1, e * 3);
        const s = 0.5 + 0.8 * rnd(i, seed + 5);
        c.strokeStyle = g.lin(x, y, x + tail, y - tail * 0.415, [[0, '#ffffff', a], [0.25, o.color || '#a9c8ff', a * 0.55], [1, o.color || '#a9c8ff', 0]]);
        c.lineWidth = 0.9 * s;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + tail, y - tail * 0.415);
        c.stroke();
        g.glow(x, y, 5 * s, '#ffffff', a);
      }
    });
  }
  /** A lit moon with soft seas on it. */
  const moon = (g, x, y, r, o = {}) => {
    g.glow(x, y, r * 5.2, o.halo || '#cfdcff', (o.a || 0.5) * (0.9 + 0.1 * sin(g.t * 0.8)));
    g.layer('moon', () => {
      g.dot(x, y, r, g.rad(x - r * 0.35, y - r * 0.35, r * 1.5, o.colors || ['#fffdf2', '#ece9d8', '#b9b9c0']));
      const c = g.c;
      c.save();
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.clip();
      for (const [dx, dy, q, a] of [[-0.3, -0.25, 0.3, 0.2], [0.25, 0.05, 0.36, 0.18], [-0.15, 0.45, 0.24, 0.17], [0.45, -0.42, 0.16, 0.16], [-0.62, 0.15, 0.15, 0.14]]) g.dot(x + dx * r, y + dy * r, q * r, rgba('#8f93a8', a));
      if (o.crescent) {
        c.globalCompositeOperation = 'destination-out';
        g.dot(x + r * 0.55, y - r * 0.22, r * 0.93, '#000');
      }
      c.restore();
    });
  };

  A.register('anim2', [
    {
      id: 111, name: 'שמי לילה', css: css('180deg', '#060a24', '#16235a 60%', '#3b4a8a'),
      draw(g) {
        const { W, t } = g;
        g.sky('#050822', '#0e1a4a', '#26397c', '#4d5a9c');
        g.field('n', 150, 56, (u, v, o) => {
          const d = fbm2(u * 5, v * 2.4, 3, 5, 5);
          const e = fbm2(u * 4 + 9, v * 2, 8, 4, 4);
          o[0] = lerp(90, 190, e * 0.5 + 0.5); o[1] = lerp(90, 130, d * 0.5 + 0.5); o[2] = 235;
          o[3] = 150 * smooth(-0.05, 0.75, d) * (1 - v * 0.5);
        }, { len: 420, off: t * 3.5 });
        g.stars(3, 95, 92, { speed: 1.8 });
        moon(g, W * 0.2, 30, 13, { crescent: true, a: 0.55 });
        g.clouds('a', 6, 40, 62, { top: '#7d8cd0', low: '#2b3a7c', off: t * 5.5, cover: -0.02, a: 0.75 });
        g.clouds('b', 12, 64, 50, { top: '#93a0dc', low: '#22306c', off: t * 10, cover: 0.14, a: 0.92, len: 360 });
        meteors(g, 2, 7, { every: 7 });
      },
    },
    {
      id: 112, name: 'כוכבים נופלים', css: css('180deg', '#070a2a', '#2a2566 55%', '#a14d86'),
      draw(g) {
        const { W, t } = g;
        g.sky('#050824', '#171b52', '#46307a', '#a34d83', '#f08a7c');
        g.stars(41, 90, 80, { speed: 1.4 });
        meteors(g, 7, 3, { every: 2.6 });
        g.hills('a', 31, 84, 7, { top: '#5a2f68', low: '#35204f', off: t * 0.6 });
        g.hills('b', 35, 95, 6, { top: '#241539', low: '#150d28', off: t * 1.4, trees: { gap: 11, h: 15, color: '#1f1234' } });
        // someone watching
        const x = W * 0.83;
        g.layer('p', () => {
          g.shape(`M${x - 40} 101Q${x - 14} 86 ${x} 86Q${x + 20} 86 ${x + 44} 101Z`, '#0f0920');
          g.shape(`M${x - 3} 87L${x - 1.6} 79Q${x} 77.6 ${x + 1.6} 79L${x + 2.2} 84L${x + 6} 86.6H${x - 3}Z`, '#0f0920');
          g.dot(x - 0.2, 76.6, 1.9, '#0f0920');
        });
      },
    },
    {
      id: 113, name: 'שקיעה', css: css('180deg', '#43306e', '#d8607a 45%', '#ffb36b 64%', '#5b2f5c 65%'),
      draw(g) {
        const { W, t } = g;
        const hor = 66;
        const sx = W * 0.5;
        g.rect(g.v(0, hor, ['#35276a', '#8a3f7c', '#e8646f', '#ff9f61', '#ffd98a']), 0, hor);
        const sy = 52;
        g.add(() => g.rays(sx, sy, W * 0.72, 13, '#ffd08a', 0.2, t * 0.07));
        g.glow(sx, sy, 78, '#ffcf7a', 0.95, 62);
        g.dot(sx, sy, 13, g.v(sy - 13, sy + 13, ['#fffbe0', '#ffe28a', '#ffb45a']));
        g.clouds('a', 14, 2, 42, { top: '#ffb48a', low: '#7a3f7e', off: t * 5, cover: 0.02, a: 0.85, squash: 2.8 });
        g.clouds('b', 19, 26, 34, { top: '#ffe0a8', low: '#d1607c', off: t * 9, cover: -0.05, a: 0.85, squash: 3.4, len: 360 });
        g.birds(7, W - mod(t * 7 + 30, W + 90) + 45, 24 + 3 * sin(t * 0.3), 2.5, '#4a2456');
        g.hills('h', 8, hor + 1, 6, { top: '#7a3a6e', low: '#5a2c60', len: 420 });
        g.water(hor, '#c8586f', '#2b1a44', { glint: '#ffc48a', ga: 0.5, n: 90, sun: sx, sw: 20, sc: '#fff0b4', sa: 0.95 });
      },
    },
    {
      id: 114, name: 'עננים', css: css('180deg', '#2f7fd6', '#79bdf0 55%', '#d6eefb'), light: false,
      draw(g) {
        const { W, t } = g;
        g.sky('#1f6cc8', '#4a9be6', '#93cdf5', '#dbf1fc');
        const sx = W * 0.84;
        g.glow(sx, 10, 70, '#fffbe0', 0.85);
        g.add(() => g.rays(sx, 10, 120, 12, '#ffffff', 0.13, t * 0.09));
        g.clouds('a', 5, 6, 56, { top: '#ffffff', low: '#a9cdec', off: t * 5, cover: -0.06, a: 0.75, len: 460, per: 6 });
        g.clouds('b', 11, 22, 68, { top: '#ffffff', low: '#8fb9e2', off: t * 9.5, cover: 0.08, len: 430, edge: 0.2 });
        g.birds(5, mod(t * 8, W + 90) - 40, 24 + 3 * sin(t * 0.4), 2, '#3a5f8a');
        g.clouds('c', 23, 58, 62, { top: '#ffffff', low: '#b7d4ee', off: t * 17, cover: 0.32, len: 390, edge: 0.22 });
      },
    },
    {
      id: 115, name: 'הרים בלילה', css: css('180deg', '#081130', '#23417a 55%', '#6d86b8'),
      draw(g) {
        const { W, t } = g;
        g.sky('#060d2a', '#142a5e', '#3a5c98', '#93a8cc');
        g.stars(51, 70, 55, { speed: 1.2 });
        moon(g, W * 0.24, 22, 8.5, { a: 0.65 });
        g.peaks('a', 3, 74, 40, { top: '#6f8cc0', low: '#8ca3cc', per: 5, snow: g.v(30, 72, ['#eef4ff', '#a9bee0']), off: t * 0.5, len: 340 });
        g.clouds('m1', 9, 50, 34, { top: '#cfdcf2', low: '#7f98c6', off: t * 7, cover: 0.06, a: 0.7, squash: 3 });
        g.peaks('b', 8, 92, 42, { top: '#34508a', low: '#4a68a0', per: 6, snow: g.v(48, 84, ['#c9d8f2', '#6a86bb']), off: t * 1.1, len: 360 });
        g.clouds('m2', 13, 68, 32, { top: '#b7c8e6', low: '#5a75ab', off: -t * 10, cover: 0.08, a: 0.75, squash: 3.4, len: 380 });
        g.hills('c', 33, 96, 5, { top: '#14254f', low: '#0a1534', off: t * 2.2, trees: { gap: 6.5, h: 18, color: '#0f1d42' } });
        meteors(g, 1, 9, { every: 8 });
      },
    },
    {
      id: 116, name: 'להקת ציפורים', css: css('180deg', '#f7c9a0', '#f39a8c 50%', '#9a6a9a'), light: false,
      draw(g) {
        const { W, t } = g;
        g.sky('#5d6cb0', '#b981a8', '#f5a58f', '#ffd9a4');
        const sx = W * 0.78;
        g.glow(sx, 62, 74, '#fff0b8', 0.95);
        g.dot(sx, 62, 9, '#fff7d6');
        g.clouds('a', 7, 18, 44, { top: '#ffe0c0', low: '#c98098', off: t * 5, cover: -0.05, a: 0.8, squash: 3.2 });
        g.peaks('p', 12, 88, 22, { top: '#a56f9c', low: '#d18f98', off: t * 0.8, per: 5 });
        g.hills('h', 14, 95, 6, { top: '#6b4a82', low: '#4d3768', off: t * 2, trees: { gap: 9, h: 11, color: '#5f4279' } });
        g.c.save();
        g.c.translate(W, 0);
        g.c.scale(-1, 1);
        g.birds(9, mod(t * 8 + 20, W + 110) - 10, 24 + 3 * sin(t * 0.3), 1.7, '#8a5f8e', 1.2);
        g.birds(13, mod(t * 14 + 170, W + 150) - 10, 43 + 5 * sin(t * 0.4), 3.3, '#3f2c55', 1);
        g.c.restore();
      },
    },
    {
      id: 117, name: 'גשם', css: css('180deg', '#26364a', '#47607a 55%', '#7b93a6'),
      draw(g) {
        const { W, t, c } = g;
        g.sky('#1d2c40', '#3a5068', '#64809a', '#8fa9ba');
        g.clouds('a', 4, -14, 60, { top: '#8ea3b8', low: '#2c3d52', off: t * 6, cover: 0.3, len: 420 });
        g.peaks('p', 6, 84, 24, { top: '#4d6780', low: '#7f99ad', per: 5 });
        g.clouds('b', 9, 44, 42, { top: '#a9bccb', low: '#64809a', off: -t * 9, cover: 0, a: 0.6, squash: 3 });
        g.hills('h', 16, 90, 5, { top: '#2b4257', low: '#1d3044', trees: { gap: 7, h: 20, color: '#26394d' } });
        g.water(90, '#506a80', '#22364a', { glint: '#dcebf5', ga: 0.3, n: 40 });
        c.lineCap = 'round';
        for (const [n, sp, L, a, w, s] of [[90, 85, 6, 0.28, 0.3, 1], [60, 130, 10, 0.42, 0.45, 2], [24, 190, 17, 0.55, 0.7, 3]]) {
          c.strokeStyle = rgba('#dcecf8', a);
          c.lineWidth = w;
          c.beginPath();
          for (let i = 0; i < (n * W) / 300; i++) {
            const p = mod(rnd(i, s) + (t * sp * (0.9 + 0.2 * rnd(i, s + 9))) / 125, 1);
            const y = p * 125 - 14;
            const x = mod(rnd(i, s + 4) * (W + 40) - y * 0.16, W + 40) - 10;
            c.moveTo(x, y);
            c.lineTo(x - L * 0.16, y + L);
          }
          c.stroke();
        }
        for (let i = 0; i < W / 9; i++) {
          const q = t * 1.5 + rnd(i, 30) * 9;
          const p = q - floor(q);
          const k = floor(q);
          const d = rnd(k + i * 7, 31);
          g.a((1 - p) * 0.75, () => g.ring(rnd(k * 3 + i, 32) * W, 91.5 + d * 8, p * (3 + 5 * d), '#e4f1fa', 0.35, p * (0.8 + 1.3 * d)));
        }
      },
    },
    {
      id: 118, name: 'שלג', css: css('180deg', '#4a6a9a', '#8fb0d2 55%', '#e9f1f8'), light: false,
      draw(g) {
        const { W, t } = g;
        g.sky('#3c5c90', '#6f95c2', '#b2cce4', '#eef5fb');
        g.glow(W * 0.76, 26, 46, '#ffffff', 0.55);
        g.peaks('p', 15, 80, 34, { top: '#8fadcf', low: '#c9dcee', per: 5, snow: g.v(40, 80, ['#ffffff', '#cfe0f0']) });
        const snowy = (key, seed, y, amp, top, low, gap, h, col) =>
          g.hills(key, seed, y, amp, {
            top, low,
            more: (f, len) => {
              for (let i = 0, x = 0; x < len; i++) {
                x += gap * (0.45 + 1.1 * rnd(i, seed + 3));
                const s = h * (0.55 + 0.7 * rnd(i, seed + 4));
                g.both(x, s, len, (q) => {
                  const yy = f(q) + s * 0.06;
                  g.pine(q, yy, s, col);
                  for (let k = 1; k <= 5; k++) {
                    const a = yy - s + (s * 0.92 * k) / 5;
                    const w = s * 0.075 * k * 0.86;
                    g.shape(`M${q - w} ${a}Q${q - w * 0.55} ${a - s * 0.1} ${q - w * 0.12} ${a - s * 0.155}L${q + w * 0.3} ${a - s * 0.12}Q${q + w * 0.2} ${a - s * 0.06} ${q - w * 0.1} ${a - s * 0.075}Q${q - w * 0.5} ${a - s * 0.03} ${q - w} ${a}Z`, 'rgba(255,255,255,.93)');
                  }
                });
              }
            },
          });
        snowy('a', 21, 88, 5, '#dfeaf5', '#c3d6e8', 11, 26, '#6f93b8');
        snowy('b', 26, 99, 5, '#ffffff', '#dbe7f2', 24, 46, '#33587f');
        for (const [n, sp, r, a, s] of [[70, 9, 0.45, 0.8, 1], [46, 15, 0.95, 0.9, 2]]) {
          g.c.fillStyle = rgba('#ffffff', a);
          g.flow(n, s, { speed: sp, wob: 4, wind: 5 }, (i, x, y, d) => g.dot(x, y, r * (0.6 + d)));
        }
        g.flow(20, 6, { speed: 26, wob: 7, wind: 9 }, (i, x, y, d) => g.glow(x, y, 2.6 + 3.4 * d, '#ffffff', 0.85));
      },
    },
    {
      id: 119, name: 'כוכב לכת', css: css('120deg', '#0a0a26', '#241a4e 55%', '#0a0a22'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 100, ['#07071e', '#1a1444', '#2c1a55', '#0b0920']));
        g.field('n', 150, 50, (u, v, o) => {
          const d = fbm2(u * 4, v * 2, 5, 5, 4);
          o[0] = 190; o[1] = 90; o[2] = 210; o[3] = 130 * smooth(0, 0.8, d);
        }, { len: 420, off: t * 2.5 });
        g.stars(8, 90, 100, { speed: 1.6 });
        const x = W * 0.19;
        const y = 47;
        const R = 29;
        const band = (front) => {
          c.save();
          c.translate(x, y);
          c.rotate(-0.33);
          c.beginPath();
          c.rect(-90, front ? 0 : -60, 180, 60);
          c.clip();
          for (let i = 0; i < 9; i++) g.ring(0, 0, R * (1.32 + i * 0.075), rgba(['#ffe3b8', '#e8b98a', '#c98f7a', '#fff0d2', '#b67f86'][i % 5], i === 5 ? 0.12 : 0.82), 1.7, R * (1.32 + i * 0.075) * 0.24);
          // stones going round in it
          g.add(() => {
            for (let i = 0; i < 60; i++) {
              const m = rnd(i, 3) * TAU + t * (0.75 - 0.3 * rnd(i, 4));
              const q = R * (1.32 + 0.6 * rnd(i, 4));
              if (sin(m) > 0 === front) g.glow(cos(m) * q, sin(m) * q * 0.24, 1 + 1.2 * rnd(i, 5), '#fffbe8', 0.9);
            }
          });
          c.restore();
        };
        g.glow(x, y, R * 2, '#ff9d7a', 0.35);
        band(false);
        // the planet turns: its bands slide across
        c.save();
        c.beginPath();
        c.arc(x, y, R, 0, TAU);
        c.clip();
        c.translate(x, y);
        c.rotate(-0.33);
        g.field('pl', 190, 90, (u, v, o) => {
          const w = fbm2(u * 6, v * 5, 4, 4, 6) * 0.09;
          const q = v + w;
          const s = n1(q * 11, 9) * 0.5 + 0.5;
          const e = n1(q * 27, 12) * 0.5 + 0.5;
          const spot = exp(-(((u - 0.4) / 0.055) ** 2 + ((v - 0.64) / 0.07) ** 2));
          o[0] = lerp(196, 255, s) - 20 * e + 10 * spot; o[1] = lerp(108, 210, s) - 34 * e - 60 * spot; o[2] = lerp(96, 150, s) - 10 * e - 50 * spot;
        }, { len: R * 4.4, off: t * 4.6, y: -R, h: R * 2, from: -R });
        c.restore();
        c.save();
        c.beginPath();
        c.arc(x, y, R + 0.3, 0, TAU);
        c.clip();
        g.rect(g.rad(x - R * 0.5, y - R * 0.55, R * 1.85, [[0, '#fff8e0', 0.35], [0.4, '#fff8e0', 0], [0.62, '#1a0a30', 0.25], [1, '#0a0420', 0.94]]), 0, 100, x - R, x + R);
        c.restore();
        band(true);
        // a moon goes round, behind and in front
        const m = t * 0.4;
        const mx = W * 0.8 + cos(m) * W * 0.05;
        const my = 30 + sin(m) * 5;
        g.glow(mx, my, 20, '#9fb6ff', 0.5);
        g.dot(mx, my, 6, g.rad(mx - 2, my - 2, 9, ['#f2f5ff', '#a9b4dc', '#3b3f70']));
        g.dot(mx + 1.6, my + 1, 1.1, 'rgba(90,96,150,.4)');
        g.dot(mx - 1.4, my + 2, 0.8, 'rgba(90,96,150,.35)');
        meteors(g, 1, 5, { every: 6 });
      },
    },
    {
      id: 120, name: 'זריחה', css: css('180deg', '#6fa8d8', '#ffd6a0 60%', '#ffb27a'), light: false,
      draw(g) {
        const { W, t } = g;
        g.sky('#5b93cc', '#a9c8dc', '#ffe0a8', '#ffb678');
        const sx = W * 0.24;
        const sy = 60 + 1.5 * sin(t * 0.3);
        g.add(() => g.rays(sx, sy, W * 0.95, 15, '#fff2c0', 0.32, t * 0.11));
        g.glow(sx, sy, 70, '#fff6c8', 1);
        g.dot(sx, sy, 11, '#fffbe6');
        g.clouds('a', 3, 2, 46, { top: '#fff4dc', low: '#e8a98c', off: t * 6, cover: -0.04, a: 0.85, squash: 3 });
        g.peaks('p', 27, 84, 20, { top: '#c98f8a', low: '#f3bd93', off: t * 0.7, per: 5 });
        g.clouds('m', 8, 58, 30, { top: '#fff2dc', low: '#f4c49c', off: t * 11, cover: 0.1, a: 0.85, squash: 3.4 });
        g.hills('a', 41, 86, 6, { top: '#a9a05e', low: '#7f8a4c', off: t * 1.5, trees: { gap: 13, h: 9, color: '#6f7d48' } });
        g.hills('b', 44, 97, 6, { top: '#5e7d46', low: '#35572f', off: t * 3, rim: 'rgba(255,236,170,.8)' });
        g.birds(5, mod(t * 9, W + 80) - 30, 25 + 3 * sin(t * 0.4), 2.2, '#7a6a72');
      },
    },
    {
      id: 166, name: 'שביל החלב', css: css('180deg', '#05051a', '#16123e 60%', '#3a2350'),
      draw(g) {
        const { W, t, c } = g;
        g.sky('#04041a', '#0c0c30', '#1f1748', '#4a2c5c');
        c.save();
        c.translate(W / 2, 40);
        c.rotate(-0.24);
        c.translate(-W / 2, -40);
        g.field('mw', 300, 110, (u, v, o) => {
          const mid = abs(v - 0.5 - 0.06 * n1(u * 3, 6, 3)) * 2;
          const d = fbm2(u * 9, v * 4.2, 5, 6, 9);
          const dust = smooth(0.05, 0.42, fbm2(u * 8 + 3, v * 7, 15, 5, 8) + 0.34 - mid * 1.7);
          const core = exp(-((mid / 0.34) ** 2));
          const b = core * (0.62 + 0.75 * d) * (1 - 0.72 * dust);
          const hot = exp(-((mid / 0.15) ** 2));
          o[0] = 130 + 125 * hot + 50 * d; o[1] = 120 + 95 * hot; o[2] = 225 - 35 * hot; o[3] = 255 * clamp(b * 0.95);
        }, { len: 560, off: t * 4, y: -26, h: 128 });
        for (let i = 0; i < W * 0.8; i++) {
          const x = mod(rnd(i, 3) * 560 + t * 4, 560) - 60;
          if (x > W + 30) continue;
          const y = 38 + (rnd(i, 4) + rnd(i, 5) + rnd(i, 6) - 1.5) * 52;
          g.a(0.35 + 0.6 * sin(t * (1 + rnd(i, 8) * 2) + i) ** 2, () => g.dot(x, y, 0.24 + 0.4 * rnd(i, 7) ** 3, i % 5 ? '#ffffff' : '#ffd9b0'));
        }
        c.restore();
        g.stars(71, 40, 90, { speed: 1.6 });
        g.hills('h', 52, 95, 6, { top: '#0b0920', low: '#070616', trees: { gap: 9, h: 17, color: '#0a081c' } });
        // a small lit tent
        const x = W * 0.85;
        g.glow(x, 93, 18, '#ffb35a', 0.75 + 0.15 * n1(t * 3, 2));
        g.shape([[x, 83], [x - 9, 97], [x + 9, 97]], g.v(83, 97, ['#c9632e', '#ffc875']));
        g.shape([[x, 83], [x - 1.7, 97], [x + 1.7, 97]], '#5b2514');
        meteors(g, 2, 4, { every: 6 });
      },
    },
    {
      id: 167, name: 'קשת בענן', css: css('180deg', '#4d8fd0', '#9ccdec 60%', '#e4f3ee'), light: false,
      draw(g) {
        const { W, t, c } = g;
        g.sky('#3b7fc8', '#7ab7e6', '#bfe1f3', '#f1f8ef');
        g.glow(W * 0.08, 8, 60, '#fffbe0', 0.6);
        g.clouds('a', 17, 2, 58, { top: '#ffffff', low: '#9fc4e4', off: t * 5, cover: -0.05, a: 0.8 });
        const x = W * 0.5;
        const y = 108;
        const C = ['#ff5a5f', '#ff9a3c', '#ffe14a', '#4fd06a', '#3fa9f5', '#5a6bf0', '#a45be0'];
        g.soft('r', 2, () => {
          for (let i = 0; i < 7; i++) g.ring(x, y, W * 0.36 - i * 3, rgba(C[i], 0.62), 3.5, 90 - i * 3);
          // a brighter light runs along it
          c.lineCap = 'butt';
          const p = PI + mod(t * 0.32, 1.35) * PI - 0.17 * PI;
          const cc = g.c;
          for (let i = 0; i < 7; i++)
            for (let k = 0; k < 6; k++) {
              cc.strokeStyle = rgba(mix(C[i], '#ffffff', 0.5), 0.16);
              cc.lineWidth = 3.4;
              cc.beginPath();
              cc.ellipse(x, y, W * 0.36 - i * 3, 90 - i * 3, 0, p - 0.05 * (k + 1), p + 0.05 * (k + 1));
              cc.stroke();
            }
        });
        g.clouds('b', 25, 50, 62, { top: '#ffffff', low: '#a8c8e6', off: t * 12, cover: 0.14, len: 420, edge: 0.34 });
        g.birds(5, W - mod(t * 8, W + 80) + 30, 22 + 3 * sin(t * 0.4), 1.9, '#4a6a90');
        g.add(() => g.flow(18, 6, { speed: 8, wob: 3, wind: 3 }, (i, xx, yy, d) => g.spark(xx, yy, 1.4 + 1.4 * d, '#ffffff', max(0, sin(t * 2.4 + i * 2)))));
      },
    },
    {
      id: 168, name: 'עפיפונים', css: css('180deg', '#3f97e0', '#93cdf3 60%', '#e8f6e8'), light: false,
      draw(g) {
        const { W, t, c } = g;
        g.sky('#2f88dc', '#6fb6ee', '#bde2f8', '#f2faf0');
        g.clouds('a', 27, 4, 60, { top: '#ffffff', low: '#a9cfee', off: t * 7, cover: -0.02 });
        g.hills('a', 13, 90, 6, { top: '#8fce6a', low: '#5da850', off: t * 1.2 });
        g.hills('b', 17, 98, 5, { top: '#5fb14e', low: '#3c8a40', off: t * 2.4 });
        const kite = (u, y0, s, C, i) => {
          const x = u * W + 13 * sin(t * 0.55 + i * 2) + 4 * sin(t * 1.3 + i);
          const y = y0 + 9 * sin(t * 0.7 + i * 1.6) + 2 * sin(t * 1.9 + i);
          const r = 0.32 * sin(t * 0.8 + i) + (i % 2 ? 0.28 : -0.28);
          c.strokeStyle = 'rgba(255,255,255,.75)';
          c.lineWidth = 0.3;
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(x + (i % 2 ? 6 : -6), 78, u * W + (i % 2 ? 32 : -32), 104);
          c.stroke();
          g.at(x, y, r, s, () => {
            // the tail waves behind
            c.lineCap = 'round';
            c.strokeStyle = C[2];
            c.lineWidth = 0.8;
            c.beginPath();
            const T = (q) => [sin(t * 4.4 - q * 6 + i) * 3.2 * q, 12 + q * 25];
            for (let q = 0; q <= 1.001; q += 0.08) c.lineTo(...T(q));
            c.stroke();
            for (const q of [0.3, 0.6, 0.9]) {
              const [a, b] = T(q);
              g.shape(`M${a} ${b}L${a - 2.6} ${b - 1.5}V${b + 1.5}ZM${a} ${b}L${a + 2.6} ${b - 1.5}V${b + 1.5}Z`, C[(q * 10) % 3 | 0]);
            }
            g.shape('M0 -13L0 -2L-9 -2Z', C[0]);
            g.shape('M0 -13L9 -2L0 -2Z', C[1]);
            g.shape('M-9 -2L0 -2L0 12Z', C[1]);
            g.shape('M9 -2L0 12L0 -2Z', C[2]);
            g.shape('M0 -13L9 -2L0 -2Z', 'rgba(255,255,255,.22)');
            g.shape('M0 -13L9 -2L0 12L-9 -2ZM0 -13V12M-9 -2H9', null, 'rgba(255,255,255,.75)', 0.4);
          });
        };
        kite(0.62, 22, 0.55, ['#7a5cff', '#ff8fd0', '#ffd84d'], 3);
        kite(0.38, 25, 0.62, ['#12b5a6', '#c8f56a', '#ff7a59'], 1);
        kite(0.17, 38, 1.2, ['#ff5a5f', '#ffb52e', '#2f8fff'], 0);
        kite(0.84, 40, 1.1, ['#ffd23f', '#ff5fa2', '#1fbf8a'], 2);
      },
    },
    {
      id: 169, name: 'כדורים פורחים', css: css('180deg', '#5fa0dc', '#ffd9b4 65%', '#f6b58a'), light: false,
      draw(g) {
        const { W, t, c } = g;
        g.sky('#4a90d6', '#9cc7e6', '#ffe4c0', '#ffc596');
        g.glow(W * 0.55, 66, 80, '#fff3c8', 0.85, 46);
        g.clouds('a', 21, 6, 50, { top: '#ffffff', low: '#d8b8b8', off: t * 5, cover: -0.06, a: 0.8, squash: 2.6 });
        g.peaks('p', 18, 88, 20, { top: '#b08fae', low: '#eab9a4', off: t * 0.6, per: 5 });
        g.hills('h', 23, 97, 6, { top: '#7f9a5e', low: '#567a48', off: t * 1.6, trees: { gap: 12, h: 9, color: '#5b7a4a' } });
        const balloon = (u, y0, s, C, i, sp) => {
          const x = mod(u * W + t * sp, W + 70) - 35;
          const y = y0 + 6 * sin(t * 0.55 + i * 2);
          g.at(x, y, 0.05 * sin(t * 0.8 + i), s, () => {
            const n = 7;
            const edge = (q) => 17 * q;
            // the stripes turn slowly round the ball
            const sh = mod(t * 0.35 + i, 2);
            c.save();
            g.c.beginPath();
            c.moveTo(-3, 22);
            c.bezierCurveTo(-6, 12, -17, 8, -17, -5);
            c.bezierCurveTo(-17, -26, 17, -26, 17, -5);
            c.bezierCurveTo(17, 8, 6, 12, 3, 22);
            c.closePath();
            c.clip();
            for (let k = -1; k < n + 2; k++) {
              const a = ((k + sh - 1) / n) * PI - PI / 2;
              const b = ((k + sh) / n) * PI - PI / 2;
              const xa = edge(sin(clamp(a, -PI / 2, PI / 2)));
              const xb = edge(sin(clamp(b, -PI / 2, PI / 2)));
              g.shape(`M0 -22Q${xa * 1.35} -10 ${xa} -3Q${xa * 0.7} 12 ${xa * 0.18} 23H${xb * 0.18}Q${xb * 0.7} 12 ${xb} -3Q${xb * 1.35} -10 0 -22Z`, C[mod(k - (floor((t * 0.35 + i) / 2) * 2), C.length)]);
            }
            g.rect(g.rad(-6, -10, 30, [[0, '#ffffff', 0.45], [0.4, '#ffffff', 0], [0.7, '#3a1a40', 0.05], [1, '#3a1a40', 0.5]]), -24, 24, -18, 18);
            c.restore();
            g.seg(-2.7, 22, -2.2, 27, '#6b4a3a', 0.35);
            g.seg(2.7, 22, 2.2, 27, '#6b4a3a', 0.35);
            g.shape('M-2.9 27H2.9L2.4 31.4Q0 32.4 -2.4 31.4Z', g.lin(-3, 0, 3, 0, ['#c98a52', '#7d4a2a']));
            g.add(() => g.glow(0, 22, 5, '#ffcf6a', 0.75 * smooth(0.35, 0.9, sin(t * 1.3 + i * 2))));
          });
        };
        balloon(0.52, 22, 0.32, ['#ff8a5c', '#fff1d0'], 3, 2);
        balloon(0.33, 34, 0.45, ['#5b7cff', '#cfe0ff', '#ffd45c'], 1, 3);
        balloon(0.72, 28, 0.55, ['#17b39a', '#e9fff0', '#ffb347'], 4, 3.6);
        balloon(0.13, 38, 1.1, ['#ff4f6d', '#ffd45c', '#ff8f4a', '#fff3d8'], 0, 5);
        balloon(0.9, 44, 0.9, ['#7a4fe0', '#ff8fc4', '#ffe28a'], 2, 4.4);
      },
    },
    {
      id: 170, name: 'ברקים', css: css('180deg', '#12142e', '#343660 55%', '#5a5a86'),
      draw(g) {
        const { W, t, c } = g;
        // strikes: every couple of seconds, somewhere else each time; a double flash that fades
        const q = t / 2.3;
        const k = floor(q);
        const p = (q - k) * 2.3;
        const flash = p < 1 ? exp(-p * 7) + 0.75 * exp(-((p - 0.17) ** 2) * 700) : 0;
        g.sky('#0d1028', '#25284e', '#474a78', '#777a9e');
        const bx = (0.12 + 0.76 * rnd(k, 5)) * W;
        g.clouds('a', 6, -16, 66, { top: '#6c7099', low: '#191b38', off: t * 7, cover: 0.34, len: 420 });
        g.add(() => {
          g.glow(bx, 26, 120, '#8f9cff', 0.85 * flash, 62);
          g.glow(bx + 60 * sin(t * 0.7), 18, 60, '#7f74e8', 0.14 + 0.22 * max(0, n1(t * 5, 4)), 24);
        });
        if (flash > 0.02) {
          const path = (x, y, y1, s, w, fork) => {
            const pts = [[x, y]];
            for (let i = 1; y < y1; i++) {
              y += 4 + 4 * rnd(i, k + s);
              x += (rnd(i, k + s + 50) - 0.5) * 11;
              pts.push([x, min(y, y1)]);
              if (fork && rnd(i, k + s + 80) > 0.72) path(x, y, y + 18 + 14 * rnd(i, k), s + i * 11, w * 0.5, false);
            }
            const draw = (col, ww, a) => {
              c.strokeStyle = rgba(col, a * clamp(flash * 1.4));
              c.lineWidth = ww;
              c.lineJoin = 'round';
              c.beginPath();
              pts.forEach((z) => c.lineTo(z[0], z[1]));
              c.stroke();
            };
            draw('#7f8cff', w * 5, 0.22);
            draw('#b7c4ff', w * 2.2, 0.5);
            draw('#ffffff', w, 1);
          };
          g.add(() => path(bx, 28, 91, 3, 0.95, true));
        }
        g.clouds('b', 14, 4, 46, { top: '#8286ae', low: '#282b50', off: t * 12, cover: 0.02, a: 0.85, len: 380 });
        g.a(flash * 0.4, () => g.rect('#c9d2ff'));
        g.hills('h', 44, 91, 7, { top: '#1c1f40', low: '#10122a', trees: { gap: 8, h: 14, color: '#181a38' } });
        c.strokeStyle = 'rgba(205,215,250,.3)';
        c.lineWidth = 0.35;
        c.beginPath();
        for (let i = 0; i < W * 0.45; i++) {
          const y = mod(rnd(i, 1) + t * 1.15, 1) * 122 - 12;
          const x = mod(rnd(i, 2) * (W + 40) - y * 0.3, W + 40) - 10;
          c.moveTo(x, y);
          c.lineTo(x - 2.4, y + 8);
        }
        c.stroke();
      },
    },
  ]);
})(typeof window !== 'undefined' ? window : globalThis);
