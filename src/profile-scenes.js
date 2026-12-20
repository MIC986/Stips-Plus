/*
 * Stips++ — the live profile backgrounds: six collections of 15 scenes.
 *
 * Each collection is a function that draws its scenes with the engine's kit
 * (profile-anim.js). The engine calls it only when one of its backgrounds is
 * first needed: a profile shows one, only the designer and the path show all.
 * Every motion is in profile-scenes.css (transform and opacity only).
 *
 * Ids are stored in profiles (profile-format.js) and owned by rewards
 * (rewards-format.js): never reuse or renumber one.
 */
(function (root) {
  'use strict';
  const A = root.StipsProfileAnim;
  if (!A || !A.register) return;
  const ids = (...ranges) => ranges.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));

  // ---- 1.4.1: more motion for scenes that hardly moved: small things added
  // on top (stars that twinkle, birds, glints...) and layers that move more.
  const lively = function (K) {
  const { pic, stretch, rng, grad, radial, one } = K;
  const defs = (s) => `<defs>${s}</defs>`;

  // ---------------------------------------------------------- pictures ---
  const spark = (c) => pic(40, 40, defs(radial('g', [[0, c, .6], [.35, c, .14], [1, c, 0]])) +
    `<circle cx='20' cy='20' r='20' fill='url(#g)'/><path d='M20 5L21.6 18.4L35 20L21.6 21.6L20 35L18.4 21.6L5 20L18.4 18.4Z' fill='${c}'/>`);
  const glow = (c, core = 0) => pic(40, 40, defs(radial('g', [[0, c, .75], [.3, c, .28], [1, c, 0]])) +
    `<circle cx='20' cy='20' r='20' fill='url(#g)'/>` + (core ? `<circle cx='20' cy='20' r='${core}' fill='${c}'/>` : ''));
  const meteor = (c) => pic(320, 30, defs(grad('t', [[0, c, 0], [.7, c, .35], [1, '#ffffff', 1]], 1, 0)) +
    `<path d='M2 2L307 23L2 7Z' fill='url(#t)'/><circle cx='307' cy='23' r='2.6' fill='#ffffff'/>`);
  const bird = (c) => pic(80, 32, `<path d='M2 5C16 3 29 11 40 23C49 10 64 2 78 5C63 10 52 18 43 27L40 31L37 27C27 17 17 10 2 5Z' fill='${c}'/>`);
  const maple = (c, rot) => pic(80, 80, `<g transform='translate(40 44) rotate(${rot})'><path d='M0 24L-3 6L-20 9L-16 -1L-27 -12L-11 -14L-13 -30L-3 -22L4 -41L12 -23L23 -29L22 -13L36 -10L24 0L27 10L9 6L4 24Z' fill='${c}'/><path d='M2 23L5 -29M4 0L-17 -9M5 0L24 -7' stroke='#f5cf8e' stroke-width='1.2' opacity='.45' fill='none'/></g>`);
  const glint = (c) => pic(60, 8, defs(grad('l', [[0, c, 0], [.5, c, 1], [1, c, 0]], 1, 0)) + `<rect x='0' y='3' width='60' height='2' rx='1' fill='url(#l)'/>`);
  const bubble = pic(20, 20, `<circle cx='10' cy='10' r='8' fill='none' stroke='#dff3f0' stroke-width='1.4' opacity='.85'/><circle cx='7' cy='7' r='2' fill='#ffffff' opacity='.75'/>`);
  const gust = (c) => pic(200, 10, defs(grad('w', [[0, c, 0], [.5, c, .8], [1, c, 0]], 1, 0)) + `<path d='M0 6C50 2 120 9 200 4' stroke='url(#w)' stroke-width='2.6' fill='none'/>`);

  // ------------------------------------------------------------ layers ---
  const box = (r, b) => [b[0] + r() * (b[1] - b[0]), b[2] + r() * (b[3] - b[2])];
  /** Stars (or sparkles) that come and go, each at its own pace. */
  function twinkle(seed, n, b, c, size = [4.5, 8]) {
    const r = rng(seed), img = spark(c), items = [];
    for (let i = 0; i < n; i++) {
      const [x, y] = box(r, b);
      items.push(one(x, y, size[0] + r() * (size[1] - size[0]), img, { d2: 1.6 + r() * 2.2, w2: -r() * 4 }));
    }
    return { kind: 'items', move: 'stay', child: 'lv-tw', items };
  }
  /** A shooting star now and then (once per `dur` seconds). */
  const shooting = (x, y, len, c, dur, delay) =>
    ({ kind: 'items', move: 'stay', child: 'lv-shoot', items: [one(x, y, len, meteor(c), { h: .094, d2: dur, w2: delay })] });
  /** A few birds crossing from one side to the other, wings beating. */
  function flock(seed, n, y, size, c, dur, delay) {
    const r = rng(seed), img = bird(c), items = [];
    for (let i = 0; i < n; i++) items.push(one(50, y + (r() - .5) * 8, size * (.8 + r() * .4), img, { h: .4, d: dur, w: delay - i * (1.1 + r()), d2: .45 + r() * .2, w2: -r() }));
    return { kind: 'items', move: 'cross', child: 'lv-flap', items };
  }
  /** Leaves falling and tumbling. */
  function leaves(seed, n, colors, size, dur) {
    const r = rng(seed), items = [];
    for (let i = 0; i < n; i++) {
      const d = dur * (.8 + r() * .45);
      items.push(one(6 + r() * 88, 0, size[0] + r() * (size[1] - size[0]), maple(colors[i % colors.length], r() * 360), { d, w: -r() * d, d2: 2.4 + r() * 1.6, w2: -r() * 3 }));
    }
    return { kind: 'items', move: 'fall', child: 'lv-tumble', items };
  }
  /** Specks of dust or light drifting in place. */
  function motes(seed, n, b, c, size = [2.6, 4.4]) {
    const r = rng(seed), img = glow(c, 3), items = [];
    for (let i = 0; i < n; i++) {
      const [x, y] = box(r, b);
      items.push(one(x, y, size[0] + r() * (size[1] - size[0]), img, { d2: 5 + r() * 4, w2: -r() * 8 }));
    }
    return { kind: 'items', move: 'stay', child: 'lv-dust', items };
  }
  /** Bubbles rising from the bottom. */
  function bubbles(seed, n, xs, size, dur) {
    const r = rng(seed), items = [];
    for (let i = 0; i < n; i++) {
      const d = dur * (.8 + r() * .45);
      items.push(one(xs[0] + r() * (xs[1] - xs[0]), 0, size[0] + r() * (size[1] - size[0]), bubble, { d, w: -r() * d, d2: 1.2 + r() * .8, w2: -r() * 2 }));
    }
    return { kind: 'items', move: 'rise', child: 'lv-bubble', items };
  }
  /** Light catching on water: short lines that flash and fade. */
  function glints(seed, n, b, c, size = [8, 14]) {
    const r = rng(seed), img = glint(c), items = [];
    for (let i = 0; i < n; i++) {
      const [x, y] = box(r, b);
      items.push(one(x, y, size[0] + r() * (size[1] - size[0]), img, { h: .14, d2: 1.4 + r() * 1.6, w2: -r() * 3 }));
    }
    return { kind: 'items', move: 'stay', child: 'lv-glint', items };
  }
  /** Gusts of wind (or blown sand) crossing low. */
  function gusts(seed, n, ys, c, dur) {
    const r = rng(seed), img = gust(c), items = [];
    for (let i = 0; i < n; i++) items.push(one(50, ys[0] + r() * (ys[1] - ys[0]), 55 + r() * 35, img, { h: .06, d: dur * (.8 + r() * .5), w: -r() * dur, d2: 1.6 + r(), w2: -r() * 2 }));
    return { kind: 'items', move: 'cross', child: 'lv-wind', items };
  }
  /** Glows that brighten and dim, at points in a 1040 x 290 (or w x h) picture. */
  function glows(pts, c, size, w = 1040, h = 290, child = 'lv-glow') {
    const r = rng(pts.length * 97 + size), img = glow(c);
    return { kind: 'items', move: 'stay', child, items: pts.map(([x, y]) => one(x / w * 100, y / h * 100, size, img, { d2: 1.8 + r() * 2, w2: -r() * 4 })) };
  }
  /** A band of mist that drifts across (drawn wider than the box). */
  const mist = (y0, y1, c, op = .6, dur = 18) => ({
    kind: 'full', anim: 'lv-mist', dur, op,
    bg: stretch(1040, 290, defs(grad('m', [[0, c, 0], [.5, c, .9], [1, c, 0]])) +
      `<path d='M-140 ${y0}C80 ${y0 - 12} 300 ${y0 + 14} 520 ${y0 - 2}S880 ${y0 + 8} 1180 ${y0 - 6}V${y1}C900 ${y1 + 8} 700 ${y1 - 10} 520 ${y1}S120 ${y1 - 8} -140 ${y1 + 4}Z' fill='url(#m)'/>`),
  });

  const bulbs = [[57, 65], [155, 98], [255, 110], [355, 104], [457, 84], [571, 52], [673, 30], [777, 22], [883, 29], [982, 44]].map(([x, y]) => [x, y + 19]);

  return {
    // ------------------------------------------------ lights (anim1)
    109: { add: [[3, Object.assign(glows(bulbs, '#ffd89a', 14), { anim: 'k1-wire', dur: 17 })]] },
    163: { add: [[3, glows([[18.3, 50], [25.3, 34], [31.7, 56.5]], '#ffc874', 34, 100, 100, 'lv-flick')]] },
    164: { add: [[2, glows([[759, 122]], '#bfe0d6', 120, 1040, 290, 'lv-halo')], [-1, motes(1641, 12, [38, 76, 38, 92], '#efe6c6')]] },
    165: { add: [[4, twinkle(1651, 7, [66, 81, 45, 82], '#e4fff4', [5, 9])], [4, motes(1652, 9, [30, 95, 22, 85], '#a6ded4')]] },
    // ------------------------------------------------ sky (anim2)
    111: { add: [[1, twinkle(1111, 8, [4, 96, 5, 58], '#eaf3ff')], [1, shooting(32, 20, 60, '#bfe3ff', 9, -2)]] },
    112: { add: [[1, twinkle(1121, 10, [4, 96, 5, 62], '#eef6ff')], [1, shooting(72, 14, 70, '#c8e6ff', 11, -6)]] },
    113: { set: { 0: { child: 'lv-sun' }, 1: { anim: 'k2-cloud', dur: 22 } }, add: [[-1, glints(1131, 8, [63, 90, 85, 97], '#fff4e4', [12, 20])], [-1, flock(1132, 3, 30, 9, '#5b3e57', 22, -4)]] },
    115: { set: { 1: { child: 'k2-hover' } }, add: [[1, twinkle(1151, 8, [4, 96, 4, 40], '#f2f7ff')], [1, shooting(62, 14, 55, '#d6ecff', 12, -5)], [3, mist(196, 236, '#c3d5e3', .45, 20)]] },
    116: { set: { 2: { anim: 'lv-glide', dur: 16 }, 3: { anim: 'lv-glide', dur: 21, delay: -7 } } },
    119: { add: [[1, twinkle(1191, 7, [4, 62, 5, 72], '#e6f0ff')], [1, shooting(20, 22, 55, '#cfe6ff', 10, -3)]] },
    120: { add: [[-1, flock(1201, 4, 32, 8.5, '#4a5d63', 22, -6)]] },
    // ------------------------------------------------ nature (anim5)
    142: { add: [[-1, leaves(1421, 7, ['#d79b53', '#ae5a3b', '#c8763f', '#e0b25e'], [10, 16], 10)]] },
    143: { add: [[-1, gusts(1431, 6, [56, 92], '#fff4e2', 6)]] },
    144: { add: [[3, flock(1441, 3, 30, 8, '#3f6a63', 26, -10)]] },
    147: { set: { 4: { anim: 'lv-glide', dur: 12 } }, add: [[-1, flock(1471, 3, 24, 8, '#5c7268', 24, -8)]] },
    149: { add: [[3, glows([[300, 194]], '#f1f8ea', 46, 800, 224, 'lv-halo')], [3, glints(1491, 6, [27, 48, 88, 97], '#f6fcf1')]] },
    150: { set: { 2: { dur: 26 } }, add: [[-1, glints(1501, 6, [45, 67, 80, 97], '#ffffff')]] },
    183: { add: [[-1, bubbles(1831, 8, [18, 86], [3, 5.5], 9)]] },
    184: { add: [[-1, glints(1841, 7, [6, 94, 55, 95], '#f3f6dc')], [-1, flock(1842, 3, 22, 7.5, '#5f7a6c', 28, -12)]] },
    185: { add: [[1, twinkle(1851, 6, [5, 95, 4, 30], '#f6ecff', [3.6, 6])]] },
  };
};
  let X = null;
  const more = (K, scenes) => {
    X = X || lively(K);
    for (const s of scenes) {
      const x = X[s.id];
      if (!x) continue;
      if (x.set) for (const i of Object.keys(x.set)) if (s.layers[i]) Object.assign(s.layers[i], x.set[i]);
      const adds = (x.add || []).map(([at, L], k) => [at < 0 ? s.layers.length : at, k, L]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
      for (const [at, , L] of adds) s.layers.splice(at, 0, L);
    }
    return scenes;
  };

  // ====================================================== anim1: אורות
  A.register(ids([101,110], [162,165]), function (K) {
    return more(K, (function () {
  const { pic, stretch, lin, rad, grad, radial, B, band, one } = K;
  const W = 1040, H = 290;
  const path = (d, fill, extra = '') => `<path d='${d}' fill='${fill}' ${extra}/>`;
  const line = (d, color, width = 1, extra = '') => path(d, 'none', `stroke='${color}' stroke-width='${width}' stroke-linecap='round' stroke-linejoin='round' ${extra}`);
  const circle = (x, y, r, c, extra = '') => `<circle cx='${x}' cy='${y}' r='${r}' fill='${c}' ${extra}/>`;
  const rect = (x, y, w, h, c, extra = '') => `<rect x='${x}' y='${y}' width='${w}' height='${h}' fill='${c}' ${extra}/>`;
  const defs = (s) => `<defs>${s}</defs>`;
  const full = (s, anim = 'none', dur = 30, more = {}) => ({ kind: 'full', bg: stretch(W, H, s), anim, dur, ...more });
  // The site's RTL flow otherwise gives absolutely positioned pictures an
  // implicit right anchor. Our own child classes explicitly set left: 0.
  const items = (list, child, more = {}) => ({ kind: 'items', move: 'stay', child: child || 'k1-anchor', items: list, ...more });
  const dot = (c, core = 1.7) => pic(32, 32, defs(radial('g', [[0, c, .5], [.3, c, .18], [1, c, 0]])) + circle(16, 16, 16, 'url(#g)') + circle(16, 16, core, c));
  const sparseStars = (color = '#c4d8dd') => full([[85, 42, .7], [168, 76, 1], [267, 26, .8], [350, 64, .6], [433, 35, 1], [574, 81, .7], [642, 23, .6], [777, 58, .9], [881, 38, .6], [957, 95, .7], [490, 117, .7]].map(([x,y,r]) => circle(x,y,r,color,"opacity='.65'")).join(''));
  const crescent = (c) => pic(60, 60, path('M35 10A21 21 0 1 0 48 43A18 18 0 0 1 35 10Z', c));
  const pine = (x, y, h, c) => path(`M${x} ${y-h}L${x+h*.1} ${y-h*.72}H${x+h*.045}L${x+h*.17} ${y-h*.4}H${x+h*.09}L${x+h*.25} ${y-h*.06}H${x+h*.035}V${y}H${x-h*.035}V${y-h*.06}H${x-h*.25}L${x-h*.09} ${y-h*.4}H${x-h*.17}L${x-h*.045} ${y-h*.72}H${x-h*.1}Z`, c);
  const reeds = (x, y, h, c, mirror = 1) => `<g transform='translate(${x} ${y}) scale(${mirror} 1)'>` + line(`M0 0Q4 -${h*.5} -8 -${h}M2 0Q17 -${h*.6} 29 -${h*.66}M-2 0Q-14 -${h*.44} -25 -${h*.5}`, c, 2) + path(`M-6 -${h*.7}Q-31 -${h*.91} -25 -${h*.98}Q-5 -${h*.94} -6 -${h*.7}M12 -${h*.35}Q15 -${h*.78} 33 -${h*.8}Q32 -${h*.53} 12 -${h*.35}`,c) + '</g>';
  const seaBand = (color, rim, height, duration, at = 'bottom') => B(band(1040, 80,
    path('M0 30C90 30 120 12 230 22S390 43 520 30 680 12 790 22 950 30 1040 30V80H0Z', color) +
    line('M0 30C90 30 120 12 230 22S390 43 520 30 680 12 790 22 950 30 1040 30', rim, 1, "opacity='.5'")), height, { dir: -1, dur: duration, at });
  const scenes = [];

  // Continuous Bezier curtain. Fine parallel folds belong to one drawn ribbon;
  // their height and luminance vary smoothly instead of using random particles.
  const auroraCurtain = () => {
    const curves = [
      [[-80,126],[35,66],[106,170],[229,125]],
      [[229,125],[352,80],[394,47],[502,77]],
      [[502,77],[610,107],[656,129],[768,88]],
      [[768,88],[880,47],[948,15],[1120,44]]
    ];
    const edge = 'M-80 126'+curves.map(p=>'C'+p.slice(1).map(q=>q.join(' ')).join(' ')).join('');
    let folds='';
    curves.forEach((p,j)=>{
      for(let i=0;i<20;i++) {
        const t=i/20, u=1-t;
        const x=u*u*u*p[0][0]+3*u*u*t*p[1][0]+3*u*t*t*p[2][0]+t*t*t*p[3][0];
        const y=u*u*u*p[0][1]+3*u*u*t*p[1][1]+3*u*t*t*p[2][1]+t*t*t*p[3][1];
        const h=86+19*Math.sin((j+t)*1.6);
        folds+=path(`M${x.toFixed(1)} ${y.toFixed(1)}l-6 -${h.toFixed(1)}h5l5 ${h.toFixed(1)}Z`,'url(#fold)',"opacity='.6'");
      }
    });
    return defs(grad('curtain',[[0,'#477da1',0],[.4,'#56b99e',.05],[.85,'#65e1b0',.25],[1,'#a4f5ca',.55]]) + grad('fold',[[0,'#7b9dc4',0],[.5,'#62d6b1',.04],[.85,'#62d6b1',.22],[1,'#a2f3c8',.6]])) +
      path(edge+'L1120 -100H-80Z','url(#curtain)') + folds +
      line(edge,'#72e9b5',5,"opacity='.1'") + line(edge,'#a3f2cb',1.3,"opacity='.62'");
  };

  // 101. Long silk-like curtains, a glacial ridge, and a quiet fjord.
  scenes.push({ id: 101, name: 'זוהר צפוני', css: lin('180deg', '#061727', '#123346 66%', '#244d58'), layers: [
    sparseStars(),
    full(auroraCurtain(), 'k1-aurora', 19),
    full(path('M0 218L59 204 105 214 174 174 228 193 286 153 359 201 414 193 469 220 550 214 626 199 692 209 761 173 804 183 859 141 932 189 1002 179 1040 195V290H0Z','#254555') +
      path('M131 199L174 174 195 183 176 182 165 192ZM247 181L286 153 324 178 291 168 279 181 270 175ZM809 177L859 141 903 167 862 154 850 172 841 165Z','#79a4aa') +
      path('M0 230L88 212 174 227 256 207 330 234 435 225 506 242 635 225 716 234 795 211 903 233 1040 214V290H0Z','#102a3c'), 'k1-far', 48),
    full(defs(grad('r',[[0,'#72d7bd',.2],[1,'#72d7bd',0]])) + path('M345 244Q491 228 691 242L755 290H252Z','url(#r)') + line('M324 252H406M471 247H590M605 258H704M378 270H478M573 278H681','#6bb5ad',1.1,"opacity='.36'"), 'k1-water', 9),
    full(path('M0 248Q97 231 182 257L272 290H0ZM1040 239Q935 238 861 263L795 290H1040Z','#071c2b') + [[22,270,73],[62,267,48],[99,269,59],[134,277,36],[962,272,50],[1005,267,77]].map(([x,y,h])=>pine(x,y,h,'#071c2b')).join(''))
  ]});

  // 102. Deliberately focused/unfocused optical discs, not a particle field.
  const bokeh = (c) => pic(100,100,defs(radial('b',[[0,c,.13],[.72,c,.18],[.86,c,.24],[.94,c,.13],[1,c,0]])) + circle(50,50,50,'url(#b)'));
  scenes.push({ id:102, name:'בוקה', css: rad('ellipse at 26% 88%','#573b38','transparent 57%') + ', ' + lin('120deg','#111e2a','#29253a 56%','#362432'), layers:[
    items([[9,80,65,'#eeb878'],[34,110,90,'#d4936a'],[83,28,64,'#c78892'],[108,62,85,'#857aa9']].map(([x,y,s,c],i)=>one(x,y,s,bokeh(c),{d2:23+i*3,w2:-i*7})),'k1-optic',{op:.7}),
    items([[16,39,28,'#f1cf9b'],[24,58,42,'#edba80'],[37,30,21,'#b6c4bf'],[57,67,49,'#a384a4'],[69,46,29,'#edb88c'],[76,65,17,'#f3ce92'],[87,77,38,'#d99b81'],[47,84,18,'#eac3aa']].map(([x,y,s,c],i)=>one(x,y,s,bokeh(c),{d2:16+i*1.7,w2:-i*3})),'k1-optic'),
    items([[30,48,9],[41,43,7],[65,24,10],[72,34,6],[83,51,8],[94,41,5]].map(([x,y,s],i)=>one(x,y,s,bokeh('#ffe2b4'),{d2:12+i,w2:-i*2})),'k1-breathe'),
    {kind:'full',bg:lin('180deg','rgba(8,14,25,.22)','transparent 35%','rgba(12,14,23,.14)'),anim:'none'}
  ]});

  // 103. A small stream leads into a clearing, with living points of light.
  scenes.push({ id:103, name:'גחליליות', css: rad('ellipse at 61% 62%','#335854','#173839 52%','#081e27'), layers:[
    full(path('M0 194Q140 131 280 168T547 170 817 153 1040 177V290H0Z','#204545') +
      [[18,234,170],[87,213,158],[160,218,184],[252,216,140],[340,204,150],[707,210,176],[795,208,163],[906,220,193],[1019,220,166]].map(([x,y,h])=>pine(x,y,h,'#173c3e')).join(''), 'k1-far', 45),
    full(path('M0 212Q135 172 309 205T583 205 818 194 1040 206V290H0Z','#103332') + path('M619 197C502 210 709 217 584 230S389 250 470 290H718C528 245 809 229 655 215S642 204 657 197Z','#37706a') + line('M625 203C560 211 719 220 603 232S458 253 515 282','#7eaca0',1,"opacity='.45'")),
    full(path('M0 0H45L57 221 39 290H11L19 112ZM114 0H132L126 290H99L117 109ZM937 0H958L974 290H933L942 108ZM1007 0H1040V290H1010L1021 110Z','#071f25') + line('M38 89L87 36M123 121L174 76M946 91L882 38M1017 119L968 73','#071f25',12) + path('M0 0H1040V15Q957 0 926 25T821 21Q808 2 746 0H320Q298 34 239 25T151 36Q99 16 61 35T0 51Z','#071f25')),
    items([[19,63,7],[26,78,5],[33,60,6],[39,74,4],[57,59,5],[64,71,7],[72,51,5],[78,68,6],[84,85,5],[16,87,5],[88,48,4],[61,88,4]].map(([x,y,s],i)=>one(x,y,s,dot('#eff3a9',2.5),{d2:7+i*.7,w2:-i*1.8})),'k1-firefly'),
    full(path('M0 267Q188 239 367 290H0ZM1040 259Q863 245 755 290H1040Z','#061e22') + [[35,290,47,1],[89,290,30,1],[157,290,40,-1],[937,290,45,-1],[1000,290,63,-1]].map(a=>reeds(...a.slice(0,3),'#0a2b2b',a[3])).join(''))
  ]});

  // 104. An offset striped disc, faceted ranges and an exact-loop grid.
  const sun = pic(120,120,defs(grad('s',[[0,'#ffebb0'],[.42,'#ffb57a'],[1,'#ef668c']])) + `<clipPath id='c'>${circle(60,60,52,'white')}</clipPath><g clip-path='url(#c)' fill='url(#s)'>` + rect(0,0,120,70,'url(#s)') + [74,84,95,108].map((y,i)=>rect(0,y,120,7-i,'url(#s)')).join('') + '</g>');
  scenes.push({id:104,name:'סינתוויב',css:rad('ellipse at 71% 63%','#ac4e83','transparent 51%')+', '+lin('180deg','#16152e','#38224e 61%','#171829 62%','#0e1526'),layers:[
    sparseStars('#a597c2'), items([one(71,40,64,sun)]),
    full(path('M0 166L61 136 130 149 204 108 297 155 369 145 452 181 527 169 595 184 675 176 754 184 838 146 894 161 962 123 1040 148V201H0Z','#392641') +
      path('M0 176L83 153 166 170 218 142 295 179 354 162 457 193 572 184 666 198 784 182 849 162 905 179 976 145 1040 168V203H0Z','#181a30') +
      line('M0 176L83 153 166 170 218 142 295 179 354 162 457 193M784 182L849 162 905 179 976 145 1040 168','#c3639a',1.6) + line('M83 153L101 177M218 142L232 165M976 145L990 175','#6a416e',1)),
    {kind:'tile',bg:K.svgUrl(line('M0 0H24V24','#b66eac',.7),24,24),size:[24,24],anim:'pan',tx:0,ty:24,dur:12,persp:true,op:.85},
    full(defs(grad('h',[[0,'#f6a0ba',0],[.5,'#f6a0ba',.8],[1,'#f6a0ba',0]],1,0)) + rect(0,186,1040,1.2,'url(#h)'))
  ]});

  // 105. Light has a single source above a deep, spacious underwater valley.
  const kelp = pic(80,160,line('M40 165C28 129 50 108 39 81S24 40 40 4','#0c4a5b',4) + path('M39 124C4 117 8 88 34 102ZM40 99C71 87 68 63 42 78ZM34 68C11 63 7 42 31 46ZM34 42C58 31 58 13 40 18Z','#0c4a5b'));
  scenes.push({id:105,name:'אור במעמקים',css:rad('ellipse at 68% -12%','#86d4d2','#257e97 36%','#104767 70%','#082a43'),layers:[
    full(defs(grad('r',[[0,'#d2f6de',.4],[.6,'#9fe0d6',.11],[1,'#9fe0d6',0]])) +
      path('M560 -40H612L331 290H193ZM661 -40H685L595 290H512ZM721 -40H768L917 290H793ZM813 -40H835L1136 290H1030Z','url(#r)'), 'k1-rays', 16),
    full(line('M-20 21Q67 9 154 20T328 20 502 15 676 20 850 13 1060 22M90 5Q179 17 259 7M360 34Q449 24 546 30M697 8Q793 19 886 8','#b9e9dc',1.3,"opacity='.25'"),'k1-water',11),
    full(path('M0 222Q85 178 155 208T300 231 444 258L500 290H0ZM1040 218Q942 191 865 230T726 290H1040Z','#104057') + path('M0 257L72 223 127 242 159 228 243 267 327 290H0ZM1040 251L973 233 919 260 863 252 790 290H1040Z','#082c43')),
    full([[194,110,1],[218,122,.8],[253,111,1.1],[284,129,.65],[326,117,.75]].map(([x,y,s])=>`<g transform='translate(${x} ${y}) scale(${s})'>${path('M-9 0Q0 -6 9 0Q0 5 -9 0L-14 4V-4Z','#1e5a6d')}</g>`).join(''),'k1-fish',37),
    items([[4,86,27],[10,94,21],[92,91,25],[98,79,34]].map(([x,y,s],i)=>one(x,y,s,kelp,{h:2,d2:8+i,w2:-i*2})),'k1-kelp'),
    full([[438,99,1.1],[612,151,.8],[733,74,1],[580,222,.8],[800,183,.7]].map(([x,y,r])=>circle(x,y,r,'#9ed7d5',"opacity='.4'")).join(''),'k1-dust',20)
  ]});

  // 106. Paper, warm seams and open air; distant lanterns survive reduced motion.
  const lantern = pic(70,95,defs(grad('p',[[0,'#ce703d'],[.32,'#f3b367'],[.78,'#ffd58b'],[1,'#d7803f']],1,0)+radial('h',[[0,'#ffbd66',.25],[1,'#ffbd66',0]])) + circle(35,46,34,'url(#h)') + path('M15 19Q35 11 55 19L51 64Q35 72 19 64Z','url(#p)') + line('M15 19Q35 26 55 19M19 64Q35 58 51 64','#9f512d',1) + line('M24 21L26 63M46 21L44 63','#ffe7ad',.8,"opacity='.5'") + path('M31 62Q35 49 39 62Q38 68 35 68T31 62','#fff4bf'));
  scenes.push({id:106,name:'פנסים מעופפים',css:lin('180deg','#171d37','#46324e 48%','#ad6964 81%','#503c53 82%','#24283e'),layers:[
    sparseStars('#d7c0b9'),
    full(path('M0 230Q112 186 234 218T458 216 658 218 851 193 1040 212V245H0Z','#574052') + path('M0 239Q121 217 219 237T446 236 634 232 850 221 1040 234V255H0Z','#302b44')),
    items([[8,24,6],[40,38,5],[57,17,4],[88,55,7],[61,64,4]].map(([x,y,s],i)=>one(x,y,s,lantern,{h:95/70,d2:19+i,w2:-i*3})),'k1-lantern',{op:.6}),
    items([one(73,42,25,lantern,{h:95/70,d2:22,w2:-6}),one(24,64,17,lantern,{h:95/70,d2:26,w2:-13})],'k1-lantern'),
    {kind:'items',move:'rise',child:'k1-lantern',items:[[30,13,128,-63],[82,14,139,-22],[92,10,160,-107],[54,9,148,-80],[8,15,119,-52]].map(([x,s,d,w],i)=>one(x,0,s,lantern,{h:95/70,d,w,d2:12+i,w2:-i*2}))},
    full(line('M125 264H168M184 278H217M699 254H719M735 263H778M766 278H801M850 261H875','#d99b71',1.4,"opacity='.45'") + path('M0 274Q127 257 300 290H0ZM1040 269Q935 268 843 290H1040Z','#1a2336'),'k1-water',10)
  ]});

  // 107. Designed architecture and occupied rooms, not a generated bar chart.
  const building = (x,y,w,h,c,rows,cols,lit) => {
    let s=rect(x,y,w,h,c)+rect(x+3,y+3,2,h-3,'#8a8591',"opacity='.12'");
    for(let r=0;r<rows;r++) for(let j=0;j<cols;j++) if((r*7+j*3+x)%11<5) s+=rect(x+7+j*(w-12)/cols,y+9+r*13,3.5,5,lit,`opacity='${(r+j)%3===0?.8:.45}'`);
    return s;
  };
  scenes.push({id:107,name:'עיר בלילה',css:lin('180deg','#111e35','#304359 63%','#927365 86%','#253547'),layers:[
    sparseStars('#a6b7c5'), items([one(79,25,17,pic(50,50,circle(25,25,17,'#f4dfb4')))]),
    full([[0,176,55,80],[49,149,47,108],[102,171,58,80],[167,133,40,125],[221,164,60,94],[294,180,39,79],[341,160,58,90],[419,174,64,81],[496,153,37,108],[550,170,53,92],[618,163,40,90],[670,147,54,110],[736,166,49,91],[802,152,47,102],[859,171,58,81],[930,142,44,114],[986,170,54,84]].map(([x,y,w,h])=>rect(x,y,w,h,'#415063')).join(''),'k1-far',65),
    full(building(20,167,72,93,'#1a3042',5,6,'#e8bb83') + building(111,108,62,153,'#22394c',10,5,'#edc894') + rect(119,96,46,12,'#22394c') + rect(138,78,9,18,'#22394c') + line('M142 79V55','#718393',1.3) +
      building(192,186,91,75,'#203748',4,7,'#e3b37e') + building(300,144,66,117,'#233d4f',7,5,'#d0bb98') + path('M300 144L333 127 366 144Z','#233d4f') + building(388,198,104,63,'#172b3b',3,8,'#e7ba88') +
      building(558,182,68,79,'#25394b',4,5,'#e8bc87') + building(641,127,71,134,'#203448',8,5,'#e3bf91') + rect(652,119,49,8,'#203448') + building(730,181,69,80,'#172c3d',4,5,'#e3bc90') +
      building(822,155,86,106,'#22394b',6,7,'#dcb984') + building(929,186,91,75,'#152b3b',4,7,'#e3bc90') + line('M20 166H92M111 108H173M300 144H366M641 127H712M822 155H908','#9d8976',1.2)),
    full(rect(0,255,1040,35,'#102739') + line('M0 254H1040','#a48668',1) + line('M118 264H156M129 271H169M124 282H151M648 263H698M664 271H690M640 284H700M833 265H891M843 278H877','#ac9675',1.5,"opacity='.4'"),'k1-water',12)
  ]});

  // 108. Tall trunks, a break in the canopy and warm directional mist.
  const trunks = (arr,c) => arr.map(([x,w])=>path(`M${x} -10H${x+w}L${x+w+7} 290H${x-8}Z`,c) + line(`M${x+w/2} 120L${x-30} 73M${x+w/2} 68L${x+42} 13`,c,w*.52)).join('');
  scenes.push({id:108,name:'קרני שמש',css:rad('ellipse at 69% 15%','#eadbaa','#859b7d 46%','#344f4d 85%'),layers:[
    full(trunks([[16,10],[105,8],[179,10],[269,8],[338,9],[413,7],[488,10],[594,8],[690,9],[782,7],[857,11],[969,9]],'#6b8976') + path('M0 238Q207 182 410 236T748 222 1040 226V290H0Z','#5b7c68'),'k1-far',54),
    full(trunks([[49,16],[225,13],[372,15],[526,11],[835,17],[991,21]],'#3f6257') + path('M0 270Q204 214 380 254T736 243 1040 255V290H0Z','#3f6257')),
    full(defs(grad('r',[[0,'#fff1be',.65],[.7,'#f4e4b5',.18],[1,'#f4e4b5',0]])) + path('M657 -40H690L379 290H238ZM718 -40H731L604 290H546ZM767 -40H799L838 290H749Z','url(#r)'),'k1-rays',22),
    full(trunks([[0,30],[133,25],[926,27],[1020,29]],'#203f3c') + path('M0 0H1040V22Q952 9 887 36L824 17 785 28 740 8 684 18 624 9 590 24 510 4 461 28 390 18 321 41 241 23 182 47 123 33 74 56 0 45Z','#203f3c') + path('M0 274Q164 239 333 290H0ZM1040 264Q883 249 745 290H1040Z','#203f3c')),
    full([[49,290,66,1],[109,290,41,1],[198,290,45,-1],[893,290,41,1],[995,290,64,-1]].map(([x,y,h,m])=>reeds(x,y,h,'#173633',m)).join('')),
    full([[592,123,1.1],[627,165,1],[720,86,.8],[512,216,.7],[682,205,.8],[767,149,.9]].map(([x,y,r])=>circle(x,y,r,'#f3e6bb',"opacity='.7'")).join(''),'k1-dust',23)
  ]});

  // 109. Suspended glass bulbs follow their cables exactly, even in motion.
  const festoon = (d, pts, color) => defs(radial('h',[[0,color,.28],[.24,color,.1],[1,color,0]]) + grad('b',[[0,'#e3ab66'],[.45,'#fff0bd'],[1,'#e4b878']])) + line(d,'#152b31',3) + line(d,'#69807c',.7) + pts.map(([x,y])=>line(`M${x} ${y}v8`,'#1a3035',2)+circle(x,y+19,25,'url(#h)')+rect(x-3,y+7,6,6,'#34433d',"rx='1'")+`<ellipse cx='${x}' cy='${y+19}' rx='5.5' ry='8' fill='url(#b)'/>`+line(`M${x-2} ${y+17}q2 5 4 0`,'#fff8df',.9)).join('');
  scenes.push({id:109,name:'שרשרת אורות',css:rad('ellipse at 46% 12%','#3c5655','#18373d 53%','#10262e'),layers:[
    full(path('M0 220Q73 176 150 209 212 160 300 216 377 196 443 230 523 191 614 219 710 161 809 207 931 167 1040 220V290H0Z','#112e34') + line('M84 290V162Q84 100 151 100T218 162V290M822 290V149Q822 88 887 88T952 149V290','#23434a',5) + line('M82 196H219M824 180H952M151 105V290M887 92V290','#23434a',3)),
    full(festoon('M-30 -7Q210 103 510 20T1070 5',[[70,31],[185,49],[301,50],[416,38],[593,2],[700,-5],[818,-1],[933,7]],'#d1b77c'),'k1-wire',13,{op:.55}),
    full(festoon('M-20 28Q250 180 540 64T1060 51',[[57,65],[155,98],[255,110],[355,104],[457,84],[571,52],[673,30],[777,22],[883,29],[982,44]],'#f6cf89'),'k1-wire',17),
    full(path('M0 255Q34 215 70 250 103 217 132 265 184 229 209 290H0ZM1040 247Q1006 224 980 256 938 220 914 265 879 242 856 290H1040Z','#0c242b'))
  ]});

  // 110. The beam and its rotation origin share the exact lantern-room anchor.
  scenes.push({id:110,name:'מגדלור',css:lin('180deg','#0c2138','#29485e 66%','#537483 73%','#193b50 74%','#102b40'),layers:[
    sparseStars(), items([one(21,25,17,crescent('#cbd9cf'))]),
    full(defs(grad('b',[[0,'#e9e4b8',0],[.75,'#e9e4b8',.13],[1,'#fff0be',.62]],1,0)) + path('M801 106L-80 14V210Z','url(#b)'),'k1-beacon',18),
    seaBand('#1e4258','#77939a',27,140),
    full(path('M647 290L698 246 744 236 770 203 817 201 848 223 893 237 962 247 1040 277V290Z','#0b2438') + path('M752 249L787 225 812 226 828 242 803 235 779 252Z','#294252') +
      path('M784 121H817L825 220H774Z','#b0bdb4') + path('M806 121H817L825 220H808Z','#5d7c82') + path('M781 158H820L822 178H778Z','#a75d53') + path('M774 220H826V226H771Z','#092236') + rect(784,99,34,22,'#183549') + rect(788,101,26,15,'#f4deb0') + rect(798,101,3,15,'#294252') + path('M779 99L801 84 823 99Z','#173347') + rect(779,120,44,4,'#183549') + line('M778 114H824M779 110V120M824 110V120','#284658',1.5) + rect(789,191,7,16,'#274554') + rect(792,135,5,10,'#2b5062') + path('M842 232V213H876V240Z','#bdbaa4') + path('M835 214L858 199 883 215Z','#8b5350') + rect(850,219,7,9,'#efd6a4')),
    seaBand('#102c40','#4d7384',12,95),
    items([one(77,36.6,15,dot('#fbecc0',1.4),{d2:9})],'k1-breathe')
  ]});

  // 162. Translucent bells; the light follows the anatomy of each jellyfish.
  const jelly = (c) => pic(160,220,defs(grad('b',[[0,c,.06],[.55,c,.24],[1,c,.7]])+radial('h',[[0,c,.14],[1,c,0]])) + `<ellipse cx='80' cy='68' rx='77' ry='61' fill='url(#h)'/>` +
    path('M27 77C27 8 133 8 133 77Q120 91 107 78 93 93 80 79 66 92 53 79 39 91 27 77Z','url(#b)') + line('M27 77C27 8 133 8 133 77M30 78Q41 88 53 79 66 92 80 79 93 93 107 78 120 91 132 77',c,1.5) +
    line('M80 28C52 41 48 61 53 79M80 28C105 40 111 61 107 78M80 29V79',c,.9,"opacity='.35'") +
    line('M42 85C18 120 66 126 43 157S24 186 42 206M61 88C90 117 37 135 69 161S67 191 63 216M82 85C60 112 108 128 85 157S83 192 91 209M103 86C125 112 85 133 112 159S118 183 112 201M120 85C142 111 107 131 132 157',c,1.2,"opacity='.58'") +
    path('M71 77C50 113 84 124 71 149 98 128 73 110 88 80Z',c,"opacity='.13'") + line('M69 55Q80 44 91 55M67 62Q80 51 94 63',c,1.6,"opacity='.65'"));
  scenes.push({id:162,name:'מדוזות זוהרות',css:rad('ellipse at 73% 39%','#124859','#092b42 45%','#061829'),layers:[
    items([one(44,26,17,jelly('#4b929f'),{h:220/160,d2:24}),one(93,62,20,jelly('#4b929f'),{h:220/160,d2:21,w2:-7})],'k1-jelly',{op:.45}),
    items([one(72,48,54,jelly('#a7e8df'),{h:220/160,d2:13,w2:-3}),one(23,58,34,jelly('#78cdd3'),{h:220/160,d2:16,w2:-10}),one(52,87,22,jelly('#78cdd3'),{h:220/160,d2:18,w2:-5})],'k1-jelly'),
    full([[153,55,1.2],[348,186,1],[610,93,1.2],[885,42,1],[937,232,.8],[477,71,.9]].map(([x,y,r])=>circle(x,y,r,'#73b9bf',"opacity='.45'")).join(''),'k1-dust',28),
    {kind:'full',bg:lin('180deg','rgba(4,17,29,.2)','transparent 30%','transparent 78%','rgba(4,17,29,.35)'),anim:'none'}
  ]});

  // 163. A quiet still life: carved wax, brass and three small flames.
  const candle = (x,top,w,bottom) => defs(grad('wax'+x,[[0,'#8b6544'],[.26,'#ddbc84'],[.6,'#e8cd96'],[1,'#a17b50']],1,0)) + rect(x,top,w,bottom-top,'url(#wax'+x+')',"rx='2'") + `<ellipse cx='${x+w/2}' cy='${top}' rx='${w/2}' ry='4' fill='#e4cda0'/>` + path(`M${x+5} ${top+1}v15q4 7 7 0v-11q6 4 8 0`, '#f0d7a2') + line(`M${x+w/2} ${top}v-7`,'#403128',1.5);
  const flame = pic(40,70,defs(radial('h',[[0,'#ffd681',.32],[1,'#ffd681',0]])+grad('f',[[0,'#ffca70'],[.58,'#ffe4a1'],[1,'#fff8d8']])) + `<ellipse cx='20' cy='36' rx='20' ry='32' fill='url(#h)'/>` + path('M21 13C24 25 33 34 27 46 21 56 11 48 12 39 12 29 20 25 21 13Z','url(#f)') + path('M20 35C27 44 23 50 19 49S15 43 20 35Z','#fff6d7'));
  scenes.push({id:163,name:'לאור נרות',css:rad('ellipse at 27% 54%','#735136','#302c2a 45%','#161f25'),layers:[
    full(path('M130 244V115C130 15 394 15 394 115V244H374V117C374 42 150 42 150 117V244Z','#473a2e') + line('M143 238V116C143 29 381 29 381 116V238','#8c6e48',1,"opacity='.45'") + rect(0,251,1040,39,'#29292a') + line('M0 251H1040','#67533d',1)),
    full(`<ellipse cx='264' cy='252' rx='118' ry='13' fill='#171f23'/><ellipse cx='264' cy='247' rx='116' ry='11' fill='#876a42'/><ellipse cx='264' cy='244' rx='111' ry='8' fill='#4c4030'/>` + candle(168,171,43,241)+candle(239,125,49,243)+candle(311,187,37,242) + line('M158 249Q264 265 371 249','#bda06d',1.5) + path('M641 258Q702 245 765 263L873 290H610Z','#364044') + line('M655 263L726 290M710 258L790 290','#515756',1.3)),
    items([one(18.3,54.1,12,flame,{h:1.75,d2:3.3}),one(25.3,38.3,13,flame,{h:1.75,d2:4.1,w2:-1.7}),one(31.7,60,10,flame,{h:1.75,d2:3.7,w2:-2.4})],'k1-flame'),
    full(defs(radial('g',[[0,'#efbd78',.08],[1,'#efbd78',0]])) + `<ellipse cx='260' cy='171' rx='230' ry='130' fill='url(#g)'/>`,'k1-breathe',8)
  ]});

  // 164. A rose window with leadwork, jewel panes and light on the stone floor.
  const rose = (()=>{
    let s=defs(radial('halo',[[0,'#72aab5',.16],[1,'#72aab5',0]]))+circle(120,120,118,'url(#halo)')+circle(120,120,92,'#142634',"stroke='#657877' stroke-width='3'");
    const colors=['#dbaf73','#639ea5','#61859d','#a58a9a','#d3a975','#73aaa8','#6892a8','#b49e9b'];
    for(let i=0;i<8;i++) s+=`<g transform='rotate(${i*45} 120 120)'>`+path('M120 106C88 81 99 44 120 35 141 44 152 81 120 106Z',colors[i],"stroke='#1b303d' stroke-width='3'")+line('M120 39V103M104 66H136', '#203440',2)+path('M120 30L146 38 156 53 144 52Z',colors[(i+2)%8],"stroke='#1b303d' stroke-width='2'")+'</g>';
    return pic(240,240,s+circle(120,120,20,'#dbb77e',"stroke='#1b303d' stroke-width='4'")+circle(120,120,10,'#f4ddb0',"stroke='#7c8070' stroke-width='2'")+circle(120,120,94,'none',"stroke='#8a9180' stroke-width='1'"));
  })();
  scenes.push({id:164,name:'חלון צבעוני',css:rad('ellipse at 73% 41%','#354b52','#1a2e3a 44%','#101e2c'),layers:[
    full(line('M99 290V102Q99 35 171 5Q243 35 243 102V290M541 290V102Q541 35 613 5M920 290V102Q920 35 848 5','#2a3d46',12) + line('M114 290V104Q114 48 171 21Q228 48 228 104V290','#40505a',2) + rect(526,0,9,290,'#111f2e') + rect(938,0,15,290,'#111f2e') + line('M0 247H1040','#435151',1)),
    full(defs(grad('r',[[0,'#b3c3ae',.13],[1,'#b3c3ae',0]])) + path('M739 106L461 290H92L708 82Z','url(#r)') + path('M784 111L696 290H486L758 92Z','url(#r)'),'k1-rays',24),
    items([one(73,42,93,rose)]),
    full(path('M687 246L443 286H533L717 249Z','#b09b70',"opacity='.2'")+path('M742 247L608 282H692L762 247Z','#81b7b1',"opacity='.18'")+path('M793 246L798 276H861L811 246Z','#9299b6',"opacity='.19'")+line('M0 275H1040M117 247L36 290M333 247L297 290M901 247L969 290','#465354',1,"opacity='.4'"),'k1-breathe',19)
  ]});

  // 165. Angular mineral faces carry the luminosity; the cave stays dark.
  const crystal = (x,y,w,h,c1,c2,c3) => `<g transform='translate(${x} ${y})'>` + path(`M0 0L${-w*.55} ${-h*.72}L${-w*.17} ${-h}L${w*.28} ${-h*.76}L${w*.45} ${-h*.12}Z`,c1) + path(`M0 0L${-w*.17} ${-h}L${w*.28} ${-h*.76}L${w*.45} ${-h*.12}Z`,c2) + path(`M${-w*.55} ${-h*.72}L${-w*.17} ${-h}L0 ${-h*.65}Z`,c3) + line(`M0 0L0 ${-h*.65}L${-w*.17} ${-h}M0 ${-h*.65}L${w*.28} ${-h*.76}`,c3,1) + '</g>';
  scenes.push({id:165,name:'מערת גבישים',css:rad('ellipse at 75% 65%','#2d6168','#173d4c 38%','#0c2136 77%'),layers:[
    full(path('M0 0H1040V290H925L902 163 849 119 800 64 684 42 581 79 515 75 441 121 373 151 299 252 210 290H0Z','#122e40') + path('M0 0H1040V88L941 48 925 110 854 53 767 22 651 31 581 57 519 30 461 65 362 80 298 170 238 126 161 203 91 174 0 253Z','#0b2034') + path('M12 0L75 133 118 48 179 161 225 0ZM900 0L940 151 982 82 1019 210 1040 0Z','#081b2e')),
    full(path('M0 267L135 239 289 258 396 247 517 264 686 241 822 254 951 230 1040 248V290H0Z','#142e3d') + crystal(228,249,32,62,'#396d78','#244d61','#70a8ac')+crystal(260,254,23,45,'#396d78','#244d61','#70a8ac')),
    full(crystal(747,238,69,130,'#65b0b4','#326b83','#b9e9da') + crystal(793,249,60,94,'#4b909e','#285770','#96d3cf') + crystal(696,246,45,69,'#79c0b7','#386e82','#c6ebd9') + crystal(829,252,31,54,'#60a3ad','#305d77','#a2dacf')),
    full(line('M735 147L747 225M708 202L700 232M781 186L792 234','#d7f4e3',1.5,"opacity='.75'"),'k1-breathe',8),
    full(path('M0 290L83 253 166 265 223 251 311 290ZM1040 290V253L988 262 956 248 881 290Z','#081c2e') + line('M651 264L707 259 754 263M721 277L806 269 862 275','#5b9b9c',1.2,"opacity='.38'"))
  ]});
  return scenes;
})());
  }, 'anim1');

  // ====================================================== anim2: שמיים
  A.register(ids([111,120], [167,167], [169,170]), function (K) {
    return more(K, (function () {
const { pic, stretch, svgUrl, lin, rad, grad, radial, rng, T } = K;
  const path = (d, fill, extra = '') => `<path d='${d}' fill='${fill}' ${extra}/>`;
  const full = (body, anim = 'none', dur = 30, extra = {}) => ({ kind: 'full', bg: stretch(1040, 290, body), anim, dur, ...extra });
  const it = (x, y, s, img, h = 1, extra = {}) => ({ x, y, s, img, h, ...extra });
  const items = (list, child = 'k2-still', extra = {}) => ({ kind: 'items', move: 'stay', ...(child ? { child } : {}), items: list, ...extra });
  const disk = (top, bot) => pic(100, 100, `<defs>${grad('d', [[0, top], [1, bot]])}</defs><circle cx='50' cy='50' r='49' fill='url(#d)'/>`);
  const line = (d, c, w = 1, op = 1) => path(d, 'none', `stroke='${c}' stroke-width='${w}' opacity='${op}' stroke-linecap='round' stroke-linejoin='round'`);
  const cloudShape = 'M0 75C0 64 10 57 23 58C21 42 35 30 51 33C59 8 94 6 110 26C119 20 132 24 137 34C157 30 174 44 174 59C190 56 202 65 202 76C202 87 190 89 177 89H24C10 89 0 85 0 75Z';
  // A continuous silhouette, with two broad planes rather than overlapping circles.
  function cloud(x, y, scale, light, shade, opacity = 1) {
    return `<g transform='translate(${x} ${y}) scale(${scale})' opacity='${opacity}'>${path(cloudShape, light)}${path('M0 75C30 78 43 67 62 73C77 77 86 81 108 74C132 67 154 79 174 74C186 72 195 74 202 76C202 87 190 89 177 89H24C10 89 0 85 0 75Z', shade)}${path('M52 33C65 15 91 13 106 28C84 23 75 27 66 39Z', '#ffffff', "opacity='.18'")}</g>`;
  }
  function stars(seed, count = 42, color = '#dce9f5', twinkle = false) {
    const r = rng(seed); const pts = []; let body = '';
    // Spaced stars: only the sky, no dense procedural texture.
    for (let j = 0; j < count * 12 && pts.length < count; j++) {
      const x = 26 + r() * 990, y = 15 + r() * 210;
      if (pts.some(([a, b]) => Math.hypot(x - a, y - b) < 24)) continue;
      pts.push([x, y]);
      const n = pts.length, radius = n % 8 === 0 ? 1.7 : .65 + r() * .55;
      body += `<circle cx='${x.toFixed(1)}' cy='${y.toFixed(1)}' r='${radius.toFixed(1)}' fill='${color}' opacity='${(.35 + r() * .5).toFixed(2)}'/>`;
    }
    return full(body, twinkle ? 'k2-breathe' : 'none', 9);
  }
  const crescent = pic(100, 100, `<defs>${grad('m', [[0, '#fff6dd'], [1, '#b9d7df']])}</defs>${path('M61 7A43 43 0 1 0 89 74A40 40 0 0 1 61 7Z', 'url(#m)')}${path('M31 27C20 37 19 57 29 69', 'none', "stroke='#ffffff' stroke-width='1' opacity='.45'")}`);
  const moon = pic(100, 100, `<defs>${radial('m', [[0, '#fffbe8'], [.72, '#e3e5d8'], [1, '#b7cbd2']], " cx='.32' cy='.25' r='.85'")}</defs><circle cx='50' cy='50' r='46' fill='url(#m)'/><g fill='#8ea9b4' opacity='.16'><path d='M21 47C23 33 35 28 43 34C51 40 48 48 40 51C37 62 23 59 21 47Z'/><ellipse cx='61' cy='66' rx='12' ry='9'/><circle cx='64' cy='29' r='6'/><circle cx='30' cy='70' r='4'/></g>`);
  const bird = pic(80, 32, path('M2 5C16 3 29 11 40 23C49 10 64 2 78 5C63 10 52 18 43 27L40 31L37 27C27 17 17 10 2 5Z', '#263e50'));
  const wisps = (c) => line('M-60 65C90 67 169 54 302 58S490 76 570 66M675 101C790 100 895 87 1110 95', c, 2, .35) + line('M12 73C123 75 181 66 260 68M715 109C811 106 878 104 942 105', c, 1, .3);
  const scene = (id, name, css, layers) => ({ id, name, css, layers });
  const S = [];

  // 111: a quiet moonlit bowl, with a small readable constellation.
  S.push(scene(111, 'שמי לילה',
    rad('ellipse 75% 100% at 66% 100%', '#235868', 'transparent 75%') + ', ' + lin('180deg', '#0a1531', '#1a3553'), [
      stars(111, 54),
      full(line('M175 46L220 63L244 112L302 98L336 135', '#8ab1c4', .7, .25) + '<g fill="#d7e7ef">' + [[175,46],[220,63],[244,112],[302,98],[336,135]].map(([x,y])=>`<circle cx='${x}' cy='${y}' r='1.8'/>`).join('') + '</g>', 'k2-breathe', 11),
      items([it(74, 30, 25, crescent)], 'k2-hover'),
      full(path('M-50 231C63 199 128 215 226 240C352 267 461 233 571 239C712 247 799 216 901 202C969 196 1041 212 1090 222V310H-50Z', '#234c62') + path('M-50 265C62 225 148 232 238 262C356 298 491 258 608 268C759 282 837 229 939 238C1000 244 1046 256 1090 251V310H-50Z', '#132f47')),
      full(path('M-50 282C99 257 177 276 310 286C483 304 611 278 718 283C854 296 951 257 1090 279V310H-50Z', '#0a2035'), 'k2-land', 55)
    ]));

  // 112: two silver meteors over the silhouette of a desert mesa.
  const meteor = pic(320, 30, `<defs>${grad('t', [[0, '#a6dcdf', 0], [.65, '#b1dfed', .35], [1, '#f4ffff', 1]], 1, 0)}</defs>${path('M2 2L307 23L2 7Z', 'url(#t)')}<circle cx='307' cy='23' r='2.5' fill='#efffff'/>`);
  S.push(scene(112, 'כוכבים נופלים', lin('165deg', '#0c1530', '#263556 70%', '#6c657b'), [
    stars(112, 49),
    items([it(58, 29, 115, meteor, .094, { d2: 14, w2: -2.1 }), it(24, 24, 95, meteor, .094, { d2: 19, w2: -15 })], 'k2-meteor'),
    full(path('M-40 257L61 236L139 236L164 215L239 214L278 238L354 253L488 263L622 244L697 233L731 234L760 213L831 213L863 234L941 246L1080 257V310H-40Z', '#343d56') + path('M-40 280L131 269L219 273L337 260L412 266L507 283L665 271L811 272L913 261L1080 275V310H-40Z', '#14243c')),
    full(path('M-40 292Q149 273 305 289T590 290T1080 284V310H-40Z', '#0a182c'), 'k2-land', 60)
  ]));

  // 113: a copper sun, terracotta cloud ribbons and a quiet sea horizon.
  S.push(scene(113, 'שקיעה', rad('ellipse 60% 110% at 73% 71%', '#ffc684', 'transparent 78%') + ', ' + lin('180deg', '#463853', '#b56c78 43%', '#e99b79 76%', '#efb188'), [
    items([it(73, 57, 37, disk('#ffe8b1', '#ffd18c'))]),
    full(path('M-70 52C58 57 106 32 236 44C319 52 362 57 446 50C393 69 315 67 236 60C124 48 45 77-70 65Z', '#74516a') + path('M559 100C644 78 738 88 836 81C924 72 1009 79 1110 61L1110 76C1011 96 931 86 837 95C735 106 641 95 559 100Z', '#ad6576') + line('M606 105C701 101 729 107 819 101C913 94 1001 98 1090 84', '#ffd09a', 2, .7), 'k2-cloud', 48),
    full(path('M-40 228C60 218 115 224 189 212L240 217L295 205L360 223L434 221L490 230H1090V310H-40Z', '#916a7a') + path('M-40 246H1090V310H-40Z', '#654f68') + line('M530 246H1050', '#d69685', 1.5, .8)),
    full(`<g stroke='#f1b491' fill='none' stroke-linecap='round'>${[[702,251,816],[739,258,837],[687,267,795],[758,276,881],[699,285,853]].map(([a,y,b],i)=>`<path d='M${a} ${y}H${b}' stroke-width='${i>2?2:1.4}' opacity='${.6-i*.07}'/>`).join('')}</g>`, 'k2-water', 7),
    full(path('M-40 256L20 254L57 262L98 259L145 274L188 273L226 290H-40Z', '#403d57'))
  ]));

  // 114: the clouds themselves are the subject; open blue sky between them.
  S.push(scene(114, 'עננים', lin('180deg', '#326eac', '#6faed4 54%', '#b5d8e8'), [
    full(wisps('#dceff3'), 'k2-cloud', 60),
    full(cloud(560, 35, .75, '#dbe9ef', '#bad4e5', .82) + cloud(71, 12, .48, '#dbe9ef', '#c4dce9', .8) + cloud(930, 80, .66, '#dbe9ef', '#bad4e5', .85), 'k2-cloud', 48),
    full(cloud(-125, 93, 1.72, '#f8f6ec', '#cedfe9') + cloud(590, 91, 1.62, '#faf8ef', '#cbdde8'), 'k2-cloud-near', 32),
    full(path('M-50 277C101 262 172 271 275 278C429 286 506 262 622 272C805 289 866 266 1090 278V310H-50Z', '#d7e9ed', "opacity='.75'"))
  ]));

  // 115: asymmetric alpine peaks, snowy lit faces, blue shadow planes.
  S.push(scene(115, 'הרים בלילה', lin('180deg', '#13243d', '#365776 65%', '#77929f'), [
    stars(115, 31, '#e0e7db'),
    items([it(73, 26, 18, moon)]),
    full(path('M-40 248L43 171L95 196L186 117L248 174L300 146L373 206L454 194L526 231L622 177L680 202L752 138L820 174L886 121L983 196L1080 147V310H-40Z', '#66859d') + path('M95 196L186 117L248 174L215 164L200 173L180 151L159 176L141 172Z', '#b1c9d3') + path('M820 174L886 121L953 176L921 161L899 158L883 141L865 165L853 158Z', '#a6c1d1')),
    full(path('M-40 286L38 233L94 247L214 155L344 274L432 230L501 272L593 255L687 169L804 277L894 233L945 253L1080 204V310H-40Z', '#244660') + path('M94 247L214 155L344 274L265 228L244 205L226 215L210 180L188 208L172 206Z', '#6f97af') + path('M593 255L687 169L804 277L729 225L711 219L696 191L672 224L654 223Z', '#7096aa') + path('M214 155L226 215L244 205L265 228L344 274L265 207Z', '#3c607c')),
    full(path('M-40 282C109 268 216 292 342 283C470 272 582 286 721 282C859 277 929 283 1080 271V310H-40Z', '#1c354d') + path('M-40 296C101 281 198 288 282 300H1080V310H-40Z', '#10283d'), 'k2-land', 55)
  ]));

  // 116: a graceful V formation, with individually staggered wing beats.
  S.push(scene(116, 'להקת ציפורים', lin('180deg', '#638eac', '#b5c6cd 45%', '#e8d1b7 80%', '#f2d8b2'), [
    full(wisps('#f5e4ce'), 'k2-cloud', 50),
    full(path('M-40 250C95 178 205 222 301 237C409 253 487 206 617 223C781 244 862 195 1080 230V310H-40Z', '#a1b4b7') + path('M-40 263C116 231 240 253 382 272C546 290 651 241 775 254C904 270 967 246 1080 251V310H-40Z', '#728f9b')),
    items([[64,32,7],[58,37,6.8],[70,38,6.5],[52,44,6.4],[76,45,6.4],[46,51,5.9],[82,52,5.8],[40,58,5.5],[88,60,5.3]].map(([x,y,s],i)=>it(x,y,s+3,bird,.4,{d2:1.6+i%3*.23,w2:-i*.31})), 'k2-wing'),
    items([[19,26,3.4],[24,29,3.1],[29,32,2.9]].map(([x,y,s],i)=>it(x,y,s,bird,.4,{d2:2.1,w2:-i*.5})), 'k2-wing', {op:.4}),
    full(path('M-40 285C116 268 173 281 307 289C466 302 598 285 738 294C894 300 974 275 1080 281V310H-40Z', '#3b6174'), 'k2-land', 45)
  ]));

  // 117: rain over a slate lake, with ample quiet space between strokes.
  S.push(scene(117, 'גשם', lin('180deg', '#2c4557', '#668593 59%', '#99b1b5'), [
    full(path('M-50-20H1090V56C987 79 940 47 857 67C759 88 701 63 638 75C542 94 484 63 409 75C298 93 241 55 167 64C68 76 8 64-50 78Z', '#345367') + path('M-50 73C72 60 121 86 230 79C361 69 399 89 511 91C398 109 346 96 241 102C129 107 51 88-50 96Z', '#6c8a98', "opacity='.65'"), 'k2-cloud', 43),
    full(path('M-40 231L51 200L114 207L209 169L286 192L349 172L468 233L617 210L712 156L781 196L850 186L963 219L1080 187V310H-40Z', '#6c8b96') + path('M-40 245L58 218L138 237L241 210L351 251L479 239L571 254L678 236L763 209L851 237L1080 204V310H-40Z', '#446c7e') + path('M-40 266Q201 253 405 265H1080V310H-40Z', '#365a6e')),
    T(K.rainTile(1171, 88, 220, 8, '#d0e4e7', 18, .26, .7), 88, 220, {anim:'pan',dur:2.6,tx:-88,ty:220}),
    T(K.rainTile(1172, 104, 260, 5, '#e7f1eb', 27, .5, .9), 104, 260, {anim:'pan',dur:1.7,tx:-104,ty:260}),
    full(line('M65 278h48M184 268h19M753 273h31M888 283h53M334 282h26', '#a5c8cf', 1, .4), 'k2-water', 3.8)
  ]));

  // 118: snow-covered firs in small, deliberately composed groups.
  function fir(x, y, h, c, snow) {
    return `<g transform='translate(${x} ${y}) scale(${h / 100})'>${path('M0-100L17-69H11L25-40H17L36-5H4V6H-4V-5H-36L-17-40H-25L-11-69H-17Z', c)}${path('M0-100L12-77L0-81L-12-77ZM0-72L19-47L2-53L-19-47ZM0-42L27-12L4-21L-27-12Z', snow)}</g>`;
  }
  S.push(scene(118, 'שלג', lin('180deg', '#6e91a8', '#afc6d1 60%', '#dfebed'), [
    full(path('M-40 248Q105 217 278 239T588 242T1080 229V310H-40Z', '#bbd1da') + [[60,240,47],[118,236,68],[165,238,43],[738,238,56],[799,232,79],[850,235,54],[971,235,59]].map(([x,y,h])=>fir(x,y,h,'#9cb9c6','#d3e2e7')).join('')),
    T(K.snowTile(1181, 240, 220, 17, [.65,1.2], [.35,.65]),240,220,{anim:'pan',dur:26,tx:0,ty:220}),
    full(path('M-40 256C145 229 255 266 444 255C639 244 734 264 896 247C977 240 1022 242 1080 251V310H-40Z', '#e8f0ee') + fir(146,270,108,'#61899e','#eef4f0') + fir(216,276,73,'#7298a9','#eef4f0') + fir(904,263,86,'#6a91a4','#f4f7ee')),
    full(path('M-40 284C109 258 225 286 353 284C492 283 582 273 740 289C869 302 969 268 1080 283V310H-40Z', '#f5f7ef')),
    T(K.snowTile(1182, 300, 260, 13, [1.4,2.1], [.65,.9]),300,260,{anim:'pan',dur:17,tx:0,ty:260})
  ]));

  // 119: a blue world, lit from upper left, its atmosphere a fine rim.
  const planet = pic(220,220, `<defs>${radial('p',[[0,'#9bc9d2'],[.3,'#5794b1'],[.67,'#285478'],[1,'#111d36']]," cx='.24' cy='.18' r='.85'")}${radial('shade',[[0,'#081227',0],[.5,'#081227',0],[1,'#081227',.92]]," cx='.22' cy='.19' r='.9'")}<clipPath id='clip'><circle cx='110' cy='110' r='98'/></clipPath></defs><circle cx='110' cy='110' r='99.5' fill='#a8dce3' opacity='.7'/><circle cx='110' cy='110' r='98' fill='url(#p)'/><g clip-path='url(#clip)' fill='none' stroke-linecap='round'><path d='M-2 66C30 32 71 53 104 44S167 39 218 59M-10 90C38 66 60 87 97 67S170 64 223 84' stroke='#c2dce0' stroke-width='6' opacity='.24'/><path d='M7 112C44 102 73 118 116 97S179 97 224 114M9 159C58 137 100 159 148 144S191 147 223 151' stroke='#a9d2d8' stroke-width='10' opacity='.18'/><path d='M4 128C50 116 75 139 130 115S180 118 218 121' stroke='#c7e0de' stroke-width='2' opacity='.28'/></g><circle cx='110' cy='110' r='98' fill='url(#shade)'/>`);
  S.push(scene(119,'כוכב לכת',rad('ellipse 65% 120% at 72% 95%', '#243c58', 'transparent 80%')+', '+lin('145deg','#070f22','#15253f'),[
    stars(119, 47),
    items([it(74,79,126,planet)],'k2-orbit'),
    items([it(25,30,6.5,disk('#dce7df','#576e82'))],'k2-hover'),
    full(line('M37 232C277 224 434 182 581 89', '#6c8b9e', .65, .19), 'k2-breathe', 15)
  ]));

  // 120: first sunlight over terraces of sage-colored hills.
  S.push(scene(120,'זריחה',rad('ellipse 60% 105% at 29% 78%', '#ffe4ad','transparent 75%')+', '+lin('180deg','#7a9fad','#d7c6b6 50%','#efc79b'),[
    items([it(29,64,27,disk('#fff1c9','#ffe6ab'))],'k2-dawn'),
    full(wisps('#f3debb'),'k2-cloud',50),
    full(path('M-40 251C46 241 118 200 207 209C294 218 319 239 415 219C545 191 628 214 714 211C856 199 940 219 1080 206V310H-40Z','#b2b9a9')+path('M-40 258C103 224 213 258 330 256C441 254 489 226 596 236C736 248 801 235 895 246C983 259 1021 249 1080 241V310H-40Z','#7f9a91')),
    full(path('M-40 270C126 245 235 275 377 264C498 255 573 263 701 258C838 253 946 266 1080 248V310H-40Z','#cbd0b7',"opacity='.65'"),'k2-cloud-near',40),
    full(path('M-40 283C106 260 226 287 343 285C500 281 573 269 716 279C845 288 945 264 1080 277V310H-40Z','#527b78')+path('M-40 300C94 277 189 287 286 300H1080V310H-40Z','#345d61'))
  ]));

  // 167: an airy, muted spectrum; the arch remains round on phones.
  const rainbow = pic(400,240,`<defs>${grad('fade',[[0,'#ffffff',1],[.66,'#ffffff',.85],[1,'#ffffff',0]])}<mask id='f'><rect width='400' height='240' fill='url(#fade)'/></mask></defs><g fill='none' stroke-width='7' mask='url(#f)' opacity='.62'>${['#d58b7e','#e7b18b','#edcf9f','#b4c8a9','#91b9c7','#969fbd'].map((c,i)=>`<path d='M${32+i*7} 226A${168-i*7} ${168-i*7} 0 0 1 ${368-i*7} 226' stroke='${c}'/>`).join('')}</g>`);
  S.push(scene(167,'קשת בענן',lin('180deg','#588b9d','#a2c5ce 55%','#dce3d5'),[
    items([it(64,50,153,rainbow,.6)]),
    full(cloud(22,74,.85,'#dbe5df','#bad1d1',.8)+cloud(883,91,.92,'#dbe5df','#bcd0d1',.8),'k2-cloud',50),
    full(cloud(-120,147,1.55,'#eff0e5','#c6d9d8')+cloud(657,156,1.65,'#f2f0e3','#c8dad8'),'k2-cloud-near',37),
    full(path('M-40 279C83 264 195 283 328 281C440 280 501 271 619 279C817 293 927 268 1080 282V310H-40Z','#a1c2be'))
  ]));

  // 169: three sewn silk balloons, deliberately separated in depth.
  function balloon(a,b) {
    return pic(120,160,`<defs>${grad('b',[[0,a],[1,b]],1,.5)}<clipPath id='c'>${path('M60 7C19 7 9 35 15 62C20 88 45 105 49 124H71C76 104 100 88 105 62C111 35 101 7 60 7Z','#fff')}</clipPath></defs>${path('M60 7C19 7 9 35 15 62C20 88 45 105 49 124H71C76 104 100 88 105 62C111 35 101 7 60 7Z','url(#b)')}<g clip-path='url(#c)'>${path('M60 7C33 25 31 67 53 124H67C88 67 87 25 60 7Z','#f5e2b9')}${path('M60 7C51 36 51 84 57 124H63C68 84 69 36 60 7Z',a,"opacity='.7'")}${line('M60 7C4 28 31 90 49 124M60 7C116 28 89 90 71 124',b,1.3,.5)}</g>${line('M49 124L51 139M71 124L69 139','#625851',1.5)}<path d='M49 138H71L68 151H52Z' fill='#816851'/><path d='M49 138H71V141H49Z' fill='#c5a77c'/>`);
  }
  S.push(scene(169,'כדורים פורחים',lin('180deg','#699ba9','#bed0cc 52%','#ecdbb8'),[
    full(wisps('#f6e5c6'),'k2-cloud',47),
    full(path('M-40 258C70 218 160 236 262 248C393 261 467 230 571 233C715 237 782 212 893 235C985 252 1034 239 1080 232V310H-40Z','#a9b8a6')+path('M-40 276C81 255 181 266 298 282C411 297 536 254 686 268C841 283 959 246 1080 267V310H-40Z','#78958d')),
    items([it(31,37,47,balloon('#bc775d','#934f50'),4/3,{d2:11,w2:-2}),it(75,39,29,balloon('#6c9da2','#497c89'),4/3,{d2:14,w2:-5}),it(57,24,14,balloon('#c3ae80','#a48d68'),4/3,{d2:17,w2:-7})],'k2-balloon'),
    full(path('M-40 294C67 277 173 288 287 295C453 304 588 277 724 286C877 297 949 279 1080 285V310H-40Z','#496e6e'))
  ]));

  // 170: distant lightning above an anvil cloud, with no rapid flashes.
  const bolt = pic(90,150,path('M53 0L27 56L47 56L21 105L40 98L20 150L61 87L43 93L70 44L48 44L69 0Z','#e0ddeb')+line('M39 69L16 77L7 101','#c7c9df',1,.7));
  S.push(scene(170,'ברקים',lin('180deg','#292f4d','#535e7e 55%','#9b9dac'),[
    full(path('M-50 86C83 94 108 76 209 79C264 80 285 50 357 49C439 48 462 58 542 45C602 36 668 49 699 76C793 85 871 75 958 87C1021 96 1067 90 1090 91L1090 170H-50Z','#7c88a4')+path('M-50 94C84 100 147 84 216 89C286 94 303 66 369 63C445 61 463 72 535 59C594 49 656 60 680 88C588 89 548 111 504 127C450 147 377 139 326 150C241 169 186 146 107 161L-50 159Z','#939db5'),'k2-cloud',50),
    items([it(72,61,24,bolt,1.667,{d2:17,w2:-2.6}),it(26,59,17,bolt,1.667,{d2:23,w2:-13.5})],'k2-lightning'),
    full(cloud(-104,137,1.8,'#65728f','#53617f')+cloud(246,169,1.53,'#737e98','#5e6b88')+cloud(612,138,1.83,'#687691','#50607d'),'k2-cloud',40),
    full(path('M-50 277C34 247 77 268 139 259C216 243 231 266 309 272C409 257 486 272 563 268C657 255 704 271 782 264C877 241 929 272 1014 252L1090 263V310H-50Z','#354762'),'k2-cloud-near',31)
  ]));
  return S;
})());
  }, 'anim2');

  // ====================================================== anim3: אנרגיה
  A.register(ids([121,130], [171,175]), function (K) {
    return more(K, (function () {
  const { pic, stretch, lin, rad, grad, radial, B, band, one } = K;
  const W = 1040, H = 290;
  const f1 = (n) => Math.round(n * 10) / 10;
  const P = (d, f, e = '') => `<path d='${d}' fill='${f}' ${e}/>`;
  const L = (d, c, w = 1, e = '') => P(d, 'none', `stroke='${c}' stroke-width='${w}' stroke-linecap='round' stroke-linejoin='round' ${e}`);
  const C = (x, y, r, f, e = '') => `<circle cx='${x}' cy='${y}' r='${r}' fill='${f}' ${e}/>`;
  const E = (x, y, rx, ry, f, e = '') => `<ellipse cx='${x}' cy='${y}' rx='${rx}' ry='${ry}' fill='${f}' ${e}/>`;
  const R = (x, y, w, h, f, e = '') => `<rect x='${x}' y='${y}' width='${w}' height='${h}' fill='${f}' ${e}/>`;
  const D = (...s) => `<defs>${s.join('')}</defs>`;
  const full = (s, anim = 'none', dur = 30, more = {}) => ({ kind: 'full', bg: stretch(W, H, s), anim, dur, ...more });
  const items = (list, child, more = {}) => ({ kind: 'items', move: 'stay', child: child || 'k3-pin', items: list, ...more });
  const glow = (c, a = 0.5) => pic(100, 100, D(radial('g', [[0, c, a], [0.35, c, a * 0.35], [1, c, 0]])) + C(50, 50, 50, 'url(#g)'));
  // a smooth line through points (Catmull-Rom as cubic Béziers)
  const smooth = (pts) => {
    let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
    }
    return d;
  };
  const sine = (w, y, amp, periods, phase = 0, step = 8) => {
    const pts = [];
    for (let x = 0; x <= w; x += step) pts.push([x, y + amp * Math.sin((x / w) * periods * 2 * Math.PI + phase)]);
    return smooth(pts);
  };
  const scenes = [];

  // 121. Rain-drop rings spreading over still, deep water.
  const ring = pic(240, 96, D(grad('rg', [[0, '#e4fbff', 1], [1, '#7fd3e6', 0.35]])) + E(120, 48, 117, 45, 'none', "stroke='url(#rg)' stroke-width='2.6'") + E(120, 48, 98, 37, 'none', "stroke='#bff1fb' stroke-width='1.2' opacity='.5'"));
  const pad = (x, y, r, rot, c, flower) => `<g transform='translate(${x} ${y}) scale(1 .38) rotate(${rot})'>` +
    P(`M0 0L${r} -6A${r} ${r} 0 1 1 ${r} 6Z`, c) + L(`M0 0L${-r * .8} 0M0 0L${-r * .5} ${-r * .6}M0 0L${-r * .5} ${r * .6}M0 0L0 ${r * .85}`, '#0f3c35', 1.2, "opacity='.45'") + '</g>' +
    (flower ? `<g transform='translate(${x - r * .2} ${y - 4})'>` + [-40, -15, 15, 40].map((a) => P('M0 0C-5 -6 -4 -15 0 -19C4 -15 5 -6 0 0Z', '#f7c9d6', `transform='rotate(${a})'`)).join('') + P('M0 0C-4 -5 -3 -12 0 -14C3 -12 4 -5 0 0Z', '#fff0f4') + C(0, -3, 2.4, '#ffd36a') + '</g>' : '');
  const drop = (x, y, s, i) => [0, 1, 2].map((k) => one(x, y, s, ring, { h: 0.4, d2: 7.5, w2: -(k * 2.5 + i * 1.1) }));
  scenes.push({ id: 121, name: 'אדוות', css: lin('180deg', '#1d5f74', '#174d66 40%', '#0d3550 75%', '#082a40'), layers: [
    full(D(radial('sk', [[0, '#ffd9b0', 0.55], [0.4, '#f2a98f', 0.18], [1, '#f2a98f', 0]])) + E(640, -10, 460, 150, 'url(#sk)')),
    full(D(grad('sh', [[0, '#9be3ef', 0], [0.5, '#9be3ef', 0.22], [1, '#9be3ef', 0]], 1, 0)) +
      [[40, 600, 60], [210, 760, 104], [80, 380, 150], [520, 980, 182], [150, 470, 236], [610, 900, 262]].map(([a, b, y]) => R(a, y, b - a, 1.3, 'url(#sh)')).join(''), 'k3-drift', 24),
    items([...drop(20, 42, 78, 0), ...drop(80, 30, 64, 1), ...drop(91, 74, 52, 2)], 'k3-ripple'),
    items([[20, 42], [80, 30], [91, 74]].map(([x, y], i) => one(x, y, 9, glow('#d8fbff', 0.8), { d2: 2.5, w2: -i * 1.1 })), 'k3-dropglow'),
    full(pad(120, 236, 44, 20, '#2f7a5f', true) + pad(190, 262, 30, -60, '#256b54', false) + pad(60, 268, 26, 140, '#2a7058', false) +
      pad(905, 214, 38, 200, '#2f7a5f', false) + pad(960, 250, 48, 80, '#2a7058', true) + pad(870, 270, 24, -20, '#256b54', false), 'k3-bob', 9),
    full(L('M1000 290Q996 220 1008 150M1014 290Q1018 230 1030 186M988 290Q980 250 968 214', '#0b2d33', 3) + P('M1008 150C1003 162 1003 178 1007 192C1012 180 1013 164 1008 150Z', '#5a3b2a') + P('M30 290Q34 236 22 196M44 290Q50 250 62 222', '#0b2d33', "stroke='#0b2d33' stroke-width='3' fill='none'") + P('M22 196C18 206 18 220 21 232C25 222 26 208 22 196Z', '#5a3b2a')),
    full(D(radial('v', [[0.55, '#04131f', 0], [1, '#04131f', 0.5]], " cx='.5' cy='.45' r='.75'")) + R(0, 0, W, H, 'url(#v)'))
  ]});

  // 122. A spectrum of rounded bars; two depths, one warm light behind.
  const bar = (top, bottom) => pic(20, 100, D(grad('b', [[0, top], [1, bottom]])) + R(2, 0, 16, 100, 'url(#b)', "rx='8'") + R(5, 3, 3, 30, '#fff', "rx='1.5' opacity='.35'"));
  const eqFront = [], eqBack = [];
  for (let i = 0; i < 24; i++) {
    const x = 4 + i * 4;
    const env = 0.35 + 0.65 * Math.pow(Math.sin(((x - 4) / 92) * Math.PI), 0.7) * (0.55 + 0.45 * Math.abs(Math.cos((x / 100) * Math.PI)));
    eqFront.push(one(x, 0, 5.2, bar('#ff8fb1', '#7b3fe4'), { h: f1(13 * env), d2: f1(0.55 + ((i * 7) % 9) * 0.09), w2: -f1(((i * 5) % 11) * 0.13) }));
    if (i % 2 === 0) eqBack.push(one(x + 2, 0, 7.5, bar('#62d8ff', '#3b2c9c'), { h: f1(10.5 * (1.1 - env * 0.4)), d2: f1(0.9 + ((i * 3) % 7) * 0.12), w2: -f1(((i * 3) % 8) * 0.17) }));
  }
  scenes.push({ id: 122, name: 'אקולייזר', css: rad('ellipse at 50% 108%', '#6a2a8a', '#2a1350 48%', '#120b2c 85%'), layers: [
    full(L('M0 58H1040M0 116H1040M0 174H1040M0 232H1040', '#8f7fd8', 1, "opacity='.08'") + D(radial('s', [[0, '#ff9ec4', 0.35], [1, '#ff9ec4', 0]])) + E(520, 290, 420, 170, 'url(#s)'), 'k3-breathe', 6),
    { kind: 'items', move: 'bar', child: 'k3-eq', items: eqBack, op: 0.45 },
    { kind: 'items', move: 'bar', child: 'k3-eq', items: eqFront },
    full(D(grad('fl', [[0, '#ffc0da', 0], [0.5, '#ffc0da', 0.9], [1, '#ffc0da', 0]], 1, 0)) + R(0, 288, W, 2, 'url(#fl)'))
  ]});

  // 123. One heartbeat travels across a quiet monitor grid.
  const beat = (x) => `L${x - 60} 150 C${x - 50} 150 ${x - 46} 138 ${x - 38} 138 S${x - 28} 150 ${x - 20} 150 L${x - 10} 150 L${x - 4} 162 L${x + 6} 44 L${x + 16} 196 L${x + 24} 150 L${x + 46} 150 C${x + 58} 150 ${x + 62} 128 ${x + 76} 128 S${x + 92} 150 ${x + 104} 150`;
  const ecg = `M0 150${beat(300)}${beat(820)}L1040 150`;
  scenes.push({ id: 123, name: 'דופק', css: rad('ellipse at 60% 50%', '#4b1027', '#2a0918 55%', '#14050d'), layers: [
    full(L(Array.from({ length: 27 }, (_, i) => `M${i * 40} 0V290`).join('') + Array.from({ length: 8 }, (_, i) => `M0 ${i * 40 + 5}H1040`).join(''), '#ff6b8f', 1, "opacity='.07'") +
      L(Array.from({ length: 27 }, (_, i) => `M${i * 40 + 20} 0V290`).join(''), '#ff6b8f', 0.5, "opacity='.04'")),
    B(band(1040, 290, L(ecg, '#ff5d86', 12, "opacity='.12'") + L(ecg, '#ff7d9f', 5, "opacity='.28'") + L(ecg, '#ffe1e9', 2)), 100, { dir: -1, dur: 6, mask: 'linear-gradient(90deg, transparent 2%, #000 22%, #000 70%, transparent 96%)' }),
    items([one(6, 80, 13, pic(60, 60, L('M30 50C10 36 4 26 4 18C4 10 10 5 17 5C23 5 27 9 30 14C33 9 37 5 43 5C50 5 56 10 56 18C56 26 50 36 30 50Z', '#ff8aa8', 3.5)), { d2: 1.6 })], 'k3-beat'),
    full(D(radial('v', [[0.5, '#0d0207', 0], [1, '#0d0207', 0.6]], " r='.8'")) + R(0, 0, W, H, 'url(#v)'))
  ]});

  // 124. Three silk ribbons that twist: width and light follow the same fold.
  const ribbon = (y0, amp, per, ph, w0, twist, light, dark, id) => {
    const top = [], bot = [], stops = [];
    for (let x = -20; x <= 1060; x += 10) {
      const t = x / 1040;
      const y = y0 + amp * Math.sin(t * per * 2 * Math.PI + ph);
      const c = Math.cos(t * twist * 2 * Math.PI + ph * 0.7);
      const w = 3 + w0 * Math.abs(c);
      top.push([x, y - w / 2]);
      bot.push([x, y + w / 2]);
    }
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const c = Math.abs(Math.cos(t * twist * 2 * Math.PI + ph * 0.7));
      stops.push([Math.round(t * 1000) / 1000, K.mix(dark, light, Math.pow(c, 0.8))]);
    }
    return D(`<linearGradient id='${id}' gradientUnits='userSpaceOnUse' x1='-20' y1='0' x2='1060' y2='0'>${K.stopsOf(stops)}</linearGradient>`) +
      P(smooth(top) + smooth(bot.slice().reverse()).replace('M', 'L') + 'Z', `url(#${id})`) + L(smooth(top), '#fff', 1, "opacity='.35'");
  };
  scenes.push({ id: 124, name: 'סרטי משי', css: lin('160deg', '#24133f', '#3d1f5e 45%', '#5b2a68 80%', '#6d3166'), layers: [
    full(ribbon(70, 26, 1.2, 0.4, 46, 2.2, '#c9b6ff', '#4a2f86', 'a'), 'k3-silk1', 17, { op: 0.75 }),
    full(ribbon(150, 34, 1, 2.2, 64, 1.7, '#ffd0c8', '#8a3b67', 'b'), 'k3-silk2', 21),
    full(ribbon(226, 22, 1.4, 4.1, 40, 2.6, '#ffe7b8', '#8f5a3a', 'c'), 'k3-silk1', 25, { delay: -9 }),
    full(D(radial('v', [[0.6, '#160b26', 0], [1, '#160b26', 0.45]], " r='.75'")) + R(0, 0, W, H, 'url(#v)'))
  ]});

  // 125. Cut-paper waves, each with its own soft shadow, at its own pace.
  const paper = (y, amp, per, color, ph) => {
    const d = sine(1040, y, amp, per, ph, 10);
    return band(1040, 290, P(d + 'L1040 290L0 290Z', '#5a1f3a', "opacity='.16' transform='translate(0 -7)'") + P(d + 'L1040 290L0 290Z', '#5a1f3a', "opacity='.1' transform='translate(0 -3)'") + P(d + 'L1040 290L0 290Z', color));
  };
  scenes.push({ id: 125, name: 'גלי נייר', css: lin('180deg', '#ffe9da', '#ffd3c0 55%', '#f9b8a6'), layers: [
    items([one(78, 30, 34, pic(100, 100, C(50, 50, 46, '#fff3e6') + C(50, 50, 46, 'none', "stroke='#ffd9c4' stroke-width='3'")))], 'k3-pin'),
    B(paper(120, 16, 2, '#fbc2ae', 0), 100, { dir: -1, dur: 120 }),
    B(paper(160, 18, 3, '#f5a092', 1.2), 100, { dir: 1, dur: 95 }),
    B(paper(198, 15, 2, '#e77d86', 2.4), 100, { dir: -1, dur: 70 }),
    B(paper(232, 13, 3, '#c85f7e', 0.7), 100, { dir: 1, dur: 55 }),
    B(paper(262, 10, 2, '#8e4672', 3.1), 100, { dir: -1, dur: 40 })
  ]});

  // 126. Planets on true ellipses around a breathing star.
  const planet = (a, b) => pic(40, 40, D(radial('p', [[0, a], [1, b]], " cx='.35' cy='.32' r='.75'")) + C(20, 20, 18, 'url(#p)'));
  const orbits = [[16, 22], [26, 34], [37, 46]]; // radii: cqw, cqh
  scenes.push({ id: 126, name: 'מסלולים', css: rad('circle at 72% 45%', '#3a2b70', '#17123a 42%', '#0a0a1d 80%'), layers: [
    full([[60, 40, 0.8], [140, 210, 0.6], [210, 90, 1], [330, 30, 0.7], [400, 160, 0.6], [470, 60, 0.9], [990, 250, 0.7], [1010, 50, 0.6], [560, 250, 0.6], [270, 260, 0.8]].map(([x, y, r]) => C(x, y, r, '#cfc8ff', "opacity='.6'")).join('')),
    full(orbits.map(([rx, ry]) => E(749, 130.5, f1(rx * 10.4), f1(ry * 2.9), 'none', "stroke='#a99cff' stroke-width='1' opacity='.28'")).join('')),
    items([one(72, 45, 44, glow('#ffd59a', 0.55), { d2: 5 }), one(72, 45, 11, pic(40, 40, D(radial('c', [[0, '#fff8e6'], [0.6, '#ffd99a'], [1, '#f39a52']])) + C(20, 20, 19, 'url(#c)')), { d2: 5 })], 'k3-breathe2'),
    items([one(72, 45, 6, planet('#bfe9ff', '#3c74c9'), { d2: 14 })], 'k3-orb1'),
    items([one(72, 45, 8.5, planet('#ffd1e4', '#a8487f'), { d2: 23, w2: -9 })], 'k3-orb2'),
    items([one(72, 45, 5, planet('#d7ffd9', '#3d9a77'), { d2: 34, w2: -20 })], 'k3-orb3')
  ]});

  // 127. Five sine lines, each with its own wavelength, drifting apart and together.
  const wline = (y, amp, per, color, w) => band(1040, 290, L(sine(1040, y, amp, per, 0, 6), color, w * 5, "opacity='.1'") + L(sine(1040, y, amp, per, 0, 6), color, w));
  scenes.push({ id: 127, name: 'גלי סינוס', css: rad('ellipse at 50% 40%', '#123349', '#0b2133 55%', '#06121e'), layers: [
    B(wline(130, 44, 2, '#5ee7ff', 1.6), 100, { dir: -1, dur: 26, mask: 'linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent)' }),
    B(wline(150, 34, 3, '#7c8cff', 1.4), 100, { dir: 1, dur: 34, mask: 'linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent)' }),
    B(wline(140, 56, 1, '#ff7ac8', 1.3), 100, { dir: -1, dur: 44, mask: 'linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent)' }),
    B(wline(160, 24, 4, '#7dffc4', 1.1), 100, { dir: 1, dur: 22, mask: 'linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent)', op: 0.8 }),
    B(wline(120, 30, 2, '#ffd27a', 1), 100, { dir: 1, dur: 52, mask: 'linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent)', op: 0.7 })
  ]});

  // 128. A radar sweep; contacts light up exactly when the beam passes them.
  const grid = (() => {
    let s = D(radial('rg', [[0, '#0f4a3f', 0.55], [1, '#0f4a3f', 0]])) + C(100, 100, 98, 'url(#rg)');
    s += [32, 56, 80, 98].map((r, i) => C(100, 100, r, 'none', `stroke='#5be3b2' stroke-width='${i === 3 ? 1.4 : 0.8}' opacity='${i === 3 ? 0.55 : 0.3}'`)).join('');
    s += L('M2 100H198M100 2V198M30.7 30.7L169.3 169.3M169.3 30.7L30.7 169.3', '#5be3b2', 0.6, "opacity='.18'");
    for (let a = 0; a < 360; a += 10) {
      const r = (a * Math.PI) / 180, k = a % 30 === 0 ? 90 : 94;
      s += L(`M${f1(100 + Math.cos(r) * k)} ${f1(100 + Math.sin(r) * k)}L${f1(100 + Math.cos(r) * 98)} ${f1(100 + Math.sin(r) * 98)}`, '#5be3b2', 0.8, "opacity='.5'");
    }
    return pic(200, 200, s);
  })();
  const sweep = (() => {
    let s = '';
    for (let i = 0; i < 18; i++) {
      const a0 = (-(i + 1) * 3 * Math.PI) / 180, a1 = (-i * 3 * Math.PI) / 180;
      s += P(`M100 100L${f1(100 + Math.cos(a0) * 98)} ${f1(100 + Math.sin(a0) * 98)}A98 98 0 0 1 ${f1(100 + Math.cos(a1) * 98)} ${f1(100 + Math.sin(a1) * 98)}Z`, '#5be3b2', `opacity='${f1((0.28 * (18 - i)) / 18 * 100) / 100}'`);
    }
    return pic(200, 200, s + L('M100 100H198', '#c9ffe9', 1.5));
  })();
  // contacts at an angle (0 = right, clockwise) and distance: each is a picture as big as the radar,
  // so it sits exactly on the grid; it flashes when the sweep (once in 6 s) reaches its angle
  const radarAt = (deg, dist) => {
    const r = (deg * Math.PI) / 180, x = f1(100 + Math.cos(r) * dist * 96), y = f1(100 + Math.sin(r) * dist * 96);
    const pic1 = pic(200, 200, D(radial('b', [[0, '#eafff5', 1], [0.3, '#7dffcb', 0.75], [1, '#7dffcb', 0]])) + C(x, y, 5, 'url(#b)') + C(x, y, 1.4, '#f2fff9'));
    return one(22, 50, 92, pic1, { d2: 6, w2: -f1(((360 - deg) / 360) * 6) });
  };
  scenes.push({ id: 128, name: 'מכ״ם', css: rad('ellipse at 22% 50%', '#0e3a33', '#071f1d 50%', '#031210'), layers: [
    full(L(sine(1040, 70, 10, 1.5, 0.3), '#3fbf8f', 1, "opacity='.12' transform='translate(0 0)'") + [0, 1, 2, 3, 4, 5].map((i) => L(smooth([[560 + i * 20, 290], [640 + i * 12, 220 - i * 14], [760 + i * 6, 190 - i * 18], [900, 160 - i * 16], [1040, 170 - i * 18]]), '#3fbf8f', 1, `opacity='${0.16 - i * 0.015}'`)).join('')),
    items([one(22, 50, 92, grid)], 'k3-pin'),
    { kind: 'round', bg: sweep, anim: 'spin', dur: 6, sz: '92cqh', at: '22% 50%' },
    items([[38, 0.62], [112, 0.38], [205, 0.75], [300, 0.5], [258, 0.88]].map(([a, d]) => radarAt(a, d)), 'k3-blip')
  ]});

  // 129. Memphis: a deliberate collage around a calm middle.
  const sq = (c) => pic(60, 60, L('M4 40L14 20L24 40L34 20L44 40L54 20', c, 6));
  const tri = (c) => pic(60, 60, P('M30 6L56 52H4Z', 'none', `stroke='${c}' stroke-width='6' stroke-linejoin='round'`));
  const half = (c) => pic(60, 40, P('M4 36A26 26 0 0 1 56 36Z', c));
  const dots = (c) => pic(60, 60, [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((k) => C(9 + k * 14, 9 + r * 14, 3.2, c)).join('')).join(''));
  const ringM = (c) => pic(60, 60, C(30, 30, 22, 'none', `stroke='${c}' stroke-width='7'`));
  const pill = (c) => pic(60, 30, R(3, 5, 54, 20, c, "rx='10'"));
  const plus = (c) => pic(40, 40, L('M20 6V34M6 20H34', c, 7));
  const M = ['#ff6f61', '#22b8a7', '#ffbf3c', '#29304d', '#a98cf0'];
  scenes.push({ id: 129, name: 'ממפיס', css: lin('180deg', '#fff6ea', '#fdebd8'), layers: [
    full(P('M0 0H260Q200 80 120 70T0 140Z', '#ffe0c8') + P('M1040 290H760Q830 220 920 230T1040 170Z', '#d9f2ee') + P('M1040 0V110Q980 60 900 70T790 0Z', '#efe6ff')),
    items([
      one(7, 26, 21.8, sq(M[0]), { d2: 7 }), one(17, 74, 18.8, tri(M[1]), { d2: 9, w2: -3 }), one(28, 18, 13.0, ringM(M[2]), { d2: 8, w2: -2 }),
      one(4, 78, 17.4, dots(M[3]), { d2: 11 }), one(34, 66, 10.2, plus(M[4]), { d2: 6, w2: -1 }), one(22, 46, 11.6, half(M[2]), { h: 0.67, d2: 10, w2: -4 }),
      one(66, 22, 13.0, pill(M[4]), { h: 0.5, d2: 8, w2: -2 }), one(76, 70, 21.8, ringM(M[0]), { d2: 10, w2: -5 }), one(86, 24, 20.3, sq(M[1]), { d2: 9, w2: -3 }),
      one(95, 60, 15.9, tri(M[3]), { d2: 12, w2: -6 }), one(70, 48, 10.2, plus(M[2]), { d2: 7, w2: -2 }), one(90, 86, 14.5, half(M[4]), { h: 0.67, d2: 9, w2: -1 }),
      one(60, 80, 14.5, dots(M[1]), { d2: 13, w2: -7 }), one(45, 14, 8.7, plus(M[0]), { d2: 6, w2: -3 })
    ], 'k3-float')
  ]});

  // 130. Soft color fields drifting into each other, like light through glass.
  const blob = (c, x, y, s) => rad(`circle at ${x}% ${y}%`, c, 'transparent ' + s + '%');
  const orb = pic(100, 100, D(radial('o', [[0, '#ffffff', 0.04], [0.8, '#ffffff', 0.1], [0.97, '#ffffff', 0.35], [1, '#ffffff', 0]], " cx='.5' cy='.5' r='.5'"), grad('rim', [[0, '#ffffff', 0.9], [0.5, '#ffffff', 0], [1, '#ffffff', 0.4]], 1, 1)) +
    C(50, 50, 49, 'url(#o)') + C(50, 50, 48, 'none', "stroke='url(#rim)' stroke-width='1.2'") + P('M24 30A30 30 0 0 1 46 17', 'none', "stroke='#fff' stroke-width='3' stroke-linecap='round' opacity='.7'"));
  scenes.push({ id: 130, name: 'מעבר צבעים', css: lin('120deg', '#5b3df5', '#c44ddb 50%', '#ff7a6b'), layers: [
    { kind: 'big', bg: blob('rgba(255, 196, 120, 0.85)', 30, 40, 42), anim: 'k3-blob1', dur: 19 },
    { kind: 'big', bg: blob('rgba(80, 200, 255, 0.75)', 70, 55, 40), anim: 'k3-blob2', dur: 23 },
    { kind: 'big', bg: blob('rgba(255, 90, 160, 0.7)', 50, 70, 38), anim: 'k3-blob3', dur: 29 },
    { kind: 'big', bg: blob('rgba(120, 90, 255, 0.65)', 60, 30, 36), anim: 'k3-blob1', dur: 31, delay: -12 },
    full(D(grad('gl', [[0, '#fff', 0.16], [0.5, '#fff', 0], [1, '#fff', 0.08]])) + R(0, 0, W, H, 'url(#gl)')),
    items([one(16, 38, 46, orb, { d2: 13 }), one(84, 64, 62, orb, { d2: 17, w2: -6 }), one(63, 24, 24, orb, { d2: 11, w2: -3 }), one(36, 80, 18, orb, { d2: 9, w2: -5 })], 'k3-glass')
  ]});

  // 171. White light enters a glass prism and leaves as a spectrum.
  const spectrum = ['#ff4d5e', '#ff8a3d', '#ffd23f', '#5ee07a', '#3fc5ff', '#4f6bff', '#9b5cff'];
  const fan = spectrum.map((c, i) => P(`M452 ${f1(118 + i * 3)}L1060 ${f1(70 + i * 30)}L1060 ${f1(70 + (i + 1) * 30)}L452 ${f1(121 + i * 3)}Z`, c, "opacity='.42'")).join('');
  scenes.push({ id: 171, name: 'פריזמה', css: rad('ellipse at 40% 45%', '#1d2036', '#10121f 55%', '#07080f'), layers: [
    full(D(grad('beam', [[0, '#ffffff', 0], [0.6, '#ffffff', 0.55], [1, '#ffffff', 0.9]], 1, 0)) + P('M-20 168L362 128L364 134L-20 182Z', 'url(#beam)') + P('M-20 160L362 125L366 138L-20 190Z', '#fff', "opacity='.06'"), 'k3-breathe', 5),
    full(fan + spectrum.map((c, i) => L(`M452 ${f1(119.5 + i * 3)}L1060 ${f1(85 + i * 30)}`, c, 1, "opacity='.6'")).join(''), 'k3-shimmer', 7),
    full(D(grad('gp', [[0, '#e9f2ff', 0.55], [0.5, '#9fb6e8', 0.18], [1, '#5d6aa8', 0.4]], 1, 1), grad('ge', [[0, '#ffffff', 0.9], [1, '#ffffff', 0.2]])) +
      P('M410 40L500 196H320Z', 'url(#gp)') + P('M410 40L500 196H320Z', 'none', "stroke='url(#ge)' stroke-width='2'") + P('M410 40L432 78L352 196H320Z', '#fff', "opacity='.12'") + L('M414 52L488 186', '#fff', 1, "opacity='.35'")),
    items([one(35.2, 44.6, 8, glow('#ffffff', 0.7), { d2: 5 }), one(43.4, 41.4, 7, glow('#fff1d6', 0.55), { d2: 5, w2: -2 })], 'k3-breathe2')
  ]});

  // 172. Long-exposure light trails over a city at dusk.
  const trail = (y, amp, per, colA, colB, n) => {
    const d = sine(1040, y, amp, per, 0, 10), d2 = sine(1040, y + 5, amp, per, 0, 10);
    let lights = '';
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) * 1040) / n, yy = y + 5 + amp * Math.sin((x / 1040) * per * 2 * Math.PI);
      lights += C(f1(x), f1(yy), 5, colA, "opacity='.25'") + C(f1(x), f1(yy), 2, colB);
    }
    return band(1040, 290, L(d, colA, 8, "opacity='.16'") + L(d, colA, 2.2, "opacity='.75'") + L(d, colB, 0.8, "opacity='.9'") + L(d2, colA, 1.2, "opacity='.45'") + lights);
  };
  const city = (() => {
    let s = '';
    const r = K.rng(172);
    let x = 0;
    while (x < 1040) {
      const w = 26 + r() * 46, h = 40 + r() * 110;
      s += R(f1(x), f1(290 - h), f1(w - 3), f1(h), '#141a35');
      for (let yy = 290 - h + 8; yy < 282; yy += 11) for (let xx = x + 6; xx < x + w - 9; xx += 9) if (r() < 0.22) s += R(f1(xx), f1(yy), 3, 4, '#f2c27a', `opacity='${f1(0.3 + r() * 0.5)}'`);
      x += w;
    }
    return s;
  })();
  scenes.push({ id: 172, name: 'שבילי אור', css: lin('180deg', '#1b1e46', '#3e2c62 50%', '#8a4a6c 78%', '#2a2244'), layers: [
    full(city, 'k3-drift', 60, { op: 0.9 }),
    B(trail(176, 26, 1, '#ff5a6e', '#ffd0d6', 3), 100, { dir: -1, dur: 9 }),
    B(trail(206, 20, 2, '#ffcf73', '#fff6dd', 4), 100, { dir: 1, dur: 7 }),
    B(trail(238, 14, 1, '#ff7a59', '#ffe1c9', 2), 100, { dir: -1, dur: 6 }),
    full(D(grad('fg', [[0, '#1b1e46', 0], [1, '#120f26', 0.75]])) + R(0, 200, W, 90, 'url(#fg)'))
  ]});

  // 173. A field of points forming one wave that rolls through space.
  const dotWave = (() => {
    let s = '';
    for (let row = 0; row < 9; row++) {
      const z = row / 8; // 0 far .. 1 near
      const yBase = 120 + z * 150, sp = 26, r = 0.9 + z * 2.2;
      for (let x = 0; x < 1040; x += sp) {
        const h = Math.sin((x / 1040) * 4 * Math.PI + row * 0.55) * (10 + z * 26);
        const c = K.mix('#3fd2ff', '#ff5fb3', (Math.sin((x / 1040) * 4 * Math.PI + row * 0.55) + 1) / 2);
        s += C(x + (row % 2) * 13, f1(yBase - h), f1(r), c, `opacity='${f1(0.35 + z * 0.6)}'`);
      }
    }
    return band(1040, 290, s);
  })();
  scenes.push({ id: 173, name: 'גל נקודות', css: rad('ellipse at 50% 0%', '#1d2a63', '#0c1236 55%', '#060920'), layers: [
    full([[120, 40], [300, 70], [520, 30], [700, 60], [880, 36]].map(([x, y]) => C(x, y, 0.8, '#9fb4ff', "opacity='.5'")).join('')),
    B(dotWave, 100, { dir: -1, dur: 16 }),
    full(D(grad('h', [[0, '#060920', 0.85], [0.35, '#060920', 0]])) + R(0, 0, W, H, 'url(#h)'))
  ]});

  // 174. A pendulum wave: each length swings at its own period, patterns form and dissolve.
  const pend = (len) => pic(30, 30 * len, L(`M15 0V${f1(30 * len - 14)}`, '#c9d6d3', 1, "opacity='.65'") +
    D(radial('ball', [[0, '#fff6dc'], [0.4, '#e9bd62'], [1, '#7a4f16']], " cx='.36' cy='.3' r='.8'")) + C(15, f1(30 * len - 13), 12.5, 'url(#ball)') + C(11, f1(30 * len - 17), 2.6, '#fff', "opacity='.7'"));
  const pends = [];
  for (let i = 0; i < 15; i++) {
    const len = 4.2 + i * 0.19; // picture height / width
    const s = 8.5; // width in cqh: picture height = s * len
    const period = 60 / (34 + i); // seconds
    pends.push(one(f1(22 + i * 4), f1(8 + (s * len) / 2), s, pend(len), { h: f1(len), d2: f1(period / 2) }));
  }
  scenes.push({ id: 174, name: 'מטוטלות', css: rad('ellipse at 50% 20%', '#1f5452', '#123a3b 55%', '#0a2526'), layers: [
    full(R(180, 18, 680, 6, '#2c5e5c', "rx='3'") + R(180, 18, 680, 2, '#5f9a92', "rx='1'") + D(radial('sh', [[0, '#e2b45a', 0.1], [1, '#e2b45a', 0]])) + E(520, 230, 360, 70, 'url(#sh)')),
    items(pends, 'k3-swing')
  ]});

  // 175. A kaleidoscope: two jewel-toned mandalas turning against each other.
  const mandala = (n, r0, r1, colors, line) => {
    let s = '';
    for (let i = 0; i < n; i++) {
      const a = (i * 360) / n;
      s += `<g transform='rotate(${f1(a)} 100 100)'>` + P(`M100 ${100 - r0}C${100 + r1 * 0.32} ${100 - r0 - r1 * 0.3} ${100 + r1 * 0.22} ${100 - r1} 100 ${100 - r1}C${100 - r1 * 0.22} ${100 - r1} ${100 - r1 * 0.32} ${100 - r0 - r1 * 0.3} 100 ${100 - r0}Z`, colors[i % colors.length], `stroke='${line}' stroke-width='.8' opacity='.9'`) + '</g>';
    }
    return s;
  };
  const m1 = pic(200, 200, mandala(12, 20, 92, ['#1fa79a', '#2c5aa0'], '#f0c86a') + C(100, 100, 30, 'none', "stroke='#f0c86a' stroke-width='1.2'") + mandala(12, 32, 60, ['#e05a7a', '#f39a4a'], '#ffe2a0'));
  const m2 = pic(200, 200, mandala(16, 54, 98, ['#7a4fd0', '#1a8fbf'], '#e9c77a') + mandala(8, 6, 34, ['#ffd06a', '#ff7a8a'], '#fff1c4') + C(100, 100, 5, '#fff1c4'));
  scenes.push({ id: 175, name: 'קליידוסקופ', css: rad('ellipse at 78% 50%', '#3a1f56', '#1d1233 50%', '#0e0a1c'), layers: [
    { kind: 'round', bg: m2, anim: 'spin', dur: 90, sz: '190cqh', at: '80% 50%', op: 0.55 },
    { kind: 'round', bg: m1, anim: 'k3-spinr', dur: 60, sz: '120cqh', at: '80% 50%' },
    full(D(grad('fade', [[0, '#0e0a1c', 0.9], [0.45, '#0e0a1c', 0.2], [1, '#0e0a1c', 0]], 1, 0)) + R(0, 0, W, H, 'url(#fade)'))
  ]});

  return scenes;
})());
  }, 'anim3');

  // ====================================================== anim4: יוקרה
  A.register(ids([131,140], [176,180]), function (K) {
    return more(K, (function () {
  const { pic, stretch, lin, rad, grad, radial, one } = K;
  const W = 1040, H = 290;
  const f1 = (n) => Math.round(n * 10) / 10;
  const P = (d, f, e = '') => `<path d='${d}' fill='${f}' ${e}/>`;
  const L = (d, c, w = 1, e = '') => P(d, 'none', `stroke='${c}' stroke-width='${w}' stroke-linecap='round' stroke-linejoin='round' ${e}`);
  const C = (x, y, r, f, e = '') => `<circle cx='${f1(x)}' cy='${f1(y)}' r='${f1(r)}' fill='${f}' ${e}/>`;
  const E = (x, y, rx, ry, f, e = '') => `<ellipse cx='${f1(x)}' cy='${f1(y)}' rx='${f1(rx)}' ry='${f1(ry)}' fill='${f}' ${e}/>`;
  const R = (x, y, w, h, f, e = '') => `<rect x='${f1(x)}' y='${f1(y)}' width='${f1(w)}' height='${f1(h)}' fill='${f}' ${e}/>`;
  const D = (...s) => `<defs>${s.join('')}</defs>`;
  const poly = (pts, f, e = '') => P('M' + pts.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z', f, e);
  const full = (s, anim = 'none', dur = 30, more = {}) => ({ kind: 'full', bg: stretch(W, H, s), anim, dur, ...more });
  const items = (list, child, more = {}) => ({ kind: 'items', move: 'stay', child, items: list, ...more });
  const sheen = (dur, a = 0.45, deg = 105) => ({ kind: 'wide', bg: lin(deg + 'deg', 'transparent 42%', `rgba(255,255,255,${a}) 50%`, 'transparent 58%'), anim: 'sheen', dur });
  const smooth = (pts) => {
    let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
    }
    return d;
  };
  // a point on the same curve, t in 0..1
  const along = (pts, t) => {
    const n = pts.length - 1, u = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(u), s = u - i;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
    const k = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * s + (2 * a - 5 * b + 4 * c - d) * s * s + (-a + 3 * b - 3 * c + d) * s * s * s);
    return [k(p0[0], p1[0], p2[0], p3[0]), k(p0[1], p1[1], p2[1], p3[1])];
  };
  const glint = (c = '#fff6d8', core = '#ffffff') => pic(40, 40, D(radial('g', [[0, c, 0.55], [1, c, 0]])) + C(20, 20, 13, 'url(#g)') +
    P('M20 2C21 15 25 19 38 20C25 21 21 25 20 38C19 25 15 21 2 20C15 19 19 15 20 2Z', core));
  const scenes = [];

  // 131. A single sweep of gold dust across black velvet.
  const dustPath = [[-30, 262], [150, 214], [330, 186], [520, 140], [720, 112], [900, 102], [1070, 70]];
  const dust = (seed, n, spread) => {
    const r = K.rng(seed);
    let s = '';
    for (let i = 0; i < n; i++) {
      const t = r(), [x, y] = along(dustPath, t);
      const g = (r() + r() + r() - 1.5) * spread * (0.6 + 0.8 * Math.sin(t * Math.PI));
      const size = Math.max(0.35, 1.9 - Math.abs(g) / spread * 1.6) * (0.5 + r());
      s += C(x + (r() - 0.5) * 30, y + g, size, K.mix('#b88232', '#fff3c9', r()), `opacity='${f1(0.45 + r() * 0.55)}'`);
    }
    return s;
  };
  scenes.push({ id: 131, name: 'נצנוצי זהב', css: rad('ellipse at 45% 70%', '#2a2131', '#141019 55%', '#09070c'), layers: [
    full(L(smooth(dustPath), '#c99a4a', 60, "opacity='.05'") + L(smooth(dustPath), '#e8c27a', 26, "opacity='.07'") + L(smooth(dustPath), '#ffe3a3', 8, "opacity='.1'")),
    full(dust(131, 300, 34), 'k4-tw', 7),
    full(dust(1311, 220, 22), 'k4-tw', 9, { delay: -4.5 }),
    items([0.14, 0.3, 0.47, 0.62, 0.78, 0.9].map((t, i) => { const [x, y] = along(dustPath, t); return one(f1(x / 10.4), f1(y / 2.9 + (i % 2 ? 4 : -5)), 7 + (i % 3) * 2.5, glint(), { d2: 2.6 + i * 0.4, w2: -i * 0.9 }); }), 'k4-glint'),
    full([[80, 60, 22], [260, 40, 14], [960, 200, 26], [700, 250, 16]].map(([x, y, r]) => C(x, y, r, 'none', "stroke='#e0b768' stroke-width='1.2' opacity='.16'") + C(x, y, r, '#e0b768', "opacity='.05'")).join(''), 'k4-drift', 26)
  ]});

  // 132. Crumpled holographic foil; the colors slide under a passing light.
  const facets = (() => {
    const r = K.rng(132), cols = 14, rows = 5, pts = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) pts.push([i * (W / cols) + (i && i < cols ? (r() - 0.5) * 50 : 0), j * (H / rows) + (j && j < rows ? (r() - 0.5) * 36 : 0)]);
    const at = (i, j) => pts[j * (cols + 1) + i];
    let s = '';
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), flip = (i + j) % 2;
      const t1 = flip ? [a, b, c] : [a, b, d], t2 = flip ? [a, c, d] : [b, c, d];
      s += poly(t1, '#ffffff', `opacity='${f1(r() * 0.22 * 100) / 100}'`) + poly(t2, '#3a2a6a', `opacity='${f1(r() * 0.12 * 100) / 100}'`);
    }
    return s + L(pts.map((p, k) => (k % (cols + 1) ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1])).join(''), '#ffffff', 0.7, "opacity='.35'");
  })();
  scenes.push({ id: 132, name: 'הולוגרמה', css: lin('115deg', '#b9c4f2', '#e7bdf2 30%', '#b3eadf 55%', '#efe2b0 80%', '#e9b8d4'), layers: [
    { kind: 'big', bg: 'repeating-linear-gradient(115deg, #ffc4ec 0%, #c3cdff 8%, #a9f3e6 16%, #fff0a8 24%, #ffc4ec 32%)', anim: 'k4-holo', dur: 14, op: 0.55 },
    full(facets),
    sheen(8, 0.55),
    items([[12, 30, 8], [34, 70, 6], [69, 24, 7], [90, 62, 9], [56, 52, 5]].map(([x, y, s], i) => one(x, y, s, glint('#ffffff', '#ffffff'), { d2: 2.2 + i * 0.5, w2: -i * 1.3 })), 'k4-glint')
  ]});

  // 133. A blossoming branch at dusk; petals fall slowly through the scene.
  const blossom = (x, y, r, rot, c1, c2) => `<g transform='translate(${f1(x)} ${f1(y)}) rotate(${rot})'>` +
    [0, 72, 144, 216, 288].map((a) => P(`M0 0C${f1(-r * 0.55)} ${f1(-r * 0.3)} ${f1(-r * 0.6)} ${f1(-r * 0.95)} ${f1(-r * 0.14)} ${f1(-r)}L0 ${f1(-r * 0.86)}L${f1(r * 0.14)} ${f1(-r)}C${f1(r * 0.6)} ${f1(-r * 0.95)} ${f1(r * 0.55)} ${f1(-r * 0.3)} 0 0Z`, `url(#${c1})`, `transform='rotate(${a})'`)).join('') +
    C(0, 0, r * 0.22, c2) + [0, 60, 120, 180, 240, 300].map((a) => L(`M0 0L0 ${f1(-r * 0.42)}`, '#c75a7a', 0.8, `transform='rotate(${a})'`) + C(0, -r * 0.44, 1.1, '#f1b94f', `transform='rotate(${a})'`)).join('') + '</g>';
  const branchDefs = D(radial('pk', [[0, '#fff4f6'], [0.55, '#ffd3df'], [1, '#f19ab4']], " cx='.5' cy='.9' r='.9'"), radial('pk2', [[0, '#ffe9ee'], [0.6, '#f8b9cb'], [1, '#e07f9f']], " cx='.5' cy='.9' r='.9'"));
  const twig = (d, w) => L(d, '#3d2328', w) + L(d, '#6b3f43', w * 0.35, "opacity='.6' transform='translate(-1 -1)'");
  const branch = branchDefs +
    twig('M-20 18C80 30 150 26 230 52S360 70 430 62', 7) + twig('M120 30C150 60 160 90 200 104', 3.5) + twig('M250 56C270 30 300 22 330 20', 3) + twig('M330 66C350 90 380 100 410 98', 2.5) +
    [[230, 52, 16, 10], [196, 104, 14, 40], [330, 20, 12, 5], [410, 98, 12, 30], [428, 62, 13, 18], [160, 86, 11, 50], [292, 28, 10, 20], [80, 30, 13, 0], [372, 70, 11, 12], [258, 70, 9, 60]].map(([x, y, r, a], i) => blossom(x, y, r, a, i % 2 ? 'pk' : 'pk2', '#f7d36a')).join('') +
    [[140, 42], [312, 50], [214, 84], [392, 82]].map(([x, y]) => E(x, y, 4, 5.5, '#f6c2d1')).join('');
  const petal = (a, b) => pic(30, 30, D(grad('p', [[0, a], [1, b]], 1, 1)) + P('M15 3C24 6 27 17 15 27C3 17 6 6 15 3Z', 'url(#p)') + L('M15 6V22', '#ffffff', 0.7, "opacity='.5'"));
  scenes.push({ id: 133, name: 'עלי כותרת', css: lin('180deg', '#c98aa6', '#e5a9b6 45%', '#f3c8c0 80%', '#f0c3bb'), layers: [
    full(C(700, 120, 46, '#fde6d6', "opacity='.8'") + P('M0 210Q150 170 300 196T610 186 860 168 1040 190V290H0Z', '#d79aae', "opacity='.75'") + P('M0 236Q170 208 360 230T720 222 1040 226V290H0Z', '#c4839c', "opacity='.85'") + P('M0 262Q200 244 420 262T820 256 1040 260V290H0Z', '#ad6f8a')),
    full(branch, 'k4-branch', 12),
    full(`<g transform='translate(1040 0) scale(-.8 .8)'>` + branchDefs + twig('M-20 28C60 36 120 30 190 50', 5) + [[190, 50, 14, 20], [120, 34, 12, 0], [60, 38, 10, 40]].map(([x, y, r, a], i) => blossom(x, y, r, a, i % 2 ? 'pk' : 'pk2', '#f7d36a')).join('') + '</g>', 'k4-branchr', 14, { delay: -5 }),
    { kind: 'items', move: 'fall', child: 'k4-petal', items: [[8, 7, 15], [19, 5, 18], [31, 6, 14], [42, 4, 17], [55, 6, 16], [63, 5, 19], [74, 7, 15], [86, 5, 17], [94, 6, 14], [26, 4, 20], [48, 5, 21], [81, 4, 22]].map(([x, s, d], i) => one(x, 0, s, petal(i % 2 ? '#ffe3ea' : '#ffd0dc', i % 2 ? '#f39bb5' : '#e98aa8'), { d, w: -f1((i * 7.3) % d), d2: 2.4 + (i % 4) * 0.5, w2: -i * 0.7 })) }
  ]});

  // 134. Liquid chrome: two polished waves reflect a bright horizon.
  const brushed = (() => {
    const r = K.rng(134);
    let s = '';
    for (let i = 0; i < 150; i++) {
      const y = f1(r() * H), x = f1(r() * W * 0.8), w = f1(80 + r() * 400);
      s += R(x - 100, y, w, 0.6, r() < 0.5 ? '#ffffff' : '#000000', `opacity='${f1((0.03 + r() * 0.07) * 100) / 100}'`);
    }
    return s;
  })();
  const chromeWave = (y0, amp, ph, th, id) => {
    const top = [], bot = [];
    for (let x = -20; x <= 1060; x += 20) {
      const t = x / 1040;
      top.push([x, y0 + amp * Math.sin(t * 2 * Math.PI * 1.1 + ph)]);
      bot.push([x, y0 + th + amp * 0.8 * Math.sin(t * 2 * Math.PI * 1.1 + ph + 0.5)]);
    }
    return D(grad(id, [[0, '#1d2127'], [0.3, '#7d8792'], [0.47, '#f4f8fb'], [0.53, '#3b434c'], [0.75, '#a9b3bd'], [1, '#2a2f36']])) +
      P(smooth(top) + smooth(bot.slice().reverse()).replace('M', 'L') + 'Z', `url(#${id})`) + L(smooth(top), '#ffffff', 1.1, "opacity='.8'");
  };
  scenes.push({ id: 134, name: 'כרום', css: lin('180deg', '#20242a', '#4a525c 38%', '#b9c2cc 50%', '#4b535d 60%', '#1d2126'), layers: [
    full(brushed),
    full(chromeWave(70, 26, 0.4, 54, 'w1'), 'k4-chrome', 18, { op: 0.9 }),
    full(chromeWave(170, 30, 2.6, 70, 'w2'), 'k4-chrome2', 22),
    sheen(9, 0.5, 100),
    items([[22, 30, 8], [61, 50, 10], [83, 22, 7], [40, 64, 6]].map(([x, y, s], i) => one(x, y, s, glint('#ffffff', '#ffffff'), { d2: 3 + i * 0.6, w2: -i * 1.4 })), 'k4-glint')
  ]});

  // 135. A brilliant-cut diamond with fire, beside a small companion.
  const diamond = (() => {
    const G = Array.from({ length: 9 }, (_, i) => [10 + i * 22.5, 62]), T = Array.from({ length: 5 }, (_, i) => [60 + i * 20, 22]), cul = [100, 166];
    const crown = ['#e9f5ff', '#a9cff2', '#ffffff', '#cfe6fb', '#86b6e6', '#f4faff', '#b9daf7', '#6e9fd6', '#dcefff', '#9cc6ef', '#ffffff', '#7fb0e3'];
    const pav = ['#5c8ccc', '#c7e2fb', '#3f6fae', '#9fc8f1', '#2f5996', '#e1f1ff', '#4b7cbc', '#86b4e6'];
    let s = '', k = 0;
    for (let j = 0; j < 4; j++) {
      s += poly([G[2 * j], G[2 * j + 1], T[j]], crown[k++ % 12]) + poly([T[j], T[j + 1], G[2 * j + 1]], crown[k++ % 12]) + poly([G[2 * j + 1], G[2 * j + 2], T[j + 1]], crown[k++ % 12]);
    }
    for (let i = 0; i < 8; i++) {
      const m = [(G[i][0] + G[i + 1][0]) / 2, 62];
      s += poly([G[i], m, cul], pav[i]) + poly([m, G[i + 1], cul], K.mix(pav[i], '#ffffff', 0.25));
    }
    s += L('M10 62H190M60 22H140', '#ffffff', 1.2, "opacity='.9'") + L(G.map((g, i) => `M${g[0]} 62L100 166`).join(''), '#ffffff', 0.5, "opacity='.45'");
    s += poly([[62, 26], [74, 26], [52, 58], [40, 58]], '#ffffff', "opacity='.6'") + poly([[100, 70], [108, 70], [102, 140]], '#ffffff', "opacity='.45'");
    s += [['#ff7b9c', 120, 80], ['#ffd36b', 140, 72], ['#7be3ff', 70, 90], ['#b28bff', 132, 98]].map(([c, x, y]) => poly([[x, y], [x + 6, y + 4], [x + 2, y + 12]], c, "opacity='.75'")).join('');
    return pic(200, 170, D(radial('h', [[0, '#bfe0ff', 0.35], [1, '#bfe0ff', 0]])) + E(100, 90, 98, 84, 'url(#h)') + s);
  })();
  const argyle = (() => {
    let s = '';
    for (let x = -260; x < 1300; x += 104) s += L(`M${x} 0L${x + 290} 290M${x + 290} 0L${x} 290`, '#8fb4e6', 0.6, "opacity='.07'");
    return s;
  })();
  scenes.push({ id: 135, name: 'יהלומים', css: rad('ellipse at 74% 42%', '#20406a', '#11223f 48%', '#080f1e'), layers: [
    full(argyle),
    items([one(76, 46, 76, diamond, { h: 0.85, d2: 7 })], 'k4-gem'),
    items([one(18, 34, 32, diamond, { h: 0.85, d2: 9, w2: -4 }), one(34, 76, 18, diamond, { h: 0.85, d2: 8, w2: -2 })], 'k4-gem', { op: 0.85 }),
    items([[70, 26, 12], [83, 33, 9], [77, 63, 7], [14, 26, 8], [22, 40, 6], [88, 52, 6]].map(([x, y, s], i) => one(x, y, s, glint('#e5f3ff', '#ffffff'), { d2: 2.1 + i * 0.45, w2: -i * 0.8 })), 'k4-glint')
  ]});

  // 136. Folds of black silk with two gold threads.
  const folds = (() => {
    let s = '';
    const n = 7;
    for (let i = n - 1; i >= 0; i--) {
      const y0 = -30 + i * 52, top = [], bot = [];
      for (let x = -40; x <= 1080; x += 40) {
        const t = x / 1040;
        top.push([x, y0 + 26 * Math.sin(t * Math.PI * 1.6 + i * 0.7) + t * 40]);
        bot.push([x, y0 + 70 + 30 * Math.sin(t * Math.PI * 1.6 + i * 0.7 + 0.6) + t * 40]);
      }
      s += D(grad('f' + i, [[0, '#08080b'], [0.42, K.mix('#1a1a22', '#4a4a58', (i % 3) / 2)], [0.55, '#5c5c6a'], [0.7, '#15151b'], [1, '#060608']])) +
        P(smooth(top) + smooth(bot.slice().reverse()).replace('M', 'L') + 'Z', `url(#f${i})`);
    }
    return s;
  })();
  const thread = (pts) => D(grad('th', [[0, '#8a5a1e'], [0.3, '#f3d28a'], [0.55, '#b98232'], [0.8, '#ffe7ad'], [1, '#8a5a1e']], 1, 0)) + L(smooth(pts), '#e9c070', 6, "opacity='.12'") + L(smooth(pts), 'url(#th)', 1.6);
  scenes.push({ id: 136, name: 'משי שחור וזהב', css: '#08080b', layers: [
    full(folds, 'k4-silk', 20),
    full(thread([[-20, 120], [180, 90], [400, 140], [620, 96], [840, 128], [1060, 84]]) + thread([[-20, 210], [200, 186], [420, 226], [640, 190], [860, 214], [1060, 176]]).replace(/id='th'/, "id='th2'").replace(/url\(#th\)/, 'url(#th2)'), 'k4-silk', 20),
    sheen(11, 0.12, 110),
    items([[17, 32, 7], [60, 33, 6], [81, 44, 8], [39, 71, 6]].map(([x, y, s], i) => one(x, y, s, glint(), { d2: 2.8 + i * 0.5, w2: -i * 1.1 })), 'k4-glint')
  ]});

  // 137. White marble with soft gray and gold veins.
  const vein = (seed, x0, y0, len, dir, wobble) => {
    const r = K.rng(seed), pts = [[x0, y0]];
    let a = dir;
    for (let i = 0; i < len; i++) {
      a += (r() - 0.5) * wobble;
      const p = pts[pts.length - 1];
      pts.push([p[0] + Math.cos(a) * 64, p[1] + Math.sin(a) * 64]);
    }
    return pts;
  };
  const taper = (pts, c, w, op) => {
    const n = pts.length;
    return L(smooth(pts), c, w * 0.4, `opacity='${op}'`) + L(smooth(pts.slice(Math.floor(n * 0.2), Math.ceil(n * 0.8))), c, w * 0.75, `opacity='${op}'`) + L(smooth(pts.slice(Math.floor(n * 0.38), Math.ceil(n * 0.62))), c, w, `opacity='${op}'`);
  };
  const marble = (() => {
    let s = '';
    [[1, -40, 70, 19, 0.12, 0.42], [3, 560, 310, 9, -1.05, 0.4], [5, -40, 250, 18, -0.2, 0.38]].forEach(([sd, x, y, n, d, wb]) => {
      const v = vein(sd * 11, x, y, n, d, wb);
      s += taper(v, '#a9a7ad', 46, 0.05) + taper(v, '#9c9aa2', 22, 0.07) + taper(v, '#8c8b94', 7, 0.16) + taper(v, '#76767f', 1.8, 0.5);
    });
    [[6, 120, 300, 6, -1.0, 0.35], [7, 430, -30, 6, 1.25, 0.35], [8, 820, 300, 6, -1.7, 0.35], [9, 1080, 120, 7, 2.95, 0.3]].forEach(([sd, x, y, n, d, wb]) => { const v = vein(sd * 11, x, y, n, d, wb); s += taper(v, '#9c9aa2', 10, 0.06) + taper(v, '#85848d', 1.2, 0.4); });
    return s;
  })();
  const goldVeins = (() => {
    const v1 = vein(121, -30, 200, 18, -0.16, 0.36), v2 = vein(133, 990, -30, 6, 1.95, 0.35);
    return D(grad('gv', [[0, '#a8742a'], [0.35, '#f1cf86'], [0.6, '#b9883a'], [1, '#e8c27a']], 1, 0)) + taper(v1, '#d8ad5e', 12, 0.12) + taper(v1, 'url(#gv)', 3.2, 1) + taper(v2, 'url(#gv)', 2.4, 1);
  })();
  scenes.push({ id: 137, name: 'שיש', css: lin('135deg', '#f7f5f1', '#ebe8e2 45%', '#f6f3ee 70%', '#e9e5de'), layers: [
    full(marble),
    full(goldVeins),
    full(D(grad('gl', [[0, '#ffffff', 0], [0.5, '#ffffff', 0.5], [1, '#ffffff', 0]], 1, 0)) + R(0, 0, W, H, 'url(#gl)', "opacity='.4'"), 'k4-breathe', 9),
    sheen(10, 0.6, 115)
  ]});

  // 138. Art deco: gold fans at the sides and a stepped sunburst arch in the middle.
  const fanTile = (() => {
    const fan = (cx, cy) => {
      let s = C(cx, cy, 40, '#0e2724') + C(cx, cy, 39, 'none', "stroke='#d8b062' stroke-width='1.6'") + C(cx, cy, 29, 'none', "stroke='#d8b062' stroke-width='.9'") + C(cx, cy, 19, 'none', "stroke='#d8b062' stroke-width='.9'") + C(cx, cy, 6, '#d8b062');
      for (let a = 195; a <= 345; a += 15) { const r = (a * Math.PI) / 180; s += L(`M${f1(cx + Math.cos(r) * 8)} ${f1(cy + Math.sin(r) * 8)}L${f1(cx + Math.cos(r) * 38)} ${f1(cy + Math.sin(r) * 38)}`, '#d8b062', 0.7, "opacity='.75'"); }
      return s;
    };
    return K.svgUrl(fan(40, 0) + fan(0, 20) + fan(80, 20) + fan(40, 40) + fan(0, 60) + fan(80, 60), 80, 40);
  })();
  const deco = (() => {
    let s = D(grad('dg', [[0, '#f6dc98'], [0.5, '#c99645'], [1, '#f1d38a']], 1, 0), radial('sun', [[0, '#f8e2a4', 0.5], [1, '#f8e2a4', 0]]));
    s += P('M380 290V120L420 120L420 90L460 90L460 60L580 60L580 90L620 90L620 120L660 120V290Z', '#0b201e') + E(520, 150, 150, 120, 'url(#sun)');
    for (let a = 190; a <= 350; a += 8) { const r = (a * Math.PI) / 180; s += L(`M520 210L${f1(520 + Math.cos(r) * 170)} ${f1(210 + Math.sin(r) * 170)}`, 'url(#dg)', a % 16 ? 0.8 : 1.6, "opacity='.7'"); }
    s += P('M380 290V120L420 120L420 90L460 90L460 60L580 60L580 90L620 90L620 120L660 120V290', 'none', "stroke='url(#dg)' stroke-width='3'") +
      P('M396 290V134L434 134L434 104L474 104L474 74L566 74L566 104L606 104L606 134L644 134V290', 'none', "stroke='url(#dg)' stroke-width='1.2'") +
      C(520, 210, 26, '#0b201e', "stroke='url(#dg)' stroke-width='2'") + C(520, 210, 15, 'none', "stroke='url(#dg)' stroke-width='1'");
    return s;
  })();
  scenes.push({ id: 138, name: 'ארט דקו', css: lin('180deg', '#123430', '#0c2422 60%', '#081a18'), layers: [
    { kind: 'tile', bg: fanTile, size: [52, 26], anim: 'none', mask: 'linear-gradient(90deg, #000 0%, #000 22%, transparent 36%, transparent 64%, #000 78%, #000 100%)' },
    full(deco, 'k4-breathe', 7),
    full(D(radial('cut', [[0.45, '#081a18', 0], [1, '#081a18', 0.65]], " r='.7'")) + R(0, 0, W, H, 'url(#cut)')),
    sheen(9, 0.35, 100)
  ]});

  // 139. Pearl strands draped across plum velvet.
  const strand = (x0, x1, y0, sag, r) => {
    const n = Math.round((x1 - x0) / (r * 2.15));
    let s = '';
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + sag * 4 * t * (1 - t);
      s += E(x + 1.5, y + r * 0.9, r * 0.9, r * 0.35, '#0b0610', "opacity='.35'") + C(x, y, r, 'url(#pl)') + C(x - r * 0.35, y - r * 0.38, r * 0.22, '#ffffff', "opacity='.85'");
    }
    return s;
  };
  const pearls = D(radial('pl', [[0, '#ffffff'], [0.35, '#f6efe8'], [0.75, '#d9c9c4'], [0.92, '#b59faa'], [1, '#e9dfe6']], " cx='.38' cy='.34' r='.72'"));
  scenes.push({ id: 139, name: 'פנינים', css: rad('ellipse at 50% 30%', '#45304a', '#26192e 60%', '#150d1b'), layers: [
    full(P('M0 0Q260 120 520 40T1040 60V0Z', '#ffffff', "opacity='.03'") + P('M0 290Q300 170 620 250T1040 200V290Z', '#000000', "opacity='.18'")),
    full(pearls + strand(-20, 460, 10, 120, 7) + strand(560, 1060, 6, 110, 7), 'k4-pearl', 11),
    full(pearls + strand(-20, 380, -6, 170, 5.2) + strand(660, 1060, -8, 150, 5.2), 'k4-pearl', 13, { delay: -6, op: 0.9 }),
    items([[80, 72, 9], [90, 80, 6], [14, 82, 7]].map(([x, y, s], i) => one(x, y, s, pic(40, 40, pearls + C(20, 20, 17, 'url(#pl)') + C(14, 13, 4, '#fff', "opacity='.85'")), { d2: 6 + i, w2: -i * 2 })), 'k4-bob'),
    items([[23, 44, 6], [71, 40, 5], [50, 33, 5]].map(([x, y, s], i) => one(x, y, s, glint('#fff4fb', '#ffffff'), { d2: 3 + i * 0.6, w2: -i * 1.2 })), 'k4-glint')
  ]});

  // 140. Two flutes of champagne; bubbles rise inside and drift beyond.
  const flute = (x, top, h, lean) => {
    const w = 26, bowl = h * 0.58, stem = h * 0.34;
    const b = `M${x - w} ${top}C${x - w} ${top + bowl * 0.7} ${x - w * 0.55} ${top + bowl} ${x} ${top + bowl}C${x + w * 0.55} ${top + bowl} ${x + w} ${top + bowl * 0.7} ${x + w} ${top}Z`;
    const liq = `M${x - w + 1.5} ${top + 22}C${x - w + 1.5} ${top + bowl * 0.7} ${x - w * 0.55} ${top + bowl - 2} ${x} ${top + bowl - 2}C${x + w * 0.55} ${top + bowl - 2} ${x + w - 1.5} ${top + bowl * 0.7} ${x + w - 1.5} ${top + 22}Z`;
    return `<g transform='rotate(${lean} ${x} ${top + h})'>` + P(liq, 'url(#liq)') + E(x, top + 22, w - 1.5, 4, '#fff3c2', "opacity='.85'") + P(b, 'url(#glass)') + P(b, 'none', "stroke='#fff7dd' stroke-width='1.4' opacity='.7'") +
      L(`M${x - w + 6} ${top + 10}C${x - w + 6} ${top + bowl * 0.6} ${x - w * 0.4} ${top + bowl * 0.85} ${x - 4} ${top + bowl * 0.92}`, '#ffffff', 2.2, "opacity='.55'") +
      R(x - 2, top + bowl, 4, stem, 'url(#glass)') + L(`M${x} ${top + bowl}V${top + bowl + stem}`, '#fff7dd', 1, "opacity='.6'") + E(x, top + h, 24, 5, 'url(#glass)', "stroke='#fff7dd' stroke-width='1' stroke-opacity='.6'") + '</g>';
  };
  const bub = pic(20, 20, C(10, 10, 8, 'none', "stroke='#fff6d4' stroke-width='1.6'") + C(7.5, 7.5, 2, '#ffffff', "opacity='.8'"));
  scenes.push({ id: 140, name: 'שמפניה', css: rad('ellipse at 76% 40%', '#6b4a1e', '#3a2810 50%', '#1a1108'), layers: [
    full([[120, 80, 46, '#f2c46a'], [260, 200, 30, '#e8b55a'], [420, 60, 22, '#f6d58c'], [560, 170, 38, '#d9a04a'], [960, 230, 28, '#f2c46a']].map(([x, y, r, c]) => C(x, y, r, c, "opacity='.1'") + C(x, y, r, 'none', `stroke='${c}' stroke-width='1' opacity='.22'`)).join(''), 'k4-drift', 30),
    { kind: 'items', move: 'rise', child: 'k4-sway', items: [[6, 3, 16], [14, 2, 19], [23, 3.5, 14], [31, 2, 21], [44, 2.5, 18], [58, 2, 20], [66, 3, 15], [93, 2.5, 17], [97, 2, 22]].map(([x, s, d], i) => one(x, 0, s, bub, { d, w: -f1((i * 5.7) % d), d2: 2.5 + (i % 3), w2: -i })), op: 0.7 },
    full(D(grad('liq', [[0, '#ffe39a'], [0.6, '#e8b04c'], [1, '#c98a2c']]), grad('glass', [[0, '#ffffff', 0.22], [0.5, '#ffffff', 0.08], [1, '#ffffff', 0.2]], 1, 0)) + flute(770, 40, 220, -7) + flute(856, 52, 214, 8)),
    items([[72.6, 0.4], [73.4, 0.9], [71.8, 1.6], [72.9, 2.3], [83.4, 0.3], [84.4, 1.1], [83, 1.8], [84, 2.6], [72.4, 3], [83.6, 3.3]].map(([x, w], i) => one(x, 50 - (i % 3) * 3, 1.8, bub, { d2: 3.4, w2: -w })), 'k4-fizz')
  ]});

  // 176. A watch movement: meshing gears, a beating balance wheel, ruby jewels.
  const gear = (teeth, rim, spokes, c1, c2, phase = 0) => {
    const pts = [];
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * 2 * Math.PI + phase, da = Math.PI / teeth;
      [[a - da * 0.55, 80], [a - da * 0.32, 97], [a + da * 0.32, 97], [a + da * 0.55, 80]].forEach(([b, r]) => pts.push([100 + Math.cos(b) * r, 100 + Math.sin(b) * r]));
    }
    let s = D(radial('gm', [[0, c1], [0.85, c2], [1, K.mix(c2, '#000000', 0.25)]])) + poly(pts, 'url(#gm)') + C(100, 100, rim, '#0d1424') + C(100, 100, rim, 'none', `stroke='${c2}' stroke-width='2'`);
    for (let i = 0; i < spokes; i++) s += P('M95 100L97 22H103L105 100Z', `url(#gm)`, `transform='rotate(${(i * 360) / spokes} 100 100)'`);
    return pic(200, 200, s + C(100, 100, 18, 'url(#gm)') + C(100, 100, 8, '#b3122e') + C(97, 97, 2.5, '#ff8fa0'));
  };
  const balance = pic(200, 200, D(radial('bm', [[0, '#f4d793'], [1, '#b0812f']])) + C(100, 100, 92, 'none', "stroke='url(#bm)' stroke-width='9'") +
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => C(100 + Math.cos(i * Math.PI / 4) * 92, 100 + Math.sin(i * Math.PI / 4) * 92, 5, '#d9b064')).join('') +
    L('M100 12V188M12 100H188', 'url(#bm)', 5) + C(100, 100, 14, 'url(#bm)') + C(100, 100, 6, '#b3122e'));
  const plate = (() => {
    let s = D(grad('br', [[0, '#d5dbe2'], [0.5, '#8b96a5'], [1, '#c6cdd6']], 1, 1));
    const cock = 'M381 88Q396 78 411 92Q396 128 362 158Q344 176 340 200Q338 236 300 236Q270 234 272 206Q274 182 300 176Q330 168 381 88Z';
    const plate2 = 'M890 290Q894 220 950 196Q1010 172 1060 190V290Z';
    s += `<clipPath id='ck'><path d='${plate2}'/></clipPath>` + P(plate2, 'url(#br)');
    let perl = '';
    for (let y = 70; y < 300; y += 16) for (let x = 260; x < 1070; x += 16) if (x < 420 || x > 880) perl += C(x + ((y / 16) % 2) * 8, y, 9, 'none', "stroke='#ffffff' stroke-width='.6' opacity='.22'");
    s += `<g clip-path='url(#ck)'>${perl}</g>` + P(plate2, 'none', "stroke='#eef2f6' stroke-width='1.6' opacity='.8'");
    s += [[950, 238], [1012, 214]].map(([x, y]) => C(x, y, 7, '#1f3f8f') + L(`M${x - 5} ${y}H${x + 5}`, '#8fb0ff', 1.6)).join('');
    s += [[986, 262]].map(([x, y]) => C(x, y, 10, '#d9b064') + C(x, y, 6, '#b3122e') + C(x - 2, y - 2, 2, '#ff9fae')).join('');
    return s;
  })();
  const geneva = (() => {
    let s = '';
    for (let i = -6; i < 22; i++) s += P(`M${i * 60} 290Q${i * 60 + 80} 145 ${i * 60 + 40} 0H${i * 60 + 70}Q${i * 60 + 110} 145 ${i * 60 + 30} 290Z`, '#ffffff', `opacity='${i % 2 ? 0.025 : 0.05}'`);
    return s;
  })();
  scenes.push({ id: 176, name: 'מנגנון שעון', css: rad('ellipse at 60% 40%', '#24304a', '#151d30 55%', '#0b101c'), layers: [
    full(geneva),
    { kind: 'round', bg: gear(30, 66, 5, '#f2d48c', '#b8862f'), anim: 'spin', dur: 90, sz: '120cqh', at: '12% 92%', op: 0.9 },
    { kind: 'round', bg: gear(24, 58, 4, '#f6dc9c', '#c2903a'), anim: 'spin', dur: 40, sz: '60cqh', at: '80% 26%' },
    { kind: 'round', bg: gear(12, 30, 3, '#e8c97e', '#a87a2a', Math.PI / 12), anim: 'k4-spinr', dur: 20, sz: '30cqh', at: '80% 65.8%' },
    { kind: 'round', bg: balance, anim: 'k4-balance', dur: 0.9, sz: '46cqh', at: '38% 36%' },
    full(plate)
  ]});

  // 177. A velvet stage: the spotlight lands where the profile picture sits.
  const curtain = (() => {
    const n = 9, inner = (y) => (y < 190 ? 270 - (y / 190) * 172 : 98 + ((y - 190) / 100) * 86);
    let s = '';
    for (let i = 0; i < n; i++) {
      const a = [], b = [];
      for (let y = -10; y <= 300; y += 20) {
        const ix = inner(Math.min(290, Math.max(0, y)));
        a.push([-14 + (ix + 14) * (i / n), y]);
        b.push([-14 + (ix + 14) * ((i + 1) / n), y]);
      }
      s += P(smooth(a) + smooth(b.slice().reverse()).replace('M', 'L') + 'Z', 'url(#fold)');
    }
    s += P('M84 178C96 172 112 176 116 188C112 200 96 204 84 198Z', '#d9ac54') + L('M100 186C104 198 102 214 96 226', '#d9ac54', 3) + P('M90 224H104L110 262H84Z', 'url(#tas)') + L('M88 232H106M86 244H108', '#8f6522', 1);
    return D(grad('fold', [[0, '#3c0710'], [0.35, '#9e1f33'], [0.55, '#c43a4c'], [0.8, '#6d0f1e'], [1, '#33050d']], 1, 0), grad('tas', [[0, '#f4d58a'], [1, '#a87a2a']])) + s;
  })();
  const valance = (() => {
    let s = D(grad('val', [[0, '#5d0b18'], [0.6, '#a92538'], [1, '#6a0e1c']])) + R(0, 0, W, 22, '#4a0812');
    for (let i = 0; i < 6; i++) {
      const x = i * (W / 6), w = W / 6;
      s += P(`M${f1(x)} 14Q${f1(x + w / 2)} 74 ${f1(x + w)} 14Z`, 'url(#val)') + L(`M${f1(x)} 14Q${f1(x + w / 2)} 74 ${f1(x + w)} 14`, '#d9ac54', 2.4);
      for (let k = 1; k < 12; k++) { const t = k / 12, xx = x + w * t, yy = 14 + 60 * 2 * t * (1 - t) * 1; s += L(`M${f1(xx)} ${f1(yy)}v7`, '#c89a46', 1.4, "opacity='.9'"); }
    }
    return s + L('M0 15H1040', '#d9ac54', 2);
  })();
  const motes = pic(20, 20, C(10, 10, 2, '#fff3d0', "opacity='.9'") + C(10, 10, 6, '#fff3d0', "opacity='.15'"));
  scenes.push({ id: 177, name: 'וילון תיאטרון', css: lin('180deg', '#140609', '#1d0a0f 70%', '#2a1210'), layers: [
    full(P('M0 250H1040V290H0Z', '#3a2214') + L('M0 250H1040', '#7a4a28', 1.5) + L('M120 290L300 250M330 290L410 250M520 290V250M710 290L630 250M920 290L740 250', '#2a180e', 1.2) + E(520, 268, 150, 22, '#ffe6b0', "opacity='.25'")),
    full(D(grad('cone', [[0, '#fff1c8', 0.05], [1, '#fff1c8', 0.3]])) + P('M480 0H560L700 270H340Z', 'url(#cone)'), 'k4-breathe', 6),
    items([[46, 40], [52, 62], [57, 30], [44, 78], [55, 84], [49, 22], [60, 70]].map(([x, y], i) => one(x, y, 2.6, motes, { d2: 5 + i * 0.7, w2: -i * 1.3 })), 'k4-mote'),
    full(curtain, 'k4-curtl', 9),
    full(`<g transform='translate(1040 0) scale(-1 1)'>${curtain}</g>`, 'k4-curtr', 10),
    full(valance)
  ]});

  // 178. Crystal chandeliers glowing in a paneled ballroom.
  const chandelier = (() => {
    const drop = (x, y, s = 1) => `<g transform='translate(${f1(x)} ${f1(y)}) scale(${s})'>` + P('M0 0C3 4 4 8 0 13C-4 8 -3 4 0 0Z', 'url(#cr)') + L('M0 -4V0', '#d9b064', 0.6) + '</g>';
    let s = D(grad('cr', [[0, '#ffffff'], [0.5, '#cfe4f5'], [1, '#8fb3d6']], 1, 1), grad('gb', [[0, '#f6dc9c'], [1, '#a87a2a']]), radial('fl', [[0, '#ffe6a6', 0.7], [1, '#ffe6a6', 0]]));
    s += L('M100 0V54', '#c99a46', 1.6) + E(100, 62, 20, 9, 'url(#gb)') + P('M86 64Q100 98 114 64Z', 'url(#gb)');
    const arms = [26, 52, 78, 122, 148, 174];
    arms.forEach((x) => { s += L(`M100 70Q${f1((x + 100) / 2)} ${x === 78 || x === 122 ? 104 : 112} ${x} 94`, 'url(#gb)', 2.4); });
    arms.forEach((x) => { s += C(x, 80, 16, 'url(#fl)') + R(x - 3, 82, 6, 12, '#f6efe0') + P(`M${x} 72C${x + 3} 76 ${x + 3} 80 ${x} 82C${x - 3} 80 ${x - 3} 76 ${x} 72Z`, '#ffd77a') + E(x, 95, 7, 2.5, 'url(#gb)'); });
    for (let k = 0; k < arms.length - 1; k++) {
      const a = arms[k], b = arms[k + 1];
      for (let j = 1; j < 6; j++) { const t = j / 6, x = a + (b - a) * t, y = 97 + 16 * 4 * t * (1 - t); s += drop(x, y, 0.8); }
    }
    [[100, 104, 1.5], [88, 110, 1.1], [112, 110, 1.1], [100, 128, 1.8], [80, 124, 0.9], [120, 124, 0.9], [100, 156, 1.4]].forEach(([x, y, sc]) => { s += drop(x, y, sc); });
    return pic(200, 200, s);
  })();
  const chGlints = (set) => pic(200, 200, set.map(([x, y, r]) => P(`M${x} ${y - r}C${x + 0.6} ${y - 0.6} ${x + 0.6} ${y - 0.6} ${x + r} ${y}C${x + 0.6} ${y + 0.6} ${x + 0.6} ${y + 0.6} ${x} ${y + r}C${x - 0.6} ${y + 0.6} ${x - 0.6} ${y + 0.6} ${x - r} ${y}C${x - 0.6} ${y - 0.6} ${x - 0.6} ${y - 0.6} ${x} ${y - r}Z`, '#ffffff')).join(''));
  const panels = (() => {
    let s = R(0, 196, W, 3, '#c99a46', "opacity='.55'") + R(0, 0, W, H, 'none');
    for (let i = 0; i < 6; i++) {
      const x = 22 + i * 172;
      s += R(x, 212, 150, 64, 'none', "stroke='#c99a46' stroke-width='1.4' opacity='.45'") + R(x + 8, 220, 134, 48, 'none', "stroke='#c99a46' stroke-width='.7' opacity='.35'");
      s += R(x, 30, 150, 150, 'none', "stroke='#c99a46' stroke-width='1' opacity='.18'");
    }
    return s;
  })();
  scenes.push({ id: 178, name: 'נברשת קריסטל', css: rad('ellipse at 28% 30%', '#6a2a3c', '#3a1424 50%', '#1e0a14'), layers: [
    full(panels + D(radial('wg', [[0, '#ffcf8a', 0.32], [1, '#ffcf8a', 0]])) + E(290, 90, 260, 140, 'url(#wg)') + E(770, 60, 170, 90, 'url(#wg)', "opacity='.6'")),
    items([one(76, 31, 62, chandelier, { d2: 9, w2: -3 })], 'k4-chand', { op: 0.75 }),
    items([one(76, 31, 62, chGlints([[100, 128, 4], [52, 94, 3], [148, 100, 3]]), { d2: 9, w2: -3 })], 'k4-chandgl', { op: 0.75 }),
    items([one(27, 47, 94, chandelier, { d2: 8 })], 'k4-chand'),
    items([one(27, 47, 94, chGlints([[100, 104, 5], [80, 124, 3.5], [148, 102, 3.5], [40, 104, 3]]), { d2: 8 })], 'k4-chandgl'),
    items([one(27, 47, 94, chGlints([[100, 156, 4.5], [112, 110, 3.5], [66, 104, 3.5], [160, 104, 3]]), { d2: 8 })], 'k4-chandgl2')
  ]});

  // 179. A fan of peacock feathers, swaying from both lower corners.
  const feather = (ang, len) => {
    const r = K.rng(Math.round(ang * 10 + 400));
    let s = D(grad('ra', [[0, '#c8a24c'], [1, '#f2dd9a']]), radial('e1', [[0, '#0a1d5c'], [0.45, '#1d4fb0'], [0.62, '#139b9a'], [0.78, '#b58a3a'], [0.9, '#3d8f4a'], [1, '#3d8f4a', 0]]));
    let barbs = '';
    for (let i = 0; i < 46; i++) {
      const t = 0.12 + (i / 46) * 0.82, y = 200 - len * t, w = 14 + 22 * Math.sin(t * Math.PI * 0.9);
      const c = K.mix('#2f7a52', '#a2c25a', r());
      barbs += L(`M100 ${f1(y)}Q${f1(100 - w * 0.6)} ${f1(y - 8)} ${f1(100 - w)} ${f1(y - 18 - r() * 6)}M100 ${f1(y)}Q${f1(100 + w * 0.6)} ${f1(y - 8)} ${f1(100 + w)} ${f1(y - 18 - r() * 6)}`, c, 0.7, "opacity='.75'");
    }
    const ey = 200 - len * 0.86;
    s += barbs + L(`M100 200V${f1(200 - len * 0.96)}`, 'url(#ra)', 1.4) + E(100, ey, 20, 26, 'url(#e1)') + E(100, ey + 3, 7, 9, '#0a1d5c') + E(98, ey - 2, 2.2, 3, '#7fd4ff', "opacity='.6'");
    return pic(400, 200, `<g transform='translate(100 0) rotate(${ang} 100 200)'>${s}</g>`);
  };
  const fan = [];
  [-72, -55, -39, -23, -8].forEach((a, i) => fan.push(one(93, 50, 260, feather(a, 186 - (i % 2) * 14), { h: 0.5, d2: 7 + i * 0.6, w2: -i * 1.5 })));
  [68, 50, 33, 17].forEach((a, i) => fan.push(one(7, 54, 244, feather(a, 184 - (i % 2) * 14), { h: 0.5, d2: 7.5 + i * 0.6, w2: -i * 1.7 - 2 })));
  scenes.push({ id: 179, name: 'נוצות טווס', css: rad('ellipse at 50% 35%', '#0f4a52', '#0a2f3a 55%', '#061a22'), layers: [
    full(D(radial('gl', [[0, '#d8b562', 0.16], [1, '#d8b562', 0]])) + E(520, 110, 380, 120, 'url(#gl)')),
    items(fan, 'k4-feather'),
    items([[38, 30, 6], [62, 24, 5], [50, 52, 4]].map(([x, y, s], i) => one(x, y, s, glint(), { d2: 3 + i * 0.6, w2: -i * 1.2 })), 'k4-glint')
  ]});

  // 180. Blue and white porcelain: peonies, vines and swallows painted in cobalt.
  const peony = (cx, cy, R0) => {
    let s = '';
    [[1, 9, '#1c3b8a'], [0.72, 8, '#2a55ad'], [0.46, 7, '#4a79cc']].forEach(([k, n, c], ring) => {
      const r = R0 * k;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 360 + ring * 17;
        s += P(`M0 0C${f1(-r * 0.55)} ${f1(-r * 0.2)} ${f1(-r * 0.62)} ${f1(-r * 0.92)} ${f1(-r * 0.25)} ${f1(-r)}Q0 ${f1(-r * 0.86)} ${f1(r * 0.25)} ${f1(-r)}C${f1(r * 0.62)} ${f1(-r * 0.92)} ${f1(r * 0.55)} ${f1(-r * 0.2)} 0 0Z`, c, `transform='translate(${cx} ${cy}) rotate(${f1(a)})' stroke='#f4f1ea' stroke-width='1'`);
      }
    });
    return s + C(cx, cy, R0 * 0.14, '#f4f1ea') + C(cx, cy, R0 * 0.07, '#1c3b8a');
  };
  const leaf = (x, y, s, a) => `<g transform='translate(${x} ${y}) rotate(${a}) scale(${s})'>` + P('M0 0C10 -10 30 -10 44 0C30 10 10 10 0 0Z', '#2a55ad', "stroke='#f4f1ea' stroke-width='.8'") + L('M2 0H40', '#f4f1ea', 0.8) + '</g>';
  const porcelain = L('M-10 150C80 120 140 170 200 140S320 90 400 120 520 100 600 116 760 160 850 130 990 120 1050 140', '#2a55ad', 2.4) +
    L('M400 120C410 96 440 92 446 108C450 120 436 124 432 116M760 150C770 174 800 176 804 160C806 150 794 148 790 156', '#2a55ad', 1.6) +
    [[100, 136, 0.9, -30], [300, 112, 0.8, 200], [520, 98, 0.7, -20], [640, 118, 0.75, 160], [940, 124, 0.8, -40], [160, 160, 0.7, 30], [870, 140, 0.7, 210]].map((a) => leaf(...a)).join('') +
    peony(170, 120, 52) + peony(880, 110, 58) + peony(560, 96, 26) + peony(320, 160, 22);
  const border = (() => {
    let s = R(0, 0, W, 26, '#1c3b8a') + R(0, 268, W, 22, '#1c3b8a') + L('M0 30H1040M0 264H1040', '#1c3b8a', 1.2);
    for (let x = 0; x < W; x += 26) s += P(`M${x + 4} 20V6H${x + 20}V16H${x + 10}V11H${x + 15}`, 'none', "stroke='#f4f1ea' stroke-width='1.6'");
    for (let x = 0; x < W; x += 40) s += L(`M${x} 284Q${x + 10} 272 ${x + 20} 280T${x + 40} 280`, '#f4f1ea', 1.4);
    return s;
  })();
  const swallow = pic(60, 30, P('M30 16C24 8 12 4 2 6C12 9 20 13 26 19L18 28L30 21L42 28L34 19C40 13 48 9 58 6C48 4 36 8 30 16Z', '#1c3b8a'));
  scenes.push({ id: 180, name: 'פורצלן', css: rad('ellipse at 50% 40%', '#fbfaf6', '#f1eee6 70%', '#e6e1d6'), layers: [
    full(porcelain),
    { kind: 'items', move: 'crossr', child: 'k4-flap', items: [[0, 40, 7, 26], [0, 56, 5, 30], [0, 36, 4.5, 34]].map(([x, y, s, d], i) => one(x, y, s, swallow, { h: 0.5, d, w: -f1(i * 9), d2: 0.5, w2: -i * 0.2 })) },
    full(border),
    sheen(10, 0.55, 112)
  ]});

  return scenes;
})());
  }, 'anim4');

  // ====================================================== anim5: טבע
  A.register(ids([141,150], [182,185]), function (K) {
    return more(K, (function () {
  const { pic, stretch, lin, rad, grad, band, B, one } = K;
  const P = (d, fill, extra = '') => `<path d='${d}' fill='${fill}' ${extra}/>`;
  const S = (d, color, width = 1, extra = '') => P(d, 'none', `stroke='${color}' stroke-width='${width}' stroke-linecap='round' stroke-linejoin='round' ${extra}`);
  const E = (x,y,rx,ry,c,extra='') => `<ellipse cx='${x}' cy='${y}' rx='${rx}' ry='${ry}' fill='${c}' ${extra}/>`;
  const C = (x,y,r,c,extra='') => E(x,y,r,r,c,extra);
  const G = (body,x=0,y=0,s=1,rot=0) => `<g transform='translate(${x} ${y}) scale(${s}) rotate(${rot})'>${body}</g>`;
  const defs = (...g) => `<defs>${g.join('')}</defs>`;
  const gradient = (id,a,b) => grad(id,[[0,a],[1,b]]);
  const full = (body,more={}) => ({kind:'full',bg:stretch(800,224,body),...more});
  const items = (child,arr,more={}) => ({kind:'items',move:'stay',child,items:arr,...more});
  const obj = (x,y,s,img,d2=9,w2=0,h=1) => one(x,y,s,img,{d2,w2,h});
  const scene = (id,name,css,layers) => ({id,name,css,layers});
  const sun = (x,y,r,color) => C(x,y,r,color);
  const birds = (color,coords) => coords.map(([x,y,s])=>G(S('M-9 2Q-4 -4 0 0Q4 -4 9 2',color,1.4),x,y,s)).join('');
  const cloud = (x,y,s,color) => G(P('M-70 9Q-73 1 -59 -2Q-54 -19 -37 -13Q-29 -33 -10 -26Q5 -37 21 -19Q41 -25 49 -9Q74 -10 78 9Z',color),x,y,s);
  const leaf = (color,vein='#f5cf8e') => P('M0 0C-23 -10 -25 -38 -5 -56C15 -47 23 -17 0 0Z',color)+S('M0 0L-5 -48M-2 -22L-14 -35M-3 -31L7 -43',vein,1.1,`opacity='.55'`);
  const maple = (color) => P('M0 24L-3 6L-20 9L-16 -1L-27 -12L-11 -14L-13 -30L-3 -22L4 -41L12 -23L23 -29L22 -13L36 -10L24 0L27 10L9 6L4 24Z',color)+S('M2 23L5 -29M4 0L-17 -9M5 0L24 -9', '#ffe0a1',1.2,`opacity='.65'`);
  function pine(x,y,h,c,snow) {
    let b=S('M0 0V-100',c,3);
    for(let i=0;i<7;i++) {
      const yy=-94+i*12, w=7+i*3.4;
      b+=P(`M0 ${yy-10}Q${w*.45} ${yy+1} ${w} ${yy+10}L${w*.44} ${yy+7}L${w*.69} ${yy+14}Q0 ${yy+8} ${-w} ${yy+12}Q${-w*.46} ${yy+1} 0 ${yy-10}Z`,c);
      if(snow) b+=P(`M0 ${yy-10}Q${w*.25} ${yy-1} ${w*.72} ${yy+6}L${w*.3} ${yy+3}L${w*.45} ${yy+7}L0 ${yy+3}L${-w*.8} ${yy+8}Q${-w*.3} ${yy-1} 0 ${yy-10}Z`,snow);
    }
    return G(b,x,y,h/100);
  }
  const forest = (points,y,c,snow) => points.map(([x,h])=>pine(x,y,h,c,snow)).join('');
  const ripple = (color) => pic(140,40,E(70,20,65,14,'none',`stroke='${color}' stroke-width='1.2'`)+E(70,20,48,9,'none',`stroke='${color}' stroke-width='.6'`));
  const fish = (a,b) => pic(100,44,P('M15 22Q42 -2 76 15L96 7L90 22L96 36L75 29Q43 48 15 22Z',a)+P('M21 20Q43 5 72 18Q43 13 21 20Z',b)+P('M43 12L57 2L62 14M42 31L55 40L60 30',b)+C(24,20,1.5,'#173f45'));
  const kelp = (x,y,h,c,light) => {
    let b=S('M0 0C-18 -32 14 -62 -3 -100',c,3);
    b+=P('M-2 -14Q-33 -13 -34 -44Q-12 -43 -2 -14M0 -34Q30 -34 26 -66Q8 -59 0 -34M-4 -53Q-30 -48 -27 -85Q-8 -78 -4 -53M-2 -73Q19 -73 15 -105Q1 -96 -2 -73',c);
    b+=S('M-3 -16L-28 -38M1 -36L22 -60M-5 -57L-22 -79',light,.8);
    return G(b,x,y,h/100);
  };
  const scenes=[];

  // 141 — Wide, open swell; four periodic hand-drawn water planes.
  const wave = (a,b,phase=0) => band(800,116,defs(gradient('w',a,b))+P('M0 25C100 5 135 5 200 25S335 45 400 25S535 5 600 25S735 45 800 25V116H0Z','url(#w)')+S('M0 25C100 5 135 5 200 25S335 45 400 25S535 5 600 25S735 45 800 25','#c3eee5',1.1,`opacity='.7'`)+S(`M${40+phase} 47q55 -10 101 -2m78 24q66 10 106 0m122 -32q45 -5 76 0m100 24q40 6 73 1`,'#afdcd7',1,`opacity='.3'`));
  scenes.push(scene(141,'גלי ים',lin('180deg','#447d95','#b9d6d2 55%','#5ba4b2 56%','#184d6e'),[
    full(sun(580,77,22,'#efe5b9')+cloud(240,54,.72,'#c5dad8')+cloud(675,43,.45,'#9abdc4')+birds('#3e6a7a',[[110,70,.8],[138,62,.6],[165,70,.55]])),
    B(wave('#87c9c8','#498eaa'),48,{dir:-1,dur:150}),
    B(wave('#46a8b4','#226c91',30),38,{dir:1,dur:105}),
    B(wave('#227f99','#164c70',75),25,{dir:-1,dur:78}),
    B(wave('#175b79','#113e5a',10),12,{dir:1,dur:62})
  ]));

  // 142 — A copper canopy frames a river winding into the light.
  const autumn=defs(gradient('a','#bd8056','#754237'))+
    P('M0 110Q100 57 220 111Q316 70 450 108Q619 61 800 97V224H0Z','#be9b72')+
    P('M0 139Q176 87 327 144Q455 96 594 130Q716 100 800 131V224H0Z','#9d694d')+
    P('M800 150Q588 128 483 152Q337 174 301 224H658Q516 196 575 171Q640 151 800 163Z','#d7bc8b')+
    P('M0 149Q159 125 311 164Q225 193 207 224H0Z','url(#a)')+
    P('M800 169Q665 150 600 180Q567 200 718 224H800Z','#704436')+
    S('M800 156Q642 148 555 166M422 189Q382 204 382 213','#f1d6a3',1.5)+
    P('M0 224V0H32L25 55L78 84L137 59L87 95L160 114L92 109L33 87L45 224Z','#523b31')+
    S('M20 48Q93 44 157 13M81 42L110 0M85 86L161 82','#523b31',8)+
    [[-6,34,1.4,60],[62,30,1.2,80],[116,18,1,100],[144,54,.9,130],[176,21,.85,110],[55,89,1,150],[108,84,.85,130],[13,103,1.2,60]].map(([x,y,s,r],i)=>G(maple(['#a34d35','#c0753c','#d99c51'][i%3]),x,y,s,r)).join('');
  scenes.push(scene(142,'עלי שלכת',lin('180deg','#8b7767','#e8c997 65%','#b58b58'),[
    full(autumn),
    items('k5-leaf',[obj(27,32,9,pic(80,80,G(maple('#d79b53'),37,45,1,-30)),12,-3),obj(75,42,7,pic(80,80,G(maple('#ae5a3b'),37,45,1,35)),15,-8),obj(63,68,5,pic(80,80,G(maple('#d59a52'),37,45,1,90)),13,-4)])
  ]));

  // 143 — Engraved sand contours sit beneath a long sunlit knife edge.
  let sand=defs(gradient('d1','#d49b6c','#c17b55'),gradient('d2','#b36a4c','#8f4e40'),gradient('d3','#895043','#5b3835'))+
    sun(570,60,22,'#f2d8a0')+
    P('M0 128Q155 83 308 116Q501 145 665 92Q751 72 800 89V224H0Z','url(#d1)')+
    P('M0 171Q140 175 278 111Q374 138 492 156Q640 195 800 131V224H0Z','url(#d2)')+
    P('M0 171Q147 172 278 111Q233 157 231 224H0Z','#e5b382')+
    S('M0 171Q140 175 278 111Q374 138 492 156','#f3cea0',1.3)+
    P('M260 224Q476 163 626 157Q699 161 800 193V224Z','url(#d3)')+
    S('M260 224Q476 163 626 157Q699 161 800 193','#d39b75',1.2);
  for(let i=0;i<10;i++) sand+=S(`M${-40+i*7} ${184+i*6}Q${90+i*5} ${190+i*3} ${235-i*3} ${146+i*7}`,'#b97d59',.65,`opacity='.48'`);
  for(let i=0;i<7;i++) sand+=S(`M${430+i*19} 224Q${567+i*8} ${179+i*5} 830 ${205+i*6}`,'#b77b59',.7,`opacity='.45'`);
  scenes.push(scene(143,'דיונות',lin('180deg','#9d7871','#e5bd90 68%','#c58a63'),[
    full(sand),full(cloud(165,57,1.2,'#d9ac87'),{anim:'k5-cloud',dur:38,op:.3})
  ]));

  // 144 — Open mist valley, with tall foreground firs kept at the sides.
  scenes.push(scene(144,'יער ערפילי',lin('180deg','#6d9694','#c7d8c6 62%','#4a7a73'),[
    full(P('M0 127Q138 54 291 108Q440 68 577 113Q696 47 800 86V224H0Z','#83a59b')+forest([[12,65],[60,54],[104,86],[146,62],[187,52],[228,58],[304,61],[380,73],[444,50],[514,69],[596,83],[639,72],[692,96],[741,83],[793,98]],177,'#608d81')),
    full(P('M0 170Q166 142 300 169Q454 202 604 154Q715 144 800 167V224H0Z','#466f64')+forest([[28,104],[85,126],[137,98],[186,87],[225,62],[584,86],[631,108],[685,127],[728,118],[786,139]],220,'#3a665d')),
    full(defs(gradient('m','#d4e1ca00','#d4e1cabb'))+P('M-40 143Q137 118 315 156Q506 177 840 131V200Q530 175 315 197Q97 174 -40 202Z','url(#m)'),{anim:'k5-mist',dur:30}),
    full(forest([[-8,193],[41,159],[102,116],[714,139],[780,196],[825,177]],236,'#244c45')+P('M0 218Q102 193 210 218Q540 240 800 208V224H0Z','#244c45')),
    full(birds('#4c7770',[[425,80,.7],[449,73,.6],[476,78,.5]]))
  ]));

  // 145 — A sheltered kelp cove, with two deliberately grouped shoals.
  scenes.push(scene(145,'דגים',lin('155deg','#4aabae','#16798b 45%','#123d5b'),[
    full(P('M170 0L315 0L488 224H390Z','#9cddd0',`opacity='.10'`)+P('M360 0L414 0L604 224H530Z','#b5e2d4',`opacity='.06'`)+P('M0 176Q160 148 270 183T530 181T800 167V224H0Z','#236879')+P('M0 202Q161 174 329 207T800 192V224H0Z','#174e63')+kelp(42,229,176,'#246e72','#6ca492')+kelp(714,224,146,'#21666c','#71a58d')),
    full(kelp(104,230,164,'#164f59','#3b847d')+kelp(18,238,215,'#143e4e','#3a7974')+kelp(768,232,190,'#123e4e','#36786f'),{anim:'k5-grass',dur:11}),
    items('k5-swim',[[32,43,16],[40,52,12],[48,38,11],[56,47,9]].map(([x,y,s],i)=>obj(x,y,s,fish('#a9d7ca','#e1e4bc'),12+i,-i*3,.44))),
    items('k5-swim',[obj(73,69,13,fish('#d5b36e','#edcd8c'),15,-6,.44),obj(66,75,9,fish('#bc9d63','#e0bd7d'),17,-3,.44)]),
    full(S('M209 17q41 6 80 0m61 11q55 7 103 0m-336 9q30 4 53 0','#a5ddd2',1,`opacity='.3'`),{anim:'k5-water',dur:16})
  ]));

  // 146 — Meadow in sage and cream, with distinct painted butterfly wings.
  const butterfly=(a,b)=>pic(90,70,
    P('M44 34C24 -2 1 0 9 28Q12 42 37 42C9 43 20 69 34 58L44 39M46 34C66 -2 89 0 81 28Q78 42 53 42C81 43 70 69 56 58L46 39',a,`stroke='#4f4a38' stroke-width='2'`)+
    P('M39 32Q20 10 17 18Q14 29 35 34M51 32Q70 10 73 18Q76 29 55 34M37 46Q25 47 28 53Q35 57 39 43M53 46Q65 47 62 53Q55 57 51 43',b)+
    S('M45 21V49M44 24L38 16M46 24L52 16','#423e32',2)+C(45,24,2.5,'#423e32'));
  const grass=(x,y,h,c)=>G(S('M0 0Q-4 -34 4 -65M0 -8Q-13 -32 -24 -35M0 -17Q16 -48 28 -49',c,1.5)+P('M-1 -8Q-24 -12 -27 -38Q-5 -29 -1 -8M0 -17Q3 -46 30 -52Q24 -27 0 -17',c),x,y,h/65);
  const daisy=(x,y,s)=>G(S('M0 0Q-5 -25 1 -49','#58775c',1.6)+Array.from({length:8},(_,i)=>G(E(0,-8,3,8,'#f4edcb'),1,-49,1,i*45)).join('')+C(1,-49,4,'#cfab58'),x,y,s);
  scenes.push(scene(146,'פרפרים',lin('180deg','#739b96','#d9dfb5 70%','#8fa778'),[
    full(cloud(295,49,1.1,'#d3dcc0')+P('M0 160Q142 116 310 144Q498 93 800 155V224H0Z','#98b08b')+P('M0 187Q213 140 375 183Q591 126 800 167V224H0Z','#77966b')+P('M0 217Q200 170 416 219Q605 176 800 194V224H0Z','#4e7756')),
    full([[12,64],[42,43],[86,68],[127,46],[638,44],[679,72],[728,53],[787,73]].map(([x,h])=>grass(x,232,h,'#41694d')).join('')+[[41,224,.95],[111,224,.66],[163,224,.52],[649,226,.75],[717,230,1],[771,229,.6]].map(a=>daisy(...a)).join(''),{anim:'k5-grass',dur:9}),
    items('k5-wing',[obj(26,40,23,butterfly('#e7b564','#fff0bf'),2.3,-.4,.78),obj(70,30,17,butterfly('#ebe3c3','#b69c72'),2.8,-1.5,.78),obj(83,57,12,butterfly('#bd8c57','#f3d58e'),2.6,-2,.78)]),
    items('k5-leaf',[obj(40,58,7,butterfly('#d6caa3','#f2ebcb'),11,-5,.78)])
  ]));

  // 147 — Warm wheat follows the slope; a single spreading tree anchors it.
  const tree=(x,y,s)=>G(P('M-4 0L-2 -49L-21 -71L-15 -74L2 -57L16 -87L20 -84L7 -46L8 0Z','#596044')+
    P('M-53 -63C-70 -68 -61 -87 -45 -88C-44 -104 -19 -111 -7 -99C4 -120 36 -110 37 -94C62 -93 72 -71 52 -64Q21 -52 -5 -62Q-32 -50 -53 -63Z','#788356')+
    P('M-50 -86Q-35 -108 -7 -96Q15 -116 35 -93Q14 -96 2 -79Q-21 -90 -50 -86Z','#96a16b'),x,y,s);
  const wheat=(x,y,h,c)=>{
    let b=S('M0 0Q-3 -35 3 -70',c,1);
    for(let i=0;i<5;i++) b+=P(`M${2-i*.3} ${-37-i*6}Q-13 ${-40-i*6} -10 ${-49-i*6}Q2 ${-46-i*6} ${2-i*.3} ${-37-i*6}M${2-i*.3} ${-40-i*6}Q15 ${-44-i*6} 12 ${-52-i*6}Q4 ${-49-i*6} ${2-i*.3} ${-40-i*6}`,c);
    b+=S('M3 -64L5 -79M-9 -66L-12 -77M12 -66L16 -76',c,.6);
    return G(b,x,y,h/80);
  };
  scenes.push(scene(147,'שדה חיטה',lin('180deg','#719ca6','#d6dac0 70%','#c3b273'),[
    full(cloud(298,49,.85,'#e6e4cc')+cloud(576,37,.57,'#d7ddc9'),{anim:'k5-cloud',dur:42}),
    full(P('M0 150Q183 123 329 143Q526 111 800 147V224H0Z','#9ba781')+P('M0 176Q208 131 414 174Q619 138 800 168V224H0Z','#c4b36c')+tree(619,159,1.12)+tree(698,160,.48)+P('M0 209Q163 162 374 204Q636 170 800 197V224H0Z','#b99952')+S('M0 181Q182 141 377 180M19 193Q176 154 346 189','#e6ce88',1.4)),
    full(defs(...['#d8bb6d','#d1ab59','#e3c67e'].map((c,i)=>`<g id='ear${i}'>${wheat(0,0,80,c)}</g>`))+Array.from({length:59},(_,i)=>`<use href='#ear${i%3}' transform='translate(${i*14-7} 239) scale(${(33+(i%7)*4)/80})'/>`).join(''),{anim:'k5-grass',dur:8}),
    full([[-5,69],[42,74],[95,59],[146,69],[673,64],[723,76],[777,68]].map(([x,h])=>wheat(x,238,h,'#ead18f')).join(''),{anim:'k5-grass',dur:6.8}),
    full(birds('#657c73',[[389,70,.6],[415,63,.8],[443,69,.55]]))
  ]));

  // 148 — Top view: two koi, natural split pads and one quiet blossom.
  // Recenter the rotated body in its picture; its original origin is the top-left.
  const koiPic=(orange,angle)=>pic(150,180,`<g transform='translate(75 90) rotate(${angle}) translate(-65 -85)'>`+
    P('M54 45Q28 29 29 45Q35 61 53 61M76 45Q101 29 102 45Q95 61 77 61','#dddcc4',`opacity='.75'`)+
    P('M63 131Q36 147 40 160Q53 156 65 148Q76 157 91 160Q90 144 67 131','#e4e3ce')+
    P('M65 12C35 17 40 70 52 93Q63 117 62 136L68 136Q68 114 79 91C94 56 94 17 65 12Z','#f1edda')+
    P('M49 24Q65 8 80 27L74 43Q53 49 49 34M48 56Q64 45 77 58L72 73L53 78M61 87L78 81L71 108L65 115Z',orange)+
    S('M66 47Q71 75 65 129','#bdbfa7',1)+C(48,29,1.8,'#284843')+C(82,29,1.8,'#284843')+S('M57 17Q65 21 73 17','#8a9b85',1)+'</g>');
  const pad=(x,y,s,rot,c)=>G(E(0,5,33,22,'#102f35',`opacity='.28'`)+P('M0 0L-22 -23C-60 -11 -36 31 -1 29C41 31 55 -11 21 -26L0 0Z',c)+S('M0 0L1 23M0 0L-24 10M0 0L25 9M0 0L29 -9','#9ab482',.8,`opacity='.45'`),x,y,s,rot);
  const lotus=(x,y,s)=>G(Array.from({length:7},(_,i)=>G(P('M0 0Q-16 -15 0 -34Q16 -15 0 0Z',i%2?'#ecd4c0':'#faf0d7'),0,0,1,i*51)).join('')+C(0,0,7,'#d7b96d'),x,y,s);
  scenes.push(scene(148,'בריכת קוי',rad('ellipse at 30% 30%','#3d8883','#215b60 65%','#183e4b'),[
    full(S('M-30 60Q150 24 265 67T535 68T840 45M-30 174Q110 130 264 177T559 181T840 160','#8cb7a0',1,`opacity='.18'`)+P('M0 0H85Q115 33 76 72Q36 100 0 112Z','#1c5156')+P('M800 224H681Q661 202 707 169Q752 145 800 164Z','#1a4b51')),
    items('k5-water',[obj(26,48,61,ripple('#8bbfb0'),18,-7,.286),obj(70,61,53,ripple('#76afa1'),16,-2,.286)]),
    items('k5-koi',[obj(27,44,47,koiPic('#cc693f',-32),18,-5,1.2),obj(69,60,39,koiPic('#df9f59',146),21,-11,1.2)]),
    full(pad(53,40,.86,-27,'#6d986a')+pad(121,27,.53,14,'#87ab77')+pad(39,104,.51,50,'#567f5d')+pad(744,163,.85,30,'#71996a')+pad(686,198,.59,-45,'#548863')+pad(780,218,.8,16,'#537f5b')+lotus(738,155,.5)),
    full(S('M291 40q45 -11 84 0m124 128q39 11 79 0m-396 25q37 5 70 0','#b8d4b5',1,`opacity='.24'`),{anim:'k5-water',dur:18})
  ]));

  // 149 — A high, narrow fall drops into a jade basin off the left third.
  const falls=defs(gradient('f','#d5e4d1','#78b7b4'))+
    P('M0 0H800V102L697 82L631 112L559 91L493 128L383 90L331 110L280 63L230 91L177 50L116 93L0 68Z','#5b8e80')+
    P('M0 0H253L244 45L276 85L255 155L221 189L120 177L76 209H0Z','#355e54')+
    P('M0 0H185L166 63L196 92L153 121L166 162L91 181L0 172Z','#244a44')+
    P('M342 0H800V224L675 205L604 174L486 186L372 154L341 119L354 64Z','#355f55')+
    P('M541 0H800V206L707 178L676 119L596 113L614 54Z','#244a44')+
    P('M260 0H342L330 71L341 141Q338 171 357 187Q306 200 244 185Q273 154 268 122Z','url(#f)')+
    P('M265 0H282L281 133L268 174L277 73Z','#e7edda',`opacity='.7'`)+
    P('M319 0H333L321 87L332 173L312 143Z','#c0d9cd',`opacity='.6'`)+
    P('M0 211Q136 174 250 191Q333 177 404 195Q607 183 800 213V224H0Z','#4b9290')+
    E(297,194,86,8,'#9bc6b6',`opacity='.65'`)+
    S('M203 203Q297 218 394 203M158 212Q298 231 432 212','#abd0bc',1.2)+
    S('M42 50L139 41M58 119L121 110M376 84L461 99M555 150L605 145M711 63L780 76','#749482',2)+
    P('M0 224V201L78 193L127 210L195 216L210 224M800 224V202L733 193L675 215L580 224','#1d4742');
  scenes.push(scene(149,'מפל',lin('180deg','#8cb4a1','#c2d7b8'),[
    full(falls),
    {kind:'items',move:'fall',items:[35.2,36.5,38,39.1,40,37.1].map((x,i)=>({x,y:0,s:.7,h:16+(i%3)*5,img:pic(4,90,defs(gradient('stream','#ecf3df00','#ecf3dfaa'))+P('M1 0H3V90H1Z','url(#stream)')),d:3.4+(i%3)*.4,w:-i*.73})),mask:lin('180deg','#000 65%','transparent 84%')},
    items('ripple',[obj(37,88,76,ripple('#cce0c5'),7,-3,.286)]),
    full(kelp(15,230,91,'#396e59','#64956d')+kelp(750,233,80,'#3d775d','#699776'),{anim:'k5-grass',dur:12})
  ]));

  // 150 — Powdered firs and a clear winter river, without a glitter overlay.
  const snowtrees=forest([[14,87],[77,71],[128,92],[193,65],[259,75],[329,64],[412,57],[477,67],[551,80],[616,91],[674,73],[747,103],[802,90]],169,'#8aabb4','#d1dfe0');
  scenes.push(scene(150,'אורנים מושלגים',lin('180deg','#597f9a','#c6d4d7 72%','#e4e5dc'),[
    full(sun(565,52,18,'#dfe3d5')+P('M0 133L94 73L136 93L201 53L292 132L374 81L441 131L541 77L618 121L704 63L800 118V224H0Z','#9db5c0')+P('M160 89L201 53L247 95L213 83L202 74L192 90L183 84Z','#d8e0de')+snowtrees),
    full(P('M0 172Q122 151 259 173Q430 191 587 158Q727 145 800 162V224H0Z','#dce4e1')+P('M476 159Q384 180 422 194Q465 211 347 224H573Q530 204 484 193Q448 180 518 157Z','#7aadb9')+S('M476 159Q384 180 422 194Q465 211 347 224','#f3f0df',2)+forest([[20,148],[96,123],[165,94],[640,97],[708,141],[789,174]],211,'#416b7c','#e2e9e5')+P('M0 217Q155 192 300 224H0M800 210Q679 189 570 224H800Z','#eef0e4')),
    {kind:'tile',bg:pic(240,170,[[15,27,1.1],[83,113,1.5],[162,45,1.2],[212,145,1],[45,157,.8],[131,88,.8]].map(([x,y,r])=>C(x,y,r,'#f1f3e9',`opacity='.7'`)).join('')),size:[240,170],anim:'pan',tx:240,ty:170,dur:65},
    full(S('M420 187h43m-40 18h57m-66 9h35','#dce9e2',1),{anim:'k5-water',dur:15})
  ]));

  // 181 — A close, graphic flowering bough against a cool spring valley.
  const blossom=(x,y,s,r=0)=>G(Array.from({length:5},(_,i)=>G(P('M0 2C-13 -7 -14 -18 -5 -20L0 -17L5 -20C14 -18 13 -7 0 2Z',i%2?'#f3d5cf':'#fae6d8'),0,0,1,i*72)).join('')+
    Array.from({length:5},(_,i)=>G(S('M0 0V-8','#ba777c',.7)+C(0,-9,1.1,'#b56e76'),0,0,1,i*72)).join('')+C(0,0,2.5,'#c48383'),x,y,s,r);
  // 182 — Wading herons, reed silhouettes, and long evening reflections.
  const reeds=(x,y,s,c)=>G(S('M0 0Q3 -61 -7 -108M12 0Q21 -50 18 -82M-12 0Q-17 -52 -31 -73',c,1.5)+
    S('M-7 -107L-9 -125M18 -81L17 -99',c,5)+P('M0 -12Q-25 -32 -27 -63Q-8 -45 0 -12M12 -19Q37 -48 40 -67Q19 -56 12 -19',c),x,y,s);
  const heron=pic(110,160,
    S('M51 94L49 141L35 147M65 94L64 136L77 145','#655b57',2)+
    P('M22 74Q54 49 77 69L95 95Q57 111 31 90Z','#c2c7bb')+
    P('M30 75Q57 58 80 77L95 95Q58 91 30 75Z','#7b9296')+
    S('M37 77Q28 58 45 44Q66 28 58 15Q55 8 46 13','#dce0cc',10)+
    S('M38 76Q29 59 48 43','#9eafa9',3)+
    P('M43 10L59 10L48 14L27 14Z','#4f666b')+
    P('M43 15L14 19L43 21Z','#c89c64')+C(47,15,1.4,'#293f46')+
    S('M58 11L75 17','#334e58',1.5)+S('M45 79L67 88M51 74L75 85','#a3b4ae',1));
  scenes.push(scene(182,'אנפות באגם',lin('180deg','#9b818b','#dbc0a7 53%','#ae9d91 54%','#687e80'),[
    full(sun(285,65,24,'#e8d0ad')+P('M0 114Q138 93 272 116Q455 90 607 111T800 104V130H0Z','#938c85')+S('M0 137H800M159 151H430M494 165H741M56 186H226','#c1b5a2',1.4,`opacity='.65'`)+P('M0 224V202Q107 193 209 221M800 224V185Q720 184 652 224','#455c60')),
    items('k5-breathe',[obj(71,57,36,heron,9,-3,1.45),obj(80,65,26,heron,11,-6,1.45)]),
    full(reeds(23,235,1.05,'#4e6160')+reeds(79,237,.76,'#586c65')+reeds(775,233,.89,'#40575a')+reeds(730,237,.55,'#4a605e'),{anim:'k5-grass',dur:12}),
    full(S('M525 202q37 6 74 0m18 10q32 5 57 0M210 143h101M237 151h67','#ddd0b2',1.2,`opacity='.5'`),{anim:'k5-water',dur:14}),
    full(birds('#7c7779',[[134,55,.9],[164,47,.7],[194,56,.6]]))
  ]));

  // 183 — Fan coral and branching antlers, with a sandy central channel.
  const coral=(x,y,s,c)=>G(S('M0 0Q-3 -31 4 -72M0 -18Q-28 -30 -28 -61M-18 -35L-42 -48L-46 -65M-29 -50L-16 -64M1 -36Q23 -41 29 -72M15 -44L37 -48L47 -65M5 -63L-5 -80M30 -68L43 -81',c,6)+S('M-46 -64L-44 -77M-29 -61L-33 -78M4 -72L12 -85M47 -64L55 -70',c,3),x,y,s);
  const fan=(x,y,s)=>{
    let b='';
    for(let i=0;i<13;i++) {
      const a=-Math.PI*.95+i*Math.PI*.9/12, ex=Math.cos(a)*63,ey=Math.sin(a)*77-18;
      b+=S(`M0 0Q${ex*.08} ${ey*.5} ${ex} ${ey}`,'#c58b80',1.4);
      b+=S(`M${ex*.4} ${ey*.7}Q${ex*.7-4} ${ey*.9} ${ex-7} ${ey+3}`,'#c58b80',.8);
    }
    for(let j=1;j<5;j++) b+=S(`M${-60*j/5} ${-22-j*6}Q0 ${-25-j*23} ${60*j/5} ${-22-j*6}`,'#c58b80',.7);
    return G(b,x,y,s);
  };
  scenes.push(scene(183,'שונית אלמוגים',lin('180deg','#397f96','#24617f 60%','#163e5c'),[
    full(P('M310 0H400L480 224H360Z','#8dc3ba',`opacity='.08'`)+P('M0 173Q110 120 232 181Q452 215 603 159Q714 132 800 165V224H0Z','#24536b')+P('M218 224Q339 176 505 194Q570 201 610 224Z','#7c9e9c')+fan(131,205,1.3)+fan(666,209,.85)),
    full(coral(56,229,1.2,'#c58473')+coral(174,233,.68,'#e0a48a')+coral(745,231,1.28,'#b87978')+coral(679,229,.65,'#d79b87')),
    full(P('M0 224V211Q28 184 67 204Q88 179 120 200Q139 179 161 211Q211 198 235 224Z','#234e60')+P('M568 224Q599 192 630 209Q658 180 689 200Q731 186 759 206Q781 195 800 211V224Z','#1d475a')+[[78,212,24],[121,223,18],[629,216,20],[709,223,24]].map(([x,y,s])=>G(S('M-15 0Q-19 -20 -12 -27M-7 0Q-11 -31 -5 -36M2 0Q0 -27 7 -33M10 0Q8 -21 17 -25','#8aa994',6),x,y,s/30)).join('')),
    items('k5-swim',[obj(39,36,12,fish('#d9c38a','#eee0b4'),16,-5,.44),obj(48,43,9,fish('#d0b883','#eee0b4'),18,-9,.44),obj(58,31,10,fish('#d9c38a','#eee0b4'),17,-3,.44)])
  ]));

  // 184 — Contour-following rice terraces, separated by thin wet ledges.
  const terracePaths=[
    ['M0 107Q135 49 263 106Q354 140 448 108Q611 52 800 112','#849e79'],
    ['M0 127Q151 70 274 126Q371 155 467 126Q647 73 800 131','#6e9068'],
    ['M0 149Q163 94 287 147Q378 178 488 147Q660 100 800 153','#5a815a'],
    ['M0 173Q157 117 288 169Q386 198 513 167Q685 121 800 177','#4b704c'],
    ['M0 202Q159 144 295 193Q406 223 539 190Q675 151 800 201','#365c44'],
    ['M0 229Q179 169 308 218Q415 248 569 215Q721 185 800 222','#284e3f']
  ];
  let terraces=P('M0 107Q120 41 263 106Q348 130 421 102Q603 12 800 101V224H0Z','#a7b291');
  terracePaths.forEach(([d,c],i)=>{
    terraces+=P(d+'V244H0Z',c)+S(d,['#cad0a1','#aebf8c','#a2b87c','#8eac70','#81a16b','#6e9461'][i],3.5)+S(d,c,1);
  });
  scenes.push(scene(184,'טרסות ירוקות',lin('180deg','#708f8d','#d5d7b0 73%','#a2b58b'),[
    full(P('M0 104L121 45L202 90L311 34L432 101L580 54L704 94L800 67V224H0Z','#9fb3a2')+P('M0 126Q172 73 295 111Q467 71 601 111Q717 66 800 100V224H0Z','#91aa91')),
    full(P('M39 86Q201 64 358 87Q513 56 721 74Q565 88 421 98Q221 95 39 86Z','#dbe0c4'),{anim:'k5-mist',dur:36,op:.4}),
    full(terraces),
    full(P('M640 94L641 70L647 70L649 94Z','#52694e')+P('M615 75L643 54L674 75Z','#475e4c')+P('M622 76H666V92H622Z','#a8ac7c')+P('M639 80H648V93H639Z','#52694e')+S('M616 75H674','#d1c794',1.5)+birds('#617d6e',[[204,44,.6],[229,39,.5]])),
    full(S('M10 153Q153 113 263 156M483 158Q637 110 775 159M37 211Q168 169 284 209','#b8c48b',.8,`opacity='.5'`),{anim:'k5-water',dur:18})
  ]));

  // 185 — A small fox watches the last light from a heather-covered ridge.
  const fox=pic(180,150,
    P('M124 117C86 145 20 140 19 106Q18 87 34 84Q30 111 73 108L106 100Z','#b96c4e')+
    P('M20 105Q17 87 34 84Q28 102 51 108L40 125Q21 122 20 105Z','#e5ceb0')+
    P('M73 118Q60 88 83 59L111 49Q129 64 132 93L146 119Z','#cd855a')+
    P('M94 79Q89 98 97 121H112L114 83Z','#ead3ad')+
    P('M103 68L99 22L118 36L139 17L141 49L158 61L140 78L119 83Z','#d48e61')+
    P('M103 29L107 49L116 40Z','#654c4d')+P('M136 26L126 40L137 47Z','#654c4d')+
    P('M106 57L122 64L153 60L140 78L120 80Z','#eed8b3')+
    P('M150 59L159 60L155 65Z','#353c49')+S('M134 52L140 53','#353c49',2)+
    P('M120 91L130 119H145L144 124H122L111 95Z','#b37050')+P('M96 118H111V125H96Z','#5a4848'));
  scenes.push(scene(185,'שועל בדמדומים',lin('180deg','#454f70','#9a7f91 63%','#ceaa9a'),[
    full(sun(206,52,19,'#ddd5bc')+P('M0 145Q107 69 238 125Q385 77 510 130Q647 81 800 127V224H0Z','#777c8f')+P('M0 175Q151 106 292 167Q484 108 629 159Q738 121 800 146V224H0Z','#555f79')+P('M0 224Q131 156 325 206Q539 227 649 168Q735 153 800 184V224Z','#343e58')),
    items('k5-breathe',[obj(77,66,49,fox,8,-2,.833)]),
    full(P('M0 224Q128 192 225 224M533 224Q658 187 800 215V224Z','#2b354e')+[[30,229,42],[81,231,51],[138,233,30],[612,239,32],[762,235,41],[801,233,48]].map(([x,y,h])=>grass(x,y,h,'#414760')).join('')+[[43,204],[83,193],[119,217],[638,217],[773,204]].map(([x,y])=>G(S('M0 18V0','#56536b',1)+E(-2,0,3,5,'#998193')+E(2,7,3,4,'#87748c'),x,y)).join(''),{anim:'k5-grass',dur:14}),
    full(cloud(436,49,.9,'#a59ca9'),{anim:'k5-cloud',dur:45,op:.25})
  ]));

  return scenes;
})());
  }, 'anim5');

  // ====================================================== gold: זהב
  A.register(ids([151,160], [186,190]), function (K) {
    return more(K, (function () {
  const { pic, stretch, lin, rad, grad, radial, B, band, one } = K;
  const W = 1040, H = 290;
  const f1 = (n) => Math.round(n * 10) / 10;
  const P = (d, f, e = '') => `<path d='${d}' fill='${f}' ${e}/>`;
  const L = (d, c, w = 1, e = '') => P(d, 'none', `stroke='${c}' stroke-width='${w}' stroke-linecap='round' stroke-linejoin='round' ${e}`);
  const C = (x, y, r, f, e = '') => `<circle cx='${f1(x)}' cy='${f1(y)}' r='${f1(r)}' fill='${f}' ${e}/>`;
  const E = (x, y, rx, ry, f, e = '') => `<ellipse cx='${f1(x)}' cy='${f1(y)}' rx='${f1(rx)}' ry='${f1(ry)}' fill='${f}' ${e}/>`;
  const R = (x, y, w, h, f, e = '') => `<rect x='${f1(x)}' y='${f1(y)}' width='${f1(w)}' height='${f1(h)}' fill='${f}' ${e}/>`;
  const D = (...s) => `<defs>${s.join('')}</defs>`;
  const poly = (pts, f, e = '') => P('M' + pts.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z', f, e);
  const full = (s, anim = 'none', dur = 30, more = {}) => ({ kind: 'full', bg: stretch(W, H, s), anim, dur, ...more });
  const items = (list, child, more = {}) => ({ kind: 'items', move: 'stay', child, items: list, ...more });
  const sheen = (dur, a = 0.4, deg = 105) => ({ kind: 'wide', bg: lin(deg + 'deg', 'transparent 42%', `rgba(255,244,214,${a}) 50%`, 'transparent 58%'), anim: 'sheen', dur });
  const GOLD = [[0, '#7a4a12'], [0.25, '#d9a441'], [0.45, '#fff0bd'], [0.6, '#e2b04e'], [0.82, '#9a6418'], [1, '#e9c46c']];
  const gold = (id, x2 = 1, y2 = 1, stops = GOLD) => grad(id, stops, x2, y2);
  const smooth = (pts) => {
    let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
    }
    return d;
  };
  const glow = (c, a = 0.5) => pic(100, 100, D(radial('g', [[0, c, a], [0.35, c, a * 0.35], [1, c, 0]])) + C(50, 50, 50, 'url(#g)'));
  const glint = (c = '#fff1c4', core = '#ffffff') => pic(40, 40, D(radial('g', [[0, c, 0.6], [1, c, 0]])) + C(20, 20, 13, 'url(#g)') +
    P('M20 2C21 15 25 19 38 20C25 21 21 25 20 38C19 25 15 21 2 20C15 19 19 15 20 2Z', core));
  const starfield = (seed, n, c = '#f6e3b0', y1 = H) => {
    const r = K.rng(seed);
    let s = '';
    for (let i = 0; i < n; i++) s += C(r() * W, r() * y1, 0.4 + r() * r() * 1.4, c, `opacity='${f1((0.25 + r() * 0.6) * 100) / 100}'`);
    return s;
  };
  const scenes = [];

  // 151. Molten gold flowing in three glossy layers.
  const surface = (y0, a1, a2, ph, light) => {
    const pts = [];
    for (let x = 0; x <= 1040; x += 20) pts.push([x, y0 + a1 * Math.sin((x / 1040) * 2 * Math.PI + ph) + a2 * Math.sin((x / 1040) * 6 * Math.PI + ph * 2)]);
    const d = smooth(pts);
    const id = 'lq' + y0;
    return band(1040, 290, D(grad(id, [[0, '#fff3c9'], [0.06, light], [0.3, '#b9801f'], [0.6, '#6e430c'], [1, '#3e2405']])) +
      P(d + 'L1040 290L0 290Z', `url(#${id})`) + L(d, '#fff6d6', 2.2, "opacity='.85'") + P(d + 'L1040 290L0 290Z', 'none', "stroke='#fff2c4' stroke-width='10' opacity='.08' transform='translate(0 9)'"));
  };
  scenes.push({ id: 151, name: 'זהב נוזלי', css: lin('180deg', '#140b03', '#2b1906 60%', '#3a2307'), layers: [
    full(D(radial('gl', [[0, '#f2c25c', 0.3], [1, '#f2c25c', 0]])) + E(300, 120, 420, 120, 'url(#gl)')),
    B(surface(96, 16, 6, 0.3, '#f3cd75'), 100, { dir: -1, dur: 120, op: 0.75 }),
    B(surface(150, 20, 7, 1.9, '#f6d384'), 100, { dir: 1, dur: 90 }),
    B(surface(208, 18, 6, 3.6, '#ffdf96'), 100, { dir: -1, dur: 70 }),
    sheen(8, 0.4),
    items([[18, 34, 7], [47, 52, 6], [72, 31, 8], [90, 70, 6]].map(([x, y, s], i) => one(x, y, s, glint(), { d2: 2.6 + i * 0.5, w2: -i * 1.1 })), 'k6-glint')
  ]});

  // 152. Gold constellations under a slowly turning astrolabe.
  const constellation = (pts, links) => L(links.map(([a, b]) => `M${pts[a][0]} ${pts[a][1]}L${pts[b][0]} ${pts[b][1]}`).join(''), '#e8c47a', 0.9, "opacity='.55'") +
    pts.map(([x, y], i) => C(x, y, i % 3 ? 2 : 2.8, '#ffeab4') + C(x, y, 7, '#f2c25c', "opacity='.14'")).join('');
  const astro = (() => {
    let s = C(100, 100, 98, 'none', "stroke='#d9ad5a' stroke-width='1.4'") + C(100, 100, 90, 'none', "stroke='#d9ad5a' stroke-width='.6'") + C(100, 100, 70, 'none', "stroke='#d9ad5a' stroke-width='.8' stroke-dasharray='2 3'") + C(100, 100, 40, 'none', "stroke='#d9ad5a' stroke-width='.6'");
    for (let a = 0; a < 360; a += 5) { const r = (a * Math.PI) / 180, k = a % 30 ? 94 : 86; s += L(`M${f1(100 + Math.cos(r) * k)} ${f1(100 + Math.sin(r) * k)}L${f1(100 + Math.cos(r) * 98)} ${f1(100 + Math.sin(r) * 98)}`, '#d9ad5a', a % 30 ? 0.5 : 1); }
    for (let a = 15; a < 360; a += 30) { const r = (a * Math.PI) / 180; s += C(100 + Math.cos(r) * 80, 100 + Math.sin(r) * 80, 1.6, '#f2d48c'); }
    s += P('M100 30L104 96L100 100L96 96Z', '#d9ad5a', "opacity='.8'") + P('M100 170L103 104L100 100L97 104Z', '#d9ad5a', "opacity='.5'") + L('M30 100H170', '#d9ad5a', 0.5);
    return pic(200, 200, s);
  })();
  const consts = constellation([[70, 60], [122, 74], [166, 66], [206, 90], [216, 132], [276, 142], [292, 100]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]]) +
    constellation([[420, 44], [468, 72], [520, 54], [562, 86], [612, 66], [528, 18]], [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5]]) +
    constellation([[690, 196], [736, 154], [796, 172], [842, 132], [900, 160], [884, 214]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 2]]) +
    constellation([[96, 214], [146, 192], [190, 224], [246, 204], [286, 232]], [[0, 1], [1, 2], [2, 3], [3, 4]]);
  scenes.push({ id: 152, name: 'קבוצת כוכבים', css: rad('ellipse at 70% 20%', '#1d2c5a', '#0f1838 55%', '#080d22'), layers: [
    full(starfield(152, 170)),
    { kind: 'round', bg: astro, anim: 'spin', dur: 200, sz: '150cqh', at: '88% 18%', op: 0.45 },
    full(consts),
    full(D(radial('n', [[0, '#ffe7a8', 1], [1, '#ffe7a8', 0]])) + [[166, 66], [216, 132], [520, 54], [612, 66], [842, 132], [146, 192]].map(([x, y]) => C(x, y, 9, 'url(#n)', "opacity='.7'")).join(''), 'k6-tw', 4),
    { kind: 'streak', bg: lin('90deg', 'transparent', 'rgba(255,233,170,.9)'), anim: 'shoot', dur: 11, delay: -3 }
  ]});

  // 153. Gold leaf flakes falling through warm darkness.
  const flake = (seed) => {
    const r = K.rng(seed), n = 5 + Math.floor(r() * 3), pts = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, d = 10 + r() * 8; pts.push([20 + Math.cos(a) * d, 20 + Math.sin(a) * d * 0.8]); }
    return pic(40, 40, D(gold('fk', 1, 1)) + poly(pts, 'url(#fk)') + L(`M${f1(pts[0][0])} ${f1(pts[0][1])}L${f1(pts[Math.floor(n / 2)][0])} ${f1(pts[Math.floor(n / 2)][1])}`, '#fff6d6', 0.8, "opacity='.7'"));
  };
  scenes.push({ id: 153, name: 'נצנצים', css: rad('ellipse at 50% 110%', '#4a3009', '#1f1306 55%', '#0d0803'), layers: [
    full([[110, 70, 40], [300, 190, 28], [620, 60, 34], [880, 170, 46], [460, 120, 18], [990, 60, 22]].map(([x, y, r]) => C(x, y, r, '#f2c25c', "opacity='.07'") + C(x, y, r, 'none', "stroke='#f2c25c' stroke-width='1' opacity='.15'")).join(''), 'k6-drift', 28),
    { kind: 'items', move: 'fall', child: 'k6-flake', items: [[5, 4.5], [13, 3.8], [21, 5], [29, 3.6], [37, 4.4], [45, 3.4], [57, 4.6], [64, 3.8], [72, 5], [80, 3.6], [88, 4.4], [96, 3.8]].map(([x, s], i) => one(x, 0, s, flake(i + 10), { d: 13 + (i % 4) * 2.5, w: -f1((i * 4.7) % 13), d2: 1.4 + (i % 3) * 0.5, w2: -i * 0.4 })), op: 0.6 },
    { kind: 'items', move: 'fall', child: 'k6-flake', items: [[9, 9], [26, 7.5], [42, 10], [61, 8], [77, 9.5], [93, 7.5]].map(([x, s], i) => one(x, 0, s, flake(i + 40), { d: 8 + (i % 3) * 1.5, w: -f1((i * 3.1) % 8), d2: 1.1 + (i % 2) * 0.5, w2: -i * 0.3 })) },
    items([[15, 30, 7], [34, 60, 5], [66, 22, 6], [84, 48, 8], [52, 40, 4.5], [24, 80, 5]].map(([x, y, s], i) => one(x, y, s, glint(), { d2: 2 + i * 0.45, w2: -i * 0.8 })), 'k6-glint'),
    full(D(radial('pl', [[0, '#f6cf72', 0.35], [1, '#f6cf72', 0]])) + E(520, 300, 520, 60, 'url(#pl)'))
  ]});

  // 154. A golden sun throws slow rays over cut-paper clouds.
  const rays = (() => {
    let s = '';
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * Math.PI, b = a + Math.PI / 24; s += P(`M100 100L${f1(100 + Math.cos(a) * 100)} ${f1(100 + Math.sin(a) * 100)}L${f1(100 + Math.cos(b) * 100)} ${f1(100 + Math.sin(b) * 100)}Z`, 'url(#ry)'); }
    return pic(200, 200, D(radial('ry', [[0, '#fff0bd', 0.9], [0.5, '#f6c25a', 0.35], [1, '#f6c25a', 0]], " gradientUnits='userSpaceOnUse' cx='100' cy='100' r='100'")) + s);
  })();
  const sunDisc = pic(100, 100, D(radial('sd', [[0, '#fffbe8'], [0.55, '#ffe39a'], [0.9, '#f2b445'], [1, '#e09a2e']])) + C(50, 50, 46, 'url(#sd)') + C(50, 50, 46, 'none', "stroke='#fff4cf' stroke-width='1.5' opacity='.8'"));
  const cloudBand = (y, c, rim, seed) => {
    const r = K.rng(seed);
    let d = `M0 ${y}`;
    for (let x = 0; x < 1040; x += 104) { const h = 18 + r() * 26; d += `C${x + 18} ${y - h} ${x + 86} ${y - h} ${x + 104} ${y}`; }
    return band(1040, 290, P(d + 'V290H0Z', c, "transform='translate(0 6)' opacity='.25'").replace(`fill='${c}'`, "fill='#3d1c04'") + P(d + 'V290H0Z', c) + L(d, rim, 1.6, "opacity='.9'"));
  };
  scenes.push({ id: 154, name: 'שמש זהב', css: lin('180deg', '#5a2c08', '#a4581a 45%', '#e0973a 75%', '#f4bd5c'), layers: [
    { kind: 'round', bg: rays, anim: 'spin', dur: 140, sz: '280cqh', at: '24% 42%', op: 0.55 },
    items([one(24, 42, 70, glow('#fff0bd', 0.6), { d2: 6 }), one(24, 42, 36, sunDisc, { d2: 6 })], 'k6-breathe'),
    B(cloudBand(200, '#d68a34', '#ffe0a0', 1541), 100, { dir: -1, dur: 160 }),
    B(cloudBand(234, '#b8692a', '#f7c77a', 1542), 100, { dir: 1, dur: 120 }),
    B(cloudBand(264, '#8a4a1c', '#e9a75a', 1543), 100, { dir: -1, dur: 90 })
  ]});

  // 155. Honeycomb with glossy honey, a slow drip and two passing bees.
  const comb = (() => {
    const r = K.rng(155), rr = 24, w = Math.sqrt(3) * rr;
    let cells = '', fill = '', shine = '';
    for (let row = -1; row < 9; row++) for (let col = -1; col < 26; col++) {
      const cx = col * w + (row % 2 ? w / 2 : 0), cy = row * rr * 1.5;
      const k = cx / W, edge = k < 0.4 ? 1 - k / 0.4 : k > 0.66 ? (k - 0.66) / 0.34 : 0;
      if (edge + (r() - 0.5) * 0.5 < 0.32) continue;
      const pts = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + (i * Math.PI) / 3; return [cx + Math.cos(a) * (rr - 2), cy + Math.sin(a) * (rr - 2)]; });
      cells += poly(pts, 'url(#wax)', "stroke='url(#gr)' stroke-width='3'");
      if (r() < 0.55) {
        fill += poly(pts.map(([x, y]) => [cx + (x - cx) * 0.82, cy + (y - cy) * 0.82]), 'url(#hn)');
        shine += P(`M${f1(cx - rr * 0.45)} ${f1(cy - rr * 0.2)}Q${f1(cx - rr * 0.2)} ${f1(cy - rr * 0.6)} ${f1(cx + rr * 0.2)} ${f1(cy - rr * 0.5)}`, 'none', "stroke='#fff4cf' stroke-width='2.2' stroke-linecap='round' opacity='.75'");
      }
    }
    return [D(grad('wax', [[0, '#3c2506'], [1, '#2a1904']]), gold('gr', 1, 1), radial('hn', [[0, '#ffd770'], [0.6, '#e9a52a'], [1, '#b56e10']], " cx='.4' cy='.35' r='.8'")) + cells + fill, shine];
  })();
  const drip = pic(20, 60, D(grad('dp', [[0, '#e9a52a'], [1, '#ffcf5e']])) + P('M6 0H14C14 22 16 40 16 46C16 54 13 58 10 58C7 58 4 54 4 46C4 40 6 22 6 0Z', 'url(#dp)') + E(8, 46, 2, 4, '#fff6d6', "opacity='.8'"));
  const bee = pic(60, 40, D(grad('bb', [[0, '#ffd35a'], [1, '#d89a1f']])) + E(22, 14, 10, 7, '#f4f2ff', "opacity='.55' stroke='#ffffff' stroke-width='.6' class='w'") + E(34, 12, 9, 6, '#f4f2ff', "opacity='.5' stroke='#ffffff' stroke-width='.6'") +
    E(30, 24, 15, 9, 'url(#bb)') + P('M24 16Q26 24 24 32M32 15Q34 24 32 33', 'none', "stroke='#2a1904' stroke-width='3.4'") + C(45, 22, 6, '#2a1904') + L('M13 24L8 24', '#2a1904', 2));
  scenes.push({ id: 155, name: 'חלת דבש זהובה', css: rad('ellipse at 52% 40%', '#6a440c', '#341f05 60%', '#1a1003'), layers: [
    full(comb[0]),
    full(comb[1], 'k6-breathe', 5),
    items([[8, 9], [22, 9], [85, 9]].map(([x, y], i) => one(x, y, 6, drip, { h: 3, d2: 6 + i * 1.3, w2: -i * 2.2 })), 'k6-drip'),
    { kind: 'items', move: 'cross', child: 'k6-bee', items: [one(0, 30, 7, bee, { h: 0.67, d: 26, w: -4, d2: 0.9 }), one(0, 58, 5.5, bee, { h: 0.67, d: 34, w: -20, d2: 1.1, w2: -0.5 })] },
    sheen(10, 0.25, 100)
  ]});

  // 156. Golden feathers drifting down through violet dusk.
  const goldFeather = (seed) => {
    const r = K.rng(seed);
    let barbs = '';
    for (let i = 0; i < 26; i++) {
      const t = 0.1 + (i / 26) * 0.85, y = 112 - t * 100, w = 14 * Math.sin(t * Math.PI) + 3;
      barbs += L(`M30 ${f1(y)}Q${f1(30 - w * 0.6)} ${f1(y - 3)} ${f1(30 - w)} ${f1(y - 10 - r() * 3)}M30 ${f1(y)}Q${f1(30 + w * 0.6)} ${f1(y - 3)} ${f1(30 + w)} ${f1(y - 10 - r() * 3)}`, '#fff0c2', 0.5, "opacity='.55'");
    }
    const vane = 'M30 8C46 22 48 64 36 104L30 112L24 104C12 64 14 22 30 8Z';
    return pic(60, 120, D(gold('fv', 1, 0.3)) + P(vane, 'url(#fv)') + P('M30 50L44 46L40 52Z', '#1b1530', "opacity='.5'") + P('M30 76L17 72L20 78Z', '#1b1530', "opacity='.5'") + barbs + L('M30 4V118', '#fff6d8', 1.4));
  };
  scenes.push({ id: 156, name: 'נוצות זהב', css: rad('ellipse at 60% 25%', '#3a2a5a', '#1d1534 55%', '#0d0a1a'), layers: [
    full(D(grad('bm', [[0, '#f2c25c', 0.16], [1, '#f2c25c', 0]])) + P('M760 -20H860L620 300H420Z', 'url(#bm)') + P('M900 -20H950L860 300H760Z', 'url(#bm)') + starfield(156, 50, '#f6e3b0', 160), 'k6-breathe', 8),
    { kind: 'items', move: 'fall', child: 'k6-feather', items: [[8, 22, 22], [24, 16, 18], [37, 25, 25], [56, 18, 20], [71, 23, 23], [88, 19, 19], [95, 14, 17], [47, 13, 16]].map(([x, s, d], i) => one(x, 0, s, goldFeather(i + 156), { h: 2, d, w: -f1((i * 6.1) % d), d2: 3.2 + (i % 3) * 0.6, w2: -i * 0.9 })) },
    { kind: 'items', move: 'fall', child: 'k6-mote', items: [[15, 1.6], [33, 1.2], [52, 1.8], [68, 1.3], [82, 1.6], [92, 1.1]].map(([x, s], i) => one(x, 0, s, glow('#ffe7a8', 0.9), { d: 12 + i, w: -i * 2.3, d2: 2, w2: -i * 0.5 })) },
    items([[20, 26, 6], [62, 40, 7], [81, 22, 5]].map(([x, y, s], i) => one(x, y, s, glint(), { d2: 2.8 + i * 0.6, w2: -i * 1.3 })), 'k6-glint')
  ]});

  // 157. Gold seigaiha waves under a moon, with clouds and two cranes.
  const seigaiha = (() => {
    const arc = (cx, cy) => C(cx, cy, 30, '#0c1a3a') + [30, 23, 16, 9].map((r, i) => C(cx, cy, r, 'none', `stroke='url(#sg)' stroke-width='${i ? 1.4 : 2}'`)).join('');
    return K.svgUrl(D(gold('sg', 1, 1)) + arc(30, 0) + arc(0, 15) + arc(60, 15) + arc(30, 30) + arc(0, 45) + arc(60, 45), 60, 30);
  })();
  const kumo = (x, y, s) => `<g transform='translate(${x} ${y}) scale(${s})'>` + P('M0 0C0 -14 18 -20 26 -10C30 -24 54 -24 58 -8C70 -14 84 -6 80 6H-6C-10 6 -8 0 0 0Z', '#0c1a3a', "stroke='url(#kg)' stroke-width='2'") + L('M14 -2C14 -8 22 -10 26 -6M44 -4C44 -12 54 -14 58 -8', '#e8c47a', 1.4) + '</g>';
  const crane = pic(80, 40, D(gold('cg', 1, 0)) + P('M40 22C30 12 14 6 2 8C14 12 24 18 32 26ZM40 22C50 10 66 4 78 6C66 12 56 18 48 26Z', 'url(#cg)') + P('M20 24C30 22 46 22 58 25L76 23L60 28C46 30 30 29 20 24Z', '#f6e3b0') + C(74, 23, 2, '#d33b2f'));
  scenes.push({ id: 157, name: 'גלים יפניים', css: lin('180deg', '#0a1530', '#0e1d40 60%', '#0c1a3a'), layers: [
    full(D(radial('mn', [[0, '#fff6d6'], [0.7, '#f2d48c'], [1, '#d9a441']]), radial('mh', [[0, '#f2d48c', 0.3], [1, '#f2d48c', 0]])) + C(812, 92, 90, 'url(#mh)') + C(812, 92, 44, 'url(#mn)') + C(800, 82, 7, '#e2b04e', "opacity='.35'") + C(826, 104, 10, '#e2b04e', "opacity='.25'")),
    B(band(1040, 290, D(gold('kg', 1, 0)) + kumo(80, 70, 1) + kumo(330, 40, 0.8) + kumo(560, 90, 0.9) + kumo(900, 150, 0.7)), 100, { dir: -1, dur: 150 }),
    { kind: 'items', move: 'cross', child: 'k6-crane', items: [one(0, 36, 10, crane, { h: 0.5, d: 40, w: -10, d2: 1.6 }), one(0, 26, 7, crane, { h: 0.5, d: 40, w: -14, d2: 1.4, w2: -0.6 })] },
    { kind: 'tile', bg: seigaiha, size: [42, 21], anim: 'pan', tx: 42, ty: 0, dur: 14, mask: 'linear-gradient(180deg, transparent 52%, #000 70%)' }
  ]});

  // 158. Gold fireworks over a city and its reflection.
  const burst = (c1, c2, n, seed) => {
    const r = K.rng(seed);
    let s = D(radial('bc', [[0, c2, 0.5], [1, c2, 0]])) + C(100, 100, 30, 'url(#bc)');
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI + r() * 0.05, d = 70 + r() * 22, x = 100 + Math.cos(a) * d, y = 100 + Math.sin(a) * d + d * 0.08;
      s += L(`M${f1(100 + Math.cos(a) * 22)} ${f1(100 + Math.sin(a) * 22)}Q${f1(100 + Math.cos(a) * d * 0.7)} ${f1(100 + Math.sin(a) * d * 0.7)} ${f1(x)} ${f1(y)}`, c1, 1.3, "opacity='.75'") + C(x, y, 2.4, c2);
    }
    return pic(200, 200, s);
  };
  const skyline = (() => {
    const r = K.rng(158);
    let s = '', x = 0;
    while (x < W) {
      const w = 22 + r() * 40, h = 30 + r() * 70;
      s += R(x, 236 - h, w - 2, h, '#0b0d1c');
      for (let yy = 236 - h + 7; yy < 230; yy += 9) for (let xx = x + 5; xx < x + w - 7; xx += 8) if (r() < 0.2) s += R(xx, yy, 2.5, 3.5, '#f2c25c', `opacity='${f1(0.4 + r() * 0.5)}'`);
      x += w;
    }
    return s + R(0, 236, W, 54, '#0a0c1a') + L('M0 236H1040', '#3a3020', 1);
  })();
  scenes.push({ id: 158, name: 'זיקוקים', css: lin('180deg', '#060816', '#10162e 75%', '#1b1a26'), layers: [
    full(starfield(158, 60, '#f6e3b0', 150) + skyline),
    items([[14, 30, 62, '#f2c25c', '#fff0bd', 28], [78, 26, 70, '#e9b44c', '#fff6d6', 32], [44, 22, 46, '#f6d384', '#ffffff', 22], [62, 42, 40, '#e08a6a', '#ffd7c4', 20], [92, 46, 34, '#f2c25c', '#fff0bd', 18]].map(([x, y, s, c1, c2, n], i) => one(x, y, s, burst(c1, c2, n, 1580 + i), { d2: 3.4 + i * 0.35, w2: -i * 1.1 })), 'k6-burst'),
    full([[146, 44], [811, 50], [458, 32], [645, 28], [957, 24]].map(([x, w]) => [0, 1, 2, 3, 4, 5].map((k) => L(`M${f1(x - w * (1 - k * 0.14) / 2 + (k % 2) * 4)} ${244 + k * 8}H${f1(x + w * (1 - k * 0.14) / 2 - (k % 2) * 3)}`, '#ffd98a', 1.4, `opacity='${f1((0.75 - k * 0.11) * 100) / 100}'`)).join('')).join(''), 'k6-ripple', 3)
  ]});

  // 159. A royal sunrise behind palace domes, over a golden sea.
  const palace = (() => {
    let s = D(grad('pl', [[0, '#3a1c36'], [1, '#1d0f22']]));
    const tower = (x, top, w, roof) => R(x - w / 2, top, w, 250 - top, 'url(#pl)') + P(`M${x - w / 2 - 4} ${top}L${x} ${top - roof}L${x + w / 2 + 4} ${top}Z`, 'url(#pl)') + L(`M${x} ${top - roof}V${top - roof - 16}`, '#1d0f22', 1.4) + P(`M${x} ${top - roof - 16}L${x + 12} ${top - roof - 12}L${x} ${top - roof - 8}Z`, '#f2c25c') +
      L(`M${x - w / 2 - 4} ${top}L${x} ${top - roof}L${x + w / 2 + 4} ${top}`, '#ffd98a', 1.2, "opacity='.6'") + R(x - 2.5, top + 16, 5, 9, '#f2c25c', "opacity='.7' rx='2.5'");
    const wall = (x0, x1, top) => { let d = `M${x0} 250V${top}`; for (let x = x0; x < x1; x += 12) d += `H${x + 6}V${top - 7}H${x + 12}V${top}`; return P(d + `V250Z`, 'url(#pl)'); };
    s += wall(640, 960, 196) + wall(700, 900, 160) + tower(800, 110, 44, 58) + tower(720, 150, 30, 40) + tower(880, 150, 30, 40) + tower(652, 176, 24, 30) + tower(948, 176, 24, 30);
    s += P('M786 250V222Q800 206 814 222V250Z', '#f2c25c', "opacity='.4'");
    for (let i = 0; i < 6; i++) s += R(712 + i * 34, 178, 5, 9, '#f2c25c', "opacity='.5' rx='2.5'");
    return s;
  })();
  scenes.push({ id: 159, name: 'זריחה מלכותית', css: lin('180deg', '#2a1640', '#6e3456 38%', '#d07a4a 66%', '#f2b45c'), layers: [
    { kind: 'round', bg: pic(200, 200, D(radial('r', [[0, '#fff0bd', 0.5], [1, '#fff0bd', 0]], " gradientUnits='userSpaceOnUse' cx='100' cy='100' r='100'")) + Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * 2 * Math.PI, b = a + Math.PI / 30; return P(`M100 100L${f1(100 + Math.cos(a) * 100)} ${f1(100 + Math.sin(a) * 100)}L${f1(100 + Math.cos(b) * 100)} ${f1(100 + Math.sin(b) * 100)}Z`, 'url(#r)'); }).join('')), anim: 'spin', dur: 220, sz: '320cqh', at: '77% 62%', op: 0.5 },
    items([one(77, 62, 60, glow('#fff0bd', 0.7), { d2: 7 }), one(77, 62, 30, pic(100, 100, D(radial('s', [[0, '#fffbe8'], [0.6, '#ffe39a'], [1, '#f2a83c']])) + C(50, 50, 48, 'url(#s)')), { d2: 7 })], 'k6-breathe'),
    full(P('M0 206L90 170 170 190 260 150 350 182 440 160 520 196 600 176V250H0Z', '#7a3f5a', "opacity='.8'") + L('M0 206L90 170 170 190 260 150 350 182 440 160 520 196 600 176', '#f6b16a', 1.2, "opacity='.7'") + P('M0 226L120 200 230 220 340 196 460 222 580 204 640 224V250H0Z', '#4e2440') + palace),
    full(R(0, 246, 1040, 44, '#2a1430') + L('M0 246H1040', '#f6b16a', 1, "opacity='.5'")),
    full(D(grad('gp', [[0, '#ffe39a', 0], [0.5, '#ffe39a', 0.95], [1, '#ffe39a', 0]], 1, 0)) + [[252, 70], [259, 58], [266, 84], [273, 50], [281, 96]].map(([y, w], i) => L(`M${800 - w + (i % 2) * 14} ${y}H${800 + w - (i % 2) * 10}`, 'url(#gp)', 1.6)).join(''), 'k6-ripple', 2.6),
    { kind: 'items', move: 'crossr', child: 'k6-bird', items: [[0, 26, 3.4, 30], [0, 31, 2.6, 30], [0, 22, 2.2, 30]].map(([x, y, s, d], i) => one(x, y, s, pic(40, 20, P('M20 12C15 4 7 2 1 4C8 5 13 9 18 14L20 16L22 14C27 9 32 5 39 4C33 2 25 4 20 12Z', '#2a1430')), { h: 0.5, d, w: -f1(i * 1.4), d2: 0.45, w2: -i * 0.15 })) }
  ]});

  // 160. A total eclipse: fine gold corona streaks around a black disc.
  const corona = (() => {
    const r = K.rng(160);
    let s = '';
    for (let i = 0; i < 140; i++) {
      const a = r() * 2 * Math.PI, l = 30 + r() * r() * 66, w = 0.4 + r() * 1.2;
      s += L(`M${f1(100 + Math.cos(a) * 30)} ${f1(100 + Math.sin(a) * 30)}L${f1(100 + Math.cos(a) * (30 + l))} ${f1(100 + Math.sin(a) * (30 + l))}`, 'url(#cs)', w, `opacity='${f1((0.25 + r() * 0.6) * 100) / 100}'`);
    }
    return pic(200, 200, D(radial('cs', [[0.3, '#fff6d6', 1], [0.55, '#f2c25c', 0.6], [1, '#f2c25c', 0]], " gradientUnits='userSpaceOnUse' cx='100' cy='100' r='100'")) + s);
  })();
  const moon = pic(100, 100, D(radial('rim', [[0.88, '#000000', 0], [0.95, '#fff2c4', 0.9], [1, '#fff2c4', 0]])) + C(50, 50, 50, 'url(#rim)') + C(50, 50, 45, '#050302'));
  scenes.push({ id: 160, name: 'ליקוי חמה', css: rad('circle at 70% 42%', '#3a2810', '#140d06 40%', '#050302'), layers: [
    full(starfield(160, 120)),
    items([one(70, 42, 96, glow('#f2c25c', 0.4), { d2: 6 })], 'k6-breathe'),
    { kind: 'round', bg: corona, anim: 'spin', dur: 300, sz: '120cqh', at: '70% 42%' },
    items([one(70, 42, 40, moon)], 'k6-pin'),
    items([one(70, 42, 40, pic(100, 100, D(radial('dg', [[0, '#fff6d6', 0.9], [1, '#fff6d6', 0]])) + C(17, 17, 14, 'url(#dg)') + P('M17 3C17.6 14 20 16.4 31 17C20 17.6 17.6 20 17 31C16.4 20 14 17.6 3 17C14 16.4 16.4 14 17 3Z', '#ffffff')), { d2: 3.2 })], 'k6-ring')
  ]});

  // 186. A jewelled crown floating on deep velvet.
  const crown = (() => {
    let s = D(gold('cr', 1, 1), radial('rb', [[0, '#ff8a9a'], [0.6, '#c3122e'], [1, '#6a0516']], " cx='.35' cy='.3'"), radial('sp', [[0, '#9fc4ff'], [0.6, '#1f4fb8'], [1, '#0b2160']], " cx='.35' cy='.3'"), radial('em', [[0, '#9ff0c4'], [0.6, '#12935a'], [1, '#05452a']], " cx='.35' cy='.3'"), radial('pr', [[0, '#ffffff'], [0.7, '#efe6dc'], [1, '#bba99a']], " cx='.35' cy='.3'"));
    s += P('M30 150L20 70L62 110L80 50L100 100L120 50L138 110L180 70L170 150Z', 'url(#cr)') + P('M30 150L20 70L62 110L80 50L100 100L120 50L138 110L180 70L170 150Z', 'none', "stroke='#fff2c4' stroke-width='1.4' opacity='.8'");
    s += R(26, 140, 148, 26, 'url(#cr)', "rx='4'") + L('M30 146H170M30 160H170', '#7a4a12', 1, "opacity='.6'");
    s += [[20, 70], [80, 50], [120, 50], [180, 70], [100, 100]].map(([x, y]) => C(x, y - 6, 7, 'url(#pr)')).join('') + C(100, 30, 8, 'url(#cr)') + L('M100 16V44M88 30H112', 'url(#cr)', 5);
    s += E(100, 153, 9, 7, 'url(#rb)') + E(62, 153, 7, 6, 'url(#sp)') + E(138, 153, 7, 6, 'url(#sp)') + E(40, 153, 5, 5, 'url(#em)') + E(160, 153, 5, 5, 'url(#em)') + E(100, 124, 7, 9, 'url(#em)') + E(62, 128, 5, 6, 'url(#rb)') + E(138, 128, 5, 6, 'url(#rb)');
    return pic(200, 180, s);
  })();
  scenes.push({ id: 186, name: 'כתר מלכותי', css: rad('ellipse at 74% 45%', '#5a1830', '#2c0a1a 55%', '#14040b'), layers: [
    { kind: 'round', bg: pic(200, 200, D(radial('r', [[0, '#ffe39a', 0.35], [1, '#ffe39a', 0]], " gradientUnits='userSpaceOnUse' cx='100' cy='100' r='100'")) + Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 2 * Math.PI, b = a + Math.PI / 20; return P(`M100 100L${f1(100 + Math.cos(a) * 100)} ${f1(100 + Math.sin(a) * 100)}L${f1(100 + Math.cos(b) * 100)} ${f1(100 + Math.sin(b) * 100)}Z`, 'url(#r)'); }).join('')), anim: 'spin', dur: 160, sz: '200cqh', at: '76% 46%', op: 0.6 },
    full(P('M0 290C120 230 260 250 380 290Z', '#000000', "opacity='.25'") + [[120, 80], [220, 150], [80, 200], [330, 60]].map(([x, y]) => P(`M${x} ${y - 14}C${x + 4} ${y - 4} ${x + 4} ${y - 4} ${x + 12} ${y}C${x + 4} ${y + 4} ${x + 4} ${y + 4} ${x} ${y + 14}C${x - 4} ${y + 4} ${x - 4} ${y + 4} ${x - 12} ${y}C${x - 4} ${y - 4} ${x - 4} ${y - 4} ${x} ${y - 14}Z`, '#e8c47a', "opacity='.18'")).join('')),
    items([one(76, 46, 66, crown, { h: 0.9, d2: 6 })], 'k6-float'),
    items([[71, 37, 8], [80, 37, 7], [76, 26, 9], [69, 58, 6], [84, 58, 6]].map(([x, y, s], i) => one(x, y, s, glint(), { d2: 2.4 + i * 0.4, w2: -i * 0.9 })), 'k6-glintf'),
    { kind: 'items', move: 'rise', child: 'k6-mote', items: [[8, 1.4, 14], [20, 1.1, 18], [33, 1.6, 16], [46, 1.2, 20], [58, 1.5, 15], [92, 1.2, 19]].map(([x, s, d], i) => one(x, 0, s, glow('#ffe7a8', 0.9), { d, w: -i * 2.7, d2: 2, w2: -i * 0.4 })) }
  ]});

  // 187. Gold coins tumbling down past two neat stacks.
  const coin = pic(60, 60, D(gold('cn', 1, 1), gold('cn2', 0, 1)) + C(30, 30, 28, 'url(#cn)') + C(30, 30, 22, 'url(#cn2)') + C(30, 30, 22, 'none', "stroke='#7a4a12' stroke-width='1' opacity='.6'") +
    P('M30 16L33.5 25.5L43.5 26L35.6 32L38.4 41.6L30 36L21.6 41.6L24.4 32L16.5 26L26.5 25.5Z', '#fff0bd', "opacity='.9'") + P('M14 22A18 18 0 0 1 26 12', 'none', "stroke='#fff6d6' stroke-width='2' stroke-linecap='round' opacity='.8'"));
  const stack = (x, n, y0) => {
    let s = '';
    for (let i = 0; i < n; i++) { const y = y0 - i * 9; s += R(x - 34, y - 4, 68, 9, 'url(#sk)') + E(x, y - 4, 34, 7, 'url(#st)') + L(`M${x - 34} ${y + 5}H${x + 34}`, '#6a400e', 0.8, "opacity='.5'"); }
    return s;
  };
  scenes.push({ id: 187, name: 'מטבעות זהב', css: rad('ellipse at 50% 30%', '#2a3550', '#141c30 55%', '#0a0e1a'), layers: [
    full(D(radial('gw', [[0, '#f2c25c', 0.22], [1, '#f2c25c', 0]])) + E(150, 250, 220, 90, 'url(#gw)') + E(900, 250, 220, 90, 'url(#gw)')),
    { kind: 'items', move: 'fall', child: 'k6-flip', items: [[30, 7, 9], [41, 5.5, 11], [54, 8.5, 8], [63, 6.5, 10], [72, 7.5, 9.5], [36, 5, 12], [58, 5, 13], [68, 5.5, 11.5]].map(([x, s, d], i) => one(x, 0, s, coin, { d, w: -f1((i * 3.9) % d), d2: 0.5 + (i % 3) * 0.15, w2: -i * 0.2 })) },
    full(D(gold('sk', 1, 0, [[0, '#8a5614'], [0.3, '#f2cf7a'], [0.5, '#fff0bd'], [0.75, '#c98f2a'], [1, '#7a4a12']]), gold('st', 1, 1)) + stack(110, 9, 280) + stack(190, 6, 286) + stack(880, 8, 282) + stack(960, 11, 286) + stack(810, 4, 290)),
    items([[10.6, 52, 7], [18.3, 70, 6], [92.3, 41, 7], [84.6, 60, 5]].map(([x, y, s], i) => one(x, y, s, glint(), { d2: 2.4 + i * 0.5, w2: -i * 1.1 })), 'k6-glint')
  ]});

  // 188. Gold filigree butterflies over dark emerald, among line-drawn vines.
  const butterfly = (seed) => {
    const r = K.rng(seed), tint = K.mix('#f2c25c', '#fff0bd', r());
    const wing = 'M50 50C40 20 14 8 6 22C0 34 18 48 46 54C22 58 12 72 20 84C30 94 44 78 50 58';
    const inner = 'M48 50C38 30 22 22 16 30C12 38 26 46 44 52M46 56C30 62 24 70 28 78C34 84 42 74 48 60';
    return pic(100, 100, D(grad('bw', [[0, tint, 0.85], [1, '#b9801f', 0.6]], 1, 1)) +
      `<g class='l'>${P(wing + 'Z', 'url(#bw)')}${L(wing, '#fff0bd', 1.2)}${L(inner, '#7a4a12', 0.9, "opacity='.6'")}${C(22, 26, 3, '#fff6d6', "opacity='.8'")}</g>` +
      `<g transform='translate(100 0) scale(-1 1)'>${P(wing + 'Z', 'url(#bw)')}${L(wing, '#fff0bd', 1.2)}${L(inner, '#7a4a12', 0.9, "opacity='.6'")}${C(22, 26, 3, '#fff6d6', "opacity='.8'")}</g>` +
      E(50, 56, 3, 16, '#5a3608') + L('M49 40C46 30 42 26 38 24M51 40C54 30 58 26 62 24', '#e8c47a', 0.9));
  };
  const vine = (flip) => `<g transform='${flip ? 'translate(1040 0) scale(-1 1)' : ''}'>` + L('M-10 280C40 220 30 160 90 120S150 40 120 -10', 'url(#vg)', 2) + L('M60 160C30 150 20 130 26 116C40 120 54 136 60 160ZM94 112C120 100 136 108 140 120C124 126 104 122 94 112ZM110 50C90 40 86 24 92 12C104 20 110 34 110 50Z', '#e8c47a', 1.2) +
    [[42, 216], [100, 84]].map(([x, y]) => [0, 72, 144, 216, 288].map((a) => E(x, y - 7, 4, 7, 'none', `stroke='#e8c47a' stroke-width='1' transform='rotate(${a} ${x} ${y})'`)).join('') + C(x, y, 2.4, '#f2c25c')).join('') + '</g>';
  scenes.push({ id: 188, name: 'פרפרי זהב', css: rad('ellipse at 50% 40%', '#0f3a32', '#0a2620 55%', '#05140f'), layers: [
    full(D(gold('vg', 1, 1)) + vine(false) + vine(true), 'k6-breathe', 8, { op: 0.8 }),
    items([[24, 36, 34], [70, 28, 28], [87, 62, 22], [40, 66, 18], [56, 22, 15]].map(([x, y, s], i) => one(x, y, s, butterfly(188 + i), { d2: 5 + i * 0.9, w2: -i * 1.7 })), 'k6-wander'),
    items([[24, 36, 34], [70, 28, 28], [87, 62, 22], [40, 66, 18], [56, 22, 15]].map(([x, y, s], i) => one(x, y, s, glow('#ffe39a', 0.25), { d2: 5 + i * 0.9, w2: -i * 1.7 })), 'k6-wander'),
    items([[14, 20, 5], [62, 48, 4.5], [92, 30, 5]].map(([x, y, s], i) => one(x, y, s, glint(), { d2: 2.6 + i * 0.5, w2: -i * 1.2 })), 'k6-glint')
  ]});

  // 189. A golden lotus opening on dark water, with quiet rings.
  const lotus = (() => {
    let s = D(gold('lt', 1, 1), grad('lf', [[0, '#fff0bd', 0.35], [1, '#d9a441', 0.08]]));
    const petal = (a, len, w) => `<g transform='rotate(${a} 100 120)'>` + P(`M100 120C${100 - w} ${120 - len * 0.4} ${100 - w * 0.6} ${120 - len * 0.85} 100 ${120 - len}C${100 + w * 0.6} ${120 - len * 0.85} ${100 + w} ${120 - len * 0.4} 100 120Z`, 'url(#lf)', "stroke='url(#lt)' stroke-width='1.6'") + L(`M100 118V${120 - len * 0.85}`, '#f2d48c', 0.7, "opacity='.6'") + '</g>';
    [[-70, 54, 16], [70, 54, 16], [-48, 66, 18], [48, 66, 18], [-24, 76, 18], [24, 76, 18], [0, 84, 18]].forEach(([a, l, w]) => { s += petal(a, l, w); });
    s += E(100, 124, 70, 9, 'none', "stroke='url(#lt)' stroke-width='1.4'") + E(100, 124, 54, 6, 'none', "stroke='url(#lt)' stroke-width='.8' opacity='.7'");
    return pic(200, 140, s);
  })();
  const ring = pic(240, 60, E(120, 30, 118, 28, 'none', "stroke='#e8c47a' stroke-width='1.6'"));
  scenes.push({ id: 189, name: 'לוטוס זהוב', css: lin('180deg', '#0c1424', '#101a2e 55%', '#0a1220'), layers: [
    full(starfield(189, 50, '#f6e3b0', 120) + R(0, 168, W, 122, '#081020') + L('M0 168H1040', '#3a4a6a', 1, "opacity='.6'") + D(radial('rf', [[0, '#f2c25c', 0.28], [1, '#f2c25c', 0]])) + E(208, 200, 110, 34, 'url(#rf)') + E(842, 200, 80, 26, 'url(#rf)')),
    items([...[0, 1, 2].map((k) => one(20, 62, 60, ring, { h: 0.25, d2: 9, w2: -k * 3 })), ...[0, 1, 2].map((k) => one(81, 63, 44, ring, { h: 0.25, d2: 9, w2: -(k * 3 + 1.5) }))], 'k6-ring2'),
    items([one(20, 42, 64, lotus, { h: 0.7, d2: 7 }), one(81, 48, 46, lotus, { h: 0.7, d2: 8, w2: -3 })], 'k6-bloom'),
    full(L('M168 196H252M180 212H240M196 228H224M822 200H870M832 214H860', '#f2d48c', 1.2, "opacity='.55'"), 'k6-ripple', 4),
    items([[16, 22, 5], [27, 30, 4], [77, 26, 4.5]].map(([x, y, s], i) => one(x, y, s, glint(), { d2: 2.6 + i * 0.5, w2: -i })), 'k6-glint')
  ]});

  // 190. A gold hourglass: grains fall from the neck onto the growing mound.
  const hourglass = pic(120, 200, D(gold('hg', 1, 0), grad('gl', [[0, '#ffffff', 0.25], [0.5, '#ffffff', 0.06], [1, '#ffffff', 0.18]], 1, 0), grad('sand', [[0, '#f6d384'], [1, '#c98f2a']])) +
    P('M26 20C26 70 56 86 58 100C56 114 26 130 26 180H94C94 130 64 114 62 100C64 86 94 70 94 20Z', 'url(#gl)') +
    P('M36 52C40 72 54 84 58 96H62C66 84 80 72 84 52Z', 'url(#sand)') + P('M32 180C34 160 46 150 60 146C74 150 86 160 88 180Z', 'url(#sand)') +
    P('M26 20C26 70 56 86 58 100C56 114 26 130 26 180H94C94 130 64 114 62 100C64 86 94 70 94 20Z', 'none', "stroke='#fff6d6' stroke-width='1.4' opacity='.75'") + L('M33 28C34 64 50 80 54 92', '#ffffff', 2, "opacity='.45'") +
    R(10, 6, 100, 14, 'url(#hg)', "rx='4'") + R(10, 180, 100, 14, 'url(#hg)', "rx='4'") + R(14, 20, 6, 160, 'url(#hg)') + R(100, 20, 6, 160, 'url(#hg)') + C(17, 13, 3, '#fff0bd') + C(103, 13, 3, '#fff0bd') + C(17, 187, 3, '#fff0bd') + C(103, 187, 3, '#fff0bd'));
  const grain = pic(10, 10, C(5, 5, 3.5, '#f6d384'));
  const dial = (() => {
    let s = C(100, 100, 96, 'none', "stroke='#d9ad5a' stroke-width='1.2'") + C(100, 100, 80, 'none', "stroke='#d9ad5a' stroke-width='.6'");
    for (let i = 0; i < 60; i++) { const a = (i / 60) * 2 * Math.PI, k = i % 5 ? 90 : 82; s += L(`M${f1(100 + Math.cos(a) * k)} ${f1(100 + Math.sin(a) * k)}L${f1(100 + Math.cos(a) * 96)} ${f1(100 + Math.sin(a) * 96)}`, '#d9ad5a', i % 5 ? 0.5 : 1.4); }
    return pic(200, 200, s);
  })();
  scenes.push({ id: 190, name: 'שעון חול', css: rad('ellipse at 76% 50%', '#2a2a4a', '#16162c 55%', '#0a0a18'), layers: [
    { kind: 'round', bg: dial, anim: 'spin', dur: 120, sz: '150cqh', at: '76% 50%', op: 0.35 },
    full(starfield(190, 60, '#f6e3b0')),
    items([one(76, 50, 50, glow('#f2c25c', 0.3), { d2: 6 }), one(76, 50, 84, glow('#f2c25c', 0.18), { d2: 6 })], 'k6-breathe'),
    items([one(76, 50, 50, hourglass, { h: 200 / 120 })], 'k6-pin'),
    items([0, 1, 2, 3, 4, 5].map((k) => one(76, 50.6, 1.1, grain, { d2: 0.9, w2: -k * 0.15 })), 'k6-grain'),
    items([[16, 30, 6], [30, 66, 5], [58, 22, 5]].map(([x, y, s], i) => one(x, y, s, glint(), { d2: 2.6 + i * 0.5, w2: -i * 1.2 })), 'k6-glint')
  ]});

  return scenes;
})());
  }, 'gold');

  // ====================================== new subjects in older collections
  const GROUP = { 161: 'anim1', 166: 'anim2', 168: 'anim2', 181: 'anim5' };
  A.register([161, 166, 168, 181], function (K) {
    const scenes = (function () {
  const { pic, stretch, lin, rad, grad, radial, B, band, one } = K;
  const W = 1040, H = 290;
  const f1 = (n) => Math.round(n * 10) / 10;
  const P = (d, f, e = '') => `<path d='${d}' fill='${f}' ${e}/>`;
  const L = (d, c, w = 1, e = '') => P(d, 'none', `stroke='${c}' stroke-width='${w}' stroke-linecap='round' stroke-linejoin='round' ${e}`);
  const C = (x, y, r, f, e = '') => `<circle cx='${f1(x)}' cy='${f1(y)}' r='${f1(r)}' fill='${f}' ${e}/>`;
  const E = (x, y, rx, ry, f, e = '') => `<ellipse cx='${f1(x)}' cy='${f1(y)}' rx='${f1(rx)}' ry='${f1(ry)}' fill='${f}' ${e}/>`;
  const R = (x, y, w, h, f, e = '') => `<rect x='${f1(x)}' y='${f1(y)}' width='${f1(w)}' height='${f1(h)}' fill='${f}' ${e}/>`;
  const D = (...s) => `<defs>${s.join('')}</defs>`;
  const full = (s, anim = 'none', dur = 30, more = {}) => ({ kind: 'full', bg: stretch(W, H, s), anim, dur, ...more });
  const items = (list, child, more = {}) => ({ kind: 'items', move: 'stay', child, items: list, ...more });
  const glow = (c, a = 0.5) => pic(100, 100, D(radial('g', [[0, c, a], [0.35, c, a * 0.35], [1, c, 0]])) + C(50, 50, 50, 'url(#g)'));
  const starfield = (seed, n, c, y1 = H, big = 1.4) => {
    const r = K.rng(seed);
    let s = '';
    for (let i = 0; i < n; i++) s += C(r() * W, r() * y1, 0.35 + r() * r() * big, c, `opacity='${f1((0.25 + r() * 0.65) * 100) / 100}'`);
    return s;
  };
  const scenes = [];

  // 161. A lit Ferris wheel on a pier; the gondolas stay level as it turns.
  const N = 8;
  const wheel = (() => {
    let s = D(radial('hb', [[0, '#fff3cf'], [1, '#c9905a']]));
    s += C(100, 100, 90, 'none', "stroke='#e7c9d8' stroke-width='2.4'") + C(100, 100, 82, 'none', "stroke='#e7c9d8' stroke-width='1'") + C(100, 100, 30, 'none', "stroke='#e7c9d8' stroke-width='1'");
    for (let k = 0; k < N; k++) {
      const a = (k / N) * 2 * Math.PI, b = a + Math.PI / N;
      s += L(`M100 100L${f1(100 + Math.cos(a) * 90)} ${f1(100 + Math.sin(a) * 90)}`, '#e7c9d8', 1.4) + L(`M${f1(100 + Math.cos(a) * 82)} ${f1(100 + Math.sin(a) * 82)}L${f1(100 + Math.cos(b) * 30)} ${f1(100 + Math.sin(b) * 30)}`, '#e7c9d8', 0.6, "opacity='.7'");
    }
    for (let i = 0; i < 40; i++) { const a = (i / 40) * 2 * Math.PI; s += C(100 + Math.cos(a) * 90, 100 + Math.sin(a) * 90, 2, i % 2 ? '#ffd98a' : '#ff9fc8') + C(100 + Math.cos(a) * 90, 100 + Math.sin(a) * 90, 4.5, i % 2 ? '#ffd98a' : '#ff9fc8', "opacity='.25'"); }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 2 * Math.PI; s += C(100 + Math.cos(a) * 56, 100 + Math.sin(a) * 56, 1.4, '#fff3cf'); }
    return pic(200, 200, s + C(100, 100, 9, 'url(#hb)'));
  })();
  const gondola = (c) => pic(40, 40, L('M20 20V25', '#e7c9d8', 1) + P('M12 25H28L27 34Q20 37 13 34Z', c) + R(14, 27, 12, 4, '#fff1c8', "opacity='.85' rx='1'") + P('M11 25Q20 21 29 25Z', '#3a2f55'));
  const wx = 28, wy = 42, WR = 31; // centre (% of width, % of height) and rim radius (cqh)
  const pier = (() => {
    const hx = wx * 10.4, hy = wy * 2.9;
    let s = starfield(161, 90, '#e8e4ff', 200);
    const r = K.rng(1611);
    let x = 470;
    while (x < W) { const w = 18 + r() * 30, h = 14 + r() * 40; s += R(x, 238 - h, w - 2, h, '#231f45'); for (let k = 0; k < 3; k++) if (r() < 0.7) s += R(x + 4 + r() * (w - 10), 238 - h + 4 + r() * (h - 8), 2.5, 3, '#ffd98a', "opacity='.6'"); x += w; }
    s += R(0, 238, W, 52, '#16142e') + R(0, 236, W, 4, '#2c2652') + L('M0 228H1040', '#3a3366', 1.2) + L(Array.from({ length: 27 }, (_, i) => `M${i * 40} 228V238`).join(''), '#3a3366', 1);
    s += P(`M${hx - 66} 238L${hx - 4} ${hy}H${hx + 4}L${hx + 66} 238H${hx + 54}L${hx} ${hy + 16}L${hx - 54} 238Z`, '#2c2652') + L(`M${hx - 44} 196H${hx + 44}M${hx - 24} 160H${hx + 24}`, '#2c2652', 3);
    s += L('M600 120Q700 170 800 128Q880 166 960 122', '#5a4a7a', 1) + [620, 650, 680, 710, 740, 770, 820, 850, 880, 910, 940].map((xx, i) => { const y = xx < 800 ? 120 + 4 * 50 * ((xx - 600) / 200) * (1 - (xx - 600) / 200) * 1 : 128 + 4 * 38 * ((xx - 800) / 160) * (1 - (xx - 800) / 160); return C(xx, y + 2, 2.2, i % 2 ? '#ffd98a' : '#ff9fc8') + C(xx, y + 2, 6, i % 2 ? '#ffd98a' : '#ff9fc8', "opacity='.2'"); }).join('');
    s += P('M820 238V206L860 186L900 206V238Z', '#2c2652') + P('M812 208L860 176L908 208Z', '#4a3a6e') + L('M812 208L860 176L908 208', '#ffd98a', 1.2) + [826, 846, 866, 886].map((xx) => R(xx, 214, 8, 14, '#ffd98a', "opacity='.45' rx='2'")).join('');
    return s;
  })();
  const reflections = (() => {
    const hx = wx * 10.4;
    let s = '';
    for (let k = 0; k < 7; k++) s += L(`M${f1(hx - 70 + k * 6)} ${250 + k * 6}H${f1(hx + 70 - k * 8)}`, k % 2 ? '#ffd98a' : '#ff9fc8', 1.4, `opacity='${f1((0.55 - k * 0.06) * 100) / 100}'`);
    for (let k = 0; k < 4; k++) s += L(`M${830 + k * 4} ${252 + k * 8}H${890 - k * 4}`, '#ffd98a', 1.2, `opacity='${f1((0.5 - k * 0.1) * 100) / 100}'`);
    return s;
  })();
  scenes.push({ id: 161, name: 'גלגל ענק', css: lin('180deg', '#121a38', '#272a56 55%', '#4e3560 82%', '#251d40'), layers: [
    full(pier),
    items([one(wx, wy, 90, glow('#ff9fc8', 0.3), { d2: 5 })], 'kx-breathe'),
    { kind: 'round', bg: wheel, anim: 'spin', dur: 48, sz: f1((WR * 2) / 0.9) + 'cqh', at: `${wx}% ${wy}%` },
    items(Array.from({ length: N }, (_, k) => one(wx, wy, 15, gondola(k % 2 ? '#ff8fb8' : '#ffc76a'), { d2: 48, w2: -f1((k / N) * 48 * 100) / 100 })), 'kx-ride'),
    full(reflections, 'kx-shimmer', 3)
  ]});

  // 166. The Milky Way rising over desert mesas.
  const galaxy = (() => {
    let s = D(radial('mw', [[0, '#f3e6ff', 0.5], [0.45, '#b9a6e6', 0.22], [1, '#7a6ac0', 0]]), radial('core', [[0, '#fff0dc', 0.75], [0.5, '#f5c09a', 0.28], [1, '#f5c09a', 0]]), radial('pk', [[0, '#e9a2c8', 0.3], [1, '#e9a2c8', 0]]));
    s += `<g transform='rotate(-9 520 150)'>` + E(520, 150, 680, 84, 'url(#mw)') + E(300, 160, 260, 70, 'url(#pk)') + E(420, 150, 320, 36, 'url(#core)') + E(700, 146, 220, 22, 'url(#core)', "opacity='.7'");
    const r = K.rng(166);
    for (let i = 0; i < 560; i++) { const x = -120 + r() * 1280, g = (r() + r() + r() - 1.5) * 46; s += C(x, 150 + g, 0.3 + r() * r() * 1.1, '#fff6ea', `opacity='${f1((0.3 + r() * 0.6) * 100) / 100}'`); }
    s += P('M-100 156C40 140 160 166 300 150S520 138 640 156 860 160 1140 146C980 152 860 166 700 162S440 150 300 160 60 162 -100 156Z', '#0b0d26', "opacity='.55'");
    s += P('M180 146C240 138 300 150 360 142C320 152 260 156 180 146ZM560 150C620 144 690 158 760 150C700 162 630 160 560 150Z', '#0b0d26', "opacity='.45'");
    return s + '</g>';
  })();
  const mesas = P('M0 240C18 238 30 232 40 222L50 212C54 208 60 207 68 207H118C126 207 130 210 134 216L146 232C160 240 220 240 280 238C296 236 304 226 312 210L320 198C324 192 330 190 340 190H404C414 190 420 194 424 202L436 226C446 238 520 240 600 238C616 236 626 228 634 222C640 218 650 216 660 216H690C700 216 706 220 712 228C724 238 860 240 1040 238V290H0Z', '#120f22') +
    L('M50 212C54 208 60 207 68 207H118C126 207 130 210 134 216M320 198C324 192 330 190 340 190H404C414 190 420 194 424 202M634 222C640 218 650 216 660 216H690C700 216 706 220 712 228', '#8a76b0', 1.2, "opacity='.6'") + L('M76 207L72 232M100 207L104 236M352 190L346 228M388 190L394 232', '#1e1a36', 1.4) + P('M0 252Q260 240 520 252T1040 250V290H0Z', '#0a0816') +
    L('M860 252V214M860 226Q850 220 846 206M860 222Q872 214 874 200', '#0a0816', 4) + L('M846 206Q842 200 846 196M874 200Q878 194 874 190', '#0a0816', 3);
  scenes.push({ id: 166, name: 'שביל החלב', css: lin('180deg', '#04050e', '#0b0f2c 45%', '#1d1a3c 78%', '#3a2a48'), layers: [
    full(starfield(1661, 220, '#e9e6ff')),
    full(galaxy, 'kx-breathe2', 14),
    full(starfield(1662, 26, '#ffffff', 230, 2.2), 'kx-tw', 4),
    { kind: 'streak', bg: lin('90deg', 'transparent', 'rgba(255,255,255,.85)'), anim: 'shoot', dur: 13, delay: -6 },
    full(mesas)
  ]});

  // 168. Kites over a green hill on a breezy day.
  const kite = (body, tail, c2) => pic(100, 300, L('M50 52Q60 180 50 300', '#ffffff', 0.9, "opacity='.75'") + body + L(tail, c2, 1.6) +
    [0.3, 0.55, 0.8].map((t, i) => `<g transform='translate(${f1(50 - 30 * t + (i % 2 ? 8 : -6))} ${f1(78 + 80 * t)})'>` + P('M0 0L-7 -4V4ZM0 0L7 -4V4Z', c2) + '</g>').join(''));
  const diamondKite = kite(P('M50 6L78 40L50 80L22 40Z', '#ff6b6b') + P('M50 6L78 40H50Z', '#ffb36b') + P('M50 40H22L50 80Z', '#ffb36b') + L('M50 6V80M22 40H78', '#7a2a2a', 1.2, "opacity='.6'"), 'M50 80C40 100 60 116 46 136S40 168 30 190', '#ffd36b');
  const deltaKite = kite(P('M50 10L92 62L50 52L8 62Z', '#4f7cff') + P('M50 10L50 52L8 62Z', '#7fe0ff') + L('M50 10V56', '#1f3a8a', 1.4, "opacity='.6'"), 'M50 56C60 80 40 100 54 122S60 150 50 176', '#ffffff');
  const starKite = kite(P('M50 4L60 30L88 32L66 50L74 78L50 62L26 78L34 50L12 32L40 30Z', '#ffd24a') + P('M50 4L60 30L50 62Z', '#ff9f3a', "opacity='.7'"), 'M50 64C38 88 60 104 46 128S38 160 44 184', '#ff6b9a');
  const cloud = (x, y, s, c) => `<g transform='translate(${x} ${y}) scale(${s})'>` + P('M0 40C0 28 12 22 24 26C26 10 48 4 60 16C68 6 90 8 94 24C108 22 118 32 116 42Z', c) + '</g>';
  scenes.push({ id: 168, name: 'עפיפונים', css: lin('180deg', '#4a9bd6', '#87c6ec 45%', '#c9e9f6 80%', '#e6f4ec'), layers: [
    B(band(1040, 290, cloud(60, 40, 1.2, '#ffffff') + cloud(380, 80, 0.8, '#f3fbff') + cloud(640, 30, 1, '#ffffff') + cloud(900, 96, 0.7, '#f3fbff')), 100, { dir: -1, dur: 140, op: 0.9 }),
    full(P('M0 232Q200 196 420 222T820 206 1040 216V290H0Z', '#8fca7a') + P('M0 250Q260 224 540 246T1040 238V290H0Z', '#6fb460') + P('M0 268Q300 252 620 268T1040 262V290H0Z', '#57a04c') + L('M0 232Q200 196 420 222T820 206 1040 216', '#c6e8a8', 1.4, "opacity='.7'")),
    items([one(18, 50, 30, diamondKite, { h: 3, d2: 3.6 }), one(68, 56, 24, deltaKite, { h: 3, d2: 3.1, w2: -1.2 }), one(87, 47, 28, starKite, { h: 3, d2: 4, w2: -2.1 })], 'kx-kite')
  ]});

  // 181. A bamboo grove with soft light and drifting leaves.
  const stalks = (list, c, hi, node, leafC) => {
    let s = '';
    list.forEach(([x, w, lean]) => {
      const top = -10, bot = 300, dx = lean;
      s += P(`M${x - w / 2} ${bot}L${x - w / 2 + dx} ${top}H${x + w / 2 + dx}L${x + w / 2} ${bot}Z`, c) + L(`M${x - w / 4} ${bot}L${x - w / 4 + dx} ${top}`, hi, w * 0.18, "opacity='.5'");
      for (let y = 30 + (x % 37); y < 290; y += 46 + (x % 13)) { const xx = x + dx * (1 - (y - top) / (bot - top)); s += L(`M${f1(xx - w / 2 - 1)} ${y}H${f1(xx + w / 2 + 1)}`, node, 1.8); if ((y + x) % 3 === 0) s += leaves(xx + w / 2, y, leafC, (x + y) % 2 ? 1 : -1); }
    });
    return s;
  };
  const leaves = (x, y, c, dir) => [0, 1, 2].map((i) => P(`M0 0C${10 * dir} -6 ${30 * dir} -6 ${44 * dir} ${4 + i * 6}C${28 * dir} 2 ${12 * dir} 4 0 0Z`, c, `transform='translate(${f1(x)} ${y}) rotate(${(i - 1) * 16 * dir})'`)).join('');
  const bambooLeaf = pic(40, 16, P('M2 8C10 2 26 2 38 8C26 13 10 13 2 8Z', '#5f9a4e') + L('M4 8H36', '#a8d48a', 0.7));
  scenes.push({ id: 181, name: 'יער במבוק', css: lin('180deg', '#dfeccf', '#b4d6a6 45%', '#7fb07a 80%', '#5e9160'), layers: [
    full(stalks([[60, 10, 4], [150, 8, -3], [250, 9, 2], [340, 7, -2], [440, 9, 3], [560, 8, -2], [650, 10, 2], [760, 8, -3], [860, 9, 3], [960, 8, -2]], '#b5d3a0', '#dcefc8', '#9cbf88', '#a6c992')),
    full(D(grad('ray', [[0, '#fffbe6', 0.5], [1, '#fffbe6', 0]])) + P('M560 -10H640L420 300H300Z', 'url(#ray)') + P('M700 -10H740L620 300H560Z', 'url(#ray)'), 'kx-breathe2', 9),
    full(stalks([[110, 16, -6], [300, 14, 5], [480, 15, -4], [700, 16, 6], [900, 14, -5]], '#6f9e5c', '#a9cf8c', '#557f47', '#6aa055'), 'kx-sway', 11),
    full(stalks([[20, 30, 10], [86, 22, -6], [960, 28, -10], [1024, 24, 8]], '#3f6e3c', '#6fa060', '#2e552c', '#3f7a3a'), 'kx-sway2', 9),
    { kind: 'items', move: 'fall', child: 'kx-leaf', items: [[14, 5, 14], [33, 4, 17], [52, 5.5, 15], [71, 4.5, 18], [88, 5, 16], [44, 4, 20]].map(([x, s, d], i) => one(x, 0, s, bambooLeaf, { h: 0.4, d, w: -f1((i * 4.3) % d), d2: 1.8 + (i % 3) * 0.4, w2: -i * 0.5 })) },
    B(band(1040, 80, P('M0 50C120 30 240 52 380 40S640 28 780 44 980 36 1040 46V80H0Z', '#ffffff', "opacity='.35'")), 30, { dir: -1, dur: 60 })
  ]});

  return scenes;
})();
    for (const s of scenes) s.group = GROUP[s.id];
    return more(K, scenes);
  });
})(typeof window !== 'undefined' ? window : globalThis);
