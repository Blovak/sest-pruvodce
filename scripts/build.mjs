import {readFile,writeFile,mkdir,readdir,cp} from 'node:fs/promises';
import {join,extname} from 'node:path';
import {introRecording} from '../dist/config.js';
const root=new URL('../',import.meta.url);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.mp3':'audio/mpeg','.wav':'audio/wav','.webmanifest':'application/manifest+json'};
const assets={};
async function collect(dir,prefix=''){
  for(const entry of await readdir(dir,{withFileTypes:true})){
    if(['server','.openai','drizzle'].includes(entry.name))continue;
    const relative=prefix+'/'+entry.name;
    if(entry.isDirectory())await collect(join(dir,entry.name),relative);
    else assets[relative]={type:types[extname(entry.name)]??'application/octet-stream',data:(await readFile(join(dir,entry.name))).toString('base64')};
  }
}
await collect(new URL('dist',root).pathname);
const source=(await readFile(new URL('worker/index.js',root),'utf8')).replace("import { introRecording } from '../dist/config.js';",`const introRecording=${JSON.stringify(introRecording)};`);
const serve=`\nconst ASSETS=${JSON.stringify(assets)};\nfunction serveAsset(path,request){
if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
const asset=ASSETS[path==='/'?'/index.html':path==='/admin'?'/admin.html':path];
if(!asset)return new Response('Not found',{status:404});
return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(asset.data),c=>c.charCodeAt(0)),{headers:{'Content-Type':asset.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
}\n`;
await mkdir(new URL('dist/server/',root),{recursive:true});
await mkdir(new URL('dist/.openai/',root),{recursive:true});
await writeFile(new URL('dist/server/index.js',root),source+serve);
await cp(new URL('.openai/hosting.json',root),new URL('dist/.openai/hosting.json',root));
await cp(new URL('drizzle/',root),new URL('dist/drizzle/',root),{recursive:true});
console.log('Worker a migrace připraveny.');
