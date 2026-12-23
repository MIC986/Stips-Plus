// node tools/art/shoot.js [name ...]  ->  docs/images/<name>.png (2x, from tools/art/<name>.html)
const path = require('path');
const fs = require('fs');
const url = require('url');
const { launch, sleep } = require('../../test/browser/cdp.js');
const names = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(__dirname).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
(async () => {
  const b = await launch({ port: 9466, width: 1200, height: 620 });
  await b.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 620, deviceScaleFactor: 2, mobile: false });
  for (const n of names) {
    await b.go(url.pathToFileURL(path.join(__dirname, n + '.html')).href);
    await sleep(1600); // live patterns fade in
    const r = await b.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1200, height: 620, scale: 1 }, omitBackground: true });
    fs.writeFileSync(path.join(__dirname, '../../docs/images', n + '.png'), Buffer.from(r.data, 'base64'));
    console.log('docs/images/' + n + '.png');
  }
  await b.close();
  process.exit(0);
})().catch((e) => { console.log('ERR', e.message); process.exit(1); });
