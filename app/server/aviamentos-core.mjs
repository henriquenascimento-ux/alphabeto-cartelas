export const DEFAULT_CATEGORIES = ['Cadarço','Elástico','Botão','Botão de pressão','Vivo','Fita','Renda','Viés','Zíper','Etiqueta','Cordão','Outros'];
export const MAX_PHOTO_BYTES=5*1024*1024;
export const MAX_PHOTOS=8;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const LIMITS={categoria:80,subtipo:160,nome:180,referencia:160,codigo_interno:120,cor:250,dimensao:120,material:250,acabamento:250,fornecedor:250,descricao:8000};
const FIELDS=Object.keys(LIMITS);
export class AviamentoError extends Error { constructor(message,status=400){super(message);this.status=status;} }
export function normalizeSearch(v){return String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
export function validateRecord(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new AviamentoError('Envie somente uma ficha individual por vez.');
 const out={};
 for(const [key,limit] of Object.entries(LIMITS)){
  const value=input[key]??'';
  if(typeof value!=='string')throw new AviamentoError(key==='codigo_interno'?'O código interno deve ser texto.':'Os campos da ficha devem ser texto.');
  if(value.length>limit)throw new AviamentoError('O campo '+key+' aceita até '+limit+' caracteres.');
  out[key]=value.trim();
 }
 if(!out.categoria)throw new AviamentoError('Categoria é obrigatória.');
 if(!out.nome)throw new AviamentoError('Nome do aviamento é obrigatório.');
 return out;
}
export function validatePhoto(file,bytes){
 if(file.size>MAX_PHOTO_BYTES)throw new AviamentoError('Cada fotografia pode ter até 5 MB.');
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new AviamentoError('Selecione fotografias JPG, PNG ou WEBP.');
 if(file.size<1||bytes.length!==file.size)throw new AviamentoError('Arquivo de imagem inválido.');
 const match=file.type==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:
 file.type==='image/png'?[137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b):
 String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
 if(!match)throw new AviamentoError('O conteúdo do arquivo não corresponde ao formato de imagem.');
}
function jsonPhotos(row){try{const p=JSON.parse(row.fotos_json);return Array.isArray(p)?p:[];}catch{return [];}}
export function aviamentoPhotoUrl(id,photo){return '/api/aviamentos/file?id='+encodeURIComponent(id)+'&photo='+encodeURIComponent(photo);}
function detail(row){if(!row)return null;const {fotos_json,search_text,...rest}=row;return {...rest,fotos:jsonPhotos(row).map(p=>({...p,url:aviamentoPhotoUrl(row.id,p.id)}))};}
export async function getAviamento({db},id){if(!UUID.test(id))throw new AviamentoError('Ficha inválida.');const row=await db.prepare('SELECT * FROM aviamentos WHERE id = ?').bind(id).first();if(!row)throw new AviamentoError('Aviamento não encontrado.',404);return detail(row);}
async function categories(db){const custom=await db.prepare('SELECT nome FROM aviamento_categorias ORDER BY nome').all();return [...DEFAULT_CATEGORIES,...custom.results.map(x=>x.nome)];}
export async function createCategory({db},value){
 if(typeof value!=='string'||!value.trim()||value.trim().length>80)throw new AviamentoError('Informe uma categoria de até 80 caracteres.');
 const nome=value.trim(),normalized=normalizeSearch(nome);
 if((await categories(db)).some(x=>normalizeSearch(x)===normalized))throw new AviamentoError('Essa categoria já existe.',409);
 try{await db.prepare('INSERT INTO aviamento_categorias (id,nome,normalized_name,created_at) VALUES (?,?,?,?)').bind(crypto.randomUUID(),nome,normalized,new Date().toISOString()).run();}
 catch(e){if(/UNIQUE/i.test(String(e)))throw new AviamentoError('Essa categoria já existe.',409);throw e;}
 return {nome};
}
export async function listAviamentos({db},params){
 const q=normalizeSearch(params.get('q')||'').trim().slice(0,250),category=(params.get('categoria')||'').slice(0,80);
 const page=Math.max(1,Math.min(100000,parseInt(params.get('page')||'1',10)||1)),limit=24;
 const sorts={recent:'created_at DESC, id DESC',oldest:'created_at ASC, id ASC',name:'nome COLLATE NOCASE ASC, id ASC',code:'codigo_interno COLLATE BINARY ASC, id ASC'};
 const sort=sorts[params.get('sort')]||sorts.recent;
 const clauses=[],args=[];
 if(q){clauses.push("search_text LIKE ? ESCAPE '\\'");args.push('%'+q.replace(/[\\%_]/g,'\\$&')+'%');}
 if(category){clauses.push('categoria = ?');args.push(category);}
 const where=clauses.length?' WHERE '+clauses.join(' AND '):'';
 const [count,summary,groups,names,rows]=await Promise.all([
 db.prepare('SELECT count(*) AS total FROM aviamentos'+where).bind(...args).first(),
 db.prepare('SELECT count(*) AS total,count(DISTINCT categoria) AS categories,coalesce(sum(CASE WHEN json_array_length(fotos_json)>0 THEN 1 ELSE 0 END),0) AS withPhotos FROM aviamentos').first(),
 db.prepare('SELECT categoria,count(*) AS total FROM aviamentos GROUP BY categoria').all(),categories(db),
 db.prepare('SELECT id,categoria,nome,referencia,codigo_interno,cor,foto_capa_id,created_at,updated_at,version,json_array_length(fotos_json) AS photoCount FROM aviamentos'+where+' ORDER BY '+sort+' LIMIT ? OFFSET ?').bind(...args,limit,(page-1)*limit).all()
 ]);
 return {items:rows.results.map(r=>({...r,coverUrl:r.foto_capa_id?aviamentoPhotoUrl(r.id,r.foto_capa_id):null})),total:count.total,page,pageSize:limit,summary,categories:names.map(nome=>({nome,total:groups.results.find(g=>g.categoria===nome)?.total||0}))};
}
export async function saveAviamento({db,bucket},input,uploads=[],actor='Edição autorizada'){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new AviamentoError('Envie somente uma ficha individual por vez.');
 const record=validateRecord(input.record);
 const canonical=(await categories(db)).find(x=>normalizeSearch(x)===normalizeSearch(record.categoria));
 if(!canonical)throw new AviamentoError('Selecione uma categoria existente ou crie uma nova.');record.categoria=canonical;
 const editing=Boolean(input.id),id=editing?input.id:crypto.randomUUID();
 if(!UUID.test(id))throw new AviamentoError('Ficha inválida.');
 const old=editing?await db.prepare('SELECT * FROM aviamentos WHERE id = ?').bind(id).first():null;
 if(editing&&!old)throw new AviamentoError('Aviamento não encontrado.',404);
 if(editing&&(!Number.isInteger(input.version)||input.version!==old.version))throw new AviamentoError('Esta ficha foi alterada por outra pessoa. Reabra a ficha para editar a versão atual.',409);
 const previous=old?jsonPhotos(old):[],photoIds=input.photoIds??previous.map(p=>p.id);
 if(!Array.isArray(photoIds)||photoIds.some(x=>typeof x!=='string')||new Set(photoIds).size!==photoIds.length)throw new AviamentoError('Seleção de fotografias inválida.');
 const kept=photoIds.map(pid=>previous.find(p=>p.id===pid));
 if(kept.some(p=>!p))throw new AviamentoError('Uma fotografia não pertence a esta ficha.');
 if(!Array.isArray(uploads)||kept.length+uploads.length>MAX_PHOTOS)throw new AviamentoError('Cada ficha aceita até 8 fotografias.');
 if(new Set(uploads.map(u=>u.id)).size!==uploads.length||uploads.some(u=>!/^new-[a-z0-9-]{1,80}$/i.test(u.id)))throw new AviamentoError('Identificador de fotografia inválido.');
 const photos=[...kept],uploaded=[],pendingIds=new Map();
 const now=new Date().toISOString(),version=old?old.version+1:1;
 try{
  for(const upload of uploads){
   const file=upload.file;
   if(!file||typeof file.arrayBuffer!=='function')throw new AviamentoError('Arquivo de imagem inválido.');
   if(file.size>MAX_PHOTO_BYTES)throw new AviamentoError('Cada fotografia pode ter até 5 MB.');
   const bytes=new Uint8Array(await file.arrayBuffer());validatePhoto(file,bytes);
   const pid=crypto.randomUUID(),key='aviamentos/'+id+'/'+pid;
   uploaded.push(key);
   await bucket.put(key,bytes,{httpMetadata:{contentType:file.type},customMetadata:{aviamentoId:id,photoId:pid}});
   photos.push({id:pid,storage_key:key,nome_arquivo:String(file.name||'Fotografia').slice(0,180),mime_type:file.type,size:file.size,created_at:now});pendingIds.set(upload.id,pid);
  }
  let cover=input.coverPhotoId?pendingIds.get(input.coverPhotoId)||input.coverPhotoId:null;
  if(cover&&!photos.some(p=>p.id===cover))throw new AviamentoError('Selecione uma fotografia desta ficha como capa.');
  cover=cover||(photos.some(p=>p.id===old?.foto_capa_id)?old.foto_capa_id:photos[0]?.id)||null;
  const search=normalizeSearch(FIELDS.map(k=>record[k]).join(' '));
  const actorName=String(actor||'Edição autorizada').slice(0,200);
  let result;
  if(editing){result=await db.prepare('UPDATE aviamentos SET '+FIELDS.map(k=>k+' = ?').join(',')+',fotos_json = ?,foto_capa_id = ?,search_text = ?,version = ?,updated_at = ?,updated_by = ? WHERE id = ? AND version = ?').bind(...FIELDS.map(k=>record[k]),JSON.stringify(photos),cover,search,version,now,actorName,id,input.version).run();}
  else{const keys=['id',...FIELDS,'fotos_json','foto_capa_id','search_text','version','created_at','updated_at','created_by','updated_by'];result=await db.prepare('INSERT INTO aviamentos ('+keys.join(',')+') VALUES ('+keys.map(()=>'?').join(',')+')').bind(id,...FIELDS.map(k=>record[k]),JSON.stringify(photos),cover,search,version,now,now,actorName,actorName).run();}
  if(result.meta.changes!==1)throw new AviamentoError('A ficha foi alterada por outra pessoa. Reabra a versão atual.',409);
 }catch(error){
  await Promise.allSettled(uploaded.map(key=>bucket.delete(key)));
  if(/UNIQUE constraint failed: aviamentos.codigo_interno/i.test(String(error)))throw new AviamentoError('Este código interno já está cadastrado. Confira o código ou edite a ficha existente.',409);
  throw error;
 }
 const removed=previous.filter(p=>!photos.some(n=>n.id===p.id)).map(p=>p.storage_key);
 await Promise.allSettled(removed.map(key=>bucket.delete(key)));
 return getAviamento({db},id);
}
export async function deleteAviamento({db,bucket},id,version){
 if(!UUID.test(id)||!Number.isInteger(version))throw new AviamentoError('Ficha inválida.');
 const row=await db.prepare('DELETE FROM aviamentos WHERE id = ? AND version = ? RETURNING fotos_json').bind(id,version).first();
 if(!row)throw new AviamentoError('A ficha não existe mais ou foi alterada. Atualize a biblioteca.',409);
 await Promise.allSettled(jsonPhotos(row).map(p=>bucket.delete(p.storage_key)));
 return {id};
}
export async function getPhoto({db,bucket},id,pid){
 if(!UUID.test(id)||!UUID.test(pid))throw new AviamentoError('Fotografia não encontrada.',404);
 const row=await db.prepare('SELECT fotos_json FROM aviamentos WHERE id = ?').bind(id).first();
 const photo=row&&jsonPhotos(row).find(p=>p.id===pid);
 if(!photo)throw new AviamentoError('Fotografia não encontrada.',404);
 const object=await bucket.get(photo.storage_key);if(!object)throw new AviamentoError('Fotografia indisponível.',404);
 return {object,photo};
}
