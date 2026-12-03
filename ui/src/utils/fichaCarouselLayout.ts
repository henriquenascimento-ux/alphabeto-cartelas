export const FICHA_PAPER_WIDTH = 794;
export const FICHA_SIDE_SCALE = 0.7;
export const FICHA_SIDE_GAP = 24;
export const FICHA_SIDE_OFFSET = FICHA_PAPER_WIDTH * (1 + FICHA_SIDE_SCALE) / 2 + FICHA_SIDE_GAP;

export function fichaCarouselWidth(count: number) {
  return count > 1 ? 2 * FICHA_SIDE_OFFSET + FICHA_PAPER_WIDTH * FICHA_SIDE_SCALE : FICHA_PAPER_WIDTH;
}

export function fichaCarouselFit(width: number, height: number, previewHeight: number, count: number) {
  if (width <= 0 || height <= 0 || previewHeight <= 0) return 0.62;
  // Leave room for the navigation buttons outside the complete side previews.
  const horizontalPadding = count > 1 ? Math.min(160, width / 2) : 16;
  // During a stacked-layout resize the viewport can briefly be shorter than
  // its padding. Keep a width-based fit until its height is measurable.
  const heightFit = height > 16 ? (height - 16) * 0.98 / previewHeight : 1.5;
  return Math.max(0, Math.min(1.5,
    Math.max(0, width - horizontalPadding) * 0.98 / fichaCarouselWidth(count),
    heightFit,
  ));
}
