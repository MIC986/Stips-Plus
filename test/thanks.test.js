// node test/thanks.test.js — checks for the wall-of-thanks "delete all" helpers.
'use strict';
const assert = require('assert');

// thanks.js starts watching the page when it loads: give it a tiny fake one.
globalThis.document = { documentElement: {}, querySelectorAll: () => [] };
globalThis.location = { pathname: '/' };
globalThis.MutationObserver = class { observe() {} };
globalThis.requestAnimationFrame = () => 0;
require('../src/thanks.js');
const T = globalThis.StipsThanks;

let checks = 0;
const ok = (v, msg) => { assert.ok(v, msg); checks++; };
const eq = (a, b, msg) => { assert.deepStrictEqual(a, b, msg); checks++; };

const note = (over = {}) => ({
  objType: 'thanksmsg',
  data: { id: 13221471, fromuserid: 400217, touserid: 430423, msg: 'שבוע טוב', ...(over.data || {}) },
  meta: { active: true, permissions: { delete: false, deleteWithoutMsg: true, ...(over.perms || {}) }, ...(over.meta || {}) },
  ...(over.top || {}),
});

// only live notes on my wall that Stips lets me delete
ok(T.deletable(note(), 430423), 'my note, may delete');
ok(T.deletable(note({ perms: { deleteWithoutMsg: false, delete: true } }), 430423), 'delete permission is enough');
ok(!T.deletable(note({ perms: { deleteWithoutMsg: false } }), 430423), 'no permission: never');
ok(!T.deletable(note(), 999), 'someone else\'s wall: never');
ok(!T.deletable(note({ data: { touserid: '430424' } }), 430423), 'note to another user: never');
ok(T.deletable(note({ data: { touserid: '430423' } }), 430423), 'ids as strings still match');
ok(!T.deletable(note({ meta: { active: false } }), 430423), 'already deleted');
ok(!T.deletable(note({ top: { objType: 'ans' } }), 430423), 'not a thank-you note');
ok(!T.deletable(note({ data: { eof: true } }), 430423), 'end-of-list marker');
ok(!T.deletable(null, 430423), 'nothing');

// the same requests the site makes
const lu = T.listUrl(430423, 2);
ok(lu.startsWith('/api?name=objectlist&api_params='), 'list url');
eq(JSON.parse(decodeURIComponent(lu.split('api_params=')[1])), { page: 2, objType: 'thanksmsg', userid: 430423 }, 'list params');
const du = T.deleteUrl(13221471);
ok(du.startsWith('/api?name=omniobj&rest_action=DELETE&omniobj='), 'delete url');
eq(JSON.parse(decodeURIComponent(du.split('omniobj=')[1])), { data: { id: 13221471 }, objType: 'thanksmsg' }, 'delete body: id only');

// matching a note on the page to the one from the api
eq(T.norm('  שלום,|הגעתי  לאחל\nשבוע טוב '), 'שלום, הגעתי לאחל שבוע טוב', 'line-break pipes and spaces');

console.log('thanks: ' + checks + ' checks passed');
