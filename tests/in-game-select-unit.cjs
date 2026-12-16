'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let domCalls = 0;
let curProfile = null;
const calls = [];
const runtime = {
  running_layout: { name: 'Nova Selecao De Personagens' },
  all_global_vars: [{ name: 'Jogador', data: 2 }],
  redraw: false,
  types_by_index: [
    { name: 't240', instances: [] },
    { name: 't236', instances: [{ x: 200, visible: false, opacity: 0 }] },
  ],
};

const sandbox = {
  console, Math, Date, Array, Object, Number, String,
  window: null,
  cr_getC2Runtime: () => runtime,
  document: { getElementById: () => null, createElement() { domCalls++; return {}; } },
  ZLFanSkins: {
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

assert.equal(domCalls, 0);
assert.equal(sandbox.ZLInGameSelect.selectCrossover, undefined, 'Crossovers must be completely removed!');

const A = sandbox.ZLInGameSelect.ANIM_BY_FIGHTER_ID;
assert.equal(A[8], 'Tienshinhan');
assert.equal(A[14], 'BardockSsj');
assert.equal(A[16], 'BrolyDBS');
assert.equal(A[21], 'Zamasu');
assert.equal(A[34], 'VegetaUltraEgo');
assert.equal(A[39], 'GohanMistico');

// Starting from vanilla (no mod on), KeyF on fighter 2 turns ON ONLY f2-m1 -> m2 -> m3 -> original!
assert.equal(sandbox.ZLInGameSelect.handleKey('KeyF'), true);
assert.deepEqual(calls[0], [2, 1]);
assert.equal(sandbox.ZLInGameSelect.handleKey('KeyF'), true);
assert.deepEqual(calls[1], [2, 2]);
assert.equal(sandbox.ZLInGameSelect.handleKey('Tab'), true);
assert.deepEqual(calls[2], [2, 3]);
assert.equal(sandbox.ZLInGameSelect.handleKey('KeyF'), true);
assert.deepEqual(calls[3], ['set', 'original']);
assert.equal(sandbox.ZLInGameSelect.handleKey('Digit3'), true);
assert.deepEqual(calls[4], [2, 2]);
assert.equal(sandbox.ZLInGameSelect.handleKey('Digit0'), true);
assert.deepEqual(calls[5], ['set', 'original']);
assert.equal(sandbox.ZLInGameSelect.handleKey('Digit5'), true);
assert.deepEqual(calls[6], [2, 4]);
assert.equal(sandbox.ZLInGameSelect.handleKey('Digit7'), true);
assert.deepEqual(calls[7], [2, 6]);

// syncPreview updates Jogador and P1 t236 preview pedestal immediately
assert.equal(sandbox.ZLInGameSelect.syncPreview(45), true);
assert.equal(runtime.all_global_vars[0].data, 45);
assert.equal(runtime.redraw, true);

console.log('in-game-select-unit.cjs PASSED');
