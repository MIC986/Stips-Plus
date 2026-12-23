/* Stips++ — live profile backgrounds: energy (300 flowers). How a scene is written: profile-anim.js. */
(function (root) {
  'use strict';
  const A = root.StipsProfileAnim;
  if (!A) return;
  const { TAU, rnd, mod, clamp, lerp, smooth, n1, fbm, n2, rgba, rgb, mix, along, css } = A.kit;
  const { sin, cos, PI, max, min, abs, floor, exp, sqrt } = Math;

  /** Soft clouds of color that pour into each other: `list` of [color, speed, seed]. */
  function mesh(g, key, base, list, o = {}) {
    const { t } = g;
    const asp = g.W / 100;
    const B = rgb(base);
    const P = list.map(([col, sp, s]) => {
      const c = rgb(col);
      return [c, (0.5 + 0.62 * sin(t * sp + s * 1.7)) * asp, 0.5 + 0.62 * cos(t * sp * 0.83 + s * 2.9), o.r || 0.62];
    });
    g.field(key, 54, 20, (u, v, out) => {
      let w = o.base || 0.35;
      let a = B[0] * w;
      let b = B[1] * w;
      let c = B[2] * w;
      const x = u * asp;
      for (const [k, px, py, r] of P) {
        const d = ((x - px) ** 2 * 0.42 + (v - py) ** 2) / (r * r);
        const q = exp(-d * 2.2);
        w += q;
        a += k[0] * q;
        b += k[1] * q;
        c += k[2] * q;
      }
      out[0] = a / w;
      out[1] = b / w;
      out[2] = c / w;
    }, { live: true });
  }

  A.register('anim3', [
    {
      id: 121, name: 'אדוות', css: css('180deg', '#0c4a63', '#0b2f52 60%', '#071d3a'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 100, ['#157a8c', '#0e4f74', '#0a2f58', '#071c3c']));
        g.glow(W * 0.72, 10, 110, '#4fd6d8', 0.4, 60);
        // light dancing on the bottom
        g.soft('ca', 4, () => {
          for (let j = 0; j < 9; j++) {
            const f = (x) => j * 13 - 4 + 5 * n1(x * 0.03 + t * 0.35, j) + 3 * sin(x * 0.07 + t * 0.9 + j * 2);
            g.line(f, 'rgba(120,235,235,.2)', 2.2, -2, W + 2, 4);
          }
        });
        const ring = (x, y, T, k, s) => {
          const q = t / T + k;
          const p = q - floor(q);
          for (let i = 0; i < 4; i++) {
            const e = p - i * 0.1;
            if (e <= 0) continue;
            const r = 52 * s * e;
            const a = (1 - e) ** 1.6 * (1 - i * 0.18);
            g.ring(x, y, r, rgba('#d8fffb', 0.85 * a), 0.9 * (1 - e * 0.6), r * 0.42);
            g.ring(x, y + 0.9, r * 0.97, rgba('#03182f', 0.4 * a), 0.9, r * 0.41);
          }
          if (p > 0.9) {
            const f = (p - 0.9) / 0.1;
            g.oval(x, y - 34 * (1 - f * f), 0.7, 1.6, '#e8fffd');
          }
          if (p < 0.13) g.add(() => g.glow(x, y, 9 * s, '#ffffff', 1 - p / 0.13, 4 * s));
        };
        [[0.16, 46, 3.4, 0.1, 1], [0.85, 58, 3.9, 0.5, 1.05], [0.5, 28, 4.4, 0.75, 0.8], [0.31, 78, 3.1, 0.35, 0.7], [0.68, 82, 3.6, 0.9, 0.75], [0.03, 80, 4.1, 0.6, 0.7], [0.97, 22, 3.7, 0.2, 0.7]].forEach(([u, y, T, k, s]) => ring(u * W, y, T, k, s));
        // lily pads float by
        const pad = (u, y, s, i) =>
          g.at(mod(u * W + t * 2.2, W + 40) - 20, y + sin(t * 0.8 + i) * 0.8, i + sin(t * 0.5 + i) * 0.22, 1, () => {
            c.scale(1, 0.55);
            g.shape(`M0 0L${s * 0.25} ${-s}A${s} ${s} 0 1 1 ${-s * 0.25} ${-s}Z`, g.rad(0, 0, s * 1.05, ['#5fc48a', '#2f8f68', '#17604f']), 'rgba(190,255,210,.4)', 0.35);
          });
        pad(0.1, 74, 8, 1);
        pad(0.24, 88, 6, 3);
        pad(0.9, 34, 6.5, 5);
        pad(0.78, 90, 9, 2);
      },
    },
    {
      id: 122, name: 'אקולייזר', css: css('180deg', '#130a34', '#2a1060 60%', '#0c0624'),
      draw(g) {
        const { W, t } = g;
        g.sky('#0d0828', '#22105a', '#3a1470', '#120830');
        const beat = exp(-mod(t * 1.9, 1) * 3.2);
        g.glow(W / 2, 72, W * 0.55, '#c03cff', 0.3 + 0.28 * beat, 55);
        const n = Math.round(W / 6.2);
        const base = 72;
        const C = ['#3df5ff', '#4d8bff', '#a44dff', '#ff4fc0', '#ff8a5c'];
        const val = (i) => {
          const u = abs(i / (n - 1) - 0.5) * 2;
          const v = 0.55 + 0.5 * n1(t * 2.6 + i * 0.63, 3) + 0.4 * n1(t * 4.7 + i * 1.9, 5) + 0.55 * beat * (1 - u) * (0.6 + 0.4 * rnd(i, 2));
          return clamp(v * (0.5 + 0.55 * u + 0.25 * sin(i * 0.4)), 0.07, 1.15);
        };
        for (let i = 0; i < n; i++) {
          const x = (i / n) * W + 1;
          const w = W / n - 1.7;
          const h = 54 * val(i);
          const col = along(C, i / (n - 1));
          g.shape(`M${x} ${base}V${base - h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${base}Z`, g.v(base - 58, base, [[0, '#ffffff', 1], [0.25, mix(col, '#ffffff', 0.25), 1], [1, col, 1]]));
          g.add(() => g.glow(x + w / 2, base - h, 8, col, 0.65));
          g.a(0.32, () => g.shape(`M${x} ${base + 2}h${w}v${h * 0.42}h${-w}Z`, g.v(base + 2, base + 2 + 22, [[0, col, 0.9], [1, col, 0]])));
        }
        g.rect('rgba(255,255,255,.35)', base + 0.3, base + 0.6);
        g.add(() => g.flow(24, 5, { speed: 10 + 8 * beat, up: true, wob: 6 }, (i, x, y, d) => g.glow(x, y, 0.8 + 1.4 * d, along(C, x / W), 0.7)));
      },
    },
    {
      id: 123, name: 'דופק', css: css('90deg', '#1a0614', '#4a0f2c 50%', '#1a0614'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 60, ['#14040f', '#3c0c26', '#5b1230', '#1e0716']));
        const T = 1.15;
        const ph = mod(t, T) / T;
        const beat = exp(-(((ph - 0.12) / 0.09) ** 2)) + 0.55 * exp(-(((ph - 0.34) / 0.1) ** 2));
        c.strokeStyle = 'rgba(255,120,150,.09)';
        c.lineWidth = 0.3;
        c.beginPath();
        for (let x = mod(-t * 6, 9); x < W; x += 9) (c.moveTo(x, 0), c.lineTo(x, 100));
        for (let y = 5; y < 100; y += 9) (c.moveTo(0, y), c.lineTo(W, y));
        c.stroke();
        const hx = W * 0.17;
        const hy = 46;
        g.add(() => {
          for (let i = 0; i < 3; i++) {
            const p = mod(t / T - 0.12 + i, 3) / 3;
            g.a((1 - p) ** 2 * 0.65, () => g.at(hx, hy, 0, 1 + 3.2 * p, () => g.shape('M0 14C-24 -2 -15 -18 0 -8C15 -18 24 -2 0 14Z', null, '#ff5f86', 0.6)));
          }
        });
        g.glow(hx, hy, 50, '#ff3b6b', 0.45 + 0.4 * beat);
        g.at(hx, hy, 0, 1.25 + 0.19 * beat, () => {
          g.shape('M0 14C-24 -2 -15 -18 0 -8C15 -18 24 -2 0 14Z', g.rad(-5, -6, 24, ['#ff9db0', '#ff3f68', '#b3103f']));
          g.shape('M-11 -3C-12 -9 -7 -11 -4 -9.4', null, 'rgba(255,255,255,.7)', 1.3);
        });
        // the line runs across, a bright head with a fading trail
        const wave = (z) => {
          const q = mod(z, 1);
          const b = (m, s, a) => a * exp(-(((q - m) / s) ** 2));
          return b(0.3, 0.03, -4) + b(0.42, 0.012, 5) + b(0.455, 0.014, -31) + b(0.5, 0.014, 13) + b(0.68, 0.045, -7);
        };
        const x0 = W * 0.32;
        const L = W - x0;
        const per = 62;
        const sp = L / 3.1;
        const head = mod(t * sp, L + 24);
        const y = (x) => 48 + wave((x - x0) / per);
        for (let k = 0; k < 2; k++) {
          c.lineCap = 'round';
          c.lineJoin = 'round';
          const seg = 5;
          for (let d = 0; d < L; d += seg) {
            const x = x0 + head - d;
            if (x > W + seg || x < x0 - seg) continue;
            const a = (1 - d / L) ** 1.5;
            c.strokeStyle = k ? rgba('#ffe3ea', a) : rgba('#ff3b6b', a * 0.35);
            c.lineWidth = k ? 1 : 4.5;
            c.beginPath();
            for (let q = 0; q <= seg + 0.01; q += 0.5) c.lineTo(x - q, y(x - q));
            c.stroke();
          }
        }
        if (head < L) g.add(() => (g.glow(x0 + head, y(x0 + head), 11, '#ff7a98', 1), g.glow(x0 + head, y(x0 + head), 3.4, '#ffffff', 1)));
      },
    },
    {
      id: 124, name: 'סרטי משי', css: css('120deg', '#2a1156', '#7a2f8c 50%', '#e0708a'),
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, W, 100, ['#1c0c44', '#46186e', '#7c2a80', '#3a1460']));
        const S = [['#5b3bd6', '#2a1a80', 0.35, 1], ['#b04be0', '#4f1f96', 0.42, 4], ['#ff7ab0', '#a02a86', 0.5, 8], ['#ffc08a', '#d64a82', 0.58, 12]];
        S.forEach(([hi, lo, sp, s], j) => {
          const mid = (x) => 26 + j * 17 + 15 * sin(x * 0.016 + t * sp + s) + 7 * sin(x * 0.034 - t * sp * 1.3 + s * 2);
          const wid = (x) => 15 * (0.62 + 0.5 * sin(x * 0.02 - t * sp * 0.9 + s));
          const top = (x) => mid(x) - wid(x);
          const bot = (x) => mid(x) + wid(x) * 1.05;
          // its folds: thin threads from edge to edge, each lit by its slope
          const n = g.small ? 9 : 22;
          for (let i = 0; i < n; i++) {
            const a = i / n;
            const b = (i + 1.15) / n;
            const l = 0.5 + 0.5 * sin(a * 5.2 + s + t * sp * 1.6 + j);
            const q = g.lin(0, 0, W, 0, [0, 0.25, 0.5, 0.75, 1].map((u) => mix(lo, mix(hi, '#ffffff', 0.35 * l * l), clamp(0.12 + 0.88 * (0.5 + 0.5 * sin(a * 4.4 + u * 6 + s + t * sp * 1.4))))));
            g.under((x) => lerp(top(x), bot(x), a), q, (x) => lerp(top(x), bot(x), b), 6);
          }
          g.line(top, 'rgba(255,255,255,.4)', 0.4, -2, W + 2, 5);
          g.line((x) => bot(x) + 0.6, 'rgba(20,4,50,.4)', 1.3, -2, W + 2, 5);
        });
        g.add(() => g.flow(16, 5, { speed: 4, wob: 8, up: true }, (i, x, y) => g.spark(x, y, 1.6, '#fff2e0', max(0, sin(t * 2 + i * 2)) ** 2 * 0.8)));
      },
    },
    {
      id: 125, name: 'גלי נייר', css: css('180deg', '#fff0dc', '#ffc9a8 50%', '#f2897a'), light: true,
      draw(g) {
        const { W, t } = g;
        g.sky('#fff4e2', '#ffdcc0', '#ffc2a4');
        const sx = W * 0.79;
        g.glow(sx, 32, 52, '#ffffff', 0.9);
        g.dot(sx + 0.8, 33.4, 14.6, 'rgba(200,90,60,.16)');
        g.dot(sx, 32, 14, '#fffaf0');
        const C = ['#ffd3a8', '#ffb48c', '#fb8f78', '#e8677a', '#b34a80', '#6d3578'];
        C.forEach((col, i) => {
          const sp = 0.34 + i * 0.12;
          const f = (x) => 40 + i * 10.5 + (8.5 - i * 0.6) * sin(x * (0.019 + i * 0.0018) + t * sp + i * 1.8) + 3 * sin(x * 0.045 - t * sp * 1.2 + i);
          g.soft('s' + i, 5, () => g.under((x) => f(x) - 3.6, g.v(30, 100, [[0, '#7a2c4a', 0.34], [1, '#7a2c4a', 0.34]]), 101, 6));
          g.under(f, g.v(30 + i * 10, 80 + i * 9, [mix(col, '#ffffff', 0.16), col, mix(col, '#7a2a5a', 0.14)]), 101, 3);
          g.line(f, 'rgba(255,255,255,.62)', 0.5);
        });
      },
    },
    {
      id: 126, name: 'מסלולים', css: css('120deg', '#0a1030', '#1d2260 55%', '#0a0b26'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 100, ['#070b26', '#161c58', '#2a1a5e', '#0a0a26']));
        g.stars(5, 60, 100, { speed: 0.8 });
        const x = W * 0.5;
        const y = 40;
        g.glow(x, y, 80, '#ff9f4a', 0.5);
        const O = [[24, 8, 1.7, 1.7, ['#d9e4ff', '#7f93c8']], [42, 14, 1.05, 2.7, ['#ffd9a0', '#c9743a']], [66, 21, 0.74, 3.2, ['#8fe6ff', '#1f6fd0']], [96, 29, 0.5, 5.6, ['#ffc9b0', '#b34a6a']], [132, 38, 0.36, 4.2, ['#b9a4ff', '#4a35b8']]];
        const at = (o, i, m) => [x + cos(m) * o[0], y + sin(m) * o[1]];
        const ball = (o, i, front) => {
          const m = t * o[2] + i * 2.2;
          const s = sin(m);
          if (s > 0 !== front) return;
          const [px, py] = at(o, i, m);
          const r = o[3] * (1 + 0.24 * s);
          g.glow(px, py, r * 3.4, o[4][0], 0.45);
          g.dot(px, py, r, g.rad(px + (x - px) * 0.012 * r - r * 0.2, py - r * 0.35, r * 1.35, [mix(o[4][0], '#ffffff', 0.4), o[4][0], o[4][1], mix(o[4][1], '#05051a', 0.7)]));
          if (i === 3) g.at(px, py, -0.3, 1, () => g.ring(0, 0, r * 1.75, 'rgba(255,225,190,.85)', 0.8, r * 0.42));
        };
        O.forEach((o, i) => {
          g.ring(x, y, o[0], 'rgba(170,190,255,.2)', 0.35, o[1]);
          // a trail behind each one
          const m = t * o[2] + i * 2.2;
          c.lineCap = 'round';
          for (let k = 0; k < 14; k++) {
            c.strokeStyle = rgba(o[4][0], 0.75 * (1 - k / 14) ** 2);
            c.lineWidth = 0.8 * (1 - k / 18);
            c.beginPath();
            c.ellipse(x, y, o[0], o[1], 0, m - (k + 1) * 0.075, m - k * 0.075);
            c.stroke();
          }
          ball(o, i, false);
        });
        g.add(() => (g.glow(x, y, 24 + 1.5 * sin(t * 1.6), '#ffb04a', 0.95), g.glow(x, y, 13, '#fff0c0', 1)));
        g.dot(x, y, 6.4, g.rad(x, y, 6.6, ['#ffffff', '#fff2b8', '#ffc24a']));
        O.forEach((o, i) => ball(o, i, true));
      },
    },
    {
      id: 127, name: 'גלי סינוס', css: css('120deg', '#04182a', '#0b3a56 50%', '#0a1436'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 100, ['#03121f', '#0a3048', '#122a5a', '#080e28']));
        g.glow(W * (0.5 + 0.3 * sin(t * 0.3)), 50, 110, '#1fb0d8', 0.3, 55);
        const C = ['#38f5c8', '#3fb8ff', '#8a6bff', '#ff5fb8'];
        g.add(() => {
          C.forEach((col, k) => {
            const n = g.small ? 5 : 11;
            for (let i = 0; i < n; i++) {
              const u = i / (n - 1);
              const amp = (11 + 17 * u) * (0.75 + 0.35 * sin(t * 0.7 + k * 1.6));
              const f = (x) => 50 + amp * sin(x * (0.017 + k * 0.004) + t * (1.05 + k * 0.22) + k * 1.5 + u * 0.75) * sin((x / W) * PI) ** 0.7 + (k - 1.5) * 4;
              g.line((x) => f(clamp(x, 0, W)), rgba(col, 0.1 + 0.62 * u ** 3), u === 1 ? 0.95 : 0.4, 0, W, 4);
              if (u === 1) {
                const px = mod(t * (26 + k * 8) + k * 90, W);
                g.glow(px, f(px), 8, col, 0.9);
                g.glow(px, f(px), 2.6, '#ffffff', 1);
              }
            }
          });
        });
        void c;
      },
    },
    {
      id: 128, name: 'מכ״ם', css: css('90deg', '#02160f', '#0a4a34 50%', '#02160f'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 40, ['#021a14', '#06382a', '#042219', '#021510']));
        const x = W * 0.5;
        const y = 44;
        c.strokeStyle = 'rgba(90,255,180,.07)';
        c.lineWidth = 0.3;
        c.beginPath();
        for (let q = mod(x, 11); q < W; q += 11) (c.moveTo(q, 0), c.lineTo(q, 100));
        for (let q = 0; q < 100; q += 11) (c.moveTo(0, q), c.lineTo(W, q));
        c.stroke();
        const R = W * 0.52;
        const an = t * 1.25;
        g.add(() => {
          // the sweep: a wedge that fades behind the hand
          for (let i = 0; i < 26; i++) {
            c.fillStyle = g.rad(x, y, R, [[0, '#4dffb0', 0.36 * (1 - i / 26) ** 2], [1, '#1fd890', 0.12 * (1 - i / 26) ** 2]]);
            c.beginPath();
            c.moveTo(x, y);
            c.arc(x, y, R, an - (i + 1) * 0.045, an - i * 0.045 + 0.004);
            c.fill();
          }
          g.seg(x, y, x + cos(an) * R, y + sin(an) * R, 'rgba(200,255,225,.95)', 0.7);
        });
        for (let r = 15; r < R; r += 15) g.ring(x, y, r, 'rgba(110,255,190,.32)', 0.4);
        for (let i = 0; i < 72; i++) {
          const m = (i * TAU) / 72;
          g.seg(x + cos(m) * 44, y + sin(m) * 44, x + cos(m) * (i % 6 ? 45.6 : 48), y + sin(m) * (i % 6 ? 45.6 : 48), 'rgba(130,255,200,.6)', 0.35);
        }
        g.seg(0, y, W, y, 'rgba(110,255,190,.25)', 0.35);
        g.seg(x, 0, x, 100, 'rgba(110,255,190,.25)', 0.35);
        // what it finds lights up as the hand passes, then fades
        for (let i = 0; i < 15; i++) {
          const m = rnd(i, 5) * TAU + t * 0.05 * (rnd(i, 9) - 0.5);
          const r = 18 + rnd(i, 6) * (R - 26);
          const px = x + cos(m) * r;
          const py = y + sin(m) * r;
          const ago = mod(an - m, TAU) / TAU;
          const a = exp(-ago * 3.4);
          g.add(() => g.glow(px, py, 7, '#7dffc4', a));
          g.dot(px, py, 1.1, rgba('#eafff4', a));
          g.ring(px, py, 2 + 11 * ago, rgba('#8dffcc', 0.7 * max(0, 1 - ago * 2.4)), 0.35);
        }
        g.dot(x, y, 1.6, '#d8ffec');
      },
    },
    {
      id: 129, name: 'ממפיס', css: css('120deg', '#fff3d6', '#ffd9e6'), light: true,
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 100, ['#fff6de', '#ffe6dc', '#ffdcec']));
        const C = ['#ff5d73', '#12b8a8', '#ffc22e', '#6a5cf5', '#ff8f3f', '#1c2450'];
        const blob = (u, y, r, col, i) => {
          const p = [];
          for (let k = 0; k <= 60; k++) {
            const m = (k / 60) * TAU;
            const q = r * (1 + 0.13 * sin(m * 3 + t * 0.9 + i) + 0.09 * sin(m * 2 - t * 0.7 + i * 2));
            p.push([u * W + cos(m) * q * 1.3, y + sin(m) * q]);
          }
          g.shape(p, col);
        };
        blob(0.06, 14, 30, '#ffc9d8', 1);
        blob(0.93, 88, 38, '#b9ece2', 3);
        blob(0.68, 4, 22, '#ffe39a', 5);
        blob(0.3, 98, 24, '#cfc6ff', 8);
        const F = [
          (i, a, b) => g.shape('M-6 -5.4H6L0 5.6Z', null, a, 1.7),
          (i, a, b) => g.ring(0, 0, 5.4, a, 2.4),
          (i, a, b) => g.shape('M-9 2L-6 -2.6L-3 2L0 -2.6L3 2L6 -2.6L9 2', null, a, 1.8),
          (i, a, b) => (g.shape('M-1.4 -6H1.4V-1.4H6V1.4H1.4V6H-1.4V1.4H-6V-1.4H-1.4Z', a)),
          (i, a, b) => (g.shape('M-6.4 2.8A6.4 6.4 0 0 1 6.4 2.8Z', a), g.shape('M-6.4 4.2H6.4V5.6H-6.4Z', b)),
          (i, a, b) => { for (let k = 0; k < 16; k++) g.dot((k % 4) * 3.2 - 4.8, floor(k / 4) * 3.2 - 4.8, 0.8, a); },
          (i, a, b) => (g.shape('M-5 -5H5V5H-5Z', a), g.shape('M-5 -5L5 5M-5 0L0 5M0 -5L5 0', null, 'rgba(255,255,255,.75)', 0.8)),
          (i, a, b) => { g.shape('M-9 0Q-6.7 -5 -4.5 0T0 0T4.5 0T9 0', null, a, 1.7); },
        ];
        g.flow(22, 5, { speed: 5.5, up: true, wob: 4, span: 128, grid: true }, (i, x, y, d) => {
          const s = 0.75 + 0.55 * d;
          const r = t * (rnd(i, 7) - 0.5) * 1.8 + i;
          const a = C[i % 6];
          const b = C[(i + 2) % 6];
          g.at(x + 1, y + 1.3, r, s, () => g.a(0.13, () => F[i % 8](i, '#3a1a50', '#3a1a50')));
          g.at(x, y, r, s, () => F[i % 8](i, a, b));
        });
        void c;
      },
    },
    {
      id: 130, name: 'מעבר צבעים', css: css('120deg', '#5b5bf0', '#c050d8 50%', '#ff8a70'),
      draw(g) {
        const { W, t } = g;
        mesh(g, 'm', '#a04ad8', [['#ff5f7e', 0.62, 1], ['#ffb14a', 0.5, 2.3], ['#4a6bff', 0.56, 3.7], ['#22c9e8', 0.44, 5.1], ['#d83fe0', 0.7, 6.4]], { r: 0.72 });
        g.add(() => {
          for (let i = 0; i < 5; i++) {
            const f = (x) => 50 + (i - 2) * 16 + 20 * sin(x * 0.012 + t * 0.55 + i * 0.7) + 7 * sin(x * 0.03 - t * 0.7 + i);
            g.line(f, 'rgba(255,255,255,.17)', 0.5, -2, W + 2, 5);
          }
        });
        g.flow(9, 12, { speed: 7, up: true, wob: 6, span: 150 }, (i, x, y, d) => {
          const r = 4 + 9 * d;
          g.dot(x, y, r, g.rad(x, y, r, [[0, '#ffffff', 0.02], [0.7, '#ffffff', 0.09], [0.93, '#ffffff', 0.4], [1, '#ffffff', 0.12]]));
          g.oval(x - r * 0.42, y - r * 0.46, r * 0.26, r * 0.14, 'rgba(255,255,255,.85)', -0.7);
          g.oval(x + r * 0.48, y + r * 0.5, r * 0.12, r * 0.07, 'rgba(255,255,255,.5)', -0.7);
        });
      },
    },
    {
      id: 171, name: 'פריזמה', css: css('120deg', '#0a0c1c', '#1a1d3a 50%', '#0a0a18'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 100, ['#07091a', '#141838', '#1a1434', '#07070f']));
        const x = W * 0.27;
        const y = 50;
        const tilt = 0.09 * sin(t * 0.55);
        const C = ['#ff3b4e', '#ff8a2e', '#ffe23e', '#3ee07a', '#2fb8ff', '#4a5cff', '#a03cff'];
        g.soft('f', 2, () =>
          g.add(() => {
            C.forEach((col, i) => {
              const a0 = -0.2 + i * 0.078 + tilt * 1.6 + 0.012 * sin(t * 1.4 + i);
              const L = W;
              const b = 0.72 + 0.28 * sin(t * 2 - i * 0.8);
              g.c.fillStyle = g.lin(x, 0, W, 0, [[0, col, 0.9 * b], [0.6, col, 0.62 * b], [1, col, 0.3 * b]]);
              g.c.beginPath();
              g.c.moveTo(x + 6, y - 4 + i * 0.9);
              g.c.lineTo(x + cos(a0 - 0.012) * L, y + sin(a0 - 0.012) * L);
              g.c.lineTo(x + cos(a0 + 0.094) * L, y + sin(a0 + 0.094) * L);
              g.c.lineTo(x + 6, y - 3 + i * 0.9);
              g.c.fill();
            });
          })
        );
        g.add(() => {
          // specks of light run along the colors
          for (let i = 0; i < 26; i++) {
            const k = i % 7;
            const p = mod(rnd(i, 2) + t * (0.17 + 0.14 * rnd(i, 3)), 1);
            const a = -0.2 + k * 0.078 + 0.04 + tilt * 1.6 + (rnd(i, 5) - 0.5) * 0.05;
            g.glow(x + 8 + cos(a) * p * (W - x), y + sin(a) * p * (W - x), 2.2, mix(C[k], '#ffffff', 0.6), 0.9 * sin(p * PI));
          }
          const iy = 74 + 6 * sin(t * 0.55);
          for (const [w, a] of [[5, 0.16], [2.4, 0.4], [1, 0.95]]) g.seg(-4, iy, x - 7, y + 1, rgba('#ffffff', a), w);
          for (let i = 0; i < 5; i++) {
            const p = mod(t * 0.7 + i / 5, 1);
            g.glow(lerp(-4, x - 7, p), lerp(iy, y + 1, p), 4, '#ffffff', 0.85);
          }
          g.glow(x, y, 44, '#8f9cff', 0.4);
        });
        g.at(x, y, tilt, 1.12, () => {
          g.shape('M0 -29L26 17H-26Z', g.lin(-26, 0, 26, 0, [[0, '#cfe0ff', 0.36], [0.45, '#8fa4e8', 0.12], [1, '#ffffff', 0.42]]));
          g.shape('M0 -29L8 8L26 17M8 8L-26 17', null, 'rgba(230,238,255,.5)', 0.5);
          g.shape('M0 -29L26 17H-26Z', null, 'rgba(244,248,255,.95)', 0.9);
          g.shape('M-3 -20L-20 11', null, 'rgba(255,255,255,.65)', 1.3);
        });
        void c;
      },
    },
    {
      id: 172, name: 'שבילי אור', css: css('180deg', '#1a1248', '#6b2a78 55%', '#120a28'),
      draw(g) {
        const { W, t, c } = g;
        const hor = 46;
        g.rect(g.v(0, hor, ['#0d0a30', '#40207a', '#c0427c', '#ffa06a']), 0, hor);
        g.stars(4, 26, 26, { speed: 0.4 });
        g.strip('ct', 280, t * 0.5, () => {
          for (let i = 0; i < 40; i++) {
            const h = 4 + 21 * rnd(i, 7) ** 1.6;
            g.rect('#2a1650', hor - h, hor + 1, i * 7 + 1, i * 7 + 6.6);
            for (let k = 0; k < 6; k++) if (rnd(k, i + 60) > 0.4) g.dot(i * 7 + 2 + rnd(k, i) * 4, hor - h + 1.4 + rnd(k, i + 20) * (h - 2), 0.36, '#ffcf8a');
          }
        });
        g.rect(g.v(hor, 100, ['#2b1546', '#120a26', '#07050f']), hor);
        const vx = W * 0.5;
        g.glow(vx, hor, W * 0.5, '#ff8a6a', 0.7, 9);
        // the road comes from the light: white coming, red going
        const bend = (p) => 24 * sin(t * 0.16) * (1 - p) ** 2 * 0;
        const X = (lane, p) => vx + lane * (2 + 128 * p ** 2.2) + bend(p);
        const Y = (p) => hor + 56 * p ** 2.2;
        g.shape([[X(-1.05, 0), hor], [X(-1.05, 1), 102], [X(1.05, 1), 102], [X(1.05, 0), hor]], 'rgba(10,6,22,.75)');
        for (let i = 0; i < 10; i++) {
          const p = mod(i / 10 + t * 0.62, 1);
          const q = min(1, p + 0.05);
          g.shape([[X(-0.012, p), Y(p)], [X(0.012, p), Y(p)], [X(0.012, q), Y(q)], [X(-0.012, q), Y(q)]], 'rgba(255,230,200,.75)');
        }
        g.add(() => {
          c.lineCap = 'round';
          for (let i = 0; i < 34; i++) {
            const go = i % 2;
            const lane = (go ? 1 : -1) * (0.14 + 0.82 * rnd(i, 3));
            const sp = 0.42 + 0.4 * rnd(i, 4);
            const p = mod(rnd(i, 5) + (go ? -1 : 1) * t * sp, 1.25);
            const col = go ? ['#ff3b5c', '#ff6a3c', '#ff4fa0'][i % 3] : ['#fff2cf', '#bfe0ff', '#ffd98a'][i % 3];
            const len = 0.17;
            for (let k = 0; k < 6; k++) {
              const a = p - (go ? -1 : 1) * (k / 6) * len;
              const b = p - (go ? -1 : 1) * ((k + 1) / 6) * len;
              if (a < 0.02 || b < 0.02 || a > 1.1) continue;
              const h = 1.4 * a ** 2;
              c.strokeStyle = rgba(col, 0.9 * (1 - k / 6) ** 1.3);
              c.lineWidth = 0.3 + 2.3 * a ** 2;
              c.beginPath();
              c.moveTo(X(lane, a), Y(a) - h);
              c.lineTo(X(lane, b), Y(b) - h);
              c.stroke();
            }
            if (p > 0.02 && p < 1.05) g.glow(X(lane, p), Y(p) - 1, 1.6 + 8 * p * p, col, 0.8);
          }
        });
      },
    },
    {
      id: 173, name: 'גל נקודות', css: css('180deg', '#0a1040', '#141a66 55%', '#070a26'),
      draw(g) {
        const { W, t, c } = g;
        g.sky('#070b30', '#101858', '#1c1a62', '#080a28');
        g.glow(W * (0.5 + 0.25 * sin(t * 0.33)), 60, 120, '#5a4bff', 0.45, 46);
        const C = ['#38e8ff', '#5b8cff', '#b45cff', '#ff5fc0'];
        const rows = g.small ? 11 : 17;
        for (let j = 0; j < rows; j++) {
          const d = j / (rows - 1);
          const z = 0.3 + 1.0 * d ** 1.4;
          const y0 = 34 + 58 * d ** 1.35;
          const gap = 6.4 * z;
          const n = Math.ceil(W / 2 / gap) + 1;
          for (let i = -n; i <= n; i++) {
            const wx = i * 0.36;
            const wz = j * 0.42;
            const h = sin(wx * 1.1 + t * 1.5) * 0.55 + sin(wz * 1.2 - t * 1.15 + wx * 0.5) * 0.55 + 0.3 * sin(wx * 0.4 - wz + t * 0.7);
            const x = W / 2 + i * gap;
            const y = y0 - h * 8.5 * z;
            const l = clamp(0.5 + h * 0.42);
            c.globalAlpha = (0.4 + 0.6 * l) * (0.4 + 0.6 * d);
            g.dot(x, y, (0.42 + 1.1 * l) * z, along(C, clamp(x / W + 0.22 * h)));
          }
        }
        c.globalAlpha = 1;
      },
    },
    {
      id: 174, name: 'מטוטלות', css: css('120deg', '#0f3d42', '#146058 55%', '#0a2a30'),
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, W, 100, ['#0a2f38', '#14685f', '#0f4a4e', '#08242c']));
        g.glow(W * 0.5, 30, W * 0.45, '#ffdf9a', 0.24, 60);
        const n = Math.max(11, Math.round(W / 15));
        const y0 = 3;
        g.rect(g.v(y0 - 2, y0 + 1.6, ['#ffe9b8', '#d49a3f', '#7d5520']), y0 - 2, y0 + 1.6, W * 0.04, W * 0.96);
        const C = ['#ffd56a', '#ff9f5c', '#ff6f7d', '#c86be0', '#5f8dff', '#3fd6c8'];
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n;
          const x = W * (0.05 + 0.9 * u);
          const L = 78 - 34 * u;
          // each swings a little faster than the one before it: together they draw waves
          const a = 0.34 * sin(t * (1.55 + u * 1.05));
          const px = x + sin(a) * L;
          const py = y0 + cos(a) * L;
          const r = 4.2;
          const col = along(C, u);
          for (let k = 3; k > 0; k--) {
            const b = 0.34 * sin((t - k * 0.045) * (1.55 + u * 1.05));
            g.a(0.13 * (4 - k), () => g.dot(x + sin(b) * L, y0 + cos(b) * L, r * (1 - k * 0.1), col));
          }
          g.seg(x, y0, px, py, 'rgba(255,236,190,.55)', 0.35);
          g.add(() => g.glow(px, py, 11, col, 0.35));
          g.dot(px, py, r, g.rad(px - 1.4, py - 1.6, r * 1.5, [mix(col, '#ffffff', 0.75), col, mix(col, '#1a0a30', 0.5)]));
        }
      },
    },
    {
      id: 175, name: 'קליידוסקופ', css: css('90deg', '#1a0f3c', '#4a1f78 50%', '#1a0f3c'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 60, ['#120a30', '#3a1a6a', '#5a1f70', '#160b34']));
        const x = W * 0.5;
        const y = 40;
        const C = ['#ff5f8f', '#ffb03f', '#ffe66a', '#3fe0a8', '#3fb6ff', '#8f6bff', '#ff7ae0'];
        const n = 12;
        for (let r = 8; r >= 0; r--) {
          const p = r + mod(t * 0.42, 1); // the rings grow outwards, one after another
          const k = r - floor(t * 0.42);
          const R = 7 + p ** 1.45 * 8.6;
          const s = 3.6 + p * 2.4;
          const spin = (k % 2 ? 1 : -1) * t * 0.17 + k * 0.26;
          const a = smooth(0, 0.8, p) * smooth(9, 7.6, p);
          c.globalAlpha = a;
          for (let i = 0; i < n * (r > 4 ? 2 : 1); i++) {
            const m = spin + (i * TAU) / (n * (r > 4 ? 2 : 1));
            const col = C[mod(k * 2 + (i % 2) * 3, 7)];
            g.at(x + cos(m) * R, y + sin(m) * R, m + PI / 2, s, () => {
              const f = mod(k, 3);
              if (f === 0) (g.shape('M0 -1.4C1 -.6 1 .6 0 1.2C-1 .6 -1 -.6 0 -1.4Z', g.v(-1.4, 1.2, [mix(col, '#ffffff', 0.45), col])), g.dot(0, 0.1, 0.26, 'rgba(255,255,255,.85)'));
              else if (f === 1) (g.shape('M0 -1.1L.95 0L0 1.1L-.95 0Z', g.v(-1.1, 1.1, [col, mix(col, '#1a0a40', 0.4)])), g.shape('M0 -.55L.47 0L0 .55L-.47 0Z', 'rgba(255,255,255,.5)'));
              else (g.dot(0, 0, 0.72, col), g.ring(0, 0, 0.42, 'rgba(255,255,255,.8)', 0.14));
            });
          }
        }
        c.globalAlpha = 1;
        g.add(() => g.glow(x, y, 22 + 3 * sin(t * 2), '#fff0c8', 0.7));
        for (let i = 0; i < 8; i++) g.at(x, y, t * 0.5 + (i * TAU) / 8, 1, () => g.shape('M0 -2C2.4 -4 2 -7 0 -8.6C-2 -7 -2.4 -4 0 -2Z', C[i % 7]));
        g.dot(x, y, 2.3, '#fff6d8');
      },
    },
  ]);
})(typeof window !== 'undefined' ? window : globalThis);
