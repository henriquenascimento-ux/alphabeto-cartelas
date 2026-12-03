import { getSharedStorage, aviamentoJson, requireAviamentoEdit, aviamentoFailure } from '@/app/server/aviamentos';
import { createCategory, AviamentoError } from '@/app/server/aviamentos-core.mjs';
export const dynamic='force-dynamic';
export async function POST(request: Request): Promise<Response>{
 const forbidden=await requireAviamentoEdit(request);if(forbidden)return forbidden;
 try{const raw=await request.text();if(raw.length>1000)throw new AviamentoError('Categoria inválida.');let input;try{input=JSON.parse(raw);}catch{throw new AviamentoError('Categoria inválida.');}return aviamentoJson({ok:true,category:await createCategory(getSharedStorage(),input.nome)},201);}catch(error){return aviamentoFailure(error);}
}
