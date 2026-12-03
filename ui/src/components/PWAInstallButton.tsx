import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface Props {
  onOpenDownloadModal?: () => void;
  variant?: 'navbar' | 'sidebar' | 'banner';
}

export const PWAInstallButton: React.FC<Props> = ({
  onOpenDownloadModal,
  variant = 'navbar',
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();

  // If running in standalone mode, hide
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok && onOpenDownloadModal) {
        onOpenDownloadModal();
      }
    } else if (onOpenDownloadModal) {
      onOpenDownloadModal();
    }
  };

  if (variant === 'sidebar') {
    return (
      <button
        type="button"
        id="sidebar-download-app-btn"
        onClick={handleClick}
        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-black/40 hover:text-zinc-900 dark:hover:text-zinc-200 transition"
        title="Baixar ou instalar o aplicativo"
      >
        <Download className="w-4 h-4 text-zinc-900 shrink-0" />
        <span>Baixar App</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      id="navbar-download-app-btn"
      onClick={handleClick}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black/15 hover:bg-black/25 border border-zinc-700/30 text-zinc-900 text-xs font-semibold transition"
      title="Baixar ou instalar o aplicativo ALPHA CARTELAS"
    >
      <Download className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">Baixar App</span>
    </button>
  );
};
