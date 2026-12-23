// node tests/horizonte.cjs /ruta/a/three.min.js  (Three r147 UMD)
// Comprueba la malla, el gesto de zoom y la salva sin crear un contexto WebGL.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const fs = require('node:fs');
const T = require(path.resolve(process.argv[2]));
assert.equal(T.REVISION, '147');
global.window = global;
global.THREE = T;
global.matchMedia = () => ({matches:false});
global.innerHeight = 820;
require(path.resolve('js/victoria.js'));

const source = fs.readFileSync('js/scene.js','utf8');
const read = (start,end) => source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const camera = new T.PerspectiveCamera(52,400/820,.3,70);
const controls = {target:new T.Vector3(0,0,.3), minPolarAngle:0, maxPolarAngle:1.22,
  getDistance:()=>camera.position.distanceTo(controls.target)};
const scene = new T.Scene();
const lights = {tint:{value:new T.Color()},flash:{value:[new T.Vector4(),new T.Vector4()]},
  aspect:{},cinema:{},skyline:{}};
const ocean = {lights,water:new T.Mesh()};
const env = {T,camera,controls,scene,ocean,clamp:T.MathUtils.clamp,aim:null,
  running:true,reducedMotion:matchMedia(),simTime:0,viewportHeight:820,
  eye:{g:{},cm:{uniforms:{uA:{value:0}}},pm:{},light:{}},renderer:{getPixelRatio:()=>1}};
vm.runInNewContext([
  read('const sstep =','const wavy ='),read('const SHELF =','function nightSky'),
  read('function homeCam()', '/* ---------- tablero'),
  read('let zoomDistance =','function drawFrame')
].join('\n'),env);
const p = env.seaGeometry().attributes.position;
let outer = 0;
for(let i=0;i<p.count;i++){
  const r = Math.hypot(p.getX(i),p.getY(i));
  if(r<6.4) assert.equal(Math.abs(p.getZ(i)),0);
  if(r>12) { assert(p.getZ(i)<0); outer++; }
}
assert(outer>0);
for(const angle of [.42,1.18]){
  const move = d => {
    camera.position.sub(controls.target).setLength(d).add(controls.target);
    env.approach();
  };
  camera.position.setFromSphericalCoords(18,angle,.7).add(controls.target);
  const from = camera.position.clone();
  move(18); move(7); move(4.5);
  assert(camera.position.y < 2);
  move(9); move(18);
  assert(camera.position.distanceTo(from)<1e-6);
}

// Máscara sintética con contorno y relleno para probar el límite de partículas.
const data = new Uint8ClampedArray(128*128*4);
for(let i=0;i<128*128;i++) if(i%3) data[i*4+1]=230;
const canvas = {isConnected:true,getContext:()=>({drawImage(){},clearRect(){},getImageData:()=>({data})})};
async function run(w,h,light,early){
  camera.aspect = w/h;
  camera.fov = w<h ? 52 : 42;
  camera.updateProjectionMatrix();
  innerHeight = env.viewportHeight = h;
  const from = camera.position.clone(), events = [];
  controls.enabled = true;
  const view = env.startFinale();
  await Victoria.celebrate(canvas,{decode:async()=>{}},'isengard','#2b2c31',light,k=>events.push(k),view);
  const dust = scene.children[0];
  assert(dust && dust.isPoints && !controls.enabled);
  for(let i=0;i<=(early?94:340);i++){
    env.simTime = view.start+i/40;
    env.seaView();
    assert(dust.geometry.drawRange.count<=dust.geometry.attributes.position.count);
    if(i===94 || i===174){
      assert(dust.geometry.drawRange.count>100);
      assert(Math.abs(lights.skyline.value-(w<h ? .70:.53))<.025);
      assert.equal(lights.flash.value.filter(f=>f.z>0).length,i===94 ? 1:2);
    }
  }
  if(!early) {assert.equal(events.length,8); assert(!dust.parent);}
  env.endFinale();
  assert(lights.flash.value.every(f=>f.z===0));
  assert(controls.enabled && camera.position.distanceTo(from)<1e-6 && !dust.parent);
}
(async()=>{
  await run(400,820,false,false);
  await run(820,400,true,false);
  await run(390,844,true,true);
  env.reducedMotion.matches=true;
  assert.equal(env.startFinale(),null);
  console.log('OK · costa plana, zoom reversible, luces, límites y cierre');
})().catch(err=>{console.error(err); process.exitCode=1;});
