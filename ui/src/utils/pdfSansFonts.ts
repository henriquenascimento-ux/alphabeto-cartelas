import type { jsPDF } from 'jspdf';

const FONTS = [
  { file: 'LiberationSans-Regular.ttf', weight: 'normal' },
  { file: 'LiberationSans-Bold.ttf', weight: 'bold' },
] as const;

let fontData: Promise<string[]> | undefined;

export async function addPdfSansFonts(doc: jsPDF, family: string): Promise<void> {
  if (!fontData) {
    fontData = Promise.all(FONTS.map(async ({ file }) => {
      const response = await fetch(`/assets/pdfjs/standard_fonts/${file}`);
      if (!response.ok) throw new Error('Não foi possível carregar as fontes do PDF. Tente novamente.');
      const bytes = new Uint8Array(await response.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return btoa(binary);
    }));
    fontData.catch(() => { fontData = undefined; });
  }

  const encodedFonts = await fontData;
  FONTS.forEach(({ file, weight }, index) => {
    doc.addFileToVFS(file, encodedFonts[index]);
    doc.addFont(file, family, weight);
  });
}
