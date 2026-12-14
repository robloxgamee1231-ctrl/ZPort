const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
let observed = [], deleted = 0;
function Sprite() {}
Sprite.prototype.Instance = function() {};
Sprite.prototype.Instance.prototype.drawGL = function() { observed.push(this.curWebGLTexture); };
Sprite.prototype.Instance.prototype.draw = function() { observed.push(this.curFrame.texture_img); };
const gl = {loadTexture: image => ({fan: image.src}), deleteTexture: () => deleted++};
const runtime = {running_layout:{name:'Cena De Luta'},glwrap:gl,linearSampling:true,redraw:false};
class FakeImage { set src(value) { this._src=value; if (this.onload) this.onload(); } get src(){ return this._src; } }
const window = {cr_getC2Runtime:()=>runtime};
const ctx = {cr:{plugins_:{Sprite}},window,document:{getElementById:()=>({addEventListener(){}})},Image:FakeImage,console,Map};
vm.runInNewContext(fs.readFileSync('fan-skins.js','utf8'),ctx);
const proto = Sprite.prototype.Instance.prototype;
function fighter(type) { return {type:{name:type},runtime,curFrame:{texture_file:'images/vegettossjblue_inimigo-sheet1.png',texture_img:'original-image',pixelformat:0},curWebGLTexture:'original-texture'}; }
const player = fighter('t57'), other = fighter('t56');
proto.drawGL.call(player,gl); assert.equal(observed.pop(),'original-texture');
window.ZLFanSkins.set('lol');
proto.drawGL.call(other,gl); assert.equal(observed.pop(),'original-texture');
proto.drawGL.call(player,gl); assert.match(observed.pop().fan,/fan-sprites\/vegettossjblue/);
assert.equal(player.curWebGLTexture,'original-texture');
proto.draw.call(player,{}); assert.match(observed.pop().src,/fan-sprites\/vegettossjblue/);
assert.equal(player.curFrame.texture_img,'original-image');
assert.equal(window.ZLFanSkins.status().textures.length,1);
window.ZLFanSkins.set('original');assert.equal(deleted,1);assert.equal(window.ZLFanSkins.status().textures.length,0);
proto.drawGL.call(player,gl);assert.equal(observed.pop(),'original-texture');
console.log('Fan skin selection, matching, 2D/GL restoration, and cleanup checks passed');
