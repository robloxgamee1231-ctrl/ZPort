'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let domCalls = 0;
const playedAnims = [];
const spawnedInstances = [];
const destroyedInstances = [];
const scheduled = [];

const beh = { maxspeed: 100, acc: 200, dec: 200, jumpstrength: 300, g: 500 };
const anim = { name: 'Ultimate_MeteorExplosion_Pt1', speed: 10 };
const fakeLayer = { name: 'LayerPlayer' };
const p1Inst = {
  type: {
    name: 't56',
    instvar_names: ['Energia', 'HP'],
    plugin: { acts: { SetAnim(name) { playedAnims.push(name); } } },
  },
  layer: fakeLayer,
  x: 400, y: 300,
  width: 64, height: 90,
  instance_vars: [50, 250],
  cur_animation: anim,
};
const hitbox = { x: 400, set_bbox_changed() {}, behavior_insts: [beh] };
const fxBeamType = { name: 't301', plugin: { acts: { SetAnim(n) { playedAnims.push(`FX:${n}`); } } } };
const fxAuraType = { name: 't302', plugin: { acts: { SetAnim(n) { playedAnims.push(`FX:${n}`); } } } };
const runtime = {
  running_layout: { name: 'Cena De Luta', width: 1708 },
  timescale: 1,
  redraw: false,
  all_global_vars: [
    { name: 'Kamehameha_Dano', data: 10 },
    { name: 'Kamehameha_Empurrar', data: 100 },
    { name: 'EsferaDeKiGigante_Dano', data: 20 },
    { name: 'ContadorDeHits', data: 10 },
    { name: 'UltimateDoJogador', data: 0 },
    { name: 'INICIAR_DRAMATIC_FINISH', data: 0 },
    { name: 'DISPUTA_DE_SOCOS', data: 0 },
    { name: 'INTRO_DOS_PERSONAGENS', data: 0 },
    { name: 'INTRO_DE_VITORIA_DOS_PERSONAGENS', data: 0 },
  ],
  types_by_index: [
    { name: 't403', instances: [p1Inst] },
    { name: 't384', instances: [hitbox] },
    fxBeamType,
    fxAuraType,
  ],
  createInstance(typeObj, layer, x, y) {
    const inst = { type: typeObj, layer, x, y, width: 80, height: 80, set_bbox_changed() {} };
    spawnedInstances.push(inst);
    return inst;
  },
  DestroyInstance(inst) {
    destroyedInstances.push(inst);
  },
};

let activeProfile = {
  id: 'f2-m1', name: 'GOGITO Fusion', ultName: 'Soul Punisher Overdrive',
  archetype: 'Fusion Rush', paletteMode: 'gogito-fusion', fighterId: 2, types: ['t56'], type: 't56', formIdx: 1,
  speed: 1.24, jump: 1.15, beamDmg: 1.32, ultMult: 1.60, badge: '#6ef2ff',
};

const tappedKeys = [];
const sandbox = {
  console, Math, Date, Map, WeakMap, Set, Array, Object, Number, String,
  encodeURIComponent,
  setInterval: () => 0,
  setTimeout: (fn, ms) => { scheduled.push({ fn, ms }); return scheduled.length; },
  clearTimeout: () => {},
  window: null,
  document: { createElement() { domCalls++; return {}; } },
  cr_getC2Runtime: () => runtime,
  ZLControls: { keyDown: c => tappedKeys.push(c), keyUp: () => {} },
  ZLFanSkins: { PRESETS: {}, status: () => ({ profile: activeProfile }) },
};
sandbox.window = sandbox;

vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'mod-movesets.js'), 'utf8'), sandbox, { filename: 'mod-movesets.js' });

sandbox.ZLModMovesets.registerMoveManifest({
  fighters: {
    t56: {
      baseHair: 'blue',
      fxTypes: ['t301'],
      chains: [
        { base: 'Special_GodPunisher', category: 'special', parts: [['Special_GodPunisher_Pt1', 2, 12], ['Special_GodPunisher_Final', 2, 12]], frames: 4, ms: 340, assets: ['beam'] },
        { base: 'Special_StardustBreaker', category: 'special', parts: [['Special_StardustBreaker_Pt1', 2, 12], ['Special_StardustBreaker_Final', 2, 12]], frames: 4, ms: 340, assets: ['sphere'] },
        { base: 'Special_SoulStrike', category: 'special', parts: [['Special_SoulStrike_Pt1', 2, 12], ['Special_SoulStrike_Final', 2, 12]], frames: 4, ms: 340, assets: ['hit'] },
        { base: 'Ultimate_MeteorExplosion', category: 'ultimate', parts: [['Ultimate_MeteorExplosion_Pt1', 3, 12], ['Ultimate_MeteorExplosion_Final', 3, 12]], frames: 6, ms: 500, assets: ['explosion'] },
        { base: 'Ultimate_UltimateKamehameha', category: 'ultimate', parts: [['Ultimate_UltimateKamehameha_Pt1', 3, 12], ['Ultimate_UltimateKamehameha_Final', 3, 12]], frames: 6, ms: 500, assets: ['beam'] },
      ],
    },
  },
});
sandbox.ZLModMovesets.registerFxCatalog({
  categories: {
    beams: [{ type: 't301', anim: 'Kamehameha_Loop', frames: 4, speed: 12 }],
    auras: [{ type: 't302', anim: 'Aura_Charge', frames: 3, speed: 12 }],
  },
  types: {
    t301: { type: 't301', anims: [['Kamehameha_Loop', 4, 12]] },
    t302: { type: 't302', anims: [['Aura_Charge', 3, 12]] },
  },
});

// 1) Zero DOM overlays
assert.equal(domCalls, 0);

// 2) Form 1 vs Form 2 pick DISTINCT real move chains!
const ms1 = sandbox.ZLModMovesets.buildMovesetFromProfile(activeProfile);
const ms2 = sandbox.ZLModMovesets.buildMovesetFromProfile(Object.assign({}, activeProfile, { id: 'f2-m2', formIdx: 2, name: 'Ultra Ego Gogeta', archetype: 'Destruction', paletteMode: 'ue-purple' }));
assert.notEqual(ms1.signatures[0].anim, ms2.signatures[0].anim, 'Form 1 & Form 2 should showcase distinct signature moves');
assert.notEqual(ms1.signatures[2].anim, ms2.signatures[2].anim, 'Form 1 & Form 2 should showcase distinct Ultimate chains');

// 3) Live scaling
sandbox.ZLModMovesets.tick();
assert.ok(beh.maxspeed > 120);
assert.ok(runtime.all_global_vars[0].data > 20);
assert.ok(anim.speed > 10);

// 4) [E] fires for the equipped modded fighter (f2-m1) with native combat tap + moving C2 FX sprite!
assert.equal(sandbox.ZLModMovesets.handleKey('KeyE'), true);
assert.equal(tappedKeys[0], 'KeyK');
assert.equal(playedAnims[0], ms1.signatures[0].anim);
assert.ok(spawnedInstances.length >= 1, 'Expected real C2 FX instance spawned on [E]');
assert.equal(spawnedInstances[0]._zlModOwner, 'f2-m1');
// Advance scheduled chain timer (skip 90ms keyUp tap release timer) to prove _Pt2 / _Final plays automatically!
const nextStep = scheduled.find(s => s.ms >= 150 && s.ms <= 300);
assert.ok(nextStep, 'Multi-stage chain should schedule next animation part');
nextStep.fn();
assert.ok(playedAnims.some(a => /_Final$/.test(a)), 'Multi-stage chain must advance to _Final');

// 4b) Verify spawned FX projectile actually flies forward across the arena!
const startX = spawnedInstances[0].x;
sandbox.ZLModMovesets.tick();
assert.ok(spawnedInstances[0].x > startX, 'Spawned FX projectile must move forward across the screen');

// 5) [T] triggers Ultimate + 2 real C2 FX assets + native KeyP tap + micro hitstop pulse
assert.equal(sandbox.ZLModMovesets.handleKey('KeyT'), true);
assert.ok(tappedKeys.includes('KeyP'));
assert.equal(runtime.timescale, 0.35);
assert.ok(sandbox.ZLModMovesets.activeFxCount() >= 2);

// 6) Verify strict per-fighter isolation: if Jogador switches to Goku (1), Gogeta's f2-m1 moveset does NOT fire!
runtime.all_global_vars.push({ name: 'Jogador', data: 1 });
assert.equal(sandbox.ZLModMovesets.handleKey('KeyR'), false);

console.log('mod-movesets-unit.cjs PASSED');
