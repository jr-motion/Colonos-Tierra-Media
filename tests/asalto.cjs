const assert=require('node:assert/strict');
require('../js/rules.js');
const R=Rules;
const players=['gondor','mordor','elfos'].map(name=>({faction:name,name}));
function game(){
  const s=R.newGame(players,{war:true});
  s.phase='main';s.turn=1;
  for(const r of R.RES){s.players[0].res[r]=5;s.bank[r]-=5}
  return s;
}
function roll(s,die=1){
  const original=Math.random;
  try{
    let i=0;
    Math.random=()=>i++<2?0:(die-.5)/6;
    s.phase='roll';
    assert.equal(R.apply(s,0,{t:'roll'}),null);
    assert.equal(s.war.die,die);
  }finally{Math.random=original}
}
const s=game(), order=(op,i=0)=>R.apply(s,0,{t:'guard',op,i});
assert(order('activate'));
assert.equal(order('recruit'),null);
assert(order('promote'));
assert.equal(order('activate'),null);
assert(order('activate'));
s.turn+=3;
assert.equal(order('promote'),null);
assert(order('promote'));
s.turn+=3;
assert.equal(order('promote'),null);
assert(order('promote'));
assert.deepEqual(s.players[0].res,{cloth:0,paper:0,coin:0,wood:5,brick:5,ore:2,sheep:2,wheat:4});
assert.equal(R.defense(s).strength,3);
assert.equal(order('recruit',1),null);
assert(order('recruit',2));
s.b={1:{p:0,k:'c'},2:{p:1,k:'c'},3:{p:2,k:'c'}};
for(const die of [4,5,6,1,2,3,1,2,3])roll(s,die);
assert.equal(s.war.step,6);
const saved=JSON.parse(JSON.stringify(s));
roll(saved);
assert.equal(saved.war.step,0);
assert.equal(R.defense(saved).strength,0);
assert.equal(saved.war.realms[0].points,1);
assert.equal(R.vp(saved,0),3);
assert.equal(R.defense(saved).attack,3);
const tie=game();
tie.b={1:{p:0,k:'c'},2:{p:1,k:'c'}};
tie.war.step=6;
for(const i of [0,1])tie.war.realms[i].units.push({level:1,active:true});
roll(tie);
assert.deepEqual(tie.war.realms.map(r=>r.points),[0,0,0]);
assert.equal(R.defense(tie).attack,2);
tie.b[3]={p:0,k:'c'};
assert.equal(R.apply(tie,0,{t:'risk',v:'3'}),null);
tie.war.step=6;
roll(tie);
assert.deepEqual(Object.values(tie.b).map(b=>b.k),['c','s','s']);
const empty=game();
empty.war.step=6;
empty.war.realms[0].units.push({level:2,active:true});
roll(empty);
assert.equal(R.vp(empty,0),0);
assert.equal(R.defense(empty).strength,0);
const old=R.newGame(players);
assert(!old.war);
old.phase='main';
assert(R.apply(old,0,{t:'guard',op:'recruit',i:0}));
console.log('Asaltos, costes, límites, empates, recarga y partida sin expansión OK');
