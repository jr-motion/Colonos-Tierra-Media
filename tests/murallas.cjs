const assert=require('node:assert/strict');
global.window=global;
global.THREE=require('../vendor/three.min.js');
require('../js/fortalezas.js');
const radii={gondor:.469,rohan:.52,isengard:.247,enanos:.462,elfos:.351};
for(const [fid,radius] of Object.entries(radii)){
  function build(wall,metro){
    const piece=new THREE.Group();
    piece.userData.radius=radius;
    Fortalezas(piece,fid,{wall,metro});
    assert.equal(piece.children.length,Number(wall)+Number(!!metro));
    return piece.children;
  }
  const [wall]=build(true);
  for(const name of ['position','normal','color'])
    assert(wall.geometry.attributes[name].array.every(Number.isFinite));
  const {position}=wall.geometry.attributes;
  assert(position.count/3<5000);
  for(let i=0;i<position.count;i++)
    assert(Math.hypot(position.getX(i),position.getZ(i))<.68);
  for(const metro of ['coin','cloth','paper']){
    const [copy,title]=build(true,metro);
    assert.equal(copy.geometry,wall.geometry);
    assert.equal(title.geometry,build(false,metro)[0].geometry);
  }
  console.log(fid,position.count/3,'triángulos');
}
