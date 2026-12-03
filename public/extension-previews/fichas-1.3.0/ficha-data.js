/* ALPHABETO Fichas 1.3.0 - pure import/validation layer. No Illustrator APIs. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.AlphaFichaData = api;
}(typeof window !== 'undefined' ? window : this, function () {
  'use strict';
  var fields = ['code','type','jobLine','fabric','designer','patternMaker','placement','combination','background','price','grade','machine','supplier','point','angle','lines','production','observations'];
  function str(v) { return v == null ? '' : typeof v === 'string' || typeof v === 'number' ? String(v).trim() : ''; }
  function norm(v) { return str(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim(); }
  function blank(v) { var s = str(v); return /^[-\u2013\u2014]$/.test(s) ? '' : s; }
  function hex(v) { return /^#[0-9a-f]{6}$/i.test(str(v)); }
  function decimal(v) { return typeof v === 'number' ? String(v).replace('.', ',') : blank(v); }
  function image(v) { return typeof v === 'string' && /^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/=\s]+$/.test(v) ? v : null; }
  function colorIdentity(c, catalog) {
    var matches = [];
    (catalog && catalog.palettes || []).forEach(function(p) {
      if (c.paletteTitle && norm(p.title) !== norm(c.paletteTitle)) return;
      (p.items || []).forEach(function(it, i) {
        var a = Array.isArray(it) ? {name:it[0], reference:it[1]} : it;
        if (c.reference && norm(a.reference) === norm(c.reference)) matches.push({paletteId:p.id, itemIndex:i, paletteTitle:p.title, name:a.name});
      });
    });
    if (matches.length > 1 && c.name) {
      var named = matches.filter(function(m) { return norm(m.name) === norm(c.name); });
      if (named.length === 1) matches = named;
    }
    if (matches.length === 1) {
      c.paletteId = matches[0].paletteId; c.itemIndex = matches[0].itemIndex;
      if (!c.paletteTitle) c.paletteTitle = matches[0].paletteTitle;
    }
    return c;
  }
  function sanitize(source, catalog, partial, warnings) {
    var f = {}, type = norm(source.type || source.process);
    fields.forEach(function(id) { f[id] = blank(source[id]); });
    f.type = type === 'SUBLIMATION' || type.indexOf('SUBLIMA') !== -1 ? 'sublimation' : 'silk';
    f.process = f.type === 'sublimation' ? 'SUBLIMA\u00c7\u00c3O' : 'SILK';
    f.printerId = str(source.printerId) || 'cores-digitais';
    f.pantonesEnabled = source.pantonesEnabled !== false;
    f.imageData = image(source.imageData);
    f.closeupImageData = image(source.closeupImageData);
    if (!f.code) throw Error('N\u00e3o foi poss\u00edvel identificar a refer\u00eancia desta ficha. Abra o JSON correspondente ou preencha uma nova ficha.');
    if (!Array.isArray(source.colors)) throw Error('A ficha n\u00e3o cont\u00e9m uma lista de cores v\u00e1lida.');
    if (source.colors.length > 14) throw Error('Esta ficha tem mais de 14 cores. Nenhuma cor foi descartada: separe a ficha antes de importar.');
    if (!source.colors.length && !partial) throw Error('Adicione ao menos uma cor \u00e0 ficha.');
    f.colors = source.colors.map(function(c, i) {
      if (!c || !hex(c.hex)) throw Error('Cor ' + (i + 1) + ': c\u00f3digo HEX inv\u00e1lido ou ausente. Nenhuma cor foi substitu\u00edda.');
      var n = Number(c.tela == null ? i + 1 : c.tela);
      if (!isFinite(n) || n % 1 || n < 1 || n > 99) throw Error('N\u00famero da tela inv\u00e1lido na cor ' + (i+1) + '.');
      return colorIdentity({name:str(c.name),reference:str(c.reference),hex:str(c.hex).toUpperCase(),paletteTitle:str(c.paletteTitle),paletteId:str(c.paletteId),itemIndex:typeof c.itemIndex === 'number' ? c.itemIndex : -1,tela:n,complement:str(c.complement)},catalog);
    });
    if (partial && !f.colors.length) warnings.push('Nenhuma cor com HEX leg\u00edvel foi encontrada. Adicione as cores antes de exportar.');
    if (source.imageData && !f.imageData) warnings.push('Imagem em formato inv\u00e1lido n\u00e3o foi anexada.');
    return f;
  }
  function normalize(doc, catalog) {
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw Error('Formato de ficha n\u00e3o reconhecido.');
    var warnings = [], f;
    if (doc.format === 'alphabeto-ficha') {
      if (doc.version !== 1) throw Error('Vers\u00e3o do arquivo de ficha n\u00e3o suportada: ' + str(doc.version));
      if (!doc.ficha || typeof doc.ficha !== 'object') throw Error('Conte\u00fado da ficha ausente.');
      f = doc.ficha;
    } else if (doc.ficha && doc.ficha.produto && doc.ficha.cores_estampa && Array.isArray(doc.ficha.cores_estampa.cores)) {
      var g = doc.ficha, product = g.produto || {}, people = g.responsaveis || {}, prod = g.producao || {}, art = g.arte_peca || {};
      var images = doc.imagens || {}, asset = images[art.imagem_id];
      f = {code:product.identificacao,type:g.processo || doc.tipo,fabric:product.tecido,designer:people.desenhista,patternMaker:people.modelista,background:g.fundo && g.fundo.nome,observations:g.observacoes,
        grade:Array.isArray(product.tamanhos) ? product.tamanhos.join('-') : '',placement:art.vista,production:prod.nome,point:prod.ponto,angle:decimal(prod.angulo),lines:decimal(prod.linhas_cm),
        printerId:norm(g.cores_estampa.tipo) === 'CORES REAIS' ? 'cores-reais' : 'cores-digitais',imageData:asset && asset.data_uri,
        colors:g.cores_estampa.cores.map(function(c,i){return {name:c.nome,reference:c.referencia,hex:c.hex,paletteTitle:c.cartela,tela:c.numero == null ? i+1 : Number(c.numero),complement:c.complemento};})};
      warnings.push('JSON convertido para o formato da extens\u00e3o. Confira os campos antes de exportar para o site.');
    } else throw Error('Este arquivo n\u00e3o usa um formato de ficha ALPHABETO reconhecido.');
    return {ficha:sanitize(f,catalog,false,warnings),warnings:warnings,mode:'json'};
  }
  var labels = {
    code:['IDENTIFICACAO DO PRODUTO','REFERENCIA / CODIGO','REFERENCIA','REF.','REF'],fabric:['TECIDO'],
    designer:['DESENHISTA'],patternMaker:['MODELISTA'],jobLine:['LINHA / TRABALHO','LINHA'],placement:['LOCALIZACAO'],
    combination:['COMBINACAO'],background:['FUNDO'],price:['PRECO'],grade:['GRADE'],machine:['MAQUINA'],supplier:['FORNECEDOR'],
    production:['PRODUCAO'],point:['PONTO'],angle:['ANGULO'],lines:['LINHAS/CM','LINHAS'],observations:['OBSERVACOES']
  };
  function labelKey(t) { return norm(t).replace(/[:\s]+$/g,''); }
  function isLabel(t) {
    var key = labelKey(t), found = false;
    Object.keys(labels).forEach(function(id) { if (labels[id].indexOf(key) !== -1) found = true; });
    return found || /^(FICHA TECNICA|CORES DA|ARTE\s*\/|CLOSE ESTAMPA|ALPHA CARTELAS|DESENVOLVIDO POR)/.test(key) || /^(SILK|SUBLIMACAO|CORES REAIS|CORES DIGITAIS)$/.test(key);
  }
  function prepareFrames(input) {
    var list = [];
    (input || []).forEach(function(f) {
      if (!f || !str(f.text)) return;
      var lines = String(f.text).split(/[\r\n]+/), top = Number(f.top)||0, bottom = Number(f.bottom)||top+10;
      lines.forEach(function(t, i) {
        if (!str(t)) return;
        list.push({text:str(t),left:Number(f.left)||0,right:Number(f.right)||Number(f.left)+80,top:top+(bottom-top)/lines.length*i,bottom:top+(bottom-top)/lines.length*(i+1)});
      });
    });
    list.sort(function(a,b) {return a.top-b.top || a.left-b.left;});
    // Illustrator may split a word or line into several adjacent text frames.
    var merged = [];
    list.forEach(function(f) {
      var prior = null;
      for (var j=merged.length-1;j>=0;j--) {
        var m=merged[j], gap=f.left-m.right;
        if (f.top-m.top>6) break;
        if (Math.abs(f.top-m.top)<3 && gap>=-1 && gap<10) {prior=m;break;}
      }
      if (prior) {var space=f.left-prior.right>1.8 ? ' ' : '';prior.text+=space+f.text;prior.right=f.right;prior.bottom=Math.max(prior.bottom,f.bottom);}
      else merged.push(f);
    });
    return merged;
  }
  function getValue(frames, keys, sideFirst) {
    function escapePattern(t) { return t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); }
    var allKeys=[];
    Object.keys(labels).forEach(function(id){allKeys=allKeys.concat(labels[id]);});
    allKeys.sort(function(a,b){return b.length-a.length;});
    var endField=new RegExp('\\s{2,}(?:'+allKeys.map(escapePattern).join('|')+')(?=\\s|:|$)');
    // Prefer explicit inline values to a section heading with the same name.
    // Keep whitespace while folding accents: positions must still match the original.
    for (var n=0;n<frames.length;n++) {
      var original=frames[n].text, folded=original.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
      for (var q=0;q<keys.length;q++) {
        var prefix=new RegExp('(?:^|\\s{2,})'+escapePattern(keys[q])+'(?:\\s*:\\s*|\\s+)').exec(folded);
        if (!prefix) continue;
        var offset=prefix.index+prefix[0].length, rest=folded.slice(offset), stop=endField.exec(rest);
        var value=blank(original.slice(offset,stop?offset+stop.index:undefined));
        if (value && !isLabel(value)) return {found:true,value:value};
      }
    }
    for (var i=0;i<frames.length;i++) {
      var frame=frames[i];
      for (var k=0;k<keys.length;k++) {
        var key=keys[k];
        if (labelKey(frame.text)!==key) continue;
        var side=[],below=[];
        frames.forEach(function(c) {
          if(c===frame || isLabel(c.text))return;
          var cy=(c.top+c.bottom)/2,fy=(frame.top+frame.bottom)/2;
          if(Math.abs(cy-fy)<7 && c.left>=frame.right-2 && c.left-frame.right<185)side.push({c:c,score:c.left-frame.right});
          var dy=c.top-frame.bottom,dc=Math.abs((c.left+c.right-frame.left-frame.right)/2),dl=Math.abs(c.left-frame.left);
          if(dy>=-3 && dy<32 && (dc<65 || dl<10))below.push({c:c,score:Math.max(dy,0)*2+Math.min(dc,dl)*0.5});
        });
        side.sort(function(a,b){return a.score-b.score;});below.sort(function(a,b){return a.score-b.score;});
        var choice=sideFirst ? side[0]||below[0] : below[0]||side[0];
        return {found:true,value:choice?blank(choice.c.text):''};
      }
    }
    return {found:false,value:''};
  }
  function fromAi(reply,catalog) {
    if (!reply || typeof reply!=='object')throw Error('Resposta de leitura .ai inv\u00e1lida.');
    if(reply.error)throw Error(reply.error);
    var warnings=(reply.warnings||[]).slice(), embedded;
    if(reply.embedded){
      embedded=normalize(reply.embedded,catalog);
      warnings=warnings.concat(embedded.warnings);
      warnings.push('Dados internos da ficha recuperados. Altera\u00e7\u00f5es feitas diretamente na arte n\u00e3o atualizam estes dados; confira os campos.');
      return {ficha:embedded.ficha,warnings:warnings,mode:'ai-metadata'};
    }
    var frames=prepareFrames(reply.frames);
    if(!frames.length)throw Error('Este .ai n\u00e3o tem textos edit\u00e1veis nem dados de ficha. Textos em contornos ou imagem precisam do JSON correspondente.');
    var joined=norm(frames.map(function(f){return f.text;}).join('\n'));
    if(joined.indexOf('FICHA TECNICA')<0 && joined.indexOf('IDENTIFICACAO DO PRODUTO')<0)throw Error('N\u00e3o identifiquei um layout de ficha t\u00e9cnica neste .ai.');
    var f={colors:[],type:joined.indexOf('SUBLIMA')>=0?'sublimation':'silk',printerId:joined.indexOf('CORES REAIS')>=0?'cores-reais':'cores-digitais'};
    Object.keys(labels).forEach(function(id){var v=getValue(frames,labels[id],/^(point|angle|lines)$/.test(id));f[id]=v.value;});
    if(!f.grade){var grades=frames.filter(function(t){return /^\d{1,2}(?:\s*[-/]\s*\d{1,2}){2,}$/.test(t.text);});if(grades.length && grades.every(function(t){return t.text===grades[0].text;}))f.grade=grades[0].text;}
    if(!f.placement){var views=frames.filter(function(t){return /^(FRENTE|COSTAS|LADO DIREITO|LADO ESQUERDO)$/.test(norm(t.text));});if(views.length && views.every(function(t){return norm(t.text)===norm(views[0].text);}))f.placement=views[0].text;}
    var section=frames.filter(function(t){return /^CORES DA (ESTAMPA|FICHA)/.test(norm(t.text));})[0];
    var refs=frames.filter(function(t){return /\b\d{2}-\d{4}\b/.test(t.text) && (!section || t.top>section.top);});
    refs.forEach(function(r,index){
      var ref=/\b\d{2}-\d{4}\b/.exec(r.text), h=/#[0-9a-f]{6}\b/i.exec(r.text);
      var near=frames.filter(function(t){return Math.abs(t.top-r.top)<26;});
      if(!h){var hs=near.filter(function(t){return /#[0-9a-f]{6}\b/i.test(t.text);}).sort(function(a,b){return Math.abs(a.top-r.top)-Math.abs(b.top-r.top);});if(hs.length)h=/#[0-9a-f]{6}\b/i.exec(hs[0].text);}
      if(!h){warnings.push('Cor '+ref[0]+' sem HEX leg\u00edvel: n\u00e3o foi inventada nem substitu\u00edda.');return;}
      var names=frames.filter(function(t){return t!==r && t.top<r.top && r.top-t.top<30 && Math.abs(t.left-r.left)<45 && !isLabel(t.text) && !/#|\b\d{2}-\d{4}\b/.test(t.text);}).sort(function(a,b){return b.top-a.top;});
      var name=names.length?names[0].text:'', number=/^(\d{1,2})\s+(.+)$/.exec(name), n=index+1;
      if(number){n=Number(number[1]);name=number[2];}
      else{var ns=near.filter(function(t){return /^\d{1,2}$/.test(t.text) && t.left<r.left;}).sort(function(a,b){return Math.abs(a.top-r.top)-Math.abs(b.top-r.top);});if(ns.length)n=Number(ns[0].text);}
      var title=(r.text.match(/Cartela\s+.+$/i)||[''])[0].replace(/\s*#[0-9a-f]{6}\b/ig,'').trim();
      f.colors.push({name:name,reference:ref[0],hex:h[0],paletteTitle:title,tela:n,complement:''});
    });
    // Older A4 exports can have a readable HEX but no Pantone/reference.
    // Preserve those literal colors; do not infer catalog identities.
    if (!refs.length && section) {
      frames.filter(function(t){return t.top>section.top && /#[0-9a-f]{6}\b/i.test(t.text);}).forEach(function(r,index){
        var h=/#[0-9a-f]{6}\b/i.exec(r.text);
        var near=frames.filter(function(t){return t!==r && t.left<r.left && Math.abs(t.top-r.top)<12 && !isLabel(t.text);});
        var nums=near.filter(function(t){return /^\d{1,2}$/.test(t.text);}).sort(function(a,b){return Math.abs(a.top-r.top)-Math.abs(b.top-r.top);});
        var names=near.filter(function(t){return !/^\d+$/.test(t.text) && !/#|SEM REFER|CARTELA/i.test(norm(t.text));}).sort(function(a,b){return Math.abs(a.top-r.top)-Math.abs(b.top-r.top);});
        f.colors.push({name:names.length?names[0].text:'',reference:'',hex:h[0],paletteTitle:'',tela:nums.length?Number(nums[0].text):index+1,complement:''});
      });
      if(f.colors.length)warnings.push('Cores sem referência recuperadas pelo HEX original. Confira os nomes e associe ao catálogo se necessário.');
    }
    warnings.push('Ficha .ai antiga: dados recuperados dos textos. Revise os campos; informa\u00e7\u00f5es ausentes ficam em branco. O arquivo original n\u00e3o foi salvo nem sobrescrito.');
    return {ficha:sanitize(f,catalog,true,warnings),warnings:warnings,mode:'ai-text'};
  }
  function envelope(ficha,catalog) {return {format:'alphabeto-ficha',version:1,exportedAt:new Date().toISOString(),source:'illustrator-cep',catalogExportedAt:catalog&&catalog.exportedAt,ficha:ficha};}
  return {normalize:normalize,fromAi:fromAi,envelope:envelope,fields:fields};
}));

