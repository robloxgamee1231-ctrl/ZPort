'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let domCalls = 0;
let curProfile = null;
const calls = [];
const t414Frames = Array.from({ length: 24 }, (_, i) => ({ idx: i }));
const jusManifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assets', 'jus', 'manifest.json'), 'utf8'));
const t414Instances = jusManifest.fighters.map(f => ({
  x: f.selectPos[0], y: f.selectPos[1], width: 52, height: 72,
  visible: false, opacity: 0, cur_frame: 0, curFrame: t414Frames[0],
  cur_animation: { frames: t414Frames },
  set_bbox_changed() {},
}));
const t236Inst = { x: 200, visible: false, opacity: 0, cur_animation: null, cur_frame: 0 };
const runtime = {
  running_layout: { name: 'Nova Selecao De Personagens' },
  all_global_vars: [{ name: 'Jogador', data: 2 }, { name: 'BLOQUEAR_CONTROLES', data: 1 }],
  redraw: false,
  types_by_index: [
    { name: 't240', instances: [] },
    { name: 't414', instances: t414Instances },
    {
      name: 't236',
      animations: [{ name: 'Naruto', frames: [{}] }, { name: 'GogetaBlue', frames: [{}] }],
      instances: [t236Inst],
    },
  ],
};

const sandbox = {
  console, Math, Date, Array, Object, Number, String,
  window: null,
  cr_getC2Runtime: () => runtime,
  document: { getElementById: () => null, createElement() { domCalls++; return {}; } },
  ZLFanSkins: {
    getJusFighters: () => jusManifest.fighters,
    setCrossover(cid, idx) {
      calls.push(['xo', cid, idx]);
      curProfile = { crossoverId: cid, formIdx: idx };
      return `xo-${cid}-m${idx}`;
    },
    setForm(fid, idx) {
      calls.push([fid, idx]);
      curProfile = { fighterId: fid, formIdx: idx };
      return `f${fid}-m${idx}`;
    },
    set(id) {
      calls.push(['set', id]);
      curProfile = null;
      return id;
    },
    status: () => ({ profile: curProfile }),
  },
};
sandbox.window = sandbox;

vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'in-game-select.js'), 'utf8'), sandbox, { filename: 'in-game-select.js' });

// 1) Zero DOM overlays created!
assert.equal(domCalls, 0);

// 2) Exact verified t236 previewAnim names
const A = sandbox.ZLInGameSelect.ANIM_BY_FIGHTER_ID;
assert.equal(A[8], 'Tienshinhan');
assert.equal(A[14], 'BardockSsj');
assert.equal(A[16], 'BrolyDBS');
assert.equal(A[21], 'Zamasu');
assert.equal(A[34], 'VegetaUltraEgo');
assert.equal(A[39], 'GohanMistico');

// 3) Syncing t414 makes all 6 native build-time crossover tiles visible & at base frames [0,4,8,12,16,20]
sandbox.ZLInGameSelect.syncCrossoverTiles();
assert.deepEqual(t414Instances.map(s => s.visible), [true, true, true, true, true, true]);
assert.deepEqual(t414Instances.map(s => s.cur_frame), [0, 4, 8, 12, 16, 20]);

// 4) Selecting Naruto binds Jogador=17 (Goku Base), switches t236 preview natively to Naruto, clears control lock, cycles forms on t414!
assert.equal(sandbox.ZLInGameSelect.selectCrossover('naruto', 0), 'xo-naruto-m0');
assert.equal(runtime.all_global_vars[0].data, 17);
assert.equal(runtime.all_global_vars[1].data, 0);
assert.equal(t236Inst.cur_animation.name, 'Naruto');
assert.equal(sandbox.ZLInGameSelect.handleKey('KeyF'), true);
assert.deepEqual(calls.at(-1), ['xo', 'naruto', 1]);
assert.equal(t414Instances[0].cur_frame, 1);

// 5) DBZ fighter cycling F -> 1 -> 2 -> 3 -> Base
curProfile = null;
runtime.all_global_vars[0].data = 2;
assert.equal(sandbox.ZLInGameSelect.handleKey('KeyF'), true);
assert.deepEqual(calls.at(-1), [2, 1]);
assert.equal(sandbox.ZLInGameSelect.handleKey('KeyF'), true);
assert.deepEqual(calls.at(-1), [2, 2]);
assert.equal(sandbox.ZLInGameSelect.handleKey('Tab'), true);
assert.deepEqual(calls.at(-1), [2, 3]);
assert.equal(sandbox.ZLInGameSelect.handleKey('KeyF'), true);
assert.deepEqual(calls.at(-1), ['set', 'original']);
assert.equal(sandbox.ZLInGameSelect.handleKey('Digit3'), true);
assert.deepEqual(calls.at(-1), [2, 2]);

console.log('in-game-select-unit.cjs PASSED');
