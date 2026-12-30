// Ensayos aislados del motor real. No se carga en index.html.
(function(root){
  'use strict';
  const R=root.Rules, A=root.Augurios;
  const cases={
    umbar:['Camino sin escolta','Camino con excedente','Escolta cara','Barco en Lindon','Barco en Umbar','Con aliado constructor','Camino gratuito'],
    fiesta:['Abrir un camino','Falta arcilla en el banco'],
    rohan:['Doble lana','Trigo abundante','Cosecha agotada'],
    erebor:['Dos minerales y arcilla','Tres minerales'],
    ents:['Camino con lana','Barco con dos lanas','Madera del aliado'],
    mordor:['Siete en mano','Descarte con siete'],
    orcos:['Montaraz disponible','Montaraz anterior','Recién comprado'],
    valle:['Mercado sin puerto','Puerto de madera'],
    belegaer:['Última ronda','Con aliado mercader','Cambio para construir'],
    caradhras:['Elegir con mithril','Valorar una mina'],
    valinor:['Mina liberada'],
  };
  const labels=id=>cases[id]||['Primer reparto pendiente','Bonificación cobrada'];
  const name=r=>R.RES_NAME[r].toLowerCase();
  const handText=res=>R.RES.filter(r=>res[r]).map(r=>res[r]+' de '+name(r)).join(' · ');
  function sample(id,i,faction) {
    const sea=(id==='umbar' && [3,4].includes(i)) || (id==='ents' && i===1) || (id==='caradhras' && !i);
    const allies=(id==='umbar' && i===5)||(id==='ents' && i===2)||(id==='belegaer' && i===1);
    const st=R.newGame([faction,'a','b'].map(f=>({name:f,faction:f,ai:true})),
      {presagios:true,allies,lindon:sea,navigation:id==='umbar' && i===4});
    const pl=st.players[0], m=st.presagios;
    st.phase='main';st.turn=10;
    const give=items=>{
      for(const [r,n] of Object.entries(items)) { pl.res[r]+=n;st.bank[r]-=n; }
    };
    const terrain={primavera:'pasture',pelennor:'fields',lothlorien:'forest',caradhras:'mountains',valinor:'mountains'}[id];
    const hex=st.hexes.findIndex(h=>h.t===terrain);
    // Misma frecuencia al alternar el uso de una bonificación.
    if (hex>=0) st.hexes[hex].n=6;
    const at=hex>=0?R.G.H[hex].v[0]:0;
    st.b[at]={p:0,k:'s'};
    if (sea) st.b={[R.graph(st).crossings[0].a]:{p:0,k:'s'}};
    if (id==='orcos' && i===1) pl.knights=1;
    if (id==='valinor') st.robber=hex;
    const score=()=>root.AI.vertexScore(st,0,at,false);
    const before=score();
    m.round=3;m.order=[id];A.advance(st);
    if (terrain && !(id==='caradhras' && !i)) {
      if (i && id!=='caradhras') A.spend(st,0);
      const change=score()-before;
      const delta=(change>0?'+':'')+change.toFixed(2).replace('.',',');
      return {hand:'Mejora a ciudad · Loseta con un '+st.hexes[hex].n,
        result:delta+' en la valoración de la IA',change};
    }
    switch(id){
      case 'umbar':
        if (sea) give({wood:1,sheep:1,brick:2});
        else if (i===6) {st.phase='roads';st.after='main';st.free=2;}
        else give({wood:1,brick:i===1 || i===5 ? 3 : 1,ore:i===2 ? 1 : 0});
        break;
      case 'fiesta':
        give({wheat:1,sheep:1});
        if (i) {st.players[1].res.brick=19;st.bank.brick=0;}
        break;
      case 'rohan':
        const first=R.G.V[at].edges[0], e=R.G.E[first], next=e.a===at?e.b:e.a;
        st.r[first]=0;
        st.r[R.G.V[next].edges.find(k=>k!==first)]=0;
        give({wood:1,brick:1,sheep:2,wheat:i===1?2:0});
        if (i===2) A.spend(st,0);
        break;
      case 'erebor': give({ore:2+i,brick:1,wheat:2}); break;
      case 'ents': give(sea?{sheep:2}:{sheep:1,brick:1});break;
      case 'mordor':
        give({ore:2,wheat:2,wood:1,brick:1,sheep:1});
        if (i) {st.phase='discard';st.disc={0:1};A.spend(st,0);}
        break;
      case 'orcos':
        if (i!==1) pl.dev.push({k:'knight',t:i===2?10:1});
        else give({wood:1});
        break;
      case 'valle':
      case 'belegaer':
        if (i || id==='belegaer') st.b={[R.G.E[st.ports.find(t=>t.type==='wood').e].a]:{p:0,k:'s'}};
        else st.ports=[];
        give({wood:3,wheat:2,ore:i===2?2:1});
        if (id==='belegaer') m.round=m.until;
        break;
      case 'caradhras': give({ore:2,wheat:1});st.phase='mithril';st.claims=[0];break;
    }
    const hand=handText(pl.res)||'Sin materias en mano';
    const action=root.AI.act(st,0,{});
    const {t,kind,presagio,get,r,give:from,k}=action;
    const piece={settlement:'un poblado',city:'una ciudad',road:'un camino',ship:'un barco'};
    let result;
    if (t==='build') {
      result='Construye '+piece[kind];
      if (st.phase==='roads') result+=' gratis';
      else if (id==='umbar') result+=' con escolta de '+name(presagio);
      else result+=' por '+handText(R.buildQuote(st,0,kind,presagio).cost);
    } else if (t==='fiesta') result='Cambia lana y trigo por '+get.map(name).join(' y ');
    else if (t==='offer') result='Propone '+handText(action.give)+' por '+handText(action.get);
    else if (t==='end') result='Termina el turno y reserva la mano';
    else if (t==='ally') result=k===0?'Activa al aliado constructor':'Cambia '+name(from)+' por '+name(get)+' con el aliado';
    else if (t==='playDev') result='Juega un Montaraz y recibe una arcilla';
    else if (t==='discard') result='Descarta '+handText(action.res);
    else if (t==='buyDev') result='Compra una carta de desarrollo';
    else if (t==='bank') result='Cambia '+R.rate(st,0,from)+' de '+name(from)+' por '+name(get);
    else if (t==='mithril') result='Elige '+name(r)+' por el mithril';
    else throw Error('Acción sin descripción '+t);
    const error=R.apply(st,0,action);
    if (error) throw Error(error);
    return {hand,result,action,st};
  }
  if (typeof document==='undefined') {module.exports={sample,labels};return;}
  const $=id=>document.getElementById(id);
  const card=$('number'), choice=$('choice');
  for(const [i,c] of A.cards.entries()) card.add(new Option((i+1)+' de 14 · '+c.title,c.id));
  const query=new URLSearchParams(location.search).get('carta');
  card.value=A.byId[query]?.id||'umbar';
  function decide(){
    const s=sample(card.value,choice.selectedIndex,$('realm').value);
    $('hand').textContent=s.hand;
    $('result').textContent=s.result;
  }
  function show(){
    const id=card.value, c=A.byId[id];
    $('title').textContent=c.title;
    $('image').src='assets/cards/presagios/'+id+'.webp';
    $('sky').style.setProperty('--art','url("'+$('image').src+'")');
    $('rules').href='augurios.html?carta='+id;
    $('hint').textContent=c.text;
    choice.replaceChildren(...labels(id).map(label=>new Option(label)));
    choice.hidden=choice.options.length===1;
    decide();
  }
  for(const [button,offset] of [['prev',-1],['next',1]]) $(button).onclick=()=>{
    card.selectedIndex=(card.selectedIndex+offset+A.cards.length)%A.cards.length;
    show();
  };
  choice.onchange=$('realm').onchange=decide;
  card.onchange=show;
  show();
})(typeof window==='undefined'?globalThis:window);
