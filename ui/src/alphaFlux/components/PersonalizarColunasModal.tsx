import React, { useState, useEffect } from 'react';
import { SectorConfig, UserProfile, UserColumnPreferences } from '../types';
import {
  X,
  Eye,
  EyeOff,
  RotateCcw,
  Check,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Columns3,
  HelpCircle,
  GripVertical,
} from 'lucide-react';

interface PersonalizarColunasModalProps {
  isOpen: boolean;
  onClose: () => void;
  sectors: SectorConfig[];
  currentUser: UserProfile;
  currentPreferences: UserColumnPreferences;
  onSavePreferences: (prefs: UserColumnPreferences) => void;
  itemsCountBySector: Record<string, number>;
}

export const PersonalizarColunasModal: React.FC<PersonalizarColunasModalProps> = ({
  isOpen,
  onClose,
  sectors,
  currentUser,
  currentPreferences,
  onSavePreferences,
  itemsCountBySector,
}) => {
  // Lista ordenada local de setores
  const [orderedSectors, setOrderedSectors] = useState<SectorConfig[]>([]);
  // IDs das colunas ocultas
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());

  // Inicializa o estado com as preferências atuais
  useEffect(() => {
    if (!isOpen) return;

    const hiddenSet = new Set(currentPreferences.hiddenColumnIds || []);
    setHiddenIds(hiddenSet);

    // Reordena os setores com base na ordem personalizada salva ou ordem padrão
    const sectorsCopy = [...sectors];
    if (currentPreferences.columnOrder && currentPreferences.columnOrder.length > 0) {
      const orderMap = new Map(currentPreferences.columnOrder.map((id, index) => [id, index]));
      sectorsCopy.sort((a, b) => {
        const orderA = orderMap.has(a.id) ? orderMap.get(a.id)! : 999 + a.order;
        const orderB = orderMap.has(b.id) ? orderMap.get(b.id)! : 999 + b.order;
        return orderA - orderB;
      });
    } else {
      sectorsCopy.sort((a, b) => a.order - b.order);
    }

    setOrderedSectors(sectorsCopy);
  }, [isOpen, sectors, currentPreferences]);

  if (!isOpen) return null;

  // Alternar visibilidade de uma coluna
  const toggleColumnVisibility = (sectorId: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(sectorId)) {
        next.delete(sectorId);
      } else {
        // Garantir que não oculte todas as colunas (deixar pelo menos 1)
        if (next.size >= orderedSectors.length - 1) {
          return prev;
        }
        next.add(sectorId);
      }
      return next;
    });
  };

  // Mover coluna para cima na ordem
  const moveUp = (index: number) => {
    if (index <= 0) return;
    setOrderedSectors((prev) => {
      const updated = [...prev];
      const temp = updated[index];
      updated[index] = updated[index - 1];
      updated[index - 1] = temp;
      return updated;
    });
  };

  // Mover coluna para baixo na ordem
  const moveDown = (index: number) => {
    if (index >= orderedSectors.length - 1) return;
    setOrderedSectors((prev) => {
      const updated = [...prev];
      const temp = updated[index];
      updated[index] = updated[index + 1];
      updated[index + 1] = temp;
      return updated;
    });
  };

  // Atalho inteligente: "Mostrar somente meus setores"
  const handleShowOnlyMySectors = () => {
    const roleLower = (currentUser.role || '').toLowerCase();
    const groupLower = (currentUser.sectorGroup || '').toLowerCase();
    const nameLower = (currentUser.name || '').toLowerCase();

    const isDesenhista =
      roleLower.includes('desenho') ||
      roleLower.includes('desenhista') ||
      groupLower.includes('desenho') ||
      nameLower.includes('henrique');

    const isCorte =
      roleLower.includes('corte') || groupLower.includes('corte');

    const isEstilista =
      roleLower.includes('estilo') || roleLower.includes('estilista') || groupLower.includes('estilo');

    const targetVisibleIds = new Set<string>();

    orderedSectors.forEach((sec) => {
      const secName = sec.name.toLowerCase();
      const secId = sec.id.toLowerCase();

      if (isDesenhista) {
        // Setores prioritários de desenho e arte (incluindo as novas colunas globais)
        const userFirstName = nameLower.split(' ')[0] || '';
        const isMyDesignerCol = Boolean(
          userFirstName && (secId.includes(userFirstName) || secName.includes(userFirstName))
        );
        const isGeneralDrawingStage =
          secId === 'mesa_desenho' ||
          secId === 'aprovacao_desenho' ||
          secId === 'desenho_aprovado' ||
          secId === 'peca_sem_desenho' ||
          secId === 'prod_sublimacao' ||
          secId === 'distribuicao_bb' ||
          secId === 'programa_bordado' ||
          secId.startsWith('p_desenhar') ||
          secId.startsWith('desenhando');

        if (
          isMyDesignerCol ||
          isGeneralDrawingStage ||
          secId.includes('silk') ||
          secId.includes('sublim') ||
          secId.includes('bordado') ||
          secId.includes('mostruario') ||
          secName.includes('silk') ||
          secName.includes('sublim') ||
          secName.includes('bordado') ||
          secName.includes('desenho')
        ) {
          targetVisibleIds.add(sec.id);
        }
      } else if (isCorte) {
        // Setores prioritários de corte
        if (
          secId.includes('corte') ||
          secId.includes('pre_corte') ||
          secId.includes('almoxarifado') ||
          secName.includes('corte')
        ) {
          targetVisibleIds.add(sec.id);
        }
      } else if (isEstilista) {
        // Setores de estilo
        if (
          secId.includes('pre_corte') ||
          secId.includes('silk') ||
          secId.includes('mostruario') ||
          secName.includes('mostruário')
        ) {
          targetVisibleIds.add(sec.id);
        }
      } else {
        // Padrão geral: metade inicial
        targetVisibleIds.add(sec.id);
      }
    });

    // Se encontrou algum setor, oculta os que não estão na lista
    if (targetVisibleIds.size > 0) {
      const newHidden = new Set<string>();
      orderedSectors.forEach((sec) => {
        if (!targetVisibleIds.has(sec.id)) {
          newHidden.add(sec.id);
        }
      });
      setHiddenIds(newHidden);
    }
  };

  // Mostrar todas as colunas
  const handleShowAll = () => {
    setHiddenIds(new Set());
  };

  // Restaurar configuração padrão global do sistema
  const handleResetToDefault = () => {
    setHiddenIds(new Set());
    const defaultSorted = [...sectors].sort((a, b) => a.order - b.order);
    setOrderedSectors(defaultSorted);
  };

  // Salvar alterações
  const handleSave = () => {
    const updatedPreferences: UserColumnPreferences = {
      userId: currentUser.id,
      hiddenColumnIds: Array.from(hiddenIds),
      columnOrder: orderedSectors.map((s) => s.id),
    };

    onSavePreferences(updatedPreferences);
    onClose();
  };

  const visibleCount = orderedSectors.length - hiddenIds.size;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#1C2024] rounded-3xl shadow-2xl border border-slate-200/80 dark:border-[#2D3339] flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-[#2D3339] flex items-start justify-between shrink-0 bg-slate-50/50 dark:bg-[#171A1E]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200/60 dark:border-orange-800/50 flex items-center justify-center text-orange-600 dark:text-orange-400 shrink-0 shadow-2xs">
              <Columns3 className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-[#F5F7FA] flex items-center gap-2">
                Personalizar Colunas do Kanban
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300">
                  Visualização Pessoal
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#B4BDC8] mt-0.5">
                Adapte as colunas visíveis e a ordem para o usuário <strong className="text-slate-700 dark:text-[#F5F7FA] font-semibold">{currentUser.name}</strong>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 dark:text-[#B4BDC8] hover:text-slate-600 dark:hover:text-[#F5F7FA] hover:bg-slate-100 dark:hover:bg-[#2A3036] transition-colors cursor-pointer"
            title="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Card informativo de escopo individual */}
        <div className="px-6 pt-4 pb-2 shrink-0">
          <div className="p-3 rounded-2xl bg-amber-50/80 dark:bg-[#23282D] border border-amber-200/60 dark:border-[#3A424A] flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
            <HelpCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
            <div className="leading-relaxed text-[11.5px]">
              <strong>Essa personalização pertence apenas a você:</strong> ocultar uma coluna da sua tela <em>não exclui</em> nada do sistema global. Outros membros continuam visualizando normalmente e você ainda pode enviar cards para ela pelo menu <em>Mover para...</em>.
            </div>
          </div>

          {/* Botões de Ação Rápida */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShowOnlyMySectors}
              className="px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100/90 dark:bg-orange-950/40 dark:hover:bg-orange-900/50 text-orange-700 dark:text-orange-300 border border-orange-200/70 dark:border-orange-800/60 text-xs font-semibold flex items-center gap-1.5 transition-all apple-press cursor-pointer"
              title="Aplica perfil rápido com setores da sua especialidade"
            >
              <Sparkles className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
              <span>Mostrar somente meus setores</span>
            </button>

            <button
              type="button"
              onClick={handleShowAll}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-[#23282D] dark:hover:bg-[#2A3036] text-slate-700 dark:text-[#F5F7FA] border border-transparent dark:border-[#2D3339] text-xs font-medium transition-all apple-press cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Mostrar todas ({orderedSectors.length})</span>
            </button>

            <button
              type="button"
              onClick={handleResetToDefault}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-[#23282D] dark:hover:bg-[#2A3036] text-slate-600 dark:text-[#B4BDC8] border border-transparent dark:border-[#2D3339] text-xs font-medium transition-all apple-press cursor-pointer ml-auto"
              title="Voltar para a ordem e visibilidade oficiais globais"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restaurar padrão</span>
            </button>
          </div>
        </div>

        {/* Lista de Colunas com ordenação e visibilidade */}
        <div className="flex-1 overflow-y-auto px-6 py-2 space-y-2 custom-scrollbar">
          <div className="text-[11px] font-bold text-slate-400 dark:text-[#7F8A96] uppercase tracking-wider px-1 pt-1 pb-1 flex items-center justify-between">
            <span>Colunas do Kanban ({visibleCount} visíveis)</span>
            <span>Ordem de Exibição</span>
          </div>

          {orderedSectors.map((sector, index) => {
            const isHidden = hiddenIds.has(sector.id);
            const count = itemsCountBySector[sector.id] || 0;

            return (
              <div
                key={sector.id}
                className={`flex items-center justify-between p-2.5 rounded-2xl border transition-all duration-150 ${
                  isHidden
                    ? 'bg-slate-50/70 dark:bg-[#171A1E] border-slate-200/50 dark:border-[#2D3339]/60 opacity-60 dark:hover:bg-[#1C2024]'
                    : 'bg-white dark:bg-[#23282D] border-slate-200/80 dark:border-[#2D3339] shadow-2xs hover:border-orange-300 dark:hover:border-[#3A424A] dark:hover:bg-[#2A3036]'
                }`}
              >
                {/* Lado Esquerdo: Checkbox de Visibilidade + Cor + Nome */}
                <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
                  <button
                    type="button"
                    onClick={() => toggleColumnVisibility(sector.id)}
                    className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                      isHidden
                        ? 'border border-slate-300 dark:border-[#3A424A] bg-slate-100 dark:bg-[#171A1E] text-transparent'
                        : 'border border-orange-500/60 bg-white dark:bg-[#1C2024] text-orange-600 dark:text-orange-400 shadow-2xs'
                    }`}
                    title={isHidden ? 'Clique para mostrar coluna' : 'Clique para ocultar coluna'}
                  >
                    <Check className={`w-4 h-4 stroke-[3] ${isHidden ? 'opacity-0' : 'opacity-100'}`} />
                  </button>

                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/10"
                    style={{ backgroundColor: sector.color || '#f97316' }}
                  />

                  <div className="min-w-0 flex flex-col text-left">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-xs font-bold truncate ${
                          isHidden
                            ? 'text-slate-500 dark:text-[#7F8A96] line-through'
                            : 'text-slate-800 dark:text-[#F5F7FA]'
                        }`}
                      >
                        {sector.name}
                      </span>
                      {sector.group && (
                        <span className="text-[9.5px] px-1.5 py-0.2 rounded-md font-medium bg-slate-100 dark:bg-[#171A1E] text-slate-500 dark:text-[#B4BDC8] border border-slate-200/50 dark:border-[#2D3339]">
                          {sector.group}
                        </span>
                      )}
                      {count > 0 && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded-full font-semibold bg-slate-100 dark:bg-[#171A1E] text-slate-500 dark:text-[#B4BDC8] border border-transparent dark:border-[#2D3339]">
                          {count} {count === 1 ? 'peça' : 'peças'}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-[#7F8A96]">
                      {isHidden ? 'Oculta da sua visualização' : 'Visível no seu Kanban'}
                    </span>
                  </div>
                </div>

                {/* Lado Direito: Botões de Ordenação e Ação Rápida */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveUp(index)}
                    disabled={index === 0}
                    className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-400 dark:text-[#B4BDC8] hover:text-slate-700 dark:hover:text-[#F5F7FA] hover:bg-slate-100 dark:hover:bg-[#2A3036] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    title="Mover coluna para a esquerda (mais cedo no fluxo)"
                  >
                    <ArrowUp className="w-3.5 h-3.5 stroke-[2]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => moveDown(index)}
                    disabled={index === orderedSectors.length - 1}
                    className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-400 dark:text-[#B4BDC8] hover:text-slate-700 dark:hover:text-[#F5F7FA] hover:bg-slate-100 dark:hover:bg-[#2A3036] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                    title="Mover coluna para a direita (mais tarde no fluxo)"
                  >
                    <ArrowDown className="w-3.5 h-3.5 stroke-[2]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleColumnVisibility(sector.id)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-all ml-1 cursor-pointer ${
                      isHidden
                        ? 'bg-slate-100 hover:bg-slate-200/80 dark:bg-[#171A1E] dark:hover:bg-[#2A3036] text-slate-600 dark:text-[#B4BDC8] border border-transparent dark:border-[#2D3339]'
                        : 'bg-orange-50 hover:bg-orange-100/90 dark:bg-orange-950/40 dark:hover:bg-orange-900/50 text-orange-700 dark:text-orange-300 border border-orange-200/70 dark:border-orange-800/60'
                    }`}
                  >
                    {isHidden ? (
                      <span className="flex items-center gap-1">
                        <Eye className="w-3 h-3" />
                        Mostrar
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <EyeOff className="w-3 h-3" />
                        Ocultar
                      </span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Rodapé com Salvar e Resumo */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-[#2D3339] flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-[#171A1E]">
          <div className="text-xs text-slate-500 dark:text-[#B4BDC8]">
            <span className="font-bold text-slate-700 dark:text-[#F5F7FA]">{visibleCount}</span> de{' '}
            <span>{orderedSectors.length}</span> colunas visíveis
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 dark:text-[#B4BDC8] hover:bg-slate-100 dark:hover:bg-[#2A3036] transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-full soft-ui-btn-primary text-slate-800 dark:text-[#F5F7FA] text-xs font-semibold shadow-2xs transition-all apple-press cursor-pointer flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5] text-orange-500" />
              <span>Salvar Preferências</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
