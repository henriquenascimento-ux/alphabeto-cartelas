# Alphabeto — cenário vivo por camadas

Implementar o pedido detalhado do usuário com os quatro PNGs fornecidos. Usar o cenário sem nuvens como fundo estático; os dois exaustores flanqueiam a grade preta da fachada vermelha. Somente hélices giram (10 s, linear, infinito); aro, grade e centro ficam imóveis. Separar nuvens da folha original usando apenas máscaras: vento contínuo da direita para a esquerda, ciclos distintos de 80–160 s e retorno inteiramente fora do enquadramento. Máscara do céu mantém prédios, árvores e cabos à frente.

Preservar os bytes originais e toda a interface atual, incluindo carrossel e interações do foguete. A atualização deste pedido fica limitada ao cenário da página inicial. Nada de vídeo, GIF ou novas imagens geradas. Coordenadas nativas 2048 × 1143, cover centralizado no computador e posição horizontal 28,4% no celular, reproduzindo o recorte vigente.

As imagens dos exaustores contêm hélices/grade achatadas numa camada. Separação conservadora usa máscaras e cópias dos pixels da própria peça; nenhuma pintura ou geração. A folha de nuvens contém um elemento cortado à direita: usar nuvens completas e manter o elemento cortado no topo parcialmente fora do enquadramento para evitar bordas retas visíveis. Nenhuma reconstrução de conteúdo ausente.
