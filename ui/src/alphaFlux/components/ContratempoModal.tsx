import React, { useState } from 'react';
import { ReferenceItem, Contratempo, UserProfile } from '../types';
import { X, AlertTriangle, CheckCircle2, Clock, Plus, Trash2, Check } from 'lucide-react';

interface ContratempoModalProps {
  item: ReferenceItem | null;
  isOpen: boolean;
  onClose: () => void;
  onAddContratempo: (itemId: string, contratempo: Contratempo) => Promise<boolean>;
  onResolveContratempo: (itemId: string, contratempoId: string) => void;
  currentUser: UserProfile;
}

export const ContratempoModal: React.FC<ContratempoModalProps> = ({
  item,
  isOpen,
  onClose,
  onAddContratempo,
  onResolveContratempo,
  currentUser,
}) => {
  const [saving, setSaving] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [observacoes, setObservacoes] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item || !motivo.trim() || saving) return;
    setSaving(true);

    const newContratempo: Contratempo = {
      id: `contra-${Date.now()}`,
      motivo: motivo.trim(),
      usuario: currentUser.name,
      data: new Date().toLocaleString('pt-BR'),
      resolvido: false,
      observacoes: observacoes.trim() || undefined,
    };

    const saved = await onAddContratempo(item.id, newContratempo);
    setSaving(false);
    if (!saved) return;
    setMotivo('');
    setObservacoes('');
  };

  if (!isOpen || !item) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md">
      <div
        className="relative w-full max-w-lg liquid-glass-modal border border-white/80 dark:border-slate-700/60 rounded-3xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/60 dark:border-slate-800/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/60 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Contratempos de Fábrica
              </h2>
              <p className="text-[11px] text-slate-400 font-medium">
                Ref. {item.ref} • Setor: {item.currentSector.replace('_', ' ')}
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

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          {/* Active alerts list */}
          <div className="space-y-2.5">
            <h3 className="font-bold text-slate-800 dark:text-slate-200 text-xs">
              Ocorrências Registradas
            </h3>

            {item.contratempos && item.contratempos.length > 0 ? (
              <div className="space-y-2.5">
                {item.contratempos.map((c) => (
                  <div
                    key={c.id}
                    className={`p-3.5 rounded-2xl border flex items-start justify-between gap-3 transition-all ${
                      c.resolvido
                        ? 'bg-slate-100/60 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800 text-slate-500'
                        : 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-500/30 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-semibold ${
                            c.resolvido ? 'line-through text-slate-400' : 'text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {c.motivo}
                        </span>
                        {c.resolvido && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-medium">
                            Resolvido
                          </span>
                        )}
                      </div>
                      {c.observacoes && (
                        <p className="text-[11.5px] text-slate-600 dark:text-slate-400 font-normal leading-relaxed">{c.observacoes}</p>
                      )}
                      <div className="text-[10px] text-slate-400 font-medium">
                        Registrado por {c.usuario} em {c.data}
                      </div>
                    </div>

                    {!c.resolvido && (
                      <button
                        onClick={() => onResolveContratempo(item.id, c.id)}
                        className="px-3 py-1 rounded-full border border-emerald-500/50 bg-white dark:bg-[#1C2024] hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 font-semibold text-[11px] shrink-0 transition-all cursor-pointer apple-press shadow-2xs flex items-center gap-1"
                      >
                        <Check className="w-3 h-3 text-emerald-500" />
                        <span>Resolver</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-white/60 dark:bg-slate-900/60 border border-slate-200/60 dark:border-slate-800/60 text-center text-slate-400">
                Nenhum contratempo ativo nesta peça. Fluxo operando normalmente.
              </div>
            )}
          </div>

          {/* New Contratempo Form */}
          <form onSubmit={handleAdd} className="pt-4 border-t border-slate-200/60 dark:border-slate-800/60 space-y-3.5">
            <h3 className="font-bold text-slate-800 dark:text-slate-200 text-xs flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
              Sinalizar Novo Contratempo
            </h3>

            <div>
              <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">Motivo do Contratempo</label>
              <select
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 text-slate-900 dark:text-white focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 focus:outline-none transition-all"
              >
                <option value="">Selecione o motivo...</option>
                <option value="Aguardando Aprovação de Bandeira">Aguardando Aprovação de Bandeira</option>
                <option value="Falta de Insumo / Aviamento no Almoxarifado">Falta de Insumo / Aviamento no Almoxarifado</option>
                <option value="Ajuste de Matriz pelo Desenhista">Ajuste de Matriz pelo Desenhista</option>
                <option value="Manutenção em Máquina / Calandra">Manutenção em Máquina / Calandra</option>
                <option value="Divergência de Medida / Modelagem">Divergência de Medida / Modelagem</option>
                <option value="Outro Contratempo">Outro Contratempo</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 dark:text-slate-300 mb-1 font-medium">Observações Adicionais</label>
              <textarea
                rows={2}
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Detalhes para que a equipe possa resolver com agilidade..."
                className="w-full p-3 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 text-slate-900 dark:text-white focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 focus:outline-none transition-all resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving || !motivo.trim()}
              className="w-full py-2.5 rounded-full soft-ui-btn-primary disabled:opacity-40 text-slate-800 dark:text-[#F5F7FA] font-semibold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer apple-press"
            >
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span>Registrar Contratempo no Card</span>
            </button>
          </form>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200/60 dark:border-slate-800/60 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium text-xs transition-colors cursor-pointer apple-press"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
