const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source=fs.readFileSync('resolution.js','utf8');
function setup(mode){
 function Runtime(){}; Runtime.prototype.setSize=function(w,h,force){this.received=[w,h,force];return 23};
 const localStorage={getItem:()=>mode};vm.runInNewContext(source,{cr:{runtime:Runtime},localStorage});return Runtime;
}
const HD=setup('hd'),hd=new HD();hd.original_width=1084;hd.original_height=580;hd.devicePixelRatio=1;hd.isRetina=false;
assert.equal(hd.setSize(936,720,true),23);assert.equal(hd.devicePixelRatio,1920/936);assert.equal(hd.isRetina,true);assert.equal(hd.wantFullscreenScalingQuality,true);
hd.setSize(400,100,false);assert(Math.abs(hd.devicePixelRatio-1920/(100*1084/580))<1e-9);
const Low=setup(null),lo=new Low();lo.original_width=1084;lo.original_height=580;lo.devicePixelRatio=1;lo.isRetina=false;lo.setSize(936,720,true);
assert.equal(lo.devicePixelRatio,1);assert.equal(lo.isRetina,false);
console.log('Resolution aspect, resize and safe-default checks passed');
