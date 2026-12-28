'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
global.window = global;
require('../js/rules.js');
require('../js/reinos.js');
const seats = Allies.groups.map(([name])=>({name,faction:name.toLowerCase()}));
const ids = new Set();
for (const seat of seats) {
  const roster = Allies.forRealm(seat.faction);
  assert.equal(roster.length,3);
  for(const [id] of roster) {
    ids.add(id);
    const glb = fs.readFileSync('assets/aliados/'+id+'.glb');
    assert.equal(glb.toString('ascii',0,4),'glTF');
    assert.equal(glb.readUInt32LE(8),glb.length);
  }
}
assert.equal(ids.size,18);
for(const allies of [false,true]){
  const st=Rules.newGame(seats.slice(0,3),{allies});
  st.cur=0;
  const pl=st.players[0];
  const use=(k,give,get)=>Rules.apply(st,0,{t:'ally',k,give,get});
  assert.equal(Rules.canAlly(st,0,0),false);
  st.phase='main';
  assert.equal(Rules.canAlly(st,1,0),false);
  if(!allies){
    assert.ok(use(0));
    assert.equal(pl.ally,undefined);
    continue;
  }
  assert.equal(use(0),null);
  assert.deepEqual(Rules.roadCost(pl),{brick:1});
  assert.ok(use(2));
  st.turn+=3;
  pl.ally.road=false;
  assert.ok(use(0));
  pl.res.wood++; st.bank.wood--;
  assert.ok(use(1,'wood','wood'));
  assert.equal(use(1,'wood','brick'),null);
  assert.equal(pl.res.brick,1);
  assert.equal(st.bank.brick,18);
  assert.equal(st.bank.wood,19);
  st.turn+=3;
  assert.equal(use(2),null);
  assert.equal(JSON.parse(JSON.stringify(st)).players[0].ally.shield,true);
}
console.log('18 figuras y reglas de aliados verificadas');

{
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
}
