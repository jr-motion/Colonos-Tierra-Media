/* IA heurística para la Tierra Media */
(function (root) {
  const R = root.Rules, G = R.G, RES = R.RES;

  function vertexScore(st, p, v, early) {
    let s = 0; const seen = new Set();
    G.V[v].hexes.forEach(hi => {
      if (hi === st.robber) return;
      const h = st.hexes[hi], r = R.TRES[h.t]; if (!r) return;
      const pip = R.PIPS(h.n);
      let w = 1;
      if (early && (r === 'wood' || r === 'brick')) w = 1.15;
      if (!early && (r === 'wheat' || r === 'ore')) w = 1.15;
      s += pip * w;
      if (!seen.has(r)) { seen.add(r); s += 1.2; }
    });
    // diversidad respecto a lo que ya produce
    const have = produced(st, p);
    seen.forEach(r => { if (!have.has(r)) s += 1.5; });
    st.ports.forEach(pt => {
      const e = G.E[pt.e];
      if (e.a === v || e.b === v) s += pt.type === 'any' ? 1 : (have.has(pt.type) || seen.has(pt.type) ? 2 : 0.5);
    });
    return s;
  }
  function produced(st, p) {
    const s = new Set();
    for (const v in st.b) if (st.b[v].p === p) G.V[v].hexes.forEach(hi => { const r = R.TRES[st.hexes[hi].t]; if (r) s.add(r); });
    return s;
  }
  const best = (arr, f) => { let b = null, bs = -1e9; arr.forEach(x => { const s = f(x); if (s > bs) { bs = s; b = x; } }); return b; };

  /* camino hacia el mejor hueco libre */
  function roadTarget(st, p) {
    const startV = new Set();
    for (const e in st.r) if (st.r[e] === p) { const E = G.E[e]; [E.a, E.b].forEach(v => { if (!st.b[v] || st.b[v].p === p) startV.add(v); }); }
    for (const v in st.b) if (st.b[v].p === p) startV.add(+v);
    const dist = {}, first = {}, q = [];
    startV.forEach(v => { dist[v] = 0; q.push(v); });
    while (q.length) {
      const v = q.shift(); if (dist[v] >= 3) continue;
      for (const e of G.V[v].edges) {
        if (st.r[e] !== undefined) continue;
        const E = G.E[e], o = E.a === v ? E.b : E.a;
        if (dist[o] !== undefined) continue;
        if (st.b[o] && st.b[o].p !== p) continue;
        dist[o] = dist[v] + 1; first[o] = dist[v] === 0 ? e : first[v]; q.push(o);
      }
    }
    let bv = null, bs = -1e9;
    for (const v in dist) {
      if (dist[v] === 0 || !R.freeVertex(st, +v)) continue;
      const s = vertexScore(st, p, +v, false) - dist[v] * 2.2;
      if (s > bs) { bs = s; bv = +v; }
    }
    return bv === null ? null : first[bv];
  }

  function goal(st, p) {
    const pl = st.players[p];
    const cities = R.legalCities(st, p).length, spots = R.legalSettlements(st, p).length;
    if (cities && (pl.res.ore >= 2 || pl.res.wheat >= 2)) return 'city';
    if (spots && R.count(st, p, 's') < 5) return 'settlement';
    if (R.roadsOf(st, p) < 15 && roadTarget(st, p) !== null) return 'road';
    if (cities) return 'city';
    if (st.deck.length) return 'dev';
    return 'road';
  }
  function needs(st, p, g) {
    const c = R.COST[g], pl = st.players[p], n = {};
    RES.forEach(r => { const m = (c[r] || 0) - pl.res[r]; if (m > 0) n[r] = m; });
    return n;
  }

  function act(st, p, mem) {
    const pl = st.players[p];
    if (st.phase === 'over') return null;

    if (st.phase === 'discard' && st.disc[p]) {
      const res = {}; let k = st.disc[p]; const left = Object.assign({}, pl.res);
      const keep = needs(st, p, goal(st, p));
      while (k > 0) {
        const r = best(RES.filter(x => left[x] > 0), x => left[x] - (keep[x] ? 2 : 0));
        left[r]--; res[r] = (res[r] || 0) + 1; k--;
      }
      return { t: 'discard', res };
    }

    if (st.trade && st.trade.from !== p && st.trade.resp[p] === undefined) {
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
        const E = G.E[e], o = E.a === st.setup.last ? E.b : E.a;
        return Math.max(0, ...G.V[o].adj.filter(v => R.freeVertex(st, v)).map(v => vertexScore(st, p, v, true))) + Math.random() * 0.2;
      });
      return { t: 'place', kind: 'road', id: e };
    }

    if (st.cur !== p) return null;
    const usable = k => !st.devPlayed && pl.dev.some(d => d.k === k && d.t < st.turn);

    switch (st.phase) {
      case 'roll': {
        if (usable('knight')) {
          const hurt = G.H[st.robber].v.some(v => st.b[v] && st.b[v].p === p);
          if (hurt || (pl.knights >= 2 && st.la.p !== p)) return { t: 'playDev', card: 'knight' };
        }
        return { t: 'roll' };
      }
      case 'robber': return { t: 'robber', hex: robberHex(st, p) };
      case 'steal': return { t: 'steal', from: best(R.stealTargets(st, p), q => R.vp(st, q) * 2 + R.cards(st.players[q])) };
      case 'roads': {
        const e = roadTarget(st, p);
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
    if (st.trade && st.trade.from === p) return { t: 'cancelTrade' };
    if (mem.turn !== st.turn) { mem.turn = st.turn; mem.trades = 0; }
    const usable = k => !st.devPlayed && pl.dev.some(d => d.k === k && d.t < st.turn);

    // cartas de desarrollo útiles
    if (usable('monopoly')) {
      const r = best(RES, r => st.players.reduce((s, q, i) => s + (i === p ? 0 : q.res[r]), 0));
      if (st.players.reduce((s, q, i) => s + (i === p ? 0 : q.res[r]), 0) >= 4) return { t: 'playDev', card: 'monopoly', res: r };
    }
    if (usable('plenty')) {
      const n = needs(st, p, goal(st, p)), want = [];
      RES.forEach(r => { for (let i = 0; i < (n[r] || 0); i++) want.push(r); });
      while (want.length < 2) want.push(best(RES, r => -pl.res[r]));
      return { t: 'playDev', card: 'plenty', res: want.slice(0, 2) };
    }
    if (usable('road') && roadTarget(st, p) !== null && R.roadsOf(st, p) < 14) return { t: 'playDev', card: 'road' };
    if (usable('knight') && G.H[st.robber].v.some(v => st.b[v] && st.b[v].p === p)) return { t: 'playDev', card: 'knight' };

    // construir
    const cities = R.legalCities(st, p);
    if (cities.length && R.afford(pl, R.COST.city))
      return { t: 'build', kind: 'city', id: best(cities, v => vertexScore(st, p, v, false)) };
    const spots = R.legalSettlements(st, p);
    if (spots.length && R.afford(pl, R.COST.settlement))
      return { t: 'build', kind: 'settlement', id: best(spots, v => vertexScore(st, p, v, false)) };
    const g = goal(st, p);
    if (R.afford(pl, R.COST.road) && (g === 'road' || (!spots.length && R.cards(pl) > 5))) {
      const e = roadTarget(st, p);
      if (e !== null && R.legalRoads(st, p).includes(e)) return { t: 'build', kind: 'road', id: e };
    }
    if (st.deck.length && R.afford(pl, R.COST.dev) && (g === 'dev' || (g !== 'city' && pl.res.ore >= 1 && R.cards(pl) >= 6)))
      return { t: 'buyDev' };

    // comercio con el banco
    if (mem.trades < 4) {
      const n = needs(st, p, g);
      const missing = RES.filter(r => n[r]);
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

  function robberHex(st, p) {
    const leader = st.players.map((_, i) => i).filter(i => i !== p).sort((a, b) => R.vp(st, b) - R.vp(st, a))[0];
    return best(st.hexes.map((_, i) => i).filter(i => i !== st.robber), hi => {
      let s = 0;
      G.H[hi].v.forEach(v => {
        const b = st.b[v]; if (!b) return;
        const w = (b.k === 'c' ? 2 : 1) * R.PIPS(st.hexes[hi].n);
        if (b.p === p) s -= w * 3; else s += w * (b.p === leader ? 1.6 : 1) + (R.cards(st.players[b.p]) > 0 ? 1 : 0);
      });
      return s + Math.random() * 0.1;
    });
  }

  function wantsTrade(st, p, tr) {
    const pl = st.players[p];
    if (!R.afford(pl, tr.get)) return false;
    if (R.vp(st, tr.from) >= 8) return false;
    const n = needs(st, p, goal(st, p));
    let gain = 0, loss = 0;
    RES.forEach(r => {
      const g = tr.give[r] || 0, l = tr.get[r] || 0;
      gain += g * (n[r] ? 2 : 0.8);
      loss += l * (n[r] ? 2.5 : (pl.res[r] - l >= 2 ? 0.6 : 1.1));
    });
    return gain > loss;
  }

  root.AI = { act, vertexScore };
})(typeof window !== 'undefined' ? window : globalThis);
