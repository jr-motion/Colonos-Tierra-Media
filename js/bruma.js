// Bancos costeros de Lindon. Una textura compartida, sin partículas ni pases de pantalla.
(function(root) {
  'use strict';
  const T = root.THREE;
  let map;
  function smooth(x) { x=Math.max(0,Math.min(1,x)); return x*x*(3-2*x); }
  function cloudMap() {
    if (map) return map;
    const w=256, h=160, pixels=new Uint8Array(w*h*4);
    // Ruido local determinista. La decoración no consume azar de la partida.
    const grid=new Float32Array(128*128);
    let seed=3187;
    for (let i=0;i<grid.length;i++) {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      grid[i]=seed/4294967296-.5;
    }
    const at=(x,y)=>grid[(x&127)+128*(y&127)];
    const mix=(a,b,t)=>a+(b-a)*t;
    function noise(x,y) {
      const i=Math.floor(x), j=Math.floor(y), u=smooth(x-i);
      return mix(mix(at(i,j),at(i+1,j),u),mix(at(i,j+1),at(i+1,j+1),u),smooth(y-j));
    }
    for(let j=0;j<h;j++) for(let i=0;i<w;i++){
      const u=(i+.5)/w, v=(j+.5)/h, x=u*8, y=v*5;
      const n=noise(x,y)+.52*noise(x*2,y*2)+.26*noise(x*4,y*4)+.13*noise(x*8,y*8);
      const rim=Math.min(Math.hypot((u-.34)*2.95,(v-.44)*2.42),
                         Math.hypot((u-.65)*3.1,(v-.46)*2.38),
                         Math.hypot((u-.51)*2.6,(v-.59)*2.48));
      const edge=Math.min(u,1-u,v,1-v);
      const alpha=smooth((1-rim+n*.26)/.46)*smooth(edge/.115);
      const light=Math.min(1,Math.max(0,.61+.43*n+.26*(v-.5)-.27*rim));
      const k=(i+j*w)*4;
      pixels[k]=151+104*light;
      pixels[k+1]=179+76*light;
      pixels[k+2]=198+55*light;
      pixels[k+3]=255*alpha;
    }
    map=new T.DataTexture(pixels,w,h);
    map.encoding=T.sRGBEncoding;
    map.minFilter=map.magFilter=T.LinearFilter;
    map.needsUpdate=true;
    return map;
  }

  function bank(parent,id,initial) {
    // El padre separado mantiene ocultos relieve, números y sombras aunque
    // la animación de entrada cambie la visibilidad de cada loseta.
    const land=new T.Group(), fog=new T.Group(), sign=id===1 ? -1 : 1;
    parent.add(land,fog);
    const props={map:cloudMap(),transparent:true,depthWrite:false,toneMapped:false};
    const base=new T.Mesh(new T.PlaneGeometry(8,5.25),new T.MeshBasicMaterial(props));
    base.rotation.x=-Math.PI/2;
    base.rotation.z=id===1 ? Math.PI : 0;
    base.renderOrder=3;
    fog.add(base);
    const wisps=[];
    for (let i=0;i<6;i++) {
      const puff=new T.Sprite(new T.SpriteMaterial(props));
      puff.renderOrder=4;
      wisps.push(puff);
      fog.add(puff);
    }
    let stage=initial, progress=initial;
    function sync(next,animate) {
      stage=next;
      if (!animate) progress=next;
    }
    function update(dt,time,low,reduced) {
      progress=reduced ? stage : Math.min(stage,progress+dt*1.12);
      const near=smooth(progress), open=smooth(progress-1);
      const t=reduced ? 0 : time;
      land.visible=stage===2;
      land.position.y=land.visible ? -.94*(1-smooth((progress-1)/.8)) : 0;
      fog.visible=progress<2;
      if (!fog.visible) return 0;
      fog.position.set(.045*Math.sin(t*.27+id),.125+.23*open,sign*(7.35+.46*near+.64*open));
      base.scale.set(1-.12*near,1-.16*near,1);
      base.material.opacity=(1-open)*(.99-.24*near);
      wisps.forEach((p,i)=>{
        p.visible=!low || i%2===0;
        if(!p.visible)return;
        const phase=2.4*i+id, side=i%2 ? 1 : -1;
        const wind=Math.sin(phase+t*.31);
        p.position.set(side*(.33+.79*Math.floor(i/2)+open*1.35)+wind*.22,
          .24+.13*Math.cos(phase+t*.41)+open*.32,
          sign*(.6*Math.sin(phase)+.12*wind));
        p.scale.set(3.55+.36*wind,1.67+.26*Math.cos(phase+t*.25),1);
        p.material.opacity=(1-open)*(.78-.19*near);
      });
      return 1-near;
    }
    update(0,0,false,false);
    function dispose(){
      base.geometry.dispose();
      base.material.dispose();
      for (const p of wisps) p.material.dispose();
      fog.removeFromParent();
      land.removeFromParent();
    }
    return {land,fog,update,sync,dispose};
  }
  root.LindonMist={bank};
})(window);
