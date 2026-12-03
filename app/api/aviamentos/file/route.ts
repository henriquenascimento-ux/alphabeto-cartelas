import { getSharedStorage, aviamentoFailure } from '@/app/server/aviamentos';
import { getPhoto } from '@/app/server/aviamentos-core.mjs';
export const dynamic='force-dynamic';
export async function GET(request: Request): Promise<Response>{try{
 const params=new URL(request.url).searchParams;const {object,photo}=await getPhoto(getSharedStorage(),params.get('id')||'',params.get('photo')||'');
 return new Response(object.body,{headers:{'Content-Type':photo.mime_type,'Content-Length':String(object.size),'Content-Disposition':"inline; filename*=UTF-8''"+encodeURIComponent(photo.nome_arquivo),'Cache-Control':'private, no-cache','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"}});
 }catch(error){return aviamentoFailure(error);}}
