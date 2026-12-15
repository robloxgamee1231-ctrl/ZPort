const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

let observed = [], deleted = 0;
function Sprite() {}
Sprite.prototype.Instance = function () {};
Sprite.prototype.Instance.prototype.drawGL = function () { observed.push(this.curWebGLTexture); };
Sprite.prototype.Instance.prototype.draw = function () { observed.push(this.curFrame.texture_img); };
const gl = { loadTexture: image => ({ fan: image.src || image.kind }), deleteTexture: () => deleted++ };
const beh = { maxspeed: 400, acc: 1000, dec: 1000, jumpstrength: 600 };
const hitbox = { behavior_insts: [beh] };
const activeSprite = { type: { name: 't57' } };
const runtime = {
  running_layout: { name: 'Cena De Luta' },
  glwrap: gl,
  linearSampling: true,
  redraw: false,
  types_by_index: [
    { name: 't384', instances: [hitbox] },
    { name: 't403', instances: [activeSprite] }
  ]
};
class FakeImage {
  set src(value) { this._src = value; this.width = 64; this.height = 64; if (this.onload) this.onload(); }
  get src() { return this._src; }
}
const fakeCanvas = { kind: 'filtered-canvas', width: 0, height: 0, getContext: () => ({ filter: '', drawImage() {} }) };
const badgeKids = [];
const mockBadge = {
  addEventListener() {},
  hidden: false,
  style: {},
  get firstChild() { return badgeKids[0] || null; },
  appendChild(c) { badgeKids.push(c); return c; },
  removeChild(c) { const i = badgeKids.indexOf(c); if (i >= 0) badgeKids.splice(i, 1); }
};
const window = { cr_getC2Runtime: () => runtime };
const ctx = {
  cr: { plugins_: { Sprite } },
  window,
  document: {
    body: { appendChild() {} },
    createElement: tag => tag === 'canvas' ? fakeCanvas : { style: {}, src: '', alt: '', textContent: '' },
    getElementById: id => id === 'zl-mod-badge' ? mockBadge : { addEventListener() {} }
  },
  Image: FakeImage,
  console,
  Map,
  WeakMap
};
vm.runInNewContext(fs.readFileSync('fan-skins.js', 'utf8'), ctx);
const proto = Sprite.prototype.Instance.prototype;

function fighter(type, file = 'images/vegettossjblue_inimigo-sheet1.png') {
  return { type: { name: type }, runtime, curFrame: { texture_file: file, texture_img: 'original-image', pixelformat: 0 }, curWebGLTexture: 'original-texture' };
}

// Legacy lol fan-sprite behavior + cleanup
const player = fighter('t57'), other = fighter('t56');
proto.drawGL.call(player, gl); assert.equal(observed.pop(), 'original-texture');
window.ZLFanSkins.set('lol');
proto.drawGL.call(other, gl); assert.equal(observed.pop(), 'original-texture');
proto.drawGL.call(player, gl); assert.match(observed.pop().fan, /fan-sprites\/vegettossjblue/);
assert.equal(player.curWebGLTexture, 'original-texture');
proto.draw.call(player, {}); assert.match(observed.pop().src, /fan-sprites\/vegettossjblue/);
assert.equal(player.curFrame.texture_img, 'original-image');
assert.equal(window.ZLFanSkins.status().textures.length, 1);
window.ZLFanSkins.set('original'); assert.equal(deleted, 1); assert.equal(window.ZLFanSkins.status().textures.length, 0);
proto.drawGL.call(player, gl); assert.equal(observed.pop(), 'original-texture');

// Modded fighter preset loads real baked pixel-art sprite sheet AND applies speed/jump stats, then restores
assert.equal(window.ZLFanSkins.BASE_FIGHTERS.length, 45);
assert.equal(Object.keys(window.ZLFanSkins.PRESETS).length, 15);
for (const [id, preset] of Object.entries(window.ZLFanSkins.PRESETS)) {
  assert.match(preset.source, /^fan-sprites(\/[a-z0-9-]+)?$/, `Preset ${id} should use baked pixel-art sheets`);
}
window.ZLFanSkins.set('ue-vegito');
assert.equal(beh.maxspeed, 400 * 1.18);
assert.equal(beh.jumpstrength, 600 * 1.08);
proto.drawGL.call(player, gl); assert.match(observed.pop().fan, /fan-sprites\/ue-vegito\/vegettossjblue/);
window.ZLFanSkins.set('original');
assert.equal(beh.maxspeed, 400);
assert.equal(beh.jumpstrength, 600);

// Black Frieza preset loads real baked pixel-art sprite sheet for Frieza (t89)
activeSprite.type.name = 't89';
const frieza = fighter('t89', 'images/freeza_inimigo-sheet0.png');
window.ZLFanSkins.set('black-frieza');
proto.drawGL.call(frieza, gl); assert.match(observed.pop().fan, /fan-sprites\/black-frieza\/freeza_inimigo-sheet0\.png$/);
window.ZLFanSkins.set('original');
activeSprite.type.name = 't57';

// User-created custom fighter targeting any of the 45 base fighters (e.g. Black Rosé t73)
activeSprite.type.name = 't73';
const rose = fighter('t73', 'images/gokublackrose_inimigo-sheet0.png');
window.ZLFanSkins.setProfile({ id: 'custom-1', name: 'Test Hero', type: 't73', hue: 120, sat: 150, bright: 110, speed: 1.5, jump: 1.25 });
assert.equal(beh.maxspeed, 600);
assert.equal(beh.jumpstrength, 750);
proto.drawGL.call(rose, gl); assert.equal(observed.pop().fan, 'filtered-canvas');
window.ZLFanSkins.set('original');
assert.equal(beh.maxspeed, 400);
assert.equal(beh.jumpstrength, 600);

// Gogito fusion preset works on BOTH Gogeta Blue (t56) and Vegito Blue (t57)
activeSprite.type.name = 't56';
window.ZLFanSkins.set('gogito');
assert.equal(beh.maxspeed, 400 * 1.40);
assert.equal(beh.jumpstrength, 600 * 1.18);
const gogetaP = fighter('t56', 'images/gogetassjblue_inimigo-sheet0.png');
proto.drawGL.call(gogetaP, gl); assert.match(observed.pop().fan, /fan-sprites\/gogito\/gogetassjblue/);
activeSprite.type.name = 't57';
const vegitoP = fighter('t57', 'images/vegettossjblue_inimigo-sheet1.png');
proto.drawGL.call(vegitoP, gl); assert.match(observed.pop().fan, /fan-sprites\/gogito\/vegettossjblue/);
assert.equal(badgeKids.length, 1); // text span only (no AI portrait img)
assert.match(badgeKids[0].textContent, /GOGITO/);
window.ZLFanSkins.set('original');
assert.equal(beh.maxspeed, 400);
assert.equal(beh.jumpstrength, 600);

console.log('Fan skin, 45-fighter roster, Gogito dual-base fusion, modded stats/palette, custom fighter, and cleanup checks passed');
