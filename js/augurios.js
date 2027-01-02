// DLC IV. Estado serializable de reglas, sin dependencia de la vista ni de la IA.
(function(root){
  'use strict';
  const cards = [
    ['primavera','Primavera en la Comarca',3,'La primera vez que tus pastos produzcan lana, recibes una lana más.','Puedes reservarla para un barco o para una carta de desarrollo.'],
    ['pelennor','El sol del Pelennor',3,'La primera vez que tus campos produzcan trigo, recibes un trigo más.','Si ya tienes tres minerales, un solo campo puede completar tu ciudad.'],
    ['lothlorien','Otoño en Lothlórien',3,'La primera vez que tus bosques produzcan madera, recibes una madera más.','Con dos arcillas en la mano puedes encadenar dos caminos.'],
    ['caradhras','El invierno de Caradhras',3,'La primera vez que tus ciudades produzcan mineral, recibes uno menos en total.','Los poblados siguen trabajando. Si tienes dos ciudades en la misma mina, solo pierdes un mineral.'],
    ['belegaer','Tempestad en el Belegaer',3,'Tu primer cambio en un puerto cuesta una carta más del mismo tipo. El banco mantiene el 4 por 1.','Puedes negociar con otro reino o recurrir a un aliado sin gastar el primer uso del puerto.'],
    ['mordor','La sombra de Mordor',3,'Si sale un 7 y tienes justo tu límite de cartas (7 + 2 por muralla), descarta una a tu elección. Solo te afecta una vez. Por encima del límite descartas la mitad como siempre.','Construye o comercia antes de alcanzar el límite. Sin murallas, ocho cartas cuestan cuatro.'],
    ['valinor','La luz de Valinor',0,'El Nazgûl regresa a Minas Morgul sin robar. Si ya estaba allí, reina la calma.','La región liberada vuelve a producir desde la próxima tirada. El corsario conserva su posición.'],
    ['fiesta','La fiesta de la Comarca',2,'Entrega una lana y un trigo a cambio de dos materias distintas entre madera, arcilla y mineral.','Madera y arcilla te permiten abrir un camino. Elige mineral si prefieres preparar una ciudad.'],
    ['erebor','Las forjas de Erebor',2,'Al levantar una ciudad, puedes sustituir un mineral por una arcilla.','Sigues pagando cinco materias. Guarda el tercer mineral para desarrollo o para otra ciudad.'],
    ['rohan','La cosecha de Rohan',2,'Al fundar un poblado, puedes sustituir el trigo por una segunda carta de lana.','Sigues pagando cuatro materias. Si pagas con trigo, conservas la opción para otro poblado durante el presagio.'],
    ['valle','El mercado de Valle',2,'Puedes cambiar tres materias iguales por una distinta del banco.','Si tu puerto ya ofrece un cambio igual o mejor, mantienes su tarifa y conservas el uso del mercado.'],
    ['umbar','Los corsarios de Umbar',1,'Tu primer camino de pago exige una materia extra a tu elección. En Lindon y Umbar afecta solo al primer barco de pago.','Puedes aplazar la obra una ronda. Los tramos gratuitos y el traslado de barcos quedan a salvo.'],
    ['ents','El despertar de los Ents',2,'Puedes sustituir la madera por una lana en un camino o un barco de pago.','Dos cartas de lana bastan para un barco. Si un aliado ya aporta la madera del camino, conserva el favor de los Ents.'],
    ['orcos','La marcha de los orcos',2,'Si ya has jugado un Montaraz del Norte, recibes una arcilla al revelarse la carta. Si no, puedes ganarla jugando uno durante la amenaza.','Un solo Montaraz basta. Tener el Gran Ejército no aumenta la recompensa.']
  ].map(([id,title,rounds,text,hint],i)=>({id,title,rounds,text,hint,weather:i<7}));
  const byId=Object.fromEntries(cards.map(c=>[c.id,c]));
  const crops={primavera:'sheep',pelennor:'wheat',lothlorien:'wood'};
  function mix(a){
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  function deck(last){
    const ids=cards.map(c=>c.id), weather=mix(ids.slice(0,7)), events=mix(ids.slice(7));
    const order=weather.flatMap((id,i)=>mix([id,events[i]]));
    if(order[0]===last) [order[0],order[1]]=[order[1],order[0]];
    return order;
  }
  function init(){
    return {round:1,order:deck(),climate:'primavera',last:null,active:null,used:[],until:0};
  }
  function advance(st){
    const m=st.presagios;
    m.round++;
    if(m.round>m.until) m.active=null;
    if((m.round-1)%3) return null;
    if(!m.order.length) m.order=deck(m.last);
    const c=byId[m.order.shift()];
    m.last=c.id;
    m.used=[];
    m.until=m.round+c.rounds-1;
    m.active=c.rounds?c.id:null;
    if(c.weather) m.climate=c.id;
    if(c.id==='orcos'){
      const ready=st.players.flatMap((pl,p)=>pl.knights>0?[p]:[]);
      if(st.bank.brick>=ready.length){
        for(const p of ready){grant(st,p,'brick');spend(st,p);}
      }
    }
    if(c.id==='valinor') st.robber=st.hexes.findIndex(h=>h.t==='desert');
    return c;
  }
  const available=(st,p,id)=>st.presagios?.active===id && !st.presagios.used.includes(p);
  function spend(st,p){st.presagios.used.push(p);}
  function grant(st,p,r){
    if(st.bank[r]<=0)return false;
    st.bank[r]--; st.players[p].res[r]++;
    return true;
  }
  // Solo se cuentan materias efectivamente cobradas. Nunca se reduce el reparto ordinario para financiar un extra.
  function queueBonus(st,r,seats){
    const m=st.presagios;
    if(crops[m.active]!==r)return;
    const eligible=seats.filter(p=>!m.used.includes(p));
    if(eligible.length)m.pending={r,eligible};
  }
  function settle(st){
    const m=st.presagios;
    if(!m.pending || st.claims)return [];
    const {r,eligible}=m.pending;
    delete m.pending;
    if(st.bank[r]<eligible.length)return [];
    for(const p of eligible){grant(st,p,r);spend(st,p);}
    return eligible.map(p=>({p,r}));
  }
  function seven(st){
    return st.players.map((pl,p)=>{
      const n=root.Rules.cards(pl),limit=root.Rules.handLimit(st,p);
      if(n===limit && available(st,p,'mordor')){spend(st,p);return 1;}
      return n>limit ? Math.floor(n/2) : 0;
    });
  }
  function quote(st,p,kind,base,option){
    const id=st.presagios.active;
    if(!id || !available(st,p,id))return {cost:base};
    if(id==='rohan' && kind==='settlement' && option==='rohan')return {cost:{wood:1,brick:1,sheep:2},use:true};
    if(id==='erebor' && kind==='city' && option==='erebor')return {cost:{wheat:2,ore:2,brick:1},use:true};
    if(id==='ents' && ['road','ship'].includes(kind) && base.wood && option==='ents'){
      const {wood,...cost}=base;
      cost.sheep=(cost.sheep||0)+1;
      return {cost,use:true};
    }
    if(id==='umbar' && kind===(st.lindon?'ship':'road')){
      if(!root.Rules.RES.includes(option))return {error:'Elige una materia para la escolta.'};
      return {cost:{...base,[option]:(base[option]||0)+1},use:true};
    }
    return {cost:base};
  }
  function trade(st,p,get){
    const pl=st.players[p];
    if(!available(st,p,'fiesta') || !Array.isArray(get) || get.length!==2 ||
       new Set(get).size!==2 || ![get[0],get[1]].every(r=>['wood','brick','ore'].includes(r) && st.bank[r]>0)
       || !pl.res.sheep || !pl.res.wheat)return 'El intercambio de la fiesta no está disponible.';
    for(const r of ['sheep','wheat']){pl.res[r]--;st.bank[r]++;}
    for(const r of get)grant(st,p,r);
    spend(st,p);
    return null;
  }
  root.Augurios={cards,byId,init,advance,available,spend,grant,queueBonus,settle,seven,quote,trade};
})(typeof window==='undefined'?globalThis:window);
