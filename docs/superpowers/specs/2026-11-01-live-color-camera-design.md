# Identificador de cores pela câmera ao vivo

Adicionar ao Identificador existente um botão Câmera ao vivo. A câmera traseira deve ser preferida no celular; uma webcam disponível atende no computador. A cor na mira central é lida continuamente e comparada com o catálogo do perfil de impressão ativo, mostrando amostra, HEX, nome, referência e cartela aproximados. Não tirar, gravar ou enviar fotos, nem solicitar áudio. Preservar upload/PSD/PSB, conta-gotas e lista de cores; permitir adicionar a leitura à lista.

Usar getUserMedia e canvas local com leitura de uma pequena região central, filtragem de ruído e atualização limitada para celular. Reutilizar buildCatalogEntries/findClosestColor. A alternativa de fotografar exige captura e não atende ao pedido; processamento remoto não é necessário. A escolha técnica é local e não depende de serviços externos.

Parar tracks ao encerrar, sair do identificador, alternar modo/câmera ou ocultar a página. Pedidos de permissão que terminarem depois do fechamento devem liberar a câmera imediatamente. Explicar permissão bloqueada, câmera ausente/ocupada e navegador incompatível. A interface deve informar que a leitura é aproximada e depende da iluminação. Não prometer medição física Pantone exata.
