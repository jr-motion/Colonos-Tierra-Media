const assert = require('node:assert/strict');
require('../js/rules.js');
require('../js/voces.js');
const R = Rules;
function game(faction, offer) {
  const st = R.newGame([{name:'Tú'}, {name:faction, faction, ai:true}, {name:'Otra'}], {});
  st.phase = 'main';
  if (offer != null) st.trade = {from:offer};
  const observe = Voces.create(R,st);
  function step(event, reject, ms=6000*st.turn) {
    st.seq++;
    if (event) st.ev.push({...event,n:++st.evn});
    const copy = JSON.stringify(st);
    const line = observe(st,0,ms,reject);
    assert.equal(JSON.stringify(st),copy);
    assert.equal(observe(st,0,ms+10000,reject),undefined);
    return line;
  }
  return {st,step};
}
const trade = {k:'trade',a:0,b:1}, raid = {k:'steal',p:0,from:1};
for (const f of ['gondor','mordor','elfos','enanos','rohan','isengard']) {
  for (const b of ['lr','la']) for (const p of [0,1]) {
    const line = game(f).step({k:'badge',p,b});
    assert.equal(line.kind,p ? b : b+'Rival');
    assert.equal(line.p,1);
  }
  for (const from of [0,1]) {
    const {st,step} = game(f,from);
    st.trade = null;
    assert.equal(step(null,1-from).kind,from ? 'refused' : 'refuse');
  }
  for (const p of [0,1]) {
    const {st,step} = game(f);
    st.players[p].dev.push({k:'vp'});
    st.b = {0:{k:'s',p},1:{k:'c',p},2:{k:'c',p},3:{k:'c',p}};
    assert.equal(step(),undefined);
    st.b[0].k = 'c';
    assert.equal(step().kind,p ? 'near' : 'threat');
  }
  const {st,step} = game(f);
  st.r[R.G.V[0].edges[0]] = 1;
  assert.equal(step({k:'build',kind:'s',p:0,id:0}).kind,'block');
  st.turn=3;
  assert.equal(step(raid,undefined,5000),undefined);
  st.turn=6;
  assert.equal(step({...raid,p:1,from:0}).kind,'attack');
  st.turn=9;
  st.phase='over';
  assert.equal(step(trade),undefined);
}
function reconcile(turn,who) {
  const {st,step} = game('enanos');
  st.relations = {1:{0:{value:-.9,turn:0}}};
  step(raid);
  st.turn=turn;
  return step({...trade,a:who}).phrase;
}
assert.match(reconcile(3,0),/Nazgûl/);
assert.doesNotMatch(reconcile(3,2),/Nazgûl/);
assert.doesNotMatch(reconcile(18,0),/Nazgûl/);
const {st,step} = game('gondor');
st.relations = {1:{0:{value:.45,turn:0}}};
const first = step(trade);
st.turn=3;
assert.equal(step(trade),undefined);
st.turn=6;
const next = step(trade);
assert.notEqual(first.phrase,next.phrase);
assert.match(next.phrase,/Otra vez|carros/);
