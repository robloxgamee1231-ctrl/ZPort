'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const store = new Map();
const calls = [];
let released = 0;
let fakeTime = 1000;
const timers = [];

const windowObj = {
  localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
  ZLControls: {
    keyDown: c => { calls.push(['down', c]); return true; },
    keyUp: c => { calls.push(['up', c]); return true; },
    releaseAll: () => { released++; }
  },
  ZLModMovesets: {
    triggerOverdrive: () => { calls.push(['overdrive']); return true; },
    triggerDash: () => { calls.push(['dash']); return true; }
  },
  ZLModCinematics: {
    handleKeyDown: c => { calls.push(['ult', c]); return true; }
  },
  addEventListener() {}
};
const documentObj = {
  createElement: () => ({ id: '', hidden: false, textContent: '', style: { cssText: '', borderColor: '' } }),
  body: { appendChild() {} }
};

const ctx = vm.createContext({
  window: windowObj, document: documentObj, console, Set, Object, Array, String, Number, Math, JSON,
  Date: { now: () => fakeTime },
  setTimeout: fn => { timers.push(fn); return timers.length; },
  clearTimeout: () => {}
});
vm.runInContext(fs.readFileSync('mod-replay.js', 'utf8'), ctx);

const rp = windowObj.ZLModReplay;
assert.ok(rp, 'ZLModReplay must exist');

// 1. Record timed combo with [G], reject disallowed keys.
assert.equal(rp.handleKeyDown('KeyG'), true);
assert.equal(rp.getMode(), 'recording');
rp.handleKeyDown('KeyJ');
fakeTime += 120;
rp.handleKeyUp('KeyJ');
fakeTime += 100;
rp.handleKeyDown('KeyR');
rp.handleKeyDown('KeyZ');
assert.equal(rp.captureEvent('down', 'KeyM'), false, 'disallowed meta key must be rejected');
assert.equal(rp.handleKeyDown('KeyG'), true);
assert.equal(rp.getMode(), 'idle');
assert.equal(rp.getTape().length, 4);

// 2. Save, reload, export, and import JSON round-trip.
assert.equal(rp.saveSlot('gogito-bnb'), true);
assert.deepEqual(Array.from(rp.listSlots()), ['gogito-bnb']);
const exported = rp.exportJson();
assert.equal(rp.importJson('{bad'), false);
assert.equal(rp.importJson(exported), true);

// 3. Playback dispatches down/up/dash cleanly and releases keys when finished.
assert.equal(rp.playTape(), true);
assert.equal(rp.getMode(), 'playing');
while (timers.length) timers.shift()();
assert.equal(rp.getMode(), 'idle');
assert.ok(calls.some(c => c[0] === 'down' && c[1] === 'KeyJ'));
assert.ok(calls.some(c => c[0] === 'up' && c[1] === 'KeyJ'));
assert.ok(calls.some(c => c[0] === 'dash'));
assert.ok(released >= 1, 'releaseAll must run when playback completes');

assert.equal(rp.deleteSlot('gogito-bnb'), true);
assert.equal(rp.listSlots().length, 0);

console.log('MOD_REPLAY_UNIT_OK', { eventsReplayed: calls.length });
