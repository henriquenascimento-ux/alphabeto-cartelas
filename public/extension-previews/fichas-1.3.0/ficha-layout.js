/* Local layout model: millimetres, text baselines, shared by SVG and Illustrator. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.AlphaFichaLayout=api;}(typeof window!=='undefined'?window:this,function(){
 'use strict';
 var MM=72/25.4;
 function build(f,assets,measure){
  assets=assets||{};var nodes=[],issues=[],orange='#FF8300',dark='#18181B',muted='#A1A1AA';
  measure=measure||function(s,size){return String(s).length*size/MM*.52;};
  function rect(x,y,w,h,fill,stroke,r){nodes.push({kind:'rect',x:x,y:y,w:w,h:h,fill:fill||null,stroke:stroke||null,r:r||0});}
  function card(x,y,w,h,shade){rect(x,y,w,h,shade?'#F9FAFB':'#FFFFFF','#E4E4E7',2.5);}
  function text(s,x,y,size,color,width,align,bold,field){
   s=String(s==null?'':s).replace(/[\r\n]+/g,' ');var desired=size||7,min=field?5.5:5;
   if(width&&measure(s,desired,bold)>width){desired=Math.max(min,desired*width/measure(s,desired,bold));if(measure(s,desired,bold)>width+.1&&field)issues.push(field+': o texto é longo para a A4. Abrevie este campo.');}
   nodes.push({kind:'text',text:s,x:x,y:y,size:desired,color:color||dark,width:width||null,align:align||'left',bold:!!bold,field:field||null});
  }
  function label(s,x,y){text(s,x,y,6.2,muted,null,null,true);}
  function field(title,value,x,y,w,size){label(title.toUpperCase(),x,y);text(value||'—',x,y+4.2,size||7.2,dark,w,null,true,title);}
  function paragraph(value,x,y,w,lineHeight,maxLines,fieldName){
   var lines=[],size=7,s=String(value||'');s.split(/\r?\n/).forEach(function(p){var line='';p.split(/\s+/).forEach(function(word){if(!word)return;var next=line?line+' '+word:word;if(measure(next,size,false)>w&&line){lines.push(line);line=word;}else line=next;
    while(measure(line,size,false)>w){var end=line.length-1;while(end>1&&measure(line.slice(0,end),size,false)>w)end--;lines.push(line.slice(0,end));line=line.slice(end);}
   });lines.push(line);});
   if(lines.length>maxLines)issues.push(fieldName+': há '+lines.length+' linhas; este espaço comporta '+maxLines+'. Resuma o texto.');
   lines.slice(0,maxLines).forEach(function(line,i){text(line,x,y+i*lineHeight,size,'#27272A',w,null,false);});
  }
  function image(asset,x,y,w,h,name){
   var a=assets[asset];if(!a){text(name,x+w/2,y+h/2,7,muted,w-4,'center',false);return;}
   var ratio=Number(a.width)/Number(a.height);if(!isFinite(ratio)||ratio<=0)ratio=1;
   var iw=w,ih=iw/ratio;if(ih>h){ih=h;iw=ih*ratio;}
   nodes.push({kind:'image',asset:asset,x:x+(w-iw)/2,y:y+(h-ih)/2,w:iw,h:ih});
  }
  function colorRow(c,index,x,y,w,h,compact){
   var n=String(c.tela==null?index+1:c.tela);if(n.length===1)n='0'+n;
   text(n,x,y+h*.57,6.5,muted,6);var sw=Math.min(12,Math.max(6,h-2.4));rect(x+7,y+1.2,sw,sw,c.hex,'#27272A',1.3);
   var tx=x+9.5+sw,tw=w-(tx-x)-18;
   text(c.name||'Cor não definida',tx,y+h*.39,compact?6.8:7.8,dark,tw,null,true,'Nome da cor '+n);
   text(c.reference||'Sem referência',tx,y+h*.68,6.5,'#1E3A8A',tw,null,true,'Referência da cor '+n);
   if(c.paletteTitle)text(c.paletteTitle,tx,y+h*.9,5.5,muted,tw,null,false,'Cartela da cor '+n);
   text(c.hex,x+w,y+h*.58,compact?5.3:6,orange,17,'right',true);
   if(c.complement){text(c.complement,x+w,y+h*.9,5.5,dark,17,'right',false,'Complemento da cor '+n);}
   rect(x,y+h-.1,w,.12,'#F4F4F5');
  }
  rect(0,0,210,297,'#FFFFFF');nodes.push({kind:'image',asset:'logo',x:10,y:12,w:34,h:34*42/139});
  var sub=f.type==='sublimation',cs=f.colors||[];
  text(sub?'FICHA TÉCNICA DE SUBLIMAÇÃO':'FICHA TÉCNICA DE SILK',200,14,7.2,muted,82,'right',true);
  text(sub?'SUBLIMAÇÃO':'SILK',200,22,18,orange,68,'right',true);rect(10,29,190,.8,orange);
  if(!sub){
   field('Desenhista',f.designer,76,20,26,7.3);field('Modelista',f.patternMaker,108,20,26,7.3);
   card(10,32,122,18);field('Identificação do produto',f.code,14,37,41,15);field('Tecido',f.fabric,60,37,28,7);field('Linha / trabalho',f.jobLine,93,37,35,7);
   card(10,52.5,122,28);label('OBSERVAÇÕES:',14,57.5);paragraph(f.observations,14,63,114,3.8,4,'Observações');
   card(10,84,50,13,true);field('Fundo',f.background,12,88,46,7);
   card(63,84,38,13,true);field('Combinação',f.combination,65,88,34,7);
   card(104,84,28,13,true);field('Preço',f.price,106,88,24,7);
   card(10,100,122,179);text('CORES DA ESTAMPA',14,106,8,dark,null,null,true);
   rect(102,102,26,5,'#FFF7ED','#FED7AA',1);text(f.profileName||'Cores Digitais',115,105.5,5.5,'#EA580C',24,'center',true);
   rect(12,108.5,118,.2,'#F4F4F5');var rh=Math.min(16.5,167/Math.max(cs.length,10));
   cs.forEach(function(c,i){colorRow(c,i,14,109.5+i*rh,114,rh,false);});
   [{asset:'art',title:'ARTE / PEÇA',y:32,name:'Arte / peça da estampa'},{asset:'close',title:'CLOSE ESTAMPA',y:131.5,name:'Close da estampa'}].forEach(function(c){
    card(136,c.y,64,96);text(c.title,140,c.y+6,7.3,dark,null,null,true);
    text(f.placement||'FRENTE',196,c.y+6,6,orange,26,'right',true,'Localização');card(139,c.y+8.5,58,79,true);
    image(c.asset,140,c.y+9.5,56,77,c.name);text(f.grade||'—',168,c.y+93,7,dark,56,'center',true,'Grade');
   });
   card(136,231,64,48,true);field('Produção',f.production,140,235,56,8.5);
   [['MÁQUINA',f.machine],['FORNECEDOR',f.supplier],['PONTO',f.point],['ÂNGULO',f.angle],['LINHAS/CM',f.lines]].forEach(function(pair,i){label(pair[0],140,246+i*6.1);text(pair[1]||'—',196,246+i*6.1,7,dark,32,'right',true,pair[0]);});
  }else{
   card(10,32,190,43);
   field('Referência',f.code,14,37,40,14);field('Linha / trabalho',f.jobLine,59,37,52,8);field('Desenhista',f.designer,116,37,36,8);field('Modelista',f.patternMaker,157,37,39,8);
   rect(14,46,182,.15,'#F4F4F5');
   [['TECIDO',f.fabric],['LOCALIZAÇÃO',f.placement],['GRADE',f.grade]].forEach(function(pair,i){field(pair[0],pair[1],14+i*62,51,58,7.5);});
   [['FUNDO',f.background],['COMBINAÇÃO',f.combination],['PREÇO',f.price]].forEach(function(pair,i){field(pair[0],pair[1],14+i*62,63,58,7.5);});
   card(10,78,190,24);label('OBSERVAÇÕES:',14,83);paragraph(f.observations,14,88,182,3.4,3,'Observações');
   card(10,105,190,80);text('FOTOS DA ESTAMPA',14,111,8,dark,null,null,true);
   if(assets.close){card(13,114,90,67,true);card(107,114,90,67,true);image('art',14,115,88,65,'Arte / peça');image('close',108,115,88,65,'Close');}
   else{card(13,114,184,67,true);image('art',14,115,182,65,'Adicionar foto da estampa');}
   card(10,188,190,63);text('CORES DA ESTAMPA',14,194,8,dark,null,null,true);
   rect(162,190,34,5,'#FFF7ED','#FED7AA',1);text(f.profileName||'Cores Digitais',179,193.5,5.5,'#EA580C',32,'center',true);
   var rows=Math.max(1,Math.ceil(cs.length/2)),rowH=Math.min(14,53/rows);
   cs.forEach(function(c,i){colorRow(c,i,i%2?109:14,196+Math.floor(i/2)*rowH,87,rowH,true);});
   card(10,254,190,25,true);
   [['PRODUÇÃO',f.production],['MÁQUINA',f.machine],['FORNECEDOR',f.supplier],['PONTO',f.point],['ÂNGULO',f.angle],['LINHAS/CM',f.lines]].forEach(function(pair,i){field(pair[0],pair[1],14+(i%3)*62,259+Math.floor(i/3)*10,58,7.5);});
  }
  rect(10,285,190,.25,'#E4E4E7');text('ALPHA CARTELAS · FICHA TÉCNICA',10,289,7,muted,null,null,true);text('DESENVOLVIDO POR HENRIQUE DESIGN',200,289,7,orange,95,'right',true);
  return{width:210,height:297,nodes:nodes,issues:issues};
 }
 function render(container,scene,assets){
  var ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 210 297');svg.setAttribute('role','img');svg.setAttribute('aria-label','Ficha técnica A4');
  scene.nodes.forEach(function(n){var el;
   if(n.kind==='rect'){el=document.createElementNS(ns,'rect');['x','y'].forEach(function(k){el.setAttribute(k,n[k]);});el.setAttribute('width',n.w);el.setAttribute('height',n.h);el.setAttribute('rx',n.r||0);el.setAttribute('fill',n.fill||'none');el.setAttribute('stroke',n.stroke||'none');el.setAttribute('stroke-width','.18');}
   else if(n.kind==='text'){el=document.createElementNS(ns,'text');el.setAttribute('x',n.x);el.setAttribute('y',n.y);el.setAttribute('font-family','Arial, Helvetica, sans-serif');el.setAttribute('font-size',n.size/MM);el.setAttribute('font-weight',n.bold?'700':'400');el.setAttribute('fill',n.color);el.setAttribute('text-anchor',n.align==='right'?'end':n.align==='center'?'middle':'start');el.textContent=n.text;}
   else if(n.kind==='image'){var a=assets[n.asset];if(!a)return;el=document.createElementNS(ns,'image');el.setAttribute('x',n.x);el.setAttribute('y',n.y);el.setAttribute('width',n.w);el.setAttribute('height',n.h);el.setAttribute('preserveAspectRatio','xMidYMid meet');el.setAttribute('href',a.src);el.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href',a.src);}
   if(el)svg.appendChild(el);
  });container.textContent='';container.appendChild(svg);return svg;
 }
 return{build:build,render:render,MM:MM};
}));
