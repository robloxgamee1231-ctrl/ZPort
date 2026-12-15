'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let domOverlayCalls = 0;
let fakeNow = 10000;
const origDateNow = Date.now;
const playedAudio = [];
const spawnedInstances = [];
const timers = [];

function makeCanvas(w = 64, h = 64) {
  const buf = new Uint8ClampedArray(w * h * 4);
  const c = {
    _w: w, _h: h, _buf: buf,
    get width() { return this._w; }, set width(v) { this._w = v || 1; },
    get height() { return this._h; }, set height(v) { this._h = v || 1; },
    getContext() {
      return {
        drawImage() {},
        getImageData: (_x, _y, gw, gh) => ({ data: new Uint8ClampedArray((gw || c._w) * (gh || c._h) * 4), width: gw || c._w, height: gh || c._h }),
        putImageData(imgData) { if (imgData?.data && imgData.data.length === c._buf.length) c._buf.set(imgData.data); },
        save() {}, restore() {}, translate() {}, scale() {},
      };
    },
  };
  return c;
}

const FakeDate = class extends Date {
  static now() { return fakeNow; }
};

let bodyDraws = 0;
const SpriteProto = {
  drawGL() { bodyDraws++; return 'ok-gl'; },
  draw() { bodyDraws++; return 'ok-2d'; },
};

const lockVar = { name: 'BLOQUEAR_CONTROLES', data: 0 };
const jogVar = { name: 'Jogador', data: 2 };
const fxType334 = { name: 't334', instances: [] };
const gogetaType = {
  name: 't56',
  animations: [{ name: 'Intro_Pt1', frames: [{ texture_file: 'images/gogetassjblue_jogador-sheet0.png', offx: 0, offy: 0, width: 48, height: 64, texture_img: { complete: true, naturalWidth: 256, naturalHeight: 256 } }] }],
};
const vegitoType = {
  name: 't57',
  animations: [{ name: 'Intro_Pt1', frames: [{ texture_file: 'images/vegettossjblue_jogador-sheet0.png', offx: 0, offy: 0, width: 48, height: 64, texture_img: { complete: true, naturalWidth: 256, naturalHeight: 256 } }] }],
};

const runtime = {
  linearSampling: false,
  running_layout: { name: 'Cena De Luta' },
  redraw: false,
  timescale: 1,
  all_global_vars: [jogVar, lockVar],
  glwrap: { loadTexture: src => ({ src, id: Math.random() }), deleteTexture() {} },
  types_by_index: [gogetaType, vegitoType, fxType334],
  createInstance(type, layer, x, y) {
    const inst = { type, layer, x, y, width: 64, height: 64, visible: true, opacity: 1, set_bbox_changed() {} };
    spawnedInstances.push(inst);
    return inst;
  },
  DestroyInstance() {},
};

const sandbox = {
  console, Math, Date: FakeDate,
  Event: class Event { constructor(t) { this.type = t; } },
  Map, WeakMap, Set, Array, Object, Number, String, Boolean, Promise, Uint8Array, Uint8ClampedArray,
  encodeURIComponent,
  setInterval: () => 0,
  setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
  clearTimeout: () => {},
  Audio: class FakeAudio {
    constructor(src) { this.src = src; this.currentTime = 0; this.volume = 1; }
    play() { playedAudio.push(this.src); return Promise.resolve(); }
  },
  cr: { plugins_: { Sprite: { prototype: { Instance: { prototype: SpriteProto } } }, Text: { name: 'Text' } } },
  Image: class FakeImage {
    constructor() { this.onload = null; this.onerror = null; this.complete = false; }
    set src(v) { this._src = v; this.complete = true; this.naturalWidth = 256; this.naturalHeight = 256; if (this.onload) this.onload(); }
  },
  document: {
    body: { appendChild() { domOverlayCalls++; } },
    getElementById: () => null,
    createElement(tag) {
      if (tag === 'canvas') return makeCanvas(64, 64);
      domOverlayCalls++;
      return { style: {}, setAttribute() {}, appendChild() {}, removeChild() {} };
    },
  },
  window: null,
};
sandbox.window = sandbox;
sandbox.cr_getC2Runtime = () => runtime;
sandbox.ZLBuildId = 'fi43';
sandbox.dispatchEvent = () => {};

vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pixel-fx.js'), 'utf8'), sandbox, { filename: 'pixel-fx.js' });
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'fusion-intro.js'), 'utf8'), sandbox, { filename: 'fusion-intro.js' });
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'fan-skins.js'), 'utf8'), sandbox, { filename: 'fan-skins.js' });

const pal = {
  dark: [14, 24, 56], mid: [52, 196, 248], lit: [188, 250, 255],
  hair: [[10, 74, 158], [28, 156, 232], [82, 226, 255], [228, 254, 255]],
  gi: [[12, 20, 56], [26, 48, 114], [52, 86, 168], [108, 154, 228]],
  trim_ramp: [[128, 76, 8], [218, 156, 18], [254, 214, 48], [255, 248, 168]],
  hair_glow: [124, 248, 255], eye_glow: [92, 244, 255], trim: [255, 214, 68],
  outline: [14, 20, 44], rim: [116, 246, 255], keep_skin: true,
  split_right: { mid: [244, 194, 48], lit: [255, 244, 168], rim: [255, 224, 92], hair: [[124, 72, 6], [224, 158, 16], [255, 216, 52], [255, 250, 178]] },
};

sandbox.ZLFanSkins.registerRoster({
  edition: 'Z Legends 3 — 45x3 Character Mods', fighterCount: 2, formCount: 2,
  palettes: { 'gogito-fusion': pal, 'silver-god': pal },
  bakedSheets: {
    'images/gogetassjblue_jogador-sheet0.png': { '0': 'images/gogetassjblue_jogador-sheet0.png', '1': 'images/ml3-p1/f2-m1/gogetassjblue_jogador-sheet0.png' },
  },
  fusionIntro: {
    'f2-m1': {
      id: 'f2-m1', title: 'GOGITO!', subTitle: 'GOGETA + VEGITO', durationMs: 2750,
      left: { type: 't56', label: 'Gogeta Blue', aura1: [96, 242, 255], aura2: [36, 138, 255], idle: [{ file: 'images/gogetassjblue_jogador-sheet0.png', offx: 0, offy: 0, w: 48, height: 64, h: 64, hx: 0.5, hy: 0.5 }], pose: [], dash: [] },
      right: { type: 't57', label: 'Vegito Blue', aura1: [255, 224, 72], aura2: [242, 138, 28], idle: [{ file: 'images/vegettossjblue_jogador-sheet0.png', offx: 0, offy: 0, w: 48, height: 64, h: 64, hx: 0.5, hy: 0.5 }], pose: [], dash: [] },
      danceSfx: 'media/gogetafusiondancesound.ogg',
      boomSfx: 'media/kefla_fusion_sounds.ogg',
      fxTypes: ['t334'],
    },
  },
  fighters: [
    {
      fighterId: 1, type: 't55', prefix: 'gokuui_', label: 'Goku UI', baseHair: 'silver', archetype: 'Counter',
      forms: [{ id: 'f1-m1', formIdx: 1, atlasFrame: 46, hudFrame: 45, name: 'True MUI', paletteMode: 'silver-god', fx: 'sparks', aura1: [238, 248, 255], aura2: [96, 186, 255], speed: 1.3, jump: 1.1, beamDmg: 1.3, ultMult: 1.6 }],
    },
    {
      fighterId: 2, type: 't56', prefix: 'gogetassjblue_', label: 'Gogeta Blue', baseHair: 'blue', archetype: 'Fusion',
      forms: [{ id: 'f2-m1', formIdx: 1, atlasFrame: 49, hudFrame: 48, name: 'GOGITO Fusion', paletteMode: 'gogito-fusion', fx: 'halo', aura1: [100, 240, 255], aura2: [255, 216, 76], speed: 1.4, jump: 1.18, beamDmg: 1.45, ultMult: 1.65 }],
    },
  ],
});

const glQuads = [];
const gl = {
  loadTexture: src => ({ src, id: Math.random() }),
  deleteTexture() {},
  setTexture() {},
  setOpacity() {},
  quad(tlx, tly, trx, try_, brx, bry, blx, bly) { glQuads.push({ tlx, tly, trx, try_, brx, bry, blx, bly }); },
};

const gogetaInst = {
  type: { name: 't56' }, runtime, layer: { name: 'Lutadores' },
  x: 240, y: 320, width: 64, height: 80, opacity: 1,
  bquad: { tlx: 208, tly: 280, trx: 272, try_: 280, brx: 272, bry: 360, blx: 208, bly: 360 },
  cur_frame: 0, curWebGLTexture: 'orig-gogeta',
  curFrame: { spritesheeted: true, offx: 0, offy: 0, width: 64, height: 80, texture_file: 'images/gogetassjblue_jogador-sheet0.png', texture_img: { naturalWidth: 256, naturalHeight: 256, complete: true } },
};

// 1) Non-GOGITO fighter (Goku UI f1-m1) MUST NOT trigger fusion intro
assert.equal(sandbox.ZLFanSkins.setForm(1, 1), 'f1-m1');
const gokuInst = Object.assign({}, gogetaInst, { type: { name: 't55' }, curFrame: { spritesheeted: true, offx: 0, offy: 0, width: 64, height: 80, texture_file: 'images/gokuui_jogador-sheet0.png', texture_img: { naturalWidth: 256, naturalHeight: 256, complete: true } } });
SpriteProto.drawGL.call(gokuInst, gl);
assert.equal(sandbox.ZLFusionIntro.isActive(), false, 'Non-GOGITO fighter must never trigger fusion intro!');

// 2) Equip GOGITO Fusion (f2-m1) -> starts standoff phase, locks controls, plays dance SFX, hides fused body
assert.equal(sandbox.ZLFanSkins.setForm(2, 1), 'f2-m1');
fakeNow = 10000;
bodyDraws = 0; glQuads.length = 0; playedAudio.length = 0;
SpriteProto.drawGL.call(gogetaInst, gl);
assert.equal(sandbox.ZLFusionIntro.isActive(), true);
assert.equal(sandbox.ZLFusionIntro.getPhase(), 'standoff');
assert.equal(lockVar.data, 1, 'Controls locked briefly during fusion intro');
assert.equal(bodyDraws, 0, 'Fused GOGITO body must stay hidden during standoff while Gogeta + Vegito face off!');
assert.ok(glQuads.some(q => q.tlx > q.trx), 'Vegito (right fighter) must be horizontally mirrored to face Gogeta!');
assert.ok(playedAudio.some(s => s.includes('gogetafusiondancesound.ogg')), 'Must play real fusion dance SFX!');

// 3) Advance to Dash phase (1400ms) -> still fusing, afterimages + swirling orb, still no fused body
fakeNow = 11400;
glQuads.length = 0;
SpriteProto.drawGL.call(gogetaInst, gl);
assert.equal(sandbox.ZLFusionIntro.getPhase(), 'dash');
assert.equal(bodyDraws, 0);
assert.ok(glQuads.length >= 6, 'Dash phase draws dual auras, fighters, afterimages, tether, orb & banner');

// 4) Advance to Flash/Reveal (2050ms) -> boom SFX, real C2 explosion spawned, REAL GOGITO body bursts in!
fakeNow = 12050;
glQuads.length = 0;
SpriteProto.drawGL.call(gogetaInst, gl);
assert.equal(sandbox.ZLFusionIntro.getPhase(), 'flash');
assert.equal(bodyDraws, 1, 'Real split-hair GOGITO Fusion body must burst in after reveal flash!');
assert.ok(playedAudio.some(s => s.includes('kefla_fusion_sounds.ogg')), 'Must play real fusion boom SFX at flash!');
assert.equal(spawnedInstances.length, 1, 'Must spawn 1 real C2 explosion FX instance!');
assert.equal(spawnedInstances[0]._zlModOwner, 'f2-m1');

// 5) Advance past durationMs (2800ms) -> intro finishes, controls unlocked, does NOT replay mid-match
fakeNow = 12800;
SpriteProto.drawGL.call(gogetaInst, gl);
assert.equal(sandbox.ZLFusionIntro.isActive(), false);
assert.equal(sandbox.ZLFusionIntro.isDone(), true);
assert.equal(lockVar.data, 0, 'Controls must unlock cleanly when fusion intro finishes!');
assert.equal(bodyDraws, 2, 'Normal GOGITO gameplay rendering continues seamlessly');

// 6) Leave battle (t236 select preview renders on Character Select) and re-enter -> replays & Space skips!
runtime.running_layout.name = 'Nova Selecao De Personagens';
const t236Preview = {
  type: { name: 't236' }, runtime, x: 240, y: 320, width: 64, height: 80, opacity: 1,
  cur_animation: { name: 'GogetaBlue' }, curWebGLTexture: 'orig-prev',
  curFrame: { spritesheeted: true, offx: 0, offy: 0, width: 64, height: 80, texture_file: 'images/gogetassjblue_jogador-sheet0.png', texture_img: { naturalWidth: 256, naturalHeight: 256, complete: true } },
};
SpriteProto.drawGL.call(t236Preview, gl);
runtime.running_layout.name = 'Cena De Luta';
fakeNow = 20000;
SpriteProto.drawGL.call(gogetaInst, gl);
assert.equal(sandbox.ZLFusionIntro.isActive(), true, 'Next match must replay fusion intro!');
fakeNow = 20500;
assert.equal(sandbox.ZLFusionIntro._handleKey('Space'), true, 'Space must skip fusion intro!');
assert.equal(sandbox.ZLFusionIntro.isActive(), false);
assert.equal(lockVar.data, 0, 'Skipping must restore controls cleanly!');

// 7) 2D Canvas fallback path runs cleanly
sandbox.ZLFusionIntro.replay();
fakeNow = 30000;
const draws2d = [];
const ctx2d = { globalAlpha: 1, drawImage() { draws2d.push(1); }, save() {}, restore() {}, translate() {}, scale() {} };
SpriteProto.draw.call(gogetaInst, ctx2d);
assert.ok(draws2d.length >= 4, '2D fallback must draw fusing fighters, auras, arc & banner!');
assert.equal(domOverlayCalls, 0, 'Fusion intro must use ZERO DOM/HTML overlays!');

// 8) Runtime pixel-fx.js split-hair path works without TDZ ReferenceError on off-center fighter frames
const fxBuf = new Uint8ClampedArray(64 * 64 * 4);
for (let py = 8; py < 22; py++) {
  for (let px = 8; px < 32; px++) {
    const i = (py * 64 + px) * 4;
    fxBuf[i] = 42; fxBuf[i + 1] = 162; fxBuf[i + 2] = 240; fxBuf[i + 3] = 255;
  }
}
sandbox.ZLPixelFX.remapRgbaBuffer(fxBuf, 64, 64, pal, { baseHair: 'blue', isPortrait: false });
const lIdx = (14 * 64 + 12) * 4;
const rIdx = (14 * 64 + 28) * 4;
assert.ok(fxBuf[lIdx + 2] > fxBuf[lIdx] + 40, 'Runtime split-hair left side must be cyan');
assert.ok(fxBuf[rIdx] > fxBuf[rIdx + 2] + 40, 'Runtime split-hair right side must be gold');

assert.equal(typeof origDateNow, 'function');
console.log('fusion-intro-unit.cjs PASSED');
