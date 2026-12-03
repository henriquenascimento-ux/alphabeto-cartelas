'use client';
import React, {useState,useEffect,useRef,useCallback} from 'react';
import {Plus,Search,Package,Camera,X,Pencil,Trash2,ChevronLeft,ChevronRight,Upload,Check,RefreshCw,Filter} from 'lucide-react';
import './aviamentos.css';
import {AdminPasswordModal} from './AdminPasswordModal';
type Photo={id:string;url:string;nome_arquivo:string;file?:File};
type Item={id:string;categoria:string;subtipo:string;nome:string;referencia:string;codigo_interno:string;cor:string;dimensao:string;material:string;acabamento:string;fornecedor:string;descricao:string;foto_capa_id:string|null;fotos:Photo[];coverUrl?:string|null;photoCount?:number;version:number;created_at:string;updated_at:string;created_by:string;updated_by:string};
type Category={nome:string;total:number};
type Library={items:Item[];total:number;page:number;pageSize:number;summary:{total:number;categories:number;withPhotos:number};categories:Category[]};
type Props={canEdit:boolean;onEditRestored:()=>void;notify:(message:string,type?:'success'|'info'|'error')=>void};
const initialCategories=['Cadarço','Elástico','Botão','Botão de pressão','Vivo','Fita','Renda','Viés','Zíper','Etiqueta','Cordão','Outros'];
const fields=[['subtipo','Tipo / subtipo',160],['nome','Nome do aviamento',180],['referencia','Referência da amostra / fornecedor',160],['codigo_interno','Código interno da Alphabeto',120],['cor','Cor / combinação',250],['dimensao','Largura, tamanho ou diâmetro',120],['material','Material',250],['acabamento','Acabamento',250],['fornecedor','Fornecedor',250]] as const;
const empty=()=>Object.fromEntries(['categoria','descricao',...fields.map(x=>x[0])].map(k=>[k,''])) as Record<string,string>;
async function api(url:string,options?:RequestInit){let response:Response;try{response=await fetch(url,{cache:'no-store',...options});}catch{throw new Error('Sem conexão com o servidor. Tente novamente.');}const data=await response.json().catch(()=>({}));if(!response.ok||data.ok===false)throw Object.assign(new Error(data.message||'Não foi possível concluir a operação. Tente novamente.'),{status:response.status});return data;}
function Modal({title,onClose,busy=false,children,wide=false}:{title:string;onClose:()=>void;busy?:boolean;children:React.ReactNode;wide?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);useEffect(()=>{const d=ref.current;d?.showModal();return()=>{d?.close();};},[]);
 return <dialog ref={ref} className={'av-dialog '+(wide?'av-dialog-wide':'')} onCancel={e=>{e.preventDefault();if(!busy)onClose();}} aria-label={title}><div className="av-dialog-heading"><h2>{title}</h2><button type="button" className="av-icon-button" aria-label="Fechar diálogo" disabled={busy} onClick={onClose}><X size={20}/></button></div>{children}</dialog>;
}

function AviamentosAuth({onClose,onSuccess}:{onClose:()=>void;onSuccess:()=>void}) {
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>dialog?.close();},[]);
 return <dialog ref={ref} className="av-auth-dialog" aria-label="Renovar sessão de edição" onCancel={e=>{e.preventDefault();onClose();}}><AdminPasswordModal isOpen onClose={onClose} onSuccess={onSuccess}/></dialog>;
}
function AviamentoForm({item,categories,canEdit,onRequireEdit,onClose,onSaved,onCategory,onDelete}:{item:Item|null;categories:Category[];canEdit:boolean;onRequireEdit:()=>void;onClose:()=>void;onSaved:(next:boolean)=>void;onCategory:(name:string)=>void;onDelete:(item:Item)=>void}){
 const [values,setValues]=useState<Record<string,string>>(()=>item?Object.fromEntries(Object.keys(empty()).map(k=>[k,String(item[k as keyof Item]??'')])):empty());
 const [photos,setPhotos]=useState<Photo[]>(item?.fotos||[]),[cover,setCover]=useState<string|null>(item?.foto_capa_id||null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[newCategory,setNewCategory]=useState<string|null>(null),[categoryBusy,setCategoryBusy]=useState(false);
 const fileInput=useRef<HTMLInputElement>(null),cameraInput=useRef<HTMLInputElement>(null),urls=useRef(new Set<string>()),errorRef=useRef<HTMLDivElement>(null);
 useEffect(()=>()=>{urls.current.forEach(URL.revokeObjectURL);},[]);
 useEffect(()=>{if(error)errorRef.current?.focus();},[error]);
 const change=(key:string,value:string)=>setValues(v=>({...v,[key]:value}));
 const addPhotos=(files:File[])=>{
  if(!files.length)return;
  if(photos.length+files.length>8){setError('Cada aviamento aceita até 8 fotos. Selecione menos arquivos.');return;}
  if(files.some(f=>!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size<=0)){setError('Selecione fotografias JPG, PNG ou WEBP.');return;}
  if(files.some(f=>f.size>5*1024*1024)){setError('Cada fotografia pode ter até 5 MB.');return;}
  const added=files.map(file=>{const url=URL.createObjectURL(file);urls.current.add(url);return {id:'new-'+crypto.randomUUID(),file,url,nome_arquivo:file.name};});
  setPhotos(p=>[...p,...added]);if(!cover&&added[0])setCover(added[0].id);setError('');
 };
 const removePhoto=(photo:Photo)=>{if(photo.file){URL.revokeObjectURL(photo.url);urls.current.delete(photo.url);}setPhotos(p=>p.filter(x=>x.id!==photo.id));if(cover===photo.id)setCover(photos.find(p=>p.id!==photo.id)?.id||null);};
 const saveCategory=async()=>{if(!canEdit){onRequireEdit();return;}setCategoryBusy(true);setError('');try{const data=await api('/api/aviamentos/categorias',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nome:newCategory})});onCategory(data.category.nome);change('categoria',data.category.nome);setNewCategory(null);}catch(e){setError((e as Error).message);if((e as {status?:number}).status===401)onRequireEdit();}finally{setCategoryBusy(false);}};
 const save=async(event:React.FormEvent<HTMLFormElement>)=>{
  event.preventDefault();if(busy)return;if(!canEdit){onRequireEdit();return;}
  const next=(event.nativeEvent as SubmitEvent).submitter?.getAttribute('data-next')==='true';
  setBusy(true);setError('');
  const form=new FormData();form.set('payload',JSON.stringify({...(item?{id:item.id,version:item.version}:{}),record:values,photoIds:photos.filter(p=>!p.file).map(p=>p.id),coverPhotoId:cover}));
  photos.filter(p=>p.file).forEach(p=>form.set('photo:'+p.id,p.file!));
  try{await api('/api/aviamentos',{method:'POST',body:form});onSaved(next);}catch(e){setError((e as Error).message);if((e as {status?:number}).status===401)onRequireEdit();}finally{setBusy(false);}
 };
 return <Modal title={item?'Editar aviamento':'Novo aviamento'} onClose={onClose} busy={busy} wide><form onSubmit={save}>
 <p className="av-dialog-subtitle">Cadastro individual: preencha apenas os dados deste aviamento.</p>
 {error&&<div ref={errorRef} tabIndex={-1} className="av-error" role="alert">{error}</div>}
 <fieldset disabled={busy} className="av-form-body"><div><h3>Informações do aviamento</h3><div className="av-fields">
 <div className="av-field"><label htmlFor="av-categoria">Categoria <span>*</span></label><select id="av-categoria" required value={values.categoria} onChange={e=>change('categoria',e.target.value)}><option value="">Selecione uma categoria</option>{categories.map(c=><option key={c.nome}>{c.nome}</option>)}</select><button type="button" className="av-text-button" onClick={()=>setNewCategory('')}>+ Criar categoria</button></div>
 {fields.map(([key,label,max])=><div key={key} className={'av-field '+(['nome','fornecedor'].includes(key)?'av-span':'')}><label htmlFor={'av-'+key}>{label}{key==='nome'&&<span> *</span>}</label><input id={'av-'+key} name={key} type="text" required={key==='nome'} maxLength={max} value={values[key]} onChange={e=>change(key,e.target.value)} autoComplete="off" placeholder={key==='codigo_interno'?'Ex.: 010528929':key==='dimensao'?'Ex.: 2,5 cm ou 13,5 mm':undefined}/>{key==='codigo_interno'&&<small>Texto literal: mantém zeros à esquerda, letras, barras e pontos.</small>}</div>)}
 <div className="av-field av-span"><label htmlFor="av-descricao">Descrição / observações</label><textarea id="av-descricao" rows={4} maxLength={8000} value={values.descricao} onChange={e=>change('descricao',e.target.value)} placeholder="Detalhes de textura, aplicação, variações e outras informações…"/></div>
 </div>{newCategory!==null&&<div className="av-new-category"><label htmlFor="av-new-category">Nova categoria</label><div><input id="av-new-category" maxLength={80} value={newCategory} onChange={e=>setNewCategory(e.target.value)} autoFocus/><button type="button" className="av-button av-primary" disabled={categoryBusy||!newCategory.trim()} onClick={saveCategory}>{categoryBusy?'Criando…':'Criar'}</button><button type="button" className="av-icon-button" aria-label="Cancelar nova categoria" onClick={()=>setNewCategory(null)}><X size={16}/></button></div></div>}</div>
 <section className="av-photo-section"><h3>Fotografias deste aviamento <span className="av-muted">{photos.length}/8</span></h3><input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={e=>{addPhotos(Array.from(e.target.files||[]));e.target.value='';}}/>
 <input ref={cameraInput} id="av-camera-input" type="file" accept="image/*" capture="environment" hidden onChange={e=>{addPhotos(Array.from(e.target.files||[]));e.target.value='';}}/>
 <button id="av-take-photo-btn" type="button" className="av-button av-secondary av-camera-button" disabled={busy||photos.length>=8} onClick={()=>cameraInput.current?.click()}><Camera size={20}/><span>Tirar foto</span><span className="av-camera-hint">Câmera do celular</span></button>
 <button type="button" className="av-dropzone" disabled={photos.length>=8} onClick={()=>fileInput.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)addPhotos(Array.from(e.dataTransfer.files));}}><Upload size={28}/><strong>Selecione ou arraste fotos deste aviamento</strong><span>JPG, PNG ou WEBP · Até 8 fotos · 5 MB por foto</span></button>
 <div className="av-photo-grid">{photos.map(p=><div className="av-photo-tile" key={p.id}><img src={p.url} alt={p.nome_arquivo}/><button type="button" className="av-photo-remove" aria-label={'Remover foto '+p.nome_arquivo} onClick={()=>removePhoto(p)}><X size={15}/></button><button type="button" className={'av-cover-button '+(cover===p.id?'av-is-cover':'')} onClick={()=>setCover(p.id)}>{cover===p.id?<><Check size={13}/> Capa</>:'Usar como capa'}</button></div>)}</div>
 <p className="av-note">Fotografe a amostra real. As imagens originais são preservadas, sem cortes ou alterações automáticas. Fotos e código podem ser preenchidos depois.</p></section></fieldset>
 <div className="av-form-footer">{item&&<button type="button" className="av-button av-danger av-delete-ficha" disabled={busy||categoryBusy} onClick={()=>{if(!canEdit){onRequireEdit();return;}onDelete(item);}}><Trash2 size={16}/> Excluir ficha</button>}<button type="button" className="av-button" disabled={busy} onClick={onClose}>Cancelar</button><button type="submit" data-next="true" className="av-button av-secondary" disabled={busy||categoryBusy}>Salvar e cadastrar outro</button><button type="submit" className="av-button av-primary" disabled={busy||categoryBusy}>{busy?'Salvando…':'Salvar aviamento'}</button></div>
 </form></Modal>;
}
export function AviamentosView({canEdit,onEditRestored,notify}:Props){
 const [authOpen,setAuthOpen]=useState(false);
 const [filtersOpen,setFiltersOpen]=useState(false);
 const filterRef=useRef<HTMLDivElement>(null),filterButtonRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  if(!filtersOpen)return;
  filterRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
  const dismiss=(event:Event)=>{if(event.target instanceof Node&&!filterRef.current?.contains(event.target))setFiltersOpen(false);};
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();setFiltersOpen(false);filterButtonRef.current?.focus();}};
  document.addEventListener('pointerdown',dismiss);document.addEventListener('focusin',dismiss);document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',dismiss);document.removeEventListener('focusin',dismiss);document.removeEventListener('keydown',escape);};
 },[filtersOpen]);
 const [cardWidth,setCardWidth]=useState(180);
 const resizeCards=(width:number)=>setCardWidth(width);
 const cardSizeLabel=cardWidth<=220?'Compacto':cardWidth<=280?'Médio':'Grande';
 const onRequireEdit=()=>setAuthOpen(true);
 const [data,setData]=useState<Library|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[query,setQuery]=useState(''),[search,setSearch]=useState(''),[category,setCategory]=useState(''),[sort,setSort]=useState('recent'),[page,setPage]=useState(1),[revision,setRevision]=useState(0);
 const [editing,setEditing]=useState<Item|null|undefined>(),[formKey,setFormKey]=useState(0),[detail,setDetail]=useState<Item|null>(null),[gallery,setGallery]=useState(0),[deleting,setDeleting]=useState<Item|null>(null),[deleteBusy,setDeleteBusy]=useState(false),[deleteError,setDeleteError]=useState(''),[detailBusy,setDetailBusy]=useState(false);
 const reload=useCallback(()=>setRevision(n=>n+1),[]);
 const chooseCategory=(name:string)=>{setCategory(name);setPage(1);setFiltersOpen(false);filterButtonRef.current?.focus();};
 useEffect(()=>{const timer=setTimeout(()=>{setSearch(query);setPage(1);},250);return()=>clearTimeout(timer);},[query]);
 useEffect(()=>{let cancelled=false;setLoading(true);const params=new URLSearchParams({q:search,categoria:category,sort,page:String(page)});api('/api/aviamentos?'+params).then(result=>{if(!cancelled){setData(result);setError('');if(result.total>0&&page>Math.ceil(result.total/result.pageSize))setPage(Math.ceil(result.total/result.pageSize));}}).catch(e=>{if(!cancelled)setError(e.message);}).finally(()=>{if(!cancelled)setLoading(false);});return()=>{cancelled=true;};},[search,category,sort,page,revision]);
 useEffect(()=>{const focus=()=>reload(),timer=setInterval(reload,30000);window.addEventListener('focus',focus);return()=>{clearInterval(timer);window.removeEventListener('focus',focus);};},[reload]);
 const categories=data?.categories||initialCategories.map(nome=>({nome,total:0}));
 const openNew=()=>{if(!canEdit){onRequireEdit();return;}setEditing(null);setFormKey(n=>n+1);};
 const detailRequest=useRef<AbortController|null>(null);
 const loadItem=useCallback(async(id:string,edit=false)=>{
  detailRequest.current?.abort();
  const controller=new AbortController();
  detailRequest.current=controller;
  setDetailBusy(true);
  try{
   const {item}=await api('/api/aviamentos?id='+encodeURIComponent(id),{signal:controller.signal}) as {item:Item};
   if(controller.signal.aborted)return;
   if(edit){
    setDetail(null);
    setEditing(item);
    setFormKey(n=>n+1);
   }else{
    setDetail(item);
    setGallery(Math.max(0,item.fotos.findIndex(photo=>photo.id===item.foto_capa_id)));
   }
  }catch(cause){
   if(!controller.signal.aborted)notify((cause as Error).message,'error');
  }finally{
   if(detailRequest.current===controller){
    detailRequest.current=null;
    if(!controller.signal.aborted)setDetailBusy(false);
   }
  }
 },[notify]);
 useEffect(()=>{
  const openLinkedItem=()=>{
   const id=new URLSearchParams(window.location.search).get('aviamento');
   if(id&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))void loadItem(id);
  };
  openLinkedItem();
  window.addEventListener('popstate',openLinkedItem);
  return()=>{
   window.removeEventListener('popstate',openLinkedItem);
   detailRequest.current?.abort();
  };
 },[loadItem]);
 const openEdit=(id:string)=>{if(!canEdit){onRequireEdit();return;}void loadItem(id,true);};
 const remove=async()=>{if(!deleting||deleteBusy)return;if(!canEdit){onRequireEdit();return;}setDeleteBusy(true);setDeleteError('');try{await api('/api/aviamentos?id='+encodeURIComponent(deleting.id)+'&version='+deleting.version,{method:'DELETE'});setDeleting(null);setDetail(null);setEditing(undefined);notify('Aviamento excluído.');reload();}catch(e){setDeleteError((e as Error).message);if((e as {status?:number}).status===401)onRequireEdit();}finally{setDeleteBusy(false);}};
 return <div className="av-root page-shell" style={{"--av-card-width":cardWidth+"px","--av-card-width-mobile":Math.round(cardWidth*.65)+"px"} as React.CSSProperties}><header className="av-header page-heading"><div><div className="av-eyebrow">BIBLIOTECA VISUAL</div><h1>Cadastro Inteligente de Aviamentos</h1><p>Organize suas amostras, uma ficha por vez. Compartilhado com a equipe.</p></div><button className="av-button av-primary" onClick={openNew}><Plus size={18}/> Novo aviamento</button></header>
 <section className="av-library"><div className="av-toolbar"><div className="av-search-tools"><label className="av-search"><Search size={18}/><span className="av-sr-only">Pesquisar aviamentos</span><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por código ou nome…"/></label><div className="av-filter" ref={filterRef}><button id="av-filter-toggle" ref={filterButtonRef} type="button" className={'av-button av-filter-toggle '+(category?'is-active':'')} aria-label={category?'Filtros, categoria: '+category:'Filtros'} aria-expanded={filtersOpen} aria-controls="av-category-filters" title={category?'Categoria: '+category:'Filtrar por categoria'} onClick={()=>setFiltersOpen(open=>!open)}><Filter size={16}/><span>Filtros</span>{category&&<span className="av-filter-count" aria-hidden="true">1</span>}</button>{filtersOpen&&<div id="av-category-filters" className="av-filter-panel" role="group" aria-label="Filtrar por categoria"><div className="av-categories"><button type="button" className={!category?'selected':''} aria-pressed={!category} onClick={()=>chooseCategory('')}>Todas <span>{data?.summary.total??'—'}</span></button>{categories.map(c=><button type="button" key={c.nome} className={category===c.nome?'selected':''} aria-pressed={category===c.nome} onClick={()=>chooseCategory(c.nome)}>{c.nome} <span>{data?c.total:'—'}</span></button>)}</div></div>}</div></div><div className="av-card-size"><label htmlFor="av-card-size">Tamanho dos cards <span>{cardSizeLabel}</span></label><div><span aria-hidden="true">−</span><input id="av-card-size" type="range" min={180} max={360} step={20} value={cardWidth} aria-valuetext={cardSizeLabel+', nível '+((cardWidth-180)/20+1)+' de 10'} onChange={e=>resizeCards(Number(e.target.value))}/><span aria-hidden="true">+</span></div></div><label className="av-sort"><span className="av-sr-only">Ordenar aviamentos</span><select value={sort} onChange={e=>{setSort(e.target.value);setPage(1);}}><option value="recent">Mais recentes</option><option value="oldest">Mais antigos</option><option value="name">Nome</option><option value="code">Código interno</option></select></label><button className="av-icon-button" aria-label="Atualizar biblioteca" onClick={reload} disabled={loading}><RefreshCw size={17}/></button></div>
 {error?<div className="av-error" role="alert">{error}<button className="av-text-button" onClick={reload}>Tentar novamente</button></div>:loading&&!data?<div className="av-empty" role="status">Carregando biblioteca…</div>:data?.total===0?<div className="av-empty"><div className="av-empty-icon"><Package size={38}/></div><h2>{data.summary.total===0?'Sua biblioteca começa aqui':'Nenhum aviamento encontrado'}</h2><p>{data.summary.total===0?'Cadastre cada amostra com seus dados e fotografias. A biblioteca cresce junto com a sua equipe.':'Tente outro código, cor ou categoria para encontrar a ficha.'}</p>{data.summary.total===0?<button className="av-button av-primary" onClick={openNew}><Plus size={17}/> Cadastrar primeiro aviamento</button>:<button className="av-button" onClick={()=>{setQuery('');setCategory('');setPage(1);}}>Limpar filtros</button>}</div>:<><div className="av-results" aria-live="polite">{loading?'Atualizando…':(data?.total||0).toLocaleString('pt-BR')+' aviamento(s) encontrado(s)'}{category&&' · '+category}{detailBusy&&' · Abrindo ficha…'}</div><div className="av-cards">{data?.items.map(item=><article key={item.id} className="av-card"><button className="av-card-open" onClick={()=>loadItem(item.id)} aria-label={'Abrir ficha '+item.nome}><div className="av-card-image">{item.coverUrl?<img src={item.coverUrl} alt={item.nome} loading="lazy"/>:<Camera size={34}/>}<span className="av-category-badge">{item.categoria}</span></div><div className="av-card-info"><h2>{item.nome}</h2><dl><div><dt>Referência</dt><dd>{item.referencia||'—'}</dd></div><div><dt>Código interno</dt><dd className="av-code">{item.codigo_interno||'—'}</dd></div><div><dt>Cor</dt><dd>{item.cor||'—'}</dd></div></dl></div></button><button className="av-card-edit" onClick={()=>openEdit(item.id)}><Pencil size={14}/> Editar ficha</button></article>)}</div>{data&&data.total>data.pageSize&&<nav className="av-pagination" aria-label="Páginas de aviamentos"><button className="av-button" disabled={page===1||loading} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={16}/> Anterior</button><span>Página {page} de {Math.ceil(data.total/data.pageSize)}</span><button className="av-button" disabled={page>=Math.ceil(data.total/data.pageSize)||loading} onClick={()=>setPage(p=>p+1)}>Próxima <ChevronRight size={16}/></button></nav>}</>}
 </section><p className="av-persistence"><Check size={14}/> Fichas e fotografias salvas no armazenamento permanente do ALPHABETO.</p>
 {editing!==undefined&&<AviamentoForm key={formKey} item={editing} categories={categories} canEdit={canEdit} onRequireEdit={onRequireEdit} onClose={()=>setEditing(undefined)} onDelete={item=>{setDeleteError('');setDeleting(item);}} onCategory={nome=>setData(d=>d?{...d,categories:[...d.categories,{nome,total:0}]}:d)} onSaved={next=>{notify('Aviamento salvo com sucesso.');reload();if(next){setEditing(null);setFormKey(n=>n+1);}else setEditing(undefined);}}/>}
 {detail&&<Modal title={detail.nome} onClose={()=>setDetail(null)} wide><div className="av-detail"><section><div className="av-gallery-main">{detail.fotos[gallery]?<img src={detail.fotos[gallery].url} alt={detail.fotos[gallery].nome_arquivo}/>:<Camera size={45}/>}</div>{detail.fotos.length>0&&<><p className="av-muted">Foto {gallery+1} de {detail.fotos.length}</p><div className="av-gallery-thumbs">{detail.fotos.map((p,i)=><button className={gallery===i?'selected':''} key={p.id} aria-label={'Ver foto '+(i+1)} aria-pressed={gallery===i} onClick={()=>setGallery(i)}><img src={p.url} alt={p.nome_arquivo}/></button>)}</div></>}</section><div><span className="av-detail-category">{detail.categoria}</span><dl className="av-detail-fields">{[['categoria','Categoria'],...fields.map(([k,label])=>[k,label]),['descricao','Descrição / observações']].map(([key,label])=><div key={key}><dt>{label}</dt><dd>{String(detail[key as keyof Item]||'—')}</dd></div>)}</dl><div className="av-audit"><p>Criado em {new Date(detail.created_at).toLocaleString('pt-BR')} · {detail.created_by}</p><p>Última alteração em {new Date(detail.updated_at).toLocaleString('pt-BR')} · {detail.updated_by}</p></div></div></div><div className="av-form-footer"><button className="av-button av-danger" onClick={()=>{if(!canEdit){onRequireEdit();return;}setDeleteError('');setDeleting(detail);}}><Trash2 size={16}/> Excluir aviamento</button><button className="av-button av-primary" onClick={()=>openEdit(detail.id)}><Pencil size={16}/> Editar ficha</button></div></Modal>}
 {deleting&&<Modal title="Excluir aviamento?" onClose={()=>setDeleting(null)} busy={deleteBusy}><div className="av-confirm"><p>A ficha <strong>{deleting.nome}</strong> e suas fotografias serão excluídas.</p>{deleteError&&<div className="av-error" role="alert">{deleteError}</div>}</div><div className="av-form-footer"><button className="av-button" disabled={deleteBusy} onClick={()=>setDeleting(null)}>Cancelar</button><button className="av-button av-danger" disabled={deleteBusy} onClick={remove}>{deleteBusy?'Excluindo…':'Confirmar exclusão'}</button></div></Modal>}
 {authOpen&&<AviamentosAuth onClose={()=>setAuthOpen(false)} onSuccess={()=>{onEditRestored();setAuthOpen(false);notify('Edição liberada. Seus dados foram preservados. Clique em Salvar para concluir.','info');}}/>}
 </div>;
}
