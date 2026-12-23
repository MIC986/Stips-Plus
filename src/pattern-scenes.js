/*
 * Stips++ — how each live pattern moves (rewards of the flower path: 1,000 and
 * 1,350 flowers). profile-patterns.js keeps the canvas and calls draw() here.
 *
 * Each pattern moves by itself, slowly and without a visible loop: light
 * drifts over its shapes the way it does over water, so neighbours follow one
 * another and nothing blinks. A mouse brings a little more light where it is.
 * Everything is a function of place and time (no stored particles), so the
 * pattern stays in its place on the page while it scrolls, and two boxes with
 * the same pattern move together.
 *
 * draw(g) gets:
 *   g.c        the canvas context, in px of the box (0,0 = the canvas corner)
 *   g.W, g.H   its size;  g.top: how far down the box the canvas starts
 *   g.t        seconds
 *   g.ink, g.hot   the color of the quiet lines, and of the lit ones
 *   g.a, g.p   how strong: quiet, and lit
 *   g.near(x, y)   0–1, the mouse's light there
 *   g.sprite(key, w, h, paint, color)   a small picture, drawn once and kept
 */
(function (root) {
  'use strict';
  if (root.StipsPatternScenes) return;

  const TAU = Math.PI * 2;
  const sin = Math.sin;
  const cos = Math.cos;
  /** The same "random" 0–1 for the same place, always. */
  const hash = (i, j, k) => {
    const v = sin(i * 127.1 + j * 311.7 + (k || 0) * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  /** Slow light: 0–1, smooth over place and time. */
  const drift = (x, y, t) => (2 + sin(x * 0.9 + t * 0.5 + 1.7 * sin(y * 0.7 - t * 0.31)) + sin(y * 1.1 - t * 0.43 + 1.3 * sin(x * 0.6 + t * 0.27))) / 4;
  const ease = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));
  const lift = (v, from) => ease((v - from) / (1 - from));

  /** Calls fn(col, row, x, y) for each cell on the canvas (x, y: its corner, there). */
  function cells(g, w, h, pad, fn) {
    const r0 = Math.floor((g.top - pad) / h);
    const r1 = Math.ceil((g.top + g.H + pad) / h);
    const c1 = Math.ceil((g.W + pad) / w);
    for (let r = r0; r < r1; r++) for (let c = Math.floor(-pad / w); c < c1; c++) fn(c, r, c * w, r * h - g.top);
  }
  const put = (g, img, x, y, w, h, alpha) => {
    if (alpha < 0.004) return;
    g.c.globalAlpha = alpha > 1 ? 1 : alpha;
    g.c.drawImage(img, x, y, w, h);
  };
  function spin(g, img, x, y, w, h, angle, sx, alpha) {
    if (alpha < 0.004) return;
    const c = g.c;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(sx, 1);
    c.globalAlpha = alpha > 1 ? 1 : alpha;
    c.drawImage(img, -w / 2, -h / 2, w, h);
    c.restore();
  }

  // ------------------------------------------------------------- shapes ---

  function star(c, x, y, r) {
    // four soft points
    c.beginPath();
    c.moveTo(x, y - r);
    c.quadraticCurveTo(x + r * 0.14, y - r * 0.14, x + r, y);
    c.quadraticCurveTo(x + r * 0.14, y + r * 0.14, x, y + r);
    c.quadraticCurveTo(x - r * 0.14, y + r * 0.14, x - r, y);
    c.quadraticCurveTo(x - r * 0.14, y - r * 0.14, x, y - r);
    c.fill();
  }
  function poly(c, pts) {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  }
  const hexPts = (x, y, r) => Array.from({ length: 6 }, (_, i) => [x + r * sin((i * TAU) / 6), y - r * cos((i * TAU) / 6)]);
  /** A round, soft light. */
  const glowSprite = (g, r, color) =>
    g.sprite('glow' + r, r * 2, r * 2, (c, ink) => {
      const q = c.createRadialGradient(r, r, 0, r, r, r);
      for (const [at, v] of [[0, 0.6], [0.25, 0.34], [0.5, 0.14], [0.75, 0.04], [1, 0]]) q.addColorStop(at, rgba(ink, v));
      c.fillStyle = q;
      c.fillRect(0, 0, r * 2, r * 2);
    }, color);

  /** Stroke with light in one place along x: from nothing, to the color, to nothing. */
  function lightAlong(g, x, half, alpha, color) {
    const q = g.c.createLinearGradient(x - half, 0, x + half, 0);
    q.addColorStop(0, rgba(color, 0));
    q.addColorStop(0.5, rgba(color, alpha));
    q.addColorStop(1, rgba(color, 0));
    return q;
  }
  const rgbOf = new Map();
  function rgba(color, a) {
    let v = rgbOf.get(color);
    if (!v) {
      const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
      v = m ? [1, 2, 3].map((i) => parseInt(m[i], 16)).join(',') : '128,128,128';
      rgbOf.set(color, v);
    }
    return 'rgba(' + v + ',' + Math.round(a * 1000) / 1000 + ')';
  }

  // ------------------------------------------------------------- scenes ---

  const S = {};

  // twinkling stars: each brightens and grows on its own time
  S[101] = {
    draw(g) {
      const paint = (c, ink) => {
        c.fillStyle = ink;
        star(c, 10, 10, 9.5);
      };
      const quiet = g.sprite('star', 20, 20, paint, g.ink);
      const lit = g.sprite('star', 20, 20, paint, g.hot);
      cells(g, 36, 34, 20, (c, r, x, y) => {
        const cx = x + 18 + (r & 1 ? 18 : 0) + (hash(c, r, 1) - 0.5) * 14;
        const cy = y + 17 + (hash(c, r, 2) - 0.5) * 12;
        const big = 0.45 + hash(c, r, 3) * 0.75;
        const beat = 0.5 + 0.5 * sin(g.t * (0.55 + hash(c, r, 4) * 0.6) + hash(c, r, 5) * TAU);
        const on = Math.min(1, beat * beat * beat + g.near(cx, cy) * 0.7);
        const s = 11 * big * (0.75 + 0.5 * on);
        put(g, quiet, cx - s / 2, cy - s / 2, s, s, (g.a + 0.03) * 1.4 * (1 - on));
        put(g, lit, cx - s / 2, cy - s / 2, s, s, g.p * 1.15 * on);
      });
    },
  };

  // a fine net, with light running along its lines
  S[102] = {
    draw(g) {
      const c = g.c;
      const N = 30;
      c.globalAlpha = 1;
      c.strokeStyle = rgba(g.ink, g.a * 0.85);
      c.lineWidth = 1;
      c.beginPath();
      const off = g.top % N;
      for (let x = 0.5 + N / 2; x < g.W; x += N) {
        c.moveTo(x, 0);
        c.lineTo(x, g.H);
      }
      for (let y = N / 2 - off + 0.5; y < g.H; y += N) {
        c.moveTo(0, y);
        c.lineTo(g.W, y);
      }
      c.stroke();
      const LEN = 110;
      const tail = (w, h, along) => (k, ink) => {
        const q = along ? k.createLinearGradient(0, 0, w, 0) : k.createLinearGradient(0, 0, 0, h);
        q.addColorStop(0, rgba(ink, 0));
        q.addColorStop(0.88, rgba(ink, 0.9));
        q.addColorStop(1, rgba(ink, 0));
        k.fillStyle = q;
        k.fillRect(0, 0, w, h);
      };
      const hx = g.sprite('net-h', LEN, 2, tail(LEN, 2, true), g.hot);
      const vx = g.sprite('net-v', 2, LEN, tail(2, LEN, false), g.hot);
      const dot = glowSprite(g, 9, g.hot);
      // down the lines: every 560px of the box one light, each line at its own pace
      const P = 560;
      const cols = Math.ceil(g.W / N);
      for (let i = 0; i < cols; i++) {
        if (hash(i, 3) < 0.35) continue;
        const x = N / 2 + i * N + 0.5;
        const v = 26 + hash(i, 1) * 26;
        const at = (g.t * v + hash(i, 2) * P) % P;
        for (let y = Math.floor(g.top / P) * P + at - P; y < g.top + g.H + LEN; y += P) {
          const s = y - g.top;
          put(g, vx, x - 1, s - LEN, 2, LEN, g.p * 1.25);
          put(g, dot, x - 9, s - 9 - 8, 18, 18, g.p * 1.4);
        }
      }
      const r0 = Math.floor(g.top / N);
      const r1 = Math.ceil((g.top + g.H) / N);
      const Q = Math.max(420, g.W + LEN);
      for (let r = r0; r < r1; r++) {
        if (hash(r, 9) < 0.45) continue;
        const y = r * N + N / 2 - g.top + 0.5;
        const v = 24 + hash(r, 7) * 24;
        const x = ((g.t * v + hash(r, 8) * Q) % Q);
        put(g, hx, x - LEN, y - 1, LEN, 2, g.p * 1.25);
        put(g, dot, x - 9 - 8, y - 9, 18, 18, g.p * 1.4);
      }
    },
  };

  // scales, with a shine that rolls over them
  S[103] = {
    draw(g) {
      const w = 32;
      const h = 14;
      const line = g.sprite('scale-l', 36, 20, (c, ink) => {
        c.strokeStyle = ink;
        c.lineWidth = 1.1;
        c.beginPath();
        c.arc(18, 1, 16, 0.02, Math.PI - 0.02);
        c.stroke();
      }, g.ink);
      const full = g.sprite('scale-f', 36, 20, (c, ink) => {
        const q = c.createLinearGradient(0, 0, 0, 18);
        q.addColorStop(0, rgba(ink, 0));
        q.addColorStop(1, rgba(ink, 0.95));
        c.fillStyle = q;
        c.beginPath();
        c.arc(18, 1, 15, 0, Math.PI);
        c.fill();
      }, g.hot);
      cells(g, w, h, 34, (c, r, x0, y) => {
        const x = x0 + (r & 1 ? w / 2 : 0);
        const by = r * h;
        const n = 0.5 + 0.5 * sin((x + by * 1.5) * 0.011 - g.t * 0.62 + 1.6 * sin(by * 0.006 + x * 0.004 + g.t * 0.17));
        const on = Math.min(1, n * n * n * n + g.near(x + 16, y + 8) * 0.6);
        put(g, line, x - 2, y - 1, 36, 20, g.a * 1.15);
        put(g, full, x - 2, y - 1, 36, 20, g.p * 0.85 * on);
      });
    },
  };

  // honeycomb: cells fill with light and let it go
  S[104] = {
    draw(g) {
      const R = 16;
      const w = R * Math.sqrt(3);
      const h = R * 1.5;
      const box = R * 2 + 2;
      const line = g.sprite('hex-l', box, box, (c, ink) => {
        c.strokeStyle = ink;
        c.lineWidth = 1.1;
        c.lineJoin = 'round';
        poly(c, hexPts(box / 2, box / 2, R - 1.6));
        c.stroke();
      }, g.ink);
      const full = g.sprite('hex-f', box, box, (c, ink) => {
        c.fillStyle = ink;
        c.strokeStyle = ink;
        c.lineWidth = 2;
        c.lineJoin = 'round';
        poly(c, hexPts(box / 2, box / 2, R - 3));
        c.fill();
        c.stroke();
      }, g.hot);
      cells(g, w, h, R * 2, (c, r, x0, y) => {
        const x = x0 + (r & 1 ? w / 2 : 0);
        const on = Math.min(1, lift(drift(x * 0.014, r * h * 0.014, g.t * 0.62), 0.5) + g.near(x, y) * 0.6);
        put(g, line, x - box / 2, y - box / 2, box, box, g.a * 1.1);
        const s = box * (0.84 + 0.16 * on);
        put(g, full, x - s / 2, y - s / 2, s, s, g.p * 0.72 * on);
      });
    },
  };

  // waves that flow, with light on their backs
  S[105] = {
    draw(g) {
      const c = g.c;
      const N = 18;
      const step = 10;
      c.lineCap = 'round';
      c.globalAlpha = 1;
      const row = (r) => {
        const by = r * N;
        const amp = 3.6 + 2.2 * sin(r * 0.35 + g.t * 0.21);
        c.beginPath();
        for (let x = -step; x <= g.W + step; x += step) {
          const y = by - g.top + 9 + amp * sin(x * 0.045 + g.t * 0.62 + r * 0.55) + 1.6 * sin(x * 0.017 - g.t * 0.4 + r * 0.3);
          if (x < 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
      };
      const r0 = Math.floor((g.top - 20) / N);
      const r1 = Math.ceil((g.top + g.H + 20) / N);
      for (let r = r0; r < r1; r++) {
        row(r);
        c.strokeStyle = rgba(g.ink, g.a * 1.05);
        c.lineWidth = 1.3;
        c.stroke();
        const x = g.W * (0.5 + 0.62 * sin(g.t * 0.16 + r * 0.23 + 0.8 * sin(r * 0.11)));
        c.strokeStyle = lightAlong(g, x, Math.max(90, g.W * 0.3), g.p * 1.1, g.hot);
        c.lineWidth = 1.9;
        c.stroke();
      }
    },
  };

  // cut diamonds: a glint goes over their faces
  S[106] = {
    draw(g) {
      const w = 30;
      const h = 38;
      const line = g.sprite('dia-l', w, h, (c, ink) => {
        c.strokeStyle = ink;
        c.lineWidth = 1.1;
        c.lineJoin = 'round';
        poly(c, [[15, 4], [26, 19], [15, 34], [4, 19]]);
        c.stroke();
      }, g.ink);
      const face = (pts, k) => [k, (c, ink) => {
        c.fillStyle = ink;
        poly(c, pts);
        c.fill();
      }];
      const faces = [
        face([[15, 6.5], [24, 18.6], [15, 18.6]], 'a'),
        face([[15, 6.5], [15, 18.6], [6, 18.6]], 'b'),
        face([[6, 19.4], [15, 19.4], [15, 31.5]], 'c'),
        face([[15, 19.4], [24, 19.4], [15, 31.5]], 'd'),
      ].map(([k, p]) => g.sprite('dia-' + k, w, h, p, g.hot));
      cells(g, w, h / 2, 40, (c, r, x0, y) => {
        const x = x0 + (r & 1 ? w / 2 : 0);
        const by = (r * h) / 2;
        const m = g.near(x + 15, y + 19) * 0.55;
        const ph = (x + by * 0.8) * 0.009 - g.t * 0.55 + 1.2 * sin(by * 0.007 - x * 0.003);
        put(g, line, x, y, w, h, g.a * 1.05);
        for (let k = 0; k < 4; k++) {
          const v = 0.5 + 0.5 * sin(ph - k * 0.5);
          put(g, faces[k], x, y, w, h, g.p * 0.8 * Math.min(1, v * v * v * v + m));
        }
      });
    },
  };

  // blossom: flowers that open and close, never together
  S[107] = {
    draw(g) {
      const petals = (n, r0, r1) => (c, ink) => {
        c.fillStyle = ink;
        for (let i = 0; i < n; i++) {
          const a = (i * TAU) / n;
          c.save();
          c.translate(16, 16);
          c.rotate(a);
          c.beginPath();
          c.ellipse(0, -r0, r1 * 0.62, r1, 0, 0, TAU);
          c.fill();
          c.restore();
        }
        c.globalCompositeOperation = 'destination-out';
        c.beginPath();
        c.arc(16, 16, 2.5, 0, TAU);
        c.fill();
      };
      const quiet = g.sprite('flower', 32, 32, petals(5, 8, 6.4), g.ink);
      const lit = g.sprite('flower', 32, 32, petals(5, 8, 6.4), g.hot);
      cells(g, 46, 42, 34, (c, r, x, y) => {
        const cx = x + 23 + (r & 1 ? 23 : 0) + (hash(c, r, 1) - 0.5) * 8;
        const cy = y + 21 + (hash(c, r, 2) - 0.5) * 8;
        const open = Math.min(1, ease(0.5 + 0.5 * sin(g.t * 0.42 + hash(c, r, 3) * 1.6 + (cx + r * 42) * 0.012)) + g.near(cx, cy) * 0.5);
        const s = (15 + hash(c, r, 4) * 8) * (0.62 + 0.5 * open);
        const turn = hash(c, r, 5) * TAU + open * 0.7;
        spin(g, quiet, cx, cy, s, s, turn, 1, g.a * 1.2 * (1 - open * 0.8));
        spin(g, lit, cx, cy, s, s, turn, 1, g.p * 0.95 * open);
      });
    },
  };

  // ripples over a field of dots
  S[108] = {
    draw(g) {
      const N = 15;
      const B = 270; // one drop for each block this big
      const quiet = g.sprite('dot', 10, 10, (c, ink) => {
        c.fillStyle = ink;
        c.beginPath();
        c.arc(5, 5, 4.6, 0, TAU);
        c.fill();
      }, g.ink);
      const lit = g.sprite('dot', 10, 10, (c, ink) => {
        c.fillStyle = ink;
        c.beginPath();
        c.arc(5, 5, 4.6, 0, TAU);
        c.fill();
      }, g.hot);
      const drops = [];
      const LIFE = 7.5;
      for (let i = -1; i <= Math.ceil(g.W / B); i++) {
        for (let j = Math.floor(g.top / B) - 1; j <= Math.ceil((g.top + g.H) / B); j++) {
          const age = g.t / LIFE + hash(i, j, 1);
          const turn = Math.floor(age);
          const k = age - turn;
          drops.push({
            x: (i + 0.15 + 0.7 * hash(i, j, turn + 2)) * B,
            y: (j + 0.15 + 0.7 * hash(j, i, turn + 3)) * B - g.top,
            r: 8 + k * 230,
            s: Math.min(1, k * 8) * (1 - k) * (1 - k) * 1.35,
          });
        }
      }
      cells(g, N, N, 0, (c, r, x, y) => {
        const cx = x + N / 2;
        const cy = y + N / 2;
        let v = g.near(cx, cy) * 0.6;
        for (const d of drops) {
          const dx = cx - d.x;
          const dy = cy - d.y;
          if (dx > d.r + 34 || dx < -d.r - 34 || dy > d.r + 34 || dy < -d.r - 34) continue;
          const far = Math.sqrt(dx * dx + dy * dy) - d.r;
          if (far > 34 || far < -34) continue;
          const q = 1 - Math.abs(far) / 34;
          v += d.s * q * q * (3 - 2 * q);
        }
        if (v > 1) v = 1;
        const s = 3 + 4.2 * v;
        put(g, quiet, cx - s / 2, cy - s / 2, s, s, g.a * 1.5 * (1 - v));
        put(g, lit, cx - s / 2, cy - s / 2, s, s, g.p * 1.1 * v);
      });
    },
  };

  // ------------------------------------------------ 1,350 flowers ---

  // fireflies
  S[141] = {
    draw(g) {
      const halo = glowSprite(g, 22, g.hot);
      const dot = g.sprite('fly', 8, 8, (c, ink) => {
        c.fillStyle = ink;
        c.beginPath();
        c.arc(4, 4, 3.4, 0, TAU);
        c.fill();
      }, g.hot);
      cells(g, 74, 68, 50, (c, r, x, y) => {
        const h = (k) => hash(c, r, k);
        const cx = x + 37 + (h(1) - 0.5) * 34 + 20 * sin(g.t * (0.16 + h(2) * 0.16) + h(3) * TAU) + 6 * sin(g.t * 0.6 + h(4) * TAU);
        const cy = y + 34 + (h(5) - 0.5) * 30 + 16 * cos(g.t * (0.14 + h(6) * 0.16) + h(7) * TAU);
        const b = 0.5 + 0.5 * sin(g.t * (0.5 + h(8) * 0.5) + h(9) * TAU);
        const on = Math.min(1, 0.12 + 0.88 * b * b + g.near(cx, cy) * 0.6);
        const s = 34 + 12 * on;
        put(g, halo, cx - s / 2, cy - s / 2, s, s, g.p * 1.35 * on);
        const d = 3.2 + 1.6 * on;
        put(g, dot, cx - d / 2, cy - d / 2, d, d, g.p * 1.7 * (0.25 + 0.75 * on));
      });
    },
  };

  // constellations: slow stars, and the lines between the close ones
  S[142] = {
    draw(g) {
      const c = g.c;
      const N = 64;
      const at = (i, j) => {
        const h = (k) => hash(i, j, k);
        return [
          (i + 0.5 + (h(1) - 0.5) * 0.7) * N + 11 * sin(g.t * (0.13 + h(2) * 0.14) + h(3) * TAU),
          (j + 0.5 + (h(4) - 0.5) * 0.7) * N + 11 * cos(g.t * (0.12 + h(5) * 0.14) + h(6) * TAU) - g.top,
        ];
      };
      const dot = g.sprite('node', 8, 8, (k, ink) => {
        k.fillStyle = ink;
        k.beginPath();
        k.arc(4, 4, 3.4, 0, TAU);
        k.fill();
      }, g.hot);
      const halo = glowSprite(g, 14, g.hot);
      const FAR = 86;
      c.lineWidth = 1;
      cells(g, N, N, N, (i, j) => {
        const p = at(i, j);
        for (const [di, dj] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
          const q = at(i + di, j + dj);
          const dx = p[0] - q[0];
          const dy = p[1] - q[1];
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d > FAR) continue;
          const near = Math.min(1, (1 - d / FAR) * 1.8);
          const mx = (p[0] + q[0]) / 2;
          const my = (p[1] + q[1]) / 2;
          c.globalAlpha = Math.min(1, near * (g.a * 1.3 + g.p * 0.5 * g.near(mx, my)));
          c.strokeStyle = g.ink;
          c.beginPath();
          c.moveTo(p[0], p[1]);
          c.lineTo(q[0], q[1]);
          c.stroke();
        }
        const b = 0.5 + 0.5 * sin(g.t * (0.4 + hash(i, j, 7) * 0.5) + hash(i, j, 8) * TAU);
        const on = Math.min(1, b * b + g.near(p[0], p[1]) * 0.6);
        const s = 3 + 2.4 * hash(i, j, 9);
        put(g, halo, p[0] - 12, p[1] - 12, 24, 24, g.p * 0.9 * on);
        put(g, dot, p[0] - s / 2, p[1] - s / 2, s, s, g.p * (0.55 + 0.8 * on));
      });
    },
  };

  // height lines of a land that slowly changes
  S[143] = {
    fps: 20,
    draw(g) {
      const N = 16;
      const cols = Math.ceil(g.W / N) + 1;
      const r0 = Math.floor(g.top / N);
      const rows = Math.ceil((g.top + g.H) / N) - r0 + 1;
      const v = new Float32Array((cols + 1) * (rows + 1));
      const t = g.t * 0.28;
      for (let j = 0; j <= rows; j++) {
        for (let i = 0; i <= cols; i++) {
          const x = i * N * 0.0125;
          const y = (r0 + j) * N * 0.0125;
          v[j * (cols + 1) + i] = sin(x + 1.5 * sin(y * 0.8 + t * 0.6)) + sin(y * 1.2 - t + 1.1 * sin(x * 0.7 - t * 0.4)) + 0.6 * sin((x + y) * 1.4 + t * 0.7);
        }
      }
      const c = g.c;
      c.globalAlpha = 1;
      c.lineCap = 'round';
      const LEVELS = 9;
      for (let k = 0; k < LEVELS; k++) {
        const z = -2 + (4 * k) / (LEVELS - 1);
        c.beginPath();
        for (let j = 0; j < rows; j++) {
          for (let i = 0; i < cols; i++) {
            const o = j * (cols + 1) + i;
            const A = v[o];
            const B = v[o + 1];
            const D = v[o + cols + 1];
            const E = v[o + cols + 2];
            const kind = (A > z ? 8 : 0) | (B > z ? 4 : 0) | (E > z ? 2 : 0) | (D > z ? 1 : 0);
            if (!kind || kind === 15) continue;
            const x = i * N;
            const y = (r0 + j) * N - g.top;
            const top = [x + (N * (z - A)) / (B - A), y];
            const right = [x + N, y + (N * (z - B)) / (E - B)];
            const bottom = [x + (N * (z - D)) / (E - D), y + N];
            const left = [x, y + (N * (z - A)) / (D - A)];
            const seg = (p, q) => {
              c.moveTo(p[0], p[1]);
              c.lineTo(q[0], q[1]);
            };
            if (kind === 1 || kind === 14) seg(left, bottom);
            else if (kind === 2 || kind === 13) seg(bottom, right);
            else if (kind === 3 || kind === 12) seg(left, right);
            else if (kind === 4 || kind === 11) seg(top, right);
            else if (kind === 6 || kind === 9) seg(top, bottom);
            else if (kind === 7 || kind === 8) seg(left, top);
            else if (kind === 5) {
              seg(left, top);
              seg(bottom, right);
            } else {
              seg(left, bottom);
              seg(top, right);
            }
          }
        }
        // every few seconds the light climbs from one height to the next
        const w = 0.5 + 0.5 * sin(g.t * 0.5 - k * 0.8);
        const on = w * w * w;
        c.lineWidth = 1.1 + 0.5 * on;
        c.strokeStyle = rgba(g.ink, g.a * 1.2 * (1 - on));
        c.stroke();
        c.strokeStyle = rgba(g.hot, g.p * 0.95 * on);
        c.stroke();
      }
    },
  };

  /** Things that rise or fall down columns, the same all along the box. */
  function falling(g, w, about, n, up, fn) {
    const cols = Math.ceil(g.W / w) + 1;
    for (let i = -1; i < cols; i++) {
      const period = Math.round(about * (0.85 + 0.5 * hash(i, 78))); // no two columns repeat together
      for (let k = 0; k < n; k++) {
        const h = (q) => hash(i, k, q);
        const sp = fn.speed(h);
        const at = (((up ? -1 : 1) * g.t * sp + ((k + 0.8 * h(2)) / n + hash(i, 77)) * period) % period + period) % period; // spread out along the column
        for (let y = Math.floor((g.top - 60) / period) * period + at - period; y < g.top + g.H + 60; y += period) {
          if (y < g.top - 60) continue;
          fn(i, k, h, (i + h(3)) * w, y - g.top);
        }
      }
    }
  }

  // bubbles on their way up
  S[144] = {
    draw(g) {
      const ring = g.sprite('bubble', 28, 28, (c, ink) => {
        c.strokeStyle = ink;
        c.fillStyle = ink;
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(14, 14, 12, 0, TAU);
        c.stroke();
        c.globalAlpha = 0.16;
        c.fill();
        c.globalAlpha = 0.95;
        c.lineCap = 'round';
        c.lineWidth = 1.9;
        c.beginPath();
        c.arc(14, 14, 7.6, Math.PI * 1.06, Math.PI * 1.42);
        c.stroke();
      }, g.hot);
      const one = (i, k, h, x, y) => {
        const s = 8 + 18 * h(4) * h(4);
        const cx = x + 7 * sin(g.t * (0.5 + h(5) * 0.5) + h(6) * TAU);
        put(g, ring, cx - s / 2, y - s / 2, s, s, g.p * (0.5 + 0.5 * h(7)) + g.p * 0.6 * g.near(cx, y));
      };
      one.speed = (h) => 9 + 13 * h(8);
      falling(g, 44, 420, 3, true, one);
    },
  };

  // petals in the air
  S[145] = {
    draw(g) {
      const petal = g.sprite('petal', 20, 26, (c, ink) => {
        c.fillStyle = ink;
        c.beginPath();
        c.moveTo(10, 25);
        c.bezierCurveTo(-1, 17, 1, 4, 7.6, 1.5);
        c.quadraticCurveTo(9.4, 3.2, 10, 5);
        c.quadraticCurveTo(10.6, 3.2, 12.4, 1.5);
        c.bezierCurveTo(19, 4, 21, 17, 10, 25);
        c.fill();
      }, g.hot);
      const one = (i, k, h, x, y) => {
        const s = 0.42 + 0.42 * h(4);
        const sway = g.t * (0.42 + h(5) * 0.3) + h(6) * TAU;
        const cx = x + 20 * sin(sway);
        const flip = 0.35 + 0.65 * Math.abs(cos(sway * 0.9 + h(7) * 3));
        spin(g, petal, cx, y, 20 * s, 26 * s, 0.9 * cos(sway) + h(8) * TAU, flip, g.p * (0.55 + 0.45 * h(9)) + g.p * 0.5 * g.near(cx, y));
      };
      one.speed = (h) => 11 + 9 * h(10);
      falling(g, 52, 440, 4, false, one);
    },
  };

  // a light rain
  S[146] = {
    draw(g) {
      const drop = g.sprite('rain', 9, 34, (c, ink) => {
        const q = c.createLinearGradient(0, 0, 0, 34);
        q.addColorStop(0, rgba(ink, 0));
        q.addColorStop(1, rgba(ink, 0.95));
        c.strokeStyle = q;
        c.lineWidth = 1.5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(7.6, 1);
        c.lineTo(1.6, 32.5);
        c.stroke();
      }, g.hot);
      const one = (i, k, h, x, y) => {
        const s = 0.5 + 0.6 * h(4);
        const cx = x - (y + g.top) * 0.19; // slanted, all the way down the box
        const wrapped = (((cx % (g.W + 40)) + g.W + 40) % (g.W + 40)) - 20;
        put(g, drop, wrapped, y - 17 * s, 9 * s, 34 * s, g.p * (0.55 + 0.7 * h(5)));
      };
      one.speed = (h) => 62 + 46 * h(4);
      falling(g, 22, 380, 4, false, one);
    },
  };

  // fans: the light goes out from the middle of each
  S[147] = {
    draw(g) {
      const w = 48;
      const arcs = [6, 11.5, 17, 22.5].map((r, k) => [r, k]);
      const paint = (r) => (c, ink) => {
        c.strokeStyle = ink;
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(25, 25, r, Math.PI, TAU);
        c.stroke();
      };
      const quiet = arcs.map(([r, k]) => g.sprite('fan' + k, 50, 26, paint(r), g.ink));
      const lit = arcs.map(([r, k]) => g.sprite('fan' + k, 50, 26, paint(r), g.hot));
      // rows sit over the ones above: each covers the lower part of the row before it
      cells(g, w, w / 2, 50, (c, r, x0, y) => {
        const x = x0 + (r & 1 ? w / 2 : 0);
        const ph = drift(x * 0.008, r * w * 0.5 * 0.008, g.t * 0.3) * TAU * 1.4;
        const m = g.near(x + 24, y + 14) * 0.5;
        for (let k = 0; k < 4; k++) {
          const v = 0.5 + 0.5 * sin(g.t * 0.8 - k * 0.75 + ph);
          const on = Math.min(1, v * v * v * v + m);
          put(g, quiet[k], x - 1, y - 1, 50, 26, g.a * 1.15 * (1 - on));
          put(g, lit[k], x - 1, y - 1, 50, 26, g.p * on);
        }
      });
    },
  };

  // a mosaic of triangles, each with its own light
  S[148] = {
    draw(g) {
      const w = 34;
      const h = 29.4;
      const up = g.sprite('tri-u', w, h + 1, (c, ink) => {
        c.fillStyle = ink;
        poly(c, [[w / 2, 1.2], [w - 1.2, h - 0.6], [1.2, h - 0.6]]);
        c.fill();
      }, g.hot);
      const down = g.sprite('tri-d', w, h + 1, (c, ink) => {
        c.fillStyle = ink;
        poly(c, [[1.2, 0.6], [w - 1.2, 0.6], [w / 2, h - 1.2]]);
        c.fill();
      }, g.hot);
      cells(g, w / 2, h, w, (c, r, x, y) => {
        const isUp = ((c + r) & 1) === 0;
        const own = hash(c, r, 1);
        const n = drift(x * 0.013 + own * 0.5, r * h * 0.013, g.t * 0.6 + own * 0.8);
        const on = Math.min(1, lift(n, 0.34) * (0.55 + 0.45 * own) + g.near(x + w / 2, y + h / 2) * 0.5);
        put(g, isUp ? up : down, x, y, w, h + 1, g.a * 0.35 + g.p * 0.66 * on);
      });
    },
  };

  // silk: threads that lie along one another
  S[149] = {
    draw(g) {
      const c = g.c;
      const N = 13;
      const step = 14;
      c.lineCap = 'round';
      c.globalAlpha = 1;
      const r0 = Math.floor((g.top - 60) / N);
      const r1 = Math.ceil((g.top + g.H + 60) / N);
      for (let r = r0; r < r1; r++) {
        const by = r * N;
        c.beginPath();
        for (let x = -step; x <= g.W + step; x += step) {
          const y = by - g.top + 22 * sin(x * 0.0085 + g.t * 0.24 + by * 0.0062) + 9 * sin(x * 0.019 - g.t * 0.33 + by * 0.013);
          if (x < 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.strokeStyle = rgba(g.ink, g.a * 0.9);
        c.lineWidth = 1;
        c.stroke();
        const x = g.W * (0.5 + 0.7 * sin(g.t * 0.13 + by * 0.0045));
        const v = 0.5 + 0.5 * sin(by * 0.021 + g.t * 0.2);
        c.strokeStyle = lightAlong(g, x, Math.max(110, g.W * 0.36), g.p * (0.35 + 0.8 * v), g.hot);
        c.lineWidth = 1.5;
        c.stroke();
      }
    },
  };

  // small planets on their paths
  S[150] = {
    draw(g) {
      const c = g.c;
      const N = 78;
      const dot = g.sprite('planet', 10, 10, (k, ink) => {
        k.fillStyle = ink;
        k.beginPath();
        k.arc(5, 5, 4.4, 0, TAU);
        k.fill();
      }, g.hot);
      const halo = glowSprite(g, 14, g.hot);
      cells(g, N, N * 0.87, N, (i, j, x, y) => {
        const h = (k) => hash(i, j, k);
        const cx = x + N / 2 + (j & 1 ? N / 2 : 0);
        const cy = y + N * 0.43;
        const m = g.near(cx, cy) * 0.5;
        const n = 1 + Math.floor(h(1) * 2.99);
        put(g, dot, cx - 1.8, cy - 1.8, 3.6, 3.6, g.p * 0.75);
        for (let k = 0; k < n; k++) {
          const r = 11 + k * 9;
          const way = h(5 + k) < 0.5 ? -1 : 1;
          const a = way * g.t * (0.55 - k * 0.13 + h(2 + k) * 0.18) + h(8 + k) * TAU;
          c.globalAlpha = Math.min(1, g.a * 1.15 + g.p * 0.4 * m);
          c.strokeStyle = g.ink;
          c.lineWidth = 1;
          c.beginPath();
          c.arc(cx, cy, r, 0, TAU);
          c.stroke();
          // the light it leaves behind
          c.strokeStyle = g.hot;
          c.lineWidth = 1.6;
          for (let q = 0; q < 4; q++) {
            c.globalAlpha = Math.min(1, g.p * (0.75 - q * 0.18) * (1 + m));
            c.beginPath();
            const from = a - way * q * 0.26;
            const to = a - way * (q + 1) * 0.26;
            c.arc(cx, cy, r, Math.min(from, to), Math.max(from, to));
            c.stroke();
          }
          const px = cx + r * cos(a);
          const py = cy + r * sin(a);
          put(g, halo, px - 9, py - 9, 18, 18, g.p * 0.9);
          put(g, dot, px - 2.3, py - 2.3, 4.6, 4.6, g.p * 1.8);
        }
      });
    },
  };

  const api = { S, has: (id) => !!S[id], rgba };
  root.StipsPatternScenes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
