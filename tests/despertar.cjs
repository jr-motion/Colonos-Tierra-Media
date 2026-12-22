const fs=require('fs'),assert=require('node:assert/strict');
const T=global.THREE=require(require('path').resolve(process.argv[2] || 'vendor/three.min.js'));global.window=global;T.ColorManagement.legacyMode=false;
for(const name of ['rules','terrenos','rebano'])require(process.cwd()+'/js/'+name+'.js');
const ctx = new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(obj,key)=>obj[key]||(()=>{})});
global.document={querySelector:()=>({}),createElement:()=>({getContext:()=>ctx})};
global.matchMedia=()=>({matches:false});
require(process.cwd()+'/js/mirada.js');
global.Scene3D={};
require(process.cwd()+'/js/despertar.js');
const scene=fs.readFileSync('js/scene.js','utf8');
const states=new Map();
for(let i=0;i<2000&&states.size<19;i++){
 const st=Rules.newGame([]);
 states.set(st.robber,st);
}
assert.equal(states.size,19);
const wheat=Terrenos.prepare('fields')[0],idx=wheat.index;
for(const [id,state] of states){
const hexGroups=[],tokens=[],target=Rules.G.H[id];
for(let [i,h] of state.hexes.entries()){
 const g=new T.Group();g.userData.relief=Terrenos.playTile(h.t);
 g.position.set(Rules.G.H[i].x,0,Rules.G.H[i].z);g.add(g.userData.relief);
 hexGroups.push(g);
 if(h.n){const m=new T.Mesh(new T.BoxGeometry(),[null,new T.MeshStandardMaterial()]);m.userData.rest=.33;tokens[i]=m}
}
const morgul={g:hexGroups[state.robber],beams:[]};morgul.g.add(new T.Sprite());
let shell=new T.Mesh(morgul.g.userData.relief.children[0].geometry);
let camera=new T.PerspectiveCamera(52,400/820,.3,70),controls={target:new T.Vector3()},homeCam=()=>new T.Vector3(0,.906,.423).multiplyScalar(19.97),sun={intensity:1},hemi={intensity:.48};
let water={material:{fragmentShader:scene.split('fragmentShader: `')[1].split('`')[0],uniforms:{}}};
const EYE_O=new T.Vector3(0,6.4,-10.2), cv=new T.Vector3(),cw=new T.Vector3();
const light=new T.SpotLight();light.position.copy(EYE_O);
const geo=new T.BufferGeometry();geo.userData.n=[40,10];
for(let k of ['normal','position'])geo.setAttribute(k,new T.BufferAttribute(new Float32Array(451*3),3));
let eye={eyeS:new T.Sprite(),halo:new T.Sprite(),g:{},cone:{geometry:geo,userData:geo.userData},pos:new T.Vector3(target.x,.262,target.z),pool:new T.Group(),r:.92,pm:{},light,cm:{uniforms:{uA:{},uT:{}},fragmentShader:'vec4(col, a)'}};
const coneShape=eval('('+scene.slice(scene.indexOf('function coneShape('),scene.indexOf('  function eyeToHex'))+')');
const f=createFlock(hexGroups.filter((_,i)=>state.hexes[i].t==='pasture'));
const robber=new T.Group();robber.position.set(.48,.39,-1.4);
const warmMeshes=[];
const render=Despertar.create({warmMeshes,camera,controls,homeCam,ocean:{water,bed:new T.Group()},sun,hemi,hexGroups,tokens,portGroups:[],robber,shadowHex:shell,morgul,eye,fxG:{},flock:f,coneShape},state.hexes.map(h=>h.t));

assert(warmMeshes.length>0&&warmMeshes.every(m=>!m.geometry.morphAttributes.position));
let last=false, prev=1, shadow=0, step=0;
const before=new T.Vector3(), curve=[];
for(let n=0;n<=360;n++){
 const t=n/60;let fine=t<4;if(fine!==last)hexGroups.forEach(g=>g.userData.relief.setDetail?.(fine));last=fine;
 eye.halo.material.opacity=.35;render(t,1/60,fine,t);
 assert(eye.g.visible&&eye.k===1&&eye.cm.uniforms.uA.value>0&&eye.light.intensity>0);
 const progress=morgul.g.userData.relief.children[0].morphTargetInfluences;
 curve.push(1-progress[0]-2*progress[1]/3-progress[2]/3);
 assert(shell.material.opacity>=shadow && shell.material.opacity-shadow<.025);
 shadow=shell.material.opacity;
 if(n){
   const speed=robber.position.distanceTo(before);
   assert(speed<.08 && Math.abs(speed-step)<.007);
   step=speed;
 }
 before.copy(robber.position);
 const current=water.material.uniforms.surge.value;
 assert(current<=prev && current>=0);prev=current;if(t>=3.24)assert.equal(current,0);
 const bottom=new T.Vector3().fromBufferAttribute(geo.attributes.position,0);
 const top=new T.Vector3().fromBufferAttribute(geo.attributes.position,410);
 assert(Math.abs(top.y-6.4)<.00001 && Math.abs(bottom.y-eye.pos.y)<.00001);

 if(t>4.52)assert(Math.abs(eye.pos.z-target.z)<1e-5 && Math.abs(eye.pos.x-target.x)<1e-5);camera.updateMatrixWorld(true);
 for(let g of hexGroups){
 for(let m of g.userData.relief.children.filter(m=>m.morphTargetInfluences)){
 assert(m.morphTargetInfluences.every(x=>Number.isFinite(x)&&x>=-1e-6&&x<=1));
 if(t===6)assert.equal(m.morphTargetInfluences.reduce((x,y)=>x+y),0);
 }
 }
}
// La velocidad del crecimiento no se anula en ninguna pose intermedia.
for(let i=1;i<curve.length;i++)if(curve[i]>.12 && curve[i]<.88)assert(curve[i]-curve[i-1]>.009);
assert.equal(shadow,.34);
assert(Math.abs(robber.position.y-.39-.03*Math.sin(12))<1e-6);
assert.equal(tokens.filter(t=>t.visible).length,18);assert(controls.enabled);assert(camera.position.equals(homeCam()));assert.equal(f.mesh.count,24);
render(0,.01,true,7);
assert.equal(water.material.uniforms.surge.value,1);
assert(!robber.visible&&!f.mesh.visible&&!controls.enabled);
render(6,.01,false,8);
assert.equal(water.material.uniforms.surge.value,0);
assert(robber.visible&&f.mesh.visible&&controls.enabled);
render.release();
assert.equal(wheat.index,idx);
for(const g of hexGroups)for(const m of g.userData.relief.children){
 assert(!m.geometry.morphAttributes.position);
 assert(!m.morphTargetInfluences);
}
}
console.log('19 destinos, 361 fotogramas por tablero, salto y restauración correctos');

// Mismo orden que en la entrega al HUD. El primer dibujo ocurre antes del siguiente tick.
{
 const G=Rules.G,spotG=new T.Group(),reducedMotion={matches:false};
 let simTime=6,spots=[];
 const clear=g=>g.clear();
 const sstep=(a,b,x)=>{const u=T.MathUtils.clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)};
 const api=eval('(()=>{'+scene.slice(scene.indexOf('  let spotSig'),scene.indexOf('  /* ---------- la mirada'))+
   'introEnd=6;return {showSpots,stepSpots}})()');
 const ids=G.V.map((_,i)=>i);
 api.showSpots('v',ids);
 const batch=spotG.children[0], matrix=new T.Matrix4(), scales=new Map();
 assert.equal(batch.count,0);
 assert(!spots.some(o=>o.userData.active));
 for(let n=0;n<110;n++){
   simTime=6+n/60;
   const count=batch.count;
   api.stepSpots();
   if(n===69)api.showSpots('v',ids.slice());
   assert.equal(spotG.children[0],batch);
   assert(batch.count>=count);
   const active=spots.filter(o=>o.userData.active);
   assert.equal(active.length,batch.count);
   active.forEach((hit,i)=>{
     batch.getMatrixAt(i,matrix);
     const k=matrix.elements[0],id=hit.userData.id;
     assert(k>0 && k<=1 && k>=(scales.get(id)||0));
     scales.set(id,k);
   });
 }
 assert.equal(scales.size,54);
 assert([...scales.values()].every(x=>x===1));
 const ray=new T.Raycaster(spots[0].position.clone().add(new T.Vector3(0,3,0)),new T.Vector3(0,-1,0));
 assert.equal(ray.intersectObjects(spots,false)[0].object.userData.id,0);
 api.showSpots(null,[]);
 api.showSpots('v',ids);
 assert.equal(batch.count,0);
 reducedMotion.matches=true;
 for(const kind of ['c','e','h','v']){
   api.showSpots(kind,[0,1]);
   assert.equal(spotG.children[0].count,2);
 }
 console.log('Selección continua en 54 vértices, pulsación, reutilización y movimiento reducido correctos');
}
