'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
require('../js/rules.js');
const R=Rules,seats=['gondor','rohan','elfos'].map(faction=>({name:faction,faction}));
function start(){
  const st=R.newGame(seats,{lindon:true,navigation:true,allies:true});
  st.cur=0;st.phase='main';st.turn=1;
  for(const r of R.RES){st.players[0].res[r]=5;st.bank[r]-=5;}
  return st;
}
const ship=id=>({t:'build',kind:'ship',id});
const clone=o=>JSON.parse(JSON.stringify(o));
const g=R.graph(start());
for(const [i,lane] of g.crossings.entries()){
  let st=start();
  const [a,b]=lane.legs;
  st.b[lane.a]={k:'s',p:0};
  assert(!R.legalShips(st,0).includes(b));
  assert.equal(R.apply(st,0,ship(a)),null);
  assert(!R.moves(st,0).length);
  assert(!st.charted.some(Boolean));
  const forks=R.legalShips(st,0).filter(id=>id!==b);
  assert(forks.length);
  assert.equal(R.apply(st,0,ship(b)),null);
  const hi=g.V[lane.b].hexes[0];
  assert(st.charted[hi]);
  assert.equal(st.charted.filter(Boolean).length,1);
  if(st.phase==='mithril')assert.equal(R.apply(st,0,{t:'mithril',r:'brick'}),null);
  assert.equal(R.cards(st.players[0]),22);
  st.turn++;st.newShips=[];
  const move=R.moves(st,0).find(m=>m.id===b);
  assert(move);
  const transfer={t:'moveShip',from:b,id:move.to[0]};
  st.pirate=g.E[b].zone;
  assert(R.apply(st,0,transfer));
  st.pirate=-1;
  const closed=clone(st);closed.b[lane.b]={p:0,k:'s'};
  assert(!R.moves(closed,0).length);
  assert.equal(R.apply(st,0,transfer),null);
  st=clone(st);
  assert.equal(st.r[b],undefined);
  assert.equal(st.r[transfer.id],0);
  assert(st.charted[hi]);
  assert(!R.moves(st,0).length);
  assert.equal(R.cards(st.players[0]),22);
}
{
  const st=start(), lane=g.crossings[0];
  st.phase='robber';st.after='main';
  st.r[lane.legs[0]]=1;st.players[1].res.sheep=1;st.bank.sheep--;
  const zone=g.E[lane.legs[0]].zone;
  assert(R.apply(st,0,{t:'pirate',zone,from:2}));
  assert.equal(R.apply(st,0,{t:'pirate',zone,from:1}),null);
  assert.equal(st.players[1].res.sheep,0);
  assert.equal(st.players[0].res.sheep,6);
  assert(!R.legalShips(st,1).includes(lane.legs[1]));
  st.phase='robber';
  assert(R.apply(st,0,{t:'pirate',zone}));
  st.charted[st.channel]=true;
  assert(R.apply(st,0,{t:'robber',hex:st.channel}));
}
{
  const st=start(),lane=g.crossings[0];
  st.b[lane.a]={k:'s',p:0};st.phase='roads';st.after='main';st.free=2;
  for(const id of lane.legs)assert.equal(R.apply(st,0,ship(id)),null);
  if(st.phase==='mithril')assert.equal(R.apply(st,0,{t:'mithril',r:'ore'}),null);
  assert.equal(st.phase,'main');assert.equal(R.cards(st.players[0]),26);
}
for(const path of ['models','originales']){
  const buf=fs.readFileSync(__dirname+'/../assets/'+path+'/umbar.glb');
  assert.equal(buf.readUInt32LE(8),buf.length);
  const gltf=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));
  assert.equal(gltf.images.length,3);
  const tris=gltf.accessors[gltf.meshes[0].primitives[0].indices].count/3;
  assert.equal(tris,path==='models'?9846:18936);
}
console.log('Umbar OK');
// Ensayo completo sin tocar la persistencia ni abrir un contexto gráfico.
async function demo(){
  const src=fs.readFileSync(__dirname+'/../js/app.js','utf8');
  const section=src.slice(src.indexOf('async function umbarDemo()'),src.indexOf('  // Travesía guiada'));
  const button={},note={},panel={querySelector:s=>s==='button'?button:note};
  let st;
  const env={R,AI_NAMES:{},document:{createElement:()=>panel,body:{appendChild(){}}},
    $:()=>({remove(){}}),setTimeout:cb=>cb(),loadSettings(){},toast(msg){throw Error(msg)},
    S:{init(){},build(state){st=state},pause(){},sync(){},playEvents(){},showSpots(){}}};
  await new Function(...Object.keys(env),section+';return umbarDemo()')(...Object.values(env));
  for(let i=0;i<8&&button.textContent!=='Repetir';i++)button.onclick();
  assert.equal(st.pirate,1);assert.equal(st.phase,'main');
  assert.equal(st.charted.filter(Boolean).length,1);
  assert.equal(button.textContent,'Repetir');
}
(async()=>{for(let i=0;i<24;i++)await demo();console.log('Ensayos OK')})().catch(err=>{console.error(err);process.exitCode=1});
// Cargar la malla de juego con la versión de Three del proyecto.
const T=global.THREE=require('../vendor/three.min.js');
global.self=global;
global.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
require('../vendor/GLTFLoader.js');
const bytes=fs.readFileSync(__dirname+'/../assets/models/umbar.glb');
new T.GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'',obj=>{
  const src=fs.readFileSync(__dirname+'/../js/scene.js','utf8');
  const section=src.slice(src.indexOf('  function positionCorsair('),src.indexOf('  async function build('));
  const group=new T.Group();
  new Function('T','pieceG','defModels',
    'let corsair,laneDots; const pulses=[],reducedMotion={matches:true};'+section+
    'positionCorsair(-1,false);positionCorsair(1,true);')(T,group,{umbar:obj.scene});
  assert.equal(group.children.length,1);
  assert.equal(group.children[0].userData.zone,1);
  const size=new T.Box3().setFromObject(group).getSize(new T.Vector3());
  assert(size.x>1 && size.y>1 && size.y<1.3);
  // Los cinco fondeaderos deben dejar libres incluso las posiciones de futuros barcos.
  for(const channel of [21,24]){
    const chart=R.graph({navigation:true,channel});
    const obstacles=chart.E.filter(e=>e.sea).concat(chart.coast.flatMap(e=>[.75,1.05].map(d=>{
      const scale=1+d/Math.hypot(e.x,e.z);
      return {x:e.x*scale,z:e.z*scale};
    })));
    for(let zone=-1;zone<=3;zone++){
      const anchor=new T.Group();
      new Function('T','pieceG','defModels','zone',
        'let corsair,laneDots; const pulses=[],reducedMotion={matches:true};'+section+
        'positionCorsair(zone,false);')(T,anchor,{umbar:obj.scene},zone);
      const {x,z}=anchor.children[0].position;
      for(const o of obstacles)assert(Math.hypot(x-o.x,z-o.z)>1.65,'Solapamiento en '+zone);
    }
  }
  console.log('Casco 3D y fondeaderos OK');
},e=>{throw e});
// Cada fase indica solo los tramos permitidos. El origen nunca lleva un segundo casco.
{
  const scene=fs.readFileSync(__dirname+'/../js/scene.js','utf8');
  const code=scene.slice(scene.indexOf('  let spotSig'),scene.indexOf('  /* ---------- la mirada'));
  const st=start(),G=R.graph(st),lane=G.crossings[0],from=lane.legs[0];
  st.b[lane.a]={k:'s',p:0};st.r[from]=0;
  st.b[G.crossings[4].a]={k:'s',p:0};
  const spotG=new T.Group();
  const ui=new Function('T','G','spotG',
    'let simTime=1,spots=[];const reducedMotion={matches:false},clear=g=>g.clear(),fleetShip=()=>new T.Group();'+code+
    ';return showSpots;')(T,G,spotG);
  const src=fs.readFileSync(__dirname+'/../js/app.js','utf8');
  const A={pickSource:true};
  const fleet=new Function('R','A',src.slice(src.indexOf('  function fleetTargets'),src.indexOf('  function statusText'))+';return {fleetTargets,fleetPrompt};')(R,A);
  assert.deepEqual(fleet.fleetTargets(st,0),[from]);
  assert.match(fleet.fleetPrompt(st,0),/aro azul/);
  ui('ship',[from],{source:true});
  assert.equal(spotG.children.filter(c=>c.isGroup).length,0);
  A.pickSource=false;A.moveFrom=from;
  const destinations=fleet.fleetTargets(st,0);
  assert.deepEqual(destinations,R.moves(st,0)[0].to);
  assert(!fleet.fleetPrompt(st,0).includes('data-x="launch"'));
  for(const id of destinations){
    A.seaPick=id;
    ui('ship',destinations,{from,selected:id});
    assert.equal(spotG.children.filter(c=>c.isGroup).length,destinations.length);
    assert.equal(spotG.children.filter(c=>c.geometry?.type==='RingGeometry').length,destinations.length+1);
    assert.match(fleet.fleetPrompt(st,0),/Mover aquí/);
  }
  A.moveFrom=null;
  A.seaPick=R.legalShips(st,0)[0];
  assert.match(fleet.fleetPrompt(st,0),/Construir aquí/);
}

// El botón debe coincidir con las acciones del panel, incluso sin madera.
{
  require('../js/augurios.js');
  require('../js/presagios-partida.js');
  const src=fs.readFileSync(__dirname+'/../js/app.js','utf8');
  const part=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)));
  const dock=new Function('R','O','st','me',
    part('  function canBuild(', '  function payForBuild(')+
    part('  function canDoAnything(', '  function spots(')+
    part('    const my = st.cur === me && st.phase', "    $('#actions').classList.toggle")+
    'return acts.find(a=>a[0]==="ship")?.[2];');
  const enabled=st=>dock(R,PresagioUI,st,0);
  const lane=g.crossings[0],from=lane.legs[0];
  const st=start();
  assert.equal(enabled(st),false,'Sin salida al mar');
  st.b[lane.a]={k:'s',p:0};
  assert.equal(enabled(st),true,'Se puede construir');
  st.r[from]=0;
  st.newShips=[from];
  const hand=st.players[0].res;
  function setHand(wood,sheep){
    Object.assign(hand,{wood,sheep,brick:1,wheat:4,ore:0});
    for(const r of R.RES)st.bank[r]=19-hand[r];
  }
  setHand(0,1);
  assert.equal(enabled(st),false,'Barco nuevo y sin madera');
  st.presagios=Augurios.init();
  st.presagios.active='orcos';
  assert.equal(enabled(st),false,'La carta activa no desbloquea el barco');
  st.turn++;st.newShips=[];
  assert.equal(enabled(st),false,'Sin otro destino conectado al retirar el barco');
  st.b[g.crossings[4].a]={k:'s',p:0};
  assert.equal(enabled(st),true,'Traslado gratuito sin madera');
  st.pirate=g.E[from].zone;
  assert.equal(enabled(st),false,'Origen bloqueado');
  st.pirate=-1;
  st.moved=st.turn;
  assert.equal(enabled(st),false,'Traslado ya gastado');
  st.presagios.active='ents';setHand(0,2);
  assert.equal(enabled(st),true,'Dos lanas con Ents');
  st.presagios.used=[0];
  assert.equal(enabled(st),false,'Ents consumido');
  st.presagios.used=[];st.presagios.active='umbar';setHand(1,1);
  for(const r of ['wheat','brick']){hand[r]=0;st.bank[r]=19;}
  assert.equal(enabled(st),false,'Falta escolta');
  hand.brick++;st.bank.brick--;
  assert.equal(enabled(st),true,'Se puede pagar escolta');
  st.trade={};assert.equal(enabled(st),false);
  st.trade=null;st.cur=1;assert.equal(enabled(st),false);
  st.cur=0;st.phase='roll';assert.equal(enabled(st),false);
  const coast=R.newGame(seats,{lindon:true});
  coast.phase='main';coast.cur=0;coast.b[R.graph(coast).crossings[0].a]={k:'s',p:0};
  assert.equal(enabled(coast),false);
  for(const r of ['wood','sheep']){coast.players[0].res[r]++;coast.bank[r]--;}
  assert.equal(enabled(coast),true,'Lindon con recursos y salida libre');
  console.log('Botón Barco · construcción, traslado, bloqueo y presagios OK');
}
