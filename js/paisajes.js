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
let seed=712;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const pick=a=>a[Math.floor(rand()*a.length)];
const watch=new URLSearchParams(location.search).get('ojo')==='1';
const original=!watch&&new URLSearchParams(location.search).get('atlas')==='1';
const centers=original?[[0,0],[-.895,.775],[0,-.775],[.895,.775]]:[[0,0],[-1.01,0],[1.01,0]];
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
    const mesh=add(new T.InstancedMesh(geometry[type],(['slit','lamp','litArch','pool'].includes(type)?new T.MeshBasicMaterial():new T.MeshStandardMaterial({flatShading:true})),items.length));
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
// Cada paisaje se agrupa por material y por geometría para reducir las llamadas de dibujo.
const landscapes=[], vapour=[];
const amber=0xffc247, brass=0xd4a049;
Object.assign(geometry,{
  round:new T.CylinderGeometry(1,1,1,28),
  keep:new T.CylinderGeometry(.76,1,1,20),
  disk:new T.CylinderGeometry(1,1,1,32).rotateX(Math.PI/2),
  ring:new T.TorusGeometry(1,.08,6,36),
  slit:new T.BoxGeometry(),lamp:new T.CylinderGeometry(1,1,1,18).rotateX(Math.PI/2),
  gem:new T.OctahedronGeometry(1)
});
// Perfiles normalizados que comparten las instancias de los tres recintos.
function profile(outline,side=false){
  const shape=new T.Shape();
  outline(shape);shape.closePath();
  const g=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,curveSegments:6});
  g.translate(0,0,-.5);
  return side?g.rotateY(Math.PI/2):g;
}
const arch=profile(s=>{
  s.moveTo(-.5,0);s.lineTo(-.5,.57);s.quadraticCurveTo(-.49,.84,0,1);
  s.quadraticCurveTo(.49,.84,.5,.57);s.lineTo(.5,0);
});
Object.assign(geometry,{
  arch,litArch:arch,
  drum:new T.CylinderGeometry(1,1,1,64),
  pool:new T.CylinderGeometry(1,1,1,32),
  roof:profile(s=>{s.moveTo(-.5,0);s.lineTo(0,1);s.lineTo(.5,0)},true),
  bridge:profile(s=>{
    s.moveTo(-.5,1);s.lineTo(-.5,0);s.lineTo(-.41,0);s.lineTo(-.41,.4);
    s.bezierCurveTo(-.41,1,.41,1,.41,.4);s.lineTo(.41,0);s.lineTo(.5,0);s.lineTo(.5,1);
  },true)
});
function landscape(id){
  const [X]=centers[id],dark=id===1;
  const before=scene.children.length;
  const box=(x,y,z,w,h,d,c,a=0,r=0)=>part('box',X+x,y,z,w,h,d,c,a,r);
  const cyl=(x,y,z,r,h,c,type='round')=>part(type,X+x,y,z,r,h,r,c);
  const rock=(x,y,z,w,h,d,c,a=0)=>part('rock',X+x,y,z,w,h,d,c,a);
  function stroke(a,b,r,c,top=1){
    const v=new T.Vector3(...a),end=new T.Vector3(...b),dir=end.clone().sub(v);
    const type=top===0?'pine':'log';
    if(!batches.has(type))batches.set(type,[]);
    const mid=v.lerp(end,.5);mid.x+=X;
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize());
    batches.get(type).push([new T.Matrix4().compose(mid,q,new T.Vector3(r,dir.length(),r)),new T.Color(c)]);
  }
  function mist(x,y,z,r,color,opacity,drift){
    const sprite=new T.Sprite(new T.SpriteMaterial({map:haze,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    sprite.position.set(X+x,y,z);sprite.scale.setScalar(r);
    scene.add(sprite);vapour.push({sprite,x:X+x,y,z,r,opacity,drift,phase:rand()});
  }
  // Nogal, filetes de latón y engastes en los seis cantos.
  for(const [y,h,r,c] of [[-.132,.032,.984,0x211513],[-.11,.013,.997,0xc89046],[-.058,.096,.994,0x593326],[-.019,.009,.998,0x925f30],[-.006,.014,1,0xeabe65],[.002,.01,.974,0x402c24]])cyl(0,y,0,r,h,c,'hex');
  for(let i=0;i<6;i++){
    const a=(i+.5)*tau/6;
    for(const j of [-2,-1,0,1,2]){
      const r=j===0?.034:.014;
      part('gem',X+.865*sin(a)+j*.054*cos(a),-.061,.865*cos(a)-j*.054*sin(a),r,r,.012,brass,a);
    }
  }
  const edge=(x,z)=>max(abs(x)/.8660254,abs(z)+abs(x)*.57735);
  const hill=(x,z)=>max(0,1-(x/.85)**2-((z+.39)/.47)**2);
  // La sierra es parte del relieve. La altura nunca se refleja bajo la peana.
  const C=.056,Z=-.094,entry=-.48;
  const peaks=[[-.36,-.54,.41,.275],[.028,-.698,.218,.193],[.416,-.466,.34,.245],
    [.635,-.228,.191,.184],[-.673,-.088,.255,.172],[-.618,.298,.186,.183],
    [.673,.185,.284,.175],[.444,.478,.217,.221],[-.016,.757,.142,.138]];
  function terrain(x,z){
    const R=hypot(x-C,z-Z),a=Math.atan2(x-C,z-Z);
    const channel=abs(R-.627-.028*sin(a*7)-.015*sin(a*13));
    const road=abs((x-C)*cos(entry)-(z-Z)*sin(entry))<.096&&z>.596;
    const floor=.029+.013*sin(23*x)*cos(16*z)+.011*cos(51*x+26*z);
    let y=R<.53?.094:channel<.099?.009:floor;
    if(R>.51&&R<.6)y=max(y,.094-(R-.51)*1.13+.014*sin(a*40));
    for(const [u,v,h,w] of peaks){
      const theta=Math.atan2(z-v,x-u),d=hypot(x-u,z-v);
      if(d>w*1.35)continue;
      const ridge=1+.168*sin(theta*5+h*8)+.09*sin(theta*9+2)+.045*cos(17*theta);
      y=max(y,.023+h*(1-d/(w*ridge))+.015*sin(47*z+34*x));
    }
    if(R>.568&&channel<.105&&!road)y=.009+max(0,y-.009)*min(1,max(0,(channel-.046)*14));
    if(road)y=max(y,.116-abs(R-.858)*.76);
    return max(.009,y);
  }
  function height(x,z){
    const fade=min(1,max(0,(.96-edge(x,z))*12));
    if(dark)return .008+fade*terrain(x,z);
    const cut=abs(x)<.282?.08:-.047;
    return .008+fade*(.047+.01*sin(x*14+z*2)*cos(z*9)+.358*Math.sqrt(hill(x,z))*min(1,max(0,(cut-z)*17)));
  }
  const verts=[],colors=[],N=dark?57:42,grid=new Map();
  function point(i,j){
    const k=200*i+j;
    if(!grid.has(k)){
      const x=.96*.8660254*i/N,z=.96*(j+i/2)/N;
      grid.set(k,[x,height(x,z),z]);
    }
    return grid.get(k);
  }
  function face(a,b,c){
    const x=(a[0]+b[0]+c[0])/3,z=(a[2]+b[2]+c[2])/3;
    const vein=sin(14*x+12*z)+cos(z*19-x*8)+rand()*.45;
    let color;
    if(dark){
      const h=(a[1]+b[1]+c[1])/3;
      const R=hypot(x-C,z-Z);
      const veinMask=abs(sin(x*36+sin(z*22)+.38*cos(z*35)));
      if(h<.027&&R>.52&&edge(x,z)<.91){
        const ripple=sin(R*63+sin(18*x)+sin(21*z));
        color=new T.Color(0x224c3d).lerp(new T.Color(0x73af73),max(0,.37+.24*ripple+.105*vein));
      }
      else if(h>.112&&veinMask<.092&&R>.54&&vein>.44)color=0x85c773;
      else if(h>.098)color=vein>1?0x56595a:vein<0?0x32353e:0x42454b;
      else color=vein>.74?0x706961:0x57534f;
    }
    else color=vein>1?0x92ad39:vein<-.5?0x597c1b:0x76952a;
    const rgb=new T.Color(color).multiplyScalar(.82+rand()*.26);
    for(const [u,y,v] of [a,b,c]){verts.push(X+u,y,v);colors.push(rgb.r,rgb.g,rgb.b)}
  }
  for(let i=-N;i<N;i++)for(let j=-N;j<N;j++){
    if(i+j>=-N&&i+j<N)face(point(i,j),point(i,j+1),point(i+1,j));
    if(i+j>=-N-1&&i+j<N-1)face(point(i+1,j+1),point(i+1,j),point(i,j+1));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true})));

  function tree(x,z,h,bare){
    const y=max(.007,height(x,z)-.018),c=bare?0x24222a:0x583620;
    stroke([x,y,z],[x+.02,y+h*.63,z],h*.088,c);
    for(let i=0;i<8;i++){
      const a=i*2.4,t=h*(.55+rand()*.38),u=x+cos(a)*h*.29,v=z+sin(a)*h*.25;
      const bend=[x+.14*h*cos(a),y+t*.72,z+.14*h*sin(a)];
      stroke([x,y+h*.32,z],bend,h*.046,c);
      stroke(bend,[u,y+t,v],h*.032,c,0);
      if(bare){
        stroke(bend,[u+.05,y+t*.75,v-.07],h*.022,c,0);
      }else{
        const leaf=pick([0x819822,0xb7bd25,0x729521,0xa3b526,0x567921]);
        rock(u,y+t,v,.137,.116,.122,leaf,a);
        for(let j=0;j<12;j++){
          const r=.034+rand()*.04;
          rock(u+.103*sin(j*2.4),y+t+.14*rand()-.035,v+.103*cos(j*2.4),r,r*.86,r,leaf,j);
        }
      }
    }
  }
  function cottage(x,z,s,door){
    const y=.055+.129*s;
    function disc(dx,dy,d,r,c,type='disk'){
      part(type,X+x+dx*s,y+dy*s,z+d*s,r*s,r*s,(type==='ring'?r:.023)*s,c);
    }
    // Fachada semicircular, cubierta de hierba y puertas de tablones.
    box(x,y-.038*s,z-.081*s,.53*s,.207*s,.228*s,0xb98a50);
    for(let i=-14;i<=14;i++){
      const u=i/14,v=Math.sqrt(1-u*u);
      box(x+.258*u*s,y+(.016+.1*v)*s,z-.105*s,.032*s,(.12+.135*v)*s,.287*s,0xd3a36a);
      for(let k=0;k<6;k++){
        const turf=pick([0x829e24,0x78972b,0x849e25,0x698923]);
        const ry=.085+.162*v+.01*sin(4*u+k)+.005*cos(i*k);
        rock(x+.264*u*s,y+ry*s,z+(.041-k*.054)*s,.048*s,.05*s,.062*s,turf,k);
        if(k%2===0)part('pine',X+x+.254*u*s,y+(ry+.041)*s,z+(.041-k*.054)*s,.008,.036,.009,0xb3bd39,k,.2);
      }
      box(x+.255*u*s,y+(.078+.145*v)*s,z+.063*s,.039*s,.042*s,.04*s,0x673e23,0,-u*.8);
    }
    disc(0,0,.068,.142,0x482d18);disc(0,0,.086,.117,door);
    for(let j=-3;j<=3;j++)box(x+j*.03*s,y,z+.099*s,.002*s,2*s*Math.sqrt(.116**2-(j*.03)**2),.003,0x382a1e);
    disc(0,0,.103,.119,0x9b682c,'ring');
    rock(x,y,z+.121*s,.014,.014,.014,brass);
    for(const k of [-1,1]){
      disc(k*.197,.003,.064,.053,0x482a19);
      disc(k*.197,.003,.08,.04,amber,'lamp');
      box(x+k*.197*s,y,z+.094*s,.008,.088*s,.009,0x603417);
      box(x+k*.197*s,y,z+.094*s,.085*s,.008,.009,0x603417);
      mist(x+k*.197*s,y,z+.11*s,.19,0xffac37,.37,0);
    }
    for(let i=0;i<3;i++)box(x,.05+(.025-i*.009)*s,z+(.112+i*.047)*s,.23*s,.022,.054,0xa9977c);
    const chimney=x+.136*s,top=y+.365*s;
    box(chimney,top-.097,z-.15,.056,.194,.06,0x84462e);
    box(chimney,top,z-.15,.076,.032,.077,0xb9683f);
    for(let j=0;j<6;j++)mist(chimney,top,z-.15,.143,0xe8e3d6,.22,.33);
  }
  function shire(){
    tree(-.44,-.456,.534,false);tree(.48,-.41,.462,false);
    cottage(-.49,-.091,.75,0xf5b22b);cottage(.49,-.091,.75,0xb63923);cottage(0,.044,1,0x116c42);
    for(const u of [-.694,-.287,.287,.694]){
      for(let j=0;j<20;j++){
        const x=u+.045*sin(j*2.4),z=.04+.064*cos(j*2.4),h=.027+.04*rand();
        rock(x,.072,z,.019,h,.022,0x597725,j);
        part('gem',X+x,.069+h,z,.012,.02,.012,pick([0xffdc5d,0xffc7ea,0xb280fd]));
      }
    }
    for(const sign of [-1,1]){
      let last;
      for(let j=0;j<12;j++){
        const a=j*.146-.32,x=sign*(.095+.574*cos(a)),z=.332+.365*sin(a),y=height(x,z);
        box(x,y+.045,z,.024,.113,.025,0x9b6332);
        for(const h of [.035,.075])if(last)stroke([last.x,last.y+h,last.z],[x,y+h,z],.011,0xc48b49);
        last={x,y,z};
      }
    }
    for(let i=0;i<1350;i++){
      const x=rand()*1.7-.85,z=rand()*1.82-.91;
      if(edge(x,z)>.947||z<.19&&abs(x)<.68&&z>-.42)continue;
      const y=height(x,z);
      if(z>.04&&abs(abs(x)-.727+.135*z)<.044){
        rock(x,y,z,.041,.005,.033,0xb89961);continue;
      }
      const border=abs(x)>.61||edge(x,z)>.8;
      part('pine',X+x,max(.034,y+.01),z,.007,border?.064:.028,.008,pick([0xb0be38,0x688125,0x9fb332]),x,.3);
      if(border&&rand()<.52)part('gem',X+x,y+.041,z,.012,.017,.012,pick([0xfffaf0,0xffbd30,0xff738f,0xce90f9]));
    }
    for(const [x,z,r] of [[-.406,.307,.4],[-.339,.516,2.4],[.382,.304,2.5],[.31,.53,-.39]])sheep(X+x,height(x,z),z,r);
    token(X,.362,8);
  }
  function morgul(){
    const stone=0x5d7169,shade=0x334741,trim=0x97a38a,iron=0x233d34,ink=0x0b1919;
    const mint=0x9dfaab,slate=0x564f45;
    // Coordenadas locales de cada lienzo, con la entrada en diagonal.
    function at(a,r,u=0){return [C+r*sin(a)+u*cos(a),Z+r*cos(a)-u*sin(a)]}
    function block(a,r,u,y,w,h,d,c,type='box'){
      const [x,z]=at(a,r,u);
      part(type,X+x,y,z,w,h,d,c,a);
    }
    // Perfiles de sección romboidal. Los anillos terminan en una arista fina.
    const faces=[],tints=[];
    function tri(p,q,r,color){
      const c=new T.Color(color);
      for(const v of [p,q,r]){faces.push(...v);tints.push(c.r,c.g,c.b)}
    }
    function blade(a,r,u,profile,c){
      let prev;
      for(const [y,offset,w,d] of profile){
        const row=[[-w,0],[0,d],[w,0],[0,-d]].map(([i,j])=>{
          const [x,z]=at(a,r+offset+j,u+i);return [X+x,y,z];
        });
        if(prev)for(let k=0;k<4;k++){
          const n=(k+1)%4;
          tri(prev[k],prev[n],row[k],c);tri(prev[n],row[n],row[k],c);
        }
        prev=row;
      }
    }
    function lancet(a,r,u,y,w,h,c,lit=false){
      const [x,z]=at(a,r,u);
      part(lit?'litArch':'arch',X+x,y,z,w,h,.004,c,a);
    }
    function turret(a,r,bottom,top,s){
      const h=top-bottom;
      block(a,r,0,bottom+h/2,s,h,s,stone);
      block(a,r,0,top-.017,s+.012,.022,s+.012,shade);
      block(a,r,0,top,s+.019,.018,s+.019,trim);
      block(a,r,0,top+.01,s,.006,s,shade);
      for(let j=0;j<4;j++)for(const k of [-1,0,1]){
        const b=tau*j/4,m=s/2+.004,t=k*s*.38;
        block(a,r+m*cos(b)-t*sin(b),m*sin(b)+t*cos(b),top+.018,.014,.023,.014,stone);
      }
      lancet(a,r+s/2+.001,0,top-.089,.012,.046,ink);
    }
    function gate(a,r,y,h,w){
      block(a,r,0,y+h*.45,w*1.4,h*.9,.05,shade);
      for(let k=0;k<3;k++)lancet(a,r+.027+.004*k,0,y,w*(1.22-.18*k),h*(1.12-.12*k),[trim,stone,ink][k]);
      for(const side of [-1,1]){
        const u=side*w*.67;
        block(a,r+.012,u,y+h*.48,.027,h,.062,stone);
        blade(a,r+.011,u,[[y+h*.93,0,.022,.035],[y+h*1.26,.012,.001,.001]],iron);
        const [x1,z1]=at(a,r+.043,u),[x2,z2]=at(a,r+.043);
        stroke([x1,y+h*.86,z1],[x2,y+h*1.26,z2],.009,trim);
      }
    }
    // Anillos escalonados, patio y barbacana.
    for(const [r,top,c] of [[.504,.138,0x64645b],[.367,.207,0x77766a],[.184,.294,0x77927d]]){
      cyl(C,top/2+.009,Z,r,top-.018,c,'drum');
    }
    function ring(r,bottom,top,count,level){
      const w=2*r*Math.tan(Math.PI/count),h=top-bottom;
      for(let j=0;j<count;j++){
        const a=entry+(level===1?.82:0)+j*tau/count,k=min(j,count-j);
        if(k*w<(level===0?.077:.047))continue;
        block(a,r,0,bottom+h/2,w+.002,h,.029,j%3===0?0x536860:stone);
        if(level===0){
          const rise=.008*(j%4===0?0:j%4===2?3:1);
          block(a,r,0,top+rise/2,w+.004,rise+.016,.031,stone);
          block(a,r,0,top+rise+.005,w+.006,.009,.038,trim);
        }
        block(a,r,0,top-.02,w+.005,.012,.041,shade);
        block(a,r,0,top,w+.005,.018,.041,trim);
        if(level===0){
          lancet(a+Math.PI,-r+.016,0,top-.123,.033,.091,shade);
          for(const s of [-1,1])blade(a,r+.015,s*w*.23,[
            [top-.089,0,.0001,.001],[top-.022,.003,.008,.007],[top-.006,.003,.006,.006]
          ],shade);
          if(j%4===2){
            blade(a,r,0,[[.048,.025,.048,.052],[top-.055,.015,.025,.036],
              [top+.014,.022,.018,.026],[top+.091,.055,.001,.001]],0x687d70);
          }else block(a,r+.015,0,bottom+h*.43,.01,h*.85,.012,shade);
        }
        block(a,r,0,top+.015,.014,.021,.018,stone);
        if(j%2===0)blade(a,r,0,[[top+.019,0,.008,.009],[top+.044,0,.0003,.0003]],iron);
      }
    }
    ring(.499,.084,.257,64,0);
    ring(.36,.136,.324,48,1);
    ring(.182,.205,.384,32,2);
    for(let i=0;i<8;i++)turret(entry+(i+.5)*tau/8,.364,.134,.401,.064);
    for(let i=0;i<6;i++)turret(entry+(i+.5)*tau/6,.184,.205,.421,.036);
    gate(entry,.514,.138,.152,.113);
    gate(entry+.82,.359,.205,.117,.086);
    gate(entry,.184,.293,.123,.082);
    // Casas con tejado a dos aguas en las calles circulares.
    for(const [r,y,n] of [[.427,.137,26],[.268,.206,17]]){
      for(let j=1;j<n;j++){
        if(j%5===3||j===(n===26?4:2))continue;
        const a=entry+j*tau/n, h=.04+.039*rand(),w=.057+rand()*.023;
        block(a,r,0,y+h/2,w,h,.058,pick([0x988875,0x918b75,0x837c6a]));
        block(a,r,0,y+h,w+.009,.032,.069,pick([slate,0x392f2a,0x463930]),'roof');
        for(const k of [-1,1])block(a,r+.03,k*w*.24,y+h*.61,.009,.017,.004,ink);
        block(a,r-.03,0,y+.016,.014,.032,.005,ink);
      }
    }
    // Fuste de piedra continuo y corona con agujas muy finas.
    cyl(C,.641,Z,.106,.689,0x778c7c,'keep');
    for(let j=0;j<12;j++){
      const a=entry+j*tau/12;
      blade(a,.088,0,[[.287,.008,.026,.041],[.438,.006,.018,.021],
        [.554,.001,.008,.015],[.919,-.013,.005,.008],[.977,-.009,.008,.014]],shade);
      if(j%2===0)blade(a,.126,0,[[.292,0,.023,.018],[.415,.002,.013,.012],[.542,.014,.0006,.0006]],iron);
      const b=a+tau/24;
      lancet(b,.084,0,.756,.023,.073,iron);
      lancet(b,.087,0,.762,.012,.058,mint,true);
      blade(a,.09,0,[[.83,-.008,.001,.001],[.945,.005,.011,.015],[.96,.008,.01,.015]],iron);
    }
    for(const [y,r,h,c] of [[.927,.091,.022,iron],[.944,.102,.018,shade],
      [.972,.102,.043,stone],[.999,.111,.013,iron],[1.008,.102,.009,trim]]){
      cyl(C,y,Z,r,h,c);
    }
    for(let j=0;j<24;j++){
      const a=entry+j*tau/24;
      block(a,.102,0,.973,.008,.023,.005,mint,'slit');
      if(j%3)continue;
      blade(a,.102,0,[[.898,-.024,.009,.007],[.961,0,.019,.016],
        [1.029,.013,.014,.013],[1.101,.016,.008,.009],[1.19-.042*(j%2),.003,.0004,.0004]],iron);
    }
    cyl(C,1.015,Z,.092,.008,0xd1ffbc,'pool');
    mist(C,1.102,Z,.485,0x74ffa1,.52,0);
    mist(C,1.149,Z,.346,0x6fff93,.25,0);
    for(let i=0;i<24;i++)mist(C,1.03+i*.014,Z,.044+i*.0012,0x8fffac,.32*(1-i/24),0);
    for(let i=0;i<10;i++){
      const [x,z]=at(i*tau/10,.139);
      mist(x,.424,z,.236,0x65ef95,.39,0);
    }
    // Puente de tres arcos. Los apoyos se asientan en la orilla.
    const start=.54,end=.873;
    block(entry,(start+end)/2,0,.13,.117,.017,end-start,trim);
    for(let j=0;j<3;j++){
      const r=start+(j+.5)*(end-start)/3;
      block(entry,r,0,.02,.114,.106,.111,stone,'bridge');
    }
    for(const side of [-1,1]){
      const u=side*.053;
      block(entry,(start+end)/2,u,.152,.013,.031,end-start,stone);
      for(let j=0;j<=3;j++){
        const r=start+j*(end-start)/3;
        block(entry,r,u,.098,.021,.16,.022,shade);
        block(entry,r,u,.179,.027,.009,.028,trim);
        if(j===0||j===3){
          const [x,z]=at(entry,r,u);
          rock(x,.201,z,.016,.028,.021,shade,entry);
          rock(x-.004,.224,z+.009,.014,.012,.014,iron,entry);
          blade(entry,r-.012,u,[[.19,0,.012,.012],[.236,-.014,.001,.001]],stone);
        }else blade(entry,r,u,[[.18,0,.012,.012],[.212,0,.0003,.0003]],iron);
      }
    }
    for(let i=0;i<13;i++)block(entry,.555+i*.025,0,.1386,.093,.001,.002,stone);
    for(const [x,z] of [[-.718,.134],[.655,.36],[-.489,.481],[.262,-.728]])tree(x,z,.146,true);
    for(let j=0;j<28;j++){
      const a=j*2.4,[x,z]=at(a,.588);
      mist(x,.077,z,.257,0x92d3a6,.147,.053);
    }
    for(const [y,power,d] of [[1.077,.82,.39],[.398,.62,.56]]){
      const light=new T.PointLight(0x64ff94,power,d,1.5);
      light.position.set(X+C,y,Z);scene.add(light);
    }
    const surface=new T.BufferGeometry();
    surface.setAttribute('position',new T.Float32BufferAttribute(faces,3));
    surface.setAttribute('color',new T.Float32BufferAttribute(tints,3));
    surface.computeVertexNormals();
    add(new T.Mesh(surface,new T.MeshStandardMaterial({vertexColors:true,flatShading:true})));
  }
  dark?morgul():shire();
  flush();batches.clear();
  const group=new T.Group();
  group.userData.land=id;
  group.add(...scene.children.slice(before));scene.add(group);landscapes.push(group);
}
function fogTexture(){
  const c=document.createElement('canvas');c.width=c.height=64;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'#fff');g.addColorStop(.42,'rgba(255,255,255,.36)');g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return new T.CanvasTexture(c);
}
const haze=fogTexture();
function animateHaze(t){
  for(const {sprite,x,y,z,r,opacity,drift,phase} of vapour){
    const f=(t*.00027+phase)%1;
    if(!drift){sprite.material.opacity=opacity*(.91+.09*sin(t*.002));continue}
    const smoke=drift>.1;
    sprite.position.set(x+f*(smoke?.082:.15)+sin(f*tau+phase)*.02,y+f*drift,z);
    sprite.scale.set(r*(.8+f*.75),r*(smoke?.85:.43),1);
    sprite.material.opacity=opacity*sin(f*Math.PI);
  }
}
if(original){[1,2,3].forEach(tile);flush()}
else [1,2].forEach(landscape);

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
