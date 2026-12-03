import React, { useState } from 'react';
import { PrintBibliotecaItem } from '../../../types/tendencias';
import { Image, Search, Filter, Tag, Heart, Eye, Sparkles } from 'lucide-react';

interface PrintsEstampasProps {
  initialPrints?: PrintBibliotecaItem[];
}

export const PrintsEstampasSection: React.FC<PrintsEstampasProps> = ({ initialPrints = [] }) => {
  const [prints] = useState<PrintBibliotecaItem[]>(() => {
    if (initialPrints.length > 0) return initialPrints;
    return [
      {
        id: 'prt-1',
        nome: 'Tomatinhos Orgânicos na Horta',
        imagemUrl: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=400&auto=format&fit=crop&q=80',
        tema: 'Horta & Natureza Afetiva',
        temporada: 'Verão 2026',
        publico: 'menina',
        estilistaResponsavel: 'Beatriz Lima',
        tecnica: 'Aquarela Digital',
        paletaCores: ['#E87716', '#609966', '#FEF9C3', '#F8FAFC'],
        tags: ['Horta', 'Afetivo', 'Vestido', 'Verão'],
        status: 'em_desenvolvimento',
      },
      {
        id: 'prt-2',
        nome: 'Barquinhos de Papel no Lago',
        imagemUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400&auto=format&fit=crop&q=80',
        tema: 'Aventuras Náuticas Manuais',
        temporada: 'Verão 2026',
        publico: 'menino',
        estilistaResponsavel: 'Camila Rocha',
        tecnica: 'Traço Manual a Lápis',
        paletaCores: ['#38BDF8', '#E87716', '#E2E8F0'],
        tags: ['Náutico', 'Camiseta', 'Bermuda'],
        status: 'aprovado',
      },
      {
        id: 'prt-3',
        nome: 'Margaridas com Asas de Joaninha',
        imagemUrl: 'https://images.unsplash.com/photo-1502082553048-f009c37129b9?w=400&auto=format&fit=crop&q=80',
        tema: 'Insetos Amigos & Flores',
        temporada: 'Verão 2026',
        publico: 'bebe',
        estilistaResponsavel: 'Mariana Duarte',
        tecnica: 'Vetor Suave',
        paletaCores: ['#FEF9C3', '#E87716', '#86EFAC'],
        tags: ['Bebê', 'Body', 'Lúdico'],
        status: 'em_desenvolvimento',
      },
    ];
  });

  const [busca, setBusca] = useState('');
  const [filtroPublico, setFiltroPublico] = useState('todos');

  const filtrados = prints.filter((p) => {
    const matchBusca =
      p.nome.toLowerCase().includes(busca.toLowerCase()) ||
      p.tema.toLowerCase().includes(busca.toLowerCase()) ||
      p.estilistaResponsavel.toLowerCase().includes(busca.toLowerCase());
    const matchPublico = filtroPublico === 'todos' || p.publico === filtroPublico;
    return matchBusca && matchPublico;
  });

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-1">
        <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA] flex items-center gap-2">
          <Image className="w-4 h-4 text-orange-500" />
          Acervo de Prints & Estampas Alphabeto
        </h3>
        <p className="text-xs text-slate-500 dark:text-[#7F8A96]">
          Repositório central de estampas da marca, categorizadas por estilista, tema, temporada e coordenadas de cor.
        </p>
      </div>

      {/* Barra de Filtro e Busca */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome da estampa, tema ou estilista..."
            className="w-full h-9 pl-10 pr-4 rounded-xl soft-ui-inset text-xs text-slate-800 dark:text-[#F5F7FA] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {['todos', 'menina', 'menino', 'bebe'].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setFiltroPublico(p)}
              className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-all ${
                filtroPublico === p
                  ? 'bg-white dark:bg-[#1C2024] border border-orange-500/50 text-orange-600 dark:text-orange-400 font-bold shadow-2xs'
                  : 'soft-ui-btn text-slate-600 dark:text-[#B4BDC8]'
              }`}
            >
              {p.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Grid de Estampas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtrados.map((prt) => (
          <div
            key={prt.id}
            className="p-4 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-3 shadow-xs hover:border-orange-500/30 transition-all flex flex-col justify-between"
          >
            <div className="space-y-2.5">
              <div className="relative w-full h-40 rounded-2xl overflow-hidden shadow-2xs border border-slate-200/50 dark:border-[#2D3339]">
                <img
                  src={prt.imagemUrl}
                  alt={prt.nome}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-2 right-2 text-[9px] uppercase font-bold px-2 py-0.5 rounded-full bg-slate-900/70 text-white backdrop-blur-xs">
                  {prt.publico}
                </span>
              </div>

              <div>
                <span className="text-[10px] text-orange-600 dark:text-orange-400 font-bold block uppercase tracking-wider">
                  {prt.tema}
                </span>
                <h4 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA]">
                  {prt.nome}
                </h4>
                <span className="text-xs text-slate-400 block mt-0.5">
                  Estilista: <strong>{prt.estilistaResponsavel}</strong> • {prt.temporada}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200/60 dark:border-[#2D3339] space-y-2">
              <div className="flex items-center gap-1">
                {prt.paletaCores.map((c, idx) => (
                  <div
                    key={idx}
                    className="w-4 h-4 rounded-full border border-black/10 shadow-2xs"
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>{prt.tecnica}</span>
                <span className="text-orange-600 dark:text-orange-400 font-medium">
                  {prt.status.replace('_', ' ')}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
