(function () {
  'use strict';
  // CEP readers may expect CommonJS exports. Document APIs are never simulated.
  window.exports = window.exports || {};
  var values = Object.create(null);
  try {
    Object.defineProperty(window, 'localStorage', { configurable: true, value: {
      getItem: function (key) { return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : null; },
      setItem: function (key, value) { values[key] = String(value); },
      removeItem: function (key) { delete values[key]; },
      clear: function () { values = Object.create(null); }
    } });
  } catch (error) { /* Some custom indexes already handle unavailable storage. */ }
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') window.parent.postMessage({ type: 'alphabeto-preview-close' }, '*');
  });
  document.addEventListener('DOMContentLoaded', function () {
    var draft = document.getElementById('draft-status');
    if (draft) {
      function explainDraft() {
        if (draft.textContent.indexOf('neste computador') !== -1) draft.textContent = 'Rascunho temporário desta prévia';
      }
      explainDraft();
      new MutationObserver(explainDraft).observe(draft, { childList: true, characterData: true, subtree: true });
    }
  });
})();
