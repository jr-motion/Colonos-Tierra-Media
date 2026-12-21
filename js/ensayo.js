// Ensayo de cámara. No se carga app.js, ni se abre una partida guardada.
(() => {
  'use strict';
  const T = THREE, S = Scene3D;
  const $ = q => document.querySelector(q);
  const {duration,score}=Despertar;
  let time=0, speed=1, playing=false, audible=true;
  const play=$('#play'), skip=$('#skip'), slider=$('input'), sound=$('#sound');
  const terrain=['fields','forest','pasture','mountains','desert','hills','forest',
    'hills','forest','pasture','mountains','pasture','fields','mountains','fields',
    'hills','pasture','fields','forest'];
  const numbers=[5,4,8,9,0,10,3,6,9,6,11,5,12,4,10,8,3,11,2];
  const state={
    players:[],b:{},r:{},evn:0,robber:terrain.indexOf('desert'),
    hexes:terrain.map((t,i)=>({t,n:numbers[i]})),
    ports:['any','ore','any','wheat','sheep','any','wood','any','brick']
      .map((type,i)=>({type,e:Rules.G.coast[[0,3,7,10,13,17,20,23,27][i]].id}))
  };

  function sequence(scene){
    const render=Despertar.create(scene,terrain);
    return (dt,fine,clock)=>{
      if(playing){
        time=Math.min(duration,Math.max(0,performance.now()-start)*speed/1000);
        if(time===duration){ playing=false; stopAudio(); }
        display();
      }
      render(time,dt,fine,clock);
    };
  }
  let context, track, source, start;
  function stopAudio(){
    if(source){source.stop();source.disconnect();source=null;}
  }
  function audio(){
    stopAudio();
    if(!playing||!audible||!track)return;
    try{
      context ||= new AudioContext();
      context.resume().catch(()=>{});
      source=context.createBufferSource();
      source.buffer=track;source.playbackRate.value=speed;
      source.connect(context.destination);
      source.start(0,time);
    }catch{sound.hidden=true;}
  }
  function display(){
    slider.value=time;
    $('#time').textContent=time.toFixed(1).replace('.',',');
    const label=playing?'Pausa':time===duration?'Repetir':time===0?'Ver entrada':'Seguir';
    if(play.textContent!==label)play.textContent=label;
    $('header').style.opacity=(!playing && time===0)?1:0;
    skip.disabled=time===duration;
    skip.style.opacity=skip.disabled?.42:1;
  }
  function change(run){
    playing=run;
    start=performance.now()-1000*time/speed;
    S.freeze(false);
    display();
    audio();
  }
  async function init() {
    const music=Promise.resolve().then(score).catch(()=>null);
    await S.init($('#stage'),null);
    $('#status').textContent='Preparando las regiones…';
    await document.fonts.ready;
    await S.build(state,{sequence});
    track=await music;
    play.onclick=()=>{
      if(time===duration)time=0;
      change(!playing);
      if(!playing)S.freeze(true);
    };
    skip.onclick=()=>{time=duration;change(false);};
    slider.oninput=()=>{time=Number(slider.value);change(false);};
    slider.onchange=()=>{
      // Dejar que se pinte el plano elegido antes de detener el reloj.
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(!playing && time>0 && time<duration)S.freeze(true);
      }));
    };
    $('#speed').onclick=e=>{
      speed=speed===1?.5:1;
      e.currentTarget.textContent=speed===1?'1×':'½×';
      if(playing)change(true);
    };
    sound.onclick=()=>{
      audible=!audible;
      sound.setAttribute('aria-pressed',String(audible));
      audio();
    };
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden && playing){change(false);S.freeze(true);}
    });
    S.pause(false);
    display();
    $('footer').hidden=false;
    sound.hidden=!track;
    $('#status').hidden=true;
  }
  init().catch(error=>{
    console.error(error);
    $('#status').textContent='No se ha podido iniciar la vista 3D. '+error.message;
  });
})();
