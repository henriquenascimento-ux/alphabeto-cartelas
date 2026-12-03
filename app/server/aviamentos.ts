import { hasValidEditSession, isSameOriginMutation } from '@/app/server/edit-session';
import { getAlphaCartelasRuntimeEnv } from '@/app/server/runtime-env';
import { getSharedStorage } from '@/app/server/shared-storage';
import { AviamentoError } from './aviamentos-core.mjs';
export { getSharedStorage };
export const aviamentoJson = (data: unknown,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function requireAviamentoEdit(request: Request): Promise<Response|null> {
 if(!isSameOriginMutation(request))return aviamentoJson({ok:false,message:'Solicitação de outra origem recusada.'},403);
 const {EDIT_SESSION_SECRET}=getAlphaCartelasRuntimeEnv();
 if(!EDIT_SESSION_SECRET||!await hasValidEditSession(request,EDIT_SESSION_SECRET))return aviamentoJson({ok:false,message:'Libere a edição na barra superior para salvar. Seus dados continuam no formulário.'},401);
 return null;
}
export function aviamentoFailure(error: unknown): Response {
 if(error instanceof AviamentoError)return aviamentoJson({ok:false,message:error.message},error.status);
 console.error('Aviamentos request failed',error);
 return aviamentoJson({ok:false,message:'Não foi possível concluir a operação. Tente novamente; seus dados continuam no formulário.'},503);
}
export async function boundedForm(request: Request): Promise<FormData>{
 const limit=42*1024*1024;
 if(Number(request.headers.get('content-length'))>limit)throw new AviamentoError('A ficha excede o tamanho máximo permitido.',413);
 if(!request.body)throw new AviamentoError('Formulário inválido.');
 let size=0;
 const body=request.body.pipeThrough(new TransformStream({transform(chunk,controller){size+=chunk.byteLength;if(size>limit)throw new AviamentoError('A ficha excede o tamanho máximo permitido.',413);controller.enqueue(chunk);}}));
 try{return await new Response(body,{headers:{'Content-Type':request.headers.get('content-type')||''}}).formData();}
 catch(error){if(error instanceof AviamentoError)throw error;throw new AviamentoError('Não foi possível ler as fotos. Selecione os arquivos novamente.');}
}
