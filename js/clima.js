// Presagios · Motor visual opcional. No conoce reglas, rondas ni guardados.
(function(root) {
  'use strict';
  const T=root.THREE;
  // Luz directa e intensidad, bóveda, rebote, contraluz, horizonte, cenit,
  // color del mar, nubosidad, bruma, altura de ola y reflejo especular.
  const profiles={
    primavera:['#fff1d2',1.04,'#d7f4ff','#9f9860','#acf6ed','#99cec0','#376987','#2a9990',.38,.26,.83,.72],
    verano:   ['#ffdc9c',1.55,'#cce8ff','#dbab67','#fff7cc','#9be1f7','#185992','#0f96b5',.03,.08,.91,2.7],
    otono:    ['#ffad65',1.24,'#fedfc5','#ae7152','#ff953e','#db955f','#594157','#457575',.64,.8,1.08,.67],
    invierno: ['#c5deff',1.07,'#d7eaff','#869fbd','#deffff','#c4dbe8','#486088','#416795',.77,.62,.83,.74],
    tormenta: ['#9bb2df',.59,'#a9bade','#637389','#80b8eb','#405572','#0c1222','#164465',1,.84,2.24,.38],
    mordor:   ['#ff7844',.92,'#e19c94','#773c43','#ff410a','#ad3a21','#210f21','#552431',.91,.73,1.38,.67],
    valinor:  ['#fff0b0',1.42,'#fff6db','#d89d60','#ffdb7c','#f0c983','#293d60','#488b85',.63,.37,.69,1.65]
  };
  const names=Object.keys(profiles);
  const smooth=x=>x*x*(3-2*x);
  function blend(initial) {
    const current=names.map(k=>Number(k===initial)), from=current.slice();
    let elapsed=1, target=names.indexOf(initial);
    return {
      current,
      select(name) {
        const next=names.indexOf(name);
        if(next<0||target===next)return;
        for(let i=0;i<names.length;i++)from[i]=current[i];
        target=next;
        elapsed=0;
      },
      update(dt,still) {
        if(elapsed>=1)return;
        elapsed=Math.min(1,elapsed+dt/(still?.55:3.6));
        const t=smooth(elapsed);
        for(let i=0;i<names.length;i++)current[i]=from[i]*(1-t)+(i===target?t:0);
      }
    };
  }

  // Los dos niveles de detalle de cada región comparten material y máscara.
  // El shader del Ojo ya aporta la posición en el mundo y el sombreado del Nazgûl.
  function season(material,mountain,u) {
    const original=material.onBeforeCompile, key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'-estacion';
    material.onBeforeCompile=function(shader,renderer) {
      original.call(this,shader,renderer);
      Object.assign(shader.uniforms,u,{summit:{value:mountain?1:0}});
      shader.fragmentShader=`
        uniform vec4 cycle;
        uniform vec3 omen;
        uniform float summit, breeze;
      `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 c=diffuseColor.rgb;
        float grass=smoothstep(.001,.065,c.g-max(c.r*.91,c.b*1.14));
        float leafZone=sin(vGround.x*7.+vGround.z*3.)*.5+.5;
        c=mix(c,c*vec3(.75,1.32,.93)+vec3(.008,.028,.004),cycle.x*grass);
        vec3 amberLeaf=mix(vec3(.84,.122,.017),vec3(1.,.51,.045),leafZone);
        c=mix(c,amberLeaf*(.22+1.23*c.g),cycle.z*grass*.96);
        c=mix(c,c*vec3(.88,.77,.57),cycle.y*grass*.55);
        c=mix(c,c*vec3(.81,.54,.48),omen.y*grass);
        // La nieve baja por la ladera. La pendiente deja aflorar la roca.
        float up=smoothstep(.06,.68,dot(normal,viewMatrix[1].xyz));
        float snowLine=.65-.35*cycle.w+.032*sin(vGround.x*23.+vGround.z*19.);
        float ice=smoothstep(snowLine-.05,snowLine+.076,vGround.y);
        float snow=cycle.w*mix(.19+.39*grass,.87,summit)*(.16+.84*up);
        c=mix(c,vec3(.84,.94,1.),snow*mix(.52,1.,ice));
        c=mix(c,vec3(.95,.984,1.),summit*ice*cycle.w*(.41+.58*up));
        // Roca mojada y claros de luz sobre el terreno.
        c*=1.-omen.x*.24;
        roughnessFactor=mix(roughnessFactor,.41,omen.x*up);
        float shaft=sin(2.55*(vGround.x-.36*vGround.z)+.37*sin(breeze*.45));
        c+=omen.z*smoothstep(.62,1.,shaft)*up*vec3(.24,.158,.061);
        diffuseColor.rgb=c;
      `);
    };
  }

  const air=`
    uniform vec3 horizonColor, highColor, seaColor;
    uniform vec3 airData;
    uniform vec3 omen;
    uniform float breeze, strike;
    vec3 firmament(vec2 uv, float ratio) {
      vec2 p=vec2((uv.x-.5)*ratio, uv.y-skyline);
      vec2 flow=p*vec2(.95,3.6)+vec2(.008*breeze,.12);
      float bank=texture2D(veilMap,flow).r;
      float detail=texture2D(veilMap,flow*2.9+vec2(.015*breeze,0.)).r;
      float cloud=smoothstep(.28,.71,bank*.72+detail*.28)*airData.x;
      float band=exp(-5.3*abs(p.y));
      vec3 sky=mix(highColor*.58,horizonColor,band);
      sky=mix(sky,mix(horizonColor*.74,highColor*.34,bank),cloud);
      float sunbeam=exp(-length(p-vec2(-.135,.3))*6.);
      float rays=sin(42.*(p.x+.41*p.y)+.41*sin(breeze*.52));
      sky*=1.-.34*omen.z;
      sky+=vec3(1.,.77,.38)*sunbeam*omen.z*(1.48-1.22*cloud+.22*rays);
      sky+=vec3(.44,.62,1.)*strike*(.21+cloud*.58);
      return mix(sky,seaColor*.31,smoothstep(.0,.21,-p.y));
    }
  `;
  function seascape(ocean,u) {
    const sky=ocean.sky.material, water=ocean.water.material;
    Object.assign(sky.uniforms,u);
    Object.assign(water.uniforms,u);
    for(const m of [sky,water]) {
      m.fragmentShader=m.fragmentShader.replace('void main() {','void main(){')
        .replace('void main(){',air+'\nvoid main(){');
    }
    sky.fragmentShader=sky.fragmentShader.replace('gl_FragColor=vec4(sky,1.);',
      'gl_FragColor=vec4(firmament(uvSky,aspect),1.);');
    water.fragmentShader=water.fragmentShader
      .replace('vec3 n = normalize(vec3(slope.x',`
        slope *= 1.+omen.x*.65;
        vec3 n = normalize(vec3(slope.x`)
      .replace('sea += vec3(1.,.79,.49) * glint * .46;',`
        sea=mix(sea,seaColor*(.17+.75*sky+.7*grazing+.32*(1.-exposed)),.58);
        float flecks=smoothstep(.24,.67,swell+.27*b.x);
        sea+=horizonColor*(.15+.49*grazing)*(.42+flecks);
        sea+=vec3(1.,.84,.53)*airData.z*(glint+.32*flecks*flecks);
        sea+=vec3(.42,.63,1.)*strike*(.07+flecks*.62);`)
      .replace('foam += exposed*whitecap', 'foam += exposed*omen.x*whitecap*.84; foam += exposed*whitecap')
      .replace('if (flash[0].z > 0. && radius > 5.) {',`
        vec2 screen=projected.xy/projected.w*.5+.5;
        float cloudWisp=seaWisp(p);
        float reachW=radius+3.1*(cloudWisp-.5);
        float veil=airData.y*smoothstep(3.9,10.,reachW)*(.09+.45*cloudWisp);
        sea=mix(sea,horizonColor,veil);
        if(radius>7.)sea=mix(sea,firmament(screen,aspect),smoothstep(7.,19.,radius));
        if (flash[0].z > 0. && radius > 5.) {`);
  }

  // Cada partícula es un cuadrilátero orientado a cámara. Un solo lote, incluso
  // si se interrumpe una transición. Las trayectorias se calculan en la GPU.
  function airborne(u,mobile) {
    const geo=new T.InstancedBufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
    geo.setIndex([0,1,2,2,1,3]);
    const count=mobile?2688:4352;
    const seeds=new Float32Array(count*4);
    let s=29;
    const rand=()=>((s=Math.imul(s,16807)>>>0)/4294967296);
    for(let i=0;i<count;i++){
      const n=i%16;
      seeds.set([rand(),rand(),rand(),n<2?0:n===2?1:n<6?2:n<12?3:n<14?4:5],i*4);
    }
    geo.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));
    geo.instanceCount=count;
    const material=new T.ShaderMaterial({
      uniforms:u,transparent:true,depthWrite:false,toneMapped:false,
      vertexShader:`
        attribute vec4 seed;
        uniform vec4 cycle;
        uniform vec3 omen;
        uniform float breeze;
        varying vec2 localUV;
        varying vec4 pigment;
        varying float kind;
        void main(){
          float t=breeze, k=seed.w;
          kind=k;
          float gust=sin(t*1.35+seed.x*29.);
          float life=seed.y, drift=.16, speed=-.13, size=.032, angle=0.;
          float opacity=cycle.x*.66;
          vec3 tint=vec3(1.,.88,.34);
          if(k==1.){
            drift=1.12;speed=.52;size=.086;angle=t*2.7+gust*2.4;
            tint=mix(vec3(.91,.18,.018),vec3(1.,.69,.06),seed.z);
            opacity=cycle.z;
          }else if(k==2.){
            drift=.31;speed=.55;size=.034;
            tint=vec3(.85,.96,1.);opacity=cycle.w*.98;
          }else if(k==3.){
            drift=2.65;speed=8.9;size=.012;
            tint=vec3(.57,.75,1.);opacity=omen.x*.48;
          }else if(k==4.){
            drift=.61;speed=-.51;size=.032;angle=gust*3.;
            tint=mix(vec3(.25,.18,.16),vec3(1.,.29,.018),step(.46,seed.y));
            opacity=omen.y;
          }else if(k==5.){
            drift=.09;speed=-.25;size=.061;
            tint=vec3(1.,.85,.32);opacity=omen.z*(.67+.32*gust);
          }
          if(opacity<.002){gl_Position=vec4(2.,2.,2.,1.);return;}
          life=fract(seed.y-t*speed*(.82+.42*seed.x)/6.);
          float x=fract(seed.x+t*drift/15.);
          vec3 p=vec3((x-.5)*15.,life*6.,seed.z*18.-9.);
          if(k!=3.)p+=vec3(.23*gust,.09*sin(t*1.7+seed.z*42.),.23*cos(2.*seed.y+t));
          vec4 mv=viewMatrix*vec4(p,1.);
          opacity*=smoothstep(.0,.08,min(life,1.-life))*smoothstep(0.,.04,min(x,1.-x));
          opacity*=smoothstep(.48,2.1,-mv.z);
          pigment=vec4(tint,opacity);
          localUV=position.xy;
          vec2 offset=position.xy*size*(.6+.75*seed.y)*clamp(-mv.z*.12,.72,2.1);
          if(k==3.) {
            vec2 dir=(viewMatrix*vec4(-.28,1.,0.,0.)).xy;
            offset=vec2(dir.y,-dir.x)*offset.x+dir*offset.y*14.;
          }else{
            if(k==1.||k==4.)offset.x*=.18+.48*abs(gust);
            offset=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*offset;
          }
          mv.xy+=offset;
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`
        varying vec2 localUV;
        varying vec4 pigment;
        varying float kind;
        void main(){
          vec2 p=abs(localUV);
          float r=length(p);
          float alpha=1.-smoothstep(.12,1.,r);
          if(kind==1.)alpha=1.-smoothstep(.84,1.,p.x+p.y*p.y);
          if(kind==3.)alpha=(1.-p.x)*(1.-p.y*p.y);
          if(kind==5.)alpha=exp(-r*r*5.)+.52*exp(-min(p.x,p.y)*19.)*(1.-max(p.x,p.y));
          gl_FragColor=vec4(pigment.rgb,alpha*pigment.a);
          #include <encodings_fragment>
        }`
    });
    const dust=new T.Mesh(geo,material);
    dust.frustumCulled=false;
    dust.renderOrder=9;
    return dust;
  }

  // Los haces se abren al acercarse al tablero. El relieve tapa su base.
  function shafts(u) {
    const positions=[],indices=[];
    for(const [x,z,width] of [[-3.85,-2,1.35],[-2.2,-1,.52],[.61,.3,1.12],[3.16,1.1,.69]]) {
      const i=positions.length/3;
      for(const h of [0,1])for(const side of [-1,1])positions.push(x,h,z,side*width);
      indices.push(i,i+1,i+2,i+2,i+1,i+3);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('beam',new T.Float32BufferAttribute(positions,4));
    geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(positions.length/4*3),3));
    geo.setIndex(indices);
    const m=new T.ShaderMaterial({
      uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
      vertexShader:`
        attribute vec4 beam;
        uniform float breeze;
        varying vec2 q;
        void main(){
          float h=beam.y;
          vec3 pos=vec3(beam.x-3.4*h-.15*sin(breeze*.45),h*8.,beam.z-1.6*h);
          vec4 mv=viewMatrix*vec4(pos,1.);
          mv.x+=beam.w*(1.-.78*h);
          q=vec2(sign(beam.w),h);
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`
        uniform vec3 omen;
        varying vec2 q;
        void main(){
          float edge=1.-smoothstep(.08,1.,abs(q.x));
          float veil=smoothstep(.0,.28,q.y)*(1.-smoothstep(.72,1.,q.y));
          float fine=.69+.21*cos(q.x*13.)+.1*cos(q.x*25.);
          gl_FragColor=vec4(1.,.80,.4,omen.z*veil*edge*fine*.36);
        }`
    });
    const mesh=new T.Mesh(geo,m);
    mesh.frustumCulled=false;
    mesh.renderOrder=8;
    return mesh;
  }

  function create(view,state,initial='primavera') {
    const {scene,renderer,sun,hemi,rim,eye,tower,ocean,hexGroups,controls,seaWaves,reducedMotion}=view;
    const transition=blend(initial), weights=transition.current;
    const mobile=matchMedia('(pointer:coarse)').matches||Math.min(screen.width,screen.height)<700;
    const color=()=>({value:new T.Color()});
    const u={cycle:{value:new T.Vector4()},omen:{value:new T.Vector3()},
      horizonColor:color(),highColor:color(),seaColor:color(),
      airData:{value:new T.Vector3()},breeze:{value:0},strike:{value:0}};
    const palettes=Object.values(profiles).map(p=>p.map(x=>typeof x==='string'?new T.Color(x):x));
    function mixColor(out,index){
      out.setRGB(0,0,0);
      for(let i=0;i<weights.length;i++){
        const c=palettes[i][index], w=weights[i];
        out.r+=w*c.r;out.g+=w*c.g;out.b+=w*c.b;
      }
    }
    function mix(index){
      let n=0;
      for(let i=0;i<weights.length;i++)n+=weights[i]*palettes[i][index];
      return n;
    }
    const particles=airborne(u,mobile),rays=shafts(u);
    scene.add(particles,rays);
    seascape(ocean,u);
    hexGroups.forEach((g,i)=>{
      const relief=g.userData.relief;
      if(relief)season(relief.children[0].material,state.hexes[i].t==='mountains',u);
    });
    const height=seaWaves.map(v=>v.w), capacity=particles.geometry.instanceCount;
    let tide=0;
    const api={
      select:transition.select,
      // En un primer plano la cámara debe orbitar a la altura de las piezas.
      focus(){
        const h=controls.target.y;
        const max=.36+Math.max(0,controls.getDistance()-4)*.21;
        if(h<=max)return;
        controls.target.y=max;
        view.camera.position.y-=h-max;
        view.camera.updateMatrixWorld();
      },
      get storm(){return weights[4]>.34;},
      advance(dt){
        const still=reducedMotion.matches;
        transition.update(dt,still);
        u.cycle.value.fromArray(weights);
        u.omen.value.fromArray(weights,4);
        u.airData.value.set(mix(8),mix(9),mix(11));
        mixColor(u.horizonColor.value,5);
        mixColor(u.highColor.value,6);
        mixColor(u.seaColor.value,7);
        const swell=still?1:mix(10);
        seaWaves[0].w=height[0]*swell;
        seaWaves[1].w=height[1]*swell;
        tide+=dt*(still?1:.76+.26*swell);
        if(!still)u.breeze.value+=dt;
        rays.visible=weights[6]>.001;
        particles.visible=!still && weights[1]<.999;
        particles.geometry.instanceCount=renderer.getPixelRatio()<=1 ? capacity*.625 : capacity;
        return tide;
      },
      light(){
        const [spring,,fall,winter,rain,shadow,gold]=weights;
        const fog=mix(9), dist=controls.getDistance();
        const flash=u.strike.value=api.storm&&!reducedMotion.matches ?
          rain*Math.max(tower.lightning.material.opacity*Number(tower.lightning.visible),
            .67*Math.max(0,1-Math.abs(tower.stormTime-.13)*4.5)) : 0;
        mixColor(sun.color,0);
        mixColor(hemi.color,2);
        mixColor(hemi.groundColor,3);
        mixColor(rim.color,4);
        sun.intensity=mix(1)+flash*.85;
        hemi.intensity=.55+.13*spring+.12*winter+.4*flash;
        rim.intensity=.38+.21*fall+.88*shadow+.48*gold+.75*flash;
        scene.fog.color.copy(u.horizonColor.value);
        scene.fog.near=Math.max(2.6,dist+2.55-3.5*fog);
        scene.fog.far=dist+27-15*fog;
        if(!tower.g.visible)return;
        tower.model.material.uniforms.mist.value.copy(scene.fog.color);
        tower.model.material.uniforms.fire.value*=1+shadow*.7;
        eye.halo.material.opacity*=1+shadow*1.84;
        eye.eyeS.scale.multiplyScalar(1+shadow*.19);
        eye.cm.uniforms.uA.value*=1+.59*shadow;
        for(const sp of tower.clouds){
          if(sp.userData.back)sp.material.opacity*=.42+shadow*1.72;
          else{
            sp.material.color.copy(scene.fog.color);
            sp.material.opacity*=.41+.63*fog;
          }
        }
      }
    };
    api.advance(0);
    return api;
  }
  root.Presagios={create,blend,names};
})(typeof window==='undefined'?globalThis:window);
