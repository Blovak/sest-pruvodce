import fs from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const code=await fs.readFile(new URL('./dist/app.js',import.meta.url),'utf8');
const config=await fs.readFile(new URL('./dist/config.js',import.meta.url),'utf8');
async function setup({fast=false,denied=false,unsupported=false,storage=new Map(),wakeGate}={}){
  class Element {
    textContent='';className='';hidden=false;disabled=false;checked=false;children=[];handlers={};
    style={setProperty(){}};firstChild={textContent:''};classList={remove(){}};
    addEventListener(name,fn){this.handlers[name]=fn;}
    setAttribute(name,value){this[name]=value;}
    querySelector(s){if(s==='button')return this.children.find(e=>e.className==='track-play');return this.children[s]??=new Element();}
    append(el){this.children.push(el);}
    close(){this.open=false;}
    showModal(){this.open=true;}
  }
  const elements={},document={hidden:false,visibilityState:'visible',handlers:{},getElementById(id){return elements[id]??=new Element();},createElement(){return new Element();},addEventListener(n,f){this.handlers[n]=f;}};
  document.getElementById('fast').checked=fast;
  let audio;
  class Audio {
    currentTime=100;state='running';destination={};sources=[];handlers={};
    constructor(){audio=this;}
    addEventListener(n,f){this.handlers[n]=f;}
    async resume(){this.state='running';}
    async decodeAudioData(){return {duration:1.5};}
    createBufferSource(){const s={connect(){},disconnect(){},stop(at){if(at===undefined)this.stopped=true;else this.stopTime=at;},start(t,offset){this.time=t;this.offset=offset;}};this.sources.push(s);return s;}
  }
  const locks=[];
  const navigator=unsupported?{}:{wakeLock:{async request(){
    if(wakeGate)await wakeGate();
    if(denied)throw Error('Wake Lock zamítnut');
    const lock={released:false,addEventListener(n,f){this.onrelease=f;},async release(){this.released=true;this.onrelease?.();}};locks.push(lock);return lock;
  }}};
  const window={handlers:{},addEventListener(n,f){this.handlers[n]=f;}};
  const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  const context=vm.createContext({document,navigator,localStorage,AudioContext:Audio,fetch:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)}),window,requestAnimationFrame:()=>1,cancelAnimationFrame(){},console});
  const mod=new vm.SourceTextModule(code,{context});const conf=new vm.SourceTextModule(config,{context});
  await mod.link(()=>conf);await mod.evaluate();
  return {elements,document,locks,window,storage,get audio(){return audio;},click:id=>elements[id].handlers.click()};
}
const normal=await setup();await normal.click('start');
assert.deepEqual(normal.audio.sources.map(s=>Math.round(s.time-100.15)),[360,720,1080,1440,1800]);
assert.equal(normal.elements.start.hidden,true);assert.equal(normal.elements.fast.disabled,true);
assert.equal(normal.elements.snowfall.children.length,28);
assert.equal(normal.elements.snowfall.hidden,false);
assert.equal(normal.elements.activityStatus.hidden,false);
assert.match(normal.elements.snowfall.children[0].style.transform,/translate3d/);
normal.audio.sources.forEach(s=>s.onended());
assert.equal(normal.elements.counter.textContent,'5 / 5');assert.equal(normal.locks[0].released,true);assert.match(normal.elements.sessionLabel.textContent,/dokončeno/);
assert.equal(normal.elements.snowfall.hidden,true);assert.equal(normal.elements.activityStatus.hidden,true);
const fast=await setup({fast:true});await fast.click('start');
assert.deepEqual(fast.audio.sources.map(s=>Math.round(s.time-100.15)),[6,12,18,24,30]);
await fast.click('stop');assert.equal(fast.elements.confirmDialog.open,true);assert(fast.audio.sources.every(s=>!s.stopped));
await fast.click('cancelAction');assert.equal(fast.elements.confirmDialog.open,false);assert.equal(fast.elements.stop.hidden,false);
await fast.click('stop');await fast.click('confirmAction');assert(fast.audio.sources.every(s=>s.stopped));assert.equal(fast.locks[0].released,true);
assert.equal(fast.elements.snowfall.hidden,true);
await fast.click('start');assert.equal(fast.elements.confirmDialog.open,true);await fast.click('confirmAction');assert.equal(fast.audio.sources.length,10);assert.equal(fast.elements.counter.textContent,'0 / 5');
fast.document.hidden=true;fast.document.handlers.visibilitychange();assert.match(fast.elements.status.textContent,/popředí/);assert(fast.audio.sources.every(s=>s.stopped));
assert.equal(fast.elements.snowfall.hidden,true);
const released=await setup();await released.click('start');await released.locks[0].release();assert.match(released.elements.sessionLabel.textContent,/přerušen/);assert(released.audio.sources.every(s=>s.stopped));
const suspended=await setup();await suspended.click('start');suspended.audio.state='suspended';suspended.audio.handlers.statechange();assert.match(suspended.elements.status.textContent,/Zvuk byl přerušen/);
for(const options of [{denied:true},{unsupported:true}]){const env=await setup(options);await env.click('start');assert.equal(env.audio.sources.length,0);assert.equal(env.elements.start.disabled,false);assert.match(env.elements.sessionLabel.textContent,/nezdařilo/);}
const manual=await setup();
const buttons=manual.elements.tracks.children.map(row=>row.querySelector('button'));
assert.equal(buttons.length,5);
await buttons[2].handlers.click();
assert.equal(manual.audio.sources.length,1);assert.equal(manual.audio.sources[0].time,undefined);assert.equal(buttons[2].textContent,'Zastavit');
await buttons[4].handlers.click();assert.equal(manual.audio.sources[0].stopped,true);assert.equal(buttons[2].textContent,'Přehrát');assert.equal(buttons[4].textContent,'Zastavit');
await buttons[4].handlers.click();assert.equal(manual.audio.sources[1].stopped,true);assert.equal(buttons[4].textContent,'Přehrát');
await manual.click('start');const planned=manual.audio.sources.slice(2).map(s=>s.time);
await buttons[1].handlers.click();assert.equal(manual.audio.sources.at(-1).stopTime,planned[0]);
assert.deepEqual(manual.audio.sources.slice(2,7).map(s=>s.time),planned);assert.equal(manual.elements.counter.textContent,'0 / 5');
manual.audio.currentTime=planned[0]+.5;await buttons[3].handlers.click();assert.match(manual.elements.status.textContent,/Právě hraje plánovaná/);assert.equal(manual.audio.sources.length,8);
manual.audio.currentTime=planned[0]+2;await buttons[0].handlers.click();manual.document.hidden=true;manual.document.handlers.visibilitychange();assert.equal(manual.audio.sources.at(-1).stopped,true);
const rapid=await setup();const rapidButtons=rapid.elements.tracks.children.map(row=>row.querySelector('button'));
await Promise.all([rapidButtons[0].handlers.click(),rapidButtons[3].handlers.click()]);assert.equal(rapid.audio.sources.length,1);assert.equal(rapidButtons[3].textContent,'Zastavit');
const paused=await setup();await paused.click('start');paused.audio.currentTime=500.65;
await paused.click('stop');await paused.click('confirmAction');
assert.equal(paused.elements.resume.hidden,false);assert.equal(paused.elements.elapsed.textContent,'06:40');
const snapshot=JSON.parse(paused.storage.get('sest-session-v1'));
assert(Math.abs(snapshot.elapsed-400.5)<.001);assert.deepEqual(snapshot.completed,[0]);
paused.audio.currentTime=900;await paused.click('resume');
assert.equal(paused.audio.sources.length,9);assert(Math.abs(paused.audio.sources[5].time-1219.65)<.001);assert.equal(paused.elements.counter.textContent,'1 / 5');
assert.equal(paused.elements.snowfall.hidden,false);assert.equal(paused.elements.resume.hidden,true);
paused.window.handlers.pagehide();assert.equal(paused.elements.resume.hidden,false);
const restored=await setup({storage:paused.storage});assert.equal(restored.elements.resume.hidden,false);assert.equal(restored.elements.elapsed.textContent,'06:40');
await restored.click('resume');assert.equal(restored.audio.sources.length,4);assert(Math.abs(restored.audio.sources[0].time-419.65)<.001);
restored.audio.sources.forEach(s=>s.onended());assert.equal(restored.storage.has('sest-session-v1'),false);
const partial=await setup();await partial.click('start');partial.audio.currentTime=460.9;
partial.document.hidden=true;partial.document.handlers.visibilitychange();partial.document.hidden=false;
await partial.click('resume');assert(Math.abs(partial.audio.sources[5].offset-.75)<.001);assert.equal(partial.elements.counter.textContent,'0 / 5');
const corrupt=await setup({storage:new Map([['sest-session-v1','invalid json']])});await corrupt.click('start');assert.equal(corrupt.audio.sources.length,5);
const retry=await setup({storage:new Map([['sest-session-v1',JSON.stringify(snapshot)]]),denied:true});await retry.click('resume');assert.equal(retry.elements.resume.hidden,false);assert.equal(retry.audio.sources.length,0);
const pendingLocks=[];
const raced=await setup({storage:new Map([['sest-session-v1',JSON.stringify(snapshot)]]),wakeGate:()=>new Promise(resolve=>pendingLocks.push(resolve))});
const first=raced.click('resume');
while(pendingLocks.length<1)await new Promise(resolve=>setImmediate(resolve));
raced.document.hidden=true;raced.document.handlers.visibilitychange();raced.document.hidden=false;
const second=raced.click('resume');
while(pendingLocks.length<2)await new Promise(resolve=>setImmediate(resolve));
pendingLocks[1]();await second;pendingLocks[0]();await first;
assert.equal(raced.audio.sources.length,4);assert.equal(raced.elements.stop.hidden,false);assert.equal(raced.locks[0].released,false);assert.equal(raced.locks[1].released,true);
console.log('PASS: potvrzení a zrušení ukončení, potvrzení restartu, pause/resume, obnovení stránky, zbývající časy, rozhraná nahrávka, odstranění dokončeného běhu a chybná data; také dosavadní plánování, sněžení a ruční přehrávání.');
