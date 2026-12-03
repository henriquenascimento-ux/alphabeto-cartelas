import React, { useState, useEffect } from 'react';
import { SectorConfig, SectorId } from '../types';
import {
  X,
  Plus,
  Trash2,
  AlertTriangle,
  ArrowRight,
  Check,
  Palette,
  Layers,
} from 'lucide-react';

export type ColumnModalMode = 'create' | 'edit' | 'delete';

interface ColumnModalProps {
  isOpen: boolean;
  mode: ColumnModalMode;
  sectorToEdit?: SectorConfig | null;
  allSectors: SectorConfig[];
  cardCountInSector?: number;
  onClose: () => void;
  onCreateColumn: (data: { name: string; description: string; color: string }) => Promise<boolean>;
  onEditColumn: (sectorId: SectorId, data: { name: string; description: string; color: string }) => Promise<boolean>;
  onDeleteColumn: (sectorId: SectorId, targetSectorIdForCards?: SectorId) => Promise<boolean>;
}

const PRESET_SECTOR_COLORS = [
  { name: 'Laranja Alphabeto', hex: '#E87716' },
  { name: 'Azul Produção', hex: '#3B82F6' },
  { name: 'Ciano Têxtil', hex: '#06B6D4' },
  { name: 'Roxo Silk', hex: '#8B5CF6' },
  { name: 'Rosa Sublimação', hex: '#EC4899' },
  { name: 'Coral Quente', hex: '#F43F5E' },
  { name: 'Verde Bordado', hex: '#10B981' },
  { name: 'Amarelo Mostruário', hex: '#EAB308' },
  { name: 'Índigo Lavanderia', hex: '#6366F1' },
  { name: 'Teal Costura', hex: '#14B8A6' },
  { name: 'Âmbar Embalagem', hex: '#F59E0B' },
  { name: 'Ardósia / Grafite', hex: '#64748B' },
];

export const ColumnModal: React.FC<ColumnModalProps> = ({
  isOpen,
  mode,
  sectorToEdit,
  allSectors,
  cardCountInSector = 0,
  onClose,
  onCreateColumn,
  onEditColumn,
  onDeleteColumn,
}) => {
  // Form states
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#E87716');
  const [targetSectorId, setTargetSectorId] = useState<SectorId>('');
  const [error, setError] = useState<string | null>(null);

  // Initialize form based on mode and sectorToEdit
  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'edit' && sectorToEdit) {
      setName(sectorToEdit.name);
      setDescription(sectorToEdit.description);
      setColor(sectorToEdit.color);
      setError(null);
    } else if (mode === 'create') {
      setName('');
      setDescription('');
      setColor('#E87716');
      setError(null);
    } else if (mode === 'delete' && sectorToEdit) {
      // Default migration target to first other sector
      const otherSectors = allSectors.filter((s) => s.id !== sectorToEdit.id);
      if (otherSectors.length > 0) {
        setTargetSectorId(otherSectors[0].id);
      }
      setError(null);
    }
  }, [mode, sectorToEdit, allSectors, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (mode === 'create') {
      if (!name.trim()) {
        setError('O nome da coluna é obrigatório.');
        return;
      }
      setSaving(true);
      const saved = await onCreateColumn({
        name: name.trim().toUpperCase(),
        description: description.trim() || 'Processo de fabricação',
        color,
      });
      setSaving(false);
      if (saved) onClose();
    } else if (mode === 'edit' && sectorToEdit) {
      if (!name.trim()) {
        setError('O nome da coluna é obrigatório.');
        return;
      }
      setSaving(true);
      const saved = await onEditColumn(sectorToEdit.id, {
        name: name.trim().toUpperCase(),
        description: description.trim() || 'Processo de fabricação',
        color,
      });
      setSaving(false);
      if (saved) onClose();
    } else if (mode === 'delete' && sectorToEdit) {
      if (cardCountInSector > 0) {
        setError('Mova todos os cards para outro setor antes de excluir esta coluna.');
        return;
      }
      setSaving(true);
      const saved = await onDeleteColumn(sectorToEdit.id);
      setSaving(false);
      if (saved) onClose();
    }
  };

  const otherSectors = sectorToEdit
    ? allSectors.filter((s) => s.id !== sectorToEdit.id)
    : allSectors;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-150">
      <div
        className="w-full max-w-md bg-white dark:bg-[#1C2024] rounded-2xl shadow-2xl border border-slate-200/80 dark:border-[#2D3339] overflow-hidden flex flex-col"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-[#2D3339] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center ${
                mode === 'delete'
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400'
                  : 'bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-400'
              }`}
            >
              {mode === 'delete' ? (
                <Trash2 className="w-4 h-4" />
              ) : mode === 'edit' ? (
                <Palette className="w-4 h-4" />
              ) : (
                <Plus className="w-4 h-4 stroke-[2.5]" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA] leading-tight">
                {mode === 'create'
                  ? 'Nova Coluna'
                  : mode === 'edit'
                  ? 'Editar Coluna'
                  : 'Excluir Coluna'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-[#B4BDC8]">
                {mode === 'create'
                  ? 'Adicionar novo setor ao pipeline de produção'
                  : mode === 'edit'
                  ? `Modificar dados do setor "${sectorToEdit?.name}"`
                  : `Confirmação de remoção do setor "${sectorToEdit?.name}"`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:text-[#B4BDC8] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#2A3036] rounded-full transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        {mode === 'delete' ? (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {sectorToEdit?.id === 'pre_ficha' && <p className="text-xs text-amber-700 dark:text-amber-300">Pré ficha recebe as novas referências e precisa permanecer no quadro. Você pode editar seu nome e sua cor.</p>}
            {cardCountInSector > 0 ? (
              <div className="p-4 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/40 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="p-1.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300 shrink-0 mt-0.5">
                    <AlertTriangle className="w-4 h-4 stroke-[2.2]" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-amber-900 dark:text-amber-200 leading-snug">
                      Esta coluna possui {cardCountInSector} {cardCountInSector === 1 ? 'card' : 'cards'}.
                    </h4>
                    <p className="text-[11.5px] text-amber-800/90 dark:text-amber-300/90 leading-relaxed font-medium">
                      Mova os cards para outro setor antes de excluir a coluna.
                    </p>
                  </div>
                </div>


              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#23282D] border border-slate-200/70 dark:border-[#2D3339] space-y-2">
                <p className="text-xs text-slate-700 dark:text-[#B4BDC8]">
                  Tem certeza que deseja excluir a coluna{' '}
                  <strong className="text-slate-900 dark:text-[#F5F7FA]">
                    "{sectorToEdit?.name}"
                  </strong>
                  ?
                </p>
                <p className="text-[11px] text-slate-500 dark:text-[#7F8A96]">
                  Esta coluna está vazia (0 cards) e será removida do fluxo de trabalho.
                </p>
              </div>
            )}

            {error && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>
            )}

            {/* Footer Buttons */}
            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-[#2D3339]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-[#B4BDC8] hover:bg-slate-100 dark:hover:bg-[#2A3036] rounded-full transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || cardCountInSector > 0 || sectorToEdit?.id === 'pre_ficha'}
                className="px-4 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-white dark:bg-[#1C2024] hover:bg-rose-50 dark:hover:bg-rose-950/20 border border-rose-200 dark:border-rose-900/50 rounded-full transition-all shadow-2xs cursor-pointer apple-press flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir coluna</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {/* Nome da Coluna */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-[#B4BDC8] uppercase tracking-tight">
                Nome da coluna <span className="text-orange-600">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Ex: ESTAMPARIA, PILOTAGEM, ESTOQUE..."
                className="w-full px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-[#F5F7FA] bg-slate-50 dark:bg-[#23282D] border border-slate-200 dark:border-[#2D3339] rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all placeholder:normal-case placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-[#7F8A96]"
                autoFocus
                required
              />
            </div>

            {/* Descrição */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-[#B4BDC8] uppercase tracking-tight">
                Descrição da coluna
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: Desenvolvimento e aplicação de estampas"
                className="w-full px-3.5 py-2 text-xs text-slate-900 dark:text-[#F5F7FA] bg-slate-50 dark:bg-[#23282D] border border-slate-200 dark:border-[#2D3339] rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all placeholder:text-slate-400 dark:placeholder:text-[#7F8A96]"
              />
            </div>

            {/* Cor de Identificação */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-bold text-slate-700 dark:text-[#B4BDC8] uppercase tracking-tight">
                  Cor de identificação
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-mono text-slate-500 dark:text-[#B4BDC8] font-semibold uppercase">
                    {color}
                  </span>
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-6 h-6 p-0 border-0 rounded cursor-pointer bg-transparent"
                    title="Escolher cor personalizada"
                  />
                </div>
              </div>

              {/* Grid de Paleta de Cores Recomendadas */}
              <div className="grid grid-cols-6 gap-2 p-2 bg-slate-50 dark:bg-[#23282D] rounded-xl border border-slate-200/60 dark:border-[#2D3339]">
                {PRESET_SECTOR_COLORS.map((preset) => {
                  const isSelected = color.toLowerCase() === preset.hex.toLowerCase();
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => setColor(preset.hex)}
                      className={`h-7 rounded-lg transition-all flex items-center justify-center cursor-pointer shadow-2xs relative ${
                        isSelected
                          ? 'ring-2 ring-slate-900 dark:ring-[#F5F7FA] scale-105 shadow-xs'
                          : 'hover:scale-105 opacity-85 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: preset.hex }}
                      title={`${preset.name} (${preset.hex})`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 text-white stroke-[3] drop-shadow-xs" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pré-visualização da Coluna (160 px fiel) */}
            <div className="pt-2 border-t border-slate-100 dark:border-[#2D3339] space-y-1.5">
              <span className="text-[10px] font-bold text-slate-400 dark:text-[#7F8A96] uppercase tracking-wider">
                Pré-visualização do Cabeçalho (160px)
              </span>
              <div className="flex justify-center">
                <div className="w-[160px] rounded-xl overflow-hidden border border-slate-200/80 dark:border-[#2D3339] bg-white dark:bg-[#23282D] shadow-xs">
                  <div className="h-[2px] w-full" style={{ backgroundColor: color }} />
                  <div className="px-2.5 py-2 flex items-center justify-between border-b border-slate-100 dark:border-[#2D3339] bg-white dark:bg-[#1C2024]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                      <h4 className="text-[11px] font-bold text-slate-800 dark:text-[#F5F7FA] uppercase truncate">
                        {name.trim() ? name.toUpperCase() : 'NOVA COLUNA'}
                      </h4>
                    </div>
                    <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#23282D] text-slate-600 dark:text-[#B4BDC8]">
                      0
                    </span>
                  </div>
                  <div className="px-2.5 py-1 text-[8.5px] text-slate-400 dark:text-[#7F8A96] truncate">
                    {description.trim() || 'Descrição do setor'}
                  </div>
                </div>
              </div>
            </div>

            {error && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>
            )}

            {/* Footer Buttons */}
            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-[#2D3339]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-[#B4BDC8] hover:bg-slate-100 dark:hover:bg-[#2A3036] rounded-full transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit" disabled={saving}
                className="px-5 py-2 text-xs font-semibold text-slate-800 dark:text-[#F5F7FA] soft-ui-btn-primary rounded-full transition-all shadow-2xs cursor-pointer apple-press flex items-center gap-1.5"
              >
                {mode === 'create' ? (
                  <>
                    <Plus className="w-3.5 h-3.5 stroke-[2.5] text-orange-500" />
                    <span>Criar coluna</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[2.5] text-orange-500" />
                    <span>Salvar alterações</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
