// node tests/mar.cjs · Usa las texturas reales sin requerir un dispositivo WebGL.
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const T = require('../vendor/three.min.js');
require('../js/rules.js');
const src = fs.readFileSync('js/scene.js','utf8');
const read = (a,b) => src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const document = { createElement:()=>({
  getContext:()=>new Proxy({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(img){this.data=img.data;}
  },{get:(obj,key)=>obj[key]??(()=>{})})
}) };
const generate = new Function('T','G','document',`
  const renderer={capabilities:{isWebGL2:true}}, nextFrame=async()=>{};
  ${read('const TILE_R =','function nightSky')}
  ${read('async function makeBed','async function selectBoard')}
  ${read('const seaWaves =','async function makeWater')}
  return {makeBed,boatHeight,seaGeometry};
`);
(async()=>{
  for (const lindon of [false,true]) {
    const G=Rules.graph({lindon});
    const {makeBed,boatHeight,seaGeometry}=generate(T,G,document);
    const {coast,size,bedM}=await makeBed();
    const {width:w,height:h,data}=coast.image;
    assert.equal(size.x,bedM.geometry.parameters.width);
    assert.equal(size.y,bedM.geometry.parameters.height);
    assert(Math.max(...G.V.map(v=>Math.abs(v.z)))+4<size.y/2);
    let jump=0;
    for(let i=0;i<data.length;i++){
      const x=i%w,y=Math.floor(i/w);
      if(!x||!y||x===w-1||y===h-1)assert.equal(data[i],255,'El borde debe ser mar profundo');
      if(x)jump=Math.max(jump,Math.abs(data[i]-data[i-1]));
      if(y)jump=Math.max(jump,Math.abs(data[i]-data[i-w]));
    }
    assert(jump<=5,'Salto en profundidad entre texeles adyacentes: '+jump);
    const depth=(x,z)=>data[Math.floor((z/size.y+.5)*h)*w+Math.floor((x/size.x+.5)*w)];
    for(const sign of [-1,1]){
      const near=depth(0,sign*9.46),far=depth(0,sign*9.54);
      assert(Math.abs(far-near)<12);
      if(lindon) assert(far<100 && near>0);
      else assert.equal(near,255);
    }
    for (const e of G.E.filter(e=>e.sea)) {
      for(let t=0;t<45;t+=.1) assert(Math.abs(boatHeight(e.x,e.z,t))<.075);
    }
    const geo=seaGeometry();
    assert(geo.index.count/3<=16000);
    console.log(lindon?'Lindon':'Clásico',w,h,'salto máximo',jump,'de 255');
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
