const $=id=>document.getElementById(id);
let state=null,busy=false,blockedUntil=0;
async function api(path,options){
  const response=await fetch('/api/admin/'+path,{cache:'no-store',...options});
  const data=await response.json();if(!response.ok)throw Error(data.error||'Požadavek se nezdařil.');return data;
}
function render(){
  const ready=state.devices.filter(d=>d.ready&&d.revision===state.intro?.revision).length;
  $('readyCount').textContent=ready;
  $('connections').textContent=`Právě připojeno: ${state.devices.length}. Připraveno s aktuálním sdělením: ${ready}.`;
  $('recording').textContent=state.intro?state.intro.name:'Andělovo sdělení zatím není nahrané.';
  const src=state.intro?'/api/intro/audio?revision='+encodeURIComponent(state.intro.revision):'';
  if($('preview').getAttribute('src')!==src){$('preview').setAttribute('src',src);$('preview').hidden=!src;}
  $('broadcast').disabled=busy||!state.intro||!ready||Date.now()<blockedUntil;
  $('upload').disabled=busy||Date.now()<blockedUntil;
}
async function refresh(){try{state=await api('status');render();}catch(e){$('adminStatus').textContent=e.message;$('broadcast').disabled=true;}}
$('upload').addEventListener('click',async()=>{
  const file=$('audioFile').files[0];
  if(!file){$('adminStatus').textContent='Vyberte zvukový soubor.';return;}
  if(!file.size||file.size>20*1024*1024){$('adminStatus').textContent='Soubor musí mít velikost 1 B až 20 MB.';return;}
  busy=true;if(state)render();$('adminStatus').textContent='Nahrávám…';
  try{
    await api('intro',{method:'PUT',headers:{'Content-Type':file.type||'audio/mpeg','X-Audio-Name':encodeURIComponent(file.name)},body:file});
    $('adminStatus').textContent='Nahrávka je uložená. Telefony nyní mohou připravit příjem hovoru.';
  }catch(e){$('adminStatus').textContent=e.message;}finally{busy=false;await refresh();}
});
$('broadcast').addEventListener('click',async()=>{
  busy=true;render();
  try{const result=await api('start',{method:'POST'});blockedUntil=Date.now()+40000;$('adminStatus').textContent=`Povel odeslán pro ${result.count} telefonů. Vyzvánění začne za 8 sekund. Každý účastník přijme hovor sám.`;}
  catch(e){$('adminStatus').textContent=e.message;}finally{busy=false;await refresh();}
});
await refresh();setInterval(refresh,3000);
