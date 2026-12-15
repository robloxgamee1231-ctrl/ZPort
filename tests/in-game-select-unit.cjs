'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let selectedCalls = [];
const slots = Array.from({ length: 8 }, (_, i) => ({
  x: 280 + i * 70, y: 510, visible: true, cur_frame: i + 1,
  bbox: { left: 250 + i * 70, right: 310 + i * 70, top: 470, bottom: 550 },
  update_bbox() {},
}));
const readyInst = { visible: false, opacity: 0 };
const runtime = {
  running_layout: { name: 'Nova Selecao De Personagens' },
  all_global_vars: [{ name: 'Jogador', data: 0 }],
  redraw: false,
  types_by_index: [
    { name: 't240', instances: slots },
    { name: 't239', instances: [readyInst] },
    { name: 't236', instances: [{ x: 200, visible: false, opacity: 0 }] },
  ],
};

function mkEl(tag) {
  return {
    tagName: tag, className: '', textContent: '', src: '', alt: '', type: '', hidden: false,
    style: { setProperty() {} }, children: [],
    appendChild(c) { this.children.push(c); if (!this.firstChild) this.firstChild = c; },
    removeChild(c) { this.children = this.children.filter(x => x !== c); this.firstChild = this.children[0] || null; },
    addEventListener() {},
  };
}

const sandbox = {
  console, Math, Date, Array, Object, Number, String,
  encodeURIComponent,
  setInterval: () => 0,
  window: null,
  cr_getC2Runtime: () => runtime,
  document: { head: mkEl('head'), body: mkEl('body'), getElementById: () => null, createElement: mkEl },
  ZLFanSkins: {
    getFormsForFighter: fid => [
      { id: 'original', fighterId: fid, formIdx: 0, name: `Fighter ${fid} (Base)`, accent: '#8dd0fa' },
      { id: `f${fid}-m1`, fighterId: fid, formIdx: 1, name: `Mod 1 of ${fid}`, ultName: 'Ult 1', speed: 1.2, beamDmg: 1.25, ultMult: 1.5, accent: '#6ef2ff' },
      { id: `f${fid}-m2`, fighterId: fid, formIdx: 2, name: `Mod 2 of ${fid}`, ultName: 'Ult 2', speed: 1.28, beamDmg: 1.32, ultMult: 1.65, accent: '#ff70a0' },
      { id: `f${fid}-m3`, fighterId: fid, formIdx: 3, name: `Mod 3 of ${fid}`, ultName: 'Ult 3', speed: 1.35, beamDmg: 1.40, ultMult: 1.80, accent: '#ffe066' },
    ],
    setForm(fid, idx) { selectedCalls.push([fid, idx]); return `f${fid}-m${idx}`; },
    set(id) { selectedCalls.push(['set', id]); return id; },
    status: () => ({ selected: 'original', profile: null }),
  },
};
sandbox.window = sandbox;

vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'in-game-select.js'), 'utf8'), sandbox, { filename: 'in-game-select.js' });

// 1) Clicking fighter slot #2 (cur_frame = 2, Gogeta Blue) opens Form Picker!
assert.equal(sandbox.ZLInGameSelect.handlePoint(slots[1].x, slots[1].y), true);
assert.equal(sandbox.ZLInGameSelect.isPickerOpen(), true);
assert.equal(runtime.all_global_vars[0].data, 2);

// 2) Pressing Digit3 picks Form 2 (idx=2) cleanly & reveals ready button!
assert.equal(sandbox.ZLInGameSelect.handleKey('Digit3'), true);
assert.equal(sandbox.ZLInGameSelect.isPickerOpen(), false);
assert.deepEqual(selectedCalls[0], [2, 2]);
assert.equal(readyInst.visible, true);

// 3) Clicking a DIFFERENT fighter while Jogador==2 lets C2 pick P2/CPU (returns false, leaves P1 intact!)
assert.equal(sandbox.ZLInGameSelect.handlePoint(slots[4].x, slots[4].y), false);

// 4) Pressing KeyF re-opens the Form Picker for Jogador==2 anytime!
assert.equal(sandbox.ZLInGameSelect.handleKey('KeyF'), true);
assert.equal(sandbox.ZLInGameSelect.isPickerOpen(), true);
assert.equal(sandbox.ZLInGameSelect.handleKey('Escape'), true);
assert.equal(sandbox.ZLInGameSelect.isPickerOpen(), false);

console.log('in-game-select-unit.cjs PASSED');
