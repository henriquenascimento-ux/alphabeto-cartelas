# ALPHABETO Mobile Implementation Plan

**Goal:** Entregar APK Android, projeto iOS e instalação acessível no site existente.

**Architecture:** Os contêineres nativos carregam a origem HTTPS do ALPHABETO e usam integração nativa para navegação e arquivos. O site mantém os dados existentes e oferece instalação web e download Android.

**Tech Stack:** Java/Android SDK, SwiftUI/WebKit, React/Vinext, service worker.

**Spec:** `docs/superpowers/specs/2026-10-21-mobile-apps-design.md`

## Global Constraints

- Origem: `https://cartelas-fabrijet.alphabeto-4242.chatgpt.site`.
- Preservar `appgprj_6a8ce88bb9e0819184ba6af66cc7e59e`, D1/R2 e audiência.
- Chaves privadas fora do site e de arquivos públicos.
- Somente o APK comprovadamente compilado pode aparecer como instalador pronto.

## Review Focus

Cancelamento/repetição de instalação; iPad com user agent de computador; reabertura sem rede; exportação blob antes da revogação; navegação externa sem acesso a recursos nativos.

## Tasks

1. **Android:** produzir projeto e APK; validar política de URLs, compilação e assinatura. O projeto nativo separado é entregue em arquivo privado; o APK fica em `public/downloads/alphabeto-1.0.0.apk`.
2. **iOS:** produzir projeto Xcode com WKWebView, compartilhamento e recursos oficiais; validar estrutura e documentar assinatura pendente.
3. **Instalação web:** conectar `DownloadAppModal` ao `App`, navbar e sidebar; adicionar rota `#instalar`, nome ALPHABETO, consumo único do evento de instalação e fluxos Android/iOS/computador.
4. **Confiabilidade móvel:** viewport dinâmico e layout flexível; atrasar revogação de blobs; service worker com fallback offline explícito e sem cache de APIs. Testar efeitos reais dos eventos antes e depois das correções.
5. **Verificação e entrega:** build, testes pertinentes, revisão independente e preview. Publicar o mesmo site. Disponibilizar pacotes nativos e instruções, identificando com precisão o que foi e não foi compilado.
