// Desde la raíz del repo, con Node. Reloj manual para no depender de una GPU.
'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync('js/victoria.js','utf8');

async function run({light=false, reduced=false, close=false, fail=false}={}) {
  const events=[], frames=[], dots=[], motion={matches:reduced};
  const context = {
    createRadialGradient:()=>({addColorStop(){}}), fillRect(){}, clearRect(){}, setTransform(){},
    drawImage(...args){if(args.length===5) dots.push(args);},
    // Máscara de prueba con un trazo y relleno. No depende del decodificador WebP.
    getImageData(){
      const data=new Uint8ClampedArray(128*128*4);
      for(let y=24;y<104;y++)for(let x=28;x<100;x++)data[(128*y+x)*4+1]=230;
      return {data};
    }
  };
  const makeCanvas=()=>({getContext:()=>context});
  const window={};
  vm.runInNewContext(source,{window,document:{createElement:makeCanvas},devicePixelRatio:3,
    matchMedia:()=>motion,performance:{now:()=>0},requestAnimationFrame:cb=>frames.push(cb)});
  let still=false;
  const canvas={...makeCanvas(),isConnected:true,clientWidth:380,clientHeight:265,
    parentElement:{classList:{add(){still=true;}}}};
  await window.Victoria.celebrate(canvas,{async decode(){if(fail)throw Error();}},'gondor','#f2efe6',light,s=>events.push(s));
  if (reduced || fail) {
    assert(still && !frames.length && !events.length);
    return;
  }
  for(let ms=0;ms<=6500 && frames.length;ms+=50){
    dots.length=0;
    if(close && ms===400)canvas.isConnected=false;
    frames.shift()(ms);
    if(ms===1200){
      assert.equal(canvas.width,380*(light?1:2));
      assert(dots.length>100 && dots.length<=(light?468:1170));
      for(const [,x,y,size] of dots) assert(Number.isFinite(x+y+size) && size>0);
    }
  }
  const pair=['launch','boom'];
  assert.deepEqual(events,close?['launch']:[...pair,'launch','launch','boom','boom',...pair]);
  assert.equal(still,!close);
  assert.equal(frames.length,0);
}
(async()=>{
  for(const opts of [{},{light:true},{reduced:true},{close:true},{fail:true}])await run(opts);
  console.log('OK celebración, modo ligero, movimiento reducido, cierre y fallo de imagen');
})().catch(err=>{console.error(err);process.exitCode=1;});
