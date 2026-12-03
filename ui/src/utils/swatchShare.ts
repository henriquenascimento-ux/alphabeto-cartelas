type FileShareApi = Partial<Pick<Navigator, 'share' | 'canShare'>>;

/** Use a prepared file so share() runs during the original click activation. */
export async function shareSwatchFile(
  file: File, text: string, api: FileShareApi = navigator,
): Promise<'shared' | 'cancelled' | 'manual'> {
  try {
    if (!api.share || !api.canShare?.({ files: [file] })) return 'manual';
    await api.share({ files: [file], title: 'Cartão de cor Alphabeto', text });
    return 'shared';
  } catch (error) {
    return error && typeof error === 'object' && 'name' in error && error.name === 'AbortError'
      ? 'cancelled' : 'manual';
  }
}

export function whatsappSwatchLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
