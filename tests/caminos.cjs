// node tests/caminos.cjs /ruta/a/three.min.js  (Three r147 UMD)
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
global.window = global;
const T = global.THREE = require(path.resolve(process.argv[2]));
assert.equal(T.REVISION, '147');
T.ColorManagement.legacyMode = false;
require(path.resolve('js/terrenos.js'));

for (const type of ['pasture','forest','mountains']) {
  const group = Terrenos.playTile(type);
  const surface = group.children[0];
  const material = surface.material;
  for (const mode of ['near','far']) {
    group.setDetail(mode === 'near');
    assert.equal(group.children[0],surface);
    assert.equal(surface.material,material);
    const layers = group.children.filter(m => m.visible);
    const expected = Terrenos.prepare(type,mode);
    assert.equal(layers.length,expected.length);
    layers.forEach((m,i) => assert.equal(m.geometry,expected[i]));
    group.updateMatrixWorld(true);
    const vertex = new T.Vector3();
    const label = type + '/' + mode;
    let triangles = 0;
    for (const mesh of layers) {
      const geo = mesh.geometry;
      triangles += geo.index.count/3;
      const pos = geo.attributes.position;
      for (let i=0; i<pos.count; i++) {
        vertex.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
        const {x,y,z} = vertex;
        assert(Number.isFinite(x+y+z), label);
        // Espacio sobre el disco de producción y la base de las figuras.
        const meadow = type === 'pasture';
        if (Math.hypot(x-(meadow?.2:0),z-(meadow?.346:0))<.25)
          assert(y<(meadow?.347:.356), label+' número');
        if (y<.2835) continue;
        for (let j=0; j<6; j++) {
          const a = j*Math.PI/3;
          assert(Math.hypot(x-Math.cos(a),z-Math.sin(a))>.255,label+' vértice '+j);
        }
      }
    }
    // Muestrear también los interiores de las caras bajo cada tramo.
    const ray = new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,2-.2835);
    for (let j=0; j<6; j++) {
      const a = (j+.5)*Math.PI/3, s = Math.sin(a), c = Math.cos(a);
      for (let i=-20; i<=20; i++) for (let k=0; k<=8; k++) {
        const l = i*.0205, d = Math.sqrt(3)/2-.146*k/8;
        ray.ray.origin.set(c*d+s*l,2,s*d-c*l);
        assert.equal(ray.intersectObjects(layers,false).length,0,label+' camino '+j);
      }
    }
    console.log(label,triangles,'triángulos');
  }
}


// Recorrer al menos un ciclo de las ocho ovejas en cada plano.
require(path.resolve('js/rebano.js'));
const prados = Array.from({length:4}, (_,i) => {
  const tile = new T.Group();
  tile.position.set(i*2,0,0);
  tile.userData.relief = Terrenos.playTile('pasture');
  return tile;
});
const {mesh,update,dispose} = createFlock(prados);
const instance = new T.Matrix4(), point = new T.Vector3();
for (const fine of [true,false]) {
  const parts = fine ? 12 : 3;
  const paths = Array.from({length:8},() => new T.Box3());
  let clearance=2,sideClearance=2;
  for (let frame=0;frame<=320;frame++) {
    update(frame/20,fine);
    assert.equal(mesh.count,parts*8);
    for(let i=0;i<mesh.count;i++){
      const sheep = Math.floor(i/parts);
      mesh.getMatrixAt(i,instance);
      if (i%parts===0) paths[sheep].expandByPoint(point.setFromMatrixPosition(instance));
      const vertices = mesh.geometry.attributes.position;
      for(let j=0;j<vertices.count;j++){
        point.fromBufferAttribute(vertices,j).applyMatrix4(instance);
        const x=point.x-2*Math.floor(sheep/2), z=point.z;
        clearance = Math.min(clearance,Math.hypot(x-.20,z-.346));
        sideClearance=Math.min(sideClearance,Math.sqrt(3)/2-Math.max(Math.abs(z),Math.abs(x)*Math.sqrt(3)/2+Math.abs(z)/2));
      }
    }
  }
  console.log(fine?'near':'far',clearance,sideClearance);
  assert(clearance>.27,'La oveja invade la ficha');
  assert(sideClearance>.146,'La oveja invade un camino');
  assert(paths.every(box => box.getSize(point).length()>.20),'Deben caminar todas');
}
update(17,true,false);
assert(!mesh.visible);
update(17,true,true);
assert(mesh.visible && mesh.count===96);

// Mismo encuadre relativo en móvil y tableta, sin oscilar entre los umbrales.
assert(!Terrenos.detailAt(84,400,true));
assert(!Terrenos.detailAt(170,820,true));
assert(Terrenos.detailAt(180,400,false));
assert(Terrenos.detailAt(105,400,true));
assert(!Terrenos.detailAt(105,400,false));
for (const type of ['desert','fields','hills']) {
  assert(!Terrenos.playTile(type).setDetail);
}

// Con el reloj fijo, el rebaño debe acompañar el volteo y el salto de entrada.
const first = prados[0];
const rest = new T.Matrix4();
mesh.getMatrixAt(0,rest);
prados.forEach(g => { g.visible = false; });
update(17,true,true,true);
assert.equal(mesh.count,0);
first.visible = true;
first.rotation.x = Math.PI*.6;
first.position.y = 1.2;
first.scale.setScalar(.6);
update(17,true,true,true);
assert.equal(mesh.count,24);
mesh.getMatrixAt(0,instance);
const expected = first.matrix.clone().multiply(rest);
assert(instance.elements.every((x,i) => Math.abs(x-expected.elements[i])<1e-5));
first.rotation.x = first.position.y = 0;
first.scale.setScalar(1);
prados.forEach(g => { g.visible = true; });
update(17,true);
mesh.getMatrixAt(0,instance);
assert(rest.equals(instance) && mesh.count === 96);
const version = mesh.instanceMatrix.version;
update(17,true);
assert.equal(mesh.instanceMatrix.version,version);
dispose();
