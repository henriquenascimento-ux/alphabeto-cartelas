import React, { useEffect, useState } from 'react';
import { ShieldCheck, Monitor, Smartphone, Tablet, Pencil, RefreshCw, Search, ChevronLeft, ChevronRight, Check, X, Database, Download } from 'lucide-react';
import type { DeviceKind } from '../utils/devicePresence';
import { watchDeviceSessionExpiry } from '../utils/deviceSessionExpiry';
import './device-access.css';
interface DeviceRecord { id:string; name:string; kind:DeviceKind; browser:string; os:string; model:string; mode:'browser'|'installed'; firstSeen:number; lastSeen:number; active:boolean }
interface DevicePage { items:DeviceRecord[]; total:number; page:number; pageSize:number; asOf:number; sessionExpiresAt:number; stats:{devices:number;active:number;mobile:number;computers:number} }
const kindLabel = { phone:'Celular', tablet:'Tablet', computer:'Computador', unknown:'Dispositivo' };
const date = (value:number) => Number.isFinite(value) ? new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(value) : '—';
export function DeviceRows({items,currentDeviceId,activityAvailable,onRename}:{items:DeviceRecord[];currentDeviceId:string|null;activityAvailable:boolean;onRename:(item:DeviceRecord)=>void}) {
  return <div className="device-records" role="list" aria-label="Dispositivos identificados">{items.map(item=>{
    const Icon=item.kind==='phone'?Smartphone:item.kind==='tablet'?Tablet:Monitor;
    return <article key={item.id} className="device-record" role="listitem">
      <div className="device-record-identity"><div className="device-icon"><Icon size={21}/></div><div>
        <div className="device-name-line"><h2>{item.name||item.model||`${kindLabel[item.kind]||'Dispositivo'} • ${item.os}`}</h2>{item.id===currentDeviceId&&<span className="device-badge">Este navegador</span>}</div>
        <p>{kindLabel[item.kind]||'Dispositivo'} · {item.browser} · {item.os}</p>
        <p className="device-model">{item.model||'Modelo não informado'} · {item.mode==='installed'?'App instalado':'Navegador'}</p>
        <small>Registro {item.id.slice(0,8).toUpperCase()}</small>
      </div></div>
      <div className="device-activity"><span className={`device-status ${activityAvailable&&item.active?'is-active':''}`}>{!activityAvailable?'Sem atualização':item.active?'Ativo agora':'Inativo'}</span><p>Último acesso <strong>{date(item.lastSeen)}</strong></p><small>Primeiro acesso {date(item.firstSeen)}</small></div>
      <button type="button" className="device-button" onClick={()=>onRename(item)} aria-label={`Renomear ${item.name||item.model||kindLabel[item.kind]}`}><Pencil size={14}/><span>{item.name?'Renomear':'Nomear'}</span></button>
    </article>;
  })}</div>;
}
export function DeviceAccessPanel({canEdit,currentDeviceId,onRequestUnlock,onAuthExpired}:{canEdit:boolean;currentDeviceId:string|null;onRequestUnlock:()=>void;onAuthExpired:()=>void}) {
  const [data,setData]=useState<DevicePage|null>(null),[query,setQuery]=useState(''),[search,setSearch]=useState('');
  const [status,setStatus]=useState('all'),[page,setPage]=useState(1),[revision,setRevision]=useState(0);
  const [sessionDeadline,setSessionDeadline]=useState<number|null>(null);
  const [loading,setLoading]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  const [exporting,setExporting]=useState(false);
  const [editing,setEditing]=useState<DeviceRecord|null>(null),[name,setName]=useState(''),[saving,setSaving]=useState(false);
  useEffect(()=>{
    if(!canEdit||sessionDeadline===null)return;
    return watchDeviceSessionExpiry(sessionDeadline,()=>{setData(null);setEditing(null);setSessionDeadline(null);onAuthExpired();});
  },[canEdit,sessionDeadline,onAuthExpired]);
  useEffect(()=>{const timer=window.setTimeout(()=>{setSearch(query);setPage(1);},250);return()=>window.clearTimeout(timer);},[query]);
  useEffect(()=>{
    if(!canEdit){setData(null);setEditing(null);setSessionDeadline(null);setError('');return;}
    let active=true,fetching=false,controller:AbortController|undefined,timeout:number|undefined;
    const load=async()=>{
      if(fetching||document.hidden)return;
      fetching=true;setLoading(true);controller=new AbortController();timeout=window.setTimeout(()=>controller?.abort(),8000);
      try {
        const requestedAt=Date.now();
        const response=await fetch('/api/access-devices?'+new URLSearchParams({q:search,status,page:String(page)}),{cache:'no-store',credentials:'same-origin',signal:controller.signal});
        if(!active)return;
        if(response.status===401){setData(null);setEditing(null);onAuthExpired();return;}
        const body=await response.json();
        if(!response.ok||!body.ok||!Array.isArray(body.items))throw new Error(body.message||'Não foi possível atualizar os dispositivos.');
        if(active){
          if(!Number.isFinite(body.sessionExpiresAt)||!Number.isFinite(body.asOf))throw new Error('Sessão inválida. Entre novamente.');
          const deadline=requestedAt+Math.max(0,body.sessionExpiresAt-body.asOf);
          if(deadline<=Date.now()){setData(null);setEditing(null);onAuthExpired();return;}
          setSessionDeadline(deadline);setData(body);setError('');
        }
      }catch(problem){if(active)setError(problem instanceof Error&&problem.name!=='AbortError'?problem.message:'A atualização demorou mais que o esperado. Tente novamente.');}
      finally{window.clearTimeout(timeout);fetching=false;if(active)setLoading(false);}
    };
    void load();const timer=window.setInterval(()=>void load(),15000);
    const visible=()=>{if(!document.hidden)void load();};document.addEventListener('visibilitychange',visible);
    return()=>{active=false;controller?.abort();window.clearTimeout(timeout);window.clearInterval(timer);document.removeEventListener('visibilitychange',visible);};
  },[canEdit,search,status,page,revision,onAuthExpired]);
  const save=async(event:React.FormEvent)=>{
    event.preventDefault();if(!editing||saving)return;setSaving(true);setError('');setMessage('');
    const controller=new AbortController(),timeout=window.setTimeout(()=>controller.abort(),8000);
    try{
      const response=await fetch('/api/access-devices',{method:'PATCH',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:editing.id,name}),signal:controller.signal});
      if(response.status===401){setData(null);setEditing(null);onAuthExpired();return;}
      const body=await response.json();if(!response.ok||!body.ok)throw new Error(body.message||'Não foi possível salvar o apelido.');
      setEditing(null);setMessage('Apelido salvo.');setRevision(value=>value+1);
    }catch(problem){setError(problem instanceof Error&&problem.name!=='AbortError'?problem.message:'Não foi possível salvar agora. Tente novamente.');}
    finally{window.clearTimeout(timeout);setSaving(false);}
  };
  const exportDatabase=async()=>{
    if(exporting)return;
    setExporting(true);setError('');setMessage('');
    try{
      const response=await fetch('/api/admin/database-export',{credentials:'same-origin',cache:'no-store'});
      if(response.status===401){onAuthExpired();return;}
      if(!response.ok){const detail=await response.json().catch(()=>null);throw new Error(detail?.message||`Não foi possível exportar o banco (HTTP ${response.status}).`);}
      const blob=await response.blob();
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;
      link.download=`ALPHABETO_banco_D1_${new Date().toISOString().slice(0,10)}.sql`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(url),60000);
      setMessage('Backup do banco D1 baixado. Guarde o arquivo em local seguro.');
    }catch(problem){setError(problem instanceof Error?problem.message:'Não foi possível exportar o banco agora.');}
    finally{setExporting(false);}
  };
  if(!canEdit)return <section className="device-admin device-locked"><div className="device-lock-card"><ShieldCheck size={32}/><p className="device-eyebrow">ADMINISTRAÇÃO</p><h1>Dispositivos e acessos</h1><p>Entre com a senha administrativa do site para consultar os dispositivos e organizar seus apelidos.</p><button className="device-button" type="button" onClick={onRequestUnlock}>Entrar na administração</button></div></section>;
  const pages=data?Math.max(1,Math.ceil(data.total/data.pageSize)):1;
  return <section className="device-admin">
    <header className="device-admin-header"><div><p className="device-eyebrow">ADMINISTRAÇÃO</p><h1>Dispositivos e acessos</h1><p>Acompanhe os acessos recentes e identifique os aparelhos da equipe.</p></div><button className="device-button" type="button" onClick={()=>setRevision(value=>value+1)} disabled={loading} aria-label="Atualizar dispositivos"><RefreshCw size={15} className={loading?'device-spinning':''}/>Atualizar</button></header>
    <div className="device-stats">{[['Registrados',data?.stats.devices],['Ativos agora',error?undefined:data?.stats.active],['Celulares e tablets',data?.stats.mobile],['Computadores',data?.stats.computers]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value??'—'}</strong></div>)}</div>
    <div className="device-backup"><Database size={24}/><div><h2>Banco de dados</h2><p>Baixe uma cópia SQL dos registros do Cloudflare D1, incluindo as fichas salvas. As imagens e os demais arquivos ficam no R2 e precisam de uma cópia separada.</p></div><button className="device-button" type="button" onClick={()=>void exportDatabase()} disabled={exporting}><Download size={16}/>{exporting?'Preparando…':'Baixar banco D1'}</button></div>
    <div className="device-toolbar"><label className="device-search"><Search size={17}/><input aria-label="Buscar dispositivos" placeholder="Buscar apelido, modelo ou navegador…" value={query} onChange={event=>setQuery(event.target.value)}/></label><label className="device-filter">Exibir<select aria-label="Filtrar por atividade" value={status} onChange={event=>{setStatus(event.target.value);setPage(1);}}><option value="all">Todos os dispositivos</option><option value="active">Ativos agora</option></select></label></div>
    <p className="device-explanation">Ativo agora: sinal recebido nos últimos 2 minutos. Páginas em segundo plano podem aparecer como inativas.</p>
    {error&&<p className="device-error" role="alert">{error}{data&&' Os últimos dados recebidos continuam abaixo.'}</p>}{message&&<p className="device-success" role="status">{message}</p>}
    {editing&&<form className="device-rename" onSubmit={save}><label>Apelido do dispositivo<input autoFocus aria-label="Apelido do dispositivo" value={name} maxLength={80} placeholder="Ex.: PC do Estilo" onChange={event=>setName(event.target.value)}/></label><button type="submit" className="device-button" disabled={saving}><Check size={15}/>{saving?'Salvando…':'Salvar apelido'}</button><button type="button" className="device-button" disabled={saving} onClick={()=>setEditing(null)}><X size={15}/>Cancelar</button><p>Deixe vazio para voltar à identificação automática.</p></form>}
    <div aria-busy={loading}>{data?.items.length?<DeviceRows items={data.items} currentDeviceId={currentDeviceId} activityAvailable={!error} onRename={item=>{if(saving)return;setEditing(item);setName(item.name);setMessage('');}}/>:<div className="device-empty"><Monitor size={30}/><h2>{loading&&!data?'Carregando dispositivos…':search||status==='active'?'Nenhum dispositivo encontrado':'Os próximos acessos aparecerão aqui'}</h2><p>{search||status==='active'?'Altere a busca ou o filtro para ver outros registros.':'O registro começa com esta atualização. Visite o site nos aparelhos que deseja identificar.'}</p></div>}</div>
    {data&&<footer className="device-pagination"><span>{data.total} {data.total===1?'dispositivo':'dispositivos'} · Página {data.page} de {pages}</span><div><button type="button" className="device-button" disabled={data.page<=1||loading} aria-label="Página anterior" onClick={()=>setPage(data.page-1)}><ChevronLeft size={16}/></button><button type="button" className="device-button" disabled={data.page>=pages||loading} aria-label="Próxima página" onClick={()=>setPage(data.page+1)}><ChevronRight size={16}/></button></div></footer>}
    <p className="device-footnote">Informações fornecidas pelo navegador; o modelo pode não estar disponível. Cada navegador tem seu próprio registro, inclusive no mesmo aparelho. {data&&`Atualizado em ${date(data.asOf)}.`}</p>
  </section>;
}
