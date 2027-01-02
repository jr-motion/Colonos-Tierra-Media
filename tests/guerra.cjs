const assert=require('node:assert/strict');
require('../js/rules.js');
require('../js/augurios.js');
require('../js/ai.js');
const R=Rules, names=['gondor','rohan','mordor','elfos','enanos','isengard'];
const war=process.argv[3]!=='control';
const available=names.filter(id=>process.argv.includes('--historical') || R.playableFaction(id,war));
assert(available.includes('isengard'));
assert.equal(available.includes('mordor'),!war || process.argv.includes('--historical'));
let seed=7101;
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function run(n){
  const stats=Object.fromEntries(names.map(k=>[k,[0,0,0]]));
  const usage={};
  let walls=0,transfers=0,withTitle=0,winnerTitle=0,maxed=0;
  let battles=0,points=0,losses=0,turns=0,guards=0;
  for(let i=0;i<n;i++){
    if(process.argv.includes("--paired"))seed=7101+i*7919;
    const seats=available.slice();
    for(let j=seats.length-1;j;j--){const k=Math.floor(Math.random()*(j+1));[seats[j],seats[k]]=[seats[k],seats[j]];}
    const players=seats.slice(0,3+(i%2)).map(faction=>({faction,name:faction,ai:true}));
    const mem=players.map(()=>({}));
    let st=R.newGame(players,{war,lindon:i%3!==0,navigation:i%3===2,allies:!!(i&4),presagios:!!(i&8),balanced:true});
    for(let j=0;st.phase!=='over';j++){
      assert(j<6000,'bloqueo '+i);
      const p=R.waiting(st)[0],a=AI.act(st,p,mem[p]);
      const prev=(st.war?.battles||0), cities=a.t==="roll"&&st.war?R.defense(st).attack:0;
      if(a.t==='wall')walls++;
      if(a.t==='upgrade' && a.v!=null && Object.values(st.b).some(b=>b.metro===a.g))transfers++;
      const err=R.apply(st,p,a);
      assert(!err,[i,j,st.phase,JSON.stringify(a),err].join(' '));
      if(a.t==='guard')guards++;
      const key=a.t==="upgrade"?a.g+st.war.realms[p].levels[a.g]:a.t==="study"?"study":a.op==="fund"?"fund":a.t==="bank"&&R.GOODS?.includes(a.give)?"goodsTrade":null;
      if(key)usage[key]=(usage[key]||0)+1;
      if((st.war?.battles||0)!==prev)losses+=cities-R.defense(st).attack;
      if(j%53===0)st=JSON.parse(JSON.stringify(st));
      for(const r of (R.handTypes?.(st)||R.RES)){
        assert.equal(st.bank[r]+st.players.reduce((s,q)=>s+q.res[r],0),19);
        assert(st.bank[r]>=0 && st.players.every(q=>q.res[r]>=0));
      }
    }
    const titles=Object.values(st.b).filter(b=>b.metro);
    if(titles.length)withTitle++;
    if(titles.some(b=>b.p===st.winner))winnerTitle++;
    if(titles.some(b=>st.war.realms[b.p].levels[b.metro]===5))maxed++;
    battles+=(st.war?.battles||0);turns+=st.turn;
    players.forEach(({name},p)=>{
      stats[name][0]++;stats[name][1]+=+(p===st.winner);
      stats[name][2]+=(st.war?.realms[p].points||0);
      points+=(st.war?.realms[p].points||0);
    });
  }
  console.log({n,stats,battles,points,losses,guards,turns,walls,transfers,withTitle,winnerTitle,maxed,usage});
}
run(+(process.argv[2]||300));
