const assert = require('node:assert/strict');
require('../js/rules.js');
require('../js/ai.js');
const R = Rules;
function game() {
  const st = R.newGame(['elfos','mordor','gondor'].map((faction,i) =>
    ({faction,name:faction,ai:i!==1})));
  st.phase='main';
  st.turn=12;
  st.b[0]={p:0,k:'s'};
  Object.assign(st.players[0].res,{ore:2,wheat:2,sheep:1});
  st.players[1].res.ore=1;
  return st;
}
function apply(st,p,a) {
  const err=R.apply(st,p,a);
  assert.ok(!err,err);
}
const act=(st,p=0)=>AI.act(st,p,{});
const st=game();
const offer=act(st);
assert.equal(offer.t,'offer');
assert.deepEqual(offer.give,{sheep:1});
assert.deepEqual(offer.get,{ore:1});
apply(st,0,offer);
assert.deepEqual(R.waiting(st),[1]);
assert.equal(act(st),null);
const declined=JSON.parse(JSON.stringify(st));
apply(declined,1,{t:'respond',accept:false});
assert.equal(declined.trade,null);
assert.equal(R.relation(declined,0,1),0);
for (const turns of [0,3,6,9,12]) {
  declined.turn=12+turns;
  assert.equal(act(declined).t,'end');
}
declined.turn=27;
assert.equal(act(declined).t,'offer');
apply(st,1,{t:'respond',accept:true});
assert.equal(act(st).kind,'city');
const trust=R.relation(st,0,1);
assert.ok(trust>0);
st.turn+=6;
assert.equal(R.relation(JSON.parse(JSON.stringify(st)),0,1),trust/2);

const blocked=game();
blocked.cur=1;
blocked.b={};
const vertex=R.G.V.find(v=>v.edges.length===3);
blocked.r[vertex.edges[0]]=1;
blocked.r[vertex.edges[1]]=0;
blocked.r[vertex.edges[2]]=0;
Object.assign(blocked.players[1].res,R.COST.settlement);
apply(blocked,1,{t:'build',kind:'settlement',id:vertex.id});
assert.ok(R.relation(blocked,0,1)<0);
assert.equal(R.relation(blocked,1,0),0);

for (const choose of [false,true]) {
  const raid=game();
  raid.cur=1;
  raid.phase='robber';
  raid.after='main';
  const hex=raid.hexes.findIndex(h=>h.n);
  const [a,,b]=R.G.H[hex].v;
  raid.b={[a]:{p:0,k:'s'},[b]:{p:2,k:'s'}};
  if (choose) raid.players[2].res.wood=1;
  apply(raid,1,{t:'robber',hex});
  if (choose) apply(raid,1,{t:'steal',from:0});
  assert.ok(R.relation(raid,0,1)<R.relation(raid,2,1));
  assert.ok(R.relation(raid,2,1)<0);
}

// Una oferta ajustada cambia con la relación. La amenaza de victoria manda.
const close=game();
close.cur=1;
close.trade={from:1,resp:{},give:{wood:1},get:{sheep:1}};
assert.equal(act(close).accept,false);
close.relations={0:{1:{turn:12,value:1}}};
assert.equal(act(close).accept,true);
close.turn+=18;
assert.equal(act(close).accept,false);
close.turn=12;
for (const id of [4,8,14,22]) close.b[id]={p:1,k:'c'};
assert.equal(act(close).accept,false);

// Una segunda IA no interrumpe al humano ni con la misma oferta ni con otra.
const retry=game();
apply(retry,0,act(retry));
apply(retry,1,{t:'respond',accept:false});
retry.cur=2;
retry.b[4]={p:2,k:'s'};
Object.assign(retry.players[2].res,{ore:2,wheat:2,sheep:1});
retry.turn++;
assert.ok(!act(retry,2).order.includes(1));
retry.turn=18;
assert.ok(!act(retry,2).order.includes(1));
retry.players[2].res.sheep=0;
retry.players[2].res.brick=1;
assert.ok(act(retry,2).order.includes(1));

// Las manos privadas no cambian la propuesta. El motor omite consultas imposibles.
const impossible=game();
Object.assign(impossible.players[1].res,{ore:0,wood:1});
assert.deepEqual(act(impossible),offer);
apply(impossible,0,offer);
assert.equal(impossible.trade,null);
assert.deepEqual(R.waiting(impossible),[0]);

// La cola sobrevive a una carga y una aceptación termina el intercambio.
const queued=game();
queued.players[2].res.ore=1;
apply(queued,0,{...offer,order:[2,1]});
assert.ok(R.apply(queued,1,{t:'respond',accept:true}));
apply(queued,2,{t:'respond',accept:false});
const saved=JSON.parse(JSON.stringify(queued));
assert.deepEqual(R.waiting(saved),[1]);
apply(saved,1,{t:'respond',accept:true});
assert.equal(saved.trade,null);
assert.equal(saved.players[1].res.sheep,1);
assert.ok(R.apply(saved,2,{t:'respond',accept:true}));

// Cada reino es capaz de iniciar un trato y reserva el coste de la ciudad.
for (const faction of ['mordor','rohan','gondor','elfos','enanos','isengard']) {
  const match=game();
  match.players[0].faction=faction;
  match.players[0].res.sheep=2;
  const before=structuredClone(match);
  const a=act(match);
  assert.deepEqual(match,before);
  assert.equal(a.t,'offer',faction);
  assert.deepEqual(a.give,{sheep:1});
  assert.deepEqual(a.get,{ore:1});
  match.relations={0:{1:{turn:12,value:1}}};
  for (const id of [4,8,14,22]) match.b[id]={p:1,k:'c'};
  assert.notEqual(act(match).t,'offer');
}

// Una buena relación nunca justifica deshacer una ciudad que daría la victoria.
const finish=game();
finish.cur=1;
for (const id of [4,8,14,22,32]) finish.b[id]={p:0,k:id<20?'c':'s'};
Object.assign(finish.players[0].res,{ore:3,wheat:2});
finish.players[1].res.wood=4;
finish.relations={0:{1:{turn:12,value:1}}};
apply(finish,1,{t:'offer',give:{wood:4},get:{ore:1}});
assert.equal(act(finish).accept,false);
assert.ok(R.waiting(finish).includes(2));
apply(finish,0,act(finish));
apply(finish,2,act(finish,2));
assert.equal(finish.trade,null);
