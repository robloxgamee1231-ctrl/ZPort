'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const store = new Map();
const nodes = [];
let hits = 0;
let cineKind = '';
let played = [];
let stamps = [];

const windowObj = {
  cr_getC2Runtime: () => ({
    running_layout: { name: 'Cena De Luta' },
    all_global_vars: [{ name: 'ContadorDeHits', get data() { return hits; } }]
  }),
  localStorage: {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  },
  ZLFanSkins: { status: () => ({ selected: 'gogito' }) },
  ZLModCinematics: { getState: () => ({ kind: cineKind }) },
  ZLModAudio: { play: k => played.push(k) },
  ZLModVFX: { triggerKoStamp: t => stamps.push(t) },
  addEventListener() {}
};
const documentObj = {
  createElement: tag => ({ tagName: tag.toUpperCase(), id: '', hidden: false, innerHTML: '', style: { cssText: '' }, setAttribute() {} }),
  body: { appendChild: n => nodes.push(n) }
};

const ctx = vm.createContext({ window: windowObj, document: documentObj, console, Set, Object, Array, Number, String, Math, Date, JSON, setInterval: () => 1 });
vm.runInContext(fs.readFileSync('mod-combo-system.js', 'utf8'), ctx);

const combos = windowObj.ZLModCombos;
assert.ok(combos, 'ZLModCombos must exist');
assert.equal(Object.keys(combos.TRIALS).length, 15);
assert.equal(combos.getProgress().total, 45);
assert.equal(combos.isVisible(), false);

// Toggle on via [N] and check Intro suppression.
assert.equal(combos.handleKeyDown('KeyN'), true);
assert.equal(combos.isVisible(), true);
cineKind = 'intro';
combos.tick();
const hud = nodes.find(n => n.id === 'zl-combo-hud');
assert.ok(hud && hud.hidden === true, 'Combo HUD must hide during Intro box');

// Normal battle: satisfy Gogito trial 1 (KeyJ, KeyK, KeyL + 4 hits) -> auto-clears & persists!
cineKind = '';
combos.recordKey('KeyJ');
combos.recordKey('KeyK');
combos.recordKey('KeyL');
hits = 5;
combos.tick();
assert.equal(combos.getProgress().completed, 1);
assert.ok(store.has('ZLegendsComboTrials'));
assert.ok(played.includes('victoryFanfare'));
assert.ok(stamps.includes('CLEAR!'));
// Auto-advanced to trial 2 (index 1).
assert.equal(combos.getActiveTrial().index, 1);
// Check rank ladder.
assert.equal(combos.computeRank(25).rank, 'Z');
assert.equal(combos.computeRank(16).rank, 'S');
assert.equal(combos.computeRank(11).rank, 'A');
assert.equal(combos.computeRank(7).rank, 'B');
assert.equal(combos.computeRank(4).rank, 'C');
assert.equal(combos.computeRank(1).rank, 'D');

combos.resetProgress();
assert.equal(combos.getProgress().completed, 0);

console.log('MOD_COMBO_SYSTEM_UNIT_OK', combos.getProgress());
