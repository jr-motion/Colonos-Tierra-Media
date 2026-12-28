// node tests/bruma.cjs · Reglas, exploración compartida, escena y ensayo sin guardado.
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs');
global.window=global;
const T=global.THREE=require('../vendor/three.min.js');
require('../js/rules.js');
require('../js/ai.js');
require('../js/bruma.js');
require('../js/rebano.js');
const R=Rules;
const seats=['elfos','rohan','gondor'].map(faction=>({name:faction,faction}));
function create(){
  const st=R.newGame(seats,{lindon:true,allies:true});
  st.phase='main';
  for(const r of R.RES){st.players[0].res[r]=6;st.bank[r]-=6;}
  return st;
}
const G=R.graph(create());
const saved=st=>JSON.parse(JSON.stringify(st));
const ship=id=>({t:'build',kind:'ship',id});
for(const {a,b,legs:[first,last]} of G.crossings){
  let st=create();
  const id=R.island(b), hi=id===1?19:22;
  st.b[a]={p:0,k:'s'};
  const orig=saved(st.hexes);
  const old=saved(st);
  delete old.exploration;
  assert.equal(R.hidden(old,hi),false);
  assert(st.hexes.slice(19).every((_,i)=>R.hidden(st,i+19)));
  assert(R.apply(st,0,ship(last)));
  assert.equal(R.exploration(st,id),0);
  assert.equal(R.apply(st,0,ship(first)),null);
  st=saved(st);
  assert.equal(R.exploration(st,id),1);
  assert.equal(R.hidden(st,hi),true);
  st.phase='robber';
  const before=saved(st);
  for(let i=19;i<25;i++)assert(R.apply(st,0,{t:'robber',hex:i}));
  assert.deepEqual(st,before);
  assert(AI.act(st,0,{}).hex<19);
  st.phase='main';
  const hidden=saved(st);
  // Detectar cualquier lectura de recursos o números secretos al valorar una playa.
  for(let i=19;i<25;i++) hidden.hexes[i]=new Proxy({}, {get(){throw Error('La IA miró bajo la niebla');}});
  assert.equal(AI.vertexScore(hidden,0,b,false),AI.vertexScore(st,0,b,false));
  AI.act(hidden,0,{});
  assert.equal(R.apply(st,0,ship(last)),null);
  st=saved(st);
  assert.deepEqual(st.hexes,orig);
  assert.equal(R.exploration(st,id),2);
  assert.equal(R.exploration(st,3-id),0);
  for(let i=0;i<3;i++)assert(!R.hidden(st,hi+i));
  assert.equal(st.ev.filter(e=>e.k==='discover').length,1);
  const second=G.crossings.find(c=>c.a!==a && R.island(c.b)===id);
  st.cur=1;st.b[second.a]={p:1,k:'s'};
  for(const r of ['wood','sheep']){st.players[1].res[r]=2;st.bank[r]-=2;}
  for(const e of second.legs)assert.equal(R.apply(st,1,ship(e)),null);
  assert.equal(st.ev.filter(e=>e.k==='discover').length,1);
  st.phase='robber';
  assert.equal(R.apply(st,1,{t:'robber',hex:hi}),null);
}
const parent=new T.Group();
for(const id of [1,2]){
  const bank=LindonMist.bank(parent,0);
  const meadow=new T.Group();
  meadow.userData.relief=new T.Group();
  const shared=new T.MeshStandardMaterial();
  const rock=new T.Mesh(new T.BoxGeometry(),[shared,shared]);
  rock.castShadow=true;
  meadow.add(rock);
  bank.land.add(meadow);
  const flock=createFlock([meadow]);
  assert.equal(bank.update(.05,false),1);
  assert(!bank.land.visible);
  flock.update(1,false,true,true);
  assert.equal(flock.mesh.count,0);
  bank.sync(1,true);
  assert(bank.update(.32,false)>.5);
  assert.equal(bank.update(.85,false),.5);
  assert(!bank.land.visible);
  assert.equal(parent.children.length,1);
  assert.equal(parent.children[0],bank.land,'Solo el mar dibuja la bruma');
  bank.sync(2,true);
  const cover=bank.update(.2,false);
  assert(cover>0 && cover<.5 && bank.land.visible && bank.land.position.y===0);
  flock.update(2,false,true,true);
  assert.equal(flock.mesh.count,0);
  const first=rock.material[0];
  assert.notEqual(first,shared);
  assert.equal(rock.material[1],first);
  assert(first.opacity>0 && first.opacity<.1 && first.transparent && !rock.castShadow);
  assert.equal(shared.opacity,1);
  bank.sync(2,false);
  assert.equal(bank.update(0,false),cover);
  let prev=first.opacity;
  for(let i=0;i<15;i++){
    bank.update(.1,false);
    assert.equal(bank.land.position.y,0);
    assert(first.opacity>=prev && first.opacity-prev<.12);
    prev=first.opacity;
  }
  assert.equal(bank.update(.12,false),0);
  assert.equal(rock.material[0],shared);
  assert(rock.castShadow);
  assert(bank.land.visible && bank.land.position.y===0);
  flock.update(3,false,true,true);
  assert(flock.mesh.count>0);
  bank.dispose();flock.dispose();
  assert.equal(parent.children.length,0);
  const resumed=LindonMist.bank(parent,1);
  assert(!resumed.land.visible && resumed.update(0,false)===.5);
  resumed.sync(2,true);
  assert.equal(resumed.update(0,true),0);
  assert(resumed.land.visible);
  resumed.dispose();
}
console.log('OK · ocho rutas, dos rivales, niebla, IA, guardado, Nazgûl, rebaño y movimiento reducido');

// Los dos recorridos de la guía ejecutan la función de la interfaz y el motor de reglas.
const src=fs.readFileSync('js/app.js','utf8');
const demo=src.slice(src.indexOf('async function lindonDemo()'),src.indexOf('async function finalDemo'));
async function walk(first){
  const nav={buttons:[],replaceChildren(){this.buttons=[];},appendChild(b){this.buttons.push(b);},
    querySelectorAll(){return this.buttons;},insertAdjacentHTML(){},firstChild:{}};
  const panel={querySelector:s=>s==='nav'?nav:{}};
  let st;
  const env={R,AI_NAMES:{},S:{init(){},build(state){st=state;},pause(){},sync(){},playEvents(){},showSpots(){}},
    $:()=>({remove(){}}),document:{body:{appendChild(){}},createElement:()=>panel},
    progress(){},loadSettings(){},setTimeout:f=>f(),toast:msg=>assert.fail(msg)};
  await new Function(...Object.keys(env),demo+';return lindonDemo();')(...Object.values(env));
  for (let k=0;k<6;k++)nav.buttons[k ? 0 : first].onclick();
  assert.equal(R.vp(st,0),6);
  assert.equal(R.colonies(st,0).size,2);
  for(const r of R.RES)assert.equal(st.bank[r],19);
}
Promise.all([walk(0),walk(1)]).then(()=>console.log('OK · guía completa en ambos sentidos'));
