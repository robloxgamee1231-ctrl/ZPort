'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeCanvas() {
  const ops = [];
  const ctx = {
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    clearRect: (...a) => ops.push(['clear', ...a]),
    fillRect: (...a) => ops.push(['rect', ...a, ctx.fillStyle]),
    fillText: (t, x, y) => ops.push(['text', t, x, y]),
    drawImage: (...a) => ops.push(['img', ...a]),
    beginPath: () => ops.push(['begin']),
    moveTo: (...a) => ops.push(['move', ...a]),
    lineTo: (...a) => ops.push(['line', ...a]),
    ellipse: (...a) => ops.push(['ellipse', ...a]),
    stroke: () => ops.push(['stroke']),
    save: () => ops.push(['save']),
    restore: () => ops.push(['restore'])
  };
  const canvas = {
    id: '',
    width: 542,
    height: 290,
    style: { cssText: '', left: '', top: '', width: '', height: '', visibility: '' },
    setAttribute() {},
    getContext: () => ctx
  };
  return { canvas, ops };
}

const { canvas, ops } = makeCanvas();
let currentCineKind = '';
let currentHits = 0;
let currentDisputa = 0;
let currentAnim = 'Idle';
let currentHp = 1000;
const audioPlayed = [];

const c2canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1084, height: 580 }), width: 1084, height: 580 };
const runtime = {
  canvas: c2canvas,
  running_layout: { name: 'Cena De Luta' },
  all_global_vars: [
    { name: 'ContadorDeHits', get data() { return currentHits; } },
    { name: 'DISPUTA_DE_SOCOS', get data() { return currentDisputa; } }
  ],
  types_by_index: [
    { name: 't403', instvar_names: ['Vida'], instances: [{ x: 180, y: 210, get cur_animation() { return { name: currentAnim }; }, get instance_vars() { return [currentHp]; }, layer: { layerToCanvas: (x, y, isX) => (isX ? x * 2 : y * 2) } }] },
    { name: 't404', instances: [{ x: 380, y: 210, layer: { layerToCanvas: (x, y, isX) => (isX ? x * 2 : y * 2) } }] }
  ]
};

const windowObj = {
  cr_getC2Runtime: () => runtime,
  ZLFanSkins: { status: () => ({ selected: 'gogito', profile: { badge: '#6ef2ff' } }) },
  ZLModCinematics: { getState: () => ({ kind: currentCineKind }) },
  ZLModAudio: { play: k => audioPlayed.push(k) }
};
const documentObj = {
  createElement: tag => (tag === 'canvas' ? canvas : {}),
  getElementById: id => (id === 'c2canvas' ? c2canvas : null),
  body: { appendChild() {} }
};
class FakeImage { set src(v) { this._src = v; if (this.onload) this.onload(); } }

const ctx = vm.createContext({
  window: windowObj, document: documentObj, Image: FakeImage, console, Math, Date, Map, Number, String, Array, Object,
  setInterval: () => 1, requestAnimationFrame: () => 0
});
vm.runInContext(fs.readFileSync('mod-vfx-engine.js', 'utf8'), ctx);

const vfx = windowObj.ZLModVFX;
assert.ok(vfx, 'ZLModVFX must be exposed');
assert.equal(Object.keys(vfx.FIGHTER_FX).length, 15);

// 1. HARD RULE: Intro box active => VFX canvas stays cleared & hidden!
currentCineKind = 'intro';
vfx.emitBurst(270, 145, vfx.FIGHTER_FX.gogito, 20);
ops.length = 0;
vfx.tick();
assert.ok(canvas.style.visibility === '' || canvas.style.visibility === 'hidden');
assert.equal(ops.filter(o => o[0] !== 'clear').length, 0, 'VFX must render ZERO pixels during Intro');

// 2. Normal battle => hit increments emit sparks, milestone popup, and audio cues.
currentCineKind = '';
currentHits = 5;
ops.length = 0;
vfx.tick();
assert.equal(canvas.style.visibility, 'visible');
assert.ok(vfx.getStats().totalSparksSpawned >= 1);
assert.ok(ops.some(o => o[0] === 'text' && /5 HIT!/.test(o[1])), '5-hit milestone popup expected');
assert.ok(audioPlayed.includes('hitLight') || audioPlayed.includes('hitHeavy'));

// 3. Vanish smear + overdrive burst + aura strip during ki charge + beam clash.
currentAnim = 'CarregamentoDeKi';
currentDisputa = 1;
currentHp = 150;
vfx.emitVanish(100, 200, 240, 200, vfx.FIGHTER_FX['kaioken-100']);
vfx.emitOverdrive(240, 200, vfx.FIGHTER_FX.gogito, true);
vfx.triggerKoStamp('K.O.!');
ops.length = 0;
vfx.tick();
assert.ok(ops.some(o => o[0] === 'img'), '4-frame aura strip should draw during Ki charge');
assert.ok(ops.some(o => o[0] === 'text' && o[1] === 'K.O.!'), 'KO stamp should render');
assert.ok(audioPlayed.includes('vanish'));
assert.ok(audioPlayed.includes('fusionSwap'));
assert.ok(audioPlayed.includes('koStamp'));

// 4. Disable & clearAll completely hides and empties buffers.
vfx.setEnabled(false);
assert.equal(vfx.getStats().particles, 0);
assert.equal(canvas.style.visibility, 'hidden');

console.log('MOD_VFX_ENGINE_UNIT_OK', { opsDrawn: ops.length, audioEvents: audioPlayed.length });
