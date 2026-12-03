import test from 'node:test';import assert from 'node:assert/strict';import{moduleLoader}from './fluxo-test-helpers.mjs';
const presence=moduleLoader({}, {AbortController})('../ui/src/utils/devicePresence.ts');
const ua='Mozilla/5.0 (Linux; Android 13; K) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36';
test('device descriptions distinguish browser families, mobile models and iPad desktop agents',()=>{
 const{parseDeviceInfo}=presence;assert.deepEqual({...parseDeviceInfo(ua,{model:'SM-S911B',mobile:true})},{kind:'phone',os:'Android',browser:'Chrome 143',model:'SM-S911B',mode:'browser'});
 assert.equal(parseDeviceInfo(ua+' EdgA/143.1').browser,'Edge 143');assert.equal(parseDeviceInfo(ua.replace('Chrome/143.0.0.0','SamsungBrowser/28.0 Chrome/143.0.0.0')).browser,'Samsung Internet 28');
 assert.equal(parseDeviceInfo('Mozilla/5.0 (Macintosh; Intel Mac OS X) Version/18.0 Safari/605.1',{},5).kind,'tablet');assert.equal(parseDeviceInfo('Mozilla/5.0 (Windows NT 10.0) Chrome/143.0 Safari/537.36').os,'Windows');assert.equal(parseDeviceInfo('Unknown').model,'');
});
test('credentials stay stable across repeated reads and blocked storage',()=>{
 const{getDeviceCredentials}=presence,values=new Map(),storage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};const first=getDeviceCredentials(storage,crypto);assert.deepEqual(getDeviceCredentials(storage,crypto),first);assert.match(first.token,/^[a-f0-9]{64}$/);assert.match(first.id,/^[a-f0-9-]{36}$/);
 const blocked={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}};assert.deepEqual(getDeviceCredentials(blocked,crypto),getDeviceCredentials(blocked,crypto));
});
test('visible pages send presence; denied hints fall back; hidden pages pause and cleanup stops requests',async()=>{
 const document=Object.assign(new EventTarget(),{hidden:false}),window=new EventTarget();let nextId=0;const intervals=new Map(),timeouts=new Map(),requests=[];
 Object.assign(window,{crypto,matchMedia:()=>({matches:false}),setInterval:fn=>{const id=++nextId;intervals.set(id,fn);return id;},clearInterval:id=>intervals.delete(id),setTimeout:fn=>{const id=++nextId;timeouts.set(id,fn);return id;},clearTimeout:id=>timeouts.delete(id)});
 const values=new Map(),storage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};
 const stop=presence.startDevicePresence({window,document,storage,navigator:{userAgent:ua,userAgentData:{getHighEntropyValues:async()=>{throw Error('denied');}}},fetch:async(url,init)=>{requests.push(JSON.parse(init.body));return new Response('{}',{status:202});}});
 await new Promise(setImmediate);assert.equal(requests.length,1);assert.equal(requests[0].model,'');for(const fn of intervals.values())fn();await new Promise(setImmediate);assert.equal(requests.length,2);assert.equal(requests[0].id,requests[1].id);
 document.hidden=true;document.dispatchEvent(new Event('visibilitychange'));assert.equal(intervals.size,0);document.hidden=false;document.dispatchEvent(new Event('visibilitychange'));await new Promise(setImmediate);assert.equal(requests.length,3);
 stop();assert.equal(intervals.size,0);assert.equal(timeouts.size,0);document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('online'));await new Promise(setImmediate);assert.equal(requests.length,3);
});
test('simultaneous first tabs acquire one identity before sending their first presence',async()=>{
 const values=new Map(),requests=[],timers=new Map();let id=0,tail=Promise.resolve();
 const locks={request(_key,callback){const result=tail.then(callback);tail=result.catch(()=>{});return result;}};
 const makeWindow=()=>Object.assign(new EventTarget(),{crypto,matchMedia:()=>({matches:false}),setInterval:()=>++id,clearInterval(){},setTimeout:fn=>{timers.set(++id,fn);return id;},clearTimeout:key=>timers.delete(key)});
 let beginSecond, started=false;
 const storage={getItem(key){const snapshot=values.get(key)||null;if(!started){started=true;beginSecond();}return snapshot;},setItem:(key,value)=>values.set(key,value)};
 const first=moduleLoader({}, {AbortController})('../ui/src/utils/devicePresence.ts'),second=moduleLoader({}, {AbortController})('../ui/src/utils/devicePresence.ts');
 const env=()=>({window:makeWindow(),document:Object.assign(new EventTarget(),{hidden:false}),storage,navigator:{locks,userAgent:ua},fetch:async(_url,init)=>{requests.push(JSON.parse(init.body));return new Response('{}');}});
 let stopB;beginSecond=()=>{stopB=second.startDevicePresence(env());};const stopA=first.startDevicePresence(env());await new Promise(setImmediate);
 assert.equal(requests.length,2);assert.equal(requests[0].id,requests[1].id);assert.equal(requests[0].token,requests[1].token);stopA();stopB();
});
