'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
require('../js/rules.js');
require('../js/ai.js');
const R=Rules, seats=['elfos','rohan','gondor'].map(faction=>({name:faction,faction}));
function setup(){
  const st=R.newGame(seats,{lindon:true});
  assert.equal(R.target(st),14);
  for(const start of [19,22])assert.equal(st.hexes.slice(start,start+3).filter(h=>h.t==='mithril').length,1);
  const G=R.graph(st), i=st.hexes.findIndex(h=>h.t==='mithril');
  st.phase='roll';st.cur=1;
  st.hexes.forEach((h,j)=>h.n=j===i?6:9);
  st.b[G.H[i].v[0]]={k:'c',p:1};
  st.b[G.H[i].v[3]]={k:'s',p:0};
  for(const leg of G.crossings.find(c=>R.island(c.b)===1).legs)st.r[leg]=1;
  return st;
}
function roll(st){
  const rand=Math.random;
  try {Math.random=()=>.4;assert.equal(R.apply(st,st.cur,{t:'roll'}),null);}
  finally{Math.random=rand;}
}
assert.equal(R.target(R.newGame(seats)),10);
const old=setup();delete old.mithril;assert.equal(R.target(old),10);
for(const condition of ['hidden','blocked','empty']){
  const st=setup();
  if(condition==='hidden')st.r={};
  if(condition==='blocked')st.robber=st.hexes.findIndex(h=>h.t==='mithril');
  if(condition==='empty')R.RES.forEach(r=>st.bank[r]=0);
  roll(st);assert.equal(st.phase,'main');
}
let st=setup();roll(st);
assert.deepEqual(st.claims,[1,1,0]);
const pick=r=>({t:'mithril',r});
assert(R.apply(st,0,pick('ore')));
assert(R.apply(st,1,{t:'end'}));
assert(R.apply(st,1,pick('mithril')));
st.bank.ore=1;
assert.equal(R.apply(st,1,pick('ore')),null);
st=JSON.parse(JSON.stringify(st));
assert(R.apply(st,1,pick('ore')));
assert.equal(R.apply(st,1,pick('wood')),null);
assert.deepEqual(R.waiting(st),[0]);
assert.equal(R.apply(st,0,AI.act(st,0,{})),null);
assert.equal(st.phase,'main');
assert.equal(st.players[1].res.ore,1);
assert.equal(st.players[1].res.wood,1);
st=setup();R.RES.forEach(r=>st.bank[r]=Number(r==='wood'));roll(st);
assert.equal(R.apply(st,1,pick('wood')),null);assert.equal(st.phase,'main');
for(const n of [10,13,14]){
  st=setup();st.players[1].dev=Array.from({length:n-3},()=>({k:'vp'}));
  roll(st);assert.equal(st.phase==='over',n===14);
}
// Construir la misma loseta con el cargador que utiliza el navegador.
const T=global.THREE=require('../vendor/three.min.js');
require('../vendor/GLTFLoader.js');
const bytes=fs.readFileSync(__dirname+'/../assets/models/mithril.glb');
const src=fs.readFileSync(__dirname+'/../js/scene.js','utf8');
new T.GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'',g=>{
  const build=new Function('T','defModels','G',`
    const TERRAIN={mithril:{}},hexMeshes=[],hexCaps=[],tokens=[],pulses=[];
    const makeToken=()=>new T.Group(),receiveGaze=()=>{},softTex=()=>new T.Texture();
    ${src.slice(src.indexOf('let mineMap;'),src.indexOf('  /* fichas de número'))}
    return [makeHex({t:'mithril',n:5},19),pulses,hexCaps[19],tokens[19]];`);
  const [tile,pulses,ground,token]=build(T,{mithril:g.scene},R.graph(st));
  assert.equal(ground.material.name,'Terreno');
  assert.equal(token.position.y,.31);
  assert.equal(pulses.length,1);
  const halo=tile.children.find(c=>c.isPoints);
  assert(halo.geometry.attributes.position.count>5);
  assert(tile.children.some(m=>m.material?.emissiveIntensity>1.5 && m.material.name==='Mithril'));
  console.log('Mithril OK',halo.geometry.attributes.position.count);
},e=>{throw e;});
