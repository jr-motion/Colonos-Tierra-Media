// Un solo lote de vértices por complemento, compartido entre ciudades del mismo tamaño.
window.Fortalezas=(()=>{
  const T=THREE, cache=new Map(), tau=2*Math.PI;
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.22,flatShading:true});
  const styles={
    gondor:[0xe2ded2,0x697181,8],
    rohan:[0x975736,0x24583e,4],
    elfos:[0xffe6af,0x33899a,6],
    enanos:[0x646371,0xc47339,4],
    isengard:[0x434152,0x1d1b25,4]
  };
  function forge(fid,r,kind){
    const [stone,roof,sides]=styles[fid]||styles.isengard;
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
      // Perfil radial por tramos. El color en la base simula la sombra entre hiladas.
      const iron=0x323340, brass=0xc28b46, dark=0x19191e;
      const tint=(c,k)=>new T.Color(c).convertSRGBToLinear().multiplyScalar(k);
      const point=(a,d,y,u=0)=>[d*Math.sin(a)+u*Math.cos(a),y,d*Math.cos(a)-u*Math.sin(a)];
      function face(a,b,c,d,col,low=.72,high=1){
        const l=tint(col,low),h=tint(col,high);
        pos.push(...a,...b,...c,...a,...c,...d);
        for(const v of [l,l,h,l,h,h])rgb.push(v.r,v.g,v.b);
      }
      // De abajo hacia arriba, después hacia el interior. Sin tapas enterradas.
      function arc(radius,base,profile,count=48,gap=0){
        const step=(tau-2*gap)/count;
        for(let i=0;i<count;i++){
          const a=gap+i*step,b=a+step;
          let d=radius,y=base;
          for(const [next,h,c] of profile){
            face(point(a,d,y),point(b,d,y),point(b,next,h),point(a,next,h),c,y===h?1:.63);
            d=next;y=h;
          }
        }
      }
      // Bloque de sillería con caras inclinadas y retranqueo superior.
      function block(a,d,y,w,h,depth,c,top=w,shift=0){
        const p=(s,t)=>point(a,d+t*depth/2,y,s*w/2);
        const q=(s,t)=>point(a,d+shift+t*depth/2,y+h,s*top/2);
        const A=p(-1,1),B=p(1,1),C=p(1,-1),D=p(-1,-1);
        const E=q(-1,1),F=q(1,1),G=q(1,-1),H=q(-1,-1);
        face(A,B,F,E,c);face(B,C,G,F,c);face(C,D,H,G,c);face(D,A,E,H,c);
        face(E,F,G,H,c,1,1);
      }
      function column(a,d,y,h,b,t,c,s=8){
        add(new T.CylinderGeometry(t,b,h,s,1,true),c,...point(a,d,y+h/2),a+Math.PI/s);
      }
      function beam(a,d,x,y,u,v,width,depth,c){
        const geo=new T.BoxGeometry(width,Math.hypot(u-x,v-y),depth);
        geo.rotateZ(-Math.atan2(u-x,v-y));
        add(geo,c,...point(a,d,(y+v)/2,(x+u)/2),a);
      }
      function diamond(a,d,y,w,h,c){
        add(new T.OctahedronGeometry(1).scale(w,h,.009),c,...point(a,d,y),a);
      }
      function gate(d,w,y,c,round){
        for(let i=0;i<3;i++){
          const stepColor=fid==='rohan'?0x65503a:fid==='gondor'?0xb8b1a2:fid==='elfos'?0xb9975a:0x494954;
          box(w+.039-i*.009,.022,.035,stepColor,0,.014+.021*i,d+.091-i*.023);
        }
        const a=0;
        box(w,.105,.032,dark,0,.117,d,a);
        for(let i=-3;i<=3;i++){
          box(w*.127,.099,.009,0x563526,i*w/7,.116,d+.016);
        }
        for(const k of [-1,1]){
          box(.019,.115,.046,c,k*(w/2+.006),.12,d+.007);
          for(const v of [.092,.139])box(w*.45,.009,.009,iron,k*w*.238,v,d+.022);
        }
        if(round){
          for(let i=0;i<9;i++){
            const t=(i+.5)*Math.PI/9;
            const x=Math.cos(t)*w*.55,z=.166+Math.sin(t)*w*.55;
            add(new T.BoxGeometry(.022,w*.2,.04).rotateZ(t),c,x,z,d+.009);
          }
          add(new T.CircleGeometry(w/2,12,0,Math.PI),dark,0,.165,d+.018);
        }else{
          box(w+.05,.022,.05,c,0,.176,d+.01);
        }
        for(const k of [-1,1]){
          diamond(k*.033,d+.028,.123,.004,.006,brass);
          const x=k*(w*.5+.011);
          box(.016,.03,.015,iron,x,.142,d+.038);
          box(.009,.021,.009,0xffbb5b,x,.145,d+.043);
          box(.022,.005,.021,brass,x,.16,d+.039);
        }
        diamond(0,d+.032,y,.014,.021,brass);
      }
      if(fid==='isengard' || fid==='mordor'){
        // La corona exterior se apoya en una terraza propia alrededor de Orthanc.
        const R=r+.139, basalt=0x414454, steel=0x9599ac, fire=0xe36727;
        arc(R+.012,.004,[[R+.004,.042,dark],[r-.012,.048,iron]],56);
        arc(r+.014,.079,[[r-.028,.079,basalt],[r-.031,.0785,steel],[r-.09,.0785,iron]],48);
        for(let i=0;i<3;i++){
          const d=R-i*.061, h=.112+i*.046;
          arc(d,.04,[[d-.009,h-.026,basalt],[d-.008,h-.02,dark],
            [d-.003,h-.018,steel],[d-.003,h-.006,iron],
            [d-.009,h,steel],[d-.036,h,basalt],[d-.036,.044,dark]],56,.127);
          if(i===0)arc(d-.001,.051,[[d-.001,.056,0xae4322]],56,.13);
          for(let j=1;j<32;j++){
            const a=j*tau/32;
            if(i===0 || j%2===0)block(a,d-.017,h-.002,.029,.018,.024,basalt,.024);
            if(i===0 && j%2)block(a,d-.001,.061,.011,.021,.005,fire);
          }
        }
        for(let j=1;j<12;j++){
          const a=j*tau/12;
          block(a,R-.067,.046,.048,.083,.162,iron,.025,-.03);
          block(a,R+.004,.046,.027,.063,.021,basalt,.012,-.003);
          block(a,R-.127,.154,.038,.113,.038,basalt,.006,-.022);
          block(a,R-.123,.168,.012,.06,.04,steel,.003,-.012);
        }
        for(const k of [-1,1]){
          const a=k*.186;
          block(a,R-.043,.042,.062,.157,.119,basalt,.046,-.016);
          block(a,R-.034,.19,.048,.119,.052,iron,.002,-.033);
          block(a,R+.009,.083,.009,.071,.009,fire,.004,-.007);
        }
        block(0,R-.066,.041,.096,.025,.165,basalt);
        gate(R-.021,.084,.183,steel,false);
        block(0,R-.024,.188,.107,.041,.044,iron,.07);
        diamond(0,R,.21,.012,.018,steel);
      }else if(fid==='gondor'){
        const chalk=0xd9d3c3, light=0xfff6dc, slate=0x626677;
        arc(r+.029,.063,[[r+.021,.107,slate],[r+.016,.112,light],[r+.011,.18,chalk],
          [r+.019,.188,slate],[r+.019,.198,light],[r-.021,.198,chalk],[r-.021,.075,slate]],60,.115);
        for(const y of [.133,.159]){
          const d=r+.017-(y-.112)*.07;
          arc(d,y,[[d,y+.002,0xb0a899]],60,.115);
        }
        for(let j=1;j<60;j++){
          const a=j*tau/60;
          if(j!==1 && j!==59)block(a,r,.196,.029,.023,.032,chalk);
          if(j%2===0)block(a,r+.017,.138,.007,.031,.004,shadow);
        }
        for(const j of [-1,1,7,13,19,25,30,35,41,47,53]){
          const a=j===-1||j===1?j*.167:j*tau/60;
          const h=Math.abs(j)===1?.292:j===30?.253:.229;
          column(a,r,.069,h-.069,.065,.044,chalk,10);
          column(a,r,h-.027,.015,.045,.058,slate,10);
          column(a,r,h-.012,.018,.058,.058,light,10);
          column(a,r,h+.006,.009,.058,0,slate,10);
          for(let i=0;i<8;i++){
            const b=i*tau/8;
            box(.02,.026,.018,light,...point(a,r+.045*Math.cos(b),h+.018,.045*Math.sin(b)),a+b);
          }
          block(a,r+.05,h-.086,.009,.043,.009,shadow);
          column(a,r,.081,.017,.066,.064,slate,10);
          if(Math.abs(j)===1){
            column(a,r,h+.012,.079,.044,0,slate);
            column(a,r,h+.084,.03,.008,0,brass);
          }
        }
        block(0,r,.176,.129,.072,.054,chalk);
        gate(r+.006,.098,.228,light,true);
        block(0,r,.245,.144,.012,.063,light);
      }else if(fid==='rohan'){
        const oak=0x754529, pine=0x245240, straw=0xd6ac60;
        arc(r+.018,.066,[[r+.008,.118,0x574239],[r-.021,.121,oak]],48,.14);
        for(let j=3;j<=93;j++){
          const a=j*tau/96,h=.183+.012*Math.sin(13*j);
          const wood=[0x865030,0x995f35,0x74452b,0x885631][j%4];
          column(a,r,.095,h-.095,.019,.016,wood,5);
          column(a,r,h,.034,.016,0,0xc18951,5);
        }
        for(const h of [.121,.161])arc(r+.019,h,[[r+.019,h+.012,oak],[r+.01,h+.012,straw]],48,.14);
        for(let j=1;j<24;j++){
          const a=j*tau/24;
          block(a,r+.018,.075,.025,.128,.024,oak,.019,-.008);
          block(a,r+.018,.166,.024,.014,.024,brass);
        }
        for(const a of [-.19,.19,1.42,2.52,3.76,4.86]){
          const h=Math.abs(a)<.3?.276:.23;
          block(a,r-.008,.064,.091,h-.064,.086,oak,.075);
          block(a,r-.006,h-.07,.092,.057,.089,shadow);
          for(const k of [-1,1])box(.012,.068,.107,straw,...point(a,r-.005,h-.038,k*.04),a);
          block(a,r,h-.019,.134,.015,.126,straw);
          block(a,r,h-.004,.149,.061,.136,pine,.009);
          for(const k of [-1,1])beam(a,r+.07,k*.072,h,k*-.022,h+.079,.011,.012,straw);
        }
        gate(r+.032,.111,.176,oak,false);
        for(const k of [-1,1]){
          const a=k*.181;
          block(a,r+.036,.074,.025,.134,.029,oak);
          block(a,r+.04,.091,.028,.012,.028,brass);
          diamond(a,r+.055,.16,.017,.026,straw);
          diamond(a,r+.061,.16,.011,.018,pine);
        }
        block(0,r,.191,.186,.014,.099,oak);
        block(0,r,.205,.211,.059,.103,pine,.011);
        for(const k of [-1,1])beam(0,r+.056,k*.102,.206,-k*.016,.276,.012,.012,straw);
        diamond(0,r+.061,.225,.016,.028,brass);
      }else if(fid==='elfos'){
        const ivory=0xe9d7af, leaf=0x287067, gilt=0xd9ae5a;
        arc(r+.028,.064,[[r+.014,.119,leaf],[r+.019,.129,gilt],[r-.016,.129,ivory],[r-.014,.078,leaf]],48,.17);
        for(let i=0;i<16;i++){
          const a=i*tau/16, b=a+Math.PI/16, d=r*Math.cos(Math.PI/16),w=r*Math.sin(Math.PI/16);
          for(const k of [-1,1]){
            // Dos nervios curvos se encuentran en la clave del arco.
            const path=[[w,.126],[w*.89,.179],[w*.58,.209],[0,.237]];
            for(let j=1;j<path.length;j++){
              const [x,y]=path[j-1],[u,v]=path[j];
              beam(a,d,k*x,y,k*u,v,.016,.029,ivory);
              beam(a,d+.016,k*x,y,k*u,v,.005,.006,gilt);
            }
          }
          diamond(a,d+.012,.237,.013,.028,gilt);
          diamond(a,d+.02,.237,.008,.016,leaf);
          const h=i%4===0||i===15?.285:.215;
          column(b,r,.074,h-.074,.034,.013,ivory,6);
          column(b,r,.081,.019,.041,.032,gilt,6);
          diamond(b,r+.025,.154,.009,.028,leaf);
          column(b,r,h-.026,.028,.018,.036,gilt,6);
          column(b,r,h,.051,.041,.017,leaf,6);
          column(b,r,h+.051,.049,.017,0,gilt,6);
        }
        gate(r-.007,.091,.215,gilt,true);
        for(const k of [-1,1]){
          beam(0,r+.032,k*.051,.194,0,.259,.009,.01,gilt);
          beam(0,r+.032,k*.042,.192,0,.249,.009,.01,leaf);
        }
      }else{
        const granite=0x595961, bronze=0xb36d38, edge=0xd99851;
        const d=r*Math.cos(Math.PI/10),w=2*r*Math.sin(Math.PI/10);
        for(let i=0;i<10;i++){
          const a=i*tau/10,b=a+Math.PI/10;
          if(i){
            block(a,d,.064,w,.138,.047,granite,w-.014,-.008);
            for(const h of [.092,.18])block(a,d+.019,h,w-.012,.012,.022,bronze);
            for(const k of [-1,0,1])block(a+k*.153,d+.002,.199,.051,.039,.043,granite,.033);
            diamond(a,d+.025,.14,.037,.04,edge);
            diamond(a,d+.031,.14,.021,.025,iron);
          }
          block(b,r,.063,.149,.129,.12,iron,.087,-.027);
          block(b,r-.026,.19,.107,.022,.099,bronze);
          block(b,r-.025,.212,.109,.048,.098,granite,.082);
          block(b,r-.024,.26,.082,.016,.082,edge,.063);
          block(b,r+.049,.084,.022,.096,.013,bronze,.013,-.024);
        }
        for(const k of [-1,1]){
          const a=k*.193;
          block(a,d,.064,.094,.172,.12,granite,.069,-.018);
          block(a,d+.055,.081,.039,.14,.013,bronze,.017,-.014);
          block(a,d-.016,.232,.091,.031,.104,edge,.076);
        }
        gate(d+.051,.114,.174,bronze,false);
        for(const k of [-1,1]){
          beam(0,d+.083,k*.058,.143,k*.031,.174,.017,.015,edge);
          block(k*.196,d+.041,.112,.009,.094,.035,edge,.007,-.009);
        }
        block(0,d+.02,.187,.178,.04,.124,iron,.135);
        block(0,d,.227,.157,.043,.101,bronze,.083);
        diamond(0,d+.078,.232,.026,.035,edge);
        diamond(0,d+.085,.232,.012,.02,iron);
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
