/* Motor de reglas — Catan base (3-4 jugadores) con temática de la Tierra Media */
(function (root) {
  const RES = ['wood', 'brick', 'sheep', 'wheat', 'ore'];
  // Solo para repartir asientos nuevos. Las partidas guardadas mantienen su reparto.
  const playableFaction=(id,war)=>!war || id!=='mordor';
  const GOODS=['cloth','coin','paper'];
  const ALL=RES.concat(GOODS);
  const handTypes=st=>st.war?ALL:RES;
  const goodsByResource={wood:'paper',sheep:'cloth',ore:'coin'};
  const branches={cloth:'Comercio',coin:'Consejo Blanco',paper:'Saber de Rivendel'};
  function restoreCities(st){
    if(!st.war)return;
    for(const g of GOODS){
      st.bank[g]??=19;
      for(const pl of st.players)pl.res[g]??=0;
    }
    for(const realm of st.war.realms)realm.levels??={cloth:0,coin:0,paper:0};
  }
  // Los títulos viven en el vértice. Al trasladarlos cambian a la vez PV y protección.
  const metropolis=(st,g)=>Object.keys(st.b).find(v=>st.b[v].metro===g);
  const wallCount=(st,p)=>st.war?Object.values(st.b).filter(b=>b.p===p && b.k==='c' && b.wall).length:0;
  const handLimit=(st,p)=>7+2*wallCount(st,p);
  const canInvest=(st,p)=>st.war && st.cur===p && st.phase==='main' && !st.trade;
  function wallSites(st,p){
    if(!canInvest(st,p) || wallCount(st,p)>=3 || st.players[p].res.brick<2)return [];
    return defense(st).cities[p].filter(v=>!st.b[v].wall);
  }
  function cityOptions(st,p){
    if(!st.war)return [];
    const realm=st.war.realms[p], res=st.players[p].res;
    const cities=defense(st).cities[p], sites=cities.filter(v=>!st.b[v].metro);
    return GOODS.map(g=>{
      const level=realm.levels[g];
      const seat=metropolis(st,g), owner=st.b[seat]?.p;
      const rank=owner==null?0:st.war.realms[owner].levels[g];
      const cost=level===4 && owner!==p && rank===4 ? 2 : [1,2,2,2,3][level];
      const claim=level>=3 && level<5 && owner!==p && level+1>rank;
      const enabled=!(level>=3 && rank===5 && owner!==p) && !!canInvest(st,p) && cities.length>0 && level<5 &&
        res[g]>=cost && (!claim || sites.length>0);
      return {g,name:branches[g],level,cost,enabled,owner,rank,claim,sites,seat};
    });
  }
  function studyChoices(st,p){
    if(!st.war || st.phase!=='main' || st.cur!==p || st.trade)return [];
    const realm=st.war.realms[p];
    if(realm.studied===st.turn || !st.players[p].res.paper || !defense(st).cities[p].length)return [];
    return RES.slice(0,[0,2,4,5,5,5][realm.levels.paper]).filter(r=>st.bank[r]>0);
  }
  const TRES = { forest: 'wood', hills: 'brick', pasture: 'sheep', fields: 'wheat', mountains: 'ore', desert: null };
  const COST = {
    ship: { wood: 1, sheep: 1 },
    road: { wood: 1, brick: 1 },
    settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1 },
    city: { wheat: 2, ore: 3 },
    dev: { sheep: 1, wheat: 1, ore: 1 }
  };
  const LIMIT = { road: 15, settlement: 5, city: 4 };
  const NUMS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
  const PIPS = n => (n ? 6 - Math.abs(7 - n) : 0);
  const RES_NAME = { paper:'Pergamino', cloth:'Tela', coin:'Monedas', wood: 'Madera', brick: 'Arcilla', sheep: 'Lana', wheat: 'Trigo', ore: 'Mineral' };
  const DEV_NAME = { knight: 'Montaraz del Norte', road: 'Caminos de la Tierra Media', plenty: 'Banquete en Rivendel', monopoly: 'Tesoro de Erebor', vp: 'Minas Tirith' };
  const S3 = Math.sqrt(3);

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* ---------- geometría del tablero ---------- */
  function geometry(lindon = false, channel = 0) {
    const H = [];
    for (let r = -2; r <= 2; r++) for (let q = -2; q <= 2; q++) {
      if (Math.abs(q + r) > 2) continue;
      H.push({ q, r, x: 1.5 * q, z: S3 * (r + q / 2), v: [], e: [] });
    }
    // Las 19 regiones y sus identificadores se conservan en ambos tableros.
    if (lindon) for (const sign of [-1, 1]) {
      for (const [q,r] of [[-1,4],[1,3],[0,4]]) {
        // Desplazamiento de medio hexágono para dejar un canal navegable.
        H.push({q, r:sign*(r+q/2+.5)-q/2, x:1.5*q, z:sign*S3*(r+q/2+.5), v:[], e:[]});
      }
    }
    const V = [], E = [], vm = {}, em = {};
    const key = (x, z) => Math.round(x * 100) + ',' + Math.round(z * 100);
    H.forEach((h, hi) => {
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 180 * (60 * i);
        const x = h.x + Math.cos(a), z = h.z + Math.sin(a), k = key(x, z);
        let id = vm[k];
        if (id === undefined) { id = vm[k] = V.length; V.push({ id, x, z, hexes: [], adj: [], edges: [] }); }
        V[id].hexes.push(hi); h.v.push(id);
      }
      for (let i = 0; i < 6; i++) {
        const a = Math.min(h.v[i], h.v[(i + 1) % 6]), b = Math.max(h.v[i], h.v[(i + 1) % 6]), k = a + '-' + b;
        let id = em[k];
        if (id === undefined) {
          id = em[k] = E.length; E.push({ id, a, b, hexes: [] });
          V[a].adj.push(b); V[b].adj.push(a); V[a].edges.push(id); V[b].edges.push(id);
        }
        E[id].hexes.push(hi); h.e.push(id);
      }
    });
    const crossings = [];
    if (lindon) {
      // Cada canal une un embarcadero del continente con una playa.
      const at = (x,z) => vm[key(x,z*S3)];
      for (const sign of [-1,1]) for (const side of [-1,1]) for (const outer of [false,true]) {
        const a = at(side*(outer ? 2.5 : 1), sign*(outer ? 1.5 : 2));
        const b = at(side*(outer ? 2 : 1), sign*3.5);
        const mid = V.length;
        // El giro aleja el casco de las dos puntas de playa de la salida.
        V.push({id:mid, sea:true, x:(V[a].x+V[b].x)/2+side*(outer ? .52 : .34),
          z:(V[a].z+V[b].z)/2+sign*.28, edges:[], adj:[], hexes:[]});
        const lane = {a,b,legs:[]};
        for (const [from,to] of [[a,mid],[mid,b]]) {
          const id=E.length;
          V[from].edges.push(id); V[to].edges.push(id);
          E.push({id, a:from, b:to, sea:true, hexes:[]});
          lane.legs.push(id);
        }
        crossings.push(lane);
      }
    }
    if(channel){
      // Conservar identificadores de los poblados y añadir conexiones entre bahías.
      function link(a,b){
        const id=E.length;
        E.push({id,a,b,sea:true,hexes:[]});
        V[a].edges.push(id);V[b].edges.push(id);
      }
      const mid=c=>E[c.legs[0]].b;
      for(const row of [crossings.slice(0,4),crossings.slice(4)]){
        const ports=row.map(mid).sort((a,b)=>V[a].x-V[b].x);
        for(let i=1;i<4;i++)link(ports[i-1],ports[i]);
      }
      for(const side of [-1,1]){
        const outer=crossings.map(mid).filter(v=>V[v].x*side>2);
        let last=outer[0];
        for(const z of [-3,-1.5,0,1.5,3]){
          const id=V.length;
          V.push({id,sea:true,x:side*(z===0?5.55:5.1),z,edges:[],adj:[],hexes:[]});
          link(last,id);
          if(Math.abs(z)===1.5)link(V.find(v=>Math.abs(v.x-side*4)<.01 && Math.abs(v.z-Math.sign(z)*S3)<.01).id,id);
          last=id;
        }
        link(last,outer[1]);
      }
      // El canal de fondo sustituye una región y admite navegación en sus bordes exteriores.
      for(const e of E)if(e.hexes.length===1 && e.hexes[0]===channel)e.sea=true;
      for(const v of V)if(v.hexes.length===1 && v.hexes[0]===channel)v.sea=true;
    }
    E.forEach(e => {
      e.x = (V[e.a].x + V[e.b].x) / 2; e.z = (V[e.a].z + V[e.b].z) / 2;
      if(e.sea)e.zone=(e.z<0?0:2)+(e.x<0?0:1);
      e.ang = Math.atan2(V[e.b].z - V[e.a].z, V[e.b].x - V[e.a].x);
    });
    const hadj = H.map(() => new Set());
    E.forEach(e => { if (e.hexes.length === 2) { hadj[e.hexes[0]].add(e.hexes[1]); hadj[e.hexes[1]].add(e.hexes[0]); } });
    const coast = E.filter(e => e.hexes.length === 1 && e.hexes[0] < 19).sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x));
    return { H, V, E, hadj, coast, crossings, channel };
  }
  const G = geometry();
  const islands = geometry(true);
  const charts={};
  const graph = st => st.navigation ? (charts[st.channel] ||= geometry(true,st.channel)) : st.lindon ? islands : G;
  const waters=['Noroeste','Noreste','Suroeste','Sureste'];
  function island(v) {
    const h = islands.V[v]?.hexes[0];
    return h >= 22 ? 2 : h >= 19 ? 1 : 0;
  }
  // El mapa es común. La propia flota guarda el avance, incluso al reanudar.
  // Los guardados anteriores a la niebla conservan las dos islas visibles.
  function exploration(st,id) {
    if (!st.exploration || !id) return 2;
    if(st.navigation){
      const first=id===1?19:22;
      if(st.charted.slice(first,first+3).some(Boolean))return 2;
      return graph(st).crossings.some(c=>island(c.b)===id&&st.r[c.legs[0]]!=null)?1:0;
    }
    let stage = 0;
    for (const {b,legs:[first,last]} of islands.crossings) {
      if (island(b)!==id) continue;
      if (st.r[last]!=null) return 2;
      if (st.r[first]!=null) stage=1;
    }
    return stage;
  }
  function hidden(st,hi) {
    return hi>=19 && (st.navigation ? !st.charted[hi] : exploration(st,hi<22 ? 1 : 2)<2);
  }
  function colonies(st,p) {
    const reached = new Set();
    if (st.lindon) for (const v in st.b) if (st.b[v].p === p && island(v)) reached.add(island(v));
    return reached;
  }
  const PORT_SLOTS = [0, 3, 7, 10, 13, 17, 20, 23, 27];

  /* ---------- partida nueva ---------- */
  /* losetas iguales que comparten arista */
  function samePairs(terr) {
    let n = 0; G.hadj.forEach((s, i) => s.forEach(j => { if (j > i && terr[i] === terr[j]) n++; })); return n;
  }
  /* opts.balanced (variante opcional): ninguna loseta toca a otra del mismo tipo.
     Se repite el barajado hasta conseguirlo (~0,1 % de los repartos lo cumplen: unos 1000 intentos, milisegundos). */
  function newGame(seats, opts) {
    const base = [].concat(
      Array(4).fill('forest'), Array(3).fill('hills'), Array(4).fill('pasture'),
      Array(4).fill('fields'), Array(3).fill('mountains'), ['desert']);
    let terr = shuffle(base.slice());
    if (opts && opts.balanced) {
      let best = terr, bp = samePairs(terr);
      for (let k = 0; k < 50000 && bp > 0; k++) { const t = shuffle(base.slice()), p = samePairs(t); if (p < bp) { best = t; bp = p; } }
      terr = best;
    }
    let nums, ok = false;
    while (!ok) {
      const pool = shuffle(NUMS.slice()); nums = terr.map(t => (t === 'desert' ? 0 : pool.pop()));
      ok = nums.every((n, i) => !(n === 6 || n === 8) || [...G.hadj[i]].every(j => nums[j] !== 6 && nums[j] !== 8));
    }
    const ptypes = shuffle(['any', 'any', 'any', 'any', 'wood', 'brick', 'sheep', 'wheat', 'ore']);
    const off = Math.floor(Math.random() * 3);
    const slots = opts?.lindon ? [0,3,7,11,14,17,22,26,28] : PORT_SLOTS;
    const ports = slots.map((s, i) => ({ e: G.coast[(s + (opts?.lindon ? 0 : off)) % 30].id, type: ptypes[i] }));
    const deck = shuffle([].concat(Array(14).fill('knight'), Array(2).fill('road'), Array(2).fill('plenty'), Array(2).fill('monopoly'), Array(5).fill('vp')));
    const n = seats.length;
    const players = seats.map(s => ({
      name: s.name, faction: s.faction, ai: !!s.ai, owner: s.owner || null,
      res: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 }, dev: [], knights: 0
    }));
    const order = [];
    for (let i = 0; i < n; i++) order.push(i);
    for (let i = n - 1; i >= 0; i--) order.push(i);
    const st = {
      v: 1, seq: 0, evn: 0,
      hexes: terr.map((t, i) => ({ t, n: nums[i] })), ports, players,
      bank: { wood: 19, brick: 19, sheep: 19, wheat: 19, ore: 19 },
      b: {}, r: {}, robber: terr.indexOf('desert'),
      phase: 'setup', cur: 0, turn: 0,
      setup: { i: 0, need: 'settlement', last: null }, order,
      dice: null, deck, devPlayed: false, free: 0, disc: {}, after: null,
      lr: { p: -1, len: 0 }, la: { p: -1, n: 0 }, trade: null, log: [], ev: [], winner: -1,
      balanced: !!(opts && opts.balanced)
    };
    if(opts?.war)st.war={step:0,battles:0,die:null,realms:players.map(()=>({points:0,units:[]}))};
    restoreCities(st);
    if (opts?.lindon) {
      st.lindon = true;
      st.mithril = true;
      st.exploration = true;
      if(opts.navigation){
        st.navigation=true;
        st.channel=Math.random()<.5?21:24;
        st.charted=Array(25).fill(false);
        st.pirate=-1;
        st.newShips=[];
      }
      // Una mina por isla y dos recursos distintos sin un reparto fijo norte/sur.
      const lands = shuffle(['forest','mountains','fields','hills']);
      for (let i=0;i<2;i++) {
        const types = ['mithril',lands.pop(),lands.pop()];
        const values = shuffle([5,9,10]);
        shuffle(types).forEach((t,i) => st.hexes.push({t,n:values[i]}));
      }
    }
    if(st.navigation){
      const water=st.channel;
      if(st.hexes[water].t==='mithril'){
        const shore=water-1-Math.floor(Math.random()*2);
        [st.hexes[water],st.hexes[shore]]=[st.hexes[shore],st.hexes[water]];
      }
      st.hexes[water]={t:'sea',n:0};
    }
    if(opts?.presagios) st.presagios=root.Augurios.init();
    if(opts?.allies) players.forEach(pl=>{pl.ally={last:-1,turn:-1,shield:false,road:false}});
    log(st, 'Comienza la partida. Cada jugador coloca un poblado y un camino.');
    return st;
  }

  /* ---------- utilidades ---------- */
  function log(st, msg) { st.log.push(msg); if (st.log.length > 40) st.log.shift(); }
  function ev(st, e) { e.n = ++st.evn; st.ev.push(e); if (st.ev.length > 12) st.ev.shift(); }
  const cards = pl => Object.values(pl.res).reduce((s,n)=>s+n,0);
  const afford = (pl, c) => Object.keys(c).every(r => pl.res[r] >= c[r]);
  function pay(st, p, c) { for (const r in c) { st.players[p].res[r] -= c[r]; st.bank[r] += c[r]; } }
  const pname = (st, p) => st.players[p].name;
  const count = (st, p, k) => Object.values(st.b).filter(b => b.p === p && b.k === k).length;
  const roadsOf = (st, p) => Object.keys(st.r).filter(e => st.r[e] === p && !graph(st).E[e].sea).length;
  function owned(st, k) { return Object.keys(st.b).filter(v => st.b[v].k === k); }

  function vp(st, p, hidden) {
    let v = 0;
    for (const id in st.b) if (st.b[id].p === p) v += st.b[id].k === 'c' ? 2 : 1;
    if (st.lindon) v += colonies(st,p).size;
    if (st.lr.p === p) v += 2;
    if (st.la.p === p) v += 2;
    if(st.war)v+=st.war.realms[p].points+2*Object.values(st.b).filter(b=>b.p===p && b.metro).length;
    if (hidden) v += st.players[p].dev.filter(d => d.k === 'vp').length;
    return v;
  }

  function portsOf(st, p) {
    const s = new Set();
    st.ports.forEach(pt => {
      const e = graph(st).E[pt.e];
      if ((st.b[e.a] && st.b[e.a].p === p) || (st.b[e.b] && st.b[e.b].p === p)) s.add(pt.type);
    });
    return s;
  }
  function portRate(st, p, r) { if(st.war && GOODS.includes(r) && defense(st).cities[p].length){
      const lvl=st.war.realms[p].levels.cloth;
      if(lvl>=3 || (lvl===2 && r==='cloth'))return 2;
      if(lvl)return 3;
    }
    const s = portsOf(st, p); return s.has(r) ? 2 : s.has('any') ? 3 : 4; }

  function rate(st,p,r){
    const base=portRate(st,p,r);
    if(st.presagios && root.Augurios.available(st,p,'belegaer'))return Math.min(4,base+1);
    if(st.presagios && root.Augurios.available(st,p,'valle'))return Math.min(base,3);
    return base;
  }

  /* ---------- legalidad ---------- */
  function freeVertex(st, v) { return !st.b[v] && !graph(st).V[v].sea && graph(st).V[v].adj.every(a => !st.b[a]); }
  function touchesRoad(st, p, v) { return graph(st).V[v].edges.some(e => st.r[e] === p); }

  function legalSettlements(st, p) {
    const setup = st.phase === 'setup';
    if (!setup && count(st, p, 's') >= LIMIT.settlement) return [];
    return graph(st).V.filter(v => freeVertex(st, v.id) && (setup ? v.id < G.V.length : touchesRoad(st, p, v.id))).map(v => v.id);
  }
  function roadOk(st, p, e) {
    if (st.r[e] !== undefined) return false;
    const E = graph(st).E[e];
    if (E.sea) return false;
    return [E.a, E.b].some(v => {
      const b = st.b[v];
      if (b && b.p === p) return true;
      if (b && b.p !== p) return false;
      return graph(st).V[v].edges.some(x => x !== e && !graph(st).E[x].sea && st.r[x] === p);
    });
  }
  function legalRoads(st, p) {
    if (st.phase === 'setup') {
      const v = st.setup.last; if (v === null) return [];
      return graph(st).V[v].edges.filter(e => !graph(st).E[e].sea && st.r[e] === undefined);
    }
    if (roadsOf(st, p) >= LIMIT.road) return [];
    return graph(st).E.filter(e => roadOk(st, p, e.id)).map(e => e.id);
  }
  function seaEdges(st,p,ignore=-1){
    const g=graph(st);
    if(ignore<0 && Object.keys(st.r).filter(id=>st.r[id]===p&&g.E[id].sea).length>=15)return [];
    return g.E.filter(e=>e.sea && e.zone!==st.pirate && st.r[e.id]==null &&
      [e.a,e.b].some(v=>st.b[v]?st.b[v].p===p:
        g.V[v].edges.some(id=>id!==ignore&&g.E[id].sea&&st.r[id]===p))).map(e=>e.id);
  }
  function moves(st,p){
    if(!st.navigation || st.phase!=='main' || st.moved===st.turn || st.trade)return [];
    const g=graph(st),options=[];
    for(const id of Object.keys(st.r).map(Number)){
      const e=g.E[id];
      if(st.r[id]!==p||!e.sea||e.zone===st.pirate||st.newShips.includes(id))continue;
      if(![e.a,e.b].some(v=>!st.b[v]&&!g.V[v].edges.some(i=>i!==id&&g.E[i].sea&&st.r[i]===p)))continue;
      const to=seaEdges(st,p,id);
      if(to.length)options.push({id,to});
    }
    return options;
  }
  function victims(st,p,zone){
    return [...new Set(graph(st).E.filter(e=>e.sea&&e.zone===zone).map(e=>st.r[e.id])
      .filter(q=>q!=null&&q!==p&&cards(st.players[q])>0))];
  }
  function explore(st,p,id){
    const g=graph(st),edge=g.E[id];
    for(const v of [edge.a,edge.b])for(const hi of g.V[v].hexes){
      if(!hidden(st,hi))continue;
      st.charted[hi]=true;
      const h=st.hexes[hi],r=TRES[h.t];
      let prize='Mar abierto';
      if(r){
        prize=RES_NAME[r];
        if(st.bank[r]>0){st.bank[r]--;st.players[p].res[r]++;prize+=' +1';}
      } else if(h.t==='mithril'){
        prize='Mithril';
        if(RES.some(k=>st.bank[k]>0)){
          if(st.phase!=='mithril'){st.returnPhase=st.phase;st.phase='mithril';st.claims=[];}
          st.claims.push(p);
        }
      }
      ev(st,{k:'discover',island:hi<22?1:2,hi,prize,p});
      log(st,pname(st,p)+' descubre '+prize+'.');
    }
  }
  // La travesía parte de un poblado o ciudad propios y no admite atajos.
  function legalShips(st, p) {
    if(st.navigation)return ['main','roads'].includes(st.phase)?seaEdges(st,p):[];
    if (!st.lindon || st.phase !== 'main') return [];
    const result = [];
    for (const {a,b,legs:[first,last]} of islands.crossings) {
      if (st.b[a]?.p !== p || !freeVertex(st,b)) continue;
      if (st.r[first] == null) result.push(first);
      else if (st.r[first] === p && st.r[last] == null) result.push(last);
    }
    return result;
  }
  function legalCities(st, p) {
    if (count(st, p, 'c') >= LIMIT.city) return [];
    return Object.keys(st.b).filter(v => st.b[v].p === p && st.b[v].k === 's').map(Number);
  }

  /* ---------- camino más largo / mayor ejército ---------- */
  function longest(st, p) {
    let best = 0;
    const dfs = (v, used, sea) => {
      let m = 0;
      for (const e of graph(st).V[v].edges) {
        if (st.r[e] !== p || used.has(e)) continue;
        const E = graph(st).E[e], o = E.a === v ? E.b : E.a;
        if (sea !== undefined && sea !== !!E.sea && st.b[v]?.p !== p) continue;
        const blk = st.b[o] && st.b[o].p !== p;
        used.add(e);
        m = Math.max(m, 1 + (blk ? 0 : dfs(o, used, !!E.sea)));
        used.delete(e);
      }
      return m;
    };
    const starts = new Set();
    for (const e in st.r) if (st.r[e] === p) { starts.add(graph(st).E[e].a); starts.add(graph(st).E[e].b); }
    starts.forEach(v => { best = Math.max(best, dfs(v, new Set())); });
    return best;
  }
  function updateLongest(st) {
    const lens = st.players.map((_, p) => longest(st, p));
    const h = st.lr.p, max = Math.max(...lens);
    let np = -1;
    if (h >= 0 && lens[h] >= 5 && lens[h] === max) np = h;
    else if (max >= 5) { const w = lens.map((l, i) => (l === max ? i : -1)).filter(i => i >= 0); if (w.length === 1) np = w[0]; }
    if (np !== h) {
      if (np >= 0) { log(st, `${pname(st, np)} consigue la Gran Ruta Comercial (camino más largo: ${max}).`); ev(st, { k: 'badge', b: 'lr', p: np }); }
      else log(st, 'La Gran Ruta Comercial queda sin dueño.');
    }
    st.lr = { p: np, len: np >= 0 ? lens[np] : 0 };
  }
  function updateArmy(st, p) {
    const k = st.players[p].knights, h = st.la.p;
    if (h === p) { st.la.n = k; return; }
    if (k >= 3 && (h < 0 || k > st.players[h].knights)) {
      log(st, `${pname(st, p)} consigue el Gran Ejército de Caballería (${k} caballeros).`); ev(st, { k: 'badge', b: 'la', p });
      st.la = { p, n: k };
    }
  }

  /* ---------- producción ---------- */
  function produce(st, roll) {
    const claims = st.players.map(()=>0);
    const want = {}; handTypes(st).forEach(r => (want[r] = {}));
    const items = [];
    st.hexes.forEach((h, hi) => {
      if (h.n !== roll || hi === st.robber || hidden(st,hi)) return;
      const r = TRES[h.t]; if (!r && h.t !== 'mithril') return;
      graph(st).H[hi].v.forEach(v => {
        const b = st.b[v]; if (!b) return;
        let q = b.k === 'c' ? 2 : 1;
        if (!r) { claims[b.p] += q; return; }
        const g=st.war && q===2 && goodsByResource[r];
        if(g){
          q=1;
          want[g][b.p]=(want[g][b.p]||0)+1;
          items.push({h:hi,p:b.p,r:g,q});
        }
        want[r][b.p] = (want[r][b.p] || 0) + q;
        items.push({ h: hi, p: b.p, r, q, city:b.k==='c' });
      });
    });
    const got = [];
    handTypes(st).forEach(r => {
      const ps = Object.keys(want[r]); if (!ps.length) return;
      const tot = ps.reduce((s, p) => s + want[r][p], 0);
      if (tot > st.bank[r] && ps.length > 1) { for(const it of items)if(it.r===r)it.q=0; log(st, `El banco no tiene suficiente ${RES_NAME[r]}: nadie lo recibe.`); return; }
      const paid=[];
      ps.forEach(p => {
        let q = Math.min(want[r][p], st.bank[r]);
        if(r==='ore' && q===want[r][p] && st.presagios && root.Augurios.available(st,+p,'caradhras')){
          const city=items.find(i=>i.r===r && i.p===+p && i.city);
          if(city){
            city.q--; q--; root.Augurios.spend(st,+p);
            log(st,pname(st,+p)+' pierde una producción de mineral por el invierno.');
          }
        }
        let remaining=q;
        for(const it of items)if(it.r===r && it.p===+p){
          it.q=Math.min(it.q,remaining);remaining-=it.q;
        }
        if(!q)return;
        st.players[p].res[r] += q; st.bank[r] -= q;
        if(q>0)paid.push(+p);
        got.push(`${pname(st, +p)} +${q} ${RES_NAME[r]}`);
      });
      if(st.presagios)root.Augurios.queueBonus(st,r,paid);
    });
    if (got.length) log(st, got.join(' · '));
    ev(st, { k: 'prod', items, roll });
    // Primero la producción ordinaria. Después se elige por orden de turno.
    if (claims.some(Boolean) && RES.some(r => st.bank[r] > 0)) {
      st.claims = [];
      claims.forEach((_,i) => {
        const seat = (st.cur+i) % claims.length;
        for (let n=0; n<claims[seat]; n++) st.claims.push(seat);
      });
      st.phase = 'mithril';
    }
  }

  function stealTargets(st, p) {
    const s = new Set();
    graph(st).H[st.robber].v.forEach(v => { const b = st.b[v]; if (b && b.p !== p && cards(st.players[b.p]) > 0) s.add(b.p); });
    return [...s];
  }
  // Memoria dirigida. Un único saldo por pareja, con semivida de dos rondas.
  function relation(st, p, q) {
    const m = st.relations?.[p]?.[q];
    return m ? m.value * 2 ** ((m.turn - st.turn) / (2 * st.players.length)) : 0;
  }
  function remember(st, p, q, delta) {
    if (p === q) return;
    const row = (st.relations ||= {})[p] ||= {};
    row[q] = { turn: st.turn, value: Math.max(-1, Math.min(1, relation(st,p,q) + delta)) };
  }
  function benefit(pl, give, get) {
    const net = r => (get[r] || 0) - (give[r] || 0);
    if (Object.keys(pl.res).reduce((n,r) => n + net(r), 0) > 0) return true;
    // Acerca al menos una compra sin contar cambios de la misma carta.
    return Object.values(COST).some(cost => RES.reduce((sum,r) => {
      const missing = (cost[r] || 0) - pl.res[r];
      return sum + Math.max(0, missing) - Math.max(0, missing - net(r));
    }, 0) > 0);
  }

  function stealFrom(st, p, from) {
    const pool = []; handTypes(st).forEach(r => { for (let i = 0; i < st.players[from].res[r]; i++) pool.push(r); });
    if (!pool.length) return;
    const guard=st.players[from].ally;
    if(guard?.shield){
      guard.shield=false;
      log(st,pname(st,from)+' evita el robo gracias a su aliado.');
      return;
    }
    const r = pool[Math.floor(Math.random() * pool.length)];
    st.players[from].res[r]--; st.players[p].res[r]++;
    log(st, `${pname(st, p)} roba una carta a ${pname(st, from)}.`);
    remember(st, from, p, -.55);
    ev(st, { k: 'steal', p, from, r });
  }
  function afterRobber(st, p) {
    const t = stealTargets(st, p);
    if (t.length === 0) st.phase = st.after;
    else if (t.length === 1) { stealFrom(st, p, t[0]); st.phase = st.after; }
    else st.phase = 'steal';
  }

  // El marcador de versión conserva el objetivo de los guardados anteriores.
  const target = st => st.lindon && st.mithril ? 14 : 10;

  function checkWin(st) {
    if (st.phase === 'setup' || st.phase === 'over') return;
    const p = st.cur;
    if (vp(st, p, true) >= target(st)) {
      st.phase = 'over'; st.winner = p;
      log(st, `¡${pname(st, p)} gobierna la Tierra Media con ${vp(st, p, true)} puntos!`);
      ev(st, { k: 'win', p });
    }
  }

  /* ---------- acciones ---------- */
  function apply(st, p, a) {
    const err = doApply(st, p, a);
    if (!err) {
      if(st.presagios?.pending){
        for(const {p:seat,r} of root.Augurios.settle(st))
          log(st,pname(st,seat)+' recibe una materia extra de '+RES_NAME[r]+'.');
      }
      st.seq++; checkWin(st);
    }
    return err;
  }

  function doApply(st, p, a) {
    if (st.phase === 'over') return 'La partida ha terminado.';
    const pl = st.players[p];
    if (!pl) return 'Jugador no válido.';

    if (st.phase === 'mithril') {
      if (p !== st.claims[0] || a.t !== 'mithril') return 'Espera al reparto de mithril.';
      if (!RES.includes(a.r) || !st.bank[a.r]) return 'Elige una materia disponible.';
      st.bank[a.r]--;
      pl.res[a.r]++;
      log(st, pname(st,p)+' recibe '+RES_NAME[a.r]+' por el mithril.');
      st.claims.shift();
      if (!st.claims.length || !RES.some(r => st.bank[r] > 0)) {
        delete st.claims;
        st.phase=st.returnPhase||'main';
        delete st.returnPhase;
      }
      return null;
    }
    if (a.t === 'discard') {
      const need = st.disc[p]; if (!need) return 'No tienes que descartar.';
      if(!a.res || Object.values(a.res).some(n=>!Number.isInteger(n)))return "Descarte inválido.";
      const n = handTypes(st).reduce((s, r) => s + (a.res[r] || 0), 0);
      if (n !== need) return `Debes descartar exactamente ${need}.`;
      if (!handTypes(st).every(r => (a.res[r] || 0) >= 0 && (a.res[r] || 0) <= pl.res[r])) return 'No tienes esas cartas.';
      handTypes(st).forEach(r => { pl.res[r] -= a.res[r] || 0; st.bank[r] += a.res[r] || 0; });
      delete st.disc[p];
      log(st, `${pl.name} descarta ${need} cartas.`);
      if (!Object.keys(st.disc).length) st.phase = 'robber';
      return null;
    }
    if (a.t === 'respond') {
      const tr = st.trade; if (!tr || tr.from === p) return 'No hay oferta.';
      if (tr.queue && tr.queue[0] !== p) return 'Espera tu turno para responder.';
      if (!a.accept) {
        tr.resp[p] = false;
        if (tr.queue) { tr.queue.shift(); inviteNext(st); return null; }
        if (st.players.every((_, i) => i === tr.from || tr.resp[i] === false)) { st.trade = null; log(st, 'Nadie acepta el trato.'); }
        return null;
      }
      const from = st.players[tr.from];
      if (!afford(pl, tr.get)) return 'No tienes lo que piden.';
      if (!afford(from, tr.give)) { st.trade = null; log(st, 'El trato se cancela: el oferente ya no tiene esas cartas.'); return null; }
      if (benefit(from, tr.give, tr.get)) remember(st, tr.from, p, .45);
      if (benefit(pl, tr.get, tr.give)) remember(st, p, tr.from, .45);
      handTypes(st).forEach(r => {
        from.res[r] += (tr.get[r] || 0) - (tr.give[r] || 0);
        pl.res[r] += (tr.give[r] || 0) - (tr.get[r] || 0);
      });
      log(st, `${pl.name} acepta el trato de ${from.name}.`);
      ev(st, { k: 'trade', a: tr.from, b: p });
      st.trade = null;
      return null;
    }

    /* SETUP */
    if (st.phase === 'setup') {
      const sp = st.order[st.setup.i];
      if (p !== sp) return 'No es tu turno.';
      if (a.t !== 'place' || a.kind !== st.setup.need) return 'Coloca un ' + (st.setup.need === 'settlement' ? 'poblado' : 'camino') + '.';
      if (a.kind === 'settlement') {
        if (!legalSettlements(st, p).includes(a.id)) return 'Ahí no se puede fundar.';
        st.b[a.id] = { p, k: 's' };
        st.setup.last = a.id; st.setup.need = 'road';
        ev(st, { k: 'build', kind: 's', id: a.id, p });
        if (st.setup.i >= st.players.length) {
          const got = [];
          graph(st).V[a.id].hexes.forEach(hi => { const r = TRES[st.hexes[hi].t]; if (r) { pl.res[r]++; st.bank[r]--; got.push(RES_NAME[r]); } });
          if (got.length) log(st, `${pl.name} recibe ${got.join(', ')}.`);
        }
        return null;
      } else {
        if (!legalRoads(st, p).includes(a.id)) return 'El camino debe salir de tu poblado.';
        st.r[a.id] = p;
        ev(st, { k: 'build', kind: 'r', id: a.id, p });
        st.setup.i++; st.setup.need = 'settlement'; st.setup.last = null;
        if (st.setup.i >= st.order.length) {
          st.phase = 'roll'; st.cur = 0; st.turn = 1;
          log(st, `Empieza el turno de ${pname(st, 0)}.`);
        } else st.cur = st.order[st.setup.i];
        updateLongest(st);
        return null;
      }
    }

    if (p !== st.cur) return 'No es tu turno.';

    if (a.t === 'playDev') return playDev(st, p, a);

    switch (st.phase) {
      case 'roll': {
        if (a.t !== 'roll') return 'Primero tira los dados.';
        const d = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)], s = d[0] + d[1];
        st.dice = d;
        ev(st, { k: 'roll', d, p });
        log(st, `${pl.name} saca ${s}.`);
        if(st.war)march(st);
        if (s === 7) {
          st.disc = {};
          const amounts=st.presagios?root.Augurios.seven(st):st.players.map((q,i)=>cards(q)>handLimit(st,i)?Math.floor(cards(q)/2):0);
          amounts.forEach((n,i)=>{if(n)st.disc[i]=n;});
          st.after = 'main';
          log(st, '¡Un 7! El Nazgûl se pone en marcha.');
          st.phase = Object.keys(st.disc).length ? 'discard' : 'robber';
        } else { st.phase = 'main'; produce(st, s); }
        return null;
      }
      case 'discard': return 'Esperando descartes.';
      case 'robber': {
        if(st.navigation && a.t==='pirate'){
          if(!Number.isInteger(a.zone)||!waters[a.zone]||a.zone===st.pirate)return 'Elige otro sector.';
          const targets=victims(st,p,a.zone);
          if(targets.length && !targets.includes(a.from))return 'Elige un barco rival.';
          st.pirate=a.zone;
          log(st,pname(st,p)+' bloquea el sector '+waters[a.zone]+' con el corsario.');
          if(targets.length)stealFrom(st,p,a.from);
          st.phase=st.after;
          return null;
        }
        if (a.t !== 'robber') return 'Mueve al Nazgûl.';
        if (a.hex === st.robber || !st.hexes[a.hex]) return 'Elige otra región.';
        if (st.hexes[a.hex].t==='sea'||hidden(st,a.hex)) return 'La niebla oculta esa región.';
        st.robber = a.hex;
        if (TRES[st.hexes[a.hex].t] || st.hexes[a.hex].t === 'mithril') {
          const blocked = new Set(graph(st).H[a.hex].v.map(v => st.b[v]?.p));
          for (const q of blocked) if (q != null) remember(st, q, p, -.35);
        }
        ev(st, { k: 'robber', hex: a.hex });
        log(st, `${pl.name} envía al Nazgûl a otra región.`);
        afterRobber(st, p);
        return null;
      }
      case 'steal': {
        if (a.t !== 'steal' || !stealTargets(st, p).includes(a.from)) return 'Elige a quién robar.';
        stealFrom(st, p, a.from); st.phase = st.after; return null;
      }
      case 'roads': {
        if (a.t === 'skip') { st.free = 0; st.phase = st.after; return null; }
        if(st.navigation && a.t==='build' && a.kind==='ship'){
          if(!legalShips(st,p).includes(a.id))return 'Ruta bloqueada.';
          st.r[a.id]=p; st.newShips.push(a.id);st.free--;
          ev(st,{k:'build',kind:'ship',id:a.id,p});
          if(!st.free||(!legalRoads(st,p).length&&!legalShips(st,p).length))st.phase=st.after;
          explore(st,p,a.id);updateLongest(st);return null;
        }
        if (a.t !== 'build' || a.kind !== 'road') return 'Construye tus caminos gratis.';
        if (!legalRoads(st, p).includes(a.id)) return 'Camino no válido.';
        st.r[a.id] = p; st.free--;
        ev(st, { k: 'build', kind: 'r', id: a.id, p });
        updateLongest(st);
        if (st.free <= 0 || (!legalRoads(st,p).length&&!legalShips(st,p).length)) { st.free = 0; st.phase = st.after; }
        if(st.navigation)explore(st,p,a.id);
        return null;
      }
      case 'main': return mainAction(st, p, a);
    }
    return 'Acción no válida.';
  }

  // Una oferta de la máquina se consulta en orden. El humano puede decidir sin reloj.
  function inviteNext(st) {
    const tr = st.trade, q = tr.queue[0];
    if (q == null) {
      st.trade = null;
      log(st, 'Nadie acepta el trato.');
    } else {
      const history = (st.invited ||= {})[q] ||= {};
      history.last = st.turn;
      history[tr.key] = st.turn;
    }
  }

  const roadCost = pl => pl.ally?.road ? {brick:1} : COST.road;
  function canAlly(st,p,k){
    const pl=st.players[p], a=pl?.ally;
    if(!a || st.cur!==p || st.phase!=='main' || st.trade || a.turn===st.turn || a.last===k)return false;
    if(k===0)return !a.road && roadsOf(st,p)<LIMIT.road;
    if(k===1)return RES.some(g=>pl.res[g] && RES.some(r=>r!==g && st.bank[r]));
    return k===2 && !a.shield;
  }

  function buildQuote(st,p,kind,option){
    const base=kind==='road'?roadCost(st.players[p]):COST[kind];
    return st.presagios?root.Augurios.quote(st,p,kind,base,option):{cost:base};
  }
  // Guerra del Anillo. La guarnición pertenece al reino, no ocupa vértices.
  function defense(st) {
    const cities=st.players.map((_,p)=>Object.keys(st.b).filter(v=>st.b[v].p===p && st.b[v].k==='c'));
    const forces=st.war.realms.map(r=>r.units.reduce((n,u)=>n+(u.active?u.level:0),0));
    const sum=values=>values.reduce((a,b)=>a+b,0);
    return {cities,forces,attack:sum(cities.map(c=>c.length)),strength:sum(forces)};
  }

  function guardOptions(st,p) {
    if(!st.war || st.cur!==p || st.phase!=='main' || st.trade)return [];
    const units=st.war.realms[p].units, options=[];
    function add(op,i,cost){
      options.push({op,i,cost,enabled:afford(st.players[p],cost)});
    }
    const price={sheep:1,ore:1};
    units.forEach((unit,i)=>{
      if(!unit.active){
        add('activate',i,{wheat:1});
        if(st.war.realms[p].levels.coin>=unit.level && defense(st).cities[p].length)add('fund',i,{coin:1});
      }
      if(unit.level<3 && unit.trained!==st.turn)add('promote',i,price);
    });
    if(units.length<2)add('recruit',units.length,price);
    return options;
  }

  function guard(st,p,a){
    const option=guardOptions(st,p).find(o=>o.op===a.op && o.i===a.i && o.enabled);
    if(!option)return 'Guardián o coste no disponible.';
    pay(st,p,option.cost);
    const units=st.war.realms[p].units;
    if(a.op==='recruit')units.push({level:1,active:false,trained:st.turn});
    else if(a.op==='activate'||a.op==='fund')units[a.i].active=true;
    else {units[a.i].level++;units[a.i].trained=st.turn;}
    const verb={fund:'financia',recruit:'recluta',activate:'activa',promote:'mejora'}[a.op];
    log(st,pname(st,p)+' '+verb+' un Guardián de nivel '+units[a.i].level+'.');
    return null;
  }

  function march(st){
    const w=st.war;
    w.die=1+Math.floor(Math.random()*6);
    if(w.die>3)return;
    w.step++;
    log(st,'Mordor avanza · '+w.step+'/7');
    if(w.step<7)return;
    const {cities,forces,attack,strength}=defense(st);
    const vulnerable=cities.map(row=>row.filter(v=>!st.b[v].metro));
    const owners=vulnerable.map((_,i)=>i).filter(i=>vulnerable[i].length);
    let result='Sin ciudades. Mordor se retira.';
    if(attack && strength>=attack){
      const best=forces.indexOf(Math.max(...forces));
      if(best===forces.lastIndexOf(forces[best])){
        w.realms[best].points++;
        result=pname(st,best)+' · Defensor de la Tierra Media (+1 PV)';
      }else result='Defensa compartida · Sin recompensa';
    }else if(attack){
      const least=Math.min(...owners.map(i=>forces[i]));
      const lost=owners.filter(i=>forces[i]===least);
      for(const i of lost){
        // Una sola ciudad por reino. El índice de vértice desempata de forma estable.
        const v=vulnerable[i].includes(w.realms[i].risk)?w.realms[i].risk:vulnerable[i][0];
        delete st.b[v].wall;
        st.b[v].k='s';
        delete w.realms[i].risk;
      }
      result=!lost.length?'Las metrópolis resisten':'Pierden una ciudad · '+lost.map(i=>pname(st,i)).join(', ');
    }
    w.last='Defensa '+strength+' contra '+attack+' · '+result;
    log(st,w.last);
    w.battles++;w.assaultSeq=st.seq+1;
    w.step=0;
    for(const realm of w.realms)for(const u of realm.units)u.active=false;
    ev(st,{k:'assault',result:w.last});
  }

  function mainAction(st, p, a) {
    const pl = st.players[p];
    switch (a.t) {
      case 'wall': {
        if(!wallSites(st,p).includes(a.v))return 'No puedes amurallar esa ciudad.';
        pay(st,p,{brick:2});
        st.b[a.v].wall=true;
        log(st,pl.name+' construye una muralla · Límite '+handLimit(st,p));
        return null;
      }
      case 'upgrade': {
        const option=cityOptions(st,p).find(o=>o.g===a.g && o.enabled);
        if(!option)return 'Mejora no disponible.';
        if(option.claim && !option.sites.includes(a.v))return 'Elige una ciudad sin metrópolis.';
        pay(st,p,{[a.g]:option.cost});
        if(option.claim){
          if(option.seat!=null)delete st.b[option.seat].metro;
          st.b[a.v].metro=a.g;
          if(st.war.realms[p].risk===a.v)delete st.war.realms[p].risk;
          log(st,pl.name+' conquista '+option.name+' (+2 PV)'+
            (option.owner==null?'':' · '+pname(st,option.owner)+' pierde 2 PV'));
        }
        st.war.realms[p].levels[a.g]++;
        log(st,pl.name+' mejora '+option.name+' a nivel '+(option.level+1)+'.');
        return null;
      }
      case 'study': {
        if(!studyChoices(st,p).includes(a.r))return 'Estudio no disponible.';
        pay(st,p,{paper:1});
        st.bank[a.r]--;pl.res[a.r]++;
        st.war.realms[p].studied=st.turn;
        log(st,pl.name+' cambia un pergamino por '+RES_NAME[a.r]+'.');
        return null;
      }
      case 'guard': return guard(st,p,a);
      case 'risk': {
        if(!st.war || st.trade || !defense(st).cities[p].includes(a.v) || st.b[a.v].metro)return 'Ciudad no disponible.';
        st.war.realms[p].risk=a.v;
        return null;
      }
      case 'fiesta': {
        if(!st.presagios || st.trade)return 'Fiesta no disponible.';
        const err=root.Augurios.trade(st,p,a.get);
        if(!err)log(st,pl.name+' intercambia provisiones en la fiesta.');
        return err;
      }
      case 'moveShip': {
        if(!moves(st,p).some(m=>m.id===a.from&&m.to.includes(a.id)))return 'Movimiento no permitido.';
        delete st.r[a.from];st.r[a.id]=p;st.moved=st.turn;
        ev(st,{k:'build',kind:'ship',id:a.id,p});
        log(st,pl.name+' desplaza un barco.');
        explore(st,p,a.id);updateLongest(st);return null;
      }
      case 'ally': {
        const {k,give,get}=a;
        if(!canAlly(st,p,k))return 'Ese aliado no está disponible.';
        if(k===1){
          if(!RES.includes(give)||!RES.includes(get)||give===get||!pl.res[give]||!st.bank[get])return 'Elige dos recursos distintos y disponibles.';
          pl.res[give]--; st.bank[give]++;
          pl.res[get]++; st.bank[get]--;
        }
        if(k===0)pl.ally.road=true;
        if(k===2)pl.ally.shield=true;
        pl.ally.turn=st.turn; pl.ally.last=k;
        log(st,pl.name+' activa un aliado de '+['construcción','comercio','defensa'][k]+'.');
        return null;
      }
      case 'build': {
        const kind = a.kind;
        const {cost,use,error}=buildQuote(st,p,kind,a.presagio);
        if(error)return error;
        if(use && !afford(pl,cost))return 'Faltan recursos para el coste del presagio.';
        if (kind === 'ship') {
          if (!legalShips(st,p).includes(a.id)) return 'Travesía no disponible.';
          if (!afford(pl,cost)) return 'Necesitas una madera y una lana.';
          const dest = island(graph(st).E[a.id].b);
          const discovery = dest && exploration(st,dest)<2;
          pay(st,p,cost);
          st.r[a.id] = p;
          ev(st,{k:'build',kind:'ship',id:a.id,p});
          if(st.navigation){
            st.newShips.push(a.id);
            explore(st,p,a.id);
          }else if (discovery) {
            ev(st,{k:'discover',island:dest,p});
            log(st, pl.name+' descubre la isla '+(dest===1?'del norte':'del sur')+'. Todos los reinos pueden verla.');
          } else log(st, pl.name + (dest ? ' llega a la isla. Ya puede fundar un poblado.' : ' abre una ruta marítima.'));
          updateLongest(st);
        } else if (kind === 'road') {
          if (!afford(pl,cost)) return 'Necesitas madera y arcilla.';
          if (!legalRoads(st, p).includes(a.id)) return 'Camino no válido.';
          pay(st,p,cost); if(pl.ally)pl.ally.road=false; st.r[a.id] = p;
          ev(st, { k: 'build', kind: 'r', id: a.id, p });
          if(st.navigation)explore(st,p,a.id);
          log(st, `${pl.name} construye un camino.`);
          updateLongest(st);
        } else if (kind === 'settlement') {
          if (!afford(pl,cost)) return 'Faltan recursos para el poblado.';
          if (!legalSettlements(st, p).includes(a.id)) return 'Ahí no se puede fundar.';
          const rivals = new Set(graph(st).V[a.id].edges.map(e => st.r[e]));
          for (const q of rivals) if (q != null) remember(st, q, p, -.5);
          const firstLanding = st.lindon && island(a.id) && !colonies(st,p).has(island(a.id));
          pay(st,p,cost); st.b[a.id] = { p, k: 's' };
          ev(st, { k: 'build', kind: 's', id: a.id, p });
          log(st, `${pl.name} funda un poblado.`);
          if (firstLanding) log(st, pl.name + ' coloniza una isla nueva y gana 1 punto adicional.');
          updateLongest(st);
        } else if (kind === 'city') {
          if (!afford(pl,cost)) return 'Necesitas 2 de trigo y 3 de mineral.';
          if (!legalCities(st, p).includes(a.id)) return 'Solo puedes mejorar tus poblados.';
          pay(st,p,cost); st.b[a.id] = { p, k: 'c' };
          ev(st, { k: 'build', kind: 'c', id: a.id, p });
          log(st, `${pl.name} alza una ciudad.`);
        } else return 'Construcción desconocida.';
        if(use)root.Augurios.spend(st,p);
        st.trade = null;
        return null;
      }
      case 'buyDev': {
        if (!st.deck.length) return 'No quedan cartas de desarrollo.';
        if (!afford(pl, COST.dev)) return 'Necesitas lana, trigo y mineral.';
        pay(st, p, COST.dev);
        const k = st.deck.pop(); pl.dev.push({ k, t: st.turn });
        ev(st, { k: 'dev', p });
        log(st, `${pl.name} compra una carta de desarrollo.`);
        st.trade = null;
        return null;
      }
      case 'bank': {
        const rt = rate(st, p, a.give);
        if (!handTypes(st).includes(a.give) || !handTypes(st).includes(a.get) || a.give === a.get) return 'Intercambio no válido.';
        if (pl.res[a.give] < rt) return `Necesitas ${rt} de ${RES_NAME[a.give]}.`;
        if (st.bank[a.get] < 1) return 'El banco no tiene esa carta.';
        if(st.presagios && rt!==portRate(st,p,a.give))root.Augurios.spend(st,p);
        pl.res[a.give] -= rt; st.bank[a.give] += rt; pl.res[a.get]++; st.bank[a.get]--;
        log(st, `${pl.name} cambia ${rt} ${RES_NAME[a.give]} por 1 ${RES_NAME[a.get]}.`);
        return null;
      }
      case 'offer': {
        const g = clean(st,a.give), w = clean(st,a.get);
        if (!g || !w) return 'Oferta vacía.';
        if (!afford(pl, g)) return 'No tienes esas cartas.';
        st.trade = { from: p, give: g, get: w, resp: {} };
        if (pl.ai && Array.isArray(a.order)) {
          const history = (st.offers ||= {})[p] ||= {};
          history.last = st.turn;
          st.trade.key = a.key;
          history[a.key] = st.turn;
          st.trade.queue = [...new Set(a.order)].filter(q =>
            Number.isInteger(q) && q !== p && st.players[q] && afford(st.players[q], w));
          if (!st.trade.queue.length) { st.trade = null; return null; }
        }
        log(st, `${pl.name} ofrece un trato.`);
        if (st.trade.queue) inviteNext(st);
        return null;
      }
      case 'cancelTrade': st.trade = null; return null;
      case 'end': {
        st.trade = null; st.devPlayed = false;
        st.cur = (st.cur + 1) % st.players.length; st.turn++; if(st.navigation)st.newShips=[];
        st.phase = 'roll'; st.dice = null;
        if(st.presagios && st.cur===0){
          const c=root.Augurios.advance(st);
          if(c){
            log(st,'Presagio · '+c.title);
            ev(st,{k:'presagio',id:c.id});
          }
        }
        log(st, `Turno de ${pname(st, st.cur)}.`);
        ev(st, { k: 'turn', p: st.cur });
        return null;
      }
    }
    return 'Acción no válida.';
  }

  function clean(st,o) {
    const r = {}; let n = 0;
    handTypes(st).forEach(k => { const v = Math.max(0, Math.floor(+((o || {})[k]) || 0)); if (v) { r[k] = v; n += v; } });
    return n ? r : null;
  }

  function playDev(st, p, a) {
    const pl = st.players[p];
    if (!['roll', 'main'].includes(st.phase)) return 'Ahora no puedes jugar cartas.';
    if (st.devPlayed) return 'Solo una carta de desarrollo por turno.';
    const i = pl.dev.findIndex(d => d.k === a.card && d.t < st.turn);
    if (i < 0 || a.card === 'vp') return 'No tienes esa carta disponible (las compradas este turno esperan).';
    if (a.card === 'monopoly' && !RES.includes(a.res)) return 'Elige un recurso.';
    if (a.card === 'plenty') {
      if (!Array.isArray(a.res) || a.res.length !== 2 || !a.res.every(r => RES.includes(r))) return 'Elige dos recursos.';
      const need = {}; a.res.forEach(r => (need[r] = (need[r] || 0) + 1));
      if (!Object.keys(need).every(r => st.bank[r] >= need[r])) return 'El banco no tiene esas cartas.';
    }
    if (a.card === 'road' && !legalRoads(st,p).length && !(st.navigation&&seaEdges(st,p).length)) return 'No tienes dónde construir caminos.';
    pl.dev.splice(i, 1); st.devPlayed = true;
    ev(st, { k: 'play', card: a.card, p });
    if (a.card === 'knight') {
      pl.knights++;
      if(st.presagios && root.Augurios.available(st,p,'orcos')){
        root.Augurios.spend(st,p);
        if(root.Augurios.grant(st,p,'brick'))log(st,pl.name+' recibe una arcilla por la defensa.');
      }
      log(st, `${pl.name} juega un Montaraz del Norte.`);
      updateArmy(st, p);
      st.after = st.phase; st.phase = 'robber';
    } else if (a.card === 'road') {
      log(st, `${pl.name} juega Caminos de la Tierra Media.`);
      st.free = Math.min(2, LIMIT.road - roadsOf(st, p));
      st.after = st.phase; st.phase = 'roads';
    } else if (a.card === 'plenty') {
      a.res.forEach(r => { pl.res[r]++; st.bank[r]--; });
      log(st, `${pl.name} celebra un Banquete en Rivendel: ${a.res.map(r => RES_NAME[r]).join(' y ')}.`);
    } else if (a.card === 'monopoly') {
      let n = 0;
      st.players.forEach((q, j) => { if (j !== p) { n += q.res[a.res]; q.res[a.res] = 0; } });
      pl.res[a.res] += n;
      log(st, `${pl.name} reclama el Tesoro de Erebor: se lleva ${n} de ${RES_NAME[a.res]}.`);
    }
    return null;
  }

  /* jugadores que deben actuar ahora (para IA y avisos) */
  function waiting(st) {
    if (st.phase === 'mithril') return [st.claims[0]];
    if (st.phase === 'over') return [];
    if (st.phase === 'setup') return [st.order[st.setup.i]];
    if (st.phase === 'discard') return Object.keys(st.disc).map(Number);
    if (st.trade?.queue) return [st.trade.queue[0]];
    const w = st.trade ? [] : [st.cur];
    if (st.trade) st.players.forEach((_, i) => { if (i !== st.trade.from && st.trade.resp[i] === undefined) w.push(i); });
    return w;
  }

  root.Rules = {
    playableFaction, wallCount, wallSites, handLimit, handTypes, GOODS, cityOptions, studyChoices, restoreCities, defense, guardOptions, produce, buildQuote, moves, victims, waters, target, graph, island, exploration, hidden, colonies, legalShips, canAlly, roadCost, RES, TRES, COST, LIMIT, PIPS, RES_NAME, DEV_NAME, G, newGame, samePairs, apply, vp, cards, afford, rate, portsOf,
    relation, legalSettlements, legalRoads, legalCities, stealTargets, longest, waiting, count, roadsOf, freeVertex
  };
})(typeof window !== 'undefined' ? window : globalThis);
