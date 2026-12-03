import React, { useState } from 'react';
import { Folder, FileText, Download, Upload, Search, Tag, Eye } from 'lucide-react';

export const BibliotecaSection: React.FC = () => {
  const [arquivos] = useState([
    {
      nome: 'Diretrizes_Estilo_Alphabeto_2026.pdf',
      tamanho: '4.2 MB',
      data: '12/09/2026',
      categoria: 'DNA Alphabeto',
      tipo: 'PDF',
    },
    {
      nome: 'Painel_Cores_Primavera_Verao_Infantil.pdf',
      tamanho: '2.8 MB',
      data: '08/09/2026',
      categoria: 'Cartela de Cores',
      tipo: 'PDF',
    },
    {
      nome: 'Benchmarking_Moda_Infantil_Europa.xlsx',
      tamanho: '1.1 MB',
      data: '01/09/2026',
      categoria: 'Mercado',
      tipo: 'Excel',
    },
    {
      nome: 'Relatorio_WGSN_Kids_Prints_SS26.pdf',
      tamanho: '8.4 MB',
      data: '28/08/2026',
      categoria: 'WGSN (Equipe)',
      tipo: 'PDF',
    },
  ]);

  const [busca, setBusca] = useState('');

  const filtrados = arquivos.filter((a) =>
    a.nome.toLowerCase().includes(busca.toLowerCase()) ||
    a.categoria.toLowerCase().includes(busca.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-1">
        <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA] flex items-center gap-2">
          <Folder className="w-4 h-4 text-orange-500" />
          Biblioteca & Repositório de Pesquisas
        </h3>
        <p className="text-xs text-slate-500 dark:text-[#7F8A96]">
          Central de arquivos, relatórios de bureaus e diretrizes de desenvolvimento para consulta rápida da equipe criativa.
        </p>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por arquivo ou categoria..."
            className="w-full h-9 pl-10 pr-4 rounded-xl soft-ui-inset text-xs text-slate-800 dark:text-[#F5F7FA] focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-2">
        {filtrados.map((arq, idx) => (
          <div
            key={idx}
            className="p-3.5 rounded-2xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] flex items-center justify-between gap-3 text-xs shadow-2xs hover:border-orange-500/30 transition-all"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-slate-900 dark:text-[#F5F7FA] truncate">
                  {arq.nome}
                </span>
                <span className="text-[10.5px] text-slate-400">
                  {arq.categoria} • {arq.tamanho} • {arq.data}
                </span>
              </div>
            </div>

            <button
              type="button"
              className="p-2 rounded-full soft-ui-btn text-slate-600 dark:text-[#B4BDC8] hover:text-orange-600 cursor-pointer"
              title="Baixar arquivo"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
