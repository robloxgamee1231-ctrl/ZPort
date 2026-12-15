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
        if (x < 4) { buf[i] = 12; buf[i + 1] = 12; buf[i + 2] = 16; buf[i + 3] = 255; }       // outline
        else if (x < 16) { buf[i] = 242; buf[i + 1] = 188; buf[i + 2] = 146; buf[i + 3] = 255; } // skin
        else if (x < 30) { buf[i] = 40; buf[i + 1] = 160; buf[i + 2] = 238; buf[i + 3] = 255; }  // blue hair
        else if (x < 46) { buf[i] = 230; buf[i + 1] = 112; buf[i + 2] = 24; buf[i + 3] = 255; }  // orange gi/trim
        else { buf[i] = 140; buf[i + 1] = 144; buf[i + 2] = 154; buf[i + 3] = 255; }             // neutral gi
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
  drawGL(glw) { this._seen = { tex: this.curWebGLTexture, frame: this.curFrame }; return 'ok-gl'; },
  draw(ctx) { this._seen2d = { img: this.curFrame.texture_img, frame: this.curFrame }; return 'ok-2d'; },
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
  glwrap: { loadTexture(src) { return { src, id: Math.random() }; }, deleteTexture() {} },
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
  Image: class Image { constructor() { this.onload = null; this.onerror = null; } set src(v) { this._src = v; if (this.onload) this.onload(); } },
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
sandbox.ZLBuildId = 'testbuild30';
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
  keep_skin: true, split_right: { mid: [255, 198, 52], lit: [255, 248, 196], rim: [255, 222, 92] },
};
sandbox.ZLFanSkins.registerRoster({
  edition: 'NDX Overdrive 45x3', fighterCount: 1, formCount: 1,
  palettes: { 'gogito-fusion': samplePalette },
  fighters: [{
    fighterId: 2, type: 't56', prefix: 'gogetassjblue_', label: 'Gogeta Blue', baseHair: 'blue', archetype: 'Fusion',
    cutscenePrefixes: ['GogetaBlue_', 'Gogeta_'],
    forms: [{ id: 'f2-m1', formIdx: 1, name: 'GOGITO Fusion', ultName: 'Soul Punisher Overdrive', paletteMode: 'gogito-fusion', fx: 'halo', aura1: [110, 242, 255], aura2: [255, 212, 92], accent: '#6ef2ff', speed: 1.24, jump: 1.15, beamDmg: 1.32, ultMult: 1.60 }],
  }],
});

assert.equal(sandbox.ZLFanSkins.setForm(2, 1), 'f2-m1');
assert.equal(domOverlayCalls, 0, 'fan-skins.js must NOT create any DOM overlays');
assert.equal(nameTextInst.text, 'GOGITO Fusion');

// 1) Multi-frame sprite sheet (w=256 > 128) uses 4-zone Hair / Gi / Trim / Skin (NO broken half-atlas split!)
const battleInst = {
  type: { name: 't56' }, runtime, x: 200, y: 300, cur_frame: 0, curWebGLTexture: 'orig-tex',
  curFrame: { texture_file: 'images/gogetassjblue_jogador-sheet0.png', texture_img: { naturalWidth: 256, naturalHeight: 64, complete: true }, width: 256, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(battleInst, runtime.glwrap), 'ok-gl');
assert.notEqual(battleInst._seen.tex, 'orig-tex');
const sheetBuf = createdCanvases[0]._buf;
const pxAt = x => [sheetBuf[x * 4], sheetBuf[x * 4 + 1], sheetBuf[x * 4 + 2]];
// Skin preserved
const skinPx = pxAt(10);
assert.ok(skinPx[0] > 200 && skinPx[1] > 150 && skinPx[2] < 180);
// Hair (blue -> bright cyan hair ramp), Trim (orange -> gold trim ramp), Gi (neutral -> royal navy) all DISTINCT!
const hairPx = pxAt(22);
const trimPx = pxAt(38);
const giPx = pxAt(54);
assert.notEqual(JSON.stringify(hairPx), JSON.stringify(giPx), 'Hair must remain distinct from Gi');
assert.notEqual(JSON.stringify(trimPx), JSON.stringify(giPx), 'Trim/sash must remain distinct from Gi');
assert.ok(trimPx[0] > trimPx[2], 'Gold trim should be warmer than blue hair');

// 2) Spawned real C2 FX sprite tagged _zlModOwner uses bright emissive transformEnergyImage!
const ownedFx = {
  type: { name: 't301' }, runtime, _zlModOwner: 'f2-m1', x: 900, y: 900,
  cur_animation: { name: 'Kamehameha_Loop' }, curWebGLTexture: 'fx-orig',
  curFrame: { texture_file: 'images/kamehameha_beam-sheet0.png', texture_img: { naturalWidth: 64, naturalHeight: 64, complete: true }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(ownedFx, runtime.glwrap), 'ok-gl');
assert.notEqual(ownedFx._seen.tex, 'fx-orig', 'Spawned player-owned C2 FX sprite must be remapped brightly');

// 3) Nearby native aura sprite is ALSO remapped via emissive energy LUT
const auraInst = {
  type: { name: 't300' }, runtime, x: 215, y: 295, cur_animation: { name: 'CarregandoKi_Stage1' },
  curWebGLTexture: 'aura-orig',
  curFrame: { texture_file: 'images/energia_loop-sheet0.png', texture_img: { naturalWidth: 64, naturalHeight: 64, complete: true }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(auraInst, runtime.glwrap), 'ok-gl');
assert.notEqual(auraInst._seen.tex, 'aura-orig');

// 4) Unrelated shared enemy sheet is NOT tinted
const sharedInst = {
  type: { name: 't56' }, runtime, x: 200, y: 300, cur_frame: 0, curWebGLTexture: 'shared-orig-tex',
  curFrame: { texture_file: 'images/moro73_inimigo-sheet0.png', texture_img: { naturalWidth: 64, naturalHeight: 64, complete: true }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(sharedInst, runtime.glwrap), 'ok-gl');
assert.equal(sharedInst._seen.tex, 'shared-orig-tex');

// 5) t267 Ultimate cutscene sub-rect transform works cleanly
const csInst = {
  type: { name: 't267' }, runtime, cur_animation: { name: 'gogetablue_ultimate' }, curWebGLTexture: 'cs-orig-tex',
  curFrame: { spritesheeted: true, offx: 100, offy: 50, width: 256, height: 144, texture_file: 'images/cutscenes_sheet0.png', texture_img: { naturalWidth: 2048, naturalHeight: 2048, complete: true } },
};
assert.equal(SpriteProto.drawGL.call(csInst, runtime.glwrap), 'ok-gl');
assert.notEqual(csInst._seen.tex, 'cs-orig-tex');
assert.equal(csInst._seen.frame.spritesheeted, false);

// 6) t240 Character Select tile AND t247 HUD faceset both swap in-game
runtime.running_layout.name = 'Nova Selecao De Personagens';
const selectTile = {
  type: { name: 't240' }, runtime, x: 350, y: 510, cur_frame: 2, curWebGLTexture: 'slot-orig',
  curFrame: { spritesheeted: true, offx: 0, offy: 0, width: 40, height: 56, texture_file: 'images/personagem_select_sprite-sheet0.png', texture_img: { naturalWidth: 1024, naturalHeight: 1024 } },
};
assert.equal(SpriteProto.drawGL.call(selectTile, runtime.glwrap), 'ok-gl');
assert.notEqual(selectTile._seen.tex, 'slot-orig');

runtime.running_layout.name = 'Cena De Luta';
const hudP1 = {
  type: { name: 't247' }, runtime, x: 100, cur_frame: 1, curWebGLTexture: 'hud-orig',
  curFrame: { spritesheeted: true, offx: 0, offy: 0, width: 40, height: 56, texture_file: 'images/personagem_select_sprite-sheet0.png', texture_img: { naturalWidth: 1024, naturalHeight: 1024 } },
};
assert.equal(SpriteProto.drawGL.call(hudP1, runtime.glwrap), 'ok-gl');
assert.notEqual(hudP1._seen.tex, 'hud-orig');

// 7) Watchdog guard & skin filter precision
assert.equal(sandbox.ZLPixelFX.isSkinRgb(242, 188, 146), true);
assert.equal(sandbox.ZLPixelFX.isSkinRgb(238, 184, 62), false);
runtime.all_global_vars[0].data = 55;
sandbox.ZLFanSkins.runWatchdog(runtime);
assert.equal(runtime.all_global_vars[0].data, 2);

console.log('fan-skins-unit.cjs PASSED');
