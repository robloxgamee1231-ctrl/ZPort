'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let domCalls = 0;
let lastProfile = null;
const createdTiles = [];
const fakeLayer = { name: 'SP_HUD' };
const t240Ref = { name: 't240', instances: [{ layer: fakeLayer, x: 294, y: 510 }] };
const p1Host = { type: { name: 't85' }, x: 200, y: 300, curFrame: { texture_file: 'images/android17_jogador-sheet0.png' } };
const runtime = {
  running_layout: { name: 'Nova Selecao De Personagens' },
  redraw: false,
  all_global_vars: [{ name: 'Jogador', data: 2 }],
  types_by_index: [
    t240Ref,
    { name: 't403', instances: [p1Host] },
  ],
  createInstance(typeObj, layer, x, y) {
    const inst = { type: typeObj, layer, x, y, set_bbox_changed() {} };
    createdTiles.push(inst);
    return inst;
  },
  DestroyInstance() {},
};

const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assets', 'crossovers', 'manifest.json'), 'utf8'));

const sandbox = {
  console, Math, Date, Map, Array, Object, Number, String, Event: class Event { constructor(t) { this.type = t; } },
  encodeURIComponent,
  setInterval: () => 0,
  window: null,
  cr_getC2Runtime: () => runtime,
  dispatchEvent: () => {},
  Image: class Image {
    constructor() { this.onload = null; this.onerror = null; this.naturalWidth = 128; this.naturalHeight = 128; }
    set src(v) { this._src = v; if (this.onload) this.onload(); }
  },
  document: { getElementById: () => null, createElement() { domCalls++; return {}; } },
  ZLFanSkins: { setProfile(p) { lastProfile = p; } },
};
sandbox.window = sandbox;

vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'crossovers.js'), 'utf8'), sandbox, { filename: 'crossovers.js' });

// 1) Zero DOM overlays created!
assert.equal(domCalls, 0);

// 2) Register real processed manifest (Naruto, Genos, Saitama, Ichigo, Sasuke, Gojo)
assert.equal(sandbox.ZLCrossovers.registerManifest(manifest), true);
assert.equal(sandbox.ZLCrossovers.list().length, 6);
const ids = sandbox.ZLCrossovers.list().map(f => f.id);
for (const req of ['naruto', 'genos', 'saitama', 'ichigo', 'sasuke', 'gojo']) {
  assert.ok(ids.includes(req), `Missing crossover fighter ${req}`);
  const fDir = path.join(__dirname, '..', 'assets', 'crossovers', req);
  for (const fn of ['portrait-0.png', 'portrait-1.png', 'portrait-2.png', 'portrait-3.png', 'preview.png']) {
    assert.ok(fs.existsSync(path.join(fDir, fn)), `Missing ${req}/${fn}`);
  }
}

// 3) Spawns 6 native cloned t240 tiles directly inside Nova Selecao De Personagens!
sandbox.ZLCrossovers.tick();
assert.equal(createdTiles.length, 6);
assert.equal(createdTiles[0]._zlCrossoverId, 'naruto');
assert.equal(createdTiles[1]._zlCrossoverId, 'genos');
assert.equal(createdTiles[2]._zlCrossoverId, 'saitama');

// 4) Clicking Genos tile selects host Fighter 31 (Android 17) & swaps tile/preview/faceset/battle idle!
assert.equal(sandbox.ZLCrossovers.handleCanvasClick({ x: 316, y: 418 }), true);
assert.equal(runtime.all_global_vars[0].data, 31);
assert.equal(lastProfile.crossoverId, 'genos');
assert.ok(sandbox.ZLCrossovers.resolveSpriteEntry({ runtime, _zlCrossoverId: 'genos' }).url.includes('genos/portrait-0.png'));
assert.ok(sandbox.ZLCrossovers.resolveSpriteEntry({ runtime, type: { name: 't236' }, x: 200 }).url.includes('genos/preview.png'));

// 5) Re-clicking Genos cycles Base -> Arms Mode -> Thunder Drill -> 10-Sec Blue Dragon -> Base!
assert.equal(sandbox.ZLCrossovers.handleCanvasClick({ x: 316, y: 418 }), true);
assert.equal(lastProfile.formIdx, 1);
assert.equal(lastProfile.name, 'Arms Mode Genos');
assert.equal(sandbox.ZLCrossovers.cycleForm(), 'xo-genos-m2');
assert.equal(sandbox.ZLCrossovers.cycleForm(), 'xo-genos-m3');
assert.equal(sandbox.ZLCrossovers.cycleForm(), 'xo-genos-m0');

// 6) In-battle: Genos (hasIdle=true) swaps P1 battle sprite to idle.png; HUD t247 swaps portrait!
runtime.running_layout.name = 'Cena De Luta';
assert.ok(sandbox.ZLCrossovers.resolveSpriteEntry({ runtime, type: { name: 't247' }, x: 100 }).url.includes('genos/portrait-0.png'));
assert.ok(sandbox.ZLCrossovers.resolveSpriteEntry(Object.assign({ runtime }, p1Host)).url.includes('genos/idle.png'));

// 7) Ichigo (hasIdle=false right now) swaps portrait/preview/HUD safely, does NOT put bust head in battle!
sandbox.ZLCrossovers.select('ichigo', 1);
assert.equal(runtime.all_global_vars[0].data, 20);
assert.ok(sandbox.ZLCrossovers.resolveSpriteEntry({ runtime, type: { name: 't247' }, x: 100 }).url.includes('ichigo/portrait-1.png'));
assert.equal(sandbox.ZLCrossovers.resolveSpriteEntry({ runtime, type: { name: 't74' }, x: 200, y: 300, curFrame: { texture_file: 'images/miraitrunks_jogador-sheet0.png' } }), null);

console.log('crossovers-unit.cjs PASSED');
