(function (global) {
  'use strict';
  class SharedPromptLibrary {
    constructor(options) {
      this.options = options;
      this.snapshot = { entries: options.initialRecords, updatedAt: null, legacyRevision: null, ready: false };
      this.writing = false; this.revision = 0;
    }
    get ready() { return this.snapshot.ready; }
    pauseReads() { ++this.revision; }
    async request(options) {
      const response = await fetch('/api/prompts/library', { cache: 'no-store', ...options });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 401) this.options.onUnauthorized?.();
        throw new Error(data.message || 'Não foi possível carregar a biblioteca.');
      }
      return data;
    }
    accept(data) {
      const entries = this.options.normalize(data.entries);
      this.snapshot = { entries, updatedAt: data.updatedAt, legacyRevision: data.legacyRevision, ready: true };
      this.options.onRecords(entries);
    }
    async load() {
      if (this.writing) return false;
      const revision = ++this.revision;
      if (!this.ready) this.options.onStatus('Carregando biblioteca do site…');
      try {
        const data = await this.request();
        if (revision !== this.revision) return false;
        this.accept(data); this.options.onStatus('Biblioteca salva no site · disponível para a equipe');
        return true;
      } catch (error) {
        if (revision === this.revision) { this.snapshot.ready = false; this.options.onError(error.message || 'Biblioteca indisponível.'); }
        return false;
      } finally { if (revision === this.revision) this.options.onBusyChange?.(); }
    }
    async save(candidate) {
      if (!this.ready || this.writing) { this.options.onError('Aguarde a biblioteca carregar ou concluir o salvamento.'); return false; }
      const current = this.snapshot;
      this.writing = true; ++this.revision;
      this.options.onBusyChange?.(); this.options.onStatus('Salvando biblioteca no site…');
      try {
        const entries = this.options.normalize(typeof candidate === 'function' ? candidate(current.entries) : candidate);
        const data = await this.request({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ entries, expectedUpdatedAt: current.updatedAt, legacyRevision: current.legacyRevision }) });
        this.accept(data); this.options.onStatus('Biblioteca salva no site · disponível para a equipe');
        return true;
      } catch (error) { this.options.onError(error.message || 'Não foi possível salvar.'); return false; }
      finally { this.writing = false; this.options.onBusyChange?.(); }
    }
  }
  global.AlphaPromptsStorage = { create: options => new SharedPromptLibrary(options) };
})(window);
