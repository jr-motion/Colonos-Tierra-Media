// node tests/incidencia.cjs 3 301226 · mismas opciones de mapa que reinos.js.
// Solo mide si al menos un reino activó un efecto durante una aparición.
// La IA no conoce el mazo. No usar estos resultados para comparar victorias.
'use strict';
require('../js/rules.js');
require('../js/augurios.js');
const {apply,newGame}=Rules;
const counts={},hits={};
const record=(o,id)=>{o[id]=(o[id]||0)+1;};
let skipped=0;
Rules.newGame=(seats,opts)=>newGame(seats,{...opts,presagios:true});
Rules.apply=(st,p,a)=>{
  const m=st.presagios, prev=m.last, used=m.used.length, active=m.active, robber=st.robber;
  let err=apply(st,p,a);
  // Solo en esta prueba. Si la IA ignora la escolta, cierra el turno
  // en lugar de repetir indefinidamente una acción que no puede pagar.
  if(err && a.t==='build' && st.phase==='main' && active==='umbar' && err.includes('escolta')){
    skipped++;
    err=apply(st,p,{t:'end'});
  }
  if(prev!==m.last){
    record(counts,m.last);
    if(m.last==='valinor' && st.robber!==robber)record(hits,'valinor');
    if(m.last==='orcos' && m.used.length)record(hits,'orcos');
  }else if(!used && m.used.length)record(hits,active);
  return err;
};
require('./reinos.js');
console.log(JSON.stringify({counts,hits,skipped}));
