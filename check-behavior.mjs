import fs from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const code=await fs.readFile(new URL('./dist/app.js',import.meta.url),'utf8');
const config=await fs.readFile(new URL('./dist/config.js',import.meta.url),'utf8');
async function setup({fast=false,denied=false,unsupported=false}={}){
  class Element {
    textContent='';className='';hidden=false;disabled=false;checked=false;children=[];handlers={};
    style={setProperty(){}};firstChild={textContent:''};classList={remove(){}};
    addEventListener(name,fn){this.handlers[name]=fn;}
    querySelector(s){return this.children[s]??=new Element();}
    append(el){this.children.push(el);}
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
    createBufferSource(){const s={connect(){},disconnect(){},stop(){this.stopped=true;},start(t){this.time=t;}};this.sources.push(s);return s;}
  }
  const locks=[];
  const navigator=unsupported?{}:{wakeLock:{async request(){
    if(denied)throw Error('Wake Lock zamítnut');
    const lock={released:false,addEventListener(n,f){this.onrelease=f;},async release(){this.released=true;this.onrelease?.();}};locks.push(lock);return lock;
  }}};
  const context=vm.createContext({document,navigator,AudioContext:Audio,fetch:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)}),window:{addEventListener(){}},requestAnimationFrame:()=>1,cancelAnimationFrame(){},console});
  const mod=new vm.SourceTextModule(code,{context});const conf=new vm.SourceTextModule(config,{context});
  await mod.link(()=>conf);await mod.evaluate();
  return {elements,document,locks,get audio(){return audio;},click:id=>elements[id].handlers.click()};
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
await fast.click('stop');assert(fast.audio.sources.every(s=>s.stopped));assert.equal(fast.locks[0].released,true);
assert.equal(fast.elements.snowfall.hidden,true);
await fast.click('start');assert.equal(fast.audio.sources.length,10);assert.equal(fast.elements.counter.textContent,'0 / 5');
fast.document.hidden=true;fast.document.handlers.visibilitychange();assert.match(fast.elements.status.textContent,/popředí/);assert(fast.audio.sources.every(s=>s.stopped));
assert.equal(fast.elements.snowfall.hidden,true);
const released=await setup();await released.click('start');await released.locks[0].release();assert.match(released.elements.sessionLabel.textContent,/přerušen/);assert(released.audio.sources.every(s=>s.stopped));
const suspended=await setup();await suspended.click('start');suspended.audio.state='suspended';suspended.audio.handlers.statechange();assert.match(suspended.elements.status.textContent,/Zvuk byl přerušen/);
for(const options of [{denied:true},{unsupported:true}]){const env=await setup(options);await env.click('start');assert.equal(env.audio.sources.length,0);assert.equal(env.elements.start.disabled,false);assert.match(env.elements.sessionLabel.textContent,/nezdařilo/);}
console.log('PASS: 6/12/18/24/30 min, rychlá zkouška, dokončení, stop/restart, pozadí, ztráta Wake Lock, přerušení audia, zamítnutá a chybějící ochrana.');
