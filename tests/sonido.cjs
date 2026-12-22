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

s.set(true);
s.session(false,false,true);
const local=(name,lang='es-ES')=>({name,voiceURI:name,lang,localService:true});
voices=[local('Compact'),local('Premium MX','es-MX'),local('Voz mejorada'),local('Voz premium'),
  local('Otra premium'),local('English','en-US'),{lang:'es-ES',name:'Remota',localService:false}];
assert.equal(s.localVoices().length,5);
assert.equal(s.choose(s.localVoices(),'gondor').name,'Otra premium');
assert.equal(s.choose(s.localVoices(),'rohan').name,'Voz premium');
assert(s.sample('El Nazgûl','mordor','Voz mejorada'));
assert.equal(lines.at(-1).voice.name,'Voz mejorada');
assert.equal(lines.at(-1).text,'El Nazgúl');
assert.equal(lines.at(-1).pitch,1);
s.stopSample();
assert.equal(cancellations,2);
assert(!s.say('En pausa','rohan'));
s.session(true,false,true);
assert(s.say('Automática','gondor','voz retirada'));
assert.equal(lines.at(-1).voice.name,'Otra premium');
s.stopSample();
assert.equal(cancellations,2);
lines.at(-1).onend();
assert(s.say('Manual','rohan','Compact'));
assert.equal(lines.at(-1).voice.name,'Compact');
lines.at(-1).onend();
voices=[];
assert(!s.sample('Vacía','elfos'));
assert(!s.say('Subtítulos','elfos'));
s.set(false);
voices=[local('Premium')];
assert(!s.sample('Silenciada','enanos'));
console.log('OK: calidad, castellano, reparto, tono natural, prueba, voz retirada y subtítulos');
