import React, { useState } from 'react';
import {
  Menu,
  X,
  Printer,
  Plus,
  Lock,
  Unlock,
  Sun,
  Moon,
  MessageSquare,
  Bell,
  BellRing,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { PrinterProfile } from '../types';

const toolbarButtonClass = 'relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-white/70 hover:bg-white text-zinc-700 dark:bg-white/5 dark:hover:bg-white/10 dark:border-white/10 dark:text-zinc-200 text-xs font-medium transition cursor-pointer select-none';

interface Props {
  activePrinterId: string;
  printerProfiles: PrinterProfile[];
  onSelectPrinter: (id: string) => void;
  onOpenNewPrinterModal: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  isAdminUnlocked: boolean;
  onToggleAdminLock: () => void;
  unreadChatCount: number;
  isChatExpanded: boolean;
  onToggleChatExpand: () => void;
  onOpenGlobalSearch: () => void;
  isMobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  onGoHome?: () => void;
}

export const Navbar: React.FC<Props> = ({
  activePrinterId,
  printerProfiles,
  onSelectPrinter,
  onOpenNewPrinterModal,
  isDarkMode,
  onToggleDarkMode,
  isAdminUnlocked,
  onToggleAdminLock,
  unreadChatCount,
  isChatExpanded,
  onToggleChatExpand,
  onOpenGlobalSearch,
  isMobileMenuOpen,
  onToggleMobileMenu,
  onGoHome,
}) => {
  const [isPrinterDropdownOpen, setIsPrinterDropdownOpen] = useState(false);

  const activePrinter =
    printerProfiles.find(p => p.id === activePrinterId) || printerProfiles[0] || {
      id: 'cores-digitais',
      name: 'Cores Digitais',
    };

  return (
    <header
      id="app-topbar"
      className="sticky top-0 z-40 h-16 shrink-0 bg-[#F7F9F8] dark:bg-[#101010] text-zinc-900 dark:text-zinc-100 px-3 sm:px-6 flex items-center justify-between select-none"
    >
      {/* Brand & Logo */}
      <div className="flex items-center gap-1 sm:gap-4 md:w-64 md:shrink-0 md:-ml-6 md:justify-center">
        <button
          type="button"
          id="mobile-menu-toggle-btn"
          onClick={onToggleMobileMenu}
          className="p-1.5 md:hidden text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10 rounded-lg transition"
          aria-label="Abrir menu"
        >
          {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        <button
          type="button"
          id="navbar-logo-btn"
          onClick={onGoHome}
          className="flex items-center gap-2.5 sm:relative sm:top-2 md:top-6 cursor-pointer hover:opacity-85 active:scale-95 transition focus:outline-none rounded-lg p-0.5"
          title="Ir para o Início"
          aria-label="Ir para o Início"
        >
          <img
            src="/assets/logo.svg"
            alt="Alphabeto"
            className="h-[22.4px] sm:h-12 w-auto object-contain select-none"
          />
        </button>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-1 sm:gap-3">
        {/* Perfil de Impressora Dropdown */}
        <div className="relative">
          <button
            type="button"
            id="printer-profile-btn"
            aria-pressed={isPrinterDropdownOpen}
            onClick={() => setIsPrinterDropdownOpen(!isPrinterDropdownOpen)}
            className={toolbarButtonClass}
            title="Perfil de Impressora ativo"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline max-w-[120px] truncate text-[11px]">{activePrinter.name}</span>
          </button>

          {isPrinterDropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsPrinterDropdownOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl shadow-2xl py-1.5 z-50 text-xs text-zinc-700 dark:text-zinc-200">
                <div className="px-3 py-1 text-[10px] uppercase font-bold text-zinc-500 tracking-wider">
                  Perfis de Impressora
                </div>
                {printerProfiles.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelectPrinter(p.id);
                      setIsPrinterDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-white/10 transition ${
                      p.id === activePrinterId ? 'text-zinc-900 dark:text-white font-bold bg-zinc-100 dark:bg-white/10' : ''
                    }`} aria-pressed={(p.id === activePrinterId)}
                  >
                    <span className="truncate">{p.name}</span>
                    {p.id === activePrinterId && <span className="text-[10px]">●</span>}
                  </button>
                ))}
                <div className="border-t border-zinc-200 dark:border-zinc-800 my-1" />
                <button
                  type="button"
                  id="add-new-printer-btn"
                  onClick={() => {
                    setIsPrinterDropdownOpen(false);
                    onOpenNewPrinterModal();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/10 transition font-medium"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nova Impressora...</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Chat Minimizado Expansível na Barra com Balão e Sininho */}
        <div className="relative">
          <button
            type="button"
            id="navbar-chat-btn"
            aria-pressed={isChatExpanded}
            onClick={onToggleChatExpand}
            className={`${toolbarButtonClass}${isChatExpanded ? ' ring-1 ring-zinc-400 dark:ring-zinc-500' : ''}`}
            title={isChatExpanded ? 'Minimizar Chat da Barra' : 'Expandir Chat da Barra'}
          >
            <div className="relative flex items-center justify-center">
              {unreadChatCount > 0 ? (
                <BellRing className="w-3.5 h-3.5 animate-bell-ring" />
              ) : (
                <MessageSquare className="w-3.5 h-3.5" />
              )}
              {unreadChatCount > 0 && !isChatExpanded && (
                <span className="absolute -top-2 -right-2 min-w-[15px] h-[15px] flex items-center justify-center text-[9px] font-black bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900 rounded-full px-0.5 shadow-2xs">
                  {unreadChatCount}
                </span>
              )}
            </div>
            <span className="hidden sm:inline text-[11px]">Chat</span>
            {isChatExpanded ? (
              <ChevronUp className="w-3 h-3 opacity-80" />
            ) : (
              <ChevronDown className="w-3 h-3 opacity-70" />
            )}
          </button>

          {unreadChatCount > 0 && !isChatExpanded && (
            <div
              onClick={onToggleChatExpand}
              className="absolute top-full mt-2 right-0 z-50 cursor-pointer flex flex-col items-end group animate-in fade-in slide-in-from-top-2 duration-300 drop-shadow-xl select-none"
              title="Clique para abrir e ler a nova mensagem"
            >
              <div className="w-0 h-0 border-x-[6px] border-x-transparent border-b-[6px] border-b-zinc-800 dark:border-b-zinc-200 mr-3 sm:mr-4" />
              <div className="bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900 px-3 py-1.5 rounded-2xl shadow-2xl flex items-center gap-2 border border-zinc-600 dark:border-zinc-300 hover:scale-105 active:scale-95 transition-transform whitespace-nowrap">
                <div className="relative flex items-center justify-center w-5 h-5 rounded-full bg-white/20 shadow-2xs">
                  <Bell className="w-3.5 h-3.5 animate-bell-ring" />
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-zinc-300 dark:bg-zinc-600 animate-ping" />
                </div>
                <div className="flex flex-col text-left">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-extrabold leading-tight">
                      {unreadChatCount === 1 ? 'Nova mensagem!' : `${unreadChatCount} novas mensagens!`}
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-300 dark:bg-zinc-600 animate-pulse" />
                  </div>
                  <span className="text-[9.5px] font-medium text-zinc-200 dark:text-zinc-700 leading-tight">
                    Clique aqui para abrir
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Alternador de Tema: Claro / Escuro */}
        <button
          type="button"
          id="theme-toggle-btn"
          aria-pressed={isDarkMode}
          onClick={onToggleDarkMode}
          className={toolbarButtonClass}
          title={isDarkMode ? 'Mudar para Modo Claro' : 'Mudar para Modo Escuro'}
        >
          {isDarkMode ? (
            <>
              <Sun className="w-3.5 h-3.5" />
              <span className="hidden md:inline-block text-[11px]">Claro</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5" />
              <span className="hidden md:inline-block text-[11px]">Escuro</span>
            </>
          )}
        </button>

        {/* Botão de Edição Liberada / Bloqueado */}
        <button
          type="button"
          id="admin-auth-toggle-btn"
          aria-pressed={isAdminUnlocked}
          onClick={onToggleAdminLock}
          className={toolbarButtonClass}
          title={isAdminUnlocked ? 'Edição Liberada (Clique para bloquear)' : 'Modo Consulta (Clique para desbloquear)'}
        >
          {isAdminUnlocked ? (
            <Unlock className="w-3.5 h-3.5" />
          ) : (
            <Lock className="w-3.5 h-3.5" />
          )}
          <span className="hidden md:inline-block text-[11px]">
            {isAdminUnlocked ? 'Edição liberada' : 'Bloqueado'}
          </span>
        </button>
      </div>
    </header>
  );
};
