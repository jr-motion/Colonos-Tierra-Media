// Ensayo de cámara. No se carga app.js, ni se abre una partida guardada.
(() => {
  'use strict';
  const T = THREE, S = Scene3D;
  const $ = q => document.querySelector(q);
  const clamp = x => Math.max(0,Math.min(1,x));
  const ease = (a,b,t) => { const u=clamp((t-a)/(b-a)); return u*u*(3-2*u); };
  const mix = (a,b,t) => a+(b-a)*t;
  const duration = 6;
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

  // La costa real se revela desde el centro. El frente de espuma aprovecha
  // el mismo ruido que las rompientes, sin añadir otra superficie ni texturas.
  function tide(ocean) {
    const m=ocean.water.material;
    m.uniforms.front={value:-2};
    m.uniforms.surge={value:1};
    m.fragmentShader='uniform float front, surge;\n'+m.fragmentShader
      .replace('// Oleaje largo', 'd = mix(d, 3.9, surge * smoothstep(front - 1.65,front + .6,length(p)));\n// Oleaje largo')
      .replace('// Bruma en coordenadas',`
        if (surge > 0.) {
          float delta = length(p) - front + .21*swell + .085*sin(7.*p.x+5.*p.y+tide*2.3);
          float head = 1. - smoothstep(.015,.22,abs(delta));
          float lace = 1. - smoothstep(.02,.12,abs(delta+.34+.11*b.x));
          sea = mix(sea, vec3(.56,.86,.81), surge*(head+.4*lace)*(.33+.5*sky));
        }
        // Bruma en coordenadas`);
    return t=>{
      // Disipar la estela antes de que su radio deje de crecer.
      m.uniforms.front.value=mix(-2,8,ease(.12,3.54,t));
      m.uniforms.surge.value=1-ease(2.24,3.24,t);
      ocean.bed.position.y=-1.05*(1-ease(1.95,3.04,t));
    };
  }

  // Tres poses de crecimiento por geometría, compartidas por las casillas
  // del mismo tipo. Three las interpola también en el pase de sombras.
  function prepareRelief() {
    const cache=new Set();
    function prepare(geo,type,layer) {
      if(cache.has(geo))return;
      cache.add(geo);
      const pos=geo.attributes.position;
      // La superficie de N anillos se hornea primero (6N² triángulos).
      // El resto emerge desde debajo del césped, evitando caras coplanares.
      const rings={fields:13,hills:13,mountains:16,forest:16,pasture:17,desert:22};
      const cover=layer===0 ? 18*rings[type]**2 : 0;
      geo.morphAttributes.position=[0,.37,.71].map(phase=>{
        const attr=pos.clone();
        for(let i=0;i<pos.count;i++){
          const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
          const shore=i<cover ? Math.min(.012,y) : -.03;
          let delay=.1+.19*(z+.8);
          if(type==='desert')delay=.48*clamp(y/1.05);
          if(type==='fields')delay=.27*(x+.84);
          if(type==='forest')delay=.22+.14*Math.sin(x*7+z*4);
          if(type==='mountains')delay=.48*clamp(y);
          if(type==='hills')delay=.38*clamp(2*y);
          const ground=i<cover ? Math.min(.071,y) : -.014;
          const base=mix(shore,ground,ease(0,.37,phase));
          attr.setY(i,base+(y-ground)*ease(Math.max(0,delay),.93,phase));
        }
        return attr;
      });
    }
    for(const type of new Set(terrain)){
      for(const level of Terrenos.hasLevels(type)?['near','far']:[undefined]){
        Terrenos.prepare(type,level).forEach((geo,layer)=>prepare(geo,type,layer));
      }
    }
  }

  // Las aspas están horneadas en la loseta de trigo. Extraerlas solo aquí
  // permite hacerlas girar en torno al eje real del molino.
  function sails() {
    const geo=Terrenos.prepare('fields')[0];
    const p=geo.attributes.position, indices=geo.index.array;
    const blades=[], body=[], bounds=new T.Box3(), v=new T.Vector3();
    const onBlade=i=>Math.abs(p.getZ(i)+.36)<.013 && p.getY(i)>.12;
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2];
      if(onBlade(a)&&onBlade(b)&&onBlade(c)){
        for(const j of [a,b,c]){
          bounds.expandByPoint(v.fromBufferAttribute(p,j));
          blades.push(v.x,v.y,v.z);
        }
      } else body.push(a,b,c);
    }
    if(!blades.length)return null;
    geo.setIndex(body);
    const center=bounds.getCenter(new T.Vector3());
    const shape=new T.BufferGeometry();
    shape.setAttribute('position',new T.Float32BufferAttribute(blades,3));
    shape.translate(-center.x,-center.y,-center.z);
    shape.computeVertexNormals();
    const model=new T.Mesh(shape,new T.MeshStandardMaterial({color:0xfff3cf,roughness:.9}));
    model.position.copy(center);
    model.castShadow=true;
    return model;
  }
  function grow(tile,phase) {
    // De lecho plano a volumen completo sin reconstruir mallas durante la toma.
    const a=1-ease(0,.37,phase), c=ease(.37,.71,phase), d=ease(.71,1,phase);
    for(const mesh of tile.layers){
      const weights=mesh.morphTargetInfluences;
      weights[0]=a;
      weights[1]=1-a-c;
      weights[2]=c-d;
    }
  }

  // Solo en el ensayo. La textura del iris viaja con la cima del GLB.
  function watch(eye,camera,coneShape) {
    const canvas=document.createElement('canvas');
    canvas.width=192;canvas.height=128;
    const ctx=canvas.getContext('2d'), center={x:96,y:64};
    const tex=new T.CanvasTexture(canvas);
    tex.encoding=T.sRGBEncoding;
    tex.generateMipmaps=false;
    tex.minFilter=T.LinearFilter;
    const iris=eye.eyeS;
    iris.material=new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,
      depthTest:false,toneMapped:false,fog:false});
    // El cono se disuelve antes del suelo, como en la vista «Solo la cima».
    eye.cm.fragmentShader=eye.cm.fragmentShader.replace('vec4(col, a)',
      'vec4(col, a * smoothstep(0., .26, vH))');
    const pool=document.createElement('canvas');
    pool.width=pool.height=128;
    const paint=pool.getContext('2d'), wash=paint.createRadialGradient(64,64,0,64,64,64);
    for(const [at,color] of [[0,'#ffb459e0'],[.28,'#ff983ea0'],[.58,'#ff772658'],
      [.82,'#ff712014'],[1,'#ff712000']])wash.addColorStop(at,color);
    paint.fillStyle=wash;paint.fillRect(0,0,128,128);
    eye.pm.map=new T.CanvasTexture(pool);
    eye.pm.map.encoding=T.sRGBEncoding;

    const goal=eye.pos.clone(), origin=eye.light.position.clone();
    const right=new T.Vector3(), offset=new T.Vector3(), projected=new T.Vector3();
    const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let last=-Infinity, lastX=0, fixed=false;
    return (t,clock)=>{
      // Barrido continuo sobre el mar y los primeros hexágonos. Al final el
      // foco queda en el destino real del Nazgûl incluso al saltar la toma.
      const settle=ease(2.48,4.52,t);
      const drift=still?0:.32*Math.sin(clock*1.96)+.08*Math.sin(clock*4.8);
      const x=-2.76+3.71*ease(.08,1.62,t)-2.09*ease(1.45,2.7,t)+drift;
      const z=-.64+1.15*ease(.24,1.41,t)-1.12*ease(1.48,2.74,t);
      eye.pos.set(mix(x,goal.x,settle),mix(.018,goal.y,ease(1.34,1.96,t)),mix(z,goal.z,settle));
      camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld,0);
      const dx=Math.tanh(offset.subVectors(eye.pos,origin).dot(right)*.88)*(1-settle);
      const pulse=still?1:.94+.055*Math.sin(clock*2.8)+.035*Math.sin(clock*10);
      projected.copy(origin).project(camera);
      // No volver a subir la textura a la GPU si la torre está fuera de plano.
      if(Math.abs(projected.x)<1.32 && Math.abs(projected.y)<1.32 && projected.z<1 &&
        (last===-Infinity || Math.abs(dx-lastX)>.07 || (!still && clock-last>=1/24))){
        ctx.clearRect(0,0,192,128);
        window.dibujarOjoAtlas(ctx,clock*1000,pulse,center,90,dx);
        tex.needsUpdate=true;
        last=clock;lastX=dx;
      }
      iris.scale.set(1.28,.94,1);
      iris.material.opacity=clamp(eye.halo.material.opacity*4);
      eye.halo.material.opacity*=1.35;
      eye.light.position.copy(origin).addScaledVector(right,dx*.082);
      eye.light.target.position.copy(eye.pos);
      eye.light.angle=Math.atan(.9*eye.r/eye.light.position.distanceTo(eye.pos));
      eye.g.visible=true;
      eye.k=1;
      if(!fixed || settle<1)coneShape(eye.pos,eye.r*.97,1,eye.light.position);
      fixed=settle===1;
      eye.pool.position.copy(eye.pos);
      eye.pool.scale.setScalar(eye.r*1.13);
      eye.pm.opacity=.42*pulse;
      eye.cm.uniforms.uT.value=clock;
      eye.cm.uniforms.uA.value=mix(.43,.3,settle)*pulse;
      eye.light.intensity=mix(1.18,.45,settle)*pulse;
    };
  }

  function sequence({camera,controls,homeCam,ocean,sun,hemi,hexGroups,tokens,
      portGroups,robber,shadowHex,morgul,eye,fxG,flock,coneShape}) {
    const sea=tide(ocean), rotor=sails(), gaze=watch(eye,camera,coneShape);
    if(flock)flock.mesh.material.transparent=true;
    prepareRelief();
    shadowHex.updateMorphTargets();
    const end=robber.position.clone(), axis=new T.Vector3(0,1,0);
    const key=sun.intensity, fill=hemi.intensity;
    const tiles=hexGroups.map((g,i)=>{
      const h=g.userData.relief;
      const layers=h.children.slice();
      for(const m of layers)m.updateMorphTargets();
      const r=Math.hypot(g.position.x,g.position.z);
      const bearing=Math.atan2(g.position.z,g.position.x);
      const wind=terrain[i]==='fields' && rotor ? rotor.clone() : null;
      if(wind)h.add(wind);
      const lift=.48+.31*r+.075*Math.sin(bearing*3+i*1.6);
      const birth=terrain[i]==='desert'?3.19:1.55+.33*r+.12*Math.sin(i*3);
      return {g,layers,lift,birth,wind,tk:tokens[i],arrival:4.7+.13*r+.06*Math.sin(i)};
    });
    const spark=morgul.g.children.find(o=>o.isSprite);
    const ships=portGroups.map(group=>{
      const boat=group.children.find(o=>o.isGroup);
      const label=group.children.find(o=>o.isSprite);
      return {group,boat,label,x:boat.position.x,z:boat.position.z};
    });
    const home=new T.Vector3();
    let lastTime=0, idleTime=0;
    let released=false;
    controls.enabled=false;
    function frame(t) {
      if(released && t===duration)return;
      const pitch=ease(.28,4.92,t), pull=ease(1.88,5.95,t);
      const turn=-.61*(1-ease(.5,5.47,t));
      const target=ease(.12,1.49,t);
      home.copy(homeCam());
      controls.target.set(-.86*(1-target),mix(2.62,0,target),mix(-6.3,.3,target));
      camera.position.set(0,mix(.68,4.55,pitch),mix(5.8,5.05,pitch))
        .applyAxisAngle(axis,turn).lerp(home,pull);
      camera.lookAt(controls.target);
      controls.enabled=released=t===duration;
    }
    return (dt,fine,clock)=>{
      if(playing){
        time=Math.min(duration,Math.max(0,performance.now()-start)*speed/1000);
        if(time===duration){ playing=false; stopAudio(); }
        display();
      }
      const t=time, after=t===duration;
      if(!after)idleTime=0;else idleTime+=dt;
      frame(t);
      sea(t);
      const eclipse=ease(3.91,4.46,t)*(1-ease(4.62,5.65,t));
      sun.intensity=key*(.26+.74*ease(.62,3.5,t))*(1-.38*eclipse);
      hemi.intensity=fill*(.52+.48*ease(.7,3.32,t));
      fxG.visible=after;
      for(const tile of tiles){
        const {g,tk,lift,birth,wind,arrival}=tile;
        const rise=ease(lift,lift+1.12,t);
        g.visible=rise>0;
        g.position.y=-.45*(1-rise);
        const life=clamp((t-birth)/1.21);
        grow(tile,life);
        if(wind){
          const open=ease(.6,.95,life);
          wind.visible=open>0;
          wind.scale.setScalar(Math.max(.001,open));
          wind.rotation.z=-1.3*Math.max(0,t+idleTime-birth-.73);
        }
        if(tk){
          const show=ease(arrival,arrival+.46,t);
          tk.visible=show>0;
          tk.position.y=tk.userData.rest+.27*(1-show);
          tk.rotation.y=Math.PI/2-.63*(1-show);
          tk.scale.setScalar(Math.max(.001,show));
          tk.material[1].emissive.setRGB(.63,.36,.10);
          tk.material[1].emissiveIntensity=.64*Math.sin(show*Math.PI);
        }
      }
      ships.forEach(({group,boat,label,x,z},i)=>{
        const arrival=ease(3.21+i*.046,4.41+i*.046,t);
        group.visible=arrival>0;
        group.position.y=-.22*(1-ease(0,.54,arrival));
        const approach=1+.38*(1-arrival);
        boat.position.x=x*approach;boat.position.z=z*approach;
        boat.scale.setScalar(Math.max(.001,ease(0,.4,arrival)));
        label.material.opacity=ease(5.25,5.88,t);
      });
      const ignite=ease(3.88,4.51,t);
      spark.visible=ignite>0;
      spark.material.opacity*=ignite;
      for(const m of morgul.beams)m.scale.setScalar(Math.max(.0001,ignite));
      if(morgul.u)morgul.u.uF.value=.9*eclipse;
      gaze(t,clock);
      const flight=ease(4.05,5.39,t);
      robber.visible=flight>0;
      if(!after){
        robber.position.copy(end);
        robber.position.x+=-2.7*(1-flight)+.5*Math.sin(Math.PI*flight);
        robber.position.y+=2.6*(1-flight)+1.2*Math.sin(Math.PI*flight);
        robber.position.z+=-3.1*(1-flight)+.78*Math.sin(Math.PI*flight);
        robber.rotation.set(0,-1.7*(1-flight),-.27*Math.sin(2*Math.PI*flight));
        robber.scale.setScalar(.05+.95*ease(0,.3,flight));
      }else{
        robber.position.x=end.x;robber.position.z=end.z;
        robber.rotation.set(0,0,0);robber.scale.setScalar(1);
      }
      shadowHex.visible=flight>.8;
      shadowHex.material.opacity=.34*ease(.8,1,flight);
      const grazing=ease(3.82,4.15,t);
      if(flock){
        flock.update(t+idleTime,fine,grazing>0,!after || lastTime!==t);
        lastTime=t;
        flock.mesh.visible=grazing>0;
        flock.mesh.material.opacity=grazing;
      }
    };
  }

  // Banda breve y original. Renderizarla una vez permite saltar, pausar
  // y cambiar la velocidad sin encadenar temporizadores de sonido.
  let context, track, source, start;
  function score(){
    const rate=24000;
    const c=new OfflineAudioContext(1,rate*duration,rate);
    function voice(node,at,peak,end,volume){
      const gain=c.createGain();
      gain.gain.setValueAtTime(0,at);
      gain.gain.linearRampToValueAtTime(volume,peak);
      gain.gain.exponentialRampToValueAtTime(.00001,end);
      node.connect(gain);gain.connect(c.destination);
    }
    function note(hz,at,attack,end,vol,to=hz){
      const o=c.createOscillator();
      o.frequency.setValueAtTime(hz,at);
      o.frequency.exponentialRampToValueAtTime(to,end);
      voice(o,at,at+attack,end,vol);o.start(at);o.stop(end);
    }
    note(55,0,1.31,5.5,.18,73.42);
    note(110,0,.93,3.8,.07,110);
    [146.83,220,293.66,369.99,440,554.36].forEach((hz,i)=>{
      const at=.81+i*.34;
      note(hz,at,.32,Math.min(5.96,at+3.45),.072);
      note(hz*2.002,at,.07,at+1.86,.02);
    });
    note(98,3.72,.55,5.86,.105,49);
    note(587.33,4.78,.023,6,.046);
    note(880,5.08,.015,6,.021);
    const noise=c.createBuffer(1,rate*6,rate), samples=noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    for(const [at,peak,end,freq,gain] of [[0,1.6,4.2,470,.31],[3.85,4.63,5.65,1200,.12]]){
      const src=c.createBufferSource(),filter=c.createBiquadFilter();
      src.buffer=noise;filter.type='lowpass';filter.frequency.value=freq;
      src.connect(filter);voice(filter,at,peak,end,gain);src.start(at);src.stop(end);
    }
    return c.startRendering();
  }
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
