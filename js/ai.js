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
        s += (pt.type === 'any' ? 1 : useful ? 2 : .5) + (useful ? k * (style.port || 0) : 0);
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

  function goal(st, p) {
    const pl = st.players[p];
    const cities = R.legalCities(st, p).length, spots = R.legalSettlements(st, p).length;
    const style = profile(st,p);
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
    const pl = st.players[p], c = g==='road'?R.roadCost(pl):R.COST[g], n = {};
    RES.forEach(r => { const m = (c[r] || 0) - pl.res[r]; if (m > 0) n[r] = m; });
    return n;
  }

  function badgeRoad(st,p) {
    if (st.lr.p === p || R.roadsOf(st,p) < 4) return null;
    const target = Math.max(4,...st.players.map((_,i)=>i===p ? 0 : R.longest(st,i)));
    return R.legalRoads(st,p).find(e=>R.longest({ ...st, r:{ ...st.r,[e]:p } },p)>target);
  }

  function act(st, p, mem) {
    const pl = st.players[p];
    if (st.phase === 'over') return null;

    if (st.phase === 'mithril') {
      if (R.waiting(st)[0] !== p) return null;
      const need = needs(st,p,goal(st,p));
      return { t:'mithril', r:best(RES.filter(r=>st.bank[r]>0),
        r => 10*(need[r] || 0)-pl.res[r]) };
    }
    if (st.phase === 'discard' && st.disc[p]) {
      const res = {}; let k = st.disc[p]; const left = Object.assign({}, pl.res);
      const keep = needs(st, p, goal(st, p));
      while (k > 0) {
        const r = best(RES.filter(x => left[x] > 0), x => left[x] - (keep[x] ? 2 : 0));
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
          if (hurt || profile(st,p).army || st.la.p !== p) return { t: 'playDev', card: 'knight' };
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

  function mainMove(st, p, mem) {
    const pl = st.players[p];
    if (st.trade) return null;
    if (mem.turn !== st.turn) { mem.turn = st.turn; mem.trades = 0; }
    const usable = k => !st.devPlayed && pl.dev.some(d => d.k === k && d.t < st.turn);

    // Antes de las preferencias del reino, buscar victorias directas.
    const points = R.vp(st,p,true);
    const cities = R.legalCities(st,p), spots = R.legalSettlements(st,p);
    const city = cities.length && R.afford(pl,R.COST.city);
    const town = spots.length && R.afford(pl,R.COST.settlement);
    if (st.lindon && town) {
      const landing = spots.find(v => R.island(v) && !R.colonies(st,p).has(R.island(v)));
      if (landing !== undefined) return {t:'build',kind:'settlement',id:landing};
    }
    if (points >= R.target(st)-1 && (city || town))
      return { t:'build', kind:city ? 'city' : 'settlement', id:city ? cities[0] : spots[0] };
    if (points >= R.target(st)-2) {
      if (usable('knight') && st.la.p !== p && pl.knights >= Math.max(2,st.la.n))
        return { t:'playDev', card:'knight' };
      if (town) {
        for (const id of spots.filter(v => pressure(st,p,v) >= 2)) {
          const copy = structuredClone(st);
          const action = { t:'build', kind:'settlement', id };
          if (!R.apply(copy,p,action) && copy.winner === p) return action;
        }
      }
      if (st.lr.p !== p && (R.afford(pl,R.roadCost(pl)) || usable('road'))) {
        const id = badgeRoad(st,p);
        if (id != null) return R.afford(pl,R.roadCost(pl)) ? { t:'build',kind:'road',id } : { t:'playDev',card:'road' };
      }
    }

    if(pl.ally && pl.ally.turn!==st.turn){
      const target=goal(st,p), cost=target==='road'?R.roadCost(pl):R.COST[target];
      if(R.canAlly(st,p,0) && target==='road' && pl.res.brick)return {t:'ally',k:0};
      if(R.canAlly(st,p,1)){
        const get=RES.find(r=>pl.res[r]<(cost[r]||0)&&st.bank[r]);
        const give=RES.find(r=>pl.res[r]>(cost[r]||0));
        if(give && get)return {t:'ally',k:1,give,get};
      }
      if(R.canAlly(st,p,2)&&R.cards(pl)>=3)return {t:'ally',k:2};
    }
    // cartas de desarrollo útiles
    if (usable('monopoly')) {
      const r = best(RES, r => st.players.reduce((s, q, i) => s + (i === p ? 0 : q.res[r]), 0));
      if (st.players.reduce((s, q, i) => s + (i === p ? 0 : q.res[r]), 0) >= 4) return { t: 'playDev', card: 'monopoly', res: r };
    }
    if (usable('plenty')) {
      const n = needs(st, p, goal(st, p)), want = [];
      RES.forEach(r => { for (let i = 0; i < (n[r] || 0); i++) want.push(r); });
      const available = { ...st.bank }, picks = [];
      for (const r of want) if (available[r] > 0 && picks.length < 2) { picks.push(r); available[r]--; }
      while (picks.length < 2) {
        const r = best(RES.filter(x=>available[x]>0), x=>-pl.res[x]);
        if (!r) break;
        picks.push(r); available[r]--;
      }
      if (picks.length === 2) return { t: 'playDev', card: 'plenty', res: picks };
    }
    if (usable('road') && roadTarget(st, p) !== null && R.roadsOf(st, p) < 14) return { t: 'playDev', card: 'road' };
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
      return { t: 'build', kind: 'city', id: best(cities, v => vertexScore(st, p, v, false)) };

    if (town)
      return { t: 'build', kind: 'settlement', id: best(spots, v => vertexScore(st, p, v, false)) };
    if ((profile(st,p).route || profile(st,p).block) && st.lr.p !== p && R.afford(pl,R.roadCost(pl))) {
      const id = badgeRoad(st,p);
      if (id != null) return { t:'build',kind:'road',id };
    }
    const g = goal(st, p);
    if (st.lindon && !spots.length && R.count(st,p,'s') < 5 && R.afford(pl,R.COST.ship)) {
      const id = shipTarget(st,p);
      if (id !== null) return {t:'build',kind:'ship',id};
    }
    if (R.afford(pl, R.roadCost(pl)) && (g === 'road' || (!spots.length && R.cards(pl) > 5))) {
      const e = roadTarget(st, p);
      if (e !== null && R.legalRoads(st, p).includes(e)) return { t: 'build', kind: 'road', id: e };
    }
    if (st.deck.length && R.afford(pl, R.COST.dev) && (g === 'dev' || (g !== 'city' && R.cards(pl) >= 5)))
      return { t: 'buyDev' };

    const offer = proposal(st,p,g);
    if (offer) return offer;

    // comercio con el banco
    if (mem.trades < 4) {
      const n = needs(st, p, g);
      const missing = RES.filter(r => n[r] && st.bank[r]);
      if (missing.length) {
        const spare = RES.filter(r => {
          const keepN = (R.COST[g][r] || 0);
          return pl.res[r] - keepN >= R.rate(st, p, r);
        });
        if (spare.length) {
          mem.trades++;
          const give = best(spare, r => pl.res[r] - R.rate(st, p, r));
          return { t: 'bank', give, get: missing[0] };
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
    const n = needs(st,p,g), cost = R.COST[g];
    const missing = RES.filter(r => n[r]);
    if (!missing.length || (!style.port && Object.values(n).reduce((a,b)=>a+b,0)>1)) return null;
    if (style.army && g !== 'dev' && st.turn - past.last < 3 * size) return null;
    const spare = RES.filter(r => pl.res[r] > (cost[r] || 0) && (!style[r] || pl.res[r] >= 2));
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
        const w = (b.k === 'c' ? 2 : 1) * R.PIPS(st.hexes[hi].n);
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
    // No cambiar una carta imprescindible por otra si el plan no avanza.
    if (tr.queue && RES.some(r => tr.get[r] && pl.res[r] <= (R.COST[plan][r] || 0))) return false;
    let gain = 0, loss = 0;
    RES.forEach(r => {
      const g = tr.give[r] || 0, l = tr.get[r] || 0;
      gain += g * (n[r] ? 2 : 0.8);
      loss += l * (n[r] ? 2.5 : (pl.res[r] - l >= 2 ? 0.6 : 1.1));
    });
    const style = profile(st,p);
    if (style.city && tr.get.ore) loss += .8 * tr.get.ore;
    const margin = gain - loss * (style.price || 1);
    // Solo inclina decisiones ajustadas. No ceder una construcción ganadora.
    if (R.vp(st,p,true) >= R.target(st)-2) {
      const after = {res:{}};
      for (const r of RES) after.res[r] = pl.res[r] + (tr.give[r] || 0) - (tr.get[r] || 0);
      for (const kind of ['city','settlement','road']) {
        if (R.afford(pl,R.COST[kind]) && !R.afford(after,R.COST[kind])) return false;
      }
    }
    return margin + affinity(st,p,tr.from) > 0;
  }

  root.AI = { act, vertexScore };
})(typeof window !== 'undefined' ? window : globalThis);
