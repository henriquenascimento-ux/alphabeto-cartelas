(function () {
  "use strict";

  var state = { filePath: null, document: null, host: "UNKNOWN", hostLabel: "Adobe" };
  var fs = null, path = null, os = null;
  try { fs = require("fs"); path = require("path"); os = require("os"); } catch (e) {}

  function $(id) { return document.getElementById(id); }
  function cepEval(script, callback) {
    if (window.__adobe_cep__ && window.__adobe_cep__.evalScript) {
      window.__adobe_cep__.evalScript(script, callback || function () {});
    } else {
      if (callback) callback("ERROR|CEP indisponível");
    }
  }
  function q(s) { return JSON.stringify(String(s)); }
  function setStatus(text, kind) {
    $("statusText").textContent = text;
    $("statusDot").className = "status-dot" + (kind ? " " + kind : "");
  }
  function showLoaded(show) {
    ["fileCard", "previewCard", "actionCard"].forEach(function (id) { $(id).classList.toggle("hidden", !show); });
  }
  function extensionOf(p) {
    var name = String(p || "").replace(/\\/g, "/").split("/").pop();
    var ix = name.lastIndexOf(".");
    return ix >= 0 ? name.slice(ix).toLowerCase() : "";
  }
  function detectHost() {
    try {
      var env = JSON.parse(window.__adobe_cep__.getHostEnvironment());
      state.host = env.appId || "UNKNOWN";
      state.hostLabel = state.host === "ILST" ? "Adobe Illustrator" : state.host === "PHSP" ? "Adobe Photoshop" : (env.appName || "Adobe");
      $("hostName").textContent = "Painel para " + state.hostLabel;
      $("importBtn").textContent = state.host === "ILST" ? "IMPORTAR NO ILLUSTRATOR" : state.host === "PHSP" ? "IMPORTAR NO PHOTOSHOP" : "IMPORTAR NO ADOBE";
      $("modeHint").textContent = state.host === "ILST" ? "O desenho entra como vetor editável no documento." : state.host === "PHSP" ? "O desenho entra como Objeto Inteligente vetorial incorporado." : "Abra no Illustrator ou Photoshop.";
    } catch (e) {
      $("hostName").textContent = "ALPHA HPGL CONVERTER";
    }
  }
  function latin1BufferToString(buf) {
    try { return buf.toString("latin1"); } catch (e) { return buf.toString("binary"); }
  }
  function loadFile(filePath) {
    if (!fs || !path) { setStatus("Node.js não está disponível no CEP.", "error"); return; }
    if (!filePath) return;
    var ext = extensionOf(filePath);
    try {
      setStatus("Identificando arquivo HPGL...", "working");
      var raw = fs.readFileSync(filePath);
      var text = latin1BufferToString(raw);
      var name = path.basename(filePath);
      var byName = AlphaHPGL.isSupportedFileName(filePath);
      var byContent = AlphaHPGL.looksLikeHPGL(text);
      if (!byName && !byContent) {
        throw new Error("Este arquivo não foi identificado como HPGL. Extensão: " + (ext || "sem extensão"));
      }
      var doc = AlphaHPGL.parse(text, name);
      state.filePath = filePath; state.document = doc;
      $("fileName").textContent = name;
      $("widthMetric").textContent = doc.widthCm.toFixed(2).replace(".", ",") + " cm";
      $("heightMetric").textContent = doc.heightCm.toFixed(2).replace(".", ",") + " cm";
      $("strokeMetric").textContent = String(doc.strokes.length);
      $("pointMetric").textContent = String(doc.pointCount);
      showLoaded(true);
      AlphaHPGL.renderPreview($("previewCanvas"), doc);
      setStatus("HPGL identificado e pronto para importar.");
    } catch (e) {
      showLoaded(false); state.filePath = null; state.document = null;
      setStatus((e && e.message) ? e.message : String(e), "error");
    }
  }
  function chooseFile() {
    setStatus("Selecione um arquivo HPGL...", "working");
    cepEval("AlphaHPGLHost.chooseFile()", function (result) {
      if (!result || result === "CANCEL") { setStatus("Seleção cancelada."); return; }
      if (String(result).indexOf("ERROR|") === 0) { setStatus(String(result).slice(6), "error"); return; }
      loadFile(result);
    });
  }
  function tempSvgPath() {
    var base = state.document.sourceName.replace(/[^a-zA-Z0-9_.-]+/g, "_").replace(/\.[^.]+$/, "");
    var stamp = new Date().getTime();
    return path.join(os.tmpdir(), "alpha_hpgl_" + base + "_" + stamp + ".svg");
  }
  function importCurrent() {
    if (!state.document || !state.filePath || !fs || !path || !os) return;
    try {
      $("importBtn").disabled = true;
      setStatus("Preparando vetor para o Adobe...", "working");
      var svg = AlphaHPGL.toSvg(state.document, { preserveRealSize: true });
      var tempPath = tempSvgPath();
      fs.writeFileSync(tempPath, svg, { encoding: "utf8" });
      var call = "AlphaHPGLHost.importSvg(" + q(tempPath) + "," + Number(state.document.widthMm).toFixed(6) + "," + Number(state.document.heightMm).toFixed(6) + "," + q(state.document.sourceName) + ")";
      cepEval(call, function (result) {
        $("importBtn").disabled = false;
        try { fs.unlinkSync(tempPath); } catch (ignore) {}
        result = String(result || "");
        if (result.indexOf("OK|") === 0) setStatus(result.slice(3));
        else if (result.indexOf("ERROR|") === 0) setStatus(result.slice(6), "error");
        else setStatus(result || "Não foi possível concluir a importação.", "error");
      });
    } catch (e) {
      $("importBtn").disabled = false;
      setStatus((e && e.message) ? e.message : String(e), "error");
    }
  }
  function initDragDrop() {
    var zone = $("dropZone");
    ["dragenter", "dragover"].forEach(function (evt) {
      zone.addEventListener(evt, function (e) { e.preventDefault(); e.stopPropagation(); zone.classList.add("dragover"); });
    });
    ["dragleave", "drop"].forEach(function (evt) {
      zone.addEventListener(evt, function (e) { e.preventDefault(); e.stopPropagation(); zone.classList.remove("dragover"); });
    });
    zone.addEventListener("drop", function (e) {
      var files = e.dataTransfer && e.dataTransfer.files;
      if (!files || !files.length) return;
      var p = files[0].path || files[0].name;
      if (!p) { setStatus("Não foi possível obter o caminho do arquivo.", "error"); return; }
      loadFile(p);
    });
  }
  function init() {
    detectHost();
    $("openBtn").addEventListener("click", chooseFile);
    $("changeBtn").addEventListener("click", chooseFile);
    $("importBtn").addEventListener("click", importCurrent);
    initDragDrop();
    window.addEventListener("resize", function () { if (state.document) AlphaHPGL.renderPreview($("previewCanvas"), state.document); });
    setStatus("Pronto para importar.");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
