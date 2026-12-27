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
