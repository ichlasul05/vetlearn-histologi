import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handle } from '../worker/src/index.mjs';

function database(){
 const raw=new DatabaseSync(':memory:');
 raw.exec(readFileSync(new URL('../worker/migrations/0001_initial.sql',import.meta.url),'utf8'));
 const prepare=(sql,params=[])=>({bind:(...p)=>prepare(sql,p),first:async()=>raw.prepare(sql).get(...params)??null,run:async()=>raw.prepare(sql).run(...params),all:async()=>({results:raw.prepare(sql).all(...params)})});
 return {prepare,batch:async statements=>{raw.exec('BEGIN');try{const out=[];for(const s of statements)out.push(await s.run());raw.exec('COMMIT');return out;}catch(e){raw.exec('ROLLBACK');throw e;}}};
}
test('setup, login, authorization, progress, AI quota and session revocation',async()=>{
 const env={DB:database(),ALLOWED_ORIGIN:'https://example.edu',ADMIN_SETUP_TOKEN:'temporary-setup-token',OPENAI_API_KEY:'test-only',OPENAI_MODEL:'test-model',DAILY_USER_LIMIT:'2',DAILY_GLOBAL_LIMIT:'4',OPENAI_VECTOR_STORE_ID:'vs_test'};
 async function call(path,{method='GET',body,token,origin='https://example.edu',setup}={}){
   const headers={'Content-Type':'application/json','Origin':origin,'CF-Connecting-IP':'127.0.0.1'};if(token)headers.Authorization='Bearer '+token;if(setup)headers['X-Setup-Token']=setup;
   const res=await handle(new Request('https://worker.example/api'+path,{method,headers,...(body?{body:JSON.stringify(body)}:{})}),env);
   return {status:res.status,data:await res.json(),headers:res.headers};
 }
 const adm={nim:'DOSEN',name:'Dosen Test',password:'admin-pass-12345'};
 const student={nim:'O11123001',name:'Mahasiswa Test',password:'student-pass-12345'};
 assert.equal((await call('/health',{origin:'https://evil.example'})).status,403);
 assert.equal((await call('/setup',{method:'POST',body:adm,setup:'bad'})).status,403);
 assert.equal((await call('/setup',{method:'POST',body:adm,setup:env.ADMIN_SETUP_TOKEN})).status,201);
 assert.equal((await call('/setup',{method:'POST',body:adm,setup:env.ADMIN_SETUP_TOKEN})).status,409);
 const login=await call('/login',{method:'POST',body:adm}),adminToken=login.data.token;
 assert.equal(login.status,200);assert.equal(adminToken.length,64);assert.equal(login.data.user.password_hash,undefined);
 assert.equal((await call('/admin/students',{method:'POST',body:student,token:adminToken})).status,201);
 assert.equal((await call('/admin/students',{method:'POST',body:student,token:adminToken})).status,409);
 assert.equal((await call('/login',{method:'POST',body:{...student,password:'wrong'}})).status,401);
 const st=await call('/login',{method:'POST',body:student}),token=st.data.token;
 assert.equal(st.status,200);
 assert.equal((await call('/admin/students',{token})).status,403);
 assert.equal((await call('/chat',{method:'POST',body:{question:'test'}})).status,401);
 assert.equal((await call('/progress',{method:'POST',body:{topic:'sitologi',completed:true,score:75},token})).status,200);
 assert.equal((await call('/progress',{method:'POST',body:{topic:'sitologi',completed:false,score:50},token})).status,200);
 const p=await call('/progress',{token});assert.equal(p.data.items[0].score,75);assert.equal(p.data.items[0].completed,1);
 const realFetch=globalThis.fetch;let count=0;
 try{
  globalThis.fetch=async (url,opts)=>{
    assert.equal(url,'https://api.openai.com/v1/responses');
    const b=JSON.parse(opts.body);assert.equal(b.store,false);assert.equal(b.tools[0].type,'file_search');assert.deepEqual(b.tools[0].vector_store_ids,['vs_test']);
    assert.ok(!opts.body.includes(student.nim));count++;
    return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'Jawaban uji.',annotations:[{type:'file_citation',filename:'materi.pdf'}]}]}]});
  };
  const c=await call('/chat',{method:'POST',body:{question:'Apa itu sel?'},token});assert.equal(c.status,200);assert.deepEqual(c.data.sources,['materi.pdf']);assert.equal(c.data.remaining,1);
  assert.equal((await call('/chat',{method:'POST',body:{question:'Apa itu jaringan?'},token})).status,200);
  assert.equal((await call('/chat',{method:'POST',body:{question:'Lanjut?'},token})).status,429);assert.equal(count,2);
 }finally{globalThis.fetch=realFetch;}
 const list=await call('/admin/students',{token:adminToken});assert.equal(list.data.items[0].nim,student.nim);assert.equal(list.data.items[0].average_score,75);
 assert.equal((await call('/admin/student-status',{method:'POST',body:{nim:student.nim,active:false},token:adminToken})).status,200);
 assert.equal((await call('/me',{token})).status,401);
 assert.equal((await call('/login',{method:'POST',body:student})).status,401);
 assert.equal((await call('/admin/student-status',{method:'POST',body:{nim:student.nim,active:true},token:adminToken})).status,200);
 assert.equal((await call('/admin/reset-password',{method:'POST',body:{nim:student.nim,password:'new-password-123'},token:adminToken})).status,200);
 assert.equal((await call('/login',{method:'POST',body:student})).status,401);
 const newLogin=await call('/login',{method:'POST',body:{...student,password:'new-password-123'}});assert.equal(newLogin.status,200);
 assert.equal((await call('/password',{method:'POST',body:{current:'new-password-123',password:'final-password-123'},token:newLogin.data.token})).status,200);
 assert.equal((await call('/me',{token:newLogin.data.token})).status,401);
 assert.equal((await call('/logout',{method:'POST',token:adminToken,body:{}})).status,200);
 assert.equal((await call('/me',{token:adminToken})).status,401);
});
