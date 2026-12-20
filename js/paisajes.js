// Estudio independiente de terrenos. Todas las medidas en radios de loseta.
(() => {
'use strict';
const T=THREE, scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,40);
// El atlas usa Three r147. Las paletas y las luces hexadecimales se definen en sRGB.
T.ColorManagement.legacyMode=false;
// Alternate projection for browsers without WebGL. Cache world-space faces.
function software(){
  const domElement=document.createElement('canvas'),ctx=domElement.getContext('2d');
  const faces=[],light=new T.Vector3(-4,4,3).normalize(),mv=new T.Matrix4();
  function collect(mesh,matrix,tint){
    const g=mesh.geometry,p=g.attributes.position,c=g.attributes.color;
    const points=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(matrix));
    let root=mesh;
    while(root.parent&&root.parent!==scene)root=root.parent;
    for(let i=0;i<(g.index?g.index.count:p.count);i+=3){
      const k=j=>g.index?g.index.getX(i+j):i+j;
      const a=points[k(0)],b=points[k(1)],d=points[k(2)];
      const normal=new T.Triangle(a,b,d).getNormal(new T.Vector3());
      const rgb=c?new T.Color().fromBufferAttribute(c,k(0)):tint.clone();
      if(!mesh.material.isMeshBasicMaterial)rgb.multiplyScalar(.26+.84*max(0,normal.dot(light))+.105*normal.y);
      const color=rgb.getHex();
      faces.push({root,a,b,d,normal,color:0xff000000|((color&255)<<16)|(color&65280)|(color>>16)});
    }
  }
  function cache(){
    scene.updateMatrixWorld();
    scene.traverse(m=>{
      if(!m.isMesh||badges.includes(m))return;
      if(!m.isInstancedMesh)return collect(m,m.matrixWorld,m.material.color);
      for(let j=0;j<m.count;j++){
        const color=new T.Color(),matrix=new T.Matrix4();
        m.getMatrixAt(j,matrix);m.getColorAt(j,color);
        collect(m,matrix,color);
      }
    });
  }
  function render(){
    if(!faces.length)cache();
    camera.updateMatrixWorld();
    mv.copy(camera.matrixWorldInverse);
    const e=mv.elements,s=innerHeight/span;
    const X=p=>innerWidth/2+s*(p.x*e[0]+p.y*e[4]+p.z*e[8]+e[12]);
    const Y=p=>innerHeight/2-s*(p.x*e[1]+p.y*e[5]+p.z*e[9]+e[13]);
    const depth=p=>p.x*e[2]+p.y*e[6]+p.z*e[10];
    // Z-buffer para evitar que las caras largas oculten puertas, ventanas y almenas.
    const W=domElement.width,H=domElement.height;
    const frame=ctx.createImageData(W,H),pixels=new Uint32Array(frame.data.buffer);
    const depths=new Float32Array(W*H).fill(-Infinity);
    for(const f of faces){
      if(!f.root.visible||depth(f.normal)<=0)continue;
      const {a,b,d}=f,ax=X(a),ay=Y(a),bx=X(b),by=Y(b),dx=X(d),dy=Y(d);
      const l=max(0,Math.ceil(min(ax,bx,dx))),r=min(W-1,Math.floor(max(ax,bx,dx)));
      const top=max(0,Math.ceil(min(ay,by,dy))),bottom=min(H-1,Math.floor(max(ay,by,dy)));
      if(l>r||top>bottom)continue;
      const ux=bx-ax,uy=by-ay,vx=dx-ax,vy=dy-ay,det=ux*vy-uy*vx;
      if(abs(det)<1e-8)continue;
      const za=depth(a),du=depth(b)-za,dv=depth(d)-za;
      for(let y=top;y<=bottom;y++)for(let x=l;x<=r;x++){
        const u=((x-ax)*vy-(y-ay)*vx)/det,v=((y-ay)*ux-(x-ax)*uy)/det;
        if(u<0||v<0||u+v>1)continue;
        const z=za+u*du+v*dv,k=y*W+x;
        if(z>depths[k]){depths[k]=z;pixels[k]=f.color}
      }
    }
    ctx.putImageData(frame,0,0);
    ctx.globalCompositeOperation='lighter';
    for(const {sprite} of vapour){
      if(!sprite.parent.visible)continue;
      const x=X(sprite.position),y=Y(sprite.position),r=s*sprite.scale.x*.5;
      if(depths[Math.round(y)*W+Math.round(x)]>depth(sprite.position)+.15)continue;
      const grad=ctx.createRadialGradient(x,y,0,x,y,r);
      grad.addColorStop(0,sprite.material.color.getStyle());grad.addColorStop(1,'transparent');
      ctx.globalAlpha=sprite.material.opacity*.76;ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,2*r,2*r);
    }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
    for(const m of badges)if(m.visible&&m.parent.visible){
      ctx.drawImage(m.material[1].map.image,X(m.position)-.21*s,Y(m.position)-.21*s,.42*s,.42*s);
    }
  }
  return {domElement,render,shadowMap:{},setPixelRatio(){},setSize(w,h){domElement.width=w;domElement.height=h},simple:true};
}
let renderer;
try{renderer=new T.WebGLRenderer({alpha:true,antialias:true})}catch{renderer=software()}

const canvas=renderer.domElement;
document.querySelector('#stage').append(canvas);
renderer.outputEncoding=T.sRGBEncoding;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;
scene.add(new T.HemisphereLight(0xe0edf8,0x91857c,.48));
const sun=new T.DirectionalLight(0xffedce,1.02);
sun.position.set(-4,4,3);
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-2.7,right:2.7,bottom:-2.7,top:2.7,near:.1,far:12});
sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias=.004;
sun.shadow.bias=-.00015;
scene.add(sun);
const rim=new T.DirectionalLight(0xbdeaff,.37);
rim.position.set(1,2,-4);
scene.add(rim);
const tau=2*Math.PI,{sin,cos,abs,max,min,hypot}=Math;
const watch=new URLSearchParams(location.search).get('ojo')==='1';
const original=!watch&&new URLSearchParams(location.search).get('atlas')==='1';
const {centers,flock,badges,landscapes,vapour,animateHaze}=Terrenos.atlas(scene,original);
renderer.shadowMap.needsUpdate=true;
const numbers=document.querySelector('#nums');
let dirty=true,focus=0,az=0,el=.82,zoom=1,cx=0,cz=0,span=4;
if(!original){
  focus=!watch&&innerWidth<innerHeight?1:0;el=focus?.619:.548;
  document.querySelector("nav").innerHTML='<button>Minas Morgul</button><button>La Comarca</button><button>Comparar</button>';
  document.querySelector('#other').textContent='Primer atlas';
  document.querySelector('#other').href='?atlas=1';
  numbers.textContent='8';
}
numbers.onclick=()=>{
  badges.forEach(b=>b.visible=!b.visible);
  numbers.setAttribute('aria-pressed',badges[0].visible);
  dirty=renderer.shadowMap.needsUpdate=true;
};
function resize(){
  renderer.setPixelRatio(min(devicePixelRatio,2));
  renderer.setSize(innerWidth,innerHeight);
  dirty=true;
}
window.addEventListener('resize',resize);resize();
const buttons=[...document.querySelectorAll('nav button')];
if(!original)buttons.unshift(buttons.pop());
function select(){
  if(!original){
    landscapes.forEach((g,i)=>g.visible=!focus||focus===i+1);
    document.querySelector('h1').textContent=['Dos tierras','Minas Morgul','La Comarca'][focus];
    numbers.hidden=focus===1;
    renderer.shadowMap.needsUpdate=true;
  }
  buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',i===focus));
}
select();
buttons.forEach((b,i)=>b.onclick=()=>{
  focus=i;zoom=1;az=0;el=i?.64:.82;dirty=true;
  if(!original)el=i===1?.619:i===2?.49:.548;
  select();
});
const fingers=new Map();
function distance(){
  const [a,b]=fingers.values();return hypot(a.clientX-b.clientX,a.clientY-b.clientY);
}
function scale(k){zoom=max(.65,min(3.6,zoom*k));dirty=true}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e)};
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>fingers.delete(e.pointerId);
canvas.onpointermove=e=>{
  const last=fingers.get(e.pointerId);if(!last)return;
  const d=fingers.size===2?distance():0;
  fingers.set(e.pointerId,e);
  if(d)scale(distance()/d);
  if(fingers.size===1){
    az-=(e.clientX-last.clientX)*.009;
    el=max(.22,min(1.565,el+(e.clientY-last.clientY)*.008));
  }
  dirty=true;
};
canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001))};
const reduced=renderer.simple||matchMedia('(prefers-reduced-motion: reduce)').matches;
let lastFrame=0;
if(watch){
  // La cámara de la prueba queda fija mientras la mirada se arrastra.
  canvas.onpointermove=canvas.onpointerup=canvas.onpointerdown=canvas.onwheel=null;
  window.iniciarMirada({T,scene,camera,renderer,canvas,centers,animateHaze,flock,
    setSpan(value){span=value}});
  return;
}
function draw(t){
  requestAnimationFrame(draw);
  if(document.hidden||(!dirty&&(reduced||t-lastFrame<32)))return;
  lastFrame=t;
  const [x,z]=centers[focus],ratio=innerWidth/innerHeight;
  const goal=(original?max((focus?2.36:4.15)/ratio,focus?3.15:5.25):
    max((focus?2.11:4.16)/ratio,innerHeight<550?2.74:3.08))/zoom;
  const smooth=reduced||!original?1:.21;
  cx+=(x-cx)*smooth;cz+=(z-cz)*smooth;span+=(goal-span)*smooth;
  dirty=abs(cx-x)+abs(cz-z)+abs(goal-span)>.001;
  const y=original?(focus===2?.35:focus?.19:.16):(focus===2?.21:.286);
  camera.position.set(cx+10*sin(az)*cos(el),y+10*sin(el),cz+10*cos(az)*cos(el));
  camera.lookAt(cx,y,cz);
  Object.assign(camera,{top:span/2,bottom:-span/2,left:-span*ratio/2,right:span*ratio/2});
  camera.updateProjectionMatrix();
  if(!reduced)flock.forEach((head,i)=>head.rotation.z=-.1-.92*max(0,sin(t*.0016+i*2.7)));
  animateHaze(reduced?0:t);
  renderer.render(scene,camera);
}
draw(0);
})();
