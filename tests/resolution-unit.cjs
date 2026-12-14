const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync('resolution.js', 'utf8');

function setup(mode, crispValue = null, screenDpr = 1) {
  function Runtime() {}
  Runtime.prototype.setSize = function (w, h, force) { this.received = [w, h, force]; return 23; };
  function FakeGL() {}
  FakeGL.prototype.TEXTURE_2D = 0x0DE1;
  FakeGL.prototype.TEXTURE_MAG_FILTER = 0x2800;
  FakeGL.prototype.TEXTURE_MIN_FILTER = 0x2801;
  FakeGL.prototype.LINEAR = 0x2601;
  FakeGL.prototype.NEAREST = 0x2600;
  FakeGL.prototype.texParameteri = function (t, p, v) { this.last = [t, p, v]; };
  const store = { ZLegendsResolution: mode, ZLegendsCrispPixels: crispValue };
  const localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const window = { devicePixelRatio: screenDpr };
  vm.runInNewContext(source, { cr: { runtime: Runtime }, localStorage, window, WebGLRenderingContext: FakeGL });
  return { Runtime, FakeGL, window, store };
}

const Default = setup(null);
const def = new Default.Runtime();
def.original_width = 1084; def.original_height = 580; def.devicePixelRatio = 1; def.isRetina = false;
assert.equal(def.setSize(936, 720, true), 23);
assert.equal(def.devicePixelRatio, 1920 / 936);
assert.equal(def.isRetina, true);
assert.equal(def.wantFullscreenScalingQuality, true);
assert.equal(def.linearSampling, false);

const defGl = new Default.FakeGL();
defGl.texParameteri(defGl.TEXTURE_2D, defGl.TEXTURE_MAG_FILTER, defGl.LINEAR);
assert.deepEqual(defGl.last, [defGl.TEXTURE_2D, defGl.TEXTURE_MAG_FILTER, defGl.NEAREST]);
defGl.texParameteri(defGl.TEXTURE_2D, defGl.TEXTURE_MIN_FILTER, defGl.LINEAR);
assert.deepEqual(defGl.last, [defGl.TEXTURE_2D, defGl.TEXTURE_MIN_FILTER, defGl.LINEAR]);

const HD = setup('hd');
const hd = new HD.Runtime();
hd.original_width = 1084; hd.original_height = 580; hd.devicePixelRatio = 1; hd.isRetina = false;
hd.setSize(400, 100, false);
assert(Math.abs(hd.devicePixelRatio - 1920 / (100 * 1084 / 580)) < 1e-9);

const QHD = setup('qhd');
const qhd = new QHD.Runtime();
qhd.original_width = 1084; qhd.original_height = 580; qhd.devicePixelRatio = 1; qhd.isRetina = false;
qhd.setSize(936, 720, true);
assert.equal(qhd.devicePixelRatio, 2560 / 936);

const Auto = setup('auto', '1', 1);
const auto = new Auto.Runtime();
auto.original_width = 1084; auto.original_height = 580; auto.devicePixelRatio = 1; auto.isRetina = false;
auto.setSize(936, 720, true);
assert.equal(auto.devicePixelRatio, 1084 / 936);

const AutoRetina = setup('auto', '1', 2);
const autoRetina = new AutoRetina.Runtime();
autoRetina.original_width = 1084; autoRetina.original_height = 580; autoRetina.devicePixelRatio = 1; autoRetina.isRetina = false;
autoRetina.setSize(1280, 720, true);
assert.equal(autoRetina.devicePixelRatio, 2);

const Low = setup('balanced', '0');
const lo = new Low.Runtime();
lo.original_width = 1084; lo.original_height = 580; lo.devicePixelRatio = 1; lo.isRetina = false; lo.linearSampling = true;
lo.setSize(936, 720, true);
assert.equal(lo.devicePixelRatio, 1);
assert.equal(lo.isRetina, false);
assert.equal(lo.linearSampling, true);
const loGl = new Low.FakeGL();
loGl.texParameteri(loGl.TEXTURE_2D, loGl.TEXTURE_MAG_FILTER, loGl.LINEAR);
assert.deepEqual(loGl.last, [loGl.TEXTURE_2D, loGl.TEXTURE_MAG_FILTER, loGl.LINEAR]);

console.log('Resolution modes, aspect, auto-DPR, crisp pixel filter, and fallback checks passed');
