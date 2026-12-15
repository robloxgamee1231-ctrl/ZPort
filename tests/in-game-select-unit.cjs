const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

const frames = Array.from({ length: 70 }, (_, i) => ({ frameIdx: i }));
const page0 = [0, 6, 7, 36, 1, 45, 5, 40];
const xs = [294.1, 365.1, 436.1, 507.1, 578.1, 648.1, 719.1, 790.1];
const slots = xs.map((x, i) => ({
  type: { name: 't240', animations: [{ name: 'Default', frames }, { name: 'JogadorSelecionado', frames }] },
  x,
  y: 510,
  width: 68.9,
  opacity: 1,
  visible: true,
  cur_frame: page0[i],
  curFrame: frames[page0[i]],
  cur_animation: { name: 'Default', frames },
  set_bbox_changed() {},
  update_bbox() { this.bbox = { left: this.x - 34, right: this.x + 34, top: this.y - 42, bottom: this.y + 42 }; },
  contains_pt(px, py) { return Math.abs(px - this.x) <= 34 && Math.abs(py - this.y) <= 42; }
}));
const selectorBox = { x: 294.5, y: 509.6, width: 62.4, visible: true, opacity: 1, set_bbox_changed() {} };
const pageCtrl = { width: 622.2, instance_vars: [0, 0] };
const readyBtn = { visible: false, opacity: 0 };
const leftArrowInst = { x: 215, y: 513, update_bbox() { this.bbox = { left: 189, right: 241, top: 487, bottom: 539 }; }, contains_pt(px, py) { return Math.abs(px - 215) <= 28 && Math.abs(py - 513) <= 28; } };
const rightArrowInst = { x: 871, y: 513, update_bbox() { this.bbox = { left: 845, right: 897, top: 487, bottom: 539 }; }, contains_pt(px, py) { return Math.abs(px - 871) <= 28 && Math.abs(py - 513) <= 28; } };
const p1Preview = { x: 235, visible: true, opacity: 1, cur_animation: { name: 'GokuUi' }, cur_frame: 0, curFrame: null };
const p2Preview = { x: 848, visible: true, opacity: 1, cur_animation: { name: 'Piccolo' }, cur_frame: 0, curFrame: null };
const t236Anims = ['GokuUi', 'GogetaBlue', 'VegettoBlue', 'Freeza', 'Cooler', 'BrolyZ', 'GohanBeast', 'GokuSsj', 'GokuBlackRose', 'MiraiTrunks', 'Jiren', 'GokuGT', 'Piccolo', 'Cell', 'VegetaEgo', 'BardockSSJ', 'Janemba', 'KidBuu']
  .map(name => ({ name, frames: [{ anim: name }] }));

const drawnFrames = [];
function Sprite() {}
Sprite.prototype.Instance = function () {};
Sprite.prototype.Instance.prototype.drawGL = function () { drawnFrames.push(this.curFrame.frameIdx); };
Sprite.prototype.Instance.prototype.draw = function () { drawnFrames.push(this.curFrame.frameIdx); };

const runtime = {
  running_layout: {
    name: 'Nova Selecao De Personagens',
    layers: [
      {},
      { canvasToLayer: (cx, cy, isX) => isX ? cx : cy }
    ]
  },
  canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1084, height: 580 }) },
  all_global_vars: [{ name: 'Jogador', data: 1 }, { name: 'BLOQUEAR_CONTROLES', data: 1 }],
  redraw: false,
  types_by_index: [
    { name: 't240', instances: slots },
    { name: 't229', instances: [leftArrowInst, rightArrowInst] },
    { name: 't231', instances: [selectorBox] },
    { name: 't230', instances: [pageCtrl] },
    { name: 't239', instances: [readyBtn] },
    { name: 't236', instances: [p1Preview, p2Preview], animations: t236Anims }
  ]
};
for (const s of slots) s.runtime = runtime;

let selected = 'original';
const presets = {
  gogito: { id: 'gogito', name: 'GOGITO', fighterId: 2, speed: 1.4, jump: 1.18, badge: '#6ef2ff' },
  lol: { id: 'lol', name: 'Lol', fighterId: 3, speed: 1, jump: 1 },
  ndx: { id: 'ndx', name: 'Ndx', fighterId: 2, speed: 1, jump: 1 },
  'ue-vegito': { id: 'ue-vegito', name: 'Ultra Ego Vegito', fighterId: 3, speed: 1.18, jump: 1.08 },
  'ue-gogeta': { id: 'ue-gogeta', name: 'Ultra Ego Gogeta', fighterId: 2, speed: 1.22, jump: 1.1 },
  'black-frieza': { id: 'black-frieza', name: 'Black Frieza', fighterId: 35, speed: 1.28, jump: 1.14 },
  'golden-cooler': { id: 'golden-cooler', name: 'Golden Cooler', fighterId: 41, speed: 1.16, jump: 1.06 },
  'shadow-ui-goku': { id: 'shadow-ui-goku', name: 'Shadow UI Goku', fighterId: 1, speed: 1.32, jump: 1.16 },
  'ssj5-goku': { id: 'ssj5-goku', name: 'SSJ5 Goku', fighterId: 45, speed: 1.24, jump: 1.12 },
  'broly-ssj4-berserk': { id: 'broly-ssj4-berserk', name: 'Broly Berserk', fighterId: 9, speed: 1.14, jump: 1.1 },
  'xeno-goku-black': { id: 'xeno-goku-black', name: 'Xeno Goku Black', fighterId: 19, speed: 1.26, jump: 1.12 },
  'gohan-beast-max': { id: 'gohan-beast-max', name: 'Gohan Beast Max', fighterId: 15, speed: 1.25, jump: 1.14 },
  'kaioken-100': { id: 'kaioken-100', name: 'Kaioken ×100 Goku', fighterId: 18, speed: 1.35, jump: 1.16 },
  'void-jiren': { id: 'void-jiren', name: 'Void Jiren', fighterId: 22, speed: 1.18, jump: 1.12 },
  'shadow-trunks': { id: 'shadow-trunks', name: 'Shadow Trunks', fighterId: 20, speed: 1.28, jump: 1.14 },
  'golden-frieza': { id: 'golden-frieza', name: 'Golden Frieza', fighterId: 35, speed: 1.26, jump: 1.12 },
  'ego-vegeta-ultra': { id: 'ego-vegeta-ultra', name: 'Ego Vegeta Ultra', fighterId: 34, speed: 1.24, jump: 1.10 },
  'orange-piccolo': { id: 'orange-piccolo', name: 'Orange Piccolo', fighterId: 28, speed: 1.14, jump: 1.08 },
  'cell-max': { id: 'cell-max', name: 'Cell Max', fighterId: 32, speed: 1.12, jump: 1.06 },
  'masked-goku-black': { id: 'masked-goku-black', name: 'Masked Goku Black', fighterId: 19, speed: 1.30, jump: 1.14 },
  'true-mui-goku': { id: 'true-mui-goku', name: 'True MUI Goku', fighterId: 1, speed: 1.38, jump: 1.18 },
  'ssj3-bardock': { id: 'ssj3-bardock', name: 'SSJ3 Bardock', fighterId: 14, speed: 1.24, jump: 1.12 },
  'janemba-black': { id: 'janemba-black', name: 'Black Janemba', fighterId: 24, speed: 1.26, jump: 1.16 },
  'god-kid-buu': { id: 'god-kid-buu', name: 'God Kid Buu', fighterId: 33, speed: 1.34, jump: 1.18 }
};
const store = new Map();
const createdTags = [];
const pillEl = { hidden: true, style: {}, textContent: '', setAttribute() {} };
const parentSelectEl = { value: 'original' };
let parentHelpId = '';
const window = {
  parent: {
    document: { getElementById: id => id === 'fan-skin' ? parentSelectEl : null },
    ZLUpdateModHelp: id => { parentHelpId = id; }
  },
  cr: { plugins_: { Sprite } },
  cr_getC2Runtime: () => runtime,
  localStorage: { getItem: k => store.get(k) || null, setItem: (k, v) => store.set(k, v) },
  ZLFanSkins: {
    PRESETS: presets,
    set(id) { selected = id; },
    status: () => ({ selected })
  },
  addEventListener() {}
};

vm.runInNewContext(fs.readFileSync('in-game-select.js', 'utf8'), {
  window,
  cr: window.cr,
  document: {
    body: { appendChild() {} },
    createElement: tag => { createdTags.push(tag); return pillEl; },
    getElementById: () => null
  },
  Map, Object, Array, Math, Number, Date, console
});

const api = window.ZLInGameSelect;
// Zero DOM buttons/bars/images created!
api.refresh();
assert.equal(createdTags.includes('button'), false);
assert.equal(createdTags.includes('img'), false);

// 1) Page 0 -> click native Left '<' arrow (215, 513) -> wraps to MODS 3/3 (frames 62..69)
assert.equal(api.handlePoint(215, 513), true);
assert.equal(api.getPage(), 8);
assert.deepEqual(slots.map(s => s.cur_frame), [62, 63, 64, 65, 66, 67, 68, 69]);
assert.equal(slots.every(s => s.visible), true);

// Click slot 1 on MODS 3/3 (Orange Piccolo, frame 63) -> Jogador=28, preview Piccolo
assert.equal(api.handlePoint(xs[1], 510), true);
assert.equal(selected, 'orange-piccolo');
assert.equal(runtime.all_global_vars[0].data, 28);
assert.equal(p1Preview.cur_animation.name, 'Piccolo');

// Click Right '>' from MODS 3/3 -> wraps cleanly to Page 0, then Tab -> MODS 1/3 (46..53)
assert.equal(api.handlePoint(871, 513), true);
assert.equal(api.getPage(), null);
assert.equal(api.handleKey('Tab'), true);
assert.equal(api.getPage(), 6);
assert.deepEqual(slots.map(s => s.cur_frame), [46, 47, 48, 49, 50, 51, 52, 53]);
assert.equal(slots.every(s => s.visible), true);

// drawGL hook draws real native frame 46 for slot 0 and restores safely
drawnFrames.length = 0;
Sprite.prototype.Instance.prototype.drawGL.call(slots[0], {});
assert.equal(drawnFrames[0], 46);

// 2) Click slot 0 (GOGITO) -> equips gogito, sets Jogador=2, updates P1 preview & selector box
assert.equal(api.handlePoint(xs[0], 510), true);
assert.equal(selected, 'gogito');
assert.equal(runtime.all_global_vars[0].data, 2);
assert.equal(p1Preview.cur_animation.name, 'GogetaBlue');
assert.equal(p2Preview.cur_animation.name, 'Piccolo'); // P2 preview untouched
assert.equal(selectorBox.x, xs[0]);
assert.equal(slots[0].cur_animation.name, 'JogadorSelecionado');
assert.equal(readyBtn.visible, true);
assert.equal(runtime.all_global_vars[1].data, 0); // BLOQUEAR_CONTROLES unlocked

// Click GOGITO again -> swaps to Vegito Blue (3)
assert.equal(api.handlePoint(xs[0], 510), true);
assert.equal(runtime.all_global_vars[0].data, 3);
assert.equal(p1Preview.cur_animation.name, 'VegettoBlue');

// 3) Click slot 5 (Black Frieza) -> equips black-frieza, Jogador=35, preview Freeza
assert.equal(api.handlePoint(xs[5], 510), true);
assert.equal(selected, 'black-frieza');
assert.equal(runtime.all_global_vars[0].data, 35);
assert.equal(p1Preview.cur_animation.name, 'Freeza');

// 4) Right '>' arrow (871, 513) -> MODS 2/3 (all 8 slots: frames 54..61)
assert.equal(api.handlePoint(871, 513), true);
assert.equal(api.getPage(), 7);
assert.deepEqual(slots.map(s => s.cur_frame), [54, 55, 56, 57, 58, 59, 60, 61]);
assert.equal(slots.every(s => s.visible), true);

// Click slot 6 (Shadow Trunks) -> Jogador=20, preview MiraiTrunks
assert.equal(api.handlePoint(xs[6], 510), true);
assert.equal(selected, 'shadow-trunks');
assert.equal(runtime.all_global_vars[0].data, 20);
assert.equal(p1Preview.cur_animation.name, 'MiraiTrunks');

// 4b) Right '>' arrow -> MODS 3/3 (all 8 slots: frames 62..69), click slot 7 (God Kid Buu, frame 69)
assert.equal(api.handlePoint(871, 513), true);
assert.equal(api.getPage(), 8);
assert.equal(api.handlePoint(xs[7], 510), true);
assert.equal(selected, 'god-kid-buu');
assert.equal(runtime.all_global_vars[0].data, 33);
assert.equal(p1Preview.cur_animation.name, 'KidBuu');

// 5) Right '>' arrow -> wraps back cleanly to native Page 0
assert.equal(api.handlePoint(871, 513), true);
assert.equal(api.getPage(), null);
assert.deepEqual(slots.map(s => s.cur_frame), page0);
assert.equal(pageCtrl.instance_vars[1], 0);
assert.equal(parentSelectEl.value, 'god-kid-buu'); // synced with Character Select pick!
assert.equal(parentHelpId, 'god-kid-buu');

// 6) Clicking a normal opponent/native fighter AFTER picking a mod in-game PRESERVES the mod!
assert.equal(api.handlePoint(xs[0], 510), false);
assert.equal(selected, 'god-kid-buu');

// 6b) Re-asserts picked mod's base Jogador ID if Construct 2's t230 reset event clears Jogador to 0
runtime.all_global_vars[0].data = 0;
api.refresh();
assert.equal(runtime.all_global_vars[0].data, 33);

// 6c) Explicitly switching #fan-skin back to 'original' releases our lock cleanly
selected = 'original';
api.refresh();
runtime.all_global_vars[0].data = 0;
api.refresh();
assert.equal(runtime.all_global_vars[0].data, 0);

// 6d) Sidebar-picked mod stays active when clicking its matching base fighter tile (Gogeta 2 / Vegito 3 for Gogito, Frieza 35 for Black Frieza)
selected = 'gogito';
slots[0].cur_frame = 2; // Gogeta Blue
assert.equal(api.handlePoint(xs[0], 510), false);
assert.equal(selected, 'gogito');
slots[0].cur_frame = 3; // Vegito Blue
assert.equal(api.handlePoint(xs[0], 510), false);
assert.equal(selected, 'gogito');
selected = 'black-frieza';
slots[0].cur_frame = 35; // Frieza
assert.equal(api.handlePoint(xs[0], 510), false);
assert.equal(selected, 'black-frieza');
// Clicking an UNRELATED fighter while Jogador === 0 and no in-game mod lock clears back to 'original'
slots[0].cur_frame = 1; // Goku UI (does not match Black Frieza)
assert.equal(api.handlePoint(xs[0], 510), false);
assert.equal(selected, 'original');
assert.equal(parentSelectEl.value, 'original');
slots[0].cur_frame = 0;

// 7) Entering Page 5 fills the 2 original empty slots (6 & 7) with Gogito (46) & Lol (47)
const p5 = [34, 33, 39, 37, 35, 41, 41, 41];
slots.forEach((s, i) => { s.cur_frame = p5[i]; s.visible = i < 6; });
api.refresh();
assert.equal(slots[6].visible, true);
assert.equal(slots[6].cur_frame, 46);
assert.equal(slots[7].visible, true);
assert.equal(slots[7].cur_frame, 47);

// 8) Clicking slot 6 on Page 5 picks Gogito directly!
assert.equal(api.handlePoint(xs[6], 510), true);
assert.equal(selected, 'gogito');
assert.equal(runtime.all_global_vars[0].data, 2);

// 9) Jogador safety clamp prevents entering battle with raw frame index 46..60
runtime.all_global_vars[0].data = 51; // Black Frieza frame
api.refresh();
assert.equal(runtime.all_global_vars[0].data, 35);

// 10) Left arrow from MODS 1/2 returns cleanly to native Page 5
api.handlePoint(871, 513); // Page 5 -> MODS 1/2
assert.equal(api.getPage(), 6);
assert.equal(api.handlePoint(215, 513), true);
assert.equal(api.getPage(), null);
assert.equal(pageCtrl.instance_vars[1], 5);
assert.equal(slots[0].cur_frame, 34);
assert.equal(slots[6].cur_frame, 46);

// 11) Matching pointerup / mouseup / click near the intercepted arrow are swallowed,
//     while a quick click on Start (77, 515) is NOT swallowed!
let blocked = 0;
const makeEvt = (type, clientX, clientY) => ({
  type, clientX, clientY,
  preventDefault() { blocked++; },
  stopPropagation() {},
  stopImmediatePropagation() {}
});
api.onPointerEvent(makeEvt('pointerdown', 871, 513)); // Page 5 -> MODS 1/2
api.onPointerEvent(makeEvt('pointerup', 871, 513));
api.onPointerEvent(makeEvt('mouseup', 871, 513));
api.onPointerEvent(makeEvt('click', 871, 513));
assert.equal(blocked, 4);
api.onPointerEvent(makeEvt('click', 77, 515)); // Start button far away must pass through!
assert.equal(blocked, 4);

// 11b) DPR backing-store auto-detection works accurately at 2x resolution
runtime.canvas.width = 2168;
runtime.canvas.height = 1160;
runtime.running_layout.layers[1].layerToCanvas = (lx) => lx * 2;
runtime.running_layout.layers[1].canvasToLayer = (cx, cy, isX) => (isX ? cx : cy) / 2;
api.onPointerEvent(makeEvt('pointerdown', 215, 513)); // Left arrow -> back to Page 5
assert.equal(api.getPage(), null);
runtime.canvas.width = 1084;
runtime.canvas.height = 580;
runtime.running_layout.layers[1].layerToCanvas = undefined;
runtime.running_layout.layers[1].canvasToLayer = (cx, cy, isX) => isX ? cx : cy;
api.handlePoint(871, 513); // Page 5 -> MODS 1/2

// 12) Keyboard navigation on MODS 1/2 picks a fighter via ArrowRight + Enter
api.handleKey('ArrowRight'); // moves slot 0 -> 1 (Lol)
api.handleKey('Enter');
assert.equal(selected, 'lol');
assert.equal(runtime.all_global_vars[0].data, 3);

// 13) setModPage(8) opens MODS 3/3 cleanly and exposes frames 62..69
assert.equal(api.setModPage(8), 8);
assert.equal(api.getPage(), 8);
assert.equal(slots[7].cur_frame, 69);

console.log('Native t240 Character Select integration, mod preservation on CPU/base clicks, parent dropdown sync, t230 Jogador lock, DPR hit-testing, position-aware tap swallow, frames 46..69, setModPage(8), keyboard paging, preview/cursor sync, Gogito A/B swap, and Jogador clamp checks passed');
