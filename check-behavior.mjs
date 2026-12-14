import fs from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const files=Object.fromEntries(await Promise.all(['app','config','shared'].map(async name=>[name,await fs.readFile(`dist/${name}.js`,'utf8')])));
async function setup({noIntro=false,wakeDenied=false,storage=new Map()}={}){
  class Element {
    textContent='';className='';hidden=false;disabled=false;children=[];handlers={};
    addEventListener(name,fn){(this.handlers[name]??=[]).push(fn);}
    setAttribute(name,value){this[name]=value;}
    querySelector(s){return s==='button'?this.children.find(e=>e.className==='track-play'):null;}
    append(el){this.children.push(el);}
    focus(){this.focused=true;}
    showModal(){this.open=true;}
    close(){this.open=false;}
  }
  const elements={},document={hidden:false,handlers:{},getElementById(id){return elements[id]??=new Element();},createElement(){return new Element();},addEventListener(n,f){(this.handlers[n]??=[]).push(f);}};
  const bodyClasses=new Set();document.body={classList:{add:name=>bodyClasses.add(name),remove:name=>bodyClasses.delete(name),contains:name=>bodyClasses.has(name)}};
  document.getElementById('callPanel').hidden=true;document.getElementById('answerCall').hidden=true;
  let audio,command=null,fetchAudioFails=false,networkFails=false,revision='r1',heartbeats=[];
  class Audio {
    gains=[];currentTime=100;sampleRate=44100;state='running';destination={};sources=[];handlers={};
    constructor(){audio=this;}
    addEventListener(n,f){this.handlers[n]=f;}
    async resume(){this.state='running';}
    createGain(){const node={gain:{value:1,setTargetAtTime(value){this.value=value;}},connect(to){this.target=to;}};this.gains.push(node);return node;}
    async decodeAudioData(data){return {duration:data.url?.includes('zvoneni_1.mp3')?9.6:30,url:data.url};}
    createBuffer(channels,length,sampleRate){const samples=new Float32Array(length);return {duration:length/sampleRate,getChannelData:()=>samples};}
    createBufferSource(){const s={connect(to){this.target=to;},disconnect(){},stop(){this.stopped=true;},start(time){this.time=time;}};this.sources.push(s);return s;}
  }
  const locks=[];
  const navigator={wakeLock:{async request(){
    if(wakeDenied)throw Error('Wake Lock zamítnut');
    const lock={released:false,addEventListener(n,f){this.onrelease=f;},async release(){this.released=true;this.onrelease?.();}};locks.push(lock);return lock;
  }}};
  const window={handlers:{},addEventListener(n,f){(this.handlers[n]??=[]).push(f);}},intervals=[],timeouts=new Map();let tid=0;
  let uid=0;const apiCalls=[];
  const localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
  const context=vm.createContext({document,navigator,AudioContext:Audio,AbortSignal,localStorage,crypto:{randomUUID:()=>`00000000-0000-4000-8000-${String(++uid).padStart(12,'0')}`},fetch:async(url,options)=>{
    apiCalls.push(url);
    if(networkFails&&url.startsWith('/api/'))throw Error('offline');
    const result=data=>({ok:true,json:async()=>data,arrayBuffer:async()=>Object.assign(new ArrayBuffer(1),{url})});
    if(url==='/api/heartbeat'){heartbeats.push(JSON.parse(options.body));return result({now:Date.now(),command});}
    if(url==='/api/intro')return result({intro:noIntro?null:{revision}});
    if(url.startsWith('/api/'))return result({});
    if(fetchAudioFails)return {ok:false};return result({});
  },window,setInterval:fn=>{intervals.push(fn);return intervals.length;},setTimeout:fn=>{timeouts.set(++tid,fn);return tid;},clearTimeout:id=>timeouts.delete(id),console});
  const modules=Object.fromEntries(Object.entries(files).map(([name,code])=>[name,new vm.SourceTextModule(code,{context})]));
  await modules.app.link(spec=>modules[spec.replace('./','').replace('.js','')]);await modules.app.evaluate();
  const flush=()=>new Promise(resolve=>setImmediate(resolve));await flush();
  return {elements,document,locks,window,intervals,heartbeats,flush,apiCalls,storage,input:async(id,value)=>{elements[id].value=String(value);for(const fn of elements[id].handlers.input)await fn();},get audio(){return audio;},set command(value){command=value;},set revision(value){revision=value;},set networkFails(value){networkFails=value;},ring(){for(const [id,fn] of [...timeouts]){timeouts.delete(id);fn();}},set fetchAudioFails(value){fetchAudioFails=value;},click:async id=>{for(const fn of elements[id].handlers.click)await fn();},hide(){document.hidden=true;document.handlers.visibilitychange.forEach(fn=>fn());},buttons:elements.tracks.children.map(row=>row.querySelector('button'))};
}
const manual=await setup();assert.equal(manual.audio,undefined,'no audio context before gesture');
const finale=await setup();assert.equal(finale.buttons.length,6);
await finale.buttons[0].handlers.click[0]();const prior=finale.audio.sources.at(-1);
await finale.buttons[5].handlers.click[0]();assert.equal(prior.stopped,true,'final recording stops the previous task');
assert.equal(finale.audio.sources.at(-1).buffer.url,'audio/Andel_zaver_podekovani_a_cesta_za_Jeziskem.mp3');
await finale.buttons[5].handlers.click[0]();assert.equal(finale.audio.sources.at(-1).stopped,true,'final recording can be stopped');
await finale.buttons[5].handlers.click[0]();finale.audio.sources.at(-1).onended();
assert.equal(finale.elements.counter.textContent,'1 / 6');assert.equal(finale.audio.sources.length,3,'final recording ends without automatic playback');
await manual.buttons[2].handlers.click[0]();assert.equal(manual.audio.sources.length,1);assert.equal(manual.audio.sources[0].time,undefined);assert.equal(manual.buttons[2].textContent,'Zastavit');
await manual.buttons[4].handlers.click[0]();assert.equal(manual.audio.sources[0].stopped,true);assert.equal(manual.audio.sources.length,2);
manual.audio.sources[1].onended();assert.equal(manual.elements.counter.textContent,'1 / 6');assert.equal(manual.audio.sources.length,2,'no automatic next task');
await manual.buttons[4].handlers.click[0]();manual.audio.sources[2].onended();assert.equal(manual.elements.counter.textContent,'1 / 6','repeat does not increment twice');
await manual.buttons[0].handlers.click[0]();await manual.click('stopSound');assert.equal(manual.audio.sources.at(-1).stopped,true);
await manual.buttons[1].handlers.click[0]();manual.hide();assert.equal(manual.audio.sources.at(-1).stopped,true);
const failed=await setup();failed.fetchAudioFails=true;await failed.buttons[0].handlers.click[0]();assert.match(failed.elements.status.textContent,/nepodařilo/);failed.fetchAudioFails=false;await failed.buttons[0].handlers.click[0]();assert.equal(failed.audio.sources.length,1,'failed downloads can be retried');
const rapid=await setup();await Promise.all([rapid.buttons[0].handlers.click[0](),rapid.buttons[1].handlers.click[0]()]);assert.equal(rapid.audio.sources.length,1);
const shared=await setup();await shared.click('prepareShared');assert.equal(shared.heartbeats.at(-1).ready,true);
await shared.buttons[1].handlers.click[0]();const task=shared.audio.sources.at(-1);
shared.command={id:'c1',revision:'r1',startAt:Date.now()+8000};shared.intervals[0]();await shared.flush();
assert.equal(task.stopped,true,'incoming call takes priority over manual audio');assert(shared.buttons.every(b=>b.disabled));
const ring=shared.audio.sources.at(-1);assert.equal(ring.loop,true);assert.equal(ring.buffer.url,'audio/zvoneni_1.mp3');assert(ring.time>100&&ring.time<109);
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

const local=await setup();await local.click('testSound');local.ring();
assert.equal(local.audio.sources.length,1);assert.equal(local.audio.sources[0].loop,true);assert.equal(local.elements.stopTest.hidden,false);
assert.match(local.elements.testStatus.textContent,/Ochrana displeje je aktivní/);assert(!local.apiCalls.some(url=>url.includes('/api/admin/')),'local test never sends admin commands');
await local.input('volume',35);assert.equal(local.audio.gains[0].gain.value,.35);assert.equal(local.audio.sources[0].target,local.audio.gains[0]);
await local.click('answerCall');assert.equal(local.audio.sources.length,2);assert.equal(local.audio.sources[1].target,local.audio.gains[0]);local.audio.sources[1].onended();
assert.equal(local.elements.counter.textContent,'0 / 6','test does not complete a task');assert.match(local.elements.testStatus.textContent,/Zkouška dokončena/);assert.equal(local.elements.stopTest.hidden,true);
local.intervals[0]();await local.flush();assert.equal(local.heartbeats.at(-1).ready,false,'test does not arm a real call');
await local.buttons[0].handlers.click[0]();assert.equal(local.audio.sources.at(-1).target,local.audio.gains[0]);
const savedVolume=await setup({storage:local.storage});assert.equal(savedVolume.elements.volume.value,'35');await savedVolume.buttons[0].handlers.click[0]();assert.equal(savedVolume.audio.gains[0].gain.value,.35,'volume restored');
const fallback=await setup({noIntro:true});await fallback.click('testSound');fallback.ring();assert.match(fallback.elements.testStatus.textContent,/andělovo úvodní slovo/);await fallback.click('answerCall');assert.equal(fallback.audio.sources.at(-1).buffer.url,'audio/Andel_uvod_hledani_Jeziska.mp3');await fallback.click('stopTest');assert.equal(fallback.audio.sources.at(-1).stopped,true);assert(fallback.buttons.every(b=>!b.disabled));
const offline=await setup();offline.networkFails=true;await offline.click('testSound');offline.ring();await offline.click('answerCall');assert.equal(offline.audio.sources.length,2,'offline test uses packaged angel message');
const noLockTest=await setup({wakeDenied:true});await noLockTest.click('testSound');noLockTest.ring();assert.match(noLockTest.elements.testStatus.textContent,/Ochrana displeje není dostupná/);assert.equal(noLockTest.audio.sources.length,1,'test can ring even without wake lock');await noLockTest.click('stopTest');
const stopTest=await setup();await stopTest.click('testSound');stopTest.ring();await stopTest.click('stopTest');assert.equal(stopTest.audio.sources[0].stopped,true);assert.equal(stopTest.elements.callPanel.hidden,true);assert.equal(stopTest.elements.testSound.disabled,false);
console.log('PASS: místní test hovoru a sdělení, fallback bez nahrávky/offline, test bez Wake Lock, zastavení zkoušky, nulový vliv na ostatní telefony a úkoly, společná hlasitost všech zvuků a zapamatování nastavení.');

const declined=await setup();await declined.click('testSound');declined.ring();
assert.equal(declined.elements.callPanel.open,true);assert.equal(declined.elements.callPanel['data-state'],'ringing');assert(declined.document.body.classList.contains('call-open'));
await declined.click('declineCall');assert.equal(declined.audio.sources[0].stopped,true);assert.equal(declined.audio.sources.length,1);assert.equal(declined.elements.callPanel.open,false);assert(!declined.document.body.classList.contains('call-open'));assert.equal(declined.elements.testSound.focused,true);
const ended=await setup();await ended.click('testSound');ended.ring();await ended.click('answerCall');assert.equal(ended.elements.callPanel['data-state'],'message');assert.equal(ended.elements.declineCall['aria-label'],'Ukončit hovor');await ended.click('declineCall');assert.equal(ended.audio.sources[1].stopped,true);assert.equal(ended.elements.callPanel.open,false);assert(ended.buttons.every(b=>!b.disabled));
const escaped=await setup();await escaped.click('testSound');escaped.ring();let prevented=false;escaped.elements.callPanel.handlers.cancel[0]({preventDefault(){prevented=true;}});assert(prevented);assert.equal(escaped.audio.sources[0].stopped,true);assert.equal(escaped.elements.callPanel.open,false);
console.log('PASS: celoobrazovkový dialog, stav vyzvánění a sdělení, odmítnutí, ukončení, Escape, obnovení ovládání a návrat fokusu.');

const modalVolume=await setup();await modalVolume.click('testSound');modalVolume.ring();assert.equal(modalVolume.elements.callVolumeControl.hidden,false);await modalVolume.input('callVolume',42);assert.equal(modalVolume.audio.gains[0].gain.value,.42);assert.equal(modalVolume.elements.volume.value,'42');await modalVolume.click('declineCall');
