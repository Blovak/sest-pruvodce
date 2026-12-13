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
  }
  const elements={},document={hidden:false,handlers:{},getElementById(id){return elements[id]??=new Element();},createElement(){return new Element();},addEventListener(n,f){(this.handlers[n]??=[]).push(f);}};
  let audio,command=null,fetchAudioFails=false,revision='r1',heartbeats=[];
  class Audio {
    currentTime=100;state='running';destination={};sources=[];handlers={};
    constructor(){audio=this;}
    addEventListener(n,f){this.handlers[n]=f;}
    async resume(){this.state='running';}
    async decodeAudioData(){return {duration:30};}
    createBufferSource(){const s={connect(){},disconnect(){},stop(){this.stopped=true;},start(time){this.time=time;}};this.sources.push(s);return s;}
  }
  const locks=[];
  const navigator={wakeLock:{async request(){
    if(wakeDenied)throw Error('Wake Lock zamítnut');
    const lock={released:false,addEventListener(n,f){this.onrelease=f;},async release(){this.released=true;this.onrelease?.();}};locks.push(lock);return lock;
  }}};
  const window={handlers:{},addEventListener(n,f){(this.handlers[n]??=[]).push(f);}},intervals=[];
  let uid=0;
  const context=vm.createContext({document,navigator,AudioContext:Audio,AbortSignal,crypto:{randomUUID:()=>`00000000-0000-4000-8000-${String(++uid).padStart(12,'0')}`},fetch:async(url,options)=>{
    const result=data=>({ok:true,json:async()=>data,arrayBuffer:async()=>new ArrayBuffer(1)});
    if(url==='/api/heartbeat'){heartbeats.push(JSON.parse(options.body));return result({now:Date.now(),command});}
    if(url==='/api/intro')return result({intro:noIntro?null:{revision}});
    if(url.startsWith('/api/'))return result({});
    if(fetchAudioFails)return {ok:false};return result({});
  },window,setInterval:fn=>{intervals.push(fn);return intervals.length;},console});
  const modules=Object.fromEntries(Object.entries(files).map(([name,code])=>[name,new vm.SourceTextModule(code,{context})]));
  await modules.app.link(spec=>modules[spec.replace('./','').replace('.js','')]);await modules.app.evaluate();
  const flush=()=>new Promise(resolve=>setImmediate(resolve));await flush();
  return {elements,document,locks,window,intervals,heartbeats,flush,get audio(){return audio;},set command(value){command=value;},set revision(value){revision=value;},set fetchAudioFails(value){fetchAudioFails=value;},click:async id=>{for(const fn of elements[id].handlers.click)await fn();},hide(){document.hidden=true;document.handlers.visibilitychange.forEach(fn=>fn());},buttons:elements.tracks.children.map(row=>row.querySelector('button'))};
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
assert.equal(task.stopped,true,'intro takes priority over manual audio');assert(shared.buttons.every(b=>b.disabled));
const intro=shared.audio.sources.at(-1);assert(intro.time>100&&intro.time<109);intro.onended();
assert.equal(shared.audio.sources.length,2,'intro does not start tasks');assert(shared.buttons.every(b=>!b.disabled));assert.match(shared.elements.status.textContent,/Vyberte/);
await shared.click('prepareShared');shared.intervals[0]();await shared.flush();assert.equal(shared.audio.sources.length,2,'duplicate command cannot replay');
shared.command={id:'c2',revision:'r1',startAt:Date.now()-1000};shared.intervals[0]();await shared.flush();assert.match(shared.elements.sharedStatus.textContent,/pozdě/);assert.equal(shared.audio.sources.length,2);
await shared.click('prepareShared');shared.command={id:'c3',revision:'r2',startAt:Date.now()+8000};shared.intervals[0]();await shared.flush();assert.match(shared.elements.sharedStatus.textContent,/změnila/);
const missing=await setup({noIntro:true});await missing.click('prepareShared');assert.match(missing.elements.sharedStatus.textContent,/nenahrál/);assert(missing.buttons.every(b=>!b.disabled));
const hidden=await setup();await hidden.click('prepareShared');hidden.command={id:'c4',revision:'r1',startAt:Date.now()+8000};hidden.intervals[0]();await hidden.flush();hidden.hide();assert.equal(hidden.audio.sources[0].stopped,true);assert.equal(hidden.locks[0].released,true);
const denied=await setup({wakeDenied:true});await denied.click('prepareShared');assert.match(denied.elements.sharedStatus.textContent,/zamítnut/);assert(denied.buttons.every(b=>!b.disabled));
console.log('PASS: ruční úkoly, opakování, stop, přepnutí, pozadí, souběh kliknutí a chyba načítání; společný úvod, přednost, žádné automatické úkoly, duplicitní a opožděné povely, změna nahrávky, nedostupný úvod a Wake Lock.');
