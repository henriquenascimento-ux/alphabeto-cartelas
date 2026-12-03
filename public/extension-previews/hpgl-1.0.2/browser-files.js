(function () {
  'use strict';
  var current = null;
  function $(id) { return document.getElementById(id); }
  function status(text, error) {
    $('statusText').textContent = text;
    $('statusDot').className = 'status-dot' + (error ? ' error' : '');
  }
  function load(text, name) {
    try {
      if (!AlphaHPGL.isSupportedFileName(name) && !AlphaHPGL.looksLikeHPGL(text)) throw Error('Escolha um arquivo HPGL válido.');
      current = AlphaHPGL.parse(text, name);
      $('fileName').textContent = name;
      $('widthMetric').textContent = current.widthCm.toFixed(2).replace('.', ',') + ' cm';
      $('heightMetric').textContent = current.heightCm.toFixed(2).replace('.', ',') + ' cm';
      $('strokeMetric').textContent = String(current.strokes.length);
      $('pointMetric').textContent = String(current.pointCount);
      ['fileCard', 'previewCard', 'actionCard'].forEach(function (id) { $(id).classList.remove('hidden'); });
      AlphaHPGL.renderPreview($('previewCanvas'), current);
      status('Arquivo identificado. A importação no Adobe precisa da extensão instalada.');
    } catch (error) {
      current = null;
      ['fileCard', 'previewCard', 'actionCard'].forEach(function (id) { $(id).classList.add('hidden'); });
      status(error.message || 'Não foi possível abrir o arquivo.', true);
    }
  }
  async function open(file) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) return status('Use um arquivo HPGL de até 8 MB nesta prévia.', true);
    try { load(new TextDecoder('windows-1252').decode(await file.arrayBuffer()), file.name); }
    catch (error) { status('Não foi possível ler o arquivo.', true); }
  }
  function init() {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = '.plt,.hpgl,.hpg,.hp2,.txt,' + Array.from({ length: 100 }, function (_, index) { return '.r' + String(index).padStart(2, '0'); }).join(',');
    input.hidden = true;
    document.body.appendChild(input);
    input.addEventListener('change', function () { open(input.files[0]); input.value = ''; });
    ['openBtn', 'changeBtn'].forEach(function (id) {
      $(id).addEventListener('click', function (event) { event.stopImmediatePropagation(); input.click(); }, true);
    });
    $('dropZone').addEventListener('drop', function (event) {
      event.preventDefault(); event.stopImmediatePropagation(); $('dropZone').classList.remove('dragover');
      open(event.dataTransfer && event.dataTransfer.files[0]);
    }, true);
    $('importBtn').addEventListener('click', function (event) {
      event.stopImmediatePropagation(); status('Instale a extensão para importar este vetor no Illustrator ou Photoshop.');
    }, true);
    $('hostName').textContent = 'Prévia · Illustrator e Photoshop';
    $('modeHint').textContent = 'Teste a leitura do HPGL aqui. A importação no documento funciona na extensão instalada.';
    var example = document.createElement('button');
    example.type = 'button'; example.className = 'btn ghost compact'; example.style.marginTop = '12px';
    example.textContent = 'EXPERIMENTAR UM EXEMPLO';
    example.addEventListener('click', function () {
      load('IN;SP1;PU0,0;PD4000,0,4000,6000,0,6000,0,0;PU1000,1000;PD3000,1000,3000,5000,1000,5000,1000,1000;PU;SP0;', 'Exemplo-10x15cm.plt');
    });
    $('dropZone').appendChild(example);
    window.addEventListener('resize', function () { if (current) AlphaHPGL.renderPreview($('previewCanvas'), current); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
