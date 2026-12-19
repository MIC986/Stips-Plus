/*
 * Stips++ — the animated profile backgrounds (rewards of the flower path).
 *
 * Each one is a still background (`css`, also what anyone who asks for less
 * motion sees, and the picker's tile) plus a few layers that move on top of
 * it. Layers move only with transform and opacity, so the browser hands them
 * to the GPU and nothing is drawn again while they move; tiled layers move by
 * exactly one tile, so the loop has no seam. Nothing is downloaded.
 *
 * Numbers are saved in profiles like the still backgrounds' (which use
 * 1–100): 101–110, 111–120, 121–130 and 131–140 are the four collections
 * (rewards-format.js). Never reuse or renumber one.
 *
 * The keyframes live in profile-anim.css.
 */
(function (root) {
  'use strict';
  if (root.StipsProfileAnim) return;

  const svgUrl = (body, w, h) =>
    `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}")`;
  const lin = (deg, ...stops) => `linear-gradient(${deg}, ${stops.join(', ')})`;

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const r1 = (n) => Math.round(n * 10) / 10;

  // ------------------------------------------------------------- tiles ---

  /** Dots scattered over a tile (stars, sparks, dust); wraps at the edges. */
  function dots(seed, w, h, n, color, rMin, rMax, glow) {
    const r = rng(seed);
    let out = glow ? `<defs><radialGradient id='g'><stop offset='0' stop-color='${color}'/><stop offset='1' stop-color='${color}' stop-opacity='0'/></radialGradient></defs>` : '';
    for (let i = 0; i < n; i++) {
      const x = r1(r() * w);
      const y = r1(r() * h);
      const s = r1(rMin + r() * (rMax - rMin));
      const o = r1(0.35 + r() * 0.65);
      const one = (cx, cy) =>
        glow
          ? `<circle cx='${cx}' cy='${cy}' r='${r1(s * 3)}' fill='url(#g)' opacity='${o}'/><circle cx='${cx}' cy='${cy}' r='${s}' fill='${color}' opacity='${o}'/>`
          : `<circle cx='${cx}' cy='${cy}' r='${s}' fill='${color}' opacity='${o}'/>`;
      out += one(x, y);
      // copies across the edges, so the tile wraps without a cut
      if (x < s * 3) out += one(r1(x + w), y);
      if (x > w - s * 3) out += one(r1(x - w), y);
      if (y < s * 3) out += one(x, r1(y + h));
      if (y > h - s * 3) out += one(x, r1(y - h));
    }
    return svgUrl(out, w, h);
  }

  /** Four-point sparkles (gold dust, diamonds). */
  function sparkles(seed, w, h, n, color) {
    const r = rng(seed);
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = r1(8 + r() * (w - 16));
      const y = r1(8 + r() * (h - 16));
      const s = r1(1.6 + r() * 3.4);
      const q = r1(s * 0.28);
      out += `<path d='M${x} ${r1(y - s)}Q${r1(x + q)} ${r1(y - q)} ${r1(x + s)} ${y}Q${r1(x + q)} ${r1(y + q)} ${x} ${r1(y + s)}Q${r1(x - q)} ${r1(y + q)} ${r1(x - s)} ${y}Q${r1(x - q)} ${r1(y - q)} ${x} ${r1(y - s)}Z' fill='${color}' opacity='${r1(0.45 + r() * 0.55)}'/>`;
    }
    return svgUrl(out, w, h);
  }

  /** Sine waves across a tile, whole periods only (so it wraps). */
  function waves(w, h, lines) {
    let out = '';
    for (const [y, amp, periods, color, width, op] of lines) {
      let d = `M0 ${y}`;
      const steps = periods * 16;
      for (let i = 1; i <= steps; i++) {
        const x = (i / steps) * w;
        d += `L${r1(x)} ${r1(y + amp * Math.sin((i / steps) * periods * 2 * Math.PI))}`;
      }
      out += `<path d='${d}' fill='none' stroke='${color}' stroke-width='${width}' opacity='${op}' stroke-linecap='round'/>`;
    }
    return svgUrl(out, w, h);
  }

  const bubbles = (seed, w, h, n) => {
    const r = rng(seed);
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = r1(10 + r() * (w - 20));
      const y = r1(10 + r() * (h - 20));
      const s = r1(2.5 + r() * 7);
      out += `<circle cx='${x}' cy='${y}' r='${s}' fill='rgba(255,255,255,.07)' stroke='rgba(255,255,255,.5)' stroke-width='.8'/><circle cx='${r1(x - s * 0.35)}' cy='${r1(y - s * 0.35)}' r='${r1(s * 0.22)}' fill='rgba(255,255,255,.7)'/>`;
    }
    return svgUrl(out, w, h);
  };

  const petals = (seed, w, h, n) => {
    const r = rng(seed);
    let out = '';
    for (let i = 0; i < n; i++) {
      const x = r1(10 + r() * (w - 20));
      const y = r1(10 + r() * (h - 20));
      const s = r1(4 + r() * 4);
      const a = Math.round(r() * 360);
      const c = ['#f7a8c4', '#f4bfd3', '#ef8fb4', '#fbd3e0'][i % 4];
      out += `<path transform='translate(${x} ${y}) rotate(${a})' d='M0 ${-s}C${r1(s * 0.8)} ${r1(-s * 0.6)} ${r1(s * 0.6)} ${r1(s * 0.7)} 0 ${s}C${r1(-s * 0.6)} ${r1(s * 0.7)} ${r1(-s * 0.8)} ${r1(-s * 0.6)} 0 ${-s}Z' fill='${c}' opacity='.9'/>`;
    }
    return svgUrl(out, w, h);
  };

  const clouds = (seed, w, h, n, color, op) => {
    const r = rng(seed);
    let out = `<defs><filter id='b' x='-50%' y='-50%' width='200%' height='200%'><feGaussianBlur stdDeviation='6'/></filter></defs><g filter='url(#b)' fill='${color}' opacity='${op}'>`;
    for (let i = 0; i < n; i++) {
      const x = r1(40 + r() * (w - 80));
      const y = r1(20 + r() * (h - 40));
      const s = r1(14 + r() * 18);
      out += `<ellipse cx='${x}' cy='${y}' rx='${r1(s * 2.6)}' ry='${s}'/><ellipse cx='${r1(x + s)}' cy='${r1(y - s * 0.5)}' rx='${r1(s * 1.4)}' ry='${r1(s * 0.9)}'/>`;
    }
    return svgUrl(out + '</g>', w, h);
  };

  const grid = (w, h, color) =>
    svgUrl(`<path d='M0 0H${w}M0 0V${h}' stroke='${color}' stroke-width='1.2' fill='none'/>`, w, h);

  const caustics = (seed, w, h, color) => {
    const r = rng(seed);
    let out = '';
    for (let i = 0; i < 9; i++) {
      const cx = r1(r() * w);
      const cy = r1(r() * h);
      const rx = r1(16 + r() * 22);
      const ry = r1(10 + r() * 16);
      const one = (x, y) => `<ellipse cx='${x}' cy='${y}' rx='${rx}' ry='${ry}' fill='none' stroke='${color}' stroke-width='${r1(0.8 + r() * 1.4)}' transform='rotate(${Math.round(r() * 180)} ${x} ${y})'/>`;
      out += one(cx, cy) + one(r1(cx - w), cy) + one(r1(cx + w), cy) + one(cx, r1(cy - h)) + one(cx, r1(cy + h));
    }
    return svgUrl(`<g opacity='.55'>${out}</g>`, w, h);
  };

  // ------------------------------------------------------------ layers ---
  //
  // A layer: { bg, size (tile, for a tiled layer), anim, dur, delay, tx, ty
  // (one tile, for 'pan'), op, blend, big (larger than the box, for drifts) }.

  const blob = (pos, r, color) => `radial-gradient(circle at ${pos}, ${color} 0, transparent ${r})`;

  const LIST = [
    // ------------------------------------------------ collection 1: אורות
    {
      id: 101, group: 'anim1', name: 'זוהר צפוני', light: false,
      css: `${blob('30% 40%', '45%', 'rgba(30,220,160,.45)')}, ${blob('70% 30%', '40%', 'rgba(110,90,255,.4)')}, ${lin('180deg', '#061529', '#0c2a40')}`,
      layers: [
        { bg: dots(11, 220, 140, 26, '#fff', 0.4, 1.1), size: [220, 140], anim: 'twinkle', dur: 5, op: 0.8 },
        { bg: `${blob('35% 50%', '38%', 'rgba(25,230,165,.55)')}, ${blob('60% 40%', '30%', 'rgba(60,200,255,.35)')}`, big: true, anim: 'drift', dur: 16, blend: 'screen' },
        { bg: `${blob('65% 45%', '34%', 'rgba(130,90,255,.5)')}`, big: true, anim: 'drift2', dur: 21, blend: 'screen' },
      ],
    },
    {
      id: 102, group: 'anim1', name: 'מנורת לבה', light: false,
      css: `${blob('25% 70%', '35%', '#ff7a45')}, ${blob('75% 30%', '30%', '#ff3d81')}, ${lin('160deg', '#2a0b3d', '#5c1a5e')}`,
      layers: [
        { bg: blob('30% 75%', '28%', 'rgba(255,128,64,.95)'), big: true, anim: 'float', dur: 13 },
        { bg: blob('70% 25%', '24%', 'rgba(255,61,129,.9)'), big: true, anim: 'float2', dur: 17 },
        { bg: blob('50% 55%', '18%', 'rgba(255,196,80,.85)'), big: true, anim: 'float', dur: 11, delay: -5 },
      ],
    },
    {
      id: 103, group: 'anim1', name: 'גחליליות', light: false,
      css: `${blob('50% 120%', '70%', 'rgba(90,140,40,.45)')}, ${lin('180deg', '#07150f', '#123222')}`,
      layers: [
        { bg: dots(31, 200, 130, 9, '#f6f08a', 1, 1.8, true), size: [200, 130], anim: 'pan', dur: 38, tx: 200, ty: -130 },
        { bg: dots(32, 260, 150, 7, '#ffe27a', 1.2, 2.2, true), size: [260, 150], anim: 'pan', dur: 52, tx: -260, ty: -150, twinkle: true },
      ],
    },
    {
      id: 104, group: 'anim1', name: 'רשת ניאון', light: false,
      css: `${blob('50% 62%', '22%', 'rgba(255,120,80,.9)')}, ${lin('180deg', '#1a0838 0%', '#3d0f5e 55%', '#12061f 56%', '#12061f 100%')}`,
      layers: [
        { bg: grid(44, 22, 'rgba(255,64,200,.55)'), size: [44, 22], anim: 'pan', dur: 2.6, tx: 0, ty: 22, mask: 'linear-gradient(180deg, transparent 52%, #000 75%)' },
        { bg: dots(41, 240, 70, 14, '#fff', 0.4, 0.9), size: [240, 70], anim: 'twinkle', dur: 4, mask: 'linear-gradient(180deg, #000 30%, transparent 52%)' },
      ],
    },
    {
      id: 105, group: 'anim1', name: 'אור במים', light: false,
      css: `${blob('50% -10%', '80%', 'rgba(170,255,240,.35)')}, ${lin('180deg', '#0a7f8c', '#0b4f73')}`,
      layers: [
        { bg: caustics(51, 180, 120, '#bffcff'), size: [180, 120], anim: 'pan', dur: 24, tx: 180, ty: 120, blend: 'screen' },
        { bg: caustics(52, 240, 160, '#e2fffb'), size: [240, 160], anim: 'pan', dur: 31, tx: -240, ty: 160, blend: 'screen', op: 0.7 },
      ],
    },

    // ------------------------------------------------ collection 2: שמיים
    {
      id: 111, group: 'anim2', name: 'שמי לילה', light: false,
      css: `${blob('80% 0%', '60%', 'rgba(70,90,200,.45)')}, ${lin('180deg', '#050816', '#141c3f')}`,
      layers: [
        { bg: dots(111, 180, 120, 34, '#fff', 0.35, 1), size: [180, 120], anim: 'twinkle', dur: 3.4 },
        { bg: dots(112, 240, 150, 22, '#cfe0ff', 0.5, 1.4), size: [240, 150], anim: 'twinkle', dur: 4.6, delay: -2 },
      ],
    },
    {
      id: 112, group: 'anim2', name: 'כוכבים נופלים', light: false,
      css: `${blob('20% 10%', '55%', 'rgba(60,70,170,.5)')}, ${lin('170deg', '#060a1e', '#1b2150')}`,
      layers: [
        { bg: dots(121, 200, 130, 30, '#fff', 0.35, 1.1), size: [200, 130], anim: 'twinkle', dur: 4 },
        { bg: 'linear-gradient(90deg, rgba(255,255,255,0), #fff)', streak: true, anim: 'shoot', dur: 5.5 },
        { bg: 'linear-gradient(90deg, rgba(190,215,255,0), #dfe9ff)', streak: true, anim: 'shoot2', dur: 7.5, delay: -3 },
      ],
    },
    {
      id: 113, group: 'anim2', name: 'עננים בשקיעה', light: false,
      css: lin('180deg', '#3b2a6b', '#c0507e 55%', '#f59e5b'),
      layers: [
        { bg: clouds(131, 360, 150, 4, '#ffd9c2', 0.5), size: [360, 150], anim: 'pan', dur: 70, tx: -360, ty: 0 },
        { bg: clouds(132, 300, 150, 3, '#ffffff', 0.35), size: [300, 150], anim: 'pan', dur: 46, tx: -300, ty: 0 },
      ],
    },
    {
      id: 114, group: 'anim2', name: 'וילונות אור', light: false,
      css: lin('180deg', '#04121c', '#0b2a33'),
      layers: [
        {
          bg: 'repeating-linear-gradient(90deg, rgba(40,240,170,0) 0 18px, rgba(40,240,170,.5) 30px, rgba(40,240,170,0) 46px, rgba(150,90,255,0) 60px, rgba(150,90,255,.45) 74px, rgba(150,90,255,0) 92px)',
          big: true, anim: 'sway', dur: 12, blend: 'screen', mask: 'linear-gradient(180deg, transparent, #000 30%, #000 55%, transparent 95%)',
        },
        { bg: dots(141, 200, 120, 16, '#fff', 0.35, 0.9), size: [200, 120], anim: 'twinkle', dur: 5 },
      ],
    },
    {
      id: 115, group: 'anim2', name: 'גלקסיה', light: false,
      css: `${blob('50% 50%', '40%', 'rgba(150,90,255,.4)')}, #05040d`,
      layers: [
        { bg: dots(151, 220, 140, 30, '#fff', 0.35, 1), size: [220, 140], anim: 'twinkle', dur: 5 },
        {
          bg: 'conic-gradient(from 0deg, rgba(255,120,220,.0), rgba(255,120,220,.45), rgba(120,140,255,.0) 30%, rgba(120,200,255,.4) 50%, rgba(255,120,220,0) 70%, rgba(255,200,140,.35) 85%, rgba(255,120,220,0))',
          round: true, anim: 'spin', dur: 90, blend: 'screen', mask: 'radial-gradient(circle, #000 0, transparent 62%)',
        },
      ],
    },

    // ----------------------------------------------- collection 3: אנרגיה
    {
      id: 121, group: 'anim3', name: 'פלזמה', light: false,
      css: `${blob('30% 40%', '45%', '#ff3fa4')}, ${blob('70% 60%', '45%', '#3fd5ff')}, ${lin('135deg', '#3a0ca3', '#7209b7')}`,
      layers: [
        { bg: blob('35% 40%', '40%', 'rgba(255,63,164,.85)'), big: true, anim: 'drift', dur: 9, blend: 'screen' },
        { bg: blob('65% 60%', '38%', 'rgba(63,213,255,.8)'), big: true, anim: 'drift2', dur: 11, blend: 'screen' },
        { bg: blob('50% 50%', '26%', 'rgba(255,236,90,.6)'), big: true, anim: 'float', dur: 7, blend: 'screen' },
      ],
    },
    {
      id: 122, group: 'anim3', name: 'גלי חשמל', light: false,
      css: `${blob('50% 50%', '70%', 'rgba(40,80,200,.35)')}, ${lin('180deg', '#050b1f', '#0c1a3d')}`,
      layers: [
        { bg: waves(320, 150, [[60, 18, 2, '#33e1ff', 2, 0.85], [90, 26, 1, '#7b8cff', 1.4, 0.6]]), size: [320, 150], anim: 'pan', dur: 6, tx: -320, ty: 0, blend: 'screen' },
        { bg: waves(240, 150, [[75, 22, 2, '#ff4fd8', 1.6, 0.7]]), size: [240, 150], anim: 'pan', dur: 4.2, tx: 240, ty: 0, blend: 'screen' },
      ],
    },
    {
      id: 123, group: 'anim3', name: 'בועות אור', light: false,
      css: lin('180deg', '#0b8fb0', '#0b4a8f'),
      layers: [
        { bg: bubbles(231, 200, 150, 9), size: [200, 150], anim: 'pan', dur: 16, tx: 0, ty: -150 },
        { bg: bubbles(232, 150, 120, 6), size: [150, 120], anim: 'pan', dur: 10, tx: 0, ty: -120, op: 0.75 },
      ],
    },
    {
      id: 124, group: 'anim3', name: 'מכ״ם', light: false,
      css: `${blob('50% 50%', '60%', 'rgba(0,200,120,.25)')}, #03140d`,
      layers: [
        { bg: 'repeating-radial-gradient(circle, rgba(40,255,160,.0) 0 26px, rgba(40,255,160,.45) 27px, rgba(40,255,160,0) 29px)', round: true, anim: 'breathe', dur: 4 },
        { bg: 'conic-gradient(from 0deg, rgba(40,255,160,.55), rgba(40,255,160,0) 22%, rgba(40,255,160,0))', round: true, anim: 'spin', dur: 6, blend: 'screen' },
      ],
    },
    {
      id: 125, group: 'anim3', name: 'זרם צבעים', light: false,
      css: lin('120deg', '#ff5f6d', '#845ec2', '#2c73d2', '#00c9a7'),
      layers: [
        { bg: lin('120deg', '#ff5f6d', '#ffc371', '#845ec2', '#2c73d2', '#00c9a7', '#ff5f6d', '#ffc371', '#845ec2'), wide: true, anim: 'slide', dur: 18 },
      ],
    },

    // ------------------------------------------------ collection 4: יוקרה
    {
      id: 131, group: 'anim4', name: 'אבק זהב', light: false,
      css: `${blob('50% 110%', '70%', 'rgba(201,161,74,.35)')}, ${lin('180deg', '#0d0c0a', '#22201a')}`,
      layers: [
        { bg: sparkles(311, 200, 130, 14, '#f1cf7a'), size: [200, 130], anim: 'pan', dur: 30, tx: 0, ty: -130, twinkle: true },
        { bg: dots(312, 160, 110, 18, '#e8c26a', 0.4, 1.1), size: [160, 110], anim: 'pan', dur: 20, tx: 160, ty: -110 },
      ],
    },
    {
      id: 132, group: 'anim4', name: 'הולוגרמה', light: true,
      css: lin('120deg', '#e0f7ff', '#f6e3ff', '#fff3d6', '#dcfff1'),
      layers: [
        { bg: lin('120deg', '#bdf3ff', '#f2c8ff', '#ffe8a8', '#c4ffe4', '#bdf3ff', '#f2c8ff', '#ffe8a8'), wide: true, anim: 'slide', dur: 12, op: 0.85 },
        { bg: 'linear-gradient(105deg, transparent 35%, rgba(255,255,255,.85) 50%, transparent 65%)', wide: true, anim: 'sheen', dur: 5 },
      ],
    },
    {
      id: 133, group: 'anim4', name: 'עלי דובדבן', light: true,
      css: lin('180deg', '#fde7f0', '#efe2fb'),
      layers: [
        { bg: petals(331, 220, 150, 7), size: [220, 150], anim: 'pan', dur: 22, tx: 110, ty: 150 },
        { bg: petals(332, 180, 130, 5), size: [180, 130], anim: 'pan', dur: 15, tx: 90, ty: 130, op: 0.7 },
      ],
    },
    {
      id: 134, group: 'anim4', name: 'כרום נוזלי', light: false,
      css: lin('160deg', '#2b3440', '#7d8a99', '#2b3440'),
      layers: [
        { bg: 'linear-gradient(100deg, transparent 20%, rgba(255,255,255,.55) 32%, transparent 44%, transparent 56%, rgba(180,200,230,.4) 66%, transparent 78%)', wide: true, anim: 'slide', dur: 9 },
        { bg: blob('50% 50%', '35%', 'rgba(20,26,34,.6)'), big: true, anim: 'drift', dur: 14 },
      ],
    },
    {
      id: 135, group: 'anim4', name: 'נצנוץ יהלומים', light: false,
      css: `${blob('30% 20%', '60%', 'rgba(80,140,255,.4)')}, ${lin('160deg', '#071640', '#0e2a6b')}`,
      layers: [
        { bg: sparkles(351, 180, 120, 12, '#ffffff'), size: [180, 120], anim: 'twinkle', dur: 2.8 },
        { bg: sparkles(352, 230, 150, 9, '#bfe1ff'), size: [230, 150], anim: 'twinkle', dur: 3.6, delay: -1.5 },
        { bg: 'linear-gradient(105deg, transparent 40%, rgba(255,255,255,.25) 50%, transparent 60%)', wide: true, anim: 'sheen', dur: 7 },
      ],
    },
  ];

  const GROUPS = [
    { id: 'anim1', name: 'אורות' },
    { id: 'anim2', name: 'שמיים' },
    { id: 'anim3', name: 'אנרגיה' },
    { id: 'anim4', name: 'יוקרה' },
  ];

  const byIdMap = new Map(LIST.map((b) => [b.id, b]));
  const byId = (id) => byIdMap.get(Number(id)) || null;

  /** The moving layers for a background, as one element (or null). */
  function layersFor(id) {
    const bg = byId(id);
    if (!bg || typeof document === 'undefined') return null;
    const wrap = document.createElement('span');
    wrap.className = 'stx-anim';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.setAttribute('data-stx-anim', String(bg.id));
    for (const L of bg.layers) {
      const n = document.createElement('i');
      const kind = L.size ? 'tile' : L.streak ? 'streak' : L.round ? 'round' : L.wide ? 'wide' : 'big';
      n.className = 'stx-anim-l stx-anim-' + kind + ' stx-a-' + L.anim + (L.twinkle ? ' stx-a-tw' : '');
      const st = n.style;
      st.backgroundImage = L.bg;
      if (L.size) {
        const [w, h] = L.size;
        st.backgroundSize = w + 'px ' + h + 'px';
        st.setProperty('--tw', w + 'px');
        st.setProperty('--th', h + 'px');
        st.setProperty('--tx', (L.tx || 0) + 'px');
        st.setProperty('--ty', (L.ty || 0) + 'px');
      }
      // a tiled layer that also twinkles runs two animations: its own speed, then the twinkle's
      st.animationDuration = L.twinkle ? L.dur + 's, 3.2s' : L.dur + 's';
      if (L.delay) st.animationDelay = L.delay + 's';
      if (L.op != null) st.opacity = String(L.op);
      if (L.blend) st.mixBlendMode = L.blend;
      if (L.mask) {
        st.webkitMaskImage = L.mask;
        st.maskImage = L.mask;
      }
      wrap.appendChild(n);
    }
    return wrap;
  }

  const api = { list: LIST, GROUPS, byId, layersFor };
  root.StipsProfileAnim = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
