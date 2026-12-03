import React, { useState } from 'react';
import { FonteBenchmark, INITIAL_FONTES } from '../data/initialTendenciasData';
import {
  Globe,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Upload,
  FileText,
  CheckCircle2,
  Lock,
  Sparkles,
  Info,
} from 'lucide-react';

export const MarcasFontesSection: React.FC = () => {
  const [fontes] = useState<FonteBenchmark[]>(INITIAL_FONTES);
  const [uploadedFiles, setUploadedFiles] = useState<string[]>([
    'Relatorio_WGSN_Kids_SpringSummer_2026.pdf',
    'Painel_Tendencias_Cores_Fio_Algodao_2026.pdf',
  ]);
  const [uploadNotice, setUploadNotice] = useState(false);

  const handleSimularUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadedFiles((prev) => [file.name, ...prev]);
      setUploadNotice(true);
      setTimeout(() => setUploadNotice(false), 2500);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. DESTAQUE ESPECIAL: LOJA OFICIAL ALPHABETO */}
      <div className="p-6 rounded-3xl soft-ui-surface border-2 border-orange-500/40 space-y-4 shadow-sm relative overflow-hidden">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-bold tracking-wider px-2.5 py-0.5 rounded-full bg-orange-600 text-white shadow-2xs">
                Fonte Estratégica Prioritária
              </span>
              <span className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> DNA Oficial Alphabeto Conectado
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-[#F5F7FA]">
              Loja Oficial Alphabeto — www.alphabeto.com
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#B4BDC8] leading-relaxed max-w-2xl">
              A vitrine oficial da fábrica/marca é a referência mestre para a IA compreender o DNA atual: proporções de estampas, tipos de vestidos, conjuntos coordenados, cartela de cores histórica e linguagem visual consolidada.
            </p>
          </div>

          <a
            href="https://www.alphabeto.com/"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 px-4 py-2 rounded-full soft-ui-btn-primary text-slate-800 dark:text-[#F5F7FA] text-xs font-bold transition-all shadow-2xs cursor-pointer"
          >
            <span>Visitar Loja Oficial</span>
            <ExternalLink className="w-3.5 h-3.5 text-orange-500" />
          </a>
        </div>

        {/* Pilares do DNA Alphabeto Analisados na Loja Oficial */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-2xl soft-ui-inset space-y-1">
            <span className="text-[10.5px] font-bold text-orange-700 dark:text-orange-300 block">
              Vestidos & Conjuntos
            </span>
            <p className="text-[11px] text-slate-600 dark:text-[#B4BDC8] leading-tight">
              Silhuetas evasê, franzidos delicados, mangas com babado e tecidos 100% algodão.
            </p>
          </div>

          <div className="p-3 rounded-2xl soft-ui-inset space-y-1">
            <span className="text-[10.5px] font-bold text-orange-700 dark:text-orange-300 block">
              Narrativa Afetiva
            </span>
            <p className="text-[11px] text-slate-600 dark:text-[#B4BDC8] leading-tight">
              Estampas que contam historinhas de infância: animais amigos, natureza, frutas e brincadeiras.
            </p>
          </div>

          <div className="p-3 rounded-2xl soft-ui-inset space-y-1">
            <span className="text-[10.5px] font-bold text-orange-700 dark:text-orange-300 block">
              Coordenados Família
            </span>
            <p className="text-[11px] text-slate-600 dark:text-[#B4BDC8] leading-tight">
              Combinações inteligentes entre peças estampadas e lisas, irmãos e linha bebê.
            </p>
          </div>

          <div className="p-3 rounded-2xl soft-ui-inset space-y-1">
            <span className="text-[10.5px] font-bold text-orange-700 dark:text-orange-300 block">
              Transparência de Vendas
            </span>
            <p className="text-[11px] text-slate-600 dark:text-[#B4BDC8] leading-tight">
              A IA não inventa dados de faturamento ou bestsellers sem declaração explícita.
            </p>
          </div>
        </div>

        {/* Box Informativo de Rigor Ético (Regra 12) */}
        <div className="p-3 rounded-2xl bg-slate-100/70 dark:bg-[#1A1E22] border border-slate-200/60 dark:border-[#2D3339] text-xs space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-[#F5F7FA]">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Política Rigorosa: Diferenciação de Informações Comerciais</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-[#7F8A96] leading-relaxed">
            O sistema distingue claramente quatro conceitos:{' '}
            <strong className="text-slate-700 dark:text-slate-300">Produto disponível</strong>,{' '}
            <strong className="text-slate-700 dark:text-slate-300">Produto destacado na vitrine</strong>,{' '}
            <strong className="text-slate-700 dark:text-slate-300">Bestseller declarado</strong> e{' '}
            <strong className="text-slate-700 dark:text-slate-300">Venda real</strong>. Nenhum dado confidenciais de venda é inferido de forma fictícia.
          </p>
        </div>
      </div>

      {/* 2. INTEGRAÇÃO LEGAL WGSN (UPLOAD DE RELATÓRIOS DA EQUIPE) */}
      <div className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-4 shadow-sm">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA]">
                WGSN & Bureaux de Estilo — Upload de Documentos da Equipe
              </span>
              <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/15 px-2 py-0.5 rounded-full flex items-center gap-1">
                <Lock className="w-3 h-3" /> Acesso Seguro & Legal
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-[#7F8A96] leading-relaxed max-w-2xl">
              Não realizamos tentativas automáticas de contorno de login de sites privados. A equipe Alphabeto pode anexar aqui relatórios oficiais, PDFs e apresentações da WGSN para cruzamento seguro pela IA.
            </p>
          </div>

          <label className="flex items-center gap-1.5 px-4 py-2 rounded-full soft-ui-btn text-xs font-bold text-slate-700 dark:text-[#F5F7FA] cursor-pointer hover:border-orange-500/40">
            <Upload className="w-3.5 h-3.5 text-orange-500" />
            <span>Enviar Relatório WGSN (PDF/IMG)</span>
            <input
              type="file"
              accept=".pdf,image/*"
              className="hidden"
              onChange={handleSimularUpload}
            />
          </label>
        </div>

        {uploadNotice && (
          <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Documento recebido com sucesso e indexado para apoio às análises de estilo!</span>
          </div>
        )}

        {/* Lista de Documentos WGSN Enviados */}
        <div className="space-y-2">
          <span className="text-[11px] font-bold text-slate-600 dark:text-[#B4BDC8] block">
            Relatórios Ativos para Apoio da IA:
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {uploadedFiles.map((doc, idx) => (
              <div
                key={idx}
                className="p-3 rounded-2xl soft-ui-inset flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-orange-500 shrink-0" />
                  <span className="font-semibold text-slate-800 dark:text-[#F5F7FA] truncate">
                    {doc}
                  </span>
                </div>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold shrink-0">
                  Indexado
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. BENCHMARKS E FONTES DE MERCADO */}
      <div className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#B4BDC8] flex items-center gap-2">
            <Globe className="w-4 h-4 text-orange-500" />
            Fontes e Marcas Monitoradas
          </h4>
          <span className="text-[11px] text-slate-400">
            Acesso verificado e fontes transparentes
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {fontes.map((fonte) => (
            <div
              key={fonte.id}
              className="p-4 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] flex flex-col justify-between space-y-2 text-xs shadow-2xs"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-slate-900 dark:text-[#F5F7FA] text-sm truncate">
                    {fonte.nome}
                  </span>
                  <span className="text-[9.5px] px-2 py-0.5 rounded-full bg-slate-200/60 dark:bg-[#23282D] text-slate-600 dark:text-[#B4BDC8] shrink-0 font-medium">
                    {fonte.tipo}
                  </span>
                </div>

                <p className="text-[11px] text-slate-600 dark:text-[#B4BDC8] leading-tight">
                  {fonte.descricao}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-200/50 dark:border-[#2D3339] space-y-1 text-[10.5px]">
                <div className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{fonte.statusConexao}</span>
                </div>
                <p className="text-slate-400 text-[10px] leading-tight">
                  {fonte.observacoes}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
