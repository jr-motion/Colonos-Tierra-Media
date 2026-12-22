// Sin altavoces ni servicios de voz. Ejecutar con node tests/sonido.cjs.
const assert=require('node:assert/strict');
const calls=[], lines=[], gains=[];
let voices=[{lang:'es-ES',localService:false}], cancellations=0;
global.window={
  speechSynthesis:{
    getVoices:()=>voices,
    speak:line=>lines.push(line),
    cancel(){cancellations++;}
  },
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
global.SpeechSynthesisUtterance=class {constructor(text){this.text=text;}};
require(process.cwd()+'/js/sfx.js');
const s=window.Sfx;
s.unlock();
s.session(true,true,true);
const first=calls.length;
assert(first>0);
s.session(true,true,true);
assert.equal(calls.length,first);
s.say('Remota','mordor');
assert.equal(lines.length,0);
voices.push({lang:'es-ES',localService:true});
s.say('Primera','mordor');
s.say('Solapada','rohan');
assert.equal(lines.length,1);
assert.equal(lines[0].text,'Primera');
assert.equal(gains[1].value,.18);
lines[0].onend();
assert.equal(gains[1].value,.68);
s.say('Segunda','rohan');
s.session(false,true,true);
assert.equal(cancellations,1);
s.say('En pausa','enanos');
s.session(true,false,false);
s.say('Desactivada','gondor');
assert.equal(lines.length,2);
assert.equal(calls.length,first);
for(const kind of ['r','s','c'])s.play('place',kind);
s.play('shriek');
assert(calls.length>first && calls.every(Number.isFinite));
s.set(false);
const silent=calls.length;
s.session(true,true,true);
s.say('Silencio','elfos');
s.play('shriek');
assert.equal(lines.length,2);
assert.equal(calls.length,silent);
console.log('OK: música, voces locales, exclusión, atenuación, pausa, efectos y silencio');
