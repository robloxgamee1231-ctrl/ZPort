'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeFakeCanvas(w = 64, h = 64) {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < buf.length; i += 4) {
    // Mix of peach skin, dark outline, and orange gi pixels
    const x = (i >> 2) % w;
    if (x < 4) { buf[i] = 12; buf[i + 1] = 12; buf[i + 2] = 16; buf[i + 3] = 255; }
    else if (x < 24) { buf[i] = 242; buf[i + 1] = 188; buf[i + 2] = 146; buf[i + 3] = 255; }
    else { buf[i] = 225; buf[i + 1] = 110; buf[i + 2] = 30; buf[i + 3] = 255; }
  }
  let lastPut = null;
  return {
    width: w,
    height: h,
    getContext() {
      return {
        drawImage() {},
        getImageData: () => ({ data: buf, width: w, height: h }),
        putImageData(id) { lastPut = id; },
      };
    },
    _buf: buf,
    _lastPut: () => lastPut,
  };
}

const origDrawGL = function (glw) {
  this._seen = { tex: this.curWebGLTexture, frame: this.curFrame };
  return 'ok-gl';
};
const origDraw2D = function (ctx) {
  this._seen2d = { img: this.curFrame.texture_img, frame: this.curFrame };
  return 'ok-2d';
};

const SpriteProto = { drawGL: origDrawGL, draw: origDraw2D };
const runtime = {
  linearSampling: false,
  running_layout: { name: 'Cena De Luta' },
  redraw: false,
  timescale: 1,
  all_global_vars: [{ name: 'Jogador', data: 2 }, { name: 'BLOQUEAR_CONTROLES', data: 0 }],
  glwrap: {
    loadTexture(src) { return { src, id: Math.random() }; },
    deleteTexture() {},
  },
  types_by_index: [],
};

const createdCanvases = [];
const sandbox = {
  console,
  Math,
  Date,
  Event: class Event { constructor(t) { this.type = t; } },
  Map,
  Set,
  Array,
  Object,
  Number,
  String,
  Boolean,
  Promise,
  encodeURIComponent,
  setInterval: () => 0,
  cr: { plugins_: { Sprite: { prototype: { Instance: { prototype: SpriteProto } } } } },
  Image: class Image { constructor() { this.onload = null; this.onerror = null; } set src(v) { this._src = v; if (this.onload) this.onload(); } },
  document: {
    body: { appendChild() {}, firstChild: null },
    getElementById: () => null,
    createElement(tag) {
      if (tag === 'canvas') {
        const c = makeFakeCanvas();
        createdCanvases.push(c);
        return c;
      }
      return { style: {}, setAttribute() {}, appendChild() {}, removeChild() {}, firstChild: null };
    },
  },
  window: null,
};
sandbox.window = sandbox;
sandbox.cr_getC2Runtime = () => runtime;
sandbox.ZLBuildId = 'testbuild1';
sandbox.dispatchEvent = () => {};

vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pixel-fx.js'), 'utf8'), sandbox, { filename: 'pixel-fx.js' });
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'fan-skins.js'), 'utf8'), sandbox, { filename: 'fan-skins.js' });

// 1) Register mock roster (all 45 fighters x 3 forms)
const samplePalette = {
  dark: [18, 22, 58],
  mid: [56, 178, 255],
  lit: [228, 248, 255],
  trim: [255, 214, 92],
  outline: [12, 16, 40],
  rim: [128, 244, 255],
  keep_skin: true,
  split_right: { mid: [255, 198, 52], lit: [255, 248, 196], rim: [255, 222, 92] },
};
const roster = {
  edition: 'NDX Overdrive 45x3',
  fighterCount: 2,
  formCount: 2,
  palettes: { 'gogito-fusion': samplePalette },
  fighters: [
    {
      fighterId: 2, type: 't56', prefix: 'gogetassjblue_', label: 'Gogeta Blue', archetype: 'Fusion',
      cutscenePrefixes: ['GogetaBlue_', 'Gogeta_'],
      forms: [
        { id: 'f2-m1', formIdx: 1, name: 'GOGITO Fusion', ultName: 'Soul Punisher Overdrive', paletteMode: 'gogito-fusion', fx: 'sparks', aura1: [110, 242, 255], aura2: [255, 212, 92], accent: '#6ef2ff', speed: 1.24, jump: 1.15, beamDmg: 1.32, ultMult: 1.60 },
      ],
    },
    {
      fighterId: 1, type: 't55', prefix: 'gokuui_', label: 'Goku Ultra Instinct', archetype: 'Autonomous',
      cutscenePrefixes: ['GokuUi_', 'GokuMUI_'],
      forms: [
        { id: 'f1-m1', formIdx: 1, name: 'Shadow UI Goku', ultName: 'Eclipse Kamehameha', paletteMode: 'gogito-fusion', fx: 'lightning', aura1: [160, 110, 255], aura2: [64, 200, 255], accent: '#a870ff', speed: 1.28, jump: 1.18, beamDmg: 1.30, ultMult: 1.58 },
      ],
    },
  ],
};
sandbox.ZLFanSkins.registerRoster(roster);
assert.equal(sandbox.ZLFanSkins.BASE_FIGHTERS.length, 45);
assert.equal(sandbox.ZLFanSkins.getFormsForFighter(2).length, 2); // Base + 1 modded form in mock

// 2) Equip f2-m1 via setForm(2, 1)
assert.equal(sandbox.ZLFanSkins.setForm(2, 1), 'f2-m1');

// 3) Battle sprite drawGL remaps REAL sheet via ZLPixelFX (preserves skin, changes gi!)
const battleInst = {
  type: { name: 't56' },
  runtime,
  cur_frame: 0,
  curWebGLTexture: 'orig-tex',
  curFrame: { texture_file: 'images/gogetassjblue_jogador-sheet0.png', texture_img: { naturalWidth: 64, naturalHeight: 64 }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(battleInst, runtime.glwrap), 'ok-gl');
assert.notEqual(battleInst._seen.tex, 'orig-tex');
assert.equal(battleInst.curWebGLTexture, 'orig-tex'); // Restored cleanly!
const cBuf = createdCanvases[0]._buf;
// Skin pixel at x=12 stays warm peach (R>200, G>150, B<180)!
assert.ok(cBuf[12 * 4] > 200 && cBuf[12 * 4 + 1] > 150 && cBuf[12 * 4 + 2] < 180, 'Skin tone must be preserved');
// Fusion left half (x=28) vs right half (x=48) gi pixels must be distinctly colored!
assert.notEqual(cBuf[28 * 4], cBuf[48 * 4], 'Split fusion palette should tint left/right halves differently');

// 4) Shared unrelated sheet (e.g. moro73_inimigo inside t56) MUST NOT be tinted!
const sharedInst = {
  type: { name: 't56' },
  runtime,
  cur_frame: 0,
  curWebGLTexture: 'shared-orig-tex',
  curFrame: { texture_file: 'images/moro73_inimigo-sheet0.png', texture_img: { naturalWidth: 64, naturalHeight: 64, complete: true }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(sharedInst, runtime.glwrap), 'ok-gl');
assert.equal(sharedInst._seen.tex, 'shared-orig-tex', 'Shared unrelated sheet must stay unmodded');

// 5) t267 Ultimate cutscene sub-rect transform works cleanly (case-insensitive + sheetTex {0,0,1,1}!)
const csInst = {
  type: { name: 't267' },
  runtime,
  cur_animation: { name: 'gogetablue_ultimate' },
  curWebGLTexture: 'cs-orig-tex',
  curFrame: {
    spritesheeted: true,
    offx: 100, offy: 50, width: 256, height: 144,
    texture_file: 'images/cutscenes_sheet0.png',
    texture_img: { naturalWidth: 2048, naturalHeight: 2048, complete: true },
  },
};
assert.equal(SpriteProto.drawGL.call(csInst, runtime.glwrap), 'ok-gl');
assert.notEqual(csInst._seen.tex, 'cs-orig-tex');
assert.equal(csInst._seen.frame.spritesheeted, false);
assert.equal(JSON.stringify(csInst._seen.frame.sheetTex), JSON.stringify({ left: 0, top: 0, right: 1, bottom: 1 }));
assert.equal(csInst._seen.frame.width, 256);
assert.equal(csInst._seen.frame.height, 144);
assert.equal(csInst.curFrame.spritesheeted, true); // Restored cleanly!

// 6) LEGACY_ALIASES maps old PR #25 saved IDs cleanly
assert.equal(sandbox.ZLFanSkins.set('ndx'), 'f2-m1');
assert.equal(sandbox.ZLFanSkins.set('gogito'), 'f2-m1');

// 7) t247 HUD faceset swaps for player side only (x < 542)
const hudP1 = {
  type: { name: 't247' },
  runtime,
  x: 100,
  cur_frame: 1, // fighterId 2 -> index 1
  curWebGLTexture: 'hud-orig',
  curFrame: { spritesheeted: true, offx: 0, offy: 0, width: 40, height: 56, texture_file: 'images/personagem_select_sprite-sheet0.png', texture_img: { naturalWidth: 1024, naturalHeight: 1024 } },
};
assert.equal(SpriteProto.drawGL.call(hudP1, runtime.glwrap), 'ok-gl');
assert.notEqual(hudP1._seen.tex, 'hud-orig');
assert.ok(String(hudP1._seen.frame.texture_file).includes('mod-portraits/2-1.png'));

// 8) Gold armor (b < 92) is NOT mistaken for skin; peach skin (b >= 92) IS preserved
assert.equal(sandbox.ZLPixelFX.isSkinRgb(242, 188, 146), true);
assert.equal(sandbox.ZLPixelFX.isSkinRgb(238, 184, 62), false);

// 9) Watchdog clamps illegal Jogador > 45 back to active fighterId (2)
runtime.all_global_vars[0].data = 55;
sandbox.ZLFanSkins.runWatchdog(runtime);
assert.equal(runtime.all_global_vars[0].data, 2);

console.log('fan-skins-unit.cjs PASSED');
