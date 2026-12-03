type Timer = ReturnType<typeof setTimeout>;
interface Clock { schedule: (callback: () => void, delay: number) => Timer; cancel: (timer: Timer) => void; }

export function startIntroSequence(onFade: () => void, onComplete: () => void, reducedMotion: boolean, clock: Clock = {
  // Keep Window timers as global calls; invoking them as Clock methods changes
  // their receiver and causes "Illegal invocation" in the browser.
  schedule: (callback, delay) => setTimeout(callback, delay),
  cancel: timer => clearTimeout(timer),
}) {
  const pending = new Set<Timer>();
  let completed = false; let disposed = false; let skipping = false;
  const clear = () => { for (const timer of pending) clock.cancel(timer); pending.clear(); };
  const after = (delay: number, action: () => void) => {
    const timer = clock.schedule(() => { pending.delete(timer); if (!disposed && !completed) action(); }, delay);
    pending.add(timer);
  };
  const finish = () => { if (disposed || completed) return; completed = true; clear(); onComplete(); };
  after(reducedMotion ? 200 : 2050, onFade);
  after(reducedMotion ? 350 : 2450, finish);
  return {
    skip() { if (disposed || completed || skipping) return; skipping = true; clear(); onFade(); after(180, finish); },
    dispose() { disposed = true; clear(); },
  };
}
