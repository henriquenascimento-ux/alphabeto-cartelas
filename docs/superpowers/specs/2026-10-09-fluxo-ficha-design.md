# FLUXO FICHA

## Objetivo autorizado
Acrescentar ao site ALPHABETO o menu FLUXO FICHA para criar a ficha completa de uma peça, identificada por sua referência. Os oito PDFs enviados pelo usuário são a fonte dos campos e do formato. Manter as FICHAS INDUSTRIAIS e os demais menus.

## Experiência
Editor diretamente sobre uma folha branca, com linhas de tabela, marca Alphabeto laranja, cabeçalho e imagens conforme os PDFs. Cada ficha reúne seção, grade, tamanhos, coleção, três preços, coordenado, mapa, referência principal e relacionada, descrição do modelo, tecido, cores por componente, estilista, desenhista, modelista, pilotista, desenho técnico frente/costas ou conjunto, descrição/aviamento e orientações de desenho. Fotos com legendas ocupam páginas em duas colunas. Tema, duas cores de fundo e categoria encerram a ficha. Materiais estruturados e medidas por tamanho são complementos opcionais em páginas adicionais.

Criar, duplicar com referência vazia, abrir ficha salva, usar um dos oito modelos, consultar PDF original, baixar arquivo editável independente e gerar PDF A4. Adicionar/remover componentes, cores, fotos, materiais e medidas. Etapa da referência: Estilo, Desenho, Modelagem, Piloto, Aprovada; usada para organização no site, sem inventar responsáveis ou aprovações. Campos vazios continuam editáveis.

## Dados e acesso
Projeto versão 1 com schema validado, imagens locais fornecidas nos modelos, data URLs PNG/JPG/WEBP ou URLs R2 sob fichas/fluxo. Nunca carregar URLs arbitrárias de arquivos editáveis. Novos registros usam ID fluxo-UUID, chave D1 fluxo-ficha:ID na tabela compartilhada existente. Imagens R2 imutáveis por hash, máximo 10 MB. Metadados máximo 150 KB. Escrita requer a sessão de edição existente e mesma origem; qualquer visitante pode criar e exportar. Referência obrigatória ao salvar, única desconsiderando maiúsculas e espaços externos. Atualizações/exclusões usam a versão esperada para evitar perder mudanças de outro usuário.

Rascunho ativo no IndexedDB, independente da biblioteca compartilhada; falha de armazenamento fica visível. Arquivo editável inclui as imagens, sem depender do site. Operações assíncronas bloqueiam a edição durante o snapshot. Mudanças de menu preservam o estado. Novo/abrir/modelo pedem confirmação dentro do produto quando há alterações.

## PDF e limites
Texto e tabelas vetoriais em A4, fontes Liberation Sans locais incorporadas, imagens preservadas em proporção. Cabeçalho com marca, referência, data/hora e página. Sem rasterizar a folha inteira. Textos e tabelas longas continuam em novas páginas, sem corte. Fotos em grupos de quatro, sem páginas vazias dos modelos antigos. Sem gerar medidas ou materiais que não foram fornecidos.

## Verificação
Testes de schema e roundtrip, callbacks do editor, paginação sem perda de texto, oito modelos, endpoints com SQLite e autenticação real, conflitos/duplicatas/isolamento, build completo e regressão existente. Gerar e renderizar PDFs reais de modelos e de conteúdo extenso. Browser QA indisponível nesta sessão; não iniciar navegador ou servidor de preview.
