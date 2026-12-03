/** Preserve the original desktop scene, and reserve a gap before the mobile
 * search at 33.1% height even when a PC window becomes nearly square. */
export function getHomeCompositionScale(width: number, height: number, mobile: boolean): number {
  return mobile
    ? Math.min(width / 790, height / 1512)
    : Math.min((height + 64) / 1143, Math.max(1, width - 32) / 948);
}

/** Available width excludes the arrow controls and any window padding. */
export function fitHomeCarousel(availableWidth: number, nativeWidth: number, preferredZoom: number): number {
  if (availableWidth <= 0 || nativeWidth <= 0) return preferredZoom;
  return Math.min(preferredZoom, availableWidth / nativeWidth);
}
