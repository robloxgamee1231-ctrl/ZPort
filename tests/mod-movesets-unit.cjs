'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let domCalls = 0;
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
  ],
};
const activeProfile = {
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
  document: { createElement() { domCalls++; return {}; } },
  cr_getC2Runtime: () => runtime,
  ZLFanSkins: { PRESETS: { 'f2-m1': activeProfile }, status: () => ({ profile: activeProfile }) },
};
sandbox.window = sandbox;

vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'mod-movesets.js'), 'utf8'), sandbox, { filename: 'mod-movesets.js' });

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

// Zero DOM overlays created!
assert.equal(domCalls, 0);

// Archetype detection
assert.equal(sandbox.ZLModMovesets.detectArchetype({ name: 'Void Phantom Hit', archetype: 'Time Assassin' }).id, 'timeskip');
assert.equal(sandbox.ZLModMovesets.detectArchetype({ name: 'GOGITO Fusion', archetype: 'Sword Fusion' }).id, 'slash');
assert.equal(sandbox.ZLModMovesets.detectArchetype({ name: 'True MUI', archetype: 'Ultra Counter' }).id, 'counter');
assert.equal(sandbox.ZLModMovesets.detectArchetype({ name: 'Ultra Ego Gogeta', archetype: 'Destruction' }).id, 'hakai');
assert.equal(sandbox.ZLModMovesets.detectArchetype({ name: 'SSJ4 Berserk Broly', archetype: 'Berserk Juggernaut' }).id, 'armor');

// Live scaling
sandbox.ZLModMovesets.tick();
assert.ok(beh.maxspeed > 120);
assert.ok(runtime.all_global_vars[0].data > 20);
assert.ok(anim.speed > 10);

// Real in-game E / R / T animation launchers + micro hitstop punch + cooldown guard
assert.equal(sandbox.ZLModMovesets.handleKey('KeyE'), true);
assert.equal(playedAnims[0], 'Special_GodPunisher_Pt1');
assert.ok(hitbox.x > 400);
assert.equal(sandbox.ZLModMovesets.handleKey('KeyE'), false);

assert.equal(sandbox.ZLModMovesets.handleKey('KeyR'), true);
assert.equal(playedAnims[1], 'Special_StardustBreaker_Pt1');

assert.equal(sandbox.ZLModMovesets.handleKey('KeyT'), true);
assert.equal(playedAnims[2], 'Ultimate_MeteorExplosion_Pt1');
assert.equal(runtime.timescale, 0.35, 'Ultimate triggers native C2 micro hitstop pulse');

console.log('mod-movesets-unit.cjs PASSED');
