type Point = { x: number; y: number };
type Bounds = { left: number; top: number; width: number; height: number };

// Interaction adds a temporary offset; CSS keeps the original infinite route running.
export function createRocketFollower() {
  let pointer: Point | null = null;
  let grab = { x: 0, y: 0 };
  let dragging = false;
  let lastMove = -Infinity;
  let lastFrame: number | null = null;
  let center: Point | null = null;
  let offset = { x: 0, y: 0 };
  let facing = 1;

  return {
    moveMouse(point: Point, now: number) {
      pointer = point;
      grab = { x: 0, y: 0 };
      lastMove = now;
    },
    startDrag(point: Point, currentCenter: Point) {
      pointer = point;
      grab = { x: currentCenter.x - point.x, y: currentCenter.y - point.y };
      center = currentCenter;
      dragging = true;
    },
    moveDrag(point: Point) { if (dragging) pointer = point; },
    release() { dragging = false; pointer = null; },
    step(base: Point, bounds: Bounds, halfSize: Point, now: number) {
      const elapsed = lastFrame === null ? 16 : Math.min(64, Math.max(0, now - lastFrame));
      lastFrame = now;
      const following = pointer !== null && (dragging || now - lastMove < 1400);
      if (following && pointer) {
        const marginX = Math.min(halfSize.x, bounds.width / 2);
        const marginY = Math.min(halfSize.y, bounds.height / 2);
        const target = {
          x: Math.max(bounds.left + marginX, Math.min(bounds.left + bounds.width - marginX, pointer.x + grab.x)),
          y: Math.max(bounds.top + marginY, Math.min(bounds.top + bounds.height - marginY, pointer.y + grab.y)),
        };
        center ??= { x: base.x + offset.x, y: base.y + offset.y };
        if (Math.abs(target.x - center.x) > 1) facing = target.x > center.x ? 1 : -1;
        const blend = 1 - Math.exp(-elapsed / (dragging ? 45 : 110));
        center = { x: center.x + (target.x - center.x) * blend, y: center.y + (target.y - center.y) * blend };
        offset = { x: center.x - base.x, y: center.y - base.y };
      } else {
        const decay = Math.exp(-elapsed / 260);
        offset = { x: offset.x * decay, y: offset.y * decay };
        if (Math.hypot(offset.x, offset.y) < 0.1) offset = { x: 0, y: 0 };
        center = { x: base.x + offset.x, y: base.y + offset.y };
      }
      const interacting = following || offset.x !== 0 || offset.y !== 0;
      if (!interacting) { center = null; lastFrame = null; }
      return { ...offset, facing, interacting };
    },
  };
}

export function attachRocketInteraction(layer: HTMLElement, route: HTMLElement, rocket: HTMLElement) {
  const follower = createRocketFollower();
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let activePointer: number | null = null;

  const render = (now: number) => {
    frame = 0;
    const base = route.getBoundingClientRect();
    const bounds = layer.getBoundingClientRect();
    const state = follower.step(
      { x: base.left + base.width / 2, y: base.top + base.height / 2 },
      bounds, { x: base.width / 2, y: base.height / 2 }, now,
    );
    rocket.style.transform = state.interacting ? `translate3d(${state.x}px, ${state.y}px, 0)` : '';
    rocket.style.setProperty('--rocket-facing', String(state.facing));
    rocket.dataset.interacting = String(state.interacting);
    if (state.interacting) frame = window.requestAnimationFrame(render);
  };
  const wake = () => { if (!frame && !motion.matches) frame = window.requestAnimationFrame(render); };
  const release = () => {
    const id = activePointer;
    activePointer = null;
    follower.release();
    if (id !== null && rocket.hasPointerCapture(id)) rocket.releasePointerCapture(id);
    wake();
  };
  const move = (event: PointerEvent) => {
    if (motion.matches) return;
    const point = { x: event.clientX, y: event.clientY };
    if (activePointer !== null) {
      if (event.pointerId === activePointer) follower.moveDrag(point);
    } else if (event.pointerType === 'mouse') {
      const bounds = layer.getBoundingClientRect();
      if (point.x < bounds.left || point.x > bounds.right || point.y < bounds.top || point.y > bounds.bottom) {
        follower.release();
      } else follower.moveMouse(point, performance.now());
    } else return;
    wake();
  };
  const down = (event: PointerEvent) => {
    if (motion.matches || activePointer !== null || event.pointerType !== 'touch' || !event.isPrimary || event.button !== 0) return;
    const target = event.target as Element | null;
    if (target?.closest?.('button, a, input, textarea, select, [role="button"], [contenteditable="true"]')) return;
    const bounds = rocket.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) return;
    activePointer = event.pointerId;
    follower.startDrag({ x: event.clientX, y: event.clientY }, { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 });
    rocket.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopPropagation();
    wake();
  };
  // The decoration stays pointer-transparent, so underlying controls keep priority.
  // Cancel native scrolling only after a finger has actually grabbed the character.
  const touchStart = (event: TouchEvent) => { if (activePointer !== null) event.preventDefault(); };
  const up = (event: PointerEvent) => { if (event.pointerId === activePointer) release(); };
  const leave = (event: PointerEvent) => { if (event.relatedTarget === null && activePointer === null) release(); };
  const motionChange = () => {
    release();
    if (motion.matches) {
      window.cancelAnimationFrame(frame);
      frame = 0;
      rocket.style.transform = '';
      rocket.dataset.interacting = 'false';
    }
  };

  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  window.addEventListener('pointerout', leave);
  window.addEventListener('blur', release);
  window.addEventListener('resize', release);
  window.addEventListener('pointerdown', down);
  window.addEventListener('touchstart', touchStart, { passive: false });
  rocket.addEventListener('lostpointercapture', up);
  motion.addEventListener('change', motionChange);
  return () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    window.removeEventListener('pointerout', leave);
    window.removeEventListener('blur', release);
    window.removeEventListener('resize', release);
    window.removeEventListener('pointerdown', down);
    window.removeEventListener('touchstart', touchStart);
    rocket.removeEventListener('lostpointercapture', up);
    motion.removeEventListener('change', motionChange);
    release();
    window.cancelAnimationFrame(frame);
    rocket.style.transform = '';
    delete rocket.dataset.interacting;
  };
}
