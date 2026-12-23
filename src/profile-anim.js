/*
 * Stips++ — the live profile backgrounds (rewards of the flower path): the
 * engine that draws them, and the paint box the scenes share.
 *
 * Each scene (profile-scenes.js) is a small painting that is drawn again
 * many times a second on a canvas: { id, name, css, draw(g) }. `css` is its
 * still color, there before the canvas is and wherever a canvas can't be.
 *
 * A scene is drawn in units: the header is always 100 high and g.W wide
 * (about 230 in a small tile, 270 on a phone, 360 on a computer), so one
 * drawing fits them all. g.t is the time in seconds. Everything is a
 * function of the time alone: nothing piles up, and two copies move alike.
 * What doesn't change is painted once and kept (g.layer, g.strip).
 *
 * Only what is on the screen is drawn. The profile's own header gets every
 * frame; the small tiles of the designer share a few milliseconds of each
 * frame between them, so a page full of them stays light. Whoever asked
 * their system for less motion gets one still picture.
 *
 * Numbers are saved in profiles like the still backgrounds' (which use
 * 1–100 and 201–): 101–110 … 141–150 and 161–185 by collection, and
 * 151–160 and 186–190 gold (rewards-format.js). Never reuse or renumber one.
 */
(function (root) {
  'use strict';
  if (root.StipsProfileAnim) return;

  const TAU = Math.PI * 2;
  const { sin, cos, PI, floor, abs, min, max, round, sqrt } = Math;

  // --------------------------------------------------------------- chance ---

  /** A fixed random number 0..1 for a whole number (and a seed). */
  function rnd(i, s = 0) {
    let h = (Math.imul(i | 0, 374761393) + Math.imul(s | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = Math.imul(h ^ (h >>> 16), 2246822519);
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  }
  const mod = (a, n) => ((a % n) + n) % n;
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  /** Smooth noise along a line, -1..1. `per`: it repeats every `per` whole steps. */
  function n1(x, s = 0, per = 0) {
    const i = floor(x);
    const f = x - i;
    const u = f * f * f * (f * (f * 6 - 15) + 10);
    const a = rnd(per ? mod(i, per) : i, s);
    const b = rnd(per ? mod(i + 1, per) : i + 1, s);
    return (a + (b - a) * u) * 2 - 1;
  }
  function fbm(x, s = 0, oct = 3, per = 0) {
    let v = 0;
    let a = 1;
    let n = 0;
    for (let o = 0; o < oct; o++) {
      v += a * n1(x, s + o * 17, per);
      n += a;
      a *= 0.5;
      x *= 2;
      per *= 2;
    }
    return v / n;
  }
  /** Smooth noise on a plane, -1..1 (`per`: repeats across). */
  function n2(x, y, s = 0, per = 0) {
    const i = floor(x);
    const j = floor(y);
    const fx = x - i;
    const fy = y - j;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const i0 = per ? mod(i, per) : i;
    const i1 = per ? mod(i + 1, per) : i + 1;
    const a = rnd(i0 + j * 971, s);
    const b = rnd(i1 + j * 971, s);
    const c = rnd(i0 + (j + 1) * 971, s);
    const d = rnd(i1 + (j + 1) * 971, s);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  }
  function fbm2(x, y, s = 0, oct = 4, per = 0) {
    let v = 0;
    let a = 1;
    let n = 0;
    for (let o = 0; o < oct; o++) {
      v += a * n2(x, y, s + o * 31, per);
      n += a;
      a *= 0.5;
      x *= 2;
      y *= 2;
      per *= 2;
    }
    return v / n;
  }

  // --------------------------------------------------------------- colors ---

  const HEX = new Map();
  function rgb(h) {
    let c = HEX.get(h);
    if (!c) {
      const x = h.length === 4 ? h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h.slice(1);
      c = [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16)];
      HEX.set(h, c);
    }
    return c;
  }
  const rgba = (h, a = 1) => {
    const c = rgb(h);
    return `rgba(${c[0]},${c[1]},${c[2]},${a < 0.002 ? 0 : round(a * 1000) / 1000})`;
  };
  const mix = (a, b, t) => {
    const A = rgb(a);
    const B = rgb(b);
    return '#' + A.map((v, i) => round(v + (B[i] - v) * clamp(t)).toString(16).padStart(2, '0')).join('');
  };
  /** A color along a list of colors, x 0..1. */
  const along = (list, x) => {
    const p = clamp(x) * (list.length - 1);
    const i = min(list.length - 2, floor(p));
    return mix(list[i], list[i + 1], p - i);
  };
  const css = (dir, ...stops) => (/deg$/.test(dir) ? 'linear' : 'radial') + `-gradient(${dir}, ${stops.join(', ')})`;

  // ------------------------------------------------------------ paint box ---

  function canvas(w, h) {
    const n = document.createElement('canvas');
    n.width = max(1, round(w));
    n.height = max(1, round(h));
    return n;
  }

  // a soft round light, kept once per color
  const GLOW = new Map();
  function glowOf(color) {
    let s = GLOW.get(color);
    if (s) return s;
    s = canvas(96, 96);
    const c = s.getContext('2d');
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    for (let i = 0; i <= 10; i++) {
      const x = i / 10;
      g.addColorStop(x, rgba(color, (Math.exp(-4.2 * x * x) - 0.015) / 0.985));
    }
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
    if (GLOW.size > 160) GLOW.clear();
    GLOW.set(color, s);
    return s;
  }

  function paintBox(h) {
    const g = { c: h.ctx, W: 100, t: 0, k: 1 };
    const kept = () => h.kept;
    const on = (ctx, fn) => {
      const was = g.c;
      g.c = ctx;
      try {
        fn(g);
      } finally {
        g.c = was;
      }
    };

    /** A gradient down the picture: v(y0, y1, [[at, color, alpha], ...]). */
    g.v = (y0, y1, stops) => g.lin(0, y0, 0, y1, stops);
    g.lin = (x0, y0, x1, y1, stops) => {
      const q = g.c.createLinearGradient(x0, y0, x1, y1);
      stops.forEach((s, i) => (typeof s === 'string' ? q.addColorStop(i / (stops.length - 1), s[0] === '#' ? s : s) : q.addColorStop(s[0], s[2] == null ? s[1] : rgba(s[1], s[2]))));
      return q;
    };
    g.rad = (x, y, r, stops, x0 = x, y0 = y) => {
      const q = g.c.createRadialGradient(x0, y0, 0, x, y, r);
      stops.forEach((s, i) => (typeof s === 'string' ? q.addColorStop(i / (stops.length - 1), s) : q.addColorStop(s[0], s[2] == null ? s[1] : rgba(s[1], s[2]))));
      return q;
    };
    g.rect = (fill, y0 = 0, y1 = 100, x0 = 0, x1 = g.W) => {
      g.c.fillStyle = fill;
      g.c.fillRect(x0 - 1, y0, x1 - x0 + 2, y1 - y0 + 0.4);
    };
    /** The sky: colors from the top down. */
    g.sky = (...stops) => g.rect(g.v(0, 100, stops));
    g.a = (a, fn) => {
      const was = g.c.globalAlpha;
      g.c.globalAlpha = was * clamp(a);
      fn();
      g.c.globalAlpha = was;
    };
    /** Paint that adds light. */
    g.add = (fn, mode = 'lighter') => {
      const was = g.c.globalCompositeOperation;
      g.c.globalCompositeOperation = mode;
      fn();
      g.c.globalCompositeOperation = was;
    };
    g.at = (x, y, rot, s, fn, sy = s) => {
      const c = g.c;
      c.save();
      c.translate(x, y);
      if (rot) c.rotate(rot);
      if (s !== 1 || sy !== 1) c.scale(s, sy);
      fn(c);
      c.restore();
    };
    /** A soft light. */
    g.glow = (x, y, r, color, a = 1, ry = r) => {
      if (a <= 0.003 || r <= 0) return;
      const c = g.c;
      const was = c.globalAlpha;
      c.globalAlpha = was * clamp(a);
      c.drawImage(glowOf(color), x - r, y - ry, r * 2, ry * 2);
      c.globalAlpha = was;
    };
    g.dot = (x, y, r, fill) => {
      const c = g.c;
      if (fill) c.fillStyle = fill;
      c.beginPath();
      c.arc(x, y, max(0, r), 0, TAU);
      c.fill();
    };
    g.oval = (x, y, rx, ry, fill, rot = 0) => {
      const c = g.c;
      if (fill) c.fillStyle = fill;
      c.beginPath();
      c.ellipse(x, y, max(0, rx), max(0, ry), rot, 0, TAU);
      c.fill();
    };
    g.ring = (x, y, r, stroke, w = 0.6, ry = r) => {
      const c = g.c;
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.beginPath();
      c.ellipse(x, y, max(0, r), max(0, ry), 0, 0, TAU);
      c.stroke();
    };
    /** A path from points, or from an SVG path string. */
    g.shape = (d, fill, stroke, w = 0.6) => {
      const c = g.c;
      let p = d;
      if (typeof d === 'string') p = PATHS.get(d) || (PATHS.set(d, new Path2D(d)), PATHS.get(d));
      else if (Array.isArray(d)) {
        p = new Path2D();
        d.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
        p.closePath();
      }
      if (fill) {
        c.fillStyle = fill;
        c.fill(p);
      }
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = w;
        c.lineJoin = c.lineCap = 'round';
        c.stroke(p);
      }
    };
    g.seg = (x0, y0, x1, y1, stroke, w = 0.5) => {
      const c = g.c;
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    };
    /** Fill everything under a line y = f(x) (down to `to`, or to another line). */
    g.under = (f, fill, to = 101, step = 3) => {
      const c = g.c;
      c.fillStyle = fill;
      c.beginPath();
      for (let x = -2; x <= g.W + 2 + step; x += step) x === -2 ? c.moveTo(x, f(x)) : c.lineTo(x, f(x));
      if (typeof to === 'function') for (let x = g.W + 2 + step; x >= -2 - step; x -= step) c.lineTo(x, to(x));
      else {
        c.lineTo(g.W + step + 2, to);
        c.lineTo(-2, to);
      }
      c.closePath();
      c.fill();
    };
    g.line = (f, stroke, w = 0.6, x0 = -2, x1 = g.W + 2, step = 3) => {
      const c = g.c;
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.beginPath();
      for (let x = x0; ; x += step) {
        const q = min(x, x1);
        x === x0 ? c.moveTo(q, f(q)) : c.lineTo(q, f(q));
        if (x >= x1) break;
      }
      c.stroke();
    };
    /** A picture that never changes: painted once, then only shown. div > 1 = softer (fewer dots). */
    g.layer = (key, fn, div = 1, dx = 0, dy = 0) => {
      let L = kept().get(key);
      if (!L) {
        L = canvas((g.W * g.k) / div, (100 * g.k) / div);
        const x = L.getContext('2d');
        x.setTransform(L.width / g.W, 0, 0, L.height / 100, 0, 0);
        on(x, fn);
        kept().set(key, L);
      }
      g.c.drawImage(L, dx, dy, g.W, 100);
    };
    /** The same, drawn again each time, with few dots: soft light that moves. */
    g.soft = (key, div, fn) => {
      let L = kept().get(key);
      if (!L) kept().set(key, (L = canvas(max(8, (g.W * g.k) / div), max(6, (100 * g.k) / div))));
      const x = L.getContext('2d');
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, L.width, L.height);
      x.setTransform(L.width / g.W, 0, 0, L.height / 100, 0, 0);
      x.globalAlpha = 1;
      x.globalCompositeOperation = 'source-over';
      on(x, fn);
      g.c.drawImage(L, 0, 0, g.W, 100);
    };
    /** A strip `len` wide that repeats across and slides: strip(key, len, offset, paint(g, len)). */
    g.strip = (key, len, off, fn, y0 = 0, y1 = 100, div = 1) => {
      let L = kept().get(key);
      if (!L) {
        L = canvas((len * g.k) / div, ((y1 - y0) * g.k) / div);
        const x = L.getContext('2d');
        x.setTransform(L.width / len, 0, 0, L.height / (y1 - y0), 0, (-y0 * L.height) / (y1 - y0));
        on(x, () => fn(g, len));
        kept().set(key, L);
      }
      const o = mod(off, len);
      for (let x = o - len; x < g.W; x += len) if (x + len > 0) g.c.drawImage(L, x, y0, len + 0.15, y1 - y0);
    };
    /** In a strip: paint a thing on both sides of the seam. */
    g.both = (x, r, len, fn) => {
      fn(x);
      if (x < r) fn(x + len);
      if (x > len - r) fn(x - len);
    };
    /** A picture made dot by dot: field(key, w, h, f(u, v, out)) with out = [r, g, b, a] 0..255. `live`: again each time. */
    g.field = (key, w, h, f, o = {}) => {
      let L = kept().get(key);
      if (!L || o.live) {
        if (!L) kept().set(key, (L = canvas(w, h)));
        const x = L.getContext('2d');
        const im = L.stxIm || (L.stxIm = x.createImageData(w, h));
        const d = im.data;
        const out = [0, 0, 0, 255];
        for (let j = 0, p = 0; j < h; j++)
          for (let i = 0; i < w; i++, p += 4) {
            out[3] = 255;
            f((i + 0.5) / w, (j + 0.5) / h, out);
            d[p] = out[0];
            d[p + 1] = out[1];
            d[p + 2] = out[2];
            d[p + 3] = out[3];
          }
        x.putImageData(im, 0, 0);
        if (!o.live) L.stxIm = null;
      }
      const c = g.c;
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';
      if (o.len) {
        const q = mod(o.off || 0, o.len);
        let x = q - o.len;
        while (o.from != null && x > o.from) x -= o.len;
        for (; x < g.W; x += o.len) if (x + o.len > (o.from || 0)) c.drawImage(L, 0, 0, w, h, x, o.y || 0, o.len + 0.15, o.h || 100);
      } else c.drawImage(L, o.x || 0, o.y || 0, o.w || g.W, o.h || 100);
    };

    // ------------------------------------------------- things many use ---

    /** Stars: small still ones, and brighter ones that twinkle. The sky turns very slowly. */
    g.stars = (seed, n, y1 = 100, o = {}) => {
      const len = 260;
      const slide = g.t * (o.speed == null ? 0.7 : o.speed);
      g.strip('st' + seed, len, slide, () => {
        for (let i = 0; i < n * 2; i++) {
          const y = rnd(i, seed) * y1;
          g.a((0.25 + 0.6 * rnd(i, seed + 1)) * (1 - 0.5 * (y / y1)), () => g.dot(rnd(i, seed + 2) * len, y, 0.2 + 0.3 * rnd(i, seed + 3) ** 3, o.color || '#dfe8ff'));
        }
      });
      const c = o.color || '#ffffff';
      for (let i = 0; i < n * 0.4; i++) {
        const x = mod(rnd(i, seed + 5) * len + slide, len) * (g.W > len ? g.W / len : 1);
        const y = rnd(i, seed + 6) * y1 * 0.92;
        const s = 0.5 + 0.5 * sin(g.t * (1.4 + 2 * rnd(i, seed + 7)) + i * 2.4);
        g.spark(x, y, 0.9 + 1.5 * rnd(i, seed + 8), c, 0.25 + 0.75 * s);
      }
    };
    /** A point of light with four fine rays. */
    g.spark = (x, y, r, color, a = 1, turn = 0) => {
      if (a <= 0.01) return;
      g.glow(x, y, r * 1.7, color, a * 0.55);
      g.at(x, y, turn, r, () => {
        g.a(a, () => g.shape('M0 -1.5Q.07 -.07 1.5 0Q.07 .07 0 1.5Q-.07 .07 -1.5 0Q-.07 -.07 0 -1.5Z', color));
      });
    };
    /** Soft sunbeams from a point, turning slowly. */
    g.rays = (x, y, len, n, color, a, turn, w = 0.5) =>
      g.soft('ry' + n + color, 7, () => {
        const c = g.c;
        for (let i = 0; i < n; i++) {
          const m = turn + (i * TAU) / n;
          const k = a * (0.55 + 0.45 * sin(g.t * 0.9 + i * 2.1));
          const d = ((PI / n) * w) * (0.8 + 0.6 * rnd(i, n));
          for (const [s, q] of [[1, 0.45], [0.55, 0.55]]) {
            c.fillStyle = g.rad(x, y, len, [[0, color, k * q], [0.4, color, k * q * 0.55], [1, color, 0]]);
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(x + cos(m - d * s) * len, y + sin(m - d * s) * len);
            c.lineTo(x + cos(m + d * s) * len, y + sin(m + d * s) * len);
            c.fill();
          }
        }
      });
    /** Soft cloud banks, real ones: made of noise, lit from above. Slide with `off`. */
    g.clouds = (key, seed, y, h, o) => {
      const per = o.per || 5;
      const len = o.len || 420;
      const C = rgb(o.top);
      const D = rgb(o.low);
      const cover = o.cover == null ? 0 : o.cover;
      g.field('cl' + key, o.dots || 260, 56, (u, v, out) => {
        const s = o.squash || 2.1;
        const env = 1 - (abs(v - 0.55) / 0.5) ** 2.4;
        const d = fbm2(u * per, v * s + 3, seed, 5, per) + cover + env * 0.55 - 0.55;
        const lit = fbm2(u * per + 0.04, v * s + 2.72, seed, 4, per) + cover + env * 0.55 - 0.55;
        const a = smooth(0, o.edge || 0.3, d - 0.5 * (1 - smooth(0, 0.3, v)));
        const l = clamp(0.62 + (d - lit) * 1.5 - v * 0.45 + 0.1);
        out[0] = lerp(D[0], C[0], l);
        out[1] = lerp(D[1], C[1], l);
        out[2] = lerp(D[2], C[2], l);
        out[3] = 255 * a * (o.a == null ? 1 : o.a);
      }, { len, off: o.off || 0, y, h });
    };
    /** Mountains: a sharp skyline, light on one side of each crest, haze at the foot. */
    g.peaks = (key, seed, y, amp, o) => {
      const len = o.len || 300;
      const per = o.per || 6;
      const f = (x) => {
        let v = 0;
        let a = 1;
        let k = per / len;
        let p = per;
        let s = 0;
        for (let i = 0; i < 5; i++) {
          v += a * (1 - abs(n1(x * k, seed + i * 9, p)) * 1.6);
          s += a;
          a *= 0.45;
          k *= 2;
          p *= 2;
        }
        return y - amp * (v / s);
      };
      g.strip('pk' + key, len, o.off || 0, () => {
        const W = g.W;
        g.W = len;
        g.under(f, g.v(y - amp, min(100, y + amp * 0.7), [[0, o.top], [1, o.low]]), 101, 0.8);
        if (o.snow) {
          const c = g.c;
          c.save();
          c.beginPath();
          for (let x = -2; x <= len + 2; x += 0.8) x === -2 ? c.moveTo(x, f(x) - 0.2) : c.lineTo(x, f(x) - 0.2);
          c.lineTo(len + 2, 101);
          c.lineTo(-2, 101);
          c.clip();
          const lim = (x) => max(f(x) - 1, y - amp * 0.62 + 3.4 * n1(x * 0.28, seed + 60, round(len * 0.28)) + 2 * n1(x * 0.9, seed + 61, round(len * 0.9)));
          g.under((x) => f(x) - 1, o.snow, lim, 0.8);
          c.restore();
        }
        if (o.lit) {
          // the side of each slope that faces the light
          const c = g.c;
          c.lineWidth = 0.7;
          c.strokeStyle = o.lit;
          c.beginPath();
          for (let x = 0; x < len; x += 0.8) if (f(x + 0.8) > f(x)) (c.moveTo(x, f(x)), c.lineTo(x + 0.8, f(x + 0.8)));
          c.stroke();
        }
        g.W = W;
      });
      return f;
    };
    /** Rolling hills. */
    g.hills = (key, seed, y, amp, o) => {
      const len = o.len || 340;
      const per = o.per || 3;
      const f = (x) => y - amp * fbm((x / len) * per, seed, o.oct || 2, per);
      g.strip('hl' + key, len, o.off || 0, () => {
        const W = g.W;
        g.W = len;
        g.under(f, g.v(y - amp, min(104, y + (o.deep || 26)), [[0, o.top], [1, o.low]]), 101, 1.5);
        if (o.trees) {
          for (let i = 0, x = 0; x < len; i++) {
            x += o.trees.gap * (0.45 + 1.1 * rnd(i, seed + 3));
            const s = o.trees.h * (0.55 + 0.7 * rnd(i, seed + 4));
            g.both(x, s, len, (q) => g.pine(q, f(q) + s * 0.06, s, o.trees.color || o.top));
          }
        }
        if (o.rim) g.line(f, o.rim, 0.5, -2, len + 2, 1.5);
        if (o.more) o.more(f, len);
        g.W = W;
      });
      return (x) => f(x - (o.off || 0));
    };
    g.pine = (x, y, h, color) => {
      const c = g.c;
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(x, y - h);
      for (let i = 1; i <= 5; i++) {
        const yy = y - h + (h * 0.92 * i) / 5;
        const w = h * 0.075 * i * 0.9;
        c.lineTo(x + w, yy);
        c.lineTo(x + w * 0.55, yy - h * 0.012);
      }
      c.lineTo(x + h * 0.03, y);
      c.lineTo(x - h * 0.03, y);
      for (let i = 5; i >= 1; i--) {
        const yy = y - h + (h * 0.92 * i) / 5;
        const w = h * 0.075 * i * 0.9;
        c.lineTo(x - w * 0.55, yy - h * 0.012);
        c.lineTo(x - w, yy);
      }
      c.closePath();
      c.fill();
    };
    /** Still water from y down: its color, moving glints, and a light's path on it. */
    g.water = (y, top, low, o = {}) => {
      const c = g.c;
      g.rect(g.v(y, 100, [[0, top], [1, low]]), y);
      const n = o.n || 70;
      c.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const d = ((i + 0.5) / n) ** 1.6;
        const yy = y + 0.8 + (99 - y) * d;
        const w = 1.5 + 9 * d + 5 * rnd(i, 4) * (0.3 + d);
        const x = mod(rnd(i, 5) * (g.W + 40) + g.t * (1 + 5 * d) * (o.dir || 1), g.W + 40) - 20;
        const s = 0.5 + 0.5 * sin(g.t * 1.7 + i * 1.9);
        g.seg(x - (w * s) / 2, yy, x + (w * s) / 2, yy, rgba(o.glint || '#ffffff', (o.ga || 0.16) * (0.35 + 0.65 * s)), 0.25 + 0.7 * d);
      }
      if (o.sun != null) {
        for (let i = 0; i < 22; i++) {
          const d = (i + 0.4) / 22;
          const yy = y + 0.7 + (99 - y) * d;
          const w = (o.sw || 7) * (0.7 + d * 1.5) * (0.62 + 0.38 * sin(g.t * 2.3 + i * 1.75));
          const x = o.sun + sin(g.t * 1.4 + i * 1.3) * (0.4 + 2.2 * d);
          g.seg(x - w / 2, yy, x + w / 2, yy, rgba(o.sc || '#fff0c0', (o.sa || 0.75) * (1 - d * 0.62)), 0.5 + 1 * d);
        }
      }
    };
    /** Birds on the wing: a gliding flock. */
    g.birds = (n, x, y, s, color, sp = 1) => {
      for (let i = 0; i < n; i++) {
        const row = (i + 1) >> 1;
        const side = i % 2 ? 1 : -1;
        const f = sin(g.t * 5.2 * sp + i * 0.9);
        const w = s * (1 - 0.06 * row);
        g.at(x - row * s * 2.1 + sin(g.t * 0.8 + i) * 0.5, y + side * row * s * 0.95 + cos(g.t * 0.9 + i * 1.7) * 0.6, 0, w, (c) => {
          c.beginPath();
          c.moveTo(-1.1, -0.42 * f);
          c.quadraticCurveTo(-0.5, -0.5 * f - 0.12, 0, 0.1);
          c.quadraticCurveTo(0.5, -0.5 * f - 0.12, 1.1, -0.42 * f);
          c.quadraticCurveTo(0.5, -0.3 * f + 0.1, 0, 0.3);
          c.quadraticCurveTo(-0.5, -0.3 * f + 0.1, -1.1, -0.42 * f);
          c.fillStyle = color;
          c.fill();
        });
      }
    };
    /** n things that fall, rise or cross on their own: fn(i, x, y, depth 0..1, phase 0..1). */
    g.flow = (n, seed, o, fn) => {
      const W = g.W + 24;
      const m = max(1, round(n * (o.even ? 1 : g.W / 300)));
      for (let i = 0; i < m; i++) {
        const d = rnd(i, seed);
        const sp = (o.speed || 10) * (0.45 + 0.85 * d);
        const span = o.span || 124;
        const p = mod(rnd(i, seed + 1) + (g.t * sp) / span, 1);
        const wob = sin(g.t * (0.7 + rnd(i, seed + 2)) + i) * (o.wob || 0);
        let x = mod((o.grid ? (i * 0.618034) % 1 : rnd(i, seed + 3)) * W + g.t * (o.wind || 0) * (0.4 + 0.9 * d) + wob, W) - 12;
        let y = (o.up ? 1 - p : p) * span - 12 + (o.top || 0);
        if (o.across) {
          x = (o.across > 0 ? p : 1 - p) * W - 12;
          y = (o.y0 || 0) + rnd(floor(rnd(i, seed + 1) + (g.t * sp) / span) + i * 7, seed + 4) * ((o.y1 || 100) - (o.y0 || 0)) + wob;
        }
        fn(i, x, y, d, p);
      }
    };
    g.flower = (x, y, r, petals, color, mid, turn = 0, w = 0.42) =>
      g.at(x, y, turn, r, () => {
        for (let i = 0; i < petals; i++) g.at(0, 0, (i * TAU) / petals, 1, () => g.oval(0, -0.58, w * 0.8, 0.46, color));
        g.dot(0, 0, 0.24, mid);
      });
    return g;
  }
  const PATHS = new Map();

  // --------------------------------------------------------------- scenes ---

  const GROUPS = [
    { id: 'anim1', name: 'אורות' },
    { id: 'anim2', name: 'שמיים' },
    { id: 'anim3', name: 'אנרגיה' },
    { id: 'anim4', name: 'יוקרה' },
    { id: 'anim5', name: 'טבע' },
    { id: 'gold', name: 'זהב' },
  ];
  const SCENES = new Map();
  let all = null;
  /**
   * Is a scene's top light (so buttons over it go dark)? From its own colors:
   * the first two of its background (the top), by how bright they look.
   */
  function topIsLight(text) {
    const hex = String(text || '').match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) || [];
    const lum = hex.slice(0, 2).map((h) => {
      const x = rgb(h);
      return (0.299 * x[0] + 0.587 * x[1] + 0.114 * x[2]) / 255;
    });
    return lum.length ? lum.reduce((a, b) => a + b, 0) / lum.length > 0.62 : false;
  }
  /** A collection of scenes: register(group, [{ id, name, css, draw }]). */
  function register(group, scenes) {
    for (const s of scenes) {
      s.group = group;
      if (typeof s.light !== 'boolean') s.light = topIsLight(s.css);
      SCENES.set(s.id, s);
    }
    all = null;
  }
  const byId = (id) => SCENES.get(Number(id)) || null;
  // the still backgrounds (profile-backgrounds.js) are painted here too, once
  const STILLS = new Map();
  const anyById = (id) => byId(id) || STILLS.get(Number(id)) || null;
  function list() {
    if (all) return all;
    const at = (s) => GROUPS.findIndex((q) => q.id === s.group);
    all = [...SCENES.values()].sort((a, b) => at(a) - at(b) || a.id - b.id);
    return all;
  }

  // --------------------------------------------------------------- moving ---

  const seen = new Set(); // what is on the screen now
  const OF = new WeakMap(); // element -> its handle
  let io = null;
  let ro = null;
  let raf = 0;
  let turn = 0; // whose turn it is among the small ones
  const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SMALL = 66; // px: lower than this is a tile

  function kick() {
    if (!raf && seen.size) raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    raf = 0;
    const still = calm();
    const small = [];
    let live = false;
    for (const h of seen) {
      if (!h.el.isConnected) {
        seen.delete(h);
        continue;
      }
      if (!h.scene.once) live = true;
      if (still || h.scene.once) {
        if (h.dirty) draw(h, h.scene.still || 20);
      } else if (h.H && h.H < SMALL) small.push(h);
      // a slow one gets every second frame, so the page stays quick
      else if (h.dirty || h.cost < 7 || now - h.drawn > 30) draw(h, now / 1000, now);
    }
    if (small.length) {
      const until = performance.now() + 4.5;
      for (let i = 0; i < small.length; i++) {
        const h = small[(turn + i) % small.length];
        if (!h.dirty && now - h.drawn < 38) continue;
        draw(h, now / 1000, now);
        if (performance.now() > until) {
          turn = (turn + i + 1) % small.length;
          break;
        }
      }
    }
    if (!still && live) kick();
  }
  function size(h) {
    const w = h.el.clientWidth;
    const H = h.el.clientHeight;
    if (!w || !H) return false;
    let z = min(H < SMALL ? 1.6 : 2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
    if (w * H * z * z > 900000) z = sqrt(900000 / (w * H));
    const cw = round(w * z);
    const ch = round(H * z);
    if (h.w !== w || h.H !== H || h.cv.width !== cw || h.cv.height !== ch) {
      h.cv.width = cw;
      h.cv.height = ch;
      h.w = w;
      h.H = H;
      h.kept = new Map();
    }
    h.sized = true;
    return true;
  }
  function draw(h, sec, now) {
    const t0 = performance.now();
    if (!h.sized && !size(h)) return;
    h.drawn = now || 0;
    h.dirty = false;
    const g = h.g || (h.g = paintBox(h));
    const c = h.ctx;
    g.c = c;
    g.k = h.cv.height / 100;
    g.W = h.cv.width / g.k;
    g.t = sec;
    g.small = h.H < SMALL;
    c.setTransform(g.k, 0, 0, g.k, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.setLineDash([]);
    try {
      h.scene.draw(g);
    } catch (e) {
      seen.delete(h); // its still color stays
      h.cv.remove();
    }
    h.cost = h.cost * 0.8 + (performance.now() - t0) * 0.2;
  }

  /** The moving picture of a background, as one element to put behind the content (or null). */
  function layersFor(id) {
    const s = id && typeof id === 'object' ? id : anyById(id);
    if (!s || typeof document === 'undefined') return null;
    const el = document.createElement('span');
    el.className = 'stx-anim' + (s.once ? ' stx-anim-once' : '');
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('data-stx-anim', String(s.id));
    const cv = document.createElement('canvas');
    el.appendChild(cv);
    const ctx = cv.getContext && cv.getContext('2d');
    if (!ctx) return el;
    const h = { el, cv, ctx, scene: s, kept: new Map(), w: 0, H: 0, drawn: 0, cost: 2, dirty: true, sized: false };
    OF.set(el, h);
    if (!io) {
      io = new IntersectionObserver(
        (es) => {
          for (const e of es) {
            const q = OF.get(e.target);
            if (!q) continue;
            if (e.isIntersecting) seen.add(q);
            else seen.delete(q);
          }
          kick();
        },
        { rootMargin: '60px' }
      );
      if (typeof ResizeObserver === 'function')
        ro = new ResizeObserver((es) => {
          for (const e of es) {
            const q = OF.get(e.target);
            if (q) q.sized = !(q.dirty = true);
          }
          kick();
        });
    }
    io.observe(el);
    if (ro) ro.observe(el);
    return el;
  }

  const kit = { TAU, rnd, mod, clamp, lerp, smooth, n1, fbm, n2, fbm2, rgb, rgba, mix, along, css };
  const api = {
    GROUPS,
    byId,
    layersFor,
    kit,
    register,
    addStill: (s) => STILLS.set(s.id, s),
    /** One picture of a scene at a given time, on a canvas of yours (tests, pictures). */
    paint(id, cv, sec) {
      const s = anyById(id);
      const h = { el: null, cv, ctx: cv.getContext('2d'), scene: s, kept: cv.stxKept || (cv.stxKept = new Map()), w: cv.width, H: cv.height, cost: 0, sized: true };
      const g = paintBox(h);
      g.k = cv.height / 100;
      g.W = cv.width / g.k;
      g.t = sec;
      h.ctx.setTransform(g.k, 0, 0, g.k, 0, 0);
      s.draw(g);
    },
    get list() {
      return list();
    },
  };
  root.StipsProfileAnim = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
