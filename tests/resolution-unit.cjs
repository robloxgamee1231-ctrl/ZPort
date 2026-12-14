const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync('resolution.js', 'utf8');

function setup(mode, filterValue = null, screenDpr = 1, rectWidth = 936, rectHeight = 501) {
  function Runtime() {}
  Runtime.prototype.setSize = function (w, h, force) { this.received = [w, h, force]; return 23; };
  function FakeGL() {}
  FakeGL.prototype.TEXTURE_2D = 0x0DE1;
  FakeGL.prototype.TEXTURE_MAG_FILTER = 0x2800;
  FakeGL.prototype.TEXTURE_MIN_FILTER = 0x2801;
  FakeGL.prototype.LINEAR = 0x2601;
  FakeGL.prototype.NEAREST = 0x2600;
  FakeGL.prototype.texParameteri = function (t, p, v) { this.last = [t, p, v]; };
  function FakeCanvas() {}
  FakeCanvas.prototype.getContext = function (type, attrs) { return { type, attrs }; };
  const classes = new Set();
  const canvas = {
    width: 1920,
    height: 1027,
    classList: { toggle(cls, on) { if (on) classes.add(cls); else classes.delete(cls); } },
    getBoundingClientRect: () => ({ width: rectWidth, height: rectHeight })
  };
  const store = { ZLegendsResolution: mode, ZLegendsFilter: filterValue };
  const localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const window = { devicePixelRatio: screenDpr, addEventListener() {} };
  const document = { getElementById: () => canvas };
  vm.runInNewContext(source, { cr: { runtime: Runtime }, localStorage, window, document, WebGLRenderingContext: FakeGL, HTMLCanvasElement: FakeCanvas });
  return { Runtime, FakeGL, FakeCanvas, classes, canvas, window, store };
}

// Default: hd + smooth + antialias + never pixelated
const Default = setup(null);
const def = new Default.Runtime();
def.original_width = 1084; def.original_height = 580; def.devicePixelRatio = 1; def.isRetina = false;
assert.equal(def.setSize(936, 720, true), 23);
assert.equal(def.devicePixelRatio, 1920 / 936);
assert.equal(def.isRetina, true);
assert.equal(def.wantFullscreenScalingQuality, true);
assert.equal(def.linearSampling, true);
assert.equal(Default.classes.has('pixelated'), false);
const ctxAttrs = new Default.FakeCanvas().getContext('webgl', { alpha: false }).attrs;
assert.equal(ctxAttrs.alpha, false);
assert.equal(ctxAttrs.antialias, true);
const defGl = new Default.FakeGL();
defGl.texParameteri(defGl.TEXTURE_2D, defGl.TEXTURE_MAG_FILTER, defGl.NEAREST);
assert.deepEqual(defGl.last, [defGl.TEXTURE_2D, defGl.TEXTURE_MAG_FILTER, defGl.LINEAR]);
defGl.texParameteri(defGl.TEXTURE_2D, defGl.TEXTURE_MIN_FILTER, defGl.NEAREST);
assert.deepEqual(defGl.last, [defGl.TEXTURE_2D, defGl.TEXTURE_MIN_FILTER, defGl.LINEAR]);

// HD on HiDPI/Retina scales up cleanly (up to 2560 wide)
const HdRetina = setup('hd', 'smooth', 2, 1200, 720);
const hdr = new HdRetina.Runtime();
hdr.original_width = 1084; hdr.original_height = 580; hdr.devicePixelRatio = 1;
hdr.setSize(1200, 720, true);
assert.equal(hdr.devicePixelRatio, 2400 / 1200);

// UHD / legacy qhd
const UHD = setup('qhd', 'crisp', 2, 1920, 1080);
const uhd = new UHD.Runtime();
uhd.original_width = 1084; uhd.original_height = 580; uhd.devicePixelRatio = 1;
uhd.setSize(1600, 900, true);
assert.equal(uhd.devicePixelRatio, 3200 / 1600);
assert.equal(uhd.linearSampling, false);
// Crisp must NOT set .pixelated when downscaling (1920 buffer inside 936 CSS box)
const CrispDown = setup('hd', 'crisp', 1, 936, 501);
assert.equal(CrispDown.classes.has('pixelated'), false);
// Crisp MAY set .pixelated when upscaling (1000 buffer inside 1920 CSS box)
const CrispUp = setup('balanced', 'crisp', 1, 1920, 1080);
CrispUp.canvas.width = 1084; CrispUp.canvas.height = 580;
const cu = new CrispUp.Runtime(); cu.original_width = 1084; cu.original_height = 580;
cu.setSize(1920, 1080, true);
assert.equal(CrispUp.classes.has('pixelated'), true);
const crispGl = new CrispDown.FakeGL();
crispGl.texParameteri(crispGl.TEXTURE_2D, crispGl.TEXTURE_MAG_FILTER, crispGl.LINEAR);
assert.deepEqual(crispGl.last, [crispGl.TEXTURE_2D, crispGl.TEXTURE_MAG_FILTER, crispGl.NEAREST]);
crispGl.texParameteri(crispGl.TEXTURE_2D, crispGl.TEXTURE_MIN_FILTER, crispGl.NEAREST);
assert.deepEqual(crispGl.last, [crispGl.TEXTURE_2D, crispGl.TEXTURE_MIN_FILTER, crispGl.LINEAR]);

// Retro sets both mag & min to NEAREST
const Retro = setup('balanced', 'retro', 1);
const retroGl = new Retro.FakeGL();
retroGl.texParameteri(retroGl.TEXTURE_2D, retroGl.TEXTURE_MIN_FILTER, retroGl.LINEAR);
assert.deepEqual(retroGl.last, [retroGl.TEXTURE_2D, retroGl.TEXTURE_MIN_FILTER, retroGl.NEAREST]);

// Auto floors at native 1084 and honors display DPR
const Auto = setup('auto', 'smooth', 1);
const auto = new Auto.Runtime();
auto.original_width = 1084; auto.original_height = 580; auto.devicePixelRatio = 1;
auto.setSize(936, 720, true);
assert.equal(auto.devicePixelRatio, 1084 / 936);

// Balanced leaves DPR and antialias untouched
const Low = setup('balanced', 'smooth', 1);
const lo = new Low.Runtime();
lo.original_width = 1084; lo.original_height = 580; lo.devicePixelRatio = 1; lo.isRetina = false;
lo.setSize(936, 720, true);
assert.equal(lo.devicePixelRatio, 1);
assert.equal(lo.isRetina, false);
const lowAttrs = new Low.FakeCanvas().getContext('webgl', { alpha: false }).attrs;
assert.equal(lowAttrs.alpha, false);
assert.equal(lowAttrs.antialias, undefined);

console.log('HD/UHD/Auto/Balanced, smooth/crisp/retro filters, downscale guard, and antialias checks passed');
