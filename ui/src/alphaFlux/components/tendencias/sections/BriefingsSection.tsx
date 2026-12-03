import { useTendenciasRecords } from '../storage';
import React, { useState } from 'react';
import { BriefingItem, PublicoAlvo } from '../../../types/tendencias';
import {
  FileText,
  Plus,
  Trash2,
  Download,
  Copy,
  CheckCircle2,
  Calendar,
  Sparkles,
  Info,
} from 'lucide-react';

interface BriefingsSectionProps {
  initialBriefings?: BriefingItem[];
}

export const BriefingsSection: React.FC<BriefingsSectionProps> = ({ initialBriefings = [] }) => {
  const { records: briefings, save: setBriefings, status: storageStatus, reload } = useTendenciasRecords<BriefingItem>('briefings', () => {
    if (initialBriefings.length > 0) return initialBriefings;
    return [
      {
        id: 'brf-1',
        titulo: 'Cápsula Vestidos de Horta Afetiva',
        temporada: 'Verão 2026',
        publico: 'menina',
        categoria: 'Vestidos & Macaquinhos',
        temaCentral: 'Pequenos Frutos & Natureza Solar',
        paletaCores: ['#E87716', '#FEF9C3', '#609966', '#F8FAFC'],
        elementosChave: ['Tomatinhos em aquarela', 'Flores amarelas de respiro', 'Folhagem sálvia'],
        diretrizesModelagem: [
          'Vestido evasê com pala franzida',
          'Manguinha com acabamento em ponto picueta',
          'Abertura nas costas com botões em madeira clara',
        ],
        oQueEvitar: [
          'Evitar tecidos sintéticos com toque quente',
          'Não usar fechos metálicos pesados',
        ],
        dataCriacao: '14/09/2026',
        status: 'em_aprovacao',
      },
      {
        id: 'brf-2',
        titulo: 'Conjuntos Náuticos de Algodão Cru',
        temporada: 'Verão 2026',
        publico: 'menino',
        categoria: 'Conjuntos e Camisetas',
        temaCentral: 'Aventuras na Praia e Barquinhos',
        paletaCores: ['#38BDF8', '#E87716', '#E2E8F0'],
        elementosChave: ['Barquinhos a vela minimalistas', 'Listras manuais', 'Peixinhos amigos'],
        diretrizesModelagem: [
          'Camiseta decote careca com reforço de gola',
          'Bermuda com cós elástico e cordão cru funcional',
        ],
        oQueEvitar: ['Evitar estampas com traço rígido ou excesso de texto em inglês'],
        dataCriacao: '10/09/2026',
        status: 'aprovado',
      },
    ];
  });

  const [modalNovo, setModalNovo] = useState(false);
  const [novoTitulo, setNovoTitulo] = useState('');
  const [novaTemporada, setNovaTemporada] = useState('Verão 2026');
  const [novoPublico, setNovoPublico] = useState<PublicoAlvo>('menina');
  const [novaCategoria, setNovaCategoria] = useState('');
  const [novoTema, setNovoTema] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCriar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoTitulo.trim()) return;

    const novo: BriefingItem = {
      id: `brf-${Date.now()}`,
      titulo: novoTitulo.trim(),
      temporada: novaTemporada,
      publico: novoPublico,
      categoria: novaCategoria.trim() || 'Vestidos & Conjuntos',
      temaCentral: novoTema.trim() || 'Estilo Infantil Afetivo',
      paletaCores: ['#E87716', '#FEF9C3', '#609966'],
      elementosChave: ['Motivos afetivos', 'Traço leve', 'Respiro equilibrado'],
      diretrizesModelagem: [
        'Modelagem ampla e confortável para a criança brincar',
        'Acabamentos suaves que não piniquem a pele',
      ],
      oQueEvitar: ['Evitar estampas escuras ou saturadas em demasia'],
      dataCriacao: new Date().toLocaleDateString('pt-BR'),
      status: 'rascunho',
    };

    if (!await setBriefings(previous => [novo, ...previous])) return;
    setNovoTitulo('');
    setNovaCategoria('');
    setNovoTema('');
    setModalNovo(false);
  };

  const handleExcluir = (id: string) => {
    void setBriefings(previous => previous.filter(b => b.id !== id));
  };

  const handleCopiarBriefing = (b: BriefingItem) => {
    const txt = `BRIEFING DE CRIAÇÃO • ALPHABETO
Título: ${b.titulo}
Público: ${b.publico} | Temporada: ${b.temporada} | Categoria: ${b.categoria}
Tema: ${b.temaCentral}
Cores: ${b.paletaCores.join(', ')}
Elementos: ${b.elementosChave.join(', ')}
Diretrizes: ${b.diretrizesModelagem.join('; ')}
O que evitar: ${b.oQueEvitar.join('; ')}`;

    navigator.clipboard.writeText(txt);
    setCopiedId(b.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getStatusBadge = (st: BriefingItem['status']) => {
    switch (st) {
      case 'aprovado':
        return (
          <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
            Aprovado
          </span>
        );
      case 'em_aprovacao':
        return (
          <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30">
            Em aprovação
          </span>
        );
      default:
        return (
          <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-slate-200/60 dark:bg-[#23282D] text-slate-600 dark:text-[#B4BDC8]">
            Rascunho
          </span>
        );
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Cabeçalho da Seção de Briefings estruturado em container flex justify-between items-center */}
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="space-y-1 min-w-0">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F5F7FA] flex items-center gap-2">
            <FileText className="w-4 h-4 text-orange-500 shrink-0" />
            <span>Briefings Criativos para Estilistas e Fornecedores</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#7F8A96] leading-relaxed">
            Documentos estruturados prontos para passar aos desenhistas, modelistas e equipe de produto.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalNovo(true)}
          className="self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full soft-ui-btn-primary text-slate-800 dark:text-[#F5F7FA] text-xs font-bold transition-all shadow-2xs cursor-pointer hover:shadow-sm"
        >
          <Plus className="w-4 h-4 text-orange-500" />
          <span>+ NOVO BRIEFING</span>
        </button>
      </div>

      {/* Grid de Briefings com a mesma largura e alinhamento do cabeçalho */}
      <div className="w-full space-y-4">
        {briefings.map((b) => (
          <div
            key={b.id}
            className="w-full p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-4 shadow-xs"
          >
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  {getStatusBadge(b.status)}
                  <span className="text-[9.5px] uppercase font-bold px-2 py-0.5 rounded-full bg-slate-200/60 dark:bg-[#23282D] text-slate-600 dark:text-[#B4BDC8]">
                    {b.publico}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">
                    {b.temporada} • {b.categoria}
                  </span>
                </div>
                <h4 className="text-base font-bold text-slate-900 dark:text-[#F5F7FA]">
                  {b.titulo}
                </h4>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopiarBriefing(b)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-full soft-ui-btn text-xs font-semibold text-slate-700 dark:text-[#F5F7FA] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-orange-500" />
                  <span>{copiedId === b.id ? 'Copiado!' : 'Copiar'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleExcluir(b.id)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                  title="Excluir briefing"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Dados Centrais do Briefing */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-2xl soft-ui-inset space-y-1">
                <span className="text-[10.5px] font-bold text-slate-500 dark:text-[#7F8A96] block">
                  Tema Central
                </span>
                <span className="text-slate-800 dark:text-[#F5F7FA] font-medium block">
                  {b.temaCentral}
                </span>
              </div>

              <div className="p-3 rounded-2xl soft-ui-inset space-y-1">
                <span className="text-[10.5px] font-bold text-slate-500 dark:text-[#7F8A96] block">
                  Cartela de Cores
                </span>
                <div className="flex items-center gap-1.5 pt-0.5">
                  {b.paletaCores.map((c, i) => (
                    <div
                      key={i}
                      className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                      style={{ backgroundColor: c }}
                      title={c}
                    />
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-2xl soft-ui-inset space-y-1">
                <span className="text-[10.5px] font-bold text-slate-500 dark:text-[#7F8A96] block">
                  Elementos Chave da Estampa
                </span>
                <span className="text-slate-700 dark:text-[#CBD5E1] text-[11px] block">
                  {b.elementosChave.join(', ')}
                </span>
              </div>
            </div>

            {/* Diretrizes de Modelagem & O que Evitar */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1.5">
                <span className="font-bold text-slate-800 dark:text-[#F5F7FA] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  Diretrizes de Modelagem & Construção:
                </span>
                <ul className="space-y-1 text-slate-600 dark:text-[#B4BDC8] text-[11px]">
                  {b.diretrizesModelagem.map((d, i) => (
                    <li key={i}>• {d}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1.5">
                <span className="font-bold text-slate-800 dark:text-[#F5F7FA] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-rose-500" />
                  O Que Evitar:
                </span>
                <ul className="space-y-1 text-slate-600 dark:text-[#B4BDC8] text-[11px]">
                  {b.oQueEvitar.map((e, i) => (
                    <li key={i}>• {e}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal Criar Novo Briefing */}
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
                Novo Briefing de Produto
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
                  Título do Briefing
                </label>
                <input
                  type="text"
                  value={novoTitulo}
                  onChange={(e) => setNovoTitulo(e.target.value)}
                  placeholder="Ex: Coleção Cápsula Bichinhos da Fazenda..."
                  className="w-full h-9 px-3 rounded-xl soft-ui-inset font-medium text-slate-800 dark:text-[#F5F7FA] focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-600 dark:text-[#B4BDC8]">
                    Público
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
                    Categoria
                  </label>
                  <input
                    type="text"
                    value={novaCategoria}
                    onChange={(e) => setNovaCategoria(e.target.value)}
                    placeholder="Ex: Vestidos, Conjuntos..."
                    className="w-full h-9 px-3 rounded-xl soft-ui-inset font-medium text-slate-800 dark:text-[#F5F7FA] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-600 dark:text-[#B4BDC8]">
                  Tema Central
                </label>
                <input
                  type="text"
                  value={novoTema}
                  onChange={(e) => setNovoTema(e.target.value)}
                  placeholder="Ex: Frutinhas de Verão & Piquenique"
                  className="w-full h-9 px-3 rounded-xl soft-ui-inset font-medium text-slate-800 dark:text-[#F5F7FA] focus:outline-none"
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
                  <span>Criar prévia de Briefing</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
