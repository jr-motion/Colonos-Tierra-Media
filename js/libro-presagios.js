// Cada opción recrea un ejemplo aislado. No lee ni escribe guardados.
(function(){
  'use strict';
  const $=s=>document.querySelector(s), A=Augurios, R=Rules, list=A.cards;
  const seats=['Gondor','Rohan','Isengard'].map(name=>({name}));
  const modes={
    primavera:['Un poblado','Una ciudad','Dos ciudades','Segundo reparto'],
    caradhras:['Dos ciudades','Una ciudad','Un poblado','Segundo reparto'],
    belegaer:['Puerto 2 por 1','Puerto 3 por 1','Sin puerto','Tras usar el puerto'],
    mordor:['7 materias en mano','6 materias en mano','8 materias en mano','Tras el descarte de Mordor'],
    valinor:['Mina bloqueada','Minas Morgul','Costa de Umbar'],
    fiesta:['Madera y arcilla','Arcilla y mineral','Madera y mineral'],
    erebor:['Con las forjas','Coste habitual'],
    rohan:['Con dos cartas de lana','Con el trigo habitual','Tras usar la cosecha'],
    valle:['Sin puerto','Con puerto 3 por 1','Con puerto 2 por 1','Tras usar el mercado'],
    umbar:['Camino en el clásico','Barco en Lindon','Barco en Umbar','Camino con aliado','Camino en Umbar'],
    ents:['Camino','Barco','Camino con aliado'],
    orcos:['Ya tengo un Montaraz en mesa','Jugar mi primer Montaraz','Tras recibir la arcilla','Sin arcilla en el banco']
  };
  const climate={pelennor:'verano',lothlorien:'otono',caradhras:'invierno',belegaer:'tormenta'};
  const path=id=>'assets/cards/presagios/'+id+'.webp';
  let index=list.findIndex(c=>c.id===new URLSearchParams(location.search).get('carta'));
  if(index<0)index=5;
  let clock=null;
  function sample(id,i){
    const sea=(id==='umbar' && [1,2,4].includes(i)) || (id==='ents' && i===1) || (id==='valinor' && i===2);
    const st=R.newGame(seats,{presagios:true,allies:true,lindon:sea,navigation:sea && i!==1});
    st.turn=10; st.phase='main';
    const m=st.presagios, pl=st.players[0];
    m.round=3; m.order=[id];
    if(id==='valinor' && i!==1)st.robber=st.hexes.findIndex(h=>h.t==='mountains');
    if(id==='orcos' && i===0)pl.knights=1;
    A.advance(st);
    const give=(r,n)=>{pl.res[r]+=n;st.bank[r]-=n;};
    const price=cost=>Object.entries(cost).map(([k,n])=>n+' de '+R.RES_NAME[k].toLowerCase()).join(' + ');
    if(id==='mordor'){
      give('wood',[7,6,8,7][i]);
      if(i===3)A.seven(st);
      const n=A.seven(st)[0];
      return n?'Descartas '+n+' y conservas '+(R.cards(pl)-n)+'.':'Conservas toda tu mano.';
    }
    if(id==='valinor')return (i===1?'Nada cambia.':st.hexes[st.robber].t==='desert'?'Mina liberada.':'Mina bloqueada.')+(sea?' El corsario no se mueve.':' No hay robo.');
    if(id==='orcos'){
      if(!i)return 'Recibes '+pl.res.brick+' de arcilla al revelarse la carta.';
      pl.dev.push({k:'knight',t:1});
      if(i===2)A.spend(st,0);
      if(i===3){st.players[1].res.brick=19;st.bank.brick=0;}
      R.apply(st,0,{t:'playDev',card:'knight'});
      return (pl.res.brick?'Recibes 1 arcilla.':'Sin arcilla adicional.')+' Mueves al Nazgûl como siempre.';
    }
    if(id==='fiesta'){
      give('sheep',1);give('wheat',1);
      const get=[['wood','brick'],['brick','ore'],['wood','ore']][i];
      R.apply(st,0,{t:'fiesta',get});
      return 'Entregas 2 cartas y recibes '+price(Object.fromEntries(get.map(r=>[r,pl.res[r]])))+'.';
    }
    if(id==='belegaer'||id==='valle'){
      const type=(id==='belegaer'?['wood','any',null,'wood']:[null,'any','wood',null])[i];
      if(type) st.b[R.G.E[st.ports.find(t=>t.type===type).e].a]={p:0,k:'s'};
      if(i===3)A.spend(st,0);
      const n=R.rate(st,0,'wood');
      give('wood',n);
      R.apply(st,0,{t:'bank',give:'wood',get:'ore'});
      const keep=id==='valle' && A.available(st,0,id);
      return n+' de madera por 1 mineral. '+(keep?'Conservas el mercado.':'Siguiente cambio de madera a '+R.rate(st,0,'wood')+' por 1.');
    }
    if(['umbar','ents','rohan','erebor'].includes(id)){
      const kind=id==='rohan'?'settlement':id==='erebor'?'city':sea && i!==4?'ship':'road';
      if(id==='rohan' && i===2)A.spend(st,0);
      if((id==='umbar' && i===3)||(id==='ents' && i===2))pl.ally.road=true;
      const option=id==='umbar'?'wheat':['erebor','rohan'].includes(id) && i===1?null:id;
      const q=R.buildQuote(st,0,kind,option);
      return (id==='umbar' && q.use?'Con escolta de trigo · ':'Coste · ')+price(q.cost);
    }
    const mine=id==='caradhras', count=(mine?[4,2,1,2]:[1,2,4,1])[i];
    const t={primavera:'pasture',pelennor:'fields',lothlorien:'forest',caradhras:'mountains'}[id];
    const h=st.hexes.findIndex(x=>x.t===t), r=R.TRES[t];
    st.hexes.forEach((v,j)=>v.n=j===h?6:0);
    const vertices=R.G.H[h].v;
    st.b[vertices[0]]={p:0,k:count===1?'s':'c'};
    if(count===4)st.b[vertices[3]]={p:0,k:'c'};
    if(i===3)A.spend(st,0);
    R.produce(st,6);A.settle(st);
    return 'Recibes '+pl.res[r]+' de '+R.RES_NAME[r].toLowerCase()+(pl.res[r]===count?' sin cambios.':' en lugar de '+count+'.');
  }

  function show(){
    const m=clock?.presagios, c=m?A.byId[m.last]:list[index];
    const art=path(c?.id||'reverso');
    $('#image').src=art;
    $('.frame').hidden=!c;
    $('#sky').style.setProperty('--art','url('+art+')');
    $('#number').textContent=m?'Ronda '+m.round+' · '+(m.last?'Última carta':'Inicio'):(c.weather?'Climatología':'Acontecimiento')+' · '+String(index+1).padStart(2,'0')+' / 14';
    $('h1').textContent=c?.title||'El Mazo de Presagios';
    const duration=!c?'Tres rondas de calma':c.rounds===0?'Al revelarse':c.rounds+' ronda'+(c.rounds>1?'s':'')+ ' · Una vez por reino';
    const left=m?m.until-m.round+1:0;
    $('#duration').textContent=!m || !c?duration:m.active?left+' ronda'+(left>1?'s activas':' activa')+' contando esta':!c.rounds && m.until===m.round-1?'Efecto inmediato':'Sin efecto activo';
    $('#effect').textContent=m && c && !m.active && m.round>m.until+Number(!c.rounds)?'El presagio ha terminado. Se aplican las reglas habituales.':c?c.text:'Cada reino juega una vez por ronda. Al empezar la cuarta, se revela la primera carta antes de tirar los dados.';
    $('#hint').textContent=m?'Cada pareja de cartas contiene un clima y un acontecimiento en orden aleatorio. El clima sigue visible cuando caduca su efecto.':c.hint;
    $('#clock').hidden=!m;
    for(const key of ['#prev','#next','#example'])$(key).hidden=!!m;
    $('#mode').textContent=m?'Volver a las cartas':'Probar rondas';
    $('#scene').hidden=!c;
    if(c)$('#scene').href='presagios.html?carta='+c.id+(m?'&clima='+(climate[m.climate]||m.climate):'');
    if(m){
      $('#climate').textContent='Ambiente · '+A.byId[m.climate].title+' · Próxima carta en la ronda '+(m.round+3-(m.round-1)%3);
    }else{
      const select=$('#choice');
      select.replaceChildren(...(modes[c.id]||modes.primavera).map(label=>new Option(label)));
      select.onchange=()=>{$('#result').textContent=sample(c.id,select.selectedIndex);};
      select.onchange();
    }
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      $('#cover').animate([{transform:'perspective(700px) rotateY(-68deg)',opacity:.4},{transform:'none',opacity:1}],{duration:340,easing:'ease-out'});
  }
  function choose(i){clock=null;index=(i+list.length)%list.length;show();}
  function start(){clock=R.newGame(seats,{presagios:true});show();}
  $('#mode').onclick=()=>clock?choose(index):start();
  $('#advance').onclick=()=>{A.advance(clock);show();};
  $('#restart').onclick=start;
  $('#prev').onclick=()=>choose(index-1);
  $('#next').onclick=()=>choose(index+1);
  const dialog=$('dialog');
  $('#all').onclick=()=>dialog.showModal();
  $('#close').onclick=()=>dialog.close();
  list.forEach((c,i)=>{
    const button=document.createElement('button'),img=new Image();
    img.alt='';img.loading='lazy';img.src=path(c.id);
    button.append(img,c.title);
    button.onclick=()=>{dialog.close();choose(i);};
    $('#list').append(button);
  });
  document.addEventListener('keydown',e=>{
    if(dialog.open || clock || e.target.tagName==='SELECT')return;
    if(e.key==='ArrowRight')choose(index+1);
    if(e.key==='ArrowLeft')choose(index-1);
  });
  show();
})();
