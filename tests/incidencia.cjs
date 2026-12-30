// node tests/incidencia.cjs 3 301226 · mismas opciones de mapa que reinos.js.
// Solo mide si al menos un reino activó un efecto durante una aparición.
'use strict';
require('../js/rules.js');
require('../js/augurios.js');
const {apply,newGame}=Rules;
const counts={},hits={};
const record=(o,id)=>{o[id]=(o[id]||0)+1;};
Rules.newGame=(seats,opts)=>newGame(seats,{...opts,presagios:true});
Rules.apply=(st,p,a)=>{
  const m=st.presagios, prev=m.last, used=m.used.length, active=m.active, robber=st.robber;
  const err=apply(st,p,a);
  if(prev!==m.last){
    record(counts,m.last);
    if(m.last==='valinor' && st.robber!==robber)record(hits,'valinor');
    if(m.last==='orcos' && m.used.length)record(hits,'orcos');
  }else if(!used && m.used.length)record(hits,active);
  return err;
};
require('./reinos.js');
console.log(JSON.stringify({counts,hits}));
