const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

const beh = { maxspeed: 400, acc: 1000, dec: 1000, jumpstrength: 600, g: 1500 };
const anim = { name: 'Idle', speed: 12 };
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
  { name: 'EsferaDeKiGigante_Dano', data: 200 },
  { name: 'UltimateDoJogador', data: 0 },
  { name: 'DISPUTA_DE_SOCOS', data: 0 }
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
  profile: { id: 'gogito', name: 'GOGITO', types: ['t56', 't57'], speed: 1.38, jump: 1.16, badge: '#6ef2ff' }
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
  Map, Math, Number, String, Array, Object, RegExp, console
});

const api = window.ZLModMovesets;
const r2 = n => Math.round(n * 100) / 100;

// 1) All 15 modded fighters have complete, distinct custom movesets using real C2 moves only
const modIds = Object.keys(api.MOVESETS);
assert.equal(modIds.length, 15);
assert.equal(api.triggerOverdrive, undefined);
assert.equal(api.triggerDash, undefined);
assert.equal(api.getGhosts, undefined);
for (const id of modIds) {
  const list = api.getMoveList(id);
  assert.ok(list && list.archetype && list.summary, `Missing metadata for ${id}`);
  assert.ok(list.signatures.length >= 4, `Expected >= 4 real signature moves for ${id}`);
  for (const sig of list.signatures) {
    assert.ok(['P', 'O', 'L'].includes(sig.key), `Unexpected key ${sig.key} on ${id}/${sig.label}`);
    assert.ok(sig.dmg >= 1.10 && sig.push >= 1.05 && sig.speed >= 1.04, `Invalid tuning on ${id}/${sig.label}`);
  }
}

// 2) Neutral state applies base stats non-compoundingly
const gm = api.MOVESETS.gogito;
api.tick();
assert.equal(r2(beh.maxspeed), r2(400 * gm.speed));
assert.equal(r2(beh.jumpstrength), r2(600 * gm.jump));
assert.equal(r2(beh.g), r2(1500 * gm.gravity));
assert.equal(r2(gVars[2].data), r2(100 * gm.beamDmg));
assert.equal(r2(gVars[3].data), r2(50 * gm.beamPush));
assert.equal(r2(gVars[4].data), r2(200 * gm.sphereDmg));
assert.equal(r2(anim.speed), 12);
// Repeated ticks must NOT compound!
api.tick();
assert.equal(r2(beh.maxspeed), r2(400 * gm.speed));
assert.equal(r2(gVars[2].data), r2(100 * gm.beamDmg));

// 3) Per-move real signature beam scaling + beamBrace deceleration + live badge readout
const bigBangSig = gm.signatures.find(s => s.match === 'Special_BigBangKamehameha');
anim.name = 'Special_BigBangKamehameha_Pt1';
api.tick();
assert.equal(r2(beh.dec), r2(1000 * gm.speed * gm.beamBrace));
assert.equal(r2(gVars[2].data), r2(100 * gm.beamDmg * bigBangSig.dmg));
assert.equal(r2(gVars[3].data), r2(50 * gm.beamPush * bigBangSig.push));
assert.equal(r2(anim.speed), r2(12 * gm.animProfile.special * bigBangSig.speed));
assert.match(badgeSpan.textContent, /BIG BANG KAMEHAMEHA/);
assert.equal(api.getState().activeMove.signature, 'Big Bang Kamehameha');

// 4) Aerial attack lowers gravity dynamically for air-combo float
anim.name = 'Attack_Light_Aereo';
api.tick();
assert.equal(r2(beh.g), r2(1500 * gm.gravity * gm.airGravity));
assert.equal(r2(anim.speed), r2(12 * gm.animProfile.light));

// 5) Dash / rush special boosts maxspeed & acceleration cleanly
anim.name = 'Special_PunisherDrive_Pt1';
const pdSig = gm.signatures.find(s => s.match === 'Special_PunisherDrive');
api.tick();
assert.equal(r2(beh.maxspeed), r2(400 * gm.speed * gm.dashSpeed));
assert.equal(r2(anim.speed), r2(12 * gm.animProfile.special * pdSig.speed));

// 6) Signature Ultimate + combo scaling + punch clash boost
anim.name = 'Ultimate_MeteorExplosion_Pt1';
gVars[1].data = 10; // 10 hits
gVars[5].data = 1;  // UltimateDoJogador = 1
gVars[6].data = 1;  // DISPUTA_DE_SOCOS = 1
const meSig = gm.signatures.find(s => s.match === 'Ultimate_MeteorExplosion');
const comboMul = 1 + Math.min(gm.comboCap, 10 * gm.comboScale);
api.tick();
assert.equal(r2(gVars[2].data), r2(100 * gm.beamDmg * meSig.dmg * gm.ultimateMult * comboMul));
assert.equal(r2(anim.speed), r2(12 * gm.animProfile.ultimate * meSig.speed * gm.clashSpeed));
assert.match(badgeSpan.textContent, /METEOR EXPLOSION/);
assert.match(badgeSpan.textContent, /\+32% COMBO/);
gVars[5].data = 0;
gVars[6].data = 0;

// 7) Fresh C2 base value adoption when game writes a new attack's damage
gVars[1].data = 0;
anim.name = 'Idle';
gVars[2].data = 160;
api.tick();
assert.equal(r2(gVars[2].data), r2(160 * gm.beamDmg));

// 8) Gogito dual-base filter shows distinct t56 (Gogeta) vs t57 (Vegito) signature moves
assert.ok(api.getMoveList('gogito', 't56').signatures.every(s => s.type === 't56'));
assert.ok(api.getMoveList('gogito', 't57').signatures.every(s => s.type === 't57'));
assert.ok(api.getMoveList('gogito', 't57').signatures.some(s => s.match === 'Special_SpiritExcalibur'));

// 9) Switching back to Original / restoreAll restores exact base C2 values
api.restoreAll();
assert.equal(beh.maxspeed, 400);
assert.equal(beh.dec, 1000);
assert.equal(beh.jumpstrength, 600);
assert.equal(beh.g, 1500);
assert.equal(anim.speed, 12);
assert.equal(gVars[2].data, 160);
assert.equal(gVars[3].data, 50);
assert.equal(gVars[4].data, 200);

// 10) Black Frieza Death Ball ultimate signature on t89
const fm = api.MOVESETS['black-frieza'];
const dbSig = fm.signatures.find(s => s.match === 'Ultimate_DeathBall');
active = {
  selected: 'black-frieza',
  profile: { id: 'black-frieza', name: 'Black Frieza', types: ['t89'], speed: 1.32, jump: 1.14, badge: '#a389ff' }
};
p1Sprite.type.name = 't89';
anim.name = 'Ultimate_DeathBall';
gVars[4].data = 200;
api.tick();
assert.equal(r2(gVars[4].data), r2(200 * fm.sphereDmg * dbSig.dmg * fm.ultimateMult));
assert.match(badgeSpan.textContent, /BLACK DEATH BALL/);

console.log('Per-move custom movesets (15 fighters), real signature scaling, air float, dash burst, beam brace, punch clash, dual-base Gogito filter, and restore checks passed');
