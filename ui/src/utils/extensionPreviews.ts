export interface ExtensionPreview {
  label: string;
  url: string;
  width: number;
}
export interface ExtensionCover {
  title: string;
  description: string;
  version: string;
  previews: ExtensionPreview[];
}
const fichas: ExtensionPreview = { label: 'Fichas · Illustrator', url: '/extension-previews/fichas-1.3.0/index.html', width: 960 };
const identificador: ExtensionPreview = { label: 'Identificador · Photoshop', url: '/extension-previews/identificador-1.1.1/index.html', width: 460 };

// Match the package and version, rather than suggesting an unrelated interface
// for arbitrary manual uploads. A manually supplied index always takes priority.
export function extensionCover(filename: string, previewUrl?: string | null): ExtensionCover | null {
  let cover: ExtensionCover | null = null;
  if (/^ALPHABETO-FICHAS-1\.3\.0-Setup(?:\s*\(\d+\))?\.exe$/i.test(filename)) {
    cover = { title: 'Fichas técnicas', description: 'Preencha os dados, escolha as cores e acompanhe a ficha A4 em tempo real.', version: '1.3.0', previews: [fichas] };
  } else if (/^ALPHABETO-Identificador-Photoshop-1\.1\.1-Setup(?:\s*\(\d+\))?\.exe$/i.test(filename)) {
    cover = { title: 'Identificador de cores', description: 'Explore as cartelas, pesquise amostras e identifique cores de imagens e PSDs.', version: '1.1.1', previews: [identificador] };
  } else if (/^ALPHABETO-Extensoes-Illustrator-Photoshop-1\.0\.2-Setup(?:\s*\(\d+\))?\.exe$/i.test(filename)) {
    cover = { title: 'Extensões para Illustrator e Photoshop', description: 'Conheça os dois painéis incluídos no instalador pelas abas da prévia.', version: '1.0.2', previews: [fichas, identificador] };
  } else if (/^ALPHA_HPGL_CEP_Illustrator_Photoshop_v1\.0\.2(?:\s*\(\d+\))?\.zip$/i.test(filename)) {
    cover = { title: 'ALPHA HPGL Converter', description: 'Abra um HPGL ou teste o exemplo para conferir o vetor e suas medidas.', version: '1.0.2', previews: [{ label: 'HPGL · Illustrator e Photoshop', url: '/extension-previews/hpgl-1.0.2/index.html', width: 460 }] };
  }
  if (previewUrl) return {
    title: cover?.title ?? filename,
    description: cover?.description ?? '',
    version: cover?.version ?? '',
    previews: [{ label: 'Interface da extensão', url: previewUrl, width: 960 }],
  };
  return cover;
}
