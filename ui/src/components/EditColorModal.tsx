import React, { useState, useEffect } from 'react';
import { X, Check, Pipette, AlertCircle, Pencil } from 'lucide-react';
import { hexToRgb, rgbToHex, clampRgb, isValidHex, normalizeHex } from '../utils/colorUtils';

interface EditColorModalProps {
  isOpen: boolean;
  onClose: () => void;
  canEdit: boolean;
  onRequestEdit: () => void;
  onSave: (colorData: { name: string; reference: string; hex: string; linha1: string; linha2: string; fio: string; c: string }) => void;
  initialData?: {
    name: string;
    reference: string;
    hex: string;
    paletteTitle?: string;
    linha1?: string;
    linha2?: string;
    fio?: string;
    c?: string;
  };
}

export const EditColorModal: React.FC<EditColorModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
  canEdit,
  onRequestEdit,
}) => {
  const [name, setName] = useState('');
  const [reference, setReference] = useState('');
  const [hex, setHex] = useState('#FF8300');
  const [r, setR] = useState(255);
  const [g, setG] = useState(131);
  const [b, setB] = useState(0);
  const [hexError, setHexError] = useState(false);
  const [linha1, setLinha1] = useState('');
  const [linha2, setLinha2] = useState('');
  const [fio, setFio] = useState('');
  const [c, setC] = useState('');
  const [editRequested, setEditRequested] = useState(false);
  const editable = Boolean(canEdit && editRequested);

  useEffect(() => {
    if (isOpen && initialData) {
      setName(initialData.name || '');
      setReference(initialData.reference || '');
      setLinha1(initialData.linha1 ?? '');
      setLinha2(initialData.linha2 ?? '');
      setFio(initialData.fio ?? '');
      setC(initialData.c ?? '');
      setEditRequested(false);
      const validHex = normalizeHex(initialData.hex || '#FF8300');
      setHex(validHex);
      const rgb = hexToRgb(validHex);
      setR(rgb.r);
      setG(rgb.g);
      setB(rgb.b);
      setHexError(false);
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  // Real-time synchronization
  const handleHexChange = (newHex: string) => {
    setHex(newHex);
    if (isValidHex(newHex)) {
      setHexError(false);
      const rgb = hexToRgb(newHex);
      setR(rgb.r);
      setG(rgb.g);
      setB(rgb.b);
    } else {
      setHexError(true);
    }
  };

  const handleRgbChange = (newR: number, newG: number, newB: number) => {
    const clampedR = clampRgb(newR);
    const clampedG = clampRgb(newG);
    const clampedB = clampRgb(newB);
    setR(clampedR);
    setG(clampedG);
    setB(clampedB);
    const newHex = rgbToHex(clampedR, clampedG, clampedB);
    setHex(newHex);
    setHexError(false);
  };

  const handlePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const pickerHex = e.target.value.toUpperCase();
    handleHexChange(pickerHex);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editable) return;
    const finalHex = isValidHex(hex) ? normalizeHex(hex) : rgbToHex(r, g, b);
    onSave({
      name: name.trim() || 'Nova Cor',
      reference: reference.trim() || 'S/ REF',
      hex: finalHex,
      linha1,
      linha2,
      fio,
      c,
    });
    onClose();
  };

  return (
    <div
      id="edit-color-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        className="w-full max-w-md md:max-w-4xl max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 p-6 text-zinc-900 dark:text-zinc-100"
        role="dialog"
        aria-modal="true"
        aria-labelledby="color-details-title"
      >
        <div className="flex shrink-0 items-center justify-between pb-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl shadow-inner border border-black/10 flex items-center justify-center transition-colors"
              style={{ backgroundColor: isValidHex(hex) ? normalizeHex(hex) : '#888888' }}
            >
              <Pipette className="w-4 h-4 text-white drop-shadow-md" />
            </div>
            <div>
              <h2 id="color-details-title" className="text-base font-bold">Edição de Cor</h2>
              {initialData?.paletteTitle && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">{initialData.paletteTitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
          {!editable && <button
            id="enable-color-edit-btn"
            type="button"
            title="Editar cor"
            aria-label="Editar cor"
            onClick={() => { setEditRequested(true); if (!canEdit) onRequestEdit(); }}
            className="p-2 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition"
          ><Pencil className="w-4 h-4" /></button>}
          <button
            id="close-edit-color-modal-btn"
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-5 flex min-h-0 flex-col">
          {!editable && <p className="mb-3 shrink-0 text-xs text-zinc-500 dark:text-zinc-400">Modo de visualização. Clique no lápis para {canEdit ? 'editar os dados.' : 'desbloquear a edição com a senha.'}</p>}
          <div className="-m-1 min-h-0 overflow-y-auto overscroll-contain p-1">
          <fieldset disabled={!editable} className="grid min-w-0 grid-cols-1 gap-5 border-0 p-0 md:grid-cols-2 md:gap-0">
          <div className="min-w-0 space-y-4 md:pr-6">
          {/* Visual Swatch preview */}
          <div className="flex items-center gap-4 p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-200 dark:border-zinc-700/60">
            <div
              className="w-16 h-16 rounded-xl shadow-inner border border-black/15 transition-all"
              style={{ backgroundColor: isValidHex(hex) ? normalizeHex(hex) : '#888888' }}
            />
            <div className="flex-1 min-w-0">
              <label className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 block mb-1">
                Seletor Visual
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="color-visual-picker"
                  type="color"
                  value={isValidHex(hex) ? normalizeHex(hex) : '#000000'}
                  onChange={handlePickerChange}
                  className="w-10 h-8 rounded-lg cursor-pointer border border-zinc-300 dark:border-zinc-600 bg-transparent p-0.5"
                />
                <span className="font-mono text-sm font-bold text-zinc-800 dark:text-zinc-200">
                  {isValidHex(hex) ? normalizeHex(hex) : hex}
                </span>
              </div>
            </div>
          </div>

          {/* Nome e Referência */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Nome da Cor
              </label>
              <input
                id="edit-color-name-input"
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Ex: Lilás, Azul Royal..."
                required
                className="w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Referência / Pantone
              </label>
              <input
                id="edit-color-reference-input"
                type="text"
                value={reference}
                onChange={e => setReference(e.target.value)}
                placeholder="Ex: 13-3805"
                required
                className="w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-orange-500"
              />
            </div>
          </div>

          {/* Hexadecimal */}
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Hexadecimal (HEX)
            </label>
            <div className="relative">
              <input
                id="edit-color-hex-input"
                type="text"
                value={hex}
                onChange={e => handleHexChange(e.target.value)}
                placeholder="#RRGGBB"
                className={`w-full px-3 py-2 text-sm font-mono uppercase bg-zinc-50 dark:bg-zinc-800 border rounded-xl focus:outline-hidden focus:ring-2 ${
                  hexError
                    ? 'border-red-500 focus:ring-red-500'
                    : 'border-zinc-200 dark:border-zinc-700 focus:ring-orange-500'
                }`}
              />
              {hexError && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-red-500" title="Hexadecimal inválido">
                  <AlertCircle className="w-4 h-4" />
                </div>
              )}
            </div>
          </div>

          {/* RGB Sliders and inputs */}
          <div className="space-y-2 pt-1">
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              Canais RGB (0 a 255)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {/* Red */}
              <div className="p-2.5 bg-zinc-50 dark:bg-zinc-800/80 rounded-xl border border-zinc-200 dark:border-zinc-700/60">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-red-600 dark:text-red-400">R</span>
                  <input
                    id="edit-color-r-input"
                    type="number"
                    min="0"
                    max="255"
                    value={r}
                    onChange={e => handleRgbChange(Number(e.target.value), g, b)}
                    className="w-12 text-right text-xs font-mono font-bold bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded px-1 py-0.5"
                  />
                </div>
                <input
                  type="range"
                  min="0"
                  max="255"
                  value={r}
                  onChange={e => handleRgbChange(Number(e.target.value), g, b)}
                  className="w-full accent-red-600 h-1.5 cursor-pointer"
                />
              </div>

              {/* Green */}
              <div className="p-2.5 bg-zinc-50 dark:bg-zinc-800/80 rounded-xl border border-zinc-200 dark:border-zinc-700/60">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-green-600 dark:text-green-400">G</span>
                  <input
                    id="edit-color-g-input"
                    type="number"
                    min="0"
                    max="255"
                    value={g}
                    onChange={e => handleRgbChange(r, Number(e.target.value), b)}
                    className="w-12 text-right text-xs font-mono font-bold bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded px-1 py-0.5"
                  />
                </div>
                <input
                  type="range"
                  min="0"
                  max="255"
                  value={g}
                  onChange={e => handleRgbChange(r, Number(e.target.value), b)}
                  className="w-full accent-green-600 h-1.5 cursor-pointer"
                />
              </div>

              {/* Blue */}
              <div className="p-2.5 bg-zinc-50 dark:bg-zinc-800/80 rounded-xl border border-zinc-200 dark:border-zinc-700/60">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">B</span>
                  <input
                    id="edit-color-b-input"
                    type="number"
                    min="0"
                    max="255"
                    value={b}
                    onChange={e => handleRgbChange(r, g, Number(e.target.value))}
                    className="w-12 text-right text-xs font-mono font-bold bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded px-1 py-0.5"
                  />
                </div>
                <input
                  type="range"
                  min="0"
                  max="255"
                  value={b}
                  onChange={e => handleRgbChange(r, g, Number(e.target.value))}
                  className="w-full accent-blue-600 h-1.5 cursor-pointer"
                />
              </div>
            </div>
          </div>

          </div>

          <div className="min-w-0 space-y-4 md:border-l md:border-zinc-200 md:pl-6 dark:md:border-zinc-700">
          {[
            { id: 'linha1', label: 'LINHA 1', value: linha1, onChange: setLinha1 },
            { id: 'linha2', label: 'LINHA 2', value: linha2, onChange: setLinha2 },
            { id: 'fio', label: 'FIO', value: fio, onChange: setFio },
            { id: 'c', label: 'C', value: c, onChange: setC },
          ].map(field => (
            <div key={field.id}>
              <label htmlFor={`edit-color-${field.id}-input`} className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                {field.label}
              </label>
              <input
                id={`edit-color-${field.id}-input`}
                type="text"
                value={field.value}
                onChange={e => field.onChange(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-orange-500"
              />
            </div>
          ))}
          </div>
          </fieldset>
          </div>

          <div className="mt-4 pt-3 flex shrink-0 items-center justify-end gap-2.5">
            <button
              type="button"
              id="cancel-edit-color-btn"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl transition"
            >
              {editable ? 'Cancelar' : 'Fechar'}
            </button>
            {editable && <button
              type="submit"
              id="save-color-btn"
              disabled={hexError}
              className="px-5 py-2 text-xs font-semibold text-white bg-black hover:bg-zinc-800 rounded-xl shadow-sm transition flex items-center gap-2 disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>Salvar Alterações</span>
            </button>}
          </div>
        </form>
      </div>
    </div>
  );
};
