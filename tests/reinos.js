// node tests/reinos.js [repeticiones por combinación y posición inicial]
require('../js/rules.js');
require('../js/ai.js');
if (process.env.VOCES) require('../js/voces.js');
const R = Rules, reps = Number(process.argv[2] || 50);
const factions = ['mordor','rohan','gondor','elfos','enanos','isengard'];
function combinations(pool, n) {
  return n ? pool.flatMap((f,i) => combinations(pool.slice(i+1), n-1).map(a => [f,...a])) : [[]];
}
function simulate(seats, seed, totals) {
  // Generador reproducible, solo en este proceso de prueba.
  Math.random = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
  const st = R.newGame(seats.map(faction => ({name:faction,faction,ai:true})), {balanced:false,lindon:process.env.LINDON==='1',navigation:process.env.UMBAR==='1',allies:process.env.ALIADOS==="1"});
  const observe = process.env.VOCES && Voces.create(R,st);
  const mem = seats.map(() => ({}));
  const stats = seats.map(() => ({partidas:1, gana:0, ofertas:0, acuerdos:0, recibidas:0, ruta:0, ejercito:0, caminos:0, poblados:0, ciudades:0, cartas:0, puertos:0, banca:0, conPuerto:0, disputas:0, cortes:0, variedad:0, turnos:0}));
  while (st.winner < 0) {
    const p = R.waiting(st)[0], a = AI.act(st,p,mem[p]);
    if (!a || st.seq > 5000) throw Error('Bloqueo '+seats+' '+st.phase);
    const s = stats[p];
    if (a.t === 'offer') s.ofertas++;
    if (a.t === 'respond' && a.accept) { stats[st.trade.from].acuerdos++; s.recibidas++; }
    if (a.t === 'bank') {
      s.banca++;
      if (R.rate(st,p,a.give)<4) s.conPuerto++;
    }
    if (a.t === 'buyDev') s.cartas++;
    if (a.t === 'build' && a.kind === 'settlement') {
      const owners = R.graph(st).V[a.id].edges.map(e=>st.r[e]).filter(o=>o!=null && o!==p);
      if (owners.length) s.disputas++;
      if (new Set(owners).size < owners.length) s.cortes++;
    }
    const err = R.apply(st,p,a);
    if (observe) observe(st,0,st.seq*1000,a.t==='respond' && !a.accept ? p : undefined);
    if (err) throw Error(err+' '+JSON.stringify(a));
    if (a.t === 'place' && a.kind === 'settlement') {
      const types = new Set();
      for (const v in st.b) if (st.b[v].p === p)
        for (const h of R.graph(st).V[v].hexes) types.add(R.TRES[st.hexes[h].t]);
      s.variedad=R.RES.filter(r=>types.has(r)).length;
    }
    for (const r of R.RES) {
      let sum = st.bank[r];
      for (const pl of st.players) { if (pl.res[r]<0) throw Error('Mano negativa'); sum += pl.res[r]; }
      if (sum !== 19 || st.bank[r]<0) throw Error('Recurso '+r);
    }
    if (st.lr.p>=0) stats[st.lr.p].ruta=1;
    if (st.la.p>=0) stats[st.la.p].ejercito=1;
  }
  seats.forEach((f,p)=>{
    const s=stats[p];
    s.gana=Number(p===st.winner);
    s.caminos=R.roadsOf(st,p);
    s.poblados=R.count(st,p,'s');
    s.ciudades=R.count(st,p,'c');
    if (st.lindon) {
      s.barcos=Object.keys(st.r).filter(e=>R.graph(st).E[e].sea && st.r[e]===p).length;
      s.islas=R.colonies(st,p).size;
    }
    s.puertos=R.portsOf(st,p).size;
    s.turnos=st.turn;
    const t=totals[f] ||= {};
    for (const k in s) t[k]=(t[k]||0)+s[k];
  });
}
for (const n of [3,4]) {
  const totals={};
  let index=Number(process.argv[3] || 0);
  for (const group of combinations(factions,n)) {
    for(let i=0;i<reps;i++) {
      const seed=Math.imul(++index,2654435761) + n;
      group.reverse();
      for(let j=0;j<n;j++) simulate(group.slice(j).concat(group.slice(0,j)),seed,totals);
    }
  }
  console.log('jugadores reino',...Object.keys(totals.mordor));
  for(const [f,t] of Object.entries(totals)) console.log(n,f,...Object.keys(t).map(k=> k==='partidas'?t[k]:(t[k]/t.partidas).toFixed(3)));
}
