const assert=require('node:assert/strict');
global.window=global;
global.THREE=require('../vendor/three.min.js');
require('../js/fortalezas.js');
const radii={gondor:.469,rohan:.52,isengard:.247,enanos:.462,elfos:.351};
function checkSurface(mesh){
  const {position,normal,color,surface}=mesh.geometry.attributes;
  for(const a of [normal,color,surface]){
    assert.equal(a.count,position.count);
    assert(a.array.every(Number.isFinite));
  }
  const channels=new Set();
  for(let i=0;i<position.count;i+=3){
    const type=surface.getZ(i);
    assert(Number.isInteger(type) && type>=0 && type<=5);
    assert.equal(type,surface.getZ(i+1));
    assert.equal(type,surface.getZ(i+2));
    channels.add(type);
  }
  for(const type of [3,4])assert(channels.has(type));
  assert(channels.has(0)||channels.has(1));
}
for(const [fid,radius] of Object.entries(radii)){
  function build(wall,metro){
    const piece=new THREE.Group();
    piece.userData.radius=radius;
    Fortalezas(piece,fid,{wall,metro});
    assert.equal(piece.children.length,Number(wall)+Number(!!metro));
    return piece.children;
  }
  const [wall]=build(true);
  checkSurface(wall);
  assert(wall.geometry.attributes.position.array.every(Number.isFinite));
  const {position}=wall.geometry.attributes;
  assert(position.count/3<5000);
  for(let i=0;i<position.count;i++)
    assert(Math.hypot(position.getX(i),position.getZ(i))<.68);
  for(const metro of ['coin','cloth','paper']){
    const [copy,title]=build(true,metro);
    checkSurface(title);
    assert.equal(title.material,wall.material);
    assert(title.geometry.attributes.position.count/3<4000);
    assert.equal(copy.geometry,wall.geometry);
    assert.equal(title.geometry,build(false,metro)[0].geometry);
  }
  console.log(fid,position.count/3,'triángulos');
}
