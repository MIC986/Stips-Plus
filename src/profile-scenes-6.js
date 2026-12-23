/* Stips++ — live profile backgrounds: gold (1000 flowers). How a scene is written: profile-anim.js. */
(function (root) {
  'use strict';
  const A = root.StipsProfileAnim;
  if (!A) return;
  const { TAU, rnd, mod, clamp, lerp, smooth, n1, n2, rgba, rgb, mix, along, css } = A.kit;
  const { sin, cos, PI, max, min, abs, floor, exp, sqrt } = Math;
  const G = ['#5e390c', '#a8701f', '#e3ad48', '#ffe08a', '#fff8d8'];
  const METAL = ['#fff3bf', '#f0c25c', '#b97d24', '#6e430f'];

  /** The night the gold shines on. */
  const night = (g, a = '#120b1e', b = '#2c1a2e', c = '#1c1020') => {
    g.rect(g.lin(0, 0, g.W, 100, [a, b, '#3a2430', c]));
  };
  const dust = (g, n, seed, o = {}) =>
    g.add(() => g.flow(n, seed, { speed: o.speed || 5, up: true, wob: 6, grid: true }, (i, x, y, d) => {
      const a = 0.25 + 0.75 * max(0, sin(g.t * (1.6 + d) + i * 2)) ** 2;
      g.glow(x, y, 1 + 1.6 * d, '#ffd98a', a * (o.a || 0.9));
    }));
  const sparks = (g, n, seed, size = 3) => {
    for (let i = 0; i < n; i++) g.spark(rnd(i, seed) * g.W, rnd(i, seed + 1) * 94, size * (0.6 + 0.8 * rnd(i, seed + 2)), '#fff6d2', max(0, sin(g.t * 1.9 + i * 2.3)) ** 4);
  };

  A.register('gold', [
    {
      id: 151, name: 'זהב נוזלי', css: css('120deg', '#7a4a10', '#f0c050 45%', '#fff0b8 60%', '#a8701f'), light: false,
      draw(g) {
        const { W, t } = g;
        const asp = W / 100;
        const C = ['#4e2d08', '#8f5a16', '#c98a2c', '#f2c55c', '#fffbe2', '#f7d27a', '#b9781f', '#7a4a12', '#e0a63e'].map(rgb);
        g.field('g', 170, 60, (u, v, o) => {
          const x = u * asp;
          const w = 0.34 * sin(x * 1.3 - t * 0.5 + v * 2) + 0.2 * sin(x * 2.9 + v * 3.4 + t * 0.7);
          const h = sin(x * 1.25 + v * 2.3 + w * 3.2 + t * 0.55) * 0.55 + sin(v * 5.6 - x * 0.9 + w * 4 - t * 0.6) * 0.4;
          const q = clamp(h * 0.52 + 0.5) * (C.length - 1.001);
          const i = floor(q);
          const f = smooth(0, 1, q - i);
          o[0] = lerp(C[i][0], C[i + 1][0], f); o[1] = lerp(C[i][1], C[i + 1][1], f); o[2] = lerp(C[i][2], C[i + 1][2], f);
        }, { live: true });
        g.add(() => {
          const p = mod(t * 0.2, 1.6) - 0.3;
          g.at(p * W, 50, 0.4, 1, () => g.rect(g.lin(-24, 0, 24, 0, [[0, '#fff4c8', 0], [0.5, '#fff4c8', 0.3], [1, '#fff4c8', 0]]), -90, 90, -24, 24));
        });
        sparks(g, 14, 3, 4);
      },
    },
    {
      id: 152, name: 'קבוצת כוכבים', css: css('120deg', '#0b0c24', '#231a4a 55%', '#120c22'),
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, W, 100, ['#080920', '#1a1642', '#33204a', '#0e0a1e']));
        g.clouds('n', 7, 6, 88, { top: '#8a5a7a', low: '#3a2a66', off: t * 3, cover: 0.05, a: 0.4, squash: 2 });
        g.stars(8, 110, 100, { speed: 1.3 });
        const S = [
          [0.04, 24, [[0, 0], [15, 9], [27, 4], [39, 16], [56, 12], [66, 26], [50, 34], [39, 16]], 1],
          [0.6, 14, [[0, 14], [14, 0], [30, 7], [44, 0], [58, 15], [30, 7], [31, 30], [20, 44], [31, 30], [43, 42]], 1],
          [0.08, 70, [[0, 0], [16, -7], [32, 4], [22, 19], [6, 15], [0, 0]], 0.9],
          [0.84, 66, [[0, 0], [10, 12], [25, 8], [34, 22], [18, 28], [10, 12]], 0.9],
        ];
        S.forEach(([u, y0, P, s], k) => {
          const dx = 3 * sin(t * 0.3 + k);
          const at = (i) => [u * W + dx + P[i][0] * s, y0 + 2 * cos(t * 0.35 + k) + P[i][1] * s];
          // the lines draw themselves, hold, and fade
          const T = 7;
          const p = mod(t / T + k * 0.27, 1);
          const go = clamp(p / 0.45) * (P.length - 1);
          const a = 1 - smooth(0.86, 1, p);
          g.add(() => {
            for (let i = 0; i < P.length - 1 && i < go; i++) {
              const [x, y] = at(i);
              const [x1, y1] = at(i + 1);
              const q = min(1, go - i);
              const ex = lerp(x, x1, q);
              const ey = lerp(y, y1, q);
              g.seg(x, y, ex, ey, rgba('#ffc860', 0.22 * a), 1.8);
              g.seg(x, y, ex, ey, rgba('#ffe6a8', 0.9 * a), 0.45);
              if (q < 1) g.glow(ex, ey, 7, '#fff0c0', 1);
            }
          });
          P.forEach((_, i) => {
            const [x, y] = at(i);
            const on = i <= go ? a : 0.25;
            const b = 0.7 + 0.3 * sin(t * 2.4 + i * 1.7 + k);
            g.add(() => g.glow(x, y, 7, '#ffcb62', 0.75 * b * (0.35 + 0.65 * on)));
            g.spark(x, y, 3.4 * b * (0.7 + 0.3 * on), '#fff4cf', 0.55 + 0.45 * on);
          });
        });
        const q = mod(t, 5.5);
        if (q < 1) g.add(() => {
          const x = W * (0.75 - 0.5 * q);
          const y = 6 + 34 * q;
          for (let k = 0; k < 14; k++) g.seg(x + k * 2.4, y - k * 1.1, x + (k + 1) * 2.4, y - (k + 1) * 1.1, rgba('#ffe9b0', (1 - k / 14) * sin(q * PI)), 0.9 * (1 - k / 16));
        });
      },
    },
    {
      id: 153, name: 'נצנצים', css: css('120deg', '#6b4312', '#d9a441 50%', '#7a4c14'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 100, ['#5a360c', '#b67c26', '#e8b956', '#9a6418', '#4c2d0a']));
        // glitter: tiny plates, each flashing when the light reaches its angle
        const s = g.small ? 4.4 : 3;
        const L = t * 1.5;
        let n = 0;
        const P = [[], [], [], [], []];
        for (let y = 0; y < 101; y += s * 0.86) {
          const off = floor(y / (s * 0.86)) % 2 ? s / 2 : 0;
          for (let x = -off; x < W + s; x += s) {
            const r = rnd(n, 3);
            const l = 0.5 + 0.5 * sin(L * (0.7 + 0.9 * rnd(n, 5)) + r * 40 + x * 0.045 + y * 0.03);
            const w = 0.5 + 0.5 * sin(x * 0.022 - y * 0.03 - t * 1.1);
            const v = clamp(l ** 3 * 0.75 + w * 0.42 - 0.08);
            P[min(4, floor(v * 5))].push(x + (rnd(n, 7) - 0.5) * s * 0.5, y + (rnd(n, 8) - 0.5) * s * 0.5, r);
            n++;
          }
        }
        ['#6b430f', '#a8701f', '#dca63f', '#ffdc7c', '#fffbe8'].forEach((col, k) => {
          c.fillStyle = col;
          c.beginPath();
          const p = P[k];
          const h = s * (0.4 + 0.045 * k);
          for (let i = 0; i < p.length; i += 3) {
            const a = p[i + 2] * 6;
            const cx = cos(a) * h;
            const cy = sin(a) * h;
            c.moveTo(p[i] + cx, p[i + 1] + cy);
            c.lineTo(p[i] - cy, p[i + 1] + cx);
            c.lineTo(p[i] - cx, p[i + 1] - cy);
            c.lineTo(p[i] + cy, p[i + 1] - cx);
          }
          c.fill();
        });
        g.rect(g.lin(0, 0, W, 60, [[0, '#2a1604', 0.4], [0.5, '#2a1604', 0], [1, '#2a1604', 0.4]]));
        g.add(() => {
          for (let i = 0; i < 26; i++) {
            const a = max(0, sin(t * 2 + i * 2.4)) ** 5;
            const x = rnd(i, 13) * W;
            const y = rnd(i, 14) * 98;
            g.glow(x, y, 7, '#fff0b8', 0.5 * a);
            g.spark(x, y, 3 + 4 * rnd(i, 15), '#ffffff', a, 0.4 * sin(t + i));
          }
        });
      },
    },
    {
      id: 154, name: 'שמש זהב', css: css('180deg', '#7a2f14', '#e8952e 50%', '#ffdc80'), light: false,
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, 0, 100, ['#5c1f1a', '#a8451c', '#e08a2a', '#f8c65e']));
        const x = W / 2;
        const y = 42;
        g.glow(x, y, W * 0.55, '#ffcf5c', 0.8, 90);
        // three crowns of rays that turn against each other
        const ring = (n, r0, r1, w, rot, col, a) => {
          for (let i = 0; i < n; i++) {
            const m = rot + (i * TAU) / n;
            const L = r1 * (1 + 0.09 * sin(t * 2.2 + i * 1.9));
            const c0 = cos(m);
            const s0 = sin(m);
            g.a(a, () => g.shape(`M${x + cos(m - w) * r0} ${y + sin(m - w) * r0}L${x + c0 * L} ${y + s0 * L}L${x + cos(m + w) * r0} ${y + sin(m + w) * r0}Z`, col));
          }
        };
        const far = g.rad(x, y, W * 0.62, [[0, '#ffe08a', 0.75], [0.5, '#ffc04a', 0.3], [1, '#ffb03a', 0]]);
        ring(24, 20, W * 0.62, 0.075, t * 0.1, far, 0.75);
        ring(24, 20, W * 0.5, 0.045, -t * 0.13 + 0.13, far, 0.75);
        const wave = (n, r, L, rot) => {
          for (let i = 0; i < n; i++) g.at(x, y, rot + (i * TAU) / n, 1, () => {
            const q = 2.6 * sin(t * 2.4 + i * 1.3);
            g.shape(`M-3.4 ${-r}C${-3.6 + q} ${-r - L * 0.4} ${2.4 + q} ${-r - L * 0.55} ${q} ${-r - L}C${5 + q} ${-r - L * 0.55} ${0.4 + q} ${-r - L * 0.35} 3.4 ${-r}Z`, g.v(-r - L, -r, ['#ffeaa0', '#f2a92e', '#c9701a']));
          });
        };
        wave(14, 17, 17, t * 0.2);
        ring(14, 16, 29, 0.15, t * 0.2 + PI / 14, '#ffd766', 1);
        g.dot(x, y, 18.6, '#a8571a');
        g.dot(x, y, 17.8, g.rad(x - 6, y - 7, 27, ['#fffbe0', '#ffe07c', '#f0a530', '#c4741c']));
        g.ring(x, y, 14.4, 'rgba(168,87,26,.55)', 0.6);
        for (let i = 0; i < 28; i++) g.dot(x + cos((i * TAU) / 28 - t * 0.3) * 16.1, y + sin((i * TAU) / 28 - t * 0.3) * 16.1, 0.55, '#a8571a');
        for (let i = 0; i < 8; i++) g.at(x, y, (i * TAU) / 8 + t * 0.35, 1, () => g.shape('M0 -2.4C2.6 -5 2.4 -9 0 -12.4C-2.4 -9 -2.6 -5 0 -2.4Z', g.v(-12.4, -2, ['#fff6c8', '#e09428']), 'rgba(150,76,20,.6)', 0.35));
        g.dot(x, y, 2.7, '#fff8d8');
        for (const [k, sp, yy, u] of [['a', 7, 60, 0], ['b', -9, 70, 3]]) g.clouds(k, 11 + u, yy, 44, { top: '#ffe7a8', low: '#d9862e', off: t * sp, cover: 0.12, a: 0.85, squash: 2.8, len: 380 });
        dust(g, 22, 5);
      },
    },
    {
      id: 155, name: 'חלת דבש זהובה', css: css('120deg', '#8a4e0c', '#f0a820 50%', '#a8620f'), light: false,
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, W, 100, ['#6e3a08', '#a8620f', '#c67c16', '#5c3006']));
        const R = 10.4;
        const w = R * sqrt(3);
        const hex = (x, y, r) => {
          let p = '';
          for (let i = 0; i < 6; i++) p += (i ? 'L' : 'M') + (x + sin((i * PI) / 3) * r).toFixed(2) + ' ' + (y - cos((i * PI) / 3) * r).toFixed(2);
          return p + 'Z';
        };
        const c = g.c;
        for (let j = -1; j < 8; j++)
          for (let i = -1; i < W / w + 1; i++) {
            const x = i * w + (j % 2 ? w / 2 : 0);
            const y = j * R * 1.5 + 2;
            const k = i * 7.3 + j * 3.1;
            const l = 0.5 + 0.5 * sin(x * 0.026 - y * 0.032 - t * 1.25);
            const full = rnd(i + 5, j + 9) > 0.2;
            c.save();
            c.translate(x, y);
            const p = new Path2D(hex(0, 0, R * 0.9));
            c.fillStyle = full ? g.v(-R, R, [mix('#e8961a', '#ffe07a', l), mix('#c46f0c', '#ffb52e', l), mix('#8a4806', '#e08a18', l)]) : g.v(-R, R, ['#5a2e06', '#8a4e10']);
            c.fill(p);
            c.strokeStyle = mix('#ffcf5a', '#fff2b8', l);
            c.lineWidth = 0.9;
            c.stroke(p);
            if (full) {
              // honey moves inside and catches light
              c.clip(p);
              const s = 1.4 * sin(t * 1.3 + k);
              g.shape(`M${-R} ${-1 + s}Q${-R / 2} ${-3.4 - s} 0 ${-1 - s * 0.5}T${R} ${-1 - s}V${R}H${-R}Z`, rgba('#fff0a8', 0.16 + 0.12 * l));
              g.oval(-3.4 + s * 0.3, -4.4, 2.8, 1.3, rgba('#ffffff', 0.35 + 0.5 * l), -0.5);
              g.dot(3.4, 3.8 - mod(t * 1.6 + k, 9), 0.6, 'rgba(255,255,230,.6)');
            } else g.shape(hex(0, 0, R * 0.6), 'rgba(50,22,2,.5)');
            c.restore();
          }
        g.rect(g.lin(0, 0, 0, 100, [[0, '#3a1c02', 0], [0.7, '#3a1c02', 0], [1, '#3a1c02', 0.4]]));
        // honey drips from the top
        for (let i = 0; i < W / 26; i++) {
          const x = i * 26 + 12 + 7 * rnd(i, 3);
          const p = mod(t * 0.16 + rnd(i, 4), 1);
          const L = 6 + 13 * rnd(i, 5) + 10 * smooth(0, 0.7, p) * (1 - smooth(0.7, 0.78, p));
          const r = 1.9 + 1.2 * rnd(i, 6);
          g.shape(`M${x - r * 2.7} -1Q${x - r} 1 ${x - r} ${L * 0.6}V${L}a${r} ${r} 0 0 0 ${r * 2} 0V${L * 0.6}Q${x + r} 1 ${x + r * 2.7} -1Z`, g.lin(x - r, 0, x + r, 0, ['#e8930f', '#ffd45c', '#d07c0a']));
          g.seg(x - r * 0.35, 3, x - r * 0.35, L, 'rgba(255,255,230,.75)', 0.5);
          if (p > 0.74) {
            const q = (p - 0.74) / 0.26;
            g.at(x, L + 6 + 110 * q * q, 0, 1, () => g.shape('M0 -3.6Q2.6 .4 0 2.2Q-2.6 .4 0 -3.6Z', '#ffc23a'));
          }
        }
        const bee = (i) => {
          const a = t * (0.5 + 0.12 * i) + i * 2.4;
          const x = W * (0.5 + 0.44 * sin(a + i));
          const y = 40 + 24 * sin(a * 1.7 + i) + 1.6 * sin(t * 9 + i);
          const d = cos(a + i) > 0 ? 1 : -1;
          g.a(0.25, () => g.oval(x + 3, y + 7, 6, 3, '#2a1400'));
          g.at(x, y, 0.14 * sin(a * 3), 1.2 * d, () => {
            const f = 0.55 + 0.45 * sin(t * 34 + i);
            g.a(0.72, () => (g.at(-0.6, -3, -0.35, 1, () => g.oval(-1.6, -3.6, 2.4, 4.4, '#ffffff'), f), g.at(1.4, -3, 0.2, 1, () => g.oval(0.6, -4, 2.4, 4.8, '#ffffff'), f)));
            g.oval(0.6, 0, 7, 4.6, '#fff4cc');
            g.oval(0, 0, 5.6, 3.8, g.v(-4, 4, ['#ffe26a', '#f2a81c']));
            c.save();
            c.beginPath();
            c.ellipse(0, 0, 5.6, 3.8, 0, 0, TAU);
            c.clip();
            for (const q of [-3.6, -0.9, 1.8]) g.rect('#3a2010', -4, 4, q, q + 1.3);
            c.restore();
            g.dot(5, -0.4, 2.3, '#3a2010');
            g.dot(5.8, -0.9, 0.55, '#ffffff');
            g.shape('M5.6 -2.4Q6.6 -4.6 8 -4.8', null, '#3a2010', 0.4);
          }, 1.2);
        };
        for (let i = 0; i < 4; i++) bee(i);
      },
    },
    {
      id: 156, name: 'נוצות זהב', css: css('160deg', '#1c1226', '#4a2c34 55%', '#150d1a'),
      draw(g) {
        const { W, t, c } = g;
        night(g, '#160e22', '#33202e', '#150c1a');
        g.glow(W * 0.24, 30, 100, '#ffb040', 0.34);
        g.glow(W * 0.82, 60, 90, '#ff9a4a', 0.26);
        const feather = (x, y, s, r, f, i) =>
          g.at(x, y, r, s, () => {
            const b = 3 * sin(t * 1.1 + i);
            const l = 0.5 + 0.5 * sin(t * 1.6 + i * 2);
            // two vanes with cut barbs around a curved shaft
            for (const m of [-1, 1]) {
              let p = `M0 15`;
              for (let k = 0; k <= 11; k++) {
                const u = k / 11;
                const yy = 12 - u * 30;
                const w = 5.8 * sin(PI * min(1, 0.12 + u * 0.9)) ** 0.75 * m * (m > 0 ? 1 : 0.74);
                p += `L${(w + b * u * u).toFixed(2)} ${(yy - 1.8).toFixed(2)}L${(w * 0.86 + b * u * u).toFixed(2)} ${(yy - 1.2).toFixed(2)}`;
              }
              p += `L${b} -21Q${b * 0.4} -4 0 15Z`;
              g.shape(p, g.v(-21, 14, [mix(METAL[0], '#ffffff', 0.4 * l), METAL[1], METAL[2]]));
            }
            c.strokeStyle = 'rgba(110,64,12,.4)';
            c.lineWidth = 0.25;
            c.beginPath();
            for (let k = 0; k < 20; k++) {
              const u = k / 20;
              const yy = 12 - u * 29;
              const q = b * u * u;
              const w = 5.2 * sin(PI * min(1, 0.12 + u * 0.9)) ** 0.75;
              c.moveTo(q - w * 0.72, yy - 2);
              c.lineTo(q, yy + 1.6);
              c.lineTo(q + w, yy - 2);
            }
            c.stroke();
            g.shape(`M0 20Q${b * 0.2} 0 ${b} -21`, null, '#fff6cf', 0.6);
          }, s * f);
        const all = (n, seed, sp, s, o) => g.flow(n, seed, { speed: sp, wob: 16, grid: true, span: 150, top: -10, ...o }, (i, x, y, d) => {
          const w = t * (0.7 + 0.4 * d) + i * 2;
          feather(x, y, s * (0.75 + 0.5 * d), 1.1 * sin(w) + i, 0.6 + 0.4 * cos(w * 0.8), i);
        });
        g.soft('far', 3, () => g.a(0.55, () => all(9, 21, 6, 0.45)));
        all(10, 31, 9, 0.86);
        g.soft('near', 5, () => g.a(0.75, () => all(2, 41, 17, 2.1, { even: true })));
        dust(g, 34, 9);
        sparks(g, 8, 17);
      },
    },
    {
      id: 157, name: 'גלים יפניים', css: css('180deg', '#0c2140', '#143a66 55%', '#0a1a34'),
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, 0, 100, ['#0b1c3a', '#173c68', '#2a5a80']));
        const sx = W * 0.8;
        g.glow(sx, 26, 60, '#ffcf7a', 0.55);
        g.dot(sx, 26, 14, g.rad(sx - 4, 20, 22, ['#fff0b8', '#f0b84a', '#c9842a']));
        // gold clouds in bands
        const cloud = (u, y, s, sp) => {
          const x = mod(u * W + t * sp, W + 90) - 45;
          g.at(x, y, 0, s, () => {
            const q = g.lin(-24, 0, 24, 0, ['#b9781f', '#ffe49a', '#d9a03a']);
            g.shape('M-24 4a4 4 0 0 1 0 -8h9a5 5 0 0 1 9 -3a7 7 0 0 1 13 1a4.6 4.6 0 0 1 6 2h11a4 4 0 0 1 0 8z', rgba('#ffd98a', 0.14), q, 0.7);
            g.shape('M-17 1h12M-1 -1a3.4 3.4 0 1 1 3.4 -3.4M8 1h12', null, q, 0.5);
          });
        };
        cloud(0.12, 16, 1, 4);
        cloud(0.5, 27, 0.8, 6);
        cloud(0.66, 10, 0.7, 5);
        const rows = 6;
        for (let j = 0; j < rows; j++) {
          const R = 13 + j * 1.6;
          const y = 50 + j * 9.6 + 2.6 * sin(t * 1.2 + j * 0.9);
          const off = mod((j % 2 ? 1 : -1) * t * (4 + j * 1.6) + (j % 2 ? R : 0), R * 2);
          for (let i = -1; i < W / (R * 2) + 1; i++) {
            const x = i * R * 2 + off;
            const l = 0.5 + 0.5 * sin(t * 1.7 - x * 0.03 + j * 0.8);
            const C = [mix('#e0a63c', '#fff2b8', l), mix('#14406e', '#24689a', l * 0.6), '#0f2f58'];
            for (const [q, col] of [[1, C[0]], [0.93, C[1]], [0.72, C[0]], [0.67, C[2]], [0.46, C[0]], [0.41, C[1]], [0.2, C[0]]]) g.dot(x, y, R * q, col);
          }
        }
        // two great waves with curling foam
        const big = (x, s, dir, k) =>
          g.at(x, 102 + 2.4 * sin(t * 1.1 + k), 0.055 * sin(t * 1.1 + k), s * dir, () => {
            const gold = g.lin(-30, 0, 30, -40, ['#c98a2c', '#fff0b0', '#e0a840']);
            g.shape('M-46 8C-30 0 -24 -22 -8 -36C6 -48 27 -46 32 -29C35 -17 24 -10 17 -15C12 -19 15 -26 21 -25C16 -31 5 -27 3 -14C1 0 8 6 22 8Z', g.v(-46, 6, ['#2f7cab', '#17507f', '#0e3059']), gold, 1.3);
            g.shape('M-34 6C-20 -2 -15 -20 -4 -30C5 -38 18 -39 25 -31M-24 7C-11 0 -9 -14 0 -23C6 -29 13 -31 18 -29M-13 7C-4 2 -5 -8 .6 -15', null, gold, 0.85);
            for (let i = 0; i < 9; i++) {
              const m = -2.5 + i * 0.42;
              const fx = 14 + cos(m) * 19;
              const fy = -29 + sin(m) * 15;
              const q = 2.6 + 0.6 * sin(t * 2.4 + i);
              g.dot(fx, fy, q, '#fff6da');
              g.ring(fx, fy, q, gold, 0.55);
              const p = mod(t * 0.6 + i * 0.13, 1);
              g.a(1 - p, () => g.dot(fx + cos(m) * 13 * p + 3 * p, fy + sin(m) * 12 * p + 15 * p * p, 1.1 * (1 - 0.5 * p), '#fff0c0'));
            }
          }, s);
        big(W * 0.17, 1.22, 1, 0);
        big(W * 0.9, 0.92, -1, 2);
        sparks(g, 9, 7);
      },
    },
    {
      id: 158, name: 'זיקוקים', css: css('180deg', '#0a0a20', '#241838 60%', '#3a2436'),
      draw(g) {
        const { W, t, c } = g;
        g.sky('#070818', '#15122e', '#2c1c3a', '#4a2c38');
        g.stars(6, 50, 60, { speed: 1 });
        const X = (n) => W * [0.18, 0.8, 0.5, 0.32, 0.68, 0.08, 0.92][mod(n, 7)] + (rnd(n, 3) - 0.5) * 20;
        const C = [['#ffd36a', '#fff4c8'], ['#ffb347', '#ffe9b0'], ['#fff0b8', '#ffffff'], ['#ff8f5a', '#ffe0a0'], ['#ffcf4a', '#fff8dc']];
        let flash = 0;
        g.add(() => {
          for (let s = 0; s < 5; s++) {
            const T = 3.3;
            const z = t / T + s / 5;
            const n = floor(z) * 5 + s;
            const p = (z - floor(z)) * T;
            const x = X(n);
            const y = 18 + 26 * rnd(n, 5);
            const [a, b] = C[mod(n, 5)];
            const up = 0.75;
            if (p < up) {
              const q = 1 - (1 - p / up) ** 2;
              const yy = lerp(104, y, q);
              for (let k = 0; k < 9; k++) g.seg(x + sin(k + t * 20) * 0.3, yy + k * 2.2, x, yy + (k + 1) * 2.2, rgba(a, 0.8 * (1 - k / 9)), 0.9 * (1 - k / 11));
              g.glow(x, yy, 5, b, 1);
              continue;
            }
            const e = (p - up) / (T - up);
            const R = (23 + 13 * rnd(n, 6)) * (1 - (1 - min(1, e * 1.25)) ** 3);
            const fall = 15 * e * e;
            const al = (1 - e) ** 1.25;
            flash = max(flash, 1 - e * 5);
            g.glow(x, y, 44, a, max(0, 1 - e * 3) * 0.9);
            const kind = mod(n, 3);
            const rays = kind === 1 ? 26 : 34;
            c.lineCap = 'round';
            for (let k = 0; k < rays; k++) {
              const m = (k * TAU) / rays + rnd(n, 8) * 3;
              const r = R * (kind === 2 ? (k % 2 ? 1 : 0.6) : 0.82 + 0.26 * rnd(k, n));
              const ex = x + cos(m) * r;
              const ey = y + sin(m) * r + fall * (kind === 1 ? 1.7 : 1);
              const r0 = r * (kind === 1 ? 0.3 : 0.64);
              c.strokeStyle = rgba(k % 3 ? a : b, 0.85 * al);
              c.lineWidth = 0.6;
              c.beginPath();
              c.moveTo(x + cos(m) * r0, y + sin(m) * r0 + fall * 0.45);
              c.quadraticCurveTo(x + cos(m) * r * 0.85, y + sin(m) * r * 0.85 + fall * 0.6, ex, ey);
              c.stroke();
              const tw = e > 0.45 ? 0.35 + 0.65 * abs(sin(t * 13 + k * 2)) : 1;
              g.glow(ex, ey, 2.5, b, al * tw);
            }
          }
        });
        // a city below, its windows lit by the show
        g.strip('city', 260, 0, () => {
          for (let i = 0; i < 26; i++) {
            const h = 5 + 13 * rnd(i, 17) ** 1.5;
            g.rect('#120c1e', 96 - h, 101, i * 10, i * 10 + 8.6);
            if (i % 5 === 2) g.shape(`M${i * 10 + 2} ${96 - h}L${i * 10 + 4.3} ${90 - h}L${i * 10 + 6.6} ${96 - h}Z`, '#120c1e');
            for (let k = 0; k < 7; k++) if (rnd(k, i + 30) > 0.45) g.rect('#f5c46a', 97 - h + (k % 4) * 2.6, 98 - h + (k % 4) * 2.6, i * 10 + 1.6 + (k % 3) * 2, i * 10 + 2.5 + (k % 3) * 2);
          }
        });
        if (flash > 0) g.add(() => g.rect(g.v(40, 100, [[0, '#ffb85a', 0], [1, '#ffb85a', 0.22 * flash]])));
      },
    },
    {
      id: 159, name: 'זריחה מלכותית', css: css('180deg', '#3a1c4a', '#c0603a 50%', '#ffd070'), light: false,
      draw(g) {
        const { W, t } = g;
        const Y = 66;
        g.rect(g.v(0, Y, ['#3a2058', '#93405a', '#e88a48', '#ffd98a']), 0, Y);
        const x = W * 0.5;
        const y = Y - 10 + 3.4 * sin(t * 0.3);
        g.glow(x, y, W * 0.5, '#ffe08a', 0.9, 74);
        g.rays(x, y, W * 0.7, 18, '#fff0b0', 0.62, t * 0.075, 0.55);
        g.dot(x, y, 17, g.rad(x, y - 4, 20, ['#fffdf0', '#ffeeb0', '#ffce5c']));
        g.clouds('a', 45, 8, 44, { top: '#ffd9a0', low: '#a8486a', off: t * 6, cover: 0, a: 0.85, squash: 3.4 });
        g.clouds('b', 49, 34, 30, { top: '#fff0bc', low: '#e0874a', off: -t * 8, cover: -0.02, a: 0.85, squash: 4 });
        g.birds(7, mod(t * 8, W + 80) - 20, 20 + 3 * sin(t * 0.5), 1.8, '#6a2f48', 0.8);
        // a palace on the water's edge
        const P = '#5c2a44';
        const pal = (u, s) =>
          g.at(u * W, Y + 0.6, 0, s, () => {
            const dome = (dx, w, h) => {
              g.rect(P, -h, 0, dx - w, dx + w);
              g.shape(`M${dx - w * 1.1} ${-h}C${dx - w * 1.7} ${-h - w * 1.3} ${dx - w * 0.3} ${-h - w * 1.7} ${dx} ${-h - w * 2.7}C${dx + w * 0.3} ${-h - w * 1.7} ${dx + w * 1.7} ${-h - w * 1.3} ${dx + w * 1.1} ${-h}Z`, g.lin(dx - w, 0, dx + w, 0, ['#8a4a2c', '#ffd87a', '#b5702c']));
              g.seg(dx, -h - w * 2.6, dx, -h - w * 3.5, '#ffe6a0', 0.5);
              for (let k = 0; k < h / 5 - 0.6; k++) g.oval(dx, -h + 3 + k * 5, w * 0.22, 1.1, rgba('#ffdf90', 0.55 + 0.45 * sin(t * 2.4 + dx + k)));
            };
            g.rect(P, -7, 0, -30, 30);
            dome(-24, 2.2, 14);
            dome(24, 2.2, 14);
            dome(-13, 3.4, 13);
            dome(13, 3.4, 13);
            dome(0, 6, 15);
          });
        pal(0.13, 1.06);
        pal(0.87, 0.9);
        g.water(Y, '#f7b45c', '#7a3048', { glint: '#fff2b8', ga: 0.5, sun: x, sc: '#fffbd8', sw: 26, sa: 0.95, n: 90 });
        dust(g, 18, 5);
      },
    },
    {
      id: 160, name: 'ליקוי חמה', css: css('90deg', '#0a0812', '#3a2412 50%', '#0a0812'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 60, ['#06060f', '#120d1a', '#1a1016', '#07060e']));
        g.stars(9, 90, 100, { speed: 1.1 });
        const x = W * 0.5;
        const y = 40;
        const R = 21;
        g.add(() => {
          g.glow(x, y, 120, '#ff9a2e', 0.5, 80);
          // the crown: long threads of light that sway
          const n = 110;
          for (let i = 0; i < n; i++) {
            const m = (i * TAU) / n + 0.03 * sin(t * 0.8 + i);
            const L = R + 8 + 40 * (0.5 + 0.5 * n1(i * 0.17 + t * 0.55, 3, n * 0.17)) ** 1.8 * (0.7 + 0.5 * abs(cos(m))) * 1.25;
            const w = 0.055;
            c.fillStyle = g.rad(x, y, L, [[0, '#fff0c0', 0.5], [R / L, '#ffe2a0', 0.5], [1, '#ff9a3a', 0]]);
            c.beginPath();
            c.moveTo(x + cos(m - w) * R * 0.96, y + sin(m - w) * R * 0.96);
            c.quadraticCurveTo(x + cos(m + 0.05 * sin(t + i)) * L * 0.6, y + sin(m + 0.05 * sin(t + i)) * L * 0.6, x + cos(m) * L, y + sin(m) * L);
            c.lineTo(x + cos(m + w) * R * 0.96, y + sin(m + w) * R * 0.96);
            c.fill();
          }
          g.glow(x, y, R * 1.7, '#ffe6b0', 0.95);
          // arcs of fire at the rim
          for (let i = 0; i < 5; i++) {
            const m = i * 1.32 + 0.5 + t * 0.05;
            const h = 4 + 4 * (0.5 + 0.5 * sin(t * 1.3 + i * 2));
            g.at(x, y, m, 1, () => {
              g.shape(`M${R - 1} -4Q${R + h * 2} ${-3 + sin(t + i)} ${R - 1} 4`, null, '#ff5a3a', 1.1);
              g.shape(`M${R - 1} -2.4Q${R + h * 1.4} 0 ${R - 1} 2.4`, null, '#ffb06a', 0.7);
            });
          }
        });
        g.dot(x, y, R, g.rad(x - 5, y - 6, R * 1.3, ['#171320', '#0b0912', '#050408']));
        g.ring(x, y, R, '#fff3cf', 0.7);
        // the ring's jewel runs around
        const m = -PI / 2 + t * 0.6;
        const jx = x + cos(m) * R;
        const jy = y + sin(m) * R;
        g.add(() => {
          for (let k = 0; k < 16; k++) {
            c.strokeStyle = rgba('#fff2c8', 0.75 * (1 - k / 16));
            c.lineWidth = 1.7 * (1 - k / 18);
            c.beginPath();
            c.arc(x, y, R, m - (k + 1) * 0.06, m - k * 0.06);
            c.stroke();
          }
          g.glow(jx, jy, 26, '#ffd27a', 0.9);
          g.glow(jx, jy, 8, '#ffffff', 1);
        });
        g.spark(jx, jy, 10 + 1.5 * sin(t * 3), '#ffffff', 0.95, t * 0.2);
        dust(g, 24, 5, { a: 0.7 });
      },
    },
    {
      id: 186, name: 'כתר מלכותי', css: css('120deg', '#3a0d3a', '#7a1f4a 50%', '#2a0a2e'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 100, ['#2a0a34', '#6a1a4a', '#8a2446', '#2c0a2e']));
        // damask on the velvet; light runs over it
        for (let j = -1; j < 6; j++)
          for (let i = -1; i < W / 26 + 1; i++) {
            const x = i * 26 + (j % 2 ? 13 : 0);
            const y = j * 21 + 6;
            const l = 0.5 + 0.5 * sin(x * 0.024 + y * 0.03 - t * 1.5);
            g.at(x, y, 0, 0.92, () => {
              const q = rgba('#ffb0a0', 0.09 + 0.26 * l);
              g.shape('M0 -9C3 -5 6.4 -4.6 6.4 -.6C6.4 2 4 3.4 2 2.4C4 5.4 2 8 0 9.6C-2 8 -4 5.4 -2 2.4C-4 3.4 -6.4 2 -6.4 -.6C-6.4 -4.6 -3 -5 0 -9Z', q);
              g.shape('M0 -5.6C1.6 -3 1.6 -1 0 1C-1.6 -1 -1.6 -3 0 -5.6Z', rgba('#4a0f34', 0.65));
            });
          }
        const x = W / 2;
        const y = 41 + 1.6 * sin(t * 0.9);
        g.rays(x, y, W * 0.55, 16, '#ffdc8a', 0.5, t * 0.12, 0.6);
        g.glow(x, y, 62, '#ffcf6a', 0.75);
        g.at(x, y, 0.03 * sin(t * 0.8), 1.24, () => {
          const m = g.lin(-26, 0, 26, 0, [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => along(G, 0.5 + 0.5 * sin(i * 1.4 - t * 1.5))));
          g.shape('M-20 9C-15 14 15 14 20 9L18 1C8 5 -8 5 -18 1Z', '#7a1030');
          g.shape('M-20 8L-26 -13L-13.4 -3.4L-9 -19L-3.6 -5.6L0 -24L3.6 -5.6L9 -19L13.4 -3.4L26 -13L20 8C10 12.4 -10 12.4 -20 8Z', m, '#7a4a10', 0.5);
          g.shape('M-20 8L-26 -13L-13.4 -3.4L-9 -19L-3.6 -5.6L0 -24', null, 'rgba(255,255,235,.75)', 0.45);
          g.shape('M-20.4 8.4C-10 13 10 13 20.4 8.4L19.4 14.6C9 18.6 -9 18.6 -19.4 14.6Z', m, '#7a4a10', 0.5);
          for (const [px, py, col, r] of [[-26, -14.6, '#ff5a7a', 2.1], [-9, -20.8, '#5ac8ff', 2.1], [0, -26.4, '#fff6e0', 2.8], [9, -20.8, '#5ac8ff', 2.1], [26, -14.6, '#ff5a7a', 2.1]]) {
            g.dot(px, py, r + 0.6, '#ffe6a0');
            g.dot(px, py, r, g.rad(px - r * 0.3, py - r * 0.3, r * 1.4, ['#ffffff', col, mix(col, '#2a0a2e', 0.55)]));
          }
          const J = [['#ff4468', -13.6, 13.4, 1.9], ['#3fd08a', -7, 14.8, 1.7], ['#4a8cff', 0, 15.2, 2.5], ['#3fd08a', 7, 14.8, 1.7], ['#ff4468', 13.6, 13.4, 1.9]];
          J.forEach(([col, px, py, r], i) => {
            const l = max(0, sin(t * 2.2 - i * 0.8)) ** 3;
            g.oval(px, py - 0.6, r * 1.25, r, '#fff0b8');
            g.oval(px, py - 0.6, r, r * 0.76, mix(col, '#ffffff', 0.7 * l));
            g.oval(px - r * 0.3, py - 0.6 - r * 0.28, r * 0.3, r * 0.17, '#ffffff');
          });
          g.shape('M0 -13L4 -4L0 5L-4 -4Z', g.v(-13, 5, ['#ffd0da', '#ff3a68', '#9a0f3a']), '#fff0b8', 0.6);
          g.shape('M0 -13L0 5L-4 -4Z', 'rgba(255,255,255,.3)');
        });
        for (let i = 0; i < 9; i++) {
          const m = t * 0.4 + (i * TAU) / 9;
          g.spark(x + cos(m) * 46, y + sin(m) * 25, 3.4, '#fff6d0', 0.35 + 0.65 * max(0, sin(t * 2.4 + i * 2)) ** 2);
        }
        dust(g, 30, 5);
      },
    },
    {
      id: 187, name: 'מטבעות זהב', css: css('160deg', '#2c1638', '#6a3040 55%', '#1f0f28'),
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, W, 100, ['#241232', '#54263f', '#6e3a34', '#1e0e26']));
        g.glow(W / 2, 100, W * 0.55, '#ffb340', 0.55, 60);
        const coin = (x, y, r, spin, tilt, i) => {
          const f = cos(spin);
          const w = max(0.09, abs(f));
          const th = r * 0.17;
          g.at(x, y, tilt, 1, () => {
            const side = f > 0 ? 1 : -1;
            const ex = th * sqrt(1 - w * w) * side;
            // the edge first, then the face
            g.shape(`M${-ex * 0.5} ${-r}L${ex * 0.5} ${-r}A${r * w} ${r} 0 0 1 ${ex * 0.5} ${r}L${-ex * 0.5} ${r}A${r * w} ${r} 0 0 0 ${-ex * 0.5} ${-r}Z`, '#8a5414');
            g.oval(-ex * 0.5, 0, r * w, r, '#a8691c');
            const l = 0.5 + 0.5 * sin(spin * 2 + 0.8);
            g.at(ex * 0.5, 0, 0, w, () => {
              g.dot(0, 0, r, g.lin(-r, -r, r, r, [mix('#ffe08a', '#ffffff', l), '#f7c64e', '#d08f28', mix('#e8b040', '#fff0b0', 1 - l)]));
              g.ring(0, 0, r * 0.8, 'rgba(138,82,16,.65)', r * 0.07);
              let p = '';
              for (let k = 0; k < 10; k++) {
                const q = r * (k % 2 ? 0.23 : 0.54);
                p += (k ? 'L' : 'M') + sin((k * PI) / 5) * q + ' ' + -cos((k * PI) / 5) * q;
              }
              g.shape(p + 'Z', '#b57a20');
              g.at(-r * 0.03, -r * 0.05, 0, 1, () => g.shape(p + 'Z', '#ffeaa0'));
            }, 1);
          });
          if (abs(f) > 0.96) g.spark(x - r * 0.4, y - r * 0.5, r * 0.8, '#ffffff', (abs(f) - 0.96) / 0.04);
        };
        g.soft('far', 3, () => g.a(0.6, () => g.flow(16, 41, { speed: 17, wob: 2, grid: true }, (i, x, y, d) => coin(x, y, 2.4 + d, t * (2.6 + d) + i, i, i))));
        g.flow(17, 14, { speed: 30, wob: 3, grid: true, span: 130 }, (i, x, y, d) => coin(x, y, 4 + 3.6 * d, t * (2.1 + 1.6 * rnd(i, 3)) + i * 2, 0.5 * sin(t * 0.9 + i) + i, i));
        // a hoard on the floor
        const n = Math.round(W / 6.4);
        for (let row = 0; row < 3; row++)
          for (let i = 0; i <= n; i++) {
            const x = (i + (row % 2) * 0.5) * 6.4;
            const h = 13 * exp(-(((x - W * 0.13) / 34) ** 2)) + 12 * exp(-(((x - W * 0.88) / 38) ** 2));
            const y = 94 + row * 4 - h * (1 - row * 0.24) + 2.4 * rnd(i, row);
            const l = max(0, sin(t * 1.9 - x * 0.05 + row)) ** 4;
            g.at(x, y, (rnd(i, row + 5) - 0.5) * 0.9, 1, () => {
              g.oval(0, 1.1, 5.4, 2.6, '#8a5414');
              g.oval(0, 0, 5.4, 2.6, g.lin(-5, -2, 5, 2, [mix('#ffe08a', '#ffffff', l), '#f2be48', '#c58a28']));
              g.ring(0, 0, 4.1, 'rgba(138,82,16,.6)', 0.35, 1.9);
            });
            if (rnd(i, row + 8) > 0.72) g.spark(x, y - 1, 4.4, '#fff8dc', l);
          }
        dust(g, 18, 5);
      },
    },
    {
      id: 188, name: 'פרפרי זהב', css: css('140deg', '#0c2430', '#12464a 55%', '#0a1a26'),
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, W, 100, ['#081c28', '#0f3e44', '#1c4a44', '#081822']));
        g.glow(W * 0.22, 40, 96, '#ffc45a', 0.3);
        g.glow(W * 0.8, 40, 96, '#ffc45a', 0.26);
        const gold = g.lin(0, 0, W, 0, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => along(G, 0.42 + 0.4 * sin(i * 1.3 - t * 1.3))));
        // stems of gold leaves that sway
        const stem = (x0, lean, h, n, k) => {
          const at = (u) => [x0 + lean * u * u * h * 0.5 + 4 * u * u * sin(t * 0.95 + k), 104 - h * u];
          const p = [];
          for (let i = 0; i <= 16; i++) p.push(at(i / 16));
          g.c.strokeStyle = gold;
          g.c.lineWidth = 0.75;
          g.c.lineCap = 'round';
          g.c.beginPath();
          p.forEach(([x, y], i) => (i ? g.c.lineTo(x, y) : g.c.moveTo(x, y)));
          g.c.stroke();
          for (let i = 1; i <= n; i++) {
            const u = 0.12 + (0.88 * i) / n;
            const [x, y] = at(u);
            const s = i % 2 ? 1 : -1;
            const z = 1.15 - 0.55 * u;
            g.at(x, y, s * 1.02 + lean * u * 0.6 + 0.12 * sin(t * 1.6 + i + k), z, () => {
              const l = 0.5 + 0.5 * sin(t * 1.5 - i * 0.6 + k);
              g.shape('M0 0C-4.6 -4 -4 -10 0 -14.4C4 -10 4.6 -4 0 0Z', g.v(-14, 0, [mix('#e8b850', '#fff6c8', l), '#a8701f']));
              g.shape('M0 0V-12', null, 'rgba(90,52,8,.5)', 0.35);
            });
          }
        };
        stem(W * 0.03, 0.5, 92, 13, 0);
        stem(W * 0.13, 0.35, 60, 9, 2);
        stem(W * 0.97, -0.5, 88, 13, 4);
        stem(W * 0.87, -0.35, 56, 9, 1);
        stem(W * 0.24, 0.3, 32, 6, 5);
        stem(W * 0.77, -0.3, 34, 6, 3);
        const fly = (x, y, s, rot, i) => {
          const f = 0.2 + 0.8 * abs(sin(t * 4.6 + i * 1.7));
          g.add(() => g.glow(x, y, 17 * s, '#ffc860', 0.42));
          g.at(x, y, rot, s, () => {
            for (const m of [-1, 1])
              g.at(0, 0, 0, m * f, () => {
                g.shape('M.4 -.6C3 -7.4 9.8 -10 11.6 -6.6C12.6 -3 7 1 .4 .6Z', g.lin(0, 0, 11, -7, ['#c98a2c', '#ffd96e', '#fff6cc']), '#8a5a18', 0.3);
                g.shape('M.4 .4C5 .4 9.4 3 7.6 6.8C7 9.4 6 11.4 5.4 9C3.6 8 1.4 5.4 .4 1.6Z', g.lin(0, 0, 7, 9, ['#b97a24', '#f7c65a', '#fff0b8']), '#8a5a18', 0.3);
                g.shape('M1 -.7Q5 -4 10 -7M1.2 -.3Q6 -2 10.6 -4.4M1 1Q4 3 6.4 8M1.4 .9Q5 1.8 7.6 5', null, 'rgba(122,74,16,.65)', 0.35);
                g.dot(9.2, -5.9, 0.7, '#ffffff');
                g.dot(6.4, 6.4, 0.6, '#ffffff');
              }, 1);
            g.oval(0, 0.3, 0.6, 3.5, '#5e390c');
            g.shape('M0 -3Q-1 -5.6 -2.6 -6.4M0 -3Q1 -5.6 2.6 -6.4', null, '#ffe6a0', 0.3);
          });
          for (let k = 1; k < 7; k++) {
            const p = mod(t * 0.9 + k / 6 + i * 0.3, 1);
            g.spark(x - sin(rot) * 14 * p + 4 * sin(k * 2 + i), y + 15 * p * s, 1.5 * (1 - p), '#ffeeb8', 1 - p);
          }
        };
        for (let i = 0; i < Math.round(W / 38) + 1; i++) {
          const a = t * (0.34 + 0.16 * rnd(i, 3)) + i * 2.2;
          const x = mod(rnd(i, 4) * W + t * 6 * (i % 2 ? 1 : -1) + 26 * sin(a * 1.5), W + 30) - 15;
          fly(x, 36 + 25 * sin(a * 1.2 + i), 0.72 + 0.62 * rnd(i, 5), 0.5 * cos(a * 1.5) + (i % 2 ? 0.4 : -0.4), i);
        }
        dust(g, 34, 5);
      },
    },
    {
      id: 189, name: 'לוטוס זהוב', css: css('180deg', '#12233a', '#2a3f5a 50%', '#0d1a2c'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, 0, 100, ['#0e1730', '#2a2f5a', '#5a4058', '#1a2440']));
        const sx = W / 2;
        g.glow(sx, 30, 90, '#ffd890', 0.6, 60);
        // a ring of light behind, slowly turning
        g.ring(sx, 32, 25, 'rgba(255,220,140,.85)', 0.6);
        g.ring(sx, 32, 28, 'rgba(255,220,140,.4)', 0.3);
        for (let i = 0; i < 24; i++) g.at(sx, 32, (i * TAU) / 24 + t * 0.18, 1, () => (g.shape('M0 -29.4C1.8 -32 1.4 -35 0 -37C-1.4 -35 -1.8 -32 0 -29.4Z', rgba('#ffdf92', 0.55 + 0.45 * sin(t * 1.8 - i * 0.52))), g.dot(0, -26.5, 0.4, '#ffe9b0')));
        g.rect(g.v(62, 100, ['#5a4a6a', '#2a3354', '#101a30']), 62);
        for (let i = 0; i < 40; i++) {
          const d = ((i + 0.5) / 40) ** 1.5;
          const s = 0.5 + 0.5 * sin(t * 1.7 + i * 2);
          const w = 3 + 13 * d;
          const x = mod(rnd(i, 5) * W + t * (1 + 4 * d), W + 30) - 15;
          g.seg(x - w * s, 63 + 36 * d, x + w * s, 63 + 36 * d, rgba('#ffdc9a', 0.16 + 0.26 * s), 0.3 + 0.6 * d);
        }
        const lotus = (x, y, s, k) => {
          const op = 0.86 + 0.14 * sin(t * 0.8 + k); // it opens and closes, slowly
          for (let i = 0; i < 3; i++) {
            const p = mod(t * 0.24 + i / 3 + k * 0.2, 1);
            g.ring(x, y + 3 * s, (14 + 30 * p) * s, rgba('#ffe2a0', 0.65 * (1 - p)), 0.5, (3 + 7 * p) * s);
          }
          g.add(() => g.glow(x, y - 7 * s, 34 * s, '#ffcf6a', 0.55 + 0.12 * sin(t * 1.4 + k)));
          g.at(x, y + 1.2 * sin(t * 1.1 + k), 0.02 * sin(t + k), s, () => {
            const pet = (m, L, w, a, b, i) => {
              const l = 0.5 + 0.5 * sin(t * 1.6 + i * 0.9 + k);
              g.at(0, 1, m * op, 1, () => {
                g.shape(`M0 0C${-w} ${-L * 0.3} ${-w * 0.9} ${-L * 0.76} 0 ${-L}C${w * 0.9} ${-L * 0.76} ${w} ${-L * 0.3} 0 0Z`, g.v(-L, 0, [mix(a, '#ffffff', 0.55 * l), a, b]), 'rgba(122,72,16,.55)', 0.35);
                g.shape(`M0 -2V${-L * 0.8}M-1 -3Q${-w * 0.5} ${-L * 0.4} ${-w * 0.2} ${-L * 0.78}M1 -3Q${w * 0.5} ${-L * 0.4} ${w * 0.2} ${-L * 0.78}`, null, 'rgba(255,250,220,.4)', 0.3);
              });
            };
            [-1.42, 1.42, -1.12, 1.12].forEach((m, i) => pet(m, 17, 4.6, '#e8ac40', '#8a5414', i));
            [-0.82, 0.82, -0.52, 0.52].forEach((m, i) => pet(m, 20.5, 5.2, '#f7c658', '#a86c1c', i + 4));
            pet(0, 22.4, 5.6, '#ffdc7c', '#c08426', 8);
            [-0.66, 0.66, -0.34, 0.34].forEach((m, i) => pet(m, 15, 4.6, '#ffe69a', '#d09830', i + 9));
            pet(0, 14.6, 4.6, '#fff2be', '#e0aa3e', 13);
            g.shape('M-15 1Q0 7.4 15 1Q8 3.6 0 3.4Q-8 3.6 -15 1Z', '#9a6018');
          });
          for (let i = 0; i < 9; i++) {
            const p = mod(t * 0.26 + i / 9 + k, 1);
            g.add(() => g.glow(x + (rnd(i, k + 3) - 0.5) * 22 * s + 3 * sin(t * 1.4 + i), y - 9 * s - 46 * p * s, 1.7 * s * (1 - p * 0.5), '#ffe6a0', sin(p * PI)));
          }
        };
        const leaf = (x, y, r, k) => g.at(x + sin(t * 0.7 + k), y, 0, 1, () => (g.oval(0, 0, r, r * 0.3, g.lin(-r, 0, r, 0, ['#1f5a54', '#4a9a78', '#1c4c4c'])), g.ring(0, 0, r, 'rgba(255,220,140,.6)', 0.4, r * 0.3), g.seg(0, 0, -r * 0.7, -r * 0.14, 'rgba(255,220,140,.4)', 0.3), g.seg(0, 0, r * 0.8, r * 0.1, 'rgba(255,220,140,.4)', 0.3)));
        leaf(W * 0.29, 72, 11, 1);
        leaf(W * 0.73, 74, 12, 2);
        leaf(W * 0.05, 92, 17, 3);
        leaf(W * 0.96, 90, 16, 4);
        lotus(W * 0.5, 62, 0.72, 5);
        lotus(W * 0.16, 80, 1.42, 0);
        lotus(W * 0.86, 78, 1.22, 2);
      },
    },
    {
      id: 190, name: 'שעון חול', css: css('120deg', '#241430', '#5a3040 50%', '#190e22'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 100, ['#1b0f28', '#43243a', '#6a3c3a', '#170d20']));
        g.glow(W * 0.17, 48, 92, '#ffb648', 0.5);
        g.glow(W * 0.86, 48, 80, '#ffb648', 0.36);
        // streams of golden sand on the wind
        g.add(() => {
          const n = g.small ? 130 : 330;
          for (let i = 0; i < n; i++) {
            const d = rnd(i, 3);
            const x = mod(rnd(i, 1) * (W + 20) + t * (13 + 20 * d), W + 20) - 10;
            const s = (rnd(i, 4) + rnd(i, 5) - 1) * 26;
            const y = 50 + 21 * sin(x * 0.016 + t * 0.4 + (i % 3) * 1.4) + s * (0.55 + 0.4 * sin(x * 0.02 - t * 0.5));
            c.globalAlpha = (0.3 + 0.7 * (0.5 + 0.5 * sin(t * 3 + i * 2))) * (1 - abs(s) / 32);
            g.dot(x, y, 0.28 + 0.6 * rnd(i, 7) ** 3, i % 4 ? '#ffcb68' : '#fff4cc');
          }
          c.globalAlpha = 1;
        });
        const glass = (x, y, s, T, k) => {
          // sand runs down; when it is over, the glass turns
          const z = mod(t / T + k, 1);
          const p = clamp(z / 0.86);
          const turn = smooth(0.88, 1, z) * PI;
          g.at(x, y, turn + 0.02 * sin(t * 0.9), s, () => {
            const metal = g.lin(-19, 0, 19, 0, [0, 1, 2, 3, 4, 5, 6].map((i) => along(G, 0.52 + 0.44 * sin(i * 1.5 - t * 1.2 + k))));
            const bulb = 'M-13.4 -28C-13.4 -13 -2 -8 -1.4 0C-2 8 -13.4 13 -13.4 28H13.4C13.4 13 2 8 1.4 0C2 -8 13.4 -13 13.4 -28Z';
            const P = new Path2D(bulb);
            c.fillStyle = 'rgba(255,240,214,.12)';
            c.fill(P);
            c.save();
            c.clip(P);
            const sand = g.v(-28, 28, ['#fff0b0', '#f7c350', '#c9862a']);
            const top = lerp(-22, -1, p ** 0.8);
            if (p < 1) g.shape(`M-15 ${top}Q0 ${top + 4.4 * min(1, p * 4)} 15 ${top}V0H-15Z`, sand);
            const h = 21 * p ** 0.7;
            g.shape(`M-15 29V${29 - h * 0.62}Q-5 ${28.6 - h * 0.74} 0 ${28.6 - h * 1.14}Q5 ${28.6 - h * 0.74} 15 ${29 - h * 0.62}V29Z`, sand);
            if (p < 1) {
              g.rect('#ffdf86', -2, 29 - h * 1.1, -0.55, 0.55);
              for (let i = 0; i < 14; i++) {
                const q = mod(t * 1.7 + i / 14, 1);
                g.dot((rnd(i, 3) - 0.5) * 2.2 * (1 + q), q * q * (28 - h), 0.4, '#fff4c8');
              }
            }
            c.restore();
            c.strokeStyle = 'rgba(255,248,230,.75)';
            c.lineWidth = 0.7;
            c.stroke(P);
            g.shape('M-10.6 -25C-10.4 -16 -6 -12 -3.6 -8M-10.6 25C-10.4 18 -7.6 14 -5 11', null, 'rgba(255,255,255,.75)', 1);
            for (const m of [-1, 1]) {
              g.shape(`M${m * 16.6} -30V30`, null, metal, 1.7);
              for (const q of [-15, 0, 15]) g.oval(m * 16.6, q, 1.7, 1.3, metal);
              g.shape(`M-19.4 ${m * 28}H19.4L18.2 ${m * 31}H-18.2Z`, metal, 'rgba(90,50,8,.6)', 0.3);
              g.shape(`M-17 ${m * 31}H17L15.6 ${m * 33.4}H-15.6Z`, metal, 'rgba(90,50,8,.6)', 0.3);
            }
          });
          g.spark(x - 11 * s, y - 24 * s, 5 * s, '#ffffff', max(0, sin(t * 1.5 + k * 9)) ** 6);
        };
        glass(W * 0.17, 48, 1.28, 9, 0.25);
        glass(W * 0.86, 48, 1.04, 7, 0.55);
        sparks(g, 8, 31);
      },
    },
  ]);
})(typeof window !== 'undefined' ? window : globalThis);
