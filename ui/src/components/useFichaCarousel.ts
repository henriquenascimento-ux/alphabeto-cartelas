import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { FICHA_SIDE_OFFSET, FICHA_SIDE_SCALE, fichaCarouselWidth } from '../utils/fichaCarouselLayout';

type Direction = -1 | 1;
type Position = 'previous' | 'current' | 'next';
interface PendingNavigation {
  from: string; to?: string; index: number; direction: Direction; ghost: HTMLElement | null; outgoing: HTMLElement | null;
}

function snapshot(element: HTMLElement | null | undefined) {
  const copy = element?.cloneNode(true) as HTMLElement | undefined;
  if (!copy) return null;
  copy.dataset.fichaGhost = 'true'; copy.inert = true;
  copy.style.visibility = 'visible';
  copy.setAttribute('aria-hidden', 'true'); copy.removeAttribute('id'); copy.removeAttribute('title');
  copy.querySelectorAll('[id]').forEach(child => child.removeAttribute('id'));
  return copy;
}

// The three sheets slide horizontally. Their final poses match the
// CSS, so completion leaves no inline transforms on editable content.
function pose(slot: number, position: Position): Keyframe {
  const x = Number((slot * FICHA_SIDE_OFFSET).toFixed(1));
  const y = position === 'current' ? '0px' : '-50%';
  const scale = Number((1 - Math.min(1, Math.abs(slot)) * (1 - FICHA_SIDE_SCALE)).toFixed(2));
  return {
    transform: slot === 0 && position === 'current' ? 'none' : `translate(${x}px, ${y}) scale(${scale})`,
    opacity: Math.max(0, Math.min(1, 2 - Math.abs(slot))),
  };
}

function frames(from: number, to: number, position: Position) {
  return [pose(from, position), pose(to, position)];
}

export function useFichaCarousel(activeId: string, index: number, count: number) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const [sheetHeight, setSheetHeight] = useState(1155);
  const [previewHeight, setPreviewHeight] = useState(1155);
  const previous = useRef({ id: activeId, index, count });
  const pending = useRef<PendingNavigation | null>(null);
  const running = useRef<{ root: HTMLElement; animations: Animation[]; ghosts: HTMLElement[]; hidden: { element: HTMLElement; visibility: string } | null } | null>(null);
  const stop = useCallback(() => {
    const old = running.current; running.current = null;
    if (!old) return;
    old.animations.forEach(animation => animation.cancel());
    old.ghosts.forEach(ghost => ghost.remove());
    if (old.hidden) old.hidden.element.style.visibility = old.hidden.visibility;
    delete old.root.dataset.fichaMoving;
  }, []);

  const navigate = (direction: Direction, select: () => void, targetId?: string) => {
    if (count < 2) return;
    pending.current?.ghost?.remove(); pending.current?.outgoing?.remove();
    const departing = anchorRef.current?.querySelector<HTMLElement>(`[data-ficha-position="${direction > 0 ? 'previous' : 'next'}"]`);
    const ghost = snapshot(departing);
    if (ghost) ghost.style.zIndex = '0';
    const outgoing = snapshot(anchorRef.current?.querySelector<HTMLElement>('[data-ficha-position="current"]'));
    pending.current = { from: activeId, to: targetId, index: (index + direction + count) % count, direction, ghost, outgoing };
    try { select(); } catch (error) { pending.current?.ghost?.remove(); pending.current?.outgoing?.remove(); pending.current = null; throw error; }
  };

  useLayoutEffect(() => {
    const before = previous.current; previous.current = { id: activeId, index, count };
    if (before.id === activeId) return;
    stop();
    const requested = pending.current; pending.current = null;
    const prepared = requested?.from === before.id && (requested.to ? requested.to === activeId : requested.index === index);
    const forward = (index - before.index + count) % count;
    const backward = (before.index - index + count) % count;
    const root = anchorRef.current;
    if (!root || count < 2 || before.count !== count || !prepared && forward !== 1 && backward !== 1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      requested?.ghost?.remove(); requested?.outgoing?.remove(); return;
    }
    const direction: Direction = prepared ? requested!.direction : forward === 1 ? 1 : -1;
    const targets = [...root.querySelectorAll<HTMLElement>('[data-ficha-position]:not([data-ficha-ghost])')];
    if (targets.some(element => typeof element.animate !== 'function')) { requested?.ghost?.remove(); requested?.outgoing?.remove(); return; }
    const animations: Animation[] = [];
    const options: KeyframeAnimationOptions = { duration: 400, easing: 'cubic-bezier(.22,.68,0,1)' };
    for (const element of targets) {
      const position = element.dataset.fichaPosition as Position;
      const target = position === 'previous' ? -1 : position === 'next' ? 1 : 0;
      animations.push(element.animate(frames(target + direction, target, position), options));
    }
    const ghosts: HTMLElement[] = [];
    const ghost = prepared ? requested!.ghost : null;
    if (ghost) {
      root.appendChild(ghost);
      ghosts.push(ghost);
      const position = direction > 0 ? 'previous' : 'next';
      animations.push(ghost.animate(frames(-direction, -2 * direction, position), options));
    } else requested?.ghost?.remove();
    // The departing central sheet can be a restored unsaved draft. Its inert
    // snapshot lasts only for this transition, independently of saved previews.
    const outgoing = prepared ? requested!.outgoing : null;
    const outgoingPosition: Position = direction > 0 ? 'previous' : 'next';
    const hiddenElement = outgoing ? targets.find(element => element.dataset.fichaPosition === outgoingPosition) : undefined;
    const hidden = hiddenElement ? { element: hiddenElement, visibility: hiddenElement.style.visibility } : null;
    if (outgoing && hidden) {
      hidden.element.style.visibility = 'hidden';
      outgoing.dataset.fichaPosition = outgoingPosition;
      Object.assign(outgoing.style, { position: 'absolute', top: '50%', left: '0', zIndex: '15', visibility: 'visible' });
      const finalPose = pose(-direction, outgoingPosition);
      outgoing.style.transform = String(finalPose.transform); outgoing.style.opacity = String(finalPose.opacity);
      root.appendChild(outgoing); ghosts.push(outgoing);
      animations.push(outgoing.animate(frames(0, -direction, outgoingPosition), options));
    } else requested?.outgoing?.remove();
    const batch = { root, animations, ghosts, hidden }; running.current = batch;
    root.dataset.fichaMoving = 'true';
    void Promise.all(animations.map(animation => animation.finished.catch(() => {}))).then(() => {
      if (running.current !== batch) return;
      stop();
    });
  }, [activeId, index, count, stop]);

  useEffect(() => () => { stop(); pending.current?.ghost?.remove(); pending.current?.outgoing?.remove(); pending.current = null; }, [stop]);
  useEffect(() => {
    const root = anchorRef.current;
    if (!root) return;
    const sheets = [...root.querySelectorAll<HTMLElement>('[data-ficha-position]:not([data-ficha-ghost])')];
    const current = sheets.find(sheet => sheet.dataset.fichaPosition === 'current');
    if (!current) return;
    const measure = () => {
      const height = current.offsetHeight;
      if (height <= 0) return;
      const fullHeight = Math.max(height, ...sheets.filter(sheet => sheet !== current).map(sheet => sheet.offsetHeight * FICHA_SIDE_SCALE));
      setSheetHeight(previous => previous === height ? previous : height);
      setPreviewHeight(previous => previous === fullHeight ? previous : fullHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    sheets.forEach(sheet => observer.observe(sheet));
    return () => observer.disconnect();
  }, [activeId, count]);

  const style = { '--ficha-side-offset': `${FICHA_SIDE_OFFSET}px`, '--ficha-side-scale': FICHA_SIDE_SCALE } as CSSProperties;
  return { anchorRef, navigate, sheetHeight, previewHeight, width: fichaCarouselWidth(count), style };
}
