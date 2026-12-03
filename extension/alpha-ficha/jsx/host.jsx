/* ALPHABETO Fichas 1.2.1 - isolated ExtendScript namespace. */
var AlphaFichasV120 = (function () {
#include "json-compat.jsx"
/* ALPHABETO Illustrator bridge. Runs inside Illustrator via CEP evalScript. */
function alphaHexPart(value) {
  var n = Math.max(0, Math.min(255, Math.round(Number(value) || 0)));
  return ('0' + n.toString(16)).slice(-2).toUpperCase();
}
function alphaColorHex(color) {
  if (!color) return null;
  if (color.typename === 'SpotColor') return alphaColorHex(color.spot.color);
  if (color.typename === 'RGBColor') return '#' + alphaHexPart(color.red) + alphaHexPart(color.green) + alphaHexPart(color.blue);
  if (color.typename === 'GrayColor') {
    var gray = 255 * (1 - color.gray / 100);
    return '#' + alphaHexPart(gray) + alphaHexPart(gray) + alphaHexPart(gray);
  }
  if (color.typename === 'CMYKColor') {
    var k = (100 - color.black) / 100;
    return '#' + alphaHexPart(255 * (100 - color.cyan) / 100 * k) + alphaHexPart(255 * (100 - color.magenta) / 100 * k) + alphaHexPart(255 * (100 - color.yellow) / 100 * k);
  }
  return null;
}
function alphaReadSelection() {
  try {
    if (!app.documents.length) return AlphaJSON.stringify({ error: 'Abra um documento no Illustrator.' });
    var list = app.activeDocument.selection;
    if (!list || !list.length) return AlphaJSON.stringify({ error: 'Selecione objetos com preenchimento ou traço.' });
    var colors = [], seen = {};
    function scan(item, depth) {
      if (!item || depth > 8 || colors.length >= 200) return;
      try {
        if (item.filled) add(item.fillColor);
        if (item.stroked) add(item.strokeColor);
        if (item.typename === 'TextFrame') add(item.textRange.characterAttributes.fillColor);
      } catch (ignored) {}
      try {
        if (item.pageItems) for (var i = 0; i < item.pageItems.length; i++) scan(item.pageItems[i], depth + 1);
        if (item.pathItems) for (var j = 0; j < item.pathItems.length; j++) scan(item.pathItems[j], depth + 1);
      } catch (ignored2) {}
    }
    function add(color) { var hex = alphaColorHex(color); if (hex && !seen[hex]) { seen[hex] = true; colors.push(hex); } }
    for (var n = 0; n < list.length; n++) scan(list[n], 0);
    return AlphaJSON.stringify({ colors: colors });
  } catch (error) { return AlphaJSON.stringify({ error: String(error) }); }
}
function alphaRgb(hex) {
  var rgb = new RGBColor();
  rgb.red = parseInt(hex.substr(1, 2), 16) || 0;
  rgb.green = parseInt(hex.substr(3, 2), 16) || 0;
  rgb.blue = parseInt(hex.substr(5, 2), 16) || 0;
  return rgb;
}
function alphaDrawRect(doc, x, y, width, height, fillHex, strokeHex) {
  var rect = doc.pathItems.rectangle(y, x, width, height);
  rect.filled = Boolean(fillHex); if (fillHex) rect.fillColor = alphaRgb(fillHex);
  rect.stroked = Boolean(strokeHex); if (strokeHex) { rect.strokeColor = alphaRgb(strokeHex); rect.strokeWidth = 0.6; }
  return rect;
}
function alphaText(doc, value, x, y, size, bold, color) {
  var t = doc.textFrames.add();
  t.contents = String(value == null ? '' : value);
  t.position = [x, y];
  t.textRange.characterAttributes.size = size;
  t.textRange.characterAttributes.fillColor = alphaRgb(color || '#18202A');
  try { t.textRange.characterAttributes.textFont = app.textFonts.getByName(bold ? 'Arial-BoldMT' : 'ArialMT'); } catch (ignored) {}
  return t;
}
#include "layout.jsx"

var META_NAME = '__ALPHABETO_FICHA_V1__';
var tempFiles = {};
function alphaError(e) {
  return String(e && e.message || e) + (e && e.line ? ' | linha ' + e.line : '');
}
function alphaStoreFicha(doc, ficha) {
  var clean={},key;
  for(key in ficha)if(Object.prototype.hasOwnProperty.call(ficha,key) && key!=='imageData' && key!=='logoPath')clean[key]=ficha[key];
  clean.imageData=null;
  var old=doc.activeLayer,layer=doc.layers.add();layer.name=META_NAME;
  var text=layer.textFrames.add();text.name=META_NAME;text.contents=AlphaJSON.stringify({format:'alphabeto-ficha',version:1,ficha:clean});
  text.position=[0,0];text.textRange.characterAttributes.size=1;
  layer.printable=false;layer.visible=false;layer.locked=true;doc.activeLayer=old;
}
function alphaChooseFichaFile() {
  var filter = $.os.toLowerCase().indexOf('windows')>=0 ? 'Fichas ALPHABETO:*.ai;*.json' : function(f){return f instanceof Folder || /\.(ai|json)$/i.test(f.name);};
  var file=File.openDialog('Abrir ficha existente (.ai ou .json)',filter,false);
  if(!file)return AlphaJSON.stringify({cancelled:true});
  return AlphaJSON.stringify({path:file.fsName,name:file.name,isAi:/\.ai$/i.test(file.name)});
}
function alphaReadFichaJson(encoded) {
  var arg=AlphaJSON.parse(decodeURIComponent(encoded)),file=new File(arg.path);
  if(!/\.json$/i.test(file.name))throw Error('Escolha um arquivo .json.');
  if(!file.exists)throw Error('Arquivo JSON nao encontrado.');
  if(file.length>12000000)throw Error('Arquivo JSON maior que 12 MB.');
  file.encoding='UTF-8';if(!file.open('r'))throw Error('Nao foi possivel ler o JSON.');
  var content;try{content=file.read();}finally{file.close();}
  return AlphaJSON.stringify({document:AlphaJSON.parse(content)});
}
function alphaVisible(item) {
  var parent=item,guard=0;
  while(parent && guard++<30){
    try{if(parent.hidden || parent.typename==='Layer' && !parent.visible)return false;}catch(ignored){}
    try{parent=parent.parent;}catch(ignored2){break;}
    if(parent && parent.typename==='Document')break;
  }
  return true;
}
function alphaInside(b,rect) {
  return b && b.length===4 && b[2]>rect[0] && b[0]<rect[2] && b[1]>rect[3] && b[3]<rect[1];
}
function alphaCapturePreview(doc,board,warnings) {
  var chosen=null,bounds=null;
  try{var named=doc.groupItems.getByName('ALPHA_ARTWORK');if(alphaVisible(named) && alphaInside(named.visibleBounds,board))chosen=named;}catch(ignored){}
  if(!chosen){
    var collections=[doc.rasterItems,doc.placedItems],best=0;
    for(var ci=0;ci<collections.length;ci++)for(var ii=0;ii<collections[ci].length;ii++){
      var item=collections[ci][ii];
      try{
        var b=item.visibleBounds,area=(b[2]-b[0])*(b[1]-b[3]);
        // Ignore small logos and hidden items. This is only an optional preview.
        if(alphaVisible(item) && alphaInside(b,board) && area>best && area>2500){best=area;chosen=item;}
      }catch(ignored2){}
    }
  }
  if(!chosen)return '';
  try{
    bounds=chosen.visibleBounds;
    var file=new File(Folder.temp.fsName+'/alphabeto-ficha-120-'+new Date().getTime()+'-'+Math.floor(Math.random()*100000)+'.png');
    var options=new ImageCaptureOptions();options.resolution=144;options.antiAliasing=true;options.transparency=true;
    doc.imageCapture(file,bounds,options);
    if(!file.exists)return '';
    if(file.length>8000000){file.remove();warnings.push('Previa maior que 8 MB: anexe a imagem manualmente.');return '';}
    tempFiles[file.fsName]=true;
    warnings.push('Previa da arte recuperada por captura. Confira a imagem antes de exportar para o site.');
    return file.fsName;
  }catch(e){warnings.push('A imagem nao foi recuperada automaticamente: '+alphaError(e));return '';}
}
function alphaImportAi(encoded) {
  var arg=AlphaJSON.parse(decodeURIComponent(encoded)),file=new File(arg.path);
  if(!/\.ai$/i.test(file.name))throw Error('Escolha um arquivo .ai.');
  if(!file.exists)throw Error('Arquivo .ai nao encontrado.');
  var doc=null,i;
  for(i=0;i<app.documents.length;i++){
    try{if(app.documents[i].fullName.fsName===file.fsName){doc=app.documents[i];break;}}catch(ignored){}
  }
  if(!doc)doc=app.open(file);
  if(!doc)throw Error('O Illustrator nao conseguiu abrir este .ai.');
  doc.activate();
  var boardIndex=doc.artboards.getActiveArtboardIndex(),board=doc.artboards[boardIndex].artboardRect;
  var result={ok:true,filename:file.name,path:file.fsName,frames:[],warnings:[],embedded:null,artboard:boardIndex+1};
  if(doc.artboards.length>1)result.warnings.push('Documento com varias pranchetas: leitura da prancheta ativa '+(boardIndex+1)+'.');
  try{
    var metaLayer=doc.layers.getByName(META_NAME);
    if(boardIndex===0 && metaLayer.textFrames.length && metaLayer.textFrames[0].contents.length<1500000)result.embedded=AlphaJSON.parse(metaLayer.textFrames[0].contents);
  }catch(ignoredMeta){}
  var chars=0,limit=4000;
  for(i=0;i<doc.textFrames.length;i++){
    var t=doc.textFrames[i];
    if(t.name===META_NAME || !alphaVisible(t))continue;
    try{
      var b=t.geometricBounds;
      if(!alphaInside(b,board))continue;
      var contents=String(t.contents);
      chars+=contents.length;if(result.frames.length>=limit || chars>200000){result.warnings.push('Limite de leitura de textos atingido; confira campos ausentes.');break;}
      result.frames.push({text:contents,left:b[0]-board[0],top:board[1]-b[1],right:b[2]-board[0],bottom:board[1]-b[3]});
    }catch(ignoredText){}
  }
  result.previewPath=alphaCapturePreview(doc,board,result.warnings);
  return AlphaJSON.stringify(result);
}
function alphaCleanupTemp(encoded) {
  var arg=AlphaJSON.parse(decodeURIComponent(encoded));
  if(tempFiles[arg.path]){var file=new File(arg.path);if(file.exists)file.remove();delete tempFiles[arg.path];}
  return AlphaJSON.stringify({ok:true});
}
var commands={alphaReadSelection:alphaReadSelection,alphaCreateFicha:alphaCreateFicha,alphaChooseFichaFile:alphaChooseFichaFile,alphaReadFichaJson:alphaReadFichaJson,alphaImportAi:alphaImportAi,alphaCleanupTemp:alphaCleanupTemp};
return {version:'1.2.1',invoke:function(name,encoded){
  try{
    if(!Object.prototype.hasOwnProperty.call(commands,name))throw Error('Comando nao permitido: '+name);
    return commands[name](encoded);
  }catch(e){return AlphaJSON.stringify({error:alphaError(e)});}
}};
}());


