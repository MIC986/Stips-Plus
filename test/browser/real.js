// The add-on (as the app's single script) on the REAL stips.co.il, in headless Chrome,
// to see how it looks and fits there. Read-only: it opens pages, nothing is posted.
//
//   const R = require('./test/browser/real.js');
//   const b = await R.open({ mobile: true });  await b.go('https://stips.co.il/explore');
//   await b.ev('return document.title');  await b.shot('x.png');  await b.close();
'use strict';
const { launch, sleep } = require('./cdp.js');
const web = require('../../tools/web-bundle.js');

const PHONE_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

async function open({ mobile = false, port = 9340, width, height, settings, storage, bare = false, profileName } = {}) {
  const b = await launch({ port, real: true, profileName });
  if (mobile) {
    await b.userAgent(PHONE_UA + ' StipsPlusApp/test');
    await b.size(width || 390, height || 844, true);
  } else await b.size(width || 1366, height || 900, false);
  const store = Object.assign({}, storage, settings ? { stipsPlusSettings: JSON.stringify(settings) } : {});
  const pre = 'try { const s = ' + JSON.stringify(store) + '; for (const k in s) localStorage.setItem(k, s[k]); } catch (e) {}\n';
  // bare: the site alone (to compare, e.g. how fast it is without the add-on)
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: pre + (bare ? '' : web.bundle() + '\n//# sourceURL=stips-plus-bundle.js') });
  const go = b.go;
  b.go = async (url, wait = 2500) => {
    await go(url);
    await sleep(wait);
  };
  return b;
}

module.exports = { open, sleep };
