// node tests/equilibrio.cjs 24 301226 > resultados.json
'use strict';
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const {availableParallelism}=require('node:os');
require('../js/rules.js');
require('../js/augurios.js');
require('../js/ai.js');
const R=Rules, factions=['mordor','rohan','gondor','elfos','enanos','isengard'];
const maps=['clasico','aliados','lindon','umbar'];
const reps=Number(process.argv[2]||24), base=Number(process.argv[3]||301226);
const combinations=(pool,n)=>n?pool.flatMap((f,i)=>combinations(pool.slice(i+1),n-1).map(a=>[f,...a])):[[]];
const inc=(obj,k,n=1)=>obj[k]=(obj[k]||0)+n;
function merge(to,from) {
  for (const [k,v] of Object.entries(from)) {
    if (typeof v==='number') inc(to,k,v);
    else merge(to[k]??={},v);
  }
  return to;
}
function rng(seed) {
  return ()=>{
    seed=(seed+0x6d2b79f5)|0;
    let x=Math.imul(seed^(seed>>>15),1|seed);
    x^=x+Math.imul(x^(x>>>7),61|x);
    return ((x^(x>>>14))>>>0)/4294967296;
  };
}
function leader(st) {
  const points=st.players.map((_,p)=>R.vp(st,p)), high=Math.max(...points);
  return points.indexOf(high)===points.lastIndexOf(high)?points.indexOf(high):-1;
}
function check(st,p,a) {
  if (!a || st.seq>5000) throw Error('Bloqueo '+st.phase);
  const err=R.apply(st,p,a);
  if (err) throw Error(err+' '+JSON.stringify(a));
  for (const r of R.RES) {
    let n=st.bank[r];
    if (n<0) throw Error('Banco negativo');
    for (const pl of st.players) {
      if (pl.res[r]<0) throw Error('Mano negativa');
      n+=pl.res[r];
    }
    if (n!==19) throw Error('Balance '+r);
  }
}
// La baraja usa su propio generador. Cada turno reinicia por separado
// decisiones, robos y tirada para que un cambio de plan no desplace los dados.
function step(st,mem,streams,inspect) {
  if (streams.turn!==st.turn) {
    streams.turn=st.turn;
    const t=streams.seed+Math.imul(st.turn,0x85ebca6b);
    streams.ai=rng(t^0x21431);
    streams.events=rng(t^0x72995);
    streams.dice=rng(t^0x34298);
  }
  const p=R.waiting(st)[0];
  Math.random=streams.ai;
  const a=AI.act(st,p,mem[p]);
  if (inspect) inspect(p,a);
  Math.random=a?.t==='roll'?streams.dice:a?.t==='end'?streams.deck:streams.events;
  check(st,p,a);
}
// Repetición local del mismo intervalo sin carta. El fin de turno que da
// paso a la revelación ya fue elegido por la IA antes de bifurcar.
function withoutCard(st,mem,seed,p,a) {
  const copy=structuredClone(st), memory=structuredClone(mem);
  delete copy.presagios;
  check(copy,p,a);
  const limit=copy.turn+3*copy.players.length, streams={seed,deck:rng(seed)};
  while (copy.winner<0 && copy.turn<limit) step(copy,memory,streams);
  return copy.winner;
}
function finish(window,st) {
  if (!window) return;
  const {stats,control,front,moved}=window;
  inc(stats,'appearances');
  inc(stats,'hit',Number(moved || st.presagios.used.length>0));
  inc(stats,'uses',moved?1:st.presagios.used.length);
  inc(stats,'blank',Number(control>=0));
  inc(stats,'firstBlank',Number(control===0));
  inc(stats,'firstReal',Number(st.winner===0));
  inc(stats,'real',Number(st.winner>=0));
  inc(stats,'earlier',Number(control<0 && st.winner>=0));
  inc(stats,'later',Number(control>=0 && st.winner<0));
  if (front>=0) {
    inc(stats,'leaders');
    inc(stats,'leaderBlank',Number(control===front));
    inc(stats,'leaderReal',Number(st.winner===front));
  }
}
function game(seats,seed,map,on,totals,cards) {
  Math.random=rng(seed);
  const st=R.newGame(seats.map(faction=>({name:faction,faction,ai:true})),
    {allies:map>0,lindon:map>1,navigation:map>2});
  const streams={seed,deck:rng(seed^0x69af3)}, mem=seats.map(()=>({}));
  if (on) { Math.random=streams.deck; st.presagios=Augurios.init(); }
  let front=-1, window=null, pending=null;
  const n=seats.length;
  function inspect(p,a) {
    if (a?.t!=='end' || p!==n-1 || st.turn%(3*n)!==0) return;
    finish(window,st);
    pending={front:leader(st),robber:st.robber,control:withoutCard(st,mem,seed,p,a)};
  }
  while (st.winner<0) {
    const turn=st.turn;
    step(st,mem,streams,on?inspect:null);
    if (pending) {
      const id=st.presagios.last;
      window={...pending,stats:cards[id]??={},moved:id==='valinor' && pending.robber!==st.robber};
      if (id==='orcos') inc(window.stats,'previous',st.presagios.used.length);
      pending=null;
    }
    if (turn!==st.turn && st.turn===9*n+1) front=leader(st);
  }
  finish(window,st);
  inc(totals,'games'); inc(totals,'turns',st.turn); inc(totals,'actions',st.seq);
  if (front>=0) { inc(totals,'leaders'); inc(totals,'kept',Number(st.winner===front)); }
  inc(totals.positions??={},st.winner);
  seats.forEach((f,p)=>{
    inc(totals.played??={},f);
    inc(totals.wins??={},f,Number(p===st.winner));
    if (st.lindon) inc(totals,'colonies',R.colonies(st,p).size);
  });
  return st.winner;
}
function batch({map,n,rep,base}) {
  const pair={off:{},on:{},cards:{},changed:0};
  for (const [i,group] of combinations(factions,n).entries()) {
    const seed=(base+Math.imul(1+i+20*(map+4*(n-3+2*rep)),2654435761))>>>0;
    if (rep%2) group.reverse();
    for (let j=0;j<n;j++) {
      const seats=group.slice(j).concat(group.slice(0,j));
      try {
        const a=game(seats,seed,map,false,pair.off);
        const b=game(seats,seed,map,true,pair.on,pair.cards);
        if (a!==b) pair.changed++;
      } catch (e) { throw Error([maps[map],seats,seed,e.stack].join(' ')); }
    }
  }
  return pair;
}
if (isMainThread) {
  if (!Number.isSafeInteger(reps)||reps<1||!Number.isSafeInteger(base)) throw Error('Argumentos inválidos');
  const results={},jobs=[],filter=process.argv[4];
  for(let rep=0;rep<reps;rep++) for(const map of [3,2,1,0]) for(const n of [4,3]) {
    const key=maps[map]+n;
    if (filter && filter!==key) continue;
    results[key]??={};
    jobs.push({key,map,n,rep,base});
  }
  if (!jobs.length) throw Error('Mesa desconocida');
  let done=0;
  const total=jobs.length;
  for(let i=0;i<Math.min(8,availableParallelism(),total);i++) {
    const w=new Worker(__filename,{workerData:jobs.shift()});
    w.on('message',({key,pair})=>{
      merge(results[key],pair);
      if (jobs.length) w.postMessage(jobs.shift());
      else w.terminate();
      if (++done%8===0) console.error(done*120,'partidas de',total*120);
      if (done===total) console.log(JSON.stringify({base,reps,results},null,2));
    });
  }
} else {
  const run=job=>parentPort.postMessage({key:job.key,pair:batch(job)});
  parentPort.on('message',run);
  run(workerData);
}
