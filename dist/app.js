import { tracks } from './config.js';
import { initShared } from './shared.js';
const $=id=>document.getElementById(id);
let ctx, outputGain, buffers, loading, source, current=-1, request=0, introPlaying=false, wake;
let volume=1;
try{
  const saved=localStorage.getItem('sest-volume');
  if(saved!==null&&Number.isFinite(Number(saved)))volume=Math.max(0,Math.min(1,Number(saved)));
}catch{}
function showVolume(){
  $('volume').value=String(Math.round(volume*100));
  $('volumeValue').textContent=`${Math.round(volume*100)} %`;
  $('callVolume').value=$('volume').value;
  $('callVolumeValue').textContent=$('volumeValue').textContent;
}
showVolume();
function changeVolume(value){
  volume=Math.max(0,Math.min(1,Number(value)/100));showVolume();
  if(outputGain)outputGain.gain.setTargetAtTime(volume,ctx.currentTime,.02);
  try{localStorage.setItem('sest-volume',String(volume));}catch{}
}
$('volume').addEventListener('input',()=>changeVolume($('volume').value));
$('callVolume').addEventListener('input',()=>changeVolume($('callVolume').value));
const completed=new Set();
function audio(){
  if(!ctx){
    ctx=new AudioContext();
    ctx.addEventListener('statechange',()=>{
      if(ctx.state!=='running')stop('Zvuk byl přerušen. Úkol můžete spustit znovu.');
    });
  }
  return ctx;
}
function output(){
  if(!outputGain){outputGain=audio().createGain();outputGain.gain.value=volume;outputGain.connect(ctx.destination);}
  return outputGain;
}
async function load(){
  if(buffers)return buffers;
  if(!loading)loading=Promise.all(tracks.map(async track=>{
    const response=await fetch(track.url);
    if(!response.ok)throw Error('Zvuk se nepodařilo načíst. Zkontrolujte připojení.');
    return audio().decodeAudioData(await response.arrayBuffer());
  })).then(data=>buffers=data).catch(error=>{loading=null;throw error;});
  return loading;
}
const rows=tracks.map((track,index)=>{
  const row=document.createElement('li');
  row.innerHTML=`<span class="track-number">${index+1}</span><div class="track-info"><strong>${track.title}</strong><small>Mluvená nahrávka</small></div>`;
  const button=document.createElement('button');button.className='track-play';
  button.addEventListener('click',()=>play(index));row.append(button);$('tracks').append(row);return row;
});
function render(){
  rows.forEach((row,index)=>{
    row.className=current===index?'playing':completed.has(index)?'done':'';
    const button=row.querySelector('button');button.textContent=current===index?'Zastavit':'Přehrát';
    button.setAttribute('aria-label',`${current===index?'Zastavit':'Přehrát'}: ${tracks[index].title}`);
    button.setAttribute('aria-pressed',String(current===index));button.disabled=introPlaying;
  });
  $('counter').textContent=`${completed.size} / ${tracks.length}`;
  $('stopSound').hidden=current<0;
  $('snowfall').hidden=current<0&&!introPlaying;
}
function releaseWake(){const old=wake;wake=null;if(old)old.release().catch(()=>{});}
function stop(message){
  request++;
  if(source){source.onended=null;try{source.stop();}catch{}source.disconnect();source=null;}
  current=-1;releaseWake();render();if(message)$('status').textContent=message;
}
async function play(index){
  if(introPlaying)return;
  if(current===index){stop('Přehrávání zastaveno.');return;}
  stop();current=index;render();const ticket=request;
  $('status').textContent=`Připravuji: ${tracks[index].title}…`;
  try{
    await audio().resume();const data=await load();
    if(ticket!==request)return;
    if(document.hidden){stop();return;}
    if(ctx.state!=='running')throw Error('Zvuk není připravený. Klepněte na Přehrát znovu.');
    const next=ctx.createBufferSource();source=next;next.buffer=data[index];next.connect(output());
    next.onended=()=>{
      if(source!==next)return;
      completed.add(index);stop(`Dohráno: ${tracks[index].title}. Další úkol si spusťte, až budete chtít.`);
    };
    next.start();$('status').textContent=`Hraje: ${tracks[index].title}.`;
    if(navigator.wakeLock){
      try{const lock=await navigator.wakeLock.request('screen');if(ticket!==request)await lock.release();else wake=lock;}catch{}
    }
  }catch(error){if(ticket===request)stop(error.message||'Zvuk se nepodařilo přehrát.');}
}
$('stopSound').addEventListener('click',()=>stop('Přehrávání zastaveno.'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop('Aplikace opustila popředí. Úkol můžete spustit znovu.');});
window.addEventListener('pagehide',()=>stop());
render();
initShared({audio,load,output,onIntro(active){
  const previous=introPlaying;
  if(active)stop();introPlaying=active;render();
  $('testSound').disabled=active;
  if(active)$('status').textContent='Příchozí hovor od anděla. Po jeho přijetí uslyšíte sdělení, potom si úkoly spouštíte sami.';
  else if(previous)$('status').textContent='Hovor skončil. Úkoly si můžete spustit ručně.';
},onFinished(){
  $('status').textContent='Andělovo sdělení dohrálo. Vyberte si úkol a klepněte na Přehrát.';
}});
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{
    const check=()=>{if(navigator.serviceWorker.controller)$('offline').textContent='Úkoly jsou připravené i offline. Zavolání od správce potřebuje internet.';};
    check();navigator.serviceWorker.addEventListener('controllerchange',check);
  }).catch(()=>{$('offline').textContent='Offline uložení není dostupné. Nechte zapnuté připojení.';});
}
