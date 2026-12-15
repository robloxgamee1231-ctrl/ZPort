'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const ops = [];
const canvas = {
  id: '', width: 542, height: 290,
  style: { cssText: '', left: '', top: '', width: '', height: '', visibility: '' },
  setAttribute() {},
  getContext: () => ({
    imageSmoothingEnabled: true, globalAlpha: 1, fillStyle: '',
    clearRect: (...a) => ops.push(['clear', ...a]),
    fillRect: (...a) => ops.push(['rect', ...a])
  })
};
const store = new Map();
let cineKind = '';
const windowObj = {
  cr_getC2Runtime: () => ({ running_layout: { name: 'Cena De Luta' } }),
  localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
  ZLFanSkins: { status: () => ({ selected: 'kaioken-100' }) },
  ZLModCinematics: { getState: () => ({ kind: cineKind }) },
  ZLModVFX: { FIGHTER_FX: { 'kaioken-100': { primary: '#ff3a3a', secondary: '#ffb840' } } }
};
const documentObj = {
  createElement: () => canvas,
  getElementById: id => (id === 'c2canvas' ? { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1084, height: 580 }) } : null),
  body: { appendChild() {} }
};

const ctx = vm.createContext({ window: windowObj, document: documentObj, console, Object, Number, String, Math, Date, JSON, setInterval: () => 1 });
vm.runInContext(fs.readFileSync('mod-stage-fx.js', 'utf8'), ctx);

const st = windowObj.ZLModStages;
assert.ok(st, 'ZLModStages must exist');
assert.equal(Object.keys(st.PRESETS).length, 8);

// Intro box suppression.
cineKind = 'intro';
ops.length = 0;
st.tick();
assert.equal(ops.length, 0);

// Auto resolves to active fighter palette.
cineKind = '';
st.tick();
assert.equal(st.getEffectiveKey(), 'auto:kaioken-100');
assert.ok(st.getParticleCount() > 0);
assert.ok(ops.some(o => o[0] === 'rect'));
assert.equal(canvas.style.visibility, 'visible');

// Cycling presets & off mode.
const next = st.cyclePreset();
assert.ok(st.PRESETS[next]);
assert.ok(store.has('ZLegendsStageFX'));
assert.equal(st.setPreset('off'), true);
assert.equal(canvas.style.visibility, 'hidden');

console.log('MOD_STAGE_FX_UNIT_OK', { presets: Object.keys(st.PRESETS).length, next });
