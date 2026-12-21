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
  for (const mode of ['near','far']) {
    const group = Terrenos.boardTile(type,mode);
    group.updateMatrixWorld(true);
    const vertex = new T.Vector3();
    const label = type + '/' + mode;
    let triangles = 0;
    for (const mesh of group.children) {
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
        assert.equal(ray.intersectObject(group,true).length,0,label+' camino '+j);
      }
    }
    console.log(label,triangles,'triángulos');
  }
}
