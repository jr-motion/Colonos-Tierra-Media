// node tests/horizonte.cjs /ruta/a/three.min.js  (Three r147 UMD)
// Comprueba la malla, el enfoque, la huella del haz y la salva sin crear un contexto WebGL.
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
const controls = {enabled:true,target:new T.Vector3(0,0,.3), minPolarAngle:0, maxPolarAngle:1.22,
  getDistance:()=>camera.position.distanceTo(controls.target)};
const scene = new T.Scene();
const lights = {tint:{value:new T.Color()},flash:{value:[new T.Vector4(),new T.Vector4()]},
  aspect:{},cinema:{},skyline:{}};
const ocean = {lights,water:new T.Mesh()};
const EYE_O=new T.Vector3(0,6.4,-10.2), tower={g:new T.Group()};
tower.g.position.copy(EYE_O);
const env = {G:{crossings:[]},T,tower,EYE_O,camera,controls,scene,ocean,clamp:T.MathUtils.clamp,aim:null,
  running:true,reducedMotion:matchMedia(),simTime:0,viewportHeight:820,
  sequence:null,intro:null,lowFx:false,shadowHex:{hex:-1},hexCaps:[],
  container:{style:{setProperty(k,v){this[k]=v;}},classList:{toggle(k,v){this[k]=v;}}},
  eye:{g:{visible:true},pos:new T.Vector3(2,.262,3),radius:1,power:.48,
    cm:{uniforms:{uA:{value:0}}},light:{intensity:0}},renderer:{getPixelRatio:()=>1}};
vm.runInNewContext([
  read('const sstep =','const wavy ='),read('const SHELF =','function nightSky'),
  read('function homeCam()', '/* ---------- tablero'),
  read('const gaze =','function makeEyeBeam'),read('function placeShadow','/* ---------- animaciones'),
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

// Inyectar sobre los shaders de Three r147. La luz se comparte entre regiones,
// la sombra solo se aplica a la que tiene el Nazgûl.
const shaders = Array.from({length:2},()=>{
  const material = new T.MeshStandardMaterial();
  env.hexCaps.push({material});
  env.receiveGaze(material);
  const shader = {...T.ShaderLib.standard,uniforms:{}};
  material.onBeforeCompile(shader);
  assert(shader.vertexShader.includes('vGround=(modelMatrix'));
  assert(shader.fragmentShader.includes('amber(vGround.xz)'));
  return shader.uniforms;
});
env.placeShadow(0,true);
env.updateGaze();
assert.deepEqual(shaders[0].uGaze.value.toArray(),[2,3,1,.48]);
assert.equal(shaders[0].uGaze,shaders[1].uGaze);
assert.deepEqual(shaders.map(x=>x.uShade.value),[.34,0]);
env.eye.g.visible=false;
env.placeShadow(1,true);
env.updateGaze();
assert.deepEqual(shaders.map(x=>x.uShade.value),[0,.34]);
assert.equal(shaders[0].uGaze.value.w,0);

for(const angle of [.42,1.18]){
  const move = d => {
    camera.position.sub(controls.target).setLength(d).add(controls.target);
    env.approach();
  };
  camera.position.setFromSphericalCoords(18,angle,.7).add(controls.target);
  const from = camera.position.clone();
  move(18); move(7); move(4.5);
  assert(camera.position.y < 2);
  env.seaView(); env.focusBackground();
  assert(env.container.classList.enfoque);
  assert.equal(env.container.style['--desenfoque'],'2.4px');
  env.aim={}; env.focusBackground();
  assert(!env.container.classList.enfoque);
  env.aim=null; env.lowFx=true; env.focusBackground();
  assert.equal(env.container.style['--desenfoque'],'1.1px');
  env.lowFx=false;
  move(9); move(18);
  env.seaView(); env.focusBackground();
  assert(!env.container.classList.enfoque);
  assert(camera.position.distanceTo(from)<1e-6);
}

// Máscara sintética con contorno y relleno para probar el límite de partículas.
const data = new Uint8ClampedArray(128*128*4);
for(let i=0;i<128*128;i++) if(i%3) data[i*4+1]=230;
const canvas = {isConnected:true,getContext:()=>({drawImage(){},clearRect(){},getImageData:()=>({data})})};
async function run(w,h,light,early){
  env.lowFx=light;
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
    if(i===94){
      const iris=tower.g.position.clone().project(camera);
      assert(Math.abs((iris.x+1)/2-(view.wide ? .095 : .10))<1e-5);
      assert((iris.y+1)/2>lights.skyline.value && iris.z<1);
      assert(env.container.classList.maqueta);
      assert.equal(env.container.style['--lente'],light ? '2px' : '5px');
      assert(parseFloat(env.container.style['--nitido'])>50);
      // La máscara se recorre de arriba abajo. Tras las estelas, las
      // primeras chispas del contorno deben quedar sobre las últimas.
      const pos = dust.geometry.attributes.position;
      const first = light ? 30*6 : 62*15;
      assert(pos.getY(first)>pos.getY(first+(light ? 329 : 619)));
    }
    if(i===94 || i===174){
      assert(dust.geometry.drawRange.count>100);
      assert(Math.abs(lights.skyline.value-(w<h ? .70:.555))<.025);
      assert.equal(lights.flash.value.filter(f=>f.z>0).length,i===94 ? 1:2);
    }
  }
  if(!early) {assert.equal(events.length,8); assert(!dust.parent);}
  env.endFinale();
  assert(tower.g.position.equals(EYE_O) && tower.g.scale.x===1);
  assert(!env.container.classList.maqueta);
  assert(lights.flash.value.every(f=>f.z===0));
  assert(controls.enabled && camera.position.distanceTo(from)<1e-6 && !dust.parent);
}
(async()=>{
  await run(400,820,false,false);
  await run(820,400,true,false);
  await run(1440,960,false,false);
  await run(390,844,true,true);
  env.reducedMotion.matches=true;
  assert.equal(env.startFinale(),null);
  console.log('OK · costa plana, enfoque, haz, zoom reversible, luces, límites y cierre');
})().catch(err=>{console.error(err); process.exitCode=1;});
