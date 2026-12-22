// Sin altavoces ni servicios de voz. Ejecutar con node tests/sonido.cjs.
const assert=require('node:assert/strict');
const calls=[], gains=[];
global.window={
  get speechSynthesis(){throw new Error('No se debe acceder a la síntesis de voz');},
  AudioContext:class {
    currentTime=0;
    state='running';
    sampleRate=24000;
    createGain(){
      const gain={setTargetAtTime(v){this.value=v;},setValueAtTime(){},
        linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
      gains.push(gain);
      return {gain,connect(){},disconnect(){}};
    }
    createOscillator(){
      const frequency={setValueAtTime(){},exponentialRampToValueAtTime(){}};
      return {frequency,detune:{},connect(){},start(t){calls.push(t);},stop(){}};
    }
    createBuffer(){return {getChannelData:()=>new Float32Array(this.sampleRate)};}
    createBufferSource(){return {connect(){},start(){},stop(){}};}
    createBiquadFilter(){return {connect(){},frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},Q:{}};}
  }
};
require(process.cwd()+'/js/sfx.js');
const s=window.Sfx;
s.unlock();
s.session(true,true);
const first=calls.length;
assert(first>0);
s.session(true,true);
assert.equal(calls.length,first);
assert.equal(gains[1].value,.68);
s.session(false,true);
assert.equal(gains[1].value,0);
s.session(true,false);
assert.equal(calls.length,first);
for(const kind of ['r','s','c'])s.play('place',kind);
s.play('shriek');
assert(calls.length>first && calls.every(Number.isFinite));
s.set(false);
const silent=calls.length;
s.session(true,true);
s.play('shriek');
assert.equal(calls.length,silent);
assert.equal(s.say,undefined); console.log('OK música, pausa, efectos y silencio sin síntesis de voz');
