export function inferChannelComplement(name?: string): string | undefined {
  if (!name) return undefined;
  const normalized = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const finishes = [
    { pattern: /\brelevo\b/, label: 'Relevo' },
    { pattern: /\bfloco\b/, label: 'Floco' },
    { pattern: /\bmetal[\s_-]*color\b/, label: 'Metal Color' },
    { pattern: /\bglitt?er\b/, label: 'Glitter' },
  ];
  const matches = finishes.filter(finish => finish.pattern.test(normalized)).map(finish => finish.label);
  return matches.length ? matches.join(' · ') : undefined;
}

export function renumberTelas<T extends { tela: number }>(colors: T[]): T[] {
  return [...colors].sort((a, b) => a.tela - b.tela).map((color, index) => ({ ...color, tela: index + 1 }));
}
