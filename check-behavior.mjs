import fs from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const files=Object.fromEntries(await Promise.all(['app','config','shared'].map(async name=>[name,await fs.readFile(`dist/${name}.js`,'utf8')])));
async function setup({noIntro=false,wakeDenied=false}={}){
  class Element {
    textContent='';className='';hidden=false;disabled=false;children=[];handlers={};
    addEventListener(name,fn){(this.handlers[name]??=[]).push(fn);}
    setAttribute(name,value){this[name]=value;}
    querySelector(s){return s==='button'?this.children.find(e=>e.className==='track-play'):null;}
    append(el){this.children.push(el);}
    focus(){this.focused=true;}
  }
  const elements={},document={hidden:false,handlers:{},getElementById(id){return elements[id]??=new Element();},createElement(){return new Element();},addEventListener(n,f){(this.handlers[n]??=[]).push(f);}};
  document.getElementById('callPanel').hidden=true;document.getElementById('answerCall').hidden=true;
  let audio,command=null,fetchAudioFails=false,networkFails=false,revision='r1',heartbeats=[];
  class Audio {
    currentTime=100;sampleRate=44100;state='running';destination={};sources=[];handlers={};
    constructor(){audio=this;}
    addEventListener(n,f){this.handlers[n]=f;}
    async resume(){this.state='running';}
    async decodeAudioData(){return {duration:30};}
    createBuffer(channels,length,sampleRate){const samples=new Float32Array(length);return {duration:length/sampleRate,getChannelData:()=>samples};}
    createBufferSource(){const s={connect(){},disconnect(){},stop(){this.stopped=true;},start(time){this.time=time;}};this.sources.push(s);return s;}
  }
  const locks=[];
  const navigator={wakeLock:{async request(){
    if(wakeDenied)throw Error('Wake Lock zamítnut');
    const lock={released:false,addEventListener(n,f){this.onrelease=f;},async release(){this.released=true;this.onrelease?.();}};locks.push(lock);return lock;
  }}};
  const window={handlers:{},addEventListener(n,f){(this.handlers[n]??=[]).push(f);}},intervals=[],timeouts=new Map();let tid=0;
  let uid=0;
  const context=vm.createContext({document,navigator,AudioContext:Audio,AbortSignal,crypto:{randomUUID:()=>`00000000-0000-4000-8000-${String(++uid).padStart(12,'0')}`},fetch:async(url,options)=>{
    if(networkFails&&url.startsWith('/api/'))throw Error('offline');
    const result=data=>({ok:true,json:async()=>data,arrayBuffer:async()=>new ArrayBuffer(1)});
    if(url==='/api/heartbeat'){heartbeats.push(JSON.parse(options.body));return result({now:Date.now(),command});}
    if(url==='/api/intro')return result({intro:noIntro?null:{revision}});
    if(url.startsWith('/api/'))return result({});
    if(fetchAudioFails)return {ok:false};return result({});
  },window,setInterval:fn=>{intervals.push(fn);return intervals.length;},setTimeout:fn=>{timeouts.set(++tid,fn);return tid;},clearTimeout:id=>timeouts.delete(id),console});
  const modules=Object.fromEntries(Object.entries(files).map(([name,code])=>[name,new vm.SourceTextModule(code,{context})]));
  await modules.app.link(spec=>modules[spec.replace('./','').replace('.js','')]);await modules.app.evaluate();
  const flush=()=>new Promise(resolve=>setImmediate(resolve));await flush();
  return {elements,document,locks,window,intervals,heartbeats,flush,get audio(){return audio;},set command(value){command=value;},set revision(value){revision=value;},set networkFails(value){networkFails=value;},ring(){for(const [id,fn] of [...timeouts]){timeouts.delete(id);fn();}},set fetchAudioFails(value){fetchAudioFails=value;},click:async id=>{for(const fn of elements[id].handlers.click)await fn();},hide(){document.hidden=true;document.handlers.visibilitychange.forEach(fn=>fn());},buttons:elements.tracks.children.map(row=>row.querySelector('button'))};
}
const manual=await setup();assert.equal(manual.audio,undefined,'no audio context before gesture');
await manual.buttons[2].handlers.click[0]();assert.equal(manual.audio.sources.length,1);assert.equal(manual.audio.sources[0].time,undefined);assert.equal(manual.buttons[2].textContent,'Zastavit');
await manual.buttons[4].handlers.click[0]();assert.equal(manual.audio.sources[0].stopped,true);assert.equal(manual.audio.sources.length,2);
manual.audio.sources[1].onended();assert.equal(manual.elements.counter.textContent,'1 / 5');assert.equal(manual.audio.sources.length,2,'no automatic next task');
await manual.buttons[4].handlers.click[0]();manual.audio.sources[2].onended();assert.equal(manual.elements.counter.textContent,'1 / 5','repeat does not increment twice');
await manual.buttons[0].handlers.click[0]();await manual.click('stopSound');assert.equal(manual.audio.sources.at(-1).stopped,true);
await manual.buttons[1].handlers.click[0]();manual.hide();assert.equal(manual.audio.sources.at(-1).stopped,true);
const failed=await setup();failed.fetchAudioFails=true;await failed.buttons[0].handlers.click[0]();assert.match(failed.elements.status.textContent,/nepodařilo/);failed.fetchAudioFails=false;await failed.buttons[0].handlers.click[0]();assert.equal(failed.audio.sources.length,1,'failed downloads can be retried');
const rapid=await setup();await Promise.all([rapid.buttons[0].handlers.click[0](),rapid.buttons[1].handlers.click[0]()]);assert.equal(rapid.audio.sources.length,1);
const shared=await setup();await shared.click('prepareShared');assert.equal(shared.heartbeats.at(-1).ready,true);
await shared.buttons[1].handlers.click[0]();const task=shared.audio.sources.at(-1);
shared.command={id:'c1',revision:'r1',startAt:Date.now()+8000};shared.intervals[0]();await shared.flush();
assert.equal(task.stopped,true,'incoming call takes priority over manual audio');assert(shared.buttons.every(b=>b.disabled));
const ring=shared.audio.sources.at(-1);assert.equal(ring.loop,true);assert.equal(ring.buffer.duration,4);assert(ring.time>100&&ring.time<109);
shared.networkFails=true;shared.intervals[0]();await shared.flush();assert(!ring.stopped,'network outage while scheduled does not cancel call');shared.networkFails=false;
assert.equal(shared.elements.answerCall.disabled,true);await shared.click('answerCall');assert.equal(shared.audio.sources.length,2,'cannot answer before ring starts');
shared.ring();assert.equal(shared.elements.answerCall.disabled,false);assert.equal(shared.elements.answerCall.focused,true);
shared.intervals[0]();await shared.flush();assert.equal(shared.audio.sources.length,2,'ring never transitions to message automatically');assert.equal(shared.heartbeats.at(-1).ready,false,'ringing phone not ready for a second command');
shared.networkFails=true;shared.intervals[0]();await shared.flush();assert(!ring.stopped,'network outage does not stop local ring');
await Promise.all([shared.click('answerCall'),shared.click('answerCall')]);assert.equal(ring.stopped,true);assert.equal(shared.audio.sources.length,3,'double answer starts one message');
const message=shared.audio.sources.at(-1);assert.equal(message.buffer.duration,30);assert(!message.loop);assert.equal(shared.elements.answerCall.hidden,true);
shared.intervals[0]();await shared.flush();assert(!message.stopped,'network outage does not stop message');
message.onended();assert.equal(shared.audio.sources.length,3,'message does not start tasks');assert(shared.buttons.every(b=>!b.disabled));assert.equal(shared.elements.callPanel.hidden,true);assert.match(shared.elements.status.textContent,/Vyberte/);
await shared.buttons[3].handlers.click[0]();assert.equal(shared.audio.sources.length,4,'tasks playable manually after message');await shared.click('stopSound');shared.networkFails=false;
await shared.click('prepareShared');shared.intervals[0]();await shared.flush();assert.equal(shared.audio.sources.length,4,'duplicate command cannot replay');
shared.command={id:'c2',revision:'r1',startAt:Date.now()-1000};shared.intervals[0]();await shared.flush();assert.match(shared.elements.sharedStatus.textContent,/pozdě/);assert.equal(shared.audio.sources.length,4);
await shared.click('prepareShared');shared.command={id:'c3',revision:'r2',startAt:Date.now()+8000};shared.intervals[0]();await shared.flush();assert.match(shared.elements.sharedStatus.textContent,/změnilo/);
const missing=await setup({noIntro:true});await missing.click('prepareShared');assert.match(missing.elements.sharedStatus.textContent,/nenahrál/);assert(missing.buttons.every(b=>!b.disabled));
const hidden=await setup();await hidden.click('prepareShared');hidden.command={id:'c4',revision:'r1',startAt:Date.now()+8000};hidden.intervals[0]();await hidden.flush();const hiddenRing=hidden.audio.sources[0];hidden.hide();hidden.ring();assert.equal(hiddenRing.stopped,true);assert.equal(hidden.elements.callPanel.hidden,true);assert.equal(hidden.elements.answerCall.disabled,true);assert.equal(hidden.locks[0].released,true);
const cancelled=await setup();await cancelled.click('prepareShared');cancelled.command={id:'c5',revision:'r1',startAt:Date.now()+8000};cancelled.intervals[0]();await cancelled.flush();cancelled.ring();await cancelled.click('prepareShared');await cancelled.click('answerCall');assert.equal(cancelled.audio.sources.length,1);assert.equal(cancelled.audio.sources[0].stopped,true);
const a=await setup(),b=await setup();
for(const phone of [a,b]){await phone.click('prepareShared');phone.command={id:'c6',revision:'r1',startAt:Date.now()+8000};phone.intervals[0]();await phone.flush();phone.ring();}
await a.click('answerCall');assert.equal(a.audio.sources.length,2);assert.equal(b.audio.sources.length,1,'answering phone A does not answer B');assert(!b.audio.sources[0].stopped);a.audio.sources.at(-1).onended();assert.equal(b.elements.answerCall.disabled,false);await b.click('answerCall');assert.equal(b.audio.sources.length,2);
const denied=await setup({wakeDenied:true});await denied.click('prepareShared');assert.match(denied.elements.sharedStatus.textContent,/zamítnut/);assert(denied.buttons.every(b=>!b.disabled));
console.log('PASS: ruční úkoly; nekonečné vyzvánění, přijetí až po začátku zvonění, zastavení zvonění při přijetí, jediná mluvená část při dvojkliku, nezávislé přijetí na dvou telefonech, výpadek sítě, zrušení, pozadí, žádné automatické úkoly, duplicity, pozdní povely a chyby přípravy.');
