// Los seis medallones son los mismos que usa el marcador de la partida.
(() => {
  'use strict';
  function silhouette(data, id, light) {
    // Recortar el aro y separar metal del fondo. La torre es oscura sobre fuego.
    const mask = new Uint8Array(128*128);
    for (let y=8; y<120; y++) for (let x=8; x<120; x++) {
      const i = y*128+x, r = data[i*4], g = data[i*4+1];
      if ((x-63.5)**2 + (y-63.5)**2 > 54**2) continue;
      switch (id) {
        case 'mordor': mask[i] = Math.abs(x-66)<27 && y>25 && (y<98 || Math.abs(x-66)<23) && r<94 && (y>42 || Math.abs(x-64)<6); break;
        case 'rohan':
        case 'elfos': mask[i] = r>145; break;
        case 'enanos': mask[i] = g>(y>95?108:143); break;
        default: mask[i] = g>149;
      }
    }
    const edge = [], fill = [];
    for (let i=0; i<mask.length; i++) {
      if (!mask[i]) continue;
      const border = !(mask[i-1] && mask[i+1] && mask[i-128] && mask[i+128]);
      (border ? edge : fill).push([(i%128-63.5)/54, ((i>>7)-63.5)/54]);
    }
    // Muestreo uniforme del contorno, reservando menos luces para el interior.
    function sample(points, limit, power) {
      const n = Math.min(points.length, limit);
      return Array.from({length:n}, (_,i) => {
        const [x,y] = points[Math.floor(i*points.length/n)];
        return {x,y,power, phase:Math.random()*6.28, speed:.7+Math.random()*.6};
      });
    }
    return sample(edge,light?330:620,1).concat(sample(fill,light?110:260,.52));
  }

  function spark(color) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 32;
    const g = tile.getContext('2d'), glow = g.createRadialGradient(16,16,0,16,16,16);
    glow.addColorStop(0,'#fff');
    glow.addColorStop(.14,color);
    glow.addColorStop(.38,color+'59');
    glow.addColorStop(1,color+'00');
    g.fillStyle = glow;
    g.fillRect(0,0,32,32);
    return tile;
  }

  // Una nube de puntos para toda la salva. Las posiciones se calculan en
  // metros de escena, con un plano vertical para el dibujo y profundidad
  // balística para las chispas. El agua comparte las dos luces activas.
  function fireworks(view, stars, tint, light, sound, finish) {
    const T=window.THREE, {camera,scene,lights}=view;
    const geometry=new T.BufferGeometry();
    const capacity=light ? 1800 : 4400;
    const position=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
    const energy=new T.BufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('position',position);
    geometry.setAttribute('energy',energy);
    geometry.setDrawRange(0,0);
    lights.tint.value.set(tint);
    const material=new T.ShaderMaterial({
      uniforms:{tint:lights.tint, pixels:{value:1}},
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
      vertexShader:`
        attribute vec2 energy;
        uniform float pixels;
        varying float intensity;
        void main(){
          vec4 eyePoint=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*eyePoint;
          gl_PointSize=clamp(energy.x*pixels/max(.1,-eyePoint.z),1.,96.);
          intensity=energy.y;
        }`,
      fragmentShader:`
        uniform vec3 tint;
        varying float intensity;
        void main(){
          vec2 uv=gl_PointCoord*2.-1.;
          float r=dot(uv,uv);
          float core=exp(-55.*r);
          vec3 color=mix(tint,vec3(1.),.44*core);
          float a=(.32*exp(-5.*r)+core)*intensity;
          gl_FragColor=vec4(color,a);
          #include <encodings_fragment>
        }`
    });
    const dust=new T.Points(geometry,material);
    dust.frustumCulled=false;
    dust.renderOrder=10;
    scene.add(dust);
    const shells=[
      {at:0,dx:0,scale:1}, {at:1.98,dx:-1.12,scale:.63},
      {at:2.57,dx:1.12,scale:.63}, {at:4.55,dx:0,scale:1}
    ];
    const tails=Array.from({length:light?30:62},(_,i)=>{
      const a=i*2.39996, d=1.05+Math.random()*.56;
      return {x:Math.cos(a)*d,y:Math.sin(a)*d,z:Math.random()-.5};
    });
    const forward=new T.Vector3(), right=new T.Vector3(), center=new T.Vector3(), ray=new T.Vector3();
    let count=0;
    function put(x,y,z,size,alpha){
      position.setXYZ(count,center.x+right.x*x+forward.x*z,center.y+y,center.z+right.z*x+forward.z*z);
      energy.setXY(count++,size,alpha);
    }
    const clearLights=()=>lights.flash.value.forEach(v=>v.set(0,0,0,0));
    view.dispose=()=>{
      view.frame=view.dispose=null;
      scene.remove(dust);
      geometry.dispose();
      material.dispose();
      clearLights();
    };
    view.frame=seconds=>{
      const elapsed=seconds-1.23;
      if(elapsed<0)return;
      if(elapsed>7.12 || matchMedia('(prefers-reduced-motion: reduce)').matches){
        view.dispose();
        finish();
        return;
      }
      clearLights();
      count=0;
      const skyline=lights.skyline.value;
      const wide=view.wide, aspect=camera.aspect;
      const radius=Math.min(wide ? .18:.115,aspect*(wide ? .105:.242));
      const x0=wide ? .265:.5, y0=skyline+(wide ? .223:.145);
      const fov=Math.tan(camera.fov*Math.PI/360);
      material.uniforms.pixels.value=view.pixelRatio()*innerHeight/(2*fov);
      camera.getWorldDirection(forward).setY(0).normalize();
      right.setFromMatrixColumn(camera.matrixWorld,0);
      let slot=0;
      for(const b of shells){
        const age=elapsed-b.at;
        if(age<0 || age>2.55)continue;
        const u=x0+b.dx*radius/aspect, v=y0-(b.dx ? .036:0);
        // Rayo hasta el plano de lanzamiento en alta mar.
        ray.set(u*2-1,v*2-1,.5).unproject(camera).sub(camera.position);
        center.copy(camera.position).addScaledVector(ray,28/ray.dot(forward));
        const depth=-ray.copy(center).applyMatrix4(camera.matrixWorldInverse).z;
        const r=radius*2*fov*depth*b.scale;
        const flash=lights.flash.value[slot++];
        if(age<.6){
          if(!b.launched){sound('launch');b.launched=true;}
          const height=center.y+.48;
          for(let j=0;j<28;j++){
            const t=Math.max(0,age/.6-j*.012);
            const left=(1-t)*(1-.55*t);
            put(-b.dx*left*r*.24,-height*left,0,j ? .19:.68,1-j/28);
          }
          flash.set(u,v,.28+.15*age,skyline);
          continue;
        }
        if(!b.burst){sound('boom');b.burst=true;}
        const t=age-.6, e=1-Math.exp(-7*t), fall=Math.max(0,t-.97);
        const fade=Math.max(0,1-(fall/.98)**1.5);
        flash.set(u,v,fade*b.scale*(.61+1.85*Math.exp(-6*t)+.06*Math.sin(16*t)),skyline);
        if(t<.25)put(0,0,0,4,1-t*4);
        const trail=light?6:15;
        if(t<1.6)for(const d of tails)for(let j=0;j<trail;j++){
          const a=t-j*.013;
          if(a<0)break;
          const s=r*(1-Math.exp(-3.2*a));
          put(d.x*s,d.y*s-r*.62*a*a,d.z*s,j ? .145:.27,(1-j/trail)*(1-t/1.6));
        }
        // En Canvas la Y crece hacia abajo. En el mundo 3D crece hacia arriba.
        for(const star of stars){
          const glow=.78+.22*Math.sin(13*t+star.phase);
          const s=r*(e+.053*t+.25*fall*star.speed);
          put(s*star.x+fall*.33*Math.sin(star.phase),-s*star.y-r*fall*fall*.57*star.speed,
            (star.speed-1)*s*.68,(light ? .39:.30)*glow,fade*star.power*glow);
        }
      }
      geometry.setDrawRange(0,count);
      position.needsUpdate=energy.needsUpdate=true;
    };
  }

  async function celebrate(canvas, img, id, color, light, sound, view = null) {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const finish = () => canvas.parentElement?.classList.add('still');
    if (motion.matches) return finish();
    const g = canvas.getContext('2d');
    if (!g) return finish();
    let stars;
    try {
      await img.decode();
      if (!canvas.isConnected) return;
      canvas.width = canvas.height = 128;
      g.drawImage(img,0,0,128,128);
      stars = silhouette(g.getImageData(0,0,128,128).data,id,light);
      g.clearRect(0,0,128,128);
    } catch { return finish(); }
    if (!stars.length) return finish();
    // Dar luz al color elegido sin convertir el negro en un destello invisible.
    const rgb = [1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
    const max = Math.max(...rgb);
    const tint = max<65 ? '#b9c9e8' : '#'+rgb.map(c=>Math.round(c*255/max).toString(16).padStart(2,'0')).join('');
    if (view) return fireworks(view,stars,tint,light,sound,finish);
    const tile = spark(tint);
    const rays = Array.from({length:light?28:58},(_,i) => {
      const a=i*2.39996, d=1.09+Math.random()*.46;
      return [Math.cos(a)*d, Math.sin(a)*d];
    });
    function dot(x,y,size,alpha) {
      g.globalAlpha = Math.min(1,alpha);
      g.drawImage(tile,x-size*.5,y-size*.5,size,size);
    }
    const bursts = [{t:0,x:.5,scale:1},{t:1.75,x:.255,scale:.64},{t:2.08,x:.745,scale:.64},{t:3.85,x:.5,scale:1}];
    const start = performance.now();
    function frame(now) {
      if (!canvas.isConnected) return;
      const elapsed = (now-start)/1000;
      if (motion.matches || elapsed>6.4) {
        canvas.width = 1;
        return finish();
      }
      const w=canvas.clientWidth, h=canvas.clientHeight, dpr=Math.min(light?1:2,devicePixelRatio);
      if (canvas.width!==Math.round(w*dpr) || canvas.height!==Math.round(h*dpr)) {
        canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
        g.setTransform(dpr,0,0,dpr,0,0);
        g.globalCompositeOperation='lighter';
      }
      g.clearRect(0,0,w,h);
      const radius=Math.min(.325*w,.385*h);
      for (const b of bursts) {
        const time=elapsed-b.t;
        if (time<0 || time>2.55) continue;
        const x=b.x*w, y=h*.46, r=radius*b.scale;
        if (time<.6) {
          if (!b.launched) { sound('launch'); b.launched=true; }
          for (let j=0;j<20;j++) {
            const k=Math.min(1,1-time/.6+j*.013);
            dot(x+(.5-b.x)*w*k*k, y+h*.58*k*k, j?6:20,1-j/20);
          }
          continue;
        }
        if (!b.burst) { sound('boom'); b.burst=true; }
        const t=time-.6, e=1-Math.pow(Math.max(0,1-t/.74),4), fall=Math.max(0,t-1);
        const fade=Math.max(0,1-(fall/.95)**1.5);
        if (t<.22) dot(x,y,r*1.35,1-t/.22);
        if (t<1.22) for (const [dx,dy] of rays) {
          // La estela sigue la misma trayectoria balística que la chispa.
          for (let j=0; j<(light ? 1 : 5); j++) {
            const age=t-j*.018;
            if (age<0) break;
            const s=r*(1-Math.exp(-4*age));
            dot(x+dx*s,y+dy*s+r*.35*age*age,j ? 4 : 8,(1-t/1.22)*(1-j/5));
          }
        }
        for (const star of stars) {
          const glow=.78+.22*Math.sin(13*t+star.phase);
          const s=r*(e+.055*t+fall*.25*star.speed);
          dot(x+s*star.x+fall*6*Math.sin(star.phase),y+s*star.y+r*fall*fall*.58*star.speed,
            Math.max(4,r*(light ? .11 : .087))*glow,fade*star.power*glow);
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  window.Victoria = {celebrate};
})();
