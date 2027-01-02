const assert=require('node:assert/strict');
require('../js/rules.js');
require('../js/augurios.js');
const R=Rules;
function game(opts={}){
  const s=R.newGame(['gondor','rohan','elfos'].map(faction=>({faction,name:faction})),{war:true,...opts});
  s.phase='main';
  s.b={1:{p:0,k:'c'},2:{p:1,k:'c'},3:{p:2,k:'s'}};
  return s;
}
function grant(s,p,g,n){
  s.players[p].res[g]+=n;s.bank[g]-=n;
}
function seven(s){
  const random=Math.random;
  try{
    const dice=[0,.99,0];
    Math.random=()=>dice.shift()??0;
    s.phase='roll';
    assert.equal(R.apply(s,s.cur,{t:'roll'}),null);
  }finally{Math.random=random}
}
const w=game(),wall=v=>R.apply(w,0,{t:'wall',v});
grant(w,0,'brick',8);
assert(wall('2'));assert(wall('3'));
for(let i=1;i<=3;i++){
  const v=String(3+i);
  w.b[v]={p:0,k:'c'};
  assert.equal(wall(v),null);
  assert(wall(v));
  assert.equal(R.handLimit(w,0),7+2*i);
}
assert(wall('1'));
assert.equal(w.players[0].res.brick,2);
assert.equal(R.handLimit(w,1),7);
for(const n of [7,8,9,10]){
  const s=game({presagios:true});
  s.presagios.active='mordor';
  s.b[1].wall=true;
  grant(s,0,'coin',n);
  seven(s);
  assert.equal(s.disc[0]||0,n===9?1:n===10?5:0);
  assert.equal(Augurios.seven(s)[0],n===10?5:0);
}
for(const g of R.GOODS){
  let s=game();
  function upgrade(p,v){
    s.cur=p;
    return R.apply(s,p,{t:'upgrade',g,v});
  }
  for(const p of [0,1]){
    s.war.realms[p].levels[g]=3;
    grant(s,p,g,5);
    s.b[p+1].wall=true;
  }
  assert(upgrade(0,'2'));
  assert.equal(s.players[0].res[g],5);
  assert.equal(upgrade(0,'1'),null);
  assert.equal(upgrade(1),null);
  assert.equal(R.vp(s,0),4);
  assert.equal(R.vp(s,1),2);
  assert.equal(R.defense(s).attack,2);
  assert.equal(upgrade(1,'2'),null);
  assert.equal(s.players[1].res[g],1);
  assert(upgrade(0,'1'));
  assert.equal(R.vp(s,0),2);
  assert.equal(R.vp(s,1),4);
  assert.equal(s.b[1].wall,true);
  s=JSON.parse(JSON.stringify(s));R.restoreCities(s);
  s.war.step=6;
  grant(s,0,'brick',6);
  seven(s);
  assert.equal(s.disc[0],4);
  assert.equal(s.b[1].k,'s');
  assert.equal(R.handLimit(s,0),7);
  assert.equal(s.b[2].metro,g);
  assert.equal(R.handLimit(s,1),9);
}
const s=game();
s.war.realms[0].levels={coin:3,cloth:3,paper:3};
grant(s,0,'coin',5);grant(s,0,'paper',2);
const up=g=>R.apply(s,0,{t:'upgrade',g,v:'1'});
assert.equal(up('coin'),null);
assert(up('paper'));
assert.equal(up('coin'),null);
assert.equal(s.players[0].res.coin,0);
assert(R.apply(s,0,{t:'risk',v:'1'}));
delete s.b[2];s.war.step=6;
seven(s);
assert.equal(s.b[1].k,'c');
assert.equal(s.war.battles,1);
const victory=game();
victory.war.realms[0].levels.paper=3;
victory.war.realms[0].points=6;
grant(victory,0,'paper',2);
assert.equal(R.apply(victory,0,{t:'upgrade',g:'paper',v:'1'}),null);
assert.equal(victory.winner,0);
console.log('Murallas, siete, Presagios, disputa, traslado, asalto, guardado y victoria OK');
