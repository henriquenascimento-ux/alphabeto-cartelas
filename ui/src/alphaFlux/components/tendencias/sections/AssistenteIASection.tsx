import React, { useState } from 'react';
import { Sparkles, Send, User, Bot, Info } from 'lucide-react';

interface MensagemChat {
  id: string;
  autor: 'usuario' | 'ia';
  texto: string;
  hora: string;
}

export const AssistenteIASection: React.FC = () => {
  const [mensagens, setMensagens] = useState<MensagemChat[]>([
    {
      id: 'msg-1',
      autor: 'ia',
      texto:
        'Olá! Sou o Assistente de Inteligência Criativa do Alphabeto Tendências. Posso ajudar você a validar estampas, sugerir peças para coordenados, analisar cartelas de cores e comparar novidades com o DNA histórico da Alphabeto. O que você gostaria de explorar hoje?',
      hora: 'Agora',
    },
  ]);

  const [inputTexto, setInputTexto] = useState('');
  const [isThinking, setIsThinking] = useState(false);

  const sugestoesPerguntas = [
    'Quais peças você faria com uma estampa botânica de tomatinhos?',
    'Vale a pena apostar em fundos escuros no verão Alphabeto?',
    'Como usar o amarelo manteiga nos coordenados da marca?',
    'Quais as tendências mais fortes para Menino no próximo verão?',
  ];

  const handleEnviar = (textoParaEnviar?: string) => {
    const txt = textoParaEnviar || inputTexto;
    if (!txt.trim()) return;

    const novaUser: MensagemChat = {
      id: `usr-${Date.now()}`,
      autor: 'usuario',
      texto: txt,
      hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    };

    setMensagens((prev) => [...prev, novaUser]);
    if (!textoParaEnviar) setInputTexto('');
    setIsThinking(true);

    setTimeout(() => {
      let resposta = '';
      const t = txt.toLowerCase();

      if (t.includes('tomatinho') || t.includes('botânica')) {
        resposta =
          'Para a estampa botânica de tomatinhos, a recomendação prioritária é um **Vestido Evasê com pala franzida** e **Conjunto Blusa Alça + Short soltinho em verde sálvia**. No DNA Alphabeto, motivos alimentares/horta têm alta conexão afetiva quando o fundo é claro (off-white) e a ilustração tem toque aquarelado ou manual suave.';
      } else if (t.includes('fundo escuro') || t.includes('escuros')) {
        resposta =
          'No verão infantil da Alphabeto, fundos escuros (como marinho profundo ou preto) devem ser usados com muita parcimônia. A recomendação da IA é priorizar fundos claros e solares para vestidos de passeio, reservando tons fechados apenas para peças inferiores (shorts/bermudas) ou detalhes de contraste (debrum, alças).';
      } else if (t.includes('amarelo') || t.includes('manteiga')) {
        resposta =
          'O **Amarelo Manteiga** é uma excelente ponte cromática para a Alphabeto! Ele substitui os amarelos fluorescentes, trazendo maciez. Combina perfeitamente com o Laranja Solar clássico da marca, além de verde oliva suave e azul piscina clara.';
      } else if (t.includes('menino')) {
        resposta =
          'Para o público Menino, as evidências apontam forte crescimento do **Náutico Orgânico** (listras com traço de giz, barquinhos manuais) e **Bichinhos Exploradores** com expressões amigáveis. Modelagens boxy em algodão cru e bermudas com cós de cadarço mantêm o conforto essencial para brincar.';
      } else {
        resposta =
          'Excelente reflexão para a coleção. Cruzando os dados da Loja Oficial Alphabeto (www.alphabeto.com) com o monitoramento de mercado, recomendamos sempre balancear novidade com o sentimento de infância afetiva da marca: modelagens confortáveis, tecidos naturais e ilustrações que contam histórias doces.';
      }

      const novaIA: MensagemChat = {
        id: `ia-${Date.now()}`,
        autor: 'ia',
        texto: resposta,
        hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      };

      setMensagens((prev) => [...prev, novaIA]);
      setIsThinking(false);
    }, 600);
  };

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      <div className="p-4 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] space-y-1">
        <h3 className="text-sm font-bold text-slate-900 dark:text-[#F5F7FA] flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-orange-500" />
          Assistente de Inteligência Criativa Alphabeto
        </h3>
        <p className="text-xs text-slate-500 dark:text-[#7F8A96]">
          Tire dúvidas estratégicas sobre cartelas de cores, adequação de estampas, peças para compor famílias e benchmarks de mercado.
        </p>
      </div>

      {/* Sugestões Rápidas de Perguntas */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
        {sugestoesPerguntas.map((sug, i) => (
          <button
            key={i}
            type="button"
            onClick={() => handleEnviar(sug)}
            className="px-3 py-1.5 rounded-full text-xs font-medium soft-ui-btn text-slate-600 dark:text-[#B4BDC8] hover:text-orange-600 dark:hover:text-orange-400 shrink-0 cursor-pointer transition-all text-left"
          >
            {sug}
          </button>
        ))}
      </div>

      {/* Caixa de Mensagens */}
      <div className="p-5 rounded-3xl soft-ui-surface border border-slate-200/70 dark:border-[#2D3339] min-h-[380px] max-h-[500px] overflow-y-auto space-y-3 shadow-xs subtle-scroll flex flex-col justify-between">
        <div className="space-y-3">
          {mensagens.map((m) => (
            <div
              key={m.id}
              className={`flex items-start gap-2.5 ${
                m.autor === 'usuario' ? 'justify-end' : 'justify-start'
              }`}
            >
              {m.autor === 'ia' && (
                <div className="w-8 h-8 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`p-3.5 rounded-2xl max-w-[85%] text-xs leading-relaxed ${
                  m.autor === 'usuario'
                    ? 'soft-ui-btn-primary text-white font-medium rounded-tr-xs'
                    : 'soft-ui-inset text-slate-800 dark:text-[#F5F7FA] rounded-tl-xs'
                }`}
              >
                <p className="whitespace-pre-line">{m.texto}</p>
                <span
                  className={`text-[9.5px] block mt-1 text-right ${
                    m.autor === 'usuario' ? 'text-white/70' : 'text-slate-400'
                  }`}
                >
                  {m.hora}
                </span>
              </div>

              {m.autor === 'usuario' && (
                <div className="w-8 h-8 rounded-full bg-slate-900 dark:bg-slate-700 text-white flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {isThinking && (
            <div className="flex items-center gap-2 text-xs text-slate-400 pl-2">
              <span className="w-3.5 h-3.5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
              <span>Consultando inteligência criativa Alphabeto...</span>
            </div>
          )}
        </div>

        {/* Input de Envio */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleEnviar();
          }}
          className="relative pt-3 border-t border-slate-200/60 dark:border-[#2D3339] flex items-center gap-2"
        >
          <input
            type="text"
            value={inputTexto}
            onChange={(e) => setInputTexto(e.target.value)}
            placeholder="Faça uma pergunta sobre estampas, peças ou tendências infantis..."
            className="flex-1 h-11 px-4 rounded-2xl soft-ui-inset text-xs text-slate-800 dark:text-[#F5F7FA] focus:outline-none placeholder:text-slate-400"
          />
          <button
            type="submit"
            disabled={!inputTexto.trim() || isThinking}
            className="w-11 h-11 rounded-2xl soft-ui-btn-primary flex items-center justify-center cursor-pointer shadow-2xs disabled:opacity-50 shrink-0"
          >
            <Send className="w-4 h-4 text-orange-500" />
          </button>
        </form>
      </div>
    </div>
  );
};
