import { useEffect, useRef, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isNative, setIsNative] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const activePrompt = useRef<BeforeInstallPromptEvent | null>(null);
  const installing = useRef(false);

  useEffect(() => {
    const nav = window.navigator as Navigator & { standalone?: boolean };
    const native = /Alphabeto(?:Android|iOS)\//i.test(nav.userAgent);
    const displayMode = window.matchMedia('(display-mode: standalone)');
    const updateDisplay = () => setIsInstalled(native || displayMode.matches || nav.standalone === true);
    setIsNative(native);
    setIsIOS(/iphone|ipad|ipod/i.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1));
    updateDisplay();

    const handlePrompt = (event: Event) => {
      if (native) return;
      event.preventDefault();
      activePrompt.current = event as BeforeInstallPromptEvent;
      setDeferredPrompt(activePrompt.current);
    };
    const handleInstalled = () => {
      activePrompt.current = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
    };
    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    displayMode.addEventListener('change', updateDisplay);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
      displayMode.removeEventListener('change', updateDisplay);
    };
  }, []);

  const install = async () => {
    const prompt = activePrompt.current;
    if (!prompt || installing.current) return false;
    // A beforeinstallprompt event may only be used once, even after dismissal.
    activePrompt.current = null;
    setDeferredPrompt(null);
    installing.current = true;
    setIsInstalling(true);
    try {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      // The appinstalled event confirms completion; acceptance alone does not.
      return outcome === 'accepted';
    } catch {
      return false;
    } finally {
      installing.current = false;
      setIsInstalling(false);
    }
  };

  return { isInstallable: !!deferredPrompt && !isInstalled && !isNative, isInstalled, isNative, isIOS, isInstalling, install, deferredPrompt };
}
