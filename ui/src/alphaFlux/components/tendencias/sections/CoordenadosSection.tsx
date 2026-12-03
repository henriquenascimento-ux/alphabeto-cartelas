import React, { useState } from 'react';
import { Layers, Sparkles, Plus, CheckCircle2, Shirt } from 'lucide-react';

interface CoordenadoItem {
  id: string;
  nome: string;
  temporada: string;
  publico: string;
  paleta: string[];
  pecasFamilia: { tipo: string; aplicacao: string }[];
  historinha: string;
}

export const CoordenadosSection: React.FC = () => {
  const [coordenados] = useState<CoordenadoItem[]>([
    {
      id: 'coord-1',
      nome: 'Família Horta Solar (Menina & Bebê)',
      temporada: 'Verão 2026',
      publico: 'Menina / Bebê',
      paleta: ['#E87716', '#609966', '#FEF9C3', '#F8FAFC'],
      pecasFamilia: [
        { tipo: 'Vestido Evasê', aplicacao: 'Estampa corrida no corpo com debrum verde sálvia' },
        { tipo: 'Conjunto Blusa + Short', aplicacao: 'Blusa estampada com shortinho liso verde rama' },
        { tipo: 'Body Vestidinho Bebê', aplicacao: 'Corpinho com detalhe bordado e saia estampada' },
        { tipo: 'Faixa de Cabelo / Turbante', aplicacao: 'Estampa em nó delicado acolchoado' },
      ],
      historinha: 'História inspirada no amor pelas pequenas coisas, cultivo da horta em família e frescor das manhãs de sol.',
    },
    {
      id: 'coord-2',
      nome: 'Família Barquinhos & Mar (Menino & Bebê)',
      temporada: 'Verão 2026',
      publico: 'Menino / Bebê',
      paleta: ['#38BDF8', '#E87716', '#E2E8F0'],
      pecasFamilia: [
        { tipo: 'Camiseta Decote Redondo', aplicacao: 'Bolso estampado sobre malha off-white' },
        { tipo: 'Bermuda Sarja Conforto', aplicacao: 'Cor lisa azul marinho claro com cadarço laranja solar' },
        { tipo: 'Macaquinho Curto Bebê', aplicacao: 'Estampa corrida com zíper protegido' },
      ],
      historinha: 'Aventuras na praia com barquinhos de papel e animais marinhos com expressões sorridentes.',
    },
  ]);

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-1">
        <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA] flex items-center gap-2">
          <Layers className="w-4 h-4 text-orange-500" />
          Coordenados Criativos & Famílias de Produtos
        </h3>
        <p className="text-xs text-slate-500 dark:text-[#7F8A96]">
          Estruturação de famílias completas de produtos a partir de uma estampa-mãe, combinando peças lisas, microprints e complementos.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {coordenados.map((coord) => (
          <div
            key={coord.id}
            className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-4 shadow-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[9.5px] uppercase font-bold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300">
                  {coord.publico}
                </span>
                <h4 className="text-base font-bold text-slate-900 dark:text-[#F5F7FA] mt-1">
                  {coord.nome}
                </h4>
                <span className="text-xs text-slate-400 font-mono">
                  {coord.temporada}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-[#B4BDC8] leading-relaxed">
              {coord.historinha}
            </p>

            {/* Cartela */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10.5px] font-semibold text-slate-400 mr-1">
                Paleta:
              </span>
              {coord.paleta.map((c, i) => (
                <div
                  key={i}
                  className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            {/* Grade de Peças da Família */}
            <div className="space-y-1.5 pt-2 border-t border-slate-200/60 dark:border-[#2D3339]">
              <span className="text-xs font-bold text-slate-800 dark:text-[#F5F7FA] block">
                Composição do Mix da Família:
              </span>
              <div className="space-y-1.5">
                {coord.pecasFamilia.map((p, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl soft-ui-inset text-xs flex items-start gap-2"
                  >
                    <Shirt className="w-3.5 h-3.5 text-orange-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-slate-800 dark:text-[#F5F7FA] block">
                        {p.tipo}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-[#B4BDC8]">
                        {p.aplicacao}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
