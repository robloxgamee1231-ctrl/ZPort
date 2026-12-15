const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

let fakeNow = 10000;
const drawOps = [];
const mockCtx = {
  imageSmoothingEnabled: true,
  globalAlpha: 1,
  fillStyle: '#000',
  strokeStyle: '#000',
  lineWidth: 1,
  font: '',
  clearRect() { drawOps.push('clear'); },
  fillRect() { drawOps.push('rect'); },
  fillText(t) { drawOps.push('text:' + t); },
  drawImage() { drawOps.push('img'); },
  save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {},
  stroke() {}, fill() {}, ellipse() {}, arc() {}
};

const fxCanvas = {
  id: 'zl-fx-canvas',
  width: 0, height: 0,
  style: {},
  setAttribute() {},
  getContext: () => mockCtx
};
const c2Canvas = {
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 1084, height: 580 }),
  addEventListener() {}
};
const parent = { appendChild() {} };

const player = {
  type: { name: 't56' }, x: 300, y: 420,
  cur_animation: { name: 'Idle' },
  layer: { layerToCanvas: (x, y, isX) => isX ? x * 0.6 : y * 0.6 }
};
const enemy = {
  type: { name: 't20', instvar_names: ['Vida'] },
  x: 700, y: 420,
  instance_vars: [1000],
  set_bbox_changed() {}
};
const cutsceneInst = {
  type: { name: 't267' },
  cur_animation: { name: 'GogetaBlue_Pt1' },
  curFrame: { texture_file: 'images/cutscenes_sprite-sheet0.png', texture_img: { naturalWidth: 64, naturalHeight: 64 }, pixelformat: 0 },
  curWebGLTexture: 'orig-cutscene-tex',
  runtime: null
};
const gVars = [
  { name: 'Jogador', data: 2 },
  { name: 'ContadorDeHits', data: 0 },
  { name: 'Kamehameha_Dano', data: 100 },
  { name: 'EsferaDeKiGigante_Dano', data: 200 },
  { name: 'INTRO_DOS_PERSONAGENS', data: 0 },
  { name: 'UltimateDoJogador', data: 0 },
  { name: 'INTRO_DE_VITORIA_DOS_PERSONAGENS', data: 0 }
];
const runtime = {
  running_layout: { name: 'Menu Inicial', width: 1708 },
  canvas: c2Canvas,
  timescale: 1,
  linearSampling: false,
  redraw: false,
  all_global_vars: gVars,
  types_by_index: [
    { name: 't403', instances: [player] },
    { name: 't404', instances: [enemy] },
    { name: 't267', instances: [cutsceneInst] }
  ]
};
cutsceneInst.runtime = runtime;

const drawnTextures = [];
function Sprite() {}
Sprite.prototype.Instance = function () {};
Sprite.prototype.Instance.prototype.drawGL = function () { drawnTextures.push(this.curWebGLTexture); };
Sprite.prototype.Instance.prototype.draw = function () {};

const glw = { loadTexture: () => 'recolored-t267-tex', deleteTexture() {} };
const playedSounds = [];
function FakeAudio(src) { this.src = src; this.volume = 1; }
FakeAudio.prototype.play = function () { playedSounds.push(this.src); return Promise.resolve(); };
function FakeImage() {}

let active = {
  selected: 'gogito',
  profile: { id: 'gogito', name: 'GOGITO', types: ['t56', 't57'], speed: 1.4, jump: 1.18, badge: '#6ef2ff' }
};
const window = {
  cr: { plugins_: { Sprite } },
  cr_getC2Runtime: () => runtime,
  ZLFanSkins: { status: () => active },
  addEventListener() {}
};
vm.runInNewContext(fs.readFileSync('mod-cinematics.js', 'utf8'), {
  window,
  cr: window.cr,
  Audio: FakeAudio,
  Image: FakeImage,
  document: {
    body: parent,
    getElementById: id => id === 'c2canvas' ? c2Canvas : (id === 'c2canvasdiv' ? parent : null),
    createElement: tag => tag === 'canvas' ? { ...fxCanvas, style: {}, getContext: () => mockCtx } : {}
  },
  Date: { now: () => fakeNow },
  Map, Math, Number, String, Array, Object, Promise, console
});

const api = window.ZLModCinematics;
assert.equal(Object.keys(api.CINEMATICS).length, 15);
for (const [id, c] of Object.entries(api.CINEMATICS)) {
  assert.ok(c.introName && c.introStyle && c.introQuote, `${id} missing intro`);
  assert.ok(c.ultName && c.ultStyle && c.ultHits >= 5 && c.ultDmgMult > 1 && c.ultPush >= 100, `${id} missing ult`);
  assert.ok(c.winQuote && c.t267Filter && c.introSound && c.ultSound && c.winSound, `${id} missing victory/audio/filter`);
}

// 1) Entering Cena De Luta auto-plays fighter's STILL intro box ONLY — zero motion, zero extra effects!
runtime.running_layout.name = 'Cena De Luta';
let strokeCount = 0;
let ellipseCount = 0;
mockCtx.stroke = () => { strokeCount++; };
mockCtx.ellipse = () => { ellipseCount++; };
api.tick();
assert.equal(api.getState().kind, 'intro');
assert.ok(playedSounds.includes('media/gogetafusiondancesound.ogg'));
assert.ok(drawOps.some(op => op.includes('FUSION BORN')));
assert.equal(strokeCount, 0); // no lightning/slash strokes during intro
assert.equal(ellipseCount, 0); // no shockwave rings during intro
assert.equal(fxCanvas.style.transform || '', ''); // no shake/transform during intro
const frame1Ops = drawOps.slice();
// Advance mid-way through intro -> exact same stationary box, zero slide/fade/shake!
drawOps.length = 0;
fakeNow += 1200;
api.tick();
assert.deepEqual(drawOps, frame1Ops);
assert.equal(strokeCount, 0);
assert.equal(ellipseCount, 0);

// Finish intro
fakeNow += 1500;
api.tick();
assert.equal(api.getState(), null);

// 2) Ultimate [E]: cut-in slow-mo, UltimateDoJogador=1, burst cannot interrupt, impact knockback/HP/hits/swap!
assert.equal(api.handleKeyDown('KeyE'), true);
assert.equal(api.getState().kind, 'ultimate');
assert.equal(runtime.timescale, 0.22);
assert.equal(gVars[5].data, 1); // UltimateDoJogador
assert.equal(api.getUltBonus(), 1.65);
assert.equal(api.triggerBurst(), false); // must NOT interrupt active Ultimate!
assert.equal(api.handleKeyDown('KeyE'), false); // cooldown enforced

// Cut-in phase renders portrait banner
drawOps.length = 0;
fakeNow += 200;
api.tick();
assert.ok(drawOps.some(op => op.includes('STARDUST FINAL KAMEHAMEHA')));
assert.equal(runtime.timescale, 0.22);

// Advance past impact threshold -> restores timescale, pushes enemy, lowers HP, adds hits, swaps Gogito 2 -> 3!
const startEnemyX = enemy.x;
fakeNow += 1400;
api.tick();
assert.equal(runtime.timescale, 1);
assert.equal(gVars[1].data, 12); // ContadorDeHits +12
assert.equal(gVars[0].data, 3); // Gogito fusion swap 2 -> 3
assert.equal(enemy.x, startEnemyX + 165);
assert.equal(enemy.instance_vars[0], 720); // HP drained cleanly

// End Ultimate -> clears UltimateDoJogador & restores getUltBonus() = 1
fakeNow += 600;
api.tick();
assert.equal(api.getState(), null);
assert.equal(gVars[5].data, 0);
assert.equal(api.getUltBonus(), 1);

// 3) Real-time t267 cutscene recoloring swaps WebGL texture ONLY on matching fighter animations
assert.equal(api.matchesCutsceneAnim('gogito', 'GogetaBlue_Pt1'), true);
assert.equal(api.matchesCutsceneAnim('gogito', 'VegettoBlue_Intro_Pt1'), true);
assert.equal(api.matchesCutsceneAnim('black-frieza', 'Freeza_Intro_Pt1'), true);
assert.equal(api.matchesCutsceneAnim('black-frieza', 'GogetaBlue_Pt1'), false);
drawnTextures.length = 0;
Sprite.prototype.Instance.prototype.drawGL.call(cutsceneInst, glw);
assert.equal(drawnTextures[0], 'recolored-t267-tex');
assert.equal(cutsceneInst.curWebGLTexture, 'orig-cutscene-tex'); // cleanly restored!
// Unrelated cutscene animation stays completely untouched
cutsceneInst.cur_animation.name = 'Piccolo_Intro_Pt1';
drawnTextures.length = 0;
Sprite.prototype.Instance.prototype.drawGL.call(cutsceneInst, glw);
assert.equal(drawnTextures[0], 'orig-cutscene-tex');

// 4) Victory finisher [V] + native INTRO_DE_VITORIA flag
assert.equal(api.handleKeyDown('KeyV'), true);
assert.equal(api.getState().kind, 'victory');
drawOps.length = 0;
api.tick();
assert.ok(drawOps.some(op => op.includes('VICTORY — GOGITO')));

// 5) WebGL upload failure on t267 falls back gracefully to base texture instead of crashing!
cutsceneInst.cur_animation.name = 'GogetaBlue_Pt2';
cutsceneInst.curFrame = { texture_file: 'images/cutscene-fail.png', texture_img: { naturalWidth: 64, naturalHeight: 64, complete: true }, pixelformat: 0 };
const failGlw = { loadTexture: () => { throw new Error('WebGL OOM'); } };
drawnTextures.length = 0;
Sprite.prototype.Instance.prototype.drawGL.call(cutsceneInst, failGlw);
assert.equal(drawnTextures[0], 'orig-cutscene-tex');

// 6) Leaving battle cleans up state & resets timescale
runtime.running_layout.name = 'Menu Inicial';
api.tick();
assert.equal(api.getState(), null);
assert.equal(runtime.timescale, 1);

console.log('Custom cinematics (all 15 fighters), Start Intro, Ultimate cut-in/hitstop/impact/knockback/Gogito swap, t267 cutscene recolor + fallback, Victory finisher, and burst guard checks passed');
