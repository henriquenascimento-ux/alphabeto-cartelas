import React, { useState } from 'react';
import { PaletaCorItem } from '../../../types/tendencias';
import { Palette, TrendingUp, Sparkles, Clock, Info, Check } from 'lucide-react';

interface CoresSectionProps {
  cores?: PaletaCorItem[];
}

export const CoresSection: React.FC<CoresSectionProps> = ({ cores = [] }) => {
  const [copiadoHex, setCopiadoHex] = useState<string | null>(null);

  const handleCopyHex = (hex: string) => {
    navigator.clipboard.writeText(hex);
    setCopiadoHex(hex);
    setTimeout(() => setCopiadoHex(null), 1500);
  };

  const tabelaTemporal = [
    { cor: 'Laranja Solar Alphabeto', hex: '#E87716', agora: 'Forte / Identidade', proxima: 'Crescendo', ano: 'Consolidado' },
    { cor: 'Amarelo Manteiga Doce', hex: '#FDE047', agora: 'Emergente', proxima: 'Forte / Destaque', ano: 'Em alta' },
    { cor: 'Verde Rama / Sálvia', hex: '#86EFAC', agora: 'Crescendo', proxima: 'Forte', ano: 'Atemporal' },
    { cor: 'Vermelho Tomatinho Suave', hex: '#F87171', agora: 'Em alta', proxima: 'Crescendo', ano: 'Estável' },
    { cor: 'Azul Piscina Fresca', hex: '#38BDF8', agora: 'Forte', proxima: 'Estável / Náutico', ano: 'Clássico' },
    { cor: 'Off-White Algodão Cru', hex: '#E2E8F0', agora: 'Forte / Base', proxima: 'Forte / Base', ano: 'Atemporal' },
  ];

  return (
    <div className="space-y-6">
      {/* Banner de Introdução */}
      <div className="p-4 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-1">
        <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA] flex items-center gap-2">
          <Palette className="w-4 h-4 text-orange-500" />
          Radar de Cores & Cartela da Infância
        </h3>
        <p className="text-xs text-slate-500 dark:text-[#7F8A96] leading-relaxed">
          Monitoramento contínuo das famílias cromáticas da moda infantil, priorizando tonalidades que dialogam com a afetividade e vivacidade da Alphabeto sem recorrer a saturações plásticas ou neons cansativos.
        </p>
      </div>

      {/* Grid de Cores em Destaque */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {cores.map((cor, idx) => (
          <div
            key={idx}
            className="p-4 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-3 shadow-xs hover:border-orange-500/30 transition-all"
          >
            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-2xl shadow-sm border border-black/10 shrink-0"
                style={{ backgroundColor: cor.hex }}
              />
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA] truncate">
                  {cor.nome}
                </span>
                <span className="text-[11px] text-slate-400 font-medium">
                  {cor.familia}
                </span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl soft-ui-inset space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 text-[10.5px]">Código HEX:</span>
                <button
                  type="button"
                  onClick={() => handleCopyHex(cor.hex)}
                  className="font-mono text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  {copiadoHex === cor.hex ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-500" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <span>{cor.hex}</span>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between text-[10.5px]">
                <span className="text-slate-400">Pantone:</span>
                <span className="text-slate-600 dark:text-[#B4BDC8]">
                  {cor.pantone || 'Pantone não determinado.'}
                </span>
              </div>

              <div className="flex items-center justify-between text-[10.5px]">
                <span className="text-slate-400">Direção:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                  {cor.direcao}
                </span>
              </div>
            </div>

            {cor.motivoAjuste && (
              <p className="text-[11px] text-slate-600 dark:text-[#B4BDC8] leading-tight">
                <strong>Direcionamento:</strong> {cor.motivoAjuste}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Comparação Temporal: Agora x Próxima Temporada x Próximo Ano */}
      <div className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#B4BDC8] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-orange-500" />
            Evolução Temporal das Cores
          </h4>
          <span className="text-[11px] text-slate-400">
            Comparação estratégica de horizontes
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200/60 dark:border-[#2D3339] text-[10.5px] uppercase font-bold text-slate-400">
                <th className="py-2.5 px-3">Cor & Amostra</th>
                <th className="py-2.5 px-3">Agora</th>
                <th className="py-2.5 px-3">Próxima Temporada</th>
                <th className="py-2.5 px-3">Próximo Ano</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#22272B]">
              {tabelaTemporal.map((item, i) => (
                <tr key={i} className="hover:bg-slate-50/50 dark:hover:bg-[#1A1E22] transition-colors">
                  <td className="py-2.5 px-3 flex items-center gap-2">
                    <div
                      className="w-4 h-4 rounded-full border border-black/10 shrink-0 shadow-2xs"
                      style={{ backgroundColor: item.hex }}
                    />
                    <span className="font-bold text-slate-800 dark:text-[#F5F7FA]">
                      {item.cor}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-[#B4BDC8]">
                    {item.agora}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-orange-700 dark:text-orange-300">
                    {item.proxima}
                  </td>
                  <td className="py-2.5 px-3 text-slate-500 dark:text-[#7F8A96]">
                    {item.ano}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
