import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { moduleLoader } from './fluxo-test-helpers.mjs';
import * as core from '../app/server/access-devices-core.mjs';
const ID='a853b07d-f0dc-4326-b006-2b72d1d96f91',TOKEN='a'.repeat(64);
const metadata={kind:'phone',os:'Android',browser:'Chrome 143',model:'SM-S911B',mode:'browser'};
function database(){const sql=new DatabaseSync(':memory:');for(const name of readdirSync(new URL('../drizzle',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));return{sql,prepare(query){let args=[];return{bind(...values){args=values;return this;},async first(){return sql.prepare(query).get(...args)||null;},async all(){return{results:sql.prepare(query).all(...args)};},async run(){return{meta:{changes:Number(sql.prepare(query).run(...args).changes)}};}};}};}
test('presence is idempotent, preserves first access and admin alias, and stores no raw token',async()=>{
 const db=database();await Promise.all([core.recordPresence(db,{id:ID,token:TOKEN,...metadata},1000000),core.recordPresence(db,{id:ID,token:TOKEN,...metadata},1000000)]);
 await core.renameDevice(db,ID,'  PC da Criação  ');await core.recordPresence(db,{id:ID,token:TOKEN,...metadata,mode:'installed'},1060000);
 const result=await core.listDevices(db,new URLSearchParams(),1060000);assert.equal(result.total,1);assert.equal(result.items[0].name,'PC da Criação');assert.equal(result.items[0].firstSeen,1000000);assert.equal(result.items[0].lastSeen,1060000);assert.equal(result.items[0].mode,'installed');
 const row=db.sql.prepare('SELECT * FROM access_devices').get();assert.notEqual(row.token_hash,TOKEN);assert.equal(row.token_hash.length,64);assert.ok(!JSON.stringify(result).includes(row.token_hash));assert.ok(!('ip' in row));assert.ok(!('user_agent' in row));
});
test('foreign tokens cannot take over devices and public metadata cannot rename or forge a timestamp',async()=>{
 const db=database();await core.recordPresence(db,{id:ID,token:TOKEN,...metadata},1000000);
 await assert.rejects(core.recordPresence(db,{id:ID,token:'b'.repeat(64),...metadata,model:'forged'},1060000),e=>e.status===403);
 await core.recordPresence(db,{id:ID,token:TOKEN,...metadata,name:'forged',lastSeen:99999999999},1060000);
 const item=(await core.listDevices(db,new URLSearchParams(),1060000)).items[0];assert.equal(item.name,'');assert.equal(item.model,'SM-S911B');assert.equal(item.lastSeen,1060000);
 await assert.rejects(core.recordPresence(db,{id:'invalid',token:TOKEN,...metadata}),e=>e.status===400);
});
test('activity expires, Unicode search is normalized, SQL wildcard input is literal and lists paginate',async()=>{
 const db=database();for(let n=0;n<27;n++)await core.recordPresence(db,{id:crypto.randomUUID(),token:TOKEN,...metadata,kind:n%2?'computer':'phone'},1000000+n);
 await core.recordPresence(db,{id:ID,token:TOKEN,...metadata},1200000);await core.renameDevice(db,ID,'Criação 100%_nova');
 const result=await core.listDevices(db,new URLSearchParams(),1200000);assert.equal(result.items.length,25);assert.equal(result.total,28);assert.equal(result.stats.active,1);
 assert.equal((await core.listDevices(db,new URLSearchParams('page=2'),1200000)).items.length,3);assert.equal((await core.listDevices(db,new URLSearchParams('q=criacao'),1200000)).total,1);
 assert.equal((await core.listDevices(db,new URLSearchParams('q=%25_'),1200000)).total,1);assert.equal((await core.listDevices(db,new URLSearchParams('q=%27%20OR%201%3D1--'),1200000)).total,0);
 assert.equal((await core.listDevices(db,new URLSearchParams('status=active'),1200000)).total,1);assert.equal((await core.listDevices(db,new URLSearchParams('status=active'),1320001)).total,0);await assert.rejects(core.renameDevice(db,ID,'x'.repeat(81)),e=>e.status===400);
});
test('admin reads and renames require a real signed session; public presence never returns a list',async()=>{
 const db=database(),auth=moduleLoader()('../app/server/edit-session.ts'),env={DB:db,EDIT_SESSION_SECRET:'device-test-secret'};
 const route=moduleLoader({'@/app/server/runtime-env':{getAlphaCartelasRuntimeEnv:()=>env},'@/app/server/edit-session':auth,'@/app/server/access-devices-core.mjs':core,'@/app/server/chat':{allowChatRequest:()=>true}})('../app/api/access-devices/route.ts');
 const req=(method,body,extra={})=>new Request('https://example.test/api/access-devices',{method,headers:{Origin:'https://example.test',...extra},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 assert.equal((await route.GET(req('GET',undefined,{'x-admin-unlocked':'true'}))).status,401);
 const presence=await route.POST(req('POST',{id:ID,token:TOKEN,...metadata}));assert.equal(presence.status,202);assert.deepEqual(await presence.json(),{ok:true});
 assert.equal((await route.PATCH(req('PATCH',{id:ID,name:'PC'}))).status,401);
 const cookie=auth.editSessionCookie(await auth.createEditSessionToken(env.EDIT_SESSION_SECRET)).split(';')[0];
 assert.equal((await route.GET(req('GET',undefined,{Cookie:cookie+'x'}))).status,401);
 const listing=await route.GET(req('GET',undefined,{Cookie:cookie}));assert.equal(listing.status,200);const listed=await listing.json();assert.equal(listed.items.length,1);assert.ok(listed.sessionExpiresAt>listed.asOf);assert.ok(listed.sessionExpiresAt<=Date.now()+8*3600000);
 const expiredAuth=moduleLoader({}, {Date:class extends Date{static now(){return Date.now()-9*3600000;}}})('../app/server/edit-session.ts');
 const expiredCookie=expiredAuth.editSessionCookie(await expiredAuth.createEditSessionToken(env.EDIT_SESSION_SECRET)).split(';')[0];assert.equal((await route.GET(req('GET',undefined,{Cookie:expiredCookie}))).status,401);
 assert.equal((await route.PATCH(req('PATCH',{id:ID,name:'PC da Equipe'},{Cookie:cookie,Origin:'https://other.test'}))).status,403);
 assert.equal((await route.PATCH(req('PATCH',{id:ID,name:'PC da Equipe'},{Cookie:cookie}))).status,200);assert.equal((await core.listDevices(db,new URLSearchParams())).items[0].name,'PC da Equipe');
 assert.equal((await route.POST(req('POST',{id:ID,token:TOKEN,...metadata,extra:'x'.repeat(5000)}))).status,413);assert.equal((await route.POST(req('POST',{id:ID,token:TOKEN,...metadata},{Origin:'https://other.test'}))).status,403);
});
test('the built Worker persists device aliases across authenticated HTTP requests',async()=>{
 const db=database(),path=new URL('../dist/server/index.js',import.meta.url);path.searchParams.set('access-test',String(Date.now()));const{default:worker}=await import(path.href);
 const auth=moduleLoader()('../app/server/edit-session.ts'),secret='worker-device-secret',env={DB:db,EDIT_SESSION_SECRET:secret,ASSETS:{fetch:async()=>new Response('Not found',{status:404})}},context={waitUntil(){},passThroughOnException(){}};
 const call=(method,body,cookie)=>worker.fetch(new Request('https://example.test/api/access-devices',{method,headers:{Origin:'https://example.test',...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})}),env,context);
 assert.equal((await call('GET')).status,401);assert.equal((await call('POST',{id:ID,token:TOKEN,...metadata})).status,202);
 const cookie=auth.editSessionCookie(await auth.createEditSessionToken(secret)).split(';')[0];assert.equal((await call('PATCH',{id:ID,name:'PC do Estilo'},cookie)).status,200);
 const result=await call('GET',undefined,cookie);assert.equal(result.status,200);assert.equal(result.headers.get('cache-control'),'no-store');const data=await result.json();assert.equal(data.items[0].name,'PC do Estilo');assert.equal(data.stats.devices,1);assert.ok(!JSON.stringify(data).includes(TOKEN));
});
