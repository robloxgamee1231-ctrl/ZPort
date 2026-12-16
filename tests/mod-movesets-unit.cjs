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

// 4) [E] fires ONLY the character's own real animation chain without conflicting KeyK tap (ZERO fake FX!)
assert.equal(sandbox.ZLModMovesets.handleKey('KeyE'), true);
assert.equal(tappedKeys.length, 0, 'Must NOT fire conflicting KeyK tap that cancels custom animation');
assert.equal(playedAnims[0], ms1.signatures[0].anim);
assert.equal(spawnedInstances.length, 0, 'Must NOT spawn fake overlay FX instances on [E]');
// Advance scheduled chain timer to prove _Pt2 / _Final plays automatically!
const nextStep = scheduled.find(s => s.ms >= 150 && s.ms <= 300);
assert.ok(nextStep, 'Multi-stage chain should schedule next animation part');
nextStep.fn();
assert.ok(playedAnims.some(a => /_Final$/.test(a)), 'Multi-stage chain must advance to _Final');

// 5) [T] triggers the fighter's own real Ultimate chain + micro hitstop pulse (zero fake FX)
assert.equal(sandbox.ZLModMovesets.handleKey('KeyT'), true);
assert.equal(runtime.timescale, 0.35);
assert.equal(sandbox.ZLModMovesets.isHitstopActive(), true);
assert.equal(sandbox.ZLModMovesets.activeChainCategory(), 'ultimate');
assert.ok(sandbox.ZLModMovesets.getCooldowns().T > 0, 'Ultimate cooldown must be > 0 after firing [T]');
// Damage boost must stay elevated throughout tick() while ultimate chain is active!
const ultDmgBefore = runtime.all_global_vars[0].data;
sandbox.ZLModMovesets.tick();
assert.ok(runtime.all_global_vars[0].data >= ultDmgBefore - 0.01, 'Ultimate damage boost must survive tick() during active chain!');
// Getting hit mid-chain must cancel the queued _Final step instead of snapping out of hitstun!
const prevHit = p1Inst.cur_animation;
const queuedUltStep = scheduled.find(s => s.ms >= 180 && s.ms <= 300);
p1Inst.cur_animation = { name: 'Dano_Forte', speed: 10 };
const playedCountBeforeHit = playedAnims.length;
if (queuedUltStep) queuedUltStep.fn();
assert.equal(playedAnims.length, playedCountBeforeHit, 'Hurt anim must cancel queued chain step');
p1Inst.cur_animation = prevHit;
// Firing a second pulse while in hitstop must NEVER trap timescale at 0.35!
const restoreTimer = scheduled[scheduled.length - 1];
assert.ok(restoreTimer, 'Hitstop must schedule restore timer');
restoreTimer.fn();
assert.equal(sandbox.ZLModMovesets.isHitstopActive(), false);
assert.equal(runtime.timescale, 1, 'Timescale must restore to base speed after hitstop');
assert.equal(spawnedInstances.length, 0, 'Must NOT spawn fake overlay FX instances on [T]');
assert.equal(sandbox.ZLModMovesets.activeFxCount(), 0);

// 5b) formIdx 4..6 must NOT be clamped to 3!
const ms3 = sandbox.ZLModMovesets.buildMovesetFromProfile(Object.assign({}, activeProfile, { id: 'f2-m3', formIdx: 3 }));
const ms4 = sandbox.ZLModMovesets.buildMovesetFromProfile(Object.assign({}, activeProfile, { id: 'f2-m4', formIdx: 4 }));
assert.ok(ms4.comboCap > ms3.comboCap, 'formIdx 4 must scale past formIdx 3');

// 5c) BLOQUEAR_CONTROLES === 1 blocks [E]/[R]/[T] so intros/KO cannot be broken
runtime.all_global_vars.push({ name: 'BLOQUEAR_CONTROLES', data: 1 });
assert.equal(sandbox.ZLModMovesets.handleKey('KeyR'), false);
runtime.all_global_vars.pop();

// 5c2) Hurt/hitstun/intro/win animations block [E]/[R]/[T]
const prevAnim = p1Inst.cur_animation;
p1Inst.cur_animation = { name: 'Dano_Forte', speed: 10 };
assert.equal(sandbox.ZLModMovesets.handleKey('KeyR'), false, 'Hurt anim must block signature triggers');
p1Inst.cur_animation = { name: 'Intro_Pt1', speed: 10 };
assert.equal(sandbox.ZLModMovesets.handleKey('KeyE'), false, 'Intro anim must block signature triggers');
p1Inst.cur_animation = prevAnim;

// 5d) Switching back to original cleanly restores mutated behavior speeds & anim speeds!
const savedMax = beh.maxspeed;
const savedAnimSpd = anim.speed;
assert.ok(savedMax > 120 && savedAnimSpd > 10);
const origProf = activeProfile;
activeProfile = null;
sandbox.ZLModMovesets.tick();
assert.equal(beh.maxspeed, 100, 'maxspeed must restore to vanilla on original');
assert.equal(anim.speed, 10, 'anim.speed must restore to vanilla on original');
activeProfile = origProf;

// 6) Verify strict per-fighter isolation: if Jogador switches to Goku (1), Gogeta's f2-m1 moveset does NOT fire!
runtime.all_global_vars.push({ name: 'Jogador', data: 1 });
assert.equal(sandbox.ZLModMovesets.handleKey('KeyR'), false);

console.log('mod-movesets-unit.cjs PASSED');
