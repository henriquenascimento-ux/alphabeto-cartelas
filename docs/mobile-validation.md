# Validação das versões móveis — 21/10/2026

## Site ALPHABETO

- Build de produção concluído pelo fluxo Sites/Vinext.
- `npm test`: 210 testes aprovados, zero falhas.
- `node tests/mobile-service-worker.test.mjs`: 6 testes aprovados; navegação offline, APIs/downloads sem interceptação, preservação de caches externos, resposta atual online, ícone offline e ausência de cache.
- Prévia interativa conferida em viewports reais de iframe de 320×640, 375×812 e 667×375. A janela abre por `#instalar` e pelo botão do menu. Fechamento/reabertura funcionando; largura sem overflow; rolagem interna disponível em paisagem.
- Revisão independente corrigiu conflito do modal com os atalhos da introdução e o carregamento do ícone na página offline.
- Comparação de TypeScript com a revisão base `2ca647710942e7bab6ff486243b8e75583c45c7d`: 21 erros já presentes e os mesmos 21 depois; zero novos erros. São declarações/tipos do backend Cloudflare e rotas preexistentes. O build de produção passa.

## Limites de conferência

A prévia disponível usa HTTP em terminal.local. O inicializador de chat preexistente utiliza `crypto.randomUUID`, disponível no contexto seguro HTTPS usado pelo site e pelos apps. No HTTP de prévia, a chamada gera erro e impede testar esse fluxo específico. A janela e a navegação foram verificadas; não foi alegado teste do chat em dispositivo real.

A conferência de viewports no Chromium não substitui testes em Android/iPhone físicos. O aplicativo Android tem verificação própria de compilação/assinatura no pacote entregue. O projeto iOS precisa ser compilado e testado no Xcode/macOS antes da distribuição.

## Pacote Android e artefatos de publicação

O APK 1.0.0 (`com.alphabeto.cartelas`, mínimo API 26, alvo API 36) tem 105.552 bytes e SHA-256 `f13044c7ff325bad9a1c3a764bbc02398c16cc44b0a84b65d89340281258ef93`. Assinatura release v2/RSA 3072 verificada por `apksigner`; somente permissão INTERNET.

O build de produção limpa `dist` antes da geração. Isso impede que arquivos removidos de `public`, incluindo a página temporária de conferência de viewports, reapareçam em um pacote posterior por resíduos de uma compilação anterior. A checagem do arquivo de publicação verifica a ausência dessa página e compara os bytes do APK empacotado com o hash aprovado.
