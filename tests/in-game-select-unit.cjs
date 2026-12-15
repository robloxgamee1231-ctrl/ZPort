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

// 3) F cycles Base -> Form 1 -> Form 2 -> Form 3 -> Base right inside C2!
assert.equal(sandbox.ZLInGameSelect.handleKey('KeyF'), true);
assert.deepEqual(calls[0], [2, 1]);
assert.equal(sandbox.ZLInGameSelect.handleKey('KeyF'), true);
assert.deepEqual(calls[1], [2, 2]);
assert.equal(sandbox.ZLInGameSelect.handleKey('Tab'), true);
assert.deepEqual(calls[2], [2, 3]);
assert.equal(sandbox.ZLInGameSelect.handleKey('KeyF'), true);
assert.deepEqual(calls[3], ['set', 'original']);

// 4) Digit3 jumps directly to Form 2 (idx=2)
assert.equal(sandbox.ZLInGameSelect.handleKey('Digit3'), true);
assert.deepEqual(calls[4], [2, 2]);

console.log('in-game-select-unit.cjs PASSED');
