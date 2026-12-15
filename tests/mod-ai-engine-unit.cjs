'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const store = new Map();
const nodes = [];
function makeEl(tag) {
  const el = {
    tagName: tag.toUpperCase(),
    id: '',
    hidden: false,
    textContent: '',
    innerHTML: '',
    style: { cssText: '', left: '', top: '', width: '', height: '', visibility: '' },
    children: [],
    setAttribute() {},
    appendChild(ch) { this.children.push(ch); return ch; },
    getContext: () => ({
      imageSmoothingEnabled: true,
      fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', globalAlpha: 1,
      clearRect() {}, fillRect() {}, strokeRect() {}, fillText() {}
    })
  };
  nodes.push(el);
  return el;
}

const globals = {
  Jogador: 2,
  Inimigo: 1,
  ContadorDeHits: 0,
  BLOQUEAR_CONTROLES: 0,
  BLOQUEAR_CONTROLES_INIMIGO: 0,
  KI_JOGADOR: 10,
  KI_INIMIGO: 10
};
const t403 = { name: 't403', instvar_names: ['Vida', 'Ki'], instances: [{ x: 140, y: 200, width: 50, height: 80, instance_vars: [400, 10], cur_animation: { name: 'Idle' }, layer: { layerToCanvas: (x, y, isX) => (isX ? x : y) } }] };
const t404 = { name: 't404', instvar_names: ['Vida', 'Ki'], instances: [{ x: 380, y: 200, width: 50, height: 80, instance_vars: [450, 10], cur_animation: { name: 'Idle' }, layer: { layerToCanvas: (x, y, isX) => (isX ? x : y) } }] };
t403.instances[0].type = t403;
t404.instances[0].type = t404;
const runtime = {
  running_layout: { name: 'Cena De Luta' },
  timescale: 1,
  canvas: { width: 542, height: 290, getBoundingClientRect: () => ({ left: 0, top: 0, width: 542, height: 290 }) },
  all_global_vars: Object.keys(globals).map(name => ({ name, get data() { return globals[name]; }, set data(v) { globals[name] = v; } })),
  types_by_index: [
    t403,
    t404,
    { name: 't384', instances: [{ x: 140, y: 200, width: 42, height: 68, cur_animation: { name: 'Idle' }, layer: { layerToCanvas: (x, y, isX) => (isX ? x : y) } }] }
  ]
};

const windowObj = {
  cr_getC2Runtime: () => runtime,
  localStorage: {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k)
  },
  ZLFanSkins: { status: () => ({ selected: 'gogito', profile: { name: 'GOGITO', badge: '#6ef2ff' } }) },
  ZLModCinematics: { getState: () => ({ kind: '' }) },
  addEventListener() {}
};
const documentObj = {
  createElement: makeEl,
  getElementById: id => (id === 'c2canvas' ? runtime.canvas : null),
  body: { appendChild: ch => nodes.push(ch) }
};

let fakeNow = 1000;
const FakeDate = { now: () => fakeNow };
const ctx = vm.createContext({
  window: windowObj, document: documentObj, console, Math, Date: FakeDate, Array, Object, Number, String, JSON,
  setInterval: () => 1
});
vm.runInContext(fs.readFileSync('mod-ai-engine.js', 'utf8'), ctx);

const ai = windowObj.ZLModAI;
assert.ok(ai, 'ZLModAI must be exposed');

// 1. Hotkeys toggle Training HUD [B] and Hitbox Overlay [H].
assert.equal(ai.handleKeyDown('KeyB'), true);
assert.equal(ai.getMatchReport().trainingEnabled, true);
assert.equal(ai.handleKeyDown('KeyH'), true);
assert.equal(ai.getMatchReport().showHitboxes, true);

// 2. Infinite Ki, Auto-Heal, and CPU stance enforcement.
ai.setInfiniteKi(true);
ai.setAutoHealPlayer(true);
ai.setAutoHealEnemy(true);
ai.setCpuStance('stand');
ai.tick();
assert.equal(globals.BLOQUEAR_CONTROLES_INIMIGO, 1, 'stand stance must lock enemy AI');
assert.ok(globals.KI_JOGADOR >= 999 || runtime.types_by_index[0].instances[0].instance_vars[1] >= 100, 'infinite Ki expected');
assert.ok(runtime.types_by_index[0].instances[0].instance_vars[0] >= 1000, 'P1 auto-heal expected');
assert.ok(runtime.types_by_index[1].instances[0].instance_vars[0] >= 1000, 'CPU auto-heal expected');

// 3. Combo telemetry + ultimate counter + input buffer cap.
globals.ContadorDeHits = 8;
ai.tick();
ai.recordUltimate();
assert.equal(ai.getMatchReport().session.maxCombo, 8);
assert.equal(ai.getMatchReport().session.ultimatesUsed, 1);
const cycle = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'KeyL'];
for (let i = 0; i < 22; i++) { fakeNow += 200; ai.recordInput(cycle[i % cycle.length]); }
assert.equal(ai.getInputHistory().length, 14, 'input history ring buffer capped at 14');

// 4. Anti-softlock watchdog repairs leaked Jogador >= 46, stuck slow-mo, and stuck BLOQUEAR_CONTROLES.
globals.Jogador = 55;
ai.tick();
assert.equal(globals.Jogador, 2, 'watchdog must clamp leaked Jogador 46..60 to valid base fighter');

runtime.timescale = 0.25;
fakeNow += 5000;
ai.tick(); // starts stuck timer
fakeNow += 5000;
ai.tick(); // exceeds threshold -> restores 1.0
assert.equal(runtime.timescale, 1, 'watchdog must recover stuck timescale');

globals.BLOQUEAR_CONTROLES = 1;
fakeNow += 6000;
ai.tick(); // starts lock timer
fakeNow += 6000;
ai.tick(); // exceeds threshold -> unlocks controls
assert.equal(globals.BLOQUEAR_CONTROLES, 0, 'watchdog must release stuck BLOQUEAR_CONTROLES');
assert.ok(ai.getMatchReport().recoveryEvents >= 3);

// 5. Leaving battle archives match history into localStorage.
runtime.running_layout.name = 'Menu Principal';
ai.tick();
assert.ok(ai.getHistory().length >= 1, 'leaving battle with hits must archive match history');
assert.ok(store.has('ZLegendsMatchStats'));
ai.clearHistory();
assert.equal(ai.getHistory().length, 0);

console.log('MOD_AI_ENGINE_UNIT_OK', ai.getMatchReport().recoveryEvents, 'watchdog recoveries verified');
