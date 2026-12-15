const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

const beh = { maxspeed: 400, acc: 1000, dec: 1000, jumpstrength: 600, g: 1500 };
const anim = { name: 'Special_Kamehameha', speed: 12 };
const p1Sprite = {
  type: { name: 't56' },
  x: 300, y: 400, width: 64, height: 96, angle: 0, opacity: 1,
  cur_animation: anim,
  curFrame: { id: 'f0' },
  curWebGLTexture: 'tex-orig',
  set_bbox_changed() {}
};
const hitbox = { x: 300, y: 400, behavior_insts: [beh], set_bbox_changed() {} };
const gVars = [
  { name: 'Jogador', data: 2 },
  { name: 'ContadorDeHits', data: 0 },
  { name: 'Kamehameha_Dano', data: 100 },
  { name: 'Kamehameha_Empurrar', data: 50 },
  { name: 'EsferaDeKiGigante_Dano', data: 200 }
];
const runtime = {
  running_layout: { name: 'Cena De Luta', width: 1708 },
  all_global_vars: gVars,
  redraw: false,
  types_by_index: [
    { name: 't403', instances: [p1Sprite] },
    { name: 't384', instances: [hitbox] }
  ]
};
p1Sprite.runtime = runtime;

const drawnAlpha = [];
function Sprite() {}
Sprite.prototype.Instance = function () {};
Sprite.prototype.Instance.prototype.drawGL = function () { drawnAlpha.push(this.opacity); };

let active = {
  selected: 'gogito',
  profile: { id: 'gogito', name: 'GOGITO', types: ['t56', 't57'], speed: 1.4, jump: 1.18, badge: '#6ef2ff' }
};
const badgeSpan = { textContent: '' };
const badgeEl = { hidden: false, firstChild: badgeSpan };
let fakeNow = 10000;
const window = {
  cr: { plugins_: { Sprite } },
  cr_getC2Runtime: () => runtime,
  ZLFanSkins: { status: () => active },
  addEventListener() {}
};
vm.runInNewContext(fs.readFileSync('mod-movesets.js', 'utf8'), {
  window,
  cr: window.cr,
  document: { getElementById: id => id === 'zl-mod-badge' ? badgeEl : null },
  Date: { now: () => fakeNow },
  Map, Math, Number, String, Array, Object, console
});

const api = window.ZLModMovesets;
// All 15 modded fighters have bespoke moveset entries
assert.equal(Object.keys(api.MOVESETS).length, 15);

// 1) Tick applies Gogito speed/jump/gravity/animSpeed/damage ONCE (non-compounding!)
api.tick();
const spd1 = beh.maxspeed;
const dmg1 = gVars[2].data;
assert.equal(Math.round(spd1), Math.round(400 * 1.40));
assert.equal(Math.round(gVars[0].data), 2);
assert.equal(dmg1, 135);
assert.equal(gVars[3].data, 72.5);
assert.equal(gVars[4].data, 270);
assert.equal(Math.round(anim.speed * 100) / 100, Math.round(12 * 1.28 * 100) / 100);
// Ticking again must NOT compound!
api.tick();
assert.equal(beh.maxspeed, spd1);
assert.equal(gVars[2].data, dmg1);

// 2) Combo scaling increases damage as hit counter rises
gVars[1].data = 10; // 10 hits * 0.03 = +30%
api.tick();
assert.equal(gVars[2].data, Math.round(100 * 1.35 * 1.30 * 100) / 100);

// 3) Gogito Overdrive [F] swaps base Jogador 2 -> 3 and boosts speed temporarily
assert.equal(api.triggerOverdrive(), true);
assert.equal(gVars[0].data, 3); // Swapped Gogeta -> Vegito!
assert.ok(beh.maxspeed > spd1);
assert.ok(api.getGhosts().length >= 1);
assert.match(badgeSpan.textContent, /FUSION OVERDRIVE/);
// Cooldown prevents spamming
assert.equal(api.triggerOverdrive(), false);

// 4) Vanish Dash [R] teleports forward & emits 3 crisp WebGL afterimage ghosts
const startX = hitbox.x;
fakeNow += 300;
assert.equal(api.triggerDash(), true);
assert.equal(hitbox.x, startX + 175);
assert.equal(p1Sprite.x, startX + 175);
assert.ok(api.getGhosts().length >= 3);
// Drawing P1 renders ghost afterimages behind the player, does NOT store stale curWebGLTexture, and restores opacity/pos
assert.ok(api.getGhosts().every(g => !('curWebGLTexture' in g)));
drawnAlpha.length = 0;
Sprite.prototype.Instance.prototype.drawGL.call(p1Sprite, {});
assert.ok(drawnAlpha.length >= 2);
assert.equal(p1Sprite.opacity, 1);
assert.equal(p1Sprite.x, startX + 175);

// 5) Restore returns every modified value cleanly back to base
api.restoreAll();
assert.equal(beh.maxspeed, 400);
assert.equal(beh.jumpstrength, 600);
assert.equal(beh.g, 1500);
assert.equal(anim.speed, 12);
assert.equal(gVars[2].data, 100);

// 6) Verify Black Frieza gets distinct high-burst moveset
active = {
  selected: 'black-frieza',
  profile: { id: 'black-frieza', name: 'Black Frieza', types: ['t89'], speed: 1.28, jump: 1.14, badge: '#a389ff' }
};
p1Sprite.type.name = 't89';
gVars[1].data = 0;
fakeNow += 12000;
api.tick();
assert.equal(gVars[2].data, 145);
assert.equal(gVars[4].data, 290);

console.log('Custom movesets (15 fighters), non-compounding stats/damage, combo scaling, Overdrive [F] + Gogito swap, Vanish Dash [R], WebGL ghosts, and restore checks passed');
