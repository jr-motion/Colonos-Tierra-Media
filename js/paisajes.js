// Estudio independiente de terrenos. Todas las medidas en radios de loseta.
(() => {
'use strict';
const T=THREE, scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,40);
// Alternate projection for browsers without WebGL. Cache world-space faces.
function software(){
  const domElement=document.createElement('canvas'),ctx=domElement.getContext('2d');
  const faces=[],light=new T.Vector3(-3,5,2).normalize(),mv=new T.Matrix4();
  function collect(mesh,matrix,tint){
    const g=mesh.geometry,p=g.attributes.position,c=g.attributes.color;
    const points=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(matrix));
    for(let i=0;i<(g.index?g.index.count:p.count);i+=3){
      const k=j=>g.index?g.index.getX(i+j):i+j;
      const a=points[k(0)],b=points[k(1)],d=points[k(2)];
      const normal=new T.Triangle(a,b,d).getNormal(new T.Vector3());
      const rgb=c?new T.Color().fromBufferAttribute(c,k(0)):tint.clone();
      rgb.multiplyScalar(.47+.79*max(0,normal.dot(light))+.12*normal.y);
      faces.push({base:g===geometry.hex,a,b,d,normal,color:rgb.getStyle(),center:a.clone().add(b).add(d).multiplyScalar(1/3)});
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
    const visible=faces.filter(f=>depth(f.normal)>0);
    for(const f of visible)f.z=depth(f.center);
    visible.sort((a,b)=>Number(b.base)-Number(a.base)||a.z-b.z);
    ctx.clearRect(0,0,innerWidth,innerHeight);
    ctx.lineWidth=.55;
    for(const {a,b,d,color} of visible){
      ctx.beginPath();ctx.moveTo(X(a),Y(a));ctx.lineTo(X(b),Y(b));ctx.lineTo(X(d),Y(d));ctx.closePath();
      ctx.fillStyle=ctx.strokeStyle=color;ctx.fill();ctx.stroke();
    }
    for(const m of badges)if(m.visible){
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
scene.add(new T.HemisphereLight(0xfffaff,0x9593bb,1.02));
const sun=new T.DirectionalLight(0xffe6bf,1.65);
sun.position.set(-3,5,2);
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-2.7,right:2.7,bottom:-2.7,top:2.7,near:.1,far:12});
sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias=.004;
sun.shadow.bias=-.00015;
scene.add(sun);
const rim=new T.DirectionalLight(0xbdeaff,.72);
rim.position.set(1,2,-4);
scene.add(rim);
const tau=2*Math.PI,{sin,cos,abs,max,min,hypot}=Math;
let seed=712;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const pick=a=>a[Math.floor(rand()*a.length)];
const centers=[[0,0],[-.895,.775],[0,-.775],[.895,.775]];
const flock=[], badges=[], batches=new Map();
const geometry={
  rock:new T.DodecahedronGeometry(1), sphere:new T.IcosahedronGeometry(1,1),
  box:new T.BoxGeometry(), log:new T.CylinderGeometry(.8,1,1,7),
  pine:new T.ConeGeometry(1,1,9), hex:new T.CylinderGeometry(1,1,1,6)
};
const temp=new T.Object3D();
function part(type,x,y,z,w,h,d,color,angle=0,tilt=0){
  if(!batches.has(type)) batches.set(type,[]);
  temp.position.set(x,y,z);
  temp.rotation.set(0,angle,tilt,'YXZ');
  temp.scale.set(w,h,d);
  temp.updateMatrix();
  batches.get(type).push([temp.matrix.clone(),new T.Color(color)]);
}
function add(mesh){
  mesh.castShadow=mesh.receiveShadow=true;
  scene.add(mesh);
  return mesh;
}
function flush(){
  for(const [type,items] of batches){
    const mesh=add(new T.InstancedMesh(geometry[type],new T.MeshStandardMaterial({flatShading:true}),items.length));
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
  }
}
function token(x,z,n){
  const c=document.createElement('canvas');
  c.width=c.height=256;
  const ctx=c.getContext('2d');
  ctx.beginPath();ctx.arc(128,128,128,0,tau);ctx.clip();ctx.fillStyle='#ffe2a6';ctx.fillRect(0,0,256,256);
  ctx.strokeStyle='#8c5a27';ctx.lineWidth=5;
  ctx.beginPath();ctx.arc(128,128,115,0,tau);ctx.stroke();
  ctx.fillStyle=n===6||n===8?'#971f16':'#302515';
  ctx.textAlign='center';ctx.font='bold 146px Georgia';ctx.fillText(n,128,164);
  for(let i=0;i<(n===5?4:5);i++){
    ctx.beginPath();ctx.arc(128+(i-(n===5?1.5:2))*20,193,6,0,tau);ctx.fill();
  }
  const map=new T.CanvasTexture(c);map.encoding=T.sRGBEncoding;
  const gold=new T.MeshStandardMaterial({color:0xc6893d});
  const disc=add(new T.Mesh(new T.CylinderGeometry(.21,.22,.055,48),[gold,new T.MeshBasicMaterial({map}),gold]));
  disc.position.set(x,.114,z);disc.visible=false;badges.push(disc);
}
// Triangular lattice with shared edge heights and a recessed stream.
function tile(id){
  const [X,Z]=centers[id], mountain=id===2, forest=id===1;
  for(const [y,h,r,c] of [[-.17,.04,.98,0x37221c],[-.14,.022,1,0xd19a4d],[-.075,.115,.992,0x633f2c],[-.019,.025,1,0xf5c778],[-.004,.012,.984,0x463222]]){
    part('hex',X,y,Z,r,h,r,c);
  }
  const edge=(x,z)=>max(abs(x)/.8660254,abs(z)+abs(x)*.57735);
  const river=(x,z)=>abs(x-.23-.18*sin(5*z)-.08*z);
  function height(x,z){
    const fade=min(1,max(0,(.97-edge(x,z))*6));
    let y=.066+.022*sin(7*x+5*z)+.018*cos(9*z-2*x)+.009*sin(18*x+z*4);
    if(mountain){
      for(const [a,b,h,s] of [[-.14,-.38,1.04,1.95],[.34,-.24,.76,1.77],[-.5,.04,.59,1.6],[.51,.19,.4,1.55],[-.31,.41,.32,1.4]]){
        const dx=x-a,dz=z-b,t=Math.atan2(dz,dx);
        y=max(y,h-hypot(dx,dz)*s*(1+.17*sin(5*t+2*h)+.09*cos(9*t)));
      }
      y+=.034*sin(x*36+sin(25*z))+.024*cos(z*46+x*14);
    }
    if(forest)y=min(y,.01+max(0,river(x,z)-.069)*1.6);
    if(mountain)y=.07+(y-.07)*min(1,max(0,(hypot(x,z)-.225)*8));
    return fade*max(.007,y);
  }
  const vertices=[],colors=[],N=35,grid=new Map();
  function point(i,j){
    const k=i*200+j;
    if(!grid.has(k)){
      const inner=max(abs(i),abs(j),abs(i+j))<N;
      const jitter=()=>inner?(rand()-.5)*.014:0;
      const x=.967*.8660254*i/N+jitter(),z=.967*(j+i/2)/N+jitter();
      grid.set(k,[x,height(x,z),z]);
    }
    return grid.get(k);
  }
  function triangle(a,b,c){
    const [x,y,z]=a.map((v,k)=>(v+b[k]+c[k])/3);
    const noise=sin(x*14+cos(z*9))+cos(z*12+x*5)+rand()*.85;
    let color;
    if(mountain)color=y>.52+.13*sin(21*x+z*5)+rand()*.09?0xebf6ff:
      y<.102&&noise>0?0x717c51:noise<0?0x535665:noise>1.3?0x92867d:0x746e6c;
    else if(forest)color=river(x,z)<.075?pick([0x42c8cf,0x279caf,0x57d4cb]):river(x,z)<.11?0xb5a375:noise<0?0x45622d:0x738a37;
    else color=noise<-.4?0x82a43a:noise>1.4?0xb6cb59:0x99b941;
    const rgb=new T.Color(color).multiplyScalar(.82+rand()*.26);
    for(const [u,v,w] of [a,b,c]){vertices.push(X+u,v,Z+w);colors.push(rgb.r,rgb.g,rgb.b)}
  }
  for(let i=-N;i<N;i++)for(let j=-N;j<N;j++){
    if(i+j>=-N&&i+j<N)triangle(point(i,j),point(i,j+1),point(i+1,j));
    if(i+j>=-N-1&&i+j<N-1)triangle(point(i+1,j+1),point(i+1,j),point(i,j+1));
  }
  const land=new T.BufferGeometry();
  land.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  land.setAttribute('color',new T.Float32BufferAttribute(colors,3));land.computeVertexNormals();
  add(new T.Mesh(land,new T.MeshStandardMaterial({vertexColors:true})));
  token(X,Z,[0,6,5,8][id]);
  const trees=[];
  function tree(x,z,h){
    if(forest&&z>0&&abs(x)<.24)h*=.48;
    const y=height(x,z),a=X+x,b=Z+z;
    part('log',a,y+h*.23-.025,b,h*.049,h*.53,h*.049,0x5a321d);
    if(forest&&rand()<.19){
      const palette=pick([[0xbe6018,0xe89c1d,0xffcb37],[0x698828,0x95ac33,0xc0cf48]]);
      for(let j=0;j<6;j++)part('rock',a+.17*h*sin(j*2.5),y+h*(.56+.06*j),b+.16*h*cos(j*2.5),h*.235,h*.25,h*.22,palette[Math.floor(j/2)],j);
    }else{
      const tones=pick([[0x123830,0x195342,0x217052,0x41945f],[0x123b39,0x195858,0x267469,0x419478],[0x24451c,0x3e692c,0x54842d,0x75a43e]]);
      for(let j=0;j<4;j++){
        const w=h*(.265-.044*j);
        part('pine',a,y+h*(.36+j*.16),b,w,h*.4,w,tones[j],j+z);
      }
    }
  }
  for(let i=0;i<1200;i++){
    const x=rand()*1.8-.9,z=rand()*2-1;
    if(edge(x,z)>.9||hypot(x,z)<(forest?.34:.25))continue;
    const y=height(x,z);
    if(forest&&river(x,z)<.1)continue;
    if((forest&&abs(z-.31)<.09&&x>0&&x<.66))continue;
    if((forest||mountain&&y<.12||id===3&&z<-.44)&&trees.length<(forest?72:18)&&
       trees.every(([u,v])=>hypot(u-x,v-z)>.137)){
      trees.push([x,z]);tree(x,z,(forest?.18:.1)+rand()*(forest?.27:.17));
    }else if(rand()<.12){
      const w=.009+rand()*(mountain?.063:.029);
      part('rock',X+x,y,Z+z,w,w*.87,w*.8,pick([0x948977,0xb7afa4,0x625e53]),x);
    }else if(!mountain){
      const flower=rand()<.14;
      part('pine',X+x,y+.018,Z+z,.009,.047,.01,pick([0x67812b,0x99b83a,0xd4c357]),x,.3);
      if(flower)part('rock',X+x-.005,y+.041,Z+z,.012,.012,.012,pick([0xfffaf0,0xffc124,0xe06d35]));
    }
  }
  if(forest){
    for(let i=-5;i<=5;i++)part('box',X+.43+i*.039,.109-.001*i*i,Z+.31,.036,.025,.146,0xbd8040);
    for(const x of [.25,.61])for(const z of [.24,.38])part('log',X+x,.095,Z+z,.015,.15,.015,0x744126);
  }
  if(id===3){
    for(let i=0;i<=6;i++){
      const x=-.59+i*.15,z=-.35;
      part('box',X+x,.107,Z+z,.032,.2,.031,0x744121);
      if(i<6)for(const y of [.123,.178])part('box',X+x+.075,y,Z+z,.16,.022,.021,0xb8773c);
    }
    for(const [x,z,r] of [[-.49,-.13,1],[-.37,.28,2],[.39,.17,-1],[.12,.53,.45],[.5,-.13,2.8],[-.12,.64,2]]){
      sheep(X+x,height(x,z),Z+z,r);
    }
  }
}
function sheep(x,y,z,rotation){
  const body=new T.Group(),head=new T.Group();
  scene.add(body);body.position.set(x,y+.087,z);body.rotation.y=rotation;
  body.add(head);head.position.set(.079,.012,0);
  const dark=0x33262b;
  function bead(group,color,x,y,z,w,h,d){
    const obj=new T.Mesh(geometry.rock,new T.MeshStandardMaterial({color,flatShading:true}));
    obj.position.set(x,y,z);obj.scale.set(w,h,d);
    obj.castShadow=obj.receiveShadow=true;group.add(obj);
  }
  bead(body,0xfff7df,0,0,0,.104,.074,.071);
  bead(body,0xffefd0,-.099,.006,0,.025,.026,.027);
  bead(head,dark,.027,0,0,.047,.049,.043);
  bead(head,0xfff7df,.01,.036,0,.04,.027,.049);
  for(const s of [-1,1]){
    bead(head,dark,0,.013,s*.05,.017,.017,.031);
    for(const a of [-1,1])bead(body,dark,.053*a,-.064,s*.036,.015,.048,.016);
  }
  flock.push(head);
}
[1,2,3].forEach(tile);flush();
renderer.shadowMap.needsUpdate=true;
const numbers=document.querySelector('#nums');
let dirty=true,focus=0,az=0,el=.82,zoom=1,cx=0,cz=0,span=4;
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
buttons.forEach((b,i)=>b.onclick=()=>{
  focus=i;zoom=1;az=0;el=i?.64:.82;dirty=true;
  buttons.forEach(btn=>btn.setAttribute('aria-pressed',btn===b));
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
function draw(t){
  requestAnimationFrame(draw);
  if(document.hidden||(!dirty&&(reduced||t-lastFrame<63)))return;
  lastFrame=t;
  const [x,z]=centers[focus],ratio=innerWidth/innerHeight;
  const goal=max((focus?2.36:4.15)/ratio,focus?3.15:5.25)/zoom;
  const smooth=reduced?1:.21;
  cx+=(x-cx)*smooth;cz+=(z-cz)*smooth;span+=(goal-span)*smooth;
  dirty=abs(cx-x)+abs(cz-z)+abs(goal-span)>.001;
  const y=focus===2?.35:focus?.19:.16;
  camera.position.set(cx+10*sin(az)*cos(el),y+10*sin(el),cz+10*cos(az)*cos(el));
  camera.lookAt(cx,y,cz);
  Object.assign(camera,{top:span/2,bottom:-span/2,left:-span*ratio/2,right:span*ratio/2});
  camera.updateProjectionMatrix();
  if(!reduced)flock.forEach((head,i)=>head.rotation.z=-.1-.92*max(0,sin(t*.0016+i*2.7)));
  renderer.render(scene,camera);
}
draw(0);
})();
