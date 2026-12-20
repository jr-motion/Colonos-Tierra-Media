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
    let root=mesh;
    while(root.parent&&root.parent!==scene)root=root.parent;
    for(let i=0;i<(g.index?g.index.count:p.count);i+=3){
      const k=j=>g.index?g.index.getX(i+j):i+j;
      const a=points[k(0)],b=points[k(1)],d=points[k(2)];
      const normal=new T.Triangle(a,b,d).getNormal(new T.Vector3());
      const rgb=c?new T.Color().fromBufferAttribute(c,k(0)):tint.clone();
      if(!mesh.material.isMeshBasicMaterial)rgb.multiplyScalar(.4+.9*max(0,normal.dot(light))+.09*normal.y);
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
const original=new URLSearchParams(location.search).get('atlas')==='1';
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
    const mesh=add(new T.InstancedMesh(geometry[type],(['slit','lamp'].includes(type)?new T.MeshBasicMaterial():new T.MeshStandardMaterial({flatShading:true})),items.length));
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
const cyan=0x5affbe, amber=0xffc247, brass=0xd4a049;
Object.assign(geometry,{
  round:new T.CylinderGeometry(1,1,1,28),
  keep:new T.CylinderGeometry(.76,1,1,20),
  disk:new T.CylinderGeometry(1,1,1,32).rotateX(Math.PI/2),
  ring:new T.TorusGeometry(1,.08,6,36),
  slit:new T.BoxGeometry(),lamp:new T.CylinderGeometry(1,1,1,18).rotateX(Math.PI/2),
  gem:new T.OctahedronGeometry(1)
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
  const stream=(x,z)=>abs(x+.054*sin(z*8));
  function height(x,z){
    const fade=min(1,max(0,(.961-edge(x,z))*8));
    let y=.047+.01*sin(x*14+z*2)*cos(z*9);
    if(!dark){
      const cut=abs(x)<.282?.08:-.047;
      y+=.358*Math.sqrt(hill(x,z))*min(1,max(0,(cut-z)*17));
    }
    else{
      y+=.033*cos(x*18+z*8)*sin(21*z)+.046*abs(x);
      if(z>.26)y*=min(1,max(.02,(stream(x,z)-.1)*12));
    }
    return .008+fade*y;
  }
  const verts=[],colors=[],N=42,grid=new Map();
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
    if(dark)color=z>.26&&stream(x,z)<.116?0x22dfa0:vein>1?0x42545a:0x30363f;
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
    const y=height(x,z)-.018,c=bare?0x24222a:0x583620;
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
      part('pine',X+x,y+.01,z,.007,border?.064:.028,.008,pick([0xb0be38,0x688125,0x9fb332]),x,.3);
      if(border&&rand()<.52)part('gem',X+x,y+.041,z,.012,.017,.012,pick([0xfffaf0,0xffbd30,0xff738f,0xce90f9]));
    }
    for(const [x,z,r] of [[-.406,.307,.4],[-.339,.516,2.4],[.382,.304,2.5],[.31,.53,-.39]])sheep(X+x,height(x,z),z,r);
    token(X,.362,8);
  }
  function morgul(){
    const stone=0x65777e,shadow=0x354752,ivory=0x9fafab;
    for(let i=0;i<180;i++){
      const x=rand()*1.66-.83,z=rand()*1.8-.9;
      if(edge(x,z)>.835||hypot(x,z+.12)<.545||abs(x)<.275)continue;
      const r=.035+rand()*.093,h=z<-.22?.22+.52*rand():r*(.8+rand());
      rock(x,height(x,z),z,r,h,r,pick([0x29323e,0x41444e,0x353b46,0x506065]),i);
    }
    for(const k of [-1,1])tree(k*.615,.285,.315,true);
    const Z=-.133;
    function tower(x,z,y,h,r){
      cyl(x,y+h/2,z,r,h,stone,'keep');
      cyl(x,y+h,z,r*.82,h*.08,shadow);
      cyl(x,y+h*1.25,z,r*.86,h*.46,shadow,'pine');
      for(let j=0;j<5;j++){
        const a=tau*j/5;
        part('slit',X+x+.885*r*sin(a),y+h*.61,z+.885*r*cos(a),r*.194,h*.24,.012,cyan,a);
      }
    }
    cyl(0,.132,Z,.473,.18,shadow);cyl(0,.238,Z,.352,.142,stone);
    for(let i=0;i<48;i++){
      const a=i*tau/48;
      if(i<2||i>46)continue;
      const x=.468*sin(a),z=Z+.468*cos(a),h=.307+.026*cos(a*8);
      box(x,h/2+.05,z,.066,h,.063,stone,a);
      box(x,h+.056,z,.07,.025,.077,ivory,a);
      box(x,h+.088,z,.03,.052,.045,stone,a);
      if(i%4===0)tower(x,z,.075,.405,.059);
      else part('slit',X+.504*sin(a),.268,Z+.504*cos(a),.011,.078,.01,cyan,a);
    }
    // Agujas de la torre central que se abren y vuelven a curvarse sobre la luz.
    cyl(0,.6,Z,.174,.67,ivory,'keep');
    for(const [y,r] of [[.35,.217],[.39,.202],[.72,.167],[.915,.162],[.951,.175]])cyl(0,y,Z,r,.037,shadow);
    for(let j=0;j<10;j++){
      const a=tau*j/10,S=sin(a),C=cos(a);
      tower(.256*S,Z+.256*C,.273,.295+.101*(j%2),.061);
      box(.157*S,.627,Z+.157*C,.023,.55,.045,stone,a);
      const u=a+tau/20;
      for(const y of [.557,.814])part('slit',X+.15*sin(u),y,Z+.15*cos(u),.022,.125,.027,cyan,u);
      const h=1.263+.057*(j%2);
      const path=[[.126,.809],[.172,.992],[.226,1.108],[.238,1.184],[.202,h]];
      for(let k=1;k<path.length;k++){
        const p=path[k-1],q=path[k];
        stroke([p[0]*S,p[1],Z+p[0]*C],[q[0]*S,q[1],Z+q[0]*C],[0,.044,.038,.03,.023][k],k<3?shadow:stone,k===4?0:1);
      }
    }
    cyl(0,1.001,Z,.144,.082,cyan);
    part('gem',X,1.067,Z,.073,.202,.073,cyan);
    mist(0,1.11,Z,.84,0x26ffab,.78,0);
    for(let i=0;i<19;i++)mist(0,1.08+i*.022,Z,.15+i*.004,0x26ffb5,.13*(1-i/19),0);
    // Portón y pasarela de piedra.
    box(0,.241,.348,.237,.35,.105,shadow);
    box(0,.235,.408,.107,.166,.019,0x103936);
    for(let i=-4;i<=4;i++){
      const h=.151-.011*abs(i);
      part('slit',X+i*.012,.192+h*.5,.42,.004,h,.008,cyan);
    }
    for(const k of [-1,1]){
      tower(k*.106,.373,.092,.401,.047);
      stroke([k*.064,.308,.426],[0,.377,.426],.014,ivory);
      for(let j=0;j<9;j++){
        const z=.444+j*.05,y=.203-.014*j;
        box(k*.081,y+.021,z,.024,.056,.053,stone);
        if(j%3===0)box(k*.081,y+.04,z,.032,.099,.032,ivory);
      }
    }
    const bridge=new T.BoxGeometry(.172,.032,.47).rotateX(.275);
    const deck=add(new T.Mesh(bridge,new T.MeshStandardMaterial({color:ivory})));
    deck.position.set(X,.147,.644);
    for(const k of [-1,1])for(const z of [.459,.793])box(.066*k,.067,z,.035,.126,.05,stone);
    for(let i=0;i<25;i++){
      const a=i*2.4;
      mist(.538*sin(a),.133,Z+.535*cos(a),.42,0x37ffc0,.23,.09);
    }
    mist(0,.255,.44,.321,0x39ffac,.49,0);
    for(const [y,z,power] of [[1.14,Z,.8],[.244,.552,.42]]){
      const light=new T.PointLight(0x2dffc2,power,.95,1.7);
      light.position.set(X,y,z);scene.add(light);
    }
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
  focus=innerWidth<innerHeight?1:0;el=.49;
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
  if(!original)el=.49;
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
  const y=original?(focus===2?.35:focus?.19:.16):(focus===2?.21:.342);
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
