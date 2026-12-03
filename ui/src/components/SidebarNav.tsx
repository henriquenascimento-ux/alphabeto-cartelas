import React, { useState } from 'react';
import {
  Home,
  Palette,
  Table,
  Pipette,
  FilePlus2,
  FilePenLine,
  ClipboardList,
  FolderKanban,
  MessageSquare,
  Download,
  X,
  ChevronDown,
  TextQuote,
  Columns3,
  Smartphone,
  PackagePlus,
  Sparkles,
  Clock3,
  Calculator,
  ReceiptText,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import {
  ALPHA_FLUX_URL,
  VISION_MOBILE_URL,
  CADASTRO_INTELIGENTE_URL,
  ALPHA_IA_URL,
  ALPHAPONTO_URL,
  ALPHACALCULADORA_URL,
  ALPHACHAT_URL,
  ALPHAHOLERITES_URL,
} from '../utils/siteLinks';
import { getTabHref, isAppNavigationClick, type ActiveTab } from '../utils/appRoutes';
export type { ActiveTab } from '../utils/appRoutes';

const externalLinks = [
  { id: 'alpha-flux', label: 'Alpha Flux', href: ALPHA_FLUX_URL, icon: Columns3 },
  { id: 'vision-mobile', label: 'Vision Mobile', href: VISION_MOBILE_URL, icon: Smartphone },
  { id: 'cadastro-inteligente', label: 'Cadastro Inteligente', href: CADASTRO_INTELIGENTE_URL, icon: PackagePlus },
  { id: 'alpha-ia', label: 'Alpha IA', href: ALPHA_IA_URL, icon: Sparkles },
  { id: 'alphaponto', label: 'Alphaponto', href: ALPHAPONTO_URL, icon: Clock3 },
  { id: 'alphacalculadora', label: 'Alphacalculadora', href: ALPHACALCULADORA_URL, icon: Calculator },
  { id: 'alphachat', label: 'ALPHACHAT', href: ALPHACHAT_URL, icon: MessageSquare },
  { id: 'alphaholerites', label: 'ALPHAHOLERITES', href: ALPHAHOLERITES_URL, icon: ReceiptText },
];

interface Props {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  unreadChatCount: number;
  fichasCount: number;
  colorsCount: number;
  isMobileMenuOpen: boolean;
  onCloseMobileMenu: () => void;
}

export const SidebarNav: React.FC<Props> = ({
  activeTab,
  onSelectTab,
  unreadChatCount,
  fichasCount,
  colorsCount,
  isMobileMenuOpen,
  onCloseMobileMenu,
}) => {
  const [cartelasOpen, setCartelasOpen] = useState(false);
  const menuItems = [
    { id: 'home' as ActiveTab, label: 'Início', icon: Home },
    { id: 'cartelas' as ActiveTab, label: 'Cartelas', icon: Palette, badge: '22' },
    { id: 'identifier' as ActiveTab, label: 'Identificador', icon: Pipette, child: 'cartelas' },
    { id: 'create-reference' as ActiveTab, label: 'Criar referência', icon: FilePlus2, child: 'cartelas' },
    { id: 'ficha' as ActiveTab, label: 'Editar ficha', icon: FilePenLine, child: 'cartelas' },
    {
      id: 'ficha-library' as ActiveTab,
      label: 'Biblioteca',
      icon: FolderKanban,
      child: 'cartelas',
      badge: fichasCount > 0 ? String(fichasCount) : undefined,
    },
    { id: 'site-colors' as ActiveTab, label: 'Cores Web', icon: Table, badge: String(colorsCount), child: 'cartelas' },
    {
      id: 'chat' as ActiveTab,
      label: 'Chat interno',
      icon: MessageSquare,
      badge: unreadChatCount > 0 ? String(unreadChatCount) : undefined,
      badgeColor: 'bg-black text-white',
    },
    { id: 'industrial-fichas' as ActiveTab, label: 'Fichas industriais', icon: ClipboardList },
    { id: 'downloads' as ActiveTab, label: 'Downloads', icon: Download },
    { id: 'prompts' as ActiveTab, label: 'Prompts', icon: TextQuote },
    { id: 'aviamentos' as ActiveTab, label: 'Aviamentos', icon: PackagePlus },
    { id: 'access-admin' as ActiveTab, label: 'Administração', icon: ShieldCheck },
  ];

  const handleSelect = (tab: ActiveTab) => {
    onSelectTab(tab);
    onCloseMobileMenu();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileMenuOpen && (
        <div
          id="mobile-backdrop"
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 md:hidden transition-opacity"
          onClick={onCloseMobileMenu}
        />
      )}

      {/* Sidebar Container */}
      <aside
        id="app-sidebar"
        className={`fixed md:sticky top-0 md:top-16 z-50 md:z-30 h-dvh md:h-[calc(100dvh-4rem)] w-64 bg-[#F7F9F8] dark:bg-[#101010] flex flex-col justify-between transition-transform duration-200 ease-in-out ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="p-4 md:pt-14 flex-1 min-h-0 overflow-y-auto">
          {/* Header with Logo */}
          <div className="flex items-center justify-between pb-3 mb-3 md:hidden">
            <button
              type="button"
              onClick={() => handleSelect('home')}
              className="flex items-center gap-2 text-left"
            >
              <img
                src="/assets/logo.svg"
                alt="Alphabeto"
                className="h-7 w-auto object-contain select-none"
              />
              <span className="font-extrabold text-xs text-zinc-900 dark:text-zinc-100">
                ALPHA CARTELAS
              </span>
            </button>
            <button
              onClick={onCloseMobileMenu}
              className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-lg"
              aria-label="Fechar menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1" aria-label="Menu principal">
            {menuItems.map(item => {
              if (item.child === 'cartelas' && !cartelasOpen) return null;
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const parent = item.id === 'cartelas';
              const expanded = cartelasOpen;
              return (
                <div key={item.id} className={`flex items-center gap-1 ${item.child ? 'ml-4 border-l border-zinc-200 dark:border-zinc-700 pl-2' : ''}`}>
                <a
                  id={`nav-item-${item.id}`}
                  href={getTabHref(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  data-menu-parent={item.child || 'main'}
                  onClick={event => { if (isAppNavigationClick(event)) { event.preventDefault(); handleSelect(item.id); } }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition group ${
                    isActive
                      ? 'bg-black text-white shadow-sm shadow-black/10'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 ${
                        isActive ? 'text-white' : 'text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-300'
                      }`}
                    />
                    <span>{item.label}</span>
                  </div>

                  {item.badge && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : item.badgeColor || 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </a>
                {parent && <button type="button" aria-label={`${expanded ? 'Recolher' : 'Expandir'} ${item.label}`} aria-expanded={expanded} onClick={() => setCartelasOpen(!cartelasOpen)} className="p-1.5 shrink-0 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg"><ChevronDown className={`w-3.5 h-3.5 transition-transform ${expanded ? '' : '-rotate-90'}`} /></button>}
                </div>
              );
            })}
          </nav>
        </div>

        <div className="shrink-0 px-4 pt-3 pb-2">
          <details className="group/other-sites">
            <summary className="w-full flex cursor-pointer list-none items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-black dark:focus-visible:outline-white [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-3">
                <ExternalLink aria-hidden="true" className="w-4 h-4 text-zinc-400" />
                <span>OUTROS SITES</span>
              </span>
              <ChevronDown aria-hidden="true" className="w-3.5 h-3.5 shrink-0 -rotate-90 transition-transform group-open/other-sites:rotate-0 motion-reduce:transition-none" />
            </summary>
            <nav className="mt-1 max-h-[45dvh] space-y-1 overflow-y-auto overscroll-contain" aria-label="Atalhos externos">
              {externalLinks.map(({ id, label, href, icon: Icon }) => (
                <a
                  key={id}
                  id={`nav-item-${id}`}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-menu-parent="main"
                  aria-label={`${label} (abre em uma nova aba)`}
                  onClick={onCloseMobileMenu}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition group text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-black"
                >
                  <span className="flex items-center gap-3">
                    <Icon aria-hidden="true" className="w-4 h-4 text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-300" />
                    <span>{label}</span>
                  </span>
                  <ExternalLink aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                </a>
              ))}
            </nav>
          </details>
        </div>

        {/* Footer Credit */}
        <div className="p-3 shrink-0 text-center">
          <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
            Desenvolvido por <span className="text-[#FF8300]">Henrique Design</span>
          </p>
        </div>
      </aside>
    </>
  );
};
