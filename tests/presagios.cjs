// node tests/presagios.cjs · Three, controles y GLB reales. Lienzo, texturas y salida simulados.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const mode=process.argv[2];
if(!mode){
  for(const name of ['clasico','aliados','lindon','umbar'])
    require('node:child_process').execFileSync(process.execPath,[__filename,name],{stdio:'inherit'});
  process.exit(0);
}
const T=global.THREE=require('../vendor/three.min.js');
const noop=()=>{}, reduced={matches:false}, els={}, sounds=[];
const gradient=()=>({addColorStop:noop});
const pixels=(w,h)=>({data:new Uint8ClampedArray(w*h*4)});
function element(){
  return {
    style:{setProperty:noop},clientWidth:400,clientHeight:820,addEventListener:noop,removeEventListener:noop,
    classList:{toggle:noop,remove:noop,add:noop},
    showModal(){this.open=true},close(){this.open=false},focus:noop,decode:async()=>{},
    replaceChildren(...items){this.children=items},
    animate(){return this.motion={currentTime:0,cancel:noop,pause:noop,play:noop}},lastChild:{},children:[],
    getContext:()=>new Proxy({
      createImageData:pixels,getImageData:(x,y,w,h)=>pixels(w,h),
      createLinearGradient:gradient,createRadialGradient:gradient,measureText:()=>({width:38})
    },{get:(o,k)=>o[k]??noop}),
    setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]},
    append(o){this.children.push(o)},appendChild(o){this.append(o)}
  };
}
Object.assign(global,{
  Option:class {constructor(title,id){this.value=id;this.text=title}},window:global,self:global,requestAnimationFrame:setImmediate,addEventListener:noop,
  document:{removeEventListener:noop,body:element(),createElement:element,createElementNS:element,addEventListener:noop,
    querySelector(q){return els[q]??=element()}},
  screen:{width:400,height:820},devicePixelRatio:3,
  matchMedia:q=>q.includes('reduced')?reduced:{matches:true},
  Image:class {set src(v){if(v.startsWith('data:')){this.height=1;setImmediate(()=>this.onload())}}},
  location:{search:'?mapa='+mode},Sfx:{unlock:noop,play:n=>sounds.push(n)},
  createImageBitmap:async()=>({width:1024,height:1024,close(){}})
});
let draw,board,view,state;
T.Clock.prototype.getDelta=function(){this.elapsedTime+=.05;return .05};
T.TextureLoader.prototype.load=()=>new T.Texture();
T.PMREMGenerator.prototype.fromEquirectangular=()=>({texture:new T.Texture()});
T.WebGLRenderer=class {
  constructor(){this.domElement=element();this.shadowMap={};this.capabilities={isWebGL2:true,maxTextureSize:4096}}
  setAnimationLoop(f){draw=f}
  compile(){} initTexture(){} setSize(){} setViewport(){} setScissor(){} setScissorTest(){}
  getViewport(){return new T.Vector4()}
  getScissor(){return new T.Vector4()}
  getScissorTest(){return false}
  setPixelRatio(d){this.d=d}
  getPixelRatio(){return this.d}
  render(scene,camera){scene.updateMatrixWorld();camera.updateMatrixWorld();board=scene;}
};
const run=p=>vm.runInThisContext(fs.readFileSync(p,'utf8'),{filename:p});
run('vendor/OrbitControls.js');
run('vendor/GLTFLoader.js');
T.GLTFLoader.prototype.load=function(path,done){
  const bytes=fs.readFileSync(path);
  this.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'',done,err=>{throw err});
};
for(const id of ['rules','terrenos','rebano','bruma','scene','mirada','despertar','clima','mazo'])run('js/'+id+'.js');
const create=Presagios.create;
Presagios.create=(v,st,n)=>{view=v;state=st;return create(v,st,n)};
run('js/presagios.js');
const start=Date.now();
async function test(){
  if(!draw){
    if(Date.now()-start>20000||els['#status']?.textContent)throw Error(els['#status']?.textContent||'timeout');
    return setImmediate(test);
  }
  const buttons=els.nav.children;
  assert.equal(buttons.length,7);
  const original=JSON.stringify(state), before=board.children.length;
  assert.equal(view.hexGroups.length,['lindon','umbar'].includes(mode)?25:19);
  assert.equal(!!state.players[0].ally,mode!=='clasico');
  const u=view.ocean.water.material.uniforms;
  const weights=()=>[...u.cycle.value.toArray(),...u.omen.value.toArray()];
  const camera=view.camera.position.clone();
  const drops=board.children.find(o=>o.geometry?.attributes.seed);
  const hits=drops.geometry.attributes.landing;
  const roof=[];
  for(let i=0;i<hits.count;i++){
    if(drops.geometry.attributes.seed.getW(i)!==6)continue;
    assert(hits.getY(i)>.24&&hits.getW(i)>.24);
    if(Math.hypot(hits.getX(i),hits.getZ(i))<.32&&hits.getY(i)>.5)roof.push(i);
  }
  assert(roof.length>0,'Faltan puntos de impacto en la cubierta');
  const colors=new Set();
  for(let i=0;i<7;i++){
    buttons[i].onclick();
    for(let j=0;j<175;j++){
      draw();
      if(i===3&&j===78)assert(u.surface.value.x>0&&u.surface.value.x<.4);
      if(i===4&&j===78)assert(u.surface.value.x>0&&u.surface.value.y>0);
    }
    if(i===3)assert(u.surface.value.x>.5&&u.surface.value.x<1);
    if(i===4)assert.deepEqual(u.surface.value.toArray(),[0,1]);
    assert.equal(buttons[i]['aria-pressed'],'true');
    assert.equal(weights()[i],1);
    assert(view.camera.position.distanceTo(camera)<1e-6);
    colors.add(view.sun.color.getHexString());
    assert.equal(view.seaWaves[0].w>.08,i===4);
  }
  assert.equal(colors.size,7);
  assert.deepEqual(u.surface.value.toArray(),[0,0]);
  els['#shire'].onclick();draw();draw();
  assert.equal(u.closeRelief.value,1);
  assert(view.controls.getDistance()<2.1);
  assert(view.controls.target.distanceTo(view.hexGroups[9].position)<.5);
  buttons[3].onclick();
  for(let i=0;i<270;i++)draw();
  assert.equal(u.surface.value.x,1);
  const layer=u.surface.value.clone();
  assert.equal(u.overview.value,0);
  els['#board'].onclick();draw();
  assert.equal(u.overview.value,1);
  assert(layer.equals(u.surface.value));
  view.camera.position.set(0,6,.3);
  draw();
  assert.equal(u.overview.value,1);
  view.camera.position.set(0,3,5.5);
  draw();
  assert(u.overview.value>0&&u.overview.value<1);
  els['#shire'].onclick();draw();
  assert.equal(u.overview.value,0);
  assert(layer.equals(u.surface.value));
  buttons[1].onclick();
  assert(layer.equals(u.surface.value));
  for(let i=0;i<70;i++)draw();
  assert(u.surface.value.x>0&&u.surface.value.x<1);
  for(let i=0;i<220;i++)draw();
  assert.deepEqual(u.surface.value.toArray(),[0,0]);
  els['#horizon'].onclick();draw();
  assert.deepEqual(sounds.filter(s=>s==='thunder'),['thunder']);
  buttons[3].onclick();
  for(let j=0;j<30;j++)draw();
  const halfway=weights();
  assert(halfway[3]>0&&halfway[1]>0);
  buttons[2].onclick();draw();
  weights().forEach((w,i)=>assert(Math.abs(halfway[i]-w)<.001));
  assert(Math.abs(weights().reduce((a,b)=>a+b)-1)<1e-6);
  reduced.matches=true;
  buttons[4].onclick();
  for(let i=0;i<250;i++)draw();
  assert.equal(u.strike.value,0);
  assert(!view.tower.lightning.visible);
  assert.equal(sounds.filter(s=>s==='thunder').length,1);
  assert(!board.children.find(o=>o.geometry?.attributes.seed).visible);
  els['#board'].onclick();draw();
  assert(view.camera.position.distanceTo(camera)>1);
  els['#horizon'].onclick();draw();
  assert(view.camera.position.distanceTo(camera)<1e-6);
  // Simular el reloj del compositor y observar el estado real de los materiales.
  let tick;
  global.requestAnimationFrame=f=>{tick=f;return 1};
  global.cancelAnimationFrame=()=>{tick=null};
  const select=els['#card'],dialog=els['#vision'],skip=document.querySelector('#skip');
  const options=select.children.flatMap(group=>group.children);
  assert.equal(options.length,14);
  assert.equal(new Set(options.map(o=>o.value)).size,14);
  assert.equal(select.value,'caradhras');
  const current=()=>buttons.findIndex(b=>b['aria-pressed']==='true');
  const choose=async i=>{
    select.selectedIndex=i;select.onchange();
    assert(fs.existsSync(els['#painting'].src));
    await els['#reveal'].onclick();
    assert(dialog.open);
    assert.equal(els['#inscription'].children.map(c=>c.textContent).join(' '),options[i].text);
  };
  const time=t=>{skip.motion.currentTime=t;tick()};
  reduced.matches=false;
  for(let i=0;i<14;i++){
    const prev=current();
    await choose(i);
    time(1199);draw();assert.equal(current(),prev);
    time(1200);draw();
    assert.equal(current(),i<7?i:prev);
    for(let j=0;j<90;j++)draw();
    assert.equal(weights()[current()],1);
    time(4100);
    assert(!dialog.open&&!tick);
    assert.equal(els['#motes'].children.length,0);
  }
  await choose(3);skip.onclick();
  assert.equal(current(),3);assert(!tick);
  await choose(10);skip.onclick();assert.equal(current(),3);
  reduced.matches=true;
  await choose(1);assert.equal(current(),1);assert.equal(els['#motes'].children.length,0);
  time(2500);assert(!dialog.open);
  assert.equal(JSON.stringify(state),original);
  assert.equal(board.children.length,before);
  // Segunda partida, esta vez con entrada, dados, pausa y sesión restaurada.
  // El mar se comparte entre mapas. Ningún parche de clima puede acumularse.
  const scene=board;
  global.requestAnimationFrame=setImmediate;
  Scene3D.pause(true);
  Scene3D.releaseClimate();
  const sea=view.ocean.water.material, sky=view.ocean.sky.material;
  const baseline=[sea.fragmentShader,sky.fragmentShader,view.sun.color.getHex(),view.hemi.intensity];
  assert(!scene.children.includes(drops));
  assert(!sea.uniforms.omen&&!sky.uniforms.omen);
  assert(!view.ocean.climate);
  state.presagios={climate:'caradhras'};
  reduced.matches=false;
  const climate=v=>create(v,state,'invierno',{name:'invierno',surface:[.42,.15]});
  await Scene3D.build(state,{intro:true,climate});
  assert.equal(view.ocean.climate.surface()[0],.42);
  Scene3D.pause(false);
  draw();
  Scene3D.skipIntro();
  draw();
  Scene3D.freeze(true);
  assert.equal(draw,null);
  Scene3D.freeze(false);
  draw();
  assert(view.ocean.climate.surface()[0]>.42);
  Scene3D.pause(true);
  Scene3D.releaseClimate();
  assert.deepEqual([sea.fragmentShader,sky.fragmentShader,view.sun.color.getHex(),view.hemi.intensity],baseline);
  assert(!scene.children.some(o=>o.geometry?.attributes.seed));
  delete state.presagios;
  await Scene3D.build(state,{resume:true});
  assert(!view.ocean.climate);
  assert(!sea.uniforms.omen&&!sky.uniforms.omen);
  console.log(mode,view.hexGroups.length,'regiones · siete ambientes, transición, cámara y movimiento reducido y 14 presagios OK');
}
setImmediate(test);
