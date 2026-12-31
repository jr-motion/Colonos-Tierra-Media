// Presentación compartida entre el visor y la partida. No hay orden de robo, rondas ni efectos de partida.
(function(root){
  'use strict';
  const cards=[
    ['primavera','Primavera','en la Comarca','#ffd9d8','leaf','primavera'],
    ['pelennor','El sol','del Pelennor','#ffda7c','dust','verano'],
    ['lothlorien','Otoño','en Lothlórien','#ffad45','leaf','otono'],
    ['caradhras','El invierno','de Caradhras','#d6f1ff','snow','invierno'],
    ['belegaer','Tempestad','en el Belegaer','#a7d8ff','rain','tormenta'],
    ['mordor','La sombra','de Mordor','#ff6229','ember','mordor'],
    ['valinor','La luz','de Valinor','#fff0a7','dust','valinor'],
    ['fiesta','La fiesta','de la Comarca','#ffbf58','dust'],
    ['erebor','Las forjas','de Erebor','#ff9933','ember'],
    ['rohan','La cosecha','de Rohan','#f6d27e','leaf'],
    ['valle','El mercado','de Valle','#ffd67e','dust'],
    ['umbar','Los corsarios','de Umbar','#ff9664','rain'],
    ['ents','El despertar','de los Ents','#c7df8b','leaf'],
    ['orcos','La marcha','de los orcos','#ff6635','ember']
  ].map(([id,line,place,color,particle,weather])=>({id,line,place,color,particle,weather,title:line+' '+place}));
  const $=q=>document.querySelector(q);
  const still=matchMedia('(prefers-reduced-motion: reduce)');

  function mount(onClimate,initial){
    const select=$('#card'),dialog=$('#vision'),paint=$('#painting'),start=$('#reveal');
    const error=$('#deck-error'),motes=$('#motes');
    let index=cards.findIndex(c=>c.id===initial),loading=false;
    const groups=['Climatología','Acontecimientos'].map(label=>{
      const group=document.createElement('optgroup');
      group.label=label;
      select.append(group);
      return group;
    });
    for(const c of cards)groups[c.weather?0:1].append(new Option(c.title,c.id));

    function choose(i){
      if(loading||dialog.open)return;
      index=(i+cards.length)%cards.length;
      const c=cards[index];
      select.value=c.id;
      describe(c);
      paint.src='assets/cards/presagios/'+c.id+'.webp';
      error.hidden=true;
    }
    function describe(c){
      $('#kind').textContent=(c.weather?'Clima':'Acontecimiento')+' · '+(index+1)+' / '+cards.length;
      $('#selection').textContent=c.title;
    }
    choose(index<0?3:index);
    select.onchange=()=>choose(select.selectedIndex);
    $('#previous').onclick=()=>choose(index-1);
    $('#next').onclick=()=>choose(index+1);
    start.onclick=async()=>{
      if(loading||dialog.open)return;
      loading=true;
      start.disabled=select.disabled=$('#previous').disabled=$('#next').disabled=true;
      const waiting=setTimeout(()=>{$('#kind').textContent='Cargando carta…'},280);
      const images=[paint,$('.back img'),$('.filigree')];
      let timeout;
      error.hidden=true;
      $('#hint').hidden=true;
      try{
        await Promise.race([
          Promise.all(images.map(img=>img.decode())),
          new Promise((_,reject)=>{timeout=setTimeout(reject,15000)})
        ]);
      }catch(e){
        for(const img of images)if(!img.naturalWidth)img.src=img.src;
        error.textContent='No se ha podido cargar la carta. Vuelve a intentarlo.';
        error.hidden=false;
        return;
      }finally{
        loading=false;
        clearTimeout(timeout);
        clearTimeout(waiting);
        describe(cards[index]);
        start.disabled=select.disabled=$('#previous').disabled=$('#next').disabled=false;
      }
      reveal(cards[index]);
    };

    function reveal(card){
      animateCard(card,onClimate,()=>start.focus({preventScroll:true}));
    }
    return {selected:()=>cards[index].id};
  }

  function animateCard(card,onClimate,done){
      const dialog=$('#vision'),motes=$('#motes');
      const simple=still.matches, duration=simple?2500:4100;
      const animations=[];
      let frame,applied=false;
      function animate(node,frames,ms,delay=0){
        const motion=node.animate(frames,{duration:ms,delay,fill:'both'});
        animations.push(motion);
        return motion;
      }
      function change(){
        if(applied)return;
        applied=true;
        if(card.weather&&onClimate)onClimate(card.weather);
      }
      function finish(skipped=true){
        if(!dialog.open)return;
        change();
        cancelAnimationFrame(frame);
        document.removeEventListener('visibilitychange',visibility);
        for(const a of animations)a.cancel();
        motes.replaceChildren();
        document.body.classList.remove('revealing');
        dialog.close();
        $('#skip').onclick=dialog.oncancel=null;
        done(skipped);
      }
      function visibility(){
        for(const a of animations)document.hidden?a.pause():a.play();
      }
      $('#inscription').replaceChildren(...[card.line,card.place].map(s=>{
        const row=document.createElement('span');
        row.textContent=s;
        return row;
      }));
      dialog.style.setProperty('--glow',card.color);
      $('#skip').onclick=()=>finish();
      dialog.oncancel=e=>{e.preventDefault();finish()};
      dialog.showModal();
      document.body.classList.add('revealing');
      document.addEventListener('visibilitychange',visibility);
      const clock=animate($('#skip'),[
        {opacity:0},{opacity:1,offset:.10},{opacity:1,offset:.82},{opacity:0}
      ],duration);
      const text=$('#omenText');
      if(text&&!simple)animate(text,[{opacity:0},{opacity:1}],330,1200);
      if(!simple){
        // El canto pasa por cámara a los 1.200 ms. El anverso y el ambiente
        // comparten el reloj de la animación, incluso al volver de otra pestaña.
        const pose=(ms,y,scale,tilt,spin,roll,easing='ease-in-out')=>({
          offset:ms/duration,easing,
          transform:'translateY('+y+'%) scale('+scale+') rotateZ('+roll+'deg) rotateX('+tilt+'deg) rotateY('+spin+'deg)'
        });
        animate($('#turn'),[
          pose(0,83,.26,34,-199,-12,'cubic-bezier(.16,.76,.26,1)'),
          pose(710,2,.92,4,-174,-3,'cubic-bezier(.48,0,.78,.28)'),
          pose(1200,-1,.99,0,-90,0,'cubic-bezier(.2,.72,.28,1)'),
          pose(1760,-2,1.025,-2,4,1),
          pose(2320,0,1,0,0,0),
          pose(3370,-1,1.013,1,-1,0),
          pose(duration,5,.82,8,-3,1)
        ],duration);
        const sweep=[{transform:'translateX(-65%)'},{transform:'translateX(65%)'}];
        animate($('#vision .back i'),sweep,870,270);
        animate($('#vision .front i'),sweep,1020,1240);
        animate($('#aura'),[{opacity:0},{opacity:.76,offset:.22},{opacity:.33,offset:.6},{opacity:0}],2480,1030);
        particles(motes,card.particle,animate);
      }
      function tick(){
        const t=clock.currentTime||0;
        if(t>=(simple?0:1200))change();
        if(t>=duration||clock.playState==='finished')finish(false);
        else frame=requestAnimationFrame(tick);
      }
      tick();
      return finish;
    }
  function particles(host,type,animate){
    const rain=type==='rain',leaf=type==='leaf',snow=type==='snow';
    host.className=type;
    for(let i=0;i<30;i++){
      const mote=document.createElement('i'),side=i%2?1:-1;
      const size=(leaf?7:rain?1:2)+Math.random()*(rain?1:4);
      const dx=rain?-75:side*(20+Math.random()*65);
      const dy=rain?310:leaf||snow?130+Math.random()*140:-100-Math.random()*210;
      const tilt=rain?13:Math.random()*150;
      Object.assign(mote.style,{
        left:(50+side*(20+Math.random()*29))+'%',top:((dy>0?-6:32)+Math.random()*70)+'%',
        width:size+'px',height:(rain?30:leaf?size*.58:type==='ember'?size*2:size)+'px'
      });
      host.append(mote);
      animate(mote,[
        {transform:'translate(0,0) rotate('+tilt+'deg)',opacity:0},
        {opacity:.85,offset:.21},{opacity:.52,offset:.7},
        {transform:'translate('+dx+'px,'+dy+'px) rotate('+(rain?tilt:tilt+210)+'deg)',opacity:0}
      ],(rain?560:1320)+Math.random()*520,1150+Math.random()*(rain?1540:950));
    }
  }
  root.Mazo={mount,animateCard,card:id=>cards.find(c=>c.id===id)};
})(window);
