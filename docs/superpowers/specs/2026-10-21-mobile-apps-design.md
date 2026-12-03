# ALPHABETO para Android e iPhone

O pedido é disponibilizar o site ALPHABETO existente como APK Android e versão iOS. A experiência deve manter as funções e a identidade visual atuais, usando o mesmo serviço online. Não há autorização para publicação nas lojas ou acesso a contas Apple/Google.

## Entrega

- Aplicativo Android nativo com WebView, APK assinado, identidade `com.alphabeto.cartelas`, versão 1.0.0. Arquivos locais e exportações usam seletores nativos. URLs externas abrem no navegador; o aplicativo confia apenas na origem HTTPS exata do site.
- Projeto iOS nativo com WKWebView e Xcode, mesma identidade/versão. iOS 18 ou superior acompanha o requisito do leitor de PDF do site. A compilação e distribuição dependem de Xcode, equipe Apple e assinatura que não estão disponíveis neste ambiente Linux.
- Instalação web existente para iPhone e computador, com nome ALPHABETO. Expor a janela de instalação nos botões já definidos e por `#instalar`; incluir download real do APK e instruções separadas por plataforma.
- Interface ajustada ao viewport móvel. Ao reabrir sem rede, mostrar uma página clara com nova tentativa. Dados de negócio e APIs não são armazenados pelo service worker.

## Limites e verificação

Não reimplementar o catálogo nem alterar dados, permissões ou compartilhamento. Não afirmar sincronização de dados locais com outro dispositivo. Não prometer funcionamento offline de fichas, chat ou uploads. Preservar o ícone transparente fornecido; os ícones nativos seguem requisitos de fundo de cada plataforma.

Verificar build web, comportamento do service worker, eventos de instalação, botões e modal em preview. Verificar assinatura, manifesto e compilação Android. No iOS, validar estrutura do projeto e arquivos; declarar explicitamente a ausência de compilação e teste físico.
