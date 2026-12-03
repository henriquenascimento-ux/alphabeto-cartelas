# Alphabeto — layout móvel da página inicial

Data: 2026-11-03. Estado: Início, tema claro, primeira cartela ativa.

## Referência e evidências

- Fonte visual: `docs/qa/mobile-home-layout/reference.png` (rascunho fornecido, 1054 × 2048 px).
- Captura renderizada e comparação conjunta: `docs/qa/mobile-home-layout/comparison.jpg` (1363 × 936 px).
- Comparação focada do cabeçalho: `docs/qa/mobile-home-layout/header-comparison.jpg` (800 × 145 px).
- Referência normalizada para 390 × 757,8 px; aplicação em iframe de 390 × 758 CSS px, densidade 1. A diferença de arredondamento é de 0,2 px.
- Conferência adicional: celular 320 × 640 CSS px e computador 1280 × 800 CSS px (reduzido apenas para caber na comparação).

## Histórico da comparação

1. Primeira comparação conjunta: [P1] botões superiores permaneciam com preenchimento branco e ícones escuros, devido às regras globais de controles monocromáticos. Posição da pesquisa, chat e cartelas já correspondia ao rascunho.
2. Correção: variáveis de superfície, tinta e borda específicas nos botões do cabeçalho móvel da página inicial. Foram ajustados também o tamanho dos ícones e a largura do botão de chat.
3. Comparação final conjunta e detalhe do cabeçalho: fundo dos botões transparente, tinta e bordas brancas, proporções e posições correspondentes ao rascunho. Estilo calculado confirmado: fundo rgba(0,0,0,0), ícones e bordas rgb(255,255,255).

## Superfícies verificadas

- Tipografia: fonte e conteúdo originais dos componentes preservados. Pesquisa compacta mantém tamanho, posição e fonte ao receber foco e durante a digitação; fundo transparente em ambos os temas (revisão posterior solicitada pelo usuário).
- Espaçamento: logo central no alto, pesquisa central mais estreita, chat à esquerda e cartelas junto à base. Em 390 × 758: logo x120,95/y75,80/w148,09; pesquisa x80,33/y250,89/w229,31/h30; chat x11,69/y178,13/w52/h52. Botões de navegação e cartelas permanecem dentro da tela.
- Cores: cabeçalho transparente com ícones/bordas brancos; chat circular branco e ícone preto; cartelas laterais com opacidade 50%, cartela central em destaque.
- Imagens: nenhum arquivo do background, logotipo, foguete, nuvens, exaustores ou máscara foi modificado. O rascunho é referência de interface, não substitui o cenário atual. Cores do céu, nuvens e exaustores podem diferir da montagem por esse motivo.
- Conteúdo: textos e navegação preservados. O crédito Henrique Design foi mantido conforme solicitação anterior. Contador das cartelas continua anunciado para tecnologias assistivas; o bloco visual foi retirado da composição móvel para acompanhar o rascunho.

## Interações e responsividade

- Próxima/anterior alteram a cartela; clique na central abre a cartela completa.
- Menu em 320 × 640 abre com top 0 e altura 640 px; fecha normalmente.
- Perfis de impressora abrem com Cores Reais e opções atuais, sem alterar a seleção.
- Busca por Lilás retorna 8 resultados. Painel inteiramente visível em x17,94–372,05/y304,89–720,89 na tela de 390 × 758.
- Chat abre e fecha a partir do botão à esquerda, sem envio de mensagens.
- Tema claro usa contornos e ícones brancos; tema escuro usa contornos e ícones pretos, com preenchimento transparente inclusive no botão de tema ativo (revisão posterior solicitada pelo usuário).
- Fora de Início, o cabeçalho original permanece (cor rgb(247,249,248) conferida na cartela).
- Computador preservado. Foguete continua em movimento automático e mantém interações; a rota móvel ocupa a região central indicada no rascunho.
- Console conferido: apenas o erro anterior `crypto.randomUUID is not a function` na inicialização das credenciais do chat em HTTP na prévia local. Não houve nova exceção de aplicação nas interações. Erros de metadados da extensão do navegador são externos à aplicação.

## Achados e checklist

Nenhum P0/P1/P2 pendente. Comparação de tela inteira, detalhe dos botões, cores, tipografia, qualidade das imagens e conteúdo concluída. Fluxos principais verificados no navegador.

P3: pequenas diferenças de rasterização e escala nos textos minúsculos das prévias das cartelas são aceitáveis para este rascunho; a cartela completa continua disponível ao tocar.

## Revisão posterior: pesquisa e tema

Solicitação: impedir expansão da pesquisa ao focar/digitar, fundo transparente e contornos pretos no cabeçalho no tema escuro. As regras que ampliavam posição, largura, altura e fonte em focus-within foram removidas. O preenchimento da pesquisa é transparente; texto e lupa mantêm leitura escura sobre o cenário. A cor do cabeçalho passa por uma variável de tema, com regras específicas para vencer os estados globais de botões ativos sem preencher o botão.

As evidências acima correspondem à versão anterior do layout. A conferência visual desta revisão ficou bloqueada: duas chamadas do navegador, incluindo a tentativa de obter a documentação de recuperação, excederam 300 segundos cada. Nenhum novo screenshot foi obtido e não se afirma validação visual desta revisão. Compilação e testes executados separadamente; o background e demais arquivos de aplicação permanecem intactos.

final result: blocked
