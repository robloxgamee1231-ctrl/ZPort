const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

const beh = { maxspeed: 400, acc: 1000, dec: 1000, jumpstrength: 600, g: 1500 };
const anim = { name: 'Special_Kamehameha', speed: 12 };
const p1Sprite = {
  type: { name: 't56' },
  cur_animation: anim
};
const hitbox = { behavior_insts: [beh] };
const gVars = [
  { name: 'Jogador', data: 2 },
  { name: 'ContadorDeHits', data: 0 },
  { name: 'Kamehameha_Dano', data: 100 },
  { name: 'Kamehameha_Empurrar', data: 50 },
  { name: 'EsferaDeKiGigante_Dano', data: 200 }
];
const runtime = {
  running_layout: { name: 'Cena De Luta' },
  all_global_vars: gVars,
  types_by_index: [
    { name: 't403', instances: [p1Sprite] },
    { name: 't384', instances: [hitbox] }
  ]
};

let active = {
  selected: 'gogito',
  profile: { id: 'gogito', name: 'GOGITO', types: ['t56', 't57'], speed: 1.4, jump: 1.18, badge: '#6ef2ff' }
};
const badgeSpan = { textContent: '' };
const badgeEl = { hidden: false, firstChild: badgeSpan };
const window = {
  cr_getC2Runtime: () => runtime,
  ZLFanSkins: { status: () => active },
  addEventListener() {}
};
vm.runInNewContext(fs.readFileSync('mod-movesets.js', 'utf8'), {
  window,
  document: { getElementById: id => id === 'zl-mod-badge' ? badgeEl : null },
  WeakMap, Math, Number, String, Array, Object, console
});

const api = window.ZLModMovesets;
// No fake/custom moves exposed — strictly real C2 game move tuning!
assert.equal(Object.keys(api.MOVESETS).length, 15);
assert.equal(api.triggerOverdrive, undefined);
assert.equal(api.triggerDash, undefined);
assert.equal(api.getGhosts, undefined);

// 1) Non-compounding scaling of real C2 physics, damage, knockback, and animation speed
const gm = api.MOVESETS.gogito;
api.tick();
const spd1 = beh.maxspeed;
const dmg1 = gVars[2].data;
const r2 = n => Math.round(n * 100) / 100;
assert.equal(r2(spd1), r2(400 * gm.speed));
assert.equal(r2(beh.jumpstrength), r2(600 * gm.jump));
assert.equal(r2(dmg1), r2(100 * gm.beamDmg));
assert.equal(r2(gVars[3].data), r2(50 * gm.beamPush));
assert.equal(r2(gVars[4].data), r2(200 * gm.sphereDmg));
assert.equal(r2(anim.speed), r2(12 * gm.animSpeed));
assert.match(badgeSpan.textContent, /GOGITO/);
// Repeated ticks must NOT compound!
api.tick();
assert.equal(beh.maxspeed, spd1);
assert.equal(gVars[2].data, dmg1);

// 2) Real ContadorDeHits combo bonus scales real move damage
gVars[1].data = 10;
api.tick();
const comboMul = 1 + Math.min(gm.comboCap, 10 * gm.comboScale);
assert.equal(r2(gVars[2].data), r2(100 * gm.beamDmg * comboMul));
assert.equal(api.getState().modId, 'gogito');
assert.equal(api.getState().savedGlobals, 3);
assert.match(badgeSpan.textContent, /\+32% COMBO/);

// 3) If C2 itself resets a move damage global for a new attack, adopt the fresh base value cleanly
gVars[1].data = 0;
gVars[2].data = 160; // C2 wrote a different move's base damage!
api.tick();
assert.equal(r2(gVars[2].data), r2(160 * gm.beamDmg));

// 4) Switching back to Original / restoreAll restores exact base C2 values
api.restoreAll();
assert.equal(beh.maxspeed, 400);
assert.equal(beh.jumpstrength, 600);
assert.equal(beh.g, 1500);
assert.equal(anim.speed, 12);
assert.equal(gVars[2].data, 160);
assert.equal(gVars[3].data, 50);
assert.equal(gVars[4].data, 200);

// 5) Distinct fighter profile (Black Frieza) applies its own tuned real-move multipliers
const fm = api.MOVESETS['black-frieza'];
active = {
  selected: 'black-frieza',
  profile: { id: 'black-frieza', name: 'Black Frieza', types: ['t89'], speed: 1.28, jump: 1.14, badge: '#a389ff' }
};
p1Sprite.type.name = 't89';
gVars[2].data = 100;
api.tick();
assert.equal(r2(gVars[2].data), r2(100 * fm.beamDmg));
assert.equal(r2(gVars[4].data), r2(200 * fm.sphereDmg));

console.log('Real-game-moves scaling (15 fighters), non-compounding stats/damage, fresh C2 base adoption, combo bonus, and restore checks passed');
