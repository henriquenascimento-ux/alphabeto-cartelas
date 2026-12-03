import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { moduleLoader, elements } from './fluxo-test-helpers.mjs';
let core;
try { core = await import('../app/server/aviamentos-core.mjs'); } catch {}
test('manual record validation preserves literal internal codes and units', () => {
 assert.ok(core, 'Aviamentos server module has not been implemented');
 const r=core.validateRecord({categoria:'Botão',nome:'Botão azul',codigo_interno:'010.52/A',dimensao:'13,5 mm',referencia:'30221/10'});
 assert.equal(r.codigo_interno,'010.52/A'); assert.equal(r.dimensao,'13,5 mm');
 assert.throws(()=>core.validateRecord([{categoria:'Botão',nome:'lote'}]),/individual/);
 assert.throws(()=>core.validateRecord({categoria:'Botão',nome:'Azul',codigo_interno:1052}),/texto/);
 assert.throws(()=>core.validateRecord({categoria:'',nome:'Azul'}),/Categoria/);
});
test('search ignores case and accents while retaining code punctuation',()=>{
 assert.ok(core, 'Aviamentos server module has not been implemented');
 assert.equal(core.normalizeSearch('BOTÃO Elástico 010.52/A'),'botao elastico 010.52/a');
});
test('upload validates real image bytes as well as MIME and size',()=>{
 assert.ok(core, 'Aviamentos server module has not been implemented');
 assert.throws(()=>core.validatePhoto({type:'image/png',size:3},new Uint8Array([1,2,3])),/imagem/);
 assert.throws(()=>core.validatePhoto({type:'image/svg+xml',size:20},new Uint8Array(20)),/JPG/);
 assert.throws(()=>core.validatePhoto({type:'image/png',size:core.MAX_PHOTO_BYTES+1},new Uint8Array(0)),/5 MB/);
});

test('each library visit starts compact despite a previously saved large size, while resizing remains available for that visit',()=>{
 function visit(){
  const state=[],effects=[];let cursor=0,mounting=true;
  const hooks={...React,useState(initial){const index=cursor++;if(!(index in state))state[index]=typeof initial==='function'?initial():initial;return[state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];},useRef:()=>({current:null}),useEffect(effect){if(mounting)effects.push(effect);},useCallback:fn=>fn};
  const globals={URLSearchParams,localStorage:{getItem:()=> '360',setItem(){}},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},window:{location:{search:''},addEventListener(){},removeEventListener(){}},fetch:async()=>Response.json({ok:true,items:[],total:0,page:1,pageSize:40,categories:[],summary:{total:0,categories:0,withPhotos:0}})};
  const {AviamentosView}=moduleLoader({react:hooks,'./aviamentos.css':{}},globals)('../ui/src/components/AviamentosView.tsx');
  const render=()=>{cursor=0;const nodes=elements(AviamentosView({canEdit:false,onEditRestored(){},notify(){}}));mounting=false;return nodes;};
  render();effects.splice(0).forEach(effect=>effect());
  return render;
 }
 const render=visit();let nodes=render();
 const slider=()=>nodes.find(node=>node.props.id==='av-card-size');
 assert.equal(slider().props.value,180);
 assert.match(slider().props['aria-valuetext'],/^Compacto, nível 1 /);
 slider().props.onChange({target:{value:'360'}});nodes=render();
 assert.equal(slider().props.value,360);
 assert.match(slider().props['aria-valuetext'],/^Grande/);
 const reopened=visit()();
 assert.equal(reopened.find(node=>node.props.id==='av-card-size').props.value,180);
});

test('camera capture appends photos to the same draft as gallery selection and respects the eight-photo limit',()=>{
 const originals=Array.from({length:6},(_,i)=>({id:'saved-'+i,url:'/photo/'+i,nome_arquivo:'Original '+i}));
 const item={id:'camera-test',categoria:'Etiqueta',nome:'Amostra',fotos:originals,foto_capa_id:'saved-0',version:1};
 const state=[];let cursor=0;
 const hooks={...React,useState(initial){const index=cursor++;if(!(index in state))state[index]=initial===undefined?item:typeof initial==='function'?initial():initial;return[state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];},useRef(initial=null){const index=cursor++;if(!(index in state))state[index]={current:initial};return state[index];},useEffect(){},useCallback:fn=>fn};
 const {AviamentosView}=moduleLoader({react:hooks,'./aviamentos.css':{}})('../ui/src/components/AviamentosView.tsx');
 const render=()=>{cursor=0;return elements(AviamentosView({canEdit:true,onEditRestored(){},notify(){}}));};
 let nodes=render();
 let camera=nodes.find(n=>n.type==='input'&&n.props.capture==='environment');
 assert.ok(camera,'The camera action requests the rear camera of the phone');
 assert.ok(!camera.props.multiple,'Capture one photograph at a time');
 const gallery=nodes.find(n=>n.type==='input'&&n.props.type==='file'&&!n.props.capture);
 assert.equal(gallery.props.multiple,true);
 let opened=0;camera.props.ref.current={click(){opened++;}};
 nodes.find(n=>n.props.id==='av-take-photo-btn').props.onClick();assert.equal(opened,1);
 const captureTarget={files:[new File(['photo'],'camera.jpg',{type:'image/jpeg'})],value:'camera.jpg'};
 camera.props.onChange({target:captureTarget});assert.equal(captureTarget.value,'');
 nodes=render();assert.equal(nodes.filter(n=>n.type==='img').length,7);
 assert.ok(nodes.find(n=>n.type==='img'&&n.props.alt==='camera.jpg'));
 const originalCover=nodes.find(n=>n.props.className==='av-photo-tile'&&n.key==='saved-0');
 assert.ok(elements(originalCover).find(n=>n.props.className?.includes('av-is-cover')),'Capturing a photo retains the existing cover');
 const galleryTarget={files:[new File(['photo'],'gallery.png',{type:'image/png'})],value:'gallery.png'};
 gallery.props.onChange({target:galleryTarget});
 nodes=render();assert.equal(nodes.filter(n=>n.type==='img').length,8);
 assert.equal(nodes.find(n=>n.props.id==='av-take-photo-btn').props.disabled,true);
 camera=nodes.find(n=>n.type==='input'&&n.props.capture==='environment');
 camera.props.onChange({target:{files:[],value:''}});
 nodes=render();assert.equal(nodes.filter(n=>n.type==='img').length,8,'Cancelling capture preserves the draft');
});

test('deleting from the editor requires confirmation, retains the draft on failure, and closes it after success', async () => {
 const item={id:'av-editor-test',categoria:'Botão',nome:'Botão de teste',fotos:[],foto_capa_id:null,version:7};
 const state=[];let cursor=0,requests=0,fail=true;
 const hooks={...React,useState(initial){const index=cursor++;if(!(index in state))state[index]=initial===undefined?item:typeof initial==='function'?initial():initial;return[state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];},useRef:()=>({current:null}),useEffect(){},useCallback:fn=>fn};
 const fetch=async(url,options)=>{requests++;assert.equal(url,'/api/aviamentos?id=av-editor-test&version=7');assert.equal(options.method,'DELETE');return fail?Response.json({message:'Tente novamente'},{status:500}):Response.json({ok:true});};
 const {AviamentosView}=moduleLoader({react:hooks,'./aviamentos.css':{}},{fetch})('../ui/src/components/AviamentosView.tsx');
 const render=()=>{cursor=0;return elements(AviamentosView({canEdit:true,onEditRestored(){},notify(){}}));};
 const text=node=>Array.isArray(node)?node.map(text).join(''):node&&typeof node==='object'?text(node.props?.children):String(node??'');
 const button=(nodes,label)=>nodes.filter(node=>node.type==='button'&&text(node).trim()===label).at(-1);
 let nodes=render();
 nodes.find(node=>node.props.id==='av-nome').props.onChange({target:{value:'Rascunho preservado'}});
 nodes=render();button(nodes,'Excluir ficha').props.onClick();
 assert.equal(requests,0);nodes=render();button(nodes,'Cancelar').props.onClick();
 nodes=render();assert.equal(nodes.find(node=>node.props.id==='av-nome').props.value,'Rascunho preservado');
 button(nodes,'Excluir ficha').props.onClick();nodes=render();
 await button(nodes,'Confirmar exclusão').props.onClick();nodes=render();
 assert.equal(requests,1);assert.equal(nodes.find(node=>node.props.id==='av-nome').props.value,'Rascunho preservado');
 assert.ok(button(nodes,'Confirmar exclusão'));
 fail=false;await button(nodes,'Confirmar exclusão').props.onClick();nodes=render();
 assert.equal(requests,2);assert.ok(!nodes.find(node=>node.props.id==='av-nome'));
 assert.ok(!button(nodes,'Confirmar exclusão'));
});
