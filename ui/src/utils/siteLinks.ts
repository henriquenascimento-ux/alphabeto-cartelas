export const ALPHA_FLUX_URL = 'https://alphaflux-henrique-design.alphabeto-4242.chatgpt.site/';
export const VISION_MOBILE_URL = 'https://wilson-fichas-60000.alphabeto-4242.chatgpt.site/vision';
export const CADASTRO_INTELIGENTE_URL = 'https://cadastro-inteligente-produtos.alphabeto-4242.chatgpt.site/';
export const ALPHA_IA_URL = 'https://minimoda-studio-criar.alphabeto-4242.chatgpt.site/#criar-pacote';
export const ALPHAPONTO_URL = 'https://alphaponto.alphabeto-4242.chatgpt.site/alphaponto/cartao-ponto';
export const ALPHACALCULADORA_URL = 'https://alphacalculadora-henrique.alphabeto-4242.chatgpt.site/';
export const ALPHACHAT_URL = 'https://alphachat.alphabeto-4242.chatgpt.site/';
export const ALPHAHOLERITES_URL = 'https://alphaholerites.alphabeto-4242.chatgpt.site/';

export function externalSiteFromHash(hash: string) {
  const route = hash.split('?')[0];
  return ['#fluxo-ficha', '#fluxo-ficha-library', '#alpha-flux'].includes(route) ? ALPHA_FLUX_URL : null;
}
