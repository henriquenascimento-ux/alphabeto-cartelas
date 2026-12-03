import { jsPDF } from 'jspdf';

export interface SwatchImageData {
  name: string;
  reference: string;
  hex: string;
  profile: string;
  paletteTitle: string;
}

// Every download and WhatsApp attachment uses the supplied reference's size.
export const SWATCH_EXPORT_WIDTH = 800;
export const SWATCH_EXPORT_HEIGHT = 918;
const SWATCH_LAYOUT_WIDTH = 128;
const SWATCH_LAYOUT_HEIGHT = SWATCH_LAYOUT_WIDTH * SWATCH_EXPORT_HEIGHT / SWATCH_EXPORT_WIDTH;

/** Render the real card in a fixed desktop viewport, independent of the phone,
 * selected column count, list layout, hover or focus on the visible page. */
async function standardSwatchClone(card: HTMLElement): Promise<HTMLElement> {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.inert = true;
  Object.assign(frame.style, {
    position: 'fixed', left: '-10000px', top: '0px',
    width: '1440px', height: '900px', opacity: '0',
    pointerEvents: 'none', border: '0',
  });
  document.body.appendChild(frame);
  try {
    const doc = frame.contentDocument;
    const view = frame.contentWindow;
    if (!doc || !view) throw new Error('Não foi possível preparar o cartão.');
    doc.open();
    doc.write('<!doctype html><html><head></head><body></body></html>');
    doc.close();
    doc.documentElement.className = document.documentElement.className;
    doc.documentElement.style.fontSize = '16px';
    const base = doc.createElement('base');
    base.href = document.baseURI;
    doc.head.appendChild(base);
    doc.body.id = 'app-controls';
    doc.body.className = 'cartelas-detail';
    doc.body.style.margin = '0';
    doc.body.style.fontFamily = getComputedStyle(card).fontFamily;
    const renderedCard = card.cloneNode(true) as HTMLElement;
    Object.assign(renderedCard.style, {
      position: 'relative', margin: '0', left: '0', top: '0',
      width: `${SWATCH_LAYOUT_WIDTH}px`, height: `${SWATCH_LAYOUT_HEIGHT}px`,
      minHeight: '0', maxWidth: 'none', maxHeight: 'none',
      transform: 'none', zoom: '1', boxShadow: 'none', outline: 'none',
    });
    // Newly attached styles must not animate from browser defaults while the
    // export is measured (for example, from square corners to rounded ones).
    for (const element of [renderedCard, ...renderedCard.querySelectorAll<HTMLElement | SVGElement>('*')]) {
      element.style.setProperty('transition', 'none', 'important');
      element.style.setProperty('animation', 'none', 'important');
    }
    doc.body.appendChild(renderedCard);
    const styles = Array.from(document.head.querySelectorAll('style, link[rel="stylesheet"]'))
      .filter(source => source.tagName !== 'LINK' || (source as HTMLLinkElement).sheet);
    await Promise.all(styles.map(source => {
      const copy = source.cloneNode(true) as HTMLStyleElement | HTMLLinkElement;
      if (copy.tagName !== 'LINK') { doc.head.appendChild(copy); return Promise.resolve(); }
      return new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => finish(new Error('O estilo do cartão não carregou. Tente novamente.')), 15000);
        const finish = (error?: Error) => {
          window.clearTimeout(timeout);
          copy.onload = null; copy.onerror = null;
          error ? reject(error) : resolve();
        };
        copy.onload = () => finish();
        copy.onerror = () => finish(new Error('Não foi possível carregar o estilo do cartão.'));
        doc.head.appendChild(copy);
      });
    }));
    // Trigger layout before waiting for fonts used by the fixed card.
    renderedCard.getBoundingClientRect();
    await doc.fonts.ready;
    return styledSwatchClone(renderedCard, source => view.getComputedStyle(source));
  } finally { frame.remove(); }
}

function styledSwatchClone(card: HTMLElement, computedStyle: (element: Element) => CSSStyleDeclaration): HTMLElement {
  const clone = card.cloneNode(true) as HTMLElement;
  const sources = [card, ...card.querySelectorAll('*')];
  const copies = [clone, ...clone.querySelectorAll('*')];
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = colorCanvas.height = 1;
  const colorContext = colorCanvas.getContext('2d')!;
  sources.forEach((source, index) => {
    const target = copies[index] as HTMLElement | SVGElement;
    const computed = computedStyle(source);
    for (const property of Array.from(computed)) {
      if (['all', 'content', 'd'].includes(property)) continue;
      target.style.setProperty(property, computed.getPropertyValue(property));
    }
    if (computed.font) target.style.font = computed.font;
    target.style.fontFamily = computed.fontFamily;
    target.style.fontSize = computed.fontSize;
    target.style.fontWeight = computed.fontWeight;
    target.style.lineHeight = computed.lineHeight;
    // Resolve colors before isolating the node from the page's CSS variables.
    for (const property of ['color', 'background-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color']) {
      colorContext.clearRect(0, 0, 1, 1);
      colorContext.fillStyle = computed.getPropertyValue(property);
      colorContext.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = colorContext.getImageData(0, 0, 1, 1).data;
      target.style.setProperty(property, `rgba(${r},${g},${b},${a / 255})`);
    }
    target.style.transition = 'none'; target.style.animation = 'none';
  });
  Object.assign(clone.style, {
    position: 'relative', left: '0px', top: '0px', margin: '0px',
    width: `${SWATCH_LAYOUT_WIDTH}px`, height: `${SWATCH_LAYOUT_HEIGHT}px`, transform: 'none',
    boxShadow: 'none', outline: 'none',
  });
  return clone;
}

/** Rasterize the same card markup with the standard 800 × 918 dimensions. */
export async function createSwatchImage(card: HTMLElement): Promise<Blob> {
  if (!card.isConnected) throw new Error('Abra a amostra novamente para baixar o cartão.');
  if (!card.offsetWidth || !card.offsetHeight) throw new Error('Não foi possível medir o cartão da amostra.');
  await document.fonts.ready;
  const clone = await standardSwatchClone(card);
  const width = SWATCH_LAYOUT_WIDTH;
  const height = SWATCH_LAYOUT_HEIGHT;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', String(width)); svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const content = document.createElementNS(svg.namespaceURI, 'foreignObject');
  content.setAttribute('width', '100%'); content.setAttribute('height', '100%');
  content.appendChild(clone); svg.appendChild(content);
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error('Não foi possível capturar o cartão neste navegador.'));
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
  });
  const canvas = document.createElement('canvas');
  canvas.width = SWATCH_EXPORT_WIDTH; canvas.height = SWATCH_EXPORT_HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Não foi possível preparar o cartão.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  try {
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
      if (!blob || blob.type !== 'image/png') reject(new Error('Não foi possível gerar a imagem do cartão.'));
      else resolve(blob);
    }, 'image/png'));
  } finally { canvas.width = 0; canvas.height = 0; }
}

/** One complete sample per PDF, with the same content and proportions as its PNG. */
export async function createSwatchPdf(sample: SwatchImageData, card: HTMLElement): Promise<Blob> {
  const png = new Uint8Array(await (await createSwatchImage(card)).arrayBuffer());
  const width = 200;
  const height = width * SWATCH_EXPORT_HEIGHT / SWATCH_EXPORT_WIDTH;
  const doc = new jsPDF({ unit: 'pt', format: [width, height] });
  doc.setProperties({ title: `${sample.name} - ${sample.reference}`, subject: sample.paletteTitle, creator: 'ALPHABETO' });
  doc.addImage(png, 'PNG', 0, 0, width, height);
  return doc.output('blob');
}
