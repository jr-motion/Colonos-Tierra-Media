// Geometría y formación del estudio privado volcan.html.
window.WarScene=async function(env,st){
 const T=THREE,V=T.Vector3,cam=env.camera,orbit=env.controls,tower=env.tower;
 const graph=Rules.graph(st),scene=new T.Object3D();
 const originalShader=tower.model.material.fragmentShader;
 const visibility=tower.clouds.map(o=>o.visible);
 let lower,time=0;
 const loader=new T.GLTFLoader(),models={};
 const files=Promise.all([5,6,4,8,10].flatMap(id=>[id,id+"-far"]).map(async id=>{
 const obj=(await loader.loadAsync('assets/marcha/'+id+'.glb')).scene;
 obj.traverse(m=>{if(m.isMesh)models[id]=m.geometry})
 }));
 await files;
 env.scene.add(scene);
 scene.name='Mordor';
 // Compute once, including empty sea lanes, the water hex and the offshore moorings.
 const north=Math.min(...graph.V.map(v=>v.z),...graph.E.filter(e=>e.sea).map(e=>e.z-.65),
   ...st.ports.map(({e})=>{const p=graph.E[e];return p.z*(1+1.05/Math.hypot(p.x,p.z))-.55}),
   ...env.portGroups.map(port=>new T.Box3().setFromObject(port).min.z),st.navigation?-8.2:0);
 // Local terrain ends at -4.2 with ±.012 jitter. Keep a clear strip of water.
 const gap=Math.max(0,-4.18-north+.55);
 scene.position.z=-gap;
 env.ocean.volume.offsetZ.value=gap;
 function mat(color,metalness=.1,roughness=.66){return new T.MeshStandardMaterial({color,metalness,roughness})}
 function mesh(parent,g,m,x,y,z){let a=new T.Mesh(g,m);parent.add(a);a.position.set(x,y,z);a.receiveShadow=true;return a}
 const iron=mat(0x413837,.52),gold=mat(0xd19a48,.52),bronze=mat(0xc6ab85,.45,.39),dark=mat(0x29272a),groups=[],fires=[];
 const cyl=(r,b,h,n=24)=>new T.CylinderGeometry(r,b,h,n);
 const tex=document.createElement('canvas');tex.width=tex.height=96;
 const ctx=tex.getContext('2d'),g=ctx.createRadialGradient(48,48,0,48,48,48);
 g.addColorStop(0,'#ffdea6');g.addColorStop(.28,'#ff761888');g.addColorStop(1,'#ff490000');ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
 const halo=new T.SpriteMaterial({map:new T.CanvasTexture(tex),transparent:true,blending:T.AdditiveBlending,depthWrite:false});
 const flame=new T.MeshBasicMaterial({color:0xffdd72});
 // Distances run from the tower towards the shore. Keep the track on the same height field as the cliffs.
 const {sin,cos,abs,exp,max,min,hypot}=Math,clamp=x=>max(0,min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x));
 let seed=341;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const center=z=>.87*sin((z+7.86)*1.12)-.12;
 const grade=z=>.31+.050*(-5.5-z);
 const ramp=(x,z)=>abs(x-center(z))/hypot(1,.9744*cos((z+7.86)*1.12));
 const vx=1.89,vz=-10.64;
 function at(x,z){
   const d=ramp(x,z),r=hypot((x+.08)/3.76,(z+10.16)/5.25);
   const broken=.027*sin(z*9+x*3)+.024*cos(13*x-z*4)+.019*sin(21*z+17*x);
   const coast=smooth((1.03-r+broken)/.19);
   const ridge=(.45+.13*sin(z*2.7+x*3)+.1*cos(x*8-z*4)+broken*2)*smooth((-z-5)/3);
   const peaks=1.28*exp(-((x+2.25)**2+(z+10.1)**2)/.88);
   const ash=grade(z)+smooth((d-.41)/.66)*(ridge+peaks-.36)+broken*.07;
   const rad=hypot(x-vx,z-vz),a=Math.atan2(x-vx,z-vz);
   const cone=2.58-1.29*rad+.09*sin(11*a+rad*3)+.052*sin(23*a)+.034*sin(51*a+rad*6);
   const mountain=min(cone,1.98+rad*1.49);
   const height=ash+max(0,mountain-ash)*smooth((d-.44)/.41);
   return -.42+(height+.42)*max(coast, smooth((.75-d)/.28)*smooth((-z-4.77+broken*1.65-.42*d*d)/.33)*smooth((z+14)/1.2));
 }
 function pose(k,side=0){
   const z=-10.64+.738*k,a=Math.atan(.9744*cos((z+7.86)*1.12));
   const x=center(z)+side*cos(a),zz=z-side*sin(a);
   return [new V(x,grade(zz)+.012,zz),a]
 }
 const terrain=new T.PlaneGeometry(8.7,11.8,154,204);terrain.rotateX(-Math.PI/2);
 const verts=terrain.attributes.position,colors=[];
 for(let i=0;i<verts.count;i++){
   const x=verts.getX(i)+.026*(rnd()-.5),z=verts.getZ(i)-10.1+.024*(rnd()-.5),d=ramp(x,z);
   const h=at(x,z),edge=smooth((d-.29+rnd()*.068)/.16);
   const tint=new T.Color(0x80563c).lerp(new T.Color(0x3a333a),edge).multiplyScalar(.69+rnd()*.43+max(0,h-1)*.3);
   const rad=hypot(x-vx,z-vz);
   if(rad<1.6){
     const glow=exp(-max(0,rad-.31)*7);
     tint.r+=glow*1.28;tint.g+=glow*.125;tint.b+=glow*.005
   }
   if(d<.38)tint.multiplyScalar(.84+.19*sin(z*53+x*14)+.08*cos(68*x));
   colors.push(tint.r,tint.g,tint.b);verts.setXYZ(i,x,h,z)
 }
 // Drop the submerged sheet, including the part visible through the shallow-water shader.
 const coastFaces=[],index=terrain.index.array;
 for(let j=0;j<index.length;j+=3){
   const a=index[j],b=index[j+1],c=index[j+2];
   if(max(verts.getY(a),verts.getY(b),verts.getY(c))>-.029)coastFaces.push(a,b,c)
 }
 terrain.setIndex(coastFaces);
 terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.computeVertexNormals();
 mesh(scene,terrain,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1}),0,0,0);
 // Weathered basalt spires, batched into one draw call.
 const basalt=new T.InstancedMesh(new T.DodecahedronGeometry(1),mat(0x38343d),1250),dummy=new T.Object3D();
 let count=0;
 for(let i=0;i<3000&&count<1250;i++){
   let x=rnd()*7.8-3.9,z=-5-rnd()*10,y=at(x,z),d=ramp(x,z);
   if(y<-.036||d<.478||hypot(x-vx,z-vz)<1.36)continue;
   let r=min((d-.4)*.36,.018+rnd()**3*.25);
   dummy.position.set(x,y-.22*r,z);dummy.scale.set(r,r*(.5+rnd()*2.9),r*.78);
   dummy.rotation.set(rnd()*.6,rnd()*4,-Math.sign(x)*rnd()*.45);dummy.updateMatrix();
   basalt.setMatrixAt(count,dummy.matrix);basalt.setColorAt(count++,new T.Color().setScalar(.46+rnd()*.84))
 }
 basalt.count=count;basalt.frustumCulled=false;scene.add(basalt);
 // The tower shares one continuous, opaque silhouette from the sea to the crown.
 const forge=new T.Object3D();scene.add(forge);
 const steel=mat(0x282735,.42,.53),edgeMetal=mat(0x56505a,.53,.42);
 const coal=new T.MeshBasicMaterial({color:0xff6419,toneMapped:false});
 const batches=[];
 function pieces(parent,geometry,material){
   const parts=[];
   batches.push(()=>{
     if(!parts.length)return;
     const inst=new T.InstancedMesh(geometry,material,parts.length);
     parts.forEach((v,i)=>inst.setMatrixAt(i,v));inst.frustumCulled=false;parent.add(inst)
   });
   return (x,y,z,w,h,d,ry=0,rz=0)=>{
     dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,ry,rz);dummy.updateMatrix();parts.push(dummy.matrix.clone())
   }
 }
 const block=new T.BoxGeometry(),spire=cyl(.001,.5,1,6);
 if(tower){
   tower.g.position.z=-13.6-gap;
   // Resume builds the beam at full strength. Re-anchor both light and mesh after moving the crown.
   const {eye,coneShape,ocean}=env,origin=eye.eyeS.getWorldPosition(new V());
   coneShape(eye.pos,eye.r*.97,1,origin);
   eye.light.position.copy(origin);
   eye.light.target.position.copy(eye.pos);
   eye.light.angle=Math.atan(eye.r*.9/origin.distanceTo(eye.pos));
   ocean.water.material.uniforms.towerXZ.value.set(origin.x,origin.z);
   lower=new T.Object3D();tower.g.add(lower);lower.position.y=-6.4;
   const crown=tower.model.material;
   crown.fragmentShader=crown.fragmentShader.replace('smoothstep(-3.1,-.77,y)','1.').replace('fade*smoothstep(-3.55,-1.35,y)','fade');
   crown.needsUpdate=true;
   // Keep the backlight, thinning the bank of fog that previously hid the missing shaft.
   tower.clouds.forEach((v,i)=>{if(!v.userData.back&&i!==5&&i!==9)v.visible=false});
   const shaft=mat(0x20202c,.3),rib=pieces(lower,block,steel),fin=pieces(lower,spire,edgeMetal),slit=pieces(lower,block,coal);
   const profile=[[0,1.52],[.9,1.41],[1.16,1.42],[1.22,1.25],[2,1.08],[2.12,1.22],[2.26,1.22],[2.33,1.03],[3.25,.87],[3.35,.96],[3.5,.96],[3.61,.81],[4.3,.73]];
   const core=new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),32);
   mesh(lower,core,shaft,0,0,0);
   for(let j=0;j<24;j++){
     let a=j*Math.PI/12,x=sin(a),z=cos(a),large=j%3===0;
     rib(1.16*x,1.17,1.16*z,large?.32:.14,2.24,large?.59:.32,a);
     fin(1.26*x,2.26,1.26*z,large?.46:.21,large?1.98:.88,large?.63:.36,a);
     rib(.895*x,2.78,.895*z,.11,1.23,.29,a);
     fin(.935*x,3.55,.935*z,.16,large?1.4:.82,.19,a);
     let b=a+Math.PI/24;
     for(let [r,y] of [[1.23,1.69],[1.226,2.18],[1.006,2.71],[.966,3.42],[.8,3.86]]){
       if(rnd()<.42)continue;
       slit(r*sin(b),y,r*cos(b),.028,y===2.18||y===3.42?.068:.125,.046,b)
     }
   }
 }
 // The two iron leaves retract into the cliff before the first rank arrives.
 const gate=new T.Object3D(),doors=[];
 let [hinge,angle]=pose(1.57);forge.add(gate);gate.position.copy(hinge);gate.rotation.y=angle;
 const wall=pieces(gate,block,steel),trim=pieces(gate,block,edgeMetal),needles=pieces(gate,spire,steel),windows=pieces(gate,block,coal);
 for(let side of [-1,1]){
   let x=.74*side;
   wall(x,.29,0,.49,1.48,.46);
   for(let y of [.13,.79,1.02])trim(x,y,0,.55,.067,.52);
   for(let k=-2;k<=2;k++){
     const px=x+k*.098;
     trim(px,.37,.242,.043,1.25,.072);
     needles(px,1.12,.185,.092,k===0?.73:.38,.11);
     if(k!==2)windows(px+.05,.905,.235,.026,.097,.022)
   }
   for(let k=0;k<8;k++){
     const px=(1.03+.132*k)*side,y=.78-.043*k;
     wall(px,y-.6,0,.14,1.2,.25);trim(px,y,0,.138,.047,.29);needles(px,y+.066,0,.088,.26,.1)
   }
   const door=new T.Object3D();gate.add(door);doors.push({door,side});
   const bars=pieces(door,block,edgeMetal),tips=pieces(door,spire,iron);
   mesh(door,block,steel,0,.33,0).scale.set(.512,.72,.084);
   for(let k=-3;k<=3;k++){
     bars(k*.073,.351,.052,.025,.703,.046);
     tips(k*.073,.72,0,.066,.24-.022*k*side,.074)
   }
   for(let y of [.11,.59])bars(0,y,.077,.514,.035,.026);
   for(let d of [-1,1])bars(0,.35+d*.108,.09,.49,.032,.026,0,d*side*.46)
 }

 // Lava follows the actual height field. A narrow bright current flows inside each dark crust.
 const pulse={value:0},heat={value:0};
 const molten=new T.ShaderMaterial({uniforms:{clock:pulse,charge:heat},side:T.DoubleSide,
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 v;uniform float clock,charge;
 void main(){float t=v.y*40.-clock*1.9;
 float q=.5+.3*sin(t+sin(v.x*12.+t*.4))+.2*sin(t*3.1+v.x*19.);
 float hot=1.-smoothstep(.05,.52,abs(v.x-.5)+.095*sin(t*1.7));
 vec3 c=mix(vec3(.13,.006,.003),vec3(1.,.049,.002),hot);
 c+=vec3(.92,.56,.056)*hot*hot*(q+.26+charge*.38);
 gl_FragColor=vec4(c,1.);
 #include <encodings_fragment>
 }`});
 const rivers=[],flowUV=[],faces=[];
 function flow(a,r0,r1,width,sway){
   const base=rivers.length/3;
   for(let j=0;j<=96;j++){
     let f=j/96,r=r0+(r1-r0)*f,b=a+sway*(sin(f*9+a)+.34*sin(f*22)+.09*sin(f*71));
     let w=width*(.72+.29*sin(f*17)+.18*cos(f*45))*(1-smooth((f-.72)/.28));
     for(let k=0;k<=4;k++){
       let d=(k-2)*w*.5,x=vx+sin(b)*r+cos(b)*d,z=vz+cos(b)*r-sin(b)*d;
       rivers.push(x,at(x,z)+.032,z);flowUV.push(k/4,f);
       let n=base+j*5+k;if(j*k)faces.push(n-6,n-5,n,n-6,n,n-1)
     }
   }
 }
 for(const p of [[.28,.04,1.96,.115,.155],[-.76,.04,1.59,.081,.18],[1.45,.04,1.48,.062,.105],[2.85,.04,1.82,.095,.15],[-1.95,.04,1.33,.056,.09],[.53,.61,1.79,.043,.12]])flow(...p);
 const rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(rivers,3));rg.setAttribute('uv',new T.Float32BufferAttribute(flowUV,2));rg.setIndex(faces);mesh(forge,rg,molten,0,0,0);
 const pit=mesh(forge,cyl(.31,.22,.21,32),coal,vx,2.14,vz);
 const bloom=new T.Sprite(halo.clone());bloom.position.set(vx,2.39,vz);bloom.renderOrder=6;forge.add(bloom);
 // A single points buffer carries the sparks. No per-particle lights.
 const sparks=new T.BufferGeometry(),dust=new Float32Array(164*3);
 sparks.setAttribute('position',new T.BufferAttribute(dust,3));
 const ember=new T.Points(sparks,new T.PointsMaterial({color:0xff8437,map:halo.map,size:.064,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
 ember.frustumCulled=false;ember.renderOrder=6;forge.add(ember);
 const plume=[];
 if(tower&&tower.clouds.length){
   const ash=tower.clouds[0].material.map;
   for(let k=0;k<9;k++){
     const sprite=new T.Sprite(new T.SpriteMaterial({map:ash,transparent:true,depthWrite:false,color:0x27202a}));
     sprite.renderOrder=5;plume.push(sprite);forge.add(sprite)
   }
 }
 function breathe(t){
   let power=.25+cursor/10+(cursor>6?.32:0);
   pulse.value=t;heat.value=power;
   bloom.scale.setScalar(1.38+power+.14*sin(t*5));pit.material.color.setRGB(1,.17+.08*sin(t*3)+.09*power,.008);
   for(let i=0;i<164;i++){
     let u=(i*.618+t*(.22+.042*(i%6)))%1,b=i*39.4,r=.14+u*.84;
     dust[i*3]=vx+cos(b)*r+.41*u;
     dust[i*3+1]=2.27+u*(1-u)*(1.6+power*2.7+.3*(i%9))-.55*u;
     dust[i*3+2]=vz+sin(b)*r
   }
   sparks.attributes.position.needsUpdate=true;
   plume.forEach((s,i)=>{
     let u=(i/9+t*.083)%1;
     s.position.set(vx+.97*u+.12*sin(14*u),2.43+u*3.8,vz-.48*u);
     s.scale.setScalar(.91+2.64*u);s.material.rotation=i*11+u*.84;
     s.material.opacity=.57*sin(Math.PI*u)**.7;
     s.material.color.setRGB(.026+.34*exp(-u*11),.021+.042*exp(-u*11),.032)
   })
 }
 // Soft, baked pools of light keep the cost independent of the torch count.
 const lit=terrain.attributes.color, baseTint=lit.array.slice(), patches=[];
 const wick=new T.OctahedronGeometry(.043,1);
 const stem=pieces(scene,cyl(.034,.064,.204,8),iron);
 const cap=pieces(scene,cyl(.071,.041,.067,10),gold);
 const rim=pieces(scene,cyl(.074,.074,.022,10),iron);
 for(let i=1;i<=7;i++)for(let side of [-.414,.414]){
   const [p]=pose(i,side),{x,y,z}=p;
   stem(x,y+.062,z,1,1,1,0);
   cap(x,y+.179,z,1,1,1,0);
   rim(x,y+.211,z,1,1,1,0);
   const patch=[];
   for(let j=0;j<verts.count;j++){
     let r=(x-verts.getX(j))**2+(z-verts.getZ(j))**2;
     if(r<.21)patch.push([j*3,exp(-r*22)])
   }
   patches.push({patch,i});
   let f=mesh(scene,wick,flame,x,y+.277,z);
   let h=new T.Sprite(halo);h.renderOrder=5;scene.add(h);h.position.copy(f.position);fires.push({f,h,i})
 }
 batches.forEach(build=>build());
 let light=new T.PointLight(0xff9a49,1.35,1.55);scene.add(light);
 const squad=[[10,0,0,.60],[5,.77,-.156,.31],[6,.77,.156,.32],[4,1.38,0,.57],[8,2.03,0,.42]];
 const soldiers=[];
 for(const [id,lag,side,size] of squad){
   const u=new T.Group();groups.push(u);scene.add(u);
   const r=id===10?.24:id===8?.177:.128;
   mesh(u,cyl(r,r+.008,.034),dark,0,.016,0);
   mesh(u,cyl(r,r,.009),gold,0,.032,0);
   const model=mesh(u,models[id],bronze,0,.037,0);model.scale.setScalar(size);model.castShadow=true;
   soldiers.push({unit:u,model,near:models[id],far:models[id+'-far'],size});
 }
 // Select by apparent size with hysteresis. Both geometries stay resident.
 const samplePos=new V();
 function detail(){
   const focal=.5/Math.tan(cam.fov*Math.PI/360);
   for(const {unit,model,near,far,size} of soldiers){
     samplePos.copy(unit.position);samplePos.y+=size*.45;samplePos.z-=gap;
     const limit=size*focal/(model.geometry===near?.063:.078);
     model.geometry=cam.position.distanceToSquared(samplePos)<limit*limit?near:far;
   }
 }
 let litStep=-1;
 let cursor=st.war.step,move=null;
 function place(){
   const mark=Math.floor(cursor+.035);
   if(mark!==litStep){
     litStep=mark;lit.array.set(baseTint);
     for(const {patch,i} of patches)if(i<=mark)for(const [j,gain] of patch){
       lit.array[j]+=.42*gain;lit.array[j+1]+=.092*gain;lit.array[j+2]+=.01*gain
     }
     lit.needsUpdate=true
   }
   const open=smooth((cursor-.58)/.42);
   for(const {door,side} of doors)door.position.x=side*(.257+.52*open);
   groups.forEach((unit,i)=>{
     let [,lag,side]=squad[i],[p,a]=pose(cursor-lag,side);
     unit.position.copy(p);unit.rotation.y=a;
   });
   light.position.copy(pose(cursor,-.32)[0]);light.position.y+=.58;
   for(const {f,h,i} of fires)f.visible=h.visible=i<=cursor+.035;
 }

 const reduced=env.reducedMotion.matches;
 let step=cursor,battles=st.war.battles,reset=0;
 place();detail();
 function sync(w){
   const attack=w.battles!==battles;
   battles=w.battles;
   if(!attack && (reset || step===w.step))return;
   step=attack?7:w.step;
   reset=attack?1.8:0;
   move={from:cursor,t:0};
 }
 function advance(dt){
   time+=dt;
   if(reset && (reset=Math.max(0,reset-dt))===0){
     cursor=step=0;move=null;place();
   }
   if(move){
     move.t=reduced?1:min(1,move.t+dt*1.55);
     cursor=move.from+(step-move.from)*smooth(move.t);
     place();if(move.t===1)move=null;
   }
   if(!reduced || move || time===dt)breathe(reduced?0:time);
   detail();
 fires.forEach(({f,h},i)=>{let v=reduced?1:1+.16*Math.sin(time*8+i*14)+.09*Math.sin(time*17+i);h.scale.setScalar(.43*v);f.scale.y=1.8*v})

 }
 function focus(){
   if(!scene.parent)return false;
   const target=new V(0,.85,-8.12-gap);
   const distance=Math.max(4.72,3.32/cam.aspect)/Math.tan(cam.fov*Math.PI/360);
   orbit.target.copy(target);
   cam.position.copy(target).add(new V(.18,.69,.71).normalize().multiplyScalar(distance));
   cam.lookAt(target);orbit.update();return true;
 }
 function dispose(){
   env.scene.remove(scene);
   tower.g.remove(lower);
   tower.model.material.fragmentShader=originalShader;
   tower.model.material.needsUpdate=true;
   tower.clouds.forEach((o,i)=>o.visible=visibility[i]);
   const resources=new Set(Object.values(models));
   for(const node of [scene,lower])node.traverse(o=>{
     if(o.isInstancedMesh)o.dispose();
     if(!o.isSprite && o.geometry)resources.add(o.geometry);
     if(o.material)resources.add(o.material);
   });
   halo.map.dispose();
   for(const item of resources)item.dispose();
 }
 return {focus,sync,advance,dispose};
};
