// Vista privada. No importa app.js ni lee o escribe partidas.
(() => {
  'use strict';
  const $=q=>document.querySelector(q), S=Scene3D;
  const query=new URLSearchParams(location.search);
  const map=$('#map');
  map.value=query.get('mapa')||'clasico';
  if(!map.value)map.value='clasico';
  const initial=Presagios.names.includes(query.get('clima'))?query.get('clima'):'primavera';
  const labels=['Primavera','Verano','Otoño','Invierno','Tormenta','La sombra de Mordor','La luz de Valinor'];
  const paths=[
    'M16 28V15C9 10 12 6 16 3c4 3 7 7 0 12Zm0 10C8 25 4 21 4 15c7 0 12 4 12 10Zm0 0c0-6 5-10 12-10 0 6-4 10-12 10Z',
    'M22 16a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM16 3v4m0 18v4M3 16h4m18 0h4M7 7l3 3m12 12 3 3M7 25l3-3M22 10l3-3',
    'M26 4C24 7 5 5 7 21c1 6 10 6 15 0 4-5 4-12 4-17ZM4 28 21 11m-6 6v-5m-4 9 7-1',
    'M16 3v26M5 10l22 12M5 22l22-12M12 5l4 4 4-4M12 27l4-4 4 4M5 14l6-1-2-6m14 0-2 6 6 1M5 18l6 1-2 6m14 0-2-6 6-1',
    'M9 19a5 5 0 0 1-1-10 8 8 0 0 1 15 2 4 4 0 1 1 1 8h-2m-5-7-6 9h5l-2 8 8-12h-6Z',
    'M2 16q14-16 28 0-14 16-28 0Zm14-6q-5 6 0 12 5-6 0-12ZM9 8 6 4m17 4 3-4M9 24l-3 4m17-4 3 4',
    'M16 2q2 13 13 14-11 1-13 14Q14 17 3 16 14 15 16 2ZM7 5l4 5m10 0 4-5M7 27l4-5m10 0 4 5'
  ];
  function sample(){
    const maritime=['lindon','umbar'].includes(map.value);
    const st=Rules.newGame(['gondor','elfos','mordor','rohan'].map(faction=>({name:faction,faction})),
      {lindon:maritime,navigation:map.value==='umbar',allies:map.value!=='clasico'});
    const terrain=['fields','mountains','pasture','forest','fields','hills','desert','hills',
      'forest','pasture','mountains','pasture','fields','mountains','forest','hills','pasture','fields','forest'];
    const numbers=[5,4,8,9,3,10,0,6,9,6,11,5,12,4,10,8,3,11,2];
    terrain.forEach((t,i)=>st.hexes[i]={t,n:numbers[i]});
    st.robber=6;
    [[19,0],[30,1],[32,2],[21,3],[15,1],[42,2],[24,3],[8,0]].forEach(([v,p])=>{
      st.b[v]={p,k:v===24||v===30?'c':'s'};
    });
    [[36,22,21],[37,38,31],[41,53,54],[39,25,29]].forEach((edges,p)=>{
      for(const e of edges)st.r[e]=p;
    });
    if(maritime){
      const graph=Rules.graph(st);
      for(const id of [1,2]){
        const route=graph.crossings.find(c=>Rules.island(c.b)===id);
        for(const e of route.legs)st.r[e]=id;
      }
      if(st.navigation)st.charted.fill(true);
    }
    return st;
  }
  async function start(){
    const st=sample();
    await S.init($('#stage'),null);
    $('#status').lastChild.textContent='Iluminando las regiones…';
    let engine,view;
    await S.build(st,{resume:true,climate:v=>{view=v;return engine=Presagios.create(v,st,initial);}});
    const [camera,controls]=S.cam();
    controls.maxPolarAngle=1.43;
    controls.minDistance=1.12;
    const shots=['#board','#horizon','#shire'];
    function frame(shot){
      if(shot==='#shire'){
        const tile=view.hexGroups[9].position;
        const d=camera.aspect<.8?1.99:1.75;
        controls.target.set(tile.x-.055,.42,tile.z-.125);
        camera.position.copy(controls.target).add(new THREE.Vector3(.22,.51,.86).normalize().multiplyScalar(d));
        controls.update();
      }else if(shot==='#board'){
        controls.target.set(0,0,.3);
        camera.position.copy(view.homeCam());
        controls.update();
      }
      else{
        const portrait=camera.aspect<.8;
        controls.target.set(0,portrait?1.64:2.26,0);
        camera.position.set(0,portrait?4.22:4.92,portrait?11.2:14.6);
        controls.update();
      }
      for(const id of shots)$(id).setAttribute('aria-pressed',String(shot===id));
    }
    for(const id of shots)$(id).onclick=()=>frame(id);
    frame(query.get('plano')==='comarca'?'#shire':'#horizon');
    // Reencuadrar al girar el dispositivo sin interrumpir una órbita manual.
    controls.addEventListener('start',()=>{
      for(const id of shots)$(id).setAttribute('aria-pressed','false');
    });
    let portrait=camera.aspect<.8;
    window.addEventListener('resize',()=>{
      if(portrait===(camera.aspect<.8))return;
      portrait=camera.aspect<.8;
      for(const id of shots)if($(id).getAttribute('aria-pressed')==='true')frame(id);
    });
    function setWeather(name){
      engine.select(name);
      const i=Presagios.names.indexOf(name);
      $('h2').textContent=labels[i];
      buttons.forEach((el,k)=>el.setAttribute('aria-pressed',String(i===k)));
      $('#hint').hidden=true;
    }
    const buttons=Presagios.names.map((name,i)=>{
      const b=document.createElement('button');
      b.title=labels[i];
      b.setAttribute('aria-label',labels[i]);
      b.innerHTML='<svg aria-hidden="true" viewBox="0 0 32 32"><path d="'+paths[i]+'"/></svg><span>'+
        (['Mordor','Valinor'][i-5]||labels[i])+'</span>';
      b.onclick=()=>{
        Sfx.unlock();
        setWeather(name);
      };
      $('nav').append(b);
      return b;
    });
    const deck=Mazo.mount(setWeather,query.get('carta'));
    const first=Presagios.names.indexOf(initial);
    buttons.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===first)));
    $('h2').textContent=labels[first];
    $('#sound').onclick=e=>{
      Sfx.set(!Sfx.on);Sfx.unlock();
      e.currentTarget.setAttribute('aria-pressed',String(Sfx.on));
    };
    map.onchange=()=>{
      query.set('carta',deck.selected());
      query.set('mapa',map.value);
      query.set('clima',Presagios.names[buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')]);
      if($('#shire').getAttribute('aria-pressed')==='true')query.set('plano','comarca');
      else query.delete('plano');
      location.search=query;
    };
    document.addEventListener('pointerdown',()=>Sfx.unlock(),{once:true});
    document.addEventListener('visibilitychange',()=>S.freeze(document.hidden));
    S.pause(false);
    $('#status').hidden=true;
    $('header').hidden=$('footer').hidden=$('#hint').hidden=false;
  }
  start().catch(error=>{
    console.error(error);
    $('#status').textContent='Tablero 3D no disponible. Puedes ver las cartas sin climatología.';
    document.body.classList.add('cards-only');
    Mazo.mount(null,query.get('carta'));
    $('footer').hidden=false;
  });
})();
