const assert = require('node:assert/strict');
require('../js/rules.js');
require('../js/ai.js');
function game(faction) {
  const st = Rules.newGame([faction,'gondor','rohan'].map(f => ({faction:f, name:f, ai:true})));
  st.phase='main';
  st.turn=12;
  return st;
}
function decide(st) {
  const before=structuredClone(st);
  const a=AI.act(st,0,{});
  assert.deepEqual(st,before);
  return a;
}
for (const f of ['mordor','gondor','rohan','elfos','enanos','isengard']) {
  const st=game(f);
  // Nueve puntos con una carta de desarrollo alternativa.
  for (const id of [0,5,12,24,46]) st.b[id]={p:0,k:id<12?'c':'s'};
  const pl=st.players[0];
  pl.dev=[{k:'vp',t:1},{k:'vp',t:2},{k:'plenty',t:3}];
  pl.res.ore=3;
  pl.res.wheat=2;
  const action=decide(st);
  assert.equal(action.kind,'city');
  assert.ok(!Rules.apply(st,0,action));
  assert.equal(st.winner,0);
}
function trade(f) {
  const st=game(f);
  st.cur=1;
  st.players[0].res.wood=2;
  st.trade={from:1,resp:{},give:{ore:1},get:{wood:2}};
  return decide(st).accept;
}
assert.equal(trade('elfos'),true);
assert.equal(trade('mordor'),false);

// El quinto camino da dos puntos aunque también se pueda comprar una ciudad.
const road=game('enanos');
for (const edge of Rules.G.coast.slice(0,4)) road.r[edge.id]=0;
for (const id of [0,5,12,24,46]) road.b[id]={p:0,k:id<24?'c':'s'};
Object.assign(road.players[0].res,{ore:3,wheat:2,wood:1,brick:1});
const fifth=decide(road);
assert.equal(fifth.kind,'road');
assert.ok(!Rules.apply(road,0,fifth));
assert.equal(road.winner,0);

const army=game('mordor');
army.b=structuredClone(road.b);
army.players[0].knights=2;
army.players[0].dev=[{k:'plenty',t:1},{k:'knight',t:2}];
const third=decide(army);
assert.equal(third.card,'knight');
assert.ok(!Rules.apply(army,0,third));
assert.equal(army.winner,0);

const scarce=game('elfos');
scarce.players[0].dev=[{k:'plenty',t:1}];
Object.assign(scarce.bank,{wood:0,brick:0,sheep:1,wheat:0,ore:1});
const banquet=decide(scarce);
assert.deepEqual(banquet.res.sort(),['ore','sheep']);
assert.ok(!Rules.apply(scarce,0,banquet));

// Con dos trigos, Rohan los reserva para la ciudad hasta tener dos Montaraces.
const reserve=game('rohan');
reserve.b[0]={p:0,k:'s'};
const captain=reserve.players[0];
Object.assign(captain.res,{wheat:2,ore:1,sheep:1});
captain.knights=1;
assert.equal(decide(reserve).t,'end');
captain.knights=2;
assert.equal(decide(reserve).t,'buyDev');

// Isengard aprovecha la Gran Ruta aunque el mineral sugiera ahorrar para ciudad.
const ambush=game('isengard');
ambush.b[Rules.G.coast[0].a]={p:0,k:'s'};
for (const edge of Rules.G.coast.slice(0,4)) ambush.r[edge.id]=0;
Object.assign(ambush.players[0].res,{wood:1,brick:1,ore:2});
const move=decide(ambush);
assert.equal(move.kind,'road');
assert.ok(!Rules.apply(ambush,0,move));
assert.equal(ambush.lr.p,0);
