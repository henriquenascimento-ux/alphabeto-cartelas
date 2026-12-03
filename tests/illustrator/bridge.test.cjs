const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const root=path.resolve(__dirname,'../../extension/alpha-ficha');
function B(){const f=path.join(root,'bridge.js');assert.ok(fs.existsSync(f),'Missing recoverable CEP bridge');const Module=require('node:module');const m=new Module(f,module);m._compile(fs.readFileSync(f,'utf8'),f);return m.exports;}
test('bridge surfaces native EvalScript and bootstrap errors verbatim',()=>{
 const b=B();assert.throws(()=>b.parseReply('EvalScript error.'),/ExtendScript/);
 assert.throws(()=>b.parseReply('ALPHA_HOST_ERROR:'+encodeURIComponent('Missing host.jsx line 2')),/Missing host.jsx line 2/);
 assert.throws(()=>b.parseReply('undefined'),/vazia|invalida|inv\u00e1lida/i);
 assert.throws(()=>b.parseReply('null'),/vazia|invalida|inv\u00e1lida/i);
 assert.deepEqual(b.parseReply('{"error":"Native error 123"}'),{error:'Native error 123'});
});
test('bridge bootstraps host exactly once and safely encodes apostrophes and unicode',()=>{
 const pathValue="C:/Users/Joao d'Alfa/extensao/host.jsx",payload={code:"CAMISA d'agua \u00e7 \\ \n",colors:[]};
 let loads=0,got;
 const ctx={File:function(f){this.path=f;this.exists=true;},decodeURIComponent,encodeURIComponent};
 ctx.$={evalFile:f=>{assert.equal(f.path,pathValue);loads++;ctx.AlphaFichasV120={version:'1.2.1',invoke:(name,arg)=>{got={name,arg};return '{"ok":true}';}}}};
 vm.createContext(ctx);const script=B().buildScript('alphaCreateFicha',payload,pathValue);
 assert.equal(vm.runInContext(script,ctx),'{"ok":true}');vm.runInContext(script,ctx);
 assert.equal(loads,1);assert.equal(got.name,'alphaCreateFicha');assert.deepEqual(JSON.parse(decodeURIComponent(got.arg)),payload);
});
test('bridge rejects injected command names',()=>{assert.throws(()=>B().buildScript("foo();evil()",{},'x'),/comando/i);});


