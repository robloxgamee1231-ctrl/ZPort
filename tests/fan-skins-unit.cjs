'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

let domOverlayCalls = 0;
function makeFakeCanvas(w = 64, h = 64) {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < buf.length; i += 4) {
    const x = (i >> 2) % w;
    if (x < 4) { buf[i] = 12; buf[i + 1] = 12; buf[i + 2] = 16; buf[i + 3] = 255; }
    else if (x < 24) { buf[i] = 242; buf[i + 1] = 188; buf[i + 2] = 146; buf[i + 3] = 255; }
    else { buf[i] = 225; buf[i + 1] = 110; buf[i + 2] = 30; buf[i + 3] = 255; }
  }
  return {
    width: w, height: h,
    getContext() {
      return { drawImage() {}, getImageData: () => ({ data: buf, width: w, height: h }), putImageData() {} };
    },
    _buf: buf,
  };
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
      if (tag === 'canvas') { const c = makeFakeCanvas(); createdCanvases.push(c); return c; }
      domOverlayCalls++;
      return { style: {}, setAttribute() {}, appendChild() {}, removeChild() {} };
    },
  },
  window: null,
};
sandbox.window = sandbox;
sandbox.cr_getC2Runtime = () => runtime;
sandbox.ZLBuildId = 'testbuild29';
sandbox.dispatchEvent = () => {};

vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pixel-fx.js'), 'utf8'), sandbox, { filename: 'pixel-fx.js' });
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'fan-skins.js'), 'utf8'), sandbox, { filename: 'fan-skins.js' });

const samplePalette = {
  dark: [18, 22, 58], mid: [56, 178, 255], lit: [228, 248, 255],
  trim: [255, 214, 92], outline: [12, 16, 40], rim: [128, 244, 255],
  keep_skin: true, split_right: { mid: [255, 198, 52], lit: [255, 248, 196], rim: [255, 222, 92] },
};
sandbox.ZLFanSkins.registerRoster({
  edition: 'NDX Overdrive 45x3', fighterCount: 1, formCount: 1,
  palettes: { 'gogito-fusion': samplePalette },
  fighters: [{
    fighterId: 2, type: 't56', prefix: 'gogetassjblue_', label: 'Gogeta Blue', archetype: 'Fusion',
    cutscenePrefixes: ['GogetaBlue_', 'Gogeta_'],
    forms: [{ id: 'f2-m1', formIdx: 1, name: 'GOGITO Fusion', ultName: 'Soul Punisher Overdrive', paletteMode: 'gogito-fusion', fx: 'halo', aura1: [110, 242, 255], aura2: [255, 212, 92], accent: '#6ef2ff', speed: 1.24, jump: 1.15, beamDmg: 1.32, ultMult: 1.60 }],
  }],
});

assert.equal(sandbox.ZLFanSkins.setForm(2, 1), 'f2-m1');

// 1) ZERO HTML/DOM overlays created!
assert.equal(domOverlayCalls, 0, 'fan-skins.js must NOT create any DOM overlays');

// 2) Native C2 Text nameplate updated directly in-game!
assert.equal(nameTextInst.text, 'GOGITO Fusion');
assert.equal(nameTextInst.text_changed, true);

// 3) Battle sprite remapped cleanly (skin preserved, fusion split active)
const battleInst = {
  type: { name: 't56' }, runtime, x: 200, y: 300, cur_frame: 0, curWebGLTexture: 'orig-tex',
  curFrame: { texture_file: 'images/gogetassjblue_jogador-sheet0.png', texture_img: { naturalWidth: 64, naturalHeight: 64, complete: true }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(battleInst, runtime.glwrap), 'ok-gl');
assert.notEqual(battleInst._seen.tex, 'orig-tex');
const cBuf = createdCanvases[0]._buf;
assert.ok(cBuf[12 * 4] > 200 && cBuf[12 * 4 + 1] > 150 && cBuf[12 * 4 + 2] < 180);
assert.notEqual(cBuf[28 * 4], cBuf[48 * 4]);

// 4) Real C2 player aura/effect sprite near P1 is ALSO remapped in-game (no canvas overlay!)
const auraInst = {
  type: { name: 't300' }, runtime, x: 215, y: 295, cur_animation: { name: 'CarregandoKi_Stage1' },
  curWebGLTexture: 'aura-orig',
  curFrame: { texture_file: 'images/energia_loop-sheet0.png', texture_img: { naturalWidth: 64, naturalHeight: 64, complete: true }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(auraInst, runtime.glwrap), 'ok-gl');
assert.notEqual(auraInst._seen.tex, 'aura-orig', 'In-game C2 aura near P1 should be remapped');

// 5) Shared unrelated sheet (moro73_inimigo) MUST NOT be tinted!
const sharedInst = {
  type: { name: 't56' }, runtime, x: 200, y: 300, cur_frame: 0, curWebGLTexture: 'shared-orig-tex',
  curFrame: { texture_file: 'images/moro73_inimigo-sheet0.png', texture_img: { naturalWidth: 64, naturalHeight: 64, complete: true }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(sharedInst, runtime.glwrap), 'ok-gl');
assert.equal(sharedInst._seen.tex, 'shared-orig-tex');

// 6) t267 Ultimate cutscene sub-rect transform works cleanly
const csInst = {
  type: { name: 't267' }, runtime, cur_animation: { name: 'gogetablue_ultimate' }, curWebGLTexture: 'cs-orig-tex',
  curFrame: { spritesheeted: true, offx: 100, offy: 50, width: 256, height: 144, texture_file: 'images/cutscenes_sheet0.png', texture_img: { naturalWidth: 2048, naturalHeight: 2048, complete: true } },
};
assert.equal(SpriteProto.drawGL.call(csInst, runtime.glwrap), 'ok-gl');
assert.notEqual(csInst._seen.tex, 'cs-orig-tex');
assert.equal(csInst._seen.frame.spritesheeted, false);
assert.equal(JSON.stringify(csInst._seen.frame.sheetTex), JSON.stringify({ left: 0, top: 0, right: 1, bottom: 1 }));

// 7) t240 Character Select slot portrait AND t247 HUD faceset both swap in-game!
runtime.running_layout.name = 'Nova Selecao De Personagens';
const selectTile = {
  type: { name: 't240' }, runtime, x: 350, y: 510, cur_frame: 2, curWebGLTexture: 'slot-orig',
  curFrame: { spritesheeted: true, offx: 0, offy: 0, width: 40, height: 56, texture_file: 'images/personagem_select_sprite-sheet0.png', texture_img: { naturalWidth: 1024, naturalHeight: 1024 } },
};
assert.equal(SpriteProto.drawGL.call(selectTile, runtime.glwrap), 'ok-gl');
assert.notEqual(selectTile._seen.tex, 'slot-orig');
assert.ok(String(selectTile._seen.frame.texture_file).includes('mod-portraits/2-1.png'));

runtime.running_layout.name = 'Cena De Luta';
const hudP1 = {
  type: { name: 't247' }, runtime, x: 100, cur_frame: 1, curWebGLTexture: 'hud-orig',
  curFrame: { spritesheeted: true, offx: 0, offy: 0, width: 40, height: 56, texture_file: 'images/personagem_select_sprite-sheet0.png', texture_img: { naturalWidth: 1024, naturalHeight: 1024 } },
};
assert.equal(SpriteProto.drawGL.call(hudP1, runtime.glwrap), 'ok-gl');
assert.notEqual(hudP1._seen.tex, 'hud-orig');

assert.equal(sandbox.ZLFanSkins.set('ndx'), 'f2-m1');
assert.equal(sandbox.ZLPixelFX.isSkinRgb(242, 188, 146), true);
assert.equal(sandbox.ZLPixelFX.isSkinRgb(238, 184, 62), false);

runtime.all_global_vars[0].data = 55;
sandbox.ZLFanSkins.runWatchdog(runtime);
assert.equal(runtime.all_global_vars[0].data, 2);

console.log('fan-skins-unit.cjs PASSED');
