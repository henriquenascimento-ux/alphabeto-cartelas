'use client';

import React, { useState, useEffect, useMemo, useCallback, useReducer, useRef, lazy, Suspense } from 'react';
import { OFFICIAL_PALETTES } from './data/officialPalettes';
import { Palette, ColorSample, PrinterProfile, FichaState, FichaColor, ChatMessage, ChatUserProfile } from './types';
import { normalizePaletteItem, hexToRgb } from './utils/colorUtils';
import { catalogSampleId, identifyPaletteSamples, shiftPaletteOverrides } from './utils/catalogSampleIds';
import { Navbar } from './components/Navbar';
import { SidebarNav, ActiveTab } from './components/SidebarNav';
import { HomeView } from './components/HomeView';
import { HomeScene } from './components/HomeScene';
import { useDevicePresence } from './hooks/useDevicePresence';
import { CartelasView } from './components/CartelasView';
import { CoresWebView } from './components/CoresWebView';
import { ColorIdentifierView } from './components/ColorIdentifierView';
import { FichaEditorView } from './components/FichaEditorView';
import { FichaLibraryView } from './components/FichaLibraryView';
import { FichaFolderPanel } from './components/FichaFolderPanel';
import { useFichaFolder } from './hooks/useFichaFolder';
import { useFichaCopyNotices } from './hooks/useFichaCopyNotices';
import type { FichaCopyTicket } from './utils/fichaCopyNotices';
import { writeFichaToFolder } from './utils/fichaFolder';
import { exportReferenceAi, generateReferenceAiFilename } from './utils/exportUtils';
import { copySavedReferenceToFolder, saveReferenceWithFolder, type FichaCopyResult, type FichaSaveFeedback } from './utils/fichaSave';
import { IndustrialFichasView } from './components/IndustrialFichasView';
import { IndustrialFichaLibrary } from './components/IndustrialFichaLibrary';
import { DownloadsView } from './components/DownloadsView';
import { DownloadAppModal } from './components/DownloadAppModal';
import { parseIllustratorFicha } from './utils/fichaExchange';
import { ChatView } from './components/ChatView';
import { AdminPasswordModal } from './components/AdminPasswordModal';
import { EditColorModal } from './components/EditColorModal';
import { NewPaletteModal } from './components/NewPaletteModal';
import { NewPrinterModal } from './components/NewPrinterModal';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { ToastContainer, ToastItem } from './components/ToastContainer';
import { ExpandableChatWidget } from './components/ExpandableChatWidget';
import { playNotificationSound } from './utils/audioUtils';
import { AlphaCartelasIntro } from './components/AlphaCartelasIntro';
import { useAppNavigation } from './hooks/useAppNavigation';
import {
  createFichaId, createReferenceDraft, fichaWorkspaceReducer, getFichaReferenceId,
  groupFichasByReference, initialFichaWorkspace, normalizeReferenceCode,
  type ReferenceDraft,
} from './utils/fichaGroups';

const TendenciasModule = lazy(() => import('./alphaFlux/components/tendencias/TendenciasModule').then(module => ({ default: module.TendenciasModule })));
const AviamentosView = lazy(() => import('./components/AviamentosView').then(module => ({ default: module.AviamentosView })));
const PromptsView = lazy(() => import('./components/PromptsView'));
const DeviceAccessPanel = lazy(() => import('./components/DeviceAccessPanel').then(module => ({ default: module.DeviceAccessPanel })));

const DEFAULT_PRINTER_PROFILES: PrinterProfile[] = [
  { id: 'cores-digitais', name: 'Cores Digitais', overrides: {} },
  { id: 'cores-reais', name: 'Cores Reais', overrides: {} },
];

const CHAT_PROFILE_STORAGE_KEY = 'alpha_cartelas_chat_profile_v2';

function normalizeFichaEntry(value: unknown): FichaState | null {
  if (!value || typeof value !== 'object') return null;
  const entry = value as Record<string, any>;
  const state = entry.state && typeof entry.state === 'object' ? entry.state : entry;
  const id = String(entry.id || state.id || state.libraryId || '').trim();
  if (!id) return null;

  const savedImages = Array.isArray(state.images)
    ? state.images.filter((image: unknown): image is string => typeof image === 'string' && Boolean(image))
    : [];
  const gallery = Array.isArray(state.sublimationGallery)
    ? state.sublimationGallery.filter((image: unknown): image is string => typeof image === 'string' && Boolean(image))
    : savedImages;
  const imageData =
    typeof state.imageData === 'string' && state.imageData
      ? state.imageData
      : gallery[0] || savedImages[0] || null;

  return {
    ...state,
    id,
    libraryId: id,
    code: String(state.code || ''),
    placement: String(state.placement || ''),
    colors: Array.isArray(state.colors) ? state.colors : [],
    images: savedImages.length ? savedImages : gallery,
    sublimationGallery: gallery.length ? gallery : imageData ? [imageData] : [],
    imageData,
    closeupImageData: typeof state.closeupImageData === 'string' ? state.closeupImageData : null,
    createdAt: entry.createdAt || state.createdAt,
    updatedAt: entry.updatedAt || state.updatedAt,
  };
}

function normalizeChatMessage(value: unknown): ChatMessage | null {
  if (!value || typeof value !== 'object') return null;
  const message = value as Record<string, any>;
  const author = message.author && typeof message.author === 'object' ? message.author : {};
  const sender = String(message.sender || author.name || '').trim();
  if (!sender) return null;

  return {
    id: String(message.id || crypto.randomUUID()),
    senderId: String(message.senderId || author.id || ''),
    sender,
    sector: String(message.sector || author.sector || 'Geral'),
    avatar: String(message.avatar || author.avatarUrl || ''),
    text: String(message.text ?? message.body ?? ''),
    timestamp: String(message.timestamp || message.createdAt || new Date().toISOString()),
    attachments: Array.isArray(message.attachments)
      ? message.attachments.map((attachment: Record<string, any>) => ({
          id: String(attachment.id || crypto.randomUUID()),
          name: String(attachment.name || attachment.fileName || 'arquivo'),
          size: Number(attachment.size) || 0,
          type: String(attachment.type || attachment.mimeType || 'application/octet-stream'),
          url: String(attachment.url || ''),
        }))
      : [],
  };
}

function createChatCredentials(): Pick<ChatUserProfile, 'id' | 'token'> {
  return {
    id: crypto.randomUUID(),
    token: `${crypto.randomUUID()}_${crypto.randomUUID()}`,
  };
}

function chatAuthHeaders(profile: ChatUserProfile): Record<string, string> {
  return {
    'X-Chat-Profile-Id': profile.id || '',
    'X-Chat-Profile-Token': profile.token || '',
  };
}

export default function App() {
  const currentDeviceId = useDevicePresence();
  // Navigation & View State
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const updateInstallRoute = useCallback((open: boolean) => setIsDownloadModalOpen(open), []);
  const { activeTab, activeTabRef, setActiveTab, selectedPaletteId, setSelectedPaletteId, navigationRevision } = useAppNavigation(updateInstallRoute);
  const [industrialOpenRequest, setIndustrialOpenRequest] = useState<{ id: string } | null>(null);
  const openedFichaLink = useRef<string | null>(null);
  const [industrialLibraryRevision, setIndustrialLibraryRevision] = useState(0);

  // Palettes and Printer Profiles
  const [palettes, setPalettes] = useState<Palette[]>(() => OFFICIAL_PALETTES.map(identifyPaletteSamples));
  const [printerProfiles, setPrinterProfiles] = useState<PrinterProfile[]>(DEFAULT_PRINTER_PROFILES);
  const [activePrinterId, setActivePrinterId] = useState<string>('cores-digitais');

  // Each reference owns its working sheets; library refreshes preserve unsaved edits.
  const [fichaWorkspace, dispatchFicha] = useReducer(fichaWorkspaceReducer, initialFichaWorkspace);
  const [fichasLoaded, setFichasLoaded] = useState(false);
  const [fichasLoadError, setFichasLoadError] = useState<string | null>(null);
  const workspaceRef = useRef(fichaWorkspace);
  const pendingReferenceMutations = useRef(new Set<string>());
  const fichaMutationRevision = useRef(0);
  workspaceRef.current = fichaWorkspace;
  const activeReferenceId = activeTab === 'create-reference'
    ? fichaWorkspace.createReferenceId : fichaWorkspace.editReferenceId;
  const referenceDraft = activeReferenceId ? fichaWorkspace.drafts[activeReferenceId] : undefined;
  const fichas = fichaWorkspace.entries;
  const siblingFichas = referenceDraft?.fichas || [];
  const currentFichaIndex = Math.max(0, siblingFichas.findIndex(f => f.id === referenceDraft?.selectedFichaId));
  const currentFicha = siblingFichas[currentFichaIndex];
  const referenceGroups = useMemo(() => groupFichasByReference(fichas), [fichas]);

  const fichaFolder = useFichaFolder();
  const folderSaveOperations = useRef(new Set<string>());
  const [folderSaveIds, setFolderSaveIds] = useState<string[]>([]);
  const {
    copyNotices, copyNoticesRef, beginCopyNotice, finishCopyNotice, isCurrentCopy,
    removeCopyNotice, clearCompletedCopyNotices, reconcileCopyNotices,
  } = useFichaCopyNotices();

  // Internal Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatUserProfile, setChatUserProfile] = useState<ChatUserProfile>({
    name: 'Visitante',
    sector: 'Visitante',
    avatar: '',
    isGuest: true,
  });
  const [chatProfileReady, setChatProfileReady] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [isChatExpanded, setIsChatExpanded] = useState(false);

  // Auth & Admin State
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const handleAccessAdminExpired = useCallback(() => setIsAdminUnlocked(false), []);

  // Appearance & Modals
  const [showIntro, setShowIntro] = useState(true);
  const completeIntro = useCallback(() => setShowIntro(false), []);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('alpha_cartelas_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // fallback
    }
    return false;
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isNewPaletteModalOpen, setIsNewPaletteModalOpen] = useState(false);
  const [isNewPrinterModalOpen, setIsNewPrinterModalOpen] = useState(false);
  const [editColorModalData, setEditColorModalData] = useState<{
    isOpen: boolean;
    name: string;
    reference: string;
    hex: string;
    paletteId: string;
    colorIndex: number;
    paletteTitle: string;
    linha1?: string;
    linha2?: string;
    fio?: string;
    c?: string;
  } | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: 'success' | 'info' | 'error' = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 2800);
  }, []);

  // Sync Dark Mode class with HTML root & body and persist
  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
      document.body.classList.add('dark');
      try {
        localStorage.setItem('alpha_cartelas_theme', 'dark');
      } catch {
        // ignore
      }
    } else {
      root.classList.remove('dark');
      document.body.classList.remove('dark');
      try {
        localStorage.setItem('alpha_cartelas_theme', 'light');
      } catch {
        // ignore
      }
    }
  }, [isDarkMode]);

  // Load and refresh the shared catalog and ficha library.
  useEffect(() => {
    let cancelled = false;

    const loadSharedData = async () => {
      const revision = fichaMutationRevision.current;
      try {
        const [siteResponse, fichasResponse] = await Promise.all([
          fetch('/api/site-state', { cache: 'no-store' }),
          fetch('/api/fichas', { cache: 'no-store' }),
        ]);
        const [siteData, fichasData] = await Promise.all([
          siteResponse.json(),
          fichasResponse.json(),
        ]);
        if (cancelled) return;

        if (siteResponse.ok && siteData.state) {
          if (Array.isArray(siteData.state.palettes) && siteData.state.palettes.length > 0) {
            setPalettes(siteData.state.palettes.map(identifyPaletteSamples));
          }
          if (
            Array.isArray(siteData.state.printerProfiles) &&
            siteData.state.printerProfiles.length > 0
          ) {
            setPrinterProfiles(siteData.state.printerProfiles);
          }
        }

        if (fichasResponse.ok && Array.isArray(fichasData.entries)) {
          const normalized = fichasData.entries
            .map(normalizeFichaEntry)
            .filter((entry: FichaState | null): entry is FichaState => Boolean(entry));
          if (revision === fichaMutationRevision.current && !pendingReferenceMutations.current.size) {
            dispatchFicha({ type: 'loaded', entries: normalized });
            reconcileCopyNotices(normalized);
          }
          setFichasLoaded(true);
          setFichasLoadError(null);
        } else {
          setFichasLoadError('Não foi possível atualizar a biblioteca. Tentaremos novamente em instantes.');
        }
      } catch {
        // Bundled data remains available while the connection is offline.
        if (!cancelled) setFichasLoadError('A conexão com a biblioteca falhou. Tentaremos novamente em instantes.');
      }
    };

    const verifyEditSession = async () => {
      try {
        const response = await fetch('/api/edit-auth', { cache: 'no-store' });
        const data = await response.json();
        if (!cancelled && response.ok && data.authenticated) {
          setIsAdminUnlocked(true);
        }
      } catch {
        // Editing stays locked when the session cannot be checked.
      }
    };

    loadSharedData();
    verifyEditSession();
    const interval = window.setInterval(loadSharedData, 15000);
    const handleFocus = () => loadSharedData();
    window.addEventListener('focus', handleFocus);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [reconcileCopyNotices]);

  // Restore or create a private browser identity for the shared team chat.
  useEffect(() => {
    let cancelled = false;

    const prepareProfile = async () => {
      let profile: ChatUserProfile = {
        name: 'Visitante',
        sector: 'Visitante',
        avatar: '',
        isGuest: true,
        ...createChatCredentials(),
      };
      try {
        const stored = JSON.parse(localStorage.getItem(CHAT_PROFILE_STORAGE_KEY) || 'null');
        if (
          stored &&
          typeof stored === 'object' &&
          typeof stored.id === 'string' &&
          typeof stored.token === 'string' &&
          stored.id.length > 20 &&
          stored.token.length >= 24
        ) {
          profile = {
            ...profile,
            ...stored,
            name:
              typeof stored.name === 'string' && stored.name.trim().length >= 2
                ? stored.name.trim()
                : 'Visitante',
            sector:
              typeof stored.sector === 'string' && stored.sector.trim().length >= 2
                ? stored.sector.trim()
                : 'Visitante',
            avatar: typeof stored.avatar === 'string' ? stored.avatar : '',
            isGuest:
              stored.isGuest === true ||
              !stored.name ||
              (stored.name === 'Visitante' && stored.sector === 'Visitante'),
          };
        }
      } catch {
        // A new identity is created below.
      }

      if (profile.name.trim().length >= 2) {
        try {
          let response = await fetch('/api/chat/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              profileId: profile.id,
              profileToken: profile.token,
              name: profile.name,
              sector: profile.sector,
            }),
          });
          if (response.status === 403) {
            profile = { ...profile, ...createChatCredentials() };
            response = await fetch('/api/chat/profile', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                profileId: profile.id,
                profileToken: profile.token,
                name: profile.name,
                sector: profile.sector,
              }),
            });
          }
          const data = await response.json();
          if (response.ok && data.profile) {
            profile = { ...profile, avatar: data.profile.avatarUrl || profile.avatar || '' };
          }
        } catch {
          // The saved identity will be retried on the next chat action.
        }
      }

      if (cancelled) return;
      setChatUserProfile(profile);
      setChatProfileReady(true);
      try {
        localStorage.setItem(CHAT_PROFILE_STORAGE_KEY, JSON.stringify(profile));
      } catch {
        // Chat still works for the current session.
      }
    };

    prepareProfile();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, []);

  // Poll shared chat messages and update the notification bell.
  useEffect(() => {
    if (
      !chatProfileReady ||
      !chatUserProfile.id ||
      !chatUserProfile.token ||
      chatUserProfile.name.trim().length < 2
    ) {
      return;
    }
    let cancelled = false;

    const loadMessages = async () => {
      try {
        const response = await fetch('/api/chat/messages', {
          headers: chatAuthHeaders(chatUserProfile),
          cache: 'no-store',
        });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.messages) || cancelled) return;
        const nextMessages: ChatMessage[] = data.messages
          .map(normalizeChatMessage)
          .filter((message: ChatMessage | null): message is ChatMessage => Boolean(message));
        setChatMessages(previous => {
          const previousIds = new Set(previous.map(message => message.id));
          const newCount = nextMessages.filter((message: ChatMessage) => !previousIds.has(message.id)).length;
          if (previous.length > 0 && newCount > 0 && activeTab !== 'chat' && !isChatExpanded) {
            setUnreadChatCount(count => count + newCount);
            playNotificationSound();
          }
          return nextMessages;
        });
      } catch {
        // Keep the last visible chat state while offline.
      }
    };

    loadMessages();
    const interval = window.setInterval(loadMessages, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [
    activeTab,
    chatProfileReady,
    chatUserProfile.id,
    chatUserProfile.name,
    chatUserProfile.token,
    isChatExpanded,
  ]);

  // Active printer object and overrides map
  const activePrinter = useMemo(() => {
    return printerProfiles.find(p => p.id === activePrinterId) || printerProfiles[0] || DEFAULT_PRINTER_PROFILES[0];
  }, [printerProfiles, activePrinterId]);

  const activeOverrides = useMemo(() => {
    return activePrinter.overrides || activePrinter.hexes || {};
  }, [activePrinter]);

  const realPrinterOverrides = useMemo(() => {
    const profile = printerProfiles.find(printer => printer.id === 'cores-reais');
    return profile?.overrides || profile?.hexes || {};
  }, [printerProfiles]);

  const totalColorsCount = useMemo(() => {
    return palettes.reduce((acc, p) => acc + (p.items ? p.items.length : 0), 0);
  }, [palettes]);

  // Save updated site state (palettes & printer profiles) to server
  const persistSiteState = async (newPalettes: Palette[], newPrinters: PrinterProfile[]) => {
    if (!isAdminUnlocked) {
      setIsAdminModalOpen(true);
      showToast('Libere a edição para salvar alterações compartilhadas.', 'info');
      return;
    }
    try {
      const response = await fetch('/api/site-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          state: {
            palettes: newPalettes,
            printerProfiles: newPrinters,
          },
        }),
      });
      if (!response.ok) {
        if (response.status === 401) setIsAdminModalOpen(true);
        throw new Error('shared_state_save_failed');
      }
    } catch {
      showToast('Não foi possível salvar a alteração no banco compartilhado.', 'error');
    }
  };

  // -------------------------------------------------------------
  // HANDLERS
  // -------------------------------------------------------------

  // Admin lock toggle
  const handleToggleAdminLock = async () => {
    if (isAdminUnlocked) {
      // Lock
      setIsAdminUnlocked(false);
      await fetch('/api/edit-auth', { method: 'DELETE' });
      showToast('Modo de edição bloqueado.');
    } else {
      setIsAdminModalOpen(true);
    }
  };

  const handleAdminAuthSuccess = (_token = 'cookie-session') => {
    setIsAdminUnlocked(true);
    showToast('Acesso administrativo liberado!');
  };

  // Switch Printer Profile
  const handleSelectPrinter = (id: string) => {
    setActivePrinterId(id);
    const p = printerProfiles.find(item => item.id === id);
    showToast(`Perfil alterado para: ${p?.name || id}`);
  };

  // Create new printer profile
  const handleCreateNewPrinter = (printerName: string) => {
    const id = `printer-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newProfile: PrinterProfile = {
      id,
      name: printerName,
      overrides: {},
    };
    const updated = [...printerProfiles, newProfile];
    setPrinterProfiles(updated);
    setActivePrinterId(id);
    persistSiteState(palettes, updated);
    showToast(`Nova impressora "${printerName}" criada com sucesso!`);
  };

  // Create new palette
  const handleCreateNewPalette = (newPalette: Palette) => {
    const updated = [identifyPaletteSamples(newPalette), ...palettes];
    setPalettes(updated);
    persistSiteState(updated, printerProfiles);
    showToast(`Cartela "${newPalette.title}" criada!`);
    setSelectedPaletteId(newPalette.id);
  };

  // Add color to palette
  const handleAddColorToPalette = (paletteId: string) => {
    setPalettes(prev => {
      const updated = prev.map(p => {
        if (p.id === paletteId) {
          const newSample: ColorSample = {
            sampleId: crypto.randomUUID(),
            name: 'Nova Cor',
            reference: 'S/ REF',
            profiles: {
              digital: { hex: '#FF8300', rgb: { r: 255, g: 131, b: 0 } },
              real: { hex: '#FF8300', rgb: { r: 255, g: 131, b: 0 } },
            },
            status: 'none',
            notes: '',
          };
          const newItems = [...p.items, newSample];
          return { ...p, items: newItems };
        }
        return p;
      });
      persistSiteState(updated, printerProfiles);
      return updated;
    });
    showToast('Nova cor adicionada à cartela.');
  };

  // Delete color from palette
  const handleDeleteColorFromPalette = (paletteId: string, index: number) => {
    const updated = palettes.map(palette => palette.id === paletteId
      ? { ...palette, items: palette.items.filter((_, itemIndex) => itemIndex !== index) }
      : palette);
    const updatedPrinters = shiftPaletteOverrides(printerProfiles, paletteId, index);
    setPalettes(updated);
    setPrinterProfiles(updatedPrinters);
    persistSiteState(updated, updatedPrinters);
    showToast('Cor removida da cartela.');
  };

  // Save color edits and production details with the active printer hex.
  const handleSaveColorEdit = (colorData: { name: string; reference: string; hex: string; linha1: string; linha2: string; fio: string; c: string }) => {
    if (!editColorModalData) return;
    if (!isAdminUnlocked) { setIsAdminModalOpen(true); return; }
    const { paletteId, colorIndex } = editColorModalData;

    // 1. Update palette item name & reference and profile
    const updatedPalettes = palettes.map(p => {
      if (p.id === paletteId) {
        const newItems = [...p.items];
        const oldItem = newItems[colorIndex];
        const normalized = normalizePaletteItem(oldItem);
        const rgb = hexToRgb(colorData.hex);

        const updatedProfiles = {
          digital: {
            ...normalized.profiles.digital,
            ...(activePrinterId === 'cores-digitais' ? { hex: colorData.hex, rgb } : {}),
          },
          real: {
            ...normalized.profiles.real,
            ...(activePrinterId === 'cores-reais' ? { hex: colorData.hex, rgb } : {}),
          },
        };

        const updatedSample: ColorSample = {
          ...normalized,
          sampleId: catalogSampleId(oldItem, colorIndex),
          name: colorData.name,
          reference: colorData.reference,
          linha1: colorData.linha1,
          linha2: colorData.linha2,
          fio: colorData.fio,
          c: colorData.c,
          profiles: updatedProfiles,
        };

        newItems[colorIndex] = updatedSample;
        return { ...p, items: newItems };
      }
      return p;
    });
    setPalettes(updatedPalettes);

    // 2. Update active printer profile override for this color key
    const colorKey = `${paletteId}:${colorIndex}`;
    const updatedPrinters = printerProfiles.map(pr => {
      if (pr.id === activePrinterId) {
        return {
          ...pr,
          overrides: {
            ...(pr.overrides || pr.hexes || {}),
            [colorKey]: colorData.hex,
          },
        };
      }
      return pr;
    });
    setPrinterProfiles(updatedPrinters);
    persistSiteState(updatedPalettes, updatedPrinters);
    showToast(`Cor "${colorData.name}" atualizada com sucesso!`);
  };

  // Ficha Handlers
  const handleCreateReference = () => {
    if (!fichasLoaded) {
      showToast('Aguarde o carregamento da biblioteca para criar uma referência.', 'info');
      return;
    }
    if (!workspaceRef.current.createReferenceId) {
      dispatchFicha({ type: 'started', draft: createReferenceDraft() });
    }
    setActiveTab('create-reference');
  };

  const handleNavigate = (tab: ActiveTab) => {
    if (tab === 'create-reference') handleCreateReference();
    else { if (tab === 'cartelas') setSelectedPaletteId(null); setActiveTab(tab); }
    if (tab === 'chat') {
      setIsChatExpanded(false);
      setUnreadChatCount(0);
    }
  };

  const createRouteStarted = useRef(false);
  useEffect(() => {
    if (activeTab !== 'create-reference') { createRouteStarted.current = false; return; }
    if (fichasLoaded && !workspaceRef.current.createReferenceId && !createRouteStarted.current) {
      createRouteStarted.current = true;
      dispatchFicha({ type: 'started', draft: createReferenceDraft() });
    }
  }, [activeTab, fichasLoaded]);

  // Library uploads and imports use the same complete-group persistence as the editor.
  const draftForFicha = (ficha: FichaState): ReferenceDraft => {
    const workspace = workspaceRef.current;
    const saved = workspace.entries.find(f => f.id === ficha.id);
    const groups = groupFichasByReference(workspace.entries);
    const matchingCode = groups.find(g => normalizeReferenceCode(g.code) === normalizeReferenceCode(ficha.code));
    const id = ficha.referenceId || (saved && getFichaReferenceId(saved))
      || matchingCode?.id || getFichaReferenceId(ficha);
    const cached = workspace.drafts[id];
    const group = groups.find(g => g.id === id);
    const members = cached?.fichas || group?.fichas || [];
    const working = members.find(f => f.id === ficha.id);
    const changes = saved && working ? Object.fromEntries(Object.entries(ficha).filter(([key, value]) =>
      JSON.stringify(value) !== JSON.stringify(saved[key as keyof FichaState]))) : ficha;
    const updated = { ...(working || ficha), ...changes, referenceId: id } as FichaState;
    const next = members.some(f => f.id === ficha.id)
      ? members.map(f => f.id === ficha.id ? updated : f) : [...members, updated];
    return { id, code: updated.code, selectedFichaId: cached?.selectedFichaId || ficha.id,
      fichas: next.map(f => f.code === updated.code && f.referenceId === id
        ? f : { ...f, code: updated.code, referenceId: id }) };
  };

  const persistReferenceInLibrary = async (sent: ReferenceDraft): Promise<FichaState[]> => {
    if (!fichasLoaded) throw new Error('Aguarde o carregamento da biblioteca antes de salvar.');
    const code = sent.fichas[0]?.code.trim();
    if (!code) throw new Error('Informe o código da referência antes de salvar.');
    const conflict = workspaceRef.current.entries.some(f =>
      getFichaReferenceId(f) !== sent.id && normalizeReferenceCode(f.code) === normalizeReferenceCode(code));
    if (conflict) throw new Error('A referência ' + code + ' já existe. Abra esse grupo pela Biblioteca para adicionar fichas.');
    if (pendingReferenceMutations.current.has(sent.id)) throw new Error('Aguarde a atualização em andamento desta referência.');
    const previous = workspaceRef.current.drafts[sent.id];
    pendingReferenceMutations.current.add(sent.id);
    fichaMutationRevision.current++;
    dispatchFicha({ type: 'staged', draft: sent });
    try {
      const now = new Date().toISOString();
      const savedIds = new Set(workspaceRef.current.entries.map(f => f.id));
      let nextOrder = Math.max(0, ...workspaceRef.current.entries.map(f => (f.displayOrder ?? 0) + 1));
      const entries = sent.fichas.map((f, index) => ({
        id: f.id, createdAt: f.createdAt || now, updatedAt: now,
        state: { ...f, code, referenceId: sent.id, displayOrder: savedIds.has(f.id) ? f.displayOrder ?? index : nextOrder++ },
      }));
      const response = await fetch('/api/fichas', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries }),
      });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.entries) || data.entries.length !== entries.length) {
        if (response.status === 401) setIsAdminModalOpen(true);
        throw new Error(response.status === 401
          ? 'Libere a edição para salvar esta referência no banco compartilhado.'
          : data.message || 'Não foi possível salvar a referência.');
      }
      const saved = data.entries.map(normalizeFichaEntry).filter((f: FichaState | null): f is FichaState => Boolean(f));
      if (saved.length !== entries.length) throw new Error('Resposta inválida ao salvar a referência.');
      dispatchFicha({ type: 'saved', sent, entries: saved });
      return saved;
    } catch (error) {
      dispatchFicha({ type: 'save-failed', sent, previous });
      throw error;
    } finally {
      pendingReferenceMutations.current.delete(sent.id);
      fichaMutationRevision.current++;
    }
  };

  // Every reference save (editor, thumbnail, import and new combination) uses both destinations.
  const persistReference = async (sent: ReferenceDraft): Promise<FichaState[]> => {
    if (!fichasLoaded) throw new Error('Aguarde o carregamento da biblioteca antes de salvar.');
    const code = sent.fichas[0]?.code.trim();
    if (!code) throw new Error('Informe o código da referência antes de salvar.');
    if (!isAdminUnlocked) {
      setIsAdminModalOpen(true);
      throw new Error('Libere a edição para salvar esta referência no banco compartilhado.');
    }
    if (folderSaveOperations.current.has(sent.id) || pendingReferenceMutations.current.has(sent.id)) {
      throw new Error('Aguarde o salvamento em andamento desta referência.');
    }
    const conflict = workspaceRef.current.entries.some(f =>
      getFichaReferenceId(f) !== sent.id && normalizeReferenceCode(f.code) === normalizeReferenceCode(code));
    if (conflict) throw new Error('A referência ' + code + ' já existe. Abra esse grupo pela Biblioteca para adicionar fichas.');

    folderSaveOperations.current.add(sent.id);
    setFolderSaveIds([...folderSaveOperations.current]);
    try {
      let copyTicket: FichaCopyTicket | undefined;
      const result = await saveReferenceWithFolder({
        prepareFolder: fichaFolder.prepare,
        saveLibrary: async () => {
          const entries = await persistReferenceInLibrary(sent);
          copyTicket = beginCopyNotice(sent.id, entries[0].code, entries);
          return entries;
        },
        filenameFor: generateReferenceAiFilename,
        exportAi: entries => exportReferenceAi(entries, activePrinter.name),
        writeFolder: async (handle, filename, blob) => {
          if (!copyTicket || !isCurrentCopy(copyTicket)) {
            throw new Error('A referência foi atualizada durante a exportação. Use “Gravar cópia” para salvar a versão atual.');
          }
          await writeFichaToFolder(handle, filename, blob);
        },
      });
      if (copyTicket) finishCopyNotice(copyTicket, result.copy);
      return result.entries;
    } finally {
      folderSaveOperations.current.delete(sent.id);
      setFolderSaveIds([...folderSaveOperations.current]);
    }
  };

  const handleSaveFicha = async (ficha: FichaState): Promise<FichaSaveFeedback> => {
    const sent = draftForFicha(ficha);
    const wasCreating = workspaceRef.current.createReferenceId === sent.id;
    await persistReference(sent);
    if (wasCreating && workspaceRef.current.createReferenceId === sent.id) {
      const focus = activeTabRef.current === 'create-reference';
      dispatchFicha({ type: 'created', referenceId: sent.id, focus });
      if (focus) setActiveTab('ficha');
    }
    const notice = copyNoticesRef.current[sent.id];
    return {
      message: notice?.copy.status === 'saved'
        ? `Referência ${notice.code} salva na Biblioteca e na pasta selecionada como ${notice.copy.filename}.`
        : `Referência ${sent.code} salva na Biblioteca. A cópia na pasta está pendente; use “Gravar cópia”.`,
      type: notice?.copy.status === 'saved' ? 'success' : 'info',
    };
  };

  const handleConnectFichaFolder = async () => {
    const handle = await fichaFolder.connect();
    if (handle) {
      clearCompletedCopyNotices();
      showToast(`Pasta selecionada: ${handle.name}. Use Salvar para gravar a referência nos dois locais.`, 'success');
    }
  };

  const handleForgetFichaFolder = async () => {
    await fichaFolder.forget();
    clearCompletedCopyNotices();
  };

  const handleRetryFichaCopy = async (referenceId: string) => {
    if (folderSaveOperations.current.has(referenceId) || pendingReferenceMutations.current.has(referenceId)) return;
    const previous = copyNoticesRef.current[referenceId];
    if (!previous) return;
    folderSaveOperations.current.add(referenceId);
    setFolderSaveIds([...folderSaveOperations.current]);
    let copyTicket: FichaCopyTicket = { referenceId, token: previous.token };
    try {
      // Ask for permission while the retry click is active, before fetching the current saved revision.
      const prepared = await fichaFolder.prepare();
      if (!prepared.handle) {
        finishCopyNotice(copyTicket, { status: 'pending', reason: prepared.reason });
        return;
      }
      const response = await fetch('/api/fichas', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.entries)) throw new Error('Não foi possível conferir a versão atual da referência. Tente novamente.');
      const entries = data.entries.map(normalizeFichaEntry).filter((entry: FichaState | null): entry is FichaState => Boolean(entry));
      const group = groupFichasByReference(entries).find(value => value.id === referenceId);
      if (!group) {
        removeCopyNotice(referenceId, copyTicket.token);
        showToast('Esta referência não está mais na Biblioteca.', 'info');
        return;
      }
      copyTicket = beginCopyNotice(referenceId, group.code, group.fichas);
      const copy = await copySavedReferenceToFolder(group.fichas, prepared, {
        filenameFor: generateReferenceAiFilename,
        exportAi: saved => exportReferenceAi(saved, activePrinter.name),
        writeFolder: async (handle, filename, blob) => {
          if (!isCurrentCopy(copyTicket)) {
            throw new Error('A referência foi atualizada durante a exportação. Use “Gravar cópia” novamente.');
          }
          await writeFichaToFolder(handle, filename, blob);
        },
      });
      const reportedCopy: FichaCopyResult = finishCopyNotice(copyTicket, copy)?.copy ?? {
        status: 'pending', reason: 'A referência mudou durante a gravação. Confira a versão atual na Biblioteca.',
      };
      showToast(reportedCopy.status === 'saved' ? `${reportedCopy.filename} gravado na pasta selecionada.`
        : `Biblioteca preservada. Cópia pendente: ${reportedCopy.reason}`, reportedCopy.status === 'saved' ? 'success' : 'info');
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Não foi possível gravar a cópia na pasta.';
      finishCopyNotice(copyTicket, { status: 'pending', reason });
      showToast(reason, 'error');
    } finally {
      folderSaveOperations.current.delete(referenceId);
      setFolderSaveIds([...folderSaveOperations.current]);
    }
  };

  const handleImportIllustratorFicha = async (file: File) => {
    const requestedNavigation = navigationRevision.current;
    try {
      const text = await file.text();
      const { ficha, missingColors } = parseIllustratorFicha(text, palettes);
      ficha.displayOrder = Math.max(0, ...workspaceRef.current.entries.map(f => (f.displayOrder ?? 0) + 1));
      const saved = await persistReference(draftForFicha(ficha));
      const imported = saved.find(f => f.id === ficha.id);
      if (imported && requestedNavigation === navigationRevision.current) {
        dispatchFicha({ type: 'opened', ficha: imported });
        setActiveTab('ficha');
      }
      showToast(missingColors
        ? 'Ficha importada. ' + missingColors + ' cores não foram encontradas no catálogo atual; confira as referências.'
        : 'Ficha ' + ficha.code + ' importada com ' + ficha.colors.length + ' cores.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Não foi possível importar a ficha.', 'error');
    }
  };

  const handleDeleteFicha = async (requestedId: string) => {
    const workspace = workspaceRef.current;
    const target = [...workspace.entries, ...Object.values(workspace.drafts).flatMap(d => d.fichas)]
      .find(f => f.id === requestedId || f.libraryId === requestedId);
    if (!target) return;
    const id = target.id;
    const referenceId = getFichaReferenceId(target);
    if (pendingReferenceMutations.current.has(referenceId) || folderSaveOperations.current.has(referenceId)) throw new Error('Aguarde a atualização em andamento desta referência antes de excluir.');
    const editorTab = activeTabRef.current;
    const wasLast = workspace.drafts[referenceId]?.fichas.length === 1;
    pendingReferenceMutations.current.add(referenceId);
    fichaMutationRevision.current++;
    try {
      if (workspace.entries.some(f => f.id === id)) {
        const response = await fetch('/api/fichas?id=' + encodeURIComponent(id), { method: 'DELETE' });
        const data = await response.json();
        if (!response.ok || !data.ok) {
          if (response.status === 401) setIsAdminModalOpen(true);
          throw new Error(response.status === 401 ? 'Libere a edição para excluir esta ficha.' : 'Não foi possível excluir a ficha.');
        }
      }
      dispatchFicha({ type: 'deleted', ids: [id] });
      const notice = copyNoticesRef.current[referenceId];
      if (notice) {
        const remaining = workspace.entries.filter(f => getFichaReferenceId(f) === referenceId && f.id !== id);
        if (remaining.length) beginCopyNotice(referenceId, remaining[0].code, remaining,
          'A referência foi alterada. Grave novamente a cópia com as fichas restantes.');
        else removeCopyNotice(referenceId, notice.token);
      }
      const openId = activeTabRef.current === 'create-reference'
        ? workspaceRef.current.createReferenceId : workspaceRef.current.editReferenceId;
      if (wasLast && (editorTab === 'ficha' || editorTab === 'create-reference')
        && activeTabRef.current === editorTab && (!openId || openId === referenceId)) setActiveTab('ficha-library');
      showToast('Ficha técnica excluída com sucesso.');
    } finally {
      pendingReferenceMutations.current.delete(referenceId);
      fichaMutationRevision.current++;
    }
  };

  const handleNewFicha = () => {
    if (!referenceDraft) return;
    dispatchFicha({ type: 'added', referenceId: referenceDraft.id, source: 'first',
      id: createFichaId(), createdAt: new Date().toISOString() });
    showToast('Nova ficha criada com os dados da primeira ficha desta referência.');
  };

  const handleDuplicateCombination = () => {
    if (!referenceDraft) return;
    dispatchFicha({ type: 'added', referenceId: referenceDraft.id, source: 'selected',
      id: createFichaId(), createdAt: new Date().toISOString() });
    showToast('Nova combinação adicionada à mesma referência.');
  };

  const handleUpdateFicha = (ficha: FichaState) => {
    if (referenceDraft) dispatchFicha({ type: 'updated', referenceId: referenceDraft.id, ficha });
  };

  const handleToggleSublimation = () => {
    if (!currentFicha) return;
    const type = currentFicha.type === 'sublimation' ? 'silk' : 'sublimation';
    const process = type === 'sublimation' ? 'SUBLIMAÇÃO' : 'SILK';
    handleUpdateFicha({ ...currentFicha, type, process });
    showToast('Processo alterado para ' + process + '!');
  };

  const handleOpenFichaFromLibrary = (ficha: FichaState) => {
    dispatchFicha({ type: 'opened', ficha });
    setActiveTab('ficha');
  };

  useEffect(() => {
    function openLinkedFicha() {
      const tab = activeTabRef.current;
      const id = new URLSearchParams(window.location.search).get('ficha');
      if (!id || (tab !== 'ficha' && tab !== 'industrial-fichas')) {
        openedFichaLink.current = null;
        return;
      }
      const key = tab + ':' + id;
      if (openedFichaLink.current === key || (tab === 'ficha' && !fichasLoaded)) return;
      openedFichaLink.current = key;
      if (tab === 'industrial-fichas' && /^industrial-[a-z0-9-]{4,64}$/i.test(id)) {
        setIndustrialOpenRequest({ id });
      } else if (tab === 'ficha') {
        const ficha = fichas.find((entry) => entry.id === id);
        if (ficha) dispatchFicha({ type: 'opened', ficha });
        else showToast('Esta ficha não está mais disponível na Biblioteca.', 'info');
      }
    }
    openLinkedFicha();
    window.addEventListener('popstate', openLinkedFicha);
    return () => window.removeEventListener('popstate', openLinkedFicha);
  }, [activeTab, activeTabRef, fichasLoaded, fichas, showToast]);

  const handleSelectFicha = (ficha: FichaState) => {
    if (referenceDraft) dispatchFicha({ type: 'selected', referenceId: referenceDraft.id, fichaId: ficha.id });
  };

  const handleDuplicateFichaFromLibrary = async (ficha: FichaState, keepRef?: boolean) => {
    if (keepRef) {
      const base = draftForFicha(ficha);
      const copy = structuredClone(base.fichas.find(f => f.id === ficha.id) || ficha);
      delete copy.libraryId;
      delete copy.updatedAt;
      copy.id = createFichaId();
      copy.createdAt = new Date().toISOString();
      copy.referenceId = base.id;
      copy.displayOrder = Math.max(base.fichas.length, ...base.fichas.map(f => (f.displayOrder ?? 0) + 1));
      copy.combination = (ficha.combination || 'Combinação') + ' (Cópia ' + (base.fichas.length + 1) + ')';
      await persistReference({ ...base, fichas: [...base.fichas, copy] });
    } else {
      const base = ficha.code || 'REF';
      const existing = new Set(workspaceRef.current.entries.map(f => normalizeReferenceCode(f.code)));
      let code = base + ' (Cópia)';
      let number = 2;
      while (existing.has(normalizeReferenceCode(code))) code = base + ' (Cópia ' + number++ + ')';
      await persistReference(createReferenceDraft([ficha], code));
    }
    showToast(keepRef ? 'Combinação duplicada na Ref ' + ficha.code + '!' : 'Ficha duplicada com sucesso!');
  };

  const handleAddFichaToRef = async (reference: string, type: 'silk' | 'sublimation') => {
    const requestedNavigation = navigationRevision.current;
    const groups = groupFichasByReference(workspaceRef.current.entries);
    const group = groups.find(g => g.id === reference)
      || groups.find(g => normalizeReferenceCode(g.code) === normalizeReferenceCode(reference));
    if (!group) throw new Error('Abra uma referência da biblioteca para adicionar uma ficha.');
    const base = workspaceRef.current.drafts[group.id] || { ...group, selectedFichaId: group.fichas[0].id };
    const ficha = structuredClone(base.fichas[0]);
    delete ficha.libraryId;
    delete ficha.updatedAt;
    ficha.id = createFichaId();
    ficha.referenceId = base.id;
    ficha.createdAt = new Date().toISOString();
    ficha.displayOrder = Math.max(base.fichas.length, ...base.fichas.map(f => (f.displayOrder ?? 0) + 1));
    ficha.type = type;
    ficha.process = type === 'sublimation' ? 'SUBLIMAÇÃO' : 'SILK';
    const saved = await persistReference({ ...base, fichas: [...base.fichas, ficha] });
    const added = saved.find(f => f.id === ficha.id);
    if (added && requestedNavigation === navigationRevision.current) {
      dispatchFicha({ type: 'opened', ficha: added });
      setActiveTab('ficha');
    }
    showToast('Nova ficha adicionada à Ref ' + group.code + '.');
  };

  // The identifier starts an independent reference, retaining its color/detail workflow.
  const handleSendColorsToFicha = (colors: FichaColor[], imageData: string | null) => {
    const draft = createReferenceDraft();
    draft.fichas[0] = { ...draft.fichas[0], placement: 'FRENTE', combination: '',
      observations: '', colors: structuredClone(colors), closeupImageData: imageData, images: [] };
    dispatchFicha({ type: 'started', draft });
    setActiveTab('create-reference');
  };

  const handleReorderFichas = async (orderedFichas: FichaState[]) => {
    const ids = orderedFichas.map(f => f.id);
    const references = new Set(orderedFichas.map(getFichaReferenceId));
    if ([...references].some(id => pendingReferenceMutations.current.has(id) || folderSaveOperations.current.has(id))) {
      throw new Error('Aguarde a atualização em andamento antes de reorganizar a biblioteca.');
    }
    references.forEach(id => pendingReferenceMutations.current.add(id));
    fichaMutationRevision.current++;
    try {
      const response = await fetch('/api/fichas', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order: ids }),
      });
      if (!response.ok) {
        if (response.status === 401) setIsAdminModalOpen(true);
        throw new Error('Não foi possível salvar a nova ordem das fichas.');
      }
      dispatchFicha({ type: 'reordered', ids });
      showToast('Nova ordem das fichas salva para todos os computadores.');
    } finally {
      references.forEach(id => pendingReferenceMutations.current.delete(id));
      fichaMutationRevision.current++;
    }
  };

  const saveChatProfileLocally = (profile: ChatUserProfile) => {
    setChatUserProfile(profile);
    setChatProfileReady(true);
    try {
      localStorage.setItem(CHAT_PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // The profile remains available during this browser session.
    }
  };

  const registerChatProfile = async (profile: ChatUserProfile, avatarKey?: string) => {
    const response = await fetch('/api/chat/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profileId: profile.id,
        profileToken: profile.token,
        name: profile.name,
        sector: profile.sector,
        ...(avatarKey !== undefined ? { avatarKey } : {}),
      }),
    });
    const data = await response.json();
    return { response, data };
  };

  const handleUpdateChatProfile = async (
    update: Partial<ChatUserProfile>,
    avatarFile?: File | null
  ) => {
    const useGuestProfile = update.isGuest === true;
    let nextProfile: ChatUserProfile = {
      ...chatUserProfile,
      ...update,
      name: String(update.name ?? chatUserProfile.name).trim(),
      sector: String(update.sector ?? chatUserProfile.sector).trim(),
      avatar: useGuestProfile ? '' : String(update.avatar ?? chatUserProfile.avatar ?? ''),
      isGuest: useGuestProfile,
    };
    if (!nextProfile.id || !nextProfile.token) {
      nextProfile = { ...nextProfile, ...createChatCredentials() };
    }
    if (nextProfile.name.length < 2 || nextProfile.sector.length < 2) {
      throw new Error('Informe seu nome e setor para usar o chat.');
    }

    let registered = await registerChatProfile(nextProfile, useGuestProfile ? '' : undefined);
    if (registered.response.status === 403) {
      nextProfile = { ...nextProfile, ...createChatCredentials(), avatar: '' };
      registered = await registerChatProfile(nextProfile);
    }
    if (!registered.response.ok || !registered.data.profile) {
      throw new Error('Não foi possível salvar o perfil do chat.');
    }

    let avatarUrl = registered.data.profile.avatarUrl || nextProfile.avatar || '';
    if (avatarFile) {
      const form = new FormData();
      form.append('profileId', nextProfile.id || '');
      form.append('profileToken', nextProfile.token || '');
      form.append('kind', 'avatar');
      form.append('file', avatarFile);
      const uploadResponse = await fetch('/api/chat/upload', { method: 'POST', body: form });
      const uploadData = await uploadResponse.json();
      if (!uploadResponse.ok || !uploadData.file?.key) {
        throw new Error('Não foi possível carregar a foto do perfil.');
      }
      const updated = await registerChatProfile(nextProfile, uploadData.file.key);
      if (!updated.response.ok || !updated.data.profile) {
        throw new Error('Não foi possível associar a foto ao perfil.');
      }
      avatarUrl = updated.data.profile.avatarUrl || uploadData.file.url || '';
    }

    const savedProfile = {
      ...nextProfile,
      name: registered.data.profile.name || nextProfile.name,
      sector: registered.data.profile.sector || nextProfile.sector,
      avatar: avatarUrl,
      isGuest: useGuestProfile,
    };
    saveChatProfileLocally(savedProfile);
  };

  const handleUploadChatFile = async (file: File) => {
    if (
      !chatUserProfile.id ||
      !chatUserProfile.token ||
      chatUserProfile.name.trim().length < 2
    ) {
      throw new Error('Configure seu nome e setor antes de anexar arquivos.');
    }
    const form = new FormData();
    form.append('profileId', chatUserProfile.id);
    form.append('profileToken', chatUserProfile.token);
    form.append('kind', 'attachment');
    form.append('file', file);
    const response = await fetch('/api/chat/upload', { method: 'POST', body: form });
    const data = await response.json();
    if (!response.ok || !data.file) {
      throw new Error(
        data.code === 'file_too_large'
          ? 'O arquivo excede o limite de 10 MB.'
          : 'Não foi possível carregar o anexo.'
      );
    }
    return {
      id: String(data.file.key),
      key: String(data.file.key),
      name: String(data.file.fileName || file.name),
      size: Number(data.file.size) || file.size,
      type: String(data.file.mimeType || file.type),
      url: String(data.file.url || ''),
    };
  };

  // Send chat messages through the shared authenticated channel.
  const handleSendChatMessage = async (text: string, attachments: any[] = []) => {
    if (!chatUserProfile.id || !chatUserProfile.token || chatUserProfile.name.trim().length < 2) {
      throw new Error('Configure seu nome e setor para enviar mensagens.');
    }
    const res = await fetch('/api/chat/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profileId: chatUserProfile.id,
        profileToken: chatUserProfile.token,
        clientNonce: crypto.randomUUID(),
        body: text,
        attachmentKeys: attachments
          .map(attachment => attachment?.key)
          .filter((key): key is string => typeof key === 'string'),
      }),
    });
    const data = await res.json();
    const message = normalizeChatMessage(data.message);
    if (res.ok && message) {
      setChatMessages(prev =>
        prev.some(existing => existing.id === message.id) ? prev : [...prev, message]
      );
    } else {
      throw new Error(data.code || 'Falha ao enviar mensagem');
    }
  };

  const folderPanel = (
    <FichaFolderPanel
      ready={fichaFolder.ready}
      supported={fichaFolder.supported}
      reason={fichaFolder.reason}
      directoryName={fichaFolder.directoryName}
      warning={fichaFolder.warning}
      error={fichaFolder.error}
      busy={folderSaveIds.length > 0 || fichaFolder.status === 'connecting' || fichaFolder.status === 'checking'}
      notices={Object.values(copyNotices).filter(notice => activeTab === 'ficha-library' || notice.referenceId === activeReferenceId).reverse()}
      onConnect={() => void handleConnectFichaFolder()}
      onForget={() => void handleForgetFichaFolder()}
      onRetry={id => void handleRetryFichaCopy(id)}
    />
  );

  return (
    <>
    {showIntro && <AlphaCartelasIntro onComplete={completeIntro} />}
    <div id="app-controls" data-page={activeTab} inert={showIntro} className="h-dvh overflow-hidden flex flex-col bg-[#F7F9F8] dark:bg-[#101010] text-zinc-900 dark:text-zinc-100 transition-colors">
      {activeTab === 'home' && <HomeScene />}
      {/* Top Navbar */}
      <Navbar
        activePrinterId={activePrinterId}
        printerProfiles={printerProfiles}
        onSelectPrinter={handleSelectPrinter}
        onOpenNewPrinterModal={() => setIsNewPrinterModalOpen(true)}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
        isAdminUnlocked={isAdminUnlocked}
        onToggleAdminLock={handleToggleAdminLock}
        unreadChatCount={unreadChatCount}
        isChatExpanded={isChatExpanded}
        onToggleChatExpand={() => {
          setIsChatExpanded(prev => {
            if (!prev) setUnreadChatCount(0);
            return !prev;
          });
        }}
        onOpenGlobalSearch={() => setIsGlobalSearchOpen(true)}
        isMobileMenuOpen={isMobileMenuOpen}
        onToggleMobileMenu={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        onGoHome={() => {
          setActiveTab('home');
          setIsMobileMenuOpen(false);
        }}
      />

      {/* Main Layout: Sidebar + Viewport */}
      <div className="flex-1 min-h-0 flex flex-row">
        {/* Sidebar Navigation */}
        <SidebarNav
          activeTab={activeTab}
          onSelectTab={handleNavigate}
          unreadChatCount={unreadChatCount}
          fichasCount={referenceGroups.length}
          colorsCount={totalColorsCount}
          isMobileMenuOpen={isMobileMenuOpen}
          onCloseMobileMenu={() => setIsMobileMenuOpen(false)}
        />

        {/* Content Viewport */}
        <main
          className={`flex-1 min-w-0 max-w-full overflow-y-auto no-scrollbar ${
            activeTab === 'cartelas' || activeTab === 'site-colors'
              ? 'h-[calc(100dvh-4rem)] overflow-hidden flex flex-col p-2.5 sm:p-3 lg:p-3.5'
              : ['aviamentos', 'downloads', 'ficha-library', 'identifier', 'industrial-fichas', 'access-admin'].includes(activeTab)
              ? 'h-[calc(100dvh-4rem)] overflow-y-auto no-scrollbar p-0'
              : activeTab === 'tendencias' || activeTab === 'prompts'
              ? 'h-[calc(100dvh-4rem)] overflow-hidden flex flex-col p-0'
              : activeTab === 'home'
              ? 'h-[calc(100dvh-4rem)] overflow-y-auto no-scrollbar flex flex-col p-0'
              : activeTab === 'chat'
              ? 'h-[calc(100dvh-4rem)] overflow-y-auto no-scrollbar flex flex-col items-center justify-center p-3 sm:p-4 lg:p-6'
              : 'h-[calc(100dvh-4rem)] overflow-y-auto no-scrollbar p-4 sm:p-6 lg:p-8'
          }`}
        >
          {activeTab === 'access-admin' && <Suspense fallback={<p role="status" className="p-6 text-sm text-zinc-500">Carregando administração…</p>}><DeviceAccessPanel canEdit={isAdminUnlocked} currentDeviceId={currentDeviceId} onRequestUnlock={() => setIsAdminModalOpen(true)} onAuthExpired={handleAccessAdminExpired} /></Suspense>}
          {activeTab === 'aviamentos' && <Suspense fallback={<p role="status" className="p-6 text-sm text-zinc-500">Carregando aviamentos…</p>}><AviamentosView canEdit={isAdminUnlocked} onEditRestored={() => setIsAdminUnlocked(true)} notify={showToast} /></Suspense>}
          <IndustrialFichasView
            isActive={activeTab === 'industrial-fichas'}
            openRequest={industrialOpenRequest}
            onSaved={() => setIndustrialLibraryRevision(value => value + 1)}
            onOpenLibrary={() => setActiveTab('ficha-library')}
            isAdminUnlocked={isAdminUnlocked}
            onRequestAdminUnlock={() => setIsAdminModalOpen(true)}
            onShowToast={showToast}
          />
          {(activeTab === 'tendencias' || activeTab === 'prompts') && <Suspense fallback={<p role="status" className="p-6 text-sm text-zinc-500">Carregando…</p>}>
            {activeTab === 'tendencias' && <div className="alpha-flux-module flex-1 overflow-y-auto min-h-0"><TendenciasModule isAdminUnlocked={isAdminUnlocked} onRequestAdminUnlock={() => setIsAdminModalOpen(true)} onShowToast={showToast} onVoltarAoKanban={() => setActiveTab('cartelas')} /></div>}
            {activeTab === 'prompts' && <PromptsView isAdminUnlocked={isAdminUnlocked} onRequestAdminUnlock={(expired) => { if (expired) setIsAdminUnlocked(false); setIsAdminModalOpen(true); }} isDarkMode={isDarkMode} onSetDarkMode={setIsDarkMode} />}
          </Suspense>}
          {activeTab === 'home' && (
            <HomeView
              palettes={palettes}
              fichas={fichas}
              activePrinter={activePrinter}
              printerOverrides={activeOverrides}
              onNavigate={handleNavigate}
              onOpenPaletteDetail={id => {
                setSelectedPaletteId(id);
                setActiveTab('cartelas');
              }}
              onOpenFicha={handleOpenFichaFromLibrary}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'cartelas' && (
            <CartelasView
              palettes={palettes}
              selectedPaletteId={selectedPaletteId}
              onSelectPalette={setSelectedPaletteId}
              printerOverrides={activeOverrides}
              activePrinterName={activePrinter.name}
              activePrinterId={activePrinterId}
              isAdminUnlocked={isAdminUnlocked}
              onRequestAdminUnlock={() => setIsAdminModalOpen(true)}
              onOpenNewPaletteModal={() => setIsNewPaletteModalOpen(true)}
              onOpenEditColorModal={data => setEditColorModalData({ ...data, isOpen: true })}
              onAddColorToPalette={handleAddColorToPalette}
              onDeleteColorFromPalette={handleDeleteColorFromPalette}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'site-colors' && (
            <CoresWebView
              palettes={palettes}
              printerOverrides={activeOverrides}
              activePrinterName={activePrinter.name}
              activePrinterId={activePrinterId}
              onShowToast={showToast}
              onOpenPaletteDetail={id => {
                setSelectedPaletteId(id);
                setActiveTab('cartelas');
              }}
            />
          )}

          {activeTab === 'downloads' && <DownloadsView
            isAdminUnlocked={isAdminUnlocked}
            onRequestAdminUnlock={() => setIsAdminModalOpen(true)}
            onShowToast={showToast}
          />}

          {activeTab === 'identifier' && (
            <ColorIdentifierView
              palettes={palettes}
              printerOverrides={activeOverrides}
              realPrinterOverrides={realPrinterOverrides}
              activePrinterName={activePrinter.name}
              activePrinterId={activePrinterId}
              onSendToFicha={handleSendColorsToFicha}
              onShowToast={showToast}
            />
          )}

          {['ficha', 'create-reference', 'ficha-library'].includes(activeTab) && fichasLoadError && (
            <p role="alert" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">{fichasLoadError}</p>
          )}

          {(activeTab === 'ficha' || activeTab === 'create-reference') && currentFicha && referenceDraft && (
            <FichaEditorView
              key={referenceDraft.id}
              mode={activeTab === 'create-reference' ? 'create' : 'edit'}
              onGoToLibrary={() => setActiveTab('ficha-library')}
              currentFicha={currentFicha}
              siblingFichas={siblingFichas}
              currentFichaIndex={currentFichaIndex}
              onSelectSiblingFicha={idx => {
                if (siblingFichas[idx]) handleSelectFicha(siblingFichas[idx]);
              }}
              allFichas={siblingFichas}
              onSelectFicha={handleSelectFicha}
              onUpdateFicha={handleUpdateFicha}
              onSaveFicha={handleSaveFicha}
              folderPanel={folderPanel}
              onDeleteFicha={handleDeleteFicha}
              onNewFicha={handleNewFicha}
              onDuplicateCombination={handleDuplicateCombination}
              onToggleSublimation={handleToggleSublimation}
              palettes={palettes}
              printerOverrides={activeOverrides}
              activePrinterName={activePrinter.name}
              activePrinterId={activePrinterId}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'create-reference' && !currentFicha && <p role="status" className="p-8 text-sm text-zinc-500">Carregando nova referência...</p>}
          {activeTab === 'ficha' && !currentFicha && (
            <section className="rounded-2xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900">
              <h1 className="text-xl font-bold">Editar ficha</h1>
              <p className="mt-3 text-sm text-zinc-500">Abra uma referência da Biblioteca para editar as fichas desse grupo.</p>
              <button type="button" onClick={() => setActiveTab('ficha-library')} className="mt-5 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-white">Abrir Biblioteca</button>
            </section>
          )}

          {activeTab === 'ficha-library' && (
            <FichaLibraryView
              fichas={fichas}
              onOpenFicha={handleOpenFichaFromLibrary}
              onDuplicateFicha={handleDuplicateFichaFromLibrary}
              onDeleteFicha={handleDeleteFicha}
              onReorderFichas={handleReorderFichas}
              onNewFicha={handleCreateReference}
              onAddFichaToRef={handleAddFichaToRef}
              onSaveFicha={handleSaveFicha}
              folderPanel={folderPanel}
              onImportIllustratorFicha={handleImportIllustratorFicha}
              industrialLibrary={<IndustrialFichaLibrary refreshKey={industrialLibraryRevision} onOpen={id => { setIndustrialOpenRequest({ id }); setActiveTab('industrial-fichas'); }} />}
              activePrinterName={activePrinter.name}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'chat' && (
            <ChatView
              messages={chatMessages}
              userProfile={chatUserProfile}
              profileReady={chatProfileReady}
              onSendMessage={handleSendChatMessage}
              onUploadFile={handleUploadChatFile}
              onUpdateProfile={handleUpdateChatProfile}
              onShowToast={showToast}
            />
          )}
        </main>
      </div>

      {activeTab !== 'chat' && (
        <ExpandableChatWidget
          isOpen={isChatExpanded}
          onToggle={() => {
            setIsChatExpanded(true);
            setUnreadChatCount(0);
          }}
          onMinimize={() => setIsChatExpanded(false)}
          onClose={() => setIsChatExpanded(false)}
          onOpenFullScreen={() => {
            setIsChatExpanded(false);
            setUnreadChatCount(0);
            setActiveTab('chat');
          }}
          messages={chatMessages}
          userProfile={chatUserProfile}
          profileReady={chatProfileReady}
          onSendMessage={handleSendChatMessage}
          onUploadFile={handleUploadChatFile}
          onUpdateProfile={handleUpdateChatProfile}
          onShowToast={showToast}
          unreadCount={unreadChatCount}
        />
      )}

      {/* Global Modals */}
      <EditColorModal
        isOpen={Boolean(editColorModalData?.isOpen)}
        onClose={() => setEditColorModalData(null)}
        onSave={handleSaveColorEdit}
        initialData={editColorModalData ?? undefined}
        canEdit={isAdminUnlocked}
        onRequestEdit={() => setIsAdminModalOpen(true)}
      />

      <AdminPasswordModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        onSuccess={handleAdminAuthSuccess}
      />

      <NewPaletteModal
        isOpen={isNewPaletteModalOpen}
        onClose={() => setIsNewPaletteModalOpen(false)}
        onSave={handleCreateNewPalette}
        printerName={activePrinter.name}
      />

      <NewPrinterModal
        isOpen={isNewPrinterModalOpen}
        onClose={() => setIsNewPrinterModalOpen(false)}
        onSave={handleCreateNewPrinter}
      />

      <GlobalSearchModal
        isOpen={isGlobalSearchOpen}
        onClose={() => setIsGlobalSearchOpen(false)}
        palettes={palettes}
        fichas={fichas}
        printerOverrides={activeOverrides}
        activePrinterId={activePrinterId}
        onOpenPalette={id => {
          setSelectedPaletteId(id);
          setActiveTab('cartelas');
        }}
        onOpenFicha={handleOpenFichaFromLibrary}
        onCopyHex={hex => {
          navigator.clipboard.writeText(hex);
          showToast(`HEX ${hex} copiado!`);
        }}
      />

      <DownloadAppModal
        isOpen={isDownloadModalOpen && !showIntro}
        onClose={() => { setIsDownloadModalOpen(false); if (window.location.pathname === '/instalar') setActiveTab('home'); }}
        fichas={fichas}
      />

      {/* Toast Notification Container */}
      <ToastContainer
        toasts={toasts}
        onDismiss={id => setToasts(prev => prev.filter(t => t.id !== id))}
      />
    </div>
    </>
  );
}
