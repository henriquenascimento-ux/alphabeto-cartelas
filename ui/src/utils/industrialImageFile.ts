export type ImageProgress = (message: string) => void;
export interface IndustrialPixels {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export function previewDimensions(width: number, height: number) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width > 300000 || height > 300000) {
    throw new Error('As dimensões deste arquivo não são válidas para visualização.');
  }
  const scale = Math.min(0.1, 3200 / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export async function readFileRange(file: Blob, start: number, length: number): Promise<ArrayBuffer> {
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(length) || start < 0 || length < 0 || start + length > file.size) {
    throw new Error('Este arquivo está incompleto ou contém dados inválidos.');
  }
  return file.slice(start, start + length).arrayBuffer();
}
