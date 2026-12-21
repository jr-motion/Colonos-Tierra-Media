// Dos ovejas por prado. Un único lote para todos los animales, con la misma
// transformación que el terreno y sin crear objetos durante la animación.
(function (root) {
  'use strict';
  const T = root.THREE;
  const {sin,cos,PI} = Math;
  function ease(t) {
    t = Math.max(0, Math.min(1,t));
    return t*t*(3-2*t);
  }

  function flock(meadows) {
    const wool = new T.Color(0xfff6dc), shade = new T.Color(0xe4d1ad);
    const face = new T.Color(0x392b2b), hoof = new T.Color(0x291e22);
    const animals = [];
    meadows.forEach((g,i) => {
      g.userData.relief.updateMatrix();
      const tile = new T.Matrix4().makeTranslation(g.position.x,0,g.position.z)
        .multiply(g.userData.relief.matrix);
      for (const side of [-1,1]) {
        animals.push({tile,side,offset:2.73*i+(side>0?5.33:0),speed:.9+.043*i+side*.047});
      }
    });
    const mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1),
      new T.MeshStandardMaterial({roughness:1,flatShading:true}),animals.length*16);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const body = new T.Matrix4(), neck = new T.Matrix4(), part = new T.Object3D();
    let index = 0, last = -Infinity, previousDetail;

    function bead(parent,color,x,y,z,w,h,d,angle=0) {
      part.position.set(x,y,z);
      part.rotation.z = angle;
      part.scale.set(w,h,d);
      part.updateMatrix();
      part.matrix.premultiply(parent);
      mesh.setMatrixAt(index,part.matrix);
      if (previousDetail === undefined) mesh.setColorAt(index,color);
      index++;
    }

    function pose({tile,side,offset,speed},t,fine) {
      // Cada trayecto acaba en una pausa para pacer y un giro hacia fuera.
      const clock = (t*speed+offset)%12;
      const back = clock >= 6, phase = clock%6;
      const step = ease(phase/2.5), turn = ease((phase-4.9)/1.1);
      const yaw = (back?1:-1)*PI/2 + side*(back?-1:1)*PI*turn;
      const z = .127 + .226*(back?1-step:step);
      const gait = sin(6*PI*step), nod = ease((phase-2.45)/.7)*(1-ease((phase-4.25)/.6));
      const graze = nod*(.96+.06*cos(phase*10));
      const x = side*(.428+.009*gait);
      // Misma caída del césped que en el borde del prado.
      const edge = Math.max(Math.abs(x)/.8660254,z+Math.abs(x)*.57735);
      const floor = .008+.047*ease((.76-edge)/.19);
      body.makeRotationY(yaw);
      body.setPosition(x,floor+.116+.007*gait*gait,z);
      body.premultiply(tile);
      bead(body,wool,0,0,0,.109,.087,.078);
      neck.makeRotationZ(-.93*graze+.06*sin(clock*PI));
      neck.setPosition(.062,.013-.031*graze,0);
      neck.premultiply(body);
      bead(neck,face,.057,-.009,0,.053,.054,.047);
      bead(neck,wool,.04,.031,0,.054,.035,.053);
      if (!fine) return;
      bead(body,shade,-.103,.005,0,.029,.035,.029,.2*sin(clock*PI));
      for (const s of [-1,1]) {
        bead(neck,face,.025,.01,s*.051,.023,.016,.034);
        bead(neck,hoof,.076,.002,s*.039,.009,.009,.008);
        for (const a of [-1,1]) {
          const swing = a*s*gait;
          bead(body,hoof,a*.057+.019*swing,-.078+.006*Math.abs(swing),s*.037,
            .015,.045,.016,.43*swing);
        }
      }
    }

    function update(t,fine,visible=true) {
      const wasVisible = mesh.visible;
      mesh.visible = visible;
      if (!visible || (wasVisible && previousDetail===fine && t>=last && t-last<1/(fine?30:14))) return;
      const recolor = previousDetail!==fine;
      if (recolor) previousDetail = undefined;
      index = 0;
      for (const animal of animals) pose(animal,t,fine);
      mesh.count = index;
      mesh.instanceMatrix.needsUpdate = true;
      if (recolor) mesh.instanceColor.needsUpdate = true;
      previousDetail = fine;
      last = t;
    }
    return {mesh,update};
  }
  root.createFlock = flock;
})(window);
