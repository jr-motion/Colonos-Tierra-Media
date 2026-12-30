'use strict';
const assert=require('node:assert/strict');
require('../js/rules.js');
require('../js/augurios.js');
require('../js/ai.js');
const {labels,sample}=require('../js/estrategia.js');
const R=Rules, A=Augurios;
const realms=['mordor','rohan','gondor','elfos','enanos','isengard'];
// Aislar el valor de un puerto genérico en la misma ubicación.
// Solo los Elfos aportan una prima y solo se reduce en los mapas marítimos.
for (const map of [{},{allies:true},{allies:true,lindon:true},{allies:true,lindon:true,navigation:true}]) {
  for (const presagios of [false,true]) {
    const st=R.newGame(realms.slice(0,3).map(name=>({name,ai:true})),{...map,presagios});
    const port=st.ports.find(pt=>pt.type==='any');
    const v=R.graph(st).E[port.e].a;
    const k=.85+((st.hexes[0].n*7+st.hexes[4].n*3)%17)*.018;
    for (const f of realms) for (const early of [false,true]) {
      st.players[0].faction=f;
      st.ports=[];
      const base=AI.vertexScore(st,0,v,early);
      st.ports=[port];
      const premium=AI.vertexScore(st,0,v,early)-base-1;
      const expected=f==='elfos'?k*(map.lindon?1.2:2.4):0;
      assert.ok(Math.abs(premium-expected)<1e-8, f+' '+JSON.stringify(map));
    }
  }
}

let count=0;
function conserved(st){
  for(const r of R.RES){
    assert.equal(st.bank[r]+st.players.reduce((n,x)=>n+x.res[r],0),19);
    assert.ok(st.bank[r]>=0 && st.players.every(x=>x.res[r]>=0));
  }
}
function next(st) {
  const p=R.waiting(st)[0], action=AI.act(st,p,{});
  assert.equal(R.apply(st,p,action),null);
  conserved(st);
  return action;
}
for(const f of realms) {
  const demo=(id,i=0)=>sample(id,i,f);
  for (const {id} of A.cards) for (const [i] of labels(id).entries()) {
    const s=demo(id,i);
    if (s.st) conserved(s.st);
    else assert.ok(Number.isFinite(s.change));
    count++;
  }
  for(const id of ['primavera','lothlorien','pelennor']){
    assert.ok(demo(id).change>0);
    assert.equal(demo(id,1).change,0);
  }
  assert.ok(demo('valinor').change>0);
  assert.ok(demo('caradhras',1).change<0);
  assert.equal(demo('caradhras').action.r,'ore');
  assert.equal(demo('belegaer').action.t,'end');
  assert.equal(demo('belegaer',1).action.k,1);
  assert.equal(demo('belegaer',2).action.t,'bank');
  assert.equal(demo('mordor').action.t,'build');
  const discard=demo('mordor',1).action.res;
  assert.ok(!discard.ore && !discard.wheat);
  for (const id of ['rohan','erebor','ents']) {
    assert.equal(demo(id).action.presagio,id);
    if(id!=='ents') assert.ok(A.available(demo(id,1).st,0,id));
  }
  assert.notEqual(demo('rohan',2).action.t,'build');
  assert.equal(demo('ents',1).action.presagio,'ents');
  const ents=demo('ents',2).st;
  assert.equal(next(ents).presagio,undefined);
  assert.ok(A.available(ents,0,'ents'));
  if(f!=='rohan') assert.deepEqual(demo('fiesta').action.get,['wood','brick']);
  assert.notEqual(demo('fiesta',1).action.t,'fiesta');
  assert.ok(!A.available(demo('valle').st,0,'valle'));
  assert.ok(A.available(demo('valle',1).st,0,'valle'));
  assert.equal(demo('orcos').st.players[0].res.brick,1);
  assert.equal(demo('orcos',1).action.kind,'road');
  assert.notEqual(demo('orcos',2).action.t,'playDev');
  for(const i of [0,2]) assert.equal(demo('umbar',i).action.t,'end');
  for(const i of [1,3,4]) assert.equal(demo('umbar',i).action.presagio,'brick');
  assert.equal(next(demo('umbar',5).st).presagio,'brick');
  assert.ok(A.available(demo('umbar',6).st,0,'umbar'));
}
// La ciudad gana de inmediato aunque Rohan prefiera el Gran Ejército.
// El aliado no debe gastar el recurso crítico antes de comprobar la victoria.
{
  const st=R.newGame(realms.slice(0,3).map(faction=>({name:faction,faction,ai:true})),
      {presagios:true,allies:true});
  st.turn=13;st.phase='main';st.cur=1;
  st.presagios.round=3;st.presagios.order=['erebor'];A.advance(st);
  const pl=st.players[1];
  for(const [r,n] of Object.entries({ore:2,wheat:2,brick:1,sheep:1})){
    st.bank[r]-=n;pl.res[r]=n;
  }
  for(const v of R.G.V){
    if (!R.freeVertex(st,v.id)) continue;
    st.b[v.id]={p:1,k:R.count(st,1,'c')<3?'c':'s'};
    if (R.vp(st,1)===9) break;
  }
  const action=next(st);
  assert.equal(action.kind,'city');
  assert.equal(action.presagio,'erebor');
  assert.equal(st.winner,1);
}
// El orden de los mazos es inaccesible durante toda la decisión.
// Solo se permite consultar el número de cartas de desarrollo restantes.
let seed=301226;
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
for (const n of [3,4]) for(const navigation of [false,true]) {
  const st=R.newGame(realms.slice(0,n).map(faction=>({name:faction,faction,ai:true})),
    {presagios:true,allies:true,lindon:navigation,navigation});
  const mem=st.players.map(()=>({}));
  while(st.winner<0) {
    const p=R.waiting(st)[0], m=st.presagios;
    const forbidden=()=>{throw Error('Consulta de una carta futura');};
    const view={...st,presagios:{...m},deck:new Proxy(st.deck,{
      get:(deck,key)=>key==='length'?deck.length:forbidden()
    })};
    Object.defineProperty(view.presagios,'order',{get:forbidden});
    const action=AI.act(view,p,mem[p]);
    assert.ok(action && st.seq<5000);
    assert.equal(R.apply(st,p,action),null);
    conserved(st);
  }
}
console.log(count,'casos de IA y cuatro partidas con el orden del mazo oculto OK');
