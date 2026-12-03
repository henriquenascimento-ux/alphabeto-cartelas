import React, { useState } from 'react';
import { Palette as PaletteIcon, X, Check } from 'lucide-react';
import { Palette } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (palette: Palette) => void;
  printerName?: string;
}

export const NewPaletteModal: React.FC<Props> = ({ isOpen, onClose, onSave, printerName = 'Cores Digitais' }) => {
  const [title, setTitle] = useState('');
  const [season, setSeason] = useState<'summer' | 'winter'>('summer');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const newPal: Palette = {
      id: `cartela-${Date.now()}`,
      title: title.trim(),
      season,
      seasonLabel: season === 'summer' ? 'Verão' : 'Inverno',
      printer: `Arquivo · ${printerName}`,
      sequence: 99,
      custom: true,
      items: [
        ['Preto', '19-4008', '#17201F', 'none', ''],
        ['Branco', '11-0601', '#FFFFFF', 'none', ''],
      ],
    };

    onSave(newPal);
    setTitle('');
    onClose();
  };

  return (
    <div
      id="new-palette-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 p-6 text-zinc-900 dark:text-zinc-100"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between pb-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-black/60 flex items-center justify-center text-zinc-900 dark:text-zinc-200">
              <PaletteIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Nova Cartela</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Adicionar coleção de cores ao catálogo</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1.5">
              Título da Cartela
            </label>
            <input
              id="new-palette-title-input"
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Ex: Cartela Verão 28/29, Cápsula Especial..."
              autoFocus
              required
              className="w-full px-4 py-2.5 text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-zinc-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1.5">
              Estação
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSeason('summer')}
                className={`py-2 px-3 text-xs font-semibold rounded-xl border transition ${
                  season === 'summer'
                    ? 'border-zinc-700 bg-zinc-50 dark:bg-black/50 text-zinc-900 dark:text-zinc-200'
                    : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`} aria-pressed={(season === 'summer')}
              >
                ☀️ Verão
              </button>
              <button
                type="button"
                onClick={() => setSeason('winter')}
                className={`py-2 px-3 text-xs font-semibold rounded-xl border transition ${
                  season === 'winter'
                    ? 'border-zinc-700 bg-zinc-50 dark:bg-black/50 text-zinc-900 dark:text-zinc-200'
                    : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`} aria-pressed={(season === 'winter')}
              >
                ❄️ Inverno
              </button>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              id="confirm-create-palette-btn"
              disabled={!title.trim()}
              className="px-5 py-2 text-xs font-semibold text-white bg-black hover:bg-black rounded-xl shadow-sm transition flex items-center gap-2 disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>Adicionar Cartela</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
