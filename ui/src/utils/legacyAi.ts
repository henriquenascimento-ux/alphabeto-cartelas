import { jsPDF } from 'jspdf';

/**
 * Restricted Illustrator 7 PostScript writer (also readable by later legacy
 * formats). Grammar: Adobe Developer Support, AI File Format Specification,
 * 23 February 1998, sections 3, 5, 8 and 15. The procset below is original code
 * for the exact operators emitted here, not an Adobe procset or modern AI data.
 */

export interface LegacyRgbImage {
  width: number;
  height: number;
  /** Interleaved RGB, top scanline first, with no alpha channel. */
  rgb: Uint8Array;
}

type TextOptions = { align?: 'left' | 'center' | 'right'; lineHeightFactor?: number };
type PaintStyle = 'F' | 'D' | 'FD' | 'DF' | 'S';

// A conservative support limit for this exporter, not every Illustrator release.
const MAX_CANVAS_POINTS = 7200;

const EXTRA_CHARACTERS = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
const ASCII_GLYPHS = `space exclam quotedbl numbersign dollar percent ampersand quotesingle parenleft parenright asterisk plus comma hyphen period slash zero one two three four five six seven eight nine colon semicolon less equal greater question at A B C D E F G H I J K L M N O P Q R S T U V W X Y Z bracketleft backslash bracketright asciicircum underscore grave a b c d e f g h i j k l m n o p q r s t u v w x y z braceleft bar braceright asciitilde`.split(' ');
const HIGH_GLYPHS = `Euro .notdef quotesinglbase florin quotedblbase ellipsis dagger daggerdbl circumflex perthousand Scaron guilsinglleft OE .notdef Zcaron .notdef .notdef quoteleft quoteright quotedblleft quotedblright bullet endash emdash tilde trademark scaron guilsinglright oe .notdef zcaron Ydieresis space exclamdown cent sterling currency yen brokenbar section dieresis copyright ordfeminine guillemotleft logicalnot hyphen registered macron degree plusminus twosuperior threesuperior acute mu paragraph periodcentered cedilla onesuperior ordmasculine guillemotright onequarter onehalf threequarters questiondown Agrave Aacute Acircumflex Atilde Adieresis Aring AE Ccedilla Egrave Eacute Ecircumflex Edieresis Igrave Iacute Icircumflex Idieresis Eth Ntilde Ograve Oacute Ocircumflex Otilde Odieresis multiply Oslash Ugrave Uacute Ucircumflex Udieresis Yacute Thorn germandbls agrave aacute acircumflex atilde adieresis aring ae ccedilla egrave eacute ecircumflex edieresis igrave iacute icircumflex idieresis eth ntilde ograve oacute ocircumflex otilde odieresis divide oslash ugrave uacute ucircumflex udieresis yacute thorn ydieresis`.split(' ');
const GLYPHS = [...Array<string>(32).fill('.notdef'), ...ASCII_GLYPHS, '.notdef', ...HIGH_GLYPHS];
const FONT_NAMES: Record<string, string> = {
  normal: 'Helvetica', bold: 'Helvetica-Bold', italic: 'Helvetica-Oblique', bolditalic: 'Helvetica-BoldOblique',
};

/** ASCII-only PostScript literal. Unsupported text fails rather than corrupting. */
export function encodeLegacyAiText(value: string): string {
  let result = '(';
  for (const character of value.normalize('NFC')) {
    const point = character.codePointAt(0)!;
    const extra = EXTRA_CHARACTERS.indexOf(character);
    const byte = point >= 32 && point <= 126 || point >= 160 && point <= 255 ? point
      : extra >= 0 && !GLYPHS[128 + extra].startsWith('.') ? 128 + extra
        : point === 9 || point === 10 || point === 13 ? point : -1;
    if (byte < 0) throw new Error(`O texto contém o caractere “${character}”, que o AI legado não representa. Substitua esse caractere antes de exportar.`);
    if (byte === 40 || byte === 41 || byte === 92) result += `\\${character}`;
    else if (byte < 32 || byte > 126) result += `\\${byte.toString(8).padStart(3, '0')}`;
    else result += character;
  }
  return result + ')';
}

function textRuns(value: string, limit = 100): string[] {
  const runs: string[] = [];
  let run = '';
  for (const character of value.normalize('NFC')) {
    const escaped = encodeLegacyAiText(character).slice(1, -1);
    if (run.length + escaped.length > limit) { runs.push(`(${run})`); run = ''; }
    run += escaped;
  }
  runs.push(`(${run})`);
  return runs;
}

function commentText(value: string): string {
  const runs = textRuns(value, 80);
  return runs.length === 1 ? runs[0] : runs[0].slice(0, -1) + '...)';
}

function wrappedTokens(tokens: string[]): string {
  const lines: string[] = [];
  let line = '';
  for (const token of tokens) {
    if (line.length + token.length + 1 > 100) { lines.push(line); line = ''; }
    line += (line ? ' ' : '') + token;
  }
  if (line) lines.push(line);
  return lines.join('\n');
}

function number(value: number): string {
  if (!Number.isFinite(value)) throw new Error('A ficha contém uma dimensão inválida para o arquivo AI.');
  return String(Math.round(value * 100000) / 100000);
}

function color(r: number, g: number, b: number): string {
  return [r, g, b].map(value => number(Math.max(0, Math.min(255, value)) / 255)).join(' ');
}

/** Decode in the browser, retaining pixels and compositing alpha onto paper. */
export async function loadLegacyAiImage(source: string): Promise<LegacyRgbImage> {
  if (!/^(?:data:image\/|blob:|https?:\/\/|\/)/i.test(source) || typeof Image === 'undefined' || typeof document === 'undefined') {
    throw new Error('Não foi possível preparar a imagem da ficha. Reanexe uma imagem válida e tente exportar novamente.');
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Não foi possível carregar a imagem da ficha. Reanexe a imagem e tente exportar novamente.'));
    img.src = source;
  });
  const width = img.naturalWidth;
  const height = img.naturalHeight;
  if (!width || !height) throw new Error('A imagem da ficha não possui dimensões válidas. Reanexe a imagem.');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Canvas indisponível');
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, width, height);
    context.drawImage(img, 0, 0);
    const rgba = context.getImageData(0, 0, width, height).data;
    const rgb = new Uint8Array(width * height * 3);
    for (let sourceIndex = 0, dest = 0; sourceIndex < rgba.length; sourceIndex += 4) {
      rgb[dest++] = rgba[sourceIndex];
      rgb[dest++] = rgba[sourceIndex + 1];
      rgb[dest++] = rgba[sourceIndex + 2];
    }
    return { width, height, rgb };
  } catch {
    throw new Error('Não foi possível incorporar a imagem da ficha. Reanexe o arquivo de imagem para permitir a exportação.');
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export class LegacyAiDocument {
  private commands: string[] = [];
  private offsetX = 0;
  private offsetY = 0;
  private fontName = 'Helvetica';
  private fontSize = 12;
  private textColor = '0 0 0';
  private fillColor = '0 0 0';
  private strokeColor = '0 0 0';
  private lineWidth = 1;
  // jsPDF supplies only the existing layout's font metrics; no PDF is exported.
  private metrics = new jsPDF({ unit: 'pt', format: 'a4' });
  private width: number;
  private height: number;

  constructor(width: number, height: number) {
    if (!(width > 0 && height > 0)) throw new Error('Dimensões inválidas para a ficha AI.');
    if (!Number.isFinite(width) || !Number.isFinite(height) || width > MAX_CANVAS_POINTS || height > MAX_CANVAS_POINTS) {
      throw new Error('A referência excede o limite de tamanho do exportador AI legado (100 polegadas por lado). Reduza a quantidade de fichas dessa referência antes de exportar.');
    }
    this.width = width;
    this.height = height;
  }

  beginSheet(index: number, label: string, x: number, y: number): void {
    this.offsetX = x;
    this.offsetY = y;
    this.commands.push(`%ALPHABETO_BeginSheet: ${index + 1} ${commentText(label)}`, 'u');
  }

  endSheet(): void {
    this.commands.push('U', '%ALPHABETO_EndSheet');
    this.offsetX = 0;
    this.offsetY = 0;
  }

  setFillColor(r: number, g: number, b: number): this { this.fillColor = color(r, g, b); return this; }
  setDrawColor(r: number, g: number, b: number): this { this.strokeColor = color(r, g, b); return this; }
  setTextColor(r: number, g: number, b: number): this { this.textColor = color(r, g, b); return this; }
  setLineWidth(width: number): this { this.lineWidth = width; return this; }
  setFont(_family: string, style = 'normal'): this {
    this.fontName = FONT_NAMES[style] || FONT_NAMES.normal;
    this.metrics.setFont('helvetica', style);
    return this;
  }
  setFontSize(size: number): this { this.fontSize = size; this.metrics.setFontSize(size); return this; }
  getTextWidth(text: string): number { return this.metrics.getTextWidth(text); }
  splitTextToSize(text: string, width: number): string[] { return this.metrics.splitTextToSize(text, width); }

  private point(x: number, y: number): string {
    return `${number(x + this.offsetX)} ${number(this.height - y - this.offsetY)}`;
  }

  private paintAttributes(): void {
    this.commands.push(`${this.fillColor} Xa`, `${this.strokeColor} XA`, `${number(this.lineWidth)} w`);
  }

  private paint(style: PaintStyle, close = true): void {
    const fill = style.includes('F');
    const stroke = style.includes('D') || style === 'S';
    this.commands.push(fill && stroke ? close ? 'b' : 'B' : fill ? close ? 'f' : 'F' : close ? 's' : 'S');
  }

  rect(x: number, y: number, width: number, height: number, style: PaintStyle = 'S'): this {
    this.paintAttributes();
    this.commands.push(`${this.point(x, y)} m`, `${this.point(x + width, y)} L`, `${this.point(x + width, y + height)} L`, `${this.point(x, y + height)} L`);
    this.paint(style);
    return this;
  }

  roundedRect(x: number, y: number, width: number, height: number, rx: number, ry: number, style: PaintStyle = 'S'): this {
    this.paintAttributes();
    rx = Math.min(Math.abs(rx), width / 2); ry = Math.min(Math.abs(ry), height / 2);
    const k = 0.5522847498307936;
    const curve = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => `${this.point(x1, y1)} ${this.point(x2, y2)} ${this.point(x3, y3)} C`;
    this.commands.push(
      `${this.point(x + rx, y)} m`, `${this.point(x + width - rx, y)} L`,
      curve(x + width - rx + rx * k, y, x + width, y + ry - ry * k, x + width, y + ry),
      `${this.point(x + width, y + height - ry)} L`,
      curve(x + width, y + height - ry + ry * k, x + width - rx + rx * k, y + height, x + width - rx, y + height),
      `${this.point(x + rx, y + height)} L`,
      curve(x + rx - rx * k, y + height, x, y + height - ry + ry * k, x, y + height - ry),
      `${this.point(x, y + ry)} L`,
      curve(x, y + ry - ry * k, x + rx - rx * k, y, x + rx, y),
    );
    this.paint(style);
    return this;
  }

  line(x1: number, y1: number, x2: number, y2: number): this {
    this.paintAttributes();
    this.commands.push(`${this.point(x1, y1)} m`, `${this.point(x2, y2)} L`);
    this.paint('S', false);
    return this;
  }

  text(value: string | string[], x: number, y: number, options: TextOptions = {}): this {
    const lines = typeof value === 'string' ? value.split(/\r?\n/) : value;
    lines.forEach((line, index) => {
      const encoded = textRuns(line).map(run => `${run} Tx`);
      const advance = options.align === 'center' ? this.getTextWidth(line) / 2 : options.align === 'right' ? this.getTextWidth(line) : 0;
      this.commands.push('0 To', `1 0 0 1 ${this.point(x - advance, y + index * this.fontSize * (options.lineHeightFactor || 1.15))} 0 Tp`, 'TP',
        `/_${this.fontName} ${number(this.fontSize)} Tf`, '0 Tr', '0 O', `${this.textColor} Xa`,
        '0 TA', '0 Ts', '0 Tt', '0 0 0 Ti', '0 0 Tl', '0 Ta', ...encoded, '(\\r) TX', 'TO');
    });
    return this;
  }

  addRgbImage(image: LegacyRgbImage, x: number, y: number, width: number, height: number): this {
    const { width: pixelsWide, height: pixelsHigh, rgb } = image;
    if (!Number.isSafeInteger(pixelsWide) || !Number.isSafeInteger(pixelsHigh) || pixelsWide < 1 || pixelsHigh < 1 || rgb.length !== pixelsWide * pixelsHigh * 3) {
      throw new Error('Os pixels da imagem estão incompletos. Reanexe a imagem e tente exportar novamente.');
    }
    this.commands.push('%AI5_File:', '%AI5_BeginRaster',
      `[${number(width / pixelsWide)} 0 0 ${number(height / pixelsHigh)} ${this.point(x, y)}] 0 0 ${pixelsWide} ${pixelsHigh} ${pixelsWide} ${pixelsHigh} 8 3 0 0 0 0`,
      // Frame the embedded RGB data separately from the following native objects.
      `%%BeginData: ${rgb.length}`, 'XI');
    for (let offset = 0; offset < rgb.length; offset += 60) {
      let hex = '%';
      for (const byte of rgb.subarray(offset, offset + 60)) hex += byte.toString(16).padStart(2, '0').toUpperCase();
      this.commands.push(hex);
    }
    // Illustrator needs the paint terminator as well as the raster comments,
    // especially inside sheet groups; otherwise it can stop at the first photo.
    // F has no PostScript effect here because XI leaves no open path.
    this.commands.push('%%EndData', '%AI5_EndRaster', 'F');
    return this;
  }

  async addContainedImage(source: string, x: number, y: number, width: number, height: number): Promise<void> {
    const image = await loadLegacyAiImage(source);
    const scale = Math.min(width / image.width, height / image.height);
    const w = image.width * scale; const h = image.height * scale;
    this.addRgbImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
  }

  toPostScript(title: string): string {
    const fonts = Object.values(FONT_NAMES);
    const setup = fonts.map(name => `%AI3_BeginEncoding: _${name} ${name}\n[ /_${name} /${name} 0 0 1 TZ\n%AI3_EndEncoding AdobeType`).join('\n');
    return `%!PS-Adobe-3.0 EPSF-3.0\n%%Creator: ALPHABETO Legacy AI Export\n%%Title: ${commentText(title)}\n%%BoundingBox: 0 0 ${Math.ceil(this.width)} ${Math.ceil(this.height)}\n%%HiResBoundingBox: 0 0 ${number(this.width)} ${number(this.height)}\n%%Pages: 1\n%%LanguageLevel: 2\n%%DocumentData: Clean7Bit\n%%DocumentNeededResources: font ${fonts.join(' ')}\n%%DocumentSuppliedResources: procset ALPHABETO_LegacyAI 1.0 0\n%AI5_FileFormat 3\n%AI3_ColorUsage: Color\n%AI3_DocumentPreview: None\n%AI3_TemplateBox: ${number(this.width / 2)} ${number(this.height / 2)} ${number(this.width / 2)} ${number(this.height / 2)}\n%AI3_TileBox: 0 0 ${number(this.width)} ${number(this.height)}\n%AI5_ArtSize: ${number(this.width)} ${number(this.height)}\n%AI7_ImageSettings: 1\n%%EndComments\n%%BeginProlog\n${PROCSET}\n%%EndProlog\n%%BeginSetup\nALPHABETO_LegacyAI /initialize get exec\n[ 0\n${wrappedTokens(GLYPHS.map(glyph => '/' + glyph))}\nTE\n${setup}\n0 J 0 j 1 w 4 M [] 0 d\n%%EndSetup\n%%Page: 1 1\n${this.commands.join('\n')}\n%%PageTrailer\nshowpage\n%%Trailer\nALPHABETO_LegacyAI /terminate get exec\n%%EOF\n`;
  }

  toBlob(title: string): Blob { return new Blob([this.toPostScript(title)], { type: 'application/postscript' }); }
}

// Original minimal rendering definitions. Illustrator reads the structured body
// using its native operator grammar; PostScript readers execute this procset.
const PROCSET = `%%BeginResource: procset ALPHABETO_LegacyAI 1.0 0
/ALPHABETO_LegacyAI 100 dict dup begin
/initialize { ALPHABETO_LegacyAI begin } bind def
/terminate { end } bind def
/fc [0 0 0] def /sc [0 0 0] def
/Xa { 3 array astore /fc exch def } bind def
/XA { 3 array astore /sc exch def } bind def
/m { moveto } bind def /L { lineto } bind def /C { curveto } bind def
/w { setlinewidth } bind def /j { setlinejoin } bind def /J { setlinecap } bind def
/M { setmiterlimit } bind def /d { setdash } bind def
/F { gsave fc aload pop setrgbcolor fill grestore newpath } bind def
/S { sc aload pop setrgbcolor stroke } bind def
/B { gsave fc aload pop setrgbcolor fill grestore sc aload pop setrgbcolor stroke } bind def
/f { closepath F } bind def /s { closepath S } bind def /b { closepath B } bind def
/u {} bind def /U {} bind def
/TE { counttomark array astore exch pop /AE exch def /AE AE 1 AE length 1 sub getinterval def } bind def
/TZ {
  counttomark array astore exch pop /AFont exch def
  AFont 0 get AFont 1 get findfont dup length dict begin
  { 1 index /FID ne { def } { pop pop } ifelse } forall
  /Encoding AE def currentdict end definefont pop
} bind def
/To { pop gsave } bind def
/Tp { pop 6 array astore concat 0 0 moveto } bind def
/TP {} bind def /TO { grestore } bind def
/Tf { exch findfont exch scalefont setfont } bind def
/Tr { pop } bind def /Ta { pop } bind def
/O { pop } bind def /TA { pop } bind def /Ts { pop } bind def /Tt { pop } bind def
/Ti { pop pop pop } bind def /Tl { pop pop } bind def
/Tx { fc aload pop setrgbcolor show } bind def /TX { pop } bind def
/AReadRGB {
  { currentfile 130 string readline not { /ioerror signalerror } if
    dup length 0 gt { exit } if pop } loop
  dup 0 get 37 ne { /ioerror signalerror } if
  1 1 index length 1 sub getinterval
  /ASCIIHexDecode filter 64 string readstring pop
} bind def
/XI {
  /mask exch def /binary exch def /reserved exch def /alpha exch def
  /components exch def /bits exch def /ph exch def /pw exch def
  /ury exch def /urx exch def /lly exch def /llx exch def /im exch def
  gsave im concat
  pw ph bits [1 0 0 -1 0 0] { AReadRGB } false components colorimage
  grestore
} bind def
end def
%%EndResource`;
