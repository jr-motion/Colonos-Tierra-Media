'use strict';
// El atlas y la entrada usan la misma pupila, incluidos los filamentos del iris.
// El radio y el desplazamiento se expresan en las coordenadas del lienzo.
window.dibujarOjoAtlas=function(g,t,pulse,A,r,dx){
  g.save();
  g.translate(A.x,A.y);
  g.scale(r,r);
  g.beginPath();g.moveTo(-1,0);
  g.bezierCurveTo(-.39,-.656,.39,-.656,1,0);
  g.bezierCurveTo(.39,.653,-.39,.653,-1,0);g.closePath();
  g.clip();
  g.translate(.137*dx,.034);
  const fire=g.createRadialGradient(0,0,.01,0,0,.93);
  for(const [f,c] of [[0,'#ffb229'],[.15,'#fff09a'],[.24,'#ffad18'],[.46,'#ff5206'],[.74,'#b12207'],[1,'#5c0b04']])fire.addColorStop(f,c);
  g.fillStyle=fire;g.fillRect(-2,-1,4,2);
  g.globalCompositeOperation='lighter';
  for(let i=0;i<115;i++){
    const a=i*2.39996;
    const d=.29+.21*Math.sin(i*134+t*.004)+.38*Math.abs(Math.cos(i*25));
    g.strokeStyle=i%3?'#ff7b2244':'#ffce5466';g.lineWidth=.009+.012*(i%4);
    g.beginPath();g.moveTo(.08*Math.cos(a),.18*Math.sin(a));
    g.quadraticCurveTo(.29*Math.cos(a+.1),.31*Math.sin(a+.1),d*Math.cos(a),d*.69*Math.sin(a));g.stroke();
  }
  g.globalCompositeOperation='source-over';g.rotate(.092*dx);
  g.beginPath();g.moveTo(0,-.489);g.quadraticCurveTo(.183*pulse,0,0,.444);g.quadraticCurveTo(-.183*pulse,0,0,-.489);
  g.fillStyle='#160503';g.fill();g.restore();
};

// Escena de prueba de la mirada. No importa ni modifica el estado de una partida.
window.iniciarMirada=function({T,scene,camera,renderer,canvas,centers,animateHaze,flock,setSpan}){
  const $=s=>document.querySelector(s),tau=Math.PI*2;
  const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.body.classList.add('watch');
  $('h1').textContent='Barad-dûr';
  $('small').textContent='LA MIRADA DEL OJO';
  $('#other').href='?';$('#other').textContent='Atlas';
  $('footer').innerHTML=`<nav id="switch" aria-label="Vista de la torre">
    <button aria-pressed="false">Torre completa</button><button aria-pressed="true">Solo la cima</button>
    </nav><p id="help" aria-live="polite"></p>
    <button id="send" disabled>Enviar al Nazgûl</button>`;
  const send=$('#send'),help=$('#help'),modes=[...$('#switch').children];
  function layer(id){
    const c=document.createElement('canvas');c.id=id;
    document.body.insertBefore(c,id==='sky'?$('#stage'):$('header'));
    return c.getContext('2d');
  }
  const sky=layer('sky'),fx=layer('beam');
  const models=['barad-dur','54d56d7e6d299437296c8cf723be1087','nazgul'];
  const names=['','Minas Morgul','La Comarca'];
  let W,H,unit,ground,origin,towerH,short;
  let mode=1,here=1,selected=0,drag=null,flight=null,aim=null,glide=null,ready=false;
  let last=-Infinity,redo=true,baseDirty=true;
  const pictures=[],objects=[];
  const light=new T.SpotLight(0xff9a47,1.6,0,.24,1,1);
  scene.add(light,light.target);
  const target=i=>({x:W*.5+centers[i][0]*unit,y:ground-unit*.085});
  function layout(){
    W=innerWidth;H=innerHeight;short=H<=560;
    unit=Math.min(W/4.04,H*(short?.212:.238));
    ground=H*(short?.569:.625);
    const anchor=short?.173:.227;
    origin={x:W*.5,y:H*anchor};
    towerH=(ground-origin.y)/.98;
    for(const g of [sky,fx]){
      const d=Math.min(devicePixelRatio,2);
      g.canvas.width=Math.round(W*d);g.canvas.height=Math.round(H*d);
      g.setTransform(d,0,0,d,0,0);
    }
    const el=.556,y=(ground-H/2)/unit/Math.cos(el);
    setSpan(H/unit);
    camera.position.set(0,y+10*Math.sin(el),10*Math.cos(el));
    camera.lookAt(0,y,0);
    Object.assign(camera,{top:H/(2*unit),bottom:-H/(2*unit),left:-W/(2*unit),right:W/(2*unit)});
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    drag=null;glide=null;aim=target(selected||here);
    paintSky();baseDirty=redo=true;
  }
  function bloom(g,x,y,r,color,strength){
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,color);grad.addColorStop(1,'transparent');
    g.save();g.globalCompositeOperation='lighter';g.globalAlpha=strength;
    g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r);g.restore();
  }
  function paintSky(){
    let seed=4923;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    sky.clearRect(0,0,W,H);
    bloom(sky,origin.x,origin.y,towerH*.7,'#a43f17',.57);
    for(let i=0;i<165;i++){
      const x=random()*W,y=H*(.195+.343*random()),r=(.02+.11*random())*H;
      const grad=sky.createRadialGradient(x,y,0,x,y,r);
      grad.addColorStop(0,i%5?'#0c0a10a6':'#b4492424');grad.addColorStop(1,'transparent');
      sky.fillStyle=grad;sky.fillRect(x-r,y-r,2*r,2*r);
    }
    // Siluetas de las sierras detrás de los dos terrenos.
    for(let k=0;k<3;k++){
      sky.beginPath();sky.moveTo(0,H*.7);
      let h=.43;
      for(let x=0;x<W+12;x+=6){
        h=.82*h+.18*(.38+.2*random());
        const peak=Math.abs(Math.sin(x/H*16+k)*Math.sin(x/H*7+k));
        sky.lineTo(x,H*(h+.044*k-.123*peak));
      }
      sky.lineTo(W,H*.73);sky.lineTo(0,H*.73);
      const fade=sky.createLinearGradient(0,.35*H,0,.71*H);
      fade.addColorStop(0,['#44231f','#22191a','#0d0e13'][k]);fade.addColorStop(1,'#0b101400');
      sky.fillStyle=fade;sky.fill();
    }
    const picture=pictures[mode];
    if(picture){
      const size=towerH*(mode?1.64:1);
      const off=mode?.094:.134;
      const y=origin.y-size*off;
      const tmp=document.createElement('canvas');tmp.width=tmp.height=picture.width;
      const g=tmp.getContext('2d');
      g.drawImage(picture,0,0);g.globalCompositeOperation='destination-in';
      const fade=g.createLinearGradient(0,0,0,tmp.height);
      fade.addColorStop(0,'black');fade.addColorStop(mode?.17:.61,'black');
      fade.addColorStop(mode?.39:.982,'transparent');
      g.fillStyle=fade;g.fillRect(0,0,tmp.width,tmp.height);
      sky.drawImage(tmp,origin.x-size*.5,y,size,size);
    }
    for(let i=0;i<155;i++){
      const x=random()*W,y=H*(.1+.5*random());
      sky.fillStyle=i%4?'#ff8b493b':'#ffc566a5';
      sky.fillRect(x,y,random()*1.8,.7+random()*1.6);
    }
  }
  // Vista ortográfica de los GLB del proyecto. La cámara no gira al apuntar,
  // por lo que la torre se puede guardar en una capa estática a resolución alta.
  function projectModel(model,n){
    const size=n===2?256:1024;
    const result=document.createElement('canvas');result.width=result.height=size;
    const ctx=result.getContext('2d'),out=ctx.createImageData(size,size);
    const depth=new Float32Array(size*size).fill(-Infinity);
    model.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(model),center=box.getCenter(new T.Vector3());
    const scale=(size-2)/box.getSize(new T.Vector3()).y;
    const sun=new T.Vector3(-.6,.68,.38).normalize();
    model.traverse(m=>{
      if(!m.isMesh)return;
      const {position,uv,normal}=m.geometry.attributes,idx=m.geometry.index;
      const tex=m.material.map,im=tex.image;
      const src=document.createElement('canvas');src.width=im.width;src.height=im.height;
      const g=src.getContext('2d');g.drawImage(im,0,0);
      const rgb=g.getImageData(0,0,im.width,im.height).data;
      const points=Array.from({length:position.count},(_,i)=>{
        const v=new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(m.matrixWorld).sub(center).multiplyScalar(scale);
        const dir=new T.Vector3().fromBufferAttribute(normal,i).transformDirection(m.matrixWorld);
        const st=new T.Vector2().fromBufferAttribute(uv,i);tex.transformUv(st);
        return {x:v.x+size/2,y:size/2-v.y,z:v.z,u:st.x*(im.width-1),v:st.y*(im.height-1),
          l:.56+.68*Math.max(0,dir.dot(sun))+.27*Math.pow(1-Math.abs(dir.z),2)};
      });
      for(let i=0;i<(idx?idx.count:position.count);i+=3){
        const [a,b,c]=[0,1,2].map(j=>points[idx?idx.getX(i+j):i+j]);
        const ux=b.x-a.x,uy=b.y-a.y,vx=c.x-a.x,vy=c.y-a.y,det=ux*vy-uy*vx;
        if(Math.abs(det)<1e-8)continue;
        const l=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x))),r=Math.min(size-1,Math.floor(Math.max(a.x,b.x,c.x)));
        const t=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y))),d=Math.min(size-1,Math.floor(Math.max(a.y,b.y,c.y)));
        for(let y=t;y<=d;y++)for(let x=l;x<=r;x++){
          const u=((x-a.x)*vy-(y-a.y)*vx)/det,v=((y-a.y)*ux-(x-a.x)*uy)/det,w=1-u-v;
          if(u<0||v<0||w<0)continue;
          const k=y*size+x,z=w*a.z+u*b.z+v*c.z;if(z<depth[k])continue;
          depth[k]=z;
          const f=4*(Math.round(w*a.v+u*b.v+v*c.v)*im.width+Math.round(w*a.u+u*b.u+v*c.u));
          const gain=w*a.l+u*b.l+v*c.l;
          for(let j=0;j<3;j++)out.data[k*4+j]=rgb[f+j]*gain;
          out.data[k*4+3]=255;
        }
      }
    });
    ctx.putImageData(out,0,0);return result;
  }
  function instructions(){
    send.disabled=!ready||!!flight||!selected||!!drag;
    help.textContent=!ready?'Despertando el Ojo…':flight?'El Nazgûl vuela hacia '+names[flight.to]:
      selected?'Destino · '+names[selected]:'Arrastra la luz o toca '+names[3-here];
    send.textContent=flight?'En vuelo…':'Enviar al Nazgûl';
  }
  function moveTo(i){
    selected=i===here?0:i;
    glide={from:{...aim},to:target(i),start:performance.now()};
    instructions();redo=true;
  }
  function valid(p){
    for(const i of [1,2]){
      const q=target(i);
      if(Math.hypot((q.x-p.x)/unit,(q.y-p.y)/(unit*.94))<1.01)return i;
    }
    return 0;
  }
  canvas.onpointerdown=e=>{
    if(!ready||flight||!e.isPrimary||e.button!==0)return;
    const point={x:e.clientX,y:e.clientY};
    if(!valid(point)&&Math.hypot(point.x-origin.x,point.y-origin.y)>Math.max(32,towerH*.135))return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:point.x,y:point.y,active:false};
    glide=null;instructions();
  };
  canvas.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5&&!drag.active)return;
    drag.active=true;
    aim={x:Math.min(W,Math.max(0,e.clientX)),y:Math.max(ground-unit,Math.min(ground+.5*unit,e.clientY))};
    redo=true;
  };
  function finish(e){
    if(!drag||drag.id!==e.pointerId)return;
    drag=null;
    const i=e.type==='pointerup'?valid({x:e.clientX,y:e.clientY}):0;
    moveTo(i||selected||here);
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=finish;
  canvas.onwheel=null;
  function switchMode(i){
    mode=i;modes.forEach((b,k)=>b.setAttribute('aria-pressed',i===k));
    paintSky();redo=true;
  }
  modes.forEach((b,i)=>b.onclick=()=>switchMode(i));
  send.onclick=()=>{
    if(!selected||flight||drag)return;
    flight={from:here,to:selected,start:performance.now()};
    aim=target(selected);glide=null;instructions();redo=true;
  };
  addEventListener('keydown',e=>{
    if(!ready||drag||flight)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight')moveTo(e.key==='ArrowLeft'?1:2);
  });
  const mix=(a,b,f)=>({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f});
  // La abertura visible del Ojo está a distinta altura en los dos modelos.
  function gaze(){
    const dx=Math.max(-1,Math.min(1,(aim.x-origin.x)/unit));
    const r=towerH*(mode?.135:.107);
    return {x:origin.x+dx*r*.137,y:origin.y+.034*r,r,dx};
  }
  function drawBeam(t){
    const g=fx,A=gaze(),B=aim;
    g.clearRect(0,0,W,H);g.save();
    const pulse=.94+.055*Math.sin(t*.0028)+.035*Math.sin(t*.01);
    const r=unit*.69,ry=r*.49;
    const L=Math.hypot(A.x-B.x,A.y-B.y);
    const angle=Math.atan2(B.y-A.y,B.x-A.x);
    g.globalCompositeOperation='lighter';
    const width=Math.atan2(Math.hypot(r*Math.sin(angle),ry*Math.cos(angle)),L);
    const skew=(ry*ry-r*r)*Math.sin(angle)*Math.cos(angle)/(L*Math.tan(width));
    g.save();g.translate(A.x,A.y);g.rotate(angle);
    // Disolver el cono antes de que su borde toque el terreno.
    const grad=g.createLinearGradient(0,0,L,0);
    grad.addColorStop(0,'#ffb35a');
    grad.addColorStop(Math.max(.45,Math.min(.83,1-1.6*ry/L)),'#ff762a');
    grad.addColorStop(1,'#ff762a00');
    g.fillStyle=grad;
    for(let i=0;i<17;i++){
      const radius=width*(1-i/17),w=Math.tan(radius)*L;
      g.globalAlpha=pulse*(i<4?.019:.037)*(drag?1.35:1);
      g.beginPath();g.moveTo(0,-1);g.lineTo(L-skew*w/(L*Math.tan(width)),-w);
      g.quadraticCurveTo(L+ry*(1-i/17),0,L+skew*w/(L*Math.tan(width)),w);g.lineTo(0,1);g.fill();
    }
    g.restore();
    g.translate(B.x,B.y);g.scale(1,.51);
    const spread=r*1.22;
    const pool=g.createRadialGradient(0,0,0,0,0,spread);
    pool.addColorStop(0,'#ffb45965');pool.addColorStop(.28,'#ff983e4a');
    pool.addColorStop(.58,'#ff772623');pool.addColorStop(.82,'#ff712008');
    pool.addColorStop(1,'#ff712000');
    g.globalAlpha=pulse*(drag||selected?1:.66);
    g.fillStyle=pool;g.fillRect(-spread,-spread,spread*2,spread*2);g.restore();
    const ring=drag?.active?valid(aim):selected;
    if(ring&&ring!==here){
      const q=target(ring);
      g.save();g.strokeStyle='#ffdc8d';g.lineWidth=1.7;g.shadowColor='#ea7100';g.shadowBlur=6;
      g.beginPath();
      for(let j=0;j<6;j++)g.lineTo(q.x+unit*Math.sin(tau*j/6),ground+unit*.528*Math.cos(tau*j/6));
      g.closePath();g.stroke();g.restore();
    }
    for(let i=0;i<42;i++){
      const f=(t*.00011+i*.618)%1;
      const pos=mix(A,B,f);
      g.fillStyle='rgba(255,154,73,'+(.56*Math.sin(f*Math.PI))+')';
      g.fillRect(pos.x+Math.sin(i*17+t*.0008)*r*f*.56,pos.y,1.35,1.35);
    }
    const size=towerH*(mode?1.64:1);
    bloom(g,A.x,A.y,size*.24,'#ff3200',.5*pulse);
    bloom(g,A.x,A.y,size*.116,'#ff6a0a',.65*pulse);
    if(pictures[mode])window.dibujarOjoAtlas(g,t,pulse,origin,A.r,A.dx);
  }
  function frame(t){
    requestAnimationFrame(frame);
    if(document.hidden||(!redo&&!flight&&!glide&&(!motion||t-last<32)))return;
    last=t;redo=false;
    if(glide){
      const f=motion?Math.min(1,Math.max(0,t-glide.start)/325):1;
      aim=mix(glide.from,glide.to,f*f*(3-2*f));if(f===1)glide=null;
    }
    const f=flight?(motion?Math.min(1,Math.max(0,t-flight.start)/1090):1):0;
    if(flight&&f===1){here=flight.to;selected=0;flight=null;instructions()}
    // La altura y la posición del vuelo se calculan en coordenadas del tablero.
    const dest=flight?flight.to:here,arc=flight?Math.sin(Math.PI*f):0;
    const loc=i=>({x:centers[i][0]+(i===1?.30:0),y:i===1?.465:.44});
    const p=mix(loc(here),loc(dest),f*f*(3-2*f));
    const point=new T.Vector3(p.x,(here===1?.106:.067)*(1-f)+(dest===1?.106:.067)*f+arc*.98,p.y);
    if(objects[2]&&!renderer.simple){
      const rider=objects[2];rider.position.copy(point);
      rider.rotation.y=.35+arc*(dest===2?1:-1);
      rider.rotation.z=arc*(dest===2?-.23:.23);
    }
    const X=(aim.x-W*.5)/unit,Z=(aim.y-ground)/(.528*unit);
    const depth=(ground-origin.y)/unit;
    light.position.set((gaze().x-W*.5)/unit,depth*.69,-depth*.785);
    light.target.position.set(X,.05,Z);
    light.angle=Math.atan(.69/light.position.distanceTo(light.target.position));
    if(!renderer.simple||baseDirty){
      animateHaze(motion?t:0);
      if(motion)flock.forEach((head,i)=>head.rotation.z=-.1-.92*Math.max(0,Math.sin(t*.0016+i*2.7)));
      renderer.render(scene,camera);baseDirty=false;
    }
    drawBeam(motion?t:0);
    if(renderer.simple&&pictures[2]){
      const s=.62*unit;
      fx.save();fx.fillStyle='rgba(0,0,0,'+(.58-.49*arc)+')';
      fx.beginPath();fx.ellipse(W*.5+p.x*unit,ground+(.528*p.y-.08)*unit,s*.33,s*.091,0,0,tau);fx.fill();fx.restore();
      fx.drawImage(pictures[2],W*.5+p.x*unit-s/2,ground+(.528*p.y-.85*point.y)*unit-s,s,s);
    }
    if(flight){
      const pos=point.project(camera);
      bloom(fx,(pos.x+1)*W/2,(1-pos.y)*H/2,unit*.39,'#ff641c',arc*.48);
    }
  }
  addEventListener('resize',()=>{layout();instructions()});
  layout();instructions();requestAnimationFrame(frame);
  async function load(){
    const loader=new T.GLTFLoader();
    await Promise.all(models.map(async (name,i)=>{
      const {scene:model}=await loader.loadAsync('assets/models/'+name+'.glb');
      if(i!==2||renderer.simple)pictures[i]=projectModel(model,i);
      if(i===2&&!renderer.simple){
        const group=new T.Group(),bounds=new T.Box3().setFromObject(model);
        const mid=bounds.getCenter(new T.Vector3());
        model.position.set(-mid.x,-bounds.min.y,-mid.z);
        group.scale.setScalar(.62/bounds.getSize(new T.Vector3()).y);
        model.traverse(o=>{if(o.isMesh){o.material.side=T.DoubleSide;o.material.metalness=0;o.castShadow=false}});
        group.add(model);scene.add(group);objects[i]=group;
      }
      if(i===mode)paintSky();
      redo=true;
    }));
    ready=true;instructions();redo=true;
  }
  load().catch(err=>{console.error(err);help.textContent='No se han podido cargar los modelos. Recarga la vista.'});
};
