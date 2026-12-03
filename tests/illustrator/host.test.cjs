const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
const root=path.resolve(__dirname,'../../extension/alpha-ficha');const sourceFrames=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/ai-text-frames.json'),'utf8')).frames;
const dataFile=path.join(root,'ficha-data.js');const Module=require('node:module');const dataModule=new Module(dataFile,module);dataModule._compile(fs.readFileSync(dataFile,'utf8'),dataFile);const Data=dataModule.exports;
function load(extra){
 const f=path.join(root,'jsx/host.jsx');function expand(p){return fs.readFileSync(p,'utf8').replace(/^\s*#include\s+["']([^"']+)["']\s*;?\s*$/mg,(_,inc)=>expand(path.resolve(path.dirname(p),inc)));}
 const ctx=vm.createContext({JSON:undefined, ...extra});vm.runInContext(expand(f),ctx);return ctx;
}
function list(values=[]){values.getByName=function(name){const v=this.find(x=>x.name===name);if(!v)throw Error('Not found');return v;};return values;}
function documentMock(){
 const doc={typename:'Document',name:'test.ai',pathItems:list(),textFrames:list(),layers:list(),placedItems:list(),rasterItems:list(),groupItems:list(),selection:[],calls:[]};
 doc.artboards=list([{artboardRect:[0,841.89,595.28,0]}]);doc.artboards.getActiveArtboardIndex=()=>0;
 doc.activate=()=>doc.calls.push('activate');doc.save=()=>{throw Error('Import must not save original');};doc.close=()=>{throw Error('Import must not close original');};
 doc.pathItems.rectangle=(y,x,w,h)=>{const r={typename:'PathItem',x,y,width:w,height:h,parent:doc};doc.pathItems.push(r);return r;};
 const textFactory=(layer)=>{const t={typename:'TextFrame',name:'',contents:'',position:[0,0],textRange:{characterAttributes:{}},parent:layer||doc};doc.textFrames.push(t);if(layer)layer.textFrames.push(t);return t;};
 doc.textFrames.add=()=>textFactory(null);
 doc.layers.add=()=>{const l={typename:'Layer',parent:doc,name:'',visible:true,locked:false,textFrames:list()};l.textFrames.add=()=>textFactory(l);doc.layers.push(l);return l;};
 doc.activeLayer=doc.layers.add();
 doc.placedItems.add=()=>{const item={typename:'PlacedItem',width:139,height:42,parent:doc,embed:()=>{}};doc.placedItems.push(item);return item;};
 doc.imageCapture=()=>{throw Error('capture unavailable in test');};
 return doc;
}
function env(doc,options={}){
 const app={documents:list(doc?[doc]:[]),activeDocument:doc,textFonts:{getByName:n=>({name:n})}};
 app.documents.add=(space,w,h)=>{const d=documentMock();app.documents.push(d);app.activeDocument=d;return d;};
 app.open=f=>{options.opens=(options.opens||0)+1;return doc;};
 const files={};
 function File(p){this.fsName=String(p);this.name=String(p).split('/').pop();this.exists=options.missing?false:true;this.length=100;this.open=()=>true;this.read=()=>options.json||'';this.close=()=>{};this.remove=()=>{throw Error('No unrelated deletion');};files[p]=this;}
 File.openDialog=()=>null;
 return {app,File,Folder:function(){},$: {os:'Windows 10'},RGBColor:function(){},DocumentColorSpace:{RGB:'RGB'},ElementPlacement:{PLACEATEND:'end'},ImageCaptureOptions:function(){}};
}
const ficha={code:"D'AGUA-01",type:'silk',colors:[{name:'Azul',reference:'17-4540',hex:'#1E93C8',tela:1,complement:'teste'}],logoPath:'/assets/logo.svg',grade:'2-4-6'};
const invoke=(ctx,name,p)=>JSON.parse(ctx.AlphaFichasV120.invoke(name,encodeURIComponent(JSON.stringify(p))));
test('creates A4 with no native JSON, no extra white logo rectangle, and hidden recoverable metadata',()=>{
 const e=env(null),ctx=load(e),r=invoke(ctx,'alphaCreateFicha',ficha);assert.equal(r.ok,true,r.error);assert.equal(e.app.documents.length,1);
 const doc=e.app.activeDocument;
 assert.equal(doc.pathItems.filter(x=>x.x===24&&x.y===819&&x.width===118).length,0);
 assert.ok(Math.abs(doc.placedItems[0].width-34*2.834667)<0.01);assert.ok(Math.abs(doc.placedItems[0].height-34*2.834667*42/139)<0.01);
 assert.ok(doc.textFrames.some(x=>x.contents==='CORES DA ESTAMPA'));
 assert.ok(doc.textFrames.some(x=>x.contents==='ARTE / PEÇA'));
 assert.ok(doc.textFrames.some(x=>x.contents==='CLOSE ESTAMPA'));
 assert.ok(doc.textFrames.some(x=>x.contents==='IDENTIFICAÇÃO DO PRODUTO'));
 assert.ok(doc.textFrames.some(x=>x.contents==='OBSERVAÇÕES:'));
 assert.ok(doc.pathItems.some(x=>Math.abs(x.x-136*2.834667)<0.01 && Math.abs(x.width-64*2.834667)<0.01));
 const meta=doc.layers.getByName('__ALPHABETO_FICHA_V1__');assert.equal(meta.visible,false);assert.equal(meta.locked,true);assert.equal(meta.printable,false);
 const stored=JSON.parse(meta.textFrames[0].contents);assert.equal(stored.ficha.code,ficha.code);assert.equal(stored.ficha.colors[0].complement,'teste');assert.equal(stored.ficha.logoPath,undefined);
});
test('sublimation follows the Site card order and two-column swatches',()=>{
 const e=env(null),ctx=load(e),colors=Array.from({length:4},(_,i)=>({name:'Cor '+i,reference:'17-4540',hex:'#1E93C8',tela:i+1}));
 const r=invoke(ctx,'alphaCreateFicha',{code:'SUB-01',type:'sublimation',colors});assert.equal(r.ok,true,r.error);
 const doc=e.app.activeDocument,labels=doc.textFrames.map(x=>x.contents);
 assert.ok(labels.includes('REFERÊNCIA / ITEM'));assert.ok(labels.includes('FOTOS DA ESTAMPA'));assert.ok(labels.includes('CORES DA ESTAMPA'));
 assert.ok(!labels.includes('ARTE / PEÇA'));assert.ok(!labels.includes('IDENTIFICAÇÃO DO PRODUTO'));
 const colorLabels=doc.textFrames.filter(x=>/^Cor [0-3]$/.test(x.contents));assert.equal(colorLabels.length,4);
 assert.ok(Math.abs(colorLabels[0].position[1]-colorLabels[1].position[1])<0.01,'first two colors share a row');
 assert.ok(colorLabels[0].position[0]<colorLabels[1].position[0],'second color is in right column');
});
test('native import scans existing document without save/close/open and matches the actual AI text fixture',()=>{
 const doc=documentMock();doc.fullName={fsName:'/files/example.ai'};
 doc.textFrames=list(sourceFrames.map(f=>({typename:'TextFrame',name:'',contents:f.text,geometricBounds:[f.left,841.89-f.top,f.right,841.89-f.bottom],parent:doc})));
 const options={},e=env(doc,options),ctx=load(e),r=invoke(ctx,'alphaImportAi',{path:'/files/example.ai'});
 assert.equal(r.ok,true,r.error);assert.equal(r.frames.length,sourceFrames.length);assert.equal(options.opens||0,0);
 const imported=Data.fromAi(r,{});assert.equal(imported.ficha.code,'66395-1f-otubro');assert.equal(imported.ficha.colors.length,5);assert.deepEqual(doc.calls,['activate']);
});
test('AI missing file or wrong extension does not call app.open',()=>{
 const options={missing:true},e=env(documentMock(),options),ctx=load(e);
 assert.match(invoke(ctx,'alphaImportAi',{path:'/missing.ai'}).error,/encontrado/);
 assert.match(invoke(ctx,'alphaImportAi',{path:'/bad.jsx'}).error,/\.ai/);assert.equal(options.opens||0,0);
});
test('JSON codec reads BOM, unicode, escapes, null, booleans, exponents and rejects invalid or polluted JSON',()=>{
 const actual={format:'alphabeto-ficha',version:1,text:"\u00c7\u00c3O \"a\" \\ \n",yes:true,no:false,z:null,a:[1,-3,1.2e4]};
 const options={json:'\uFEFF'+JSON.stringify(actual)},ctx=load(env(null,options));
 assert.deepEqual(invoke(ctx,'alphaReadFichaJson',{path:'/f.json'}).document,actual);
 for(const s of ['[1,]','{"a":1,}','01','{"a":1}x','{"__proto__":{"x":true}}','{"a": Infinity}']){options.json=s;assert.ok(invoke(ctx,'alphaReadFichaJson',{path:'/f.json'}).error,s);}
});
test('native file chooser cancellation returns without opening files',()=>{const opts={},ctx=load(env(documentMock(),opts));const r=invoke(ctx,'alphaChooseFichaFile',{});assert.equal(r.cancelled,true);assert.equal(opts.opens||0,0);});
test('invalid data does not create an empty Illustrator document',()=>{const e=env(null),ctx=load(e);const r=invoke(ctx,'alphaCreateFicha',{code:'A',colors:[{hex:'bad'}]});assert.ok(r.error);assert.equal(e.app.documents.length,0);});
test('PNG fallback keeps official logo when SVG placement is unavailable',()=>{
 const e=env(null);const add=e.app.documents.add;
 e.app.documents.add=(...a)=>{const d=add(...a),make=d.placedItems.add;d.placedItems.add=()=>{const item=make();Object.defineProperty(item,'file',{set(v){if(/\.svg$/i.test(v.name))throw Error('SVG unavailable');this.loaded=v.name;}});item.remove=()=>{};return item;};return d;};
 const r=invoke(load(e),'alphaCreateFicha',ficha);assert.equal(r.ok,true);assert.ok(e.app.activeDocument.placedItems.some(i=>i.loaded==='logo.png'),'The supplied logo must be retained using transparent PNG fallback');
});
test('metadata from original sheet is not misapplied to a different active artboard',()=>{
 const doc=documentMock();doc.fullName={fsName:'/files/multiple.ai'};doc.artboards.push({artboardRect:[700,841.89,1295,0]});doc.artboards.getActiveArtboardIndex=()=>1;
 const meta=doc.layers.add();meta.name='__ALPHABETO_FICHA_V1__';meta.visible=false;meta.textFrames.push({contents:JSON.stringify({format:'alphabeto-ficha',version:1,ficha})});
 const r=invoke(load(env(doc)),'alphaImportAi',{path:'/files/multiple.ai'});
 assert.equal(r.embedded,null,'Original first-board metadata must not replace another board');assert.equal(r.artboard,2);
});

