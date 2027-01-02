// Un solo lote de vértices por complemento, compartido entre ciudades del mismo tamaño.
window.Fortalezas=(()=>{
  const T=THREE, cache=new Map(), tau=2*Math.PI;
  // Una textura repetible. Cada canal contiene el relieve pintado de una superficie.
  // Los mipmaps funden las juntas y las vetas al alejar la cámara.
  function surfaceMap(){
    const n=256, bytes=new Uint8Array(n*n*4);
    let seed=9163;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const stones=Array.from({length:32},()=>random()*.23+.72);
    const pack=x=>Math.round(255*Math.max(0,Math.min(x,1)));
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=4*(y*n+x), row=y>>5, line=y%32, u=(x+32*(row%2))%256;
      const grain=(random()-.5)*.15, cloud=.04*Math.sin(tau*(3*x+2*y)/n)+.04*Math.sin(tau*(x-5*y)/n);
      const mortar=Math.min(line,31-line,u%64,63-u%64);
      const rock=stones[4*row+(u>>6)]+grain+cloud;
      bytes[i]=pack(mortar===0?rock*.47:mortar===1?rock*.78:line===29?rock+.14:rock);
      const fiber=x+2.6*Math.sin(tau*y/n+Math.sin(tau*x/n)*2)+.7*Math.sin(tau*(y*3+x)/n);
      bytes[i+1]=pack(.71+.1*Math.sin(tau*fiber/8)+.09*Math.sin(tau*fiber/3.2)+grain+cloud);
      const tile=(x+16*(row%2))%32;
      bytes[i+2]=pack((line<3||tile<2?.37:line>29?.97:.56+.28*line/32)+grain+cloud);
      bytes[i+3]=pack(.87+grain*.7+cloud+.035*Math.sin(tau*y/4));
    }
    const map=new T.DataTexture(bytes,n,n);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
    map.generateMipmaps=true;map.needsUpdate=true;
    return map;
  }
  const material=new T.MeshStandardMaterial({vertexColors:true,flatShading:true});
  // 0 sillería, 1 madera, 2 cubierta, 3 metal, 4 luz de ventanas, 5 esmalte.
  let grainMap;
  material.onBeforeCompile=shader=>{
    shader.uniforms.grainMap={value:grainMap??=surfaceMap()};
    shader.vertexShader='attribute vec3 surface; varying vec3 vSurface;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vSurface=surface;');
    shader.fragmentShader='uniform sampler2D grainMap; varying vec3 vSurface;\n'+shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
      vec4 pattern=texture2D(grainMap,vSurface.xy);
      float id=vSurface.z;
      float shade=id<0.5?pattern.r:id<1.5?pattern.g:id<2.5?pattern.b:pattern.a;
      float metal=step(2.5,id)*(1.-step(3.5,id));
      float lamp=step(3.5,id)*(1.-step(4.5,id));
      diffuseColor.rgb*=shade*(1.-lamp*.47);
      roughnessFactor=clamp((id<1.5?.92:id<2.5?.66:.43)-.14*metal+.24*(.8-shade),.23,1.);
      metalnessFactor=.035+.49*metal;
      totalEmissiveRadiance+=diffuseColor.rgb*(lamp*.69+.22*metal);
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      // Reflejo suave del cielo en el metal aunque no haya mapa de entorno.
      vec3 reflected=reflect(-normalize(vViewPosition),normal);
      float sky=smoothstep(-.28,.45,reflected.y);
      float rim=1.-abs(dot(normal,normalize(vViewPosition)));
      totalEmissiveRadiance+=metal*diffuseColor.rgb*(sky*.46+rim*rim*.53);
      `);
  };
  const timber=new Set([0x563526,0x65503a,0x754529,0x865030,0x995f35,0x74452b,0x885631,0xc18951,0x975736]);
  const metal=new Set([0x323340,0xc28b46,0x9599ac,0xd6ac60,0xd9ae5a,0xb36d38,0xd99851,0xe5b766,0x9a6a34,0xb9975a]);
  const lit=new Set([0xffbb5b,0xe36727,0xffad52,0xae4322]);
  const enamel=new Set([0x941e36,0x1e5187,0x137364,0x19191e,0x291e22]);
  function finish(c,roof){
    if(lit.has(c))return 4;
    if(metal.has(c))return 3;
    if(timber.has(c))return 1;
    if(enamel.has(c))return 5;
    return c===roof || c===0x245240 || c===0x287067 || c===0x626677?2:0;
  }
  // Proyección local por triángulo. La textura queda fija al girar la pieza.
  function surfaces(pos,normals,types){
    const attrs=new Float32Array(pos.length);
    for(let i=0;i<pos.length;i+=9){
      const x=Math.abs(normals[i]), y=Math.abs(normals[i+1]), z=Math.abs(normals[i+2]);
      const top=y>.78, type=types[i/9];
      const scale=type===1?5:type===2?8:4.7;
      for(let j=i;j<i+9;j+=3){
        attrs[j]=(top||z>=x?pos[j]:pos[j+2])*scale;
        attrs[j+1]=(top?pos[j+2]:pos[j+1])*scale;
        attrs[j+2]=type;
      }
    }
    return new T.BufferAttribute(attrs,3);
  }
  const styles={
    gondor:[0xe7dec8,0x505b71,12],
    rohan:[0x975736,0x275842,4],
    elfos:[0xf3ddad,0x276866,8],
    enanos:[0x67636a,0x864221,8],
    isengard:[0x454451,0x262635,8]
  };
  function forge(fid,r,kind){
    const [stone,roof,sides]=styles[fid]||styles.isengard;
    const gold=0xe5b766, shadow=0x291e22, pos=[], rgb=[], types=[];
    function add(geo,color,x,y,z,yaw=0){
      const c=new T.Color(color).convertSRGBToLinear();
      geo.rotateY(yaw).translate(x,y,z);
      const a=geo.attributes.position, surface=finish(color,roof);
      let bottom=Infinity,top=-Infinity;
      for(let j=0;j<a.count;j++){
        bottom=Math.min(bottom,a.getY(j));top=Math.max(top,a.getY(j));
      }
      for(let i=0;i<(geo.index?.count||a.count);i++){
        if(i%3===0)types.push(surface);
        const j=geo.index?geo.index.getX(i):i;
        pos.push(a.getX(j),a.getY(j),a.getZ(j));
        // Oscurecer el arranque de los fustes y el encuentro con los aleros.
        const t=(a.getY(j)-bottom)/Math.max(.0001,top-bottom);
        const shade=surface===4?1:top-bottom>.024?.62+.38*t:.81+.19*t;
        rgb.push(c.r*shade,c.g*shade,c.b*shade);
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
        const surface=finish(col,roof);
        types.push(surface,surface);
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
          block(a,R-.032,.178,.059,.022,.08,steel,.067,-.003);
          block(a,R-.034,.2,.061,.061,.071,iron,.054,-.004);
          block(a,R-.034,.261,.069,.012,.074,steel,.062,-.002);
          for(const j of [-1,1]){
            block(a+j*.058,R-.032,.268,.024,.079,.048,iron,.004,-.021);
            block(a+j*.034,R+.001,.208,.007,.044,.01,fire,.006);
          }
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
        for(let j=1;j<60;j++){
          const a=j*tau/60;
          if(j!==1 && j!==59)block(a,r,.196,.029,.023,.032,chalk);
          if(j%2===0)block(a,r+.017,.138,.007,.031,.004,shadow);
        }
        for(const j of [-1,1,9,16,23,30,37,44,51]){
          const a=j===-1||j===1?j*.167:j*tau/60;
          const entrance=Math.abs(j)===1;
          const h=entrance?.301:j===30?.265:.239;
          column(a,r,.069,h-.069,.065,.044,chalk,10);
          column(a,r,h-.027,.015,.045,.058,slate,10);
          column(a,r,h-.012,.018,.058,.058,light,10);
          column(a,r,h+.006,.009,.058,0,slate,10);
          if(entrance || j===30){
            // Garita alta con linterna retranqueada y faldón de pizarra.
            column(a,r,h+.008,.043,.04,.04,chalk);
            for(let i=0;i<6;i++){
              const b=i*tau/6;
              box(.012,.029,.008,shadow,...point(a,r+.039*Math.cos(b),h+.03,.039*Math.sin(b)),a+b);
              box(.006,.021,.005,0xffad52,...point(a,r+.042*Math.cos(b),h+.03,.042*Math.sin(b)),a+b);
            }
            column(a,r,h+.047,.009,.04,.067,light);
            column(a,r,h+.056,.027,.067,.041,slate);
            column(a,r,h+.083,.006,.041,.045,brass);
            column(a,r,h+.089,.073,.046,.006,slate);
            column(a,r,h+.162,.027,.008,0,brass);
          }else{
            for(let i=0;i<6;i++){
              const b=i*tau/6;
              box(.024,.023,.02,light,...point(a,r+.046*Math.cos(b),h+.017,.046*Math.sin(b)),a+b);
            }
          }
          block(a,r+.05,h-.089,.011,.041,.011,shadow,.009,-.004);
          block(a,r+.047,h-.049,.021,.009,.014,light,.012,-.001);
          column(a,r,.081,.017,.066,.064,slate,10);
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
          const h=Math.abs(a)<.3?.31:.268;
          block(a,r-.008,.064,.091,h-.064,.086,oak,.075);
          block(a,r,h-.089,.118,.016,.112,oak);
          block(a,r-.006,h-.07,.094,.057,.093,shadow);
          for(const k of [-1,1]){
            box(.012,.068,.107,straw,...point(a,r-.005,h-.038,k*.04),a);
            box(.011,.037,.006,0xffad52,...point(a,r+.043,h-.043,k*.013),a);
            beam(a,r+.044,k*.038,h-.097,-k*.038,.134,.009,.011,0xc18951);
            beam(a,r+.078,k*.076,h-.004,k*.014,h-.08,.008,.009,oak);
          }
          block(a,r,h-.019,.134,.015,.126,straw);
          block(a,r,h-.004,.149,.061,.136,pine,.009);
          block(a,r,h+.057,.012,.011,.161,brass);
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
          if(h>.25){
            column(b,r,h,.047,.03,.024,ivory,6);
            diamond(b,r+.025,h+.025,.011,.024,leaf);
            column(b,r,h+.045,.012,.024,.049,gilt,6);
            column(b,r,h+.057,.034,.049,.023,leaf,6);
            column(b,r,h+.091,.055,.023,.006,leaf,6);
            column(b,r,h+.146,.032,.006,0,gilt,6);
          }else{
            column(b,r,h,.051,.041,.017,leaf,6);
            column(b,r,h+.051,.049,.017,0,gilt,6);
          }
        }
        gate(r-.007,.091,.215,gilt,true);
        for(const k of [-1,1]){
          beam(0,r+.032,k*.051,.194,0,.259,.009,.01,gilt);
          beam(0,r+.032,k*.042,.192,0,.249,.009,.01,leaf);
        }
      }else{
        const granite=0x666772, bronze=0xb36d38, edge=0xd99851;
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
          block(b,r,.063,.149,.129,.12,granite,.087,-.027);
          block(b,r+.037,.076,.124,.014,.052,iron,.119,-.002);
          block(b,r+.017,.167,.096,.014,.05,bronze,.09,-.002);
          block(b,r-.026,.19,.107,.022,.099,bronze);
          block(b,r-.025,.212,.109,.057,.098,granite,.098);
          block(b,r-.024,.269,.121,.016,.118,edge,.111);
          block(b,r-.024,.285,.106,.007,.1,iron);
          for(const k of [-1,1]){
            block(b+k*.059,r+.027,.217,.015,.045,.009,iron);
            block(b+k*.059,r+.032,.222,.008,.032,.006,0xffad52);
            for(const l of [-1,1])box(.031,.035,.032,granite,...point(b,r-.024+l*.038,.304,k*.038),b);
            block(b+k*.089,r+.049,.086,.011,.109,.014,bronze,.009,-.026);
          }
          diamond(b,r+.027,.24,.011,.028,bronze);
          block(b,r+.052,.084,.022,.096,.013,bronze,.013,-.024);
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
      const jewel={cloth:0x941e36,coin:0x1e5187,paper:0x137364}[kind];
      const ring=(radius,tube,y,c)=>add(new T.TorusGeometry(radius,tube,5,36).rotateX(Math.PI/2),c,0,y,0);
      ring(r+.018,.014,.078,gold);
      ring(r+.021,.009,.054,jewel);
      // Dos atalayas. El reino determina el basamento y la cubierta,
      // la rama identifica el mirador y el color del pendón.
      const elf=fid==='elfos', dwarf=fid==='enanos', rider=fid==='rohan';
      const black=fid==='isengard'||fid==='mordor';
      const trim=black?0x9599ac:dwarf?0xd99851:rider?0xd6ac60:gold;
      const frame=black?0x323340:rider?0x563526:dwarf?0x494954:stone;
      const height={cloth:.412,coin:.493,paper:.46}[kind]+(elf?.032:dwarf?-.035:0);
      for(const k of [-1,1]){
        const x=k*r*.92,z=-r*.29, h=height;
        // Anillos abiertos unidos por el canto, sin discos internos.
        function section(y0,y1,b,t,c,segments=sides){
          add(new T.CylinderGeometry(t,b,y1-y0,segments,1,true),c,x,(y1+y0)/2,z,Math.PI/segments);
        }
        function profile(y,d,rows){
          for(const [next,radius,c] of rows){
            section(y,next,d,radius,c);y=next;d=radius;
          }
        }
        function detail(a,dist,y,w,l,depth,c,tilt=0){
          const mesh=new T.BoxGeometry(w,l,depth).rotateX(tilt);
          add(mesh,c,x+Math.sin(a)*dist,y,z+Math.cos(a)*dist,a);
        }
        function gem(a,dist,y,w,l,c){
          add(new T.OctahedronGeometry(1).scale(w,l,.006),c,x+Math.sin(a)*dist,y,z+Math.cos(a)*dist,a);
        }
        const foot=dwarf?.099:elf?.068:.082, waist=elf?.039:black?.052:dwarf?.071:.057;
        profile(.068,foot,[
          [.115,foot,frame],[.14,foot-.01,stone],[.15,foot-.009,trim],
          [h-.083,waist,stone],[h-.07,waist+.004,frame],[h-.063,waist+.005,trim],
          [h-.037,.086,frame],[h-.028,.09,trim],[h-.019,.087,shadow],
          [h-.013,.09,stone],[h,.09,frame],[h+.004,.075,trim]
        ]);
        // Aspilleras altas enmarcadas y estandartes de esmalte.
        for(let i=0;i<4;i++){
          const a=i*tau/4, cosine=Math.cos(Math.PI/sides);
          const slope=(waist-foot+.01)*cosine/(h-.233);
          const width=waist*cosine-.069*slope+.002;
          detail(a,width,h-.152,.022,.092,.008,shadow,Math.atan(slope));
          detail(a,width+.005,h-.152,.008,.068,.004,0xffad52,Math.atan(slope));
          gem(a,width+.047*slope+.003,h-.105,.012,.014,trim);
          detail(a,.09,h-.021,.039,.08,.008,jewel);
          gem(a,.09,h-.06,.019,.022,jewel);
          gem(a,.095,h-.026,.011,.02,trim);
          if(dwarf||black){
            detail(a+Math.PI/4,waist+.006,h-.17,.026,.232,.021,frame,-.08);
            detail(a+Math.PI/4,waist+.018,h-.17,.006,.226,.007,trim,-.08);
          }
        }
        // Galería superior a contraluz, con pilares y dintel.
        const gallery=rider?4:8;
        section(h+.003,h+.093,.059,.059,shadow,gallery);
        for(let j=0;j<gallery;j++){
          const a=j*tau/gallery;
          detail(a,rider?.044:.056,h+.047,.023,.057,.005,0xffad52);
          gem(a,rider?.047:.059,h+.073,.012,.014,0xffad52);
          detail(a+Math.PI/gallery,.077,h+.049,.014,.096,.014,frame,elf?.14:0);
          detail(a+Math.PI/gallery,.077,h+.081,.022,.017,.021,trim);
        }
        profile(h+.088,.071,[[h+.096,.097,frame],[h+.104,.097,trim]]);
        const y=h+.104;
        if(black){
          // Cuatro cuchillas de hierro rodean un farol central.
          profile(y,.097,[[y+.018,.085,roof],[y+.044,.049,frame],[y+.051,.047,trim],[y+.062,0,roof]]);
          for(let j=0;j<4;j++){
            const a=j*tau/4+Math.PI/4, len=kind==='coin'?.165:.121;
            const blade=new T.CylinderGeometry(.003,.031,len,4).rotateX(.14);
            add(blade,roof,x+Math.sin(a)*.078,y+len*.49,z+Math.cos(a)*.078,a);
            detail(a,.092,y+.032,.006,.079,.006,trim,.04);
          }
          add(new T.OctahedronGeometry(.034).scale(1,1.8,1),jewel,x,y+.095,z);
        }else if(dwarf){
          profile(y,.1,[[y+.032,.076,roof],[y+.039,.084,trim],[y+.069,.058,roof],
            [y+.076,.066,trim],[y+.106,.033,roof],[y+.112,.036,trim],[y+.127,0,frame]]);
          for(let j=0;j<4;j++)gem(j*tau/4,.077,y+.024,.022,.024,jewel);
        }else if(rider){
          for(let j=0;j<2;j++){
            const t=y+j*.071, w=.127-j*.034;
            box(w*1.41,.016,w*1.41,trim,x,t,z);
            section(t+.008,t+.068,w,w*.36,roof);
            section(t+.068,t+.081,w*.36,w*.36,frame);
            for(const sign of [-1,1]){
              const spar=new T.BoxGeometry(.012,.153-j*.032,.012).rotateZ(sign*.74);
              add(spar,trim,x+sign*w*.274,t+.052,z+w*.706);
            }
          }
          section(y+.152,y+.2,.038,0,trim);
        }else if(kind==='cloth'){
          profile(y,.098,[[y+.013,.105,roof],[y+.039,.1,roof],[y+.065,.085,roof],
            [y+.089,.055,roof],[y+.102,.021,roof],[y+.113,.023,trim],[y+.163,0,trim]]);
          for(let i=0;i<8;i++){
            const a=i*tau/8;
            detail(a,.093,y+.043,.006,.066,.007,trim,-.37);
            detail(a,.058,y+.082,.006,.066,.007,trim,-.99);
          }
        }else{
          const spire=(elf?.214:.162)+(kind==='paper'?.045:0);
          profile(y,.101,[[y+.023,.072,roof],[y+.026,.077,trim],
            [y+.052,.055,roof],[y+spire*.77,.021,roof],[y+spire*.8,.023,trim],
            [y+spire,.006,roof],[y+spire+.043,0,trim]]);
          for(let j=0;j<4;j++){
            const a=j*tau/4+Math.PI/4;
            const sx=x+.073*Math.sin(a),sz=z+.073*Math.cos(a);
            add(new T.CylinderGeometry(.012,.018,.048,6),frame,sx,y+.026,sz);
            add(new T.ConeGeometry(.021,.071,6),trim,sx,y+.081,sz);
          }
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
    g.setAttribute('surface',surfaces(pos,g.attributes.normal.array,types));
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
