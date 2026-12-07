// A cinema seat-booking screenshot (flat UI, made up: no real chain or brand).
const PIC = (() => {
  const W = 520, H = 262;
  const rows = 'ABCDEFGH'.split('');
  const cols = 16, sz = 15, gap = 4;
  const left = 92, top = 64;
  let rnd = 7;
  const r = () => ((rnd = (rnd * 9301 + 49297) % 233280) / 233280);
  const picked = new Set(['E7', 'E8', 'E9']);
  let seats = '';
  rows.forEach((row, ri) => {
    for (let c = 0; c < cols; c++) {
      const aisle = c >= 4 ? (c >= 12 ? 2 : 1) : 0;
      const x = left + c * (sz + gap) + aisle * 12;
      const y = top + ri * (sz + gap - 1);
      const id = row + (c + 1);
      const taken = !picked.has(id) && (r() < (ri > 2 && ri < 6 ? 0.55 : 0.3));
      if (picked.has(id)) {
        seats += `<rect x="${x}" y="${y}" width="${sz}" height="${sz - 2}" rx="4" fill="#09c286"/>` +
          `<path d="M${x + 4} ${y + 6.5} l3 3 l5 -6" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
      } else if (taken) {
        seats += `<rect x="${x}" y="${y}" width="${sz}" height="${sz - 2}" rx="4" fill="#cfd4da"/>`;
      } else {
        seats += `<rect x="${x + 0.75}" y="${y + 0.75}" width="${sz - 1.5}" height="${sz - 3.5}" rx="3.5" fill="#fff" stroke="#9aa5b1" stroke-width="1.5"/>`;
      }
    }
    const y = top + ri * (sz + gap - 1) + 11;
    seats += `<text x="${left - 14}" y="${y}" font-size="10" fill="#8a94a0" text-anchor="middle">${row}</text>` +
      `<text x="${left + cols * (sz + gap) + 24 + 10}" y="${y}" font-size="10" fill="#8a94a0" text-anchor="middle">${row}</text>`;
  });
  const legend = (x, kind, label) => {
    const box = kind === 'free' ? `<rect x="${x}" y="226" width="12" height="11" rx="3" fill="#fff" stroke="#9aa5b1" stroke-width="1.4"/>`
      : `<rect x="${x}" y="226" width="12" height="11" rx="3" fill="${kind === 'taken' ? '#cfd4da' : '#09c286'}"/>`;
    return box + `<text x="${x - 5}" y="236" font-size="11" fill="#5b6570" direction="rtl" text-anchor="start">${label}</text>`;
  };
  return `
<rect width="${W}" height="${H}" fill="#f6f7f9"/>
<rect width="${W}" height="34" fill="#ffffff"/>
<line x1="0" y1="34" x2="${W}" y2="34" stroke="#e3e6ea"/>
<text x="${W - 14}" y="22" font-size="13" font-weight="bold" fill="#1f2933" direction="rtl" text-anchor="start">בחירת מקומות</text>
<text x="${W - 110}" y="22" font-size="11.5" fill="#6b7580" direction="rtl" text-anchor="start">אולם 4 · שבת 21:30</text>
<text x="24" y="22" font-size="11.5" fill="#6b7580" direction="rtl" text-anchor="end">2D · עברית</text>
<path d="M120 52 Q260 38 400 52" stroke="#9aa5b1" stroke-width="3" fill="none" stroke-linecap="round"/>
<text x="260" y="60" font-size="9.5" fill="#8a94a0" text-anchor="middle">מסך</text>
${seats}
${legend(470, 'free', 'פנוי')}${legend(420, 'taken', 'תפוס')}${legend(367, 'picked', 'נבחר')}
<rect x="22" y="220" width="104" height="28" rx="6" fill="#09c286"/>
<text x="74" y="239" font-size="12.5" font-weight="bold" fill="#fff" text-anchor="middle">המשך לתשלום</text>
<text x="132" y="238" font-size="12" fill="#1f2933" direction="rtl" text-anchor="end">3 כרטיסים · E7-E9</text>`;
})();
