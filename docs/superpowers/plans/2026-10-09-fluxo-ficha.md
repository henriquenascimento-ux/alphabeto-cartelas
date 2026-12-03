# FLUXO FICHA Implementation Plan

> **For agentic workers:** Execute inline with superpowers:executing-plans; use one final independent review. Sites helper owns commits and publication.

**Goal:** Criar fichas completas por referência no novo menu FLUXO FICHA, seguindo os PDFs fornecidos.

**Architecture:** Schema próprio, editor em papel, PDF vetorial e persistência D1/R2 reutilizando os serviços existentes. Modelos enviados são ativos estáticos e não registros compartilhados.

**Tech Stack:** React 19, TypeScript, jsPDF, Vinext, D1, R2, IndexedDB.

**Spec:** docs/superpowers/specs/2026-10-09-fluxo-ficha-design.md

## Global Constraints
- Menu FLUXO FICHA; manter FICHAS INDUSTRIAIS e os demais menus.
- Projeto versão 1; IDs fluxo-UUID; namespace fluxo-ficha:; assets fichas/fluxo.
- Escrita exige sessão existente e mesma origem; referência única normalizada.
- Imagem até 10 MB; metadados até 150 KB; arquivos não aceitam URLs arbitrárias.
- PDF A4 vetorial com fontes locais e continuação integral de textos/tabelas.
- Sem browser QA; commits/publicação pelo helper Sites.

## Review Focus
- Campos acentuados e notas longas não podem ser cortados no PDF.
- Conjunto com duas referências e cores por componente precisa sobreviver à reabertura.
- Upload/salvamento com falha preserva o rascunho e não indica sucesso.
- Atualização ou exclusão desatualizada não pode apagar a edição de outra pessoa.
- Importação de arquivo externo não pode iniciar pedidos a URLs arbitrárias.

### Task 1: Schema e modelos
**Files:** ui/src/utils/fluxoFicha.ts; public/assets/fluxo-ficha/modelos; tests/fluxo-ficha.test.mjs.
**Interfaces:** createFluxoFicha(): FluxoFicha; parseFluxoFicha(unknown): FluxoFicha; fluxoSizes(string): string[]; fluxoImageSources(FluxoFicha): string[]. Modelos JSON no mesmo schema.
- [x] Escrever e rodar testes de roundtrip, componentes/medidas, imagens inválidas e versões futuras; observar falha antes de implementar.
- [x] Implementar schema e extrair imagens/textos dos oito PDFs, preservando originais.
- [x] Rodar testes e confirmar oito modelos válidos e todos os ativos presentes.

### Task 2: PDF e editor
**Files:** ui/src/utils/fluxoFichaPdf.ts; ui/src/components/FluxoFichaSheet.tsx; ui/src/components/FluxoFichasView.tsx; ui/src/components/fluxo-ficha.css; ui/src/utils/fluxoFichaDraft.ts; App.tsx; SidebarNav.tsx; globals.css.
**Interfaces:** createFluxoPdf(FluxoFicha): Promise<Blob>; fluxoPortableProject(FluxoFicha): Promise<FluxoFicha>; FluxoFichaSheet recebe projeto/callbacks e aba; rascunho read/write com ID e versão.
- [x] Escrever e rodar testes de callbacks, imagens e PDF de notas extensas com texto completo.
- [x] Implementar PDF vetorial paginado, folha editável, tabelas opcionais, biblioteca/modelos, rascunho e navegação.
- [x] Renderizar PDFs reais dos exemplos e verificar dimensões/layout; rodar testes de editor/PDF.

### Task 3: Salvamento e publicação
**Files:** app/api/fluxo-fichas/route.ts; app/api/fluxo-fichas/assets/route.ts; tests/fluxo-fichas-storage.test.mjs; package.json.
**Interfaces:** GET lista/detalhe; POST {id,project,expectedUpdatedAt}; DELETE ?id&updatedAt; POST assets multipart {id,image} -> {url}.
- [x] Testar salvamento/reabertura, autenticação, duplicatas e versões desatualizadas em SQLite; observar falha inicial.
- [x] Implementar APIs usando sessão/shared storage existente; salvar só assets válidos e existentes.
- [x] Rodar regressão e build, fazer revisão independente e resolver falhas relevantes.
- [ ] Publicar com o helper Sites e confirmar sucesso nativo.

## Evidência de execução

Build de produção aprovado. 66/66 testes passaram, incluindo Worker com D1/R2 real via Miniflare. Dez PDFs conferidos, oito modelos com roundtrip independente das imagens, todos os textos dentro das margens. Revisão independente: três defeitos importantes corrigidos com testes RED→GREEN; referência longa também ajustada. Importação real de PNG 3200×3200 com 35.288.515 bytes resultou em imagem válida de 8.247.472 bytes. Rascunhos inválidos não substituem o último rascunho recuperável. Sem verificação em navegador nesta sessão.
