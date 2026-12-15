const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

let observed = [], deleted = 0, throwWebGL = false;
function Sprite() {}
Sprite.prototype.Instance = function () {};
Sprite.prototype.Instance.prototype.drawGL = function () { observed.push(this.curWebGLTexture); };
Sprite.prototype.Instance.prototype.draw = function () { observed.push(this.curFrame.texture_img); };
const gl = {
  loadTexture: image => {
    if (throwWebGL) throw new Error('WebGL OOM');
    return { fan: image.src || image.kind, tag: image.tag };
  },
  deleteTexture: () => deleted++
};
const beh = { maxspeed: 400, acc: 1000, dec: 1000, jumpstrength: 600 };
const hitbox = { behavior_insts: [beh] };
const activeSprite = { type: { name: 't57' } };
const gVars = [
  { name: 'Jogador', data: 46 },
  { name: 'BLOQUEAR_CONTROLES', data: 0 }
];
const runtime = {
  running_layout: { name: 'Cena De Luta' },
  timescale: 1,
  all_global_vars: gVars,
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
const createdCanvases = [];
const badgeKids = [];
const mockBadge = {
  addEventListener() {},
  hidden: false,
  style: {},
  get firstChild() { return badgeKids[0] || null; },
  appendChild(c) { badgeKids.push(c); return c; },
  removeChild(c) { const i = badgeKids.indexOf(c); if (i >= 0) badgeKids.splice(i, 1); }
};
let fakeNow = 1000;
const canvasListeners = {};
const window = {
  cr_getC2Runtime: () => runtime,
  ZLInGameSelect: { MOD_ORDER: ['gogito', 'lol', 'ndx'] }
};
const ctx = {
  cr: { plugins_: { Sprite } },
  window,
  document: {
    body: { appendChild() {} },
    createElement: tag => {
      if (tag === 'canvas') {
        const c = { kind: 'filtered-canvas', width: 0, height: 0, getContext: () => ({ filter: '', drawImage() {} }) };
        createdCanvases.push(c);
        return c;
      }
      return { style: {}, src: '', alt: '', textContent: '' };
    },
    getElementById: id => id === 'zl-mod-badge'
      ? mockBadge
      : { addEventListener(evt, fn) { canvasListeners[evt] = fn; } }
  },
  Image: FakeImage,
  console,
  Map,
  WeakMap,
  Date: { now: () => fakeNow },
  Math
};
vm.runInNewContext(fs.readFileSync('fan-skins.js', 'utf8'), ctx);
const proto = Sprite.prototype.Instance.prototype;

function fighter(type, file = 'images/vegettossjblue_inimigo-sheet1.png', extra = {}) {
  return Object.assign({
    type: { name: type },
    runtime,
    x: 200,
    cur_animation: null,
    cur_frame: 0,
    curFrame: { texture_file: file, texture_img: { naturalWidth: 64, naturalHeight: 64, complete: true, id: 'orig-img' }, pixelformat: 0 },
    curWebGLTexture: 'original-texture'
  }, extra);
}

// 1) Legacy lol fan-sprite behavior + cleanup
const player = fighter('t57'), other = fighter('t56');
proto.drawGL.call(player, gl); assert.equal(observed.pop(), 'original-texture');
window.ZLFanSkins.set('lol');
proto.drawGL.call(other, gl); assert.equal(observed.pop(), 'original-texture');
proto.drawGL.call(player, gl); assert.match(observed.pop().fan, /fan-sprites\/vegettossjblue/);
assert.equal(player.curWebGLTexture, 'original-texture');
proto.draw.call(player, {}); assert.match(observed.pop().src, /fan-sprites\/vegettossjblue/);
assert.equal(player.curFrame.texture_img.id, 'orig-img');
assert.equal(window.ZLFanSkins.status().textures.length, 1);
window.ZLFanSkins.set('original'); assert.equal(deleted, 1); assert.equal(window.ZLFanSkins.status().textures.length, 0);
proto.drawGL.call(player, gl); assert.equal(observed.pop(), 'original-texture');

// 2) Roster + 24 modded fighters all have baked sheets, fighterId, cutscenePrefixes, and NO hue-rotate t267Filter
assert.equal(window.ZLFanSkins.BASE_FIGHTERS.length, 45);
assert.equal(Object.keys(window.ZLFanSkins.PRESETS).length, 24);
for (const [id, preset] of Object.entries(window.ZLFanSkins.PRESETS)) {
  assert.match(preset.source, /^fan-sprites(\/[a-z0-9-]+)?$/, `Preset ${id} should use baked pixel-art sheets`);
  assert.ok(preset.fighterId >= 1 && preset.fighterId <= 45, `Missing fighterId for ${id}`);
  assert.ok(Array.isArray(preset.cutscenePrefixes) && preset.cutscenePrefixes.length > 0, `Missing cutscenePrefixes for ${id}`);
  assert.equal(preset.t267Filter, undefined, `Preset ${id} must not apply hue-rotate t267Filter`);
}

// 3) Modded fighter preset loads baked pixel-art sheet AND applies speed/jump stats, then restores
window.ZLFanSkins.set('ue-vegito');
assert.equal(beh.maxspeed, 400 * 1.18);
assert.equal(beh.jumpstrength, 600 * 1.08);
proto.drawGL.call(player, gl); assert.match(observed.pop().fan, /fan-sprites\/ue-vegito\/vegettossjblue/);
window.ZLFanSkins.set('original');
assert.equal(beh.maxspeed, 400);
assert.equal(beh.jumpstrength, 600);

// 4) Black Frieza preset swaps baked sheet + leaves t267 cutscenes native (no 2048x2048 hue-rotate canvases) + swaps left-side t247 HUD faceset
activeSprite.type.name = 't89';
const frieza = fighter('t89', 'images/freeza_inimigo-sheet0.png');
window.ZLFanSkins.set('black-frieza');
proto.drawGL.call(frieza, gl); assert.match(observed.pop().fan, /fan-sprites\/black-frieza\/freeza_inimigo-sheet0\.png$/);

// t267 cutscenes remain untouched (prevents WebGL OOM & ugly hue-rotate overlays)
const cs1 = fighter('t267', 'images/cutscene-sheet0.png', { cur_animation: { name: 'Freeza_Ultimate' } });
const csOther = fighter('t267', 'images/cutscene-sheet0.png', { cur_animation: { name: 'Cell_Intro' } });
proto.drawGL.call(csOther, gl); assert.equal(observed.pop(), 'original-texture');
proto.drawGL.call(cs1, gl); assert.equal(observed.pop(), 'original-texture');

// WebGL fallback when loadTexture throws on fighter sprite
throwWebGL = true;
const fErr = fighter('t89', 'images/freeza_inimigo-sheet9.png');
proto.drawGL.call(fErr, gl); assert.equal(observed.pop(), 'original-texture');
throwWebGL = false;

// t247 HUD faceset swap: left side (x < 542) with matching frame (fighterId - 1 = 34) swaps to mod-portraits/black-frieza.png
const p1Face = fighter('t247', 'images/hud_faceset_sprite-sheet0.png', { x: 100, cur_frame: 34 });
const cpuFace = fighter('t247', 'images/hud_faceset_sprite-sheet0.png', { x: 900, cur_frame: 34 });
const wrongFrame = fighter('t247', 'images/hud_faceset_sprite-sheet0.png', { x: 100, cur_frame: 12 });
proto.drawGL.call(cpuFace, gl); assert.equal(observed.pop(), 'original-texture');
proto.drawGL.call(wrongFrame, gl); assert.equal(observed.pop(), 'original-texture');
proto.drawGL.call(p1Face, gl); assert.match(observed.pop().fan, /mod-portraits\/black-frieza\.png$/);
assert.equal(window.ZLFanSkins.status().facesetTextures, 1);

// Missing curFrame/runtime draw guard never throws
proto.drawGL.call({ curWebGLTexture: 'original-texture' }, gl);
assert.equal(observed.pop(), 'original-texture');

// WebGL context lost/restored guard prevents draws/uploads while lost, then recovers cleanly
assert.equal(typeof canvasListeners.webglcontextlost, 'function');
assert.equal(typeof canvasListeners.webglcontextrestored, 'function');
canvasListeners.webglcontextlost();
assert.equal(window.ZLFanSkins.status().glLost, true);
proto.drawGL.call(frieza, gl);
assert.equal(observed.pop(), 'original-texture');
canvasListeners.webglcontextrestored();
assert.equal(window.ZLFanSkins.status().glLost, false);
proto.drawGL.call(frieza, gl);
assert.match(observed.pop().fan, /fan-sprites\/black-frieza\/freeza_inimigo-sheet0\.png$/);

window.ZLFanSkins.set('original');
assert.equal(window.ZLFanSkins.status().facesetTextures, 0);
assert.equal(window.ZLFanSkins.status().glLost, false);
activeSprite.type.name = 't57';

// 5) Gogito fusion preset works on BOTH Gogeta Blue (t56) and Vegito Blue (t57)
activeSprite.type.name = 't56';
window.ZLFanSkins.set('gogito');
proto.drawGL.call(fighter('t56', 'images/gogetassjblue_inimigo-sheet0.png'), gl);
assert.match(observed.pop().fan, /fan-sprites\/gogito\/gogetassjblue/);
activeSprite.type.name = 't57';
proto.drawGL.call(fighter('t57', 'images/vegettossjblue_inimigo-sheet1.png'), gl);
assert.match(observed.pop().fan, /fan-sprites\/gogito\/vegettossjblue/);
assert.equal(badgeKids.length, 1);
assert.match(badgeKids[0].textContent, /GOGITO/);

// 6) Silent anti-softlock watchdog clamps Jogador 46..60 and unsticks timescale & BLOQUEAR_CONTROLES
gVars[0].data = 46;
runtime.timescale = 0.25;
gVars[1].data = 1;
fakeNow = 1000;
window.ZLFanSkins.runWatchdog(runtime);
assert.equal(gVars[0].data, 2); // Gogito native base fighterId = 2!
assert.equal(runtime.timescale, 0.25); // Not yet timed out at t=1000
assert.equal(gVars[1].data, 1);
fakeNow = 2600;
window.ZLFanSkins.runWatchdog(runtime); // > 1500ms timescale freeze -> restored to 1!
assert.equal(runtime.timescale, 1);
assert.equal(gVars[1].data, 1);
fakeNow = 6600;
window.ZLFanSkins.runWatchdog(runtime); // > 5500ms control lock -> cleared to 0!
assert.equal(gVars[1].data, 0);

// 7) Custom fighter profile targeting any base fighter still works cleanly
activeSprite.type.name = 't73';
window.ZLFanSkins.setProfile({ id: 'custom-1', name: 'Test Hero', type: 't73', hue: 120, sat: 150, bright: 110, speed: 1.5, jump: 1.25 });
assert.equal(beh.maxspeed, 600);
assert.equal(beh.jumpstrength, 750);
proto.drawGL.call(fighter('t73', 'images/gokublackrose_inimigo-sheet0.png'), gl);
assert.equal(observed.pop().fan, 'filtered-canvas');
window.ZLFanSkins.set('original');
assert.equal(beh.maxspeed, 400);
assert.equal(beh.jumpstrength, 600);

console.log('Fan skin, 45-fighter roster, baked pixel-art sheets, zero hue-rotate t267, WebGL guards, t247 HUD faceset swap, watchdog, and cleanup checks passed');
