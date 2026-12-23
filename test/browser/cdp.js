// A small driver for headless Chrome over the DevTools protocol (Node 22+, no packages).
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const CHROME =
  process.env.CHROME ||
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].find((p) => fs.existsSync(p));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch({ width = 1280, height = 860, port = 9333, real = false, args = [], profileName } = {}) {
  if (!CHROME) throw new Error('Chrome not found (set CHROME=...)');
  // one profile folder, reused: test runs don't pile up copies
  // stips.co.il is this computer while testing (the test server), so the add-on sees its real address
  // (real: the real stips.co.il, for looking at the add-on on the live site; see real.js)
  const profile = path.join(os.tmpdir(), profileName || (real ? 'stips-plus-real-profile' : 'stips-plus-test-profile'));
  const map = real ? [] : ['--host-resolver-rules=MAP stips.co.il 127.0.0.1, MAP www.stips.co.il 127.0.0.1'];
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + profile, '--no-first-run', '--mute-audio', ...map, '--no-default-browser-check', '--hide-scrollbars', '--window-size=' + width + ',' + height, ...args, 'about:blank'], { stdio: 'ignore' });
  let ws = '';
  for (let i = 0; i < 60 && !ws; i++) {
    await sleep(250);
    try {
      const list = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
      const page = list.find((t) => t.type === 'page');
      if (page) ws = page.webSocketDebuggerUrl;
    } catch (e) {
      /* not up yet */
    }
  }
  if (!ws) throw new Error('Chrome did not start');
  const sock = new WebSocket(ws);
  await new Promise((ok, bad) => {
    sock.onopen = ok;
    sock.onerror = bad;
  });
  let id = 0;
  const waiting = new Map();
  const handlers = new Map();
  sock.onmessage = (m) => {
    const j = JSON.parse(m.data);
    if (j.id && waiting.has(j.id)) {
      const w = waiting.get(j.id);
      waiting.delete(j.id);
      j.error ? w.bad(new Error(j.error.message)) : w.ok(j.result);
    } else if (j.method && handlers.has(j.method)) handlers.get(j.method).forEach((fn) => fn(j.params));
  };
  const send = (method, params) =>
    new Promise((ok, bad) => {
      const n = ++id;
      waiting.set(n, { ok, bad });
      sock.send(JSON.stringify({ id: n, method, params: params || {} }));
    });
  const on = (method, fn) => {
    if (!handlers.has(method)) handlers.set(method, []);
    handlers.get(method).push(fn);
  };
  await send('Page.enable');
  await send('Runtime.enable');
  const errors = [];
  on('Runtime.exceptionThrown', (p) => errors.push(p.exceptionDetails && (p.exceptionDetails.exception ? p.exceptionDetails.exception.description : p.exceptionDetails.text)));
  on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') errors.push(p.args.map((a) => a.value || a.description).join(' '));
  });

  const api = {
    send,
    on,
    errors,
    async size(w, h, mobile) {
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile: !!mobile });
      await send('Emulation.setTouchEmulationEnabled', { enabled: !!mobile });
    },
    async userAgent(ua) {
      await send('Emulation.setUserAgentOverride', { userAgent: ua });
    },
    async go(url) {
      const loaded = new Promise((r) => on('Page.loadEventFired', r));
      await send('Page.navigate', { url });
      await loaded;
      await sleep(300);
    },
    /** Runs `body` (a function body, may use await) in the page; returns its value. */
    async ev(body) {
      const r = await send('Runtime.evaluate', { expression: '(async () => {' + body + '})()', awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error('page: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text));
      return r.result.value;
    },
    async waitFor(cond, ms = 5000) {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        if (await api.ev('return !!(' + cond + ')')) return true;
        await sleep(100);
      }
      return false;
    },
    async type(text) {
      await send('Input.insertText', { text });
    },
    async shot(file, clip) {
      const r = await send('Page.captureScreenshot', Object.assign({ format: 'png' }, clip ? { clip: Object.assign({ scale: 1 }, clip) } : {}));
      fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    },
    /** A picture of one part of the page (with some room around it). */
    async shotOf(file, selector, pad = 12) {
      const r = await api.ev(`const n = document.querySelector(${JSON.stringify(selector)}); if (!n) return null; const b = n.getBoundingClientRect(); return { x: b.left + scrollX, y: b.top + scrollY, w: b.width, h: b.height }`);
      if (!r) throw new Error('nothing to take a picture of: ' + selector);
      const x = Math.max(0, r.x - pad), y = Math.max(0, r.y - pad);
      const res = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x, y, width: r.w + 2 * pad, height: r.h + 2 * pad, scale: 1 } });
      fs.writeFileSync(file, Buffer.from(res.data, 'base64'));
    },
    async close() {
      try {
        sock.close();
      } catch (e) {
        /* gone */
      }
      const gone = new Promise((r) => proc.once('exit', r));
      proc.kill();
      await Promise.race([gone, new Promise((r) => setTimeout(r, 3000))]);
      // a test's own browser profile is thrown away with it
      try {
        fs.rmSync(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 150 });
      } catch {
        // still held: the next run cleans it
      }
      await sleep(300);
    },
  };
  return api;
}

module.exports = { launch, sleep };
