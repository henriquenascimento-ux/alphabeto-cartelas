type SearchAnchor = { left: number; width: number; top: number; bottom: number };
type SearchViewport = { width: number; height: number; offsetTop: number; offsetLeft: number };

export function getSearchPanelPosition(anchor: SearchAnchor, viewport: SearchViewport) {
  const margin = 16;
  const gap = 8;
  const viewportTop = viewport.offsetTop + margin;
  const viewportBottom = viewport.offsetTop + viewport.height - margin;
  const anchorTop = Math.max(viewportTop, Math.min(anchor.top, viewportBottom));
  const anchorBottom = Math.max(viewportTop, Math.min(anchor.bottom, viewportBottom));
  const below = Math.max(0, viewportBottom - anchorBottom - gap);
  const above = Math.max(0, anchorTop - viewportTop - gap);
  const opensAbove = below < 240 && above > below;
  const maxHeight = Math.min(416, opensAbove ? above : below);
  const width = Math.max(0, Math.min(anchor.width, viewport.width - margin * 2));
  const left = Math.max(viewport.offsetLeft + margin, Math.min(anchor.left, viewport.offsetLeft + viewport.width - margin - width));
  const top = opensAbove ? anchorTop - gap - maxHeight : anchorBottom + gap;
  return { top, left, width, maxHeight, opensAbove };
}
