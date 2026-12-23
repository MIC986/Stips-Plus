/* Stips++ — live profile backgrounds: nature (500 flowers). How a scene is written: profile-anim.js. */
(function (root) {
  'use strict';
  const A = root.StipsProfileAnim;
  if (!A) return;
  const { TAU, rnd, mod, clamp, lerp, smooth, n1, fbm, n2, rgba, rgb, mix, along, css } = A.kit;
  const { sin, cos, PI, max, min, abs, floor, exp } = Math;

  /** Light on the sea floor / through water. */
  function shafts(g, color, a, n = 7) {
    const { W, t } = g;
    g.soft('sh', 7, () => {
      const c = g.c;
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n) * W + 12 * sin(t * 0.4 + i * 1.7);
        const w = 6 + 9 * rnd(i, 3);
        const k = a * (0.4 + 0.6 * sin(t * 0.8 + i * 2.2) ** 2);
        c.fillStyle = g.v(0, 95, [[0, color, k], [1, color, 0]]);
        c.beginPath();
        c.moveTo(x - w * 0.5, -2);
        c.lineTo(x + w * 0.5, -2);
        c.lineTo(x + w * 1.4 - 24, 98);
        c.lineTo(x - w * 1.4 - 24, 98);
        c.fill();
      }
    });
  }

  /** A fish that swims along its nose (right is ahead). */
  function fish(g, x, y, s, dir, C, i, o = {}) {
    const { t } = g;
    const w = sin(t * (o.beat || 7) + i * 2);
    g.at(x, y, o.rot || 0, s * dir, () => {
      g.shape(`M-6.4 0Q-9 ${-1 + w * 1.6} -12.4 ${-4.4 + w * 2.6}Q-10.6 ${w * 2} -12.4 ${4.4 + w * 2.6}Q-9 ${1 + w * 1.6} -6.4 0Z`, C[1]);
      g.shape('M-2 -3.6Q0 -7.6 4 -3.2Z', C[1]);
      g.shape(`M8.6 0.3C6 -4.8 -2 -5.6 -7.4 ${w * 0.5}C-2 5.6 6 4.8 8.6 .3Z`, g.v(-5, 5, [mix(C[0], '#ffffff', 0.35), C[0], C[2] || C[0]]));
      if (o.bands) for (const q of [-3.4, 0.6, 4.2]) g.shape(`M${q} -4.2Q${q + 1} 0 ${q} 4.2L${q + 1.6} 4.1Q${q + 2.6} 0 ${q + 1.6} -4.1Z`, o.bands);
      g.shape(`M1 .8Q-1.6 ${3 + w} -3.4 ${2.4 + w * 1.2}Q-1.8 1 1 .8Z`, C[1]);
      g.dot(5.7, -0.9, 0.95, '#ffffff');
      g.dot(6, -0.9, 0.52, '#101426');
    }, s);
  }

  /** Grass that bends with the wind: many blades in one path. */
  function blades(g, n, seed, y0, h, color, o = {}) {
    const { W, t, c } = g;
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const x = ((i + rnd(i, seed)) / n) * (W + 12) - 6;
      const q = h * (0.65 + 0.6 * rnd(i, seed + 1));
      const b = (o.bend || 0.3) * q * (0.35 + 0.8 * sin(t * (o.sp || 1.5) - x * 0.035 + rnd(i, seed + 2) * 0.8) + 0.2 * sin(t * 3.1 + i));
      const w = o.w || 0.6;
      c.moveTo(x - w, y0);
      c.quadraticCurveTo(x - w * 0.5 + b * 0.25, y0 - q * 0.6, x + b, y0 - q);
      c.quadraticCurveTo(x + w * 0.7 + b * 0.25, y0 - q * 0.6, x + w, y0);
    }
    c.fill();
  }

  function butterfly(g, x, y, s, rot, C, i, beat = 6) {
    const f = 0.22 + 0.78 * abs(sin(g.t * beat + i * 1.7));
    g.at(x, y, rot, s, () => {
      for (const m of [-1, 1])
        g.at(0, 0, 0, m * f, () => {
          g.shape('M.4 -.6C3 -7.4 9.6 -8.6 10 -4.4C10.2 -1 5 1 .4 .6Z', g.lin(0, -4, 10, -4, [C[0], C[1], C[2]]));
          g.shape('M.4 .4C5 .6 8 3.4 6.4 6.4C4.4 8.8 1.4 5.4 .4 1.6Z', g.lin(0, 2, 7, 6, [C[0], C[1], C[2]]));
          g.shape('M1 -.6Q5 -3.6 8.4 -5M1 -.2Q5.4 -1.4 9 -2.8M1 1Q3.6 3 5.4 5.4', null, rgba(C[2], 0.65), 0.35);
          g.dot(8.4, -4.4, 0.6, 'rgba(255,255,255,.9)');
          g.dot(5.4, 5.4, 0.5, 'rgba(255,255,255,.85)');
        }, 1);
      g.oval(0, 0.4, 0.55, 3.2, '#2b1a2c');
      g.shape('M0 -2.6Q-1 -5 -2 -5.6M0 -2.6Q1 -5 2 -5.6', null, '#2b1a2c', 0.25);
    });
  }

  A.register('anim5', [
    {
      id: 141, name: 'גלי ים', css: css('180deg', '#8fd8ee', '#2fa3c4 50%', '#0b5f8c'), light: false,
      draw(g) {
        const { W, t } = g;
        g.rect(g.v(0, 46, ['#6cc3ea', '#b5e6f4', '#fbf4dc']), 0, 48);
        const sx = W * 0.76;
        g.glow(sx, 26, 62, '#fff6cc', 0.95);
        g.dot(sx, 26, 8, '#fffbe6');
        g.clouds('a', 5, 2, 40, { top: '#ffffff', low: '#b4d9ea', off: t * 5, cover: -0.1, a: 0.9, squash: 2.8 });
        g.birds(4, mod(t * 9, W + 60) - 20, 17 + 3 * sin(t * 0.5), 1.8, '#4b7f9a', 0.9);
        const C = [['#79d3df', '#3aa8c6'], ['#4fbfd4', '#1f8db8'], ['#2ba4c6', '#1273a6'], ['#1787b4', '#0b5a90'], ['#0f6c9e', '#08406f']];
        C.forEach(([a, b], i) => {
          const z = 1 + i * 0.42;
          const sp = 9 + i * 6;
          const len = 44 + i * 17;
          const y0 = 41 + i * 12 + 1.8 * sin(t * 0.8 + i * 1.3);
          // peaks that lean the way they roll
          const wave = (x) => {
            const p = ((x - t * sp) / len + i * 0.37) * TAU;
            return y0 - (2.4 + i * 1.5) * (sin(p + 0.55 * sin(p)) + 0.3 * sin(p * 0.43 + i));
          };
          g.under(wave, g.v(y0 - 7 * z, y0 + 24, [mix(a, '#ffffff', 0.28), a, b]), 101, 2);
          g.under((x) => wave(x) + 0.2, 'rgba(255,255,255,.88)', (x) => {
            const p = ((x - t * sp) / len + i * 0.37) * TAU;
            const k = max(0, sin(p + 0.55 * sin(p) + 0.35)) ** 2.2;
            return wave(x) + 0.35 + k * (1 + i * 0.75) * (0.75 + 0.35 * sin(x * 0.9 + i) + 0.2 * sin(x * 2.3));
          }, 1);
          g.line((x) => wave(x + 3) + 5 * z + 1.4 * sin(x * 0.2 + t), 'rgba(255,255,255,.2)', 0.5);
        });
        g.add(() => {
          for (let i = 0; i < 26; i++) {
            const x = rnd(i, 3) * W;
            g.spark(x, 46 + 52 * rnd(i, 4), 1.4 + 1.8 * rnd(i, 5), '#ffffff', max(0, sin(t * 2.6 + i * 2.1)) ** 5);
          }
        });
      },
    },
    {
      id: 142, name: 'עלי שלכת', css: css('160deg', '#f8d08a', '#e58a3e 55%', '#8f3f22'), light: false,
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(W, 0, 0, 100, ['#fff0c0', '#f7bf6a', '#de7f38', '#93441f']));
        g.rays(W * 0.92, -10, 190, 9, '#fff6cf', 0.42, 0.06 * sin(t * 0.3), 0.55);
        g.soft('bg', 4, () => {
          for (let i = 0; i < 14; i++) g.dot(rnd(i, 3) * W + 5 * sin(t * 0.4 + i), 6 + rnd(i, 4) * 60, 6 + 9 * rnd(i, 5), rgba(['#ffb347', '#e8662e', '#ffd36b'][i % 3], 0.36));
        });
        const C = [['#ffcf4a', '#e8912a'], ['#f4743a', '#c03a1e'], ['#d8402a', '#8c1d1c'], ['#e8a03a', '#a85a1c'], ['#c9682a', '#7d3414']];
        const maple = 'M0 9L.5 4.4Q3 5.6 5.6 5L4.8 3.2Q7.6 1.4 9 -1L7 -1.4Q7.4 -3.2 7 -5L4.6 -3.8L4 -5L2.4 -2.6Q3 -5.4 2.6 -8L1.2 -7L0 -10L-1.2 -7L-2.6 -8Q-3 -5.4 -2.4 -2.6L-4 -5L-4.6 -3.8L-7 -5Q-7.4 -3.2 -7 -1.4L-9 -1Q-7.6 1.4 -4.8 3.2L-5.6 5Q-3 5.6 -.5 4.4Z';
        const oval = 'M0 9V6.6C-5.6 3.8 -5 -4 0 -9C5 -4 5.6 3.8 0 6.6Z';
        const leaf = (x, y, s, i, a = 1) => {
          const k = C[i % 5];
          const r = i + 1.3 * sin(t * (0.9 + 0.5 * rnd(i, 2)) + i) + t * (rnd(i, 3) - 0.5);
          const f = cos(t * (1.2 + 0.9 * rnd(i, 4)) + i * 2);
          g.a(a, () => g.at(x, y, r, s, () => {
            g.shape(i % 3 ? maple : oval, g.v(-9, 8, f > 0 ? [mix(k[0], '#ffffff', 0.25), k[0], k[1]] : [k[1], k[0], k[1]]));
            g.shape(i % 3 ? 'M0 8V-8M0 2L6 -3M0 2L-6 -3M0 4L4.6 4M0 4L-4.6 4' : 'M0 8V-7M0 3L3 0M0 3L-3 0M0 -1L2.4 -4M0 -1L-2.4 -4', null, rgba(k[1], 0.75), 0.4);
          }, s * (0.25 + 0.75 * abs(f))));
        };
        g.soft('far', 3, () => g.flow(14, 40, { speed: 9, wob: 9, wind: 8, grid: true }, (i, x, y, d) => leaf(x, y, 0.4 + 0.2 * d, i + 50, 0.7)));
        g.flow(19, 9, { speed: 14, wob: 12, wind: 13, grid: true }, (i, x, y, d) => leaf(x, y, 0.5 + 0.6 * d, i));
        g.soft('near', 5, () => g.flow(3, 61, { speed: 26, wob: 12, wind: 24, span: 170, top: -20 }, (i, x, y) => leaf(x, y, 2, i + 30, 0.8)));
      },
    },
    {
      id: 143, name: 'דיונות', css: css('180deg', '#f9b26a', '#f6d9a0 45%', '#c9803f'), light: false,
      draw(g) {
        const { W, t } = g;
        g.rect(g.v(0, 60, ['#e8785a', '#f6a866', '#fbd899', '#fff0c8']), 0, 62);
        const sx = W * 0.24;
        g.glow(sx, 30, 80, '#fff4c4', 0.95);
        g.dot(sx, 30, 9.6, '#fffbe4');
        g.clouds('a', 41, 4, 30, { top: '#ffe6c0', low: '#ec9a72', off: t * 4, cover: -0.12, a: 0.6, squash: 4 });
        const D = [['#f0b878', '#dc9a5c', 47, 7, 2.2], ['#eda65f', '#cd8042', 58, 9, 3.8], ['#e59247', '#b4652e', 71, 11, 6], ['#d67c38', '#8f4a20', 87, 10, 9]];
        D.forEach(([hi, lo, y, a, sp], i) => {
          const L = 116 + i * 24;
          const crest = (x) => {
            const p = mod((x + t * sp) / L + i * 0.37, 1);
            const n = floor((x + t * sp) / L + i * 0.37);
            const h = 0.6 + 0.55 * rnd(n, i + 3);
            const h2 = 0.6 + 0.55 * rnd(n + 1, i + 3);
            const q = p < 0.68 ? smooth(0, 0.68, p) ** 1.15 : 1 - smooth(0.68, 1, p) ** 0.8;
            return y + 5 - a * 1.7 * q * (p < 0.68 ? h : lerp(h, h, h2));
          };
          g.under(crest, g.v(y - a * 1.4, y + 22, [mix(hi, '#fff3cf', 0.42), hi, lo]), 101, 1.5);
          // the shaded side, behind every crest
          const n0 = floor((-10 + t * sp) / L + i * 0.37);
          for (let n = n0; n < n0 + W / L + 2; n++) {
            const cx = (n + 0.68 - i * 0.37) * L - t * sp;
            const e = (n + 1.08 - i * 0.37) * L - t * sp;
            const p = [];
            for (let q = 0; q <= 20; q++) p.push([lerp(cx, e, q / 20), crest(lerp(cx, e, q / 20))]);
            for (let q = 20; q >= 0; q--) p.push([lerp(cx - 26 * (q ? 1 - q / 20 : 1), e, (q / 20) ** 1.2), min(104, crest(lerp(cx, e, q / 20)) + 20 * (1 - q / 20) ** 1.5 + 4 * (1 - q / 20))]);
            g.shape(p, g.lin(cx, 0, e, 0, [[0, mix(lo, '#5a2410', 0.45), 0.85], [1, lo, 0.1]]));
          }
          // ripples and sand blown off the crest
          if (i > 1) for (let k = 1; k < 6; k++) g.line((x) => crest(x) + k * 3.2 + 0.6 * sin(x * 0.3 + k), rgba('#fff0c4', 0.16), 0.35);
        });
        g.add(() => {
          for (let i = 0; i < 80; i++) {
            const d = rnd(i, 3);
            const x = mod(rnd(i, 1) * W + t * (24 + 40 * d), W + 30) - 15;
            const y = 40 + 52 * rnd(i, 2) + 2.5 * sin(t * 2 + i + x * 0.05);
            const L = 2 + 7 * d;
            g.seg(x - L, y + 0.4, x, y, rgba('#fff2cc', 0.2 + 0.3 * sin(t * 1.4 + i) ** 2), 0.3 + 0.3 * d);
          }
        });
      },
    },
    {
      id: 144, name: 'יער ערפילי', css: css('180deg', '#cfe4dc', '#7fa79a 50%', '#23483f'), light: false,
      draw(g) {
        const { W, t } = g;
        g.sky('#e8f0dc', '#c4dccf', '#94b8aa', '#5d8779');
        g.glow(W * 0.68, 10, 100, '#fffbe0', 0.85, 60);
        const fog = (k, s, y, h, sp, a) => g.clouds(k, s, y, h, { top: '#ffffff', low: '#cfe2da', off: t * sp, cover: 0.12, a, squash: 3.4, len: 360, dots: 200 });
        g.hills('a', 5, 58, 9, { top: '#9fbfb0', low: '#b4cfc2', off: t * 1, trees: { gap: 7, h: 17, color: '#93b5a6' } });
        fog('f1', 3, 38, 34, 9, 0.8);
        g.hills('b', 9, 74, 9, { top: '#5f8c7c', low: '#7fa799', off: t * 2.2, trees: { gap: 9, h: 28, color: '#557f70' } });
        fog('f2', 7, 52, 38, -12, 0.75);
        g.rays(W * 0.68, -14, 150, 9, '#fffbe2', 0.36, 0.08 * sin(t * 0.35), 0.5);
        g.hills('c', 14, 92, 8, { top: '#2b5a4b', low: '#1a3d33', off: t * 4, trees: { gap: 14, h: 44, color: '#204a3e' } });
        fog('f3', 12, 74, 34, 17, 0.6);
        g.birds(5, W - mod(t * 7, W + 70) + 30, 18 + 3 * sin(t * 0.5), 1.7, '#3c6155');
      },
    },
    {
      id: 145, name: 'דגים', css: css('180deg', '#1fb4d8', '#0c6fae 50%', '#0a2f6a'),
      draw(g) {
        const { W, t } = g;
        g.sky('#4fd6ea', '#1b9fd0', '#0e62a6', '#0a2a62');
        g.glow(W * 0.4, -6, 120, '#e4ffff', 0.65, 50);
        shafts(g, '#dcffff', 0.42);
        // a school far away turns together
        for (let i = 0; i < 26; i++) {
          const q = t * 0.42 + i * 0.045;
          const x = W * (0.5 + 0.36 * sin(q)) + (rnd(i, 3) - 0.5) * 62;
          const y = 34 + 12 * sin(q * 2.1) + (rnd(i, 4) - 0.5) * 26 + sin(t * 2 + i);
          const d = cos(q) > 0 ? 1 : -1;
          g.a(0.62, () => fish(g, x, y, 0.23, d, ['#bfeaf6', '#7cc4e4', '#5aa6d0'], i));
        }
        const S = [['#ff8a3c', '#f2602a', '#e04a1c', '#ffffff'], ['#ffd23f', '#f0a21e', '#e08c14', null], ['#5b7cff', '#3b4fd8', '#2b38b0', '#ffe25c'], ['#ff6f9f', '#e0457c', '#c8306a', null], ['#3fe0c0', '#1fae98', '#148a7c', '#0d5a6a']];
        for (let i = 0; i < Math.round(W / 38) + 2; i++) {
          const dir = i % 2 ? -1 : 1;
          const L = W + 60;
          const p = mod(rnd(i, 7) * L + t * (12 + 13 * rnd(i, 8)), L) - 30;
          const x = dir > 0 ? p : W - p;
          const y = 14 + 72 * mod(i * 0.618, 1) + 5 * sin(t * 0.9 + i * 2);
          const C = S[i % 5];
          fish(g, x, y, 0.72 + 0.62 * rnd(i, 9), dir, C, i, { bands: C[3], rot: dir * 0.1 * cos(t * 0.9 + i * 2) });
        }
        // weeds
        for (const [u, n, h] of [[0.05, 6, 40], [0.94, 7, 46], [0.24, 3, 20], [0.76, 3, 22]])
          for (let i = 0; i < n; i++) {
            const x = u * W + (i - n / 2) * 4.4;
            const q = h * (0.6 + 0.5 * rnd(i, n));
            const p = [];
            for (let k = 0; k <= 12; k++) p.push([x + (k / 12) ** 1.5 * 9 * sin(t * 1.4 + i * 0.6 - k * 0.36) - 1.3 * (1 - k / 12), 102 - (q * k) / 12]);
            for (let k = 12; k >= 0; k--) p.push([x + (k / 12) ** 1.5 * 9 * sin(t * 1.4 + i * 0.6 - k * 0.36) + 1.3 * (1 - k / 12), 102 - (q * k) / 12]);
            g.shape(p, g.v(100 - q, 100, [i % 2 ? '#4fd08a' : '#2fae94', '#0c4a5e']));
          }
        g.flow(18, 4, { speed: 17, up: true, wob: 4 }, (i, x, y, d) => {
          const r = 0.6 + 1.7 * d;
          g.ring(x, y, r, 'rgba(230,255,255,.75)', 0.3);
          g.dot(x - r * 0.35, y - r * 0.35, r * 0.24, '#ffffff');
        });
      },
    },
    {
      id: 146, name: 'פרפרים', css: css('160deg', '#e4f6d8', '#a9dcae 55%', '#5fae8c'), light: true,
      draw(g) {
        const { W, t } = g;
        g.rect(g.lin(0, 0, W * 0.4, 100, ['#fdfbe0', '#dcf3cc', '#a8dcae', '#68b896']));
        g.glow(W * 0.2, 6, 110, '#ffffff', 0.85, 60);
        g.soft('bk', 4, () => {
          for (let i = 0; i < 16; i++) g.dot(rnd(i, 3) * W + 6 * sin(t * 0.5 + i), rnd(i, 4) * 90, 4 + 9 * rnd(i, 5), rgba(i % 2 ? '#ffffff' : '#f6ffb8', 0.42));
        });
        blades(g, Math.round(W / 3), 3, 102, 21, '#7cc48c', { w: 0.7 });
        // flowers on bending stems
        const F = ['#ff7fa8', '#ffffff', '#ffc94a', '#b48cff', '#ff9a6a'];
        for (let i = 0; i < W / 13; i++) {
          const x0 = i * 13 + 6 * rnd(i, 2);
          const h = 15 + 17 * rnd(i, 3);
          const b = 4.4 * sin(t * 1.5 - x0 * 0.035 + rnd(i, 4));
          g.shape(`M${x0} 102Q${x0} ${102 - h * 0.6} ${x0 + b} ${102 - h}`, null, '#3f9a68', 0.7);
          g.shape(`M${x0} ${100 - h * 0.35}q4 -4.4 6.4 -4.4q-1.6 4.4 -6.4 5z`, '#4aa974');
          g.flower(x0 + b, 102 - h, 4.6 + 1.6 * rnd(i, 5), i % 2 ? 6 : 8, F[i % 5], i % 5 === 2 ? '#a8641c' : '#ffcf3f', b * 0.05, i % 2 ? 0.5 : 0.36);
        }
        blades(g, Math.round(W / 2.6), 7, 103, 15, '#3f9c70', { w: 0.7 });
        const C = [['#ffb347', '#ff7a3c', '#7a2c1c'], ['#8fd0ff', '#3f7fe8', '#1c2c7a'], ['#ff9ccc', '#e84a94', '#7a1450'], ['#fff2a0', '#ffc62e', '#a8641c'], ['#d2b0ff', '#8f5ae8', '#3a1c7a']];
        for (let i = 0; i < Math.round(W / 34) + 2; i++) {
          const a = t * (0.36 + 0.2 * rnd(i, 3)) + i * 1.9;
          const x = mod(rnd(i, 4) * W + t * 7 * (i % 2 ? 1 : -1) + 24 * sin(a * 1.6), W + 30) - 15;
          const y = 32 + 24 * sin(a * 1.25 + i) + 6 * sin(t * 2.4 + i);
          butterfly(g, x, y, 0.62 + 0.62 * rnd(i, 5), 0.5 * cos(a * 1.6) + (i % 2 ? 0.35 : -0.35), C[i % 5], i, 5.6);
        }
      },
    },
    {
      id: 147, name: 'שדה חיטה', css: css('180deg', '#8fc7ea', '#fbe6ae 45%', '#d79a35'), light: false,
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.v(0, 56, ['#5ea9dc', '#a6d6ec', '#fdf0c4']), 0, 60);
        g.glow(W * 0.82, 26, 80, '#fffbd8', 0.95);
        g.clouds('a', 23, 2, 44, { top: '#ffffff', low: '#c3dcea', off: t * 7, cover: -0.05, squash: 2.6 });
        g.hills('h', 5, 54, 5, { top: '#a9c47e', low: '#8fae62', off: t * 0.8 });
        g.birds(5, mod(t * 9, W + 70) - 20, 20 + 3 * sin(t * 0.5), 1.6, '#4d6f86');
        const rows = [[62, '#edc566', '#d9a540', 15, 0.42], [76, '#f0bf55', '#cf9430', 22, 0.6], [92, '#f4c258', '#bd7f24', 31, 0.86], [112, '#f8cf6c', '#a86a1c', 42, 1.18]];
        rows.forEach(([y, hi, lo, h, s], j) => {
          g.rect(g.v(y - h * 0.62, y + 16, [[0, lo, 0], [0.3, lo, 0.95], [1, mix(lo, '#6a3c10', 0.35), 1]]), y - h * 0.62);
          const n = Math.round(W / (4.2 * s + 1.1));
          const bend = (x, i) => h * (0.12 + 0.24 * sin(t * 1.7 - x * 0.026 + j * 0.5) + 0.05 * sin(t * 3.4 + i));
          c.strokeStyle = lo;
          c.lineWidth = 0.55 * s;
          c.beginPath();
          const tips = [];
          for (let i = 0; i <= n; i++) {
            const x = ((i + rnd(i, j)) / n) * (W + 16) - 8;
            const q = h * (0.78 + 0.34 * rnd(i, j + 9));
            const b = bend(x, i);
            c.moveTo(x, y + 6);
            c.quadraticCurveTo(x, y - q * 0.5, x + b, y - q);
            tips.push([x + b, y - q, clamp(b / h, -0.4, 0.5) * 1.7, i]);
          }
          c.stroke();
          for (const [x, yy, r, i] of tips) {
            const l = 0.5 + 0.5 * sin(t * 1.7 - x * 0.026 + j * 0.5);
            g.at(x, yy, r, s, () => {
              c.fillStyle = mix(mix(hi, lo, 0.4 * rnd(i, 3)), '#fff4c0', 0.55 * l);
              c.beginPath();
              for (let k = 0; k < 5; k++) {
                c.ellipse(-0.95, -k * 1.9 + 3, 0.85, 1.5, -0.45, 0, TAU);
                c.closePath();
                c.ellipse(0.95, -k * 1.9 + 3, 0.85, 1.5, 0.45, 0, TAU);
                c.closePath();
              }
              c.ellipse(0, -7, 0.8, 1.6, 0, 0, TAU);
              c.fill();
              c.strokeStyle = c.fillStyle;
              c.lineWidth = 0.22;
              c.beginPath();
              for (const q of [-2.6, -1, 1, 2.6]) (c.moveTo(q * 0.3, -4), c.lineTo(q, -12));
              c.stroke();
            });
          }
        });
        g.add(() => g.flow(20, 6, { speed: 4, wob: 6, wind: 12, up: true }, (i, x, y, d) => g.glow(x, y, 0.8 + d, '#fff6cc', 0.8)));
      },
    },
    {
      id: 148, name: 'בריכת קוי', css: css('140deg', '#2f8f8c', '#176a70 55%', '#0b3f4c'),
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 100, ['#48aa9c', '#1f8084', '#125a68', '#0a3a4a']));
        g.glow(W * 0.6, 20, 120, '#a8f0d8', 0.35, 60);
        for (let i = 0; i < 30; i++) g.oval(rnd(i, 2) * W, 8 + rnd(i, 3) * 90, 3 + 6 * rnd(i, 4), 2 + 3 * rnd(i, 5), rgba('#0a3a44', 0.22), rnd(i, 6) * 3);
        const koi = (i, s, C) => {
          const a = t * (0.22 + 0.1 * rnd(i, 3)) + i * 2.1;
          const at = (q) => [W * (0.5 + 0.46 * sin(q + i)), 50 + 34 * sin(q * 1.7 + i * 1.3)];
          const [x0, y0] = at(a);
          const [x1, y1] = at(a + 0.03);
          const m = Math.atan2(y1 - y0, x1 - x0);
          const draw = (sh) => {
            const p = [];
            const mid = (k) => (k ** 1.6) * 5.6 * sin(t * 4.2 + i - k * 3.4);
            const w = (k) => 3.5 * (k < 0.25 ? Math.sqrt(k / 0.25) : 1 - ((k - 0.25) / 0.75) ** 1.35) + 0.25;
            for (let k = 0; k <= 1.001; k += 0.08) p.push([12 - k * 26, mid(k) - w(k)]);
            for (let k = 1; k >= -0.001; k -= 0.08) p.push([12 - k * 26, mid(k) + w(k)]);
            const ty = mid(1);
            const tw = 4 * sin(t * 4.2 + i - 3.9);
            const fin = sh || rgba(C[0], 0.8);
            const f = 1.2 * sin(t * 3 + i);
            g.shape(`M5 -3Q2 ${-8 - f} -2.4 ${-7.6 - f}Q-.4 -5 0 -2.6Z`, fin);
            g.shape(`M5 3Q2 ${8 + f} -2.4 ${7.6 + f}Q-.4 5 0 2.6Z`, fin);
            g.shape(`M-13 ${ty}Q-18 ${ty + tw * 0.4 - 4.4} -23 ${ty + tw - 5}Q-20 ${ty + tw * 0.7} -23 ${ty + tw + 4.6}Q-18 ${ty + tw * 0.4 + 4} -13 ${ty}Z`, fin);
            g.shape(p, sh || g.v(-4, 4, [C[0], mix(C[0], '#ffffff', 0.5), C[0]]));
            if (sh) return;
            c.save();
            c.beginPath();
            p.forEach(([x, y], q) => (q ? c.lineTo(x, y) : c.moveTo(x, y)));
            c.clip();
            for (let k = 0; k < 4; k++) {
              const q = 0.06 + k * 0.25 + 0.05 * rnd(i, k);
              g.oval(12 - q * 26, mid(q) + (rnd(i, k + 4) - 0.5) * 3.4, 2.6 + 1.6 * rnd(i, k + 8), 2 + 1.2 * rnd(i, k + 9), C[1], rnd(k, i));
            }
            c.restore();
            g.line((x) => mid((12 - x) / 26), 'rgba(255,255,255,.35)', 0.4, -11, 8, 2);
            g.dot(9.2, -1.7, 0.5, '#1a1a22');
            g.dot(9.2, 1.7, 0.5, '#1a1a22');
          };
          g.at(x0 + 2.4, y0 + 5, m, s, () => draw('rgba(4,40,50,.3)'));
          g.at(x0, y0, m, s, () => draw());
        };
        const K = [['#fff6ee', '#f2542d'], ['#ffb03a', '#f07a1c'], ['#fdf4ec', '#23232e'], ['#ff7a3c', '#ffffff'], ['#fff3e2', '#ff8f2e']];
        for (let i = 0; i < Math.round(W / 62) + 2; i++) koi(i, 0.82 + 0.4 * rnd(i, 12), K[i % 5]);
        g.soft('ca', 4, () => {
          for (let j = 0; j < 8; j++) g.line((x) => j * 14 + 6 * n1(x * 0.03 + t * 0.4, j) + 3 * sin(x * 0.08 + t + j * 2), 'rgba(225,255,240,.24)', 1.7, -2, W + 2, 4);
        });
        for (let i = 0; i < 4; i++) {
          const p = mod(t * 0.24 + i * 0.25, 1);
          const n = floor(t * 0.24 + i * 0.25);
          for (const q of [1, 0.62]) g.ring(rnd(n, i + 3) * W, 12 + rnd(n, i + 5) * 76, 24 * p * q, rgba('#e4fff4', 0.6 * (1 - p)), 0.5, 13 * p * q);
        }
        const pad = (u, y, s, i, fl) =>
          g.at(u * W + 1.6 * sin(t * 0.6 + i), y + 1.2 * cos(t * 0.7 + i), i + 0.14 * sin(t * 0.5 + i), 1, () => {
            g.a(0.25, () => g.at(1.2, 1.8, 0, 1, () => g.dot(0, 0, s, '#04303a')));
            g.shape(`M0 0L${s * 0.2} ${-s}A${s} ${s} 0 1 1 ${-s * 0.2} ${-s}Z`, g.rad(0, 0, s * 1.05, ['#8ad47c', '#4aa85c', '#23784a']), 'rgba(210,255,190,.5)', 0.4);
            for (let k = 1; k < 9; k++) g.seg(0, 0, sin((k * TAU) / 9) * s * 0.86, -cos((k * TAU) / 9) * s * 0.86, 'rgba(210,255,190,.35)', 0.35);
            if (fl) {
              for (const [n, r, col] of [[9, 7.4, '#ff9cc4'], [7, 5.2, '#ffd0e2']]) for (let k = 0; k < n; k++) g.at(1, 1, (k * TAU) / n + r, r / 7, () => g.shape('M0 0C2.6 -2.6 2 -6 0 -7.4C-2 -6 -2.6 -2.6 0 0Z', g.v(-7.4, 0, ['#ffffff', col])));
              g.dot(1, 1, 1.5, '#ffd24a');
            }
          });
        pad(0.07, 20, 11, 1, true);
        pad(0.16, 88, 13, 3, false);
        pad(0.93, 80, 13, 5, true);
        pad(0.84, 10, 8, 2, false);
        pad(0.97, 50, 6, 4, false);
      },
    },
    {
      id: 149, name: 'מפל', css: css('90deg', '#1f4a3c', '#8fd0dc 50%', '#1f4a3c'),
      draw(g) {
        const { W, t, c } = g;
        g.sky('#d9f0e0', '#a4d6cc', '#5fa39a', '#2f6e6c');
        g.glow(W * 0.5, 0, 110, '#ffffff', 0.85, 60);
        g.hills('b', 7, 34, 10, { top: '#7fb89a', low: '#5a9a86', trees: { gap: 9, h: 15, color: '#6aa58c' } });
        const fall = (x0, x1, y0, y1, k, n) => {
          g.rect(g.lin(x0, 0, x1, 0, ['#6fb8c8', '#c9eef4', '#ffffff', '#bfe8f0', '#64adc0']), y0, y1, x0, x1);
          c.save();
          c.beginPath();
          c.rect(x0, y0, x1 - x0, y1 - y0);
          c.clip();
          for (let i = 0; i < n; i++) {
            const x = lerp(x0, x1, rnd(i, k));
            const L = 9 + 20 * rnd(i, k + 1);
            const sp = 52 + 34 * rnd(i, k + 2);
            const H = y1 - y0 + L;
            const p = mod(rnd(i, k + 3) * H + t * sp, H);
            const y = y0 - L + p;
            const w = 0.5 + 1.3 * rnd(i, k + 4);
            g.shape(`M${x} ${y}Q${x + w} ${y + L * 0.7} ${x} ${y + L}Q${x - w} ${y + L * 0.7} ${x} ${y}Z`, i % 3 ? 'rgba(255,255,255,.75)' : 'rgba(80,160,190,.4)');
          }
          c.restore();
          g.shape(`M${x0 - 0.5} ${y0}Q${(x0 + x1) / 2} ${y0 - 2.6} ${x1 + 0.5} ${y0}V${y0 + 2}H${x0 - 0.5}Z`, '#eefbfd');
        };
        const X = W / 2;
        const w = 25;
        const rock = (pts, a, b) => g.shape(pts, g.lin(pts[0][0], 0, pts[1][0], 60, [a, b]));
        fall(X - w * 0.6, X + w * 0.6, 21, 50, 3, 46);
        for (const s of [-1, 1]) {
          rock([[X + s * w * 0.6, 20], [X + s * (w * 0.6 + 30), 15], [X + s * (W * 0.5 + 4), 24], [X + s * (W * 0.5 + 4), 62], [X + s * w * 0.62, 53]], '#4c6e64', '#2b4a44');
          for (let i = 0; i < 7; i++) g.shape([[X + s * (w * 0.7 + i * 13), 23 + rnd(i, 2) * 12], [X + s * (w * 0.7 + i * 13 + 8), 21 + rnd(i, 3) * 12], [X + s * (w * 0.7 + i * 13 + 6), 34 + rnd(i, 4) * 14]], 'rgba(160,200,180,.16)');
        }
        g.rect('#cfeef2', 48, 53, X - w - 2, X + w + 2);
        fall(X - w, X + w, 51, 86, 13, 74);
        for (const s of [-1, 1]) {
          rock([[X + s * w * 0.98, 50], [X + s * (w + 22), 44], [X + s * (W * 0.5 + 4), 48], [X + s * (W * 0.5 + 4), 101], [X + s * (w + 5), 90]], '#3a5a50', '#182f2c');
          for (let i = 0; i < 6; i++) g.shape([[X + s * (w + 6 + i * 15), 54 + rnd(i, 5) * 12], [X + s * (w + 16 + i * 15), 52 + rnd(i, 6) * 12], [X + s * (w + 11 + i * 15), 68 + rnd(i, 7) * 16]], 'rgba(150,200,170,.13)');
          for (let i = 0; i < 6; i++) g.pine(X + s * (w * 0.6 + 13 + i * 16), 19 + 0.9 * i, 13 + 7 * rnd(i, s + 6), i % 2 ? '#2c5a48' : '#38705a');
          // ferns that sway in the spray
          for (let i = 0; i < 8; i++) {
            const bx = X + s * (w + 9 + i * 13);
            const by = 48 + 1.2 * i * 0.5;
            for (let k = -3; k <= 3; k++) {
              const m = k * 0.36 + 0.14 * sin(t * 2 + i + k);
              g.shape(`M${bx} ${by}q${sin(m) * 5} ${-6} ${sin(m) * 11} ${-cos(m) * 8 + abs(k)}q${-sin(m) * 4} ${-0.6} ${-sin(m) * 11} ${cos(m) * 8 - abs(k)}z`, k % 2 ? '#4a9a6a' : '#367c58');
            }
          }
        }
        g.rect(g.v(84, 100, ['#8fd0d8', '#3f8f9c', '#1f5c6c']), 85);
        for (let i = 0; i < 12; i++) {
          const p = mod(t * 0.4 + i / 12, 1);
          g.ring(X, 87, 20 + p * W * 0.5, rgba('#ffffff', 0.55 * (1 - p)), 0.6, 2 + p * 12);
        }
        g.soft('mist', 5, () => {
          for (let i = 0; i < 26; i++) {
            const p = mod(rnd(i, 3) + t * (0.26 + 0.2 * rnd(i, 4)), 1);
            const s = (rnd(i, 5) - 0.5) * 2;
            g.a(0.6 * (1 - p), () => g.dot(X + s * (w + 16 * p), 86 - 22 * p * (1 - 0.5 * abs(s)) + 4 * p, 4 + 11 * p, '#ffffff'));
          }
        });
        g.soft('rb', 3, () => ['#ff6b6b', '#ffb84a', '#fff06a', '#5fdc8a', '#5ab4ff', '#a07aff'].forEach((q, i) => g.ring(X + 26, 92, 40 - i * 1.7, rgba(q, 0.24 + 0.1 * sin(t * 0.9)), 1.9)));
      },
    },
    {
      id: 150, name: 'אורנים מושלגים', css: css('180deg', '#2c4a7c', '#8fb0d6 60%', '#e8f0fa'), light: false,
      draw(g) {
        const { W, t } = g;
        g.sky('#1f3568', '#4a70aa', '#a6c2e2', '#eaf1fa');
        g.stars(9, 26, 40, { speed: 1 });
        g.glow(W * 0.2, 18, 54, '#ffffff', 0.7);
        g.dot(W * 0.2, 18, 6.4, '#f6fbff');
        g.clouds('a', 19, 6, 40, { top: '#e8f0fa', low: '#7d9cc8', off: t * 6, cover: -0.08, a: 0.6, squash: 3 });
        g.hills('h', 4, 66, 9, { top: '#dbe7f5', low: '#b4cbe6', off: t * 1 });
        const snowy = (x, y, h, sw, C) =>
          g.at(x, y, sw * 0.4, h / 40, () => {
            g.rect('#4a3a3c', -3, 2, -1.1, 1.1);
            for (let i = 0; i < 5; i++) {
              const a = -40 + i * 7.6;
              const b = a + 12.4;
              const w = 3.4 + i * 2.7;
              const k = sw * (5 - i) * 1.4;
              g.shape(`M${k} ${a}L${w + k * 0.7} ${b}Q${w * 0.5 + k * 0.7} ${b + 1.6} ${k * 0.7} ${b + 0.4}Q${-w * 0.5 + k * 0.7} ${b + 1.6} ${-w + k * 0.7} ${b}Z`, g.lin(-w, 0, w, 0, C));
              g.shape(`M${k} ${a}L${w * 0.86 + k * 0.75} ${b - 1.6}Q${w * 0.6 + k} ${b - 0.6} ${w * 0.45 + k} ${b - 3.4}Q${w * 0.2 + k} ${b - 1} ${k} ${b - 4.4}Q${-w * 0.25 + k} ${b - 1.6} ${-w * 0.4 + k} ${b - 4}Q${-w * 0.6 + k} ${b - 1} ${-w * 0.8 + k * 0.75} ${b - 2}Z`, '#f6faff');
            }
          });
        const row = (n, y, h, sp, C, s) => {
          const L = W + 50;
          const m = Math.round((n * W) / 300) + 1;
          for (let i = 0; i < m; i++) {
            const x = mod(((i + 0.6 * rnd(i, s)) / m) * L - t * sp, L) - 25;
            snowy(x, y + 3 * rnd(i, s + 1), h * (0.72 + 0.5 * rnd(i, s + 2)), 0.055 * sin(t * 1.3 + i * 1.1 + s), C);
          }
        };
        row(20, 74, 26, 1.4, ['#6d8fb8', '#547aa6'], 3);
        g.hills('g', 8, 84, 6, { top: '#f1f6fc', low: '#c2d5ec', off: t * 2 });
        row(11, 90, 44, 3, ['#3a6a80', '#244f68'], 9);
        g.hills('f', 12, 100, 6, { top: '#ffffff', low: '#d3e2f3', off: t * 4 });
        g.soft('s0', 3, () => g.flow(26, 50, { speed: 11, wob: 5, wind: 5, grid: true }, (i, x, y, d) => g.dot(x, y, 0.8 + 0.6 * d, 'rgba(255,255,255,.75)')));
        g.flow(44, 60, { speed: 20, wob: 7, wind: 9, grid: true }, (i, x, y, d) => g.dot(x, y, 0.5 + 0.9 * d, '#ffffff'));
        g.soft('s1', 5, () => g.flow(6, 70, { speed: 38, wob: 9, wind: 18, grid: true }, (i, x, y) => g.dot(x, y, 2.8, 'rgba(255,255,255,.85)')));
      },
    },
    {
      id: 181, name: 'יער במבוק', css: css('90deg', '#1f5a38', '#a9d98a 50%', '#1f5a38'), light: false,
      draw(g) {
        const { W, t, c } = g;
        g.rect(g.lin(0, 0, W, 60, ['#4f9a5c', '#c9e89a', '#eef8c0', '#a9d885', '#3f8a54']));
        g.glow(W * 0.55, 6, 110, '#ffffe4', 0.95, 90);
        const stalk = (x, w, C, k, lean, leaf) => {
          const X = (y) => x + lean * (100 - y) + max(0, (100 - y) / 100) ** 1.6 * 7 * sin(t * 0.95 + k);
          const seg = 15 + 5 * rnd(k, 3);
          const y0 = 104 + 9 * rnd(k, 4);
          for (let y = y0; y > -8; y -= seg) {
            const a = y - seg;
            const f = g.lin(X(y) - w, 0, X(y) + w, 0, [C[2], C[0], mix(C[0], '#ffffff', 0.38), C[1], C[2]]);
            g.shape([[X(y) - w, y], [X(y) - w * 0.9, y - seg * 0.5], [X(a) - w, a + 0.7], [X(a) + w, a + 0.7], [X(y) + w * 0.9, y - seg * 0.5], [X(y) + w, y]], f);
            g.shape(`M${X(y) - w * 1.12} ${y}Q${X(y)} ${y + w * 0.4} ${X(y) + w * 1.12} ${y}`, null, C[2], max(0.4, w * 0.26));
            g.shape(`M${X(y) - w} ${y - 0.7}Q${X(y)} ${y - 0.5 + w * 0.36} ${X(y) + w} ${y - 0.7}`, null, 'rgba(255,255,230,.6)', max(0.25, w * 0.13));
          }
          if (!leaf) return;
          for (let i = 0; i < 6; i++) {
            const y = 8 + i * 13 + 7 * rnd(i, k);
            const s = i % 2 ? 1 : -1;
            const bx = X(y);
            const q = 0.2 * sin(t * 1.7 + i + k);
            g.at(bx, y, q, 1, () => {
              g.seg(0, 0, s * 8, -4, C[1], 0.5);
              for (let j = 0; j < 4; j++) g.at(s * (3 + j * 2.2), -1.5 - j * 0.9, s * (0.5 + j * 0.38) + 0.18 * sin(t * 2.4 + j + i), 1, () => g.shape(`M0 0Q${s * 5} -2.4 ${s * 12} 1.4Q${s * 5} 1.8 0 0Z`, j % 2 ? leaf[0] : leaf[1]));
            });
          }
        };
        g.soft('b', 3, () => {
          for (let i = 0; i < W / 11; i++) stalk(i * 11 + 6 * rnd(i, 2), 1.4, ['#a9d683', '#8fc472', '#7cb566'], i + 40, 0.03 * (rnd(i, 5) - 0.5), null);
        });
        g.rays(W * 0.55, -20, 160, 10, '#ffffe0', 0.42, 0.07 * sin(t * 0.4), 0.5);
        for (let i = 0; i < W / 23; i++) stalk(i * 23 + 11 * rnd(i, 12), 2, ['#6fb358', '#4f9648', '#357a3c'], i + 20, 0.05 * (rnd(i, 15) - 0.5), ['#5aa850', '#7cc460']);
        for (const [u, w, k] of [[0.05, 4.2, 1], [0.17, 3.4, 3], [0.86, 3.6, 5], [0.96, 4.4, 2]]) stalk(u * W, w, ['#5da046', '#3c7f38', '#1f5a2e'], k, 0.05 * (rnd(k, 5) - 0.5), ['#2f7c3c', '#4a9c48']);
        g.flow(16, 5, { speed: 13, wob: 9, wind: 7, grid: true }, (i, x, y, d) => g.at(x, y, i + t * (0.9 + d) + sin(t + i), 0.7 + 0.5 * d, () => g.shape('M-5 0Q0 -2.4 6 0Q0 1.7 -5 0Z', i % 2 ? '#8fd068' : '#c8e87a'), (0.7 + 0.5 * d) * (0.3 + 0.7 * abs(sin(t * 1.6 + i)))));
      },
    },
    {
      id: 182, name: 'אנפות באגם', css: css('180deg', '#f6c7b4', '#e6a7b8 45%', '#7a7fb0'), light: false,
      draw(g) {
        const { W, t, c } = g;
        const Y = 58;
        g.rect(g.v(0, Y, ['#8f8fc8', '#d9a4c0', '#fbc7ae', '#ffeac4']), 0, Y);
        const sx = W * 0.5;
        g.glow(sx, 40, 86, '#fff4cc', 0.95);
        g.dot(sx, 40, 9, '#fffbe6');
        g.clouds('a', 21, 4, 38, { top: '#ffe4d2', low: '#cf94b4', off: t * 5, cover: -0.06, a: 0.8, squash: 3.2 });
        g.peaks('p', 6, Y - 4, 17, { top: '#b08fb8', low: '#d9adb8', off: t * 0.6 });
        g.hills('h', 9, Y - 1, 4, { top: '#8f7aa4', low: '#a98fb0', off: t * 1.2, trees: { gap: 4, h: 5, color: '#8a769f' }, deep: 4 });
        g.water(Y, '#f6cdbc', '#646ea6', { glint: '#fff2dc', ga: 0.34, sun: sx, sc: '#fff6da', sw: 12, sa: 0.8 });
        g.birds(5, mod(t * 8, W + 70) - 20, 20 + 3 * sin(t * 0.5), 2, '#6d5a86', 0.7);
        const heron = (x, y, s, dir, k, C) => {
          const bob = sin(t * 0.8 + k);
          // now and then it dips its head to the water
          const d = smooth(0.62, 0.74, mod(t / 7 + k * 0.31, 1)) * (1 - smooth(0.86, 0.97, mod(t / 7 + k * 0.31, 1)));
          const hx = lerp(6.4 + 0.8 * bob, 14, d);
          const hy = lerp(-41 + 0.8 * bob, -7, d);
          const body = () => {
            g.shape('M-1.4 -14L-2 0M1.8 -14L2.6 -7L1.9 0', null, C[2], 0.62);
            g.shape(`M3.6 -20C${lerp(9, 10, d)} ${lerp(-24, -21, d)} ${lerp(0, 11, d)} ${lerp(-31, -17, d)} ${hx} ${hy}`, null, C[0], 1.9);
            g.shape('M5.6 -20C3 -26 -5 -24 -13 -12C-6 -11.4 3 -12 5.6 -20Z', g.v(-25, -11, [C[0], C[0], C[1]]));
            g.shape(`M2 -21C-3 -21 -9 -17 -15 ${-9.4 + 0.5 * bob}C-8 -11 -1 -13 2 -21Z`, C[1]);
            g.at(hx, hy, lerp(0.05, 1.05, d), 1, () => {
              g.oval(0.4, 0, 2.1, 1.35, C[0]);
              g.shape('M1.8 -.7L10.4 .5L1.8 .8Z', '#f0a24a');
              g.shape(`M-1 -.8Q-5 ${-1.4 + 0.5 * bob} -7.4 .7Q-4 .4 -1 .3Z`, C[2]);
              g.dot(0.9, -0.3, 0.32, '#2a1c30');
            });
          };
          g.a(0.26, () => g.at(x + 0.5 * sin(t * 2.2), y, 0, s * dir, body, -s)); // its reflection first
          g.at(x, y, 0, s * dir, body, s);
          for (let i = 0; i < 3; i++) {
            const p = mod(t * 0.42 + i / 3 + k, 1);
            g.ring(x, y, 4 + 20 * p * s, rgba('#ffffff', 0.65 * (1 - p)), 0.4, 1 + 4.6 * p * s);
          }
        };
        heron(W * 0.17, 82, 1.32, 1, 0, ['#ffffff', '#dcd6ea', '#4a4266']);
        heron(W * 0.86, 78, 1.08, -1, 2, ['#ffffff', '#d8d2e8', '#4a4266']);
        heron(W * 0.3, 70, 0.62, -1, 4, ['#f8eef4', '#d2c6de', '#5e5680']);
        const reeds = (u, n, h) => {
          for (let i = 0; i < n; i++) {
            const x = u * W + (i - n / 2) * 2.6;
            const q = h * (0.6 + 0.55 * rnd(i, n));
            const b = 4 * sin(t * 1.3 + i * 0.4 + u * 6);
            g.shape(`M${x} 104Q${x} ${104 - q * 0.6} ${x + b} ${104 - q}`, null, '#4a4a78', 0.75);
            if (i % 3 === 0) g.at(x + b, 104 - q, b * 0.05, 1, () => g.shape('M-1.1 0a1.1 1.1 0 0 1 2.2 0v7a1.1 1.1 0 0 1 -2.2 0z', '#6a4460'));
          }
        };
        reeds(0.03, 12, 44);
        reeds(0.97, 13, 48);
      },
    },
    {
      id: 183, name: 'שונית אלמוגים', css: css('180deg', '#2fc4d8', '#1583b4 50%', '#123f7a'),
      draw(g) {
        const { W, t, c } = g;
        g.sky('#5fe0e4', '#25aecb', '#1577ae', '#123c78');
        g.glow(W * 0.62, -8, 120, '#ecffff', 0.7, 50);
        shafts(g, '#e4ffff', 0.4);
        g.a(0.5, () => g.hills('back', 5, 82, 14, { top: '#1f78a8', low: '#164f88', per: 5, oct: 3 }));
        for (let i = 0; i < 16; i++) {
          const q = t * 0.36 + i * 0.06;
          g.a(0.75, () => fish(g, W * (0.5 - 0.34 * sin(q)) + (rnd(i, 3) - 0.5) * 50, 26 + 9 * sin(q * 2) + (rnd(i, 4) - 0.5) * 22, 0.24, cos(q) > 0 ? -1 : 1, ['#ffe58a', '#f7b733', '#e89a1e'], i));
        }
        g.hills('sand', 11, 95, 4, { top: '#f0dcae', low: '#c49a6e' });
        const branch = (x, y, h, m, d, C, k) => {
          const a = m + 0.055 * d * sin(t * 1.4 + k + d);
          const x1 = x + sin(a) * h;
          const y1 = y - cos(a) * h;
          c.strokeStyle = d > 2 ? C[0] : mix(C[0], C[1], d / 4);
          c.lineWidth = 0.9 + (5 - d) * 0.72;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x1, y1);
          c.stroke();
          if (d < 4) {
            branch(x1, y1, h * 0.78, a - 0.46 - 0.12 * rnd(k, d), d + 1, C, k + 1);
            branch(x1, y1, h * 0.74, a + 0.5 + 0.12 * rnd(k, d + 3), d + 1, C, k + 2);
          } else g.dot(x1, y1, 1, C[2]);
        };
        const fan = (x, y, r, C, k) => {
          for (let i = -7; i <= 7; i++) {
            const m = i * 0.13 + 0.09 * sin(t * 1.5 + k + i * 0.18);
            g.shape(`M${x} ${y}Q${x + sin(m * 0.6) * r * 0.55} ${y - cos(m) * r * 0.6} ${x + sin(m) * r} ${y - cos(m) * r * (1 - 0.012 * i * i)}`, null, C[0], 0.8);
          }
          for (let q = 0.25; q < 1; q += 0.13) {
            const p = [];
            for (let i = -7; i <= 7; i += 0.5) {
              const m = i * 0.13 + 0.09 * sin(t * 1.5 + k + i * 0.18);
              p.push([x + sin(m) * r * q, y - cos(m) * r * q]);
            }
            c.strokeStyle = C[1];
            c.lineWidth = 0.45;
            c.beginPath();
            p.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)));
            c.stroke();
          }
        };
        const tubes = (x, y, n, h, C, k) => {
          for (let i = 0; i < n; i++) {
            const bx = x + (i - (n - 1) / 2) * 5.4;
            const q = h * (0.55 + 0.5 * rnd(i, k));
            const tx = bx + 1.6 * sin(t * 1.2 + i + k) + (i - (n - 1) / 2) * 1.4;
            g.shape(`M${bx - 2} ${y}Q${bx - 2} ${y - q * 0.5} ${tx - 2.7} ${y - q}H${tx + 2.7}Q${bx + 2.4} ${y - q * 0.5} ${bx + 2} ${y}Z`, g.lin(bx - 3, 0, bx + 3, 0, [C[1], C[0], C[1]]));
            g.oval(tx, y - q, 2.7, 1.1, C[2]);
          }
        };
        const anem = (x, y, r, C, k) => {
          for (let i = 0; i < 19; i++) {
            const m = -1.35 + (i / 18) * 2.7;
            const b = 0.3 * sin(t * 1.9 + i * 0.5 + k);
            const ex = x + sin(m + b) * r;
            const ey = y - cos(m + b * 0.5) * r;
            g.shape(`M${x + sin(m) * r * 0.35} ${y}Q${x + sin(m) * r * 0.75} ${y - cos(m) * r * 0.5} ${ex} ${ey}`, null, C[0], 1.5);
            g.dot(ex, ey, 1.05, C[1]);
          }
          g.shape(`M${x - r * 0.5} ${y + 5}Q${x - r * 0.52} ${y - 2} ${x} ${y - 2}Q${x + r * 0.52} ${y - 2} ${x + r * 0.5} ${y + 5}Z`, C[2]);
        };
        fan(W * 0.23, 97, 27, ['#c77dff', '#a45be8'], 1);
        fan(W * 0.79, 98, 24, ['#ffb04a', '#f08a2e'], 4);
        branch(W * 0.09, 100, 13, 0.05, 0, ['#ff6f8f', '#c93a6a', '#ffd6de'], 3);
        branch(W * 0.93, 100, 14, -0.05, 0, ['#ff8a5c', '#d04f3a', '#ffe2c8'], 9);
        tubes(W * 0.155, 100, 4, 21, ['#ffd45c', '#d99a2a', '#7a4c14'], 5);
        tubes(W * 0.86, 100, 4, 19, ['#7fe0d0', '#35a89c', '#0f5a5e'], 8);
        anem(W * 0.3, 96, 11, ['#ff9ad0', '#fff0fa', '#b84a94'], 2);
        anem(W * 0.7, 97, 10, ['#9af0c0', '#f4fff0', '#2f9a78'], 6);
        for (let i = 0; i < 5; i++) {
          const L = W + 50;
          const dir = i % 2 ? -1 : 1;
          const p = mod(rnd(i, 7) * L + t * (11 + 9 * rnd(i, 8)), L) - 25;
          const C = [['#ff8a3c', '#f2602a', '#e04a1c', '#ffffff'], ['#5b7cff', '#3b4fd8', '#2b38b0', '#ffe25c'], ['#ffe04a', '#f2b01e', '#e09a14', null]][i % 3];
          fish(g, dir > 0 ? p : W - p, 30 + 34 * mod(i * 0.618, 1) + 4 * sin(t + i * 2), 0.8 + 0.3 * rnd(i, 9), dir, C, i, { bands: C[3] });
        }
        g.flow(14, 4, { speed: 15, up: true, wob: 3 }, (i, x, y, d) => g.ring(x, y, 0.6 + 1.4 * d, 'rgba(235,255,255,.75)', 0.3));
      },
    },
    {
      id: 184, name: 'טרסות ירוקות', css: css('180deg', '#bfe6ea', '#8fd07a 50%', '#3f8f4a'), light: false,
      draw(g) {
        const { W, t } = g;
        g.rect(g.v(0, 46, ['#7cc4e4', '#bfe6ee', '#fdf6d6']), 0, 50);
        const sx = W * 0.3;
        g.glow(sx, 20, 74, '#fffbdc', 0.95);
        g.dot(sx, 20, 6.5, '#fffdf0');
        g.clouds('a', 29, 0, 38, { top: '#ffffff', low: '#bcdce6', off: t * 6, cover: -0.05, squash: 2.8 });
        g.peaks('p', 13, 42, 17, { top: '#8fbcb0', low: '#c0dcc8', off: 0 });
        g.clouds('m', 17, 24, 24, { top: '#ffffff', low: '#dcece4', off: t * 9, cover: 0.02, a: 0.8, squash: 3.6 });
        const n = 9;
        for (let i = 0; i < n; i++) {
          const d = i / (n - 1);
          const y0 = 34 + 62 * d ** 1.12;
          const f = (x) => y0 + (8.5 - 2 * d) * sin(x * 0.0165 + i * 0.42 + 1) + 3.4 * sin(x * 0.041 + i * 0.75) - 3;
          const dep = 7.4 + 5 * d;
          // the edge of the step, the water that mirrors the sky, the young rice
          g.under(f, g.v(y0 - 9, y0 + 16, [mix('#9ddc6c', '#58ae52', d), mix('#5fae4c', '#2c7c40', d)]), 101, 3);
          const wa = g.lin(0, 0, W, 0, Array.from({ length: 11 }, (_, k) => mix(mix('#cdeef0', '#7cc8d8', d), '#fff8d8', clamp(0.55 * exp(-(((k / 10) * W - sx - 34 * sin(t * 0.32 + i * 0.4)) ** 2) / 2600) + 0.26 * sin(k * 1.6 - t * 1.5 + i * 1.2)))));
          g.under((x) => f(x) + 1, wa, (x) => f(x) + 1 + dep * 0.56, 3);
          g.line((x) => f(x) + 0.6, mix('#d8f59a', '#9adc6a', d), 0.7 + 0.5 * d);
          g.line((x) => f(x) + 1.2 + dep * 0.56, mix('#c2ec84', '#7cc85c', d), 0.5 + 0.6 * d);
          const step = 3.6 + 2.6 * d;
          const c = g.c;
          c.strokeStyle = mix('#5cb450', '#3f9a48', d);
          c.lineWidth = 0.4 + 0.35 * d;
          c.lineCap = 'round';
          c.beginPath();
          for (let r = 0; r < 2; r++)
            for (let x = (i + r) % 2 ? 0 : step / 2; x < W; x += step) {
              const y = f(x) + 2.2 + dep * (0.1 + 0.24 * r);
              const h = 1.8 + 2.4 * d;
              const b = h * 0.75 * sin(t * 2 - x * 0.05 + i * 0.6);
              for (const q of [-0.5, 0, 0.5]) (c.moveTo(x, y), c.lineTo(x + q * h * 0.6 + b, y - h));
            }
          c.stroke();
        }
        g.birds(4, W - mod(t * 9, W + 60) + 24, 15 + 3 * sin(t * 0.5), 1.7, '#5d8a90');
        // small houses on the ridge
        for (const [u, y, s] of [[0.86, 37, 1], [0.8, 34.5, 0.75]])
          g.at(u * W, y, 0, s, () => {
            g.rect('#fff4dc', -5, 1, -4, 4);
            g.shape('M-6 -4.6Q0 -7 0 -10Q0 -7 6 -4.6Z', '#c4583c');
            g.rect('#8a5a3c', -3, 1, -1, 1);
          });
        g.soft('sm', 3, () => {
          for (let i = 0; i < 9; i++) {
            const p = mod(t * 0.16 + i / 9, 1);
            g.a(0.55 * (1 - p), () => g.dot(W * 0.86 + 3 + 16 * p * p + 2 * sin(t + i), 27 - 24 * p, 1.2 + 4 * p, '#ffffff'));
          }
        });
      },
    },
    {
      id: 185, name: 'שועל בדמדומים', css: css('180deg', '#3a2a5e', '#c0607a 50%', '#f6a86a'), light: false,
      draw(g) {
        const { W, t, c } = g;
        g.sky('#2a2356', '#7a3f7c', '#e06f6c', '#ffc27c');
        g.stars(15, 34, 38, { speed: 1.2 });
        const sx = W * 0.72;
        g.glow(sx, 58, 92, '#ffe29a', 0.95);
        g.dot(sx, 58, 13, '#fff0bc');
        g.clouds('a', 31, 10, 40, { top: '#ffb48c', low: '#8a4a86', off: t * 6, cover: -0.04, a: 0.8, squash: 3.4 });
        g.peaks('p', 5, 68, 22, { top: '#8a4a7c', low: '#b8607c', off: t * 0.7 });
        g.hills('a', 6, 76, 8, { top: '#6a3668', low: '#83456e', off: t * 1.6, trees: { gap: 6, h: 14, color: '#5c2f60' } });
        const f = (x) => 88 - 7 * exp(-(((x - W * 0.22) / 44) ** 2)) + 1.6 * sin(x * 0.03);
        g.under(f, g.v(80, 100, ['#3c2350', '#241538']), 101, 2);
        // the fox sits, its tail sweeps, it blinks and turns an ear
        const fx = W * 0.2;
        const br = sin(t * 1.8);
        const sw = sin(t * 1.35);
        g.at(fx, f(fx) + 1.5, 0, 1.26, () => {
          const O = g.v(-36, 0, ['#ffa24a', '#ee7430', '#b8461f']);
          c.lineCap = 'round';
          g.shape(`M-8 -1C-22 4 -33 ${-4 - 3 * sw} -${29 + 2 * sw} ${-19 - 6 * sw}C-${22 + sw} ${-15 - 3 * sw} -20 -11 -8 -11Z`, O);
          g.shape(`M-${29 + 2 * sw} ${-19 - 6 * sw}C-${32.4 + sw} ${-13 - 5 * sw} -${30.6 + sw} ${-9 - 3.4 * sw} -26.6 ${-8 - 2 * sw}Q-26 ${-14 - 4 * sw} -${29 + 2 * sw} ${-19 - 6 * sw}Z`, '#fff2e2');
          g.shape(`M-10 0C-14 -10 -8 ${-20 - 0.6 * br} 1 -23L8 -19C10 -12 9 -6 9 0Z`, O);
          g.shape('M4.6 -20C1.6 -13 3 -6 5.4 -1L9 -1C10 -8 9.6 -14 8.6 -19Z', '#fff0de');
          g.shape('M4.4 -7L4 0H8.4L8 -9', '#3a1c26');
          g.shape('M-9.6 0C-9.6 -7 -1 -8.4 .8 0Z', '#d85f28');
          g.at(5, -23, 0.05 * sin(t * 0.7) + 0.02 * br, 1, () => {
            const e = 0.16 * max(0, sin(t * 2.3)) ** 8;
            g.at(-3.6, -7, -0.25 - e, 1, () => (g.shape('M-3 1L-1.4 -8.6L3.4 -.4Z', '#e8702e'), g.shape('M-1.5 -.4L-1 -5.6L1.7 -.6Z', '#3a1c26')));
            g.at(4.4, -7, 0.22 + e, 1, () => (g.shape('M3 1L1.8 -8.6L-3.2 -.4Z', '#f58a3c'), g.shape('M1.7 -.4L1.3 -5.6L-1.4 -.6Z', '#3a1c26')));
            g.shape('M-7.4 -4.6C-5 -10 6 -10 8 -4.8C9 -1.4 6 2 1.4 6.4C.4 7 -.4 7 -1 6.4C-5.6 2 -8.6 -1.4 -7.4 -4.6Z', g.v(-9, 6, ['#ffa550', '#f07c34']));
            g.shape('M-7.6 -2.4C-4.6 -2.6 -1.4 0 .3 3.4C2 0 5 -2.6 8.2 -2.4C7.8 .4 5 3 1.4 6.4C.4 7 -.4 7 -1 6.4C-4.4 3 -7.2 .4 -7.6 -2.4Z', '#fff4e6');
            const bl = mod(t, 3.6) < 0.16 ? 0.12 : 1;
            g.oval(-3, -2.4, 0.85, 1.15 * bl, '#23121c');
            g.oval(3.8, -2.4, 0.85, 1.15 * bl, '#23121c');
            g.oval(0.3, 5.6, 1.35, 1, '#23121c');
          });
        });
        g.under((x) => 97 + 2 * sin(x * 0.022 + 2), g.v(94, 101, ['#1f1232', '#150b24']), 101, 3);
        blades(g, Math.round(W / 2.4), 5, 102, 15, '#1c1030', { w: 0.6, bend: 0.36 });
        g.add(() => g.flow(26, 8, { speed: 5, up: true, wob: 9, span: 80, top: 34 }, (i, x, y, d) => {
          const a = 0.35 + 0.65 * max(0, sin(t * 2.4 + i * 2)) ** 2;
          g.glow(x, y, 3.6 + 2 * d, '#ffd866', 0.7 * a);
          g.dot(x, y, 0.55, rgba('#fff8d0', a));
        }));
      },
    },
  ]);
})(typeof window !== 'undefined' ? window : globalThis);
