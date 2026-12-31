// Doce variantes, 3 y 4 jugadores. Reanudar desde JSON también en fases intermedias.
'use strict';
const assert=require('node:assert/strict');
for(const id of ['rules','augurios','ai','presagios-partida'])require('../js/'+id+'.js');
const R=Rules, UI=PresagioUI, count=Number(process.argv[2]||30);
const factions=['mordor','rohan','gondor','elfos','enanos','isengard'];
const seen=new Set(), actions={}, phases={}, climates=new Set();
let games=0, saves=0, steps=0;
for(const map of ['clasico','lindon','umbar'])for(const allies of [false,true])for(const presagios of [false,true]){
  const opts={allies,presagios,lindon:map!=='clasico',navigation:map==='umbar'};
  for(let i=0;i<count;i++){
    let seed=301226+games++*7919;
    Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const seats=Array.from({length:3+i%2},(_,j)=>({name:'Reino '+j,faction:factions[(i+j)%6],ai:true}));
    let st=R.newGame(seats,opts),mem=seats.map(()=>({}));
    assert.equal(!!st.presagios,presagios);
    while(st.winner<0){
      const m=st.presagios;
      const p=R.waiting(st)[0], a=AI.act(st,p,mem[p]);
      assert(a&&st.seq<5000,'Bloqueo en '+st.phase);
      if(st.phase==='main'&&a.t==='build'){
        const options=UI.payments(st,p,a.kind);
        assert(options.some(q=>q.enabled&&q.option===(a.presagio??null)),JSON.stringify({a,options}));
      }
      if(a.t==='fiesta')assert(UI.feast(st,p).some(q=>q.enabled&&q.get.every(r=>a.get.includes(r))));
      const before=m?.round;
      const err=R.apply(st,p,a);
      assert(!err,err+' '+JSON.stringify({opts,a,i}));
      steps++;
      actions[a.t]=(actions[a.t]||0)+1;
      if(m&&before!==m.round){
        assert.equal(before+1,m.round);
        if(m.round%3===1){assert.equal(st.ev.at(-2).k,'presagio');seen.add(m.last);}
        climates.add(m.climate);
      }
      for(const r of R.RES){
        let sum=st.bank[r];assert(sum>=0);
        for(const q of st.players){assert(q.res[r]>=0);sum+=q.res[r];}
        assert.equal(sum,19);
      }
      if(st.seq%39===0||st.trade||m?.pending||['discard','mithril','steal'].includes(st.phase)||before!==m?.round){
        const key=st.trade?'trade':st.phase;
        phases[key]=(phases[key]||0)+1;
        const wait=R.waiting(st),snapshot=JSON.stringify({st,mem});
        ({st,mem}=JSON.parse(snapshot));
        assert.equal(JSON.stringify({st,mem}),snapshot);
        assert.deepEqual(R.waiting(st),wait);
        saves++;
      }
    }
    assert.equal(st.phase,'over');
    assert(R.vp(st,st.winner,true)>=R.target(st));
  }
  console.log(map,{allies,presagios},count,'victorias');
}
assert.equal(seen.size,14);assert.equal(climates.size,7);
for(const k of ['bank','fiesta','moveShip','ally','offer','respond','discard','mithril'])assert(actions[k],k);
console.log({games,steps,saves,phases,actions,cartas:seen.size,climas:climates.size});

// Probar también el formato persistido por el controlador (incluye la sesión).
const src=require('node:fs').readFileSync('js/app.js','utf8');
const A={mems:{1:{turn:13,trades:2}},payment:{kind:'city',id:19},
  weather:'invierno',climate:{surface:()=>[.63,.18]},seaPick:35,discard:{ore:1}};
const save=new Function('R','A',src.slice(src.indexOf('  const Save ='),src.indexOf('  const ls ='))+';return Save;')(R,A);
const seats=factions.slice(0,3).map((faction,i)=>({name:faction,faction,owner:i?null:'local'}));
const classic=R.newGame(seats,{});
assert.deepEqual(save.norm({st:classic}).st,classic);
assert(!save.norm(save.rec(classic)).st.presagios);
const active=R.newGame(seats,{presagios:true});
Object.assign(active.presagios,{last:'orcos',active:'orcos',round:7,until:8,used:[1],climate:'caradhras'});
const record=save.rec(active);
A.mems[1].trades++;
const stored=save.norm(JSON.parse(JSON.stringify(record)));
assert.deepEqual(stored.st.presagios,active.presagios);
assert.deepEqual(stored.session.payment,A.payment);
assert.equal(stored.session.mems[1].trades,2);
assert.deepEqual(stored.session.surface,[.63,.18]);
assert.equal(stored.session.seaPick,35);
assert.deepEqual(stored.session.discard,A.discard);
console.log('Guardado del controlador y compatibilidad anterior OK');
