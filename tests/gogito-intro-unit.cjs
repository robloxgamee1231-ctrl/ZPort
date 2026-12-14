const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

let selected = 'original';
let aiState = { 'inimigo ia': true, 'inteligencia do inimigo': true };
const runtime = {
  running_layout: { name: 'Menu Inicial' },
  types_by_index: [{ name: 't403', instances: [{ type: { name: 't56' } }] }],
  groups_by_name: {
    'inimigo ia': { get group_active() { return aiState['inimigo ia']; }, setGroupActive(v) { aiState['inimigo ia'] = v; } },
    'inteligencia do inimigo': { get group_active() { return aiState['inteligencia do inimigo']; }, setGroupActive(v) { aiState['inteligencia do inimigo'] = v; } }
  }
};
let released = 0;
let rafQueue = [];
const fakeCtx = new Proxy({}, {
  get(_, prop) {
    if (prop === 'createRadialGradient' || prop === 'createLinearGradient') return () => ({ addColorStop() {} });
    return () => {};
  }
});
function makeEl() {
  return {
    style: {},
    hidden: false,
    width: 1084,
    height: 580,
    appendChild() {},
    addEventListener() {},
    getContext: () => fakeCtx,
    getBoundingClientRect: () => ({ width: 1084, height: 580 })
  };
}
const window = {
  innerWidth: 1084,
  innerHeight: 580,
  devicePixelRatio: 1,
  cr_getC2Runtime: () => runtime,
  ZLFanSkins: { status: () => ({ selected }) },
  ZLControls: { releaseAll() { released++; } },
  addEventListener() {},
  removeEventListener() {}
};
class FakeImage {
  set src(v) { this._src = v; this.complete = true; this.naturalWidth = 64; this.naturalHeight = 64; }
  get src() { return this._src; }
}
const ctx = {
  window,
  document: { body: makeEl(), createElement: makeEl },
  Image: FakeImage,
  requestAnimationFrame: fn => { rafQueue.push(fn); return rafQueue.length; },
  cancelAnimationFrame: () => {},
  performance: { now: () => 0 },
  Math,
  Date,
  Set,
  Object,
  console
};
vm.runInNewContext(fs.readFileSync('gogito-intro.js', 'utf8'), ctx);

// Does not trigger on menu or when another character is selected
window.ZLGogitoIntro.checkAutoTrigger();
assert.equal(window.ZLGogitoIntro.isPlaying(), false);
runtime.running_layout.name = 'Cena De Luta';
window.ZLGogitoIntro.checkAutoTrigger();
assert.equal(window.ZLGogitoIntro.isPlaying(), false);

// Triggers automatically when entering battle as Gogito (t56), pauses AI, releases inputs
selected = 'gogito';
window.ZLGogitoIntro.checkAutoTrigger();
assert.equal(window.ZLGogitoIntro.isPlaying(), true);
assert.equal(aiState['inimigo ia'], false);
assert.equal(aiState['inteligencia do inimigo'], false);
assert.equal(released, 1);

// Renders mid-fusion and reveal frames without throwing
assert.ok(rafQueue.length > 0);
rafQueue.shift()(1000);
rafQueue.shift()(2800);
rafQueue.shift()(3400);
rafQueue.shift()(4500);
// Final frame stops animation and restores enemy AI
rafQueue.shift()(6500);
assert.equal(window.ZLGogitoIntro.isPlaying(), false);
assert.equal(aiState['inimigo ia'], true);
assert.equal(aiState['inteligencia do inimigo'], true);

// Manual replay works anywhere and skip restores immediately
assert.equal(window.ZLGogitoIntro.play(true), true);
assert.equal(window.ZLGogitoIntro.isPlaying(), true);
assert.equal(aiState['inimigo ia'], true); // manual replay does not pause AI
window.ZLGogitoIntro.stop();
assert.equal(window.ZLGogitoIntro.isPlaying(), false);

console.log('Gogito fusion intro auto-trigger, AI pause/restore, frame rendering, replay, and skip checks passed');
