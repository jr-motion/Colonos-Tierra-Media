/* IA heurística para la Tierra Media */
(function (root) {
  const R = root.Rules, RES = R.RES;

  // La intensidad depende del tablero inmutable, también al reanudar.
  const profiles = {
    mordor: { pace: 3, trust: .16, wood: .12, brick: .12, route: 2.4, price: 1.25 },
    rohan: { pace: 2, trust: .28, sheep: .10, wheat: .08, ore: .08, army: true },
    gondor: { pace: 2, trust: .36, diversity: .85, wheat: .08 },
    elfos: { pace: 2, trust: .42, port: 2.4, price: .82 },
    enanos: { pace: 2, trust: .22, ore: .22, wheat: .14, city: true },
    isengard: { pace: 3, trust: .32, block: 3, ore: .12, wheat: .06, leader: 3, price: 1.15 }
  };
  function profile(st,p) { return profiles[st.players[p].faction] || {}; }
  function intensity(st,p) {
    return .85 + ((st.hexes[p].n * 7 + st.hexes[p+4].n * 3) % 17) * .018;
  }
  function pressure(st,p,v) {
    return R.graph(st).V[v].edges.filter(e => st.r[e] !== undefined && st.r[e] !== p).length;
  }

  function vertexScore(st, p, v, early) {
    const style = profile(st,p), k = intensity(st,p);
    let s = 0; const seen = new Set();
    R.graph(st).V[v].hexes.forEach(hi => {
      if (hi === st.robber) return;
      // Mismo valor esperado para todas las playas aún sin explorar.
      if (R.hidden(st,hi)) { s+=6; return; }
      const h = st.hexes[hi], r = R.TRES[h.t];
      if (h.t === 'mithril') { s += R.PIPS(h.n)*1.6; return; }
      if (!r) return;
      const pip = R.PIPS(h.n);
      let w = 1;
      if (early && (r === 'wood' || r === 'brick')) w = 1.15;
      if (!early && (r === 'wheat' || r === 'ore')) w = 1.15;
      if (!early && st.presagios) w+=productionBias(st,p,r,!!st.b[v]);
      s += pip * (w + k * (style[r] || 0));
      if (!seen.has(r)) { seen.add(r); s += 1.2; }
    });
    if (st.lindon) {
      // Dar valor a los accesos sin sacrificar la producción inicial.
      if (R.graph(st).crossings.some(c => c.a === v)) s += early ? 2.25 : 2;
      if (R.island(v) && !R.colonies(st,p).has(R.island(v))) s += 10;
    }
    // diversidad respecto a lo que ya produce
    const have = produced(st, p);
    seen.forEach(r => { if (!have.has(r)) s += 1.5 + k * (style.diversity || 0); });
    st.ports.forEach(pt => {
      const e = R.graph(st).E[pt.e];
      if (e.a === v || e.b === v) {
        const useful = pt.type === 'any' || have.has(pt.type) || seen.has(pt.type);
        // En las costas ya se puntúa el acceso a la travesía. Mantener el
        // interés comercial sin desplazar la producción de las losetas.
        const preference=(style.port || 0)*(st.lindon ? .5 : 1);
        s += (pt.type === 'any' ? 1 : useful ? 2 : .5) + (useful ? k * preference : 0);
      }
    });
    if (!early && !st.b[v] && style.block) s += k * style.block * pressure(st,p,v) ** 2;
    return s;
  }
  function produced(st, p) {
    const s = new Set();
    for (const v in st.b) if (st.b[v].p === p) R.graph(st).V[v].hexes.forEach(hi => { const r = R.TRES[st.hexes[hi].t]; if (r) s.add(r); });
    return s;
  }
  const best = (arr, f) => { let b = null, bs = -1e9; arr.forEach(x => { const s = f(x); if (s > bs) { bs = s; b = x; } }); return b; };

  /* camino hacia el mejor hueco libre */
  function roadTarget(st, p) {
    const startV = new Set();
    for (const e in st.r) if (st.r[e] === p && !R.graph(st).E[e].sea) { const E = R.graph(st).E[e]; [E.a, E.b].forEach(v => { if (!st.b[v] || st.b[v].p === p) startV.add(v); }); }
    for (const v in st.b) if (st.b[v].p === p) startV.add(+v);
    const dist = {}, first = {}, q = [];
    startV.forEach(v => { dist[v] = 0; q.push(v); });
    while (q.length) {
      const v = q.shift(); if (dist[v] >= 3) continue;
      for (const e of R.graph(st).V[v].edges) {
        if (st.r[e] !== undefined || R.graph(st).E[e].sea) continue;
        const E = R.graph(st).E[e], o = E.a === v ? E.b : E.a;
        if (dist[o] !== undefined) continue;
        if (st.b[o] && st.b[o].p !== p) continue;
        dist[o] = dist[v] + 1; first[o] = dist[v] === 0 ? e : first[v]; q.push(o);
      }
    }
    const route = profile(st,p).route && st.lr.p !== p;
    const length = route ? R.longest(st,p) : 0;
    const bonus = {};
    let bv = null, bs = -1e9;
    for (const v in dist) {
      if (dist[v] === 0 || !R.freeVertex(st, +v)) continue;
      let s = vertexScore(st, p, +v, false) - dist[v] * 2.2;
      if (route) {
        const e = first[v];
        if (bonus[e] === undefined) {
          const next = R.longest({ ...st, r: { ...st.r, [e]: p } },p);
          bonus[e] = next > length ? intensity(st,p) * profile(st,p).route : 0;
        }
        s += bonus[e];
      }
      if (s > bs) { bs = s; bv = +v; }
    }
    return bv === null ? null : first[bv];
  }

  function shipTarget(st,p) {
    if (!st.lindon) return null;
    const legal = R.legalShips(st,p);
    const reached = R.colonies(st,p);
    if(st.navigation){
      const g=R.graph(st);
      const landings=legal.filter(id=>[g.E[id].a,g.E[id].b].some(v=>R.island(v)&&R.freeVertex(st,v)));
      if(landings.length)return best(landings,id=>Math.max(...[g.E[id].a,g.E[id].b].map(v=>R.island(v)?vertexScore(st,p,v,false):0)));
      const candidates=g.crossings.filter(c=>legal.includes(c.legs[0])&&R.freeVertex(st,c.b)&&
        st.r[c.legs[1]]==null&&g.E[c.legs[1]].zone!==st.pirate&&!reached.has(R.island(c.b)));
      if(candidates.length)return best(candidates,c=>vertexScore(st,p,c.b,false)).legs[0];
      const next=legal.filter(id=>[g.E[id].a,g.E[id].b].some(v=>g.V[v].sea&&g.V[v].edges.some(i=>{
        const e=g.E[i];
        return i!==id&&e.sea&&e.zone!==st.pirate&&st.r[i]==null&&R.island(e.b)&&R.freeVertex(st,e.b);
      })));
      return next[0]??null;
    }
    const open = R.graph(st).crossings.filter(c => !reached.has(R.island(c.b)) &&
      c.legs.some(id => legal.includes(id)));
    const route = best(open, c => (st.r[c.legs[0]] === p ? 20 : 0) + vertexScore(st,p,c.b,false));
    return route ? route.legs.find(id => legal.includes(id)) : null;
  }

  // Solo información revelada. Para una respuesta fuera de turno importa si
  // el reino aún tendrá una fase de construcción antes de la caducidad.
  const crops = { primavera:'sheep', pelennor:'wheat', lothlorien:'wood' };
  function effect(st,p) {
    const m=st.presagios;
    return m?.active && m.round<=m.until && !m.used.includes(p) ? m.active : null;
  }
  function remaining(st,p) {
    const m=st.presagios;
    return m ? m.until-m.round+Number(p>=st.cur) : 0;
  }
  function productionBias(st,p,r,city) {
    const id=effect(st,p);
    if (!id) return 0;
    const time=Math.max(0,st.presagios.until-st.presagios.round+1-(st.cur+1)/st.players.length);
    if (r && r===crops[id] && st.bank[r]) return .13*time;
    if (city && id==='caradhras' && r==='ore') return -.12*time;
    return 0;
  }
  // Valor de conservar una unidad. La escasez local y el perfil deshacen
  // empates. No se cuenta una bonificación futura como dinero disponible.
  function value(st,p,r) {
    const id=effect(st,p), hand=st.players[p].res;
    let v=1+(profile(st,p)[r]||0)-.26*Math.min(4,hand[r]);
    if (id==='caradhras' && r==='ore' && hand.ore<=3) v+=.65;
    if (!id || r!==crops[id]) return v;
    for (const i in st.b) if (st.b[i].p===p && R.graph(st).V[i].hexes.some(h=>
      h!==st.robber && !R.hidden(st,h) && R.TRES[st.hexes[h].t]===r))
      return v-productionBias(st,p,r,false);
    return v;
  }
  function deficit(hand,cost) {
    let n=0;
    for (const r in cost) n+=Math.max(0,cost[r]-hand[r]);
    return n;
  }
  function payment(st,p,kind) {
    const pl=st.players[p], id=effect(st,p);
    const base=kind==='road'?R.roadCost(pl):R.COST[kind];
    const normal={cost:base};
    if (!id || !remaining(st,p) || kind==='dev') return normal;
    if (id==='umbar' && kind===(st.lindon?'ship':'road')) {
      // Si no sobra nada, planificar el coste de mañana. Jamás emitir
      // una orden de pago sin una escolta asequible.
      const spare=RES.filter(r=>pl.res[r]>(base[r]||0));
      const option=best(spare,r=>-value(st,p,r)-.25*(base[r]||0));
      if (!option) return {cost:base,wait:true};
      const {cost}=R.buildQuote(st,p,kind,option);
      return {cost,option,escort:true};
    }
    if (!['rohan','erebor','ents'].includes(id)) return normal;
    const alt=R.buildQuote(st,p,kind,id);
    if (!alt.use) return normal;
    const missing=deficit(pl.res,alt.cost)-deficit(pl.res,base);
    let saving=0;
    for (const r of RES) saving+=((base[r]||0)-(alt.cost[r]||0))*value(st,p,r);
    // Con dos pagos equivalentes, conservar el uso para otra obra.
    return missing<0 || (!missing && saving>(remaining(st,p)>1 ? .28 : .08))
      ? {cost:alt.cost,option:id} : normal;
  }
  function build(kind,id,pay) {
    const action={t:'build',kind,id};
    if (pay.option) action.presagio=pay.option;
    return action;
  }
  function worthEscort(st,p,pay,id) {
    if (!pay.escort) return true;
    const e=R.graph(st).E[id], hand=st.players[p];
    if (R.cards(hand)>=6 || R.vp(st,p,true)>=R.target(st)-2) return true;
    // Un desembarco o un cruce en disputa justifican adelantar la obra.
    return [e.a,e.b].some(v=>R.freeVertex(st,v) && (R.island(v) || pressure(st,p,v)>0))
      || hand.res[pay.option] > pay.cost[pay.option];
  }
  function feast(st,p,cost) {
    const hand=st.players[p].res;
    if (effect(st,p)!=='fiesta' || !hand.wheat || !hand.sheep) return null;
    const before=deficit(hand,cost);
    const pairs=[['wood','brick'],['wood','ore'],['brick','ore']];
    let action=null, high=0;
    for (const get of pairs) {
      if (!get.every(r=>st.bank[r]>0)) continue;
      const after={...hand,wheat:hand.wheat-1,sheep:hand.sheep-1};
      get.forEach(r=>after[r]++);
      const gain=before-deficit(after,cost);
      if (gain<1 || (gain<before && remaining(st,p)>1 && gain<2)) continue;
      const score=10*gain+get.reduce((s,r)=>s+value(st,p,r),0);
      if (score>high) { high=score; action={t:'fiesta',get}; }
    }
    return action;
  }

  function goal(st, p) {
    const pl = st.players[p];
    const cities = R.legalCities(st, p).length, spots = R.legalSettlements(st, p).length;
    const style = profile(st,p);
    const id=effect(st,p);
    if (id && remaining(st,p)) {
      if (id==='erebor' && cities && deficit(pl.res,payment(st,p,'city').cost)<=1) return 'city';
      if (id==='rohan' && spots && deficit(pl.res,payment(st,p,'settlement').cost)<=1) return 'settlement';
      if (id==='orcos' && remaining(st,p)>1 && st.deck.length && !pl.dev.some(d=>d.k==='knight')
          && deficit(pl.res,R.COST.dev)<=1 && !spots && pl.res.ore<2) return 'dev';
      if (id==='caradhras' && cities && pl.res.ore>=2 && pl.res.wheat) return 'city';
    }
    if (style.army && st.deck.length && st.la.p !== p && pl.knights < 5 &&
        pl.res.sheep && (pl.res.ore || pl.res.wheat) && pl.res.ore < 2 && (pl.res.wheat < 2 || pl.knights >= 2)) return 'dev';
    if (style.city && cities && pl.res.ore && pl.res.wheat) return 'city';
    if (cities && (pl.res.ore >= 2 || pl.res.wheat >= 2)) return 'city';
    if (spots && R.count(st, p, 's') < 5) return 'settlement';
    if (shipTarget(st,p) !== null && R.count(st,p,'s') < 5) return 'ship';
    if (R.roadsOf(st, p) < 15 && roadTarget(st, p) !== null) return 'road';
    if (cities) return 'city';
    if (st.deck.length) return 'dev';
    return 'road';
  }
  function needs(st, p, g) {
    const pl = st.players[p], c = payment(st,p,g).cost, n = {};
    RES.forEach(r => { const m = (c[r] || 0) - pl.res[r]; if (m > 0) n[r] = m; });
    return n;
  }

  function badgeRoad(st,p) {
    if (st.lr.p === p || (R.roadsOf(st,p) < 4 && !(st.lindon && effect(st,p) &&
        Object.values(st.r).filter(owner=>owner===p).length>=4))) return null;
    const target = Math.max(4,...st.players.map((_,i)=>i===p ? 0 : R.longest(st,i)));
    return R.legalRoads(st,p).find(e=>R.longest({ ...st, r:{ ...st.r,[e]:p } },p)>target);
  }

  function winningShip(st,p) {
    const threshold=Math.max(4,...st.players.map((_,i)=>i===p ? 0 : R.longest(st,i)));
    return R.legalShips(st,p).find(e=>R.longest({...st,r:{...st.r,[e]:p}},p)>threshold);
  }

  function act(st, p, mem) {
    const pl = st.players[p];
    if (st.phase === 'over') return null;

    if (st.phase === 'mithril') {
      if (R.waiting(st)[0] !== p) return null;
      const need = needs(st,p,goal(st,p));
      return { t:'mithril', r:best(RES.filter(r=>st.bank[r]>0),
        r => 10*(need[r] || 0)+(effect(st,p)?value(st,p,r):-pl.res[r])) };
    }
    if (st.phase === 'discard' && st.disc[p]) {
      const res = {}; let k = st.disc[p]; const left = Object.assign({}, pl.res);
      // El motor marca el uso de Mordor antes de pedir el descarte.
      const protect=effect(st,p) || st.presagios?.active==='mordor';
      const keep = protect ? payment(st,p,goal(st,p)).cost : needs(st,p,goal(st,p));
      while (k > 0) {
        const r = best(R.handTypes(st).filter(x => left[x] > 0), x => protect
          ? left[x]-value(st,p,x)-(left[x]<=(keep[x]||0)?20:0)
          : left[x] - (keep[x] ? 2 : 0));
        left[r]--; res[r] = (res[r] || 0) + 1; k--;
      }
      return { t: 'discard', res };
    }

    if (st.trade && R.waiting(st).includes(p)) {
      return { t: 'respond', accept: wantsTrade(st, p, st.trade) };
    }

    if (st.phase === 'setup') {
      if (st.order[st.setup.i] !== p) return null;
      if (st.setup.need === 'settlement') {
        const v = best(R.legalSettlements(st, p), v => vertexScore(st, p, v, true) + Math.random() * 0.3);
        return { t: 'place', kind: 'settlement', id: v };
      }
      const roads = R.legalRoads(st, p);
      const e = best(roads, e => {
        const E = R.graph(st).E[e], o = E.a === st.setup.last ? E.b : E.a;
        return Math.max(0, ...R.graph(st).V[o].adj.filter(v => R.freeVertex(st, v)).map(v => vertexScore(st, p, v, true))) + Math.random() * 0.2;
      });
      return { t: 'place', kind: 'road', id: e };
    }

    if (st.cur !== p) return null;
    const usable = k => !st.devPlayed && pl.dev.some(d => d.k === k && d.t < st.turn);

    switch (st.phase) {
      case 'roll': {
        if (usable('knight')) {
          const hurt = R.graph(st).H[st.robber].v.some(v => st.b[v] && st.b[v].p === p);
          const reward=effect(st,p)==='orcos' && st.bank.brick>0;
          const wins=effect(st,p) && st.la.p!==p && pl.knights>=Math.max(2,st.la.n) && R.vp(st,p,true)>=R.target(st)-2;
          const risky=R.cards(pl)>=R.handLimit(st,p)-1 && (reward || effect(st,p)==='mordor');
          if (wins || (!risky && (reward || hurt || profile(st,p).army || st.la.p !== p))) return { t: 'playDev', card: 'knight' };
        }
        return { t: 'roll' };
      }
      case 'robber':
        if(st.navigation){
          const targets=R.waters.flatMap((_,zone)=>zone===st.pirate?[]:R.victims(st,p,zone).map(from=>({zone,from})));
          if(targets.length && Math.random()<.48){
            const move=best(targets,a=>R.vp(st,a.from)*2-R.graph(st).E.filter(e=>e.zone===a.zone&&st.r[e.id]===p).length*3);
            return {t:'pirate',...move};
          }
        }
        return { t: 'robber', hex: robberHex(st, p) };
      case 'steal': return { t: 'steal', from: best(R.stealTargets(st, p), q => R.vp(st, q) * 2 + R.cards(st.players[q]) - affinity(st,p,q)) };
      case 'roads': {
        if (effect(st,p) && R.vp(st,p,true)>=R.target(st)-2) {
          const id=badgeRoad(st,p);
          if (id!=null) return {t:'build',kind:'road',id};
          if (st.navigation && st.lr.p!==p) {
            const edge=winningShip(st,p);
            if (edge!=null) return {t:'build',kind:'ship',id:edge};
          }
        }
        const ship=st.navigation?shipTarget(st,p):null;
        if(ship!=null)return {t:'build',kind:'ship',id:ship};
        const e = badgeRoad(st,p) ?? roadTarget(st, p);
        const rs = R.legalRoads(st, p);
        if (!rs.length) return { t: 'skip' };
        return { t: 'build', kind: 'road', id: e !== null && rs.includes(e) ? e : rs[0] };
      }
      case 'main': return mainMove(st, p, mem);
    }
    return null;
  }

  function garrison(st,p,city,town){
    const w=st.war, realm=w.realms[p], units=realm.units;
    const {attack,strength,cities,forces}=R.defense(st);
    cities[p]=cities[p].filter(v=>!st.b[v].metro);
    if(cities[p].length>1 && !cities[p].includes(realm.risk)){
      const yieldOf=v=>R.graph(st).V[v].hexes.reduce((s,h)=>s+(R.PIPS(st.hexes[h].n)||0),0);
      return {t:'risk',v:cities[p].sort((a,b)=>yieldOf(a)-yieldOf(b))[0]};
    }
    const owns=cities[p].length>0;
    if(!attack || (!owns && (city || town || R.vp(st,p)<4)))return;
    const faction=st.players[p].faction;
    const ready={gondor:2,rohan:2,enanos:2,elfos:3,isengard:3,mordor:4}[faction];
    if(w.step<ready && (!owns || city || town || units.length))return;
    const lead=Math.max(...forces.filter((_,i)=>i!==p));
    const contest=(faction!=="enanos" || !city) && forces[p]<=lead && lead<3 && (owns || w.step>=5);
    if(strength>=attack && !contest)return;
    const legal=R.guardOptions(st,p).filter(o=>o.enabled);
    const activate=legal.filter(o=>o.op==='fund'||o.op==='activate').sort((a,b)=>units[b.i].level-units[a.i].level || +(b.op==="fund")-+(a.op==="fund"))[0];
    if(owns && w.step>=5 && units.some(u=>!u.active) && !activate && st.bank.wheat){
      const give=R.handTypes(st).find(r=>r!=='wheat' && st.players[p].res[r]>=R.rate(st,p,r));
      if(give)return {t:'bank',give,get:'wheat'};
    }
    const train=legal.find(o=>o.op==='promote') ||
      legal.find(o=>o.op==='recruit' && (!units.length || (attack>3 && strength<attack && units[0].level===3)));
    const o=activate || (w.step>=5 || (owns && (!city || !units.length)) ? train : null);
    if(o)return {t:'guard',op:o.op,i:o.i};
  }

  const preference={
    gondor:['coin','paper','cloth'], rohan:['coin','cloth','paper'],
    elfos:['cloth','paper','coin'], enanos:['paper','coin','cloth'],
    mordor:['paper','cloth','coin'], isengard:['cloth','coin','paper']
  };
  function stronghold(st,p,sites){
    return best(sites,v=>vertexScore(st,p,+v,false)+(st.b[v].wall?1:0));
  }
  function crown(st,p,options){
    const prefs=preference[st.players[p].faction]||R.GOODS;
    const o=best(options.filter(o=>o.enabled && o.claim),o=>
      (o.owner==null?0:R.vp(st,o.owner))+3-prefs.indexOf(o.g));
    if(o)return {t:'upgrade',g:o.g,v:stronghold(st,p,o.sites)};
  }
  function invest(st,p,building){
    const pl=st.players[p], realm=st.war.realms[p];
    const plan=goal(st,p), need=needs(st,p,plan);
    const options=R.cityOptions(st,p);
    const take=crown(st,p,options);
    if(take)return take;
    const walls=R.wallSites(st,p), limit=R.handLimit(st,p);
    if(walls.length && !building && R.cards(pl)>=limit-1 &&
      (pl.res.brick>=3 || !need.brick || R.cards(pl)>limit))
      return {t:'wall',v:stronghold(st,p,walls)};
    for(const g of preference[pl.faction]||R.GOODS){
      const o=options.find(x=>x.g===g);
      if(!o.enabled || o.rank===5)continue;
      if((o.level===2 || o.level===3) && o.sites.length ||
         o.owner===p && st.war.realms.some((r,i)=>i!==p && r.levels[g]>=2))
        return {t:'upgrade',g};
    }
    const study=best(R.studyChoices(st,p).filter(r=>need[r]),r=>value(st,p,r));
    if(study)return {t:'study',r:study};
    for(const g of preference[pl.faction]||R.GOODS){
      const o=options.find(x=>x.g===g);
      if(!o.enabled || o.level>=3)continue;
      if(g==='coin' && o.level && !realm.units.some(u=>u.level>o.level))continue;
      if(g==='cloth' && o.level && Object.keys(need).some(r=>st.bank[r]) &&
        pl.res[g]>=R.rate(st,p,g))continue;
      return {t:'upgrade',g};
    }
  }

  function mainMove(st, p, mem) {
    const pl = st.players[p];
    if (st.trade) return null;
    if (mem.turn !== st.turn) { mem.turn = st.turn; mem.trades = 0; }
    const usable = k => !st.devPlayed && pl.dev.some(d => d.k === k && d.t < st.turn);

    // Antes de las preferencias del reino, buscar victorias directas.
    const points = R.vp(st,p,true);
    const cities = R.legalCities(st,p), spots = R.legalSettlements(st,p);
    const idNow=effect(st,p), size=R.cards(pl);
    const cityPay=payment(st,p,'city'), townPay=payment(st,p,'settlement');
    const roadPay=payment(st,p,'road'), shipPay=payment(st,p,'ship');
    const city = cities.length && R.afford(pl,cityPay.cost);
    const town = spots.length && R.afford(pl,townPay.cost);
    const road = !roadPay.wait && R.afford(pl,roadPay.cost);
    const ship = !shipPay.wait && R.afford(pl,shipPay.cost);
    if(st.war && points>=R.target(st)-2){
      const win=crown(st,p,R.cityOptions(st,p));
      if(win)return win;
    }
    if (st.lindon && town) {
      const landing = spots.find(v => R.island(v) && !R.colonies(st,p).has(R.island(v)));
      if (landing !== undefined) return build('settlement',landing,townPay);
    }
    if (points >= R.target(st)-1 && (city || town))
      return city ? build('city',cities[0],cityPay) : build('settlement',spots[0],townPay);
    if (points >= R.target(st)-2) {
      if (usable('knight') && st.la.p !== p && pl.knights >= Math.max(2,st.la.n))
        return { t:'playDev', card:'knight' };
      if (town) {
        for (const id of spots.filter(v => pressure(st,p,v) >= 2)) {
          const copy = structuredClone({...st,deck:[],presagios:undefined});
          const action = build('settlement',id,townPay);
          if (st.presagios) {
            const {round,until,active,used}=st.presagios;
            copy.presagios={round,until,active,used:used.slice()};
          }
          if (!R.apply(copy,p,action) && copy.winner === p) return action;
        }
      }
      if (st.lr.p !== p && (road || usable('road'))) {
        const id = badgeRoad(st,p);
        if (id != null) return road ? build('road',id,roadPay) : { t:'playDev',card:'road' };
      }
    }

    if (idNow && points>=R.target(st)-2 && (ship || (st.navigation && usable('road') && R.roadsOf(st,p)<15)) && st.lindon && st.lr.p!==p) {
      const id=winningShip(st,p);
      if (id!=null) return ship ? build('ship',id,shipPay) : {t:'playDev',card:'road'};
    }
    // Si una sola operación asegura la victoria, no gastar el aliado ni
    // el desarrollo en el objetivo habitual del reino.
    if (idNow && points>=R.target(st)-2) {
      const winning=[];
      if (cities.length && points===R.target(st)-1) winning.push(cityPay.cost);
      if (spots.length && (points===R.target(st)-1 || (st.lindon &&
          spots.some(v=>R.island(v) && !R.colonies(st,p).has(R.island(v)))))) winning.push(townPay.cost);
      for (const cost of winning) {
        const party=feast(st,p,cost);
        if (party && deficit(pl.res,cost)<=party.get.filter(r=>pl.res[r]<(cost[r]||0)).length &&
            pl.res.wheat>=(cost.wheat||0)+1 && pl.res.sheep>=(cost.sheep||0)+1) return party;
        if (deficit(pl.res,cost)!==1) continue;
        const get=RES.find(r=>pl.res[r]<(cost[r]||0));
        if (!st.bank[get]) continue;
        const spare=RES.filter(r=>pl.res[r]>(cost[r]||0));
        if (spare.length && R.canAlly(st,p,1)) return {t:'ally',k:1,give:spare[0],get};
        const give=spare.find(r=>pl.res[r]-(cost[r]||0)>=R.rate(st,p,r));
        if (give) return {t:'bank',give,get};
      }
    }
    if (idNow && st.lr.p!==p && points>=R.target(st)-2 && !road && pl.res.brick &&
        R.canAlly(st,p,0) && (idNow!=='umbar' || st.lindon || size>=2) && badgeRoad(st,p)!=null)
      return {t:'ally',k:0};
    if(st.war){
      const order=garrison(st,p,city,town) || invest(st,p,city || town);
      if(order)return order;
    }
    if (idNow==='orcos' && usable('knight') && st.bank.brick) return {t:'playDev',card:'knight'};
    if (idNow==='fiesta' && !city && !town) {
      const action=feast(st,p,payment(st,p,goal(st,p)).cost);
      if (action) return action;
    }
    if(pl.ally && pl.ally.turn!==st.turn){
      const target=goal(st,p), cost=payment(st,p,target).cost;
      if(R.canAlly(st,p,0) && target==='road' && pl.res.brick && (idNow!=='umbar' || st.lindon || size>=2))return {t:'ally',k:0};
      if(R.canAlly(st,p,1)){
        const select=(options,sign)=>idNow ? best(options,r=>sign*value(st,p,r)) : options[0];
        const get=select(RES.filter(r=>pl.res[r]<(cost[r]||0)&&st.bank[r]),1);
        const give=select(RES.filter(r=>pl.res[r]>(cost[r]||0) &&
          !(idNow==='caradhras' && r==='ore' && pl.res.ore<=3 && deficit(pl.res,cost)>1)),-1);
        if(give && get)return {t:'ally',k:1,give,get};
      }
      if(R.canAlly(st,p,2)&&R.cards(pl)>=3)return {t:'ally',k:2};
    }
    // cartas de desarrollo útiles
    if (usable('monopoly')) {
      const r = best(RES, r => st.players.reduce((s, q, i) => s + (i === p ? 0 : q.res[r]), 0));
      if (st.players.reduce((s, q, i) => s + (i === p ? 0 : q.res[r]), 0) >= 4) return { t: 'playDev', card: 'monopoly', res: r };
    }
    if (usable('plenty') && !(idNow==='mordor' && size>=R.handLimit(st,p)-2 && (city || town || road || ship && st.lindon))) {
      const n = needs(st, p, goal(st, p)), want = [];
      RES.forEach(r => { for (let i = 0; i < (n[r] || 0); i++) want.push(r); });
      if (idNow) want.sort((a,b)=>value(st,p,b)-value(st,p,a));
      const available = { ...st.bank }, picks = [];
      for (const r of want) if (available[r] > 0 && picks.length < 2) { picks.push(r); available[r]--; }
      while (picks.length < 2) {
        const r = best(RES.filter(x=>available[x]>0), x=>-pl.res[x]);
        if (!r) break;
        picks.push(r); available[r]--;
      }
      if (picks.length === 2) return { t: 'playDev', card: 'plenty', res: picks };
    }
    if (usable('road') && R.roadsOf(st,p)<14 &&
        (roadTarget(st,p)!==null || (idNow==='umbar' && st.navigation && shipTarget(st,p)!==null))) return { t: 'playDev', card: 'road' };
    if (usable('knight') && R.graph(st).H[st.robber].v.some(v => st.b[v] && st.b[v].p === p)) return { t: 'playDev', card: 'knight' };

    if(st.navigation&&!town&&!spots.length){
      const graph=R.graph(st);
      for(const m of R.moves(st,p)){
        const old=graph.E[m.id];
        if([old.a,old.b].some(v=>R.island(v)&&R.freeVertex(st,v)))continue;
        const id=m.to.find(i=>[graph.E[i].a,graph.E[i].b].some(v=>R.island(v)&&R.freeVertex(st,v)));
        if(id!=null)return {t:'moveShip',from:m.id,id};
      }
    }
    // construir
    if (city)
      return build('city',best(cities,v=>vertexScore(st,p,v,false)),cityPay);

    if (town)
      return build('settlement',best(spots,v=>vertexScore(st,p,v,false)),townPay);
    if ((profile(st,p).route || profile(st,p).block) && st.lr.p !== p && road) {
      const id = badgeRoad(st,p);
      if (id != null) return build('road',id,roadPay);
    }
    const g = goal(st, p);
    if (st.lindon && !spots.length && R.count(st,p,'s') < 5 && ship) {
      const id = shipTarget(st,p);
      if (id !== null && worthEscort(st,p,shipPay,id)) return build('ship',id,shipPay);
    }
    const atRisk=idNow==='mordor' && size>=R.handLimit(st,p);
    if (road && (g === 'road' || (!spots.length && size > 5) || atRisk)) {
      const e = roadTarget(st, p);
      if (e !== null && R.legalRoads(st,p).includes(e) && worthEscort(st,p,roadPay,e))
        return build('road',e,roadPay);
    }
    if (st.deck.length && R.afford(pl, R.COST.dev) && (atRisk || g === 'dev' || (g !== 'city' && size >= 5)))
      return { t: 'buyDev' };

    const offer = proposal(st,p,g);
    if (offer) return offer;

    // comercio con el banco
    if (mem.trades < 4) {
      const n = needs(st, p, g);
      const missing = RES.filter(r => n[r] && st.bank[r]);
      if (missing.length) {
        const cost=effect(st,p)?payment(st,p,g).cost:R.COST[g];
        const spare = R.handTypes(st).filter(r => {
          const keepN = (cost[r] || 0);
          return pl.res[r] - keepN >= R.rate(st, p, r);
        });
        if (spare.length) {
          const ports=R.portsOf(st,p);
          const give=best(spare,r=>{
            const rate=R.rate(st,p,r);
            const port=ports.has(r)||ports.has('any');
            if (idNow==='valle') return -10*rate+Number(port)*3-value(st,p,r);
            return pl.res[r]-rate-(idNow?value(st,p,r):0);
          });
          const wait=idNow==='belegaer' && remaining(st,p)===1 && size<R.handLimit(st,p) &&
            (ports.has(give)||ports.has('any')) && deficit(pl.res,cost)>1;
          if (!wait) {
            mem.trades++;
            return {t:'bank',give,get:idNow ? best(missing,r=>value(st,p,r)) : missing[0]};
          }
        }
      }
    }
    return { t: 'end' };
  }

  function affinity(st,p,q) {
    return (profile(st,p).trust || .25) * R.relation(st,p,q);
  }

  function proposal(st,p,g) {
    const pl = st.players[p], style = profile(st,p), size = st.players.length;
    const past = st.offers?.[p] || {};
    if (R.vp(st,p) >= R.target(st)-2 || st.turn - past.last < size * (style.pace || 2)) return null;
    const n = needs(st,p,g), cost = effect(st,p)?payment(st,p,g).cost:R.COST[g];
    const missing = RES.filter(r => n[r]);
    if (!missing.length || (!style.port && Object.values(n).reduce((a,b)=>a+b,0)>1)) return null;
    if (style.army && g !== 'dev' && st.turn - past.last < 3 * size) return null;
    const spare = R.handTypes(st).filter(r => pl.res[r] > (cost[r] || 0) && (!style[r] || pl.res[r] >= 2) && !(effect(st,p)==='caradhras' && r==='ore' && pl.res.ore<=3));
    if (!spare.length) return null;
    // Solo producción y marcadores públicos. El motor filtra manos incompatibles.
    const partners = st.players.flatMap((other,q) => {
      if (p === q || !R.cards(other) || R.vp(st,q) >= R.target(st)-2 ||
          (!other.ai && st.turn - st.invited?.[q]?.last < size * 2)) return [];
      const risk = style.leader ? .16 : .08;
      return [{q, types:produced(st,q), score:affinity(st,p,q) - risk * R.vp(st,q)}];
    });
    if (!partners.length) return null;
    let action = null, top = -Infinity;
    for (const give of spare) for (const get of missing) {
      const key = give + '-' + get;
      if (st.turn - past[key] < 4 * size) continue;
      const rank = x => x.score + (x.types.has(get) ? .6 : 0) + (!x.types.has(give) ? .4 : 0);
      const eligible = partners.filter(({q}) => st.players[q].ai ||
        !(st.turn - st.invited?.[q]?.[key] < size * 5));
      if (!eligible.length) continue;
      eligible.sort((a,b) => rank(b) - rank(a));
      const score = rank(eligible[0]) + .2 * pl.res[give] + (style[get] || 0) - (style[give] || 0);
      if (score > top) {
        top = score;
        action = {t:'offer', give:{[give]:1}, get:{[get]:1}, key, order:eligible.map(x=>x.q)};
      }
    }
    return action;
  }

  function robberHex(st, p) {
    const leader = st.players.map((_, i) => i).filter(i => i !== p).sort((a, b) => R.vp(st, b) - R.vp(st, a))[0];
    return best(st.hexes.map((_, i) => i).filter(i => i !== st.robber && !R.hidden(st,i) && st.hexes[i].t!=='sea'), hi => {
      let s = 0;
      R.graph(st).H[hi].v.forEach(v => {
        const b = st.b[v]; if (!b) return;
        const extra=productionBias(st,b.p,R.TRES[st.hexes[hi].t],b.k==='c');
        const w = ((b.k === 'c' ? 2 : 1)+extra) * R.PIPS(st.hexes[hi].n);
        if (b.p !== p) s -= affinity(st,p,b.p) / 4;
        if (b.p === p) s -= w * 3; else s += w * (b.p === leader ? (profile(st,p).leader || 1.6) : 1) + (R.cards(st.players[b.p]) > 0 ? 1 : 0);
      });
      return s + Math.random() * 0.1;
    });
  }

  function wantsTrade(st, p, tr) {
    const pl = st.players[p];
    if (!R.afford(pl, tr.get)) return false;
    if (R.vp(st, tr.from) >= R.target(st)-2) return false;
    const plan = goal(st,p);
    const n = needs(st, p, plan);
    const cost=effect(st,p)?payment(st,p,plan).cost:R.COST[plan];
    // No cambiar una carta imprescindible por otra si el plan no avanza.
    if (tr.queue && R.handTypes(st).some(r => tr.get[r] && pl.res[r] <= (cost[r] || 0))) return false;
    let gain = 0, loss = 0;
    R.handTypes(st).forEach(r => {
      const g = tr.give[r] || 0, l = tr.get[r] || 0;
      const preferred=st.war && preference[pl.faction]?.[0]===r && R.defense(st).cities[p].length;
      gain += g * (n[r] ? 2 : preferred ? 1.3 : 0.8);
      loss += l * (n[r] ? 2.5 : (pl.res[r] - l >= 2 ? 0.6 : 1.1));
    });
    const style = profile(st,p);
    if (style.city && tr.get.ore) loss += .8 * tr.get.ore;
    if (effect(st,p)==='caradhras' && tr.get.ore) loss+=.75*tr.get.ore;
    const quantity=o=>Object.values(o).reduce((a,b)=>a+b,0);
    if (effect(st,p)==='mordor' && R.cards(pl)+quantity(tr.give)-quantity(tr.get)===R.handLimit(st,p)) loss+=.35;
    const margin = gain - loss * (style.price || 1);
    // Solo inclina decisiones ajustadas. No ceder una construcción ganadora.
    if (R.vp(st,p,true) >= R.target(st)-2) {
      const after = {res:{}};
      for (const r of RES) after.res[r] = pl.res[r] + (tr.give[r] || 0) - (tr.get[r] || 0);
      for (const kind of ['city','settlement','road']) {
        const pay=effect(st,p) ? payment(st,p,kind).cost : R.COST[kind];
        if (R.afford(pl,pay) && !R.afford(after,pay)) return false;
      }
    }
    return margin + affinity(st,p,tr.from) > 0;
  }

  root.AI = { act, vertexScore };
})(typeof window !== 'undefined' ? window : globalThis);
