const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../../extension/alpha-ficha');
const fixture = JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/ficha-generica.json'),'utf8'));
const aiFrames = JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/ai-text-frames.json'),'utf8'));
const catalog = JSON.parse(fs.readFileSync(path.join(root,'catalog.json'),'utf8'));
function data(){
 const f=path.join(root,'ficha-data.js');
 assert.ok(fs.existsSync(f),'Missing native/generic ficha importer');
 const Module=require('node:module');const m=new Module(f,module);m._compile(fs.readFileSync(f,'utf8'),f);return m.exports;
}
function host(extra={}){
 const ctx = vm.createContext({JSON:undefined, ...extra});
 const file=path.join(root,'jsx/host.jsx');
 function expand(p){return fs.readFileSync(p,'utf8').replace(/^\s*#include\s+["']([^"']+)["']\s*;?\s*$/mg,(_,inc)=>expand(path.resolve(path.dirname(p),inc)));}
 vm.runInContext(expand(file),ctx,{filename:'host.jsx'});
 return ctx;
}
const enc=o=>encodeURIComponent(JSON.stringify(o));
const base=()=>({format:'alphabeto-ficha',version:1,ficha:{code:'TESTE',type:'silk',colors:[{name:'Cor','reference':'17-4540',hex:'#1E93C8',tela:1,paletteTitle:'Cartela'}]}});

test('host serializes errors without native JSON instead of EvalScript error',()=>{
 const ctx=host({app:{documents:[]}});
 const raw=ctx.AlphaFichasV120 ? ctx.AlphaFichasV120.invoke('alphaReadSelection','') : ctx.alphaReadSelection();
 assert.match(JSON.parse(raw).error,/documento/);
});
test('generic uploaded JSON maps all actual fields and five exact colors',()=>{
 const r=data().normalize(fixture,catalog),f=r.ficha;
 assert.equal(f.code,'66395-1f-otubro');assert.equal(f.designer,'RAFAEL DOS SANTOS');
 assert.equal(f.patternMaker,'');assert.equal(f.fabric,'1/2 Malha');assert.equal(f.grade,'2-4-6-8-10-12');
 assert.equal(f.background,'pistach novo ver 27/28');assert.equal(f.production,'Silemar');
 assert.equal(f.point,'Redondo');assert.equal(f.angle,'67,5');assert.equal(f.lines,'19,5');
 assert.equal(f.printerId,'cores-reais');assert.equal(f.placement,'FRENTE');
 assert.deepEqual(f.colors.map(c=>c.hex),['#1E93C8','#B0B172','#FF8861','#7DB2C3','#3A414D']);
 assert.equal(f.imageData,fixture.imagens.peca_frente.data_uri);
 assert.equal(f.colors[0].reference,'17-4540');assert.ok(f.colors[0].paletteId);assert.ok(f.colors[0].itemIndex>=0);
});
test('AI text coordinates recover uploaded sheet without assuming textFrames order',()=>{
 const r=data().fromAi({...aiFrames,frames:[...aiFrames.frames].reverse()},catalog),f=r.ficha;
 assert.equal(f.code,'66395-1f-otubro');assert.equal(f.designer,'RAFAEL DOS SANTOS');
 assert.equal(f.patternMaker,'');assert.equal(f.fabric,'1/2 Malha');assert.equal(f.grade,'2-4-6-8-10-12');
 assert.equal(f.background,'pistach novo ver 27/28');assert.equal(f.production,'Silemar');
 assert.equal(f.point,'Redondo');assert.equal(f.angle,'67,5');assert.equal(f.lines,'19,5');
 assert.equal(f.printerId,'cores-reais');assert.equal(f.placement,'FRENTE');
 assert.deepEqual(f.colors.map(c=>[c.name,c.reference,c.hex,c.tela]),[
 ['Azul imperial','17-4540','#1E93C8',1],['Erva Doce','16-0532','#B0B172',2],
 ['Barranco','16-1362','#FF8861',3],['Esmeralda','16-5418','#7DB2C3',4],['Marinho','19-3919','#3A414D',5]]);
 assert.ok(r.warnings.length>0,'Legacy AI requires review notice');
});
test('native JSON roundtrip preserves known and unknown catalog colors',()=>{
 const doc=base();doc.ficha.colors[0].hex='#ABCDEF';doc.ficha.price='0';doc.ficha.observations='linha 1\nlinha 2';
 const f=data().normalize(doc,catalog).ficha;
 assert.equal(f.colors[0].hex,'#ABCDEF');assert.equal(f.price,'0');assert.equal(f.observations,'linha 1\nlinha 2');
});
test('unrecognized schema, bad version, invalid hex and >14 colors are not silently accepted',()=>{
 const D=data();assert.throws(()=>D.normalize({foo:1},catalog),/ficha|formato/i);
 const v=base();v.version=999;assert.throws(()=>D.normalize(v,catalog),/vers/i);
 const bad=base();bad.ficha.colors[0].hex='nothex';assert.throws(()=>D.normalize(bad,catalog),/cor|HEX/i);
 const big=base();big.ficha.colors=Array(15).fill(big.ficha.colors[0]);assert.throws(()=>D.normalize(big,catalog),/14/);
});
test('outlined or unrelated AI fails explicitly without inventing a reference',()=>{
 assert.throws(()=>data().fromAi({frames:[],filename:'66395.ai'},catalog),/texto|dados|contorno/i);
 assert.throws(()=>data().fromAi({frames:[{text:'hello',left:0,top:0,right:10,bottom:5}]},catalog),/ficha|identif|refer/i);
});
test('AI structured metadata roundtrip retains complementary fields',()=>{
 const doc=base();doc.ficha.colors[0].complement='GLITTER';doc.ficha.observations='OBS';
 const r=data().fromAi({embedded:doc,frames:[],warnings:[]},catalog);
 assert.equal(r.ficha.observations,'OBS');assert.equal(r.ficha.colors[0].complement,'GLITTER');
});
test('native JSON parser rejects executable expressions without executing them',()=>{
 const ctx=host({app:{documents:[]}});
 assert.ok(ctx.AlphaFichasV120,'Namespaced bridge missing');
 const raw=ctx.AlphaFichasV120.invoke('alphaCreateFicha',encodeURIComponent('(function(){evil=true;})()'));
 assert.match(JSON.parse(raw).error,/JSON|posi|inval/i);assert.equal(ctx.evil,undefined);
});
test('host reports unknown commands as a structured error',()=>{
 const ctx=host({app:{documents:[]}});assert.ok(ctx.AlphaFichasV120);
 assert.match(JSON.parse(ctx.AlphaFichasV120.invoke('saveAllDocuments','')).error,/comando/i);
});
test('legacy CEP 1.1 AI extracts multiple production fields sharing one text frame',()=>{
 const strings=['FICHA T\u00c9CNICA / SILK','REF. LEGACY01','LINHA JOB','TECIDO MALHA','LOCALIZA\u00c7\u00c3O FRENTE','COMBINA\u00c7\u00c3O A','FUNDO PISTACHE','DESENHISTA RAFAEL','MODELISTA ROSE','CORES DA FICHA','01  AZUL','17-4540  #1E93C8  Cartela Ver\u00e3o 15/16','PRODU\u00c7\u00c3O','GRADE  2-4-6     M\u00c1QUINA  MIMAKI','PRODU\u00c7\u00c3O  SILEMAR     FORNECEDOR  FABRIJET','PONTO  Redondo     \u00c2NGULO  67,5     LINHAS  19,5','OBSERVA\u00c7\u00d5ES  BOA'];
 const frames=strings.map((text,i)=>({text,left:24,right:330,top:i*20,bottom:i*20+10}));
 const r=data().fromAi({frames},catalog).ficha;
 assert.equal(r.code,'LEGACY01');assert.equal(r.grade,'2-4-6');assert.equal(r.machine,'MIMAKI');assert.equal(r.production,'SILEMAR');assert.equal(r.supplier,'FABRIJET');assert.equal(r.point,'Redondo');assert.equal(r.angle,'67,5');assert.equal(r.lines,'19,5');
});

