(()=>{
const $=q=>document.querySelector(q), stage=$('#stage'),use=$('#use'),status=$('#status'),T=THREE;
const {groups,effects}=window.Allies;
const embedded=parent!==window && new URLSearchParams(location.search).has('poder');
function done(){parent.postMessage('ally-finished',location.origin)}
if(embedded)document.documentElement.classList.add('play','embedded');
const pick=(parent,content,label,fn)=>{const b=document.createElement('button');b.innerHTML=content;b.ariaLabel=label;b.onclick=fn;parent.append(b);return b};
groups.forEach(([name],j)=>pick($('nav'),'<img alt="" src="assets/ui/crest-'+name.toLowerCase()+'.webp">',name,()=>show(j*3)));
const scene=new T.Scene(),cam=new T.PerspectiveCamera(29,1,.01,100);
function software(canvas){
 const ctx=canvas.getContext('2d'),colors=new WeakMap();
 let frame,depth;
 const vertexArrays=new WeakMap();
 return {domElement:canvas,setPixelRatio(){},setSize(w,h){let s=Math.min(1.25,650/Math.max(w,h));canvas.width=w*s;canvas.height=h*s},
 render(scene,camera){
 const w=canvas.width,h=canvas.height;
 if(!frame||frame.width!==w||frame.height!==h){
  frame=ctx.createImageData(w,h); depth=new Float32Array(w*h);
 }else frame.data.fill(0);
 depth.fill(Infinity);
 camera.updateMatrixWorld();scene.updateMatrixWorld();
 scene.traverse(o=>{
 if(!o.isMesh)return;
 const m=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(o.matrixWorld);
 const {position,normal,uv}=o.geometry.attributes,idx=o.geometry.index.array;
 let rgb=colors.get(o);
 if(!rgb){
 const img=o.material.map.image,c=document.createElement('canvas');c.width=img.width;c.height=img.height;
 let d=c.getContext('2d');d.drawImage(img,0,0);let data=d.getImageData(0,0,c.width,c.height).data;
 rgb=new Float32Array(position.count*3);
 for(let i=0;i<position.count;i++){let p=4*(Math.min(c.height-1,Math.floor(uv.getY(i)*c.height))*c.width+Math.min(c.width-1,Math.floor(uv.getX(i)*c.width)));for(let k=0;k<3;k++)rgb[3*i+k]=data[p+k]}
 colors.set(o,rgb)
 }
 let pts=vertexArrays.get(position);
 if(!pts){pts=new Float32Array(position.count*4);vertexArrays.set(position,pts)}
 const v=new T.Vector3(),l=new T.Vector3(-.6,.8,.7).normalize();
 for(let i=0;i<position.count;i++){
 v.fromBufferAttribute(position,i).applyMatrix4(m);pts[4*i]=(1+v.x)*w/2;pts[4*i+1]=(1-v.y)*h/2;pts[4*i+2]=v.z;
 v.fromBufferAttribute(normal,i).transformDirection(o.matrixWorld);pts[4*i+3]=(.51+.64*Math.max(0,v.dot(l))+.34*Math.pow(1-Math.abs(v.z),4))*(key.intensity>3?1.9:1);
 }
 for(let i=0;i<idx.length;i+=3){
 let a=4*idx[i],b=4*idx[i+1],c=4*idx[i+2],x=pts[a],y=pts[a+1],u=pts[b]-x,v=pts[b+1]-y,s=pts[c]-x,t=pts[c+1]-y,det=u*t-s*v;if(det>=0)continue;
 let x0=Math.max(0,Math.ceil(x+Math.min(0,u,s))),x1=Math.min(w-1,x+Math.max(0,u,s)),y1=Math.min(h-1,y+Math.max(0,v,t));
 for(let j=Math.max(0,Math.ceil(y+Math.min(0,v,t)));j<=y1;j++)for(let k=x0;k<=x1;k++){
 let B=((k-x)*t-(j-y)*s)/det,C=((j-y)*u-(k-x)*v)/det,A=1-B-C;if(A<0||B<0||C<0)continue;
 let z=A*pts[a+2]+B*pts[b+2]+C*pts[c+2],p=j*w+k;if(z>=depth[p])continue;depth[p]=z;
 let f=A*pts[a+3]+B*pts[b+3]+C*pts[c+3];
 for(let q=0;q<3;q++)frame.data[4*p+q]=f*(A*rgb[a*.75+q]+B*rgb[b*.75+q]+C*rgb[c*.75+q]);frame.data[4*p+3]=255
 }
 }
 });ctx.putImageData(frame,0,0)
 }}
}
let r;try{r=new T.WebGLRenderer({canvas:$('canvas'),alpha:true,antialias:true})}catch{r=software($('canvas'))}
r.outputEncoding=T.sRGBEncoding;r.setPixelRatio(Math.min(2,devicePixelRatio));
const ctrl=new T.OrbitControls(cam,r.domElement);ctrl.enablePan=false;ctrl.minPolarAngle=.38;ctrl.maxPolarAngle=2.1;
const light=(c,x,y,z)=>{let l=new T.DirectionalLight(c,1);l.position.set(x,y,z);scene.add(l);return l};
let key=light(0xffebcc,-4,6,5),rim=light(0xa6caff,3,3,-4),fill=light(0xffddbe,3,1,3);
scene.add(new T.HemisphereLight(0xfffaff,0x846b51,.65));
let model,index=0,version=0,dist=5,start=0,raf,playing=false;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let idleRAF,manual=false;
function idle(){
 cancelAnimationFrame(idleRAF);
 if(!model||manual||playing||reduced.matches||document.hidden)return;
 const from=model.rotation.y,origin=performance.now();
 let last=-Infinity;
 function tick(now){
  if(now-last>=(r.isWebGLRenderer?32:75)){
   const t=(now-origin)/1000;
   model.rotation.y=from*Math.exp(-t*1.25)+.215*Math.sin(t*.49);
   draw();last=now;
  }
  idleRAF=requestAnimationFrame(tick);
 }
 idleRAF=requestAnimationFrame(tick);
}
ctrl.addEventListener('start',()=>{manual=true;cancelAnimationFrame(idleRAF)});
document.addEventListener('visibilitychange',idle);
reduced.addEventListener('change',idle);
let sizing=false, lastWidth=0, lastHeight=0;
const draw=()=>{if(!sizing && !document.hidden)r.render(scene,cam)};
function home(){cam.position.set(0,.35,dist);ctrl.target.set(0,0,0);ctrl.minDistance=dist*.36;ctrl.maxDistance=dist*1.35;sizing=true;ctrl.update();sizing=false;draw()}
function resize(){let w=stage.clientWidth,h=stage.clientHeight;if(!w||!h||(w===lastWidth&&h===lastHeight))return;
 lastWidth=w;lastHeight=h;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();dist=4.95/Math.min(1,cam.aspect/.82);home()}
new ResizeObserver(resize).observe(stage);ctrl.addEventListener('change',draw);
function dispose(obj){const all=new Set();obj.traverse(o=>{if(o.isMesh){all.add(o.geometry);for(let m of [].concat(o.material)){all.add(m);Object.values(m).forEach(t=>{if(t?.isTexture)all.add(t)})}}});all.forEach(a=>{a.dispose();a.image?.close?.()})}
const loader=new T.GLTFLoader();
function show(i){
 if(playing)return;cancelAnimationFrame(idleRAF);manual=false;
 const token=++version;index=(i+18)%18;
 const j=Math.floor(index/3),g=groups[j],k=index%3,[id,name,skill]=g[k+2].split('|');
 if(!embedded)history.replaceState(null,'','#'+id);
 document.body.style.setProperty('--a',g[1]);$('#realm').textContent=g[0]+'  ·  '+['Construcción','Economía','Defensa'][k];
 $('#count').textContent=String(index+1).padStart(2,'0')+' / 18';
 $('h2').textContent=name;$('#skill').textContent=skill;$('p').textContent=effects[k];
 [...$('nav').children].forEach((b,n)=>b.setAttribute('aria-pressed',j===n));
 $('#tabs').replaceChildren();g.slice(2).forEach((s,n)=>{let t=s.split('|')[1];pick($('#tabs'),s.startsWith('brujo|')?'Rey Brujo':s.startsWith('boca|')?'Boca de Sauron':t.split(' ')[0],t,()=>show(j*3+n)).setAttribute('aria-pressed',n===k)});
 if(model){scene.remove(model);dispose(model);model=null;draw()}
 use.disabled=true;status.textContent='Cargando figura…';resize();
 loader.load('assets/aliados/'+id+'.glb'+(id==='brujo'?'?v=tripo2':''),({scene:obj})=>{
 if(token!==version){dispose(obj);return}
 const box=new T.Box3().setFromObject(obj),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
 obj.position.sub(center);model=new T.Group();model.add(obj);model.scale.setScalar(2/size.y);scene.add(model);
 // Measure the actual projected silhouette at rest, including the base and weapons.
 const view=new T.PerspectiveCamera(29,1,.01,100);
 view.position.set(0,.35,4.95);view.lookAt(0,0,0);view.updateMatrixWorld();
 model.rotation.y=-.16;
 const v=new T.Vector3();
 for(let pass=0;pass<3;pass++){
  model.updateMatrixWorld(true);
  let min=Infinity,max=-Infinity;
  model.traverse(o=>{
   if(!o.isMesh)return;
   const pos=o.geometry.attributes.position;
   for(let n=0;n<pos.count;n++){
    v.fromBufferAttribute(pos,n).applyMatrix4(o.matrixWorld).project(view);
    min=Math.min(min,v.y);max=Math.max(max,v.y);
   }
  });
  model.scale.multiplyScalar(1.54/(max-min));
  model.position.y-=(min+max)*.63;
 }

 let dark=id==='sauron'||id==='boca';key.intensity=dark?4.7:1.55;rim.intensity=dark?6:1.9;fill.intensity=dark?1.6:.31;
 model.rotation.y=-.16;status.textContent='';use.disabled=false;
 if(embedded)play();else{home();idle()}
 },undefined,()=>{if(embedded)return done();if(token===version)status.textContent='No se pudo cargar. Toca el nombre para reintentar.'})
}
let staticTimer;
function finish(){
 clearTimeout(staticTimer);
 if(!playing)return;
 cancelAnimationFrame(raf);playing=false;
 if(embedded){done();return}
 if(parent!==window)parent.postMessage('ally-preview-end',location.origin);
 ctrl.enabled=true;document.documentElement.classList.remove('play');
 stage.querySelectorAll('i').forEach(n=>n.remove());
 model.rotation.y=-.16;manual=false;lastWidth=0;resize();idle();
 use.focus({preventScroll:true});
}
function playOverlay(){
 // Dibujar el primer fotograma antes del fundido. La descarga no consume tiempo de animación.
 const still=reduced.matches;
 rim.color.set(groups[Math.floor(index/3)][1]);
 rim.intensity*=1.45;
 const rest=model.position.y;
 let origin;
 function pose(x){
   const rise=1-Math.pow(1-Math.min(1,x/.39),3);
   model.position.y=rest-.24*(1-rise);
   model.rotation.y=-.83+.73*rise+.34*x;
   cam.position.set(0,.27,dist*(1.17-.16*rise-.035*x));
   cam.lookAt(0,0,0);
   draw();
 }
 if(still)home();else pose(0);
 parent.postMessage('ally-ready',location.origin);
 if(still){staticTimer=setTimeout(finish,1720);return}
 function tick(now){
   origin??=now;
   const x=Math.min(1,(now-origin)/1720);
   pose(x);
   if(x===1)finish();else raf=requestAnimationFrame(tick);
 }
 raf=requestAnimationFrame(tick);
}
function play(){
 if(playing)return finish();
 cancelAnimationFrame(idleRAF);playing=true;ctrl.enabled=false;document.documentElement.classList.add('play');resize();
 if(!embedded){
  if(parent!==window)parent.postMessage('ally-preview-start',location.origin);
  $('#skipScreen').focus({preventScroll:true});
 }
 if(!reduced.matches)for(let n=0;n<(embedded?12:40);n++){let p=document.createElement('i');p.style.left=Math.random()*96+'%';p.style.animationDelay=-Math.random()*2.4+'s';stage.append(p)}
 if(embedded)return playOverlay();
 if(reduced.matches){home();staticTimer=setTimeout(finish,3000);return}
 start=performance.now();
 function frame(t){let x=Math.min(1,(t-start)/3000),ease=1-(1-x)**3;
 model.rotation.y=-1.24+ease*1.48;cam.position.set(0,.16,dist*(1.22-.26*ease));cam.lookAt(0,0,0)
 draw();if(x===1)finish();else raf=requestAnimationFrame(frame)}
 raf=requestAnimationFrame(frame)
}
$('#skipScreen').onclick=finish;
use.onclick=play;$('#reset').onclick=()=>{manual=false;if(model)model.rotation.y=0;home();idle()};$('#prev').onclick=()=>show(index-1);$('#next').onclick=()=>show(index+1);
onkeydown=e=>{if(playing){if(e.key==='Escape')finish();return}if(embedded)return;if(e.key==='ArrowRight')show(index+1);if(e.key==='ArrowLeft')show(index-1)};
window.addEventListener('pagehide',e=>{
 if(e.persisted)return;
 ++version;cancelAnimationFrame(raf);cancelAnimationFrame(idleRAF);clearTimeout(staticTimer);
 ctrl.dispose();if(model)dispose(model);
 r.dispose?.();r.forceContextLoss?.();
});
show(Math.max(0,groups.flatMap(g=>g.slice(2)).findIndex(s=>s.startsWith(location.hash.slice(1)+'|'))))
})();
