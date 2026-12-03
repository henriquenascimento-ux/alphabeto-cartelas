import { TendenciasStorageContext, useTendenciasRecords } from './storage';
import React, { useState } from 'react';
import {
  TendenciaAba,
  TendenciaItem,
  AnaliseEstampaResultado,
  BriefingItem,
  MoodboardItem,
} from '../../types/tendencias';
import {
  INITIAL_TENDENCIAS,
  INITIAL_CORES,
  INITIAL_ANALISE_DEMO,
} from './data/initialTendenciasData';
import { RadarSection } from './sections/RadarSection';
import { PesquisaIASection } from './sections/PesquisaIASection';
import { AnaliseEstampasSection } from './sections/AnaliseEstampasSection';
import { CoresSection } from './sections/CoresSection';
import { MarcasFontesSection } from './sections/MarcasFontesSection';
import { MoodboardsSection } from './sections/MoodboardsSection';
import { BriefingsSection } from './sections/BriefingsSection';
import { PrintsEstampasSection } from './sections/PrintsEstampasSection';
import { ModelosSilhuetasSection } from './sections/ModelosSilhuetasSection';
import { CoordenadosSection } from './sections/CoordenadosSection';
import { BibliotecaSection } from './sections/BibliotecaSection';
import { AssistenteIASection } from './sections/AssistenteIASection';
import { TendenciasErrorBoundary } from './TendenciasErrorBoundary';
import {
  Compass,
  Search,
  Sparkles,
  Palette,
  Image,
  Scissors,
  Globe,
  Layers,
  FileText,
  Folder,
  Bot,
  ArrowLeft,
  LayoutGrid,
} from 'lucide-react';

interface TendenciasModuleProps {
  onVoltarAoKanban: () => void;
  abaInicial?: TendenciaAba;
  isAdminUnlocked?: boolean;
  onRequestAdminUnlock?: () => void;
  onShowToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const TendenciasContent: React.FC<TendenciasModuleProps> = ({
  onVoltarAoKanban,
  abaInicial = 'radar',
}) => {
  const [abaAtiva, setAbaAtiva] = useState<TendenciaAba>(abaInicial);

  // Estados locais com dados padrão e persistência
  const [tendencias] = useState<TendenciaItem[]>(INITIAL_TENDENCIAS);
  const { records: analises, save: setAnalises, status: storageStatus, reload } = useTendenciasRecords<AnaliseEstampaResultado>('analises', [
    INITIAL_ANALISE_DEMO,
  ]);

  const abasConfig: { id: TendenciaAba; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'radar', label: 'Radar de Tendências', icon: Compass },
    { id: 'pesquisa', label: 'Pesquisa IA', icon: Search },
    { id: 'analise', label: 'Análise de Estampas', icon: Sparkles },
    { id: 'cores', label: 'Cores', icon: Palette },
    { id: 'prints', label: 'Prints & Estampas', icon: Image },
    { id: 'modelos', label: 'Modelos & Silhuetas', icon: Scissors },
    { id: 'marcas', label: 'Marcas & Fontes', icon: Globe },
    { id: 'moodboards', label: 'Moodboards', icon: Layers },
    { id: 'briefings', label: 'Briefings', icon: FileText },
    { id: 'coordenados', label: 'Coordenados', icon: LayoutGrid },
    { id: 'biblioteca', label: 'Biblioteca', icon: Folder },
    { id: 'assistente', label: 'Assistente IA', icon: Bot },
  ];

  const handleSaveAnalise = (nova: AnaliseEstampaResultado) => {
    return setAnalises((prev) => [nova, ...prev.filter((a) => a.id !== nova.id)]);
  };

  const handleDeleteAnalise = (id: string) => {
    setAnalises((prev) => prev.filter((a) => a.id !== id));
  };

  const handleToggleFavorita = (id: string) => {
    setAnalises((prev) =>
      prev.map((a) => (a.id === id ? { ...a, favorita: !a.favorita } : a))
    );
  };

  const handleCriarBriefingFromAnalise = (analise: AnaliseEstampaResultado) => {
    setAbaAtiva('briefings');
  };

  const handleAdicionarAoMoodboard = (analise: AnaliseEstampaResultado) => {
    setAbaAtiva('moodboards');
  };

  return (
    <TendenciasErrorBoundary>
      <div className="w-full min-h-[calc(100vh-65px)] p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-800 dark:text-amber-200">As pesquisas, análises e respostas de IA são demonstrações do modelo ALPHAFLUX, com dados de exemplo. Os moodboards, briefings e análises que você salvar ficam guardados no site.</div>
        <p role="status" className="text-xs text-slate-500">{storageStatus} <button className="underline ml-2" onClick={() => void reload()}>Recarregar análises</button></p>
        {/* Header Superior do Módulo */}
        <div className="flex items-center justify-between gap-4 flex-wrap pb-4 border-b border-slate-200/60 dark:border-[#2D3339]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onVoltarAoKanban}
              className="p-2.5 rounded-2xl soft-ui-btn text-slate-700 dark:text-[#F5F7FA] hover:text-orange-600 transition-colors flex items-center gap-2 text-xs font-bold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar às Cartelas</span>
            </button>

            <div className="h-6 w-px bg-slate-200 dark:bg-[#2D3339] hidden sm:block" />

            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold text-slate-900 dark:text-[#F5F7FA] tracking-tight">
                  ALPHABETO TENDÊNCIAS
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-400 border border-orange-500/30">
                  Inteligência Criativa
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-[#7F8A96] mt-0.5">
                Pesquisa de mercado, análise de estampas e planejamento de coleção orientado ao DNA da marca
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAbaAtiva('analise')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full soft-ui-btn-primary text-xs font-bold cursor-pointer shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-orange-500" />
              <span className="text-slate-800 dark:text-[#F5F7FA]">+ Analisar Nova Estampa</span>
            </button>
          </div>
        </div>

        <p role="note" className="text-xs rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 p-3">
          Módulo de demonstração do ALPHAFLUX original. Pesquisa e análises de IA usam exemplos; as prévias de análises, moodboards e briefings não são salvas no site.
        </p>
        {/* Barra de Navegação entre as 12 Abas do Módulo */}
        <div className="w-full">
          <nav
            aria-label="Navegação de abas Alphabeto Tendências"
            className="w-full p-2 rounded-2xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] shadow-xs"
          >
            <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 sm:gap-2 w-full overflow-x-auto sm:overflow-visible scroll-smooth pb-1 sm:pb-0 scrollbar-thin">
              {abasConfig.map((aba) => {
                const Icon = aba.icon;
                const isAtiva = abaAtiva === aba.id;
                return (
                  <button
                    key={aba.id}
                    type="button"
                    onClick={() => setAbaAtiva(aba.id)}
                    className={`h-9 inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      isAtiva
                        ? 'bg-white dark:bg-[#1C2024] border border-orange-500/50 dark:border-orange-500/50 text-orange-600 dark:text-orange-400 font-bold shadow-2xs'
                        : 'soft-ui-btn text-slate-700 dark:text-[#B4BDC8] hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isAtiva ? 'text-orange-500' : 'text-slate-400 dark:text-[#7F8A96]'}`} />
                    <span>{aba.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>

        {/* Renderização Condicional da Aba Ativa */}
        <main className="w-full transition-all duration-150">
          {abaAtiva === 'radar' && (
            <RadarSection
              tendencias={tendencias}
              onNavigateToPesquisa={(termo) => setAbaAtiva('pesquisa')}
            />
          )}

          {abaAtiva === 'pesquisa' && <PesquisaIASection />}

          {abaAtiva === 'analise' && (
            <AnaliseEstampasSection
              analises={analises}
              onSaveAnalise={handleSaveAnalise}
              onDeleteAnalise={handleDeleteAnalise}
              onToggleFavorita={handleToggleFavorita}
              onCriarBriefingFromAnalise={handleCriarBriefingFromAnalise}
              onAdicionarAoMoodboard={handleAdicionarAoMoodboard}
            />
          )}

          {abaAtiva === 'cores' && <CoresSection cores={INITIAL_CORES} />}

          {abaAtiva === 'prints' && <PrintsEstampasSection />}

          {abaAtiva === 'modelos' && <ModelosSilhuetasSection />}

          {abaAtiva === 'marcas' && <MarcasFontesSection />}

          {abaAtiva === 'moodboards' && <MoodboardsSection />}

          {abaAtiva === 'briefings' && <BriefingsSection />}

          {abaAtiva === 'coordenados' && <CoordenadosSection />}

          {abaAtiva === 'biblioteca' && <BibliotecaSection />}

          {abaAtiva === 'assistente' && <AssistenteIASection />}
        </main>
      </div>
    </TendenciasErrorBoundary>
  );
};

export const TendenciasModule: React.FC<TendenciasModuleProps> = props => <TendenciasStorageContext.Provider value={{ isAdminUnlocked: props.isAdminUnlocked || false, onRequestAdminUnlock: props.onRequestAdminUnlock || (() => {}), onShowToast: props.onShowToast || (() => {}) }}><TendenciasContent {...props} /></TendenciasStorageContext.Provider>;
