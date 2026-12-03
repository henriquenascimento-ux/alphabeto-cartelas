import test from 'node:test';import assert from 'node:assert/strict';import React from 'react';import{renderToStaticMarkup}from'react-dom/server';import{moduleLoader}from'./fluxo-test-helpers.mjs';
const view=moduleLoader({'./device-access.css':{}})('../ui/src/components/DeviceAccessPanel.tsx');
test('locked administration reveals no device list or rename/filter controls',()=>{
 const html=renderToStaticMarkup(React.createElement(view.DeviceAccessPanel,{canEdit:false,currentDeviceId:null,onRequestUnlock(){},onAuthExpired(){}}));assert.match(html,/Entrar na administração/);assert.doesNotMatch(html,/Buscar dispositivos|Renomear|Ativos agora/);
});
test('device rows identify this browser and unavailable metadata and escape supplied names',()=>{
 const item={id:'browser-a',name:'<img src=x onerror=alert(1)>',kind:'computer',browser:'Chrome 143',os:'Windows',model:'',mode:'installed',firstSeen:1700000000000,lastSeen:1700000100000,active:true};
 const html=renderToStaticMarkup(React.createElement(view.DeviceRows,{items:[item],currentDeviceId:'browser-a',activityAvailable:false,onRename(){}}));assert.match(html,/Este navegador/);assert.match(html,/Modelo não informado/);assert.match(html,/Sem atualização/);assert.match(html,/App instalado/);assert.doesNotMatch(html,/<img/);assert.match(html,/&lt;img/);assert.doesNotMatch(html,/Ativo agora/);
});
test('known session expiry clears private data even without polling and when a suspended page resumes',()=>{
 const {watchDeviceSessionExpiry}=moduleLoader()('../ui/src/utils/deviceSessionExpiry.ts');
 let now=1000,expire=0,next=0;const timers=new Map(),document=new EventTarget(),window=new EventTarget();Object.assign(window,{setTimeout:fn=>{timers.set(++next,fn);return next;},clearTimeout:id=>timers.delete(id)});
 let stop=watchDeviceSessionExpiry(2000,()=>expire++,{window,document,now:()=>now});assert.equal(expire,0);now=2001;for(const fn of [...timers.values()])fn();assert.equal(expire,1);document.dispatchEvent(new Event('visibilitychange'));assert.equal(expire,1);stop();
 now=1000;stop=watchDeviceSessionExpiry(2000,()=>expire++,{window,document,now:()=>now});now=3000;document.dispatchEvent(new Event('visibilitychange'));assert.equal(expire,2);stop();assert.equal(timers.size,0);
});
