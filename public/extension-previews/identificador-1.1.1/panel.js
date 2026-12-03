(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var host = typeof CSInterface === 'function' ? new CSInterface() : null;
  var catalog = window.ALPHA_CATALOG, profileId = 'cores-digitais', entries = [], results = [];
  var previewImage = null, watchTimer = null, watchBusy = false, lastForeground = '';

  function status(message, error) { $('status').textContent = message; $('status').className = error ? 'error' : ''; }
  function validHex(hex) { return /^#[0-9A-Fa-f]{6}$/.test(hex || ''); }
  function normalize(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function rgb(hex) { return [1, 3, 5].map(function (at) { return parseInt(hex.substr(at, 2), 16); }); }
  function asHex(values) { return '#' + values.map(function (value) { return ('0' + Math.max(0, Math.min(255, Math.round(value))).toString(16)).slice(-2); }).join('').toUpperCase(); }
  function lab(hex) {
    var v = rgb(hex).map(function (x) { x /= 255; return x > .04045 ? Math.pow((x + .055) / 1.055, 2.4) : x / 12.92; });
    var xyz = [(v[0]*.4124+v[1]*.3576+v[2]*.1805)/.95047,(v[0]*.2126+v[1]*.7152+v[2]*.0722),(v[0]*.0193+v[1]*.1192+v[2]*.9505)/1.08883].map(function (x) { return x > .008856 ? Math.cbrt(x) : 7.787*x+16/116; });
    return [116*xyz[1]-16,500*(xyz[0]-xyz[1]),200*(xyz[1]-xyz[2])];
  }
  function swatch(hex) { var span = document.createElement('span'); span.className = 'swatch'; span.style.backgroundColor = hex; return span; }
  function paletteYear(title) { var match=String(title||'').match(/(?:Verão|Inverno)\s+(20\d{2}|\d{2})(?:\/\d{2})?\b/i)||String(title||'').match(/\b(20\d{2})\b/);if(!match)return 0;var year=Number(match[1]);return year<100?2000+year:year; }
  function buildEntries() {
    var profile = catalog.printerProfiles.find(function (item) { return item.id === profileId; }) || {};
    var overrides = profile.overrides || profile.hexes || {};
    entries = [];
    catalog.palettes.forEach(function (palette) { palette.items.forEach(function (item, index) {
      var sample = Array.isArray(item) ? { name:item[0],reference:item[1],hex:item[2],realHex:item[5] } : item;
      var match = String(sample.reference || sample.name || '').match(/(?:^|\D)(\d{2})-?(\d{4})(?:\D|$)/);
      var tpg = match && catalog.tpg && catalog.tpg[match[1]+'-'+match[2]];
      var base = profileId === 'cores-reais' ? (sample.profiles && sample.profiles.real && sample.profiles.real.hex || sample.realHex || tpg || sample.hex) : (sample.profiles && sample.profiles.digital && sample.profiles.digital.hex || sample.hex);
      var hex = overrides[palette.id+':'+index] || base;
      if (!validHex(hex)) hex = '#000000';
      entries.push({ name:sample.name || 'Sem nome',reference:sample.reference || '',hex:hex.toUpperCase(),paletteTitle:palette.title,paletteId:palette.id,index:index,year:paletteYear(palette.title) });
    }); });
    if(results.length){results=results.map(function(item){var match=closest(item.sourceHex);return match?{sample:match.sample,sourceHex:item.sourceHex,sourceName:item.sourceName,similarity:match.similarity}:item;});}
    $('catalog-count').textContent = entries.length + ' amostras';
    renderSamples(); renderResults();
  }
  function closest(hex, excluded) {
    var target = lab(hex), best = null, bestScore = Infinity, bestDistance = Infinity;
    entries.forEach(function (entry) {
      if (excluded && excluded[entry.paletteId+':'+entry.index]) return;
      var point = lab(entry.hex), distance = Math.sqrt(point.reduce(function (sum, value, i) { return sum + Math.pow(value-target[i],2); },0));
      var score = distance + (entry.year >= 2019 ? 0 : 5);
      if (score < bestScore) { best = entry; bestScore = score; bestDistance = distance; }
    });
    return best ? { sample:best, similarity:Math.max(0,Math.min(100,Math.round(100-bestDistance*2))) } : null;
  }
  function copyHex(hex) {
    function legacy() { var input=document.createElement('textarea');input.value=hex;document.body.appendChild(input);input.select();document.execCommand('copy');input.remove();status(hex+' copiado.'); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(hex).then(function(){status(hex+' copiado.');},legacy);
    else legacy();
  }
  function sampleRow(sample, note, resultRow) {
    var row=document.createElement('div');row.className=resultRow?'result':'sample';row.appendChild(swatch(sample.hex));
    var meta=document.createElement('div');meta.className='meta';var title=document.createElement('strong');title.textContent=sample.name+' · '+(sample.reference||'S/ REF');meta.appendChild(title);
    var line=document.createElement('small');line.textContent=sample.paletteTitle+' · '+sample.hex+(note?' · '+note:'');meta.appendChild(line);row.appendChild(meta);
    var button=document.createElement('button');button.type='button';button.textContent='Copiar HEX';button.addEventListener('click',function(){copyHex(sample.hex);});row.appendChild(button);return row;
  }
  function renderSamples() {
    var query=normalize($('sample-search').value.trim()),list=$('sample-list'),count=0;list.textContent='';
    entries.forEach(function (entry) { if(count>=80)return;if(query&&normalize(entry.name+' '+entry.reference+' '+entry.paletteTitle+' '+entry.hex).indexOf(query)<0)return;list.appendChild(sampleRow(entry));count++; });
    if(!count)list.textContent='Nenhuma amostra encontrada.';
  }
  function renderResults() {
    var list=$('results');list.textContent='';results.forEach(function(item){list.appendChild(sampleRow(item.sample,(item.sourceName?item.sourceName+' · ':'')+'origem '+item.sourceHex+' · '+item.similarity+'%',true));});
    $('results-panel').classList.toggle('hidden',!results.length);
  }
  function identifyColors(samples, preserveDuplicates) {
    var excluded={},next=[];
    samples.forEach(function(item) { if(!validHex(item.hex))return;var found=closest(item.hex,preserveDuplicates?null:excluded);if(!found)return;
      excluded[found.sample.paletteId+':'+found.sample.index]=true;
      next.push({sample:found.sample,sourceHex:item.hex.toUpperCase(),sourceName:item.name||'',similarity:found.similarity});
    });
    results=next;renderResults();status(next.length ? next.length+' cores identificadas.' : 'Nenhuma cor foi identificada.',!next.length);
  }
  function addManual(hex,name) {
    var found=closest(hex);if(!found)return status('Catálogo indisponível.',true);
    results.unshift({sample:found.sample,sourceHex:hex.toUpperCase(),sourceName:name||'Conta-gotas',similarity:found.similarity});
    if(results.length>100)results.length=100;renderResults();status('Cor '+hex+' identificada como '+found.sample.name+'.');
  }
  function setPreview(src,source,onReady) {
    previewImage=new Image();previewImage.onload=function(){$('preview-image').src=src;$('preview-panel').classList.remove('hidden');$('preview-source').textContent=source||'';if(onReady)onReady();};
    previewImage.onerror=function(){status('Não foi possível mostrar a prévia da imagem.',true);};previewImage.src=src;
  }
  function imageColors(image,count) {
    var scale=Math.min(1,220/Math.max(image.naturalWidth||1,image.naturalHeight||1)),width=Math.max(1,Math.round(image.naturalWidth*scale)),height=Math.max(1,Math.round(image.naturalHeight*scale));
    var canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;var context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0,width,height);
    var pixels=context.getImageData(0,0,width,height).data,total=width*height,step=Math.max(1,Math.floor(total/48000)),buckets=new Map();
    for(var i=0;i<total;i+=step){var at=i*4,a=pixels[at+3]/255;if(a<.08)continue;var color=[0,1,2].map(function(c){return Math.round(pixels[at+c]*a+255*(1-a));});var key=((color[0]>>4)<<8)|((color[1]>>4)<<4)|(color[2]>>4);var b=buckets.get(key)||{r:0,g:0,b:0,weight:0};b.r+=color[0];b.g+=color[1];b.b+=color[2];b.weight++;buckets.set(key,b);}
    var candidates=Array.from(buckets.values()).map(function(b){return{r:b.r/b.weight,g:b.g/b.weight,b:b.b/b.weight,weight:b.weight};}).sort(function(a,b){return b.weight-a.weight;}).slice(0,512);
    if(!candidates.length)return[];var target=Math.min(Math.max(1,count),candidates.length),centers=[Object.assign({},candidates[0])];
    function distance(a,b){return Math.pow(a.r-b.r,2)+Math.pow(a.g-b.g,2)+Math.pow(a.b-b.b,2);}
    while(centers.length<target){var next=null,maxScore=-1;candidates.forEach(function(c){var min=Math.min.apply(null,centers.map(function(center){return distance(c,center);}));var score=Math.log2(c.weight+1)*min;if(score>maxScore){maxScore=score;next=c;}});if(!next||centers.some(function(c){return distance(c,next)<2;}))break;centers.push(Object.assign({},next));}
    for(var iteration=0;iteration<4;iteration++){var groups=centers.map(function(){return{r:0,g:0,b:0,weight:0};});candidates.forEach(function(c){var index=0,best=Infinity;centers.forEach(function(center,i){var d=distance(c,center);if(d<best){best=d;index=i;}});groups[index].r+=c.r*c.weight;groups[index].g+=c.g*c.weight;groups[index].b+=c.b*c.weight;groups[index].weight+=c.weight;});groups.forEach(function(g,i){if(g.weight){centers[i]={r:g.r/g.weight,g:g.g/g.weight,b:g.b/g.weight,weight:g.weight};}});}
    return centers.sort(function(a,b){return b.weight-a.weight;}).map(function(c){return{hex:asHex([c.r,c.g,c.b])};});
  }
  function suggestFromPreview() {
    if(!previewImage||!previewImage.complete)return status('Abra uma imagem primeiro.',true);
    var count=Math.max(1,Math.min(24,parseInt($('suggestion-count').value,10)||8));$('suggestion-count').value=count;
    identifyColors(imageColors(previewImage,count),false);
  }
  function evaluate(name,encoded,callback) {
    if(!host)return status('Abra a extensão dentro do Photoshop.',true);
    var source=name+'('+(encoded==null?'':"'"+encodeURIComponent(encoded).replace(/'/g,'%27')+"'")+')';
    host.evalScript(source,function(raw){try{callback(JSON.parse(raw));}catch(error){status('O Photoshop não retornou uma resposta válida.',true);}});
  }
  function readLocal(path,mime) {
    try { var fs=(window.require||require)('fs');return 'data:'+mime+';base64,'+fs.readFileSync(path).toString('base64'); }
    catch(first){var result=window.cep.fs.readFile(path,cep.encoding.Base64);if(result.err)throw Error('Não foi possível ler a imagem exportada.');return 'data:'+mime+';base64,'+result.data;}
  }
  function deleteTemp(path) { try { var fs=(window.require||require)('fs');fs.unlinkSync(path); } catch(first) { try { window.cep.fs.deleteFile(path); } catch(ignored) {} } }
  async function loadFile(file) {
    if(!file)return;status('Lendo '+file.name+'…');
    try{var result=await window.AlphaPsdReader(file);setPreview(result.src,file.name,result.isPsd?null:suggestFromPreview);
      if(result.isPsd){if(!result.spotColors.length)return status('Este PSD não contém canais spot. Use uma imagem comum ou a imagem aberta no Photoshop.',true);identifyColors(result.spotColors.map(function(c){return{name:c.name,hex:c.hex};}),true);}
    }catch(error){status(error.message||'Não foi possível abrir o arquivo.',true);}
  }
  async function loadSavedPsd(path) {
    var fs=(window.require||require)('fs'),bytes=fs.readFileSync(path),name=path.split(/[\\/]/).pop();
    var file=typeof File==='function'?new File([bytes],name,{type:'image/vnd.adobe.photoshop'}):new Blob([bytes],{type:'image/vnd.adobe.photoshop'});
    if(!file.name)file.name=name;return window.AlphaPsdReader(file);
  }
  function identifyOpen() {
    var root=host&&host.getSystemPath(SystemPath.USER_DATA);if(!root)return status('Não foi possível acessar os arquivos temporários do Photoshop.',true);
    var temp=root.replace(/\\/g,'/')+'/alpha-photoshop-preview-'+Date.now()+'.png';status('Analisando a imagem aberta…');
    evaluate('alphaPsInspectDocument',temp,async function(reply){if(reply.error)return status(reply.error,true);
      var imageSrc=null,psd=null;
      try{if(reply.previewPath){imageSrc=readLocal(reply.previewPath,'image/png');deleteTemp(reply.previewPath);}
        if(/\.psd$/i.test(reply.sourcePath||'')&&!(reply.spots&&reply.spots.length)){psd=await loadSavedPsd(reply.sourcePath);if(!imageSrc)imageSrc=psd.src;}}
      catch(error){status('A prévia não pôde ser lida: '+error.message,true);}
      var spots=(reply.spots&&reply.spots.length?reply.spots:psd&&psd.spotColors)||[];
      if(imageSrc)setPreview(imageSrc,reply.name,spots.length?null:suggestFromPreview);
      if(spots.length){identifyColors(spots.map(function(c){return{name:c.name,hex:c.hex};}),true);status(spots.length+' canais spot do documento identificados.');}
      else if(!imageSrc) status('Não consegui gerar a prévia deste documento. '+(reply.previewError||''),true);
    });
  }
  function readForeground(add,force) {
    evaluate('alphaPsForeground',null,function(reply){watchBusy=false;if(reply.error)return status(reply.error,true);var hex=reply.hex;if(!validHex(hex))return;
      $('foreground').classList.remove('hidden');$('foreground-swatch').style.backgroundColor=hex;$('foreground-hex').textContent=hex;
      if(add&&(force||hex!==lastForeground))addManual(hex,'Conta-gotas do Photoshop');lastForeground=hex;
    });
  }
  function toggleWatch() {
    if(watchTimer){clearInterval(watchTimer);watchTimer=null;$('watch-eyedropper').textContent='Acompanhar: desligado';return status('Acompanhamento do conta-gotas pausado.');}
    lastForeground='';readForeground(false);watchTimer=setInterval(function(){if(!watchBusy){watchBusy=true;readForeground(true);}},1200);
    $('watch-eyedropper').textContent='Acompanhar: ligado';status('Clique nas cores com o conta-gotas do Photoshop (I).');
  }
  function samplePreview(event) {
    if(!previewImage||!previewImage.complete)return;
    var rect=$('preview-image').getBoundingClientRect(),x=Math.min(previewImage.naturalWidth-1,Math.max(0,Math.floor((event.clientX-rect.left)/rect.width*previewImage.naturalWidth))),y=Math.min(previewImage.naturalHeight-1,Math.max(0,Math.floor((event.clientY-rect.top)/rect.height*previewImage.naturalHeight)));
    var canvas=document.createElement('canvas');canvas.width=previewImage.naturalWidth;canvas.height=previewImage.naturalHeight;var ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(previewImage,0,0);var pixel=ctx.getImageData(x,y,1,1).data;addManual(asHex([pixel[0],pixel[1],pixel[2]]),'Conta-gotas na prévia');
  }
  function init() {
    if(!catalog||!Array.isArray(catalog.palettes))return status('Catálogo local indisponível.',true);
    catalog.printerProfiles.forEach(function(profile){var option=document.createElement('option');option.value=profile.id;option.textContent=profile.name;$('profile-select').appendChild(option);});
    $('profile-select').value=profileId;buildEntries();status(entries.length+' amostras locais prontas.');
    $('profile-select').addEventListener('change',function(){profileId=this.value;buildEntries();});
    $('sample-search').addEventListener('input',renderSamples);
    $('identify-open').addEventListener('click',identifyOpen);
    $('file-input').addEventListener('change',function(){loadFile(this.files[0]);this.value='';});
    $('read-eyedropper').addEventListener('click',function(){readForeground(true,true);});
    $('watch-eyedropper').addEventListener('click',toggleWatch);
    $('preview-image').addEventListener('click',samplePreview);
    $('clear-results').addEventListener('click',function(){results=[];renderResults();status('Resultados limpos.');});
  }
  init();
})();
