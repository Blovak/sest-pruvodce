export function initShared({audio,load,onIntro,onFinished}) {
  if(!globalThis.crypto?.randomUUID)return;
  const $=id=>document.getElementById(id);
  let id=crypto.randomUUID();
  let active=false,preparing=false,revision='',buffer,source,wake,generation=0,polling=false,lastCommand='';
  const status=message=>{$('sharedStatus').textContent=message;};
  async function api(path,options={}){
    const r=await fetch('/api/'+path,{cache:'no-store',signal:AbortSignal.timeout(7000),...options});
    if(!r.ok){const data=await r.json();throw Error(data.error||'Spojení se serverem není dostupné.');}return r;
  }
  function cancel(message){
    generation++;active=false;preparing=false;id=crypto.randomUUID();
    if(source){source.onended=null;try{source.stop();}catch{}source.disconnect();source=null;}
    const old=wake;wake=null;if(old)old.release().catch(()=>{});
    $('prepareShared').textContent='Připravit společné spuštění';$('prepareShared').disabled=false;
    onIntro(false);if(message)status(message);
  }
  async function poll(){
    if(polling||document.hidden)return;
    polling=true;const sent=Date.now(),ticket=generation,wasReady=active&&!source;
    try{
      const response=await api('heartbeat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,revision,ready:active&&!source&&audio().state==='running'})});
      const data=await response.json(),command=data.command;
      if(command&&command.id!==lastCommand&&active&&!source&&wasReady&&ticket===generation){
        lastCommand=command.id;
        if(command.revision!==revision){cancel('Úvodní nahrávka se změnila. Připravte telefon znovu.');return;}
        const delay=(command.startAt-data.now-(Date.now()-sent)/2)/1000;
        if(delay<0){cancel('Povel dorazil pozdě. Připravte telefon pro další spuštění.');return;}
        if(audio().state!=='running'||document.hidden){cancel('Přehrávání není připravené. Připravte telefon znovu.');return;}
        onIntro(true);
        source=audio().createBufferSource();source.buffer=buffer;source.connect(audio().destination);
        const ticket=generation;
        source.onended=()=>{
          if(ticket!==generation)return;
          cancel('Úvodní slovo dohrálo.');
          onFinished();
        };
        source.start(audio().currentTime+delay);
        status('Povel přijat. Za chvíli zazní úvodní slovo.');
      }
      if(active&&!source)status('Telefon je připravený. Čekám na spuštění správcem. Nechte aplikaci otevřenou.');
    }catch{
      if(source)cancel('Úvodní slovo se nepodařilo spustit. Připravte telefon znovu.');
      else if(active)status('Spojení se serverem vypadlo. Čekám na připojení…');
    }
    finally{polling=false;}
  }
  $('prepareShared').addEventListener('click',async()=>{
    if(active||preparing){cancel('Společné spuštění zrušeno.');void poll();return;}
    if(document.hidden)return;
    preparing=true;const ticket=++generation;$('prepareShared').disabled=true;
    status('Připravuji úvodní slovo a ochranu displeje…');
    try{
      // Resume must be called directly from the user gesture, before network requests.
      await audio().resume();
      const {intro}=await (await api('intro')).json();
      if(!intro)throw Error('Správce zatím nenahrál úvodní slovo.');
      const response=await api('intro/audio?revision='+encodeURIComponent(intro.revision));
      const decoded=await audio().decodeAudioData(await response.arrayBuffer());await load();
      if(ticket!==generation)return;
      if(!navigator.wakeLock)throw Error('Pro společné spuštění otevřete aktuální Safari nebo Chrome.');
      const lock=await navigator.wakeLock.request('screen');
      if(ticket!==generation){await lock.release();return;}
      wake=lock;
      if(document.hidden||lock.released||audio().state!=='running')throw Error('Nechte aplikaci v popředí a zkuste přípravu znovu.');
      lock.addEventListener('release',()=>{if(wake===lock)cancel('Ochrana displeje skončila. Připravte telefon znovu.');});
      buffer=decoded;revision=intro.revision;active=true;preparing=false;
      $('prepareShared').disabled=false;$('prepareShared').textContent='Zrušit společné spuštění';
      await poll();
    }catch(e){if(ticket===generation)cancel(e.message||'Příprava se nezdařila.');}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&(active||preparing))cancel('Aplikace opustila popředí. Připravte společné spuštění znovu.');});
  window.addEventListener('pagehide',()=>cancel());
  // The audio context is created only after a gesture, by the main player or preparation.
  const timer=setInterval(()=>{if(active&&audio().state!=='running')cancel('Zvuk byl přerušen. Připravte telefon znovu.');void poll();},3000);
  void poll();
  return {cancel, timer};
}
