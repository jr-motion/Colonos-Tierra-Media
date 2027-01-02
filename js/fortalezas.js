// Un solo lote de vértices por complemento, compartido entre ciudades del mismo tamaño.
window.Fortalezas=(()=>{
  const T=THREE, cache=new Map(), tau=2*Math.PI;
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.22,flatShading:true});
  const styles={
    gondor:[0xe2ded2,0x697181,10,8],
    rohan:[0x975736,0x24583e,10,4],
    elfos:[0xffe6af,0x33899a,12,6],
    enanos:[0x646371,0xc47339,8,4],
    isengard:[0x434152,0x1d1b25,8,4]
  };
  function forge(fid,r,kind){
    const [stone,roof,n,sides]=styles[fid]||styles.isengard;
    const gold=0xffc35c, shadow=0x291e22, pos=[], rgb=[];
    function add(geo,color,x,y,z,yaw=0){
      const c=new T.Color(color).convertSRGBToLinear();
      geo.rotateY(yaw).translate(x,y,z);
      const a=geo.attributes.position;
      for(let i=0;i<(geo.index?.count||a.count);i++){
        const j=geo.index?geo.index.getX(i):i;
        pos.push(a.getX(j),a.getY(j),a.getZ(j));
        rgb.push(c.r,c.g,c.b);
      }
    }
    const box=(w,h,d,...args)=>add(new T.BoxGeometry(w,h,d),...args);
    const tower=(top,base,h,c,x,y,z,a=0)=>add(new T.CylinderGeometry(top,base,h,sides),c,x,y,z,a+Math.PI/sides);
    if(kind==='wall'){
      const d=r*Math.cos(Math.PI/n), w=2*r*Math.sin(Math.PI/n);
      for(let i=0;i<n;i++){
        const a=i*tau/n, b=a+Math.PI/n, x=r*Math.sin(b),z=r*Math.cos(b);
        const panel=(width,h,y,c,offset=0,depth=.038)=>
          box(width,h,depth,c,d*Math.sin(a)+offset*Math.cos(a),y,d*Math.cos(a)-offset*Math.sin(a),a);
        const gate=i===0;
        if(!gate)panel(w,.094,.116,stone);
        else{
          for(const k of [-1,1])panel(w*.24,.096,.116,stone,k*w*.38);
          panel(w,.026,.153,stone);
        }
        panel(w,.012,.166,roof,0,.046);
        if(fid==='rohan'){
          for(let j=-2;j<=2;j++)tower(.002,.021,.048,stone,d*Math.sin(a)+j*w*.16*Math.cos(a),.19,d*Math.cos(a)-j*w*.16*Math.sin(a),a);
        }else for(const k of [-1,0,1])panel(w*.15,.028,.185,stone,k*w*.29);
        const h=gate||i===n-1?.20:.155;
        tower(.042,.056,h,stone,x,.066+h/2,z,b);
        tower(.054,.048,.022,roof,x,.066+h,z,b);
        tower(.054,.054,.009,gold,x,.08+h,z,b);
        if(fid==='gondor'||fid==='enanos')tower(.028,.046,.032,stone,x,.099+h,z,b);
        else tower(.001,.061,fid==='elfos'?.15:.085,roof,x,.125+h,z,b);
      }
    }else{
      const jewel={cloth:0xd93854,coin:0x5c94ff,paper:0x33eeb2}[kind];
      const ring=(radius,tube,y,c)=>add(new T.TorusGeometry(radius,tube,5,36).rotateX(Math.PI/2),c,0,y,0);
      ring(r+.018,.014,.078,gold);
      ring(r+.021,.009,.054,jewel);
      for(const k of [-1,1]){
        const x=k*r*.92,z=-r*.29;
        const h=kind==='cloth'?.34:kind==='coin'?.53:.43;
        tower(.043,.082,h,stone,x,.07+h/2,z);
        for(const y of [.105,h+.04,h+.09])tower(.072,.066,.023,gold,x,y,z);
        tower(.073,.073,.04,jewel,x,h+.065,z);
        if(kind==='cloth'){
          add(new T.SphereGeometry(.09,10,5,0,tau,0,Math.PI/2),roof,x,h+.106,z);
          tower(0,.026,.09,gold,x,h+.224,z);
        }else if(kind==='coin'){
          for(const j of [-1,1])tower(.002,.037,.14,roof,x+j*.048,h+.167,z);
          add(new T.OctahedronGeometry(.043),jewel,x,h+.175,z);
        }else{
          tower(.004,.088,.205,roof,x,h+.205,z);
          tower(0,.025,.093,gold,x,h+.33,z);
        }
      }
      // Insignia elevada sobre el lado opuesto al estandarte.
      const x=-r*.66,z=-r*.63,y=.91;
      tower(.009,.021,y,gold,x,y/2,z);
      add(new T.TorusGeometry(.098,.011,5,24),gold,x,y,z);
      if(kind==='cloth'){
        box(.15,.012,.014,gold,x,y+.026,z);
        for(const k of [-1,1]){
          box(.007,.062,.007,gold,x+k*.059,y,z);
          tower(.039,.015,.029,jewel,x+k*.059,y-.039,z);
        }
      }else if(kind==='coin'){
        for(let i=0;i<8;i++){
          const a=i*tau/8;
          add(new T.OctahedronGeometry(.023).scale(1,1.85,1).rotateZ(-a),i%2?gold:jewel,x+.048*Math.sin(a),y+.048*Math.cos(a),z);
        }
      }else{
        add(new T.OctahedronGeometry(.048).scale(1,1.6,1),jewel,x,y,z);
        add(new T.TorusGeometry(.062,.007,4,16).rotateY(1),gold,x,y,z);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.computeVertexNormals();
    return g;
  }
  return function decorate(piece,fid,b){
    const r=piece.userData.radius;
    for(const kind of [b.wall && 'wall',b.metro].filter(Boolean)){
      const key=[fid,r,kind].join('/');
      if(!cache.has(key))cache.set(key,forge(fid,r,kind));
      const mesh=new T.Mesh(cache.get(key),material);
      mesh.receiveShadow=true;
      piece.add(mesh);
    }
  };
})();
