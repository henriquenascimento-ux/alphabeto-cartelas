import React, { useState } from 'react';
import { ReferenceItem, CommentRecord, UserProfile } from '../types';
import {
  X,
  MessageSquare,
  Search,
  Download,
  Plus,
  Edit2,
  Paperclip,
  Send,
  Bold,
  Italic,
  Underline,
  List,
  Link2,
  CheckCircle2,
  FileText,
  User,
} from 'lucide-react';

interface CommentsModalProps {
  item: ReferenceItem | null;
  isOpen: boolean;
  onClose: () => void;
  comments: CommentRecord[];
  onAddComment: (comment: Omit<CommentRecord, 'id' | 'data'>) => Promise<boolean>;
  users: UserProfile[];
  currentUser: UserProfile;
}

export const CommentsModal: React.FC<CommentsModalProps> = ({
  item,
  isOpen,
  onClose,
  comments,
  onAddComment,
  users,
  currentUser,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [newAnotacao, setNewAnotacao] = useState('');
  const [newTitulo, setNewTitulo] = useState('');
  const [notificarDestino, setNotificarDestino] = useState('');
  const [saving, setSaving] = useState(false);
  const [showSuccessNotice, setShowSuccessNotice] = useState(false);

  // Filter comments for this reference
  const itemComments = item
    ? comments.filter(
        (c) =>
          c.referenceId === item.id
      )
    : [];

  const filteredComments = itemComments.filter(
    (c) =>
      c.anotacao.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.usuario.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.titulo && c.titulo.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item || !newAnotacao.trim() || saving) return;
    setSaving(true);

    const saved = await onAddComment({
      referenceId: item.id,
      refCode: item.ref,
      usuario: `adm/${currentUser.name.replace(/\s+/g, '')}`,
      titulo: newTitulo.trim() || 'Anotação de Fluxo',
      anotacao: newAnotacao.trim(),

    });

    setSaving(false);
    if (!saved) return;
    setNewAnotacao('');
    setNewTitulo('');

    setShowSuccessNotice(true);

  };

  const handleDownloadReport = () => {
    if (!item) return;
    const content = `COMENTÁRIOS E LIBERAÇÕES - ALPHAFLUX\nReferência: ${item.ref} - ${item.descComercial}\nColeção: ${item.mapa}\nData de Exportação: ${new Date().toLocaleString('pt-BR')}\n\n` +
      filteredComments
        .map(
          (c) =>
            `[${c.data}] Usuário: ${c.usuario}\nTítulo: ${c.titulo || 'Geral'}\nAnotação: ${c.anotacao}\n${c.arquivos ? 'Anexos: ' + c.arquivos.map((a) => a.name).join(', ') : ''}\n----------------------------------`
        )
        .join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `comentarios-${item.ref}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  if (!isOpen || !item) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/40 backdrop-blur-md">
      <div
        className="relative w-full max-w-5xl liquid-glass-modal border border-white/80 dark:border-slate-700/60 rounded-3xl shadow-xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/60 dark:border-slate-800/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200/50 flex items-center justify-center text-orange-600 dark:text-orange-400">
              <MessageSquare className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                Comentários • Ref. {item.ref}
                <span className="text-xs font-medium text-slate-400">
                  ({item.descComercial})
                </span>
              </h2>
              <p className="text-[11px] text-slate-400 font-medium">
                Histórico de registros, autorizações e chat entre setores da fábrica
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white bg-slate-100/70 hover:bg-slate-200/80 dark:bg-slate-800/70 rounded-full transition-colors cursor-pointer apple-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between px-6 py-3 border-b border-slate-200/60 dark:border-slate-800/60 gap-2 text-xs bg-white/40 dark:bg-slate-900/40">
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Pesquisar comentário..."
                className="pl-8.5 pr-3 py-1.5 rounded-full bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-slate-800 dark:text-slate-200 text-xs focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 focus:outline-none w-48 sm:w-64 transition-all"
              />
            </div>
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="text-slate-500 hover:text-slate-800 dark:hover:text-white px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-medium transition-colors cursor-pointer apple-press"
              >
                Limpar
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadReport}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium border border-slate-200/80 dark:border-slate-700 transition-colors shadow-2xs apple-press cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-400" />
              <span>Exportar TXT</span>
            </button>
          </div>
        </div>

        {/* Main Content Area: Left = Comments List, Right = Add Comment Form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-hidden">
          {/* Left: Historic comments (7 cols) */}
          <div className="lg:col-span-7 border-r border-slate-200/60 dark:border-slate-800/60 flex flex-col overflow-hidden">
            <div className="px-5 py-2.5 border-b border-slate-200/60 dark:border-slate-800/60 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span>Registros de Comunicação</span>
              <span className="font-mono text-[11px] text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40 px-2 py-0.5 rounded-full border border-orange-200/60">
                {filteredComments.length} anotações
              </span>
            </div>

            <div className="p-4 overflow-y-auto flex-1 space-y-3">
              {filteredComments.map((comm) => (
                <div
                  key={comm.id}
                  className="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/60 dark:border-slate-800 hover:border-orange-500/30 transition-all space-y-2 text-xs shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold text-[10px]">
                        {comm.usuario.charAt(comm.usuario.indexOf('/') + 1 || 0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-200">{comm.usuario}</div>
                        <div className="text-[10px] text-slate-400 font-medium">{comm.data}</div>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700 font-mono">
                        {item.mapa}
                      </span>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="text-slate-700 dark:text-slate-300 font-sans text-xs leading-relaxed">
                    {comm.anotacao}
                  </div>

                  {/* Files / Attachments if any */}
                  {comm.arquivos && comm.arquivos.length > 0 && (
                    <div className="pt-1 flex flex-wrap gap-2">
                      {comm.arquivos.map((file, fIdx) => (
                        <div
                          key={fIdx}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100/80 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-[11px] text-orange-600 dark:text-orange-400"
                        >
                          <Paperclip className="w-3 h-3" />
                          <span className="font-mono">{file.name}</span>
                          {file.size && <span className="text-slate-400">({file.size})</span>}
                        </div>
                      ))}
                    </div>
                  )}

                  {comm.notificado && (
                    <div className="text-[10px] text-slate-400 pt-0.5 font-medium">
                      Notificados: <span className="text-slate-600 dark:text-slate-300">{comm.notificado}</span>
                    </div>
                  )}
                </div>
              ))}

              {filteredComments.length === 0 && (
                <div className="p-8 text-center text-slate-400 text-xs">
                  Nenhum comentário encontrado com os filtros atuais.
                </div>
              )}
            </div>

            {/* Footer pagination info */}
            <div className="px-5 py-2.5 border-t border-slate-200/60 dark:border-slate-800/60 text-[11px] text-slate-400 flex items-center justify-between">
              <span>Página 1 de 1</span>
              <span>1 - {filteredComments.length} de {filteredComments.length}</span>
            </div>
          </div>

          {/* Right: Add Comment Form (5 cols) */}
          <div className="lg:col-span-5 p-5 flex flex-col overflow-y-auto bg-slate-50/40 dark:bg-slate-950/40">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                Adicionar Comentário
              </h3>
              {showSuccessNotice && (
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Registrado!
                </span>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs flex-1 flex flex-col">
              {/* Título */}
              <div>
                <label className="block text-slate-600 dark:text-slate-400 mb-1 font-medium">Título da Liberação</label>
                <input
                  type="text"
                  maxLength={150}
                  value={newTitulo}
                  onChange={(e) => setNewTitulo(e.target.value)}
                  placeholder="Ex: Separação ok! / Liberado para prensar..."
                  className="w-full px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 text-slate-900 dark:text-white focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 focus:outline-none transition-all"
                />
              </div>

              {/* Editor de Texto com Formatação */}
              <div className="flex-1 flex flex-col">
                <label className="block text-slate-600 dark:text-slate-400 mb-1 font-medium">Anotação Técnica</label>
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 overflow-hidden flex flex-col flex-1 shadow-2xs">
                  {/* Formatting tools */}
                  <div className="flex items-center gap-1 px-2.5 py-1.5 border-b border-slate-200/60 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-950/50">
                    <button
                      type="button"
                      onClick={() => setNewAnotacao((prev) => prev + ' **negrito** ')}
                      className="p-1 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 rounded-lg cursor-pointer transition-colors"
                      title="Negrito"
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewAnotacao((prev) => prev + ' *itálico* ')}
                      className="p-1 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 rounded-lg cursor-pointer transition-colors"
                      title="Itálico"
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewAnotacao((prev) => prev + ' <u>sublinhado</u> ')}
                      className="p-1 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 rounded-lg cursor-pointer transition-colors"
                      title="Sublinhado"
                    >
                      <Underline className="w-3.5 h-3.5" />
                    </button>
                    <div className="h-3 w-[1px] bg-slate-200 dark:bg-slate-800 mx-1" />
                    <button
                      type="button"
                      onClick={() => setNewAnotacao((prev) => prev + '\n- Item ')}
                      className="p-1 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 rounded-lg cursor-pointer transition-colors"
                      title="Lista"
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewAnotacao((prev) => prev + ' [link](url) ')}
                      className="p-1 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 rounded-lg cursor-pointer transition-colors"
                      title="Link"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[10px] text-slate-400 dark:text-slate-600 ml-auto font-mono">
                      Fonte Padrão
                    </span>
                  </div>

                  <textarea
                    rows={4}
                    maxLength={4000}
                    value={newAnotacao}
                    onChange={(e) => setNewAnotacao(e.target.value)}
                    placeholder="Digite sua anotação... Ex: sep ok! / passei pra prensar..."
                    className="w-full p-3 bg-transparent text-slate-900 dark:text-white text-xs focus:outline-none resize-none flex-1 font-sans placeholder:text-slate-400"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving || !newAnotacao.trim()}
                className="w-full py-2.5 rounded-full soft-ui-btn-primary disabled:opacity-40 text-slate-800 dark:text-[#F5F7FA] font-semibold text-xs flex items-center justify-center gap-2 shadow-2xs transition-all mt-2 cursor-pointer apple-press"
              >
                <Send className="w-3.5 h-3.5 text-orange-500" />
                <span>Salvar e Enviar Anotação</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
