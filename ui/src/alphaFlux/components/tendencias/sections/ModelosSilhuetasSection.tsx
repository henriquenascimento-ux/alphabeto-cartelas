import React, { useState } from 'react';
import { ModeloSugeridoItem } from '../../../types/tendencias';
import { Scissors, Sparkles, Shirt, CheckCircle2, Info } from 'lucide-react';

interface ModelosSilhuetasProps {
  initialModelos?: ModeloSugeridoItem[];
}

export const ModelosSilhuetasSection: React.FC<ModelosSilhuetasProps> = ({ initialModelos = [] }) => {
  const [modelos] = useState<ModeloSugeridoItem[]>(() => {
    if (initialModelos.length > 0) return initialModelos;
    return [
      {
        id: 'mod-1',
        nome: 'Vestido Trapézio com Babado Duplo na Manga',
        publico: 'menina',
        categoria: 'Vestido',
        descricao: 'Silhueta em A ampla, garantindo total liberdade de movimento para brincar no calor.',
        detalhesConstrucao: ['Pala dupla sem costuras ásperas', 'Babados estruturados', 'Fecho em gota com botão'],
        tecidosRecomendados: ['Tricoline 100% Algodão', 'Gaze de Algodão', 'Viscose Twill Leve'],
        forcaMercado: 'alta',
      },
      {
        id: 'mod-2',
        nome: 'Conjunto Boxy + Short com Elástico Macio',
        publico: 'menino',
        categoria: 'Conjunto',
        descricao: 'Camiseta de corte levemente quadrado com ombro deslocado e short confortável com cadarço.',
        detalhesConstrucao: ['Gola em ribana macia com pesponto', 'Bolsinho chapado frontal', 'Cós com elástico pespontado'],
        tecidosRecomendados: ['Meia Malha Penteada 30.1', 'Moletom sem felpa leve', 'Linho Misto com Algodão'],
        forcaMercado: 'alta',
      },
      {
        id: 'mod-3',
        nome: 'Body Vestidinho com Saia Franzida',
        publico: 'bebe',
        categoria: 'Body Bebê',
        descricao: 'União da praticidade da fralda com a beleza do vestido de passeio.',
        detalhesConstrucao: ['Botões de pressão no gancho niquel-free', 'Gola envelope ou com abertura nos ombros'],
        tecidosRecomendados: ['Suedine Egípcio 100% Algodão', 'Cotton Leve'],
        forcaMercado: 'alta',
      },
    ];
  });

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-1">
        <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA] flex items-center gap-2">
          <Scissors className="w-4 h-4 text-orange-500" />
          Modelos & Silhuetas em Alta no Universo Infantil
        </h3>
        <p className="text-xs text-slate-500 dark:text-[#7F8A96]">
          Mapeamento de construções, recortes ergonômicos e tecidos aprovados para garantir conforto, durabilidade e identidade Alphabeto.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {modelos.map((mod) => (
          <div
            key={mod.id}
            className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-3 shadow-xs flex flex-col justify-between"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[9.5px] uppercase font-bold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300">
                  {mod.publico}
                </span>
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  Alta Procura
                </span>
              </div>

              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA]">
                  {mod.nome}
                </h4>
                <p className="text-xs text-slate-600 dark:text-[#B4BDC8] mt-1 leading-relaxed">
                  {mod.descricao}
                </p>
              </div>

              {/* Detalhes de Construção */}
              <div className="p-3 rounded-2xl soft-ui-inset space-y-1 text-xs">
                <span className="text-[10.5px] font-bold text-slate-700 dark:text-slate-300 block">
                  Detalhes Construtivos:
                </span>
                <ul className="space-y-0.5 text-[11px] text-slate-600 dark:text-[#B4BDC8]">
                  {mod.detalhesConstrucao.map((det, i) => (
                    <li key={i} className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3 h-3 text-orange-500 shrink-0" />
                      <span>{det}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200/60 dark:border-[#2D3339] text-xs">
              <span className="text-[10.5px] font-semibold text-slate-400 block mb-0.5">
                Tecidos Sugeridos:
              </span>
              <span className="text-slate-700 dark:text-[#CBD5E1] font-medium text-[11px]">
                {(mod.tecidosRecomendados || []).join(' • ')}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
