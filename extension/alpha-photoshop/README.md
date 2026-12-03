# ALPHABETO Identificador de Cores para Photoshop

Extensão CEP 10 para Photoshop 2021 (v22) ou posterior. Funciona sem conexão depois de instalada: o pacote contém as 904 amostras, as 22 cartelas e os perfis de cor do site na data de geração. Esta extensão tem apenas o Identificador de Cores; a criação de fichas fica na extensão para Illustrator. As versões anteriores a 2021 não foram verificadas.

## Instalação

1. Instale o arquivo `alphabeto-identificador-photoshop-1.1.0.zxp` com um instalador de extensões CEP compatível. O pacote é assinado com certificado próprio de distribuição.
2. Reinicie o Photoshop.
3. Abra **Janela > Extensões > ALPHABETO • Identificador** (ou **Extensões (Legado)**, conforme a versão).

O arquivo ZIP inclui o ZXP, esta documentação e os arquivos da extensão para inspeção ou instalação manual na pasta de extensões CEP do usuário.

## Identificar cores

- **PSD com canais spot:** abra o PSD no Photoshop e clique em **Identificar imagem aberta**. A extensão lê o nome e a cor de cada canal spot do documento. Também pode abrir um PSD pelo botão **Abrir outra imagem ou PSD**; nesse caso, lê os canais spot diretamente dos dados do arquivo. A prévia vem da composição do documento, não da miniatura incorporada ao PSD.
- **Imagem comum:** abra a imagem no Photoshop ou carregue JPG, PNG ou WEBP. A extensão calcula sugestões a partir dos pixels da imagem e procura as amostras mais próximas no catálogo.
- **Conta-gotas:** pressione **I** no Photoshop e clique na imagem. Depois use **Ler cor do conta-gotas**. Para adicionar cores automaticamente a cada mudança, ative **Acompanhar**. Também é possível clicar em uma cor na prévia dentro da extensão.
- **Catálogo:** pesquise por nome, referência, HEX ou cartela; cada resultado mostra a cartela de origem. Escolha o perfil de cor para comparar com as amostras digitais ou reais.

As correspondências RGB/HEX são aproximações visuais; a separação e os canais spot originais do PSD não são alterados. A extensão não grava no documento. A análise do documento aberto usa uma cópia temporária para a prévia e a fecha sem salvar.

## Atualizar o catálogo

O catálogo é um retrato do site na data do pacote. Uma atualização das cartelas no site requer gerar uma nova versão da extensão para manter os dados locais sincronizados.
