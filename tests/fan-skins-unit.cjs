'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let domOverlayCalls = 0;
function makeFakeCanvas(w = 64, h = 64) {
  let buf = new Uint8ClampedArray(w * h * 4);
  const fillDefault = (cw, ch) => {
    buf = new Uint8ClampedArray(cw * ch * 4);
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const i = (y * cw + x) * 4;
        if (x < 4) { buf[i] = 12; buf[i + 1] = 12; buf[i + 2] = 16; buf[i + 3] = 255; }
        else if (x < 16) { buf[i] = 242; buf[i + 1] = 188; buf[i + 2] = 146; buf[i + 3] = 255; }
        else if (x < 30) { buf[i] = 40; buf[i + 1] = 160; buf[i + 2] = 238; buf[i + 3] = 255; }
        else if (x < 46) { buf[i] = 230; buf[i + 1] = 112; buf[i + 2] = 24; buf[i + 3] = 255; }
        else { buf[i] = 140; buf[i + 1] = 144; buf[i + 2] = 154; buf[i + 3] = 255; }
      }
    }
  };
  fillDefault(w, h);
  const c = {
    _w: w, _h: h,
    get width() { return this._w; }, set width(v) { this._w = v; fillDefault(v || 1, this._h || 1); },
    get height() { return this._h; }, set height(v) { this._h = v; fillDefault(this._w || 1, v || 1); },
    getContext() {
      return {
        imageSmoothingEnabled: true,
        drawImage() {},
        getImageData: () => ({ data: buf, width: c._w, height: c._h }),
        putImageData() {},
      };
    },
    get _buf() { return buf; },
  };
  return c;
}

const SpriteProto = {
  drawGL(glw) {
    this._seen = { tex: this.curWebGLTexture, frame: this.curFrame, w: this.width, h: this.height };
    return 'ok-gl';
  },
  draw(ctx) {
    this._seen2d = { img: this.curFrame.texture_img, frame: this.curFrame, w: this.width, h: this.height };
    return 'ok-2d';
  },
};
const TextPlugin = { name: 'Text' };
const nameTextInst = { text: 'Gogeta Blue', text_changed: false };
const p1Inst = { type: { name: 't56' }, x: 200, y: 300 };

const runtime = {
  linearSampling: false,
  running_layout: { name: 'Cena De Luta' },
  redraw: false,
  timescale: 1,
  all_global_vars: [{ name: 'Jogador', data: 2 }, { name: 'BLOQUEAR_CONTROLES', data: 0 }],
  glwrap: { loadTexture(src, _t, linear) { return { src, linear, id: Math.random() }; }, deleteTexture() {} },
  types_by_index: [
    { name: 't403', instances: [p1Inst] },
    { name: 'TextObj', plugin: TextPlugin, instances: [nameTextInst] },
  ],
};

const createdCanvases = [];
const sandbox = {
  console, Math, Date, Event: class Event { constructor(t) { this.type = t; } },
  Map, WeakMap, Set, Array, Object, Number, String, Boolean, Promise, encodeURIComponent,
  setInterval: () => 0,
  cr: { plugins_: { Sprite: { prototype: { Instance: { prototype: SpriteProto } } }, Text: TextPlugin } },
  Image: class Image {
    constructor() { this.onload = null; this.onerror = null; this.naturalWidth = 1024; this.naturalHeight = 1024; }
    set src(v) { this._src = v; if (this.onload) this.onload(); }
  },
  document: {
    body: { appendChild() { domOverlayCalls++; } },
    getElementById: () => null,
    createElement(tag) {
      if (tag === 'canvas') { const c = makeFakeCanvas(64, 64); createdCanvases.push(c); return c; }
      domOverlayCalls++;
      return { style: {}, setAttribute() {}, appendChild() {}, removeChild() {} };
    },
  },
  window: null,
};
sandbox.window = sandbox;
sandbox.cr_getC2Runtime = () => runtime;
sandbox.ZLBuildId = 'testbuild33';
sandbox.dispatchEvent = () => {};

vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pixel-fx.js'), 'utf8'), sandbox, { filename: 'pixel-fx.js' });
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'fan-skins.js'), 'utf8'), sandbox, { filename: 'fan-skins.js' });

const samplePalette = {
  dark: [18, 22, 58], mid: [56, 178, 255], lit: [228, 248, 255],
  hair: [[16, 86, 170], [72, 222, 255], [228, 252, 255]],
  gi: [[16, 22, 54], [42, 66, 136], [96, 138, 214]],
  trim_ramp: [[118, 72, 12], [250, 196, 44], [255, 244, 156]],
  hair_glow: [116, 246, 255],
  trim: [255, 214, 92], outline: [12, 16, 40], rim: [128, 244, 255],
  keep_skin: true,
};
sandbox.ZLFanSkins.registerRoster({
  edition: 'NDX Overdrive 45x3', fighterCount: 1, formCount: 1,
  palettes: { 'gogito-fusion': samplePalette },
  fighters: [{
    fighterId: 2, type: 't56', prefix: 'gogetassjblue_', label: 'Gogeta Blue', baseHair: 'blue', archetype: 'Fusion',
    cutscenePrefixes: ['GogetaBlue_', 'Gogeta_'],
    forms: [{ id: 'f2-m1', formIdx: 1, atlasFrame: 49, hudFrame: 48, name: 'GOGITO Fusion', ultName: 'Soul Punisher Overdrive', paletteMode: 'gogito-fusion', fx: 'halo', aura1: [110, 242, 255], aura2: [255, 212, 92], accent: '#6ef2ff', speed: 1.24, jump: 1.15, beamDmg: 1.32, ultMult: 1.60 }],
  }],
});

const jusManifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assets', 'jus', 'manifest.json'), 'utf8'));
assert.equal(sandbox.ZLFanSkins.registerJusManifest(jusManifest), true);

assert.equal(sandbox.ZLFanSkins.setForm(2, 1), 'f2-m1');
assert.equal(domOverlayCalls, 0, 'fan-skins.js must NOT create any DOM overlays');
assert.equal(nameTextInst.text, 'GOGITO Fusion');

// 1) Active-frame sub-rect transform (64x64 inside 2048x2048 sheet -> standalone=true, ZERO 2048x2048 freeze!)
const battleInst = {
  type: { name: 't56' }, runtime, x: 200, y: 300, cur_frame: 0, curWebGLTexture: 'orig-tex',
  curFrame: { spritesheeted: true, offx: 120, offy: 80, texture_file: 'images/gogetassjblue_jogador-sheet0.png', texture_img: { naturalWidth: 2048, naturalHeight: 2048, complete: true }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(battleInst, runtime.glwrap), 'ok-gl');
assert.notEqual(battleInst._seen.tex, 'orig-tex');
assert.equal(battleInst._seen.frame.spritesheeted, false);
assert.equal(battleInst._seen.frame.sheetTex.left, 0);
assert.equal(battleInst._seen.frame.sheetTex.top, 0);
assert.equal(battleInst._seen.frame.sheetTex.right, 1);
assert.equal(battleInst._seen.frame.sheetTex.bottom, 1);
const sheetBuf = createdCanvases[0]._buf;
const pxAt = x => [sheetBuf[x * 4], sheetBuf[x * 4 + 1], sheetBuf[x * 4 + 2]];
assert.ok(pxAt(10)[0] > 200 && pxAt(10)[1] > 150 && pxAt(10)[2] < 180);
assert.notEqual(JSON.stringify(pxAt(22)), JSON.stringify(pxAt(54)));
assert.notEqual(JSON.stringify(pxAt(38)), JSON.stringify(pxAt(54)));

// 2) Player-owned FX & nearby aura transform brightly
const ownedFx = {
  type: { name: 't301' }, runtime, _zlModOwner: 'f2-m1', x: 900, y: 900,
  cur_animation: { name: 'Kamehameha_Loop' }, curWebGLTexture: 'fx-orig',
  curFrame: { texture_file: 'images/kamehameha_beam-sheet0.png', texture_img: { naturalWidth: 64, naturalHeight: 64, complete: true }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(ownedFx, runtime.glwrap), 'ok-gl');
assert.notEqual(ownedFx._seen.tex, 'fx-orig');

// 3) Unrelated enemy sheet NOT tinted
const sharedInst = {
  type: { name: 't56' }, runtime, x: 200, y: 300, cur_frame: 0, curWebGLTexture: 'shared-orig-tex',
  curFrame: { texture_file: 'images/moro73_inimigo-sheet0.png', texture_img: { naturalWidth: 64, naturalHeight: 64, complete: true }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(sharedInst, runtime.glwrap), 'ok-gl');
assert.equal(sharedInst._seen.tex, 'shared-orig-tex');

// 4) t240 borrows REAL atlas frame 49 with ZERO extra texture upload & keeps cur_frame=2 intact!
runtime.running_layout.name = 'Nova Selecao De Personagens';
const fakeFrames = [];
for (let i = 0; i < 205; i++) fakeFrames.push({ idx: i, offx: (i % 24) * 42 + 1, offy: Math.floor(i / 24) * 58 + 1, width: 40, height: 56, texture_file: 'images/personagem_select_sprite-sheet0.png' });
const selectTile = {
  type: { name: 't240' }, runtime, x: 350, y: 510, cur_frame: 2, curFrame: fakeFrames[2],
  cur_animation: { frames: fakeFrames }, curWebGLTexture: 'slot-atlas-tex',
};
assert.equal(SpriteProto.drawGL.call(selectTile, runtime.glwrap), 'ok-gl');
assert.equal(selectTile._seen.tex, 'slot-atlas-tex', 'Must reuse already-bound atlas texture!');
assert.equal(selectTile._seen.frame.idx, 49, 'Must borrow real baked atlasFrame 49!');
assert.equal(selectTile.cur_frame, 2, 't240.cur_frame MUST stay 2 so Jogador never becomes 49!');
assert.equal(selectTile.curFrame.idx, 2, 'Must restore curFrame in finally block!');

// 5) JUS Crossover animated battle rendering preserves 128x80 square-pixel aspect ratio (no squishing!) and restores bbox!
runtime.running_layout.name = 'Cena De Luta';
assert.equal(sandbox.ZLFanSkins.setCrossover('ichigo', 0), 'xo-ichigo-m0');
assert.equal(sandbox.ZLFanSkins.pickCrossoverFrameName('Special_Getsuga'), 'special');
assert.equal(sandbox.ZLFanSkins.pickCrossoverFrameName('Ultimate_Final'), 'ultimate');
assert.equal(sandbox.ZLFanSkins.pickCrossoverFrameName('Guard_Hold'), 'guard');
const ichigoBody = {
  type: { name: 't74' }, runtime, x: 200, y: 300, width: -34, height: 60, cur_frame: 0,
  cur_animation: { name: 'Special_Slash' }, curWebGLTexture: 'base-trunks',
  curFrame: { spritesheeted: true, width: 34, height: 60, hotspotX: 0.5, hotspotY: 0.9, texture_file: 'images/miraitrunks_jogador-sheet0.png' },
};
assert.equal(SpriteProto.drawGL.call(ichigoBody, runtime.glwrap), 'ok-gl');
assert.equal(ichigoBody._seen.tex.linear, false, 'JUS pixel-art must upload with linear=false!');
assert.equal(ichigoBody._seen.frame.width, 128);
assert.equal(ichigoBody._seen.frame.height, 80);
assert.ok(ichigoBody._seen.w < -90, 'Must preserve facing sign & 128:80 ratio during draw!');
assert.equal(ichigoBody.width, -34, 'Must restore original physics width after draw!');
assert.equal(ichigoBody.height, 60, 'Must restore original physics height after draw!');

// 6) Watchdog guard & skin precision
assert.equal(sandbox.ZLPixelFX.isSkinRgb(242, 188, 146), true);
assert.equal(sandbox.ZLPixelFX.isSkinRgb(238, 184, 62), false);
runtime.all_global_vars[0].data = 55;
sandbox.ZLFanSkins.runWatchdog(runtime);
assert.equal(runtime.all_global_vars[0].data, 20);

console.log('fan-skins-unit.cjs PASSED');
