import { ringtoneUrl, introRecording } from './config.js';
// Both call parts are downloaded before the phone becomes ready. Only this
// phone's answer button replaces the looping MP3 with the angel message.
export function initShared({audio,load,output,onIntro,onFinished}) {
  if(!globalThis.crypto?.randomUUID)return;
  const $=id=>document.getElementById(id);
  let id=crypto.randomUUID(),state='idle',revision='',buffer,tone,source,wake;
  let generation=0,polling=false,lastCommand='',ringTimer;
  let testing=false;
  async function recording(url){
    const response=await fetch(url);
    if(!response.ok)throw Error('Nahrávku hovoru se nepodařilo načíst. Zkontrolujte připojení.');
    return audio().decodeAudioData(await response.arrayBuffer());
  }
  const status=message=>{$('sharedStatus').textContent=message;};
  async function api(path,options={}){
    const r=await fetch('/api/'+path,{cache:'no-store',signal:AbortSignal.timeout(7000),...options});
    if(!r.ok){const data=await r.json();throw Error(data.error||'Spojení se serverem není dostupné.');}return r;
  }
  function stopSource(){
    if(source){source.onended=null;try{source.stop();}catch{}source.disconnect();source=null;}
  }
  function cancel(message){
    const wasTest=testing;testing=false;
    generation++;state='idle';id=crypto.randomUUID();clearTimeout(ringTimer);ringTimer=undefined;
    stopSource();
    const old=wake;wake=null;if(old)old.release().catch(()=>{});
    const wasOpen=$('callPanel').open;
    if(wasOpen)$('callPanel').close();
    $('callPanel').hidden=true;document.body.classList.remove('call-open');
    $('answerCall').hidden=true;$('answerCall').disabled=true;
    $('prepareShared').textContent='Připravit příjem hovoru';$('prepareShared').disabled=false;
    onIntro(false);$('testSound').disabled=false;$('stopTest').hidden=true;
    if(message){status(message);if(wasTest)$('testStatus').textContent=message;}
    if(wasOpen&&!document.hidden)$(wasTest?'testSound':'prepareShared').focus();
  }
  function startCall(delay){
    const ctx=audio(),ticket=generation;
    state='scheduled';onIntro(true);
    source=ctx.createBufferSource();source.buffer=tone;source.loop=true;source.connect(output());
    source.start(ctx.currentTime+delay);
    $('prepareShared').textContent='Zrušit hovor';
    $('callPanel').hidden=false;$('callLabel').textContent=testing?'Zkušební hovor':'Za chvíli zavolá anděl';
    $('callPanel').setAttribute('data-state','scheduled');
    $('callKind').textContent=testing?'ZKUŠEBNÍ HOVOR':'PŘÍCHOZÍ HOVOR';
    $('callVolumeControl').hidden=!testing;
    $('callHint').textContent='Přijměte hovor a poslechněte si andělovo sdělení.';
    $('declineLabel').textContent='Odmítnout';$('declineCall').setAttribute('aria-label','Odmítnout hovor');
    $('answerCall').hidden=false;$('answerCall').disabled=true;
    document.body.classList.add('call-open');$('callPanel').showModal();
    status(testing?'Spouštím zkušební vyzvánění pouze na tomto telefonu.':'Povel přijat. Za chvíli začne telefon vyzvánět.');
    ringTimer=setTimeout(()=>{
      if(ticket!==generation||state!=='scheduled')return;
      if(document.hidden||ctx.state!=='running'){cancel('Hovor byl přerušen. Připravte příjem hovoru znovu.');return;}
      state='ringing';$('callLabel').textContent=testing?'Zkouška: anděl volá…':'Anděl volá…';$('answerCall').disabled=false;
      $('callPanel').setAttribute('data-state','ringing');
      status(testing?'Zkouška pouze na tomto telefonu. Nastavte hlasitost a klepněte na Přijmout hovor.':'Příchozí hovor od anděla. Klepněte na Přijmout hovor.');
      $('answerCall').focus();
    },delay*1000);
  }
  async function poll(){
    if(polling||document.hidden)return;
    polling=true;const sent=Date.now(),ticket=generation,wasReady=state==='ready';
    let startingCall=false;
    try{
      const response=await api('heartbeat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,revision,ready:wasReady&&audio().state==='running'})});
      const data=await response.json(),command=data.command;
      if(command&&command.id!==lastCommand&&state==='ready'&&wasReady&&ticket===generation){
        lastCommand=command.id;
        if(command.revision!==revision){cancel('Andělovo sdělení se změnilo. Připravte příjem hovoru znovu.');return;}
        const delay=(command.startAt-data.now-(Date.now()-sent)/2)/1000;
        if(delay<0){cancel('Povel dorazil pozdě. Připravte telefon pro další hovor.');return;}
        if(audio().state!=='running'||document.hidden){cancel('Přehrávání není připravené. Připravte příjem hovoru znovu.');return;}
        startingCall=true;startCall(delay);
      }
      if(state==='ready')status('Telefon je připravený. Čekám na zavolání správcem. Nechte aplikaci otevřenou.');
    }catch{
      // A network outage must not end ringing or a message already loaded locally.
      if(ticket===generation&&startingCall)cancel('Hovor se nepodařilo spustit. Připravte telefon znovu.');
      else if(state==='ready')status('Spojení se serverem vypadlo. Čekám na připojení…');
    }
    finally{polling=false;}
  }
  $('answerCall').addEventListener('click',async()=>{
    if(state!=='ringing')return;
    const ticket=generation;state='answering';$('answerCall').disabled=true;
    $('callPanel').setAttribute('data-state','answering');
    $('callLabel').textContent='Připojuji…';
    stopSource(); // Stop the ring immediately on this phone's answer, even while resuming audio.
    try{
      await audio().resume();
      if(ticket!==generation)return;
      if(document.hidden||audio().state!=='running')throw Error('Nechte aplikaci otevřenou v popředí.');
      state='message';source=audio().createBufferSource();source.buffer=buffer;source.connect(output());
      source.onended=()=>{
        if(ticket!==generation||state!=='message')return;
        const wasTest=testing;
        cancel(wasTest?'Zkouška dokončena. Pokud jste slyšeli vyzvánění i řeč, zvuk je připravený. Pro skutečný hovor klepněte na Připravit příjem hovoru.':'Andělovo sdělení dohrálo. Další úkoly si spouštíte sami.');
        if(!wasTest)onFinished();
      };
      $('callLabel').textContent=testing?'Zkouška: andělovo sdělení':'Andělovo sdělení';$('answerCall').hidden=true;
      $('callPanel').setAttribute('data-state','message');
      $('callKind').textContent=testing?'ZKUŠEBNÍ HOVOR':'SPOJENO';
      $('callHint').textContent='Poslouchejte andělovo úvodní slovo. Potom si úkoly spouštíte sami.';
      $('declineLabel').textContent='Ukončit';$('declineCall').setAttribute('aria-label','Ukončit hovor');
      $('declineCall').focus();
      $('prepareShared').textContent='Ukončit hovor';
      status('Hraje andělovo sdělení.');source.start();
    }catch(error){if(ticket===generation)cancel(error.message||'Sdělení se nepodařilo přehrát. Připravte telefon znovu.');}
  });
  async function prepare(test=false){
    if(state!=='idle'){cancel('Příjem hovoru zrušen.');void poll();return;}
    if(document.hidden)return;
    testing=test;$('testSound').disabled=true;$('stopTest').hidden=!test;
    state='preparing';const ticket=++generation;$('prepareShared').disabled=true;
    if(test){onIntro(true);$('testStatus').textContent='Připravuji místní zkoušku…';}
    status('Připravuji vyzvánění, andělovo sdělení a ochranu displeje…');
    try{
      // Resume directly from the gesture, before network requests.
      await audio().resume();
      let intro,decoded;
      try{
        ({intro}=await (await api('intro')).json());
        if(!intro)throw Error('Správce zatím nenahrál andělovo sdělení.');
        const response=await api('intro/audio?revision='+encodeURIComponent(intro.revision));
        decoded=await audio().decodeAudioData(await response.arrayBuffer());
      }catch(error){
        if(!test)throw error;
        if(ticket!==generation)return;
        intro=introRecording;decoded=await recording(introRecording.url);
      }
      const loadedTone=tone??await recording(ringtoneUrl);
      await load();
      if(ticket!==generation)return;
      let protection='Ochrana displeje je aktivní.';
      try{
        if(!navigator.wakeLock)throw Error('Pro příjem hovoru otevřete aktuální Safari nebo Chrome.');
        const lock=await navigator.wakeLock.request('screen');
        if(ticket!==generation){await lock.release();return;}
        wake=lock;
        if(lock.released)throw Error('Ochrana displeje není dostupná.');
        lock.addEventListener('release',()=>{if(wake===lock)cancel('Ochrana displeje skončila. Připravte příjem hovoru znovu.');});
      }catch(error){if(!test)throw error;protection='Ochrana displeje není dostupná. Pro skutečný hovor zkuste aktuální Safari nebo Chrome a vypněte úsporný režim.';}
      if(ticket!==generation)return;
      if(document.hidden||audio().state!=='running')throw Error('Nechte aplikaci v popředí a zkuste přípravu znovu.');
      buffer=decoded;tone=loadedTone;revision=intro.revision;state='ready';
      $('prepareShared').disabled=false;$('prepareShared').textContent='Zrušit příjem hovoru';
      if(test){
        $('testStatus').textContent=protection+' Po přijetí uslyšíte andělovo úvodní slovo.';
        startCall(0);
      }else{$('testSound').disabled=false;await poll();}
    }catch(e){if(ticket===generation)cancel(e.message||'Příprava se nezdařila.');}
  }
  $('prepareShared').addEventListener('click',()=>prepare());
  $('testSound').addEventListener('click',()=>{
    if(!['idle','ready'].includes(state))return;
    if(state==='ready')cancel();
    return prepare(true);
  });
  $('stopTest').addEventListener('click',()=>{if(testing)cancel('Zkouška zastavena. Pro skutečný hovor klepněte na Připravit příjem hovoru.');});
  function decline(){
    if(!['scheduled','ringing','answering','message'].includes(state))return;
    const ended=state==='message'||state==='answering';
    cancel(testing?'Zkouška zastavena. Pro skutečný hovor klepněte na Připravit příjem hovoru.':ended?'Hovor jste ukončili. Úkoly si můžete spustit ručně.':'Hovor jste odmítli. Pro další zavolání připravte příjem hovoru znovu.');
  }
  $('declineCall').addEventListener('click',decline);
  $('callPanel').addEventListener('cancel',event=>{event.preventDefault();decline();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&state!=='idle')cancel('Aplikace opustila popředí. Připravte příjem hovoru znovu.');});
  window.addEventListener('pagehide',()=>cancel());
  const timer=setInterval(()=>{
    if(state!=='idle'&&state!=='preparing'&&audio().state!=='running')cancel('Zvuk byl přerušen. Připravte příjem hovoru znovu.');
    void poll();
  },3000);
  void poll();
  return {cancel,timer};
}
