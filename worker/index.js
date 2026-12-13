import { introRecording } from '../dist/config.js';
const OWNER_EMAIL = 'patrik.blovsky@gmail.com';
const json = (data, status=200) => Response.json(data, {status, headers:{'Cache-Control':'no-store'}});
const admin = request => request.headers.get('oai-authenticated-user-email')?.toLowerCase() === OWNER_EMAIL;
async function selectedIntro(env){
  const uploaded=await env.BUCKET.head('intro');
  // A new bundled message takes effect immediately; subsequent admin uploads
  // may override this version without removing the packaged default.
  if(uploaded?.customMetadata?.baseRevision===introRecording.revision)return {revision:uploaded.etag,name:uploaded.customMetadata.name,size:uploaded.size,uploaded:true};
  return introRecording;
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname, now = Date.now();
    try {
      if(path.startsWith('/api/admin/')) {
        if(!admin(request))return json({error:'Přihlaste se účtem správce.'},403);
        if(request.method!=='GET' && request.headers.get('Origin')!==url.origin)return json({error:'Nepovolený původ požadavku.'},403);
        if(path==='/api/admin/status' && request.method==='GET') {
          const intro=await selectedIntro(env);
          const {results}=await env.DB.prepare('SELECT id, seen, revision, ready FROM devices WHERE seen > ?').bind(now-15000).all();
          return json({intro, devices:results, now});
        }
        if(path==='/api/admin/intro' && request.method==='PUT') {
          const size=Number(request.headers.get('Content-Length'));
          const type=request.headers.get('Content-Type')??'';
          if(!type.startsWith('audio/'))return json({error:'Vyberte zvukový soubor.'},400);
          if(size>20*1024*1024)return json({error:'Největší velikost je 20 MB.'},413);
          const bytes=await request.arrayBuffer();
          if(!bytes.byteLength||bytes.byteLength>20*1024*1024)return json({error:'Nahrávka musí mít velikost 1 B až 20 MB.'},400);
          const name=decodeURIComponent(request.headers.get('X-Audio-Name')??'Úvodní slovo').slice(0,200);
          await env.BUCKET.put('intro',bytes,{httpMetadata:{contentType:type},customMetadata:{name,baseRevision:introRecording.revision}});
          return json({ok:true});
        }
        if(path==='/api/admin/start' && request.method==='POST') {
          const intro=await selectedIntro(env);
          const id=crypto.randomUUID(), startAt=now+8000;
          // One statement snapshots only currently prepared devices and prevents overlapping broadcasts.
          const result=await env.DB.prepare(`INSERT INTO commands (id,created,start_at,revision,targets)
            SELECT ?,?,?,?,json_group_array(id) FROM devices
            WHERE seen > ? AND ready=1 AND revision=?
            HAVING count(*)>0 AND NOT EXISTS (SELECT 1 FROM commands WHERE start_at>?)`)
            .bind(id,now,startAt,intro.revision,now-15000,intro.revision,now-30000).run();
          if(!result.meta.changes)return json({error:'Žádný telefon není připravený, nebo už probíhá spuštění.'},409);
          const command=await env.DB.prepare('SELECT targets FROM commands WHERE id=?').bind(id).first();
          await env.DB.batch([env.DB.prepare('DELETE FROM devices WHERE seen < ?').bind(now-86400000),env.DB.prepare('DELETE FROM commands WHERE created < ?').bind(now-86400000)]);
          return json({id,startAt,count:JSON.parse(command.targets).length});
        }
        return json({error:'Nenalezeno'},404);
      }
      if(path==='/api/intro' && request.method==='GET') {
        const intro=await selectedIntro(env);
        return json({intro,now});
      }
      if(path==='/api/intro/audio' && request.method==='GET') {
        const intro=await selectedIntro(env);
        if(url.searchParams.get('revision')!==intro.revision)return json({error:'Nahrávka se změnila. Připravte telefon znovu.'},409);
        if(!intro.uploaded)return Response.redirect(`${url.origin}/${intro.url}`,307);
        const object=await env.BUCKET.get('intro');
        if(!object||object.etag!==intro.revision)return json({error:'Nahrávka se změnila. Připravte telefon znovu.'},409);
        return new Response(object.body,{headers:{'Content-Type':object.httpMetadata?.contentType??'audio/mpeg','Cache-Control':'no-store'}});
      }
      if(path==='/api/heartbeat' && request.method==='POST') {
        if(request.headers.get('Origin')!==url.origin)return json({error:'Nepovolený původ požadavku.'},403);
        if(Number(request.headers.get('Content-Length'))>1024)return json({error:'Příliš velký požadavek.'},413);
        const text=await request.text();
        if(text.length>1024)return json({error:'Příliš velký požadavek.'},413);
        let body;try{body=JSON.parse(text);}catch{return json({error:'Neplatná data.'},400);}
        if(!body||typeof body!=='object')return json({error:'Neplatná data.'},400);
        if(!/^[a-f0-9-]{36}$/.test(body.id)||typeof body.revision!=='string'||body.revision.length>100)return json({error:'Neplatné zařízení.'},400);
        await env.DB.prepare('INSERT INTO devices(id,seen,revision,ready) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET seen=excluded.seen,revision=excluded.revision,ready=excluded.ready')
          .bind(body.id,now,body.revision,body.ready===true?1:0).run();
        const command=await env.DB.prepare('SELECT id,start_at,revision,targets FROM commands WHERE created > ? ORDER BY created DESC LIMIT 1').bind(now-30000).first();
        return json({now:Date.now(),command:command&&JSON.parse(command.targets).includes(body.id)?{id:command.id,startAt:command.start_at,revision:command.revision}:null});
      }
      if(path.startsWith('/api/'))return json({error:'Nenalezeno'},404);
      if(path==='/admin'||path==='/admin.html') {
        if(!request.headers.get('oai-authenticated-user-email'))return Response.redirect(`${url.origin}/signin-with-chatgpt?return_to=/admin`,302);
        if(!admin(request))return new Response('Administrace je dostupná pouze správci.',{status:403});
      }
      return serveAsset(path,request);
    } catch {return json({error:'Server není dostupný. Zkuste to znovu.'},503);}
  }
};
