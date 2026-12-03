/* CEP bridge helpers. ExtendScript receives data, never raw interpolated JSON. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.AlphaFichaBridge=api;}(typeof window!=='undefined'?window:this,function(){
  'use strict';
  var allowed=['alphaReadSelection','alphaCreateFicha','alphaChooseFichaFile','alphaReadFichaJson','alphaImportAi','alphaCleanupTemp','alphaCaptureArtwork','alphaReleaseCapture'];
  function encoded(v){return encodeURIComponent(v).replace(/'/g,'%27');}
  function buildScript(name,payload,path){
    if(allowed.indexOf(name)<0)throw Error('Comando n\u00e3o permitido.');
    if(!path)throw Error('Caminho da extens\u00e3o indispon\u00edvel.');
    var arg=payload==null?'':encoded(JSON.stringify(payload));
    return "(function(){try{if(typeof AlphaFichasV120==='undefined'||AlphaFichasV120.version!=='1.3.0'){var f=new File(decodeURIComponent('"+encoded(path)+"'));if(!f.exists)throw Error('host.jsx nao encontrado: '+f.fsName);$.evalFile(f);}return AlphaFichasV120.invoke('"+name+"','"+arg+"');}catch(e){return 'ALPHA_HOST_ERROR:'+encodeURIComponent(String(e)+(e.line?' | linha '+e.line:''));}})()";
  }
  function parseReply(raw){
    var s=typeof raw==='string'?raw.replace(/^\uFEFF/,'').trim():'';
    if(s.indexOf('ALPHA_HOST_ERROR:')===0){var detail=s.slice(17);try{detail=decodeURIComponent(detail);}catch(ignored){}throw Error('Falha ao carregar o Illustrator: '+detail);}
    if(s==='EvalScript error.')throw Error('Falha do ExtendScript (EvalScript error.). Reinicie o Illustrator e abra o painel ALPHABETO Fichas 1.3.0.');
    if(!s || s==='undefined' || s==='null')throw Error('Resposta vazia ou inv\u00e1lida do Illustrator. Verifique se o painel 1.3.0 est\u00e1 instalado por inteiro.');
    var reply;
    try{reply=JSON.parse(s);}catch(e){throw Error('Resposta inv\u00e1lida do Illustrator: '+s.slice(0,350));}
    if(!reply || typeof reply!=='object' || Array.isArray(reply))throw Error('Resposta inv\u00e1lida do Illustrator: esperado um objeto.');
    return reply;
  }
  return {buildScript:buildScript,parseReply:parseReply};
}));

