// node tests/augurios.cjs
'use strict';
const assert=require('node:assert/strict');
require('../js/rules.js');
require('../js/augurios.js');
const R=Rules,A=Augurios,seats=['Gondor','Rohan','Isengard','Mordor'].map(name=>({name}));
function game(id,opts={}){
  const st=R.newGame(seats,{presagios:true,...opts});
  st.turn=13;st.phase='main';
  st.presagios.round=3;st.presagios.order=[id];A.advance(st);
  return st;
}
function conserved(s){
  for(const r of R.RES){
    assert.equal(s.bank[r]+s.players.reduce((n,x)=>n+x.res[r],0),19);
    assert.ok(s.bank[r]>=0 && s.players.every(x=>x.res[r]>=0));
  }
}
function give(s,p,r,n){s.bank[r]-=n;s.players[p].res[r]+=n;conserved(s);}
function apply(s,a,p=s.cur){assert.equal(R.apply(s,p,a),null);conserved(s);}
function roll(s,n){
  s.phase='roll';
  const random=Math.random,values=[.36,(n-4+.5)/6];
  try{Math.random=()=>values.shift();apply(s,{t:'roll'});}
  finally{Math.random=random;}
  assert.equal(s.dice[0]+s.dice[1],n);
}
assert.ok(!R.newGame(seats).presagios);
for(const n of [3,4]){
  const s=R.newGame(seats.slice(0,n),{presagios:true});
  s.turn=1;
  const order=[];
  for(let turn=1;turn<=45*n;turn++){
    s.phase='main';
    const old=s.presagios.last;
    apply(s,{t:'end'});
    const m=s.presagios;
    assert.equal(m.round,Math.floor(turn/n)+1);
    assert.equal(m.last!==old,turn%(3*n)===0);
    if(m.last!==old)order.push(m.last);
    assert.equal(m.active,m.round<=m.until?m.last:null);
  }
  assert.equal(new Set(order.slice(0,14)).size,14);
  for(let i=0;i<14;i+=2)assert.notEqual(A.byId[order[i]].weather,A.byId[order[i+1]].weather);
}
for(const [id,t,r] of [['primavera','pasture','sheep'],['pelennor','fields','wheat'],['lothlorien','forest','wood'],['caradhras','mountains','ore']]){
  const s=game(id), h=s.hexes.findIndex(x=>x.t===t);
  s.hexes.forEach((v,i)=>v.n=i===h?6:0);
  for(const i of [0,3])s.b[R.G.H[h].v[i]]={p:0,k:'c'};
  s.b[R.G.H[h].v[5]]={p:1,k:'s'};
  const delta=r==='ore'?-1:1;
  roll(s,6);
  assert.equal(s.players[0].res[r],4+delta);
  assert.equal(s.players[1].res[r],r==='ore'?1:2);
  roll(s,6);
  assert.equal(s.players[0].res[r],8+delta);
}
{
  const s=game('primavera',{lindon:true});
  give(s,2,'sheep',15);
  s.exploration=false;
  s.hexes.forEach(x=>x.n=0);
  for(const [t,p] of [['pasture',0],['mithril',2]]){
    const h=s.hexes.findIndex(x=>x.t===t);
    s.hexes[h].n=6;s.b[R.graph(s).H[h].v[0]]={p,k:'s'};
    if(!p)s.b[R.graph(s).H[h].v[3]]={p:1,k:'s'};
  }
  s.hexes.forEach(x=>{if(x.t!=='pasture'&&x.t!=='mithril')x.n=0;});
  roll(s,6);assert.ok(s.presagios.pending);
  apply(s,{t:'mithril',r:'sheep'},2);
  assert.equal(s.bank.sheep,1);assert.deepEqual(s.presagios.used,[]);
}
{
  const s=game('mordor');
  give(s,0,'wood',7);give(s,1,'ore',8);give(s,2,'brick',6);
  roll(s,7);assert.deepEqual(s.disc,{0:1,1:4});
  apply(s,{t:'discard',res:{wood:1}},0);apply(s,{t:'discard',res:{ore:4}},1);
  give(s,0,'wood',1);roll(s,7);assert.deepEqual(s.disc,{});
  s.presagios.order=['valinor'];s.presagios.round=6;s.robber=2;s.pirate=3;
  A.advance(s);assert.equal(s.hexes[s.robber].t,'desert');assert.equal(s.pirate,3);
  assert.equal(s.presagios.active,null);assert.equal(R.cards(s.players[0]),7);
}
for(const id of ['valle','belegaer']){
  const s=game(id,{allies:true});
  if(id==='belegaer')s.b[R.G.E[s.ports.find(t=>t.type==='wood').e].a]={p:0,k:'s'};
  give(s,0,'wood',4);
  apply(s,{t:'ally',k:1,give:'wood',get:'ore'});
  assert.equal(R.rate(s,0,'wood'),3);
  apply(s,{t:'bank',give:'wood',get:'ore'});
  assert.equal(R.rate(s,0,'wood'),id==='valle'?4:2);
}
{
  const s=game('fiesta');
  give(s,0,'sheep',1);give(s,0,'wheat',1);
  assert.ok(R.apply(s,0,{t:'fiesta',get:['ore','ore']}));
  apply(s,{t:'fiesta',get:['ore','brick']});
  assert.equal(s.players[0].res.ore,1);assert.ok(!A.available(s,0,'fiesta'));
}
for(const type of ['wood','any']){
  const s=game('valle');
  const rate=type==='wood'?2:3;
  s.b[R.G.E[s.ports.find(t=>t.type===type).e].a]={p:0,k:'s'};
  assert.equal(R.rate(s,0,'wood'),rate);
  give(s,0,'wood',rate);
  apply(s,{t:'bank',give:'wood',get:'ore'});
  assert.ok(A.available(s,0,'valle'));
  if(type==='wood'){
    give(s,0,'brick',2);
    assert.ok(R.apply(s,0,{t:'bank',give:'brick',get:'ore'}));
    assert.ok(A.available(s,0,'valle'));
    give(s,0,'brick',1);
    apply(s,{t:'bank',give:'brick',get:'ore'});
    assert.equal(R.rate(s,0,'brick'),4);
    assert.equal(R.rate(s,0,'wood'),2);
  }
}
{
  const s=game('rohan');
  s.r[0]=0;
  const a={t:'build',kind:'settlement',id:R.legalSettlements(s,0)[0]};
  assert.deepEqual(R.buildQuote(s,0,'settlement').cost,R.COST.settlement);
  assert.deepEqual(R.buildQuote(s,0,'settlement','rohan').cost,{wood:1,brick:1,sheep:2});
  for(const r of ['wood','brick','sheep'])give(s,0,r,1);
  assert.ok(R.apply(s,0,a));
  assert.ok(R.apply(s,0,{...a,presagio:'rohan'}));
  give(s,0,'wheat',1);
  apply(s,a);
  assert.ok(A.available(s,0,'rohan'));
  assert.equal(R.cards(s.players[0]),0);
  A.advance(s);A.advance(s);
  assert.deepEqual(R.buildQuote(s,0,'settlement','rohan').cost,R.COST.settlement);
}
for(const id of ['rohan','erebor','ents','umbar']){
  const s=game(id,{allies:true});
  const kind=id==='rohan'?'settlement':id==='erebor'?'city':'road';
  if(kind==='settlement')s.r[0]=0;else s.b[0]={p:0,k:'s'};
  const at={city:R.legalCities,settlement:R.legalSettlements,road:R.legalRoads}[kind](s,0)[0];
  const a={t:'build',kind,id:at,presagio:id==='umbar'?'brick':id};
  const cost=R.buildQuote(s,0,kind,a.presagio).cost;
  assert.ok(R.apply(s,0,a));assert.ok(A.available(s,0,id));
  for(const [r,n] of Object.entries(cost))give(s,0,r,n);
  apply(s,a);assert.equal(R.cards(s.players[0]),0);assert.ok(!A.available(s,0,id));
}
for(const navigation of [false,true]){
  const s=game('umbar',{lindon:true,navigation,allies:true});
  for(const v of R.G.V){
    s.b={[v.id]:{p:0,k:'s'}};
    if(R.legalShips(s,0).length)break;
  }
  const id=R.legalShips(s,0)[0];assert.notEqual(id,undefined);
  for(const r of ['wood','sheep','ore'])give(s,0,r,1);
  assert.ok(R.apply(s,0,{t:'build',kind:'ship',id}));
  apply(s,{t:'build',kind:'ship',id,presagio:'ore'});
  assert.ok(!A.available(s,0,'umbar'));
}
{
  const s=game('ents',{allies:true,lindon:true});
  apply(s,{t:'ally',k:0});
  assert.deepEqual(R.buildQuote(s,0,'road','ents').cost,{brick:1});
  assert.deepEqual(R.buildQuote(s,0,'ship','ents').cost,{sheep:2});
}
{
  const s=game('orcos');
  s.players[0].dev=[{k:'knight',t:0},{k:'knight',t:0}];
  apply(s,{t:'playDev',card:'knight'});
  assert.equal(s.phase,'robber');assert.equal(s.players[0].res.brick,1);
  s.phase='roll';s.devPlayed=false;apply(s,{t:'playDev',card:'knight'});
  assert.equal(s.players[0].res.brick,1);
}
{
  const s=game('valinor');
  s.presagios.order=['orcos'];s.presagios.round=6;
  s.players[0].knights=3;s.players[1].knights=1;
  A.advance(s);conserved(s);
  assert.deepEqual(s.players.map(p=>p.res.brick),[1,1,0,0]);
  assert.deepEqual(s.presagios.used,[0,1]);
  s.presagios.order=['mordor'];s.presagios.round=9;
  A.advance(s);roll(s,7);
  give(s,0,'wheat',6);roll(s,7);assert.deepEqual(s.disc,{0:1});
  apply(s,{t:'discard',res:{wheat:1}});give(s,0,'wheat',1);give(s,1,'sheep',6);
  roll(s,7);assert.deepEqual(s.disc,{1:1});
}
console.log('14 presagios · rondas, costes, banco, Aliados y navegación OK');
