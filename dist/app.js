import { tracks } from './config.js';
const $ = id => document.getElementById(id);
const fmt = s => `${Math.floor(Math.max(0,s)/60)}`.padStart(2,'0')+':'+`${Math.floor(Math.max(0,s)%60)}`.padStart(2,'0');
let ctx, buffers, wake, preview, sources = [], phase = 'idle', startTime = 0, offsets = [], completed = new Set(), playing = -1, raf;
// Pohyb sdílí čas audia a aktualizuje se pouze v běžícím tick().
// Samostatná CSS animace by mohla pokračovat i při zastavené logice aplikace.
const snowflakes = Array.from({length:28},(_,i)=>{
  const flake=document.createElement('span');
  flake.textContent='❄';flake.className='snowflake';
  flake.style.left=`${(i*37.7)%100}%`;
  flake.style.fontSize=`${12+(i%5)*4}px`;
  flake.style.opacity=String(.18+(i%4)*.06);
  $('snowfall').append(flake);return flake;
});
let lastSnowFrame=-1;
function showSnow(active){
  $('snowfall').hidden=!active;$('activityStatus').hidden=!active;
  lastSnowFrame=-1;
}
function moveSnow(elapsed){
  if(elapsed-lastSnowFrame<.05)return;
  lastSnowFrame=elapsed;
  snowflakes.forEach((flake,i)=>{
    const y=(elapsed*(3+(i%4)*.65)+i*19.3)%118-9;
    const drift=Math.sin(elapsed*.35+i)*18;
    flake.style.transform=`translate3d(${drift}px, ${y}vh, 0) rotate(${elapsed*(4+i%3)+i*23}deg)`;
  });
}
const rows = tracks.map((track,i) => {
  const li = document.createElement('li');
  li.innerHTML = `<span class="track-number">${i+1}</span><div class="track-info"><strong>${track.title}</strong><small>Zkušební signál</small></div><span class="track-time"></span>`;
  li.querySelector('small').textContent = track.placeholder ? 'Zkušební signál' : 'Mluvená nahrávka';
  $('tracks').append(li); return li;
});
function renderTimes(){
  const fast = $('fast').checked;
  offsets = tracks.map(t=>t.seconds/(fast?60:1));
  rows.forEach((row,i)=>row.querySelector('.track-time').textContent=fmt(offsets[i]));
  $('modeBadge').textContent=fast?'ZKOUŠKA · 30 S':'30 MINUT';
  $('next').textContent=`První nahrávka za ${fmt(offsets[0])}`;
}
renderTimes(); $('fast').addEventListener('change',renderTimes);
function audio(){
  if(!ctx){ctx = new AudioContext(); ctx.addEventListener('statechange',()=>{
    if(phase==='running' && ctx.state!=='running') interrupt('Zvuk byl přerušen. Spusťte nový běh.');
  });} return ctx;
}
async function load(){
  if(buffers)return buffers;
  const loaded=await Promise.all(tracks.map(async t=>{
    const r=await fetch(t.url); if(!r.ok)throw Error('Nahrávky se nepodařilo načíst. Zkontrolujte připojení.');
    return audio().decodeAudioData(await r.arrayBuffer());
  }));
  buffers=loaded;return loaded;
}
function cleanup(){
  cancelAnimationFrame(raf);
  showSnow(false);
  sources.forEach(s=>{s.onended=null;try{s.stop();}catch{}s.disconnect();});sources=[];
  const old=wake;wake=null;if(old)old.release().catch(()=>{});
  $('fast').disabled=false;$('testSound').disabled=false;$('start').disabled=false;
  $('start').hidden=false;$('stop').hidden=true;$('start').firstChild.textContent='Spustit znovu ';
  $('lockTitle').textContent='Ochrana displeje není aktivní';$('lockText').textContent='Aktivuje se při dalším spuštění';
}
function interrupt(message){if(!['running','loading'].includes(phase))return;phase='interrupted';cleanup();
  $('sessionLabel').textContent='Běh přerušen';$('status').textContent=message;
  rows.forEach(r=>r.classList.remove('playing'));playing=-1;
}
function finish(){if(phase!=='running')return;phase='done';cleanup();$('sessionLabel').textContent='Všech pět zastavení dokončeno';$('status').textContent='Hotovo. Děkujeme za společný čas.';$('next').textContent='Průvodce dokončen';$('dial').style.setProperty('--p','100%');$('progress').style.width='100%';rows.forEach(r=>{r.className='done';});$('counter').textContent='5 / 5';}
function tick(){
  if(phase!=='running')return;
  const elapsed=Math.max(0,ctx.currentTime-startTime);$('elapsed').textContent=fmt(elapsed);
  moveSnow(elapsed);
  const next=offsets.findIndex(o=>o>elapsed);
  $('next').textContent=playing>=0?`Hraje ${tracks[playing].title.toLowerCase()}`:next>=0?`Další nahrávka za ${fmt(Math.ceil(offsets[next]-elapsed))}`:'Dohrává poslední nahrávka';
  const p=Math.min(100,elapsed/offsets.at(-1)*100);$('dial').style.setProperty('--p',p+'%');$('progress').style.width=p+'%';
  rows.forEach((row,i)=>{const active=elapsed>=offsets[i]&&!completed.has(i);row.className=completed.has(i)?'done':active?'playing':'';if(active)playing=i;});
  raf=requestAnimationFrame(tick);
}
$('start').addEventListener('click',async()=>{
  if(preview){preview.onended=null;try{preview.stop();}catch{}preview.disconnect();preview=null;}
  phase='loading';$('start').disabled=true;$('fast').disabled=true;$('testSound').disabled=true;
  $('status').textContent='Připravuji zvuky a ochranu displeje…';
  try{
    await audio().resume();const loaded=await load();
    if(phase!=='loading')return;
    if(!('wakeLock'in navigator))throw Error('Tento prohlížeč neumí udržet displej zapnutý. Otevřete aplikaci v aktuálním Safari nebo Chrome.');
    if(document.visibilityState!=='visible')throw Error('Nechte aplikaci otevřenou v popředí.');
    wake=await navigator.wakeLock.request('screen');
    if(phase!=='loading'){const old=wake;wake=null;await old.release();return;}
    if(wake.released || ctx.state!=='running')throw Error('Telefon není připraven k běhu. Zkuste spustit znovu.');
    const sentinel=wake;
    sentinel.addEventListener('release',()=>{if(wake===sentinel&&phase==='running')interrupt('Telefon uvolnil ochranu displeje. Zkontrolujte úsporný režim a spusťte nový běh.');});
    for(let i=0;i<loaded.length-1;i++)if(loaded[i].duration>offsets[i+1]-offsets[i])throw Error('Nahrávka je delší než interval do dalšího zastavení.');
    completed=new Set();playing=-1;phase='running';startTime=ctx.currentTime+.15;
    showSnow(true);
    loaded.forEach((buffer,i)=>{
      const source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);
      source.onended=()=>{if(phase!=='running')return;completed.add(i);if(playing===i)playing=-1;$('counter').textContent=`${completed.size} / 5`;if(i===tracks.length-1)finish();};
      source.start(startTime+offsets[i]);sources.push(source);
    });
    $('counter').textContent='0 / 5';$('start').hidden=true;$('stop').hidden=false;
    $('sessionLabel').textContent=$('fast').checked?'Probíhá rychlá zkouška':'Průvodce běží';
    $('lockTitle').textContent='Displej zůstává zapnutý';$('lockText').textContent='Ochrana je aktivní';
    $('status').textContent='Nechte aplikaci v popředí. Zvuky se přehrají automaticky.';tick();
  }catch(e){if(phase==='loading'||phase==='running'){phase='error';cleanup();$('sessionLabel').textContent='Spuštění se nezdařilo';$('status').textContent=e.message||'Zvuk nebo ochranu displeje se nepodařilo aktivovat.';}}
});
$('stop').addEventListener('click',()=>interrupt('Běh jste ukončili. Nové spuštění začne od začátku.'));
$('testSound').addEventListener('click',async()=>{
  $('testSound').disabled=true;
  try{await audio().resume();const data=await load();const source=ctx.createBufferSource();preview=source;source.buffer=data[0];source.connect(ctx.destination);source.onended=()=>{preview=null;$('testSound').disabled=false;source.disconnect();};source.start();$('status').textContent='Přehrávám zkušební signál. Upravte hlasitost telefonu.';}
  catch(e){$('testSound').disabled=false;$('status').textContent=e.message;}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt('Aplikace opustila popředí. Pro spolehlivé přehrávání ji nechte otevřenou a spusťte nový běh.');});
window.addEventListener('pagehide',()=>interrupt('Běh byl přerušen. Spusťte jej znovu.'));
if('serviceWorker'in navigator){navigator.serviceWorker.register('./sw.js').then(async()=>{
  const reg=await navigator.serviceWorker.ready;
  const check=()=>{if(navigator.serviceWorker.controller)$('offline').textContent='Aplikace a zkušební zvuky jsou připravené i offline.';};
  check();navigator.serviceWorker.addEventListener('controllerchange',check);
}).catch(()=>{$('offline').textContent='Offline uložení není dostupné. Nechte připojení k internetu zapnuté.';});}
