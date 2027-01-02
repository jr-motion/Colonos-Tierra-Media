const assert=require('node:assert/strict');
require('../js/rules.js');
require('../js/augurios.js');
const R=Rules;
const seats=['gondor','elfos','mordor'].map(faction=>({name:faction,faction}));
function start(opts={}){
  const s=R.newGame(seats,{war:true,...opts});
  s.phase='main';
  return s;
}
function grant(s,p,r,n){
  s.players[p].res[r]+=n;
  s.bank[r]-=n;
}
function at(s,t,p=0,k='c'){
  const h=s.hexes.findIndex(x=>x.t===t);
  const v=R.graph(s).H[h].v[0];
  s.b[v]={p,k};
  return h;
}
for(const [t,r,g] of [['forest','wood','paper'],['pasture','sheep','cloth'],['mountains','ore','coin'],['fields','wheat','wheat'],['hills','brick','brick']]){
  const s=start(),h=at(s,t);
  s.hexes[h].n=13;
  R.produce(s,13);
  assert.equal(s.players[0].res[r],g===r?2:1);
  assert.equal(R.cards(s.players[0]),2);
  assert.equal(s.bank[g],g===r?17:18);
  s.robber=h;
  R.produce(s,13);
  assert.equal(R.cards(s.players[0]),2);
}
const s=start(), act=(t,data={})=>R.apply(s,0,{t,...data});
for(const g of R.GOODS)grant(s,0,g,7);
assert(act('upgrade',{g:'coin'}));
at(s,'forest');
for(const g of R.GOODS){
  for(let i=1;i<=3;i++){
    assert.equal(act('upgrade',{g}),null);
    assert.equal(s.war.realms[0].levels[g],i);
  }
  assert.equal(s.bank[g],17);
  assert(act('upgrade',{g}));
}
assert.equal(R.rate(s,0,'paper'),2);
assert.equal(act('study',{r:'ore'}),null);
assert(act('study',{r:'brick'}));
s.war.realms[0].units.push({level:3,active:false});
assert.equal(act('guard',{op:'fund',i:0}),null);
assert.equal(R.defense(s).strength,3);
s.b={};
assert.equal(R.rate(s,0,'paper'),4);
assert.equal(s.war.realms[0].levels.paper,3);
const old=start();
for(const g of R.GOODS){
  delete old.bank[g];
  for(const pl of old.players)delete pl.res[g];
}
for(const realm of old.war.realms)delete realm.levels;
R.restoreCities(old);
assert.deepEqual(old.war.realms[0].levels,{cloth:0,coin:0,paper:0});
grant(old,0,'cloth',8);
grant(old,1,'paper',1);
assert.equal(R.apply(old,0,{t:'offer',give:{cloth:1},get:{paper:1}}),null);
assert.equal(R.apply(old,1,{t:'respond',accept:true}),null);
old.phase='discard';old.after='main';old.disc={0:4};
assert.equal(R.apply(old,0,{t:'discard',res:{cloth:3,paper:1}}),null);
const hex=at(old,'forest',1,'s');
assert.equal(R.apply(old,0,{t:'robber',hex}),null);
assert.equal(old.players[0].res.cloth,5);
assert.equal(R.apply(old,0,{t:'bank',give:'cloth',get:'coin'}),null);
assert.equal(old.players[0].res.coin,1);
const winter=start({presagios:true});
winter.presagios.active='caradhras';
winter.hexes[at(winter,'mountains')].n=13;
R.produce(winter,13);
assert.equal(winter.players[0].res.ore,0);
assert.equal(winter.players[0].res.coin,1);
assert.deepEqual(R.handTypes(start({war:false})),R.RES);
console.log('Mercancías, niveles, comercio, robo, descarte, invierno y migración OK');
