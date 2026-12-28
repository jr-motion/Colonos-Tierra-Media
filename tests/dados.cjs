// node tests/dados.cjs · Proyección y física reales con salida WebGL simulada.
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const T = require('../vendor/three.min.js');
const root = {CANNON:require('../vendor/cannon.min.js')};
const src = fs.readFileSync('js/scene.js','utf8');
const read = (a,b) => src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const canvas = {clientWidth:400,clientHeight:820,setAttribute(){}};
const document = {body:{appendChild(){}},createElement:()=>({
  getContext:()=>({strokeText(){},fillText(){},createLinearGradient:()=>({addColorStop(){}})})
})};
class Output {
  constructor(options){
    assert.equal(options.antialias,true);
    assert.equal(options.alpha,true);
    this.domElement=canvas;
  }
  compile(){}
  setSize(w,h){canvas.width=w;canvas.height=h;}
  render(scene,lens){scene.updateMatrixWorld();lens.updateMatrixWorld();}
}
const env = {T:{...T,WebGLRenderer:Output},root,document,renderer:{},devicePixelRatio:3,
  container:{classList:{toggle(){},remove(){}}},SFX:()=>{},softTex:()=>new T.Texture(),
  diceTex:Array.from({length:7},()=>({image:{}})),reducedMotion:{matches:false},
  lowFx:false,clamp:T.MathUtils.clamp,easeOutBack:x=>x};
let seed=281226;
env.Math = Object.create(Math);
env.Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
const test = new Function(...Object.keys(env),`
  let busyT=0;
  ${read('const DIE =','function floatIcon(')}
  return {rollDice,diceStep,onLand,rolling,diceTop,drawGlass,clearDice,fitGlass,
          state:()=>({glass,dice,diceAnim})};
`)(...Object.values(env));
const bounds=new T.Box3(),corner=new T.Vector3();
function checkProjection() {
  test.drawGlass();
  const {glass:{lens,label},dice}=test.state();
  for(const die of dice){
    const mesh=die.children[0];
    const p=mesh.geometry.attributes.position;
    bounds.makeEmpty();
    for(let i=0;i<p.count;i++){
      corner.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).project(lens);
      bounds.expandByPoint(corner);
    }
    for(const axis of ['x','y']){
      const px=(axis==='x'?canvas.clientWidth:canvas.clientHeight)/2;
      spill=Math.max(spill,px*(bounds.max[axis]-1),px*(-bounds.min[axis]-1));
    }
    if(label.visible){
      const point=corner.copy(label.position).project(lens);
      assert(!bounds.containsPoint(point.setZ(bounds.min.z)));
    }
  }
}
let spill=0;
for(const [w,h] of [[400,820],[820,400],[768,1024],[1024,768],[320,640],[1366,1024]]){
  let hits=0, pairs=0, duration=0;
  for(let i=0;i<36;i++){
    canvas.clientWidth=w;canvas.clientHeight=h;
    const values=[1+i%6,1+Math.floor(i/6)];
    duration+=test.rollDice(values);
    const {diceAnim,glass}=test.state();
    const scale=Math.min(2,Math.sqrt(1600000/(w*h)));
    assert.equal(canvas.width,Math.round(w*scale));
    assert.equal(canvas.height,Math.round(h*scale));
    const events=diceAnim.sim.events;
    hits+=Number(events.some(e=>e.o.k==='w'));
    pairs+=Number(events.some(e=>e.o.k==='d'));
    let calls=0;
    test.onLand(()=>{calls++;});
    let frames=0;
    while(test.rolling()){
      assert.equal(calls,0);
      if(i%6===0 && frames===13){
        canvas.clientWidth=h;canvas.clientHeight=w;
        test.fitGlass();
        assert.equal(test.state().diceAnim,diceAnim);
      }
      test.diceStep(1/60);
      checkProjection();
      assert(++frames<332);
    }
    assert.deepEqual(test.diceTop(),values);
    assert.equal(calls,1);
    assert.ok(glass.label.visible);
    for(let t=0;t<90;t++)test.diceStep(1/60);
    assert.equal(calls,1);
    assert.equal(test.state().dice.length,0);
    assert.ok(canvas.hidden);
  }
  console.log(w,h,'pared',hits,'entre dados',pairs,'duración media',(duration/36).toFixed(2));
  assert(hits>=18 && pairs>0);
}
console.log('Recorte máximo en px',spill);
assert(spill<.01);
root.CANNON=null;
test.rollDice([6,3]);
while(test.rolling())test.diceStep(.05);
assert.deepEqual(test.diceTop(),[6,3]);
test.clearDice();
assert.ok(canvas.hidden);
