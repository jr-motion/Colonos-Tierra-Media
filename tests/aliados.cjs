// Prueba de la presentación de poderes sin cargar un contexto WebGL.
const assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(__dirname+'/../js/app.js','utf8');
const body=src.slice(src.indexOf('  function presentAlly('),src.indexOf('\n  }',src.indexOf('  function presentAlly('))+4);
assert(!body.includes('pauseGame('));
global.window=global;
require('../js/reinos.js');
for(const mode of ['normal','skip','escape','error','timeout']){
  let done=0,layer,listener;
  const timers=new Map(),origin='https://example.test';
  const win={addEventListener(k,f){listener=f},removeEventListener(){listener=null}};
  const doc={body:{append(el){layer=el}},createElement(){
    const classes=new Set();
    return {contentWindow:{},classList:classes,append(...els){this.children=els},
      setAttribute(){},focus(){},remove(){this.removed=true}};
  }};
  const play=new Function('document','window','Allies','location','setTimeout','clearTimeout','matchMedia',body+';return presentAlly;')(
    doc,win,Allies,{origin},(fn,ms)=>{timers.set(ms,fn);return ms},ms=>timers.delete(ms),()=>({matches:false}));
  play(Allies.groups[0][2].split('|')[0],()=>done++);
  const [frame,skip]=layer.children, source=frame.contentWindow;
  listener({origin,source:{},data:'ally-finished'});
  listener({origin:'https://other.test',source,data:'ally-finished'});
  assert(!layer.classList.has('leaving'));
  if(mode==='normal'){
    listener({origin,source,data:'ally-ready'});
    assert(layer.classList.has('ready'));
    listener({origin,source,data:'ally-finished'});
  }else if(mode==='timeout')timers.get(8500)();
  else if(mode==='escape')skip.onkeydown({key:'Escape'});
  else if(mode==='error')frame.onerror();
  else skip.onclick({preventDefault(){},stopPropagation(){}});
  frame.onerror();
  assert.equal(listener,null);
  assert.equal(timers.size,1);
  assert(layer.classList.has('leaving'));
  assert(!layer.removed);
  timers.get(280)();
  assert(layer.removed);
  assert.equal(done,1);
}
console.log('Aliados OK');
