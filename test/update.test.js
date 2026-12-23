// node test/update.test.js
'use strict';
const U = require('../src/update-format.js');

let n = 0;
let bad = 0;
function eq(got, want, what) {
  n++;
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    bad++;
    console.log('FAIL', what, '\n  got  ', JSON.stringify(got), '\n  want ', JSON.stringify(want));
  }
}

eq(U.parse('v1.2.3'), [1, 2, 3], 'a tag');
eq(U.parse('1.10'), [1, 10, 0], 'two parts');
eq(U.parse('latest'), null, 'not a version');
eq(U.newer('1.10.0', '1.9.9'), true, '10 is more than 9');
eq(U.newer('v1.0.0', '1.0.0'), false, 'the same');
eq(U.newer('1.0.0', '1.0.1'), false, 'older');
eq(U.newer('x', '1.0.0'), false, 'not a version: not newer');

const rel = (o) => Object.assign({ tag_name: 'v1.1.0', html_url: 'https://github.com/MIC986/Stips-Plus/releases/tag/v1.1.0', assets: [] }, o);
const apk = 'https://github.com/MIC986/Stips-Plus/releases/download/v1.1.0/stips-plus-1.1.0.apk';
eq(U.release(rel({ assets: [{ browser_download_url: 'https://github.com/MIC986/Stips-Plus/releases/download/v1.1.0/stips-plus-1.1.0.zip' }, { browser_download_url: apk }] })), { version: '1.1.0', apk, page: 'https://github.com/MIC986/Stips-Plus/releases/tag/v1.1.0' }, 'a release with an app');
eq(U.release(rel({ assets: [{ browser_download_url: 'https://evil.example/stips-plus.apk' }] })).apk, null, 'an app from somewhere else: no');
eq(U.release(rel({ assets: [{ browser_download_url: 'https://github.com/someone/Stips-Plus/releases/download/v1/x.apk' }] })).apk, null, 'another repository: no');
eq(U.release(rel({ html_url: 'https://evil.example/' })).page, U.RELEASES, 'a strange page: our releases page');
eq(U.release(rel({ prerelease: true })), null, 'a pre-release: no');
eq(U.release(rel({ tag_name: 'nightly' })), null, 'a tag that is not a version: no');
eq(!!U.NOTES['1.0.0'] && U.NOTES['1.0.0'].length > 0, true, "what's new for this version");

// the card after an update: this version, then the smaller ones of the same x.y, newest first
const vs = (v) => U.story(v).map((s) => s.version);
eq(vs('2.0.1'), ['2.0.1', '2.0.0'], 'a small version tells about the big one too');
eq(vs('2.0.0'), ['2.0.0'], 'a big one tells about itself');
eq(vs('1.2.3'), ['1.2.3', '1.2.2', '1.2.1', '1.2.0'], 'all the way down, newest first');
eq(vs('1.4.1'), ['1.4.1', '1.4.0'], 'never into another x.y');
eq(U.story('1.2.3').every((s) => s.notes === U.NOTES[s.version]), true, 'with their notes');
eq(vs('9.9.9'), [], 'nothing to tell');
const now = require('../manifest.json').version;
eq(vs(now)[0], now, 'this version has notes');

console.log(bad ? bad + ' FAILED of ' + n : 'update: ' + n + ' checks passed');
process.exit(bad ? 1 : 0);
