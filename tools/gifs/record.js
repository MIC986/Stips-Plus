// node record.js scene.html outDir fps [onlyTimes...]
// Drives a throwaway headless Chrome over CDP and saves one PNG per frame.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const [, , html, outDir, fpsArg, ...only] = process.argv;
const fps = Number(fpsArg || 15);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9300 + Math.floor(Math.random() * 400);
const profile = path.resolve(__dirname, 'profile-' + port);
fs.mkdirSync(outDir, { recursive: true });

const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run',
  '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=960,600', 'about:blank'], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  let ws;
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const pg = list.find((x) => x.type === 'page');
      if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); break; }
    } catch {}
    await sleep(200);
  }
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pending = new Map();
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Emulation.setDeviceMetricsOverride', { width: 960, height: 600, deviceScaleFactor: 1, mobile: false });
  await send('Page.enable');
  await send('Page.navigate', { url: require('url').pathToFileURL(path.resolve(html)).href });
  await sleep(1500);
  const dur = (await send('Runtime.evaluate', { expression: 'window.DURATION', returnByValue: true })).result.result.value;
  const times = only.length ? only.map(Number) : Array.from({ length: Math.round(dur * fps) }, (_, i) => i / fps);
  let n = 0;
  for (const t of times) {
    const r = await send('Runtime.evaluate', { expression: `render(${t}); 1`, returnByValue: true });
    if (r.result.exceptionDetails) { console.error('render error at', t, JSON.stringify(r.result.exceptionDetails).slice(0, 400)); break; }
    await send('Runtime.evaluate', { expression: 'new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))', awaitPromise: true });
    const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 960, height: 600, scale: 1 } });
    const name = only.length ? `t${String(t).replace('.', '_')}.png` : `f${String(n).padStart(4, '0')}.png`;
    fs.writeFileSync(path.join(outDir, name), Buffer.from(shot.result.data, 'base64'));
    n++;
  }
  console.log(`saved ${n} frames to ${outDir}`);
  ws.close(); chrome.kill();
  await sleep(500);
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  process.exit(0);
})().catch((e) => { console.error(e); chrome.kill(); process.exit(1); });
