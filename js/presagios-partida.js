// Adaptación del motor a los botones del jugador. Nunca se consulta la siguiente carta.
(function(root){
  'use strict';
  const R=root.Rules;
  const names={road:'Camino',ship:'Barco',settlement:'Poblado',city:'Ciudad',dev:'Desarrollo'};
  function payments(st,p,kind){
    const base=R.buildQuote(st,p,kind);
    const choices=base.error?R.RES:[null];
    const id=st.presagios?.active;
    if(['ents','rohan','erebor'].includes(id)&&R.buildQuote(st,p,kind,id).use)choices.push(id);
    return choices.map(option=>{
      const {cost}=R.buildQuote(st,p,kind,option);
      return {option,cost,enabled:R.afford(st.players[p],cost)};
    });
  }
  function feast(st,p){
    if(!root.Augurios.available(st,p,'fiesta'))return [];
    const hand=st.players[p].res;
    return [['wood','brick'],['wood','ore'],['brick','ore']].map(get=>({
      get,enabled:!!(hand.sheep&&hand.wheat&&get.every(r=>st.bank[r]))
    }));
  }
  function costText(cost){
    return Object.entries(cost).map(([r,n])=>n+' '+R.RES_NAME[r].toLowerCase()).join(' + ');
  }
  function label(st,p,kind){
    const options=payments(st,p,kind);
    if(options.length>2){
      const base=kind==='road'?R.roadCost(st.players[p]):R.COST.ship;
      return costText(base)+' + escolta';
    }
    return options.map(q=>costText(q.cost)).join(' o ');
  }
  function period(m,p,cur){
    const left=m.active?m.until-m.round+1:0;
    return {left,turns:Math.max(0,left-Number(cur>p)),next:m.round+3-(m.round-1)%3};
  }
  root.PresagioUI={payments,feast,costText,label,period,names};
})(typeof window==='undefined'?globalThis:window);
