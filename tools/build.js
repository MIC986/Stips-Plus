#!/usr/bin/env node
// Builds the release zips: one for Chrome / Edge and one for Firefox.
// Chrome wants background.service_worker; Firefox (128+) wants background.scripts,
// and Chrome warns when it sees "scripts" in a Manifest V3 extension. So the
// repo's manifest.json is the Chrome one, and the Firefox zip gets a patched copy.
//
//   node tools/build.js      ->  dist/stips-plus-X.Y.Z-chrome.zip
//                                dist/stips-plus-X.Y.Z-firefox.zip
//                                dist/stips-plus-X.Y.Z.user.js   (Safari / userscript)
//                                android/app/src/main/assets/stips-plus.js (the app's copy)
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist');
const INCLUDE = ['manifest.json', 'src', 'icons'];

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function zip(entries) {
  const local = [], central = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const packed = zlib.deflateRawSync(data, { level: 9 });
    const crc = crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6);
    head.writeUInt16LE(8, 8); head.writeUInt32LE(0x00210000, 10); head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(packed.length, 18); head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(nameBuf.length, 26); head.writeUInt16LE(0, 28);
    local.push(head, nameBuf, packed);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(20, 4); dir.writeUInt16LE(20, 6);
    dir.writeUInt16LE(0x0800, 8); dir.writeUInt16LE(8, 10); dir.writeUInt32LE(0x00210000, 12);
    dir.writeUInt32LE(crc, 16); dir.writeUInt32LE(packed.length, 20); dir.writeUInt32LE(data.length, 24);
    dir.writeUInt16LE(nameBuf.length, 28); dir.writeUInt32LE(offset, 42);
    central.push(dir, nameBuf);
    offset += 30 + nameBuf.length + packed.length;
  }
  const dirBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(dirBuf.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, dirBuf, end]);
}

function collect(rel, out) {
  const abs = path.join(ROOT, rel);
  if (fs.statSync(abs).isDirectory()) {
    for (const f of fs.readdirSync(abs).sort()) collect(rel + '/' + f, out);
  } else {
    out.push({ name: rel, data: fs.readFileSync(abs) });
  }
  return out;
}

const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
const files = INCLUDE.flatMap((p) => collect(p, [])).filter((f) => f.name !== 'manifest.json');
const worker = manifest.background && manifest.background.service_worker;
if (!worker) throw new Error('manifest.json needs background.service_worker');

const chrome = { ...manifest };
const firefox = { ...manifest, background: { scripts: [worker] } };

fs.mkdirSync(OUT, { recursive: true });
for (const [label, man] of [['chrome', chrome], ['firefox', firefox]]) {
  const entries = [{ name: 'manifest.json', data: Buffer.from(JSON.stringify(man, null, 2) + '\n') }, ...files];
  const file = path.join(OUT, `stips-plus-${manifest.version}-${label}.zip`);
  fs.writeFileSync(file, zip(entries));
  console.log(`${path.relative(ROOT, file)}  (${entries.length} files)`);
}

// The same add-on for phones: the userscript (Safari on iPhone / iPad / Mac with
// the "Userscripts" app), and the script inside the Android app (android/).
const web = require('./web-bundle.js');
const userscript = path.join(OUT, `stips-plus-${manifest.version}.user.js`);
fs.writeFileSync(userscript, web.userscript());
console.log(`${path.relative(ROOT, userscript)}`);
// the same, with a name that stays: userscript managers update from
// .../releases/latest/download/stips-plus.user.js (@updateURL), so put it in every release
const userscriptLatest = path.join(OUT, 'stips-plus.user.js');
fs.copyFileSync(userscript, userscriptLatest);
console.log(`${path.relative(ROOT, userscriptLatest)}`);
const asset = path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'stips-plus.js');
fs.mkdirSync(path.dirname(asset), { recursive: true });
fs.writeFileSync(asset, web.bundle());
console.log(`${path.relative(ROOT, asset)}  (build the app: see android/README.md)`);
