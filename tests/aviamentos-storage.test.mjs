import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
let core; try { core=await import('../app/server/aviamentos-core.mjs'); } catch {}
function storage(){
 const sql=new DatabaseSync(':memory:');
 sql.exec(fs.readFileSync(new URL('../drizzle/0004_hot_tenebrous.sql',import.meta.url),'utf8'));
 const db={prepare(query){let args=[];return{bind(...a){args=a;return this},async all(){return{results:sql.prepare(query).all(...args)}},async first(){return sql.prepare(query).get(...args)||null},async run(){const r=sql.prepare(query).run(...args);return{meta:{changes:Number(r.changes)}}}}}};
 const objects=new Map();const bucket={async put(k,bytes,meta){objects.set(k,{bytes,meta})},async delete(keys){for(const k of Array.isArray(keys)?keys:[keys])objects.delete(k)},async get(k){return objects.get(k)}};
 return{db,bucket,objects,sql};
}
const sample=(overrides={})=>({categoria:'Cadarço',nome:'Teste manual',codigo_interno:'010528929',referencia:'30221/10',cor:'cru c/ listra marinho',...overrides});
test('single saves persist across service instances; exact codes are unique and references may repeat',async()=>{
 assert.ok(core,'Aviamentos server module has not been implemented'); const s=storage();
 const first=await core.saveAviamento(s,{record:sample()},[],'Equipe');
 assert.equal((await core.getAviamento(s,first.id)).codigo_interno,'010528929');
 await assert.rejects(core.saveAviamento(s,{record:sample()},[],'Equipe'),e=>e.status===409);
 await core.saveAviamento(s,{record:sample({categoria:'Elástico',codigo_interno:'002'})},[],'Equipe');
 await core.saveAviamento(s,{record:sample({categoria:'Botão',codigo_interno:''})},[],'Equipe');
 await core.saveAviamento(s,{record:sample({codigo_interno:''})},[],'Equipe');
 const listed=await core.listAviamentos(s,new URLSearchParams('q=CADARCO'));
 assert.equal(listed.total,2); assert.equal(listed.summary.total,4);
 assert.equal((await core.listAviamentos(s,new URLSearchParams('q=010528929'))).total,1);
 const edited=await core.saveAviamento(s,{id:first.id,version:first.version,record:sample({nome:'Editado'})},[],'Equipe');
 assert.equal(edited.version,2); assert.equal((await core.listAviamentos(s,new URLSearchParams())).total,4);
 await assert.rejects(core.saveAviamento(s,{id:first.id,version:1,record:sample()},[],'Equipe'),e=>e.status===409);
 await core.deleteAviamento(s,first.id,edited.version);
 assert.equal((await core.listAviamentos(s,new URLSearchParams())).total,3);
});
test('photos stay original, support cover selection, reject foreign IDs and clean only own removed files',async()=>{
 assert.ok(core,'Aviamentos server module has not been implemented');const s=storage();
 const bytes=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0]);
 const f=(id)=>({id,file:{type:'image/png',name:'foto.png',size:bytes.length,arrayBuffer:async()=>bytes.buffer}});
 const a=await core.saveAviamento(s,{record:sample(),photoIds:[],coverPhotoId:'new-a'},[f('new-a'),f('new-b')],'Equipe');
 assert.equal(a.fotos.length,2);assert.equal(a.foto_capa_id,a.fotos[0].id);assert.deepEqual([...s.objects.values()][0].bytes,bytes);
 const b=await core.saveAviamento(s,{record:sample({codigo_interno:'003'})},[],'Equipe');
 await assert.rejects(core.saveAviamento(s,{id:b.id,version:b.version,record:sample({codigo_interno:'003'}),photoIds:[a.fotos[0].id]},[],'Equipe'),e=>e.status===400);
 const changed=await core.saveAviamento(s,{id:a.id,version:a.version,record:sample(),photoIds:[a.fotos[1].id],coverPhotoId:a.fotos[1].id},[],'Equipe');
 assert.equal(changed.foto_capa_id,a.fotos[1].id);assert.equal(s.objects.size,1);
 await core.deleteAviamento(s,a.id,changed.version);assert.equal(s.objects.size,0);
});
test('manual custom category is shared and remains separate from previous records',async()=>{
 assert.ok(core,'Aviamentos server module has not been implemented');const s=storage();
 await core.createCategory(s,'Passamanaria');
 assert.ok((await core.listAviamentos(s,new URLSearchParams())).categories.some(x=>x.nome==='Passamanaria'));
 await assert.rejects(core.createCategory(s,'ELÁSTICO'),e=>e.status===409);
 await assert.rejects(core.saveAviamento(s,{record:sample({categoria:'Inexistente'})},[],'Equipe'),e=>e.status===400);
 await assert.rejects(core.saveAviamento(s,[sample()],[],'Equipe'),e=>e.status===400);
});

test('concurrent creates cannot duplicate a code, stale updates cannot overwrite and SQL search is literal',async()=>{
 const s=storage();const results=await Promise.allSettled([core.saveAviamento(s,{record:sample()},[]),core.saveAviamento(s,{record:sample()},[])]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal((await core.listAviamentos(s,new URLSearchParams())).total,1);
 assert.equal((await core.listAviamentos(s,new URLSearchParams({q:"%' OR 1=1 --"}))).total,0);
 const item=results.find(r=>r.status==='fulfilled').value;
 const updated=await Promise.allSettled([core.saveAviamento(s,{id:item.id,version:1,record:sample({nome:'A'})},[]),core.saveAviamento(s,{id:item.id,version:1,record:sample({nome:'B'})},[])]);
 assert.equal(updated.filter(r=>r.status==='fulfilled').length,1);assert.equal((await core.getAviamento(s,item.id)).version,2);
});
test('photo failures roll back only new objects and limits are enforced before upload',async()=>{
 const s=storage();const bytes=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0]);
 const photo={id:'new-p',file:{type:'image/png',name:'p.png',size:bytes.length,arrayBuffer:async()=>bytes.buffer}};
 const first=await core.saveAviamento(s,{record:sample()},[photo]);
 await assert.rejects(core.saveAviamento(s,{record:sample()},[photo]),e=>e.status===409);assert.equal(s.objects.size,1);
 await assert.rejects(core.saveAviamento(s,{record:sample({codigo_interno:'004'})},Array.from({length:9},(_,i)=>({...photo,id:'new-'+i}))),/8 fotografias/);assert.equal(s.objects.size,1);
 await assert.rejects(core.getPhoto(s,crypto.randomUUID(),first.fotos[0].id),e=>e.status===404);
 assert.equal((await core.getPhoto(s,first.id,first.fotos[0].id)).photo.id,first.fotos[0].id);
});
test('server paginates records and filters by real category without loading galleries',async()=>{
 const s=storage();for(let n=0;n<26;n++)await core.saveAviamento(s,{record:sample({codigo_interno:'00'+n,nome:'Amostra '+String(n).padStart(2,'0'),categoria:n%2?'Botão':'Elástico'})},[]);
 const p1=await core.listAviamentos(s,new URLSearchParams('sort=name'));
 const p2=await core.listAviamentos(s,new URLSearchParams('sort=name&page=2'));
 assert.equal(p1.items.length,24);assert.equal(p2.items.length,2);assert.equal(p1.items[0].nome,'Amostra 00');assert.equal(p2.items[0].nome,'Amostra 24');
 assert.ok(p1.items.every(i=>!('fotos' in i)));assert.equal((await core.listAviamentos(s,new URLSearchParams({categoria:'Botão'}))).total,13);
 assert.equal((await core.listAviamentos(s,new URLSearchParams('q=ELASTICO'))).total,13);
});
