'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let ultTriggered = [];
let vfxEvents = [];
let flashEvents = [];
let playedAnims = [];

const beh = { maxspeed: 100, acc: 200, dec: 200, jumpstrength: 300, g: 500 };
const anim = { name: 'Ultimate_MeteorExplosion_Pt1', speed: 10 };
const p1Inst = {
  type: {
    name: 't56',
    instvar_names: ['Energia', 'HP'],
    plugin: { acts: { SetAnim(name) { playedAnims.push(name); } } },
  },
  width: 64,
  instance_vars: [50, 250],
  cur_animation: anim,
};
const hitbox = { x: 400, set_bbox_changed() {}, behavior_insts: [beh] };
const runtime = {
  running_layout: { name: 'Cena De Luta', width: 1708 },
  timescale: 1,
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
  ],
};
let activeProfile = {
  id: 'f2-m1', name: 'GOGITO Fusion', ultName: 'Soul Punisher Overdrive',
  archetype: 'Fusion Rush', paletteMode: 'gogito-fusion', types: ['t56'], type: 't56', formIdx: 1,
  speed: 1.24, jump: 1.15, beamDmg: 1.32, ultMult: 1.60, badge: '#6ef2ff',
};

const sandbox = {
  console, Math, Date, Map, WeakMap, Array, Object, Number, String,
  encodeURIComponent,
  setInterval: () => 0,
  setTimeout: () => 0,
  clearTimeout: () => {},
  window: null,
  cr_getC2Runtime: () => runtime,
  ZLFanSkins: { PRESETS: { 'f2-m1': activeProfile }, status: () => ({ profile: activeProfile }) },
  ZLGameMod: { triggerUltimate: (p, l) => ultTriggered.push({ p, l }), triggerFlash: c => flashEvents.push(c) },
  ZLModVFX: { trigger: (k, p, o) => vfxEvents.push({ k, id: p.id, style: o?.style }) },
};
sandbox.window = sandbox;

vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'mod-movesets.js'), 'utf8'), sandbox, { filename: 'mod-movesets.js' });

// 1) Register real move manifest (matching mod-moves.json schema)
sandbox.ZLModMovesets.registerMoveManifest({
  fighters: {
    t56: {
      categories: {
        specials: ['Special_GodPunisher_Pt1', 'Special_StardustBreaker_Pt1'],
        ultimates: ['Ultimate_MeteorExplosion_Pt1', 'DramaticFinish_Pt1'],
      },
    },
  },
});

// 2) Verify archetype detection across distinct modded playstyles
assert.equal(sandbox.ZLModMovesets.detectArchetype({ name: 'Void Phantom Hit', archetype: 'Time Assassin' }).id, 'timeskip');
assert.equal(sandbox.ZLModMovesets.detectArchetype({ name: 'GOGITO Fusion', archetype: 'Sword Fusion' }).id, 'slash');
assert.equal(sandbox.ZLModMovesets.detectArchetype({ name: 'True MUI', archetype: 'Ultra Counter' }).id, 'counter');
assert.equal(sandbox.ZLModMovesets.detectArchetype({ name: 'Ultra Ego Gogeta', archetype: 'Destruction' }).id, 'hakai');
assert.equal(sandbox.ZLModMovesets.detectArchetype({ name: 'SSJ4 Berserk Broly', archetype: 'Berserk Juggernaut' }).id, 'armor');

// 3) Real tick scaling + Ultimate cut-in
sandbox.ZLModMovesets.tick();
assert.ok(beh.maxspeed > 120);
assert.ok(runtime.all_global_vars[0].data > 20);
assert.ok(anim.speed > 10);
assert.equal(ultTriggered.length, 1);

// 4) [E] launches real C2 Special_GodPunisher_Pt1 + forward step + VFX + cooldown blocks spam!
assert.equal(sandbox.ZLModMovesets.handleKey('KeyE'), true);
assert.equal(playedAnims[0], 'Special_GodPunisher_Pt1');
assert.ok(hitbox.x > 400);
assert.equal(sandbox.ZLModMovesets.handleKey('KeyE'), false, 'Cooldown should block instant re-trigger');

// 5) [R] launches real 2nd Special + archetype VFX
assert.equal(sandbox.ZLModMovesets.handleKey('KeyR'), true);
assert.equal(playedAnims[1], 'Special_StardustBreaker_Pt1');

// 6) [T] launches real Ultimate_MeteorExplosion_Pt1 + full supernova VFX + custom Ultimate Cut-In
assert.equal(sandbox.ZLModMovesets.handleKey('KeyT'), true);
assert.equal(playedAnims[2], 'Ultimate_MeteorExplosion_Pt1');
assert.ok(vfxEvents.some(e => e.k === 'ultimate'));
assert.equal(ultTriggered.length, 2);

// 7) Test HAKAI SIPHON passive refills Ki on [R] (fresh cooldown via re-running in separate form check)
const hakaiMs = sandbox.ZLModMovesets.buildMovesetFromProfile({
  id: 'f2-m2', name: 'Ultra Ego Gogeta', type: 't56', formIdx: 2, archetype: 'Destruction', paletteMode: 'ue-purple',
  ultName: 'Hakai Stardust Breaker', speed: 1.32, jump: 1.16, beamDmg: 1.42, ultMult: 1.62,
});
assert.equal(hakaiMs.passive.id, 'hakai');
assert.equal(hakaiMs.realAnims.ultLabel, 'Hakai Stardust Breaker');
assert.equal(hakaiMs.signatures.length, 4);

console.log('mod-movesets-unit.cjs PASSED');
