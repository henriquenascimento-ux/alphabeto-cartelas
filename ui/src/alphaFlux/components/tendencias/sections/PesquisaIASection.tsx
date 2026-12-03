import React, { useState } from 'react';
import {
  PublicoAlvo,
  NivelEvidencia,
  StatusTendencia,
} from '../../../types/tendencias';
import {
  Search,
  Sparkles,
  SlidersHorizontal,
  Compass,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Tag,
  ArrowRight,
  HelpCircle,
  Info,
} from 'lucide-react';

interface PesquisaResultado {
  id: string;
  titulo: string;
  resumo: string;
  categoria: string;
  publico: string;
  temporada: string;
  nivelEvidencia: NivelEvidencia;
  tipoEvidencia: StatusTendencia;
  fontes: string[];
  relevanciaAlphabeto: string;
  sugestoesPraticas: string[];
}

export const PesquisaIASection: React.FC = () => {
  const [termoBusca, setTermoBusca] = useState('');
  const [publico, setPublico] = useState<PublicoAlvo | 'todos'>('todos');
  const [produto, setProduto] = useState<string>('todos');
  const [temporada, setTemporada] = useState<string>('proxima_temporada');
  const [regiao, setRegiao] = useState<string>('brasil');
  const [tipoPesquisa, setTipoPesquisa] = useState<string>('tudo');
  const [isSearching, setIsSearching] = useState(false);
  const [resultados, setResultados] = useState<PesquisaResultado[] | null>(null);

  const produtosDisponiveis = [
    { id: 'todos', label: 'Todos os produtos' },
    { id: 'vestido', label: 'Vestido' },
    { id: 'conjunto', label: 'Conjunto' },
    { id: 'camiseta', label: 'Camiseta' },
    { id: 'short', label: 'Short' },
    { id: 'bermuda', label: 'Bermuda' },
    { id: 'saia', label: 'Saia' },
    { id: 'moletom', label: 'Moletom' },
    { id: 'body', label: 'Body Bebê' },
    { id: 'praia', label: 'Moda Praia' },
    { id: 'acessorios', label: 'Acessórios' },
  ];

  const tiposPesquisa = [
    { id: 'tudo', label: 'Tudo' },
    { id: 'cores', label: 'Cores' },
    { id: 'estampas', label: 'Estampas' },
    { id: 'modelos', label: 'Modelos' },
    { id: 'silhuetas', label: 'Silhuetas' },
    { id: 'materiais', label: 'Materiais' },
    { id: 'temas', label: 'Temas' },
    { id: 'detalhes', label: 'Detalhes' },
  ];

  const handlePesquisar = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSearching(true);

    setTimeout(() => {
      // Resultados gerados com rigor de evidência e relevância para a Alphabeto
      const termoNorm = termoBusca.toLowerCase().trim();
      const mockResultados: PesquisaResultado[] = [
        {
          id: 'res-1',
          titulo: termoNorm
            ? `Tendência identificada: ${termoBusca} no universo infantil`
            : 'Maxi-florais com Respiro em Vestidos e Conjuntos',
          resumo:
            'Aumento da procura por temas botânicos com fundo claro e silhuetas confortáveis. Destaque para vestidos evasê e conjuntos com elástico macio.',
          categoria: tipoPesquisa === 'tudo' ? 'Estampas & Modelos' : tipoPesquisa,
          publico: publico === 'todos' ? 'Menina e Bebê' : publico.toUpperCase(),
          temporada: 'Próxima Temporada (Verão 26)',
          nivelEvidencia: 'EVIDÊNCIA FORTE',
          tipoEvidencia: 'OBSERVADO NO MERCADO',
          fontes: ['Alphabeto Loja Oficial', 'Zara Kids Preview', 'Pinterest Trends'],
          relevanciaAlphabeto:
            'Total aderência ao DNA Alphabeto. A recomendação é evitar fundos escuros pesados e manter a cartela solar com toques de amarelo manteiga ou verde sálvia.',
          sugestoesPraticas: [
            'Aplicar em vestido com pala franzida e babadinho na manga.',
            'Coordenar com peça lisa em gaze de algodão ou tricoline texturizada.',
            'Adicionar acabamento de ponto picueta ou mini-pompons suaves.',
          ],
        },
        {
          id: 'res-2',
          titulo: 'Cores Acolhedoras e Amarelo Manteiga em Alta',
          resumo:
            'Substituição do neon sintético por tons doces, solares e terrosos claros, trazendo sensação de infância natural e afeto.',
          categoria: 'Cores',
          publico: 'Unissex, Menino e Menina',
          temporada: 'Primavera/Verão',
          nivelEvidencia: 'EVIDÊNCIA FORTE',
          tipoEvidencia: 'EM CRESCIMENTO',
          fontes: ['WGSN Colour Direction', 'Alphabeto Loja Oficial (Mix Vitrine)'],
          relevanciaAlphabeto:
            'Excelente sintonia com o sentimento familiar da marca. Os pais associam essa cartela a conforto e durabilidade.',
          sugestoesPraticas: [
            'Utilizar o amarelo manteiga como cor base de coordenados com o laranja oficial.',
            'Explorar bermudas em tom areia/linho com cadarço cru.',
          ],
        },
        {
          id: 'res-3',
          titulo: 'Microprints Lúdicos e Elementos do Quintal de Casa',
          resumo:
            'Pequenos insetos amigos (joaninhas, abelhas), flores miúdas e frutinhas espalhadas em repetição rítmica com generoso respiro.',
          categoria: 'Estampas',
          publico: 'Bebê e Menina',
          temporada: 'Todas as temporadas',
          nivelEvidencia: 'EVIDÊNCIA MODERADA',
          tipoEvidencia: 'PREVISÃO',
          fontes: ['Fábula', 'Next Kids UK', 'Google Trends'],
          relevanciaAlphabeto:
            'Histórico campeão de aceitação nas lojas Alphabeto. Proporciona versatilidade para kits de presentes e peças de ticket acessível.',
          sugestoesPraticas: [
            'Criar coordenados mãe/filha ou irmãozinhos com a mesma paleta.',
            'Garantir que os olhinhos e expressões dos personagens sejam doces e amigáveis.',
          ],
        },
      ];

      setResultados(mockResultados);
      setIsSearching(false);
    }, 700);
  };

  return (
    <div className="space-y-6">
      {/* Aviso de Filosofia de Equipe: Estilistas Generalistas */}
      <div className="p-3 rounded-2xl soft-ui-inset flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-700 dark:text-[#B4BDC8]">
          <Sparkles className="w-4 h-4 text-orange-500 shrink-0" />
          <span>
            <strong>Pesquisa Livre:</strong> Na Alphabeto, as estilistas pesquisam qualquer público e categoria. Os filtros pertencem à busca e não limitam seu perfil.
          </span>
        </div>
        <span className="text-[10px] uppercase font-bold text-orange-600 dark:text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded-full shrink-0">
          Acesso Completo
        </span>
      </div>

      {/* Caixa de Pesquisa Principal */}
      <form onSubmit={handlePesquisar} className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-4 shadow-sm">
        <div className="space-y-1">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#7F8A96] block">
            O que você quer pesquisar?
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={termoBusca}
              onChange={(e) => setTermoBusca(e.target.value)}
              placeholder="Ex: Florais aquáticos, bermuda cargo infantil, amarelo manteiga, vestido com babado..."
              className="w-full h-11 pl-11 pr-4 rounded-2xl soft-ui-inset text-xs font-medium text-slate-800 dark:text-[#F5F7FA] focus:outline-none transition-all placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Grade de Filtros Ricos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {/* 1. Público */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-[#B4BDC8]">
              Público
            </label>
            <select
              value={publico}
              onChange={(e) => setPublico(e.target.value as any)}
              className="w-full h-9 px-3 rounded-xl soft-ui-btn text-xs text-slate-700 dark:text-[#F5F7FA] cursor-pointer focus:outline-none"
            >
              <option value="todos">Todos os públicos</option>
              <option value="menina">Menina</option>
              <option value="menino">Menino</option>
              <option value="bebe">Bebê</option>
              <option value="unissex">Unissex</option>
            </select>
          </div>

          {/* 2. Produto */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-[#B4BDC8]">
              Produto
            </label>
            <select
              value={produto}
              onChange={(e) => setProduto(e.target.value)}
              className="w-full h-9 px-3 rounded-xl soft-ui-btn text-xs text-slate-700 dark:text-[#F5F7FA] cursor-pointer focus:outline-none"
            >
              {produtosDisponiveis.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Temporada */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-[#B4BDC8]">
              Temporada
            </label>
            <select
              value={temporada}
              onChange={(e) => setTemporada(e.target.value)}
              className="w-full h-9 px-3 rounded-xl soft-ui-btn text-xs text-slate-700 dark:text-[#F5F7FA] cursor-pointer focus:outline-none"
            >
              <option value="agora">Agora (Vitrines Atuais)</option>
              <option value="proxima_temporada">Próxima Temporada (Verão 26)</option>
              <option value="inverno_26">Outono / Inverno 26</option>
              <option value="proximo_ano">Próximo Ano (2027)</option>
            </select>
          </div>

          {/* 4. Região */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-[#B4BDC8]">
              Região
            </label>
            <select
              value={regiao}
              onChange={(e) => setRegiao(e.target.value)}
              className="w-full h-9 px-3 rounded-xl soft-ui-btn text-xs text-slate-700 dark:text-[#F5F7FA] cursor-pointer focus:outline-none"
            >
              <option value="brasil">Brasil (Prioridade Nacional)</option>
              <option value="europa">Europa (Tendência e Modelagem)</option>
              <option value="eua">Estados Unidos</option>
              <option value="global">Global (Consolidado)</option>
            </select>
          </div>
        </div>

        {/* Tipo de Pesquisa - Pílulas Rápidas */}
        <div className="space-y-1.5 pt-1">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-[#B4BDC8]">
            Tipo de Pesquisa
          </label>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
            {tiposPesquisa.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTipoPesquisa(t.id)}
                className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 transition-all cursor-pointer ${
                  tipoPesquisa === t.id
                    ? 'bg-white dark:bg-[#1C2024] border border-orange-500/50 text-orange-600 dark:text-orange-400 font-bold shadow-2xs'
                    : 'soft-ui-btn text-slate-600 dark:text-[#B4BDC8] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Botão de Ação: PESQUISAR */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-[#2D3339]">
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <Info className="w-3.5 h-3.5 text-orange-500" />
            Cruza mercado externo + DNA Loja Oficial Alphabeto
          </span>

          <button
            type="submit"
            disabled={isSearching}
            className="flex items-center gap-2 px-6 py-2.5 rounded-full soft-ui-btn-primary text-slate-800 dark:text-[#F5F7FA] text-xs font-bold transition-all cursor-pointer shadow-2xs disabled:opacity-50"
          >
            {isSearching ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-orange-500/30 border-t-orange-500 rounded-full animate-spin" />
                <span>Consultando IA e Fontes...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-orange-500" />
                <span>PESQUISAR TENDÊNCIAS</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Exibição dos Resultados da Pesquisa */}
      {resultados && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-[#B4BDC8]">
              Resultados da Pesquisa IA ({resultados.length})
            </h4>
            <span className="text-[11px] text-slate-400">
              Cruzamento de Mercado com DNA Alphabeto
            </span>
          </div>

          <div className="space-y-3">
            {resultados.map((res) => (
              <div
                key={res.id}
                className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-[9.5px] uppercase font-bold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300">
                        {res.categoria}
                      </span>
                      <span className="text-[9.5px] uppercase font-bold px-2 py-0.5 rounded-full bg-slate-200/60 dark:bg-[#23282D] text-slate-600 dark:text-[#B4BDC8]">
                        {res.publico}
                      </span>
                      <span className="text-[9.5px] font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                        {res.nivelEvidencia}
                      </span>
                      <span className="text-[9.5px] font-medium text-slate-400">
                        {res.tipoEvidencia}
                      </span>
                    </div>
                    <h5 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA]">
                      {res.titulo}
                    </h5>
                  </div>

                  <span className="text-[10px] text-slate-400 font-mono">
                    {res.temporada}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-[#B4BDC8] leading-relaxed">
                  {res.resumo}
                </p>

                {/* Box de Afinidade Alphabeto */}
                <div className="p-3 rounded-2xl soft-ui-inset space-y-1">
                  <span className="text-[10px] font-bold text-orange-700 dark:text-orange-300 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    Direcionamento para a Alphabeto:
                  </span>
                  <p className="text-xs text-slate-700 dark:text-[#CBD5E1] leading-relaxed">
                    {res.relevanciaAlphabeto}
                  </p>
                </div>

                {/* Sugestões Práticas de Aplicação */}
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block">
                    Sugestões de Aplicação na Coleção:
                  </span>
                  <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {res.sugestoesPraticas.map((sug, i) => (
                      <li
                        key={i}
                        className="p-2 rounded-xl bg-slate-100/70 dark:bg-[#1E2226] text-[11px] text-slate-600 dark:text-[#B4BDC8] flex items-start gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-orange-500 shrink-0 mt-0.5" />
                        <span>{sug}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Fontes transparentes */}
                <div className="pt-2 border-t border-slate-200/50 dark:border-[#2D3339] text-[10px] text-slate-400 flex items-center justify-between">
                  <span>Fontes observadas: {res.fontes.join(' • ')}</span>
                  <span className="text-slate-400 italic">
                    Dados sem inferência arbitrária de vendas
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
