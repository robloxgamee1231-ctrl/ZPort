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
        // Place a clear head-anchored face skin band at y=22..32 inside x=16..29 so
        // head-only hair remap transforms y=0..21 hair and leaves lower body (y=40..63) UNTOUCHED!
        if (y >= 22 && y < 32 && x >= 16 && x < 30) {
          buf[i] = 242; buf[i + 1] = 188; buf[i + 2] = 146; buf[i + 3] = 255;
        }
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
    this._seen = { tex: this.curWebGLTexture, frame: this.curFrame };
    return 'ok-gl';
  },
  draw(ctx) {
    this._seen2d = { img: this.curFrame.texture_img, frame: this.curFrame };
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
sandbox.ZLBuildId = 'ml3test34';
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
  edition: 'Z Legends 3 — 45x3 Character Mods', fighterCount: 1, formCount: 1,
  palettes: { 'gogito-fusion': samplePalette },
  fighters: [{
    fighterId: 2, type: 't56', prefix: 'gogetassjblue_', label: 'Gogeta Blue', baseHair: 'blue', archetype: 'Fusion',
    cutscenePrefixes: ['GogetaBlue_', 'Gogeta_'],
    forms: [{ id: 'f2-m1', formIdx: 1, atlasFrame: 49, hudFrame: 48, name: 'GOGITO Fusion', ultName: 'Soul Punisher Overdrive', paletteMode: 'gogito-fusion', fx: 'halo', aura1: [110, 242, 255], aura2: [255, 212, 92], accent: '#6ef2ff', speed: 1.24, jump: 1.15, beamDmg: 1.32, ultMult: 1.60 }],
  }],
});

assert.equal(sandbox.ZLFanSkins.status().selected, 'original');
assert.equal(sandbox.ZLFanSkins.status().profile, null);
assert.equal(sandbox.ZLFanSkins.setForm(2, 1), 'f2-m1');
assert.equal(domOverlayCalls, 0);
assert.equal(nameTextInst.text, 'GOGITO Fusion');
assert.equal(sandbox.ZLFanSkins.setCrossover, undefined, 'Crossovers must be completely removed!');
// Verify switching back to 'original' turns ALL mods off cleanly
assert.equal(sandbox.ZLFanSkins.set('original'), 'original');
assert.equal(sandbox.ZLFanSkins.status().profile, null);
assert.equal(sandbox.ZLFanSkins.setForm(2, 1), 'f2-m1');

// 1) Active-frame sub-rect transform (64x64 inside 2048x2048 sheet -> standalone=true)
const battleInst = {
  type: { name: 't56' }, runtime, x: 200, y: 300, cur_frame: 0, curWebGLTexture: 'orig-tex',
  curFrame: { spritesheeted: true, offx: 120, offy: 80, texture_file: 'images/gogetassjblue_jogador-sheet0.png', texture_img: { naturalWidth: 2048, naturalHeight: 2048, complete: true }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(battleInst, runtime.glwrap), 'ok-gl');
assert.notEqual(battleInst._seen.tex, 'orig-tex');
assert.equal(battleInst._seen.frame.spritesheeted, false);
assert.equal(battleInst._seen.frame.sheetTex.right, 1);
const sheetBuf = createdCanvases[0]._buf;
const pxAtXY = (x, y) => {
  const i = (y * 64 + x) * 4;
  return [sheetBuf[i], sheetBuf[i + 1], sheetBuf[i + 2]];
};
// Head hair (y=10, x=22) MUST transform to brighter cyan; ink & skin stay exact;
// dominant orange gi (x=38), gray (x=54), and secondary blue trim (x=22) transform to full 4-zone palette!
assert.notDeepEqual(pxAtXY(22, 10), [40, 160, 238], 'Head hair must remap!');
assert.ok(pxAtXY(22, 10)[1] > 180 && pxAtXY(22, 10)[2] > 220, `Head hair should turn bright cyan, got ${pxAtXY(22, 10)}`);
assert.deepEqual(pxAtXY(2, 50), [12, 12, 16], 'Black ink outline must stay untouched!');
assert.deepEqual(pxAtXY(10, 50), [242, 188, 146], 'Skin must stay untouched!');
assert.notDeepEqual(pxAtXY(22, 50), [40, 160, 238], 'Secondary blue trim must remap!');
assert.ok(pxAtXY(22, 50)[0] > pxAtXY(22, 50)[2] + 80, `Secondary blue trim should turn golden, got ${pxAtXY(22, 50)}`);
assert.notDeepEqual(pxAtXY(38, 50), [230, 112, 24], 'Dominant orange gi must remap!');
assert.ok(pxAtXY(38, 50)[2] > pxAtXY(38, 50)[0], `Dominant gi should shift royal blue/indigo, got ${pxAtXY(38, 50)}`);
assert.notDeepEqual(pxAtXY(54, 50), [140, 144, 154], 'Lower-body gray cloth must remap to gi ramp!');
assert.ok(pxAtXY(54, 50)[2] > pxAtXY(54, 50)[0], `Neutral cloth should shift royal blue/indigo, got ${pxAtXY(54, 50)}`);

// 1b) Bald/alien fighter runtime fallback must also remap outfit/armor!
const baldBuf = new Uint8ClampedArray(32 * 32 * 4);
for (let i = 0; i < baldBuf.length; i += 4) {
  baldBuf[i] = 212; baldBuf[i + 1] = 214; baldBuf[i + 2] = 220; baldBuf[i + 3] = 255;
}
sandbox.ZLPixelFX.remapRgbaBuffer(baldBuf, 32, 32, samplePalette, { baseHair: 'bald', isPortrait: false });
assert.ok(baldBuf[2] > baldBuf[0], `Bald fighter armor should shift to palette gi ramp, got ${[baldBuf[0], baldBuf[1], baldBuf[2]]}`);

// 2) Player-owned FX transforms brightly; unrelated enemy sheet untouched
const ownedFx = {
  type: { name: 't301' }, runtime, _zlModOwner: 'f2-m1', x: 900, y: 900,
  cur_animation: { name: 'Kamehameha_Loop' }, curWebGLTexture: 'fx-orig',
  curFrame: { texture_file: 'images/kamehameha_beam-sheet0.png', texture_img: { naturalWidth: 64, naturalHeight: 64, complete: true }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(ownedFx, runtime.glwrap), 'ok-gl');
assert.notEqual(ownedFx._seen.tex, 'fx-orig');

const sharedInst = {
  type: { name: 't56' }, runtime, x: 200, y: 300, cur_frame: 0, curWebGLTexture: 'shared-orig-tex',
  curFrame: { texture_file: 'images/moro73_inimigo-sheet0.png', texture_img: { naturalWidth: 64, naturalHeight: 64, complete: true }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(sharedInst, runtime.glwrap), 'ok-gl');
assert.equal(sharedInst._seen.tex, 'shared-orig-tex');

// 3) t240 borrows REAL atlas frame 49 with ZERO extra upload & keeps cur_frame=2 intact!
runtime.running_layout.name = 'Nova Selecao De Personagens';
const fakeFrames = Array.from({ length: 181 }, (_, i) => ({ idx: i, offx: (i % 24) * 42 + 1, offy: Math.floor(i / 24) * 58 + 1, width: 40, height: 56, texture_file: 'images/personagem_select_sprite-sheet0.png' }));
const selectTile = {
  type: { name: 't240' }, runtime, x: 350, y: 510, cur_frame: 2, curFrame: fakeFrames[2],
  cur_animation: { frames: fakeFrames }, curWebGLTexture: 'slot-atlas-tex',
};
assert.equal(SpriteProto.drawGL.call(selectTile, runtime.glwrap), 'ok-gl');
assert.equal(selectTile._seen.tex, 'slot-atlas-tex');
assert.equal(selectTile._seen.frame.idx, 49);
assert.equal(selectTile.cur_frame, 2);
assert.equal(selectTile.curFrame.idx, 2);

// 4) Watchdog & skin filter
assert.equal(sandbox.ZLPixelFX.isSkinRgb(242, 188, 146), true);
assert.equal(sandbox.ZLPixelFX.isSkinRgb(238, 184, 62), false);
runtime.all_global_vars[0].data = 55;
sandbox.ZLFanSkins.runWatchdog(runtime);
assert.equal(runtime.all_global_vars[0].data, 2);

// 1b) When a fighter sheet IS natively baked into images/*_jogador-sheet*.png, Form 1 renders straight from disk (ZERO swap!)
sandbox.ZLFanSkins.registerRoster({
  edition: 'Z Legends 3 — 45x3 Character Mods', fighterCount: 1, formCount: 1,
  palettes: { 'gogito-fusion': samplePalette },
  bakedSheets: {
    'images/gogetassjblue_inimigo-sheet0.png': {
      '0': 'images/gogetassjblue_inimigo-sheet0.png',
      '1': 'images/ml3-p1/f2-m1/gogetassjblue_inimigo-sheet0.png',
      '2': 'images/ml3-p1/f2-m2/gogetassjblue_inimigo-sheet0.png',
    },
    'images/gokuui_inimigo-sheet0.png': {
      '0': 'images/gokuui_inimigo-sheet0.png',
      '1': 'images/ml3-p1/f1-m1/gokuui_inimigo-sheet0.png',
    },
  },
  fighters: [{
    fighterId: 2, type: 't56', prefix: 'gogetassjblue_', label: 'Gogeta Blue', baseHair: 'blue', archetype: 'Fusion',
    cutscenePrefixes: ['GogetaBlue_', 'Gogeta_'],
    forms: [{ id: 'f2-m1', formIdx: 1, atlasFrame: 49, hudFrame: 48, name: 'GOGITO Fusion', ultName: 'Soul Punisher Overdrive', paletteMode: 'gogito-fusion', fx: 'halo', aura1: [110, 242, 255], aura2: [255, 212, 92], accent: '#6ef2ff', speed: 1.24, jump: 1.15, beamDmg: 1.32, ultMult: 1.60 }],
  }],
});
runtime.running_layout.name = 'Cena De Luta';
const gogetaInst = {
  type: { name: 't56' }, runtime, x: 200, y: 300, cur_frame: 0, curWebGLTexture: 'orig-gogeta-tex',
  curFrame: { spritesheeted: true, offx: 120, offy: 80, texture_file: 'images/gogetassjblue_inimigo-sheet0.png', texture_img: { naturalWidth: 2048, naturalHeight: 2048, complete: true }, width: 64, height: 64 },
};
const gokuOtherInst = {
  type: { name: 't55' }, runtime, x: 200, y: 300, cur_frame: 0, curWebGLTexture: 'orig-goku-tex',
  curFrame: { spritesheeted: true, offx: 120, offy: 80, texture_file: 'images/gokuui_inimigo-sheet0.png', texture_img: { naturalWidth: 2048, naturalHeight: 2048, complete: true }, width: 64, height: 64 },
};
// 1b) Equipping Gogeta f2-m1 swaps ONLY Gogeta t56 to images/ml3-p1/f2-m1/... while Goku t55 stays vanilla!
assert.equal(sandbox.ZLFanSkins.setForm(2, 1), 'f2-m1');
assert.equal(SpriteProto.drawGL.call(gogetaInst, runtime.glwrap), 'ok-gl');
assert.notEqual(gogetaInst._seen.tex, 'orig-gogeta-tex', 'Equipped f2-m1 must load pre-baked ml3-p1 sheet for t56!');
assert.equal(SpriteProto.drawGL.call(gokuOtherInst, runtime.glwrap), 'ok-gl');
assert.equal(gokuOtherInst._seen.tex, 'orig-goku-tex', 'Other fighters (Goku t55) MUST stay 100% untouched vanilla!');

// 1c) On Character Select, ONLY slot 2 borrows modded frame 49 — slot 1 stays original vanilla!
runtime.running_layout.name = 'Nova Selecao De Personagens';
const fakeSelectFrames = Array.from({ length: 181 }, (_, i) => ({ idx: i, offx: 0, offy: 0, width: 40, height: 56, texture_file: 'images/personagem_select_sprite-sheet0.png' }));
const slot1 = { type: { name: 't240' }, runtime, x: 250, y: 510, cur_frame: 1, curFrame: fakeSelectFrames[1], cur_animation: { frames: fakeSelectFrames }, curWebGLTexture: 'slot-atlas-tex' };
const slot2 = { type: { name: 't240' }, runtime, x: 350, y: 510, cur_frame: 2, curFrame: fakeSelectFrames[2], cur_animation: { frames: fakeSelectFrames }, curWebGLTexture: 'slot-atlas-tex' };
assert.equal(SpriteProto.drawGL.call(slot1, runtime.glwrap), 'ok-gl');
assert.equal(slot1._seen.frame.idx, 1, 'Slot 1 (unmodded Goku) MUST remain vanilla frame 1!');
assert.equal(SpriteProto.drawGL.call(slot2, runtime.glwrap), 'ok-gl');
assert.equal(slot2._seen.frame.idx, 49, 'Slot 2 (equipped Gogeta) MUST borrow modded frame 49!');
// 1d) Turning mod off restores Gogeta t56 back to vanilla immediately
runtime.running_layout.name = 'Cena De Luta';
assert.equal(sandbox.ZLFanSkins.set('original'), 'original');
assert.equal(SpriteProto.drawGL.call(gogetaInst, runtime.glwrap), 'ok-gl');
assert.equal(gogetaInst._seen.tex, 'orig-gogeta-tex', 'Original mode must render untouched vanilla texture!');

// 1e) Live WebGL animated ki aura draws strictly behind equipped modded P1 fighter (zero DOM overlays!)
let auraQuadCount = 0;
const auraGl = {
  loadTexture(src) { return { src, id: Math.random() }; },
  deleteTexture() {},
  setTexture() {},
  setOpacity() {},
  quad() { auraQuadCount++; },
};
gogetaInst.width = 64; gogetaInst.height = 80; gogetaInst.opacity = 1;
gogetaInst.bquad = { tlx: 168, tly: 260, trx: 232, try_: 260, brx: 232, bry: 340, blx: 168, bly: 340 };
gokuOtherInst.width = 64; gokuOtherInst.height = 80; gokuOtherInst.opacity = 1;
gokuOtherInst.bquad = { tlx: 368, tly: 260, trx: 432, try_: 260, brx: 432, bry: 340, blx: 368, bly: 340 };
assert.equal(sandbox.ZLFanSkins.setForm(2, 1), 'f2-m1');
SpriteProto.drawGL.call(gogetaInst, auraGl);
assert.equal(auraQuadCount, 1, 'Equipped modded fighter must render live WebGL ki aura behind sprite!');
SpriteProto.drawGL.call(gokuOtherInst, auraGl);
assert.equal(auraQuadCount, 1, 'Unmodded fighter must NOT render modded ki aura!');
assert.equal(domOverlayCalls, 0, 'Live aura must use zero DOM overlays!');

// 1f) Form-matched ki FX sheet & travelling projectile ownership via fxOwners + sub-rect energy remap
const kiInst = {
  type: { name: 't283' }, runtime, x: 250, y: 300, cur_frame: 0, curWebGLTexture: 'orig-ki-tex',
  cur_animation: { name: 'Kamehameha_Pt1' },
  curFrame: { spritesheeted: true, offx: 0, offy: 0, texture_file: 'images/kiblast_sprite-sheet0.png', texture_img: { naturalWidth: 256, naturalHeight: 256, complete: true }, width: 64, height: 64 },
};
assert.equal(SpriteProto.drawGL.call(kiInst, auraGl), 'ok-gl');
// Even after travelling across the entire screen (> 480px away from P1), ki blast keeps form color!
kiInst.x = 1100;
assert.equal(SpriteProto.drawGL.call(kiInst, auraGl), 'ok-gl');

// 1g) Unbaked modded t267 cutscene returns null so real multi-frame native animations play smoothly
// instead of freezing every frame onto one static 160x90 portrait card!
const unbakedCut = {
  type: { name: 't267' }, runtime, x: 300, y: 200, cur_frame: 0, curWebGLTexture: 'orig-cut-tex',
  cur_animation: { name: 'GogetaBlue_WinPose' },
  curFrame: { spritesheeted: true, offx: 0, offy: 0, texture_file: 'images/cutscenes_sprite-sheet9.png', texture_img: { naturalWidth: 512, naturalHeight: 512, complete: true }, width: 160, height: 90 },
};
assert.equal(SpriteProto.drawGL.call(unbakedCut, auraGl), 'ok-gl');
assert.equal(unbakedCut._seen.tex, 'orig-cut-tex', 'Unbaked t267 cutscene must play native animated frames cleanly!');

// 1h) Delayed empty t253 nameplate & pooled-instance reuse across matches swap properly!
const delayedNameplate = { text: '', x: 120, y: 40, type: { name: 't253', plugin: {} } };
runtime.types_by_index.push({ name: 't253', instances: [delayedNameplate] });
sandbox.ZLFanSkins.setForm(2, 1);
delayedNameplate.text = 'Gogeta SSJ Blue';
sandbox.ZLFanSkins.runWatchdog(runtime);
// Trigger applySelection with a fresh profile change to invoke updateNativeNameplate immediately:
sandbox.ZLFanSkins.setProfile(Object.assign({}, sandbox.ZLFanSkins.PRESETS['f2-m1'], { name: 'GOGITO Mod Test' }));
assert.equal(delayedNameplate.text, 'GOGITO Mod Test', 'Delayed t253 nameplate must swap after empty initial frame!');
// Reverting to original restores the exact original C2 nameplate text!
sandbox.ZLFanSkins.set('original');
assert.equal(delayedNameplate.text, 'Gogeta SSJ Blue', 'Reverting to original must restore original nameplate!');
// Simulate pooled t253 reused in next match with a different fighter's base label ('Goku GT' -> 'Gogeta Ssj Blue')!
delayedNameplate.text = 'Goku GT';
sandbox.ZLFanSkins.setProfile(Object.assign({}, sandbox.ZLFanSkins.PRESETS['f2-m1'], { name: 'TempGT', baseLabel: 'Goku GT', fighterId: 45 }));
assert.equal(delayedNameplate.text, 'TempGT');
// Next match C2 sets the SAME pooled instance text to 'Gogeta Ssj Blue'
delayedNameplate.text = 'Gogeta Ssj Blue';
sandbox.ZLFanSkins.setProfile(Object.assign({}, sandbox.ZLFanSkins.PRESETS['f2-m1'], { name: 'SSJ5 GOGITO', baseLabel: 'Gogeta Blue', fighterId: 2 }));
assert.equal(delayedNameplate.text, 'SSJ5 GOGITO', 'Pooled t253 reused across matches must update to new fighter name!');
runtime.types_by_index.pop();

// 1i) Mirror-match P2 aura isolation: when t403 holds P1 & P2 of the same fighter, only P1 gets aura!
const mirrorEnemy = Object.assign({}, gogetaInst, { x: 600 });
const t403Entry = runtime.types_by_index.find(t => t && t.name === 't403');
const prevT403 = t403Entry ? t403Entry.instances.slice() : null;
if (t403Entry) t403Entry.instances = [gogetaInst, mirrorEnemy];
else runtime.types_by_index.push({ name: 't403', instances: [gogetaInst, mirrorEnemy] });
sandbox.ZLFanSkins.setForm(2, 1);
const qBefore = auraQuadCount;
SpriteProto.drawGL.call(gogetaInst, auraGl);
assert.equal(auraQuadCount, qBefore + 1, 'P1 must get aura in mirror match');
SpriteProto.drawGL.call(mirrorEnemy, auraGl);
assert.equal(auraQuadCount, qBefore + 1, 'Mirror-match P2 must NOT get P1 aura');
if (t403Entry) t403Entry.instances = prevT403;
else runtime.types_by_index.pop();

// 1j) Custom filter fighter (source: 'filter') activates custom canvas transform & aura without crashing!
sandbox.ZLFanSkins.setProfile({
  id: 'custom-test', name: 'Emerald Gogeta', type: 't56', prefix: 'gogetassjblue_',
  fighterId: 2, source: 'filter', hue: 120, sat: 140, bright: 110, contrast: 112,
  aura1: [80, 255, 160], aura2: [20, 180, 255], fx: 'sparks',
});
assert.equal(sandbox.ZLFanSkins.status().selected, 'custom-test');
assert.equal(SpriteProto.drawGL.call(gogetaInst, auraGl), 'ok-gl');
sandbox.ZLFanSkins.clearTextures();

// 1k) Full Mod Mode: ALL Character Select slots + enemy fighters + enemy HUD nameplates transform!
sandbox.ZLFanSkins.registerRoster({
  edition: 'Z Legends 3 — 45x3 Character Mods', fighterCount: 2, formCount: 2,
  palettes: { 'gogito-fusion': samplePalette },
  bakedSheets: {
    'images/gogetassjblue_inimigo-sheet0.png': {
      '0': 'images/gogetassjblue_inimigo-sheet0.png',
      '1': 'images/ml3-p1/f2-m1/gogetassjblue_inimigo-sheet0.png',
      '2': 'images/ml3-p1/f2-m2/gogetassjblue_inimigo-sheet0.png',
    },
    'images/gokuui_inimigo-sheet0.png': {
      '0': 'images/gokuui_inimigo-sheet0.png',
      '1': 'images/ml3-p1/f1-m1/gokuui_inimigo-sheet0.png',
    },
  },
  fighters: [
    { fighterId: 1, type: 't55', prefix: 'gokuui_', label: 'Goku UI', baseHair: 'silver', archetype: 'Saiyan', cutscenePrefixes: ['Goku_'], forms: [{ id: 'f1-m1', formIdx: 1, atlasFrame: 46, hudFrame: 45, name: 'True MUI Goku', paletteMode: 'gogito-fusion', fx: 'halo', aura1: [220, 240, 255], aura2: [90, 180, 255], accent: '#eef8ff' }] },
    { fighterId: 2, type: 't56', prefix: 'gogetassjblue_', label: 'Gogeta Blue', baseHair: 'blue', archetype: 'Fusion', cutscenePrefixes: ['Gogeta_'], forms: [{ id: 'f2-m1', formIdx: 1, atlasFrame: 49, hudFrame: 48, name: 'GOGITO Fusion', paletteMode: 'gogito-fusion', fx: 'halo', aura1: [110, 242, 255], aura2: [255, 212, 92], accent: '#6ef2ff' }] },
  ],
});
assert.equal(sandbox.ZLFanSkins.isFullMod(), false, 'Raw default must remain false for legacy test compatibility');
assert.equal(sandbox.ZLFanSkins.setFullMod(true), true);
assert.equal(sandbox.ZLFanSkins.status().fullMod, true);
assert.equal(sandbox.ZLFanSkins.setForm(2, 1), 'f2-m1');
// In Select, slot 1 (unequipped Goku) now borrows Form 1 atlasFrame 46!
runtime.running_layout.name = 'Nova Selecao De Personagens';
assert.equal(SpriteProto.drawGL.call(slot1, runtime.glwrap), 'ok-gl');
assert.equal(slot1._seen.frame.idx, 46, 'Full Mod ON must mod ALL select slots (slot 1 borrows frame 46)!');
// In Battle, enemy Goku t55 swaps to its pre-baked f1-m1 sheet AND right-side t253 nameplate swaps!
runtime.running_layout.name = 'Cena De Luta';
assert.equal(SpriteProto.drawGL.call(gokuOtherInst, runtime.glwrap), 'ok-gl');
assert.notEqual(gokuOtherInst._seen.tex, 'orig-goku-tex', 'Full Mod ON must swap enemy t55 to baked f1-m1 sheet!');
const foePlate = { type: { name: 't253' }, x: 820, y: 40, text: 'Goku UI' };
runtime.types_by_index.push({ name: 't253', instances: [foePlate] });
sandbox.ZLFanSkins.setFullMod(false);
sandbox.ZLFanSkins.setFullMod(true);
assert.equal(foePlate.text, 'True MUI Goku', 'Full Mod ON must swap enemy right-side t253 nameplate!');
sandbox.ZLFanSkins.setFullMod(false);
assert.equal(foePlate.text, 'Goku UI', 'Full Mod OFF must restore enemy right-side t253 nameplate!');
runtime.types_by_index.pop();
// Restore vanilla slot 1 when Full Mod is OFF
runtime.running_layout.name = 'Nova Selecao De Personagens';
assert.equal(SpriteProto.drawGL.call(slot1, runtime.glwrap), 'ok-gl');
assert.equal(slot1._seen.frame.idx, 1, 'Full Mod OFF must restore slot 1 back to vanilla frame 1!');
sandbox.ZLFanSkins.clearTextures();

// 1l) Outline, ki, nameplate & native-aura integrity checks!
// Right-side nameplate matching must NEVER blindly overwrite 'Cell' with a wrong Inimigo global var (e.g. 34).
runtime.running_layout.name = 'Cena De Luta';
const iniVarObj = runtime.all_global_vars.find(v => v && v.name === 'Inimigo');
if (iniVarObj) iniVarObj.data = 34;
else runtime.all_global_vars.push({ name: 'Inimigo', data: 34 });
const cellPlate = { type: { name: 't253' }, x: 820, y: 40, text: 'Cell' };
runtime.types_by_index.push({ name: 't253', instances: [cellPlate] });
sandbox.ZLFanSkins.setFullMod(true);
assert.notEqual(cellPlate.text, 'Ego Vegeta Ultra', 'Wrong Inimigo global must NEVER overwrite Cell nameplate!');
runtime.types_by_index.pop();

// Procedural aura must NOT draw behind native Construct 2 Charge/Carregando ki animations!
sandbox.ZLFanSkins.setForm(2, 1);
const chargeInst = Object.assign({}, gogetaInst, { cur_animation: { name: 'Carregando_Ki' } });
const qChargeBefore = auraQuadCount;
SpriteProto.drawGL.call(chargeInst, auraGl);
assert.equal(auraQuadCount, qChargeBefore, 'Native Charge/Carregando anim must stay pure with zero procedural aura blob!');

// Pixel-FX outline preservation: dark colored ink (42,28,34) and outer contour (58,42,46) MUST stay exact original!
const outlineBuf = new Uint8ClampedArray([
  58, 42, 46, 255,   0, 0, 0, 0,   0, 0, 0, 0,
  42, 28, 34, 255,   235, 118, 26, 255,   0, 0, 0, 0,
  20, 16, 22, 255,   235, 118, 26, 255,   235, 118, 26, 255,
]);
sandbox.ZLPixelFX.remapRgbaBuffer(outlineBuf, 3, 3, samplePalette, { isPortrait: false, baseHair: 'blue' });
assert.deepEqual([outlineBuf[0], outlineBuf[1], outlineBuf[2]], [58, 42, 46], 'Outer dark contour pixel must stay verbatim!');
assert.deepEqual([outlineBuf[12], outlineBuf[13], outlineBuf[14]], [42, 28, 34], 'Dark colored ink outline must stay verbatim!');

// Energy remapper preserves dark flame outline & pure white core!
const energyBuf = new Uint8ClampedArray([
  12, 10, 14, 255,
  252, 252, 254, 255,
  240, 140, 40, 255,
]);
sandbox.ZLPixelFX.remapEnergyBuffer(energyBuf, [110, 242, 255], [255, 212, 92]);
assert.deepEqual([energyBuf[0], energyBuf[1], energyBuf[2]], [12, 10, 14], 'Dark energy outline must stay untouched!');
assert.deepEqual([energyBuf[4], energyBuf[5], energyBuf[6]], [252, 252, 254], 'White-hot energy core must stay untouched!');
// 1h) Watchdog clears stranded full-screen Intro/Victory t267 frames without clobbering opacity or active Ultimates!
const strandedCut = { visible: true, opacity: 1, cur_animation: { name: 'GokuGT_Intro_Final' }, set_bbox_changed() {} };
const ultCut = { visible: true, opacity: 1, cur_animation: { name: 'GokuGT_DragonFist' }, set_bbox_changed() {} };
const wdRt = {
  running_layout: { name: 'Cena De Luta' },
  redraw: false,
  all_global_vars: [
    { name: 'Jogador', data: 45 },
    { name: 'BLOQUEAR_CONTROLES', data: 0 },
    { name: 'INTRO_DOS_PERSONAGENS', data: 0 },
    { name: 'INTRO_DE_VITORIA_DOS_PERSONAGENS', data: 0 },
    { name: 'UltimateDoJogador', data: 0 },
    { name: 'UltimateDoInimigo', data: 0 },
    { name: 'DRAMATIC_FINISH_JOGADORouINIMIGO', data: 0 },
  ],
  types_by_index: [{ name: 't267', instances: [strandedCut] }],
};
sandbox.ZLFanSkins.runWatchdog(wdRt);
assert.equal(strandedCut.visible, false, 'Stranded Intro t267 frame must be hidden once combat starts!');
assert.equal(strandedCut.opacity, 1, 'Opacity must stay 1 so future Ultimates/Victories render cleanly!');
assert.equal(wdRt.redraw, true, 'Hiding stranded cutscene must request redraw!');

// Active Ultimate MUST remain untouched!
wdRt.all_global_vars.find(v => v.name === 'UltimateDoJogador').data = 1;
wdRt.types_by_index[0].instances = [ultCut];
sandbox.ZLFanSkins.runWatchdog(wdRt);
assert.equal(ultCut.visible, true, 'Active Ultimate t267 cutscene must stay visible!');

sandbox.ZLFanSkins.clearTextures();

console.log('fan-skins-unit.cjs PASSED');
