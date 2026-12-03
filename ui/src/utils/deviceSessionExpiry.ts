interface ExpiryEnvironment {
  window: Pick<Window, 'setTimeout' | 'clearTimeout' | 'addEventListener' | 'removeEventListener'>;
  document: Pick<Document, 'addEventListener' | 'removeEventListener'>;
  now: () => number;
}
// Independent of network requests: timers can be suspended in background tabs,
// so resume events must check the same deadline before displaying cached data.
export function watchDeviceSessionExpiry(deadline: number, expire: () => void, env: ExpiryEnvironment = { window, document, now: Date.now }): () => void {
  let ended = false, timer: number | undefined;
  const check = () => {
    if (ended) return;
    env.window.clearTimeout(timer);
    const remaining = deadline - env.now();
    if (remaining <= 0) { ended = true; expire(); }
    else timer = env.window.setTimeout(check, remaining);
  };
  env.document.addEventListener('visibilitychange', check);
  env.window.addEventListener('pageshow', check);
  check();
  return () => { ended = true; env.window.clearTimeout(timer); env.document.removeEventListener('visibilitychange', check); env.window.removeEventListener('pageshow', check); };
}
