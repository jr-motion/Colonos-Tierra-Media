// node tests/velo.cjs [ruta a Three r147]
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const T = require(path.resolve(process.argv[2] || 'vendor/three.min.js'));
T.ColorManagement.legacyMode = false;
const source = fs.readFileSync('js/scene.js','utf8');
const read = (a,b) => source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const lights = {lindon:{value:0},veilMap:{value:null},veilTime:{value:0}};
const scene = new T.Scene();
const reducedMotion = {matches:false};
const sounds=[];
const env = {SFX:name=>sounds.push(name),T,scene,reducedMotion,root:{},sequence:null,finale:null,
  HORIZON:'#060910',smokeTex:new T.Texture(),clamp:T.MathUtils.clamp,
  camera:{position:new T.Vector3(0,6,9)},controls:{target:new T.Vector3()},
  EYE_O:new T.Vector3(0,6.4,-10.2),eye:{halo:new T.Sprite(),eyeS:new T.Sprite()},
  ocean:{lights}};
const {tower,setSeaMist,towerStep} = vm.runInNewContext([
  read('const sstep =','const wavy ='),
  read('function seaMistTexture()', 'async function makeBed('),
  read('function crownMesh()', 'function eyeAt('),
  'nightSky(ocean.lights); makeTower(); ({tower,setSeaMist,towerStep})'
].join('\n'),env);
const sky = scene.children.find(o=>o.renderOrder===-100);
assert.equal(sky.material.uniforms.veilMap,lights.veilMap);
const capture = sp => [sp.material.color.getHex(),sp.material.opacity,
  ...sp.position.toArray(),...sp.scale.toArray()];
towerStep(1,.1);
const original = tower.clouds.map(capture);
const stone = tower.model.material.uniforms.mist.value;
const dark = stone.getHex();
const count = tower.g.children.length;
setSeaMist(false);
assert.equal(lights.veilMap.value,null);
setSeaMist(true);
towerStep(1,.1);
const tex = lights.veilMap.value;
assert.equal(lights.lindon.value,1);
assert.equal(tex.wrapS,T.RepeatWrapping);
assert.equal(tex.wrapT,T.RepeatWrapping);
assert.equal(tex.image.width,128);
assert.equal(tex.image.height,128);
assert(new Set(tex.image.data.filter((_,i)=>!(i%4))).size>100);
assert(stone.equals(new T.Color('#aec3ce')));
tower.clouds.forEach((sp,i)=>{
  if(sp.userData.back) return assert.deepEqual(capture(sp),original[i]);
  assert(sp.material.color.equals(new T.Color('#e2eff2')));
  assert.equal(sp.material.opacity,.19);
  assert(sp.position.y<0 && sp.scale.x>sp.userData.width);
});
reducedMotion.matches = true;
towerStep(2,.1);
const stopped = tower.clouds.map(capture);
towerStep(3,.1);
assert.deepEqual(tower.clouds.map(capture),stopped);
reducedMotion.matches = false;
setSeaMist(false);
towerStep(1,.1);
assert.equal(lights.lindon.value,0);
assert.deepEqual(tower.clouds.map(capture),original);
assert.equal(stone.getHex(),dark);
setSeaMist(true);
assert.equal(lights.veilMap.value,tex);
assert.equal(tower.g.children.length,count+3);
const flash=tower.lightning;
for(let i=0;i<51;i++)towerStep(i*.1,.1);
assert(flash.visible && flash.material.opacity>0 && flash.position.z<0);
assert.deepEqual(sounds,[]);
for(let i=0;i<12;i++)towerStep(i*.1,.1);
assert(!flash.visible);
assert.deepEqual(sounds,['thunder']);
reducedMotion.matches=true;
for(let i=0;i<400;i++)towerStep(i*.1,.1);
assert(!flash.visible);
reducedMotion.matches=false;
setSeaMist(false);
for(let i=0;i<400;i++)towerStep(i*.1,.1);
assert.deepEqual(sounds,['thunder']);
assert(!flash.visible);
setSeaMist(true);
assert.equal(tower.lightning,flash);
const [near,far]=tower.sheets;
assert.equal(near.material.map,far.material.map);
let bolts=0,glows=0,lastBolt=0,lastGlow=0,lit=false,bright=false;
sounds.length=0;
for(let frame=1;frame<=60*90;frame++){
  towerStep(frame/60,1/60);
  const glow=near.visible || far.visible;
  if(glow && !bright){
    assert((frame-lastGlow)/60<4.2 && (frame-lastGlow)/60>1.3);
    lastGlow=frame;
    glows++;
  }
  if(flash.visible && !lit){
    if(lastBolt)assert((frame-lastBolt)/60>=6 && (frame-lastBolt)/60<10.1);
    lastBolt=frame;
    bolts++;
  }
  bright=glow;
  lit=flash.visible;
}
assert(glows>2*bolts && bolts>=10);
assert(Math.abs(sounds.length-bolts/2)<=.5);
console.log({bolts,glows,thunder:sounds.length});
reducedMotion.matches=true;
towerStep(90,1/60);
assert(!near.visible && !far.visible && !flash.visible);
console.log('Velo de Lindon, movimiento reducido y retorno al clásico correctos.');
