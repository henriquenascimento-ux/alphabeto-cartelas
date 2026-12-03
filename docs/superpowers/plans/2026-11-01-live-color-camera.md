# Live Color Camera Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Identificar continuamente a cor apontada pela câmera no identificador Alphabeto.

**Architecture:** Isolar amostragem e ciclo de vida da câmera em utilitário testável. Um componente React apresenta vídeo, mira e correspondência do catálogo; o identificador mantém sua lista e seu fluxo de arquivos.

**Tech Stack:** React, TypeScript, getUserMedia, canvas 2D, testes node existentes.

**Spec:** docs/superpowers/specs/2026-11-01-live-color-camera-design.md

## Global Constraints

- Não tirar, gravar ou enviar fotos, nem solicitar áudio.
- Reutilizar o catálogo e o perfil de impressão ativo.
- Preservar upload/PSD/PSB, conta-gotas, lista e limite de 14 cores.
- Desligar recursos ao sair; resultados são aproximações dependentes da iluminação.
- Preservar audiência e publicar no mesmo Site.

## Review Focus

- Permissão concedida após fechar: liberar stream sem reativar painel.
- Troca rápida de câmeras: último pedido vence, anteriores não desligam o atual.
- Vídeo object-cover em retrato: a amostra deve corresponder à mira visível.
- Página oculta ou câmera desconectada: parar a leitura e liberar tracks.
- Perfil sem catálogo ou arquivo previamente carregado: não mostrar referência falsa nem anexar foto antiga a uma ficha da câmera.

### Task 1: Camera sampling and lifecycle

**Files:** Create ui/src/utils/liveColorCamera.ts; test tests/live-color-camera.test.mjs.

**Interfaces:** getCameraSampleRect(videoWidth,videoHeight,displayWidth,displayHeight,size=48); sampleCameraPixels(data); createCameraSession({mediaDevices,video,onState}) returns start(facing), stop(), dispose().

- [x] Write tests for center crop, noisy/transparent samples, video-only rear-camera request, cancellation/permission races, switching, failed playback and ended tracks.
- [x] Run node --test tests/live-color-camera.test.mjs; observe feature-missing failures.
- [x] Implement sampling and session with request generations and track cleanup.
- [x] Run the same tests; expect all pass.

### Task 2: Identifier integration

**Files:** Create ui/src/components/LiveColorCamera.tsx; modify ui/src/components/ColorIdentifierView.tsx and package.json; extend tests/live-color-camera.test.mjs.

**Interfaces:** LiveColorCamera({active,catalog,activePrinterName,onAddColor}) consumes Task 1 and existing findClosestColor; adds RGB to the existing identifier list without an image.

- [x] Add tests for live frame sampling, current catalog match, camera mode/list integration, hidden-page cleanup and no old-image attachment.
- [x] Implement responsive video/mira, live swatches, status/errors, start/stop, camera switch and add-to-list. Preserve the mounted image canvas when changing mode.
- [x] Run focused tests and npm test; expect a successful build and full green suite.
- [x] Review the complete change, perform browser QA where available, package exact source and publish using Sites workflow.

## Progress

- Planning: source checked; isolated checkout opened from production v168. Native implementation; specialized Sites workflow owns source synchronization and publication.
- Task 1 complete: 9/9 focused tests pass after observed missing-feature failures; geometry, frame changes, constraints, races and cleanup verified.

- Task 2 complete: 11/11 focused tests and 244/244 full tests pass, including production build. TypeScript diagnostics for changed files: 0. Browser confirmed entry point, camera panel, image-mode preservation and unavailable-camera message. Physical camera unavailable in preview.
- Final review: fixed per-item camera provenance so returning to image mode cannot attach a previous image to camera colors. Regression observed RED then GREEN; full suite 244/244. No deferred findings.
- Additional existing identifier checks: node --import tsx --test tests/identifier-workflow.test.mjs tests/identifier-psb.test.mjs tests/identifier-psd-composite.test.mjs — 10/10 pass. These bundler-style TypeScript imports require the installed tsx loader for direct Node execution.
