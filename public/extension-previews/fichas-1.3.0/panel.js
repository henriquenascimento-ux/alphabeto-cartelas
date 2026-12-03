(function () {
  'use strict';
  var host = null;
  try { if (window.__adobe_cep__ && typeof CSInterface === 'function') host = new CSInterface(); } catch (hostInitError) { console.error(hostInitError); }
  var hostBusy = false;
  var catalog = null, entries = [], profileId = 'cores-digitais', colors = [], imageData = null;
  var artAsset=null,closeAsset=null,currentScene=null,previewTimer=0,draftTimer=0;
  var measureCanvas=document.createElement('canvas'),measureContext=measureCanvas.getContext('2d');
  var ids = ['code','type','jobLine','fabric','designer','patternMaker','placement','combination','background','price','grade','machine','supplier','point','angle','lines','production','observations'];
  var $ = function (id) { return document.getElementById(id); };
  function status(message, error) { $('status').textContent = message; $('status').className = error ? 'error' : ''; }
  function validHex(value) { return /^#[0-9A-Fa-f]{6}$/.test(value || ''); }
  function normalize(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function rgb(hex) { return [1,3,5].map(function (i) { return parseInt(hex.substr(i,2),16); }); }
  function lab(hex) {
    var v = rgb(hex).map(function (x) { x /= 255; return x > .04045 ? Math.pow((x + .055) / 1.055, 2.4) : x / 12.92; });
    var xyz = [(v[0]*.4124+v[1]*.3576+v[2]*.1805)/.95047,(v[0]*.2126+v[1]*.7152+v[2]*.0722),(v[0]*.0193+v[1]*.1192+v[2]*.9505)/1.08883].map(function (x) { return x > .008856 ? Math.cbrt(x) : 7.787*x+16/116; });
    return [116*xyz[1]-16,500*(xyz[0]-xyz[1]),200*(xyz[1]-xyz[2])];
  }
  function buildEntries() {
    var profile = catalog.printerProfiles.find(function (p) { return p.id === profileId; }) || {};
    entries = [];
    catalog.palettes.forEach(function (p) { p.items.forEach(function (it, index) {
      var obj = Array.isArray(it) ? { name:it[0],reference:it[1],hex:it[2],realHex:it[5] } : it;
      var key = p.id + ':' + index;
      var ref = String(obj.reference || obj.name || '').match(/(?:^|\D)(\d{2})-?(\d{4})(?:\D|$)/);
      var tpg = ref && catalog.tpg && catalog.tpg[ref[1]+'-'+ref[2]];
      var base = profileId === 'cores-reais' ? (obj.profiles && obj.profiles.real && obj.profiles.real.hex || obj.realHex || tpg || obj.hex) : (obj.profiles && obj.profiles.digital && obj.profiles.digital.hex || obj.hex);
      var overrides = profile.overrides || profile.hexes || {};
      var hex = overrides[key] || base;
      if (!validHex(hex)) hex = '#000000';
      entries.push({ name:obj.name || '',reference:obj.reference || '',hex:hex.toUpperCase(),paletteTitle:p.title,paletteId:p.id,itemIndex:index });
    }); });
    $('catalog-count').textContent = entries.length + ' amostras';
    renderSearch();
  }
  function nearest(hex) {
    var target = lab(hex), best = null, distance = Infinity;
    entries.forEach(function (entry) {
      var color = lab(entry.hex), d = Math.sqrt(color.reduce(function (sum, channel, i) { return sum + Math.pow(channel-target[i],2); },0));
      if (d < distance) { distance = d; best = entry; }
    });
    return best ? { sample:best, distance:distance, similarity:Math.max(0,Math.round(100-distance*2)) } : null;
  }
  function swatch(hex) { var el = document.createElement('span'); el.className = 'swatch'; el.style.backgroundColor = hex; return el; }
  function sampleRow(sample, label, sourceHex) {
    var row = document.createElement('div'); row.className = sourceHex ? 'match' : 'sample';
    row.appendChild(swatch(sample.hex));
    var meta = document.createElement('div'); meta.className = 'meta';
    var title = document.createElement('strong'); title.textContent = sample.name + '  ' + (sample.reference || 'S/ REF'); meta.appendChild(title);
    var subtitle = document.createElement('small'); subtitle.textContent = sample.paletteTitle + ' · ' + sample.hex + (sourceHex ? ' · origem ' + sourceHex + ' · ' + label : ''); meta.appendChild(subtitle);
    row.appendChild(meta);
    var add = document.createElement('button'); add.type = 'button'; add.className = 'add'; add.textContent = '+ Ficha'; add.addEventListener('click',function () { addColor(sample); }); row.appendChild(add);
    return row;
  }
  function renderSearch() {
    var query = normalize($('sample-search').value.trim()); var found = 0; $('sample-list').textContent = '';
    entries.forEach(function (entry) { if (found >= 80) return; if (query && normalize(entry.name+' '+entry.reference+' '+entry.paletteTitle+' '+entry.hex).indexOf(query) < 0) return; $('sample-list').appendChild(sampleRow(entry)); found++; });
    if (!found) $('sample-list').textContent = 'Nenhuma amostra encontrada.';
  }
  function showMatches(samples) {
    var seen = {}, count = 0; $('results').textContent = '';
    samples.forEach(function (item) {
      if (count >= 14 || !validHex(item.hex)) return;
      var matched = nearest(item.hex); if (!matched) return;
      var key = matched.sample.paletteId+':'+matched.sample.itemIndex;
      if (seen[key]) return; seen[key] = true; count++;
      $('results').appendChild(sampleRow(matched.sample, matched.similarity+'%'+(item.name ? ' · '+item.name : ''), item.hex));
    });
    $('result-section').classList.toggle('hidden',count===0);
    status(count ? count+' cores identificadas. Adicione as desejadas à ficha.' : 'Não encontrei cores nesse arquivo ou seleção.',!count);
  }
  function addColor(sample) {
    if (colors.length >= 14) return status('A ficha A4 comporta até 14 cores.',true);
    colors.push({ name:sample.name,reference:sample.reference,hex:sample.hex,paletteTitle:sample.paletteTitle,paletteId:sample.paletteId,itemIndex:sample.itemIndex,tela:colors.length+1,complement:'' });
    renderColors(); persistDraft(); status(sample.name+' adicionada à ficha.');
  }
  function renderColors() {
    $('ficha-count').textContent = colors.length;
    var list = $('f-colors'); list.textContent=''; list.classList.toggle('empty',colors.length===0);
    if (!colors.length) { list.textContent='Escolha as amostras no catálogo local.'; return; }
    colors.forEach(function (sample,index) {
      var row=document.createElement('div');row.className='f-color';row.appendChild(swatch(sample.hex));
      var meta=document.createElement('div');meta.className='meta';var strong=document.createElement('strong');strong.textContent=sample.name+' · '+sample.reference;meta.appendChild(strong);
      var small=document.createElement('small');small.textContent=sample.paletteTitle+' · '+sample.hex;meta.appendChild(small);row.appendChild(meta);
      var tela=document.createElement('input');tela.type='number';tela.min='1';tela.max='99';tela.title='Número da tela';tela.value=sample.tela;tela.addEventListener('change',function(){sample.tela=Math.max(1,Math.min(99,parseInt(tela.value,10)||index+1));persistDraft();});row.appendChild(tela);
      var remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.title='Remover cor';remove.addEventListener('click',function(){colors.splice(index,1);renderColors();persistDraft();});row.appendChild(remove);list.appendChild(row);
      var finish=document.createElement('input');finish.type='text';finish.maxLength=90;finish.placeholder='Acabamento / complemento';finish.title='Acabamento / complemento';finish.style.width='100%';finish.value=sample.complement||'';finish.addEventListener('input',function(){sample.complement=finish.value.slice(0,90);persistDraft();});list.appendChild(finish);
    });
  }
  function tab(name) { $('identifier-view').classList.toggle('hidden',name!=='identifier'); $('ficha-view').classList.toggle('hidden',name!=='ficha'); $('tab-identifier').classList.toggle('active',name==='identifier'); $('tab-ficha').classList.toggle('active',name==='ficha'); }
  function fields() {
    var state = {}; ids.forEach(function(id){state[id]=$('f-'+id).value.trim();});
    state.colors=colors.map(function(c){return Object.assign({},c);});state.printerId=profileId;state.imageData=imageData;state.closeupImageData=closeAsset&&closeAsset.src||null;state.pantonesEnabled=true;state.process=state.type==='sublimation'?'SUBLIMAÇÃO':'SILK';return state;
  }
  function measureText(value,size,bold){measureContext.font=(bold?'bold ':'')+size+'px Arial';return measureContext.measureText(value).width/AlphaFichaLayout.MM;}
  function sceneAssets(){var a={logo:{src:'assets/logo.svg',width:34,height:10}};if(artAsset)a.art=artAsset;if(closeAsset)a.close=closeAsset;return a;}
  function renderPreview(){
    var state=fields();state.profileName=(catalog.printerProfiles.find(function(p){return p.id===profileId;})||{}).name;
    currentScene=AlphaFichaLayout.build(state,sceneAssets(),measureText);AlphaFichaLayout.render($('paper'),currentScene,sceneAssets());
    var issues=currentScene.issues.slice();if(!state.code)issues.unshift('Informe a referência / código.');if(!colors.length)issues.push('Escolha de 1 a 14 cores no catálogo local.');
    $('preview-issues').textContent=issues.join(' ');$('create-artboard').disabled=hostBusy||!!issues.length;
    $('preview-caption').textContent='A4 · 210 × 297 mm · '+(state.type==='sublimation'?'Sublimação':'Silk');
    var zoom=$('preview-zoom').value,paper=$('paper');paper.classList.toggle('fixed',zoom!=='fit');var stage=document.querySelector('.paper-stage');paper.style.width=zoom==='fit'?(stage.clientHeight?Math.max(140,Math.min(580,stage.clientWidth-24,(stage.clientHeight-24)*210/297))+'px':'100%'):(794*Number(zoom)/100)+'px';
  }
  function queuePreview(){if(previewTimer)cancelAnimationFrame(previewTimer);previewTimer=requestAnimationFrame(function(){previewTimer=0;renderPreview();});}
  function persistDraft(){
    queuePreview();clearTimeout(draftTimer);draftTimer=setTimeout(writeDraft,180);
  }
  function writeDraft(){
    try{var draft={fields:{},colors:colors,profileId:profileId,imageData:imageData,closeupImageData:closeAsset&&closeAsset.src||null};ids.forEach(function(id){draft.fields[id]=$('f-'+id).value;});localStorage.setItem('alpha-ficha-draft-v1',JSON.stringify(draft));$('draft-status').textContent='Rascunho salvo neste computador';}
    catch(e){$('draft-status').textContent='Não foi possível salvar o rascunho. Salve o JSON para preservar os dados.';}
  }
  function readAsset(src,token,width,height){return new Promise(function(resolve,reject){if(!src)return resolve(null);var img=new Image();img.onload=function(){if(/^data:image\/webp/.test(src)){var c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext('2d').drawImage(img,0,0);src=c.toDataURL('image/png');}resolve({src:src,token:token||null,width:width||img.naturalWidth,height:height||img.naturalHeight});};img.onerror=function(){reject(Error('Não foi possível ler a imagem da ficha.'));};img.src=src;});}
  function restoreDraft(){
    try{var draft=JSON.parse(localStorage.getItem('alpha-ficha-draft-v1')||'null');if(!draft)return Promise.resolve();ids.forEach(function(id){if(draft.fields&&typeof draft.fields[id]==='string')$('f-'+id).value=draft.fields[id];});
      if(Array.isArray(draft.colors))colors=draft.colors.slice(0,14).filter(function(c){return validHex(c.hex);});
      if(catalog.printerProfiles.some(function(p){return p.id===draft.profileId;})){profileId=draft.profileId;$('profile-select').value=profileId;$('f-profile').value=profileId;buildEntries();}
      imageData=draft.imageData||null;
      return Promise.all([readAsset(imageData),readAsset(draft.closeupImageData)]).then(function(a){artAsset=a[0];imageData=artAsset&&artAsset.src||null;closeAsset=a[1];updateImagePreview();renderColors();});
    }catch(e){return Promise.resolve();}
  }
  function runJsx(functionName, payload, callback) {
    if (!host) { status('Abra esta extens\u00e3o dentro do Adobe Illustrator para usar arquivos .ai e gerar fichas.',true); return; }
    if (hostBusy) { status('Aguarde o Illustrator concluir a opera\u00e7\u00e3o atual.',true); return; }
    var source;
    try { source=AlphaFichaBridge.buildScript(functionName,payload,host.getSystemPath(SystemPath.EXTENSION).replace(/\\/g,'/')+'/jsx/host.jsx'); }
    catch(error){status(error.message,true);return;}
    var buttons=['open-ficha','create-artboard','read-selection','new-ficha','capture-art','capture-close','remove-art','remove-close'];
    function busy(value){hostBusy=value;buttons.forEach(function(id){if($(id))$(id).disabled=value;});['f-image','close-image','import-ficha'].forEach(function(id){$(id).disabled=value;});if(!value)renderPreview();}
    busy(true);
    var timer=setTimeout(function(){status('O Illustrator ainda est\u00e1 processando. Verifique se existe uma janela de importa\u00e7\u00e3o aberta; n\u00e3o repita a opera\u00e7\u00e3o.');},120000);
    function finish(){clearTimeout(timer);busy(false);}
    try { host.evalScript(source,function(raw){
      finish();var reply;
      try { reply=AlphaFichaBridge.parseReply(raw); }
      catch(error){status(error.message,true);callback({error:error.message});return;}
      try { callback(reply); }
      catch(error){console.error(error);status('Erro no painel: '+(error.message||String(error)),true);}
    }); } catch(error){finish();status('N\u00e3o foi poss\u00edvel chamar o Illustrator: '+(error.message||error),true);callback({error:error.message||String(error)});}
  }
  function rasterColors(src) {
    var img=new Image();img.onload=function(){var canvas=document.createElement('canvas');var scale=Math.min(1,300/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));var ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,canvas.width,canvas.height);var data=ctx.getImageData(0,0,canvas.width,canvas.height).data;var buckets={};
      for(var i=0;i<data.length;i+=16){if(data[i+3]<200)continue;var key=[data[i],data[i+1],data[i+2]].map(function(v){return Math.min(255,Math.round(v/24)*24);}).join(',');buckets[key]=(buckets[key]||0)+1;}
      var ranked=Object.keys(buckets).sort(function(a,b){return buckets[b]-buckets[a];}).slice(0,14);showMatches(ranked.map(function(key){var p=key.split(',').map(Number);return{hex:'#'+p.map(function(v){return('0'+v.toString(16)).slice(-2);}).join('').toUpperCase()};}));
    };img.src=src;
  }
  async function openFile(file) {
    if(!file)return;status('Lendo '+file.name+'…');
    try { var result=await window.AlphaPsdReader(file);$('image-preview').src=result.src;$('image-box').classList.remove('hidden');$('image-note').textContent=result.isPsd ? 'Imagem reconstruída do PSD · '+result.spotColors.length+' canais spot' : file.name;
      if(result.isPsd){if(!result.spotColors.length)throw Error('Este PSD não contém canais spot identificáveis.');showMatches(result.spotColors.map(function(c){return{name:c.name,hex:c.hex};}));if(result.spotColors.length>14)status('PSD com '+result.spotColors.length+' canais spot. O site aceita até 14 cores por ficha.');}
      else rasterColors(result.src);
    }catch(error){status(error.message||'Não foi possível abrir este arquivo.',true);}
  }
  function saveFicha() {
    var state=fields();if(!state.code)return status('Informe a referência da ficha.',true);
    if(!state.colors.length)return status('Adicione ao menos uma cor à ficha.',true);
    var doc={format:'alphabeto-ficha',version:1,exportedAt:new Date().toISOString(),source:'illustrator-cep',catalogExportedAt:catalog.exportedAt,ficha:state};
    if(JSON.stringify(doc).length>12000000)return status('Dados maiores que 12 MB. Reduza as imagens antes de salvar.',true);
    var filename=(state.code.replace(/[^a-zA-Z0-9_-]+/g,'_')||'ficha')+'.alphaficha.json';var serialized=JSON.stringify(doc,null,2);
    try { if(window.cep&&window.cep.fs){var choice=window.cep.fs.showSaveDialogEx('Salvar dados da ficha','',['json'],filename);if(!choice||!choice.data)return;var result=window.cep.fs.writeFile(choice.data,serialized);if(result.err)throw Error('Não foi possível gravar o arquivo.');status('Ficha salva: '+choice.data);return;} }catch(error){status(error.message,true);return;}
    var blob=new Blob([serialized],{type:'application/json'}),a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=filename;a.click();setTimeout(function(){URL.revokeObjectURL(url);},1000);status('Ficha exportada.');
  }
  function updateImagePreview(){
    [['f-image',artAsset],['close-image',closeAsset]].forEach(function(pair){var preview=$(pair[0]+'-preview');if(pair[1]){preview.src=pair[1].src;preview.classList.remove('hidden');}else{preview.removeAttribute('src');preview.classList.add('hidden');}$(pair[0]+'-status').textContent=pair[1]?(pair[1].token?'Seleção capturada · vetores preservados':'Imagem anexada · incorporada à ficha'):'';});queuePreview();
  }
  function releaseAsset(asset){if(asset&&asset.token&&host){try{host.evalScript(AlphaFichaBridge.buildScript('alphaReleaseCapture',{token:asset.token},host.getSystemPath(SystemPath.EXTENSION).replace(/\\/g,'/')+'/jsx/host.jsx'),function(){});}catch(e){console.error(e);}}}
  function setAsset(slot,asset){var old=slot==='art'?artAsset:closeAsset;releaseAsset(old);if(slot==='art'){artAsset=asset;imageData=asset&&asset.src||null;}else closeAsset=asset;updateImagePreview();persistDraft();}
  function normalizeImage(file){return new Promise(function(resolve,reject){if(file.size>16*1024*1024)return reject(Error('Use uma imagem de até 16 MB.'));if(!/^image\/(png|jpeg|webp)$/.test(file.type))return reject(Error('Use PNG, JPEG ou WebP.'));var reader=new FileReader();reader.onerror=function(){reject(Error('Não foi possível ler a imagem.'));};reader.onload=function(){var img=new Image();img.onerror=function(){reject(Error('Imagem inválida.'));};img.onload=function(){var c=document.createElement('canvas'),scale=Math.min(1,1600/Math.max(img.width,img.height));c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));c.getContext('2d').drawImage(img,0,0,c.width,c.height);var src=c.toDataURL('image/png');while(src.length>1800000&&c.width>320){var smaller=document.createElement('canvas');smaller.width=Math.max(1,Math.round(c.width*.75));smaller.height=Math.max(1,Math.round(c.height*.75));smaller.getContext('2d').drawImage(c,0,0,smaller.width,smaller.height);c=smaller;src=c.toDataURL('image/png');}if(src.length>2400000)return reject(Error('Imagem muito grande. Reduza o arquivo.'));resolve({src:src,width:c.width,height:c.height,token:null});};img.src=reader.result;};reader.readAsDataURL(file);});}
  function captureArtwork(slot){
    runJsx('alphaCaptureArtwork',{slot:slot},function(reply){if(reply.error)return status(reply.error,true);try{if(!window.cep||!window.cep.fs)throw Error('A captura requer o painel CEP do Illustrator.');var read=window.cep.fs.readFile(reply.previewPath,window.cep.encoding.Base64);if(!read||read.err||!read.data)throw Error('Não foi possível carregar a prévia da seleção.');readAsset('data:image/png;base64,'+read.data,reply.token,reply.width,reply.height).then(function(a){setAsset(slot,a);status('Seleção capturada. Confira a prévia antes de gerar.');}).catch(function(e){releaseAsset({token:reply.token});status(e.message,true);});}catch(e){releaseAsset({token:reply.token});status(e.message,true);}});
  }
  function setProfile(id){profileId=id;$('profile-select').value=id;$('f-profile').value=id;buildEntries();colors=colors.map(function(c){var sample=entries.find(function(e){return e.paletteId===c.paletteId&&e.itemIndex===c.itemIndex;});return sample?Object.assign({},c,{hex:sample.hex}):c;});renderColors();persistDraft();status('Perfil atualizado: confira as cores na prévia.');}
  function generateFicha(){
    renderPreview();var state=fields();if(!state.code||!state.colors.length||currentScene.issues.length)return status('Revise os dados indicados abaixo da prévia.',true);
    if(!host)return status('Abra o painel dentro do Illustrator para gerar a ficha A4.',true);
    var assets={},tempPaths=[],base=host.getSystemPath(SystemPath.EXTENSION).replace(/\\/g,'/');assets.logo={path:base+'/assets/logo.png'};
    try{var nodeRequire=typeof require==='function'?require:window.cep_node&&window.cep_node.require;if(!nodeRequire)throw Error('O acesso local do CEP não está disponível. Reinstale a extensão completa.');var fs=nodeRequire('fs'),path=nodeRequire('path'),os=nodeRequire('os');
      [['art',artAsset],['close',closeAsset]].forEach(function(pair){if(!pair[1])return;if(pair[1].token){assets[pair[0]]={token:pair[1].token};return;}var m=/^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(pair[1].src);if(!m)throw Error('Imagem anexada inválida.');if(m[1]==='webp')throw Error('Reanexe a imagem WebP para convertê-la em PNG.');var file=path.join(os.tmpdir(),'alphabeto-asset-'+Date.now()+'-'+Math.random().toString(16).slice(2)+'.'+(m[1]==='jpeg'?'jpg':'png'));fs.writeFileSync(file,nodeRequire('buffer').Buffer.from(m[2],'base64'));tempPaths.push(file);assets[pair[0]]={path:file};});
      var requestPath=path.join(os.tmpdir(),'alphabeto-request-'+Date.now()+'-'+Math.random().toString(16).slice(2)+'.json');fs.writeFileSync(requestPath,JSON.stringify({ficha:state,scene:currentScene,assets:assets}),'utf8');tempPaths.push(requestPath);status('Criando a ficha A4 aprovada no Illustrator…');runJsx('alphaCreateFicha',{requestPath:requestPath},function(reply){tempPaths.forEach(function(p){try{fs.unlinkSync(p);}catch(e){console.error(e);}});status(reply.error||reply.message,!!reply.error);});
    }catch(e){tempPaths.forEach(function(p){try{fs.unlinkSync(p);}catch(ignored){}});status(e.message,true);}
  }
  function applyImported(result,filename) {
    var ficha=result.ficha;
    ids.forEach(function(id){$('f-'+id).value=typeof ficha[id]==='string'?ficha[id]:id==='type'?'silk':'';});
    releaseAsset(artAsset);releaseAsset(closeAsset);artAsset=null;closeAsset=null;colors=ficha.colors.map(function(c){return Object.assign({},c);});imageData=ficha.imageData||null;Promise.all([readAsset(imageData,result.assetCaptures&&result.assetCaptures.art&&result.assetCaptures.art.token,result.assetCaptures&&result.assetCaptures.art&&result.assetCaptures.art.width,result.assetCaptures&&result.assetCaptures.art&&result.assetCaptures.art.height),readAsset(ficha.closeupImageData,result.assetCaptures&&result.assetCaptures.close&&result.assetCaptures.close.token,result.assetCaptures&&result.assetCaptures.close&&result.assetCaptures.close.width,result.assetCaptures&&result.assetCaptures.close&&result.assetCaptures.close.height)]).then(function(a){artAsset=a[0];imageData=artAsset&&artAsset.src||null;closeAsset=a[1];updateImagePreview();persistDraft();}).catch(function(e){status(e.message,true);});
    $('f-image').value='';$('f-image-status').textContent=imageData?'Imagem da ficha carregada.':'';
    updateImagePreview();
    if(catalog.printerProfiles.some(function(p){return p.id===ficha.printerId;})){profileId=ficha.printerId;$('profile-select').value=profileId;$('f-profile').value=profileId;buildEntries();}
    var report=$('import-report');report.textContent=(filename?'Arquivo: '+filename+'\n':'')+(result.warnings||[]).join('\n');
    report.classList.toggle('hidden',!report.textContent);
    renderColors();persistDraft();tab('ficha');document.querySelector('.form-column').scrollTop=0;
    status('Ficha '+ficha.code+' aberta: '+colors.length+' cores. Confira os dados antes de exportar.');
  }
  function confirmImport() {
    return !(colors.length || $('f-code').value) || confirm('Substituir os dados do painel pela ficha escolhida? O arquivo original n\u00e3o ser\u00e1 alterado.');
  }
  function openAiPath(path,filename) {
    status('Lendo ficha .ai no Illustrator...');
    runJsx('alphaImportAi',{path:path},function(reply){
      if(reply.error)return status(reply.error,true);
      try {
        var imported=AlphaFichaData.fromAi(reply,catalog);imported.assetCaptures={};['art','close'].forEach(function(slot){var cap=reply.assetCaptures&&reply.assetCaptures[slot];if(!cap||!window.cep||!window.cep.fs)return;var captured=window.cep.fs.readFile(cap.previewPath,window.cep.encoding.Base64);if(captured&&!captured.err&&captured.data){imported.assetCaptures[slot]=cap;if(slot==='art')imported.ficha.imageData='data:image/png;base64,'+captured.data;else imported.ficha.closeupImageData='data:image/png;base64,'+captured.data;}else{releaseAsset({token:cap.token});imported.warnings.push('A captura da arte não foi carregada: use Usar seleção.');}});
        if(reply.previewPath && window.cep && window.cep.fs){
          var read=window.cep.fs.readFile(reply.previewPath,window.cep.encoding.Base64);
          if(read && !read.err && read.data)imported.ficha.imageData='data:image/png;base64,'+read.data;
          else imported.warnings.push('A pr\u00e9via n\u00e3o foi carregada. Anexe a imagem manualmente.');
        }
        applyImported(imported,filename||reply.filename);
      } catch(error){status(error.message,true);}
      finally {
        if(reply.previewPath && host){
          // Only files issued by this host session can be deleted by this command.
          try{var script=AlphaFichaBridge.buildScript('alphaCleanupTemp',{path:reply.previewPath},host.getSystemPath(SystemPath.EXTENSION).replace(/\\/g,'/')+'/jsx/host.jsx');host.evalScript(script,function(){});}catch(ignored){}
        }
      }
    });
  }
  function importFicha(file) {
    if(!file)return;
    if(!confirmImport())return;
    if(/\.ai$/i.test(file.name)) {
      if(!host)return status('Arquivos .ai s\u00e3o lidos dentro do Illustrator. Abra este painel no Illustrator.',true);
      if(file.path)return openAiPath(file.path,file.name);
      return status('Use o bot\u00e3o Abrir ficha existente para escolher o .ai pelo Illustrator.',true);
    }
    if(file.size>12000000)return status('Arquivo JSON muito grande (m\u00e1ximo 12 MB).',true);
    var reader=new FileReader();
    reader.onerror=function(){status('N\u00e3o foi poss\u00edvel ler a ficha.',true);};
    reader.onload=function(){
      try { applyImported(AlphaFichaData.normalize(JSON.parse(String(reader.result||'').replace(/^\uFEFF/,'')),catalog),file.name); }
      catch(error){status(error.message||'N\u00e3o foi poss\u00edvel abrir a ficha.',true);}
    };
    reader.readAsText(file);
  }
  function chooseFicha() {
    if(!host){$('import-ficha').click();return;}
    if(!confirmImport())return;
    runJsx('alphaChooseFichaFile',null,function(choice){
      if(choice.error)return status(choice.error,true);
      if(choice.cancelled)return;
      if(choice.isAi){openAiPath(choice.path,choice.name);return;}
      runJsx('alphaReadFichaJson',{path:choice.path},function(reply){
        if(reply.error)return status(reply.error,true);
        try{applyImported(AlphaFichaData.normalize(reply.document,catalog),choice.name);}catch(error){status(error.message,true);}
      });
    });
  }
  async function init(){
    try{catalog=window.ALPHA_CATALOG;if(!catalog||!Array.isArray(catalog.palettes))throw Error('Catálogo local indisponível. Reinstale a extensão.');
      ['profile-select','f-profile'].forEach(function(id){catalog.printerProfiles.forEach(function(profile){var option=document.createElement('option');option.value=profile.id;option.textContent=profile.name;$(id).appendChild(option);});$(id).value=profileId;});buildEntries();await restoreDraft();renderColors();renderPreview();status('Extensão independente pronta · '+entries.length+' amostras locais.');
    }catch(e){status(e.message,true);return;}
    ['profile-select','f-profile'].forEach(function(id){$(id).addEventListener('change',function(){setProfile(this.value);});});
    ids.forEach(function(id){$('f-'+id).addEventListener('input',persistDraft);$('f-'+id).addEventListener('change',persistDraft);});
    $('ficha-form').addEventListener('submit',function(e){e.preventDefault();});
    $('sample-search').addEventListener('input',renderSearch);$('preview-zoom').addEventListener('change',renderPreview);
    $('tab-identifier').addEventListener('click',function(){tab('identifier');});$('tab-ficha').addEventListener('click',function(){tab('ficha');renderPreview();});$('return-ficha').addEventListener('click',function(){tab('ficha');renderPreview();});$('choose-colors').addEventListener('click',function(){tab('identifier');$('sample-search').focus();});
    $('read-selection').addEventListener('click',function(){runJsx('alphaReadSelection',null,function(reply){if(reply.error)return status(reply.error,true);showMatches((reply.colors||[]).map(function(hex){return{hex:hex};}));});});
    $('image-file').addEventListener('change',function(){openFile(this.files[0]);this.value='';});
    $('new-ficha').addEventListener('click',function(){if(colors.length||$('f-code').value){if(!confirm('Começar uma nova ficha e limpar o rascunho atual?'))return;}releaseAsset(artAsset);releaseAsset(closeAsset);ids.forEach(function(id){$('f-'+id).value=id==='type'?'silk':'';});colors=[];imageData=null;artAsset=null;closeAsset=null;$('f-image').value='';$('close-image').value='';updateImagePreview();$('import-report').textContent='';$('import-report').classList.add('hidden');renderColors();persistDraft();status('Nova ficha pronta.');});
    $('open-ficha').addEventListener('click',chooseFicha);$('import-ficha').addEventListener('change',function(){importFicha(this.files[0]);this.value='';});
    [['f-image','art'],['close-image','close']].forEach(function(pair){$(pair[0]).addEventListener('change',function(){var file=this.files[0];this.value='';if(!file)return;normalizeImage(file).then(function(a){setAsset(pair[1],a);status('Imagem anexada à ficha.');}).catch(function(e){status(e.message,true);});});$('capture-'+pair[1]).addEventListener('click',function(){captureArtwork(pair[1]);});$('remove-'+pair[1]).addEventListener('click',function(){setAsset(pair[1],null);});});
    $('create-artboard').addEventListener('click',generateFicha);$('export-ficha').addEventListener('click',saveFicha);window.addEventListener('beforeunload',writeDraft);window.addEventListener('resize',queuePreview);
  }
  init();
})();
