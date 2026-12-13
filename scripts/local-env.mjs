// Local SQLite/R2 adapter for tests and loopback preview; never included in the Worker.
import {execFileSync} from 'node:child_process';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
export async function localEnv(){
  const dir=await mkdtemp(join(tmpdir(),'sest-test-'));
  const sql=`import sqlite3,json,sys\np=json.load(sys.stdin)\nc=sqlite3.connect(sys.argv[1])\nc.row_factory=sqlite3.Row\nif 'script' in p:\n c.executescript(p['script']); out={}\nelse:\n q=c.execute(p['sql'],p['params']); rows=[dict(r) for r in q.fetchall()]; out={'results':rows,'meta':{'changes':max(0,q.rowcount)}}\nc.commit(); print(json.dumps(out))`;
  function run(input){return JSON.parse(execFileSync('python3',['-c',sql,join(dir,'db.sqlite')],{input:JSON.stringify(input),encoding:'utf8'}));}
  run({script:await readFile(new URL('../drizzle/0000_shared.sql',import.meta.url),'utf8')});
  const DB={prepare(sql){return {params:[],bind(...params){this.params=params;return this;},async run(){return run({sql,params:this.params});},async all(){return this.run();},async first(){return (await this.run()).results[0]??null;}};},async batch(items){return Promise.all(items.map(item=>item.run()));}};
  let intro=null;
  const BUCKET={async head(){return intro;},async get(){return intro;},async put(key,bytes,options){intro={etag:createHash('sha256').update(Buffer.from(bytes)).digest('hex'),body:bytes,size:bytes.byteLength,...options};}};
  return {env:{DB,BUCKET},cleanup:()=>rm(dir,{recursive:true,force:true})};
}
