// Loopback-only preview. Test identity is injected here, never in the production Worker.
import {createServer} from 'node:http';
import {webcrypto} from 'node:crypto';
import worker from '../dist/server/index.js';
import {localEnv} from './local-env.mjs';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const {env,cleanup}=await localEnv();
const server=createServer(async(req,res)=>{
  try{
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const headers=new Headers(req.headers);headers.set('oai-authenticated-user-email','patrik.blovsky@gmail.com');
    const request=new Request('http://127.0.0.1:8080'+req.url,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)});
    const response=await worker.fetch(request,env);
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  }catch(error){res.writeHead(500);res.end(String(error));}
});
server.listen(8080,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:8080 (test admin identity, temporary data)'));
process.on('SIGINT',()=>server.close(async()=>{await cleanup();process.exit();}));
