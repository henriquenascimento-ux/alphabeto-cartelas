'use client';
import { useCallback, useEffect, useRef } from 'react';
interface Props {
  isAdminUnlocked: boolean;
  onRequestAdminUnlock: (expired?: boolean) => void;
  isDarkMode: boolean;
  onSetDarkMode: (dark: boolean) => void;
}
export default function PromptsView({ isAdminUnlocked, onRequestAdminUnlock, isDarkMode, onSetDarkMode }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const sendContext = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ type: 'alpha-prompts:context', canEdit: isAdminUnlocked, dark: isDarkMode }, window.location.origin);
  }, [isAdminUnlocked, isDarkMode]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'alpha-prompts:ready') sendContext();
      else if (event.data?.type === 'alpha-prompts:unlock') onRequestAdminUnlock(event.data.expired === true);
      else if (event.data?.type === 'alpha-prompts:theme' && typeof event.data.dark === 'boolean') onSetDarkMode(event.data.dark);
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [sendContext, onRequestAdminUnlock, onSetDarkMode]);
  useEffect(sendContext, [sendContext]);
  return <section className="flex min-h-0 w-full flex-1 flex-col" aria-label="Biblioteca de prompts">
    <iframe ref={frame} src="/prompts/index.html?v=3" title="Biblioteca de prompts utilitários" allow="clipboard-write" className="block min-h-0 w-full flex-1 border-0" onLoad={sendContext} />
  </section>;
}
