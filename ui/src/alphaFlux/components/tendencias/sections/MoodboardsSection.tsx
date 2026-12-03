import { useTendenciasRecords } from '../storage';
import React, { useState } from 'react';
import { MoodboardItem, PublicoAlvo } from '../../../types/tendencias';
import { Layers, Plus, Trash2, Image, Sparkles, Tag, Calendar } from 'lucide-react';

interface MoodboardsSectionProps {
  initialMoodboards?: MoodboardItem[];
}

export const MoodboardsSection: React.FC<MoodboardsSectionProps> = ({ initialMoodboards = [] }) => {
  const { records: moodboards, save: setMoodboards, status: storageStatus, reload } = useTendenciasRecords<MoodboardItem>('moodboards', () => {
    if (initialMoodboards.length > 0) return initialMoodboards;
    return [
      {
        id: 'mb-1',
        titulo: 'Horta Solar & Manhãs no Campo',
        temporada: 'Verão 2026',
        publico: 'menina',
        descricao: 'Narrativa afetiva centrada na colheita infantil, frutinhas, sol suave e tecidos 100% algodão.',
        paletaCores: ['#E87716', '#FEF9C3', '#609966', '#F8FAFC'],
        imagens: [
          'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=400&auto=format&fit=crop&q=80',
          'https://images.unsplash.com/photo-1502082553048-f009c37129b9?w=400&auto=format&fit=crop&q=80',
        ],
        notas: [
          'Priorizar vestidos com babadinho na gola',
          'Coordenar com shortinho liso verde sálvia',
          'Usar botões de madeira natural',
        ],
        dataCriacao: '14/09/2026',
      },
      {
        id: 'mb-2',
        titulo: 'Pequenos Exploradores & Náutico Manual',
        temporada: 'Verão 2026',
        publico: 'menino',
        descricao: 'Releitura do náutico com traço manual livre, listras onduladas e animais marinhos amigáveis.',
        paletaCores: ['#38BDF8', '#E87716', '#E2E8F0', '#1E293B'],
        imagens: [
          'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400&auto=format&fit=crop&q=80',
        ],
        notas: [
          'Camiseta boxy com bolso estampado',
          'Bermuda de sarja com cordão cru',
        ],
        dataCriacao: '12/09/2026',
      },
    ];
  });

  const [modalNovo, setModalNovo] = useState(false);
  const [novoTitulo, setNovoTitulo] = useState('');
  const [novaTemporada, setNovaTemporada] = useState('Verão 2026');
  const [novoPublico, setNovoPublico] = useState<PublicoAlvo>('menina');
  const [novaDescricao, setNovaDescricao] = useState('');

  const handleCriar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoTitulo.trim()) return;

    const novo: MoodboardItem = {
      id: `mb-${Date.now()}`,
      titulo: novoTitulo.trim(),
      temporada: novaTemporada,
      publico: novoPublico,
      descricao: novaDescricao.trim() || 'Painel de inspiração e atmosfera de coleção.',
      paletaCores: ['#E87716', '#FEF9C3', '#609966'],
      imagens: [
        'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=400&auto=format&fit=crop&q=80',
      ],
      notas: ['Anotações iniciais da equipe de criação'],
      dataCriacao: new Date().toLocaleDateString('pt-BR'),
    };

    if (!await setMoodboards(previous => [novo, ...previous])) return;
    setNovoTitulo('');
    setNovaDescricao('');
    setModalNovo(false);
  };

  const handleExcluir = (id: string) => {
    void setMoodboards(previous => previous.filter(m => m.id !== id));
  };

  return (
    <div className="space-y-6">
      <p role="status" className="text-xs text-slate-500">{storageStatus} <button className="underline ml-2" onClick={() => void reload()}>Recarregar biblioteca</button></p>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA] flex items-center gap-2">
            <Layers className="w-4 h-4 text-orange-500" />
            Moodboards de Coleção & Inspiração
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#7F8A96]">
            Murais de atmosfera visual, unindo cartelas de cores, recortes fotográficos e anotações para desenvolvimento.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalNovo(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-full soft-ui-btn-primary text-slate-800 dark:text-[#F5F7FA] text-xs font-bold transition-all shadow-2xs cursor-pointer"
        >
          <Plus className="w-4 h-4 text-orange-500" />
          <span>+ NOVO MOODBOARD</span>
        </button>
      </div>

      {/* Grid de Moodboards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {moodboards.map((mb) => (
          <div
            key={mb.id}
            className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-4 shadow-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[9.5px] uppercase font-bold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300">
                    {mb.publico}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {mb.temporada}
                  </span>
                </div>
                <h4 className="text-base font-bold text-slate-900 dark:text-[#F5F7FA]">
                  {mb.titulo}
                </h4>
              </div>

              <button
                type="button"
                onClick={() => handleExcluir(mb.id)}
                className="p-1.5 rounded-full text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                title="Excluir moodboard"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-[#B4BDC8] leading-relaxed">
              {mb.descricao}
            </p>

            {/* Imagens do Moodboard */}
            <div className="grid grid-cols-2 gap-2">
              {mb.imagens.map((img, i) => (
                <img
                  key={i}
                  src={img}
                  alt="Painel de inspiração"
                  className="w-full h-28 object-cover rounded-2xl shadow-2xs border border-slate-200/50 dark:border-[#2D3339]"
                />
              ))}
            </div>

            {/* Paleta de Cores em Amostras */}
            <div className="space-y-1">
              <span className="text-[10.5px] font-semibold text-slate-400 block">
                Cartela de Cores:
              </span>
              <div className="flex items-center gap-1.5">
                {mb.paletaCores.map((cor, i) => (
                  <div
                    key={i}
                    className="w-6 h-6 rounded-full border border-black/10 shadow-2xs"
                    style={{ backgroundColor: cor }}
                    title={cor}
                  />
                ))}
              </div>
            </div>

            {/* Notas Rápidas */}
            <div className="p-3 rounded-2xl soft-ui-inset space-y-1 text-xs">
              <span className="text-[10.5px] font-bold text-slate-700 dark:text-slate-300 block">
                Diretrizes de Criação:
              </span>
              <ul className="space-y-0.5 text-[11px] text-slate-600 dark:text-[#B4BDC8]">
                {mb.notas.map((n, i) => (
                  <li key={i}>• {n}</li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>

      {/* Modal Criar Novo Moodboard */}
      {modalNovo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
          onClick={() => setModalNovo(false)}
        >
          <div
            className="w-full max-w-lg soft-ui-modal rounded-3xl p-6 space-y-4 animate-in fade-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-[#2D3339] pb-3">
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                Novo Moodboard de Inspiração
              </h4>
              <button
                type="button"
                onClick={() => setModalNovo(false)}
                className="w-7 h-7 rounded-full soft-ui-btn flex items-center justify-center text-slate-500 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCriar} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-600 dark:text-[#B4BDC8]">
                  Título do Moodboard
                </label>
                <input
                  type="text"
                  value={novoTitulo}
                  onChange={(e) => setNovoTitulo(e.target.value)}
                  placeholder="Ex: Primavera dos Bichinhos, Férias de Verão..."
                  className="w-full h-9 px-3 rounded-xl soft-ui-inset font-medium text-slate-800 dark:text-[#F5F7FA] focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-600 dark:text-[#B4BDC8]">
                    Público Alvo
                  </label>
                  <select
                    value={novoPublico}
                    onChange={(e) => setNovoPublico(e.target.value as any)}
                    className="w-full h-9 px-2.5 rounded-xl soft-ui-btn text-slate-700 dark:text-[#F5F7FA] cursor-pointer focus:outline-none"
                  >
                    <option value="menina">Menina</option>
                    <option value="menino">Menino</option>
                    <option value="bebe">Bebê</option>
                    <option value="unissex">Unissex</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-600 dark:text-[#B4BDC8]">
                    Temporada
                  </label>
                  <input
                    type="text"
                    value={novaTemporada}
                    onChange={(e) => setNovaTemporada(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl soft-ui-inset font-medium text-slate-800 dark:text-[#F5F7FA] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-600 dark:text-[#B4BDC8]">
                  Descrição & Narrativa
                </label>
                <textarea
                  value={novaDescricao}
                  onChange={(e) => setNovaDescricao(e.target.value)}
                  placeholder="Descreva a história e os sentimentos da coleção..."
                  rows={3}
                  className="w-full p-2.5 rounded-xl soft-ui-inset font-medium text-slate-800 dark:text-[#F5F7FA] focus:outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/60 dark:border-[#2D3339]">
                <button
                  type="button"
                  onClick={() => setModalNovo(false)}
                  className="px-4 py-2 rounded-full soft-ui-btn text-slate-600 dark:text-[#B4BDC8] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full soft-ui-btn-primary text-slate-800 dark:text-[#F5F7FA] font-bold cursor-pointer shadow-2xs flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5 text-orange-500" />
                  <span>Criar prévia de Moodboard</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
