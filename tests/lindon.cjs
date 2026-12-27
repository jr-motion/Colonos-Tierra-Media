'use strict';
const assert = require('node:assert/strict');
require('../js/rules.js');
const R = Rules;
const seats = ['elfos','rohan','gondor'].map(faction=>({name:faction,faction}));
const base = R.newGame(seats);
const create = () => R.newGame(seats,{lindon:true,allies:true});
const G = R.graph(create());
assert.equal(G.H.length,25);
assert.equal(G.crossings.length,8);
assert.equal(R.graph(base).H.length,19);
assert.deepEqual(R.legalShips(base,0),[]);
assert.equal(G.H.filter(h=>h.v.length===6 && h.e.length===6).length,25);
for (let i=0;i<19;i++) assert.deepEqual(G.H[i],R.G.H[i]);
for (const {a,b,legs:[first,last]} of G.crossings) {
  let st=create();
  const build=(kind,id)=>R.apply(st,0,{t:'build',kind,id});
  assert.equal(st.hexes.some(h=>h.n===7),false);
  assert(R.legalSettlements(st,0).every(v=>v<R.G.V.length));
  assert.equal(R.apply(st,0,{t:'place',kind:'settlement',id:a}),null);
  assert(!R.legalRoads(st,0).includes(first));
  assert.deepEqual(R.legalShips(st,0),[]);
  st.phase='main';
  assert.deepEqual(R.legalShips(st,1),[]);
  assert.deepEqual(R.legalShips(st,0),[first]);
  assert(build('ship',first)); // Sin recursos
  for (const r of R.RES) {st.players[0].res[r]=5; st.bank[r]-=5;}
  const before=structuredClone(st);
  assert(build('ship',last));
  assert(build('road',first));
  assert.deepEqual(st,before);
  assert.equal(build('ship',first),null);
  assert.equal(st.players[0].res.wood,4);
  assert.equal(st.players[0].res.sheep,4);
  assert.equal(st.players[0].res.brick,5);
  assert(!R.legalSettlements(st,0).includes(G.E[first].b));
  assert(!R.legalSettlements(st,0).includes(b));
  st=JSON.parse(JSON.stringify(st));
  assert.deepEqual(R.legalShips(st,0),[last]);
  assert.equal(build('ship',last),null);
  assert.equal(R.roadsOf(st,0),0);
  assert.equal(R.longest(st,0),2);
  assert(R.legalSettlements(st,0).includes(b));
  const road = G.V[b].edges.find(e=>!G.E[e].sea);
  assert(build('road',road));
  assert.equal(build('settlement',b),null);
  assert.equal(R.vp(st,0),3);
  assert.equal(build('road',road),null);
  assert.equal(R.longest(st,0),3);
  assert.equal(build('city',b),null);
  assert.equal(R.vp(st,0),4);
  for(const r of R.RES) assert.equal(st.bank[r]+st.players[0].res[r],19);
  const same = G.V.find(v=>R.island(v.id)===R.island(b) && R.freeVertex(st,v.id));
  st.b[same.id]={k:'s',p:0};
  assert.equal(R.vp(st,0),5);
  assert.equal(R.graph(base),R.G);
  st=create();
  st.phase='main';
  st.b[a]={p:0,k:'c'};
  st.b[b]={p:1,k:'s'};
  assert.deepEqual(R.legalShips(st,0),[]);
}
console.log('OK · ocho travesías, costes, guardado, distancia, bloqueo, conexión y bonificaciones');

// Verificar la costa de cada isla y su proyección móvil con Three r147.
const fs=require('node:fs'),vm=require('node:vm');
const T=require('../vendor/three.min.js');
const src=fs.readFileSync('js/scene.js','utf8');
const read=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const camera=new T.PerspectiveCamera(52,400/820,.3,70);
const view={G,T,camera};
vm.runInNewContext(read('function islandOutline','const sstep =')+
  read('function homeCam()', '/* ---------- tablero'),view);
const coasts=[[0,19],[19,22],[22,25]].map(([start,end])=>view.makeSdf(view.islandOutline(start,end)));
for(const h of G.H) assert.equal(coasts.filter(f=>f(h.x,h.z)<0).length,1);
for(const e of G.E.filter(e=>e.sea)) assert(coasts.every(f=>f(e.x,e.z)>.4));
for (const [w,h] of [[400,820],[375,812],[820,400],[768,1024]]) {
  camera.aspect=w/h;
  camera.fov=camera.aspect<.8?52:42;
  camera.updateProjectionMatrix();
  camera.position.copy(view.homeCam());
  camera.lookAt(0,0,.3); camera.updateMatrixWorld();
  const slots=G.V.map(v=>new T.Vector3(v.x,.36,v.z).project(camera));
  assert(slots.every(p=>Math.abs(p.x)<1 && Math.abs(p.y)<1));
  console.log(w,h,'límites verticales',Math.round(Math.min(...slots.map(v=>(1-v.y)*h/2))),Math.round(Math.max(...slots.map(v=>(1-v.y)*h/2))));
}
