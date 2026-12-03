import { getSharedStorage, aviamentoJson, requireAviamentoEdit, aviamentoFailure, boundedForm } from '@/app/server/aviamentos';
import { listAviamentos, getAviamento, saveAviamento, deleteAviamento, AviamentoError } from '@/app/server/aviamentos-core.mjs';
import { getChatGPTUser } from '@/app/chatgpt-auth';
export const dynamic='force-dynamic';
export async function GET(request: Request): Promise<Response>{try{const params=new URL(request.url).searchParams;const storage=getSharedStorage();return aviamentoJson({ok:true,...(params.get('id')?{item:await getAviamento(storage,params.get('id')!)}:await listAviamentos(storage,params))});}catch(error){return aviamentoFailure(error);}}
export async function POST(request: Request): Promise<Response>{
 const forbidden=await requireAviamentoEdit(request);if(forbidden)return forbidden;
 try{
  const form=await boundedForm(request);const payload=form.get('payload');
  if(typeof payload!=='string'||payload.length>20000)throw new AviamentoError('Envie somente uma ficha individual por vez.');
  let input;try{input=JSON.parse(payload);}catch{throw new AviamentoError('Formulário inválido.');}
  const uploads: {id:string,file:File}[]=[];
  for(const [key,file] of form.entries())if(key!=='payload'){
   if(!key.startsWith('photo:new-')||!(file instanceof File))throw new AviamentoError('Selecione fotos somente para esta ficha individual.');
   uploads.push({id:key.slice(6),file});
  }
  const user=await getChatGPTUser();
  const item=await saveAviamento(getSharedStorage(),input,uploads,user?.displayName||'Edição autorizada');
  return aviamentoJson({ok:true,item},input.id?200:201);
 }catch(error){return aviamentoFailure(error);}
}
export async function DELETE(request: Request): Promise<Response>{
 const forbidden=await requireAviamentoEdit(request);if(forbidden)return forbidden;
 try{const params=new URL(request.url).searchParams;const result=await deleteAviamento(getSharedStorage(),params.get('id')||'',Number(params.get('version')));return aviamentoJson({ok:true,...result});}catch(error){return aviamentoFailure(error);}
}
