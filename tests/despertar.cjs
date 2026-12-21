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
const render=Despertar.create({camera,controls,homeCam,ocean:{water,bed:new T.Group()},sun,hemi,hexGroups,tokens,portGroups:[],robber,shadowHex:shell,morgul,eye,fxG:{},flock:f,coneShape},state.hexes.map(h=>h.t));

let last=false; let prev=1;
for(let n=0;n<=360;n++){
 const t=n/60;let fine=t<4;if(fine!==last)hexGroups.forEach(g=>g.userData.relief.setDetail?.(fine));last=fine;
 eye.halo.material.opacity=.35;render(t,1/60,fine,t);
 assert(eye.g.visible&&eye.k===1&&eye.cm.uniforms.uA.value>0&&eye.light.intensity>0);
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
