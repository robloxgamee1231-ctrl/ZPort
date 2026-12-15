'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let ultTriggered = [];
const beh = { maxspeed: 100, acc: 200, dec: 200, jumpstrength: 300, g: 500 };
const anim = { name: 'Ultimate_SoulPunisher', speed: 10 };
const runtime = {
  running_layout: { name: 'Cena De Luta' },
  all_global_vars: [
    { name: 'Kamehameha_Dano', data: 10 },
    { name: 'Kamehameha_Empurrar', data: 100 },
    { name: 'EsferaDeKiGigante_Dano', data: 20 },
    { name: 'ContadorDeHits', data: 10 },
    { name: 'UltimateDoJogador', data: 0 },
    { name: 'INICIAR_DRAMATIC_FINISH', data: 0 },
    { name: 'DISPUTA_DE_SOCOS', data: 0 },
  ],
  types_by_index: [
    { name: 't403', instances: [{ type: { name: 't56' }, cur_animation: anim }] },
    { name: 't384', instances: [{ behavior_insts: [beh] }] },
  ],
};
const profile = {
  id: 'f2-m1', name: 'GOGITO Fusion', ultName: 'Soul Punisher Overdrive',
  archetype: 'Fusion', types: ['t56'], formIdx: 1,
  speed: 1.24, jump: 1.15, beamDmg: 1.32, ultMult: 1.60,
};

const sandbox = {
  console, Math, Map, WeakMap, Array, Object, Number, String,
  setInterval: () => 0,
  window: null,
  cr_getC2Runtime: () => runtime,
  ZLFanSkins: { PRESETS: { 'f2-m1': profile }, status: () => ({ profile }) },
  ZLGameMod: { triggerUltimate: p => ultTriggered.push(p) },
};
sandbox.window = sandbox;

vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'mod-movesets.js'), 'utf8'), sandbox, { filename: 'mod-movesets.js' });

assert.equal(sandbox.ZLModMovesets.classifyMove('Ultimate_SoulPunisher'), 'ultimate');
assert.equal(sandbox.ZLModMovesets.classifyMove('Kamehameha_Max'), 'beam');
sandbox.ZLModMovesets.tick();

// Verify physics, globals, animation speed & Ultimate trigger fired!
assert.ok(beh.maxspeed > 120);
assert.ok(beh.jumpstrength > 330);
assert.ok(runtime.all_global_vars[0].data > 20, 'Kamehameha_Dano should scale with beamDmg + ultMult + combo');
assert.ok(anim.speed > 10, 'Ultimate animation speed should scale up');
assert.equal(ultTriggered.length, 1);
assert.equal(ultTriggered[0].ultName, 'Soul Punisher Overdrive');

console.log('mod-movesets-unit.cjs PASSED');
