import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ReferenceItem, SectorConfig, SectorId } from '../types';
import { StylistAvatar } from './StylistAvatar';
import { getCardFlatLayImage } from '../utils/flatLayUtils';
import { resolveCoordenadoColor, getContrastTextColor } from '../utils/coordenadoUtils';
import {
  Settings,
  ArrowRightLeft,
  Search,
  X,
  Shirt,
  FileSearch,
  MessageSquareMore,
  History,
  Siren,
  Heart,
  FileText,
  Download,
  Printer,
  Eye,
} from 'lucide-react';

interface KanbanCardProps {
  item: ReferenceItem;
  isSelected: boolean;
  isDragging?: boolean;
  sectors?: SectorConfig[];
  allItems?: ReferenceItem[];
  onSelect: (item: ReferenceItem) => void;
  onOpenActions: (item: ReferenceItem, event: React.MouseEvent) => void;
  onOpenFicha?: (item: ReferenceItem, action?: 'view' | 'download' | 'print') => void;
  onEditFicha?: (item: ReferenceItem) => void;
  onOpenFichaCompleta?: (item: ReferenceItem, action?: 'view' | 'download' | 'print') => void;
  onOpenComentarios: (item: ReferenceItem) => void;
  onOpenHistorico: (item: ReferenceItem) => void;
  onOpenContratempo?: (item: ReferenceItem) => void;
  onOpenAvatarCustomizer: (stylistName: string) => void;
  onToggleFavorite?: (item: ReferenceItem) => void;
  onNextStep?: (item: ReferenceItem) => void;
  onMoveSector?: (item: ReferenceItem, newSector: SectorId) => void;
  compactMode?: boolean;
  onDragStart?: (item: ReferenceItem, e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
}

export const KanbanCard: React.FC<KanbanCardProps> = ({
  item,
  isSelected,
  isDragging = false,
  sectors = [],
  allItems = [],
  onSelect,
  onOpenActions,
  onOpenFicha,
  onEditFicha,
  onOpenFichaCompleta,
  onOpenComentarios,
  onOpenHistorico,
  onOpenContratempo,
  onOpenAvatarCustomizer,
  onToggleFavorite,
  onNextStep,
  onMoveSector,
  compactMode = true,
  onDragStart,
  onDragEnd,
}) => {
  // Alerta status: fica vermelho somente quando a peça estiver atrasada ou com alerta ativo
  const isDelayed =
    Boolean(item.alerta) ||
    (item.contratempos && item.contratempos.some((c) => !c.resolvido)) ||
    item.currentStatus === 'PARADO';

  // Resolução da Cor do Coordenado e cálculo automático de contraste para a aba
  const coordColor = resolveCoordenadoColor(item.coordenado, item.coordenadoColor);
  const contrastColor = getContrastTextColor(coordColor);

  // Obter foto flat lay em fundo branco prioritária (frente > costas > detalhe > limpa sem modelo)
  // Se não houver flat lay disponível, retorna null (nunca exibe modelo/criança)
  const cardFlatLayImage = getCardFlatLayImage(item);
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => setImageFailed(false), [cardFlatLayImage]);

  // Menu Popover Flutuante de Movimentação Rápida (Renderizado via Portal fora dos limites do card)
  const [isMoveMenuOpen, setIsMoveMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuCoords, setMenuCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Menu Popover Flutuante da Ficha Técnica (Visualizar, Baixar PDF, Imprimir)
  const [isFichaMenuOpen, setIsFichaMenuOpen] = useState(false);
  const [fichaMenuCoords, setFichaMenuCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const fichaButtonRef = useRef<HTMLButtonElement>(null);
  const fichaMenuRef = useRef<HTMLDivElement>(null);

  // Auto-foco no campo de busca ao abrir o popover de mover
  useEffect(() => {
    if (isMoveMenuOpen) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isMoveMenuOpen]);

  // Fechar menus deste card quando outro menu for aberto no Kanban
  useEffect(() => {
    const handleCloseOthers = (e: Event) => {
      const customEvent = e as CustomEvent<{ cardId: string }>;
      if (customEvent.detail?.cardId !== item.id) {
        setIsMoveMenuOpen(false);
        setIsFichaMenuOpen(false);
      }
    };
    window.addEventListener('alphaflux-close-card-menus', handleCloseOthers);
    return () => {
      window.removeEventListener('alphaflux-close-card-menus', handleCloseOthers);
    };
  }, [item.id]);

  // Fechar menus ao clicar fora, ao pressionar ESC, ou ao redimensionar/rolar
  useEffect(() => {
    if (!isMoveMenuOpen && !isFichaMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        isMoveMenuOpen &&
        menuRef.current &&
        !menuRef.current.contains(target) &&
        buttonRef.current &&
        !buttonRef.current.contains(target)
      ) {
        setIsMoveMenuOpen(false);
      }

      if (
        isFichaMenuOpen &&
        fichaMenuRef.current &&
        !fichaMenuRef.current.contains(target) &&
        fichaButtonRef.current &&
        !fichaButtonRef.current.contains(target)
      ) {
        setIsFichaMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMoveMenuOpen(false);
        setIsFichaMenuOpen(false);
      }
    };

    const handleScrollOrResize = (e: Event) => {
      // Se a rolagem ocorreu dentro do próprio popover, não fecha
      if (
        (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) ||
        (fichaMenuRef.current && e.target instanceof Node && fichaMenuRef.current.contains(e.target))
      ) {
        return;
      }
      setIsMoveMenuOpen(false);
      setIsFichaMenuOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [isMoveMenuOpen, isFichaMenuOpen]);

  // Abrir / Fechar menu da Ficha
  const handleToggleFichaMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isFichaMenuOpen) {
      setIsFichaMenuOpen(false);
      return;
    }

    setIsMoveMenuOpen(false);

    // Fechar outros menus abertos no sistema
    window.dispatchEvent(
      new CustomEvent('alphaflux-close-card-menus', { detail: { cardId: item.id } })
    );

    if (fichaButtonRef.current) {
      const rect = fichaButtonRef.current.getBoundingClientRect();
      const menuWidth = 205;
      const menuHeight = 150;

      let top = rect.bottom + 6;
      if (top + menuHeight > window.innerHeight - 10) {
        top = Math.max(10, rect.top - menuHeight - 6);
      }

      let left = rect.right - menuWidth;
      if (left < 10) {
        left = Math.max(10, rect.left - 10);
      }
      if (left + menuWidth > window.innerWidth - 10) {
        left = window.innerWidth - menuWidth - 10;
      }

      setFichaMenuCoords({ top, left });
      setIsFichaMenuOpen(true);
    }
  };

  // Abrir / Fechar menu de Mover Card
  const handleToggleMoveMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isMoveMenuOpen) {
      setIsMoveMenuOpen(false);
      return;
    }

    setIsFichaMenuOpen(false);

    // Fechar outros menus abertos no sistema
    window.dispatchEvent(
      new CustomEvent('alphaflux-close-card-menus', { detail: { cardId: item.id } })
    );

    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const menuWidth = 248; // Largura: 220 a 260 px
      const menuHeight = 360; // Altura máxima

      let top = rect.bottom + 6;
      if (top + menuHeight > window.innerHeight - 10) {
        top = Math.max(10, rect.top - menuHeight - 6);
      }

      let left = rect.right - menuWidth;
      if (left < 10) {
        left = Math.max(10, rect.left - 10);
      }
      if (left + menuWidth > window.innerWidth - 10) {
        left = window.innerWidth - menuWidth - 10;
      }

      setMenuCoords({ top, left });
      setSearchQuery('');
      setIsMoveMenuOpen(true);
    }
  };

  // Filtragem dinâmica de colunas (busca em tempo real, sem distinção de acentos/maiúsculas)
  const cleanTerm = searchQuery
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const availableSectors = (sectors && sectors.length > 0 ? sectors : []).slice().sort((a, b) => a.order - b.order);

  const filteredSectors = availableSectors.filter((sec) => {
    if (!cleanTerm) return true;
    const secName = sec.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return secName.includes(cleanTerm);
  });

  // Movimentar card imediatamente para a coluna selecionada
  const handleSelectSector = (targetSectorId: SectorId) => {
    if (targetSectorId === item.currentSector) return;
    setIsMoveMenuOpen(false);
    if (onMoveSector) {
      onMoveSector(item, targetSectorId);
    }
  };

  return (
    <>
      <div
        id={`card-${item.id}`}
        draggable={true}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', item.id);
          e.dataTransfer.effectAllowed = 'move';
          if (onDragStart) {
            onDragStart(item, e);
          }
        }}
        onDragEnd={(e) => {
          if (onDragEnd) {
            onDragEnd(e);
          }
        }}
        onClick={() => onSelect(item)}
        className={`
          relative select-none rounded-2xl text-left overflow-hidden flex flex-col justify-between
          w-[115px] h-[215px] min-w-[115px] max-w-[115px] min-h-[215px] max-h-[215px] box-border p-1.5
          bg-white dark:bg-[#1C2024] transition-all duration-200 ease-out outline-none focus:outline-none focus-visible:outline-none ring-0 focus:ring-0
          ${
            isDragging
              ? 'opacity-70 scale-[1.02] border border-slate-300 dark:border-[#3A424A] shadow-md z-50 cursor-grabbing'
              : isSelected
              ? 'border border-slate-300 dark:border-[#3A424A] shadow-[0_4px_14px_rgba(0,0,0,0.08)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.4)] -translate-y-0.5'
              : 'border border-slate-200/75 dark:border-[#2D3339] hover:border-slate-300/80 dark:hover:border-[#3A424A] shadow-[0_1px_3px_rgba(0,0,0,0.03)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.25)] hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] dark:hover:shadow-[0_4px_16px_rgba(0,0,0,0.35)] hover:-translate-y-0.5'
          }
          cursor-grab active:cursor-grabbing
        `}
      >
        {/* 1. CANTO SUPERIOR ESQUERDO: Aba estrutural com a Cor do Coordenado (sem tesoura) */}
        <div
          className="absolute top-0 left-0 w-[19px] h-[17px] rounded-tl-2xl rounded-br-lg flex items-center justify-center z-20 pointer-events-none shadow-2xs transition-colors"
          style={{ backgroundColor: coordColor }}
          title={`Coordenado: ${item.coordenado || 'Geral'}`}
        >
          {/* Símbolo gráfico minimalista da aba do Coordenado */}
          <span
            className="w-1.5 h-1.5 rounded-full opacity-80 shadow-xs"
            style={{ backgroundColor: contrastColor }}
          />
        </div>

        {/* 2 & 3. CABEÇALHO COM BOTÕES SUPERIORES */}
        <div className="w-full flex items-start justify-between pl-[19px] pr-0.5 pt-0 pb-1 z-10">
          {/* Informações da peça: Coordenado, Referência (forte), Mapa */}
          <div className="flex flex-col min-w-0 flex-1 leading-none overflow-hidden pr-1">
            {/* COORDENADO */}
            <div className="flex items-center gap-0.5 overflow-hidden">
              <span
                className="w-1 h-1 rounded-full shrink-0 shadow-2xs"
                style={{ backgroundColor: coordColor }}
              />
              <span
                className="text-[5.5px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tight truncate block"
                title={`COORDENADO - ${item.coordenado || 'GERAL'}`}
              >
                COORDENADO - {item.coordenado || 'GERAL'}
              </span>
            </div>

            {/* REFERÊNCIA (Texto visualmente mais forte do cabeçalho) */}
            <span
              className="text-[9.5px] font-black text-slate-950 dark:text-slate-100 tracking-tight leading-tight truncate block my-0.5"
              title={item.item ? `${item.item} - ${item.ref}` : item.ref}
            >
              {item.item ? `${item.item} - ` : ''}
              {item.ref}
            </span>

            {/* MAPA */}
            <span
              className="text-[5.5px] font-medium text-slate-400 dark:text-slate-500 uppercase tracking-tight truncate block"
              title={`MAPA - ${item.mapa || 'JANEIRO'}`}
            >
              MAPA - {item.mapa || 'JANEIRO'}
            </span>
          </div>

          {/* 3. BOTÕES SUPERIORES: 
              - Botão 1 (indicado): MOVER CARD para outra coluna (Atalho de movimentação rápida com menu "Mover para...")
              - Botão 2: MENU DA FICHA (Visualizar ficha completa, Baixar PDF, Imprimir ficha)
          */}
          <div className="flex items-center gap-1 shrink-0 pt-0.5">
            {/* 1. BOTÃO INDICADO NA IMAGEM = MOVER CARD (Exclusivamente para mover para outra coluna) */}
            <button
              ref={buttonRef}
              type="button"
              draggable={false}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={handleToggleMoveMenu}
              className={`w-4 h-4 rounded-full bg-white dark:bg-[#1C2024] hover:bg-slate-100 dark:hover:bg-[#2A3036] border ${
                isMoveMenuOpen
                  ? 'border-orange-500 text-orange-600 dark:text-orange-400 scale-105 shadow-xs'
                  : 'border-slate-200/80 dark:border-[#2D3339] text-orange-500'
              } flex items-center justify-center cursor-pointer shadow-2xs transition-all hover:scale-110 active:scale-90`}
              title="Mover para outra coluna"
              aria-label="Mover para outra coluna"
            >
              <ArrowRightLeft className="w-2.5 h-2.5 stroke-[2.4]" />
            </button>

            {/* 2. OUTRO BOTÃO SUPERIOR = MENU DA FICHA (Visualizar ficha completa, Baixar PDF, Imprimir) */}
            <button
              ref={fichaButtonRef}
              type="button"
              draggable={false}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={handleToggleFichaMenu}
              className={`w-4 h-4 rounded-full bg-white dark:bg-[#1C2024] hover:bg-slate-100 dark:hover:bg-[#2A3036] border ${
                isFichaMenuOpen
                  ? 'border-orange-500 text-orange-600 dark:text-orange-400 scale-105 shadow-xs'
                  : 'border-slate-200/80 dark:border-[#2D3339] text-orange-500'
              } flex items-center justify-center cursor-pointer shadow-2xs transition-all hover:scale-110 active:scale-90`}
              title="Visualizar, Baixar PDF ou Imprimir Ficha"
              aria-label="Menu da Ficha"
            >
              <FileText className="w-2.5 h-2.5 stroke-[2.4]" />
            </button>
          </div>
        </div>

        {/* 4. ÁREA DA FOTO (Exclusivamente Flat Lay em fundo branco, sem crianças/modelos) */}
        <div
          draggable={false}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onOpenActions(item, e);
          }}
          className="relative w-full flex-1 rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/70 cursor-pointer group/img min-h-[120px] flex items-center justify-center outline-none ring-0 focus:outline-none focus:ring-0"
          title="Clique na foto para abrir detalhes e ações da peça"
        >
        {/* Imagem da Peça Flat Lay em Fundo Branco (sem modelo ou criança) */}
        {cardFlatLayImage && !imageFailed ? (
          <img
            src={cardFlatLayImage}
            alt={item.descComercial ? `${item.ref} - ${item.descComercial}` : item.ref}
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain object-center p-1 group-hover/img:scale-105 transition-transform duration-300 pointer-events-none select-none bg-white dark:bg-slate-900 outline-none ring-0 border-0"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="w-full h-full bg-slate-50 dark:bg-slate-900 flex flex-col items-center justify-center text-slate-400 p-2 text-center">
            <Shirt className="w-7 h-7 text-slate-300 dark:text-slate-600 mb-1" />
            <span className="text-[7px] text-slate-400 dark:text-slate-500 font-semibold uppercase tracking-wider">
              Sem Flat Lay
            </span>
            <span className="text-[6px] text-slate-400/80 dark:text-slate-600 mt-0.5">
              Fundo Branco
            </span>
          </div>
        )}

        {/* Selo NEW laranja no canto superior esquerdo quando nova */}
        {item.isNew && (
          <div className="absolute top-1 left-1 z-20 px-1 py-0.2 bg-orange-500 text-white text-[6.5px] font-black rounded-xs shadow-xs uppercase tracking-wider pointer-events-none">
            NEW
          </div>
        )}

        {/* Ícone do responsável/estilista no canto superior direito */}
        <div
          draggable={false}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onOpenAvatarCustomizer(item.estilista || 'Sem estilista');
          }}
          className="absolute top-1 right-1 z-20 cursor-pointer hover:scale-110 transition-transform"
          title={`Responsável: ${item.estilista || 'Estilista'} (Clique para personalizar)`}
        >
          <StylistAvatar name={item.estilista || 'Sem estilista'} size="sm" />
        </div>

        {/* Indicador de fotos adicionais (se houver mais de uma foto) */}
        {(item.images && item.images.length > 1) && (
          <div className="absolute bottom-1 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 pointer-events-none px-1.5 py-0.5 rounded-full bg-slate-900/40 backdrop-blur-xs">
            <span className="w-1 h-1 rounded-full bg-orange-500 shadow-xs" />
            <span className="w-1 h-1 rounded-full bg-white/90 shadow-xs" />
          </div>
        )}

        {/* Botão de favorito no canto inferior direito */}
        <button
          type="button"
          draggable={false}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            if (onToggleFavorite) {
              onToggleFavorite(item);
            }
          }}
          className="absolute bottom-1 right-1 z-20 w-4 h-4 rounded-full bg-black/30 hover:bg-black/50 backdrop-blur-xs flex items-center justify-center transition-all cursor-pointer hover:scale-110 active:scale-95"
          title={item.favorito ? 'Remover dos Favoritos' : 'Marcar como Favorito'}
        >
          <Heart
            className={`w-2.5 h-2.5 transition-colors ${
              item.favorito
                ? 'text-rose-500 fill-rose-500'
                : 'text-white stroke-[2.2]'
            }`}
          />
        </button>
      </div>

      {/* 5. DIVISÃO INFERIOR: Linha horizontal fina separando foto da barra de funções */}
      <div className="w-full h-[1px] bg-slate-100 dark:bg-slate-700/60 my-1 shrink-0" />

      {/* 6. BARRA DE FUNÇÕES: Somente ícones com tooltips elegantes no hover */}
      <div className="w-full grid grid-cols-5 gap-0.5 z-20 shrink-0 mt-0.5">
        {/* 1. EDITAR FICHA - Ícone de camiseta */}
        <div className="relative flex justify-center group/btn">
          <button
            type="button"
            draggable={false}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (onEditFicha) {
                onEditFicha(item);
              } else if (onOpenFicha) {
                onOpenFicha(item);
              }
            }}
            className="w-full h-5.5 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-[#2A3036] text-slate-500 dark:text-[#B4BDC8] hover:text-orange-600 dark:hover:text-orange-400 transition-colors cursor-pointer"
            title="Editar Ficha"
            aria-label="Editar Ficha"
          >
            <Shirt className="w-3.5 h-3.5 stroke-[1.8] transition-colors" />
          </button>
          <span className="absolute -top-7 left-0 px-2 py-0.5 bg-slate-900/90 dark:bg-slate-950/95 backdrop-blur-md text-white text-[8px] font-medium rounded-full shadow-lg pointer-events-none opacity-0 group-hover/btn:opacity-100 transition-all duration-150 whitespace-nowrap z-40">
            Editar Ficha
          </span>
        </div>

        {/* 2. DETALHES - Ícone de documento com lupa */}
        <div className="relative flex justify-center group/btn">
          <button
            type="button"
            draggable={false}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenActions(item, e);
            }}
            className="w-full h-5.5 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-[#2A3036] text-slate-500 dark:text-[#B4BDC8] hover:text-orange-600 dark:hover:text-orange-400 transition-colors cursor-pointer"
            title="Detalhes"
            aria-label="Detalhes"
          >
            <FileSearch className="w-3.5 h-3.5 stroke-[1.8] transition-colors" />
          </button>
          <span className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-slate-900/90 dark:bg-slate-950/95 backdrop-blur-md text-white text-[8px] font-medium rounded-full shadow-lg pointer-events-none opacity-0 group-hover/btn:opacity-100 transition-all duration-150 whitespace-nowrap z-40">
            Detalhes
          </span>
        </div>

        {/* 3. COMENTE - Ícone de balão com três pontos */}
        <div className="relative flex justify-center group/btn">
          <button
            type="button"
            draggable={false}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenComentarios(item);
            }}
            className="w-full h-5.5 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-[#2A3036] text-slate-500 dark:text-[#B4BDC8] hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors cursor-pointer"
            title="Comente"
            aria-label="Comente"
          >
            <MessageSquareMore className="w-3.5 h-3.5 stroke-[1.8] transition-colors" />
          </button>
          <span className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-slate-900/90 dark:bg-slate-950/95 backdrop-blur-md text-white text-[8px] font-medium rounded-full shadow-lg pointer-events-none opacity-0 group-hover/btn:opacity-100 transition-all duration-150 whitespace-nowrap z-40">
            Comente
          </span>
        </div>

        {/* 4. HISTÓRICO - Ícone de seta circular/relógio */}
        <div className="relative flex justify-center group/btn">
          <button
            type="button"
            draggable={false}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenHistorico(item);
            }}
            className="w-full h-5.5 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-[#2A3036] text-slate-500 dark:text-[#B4BDC8] hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
            title="Histórico"
            aria-label="Histórico"
          >
            <History className="w-3.5 h-3.5 stroke-[1.8] transition-colors" />
          </button>
          <span className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-slate-900/90 dark:bg-slate-950/95 backdrop-blur-md text-white text-[8px] font-medium rounded-full shadow-lg pointer-events-none opacity-0 group-hover/btn:opacity-100 transition-all duration-150 whitespace-nowrap z-40">
            Histórico
          </span>
        </div>

        {/* 5. ALERTA - Ícone de sirene */}
        <div className="relative flex justify-center group/btn">
          <button
            type="button"
            draggable={false}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (onOpenContratempo) {
                onOpenContratempo(item);
              } else {
                onOpenActions(item, e);
              }
            }}
            className="w-full h-5.5 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-[#2A3036] transition-colors cursor-pointer"
            title="Alerta"
            aria-label="Alerta"
          >
            <Siren
              className={`w-3.5 h-3.5 stroke-[1.8] transition-colors ${
                isDelayed
                  ? 'text-rose-600 animate-pulse'
                  : 'text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'
              }`}
            />
          </button>
          <span
            className={`absolute -top-7 right-0 px-2 py-0.5 text-white text-[8px] font-medium rounded-full shadow-lg pointer-events-none opacity-0 group-hover/btn:opacity-100 transition-all duration-150 whitespace-nowrap z-40 ${
              isDelayed ? 'bg-rose-600' : 'bg-slate-900/90 dark:bg-slate-950/95 backdrop-blur-md'
            }`}
          >
            Alerta
          </span>
        </div>
      </div>
    </div>

    {/* Popover Flutuante do Menu da Ficha (Visualizar, Baixar PDF, Imprimir) */}
    {isFichaMenuOpen &&
      typeof document !== 'undefined' &&
      createPortal(
        <div
          ref={fichaMenuRef}
          id={`ficha-menu-${item.id}`}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: `${fichaMenuCoords.top}px`,
            left: `${fichaMenuCoords.left}px`,
            width: '210px',
            zIndex: 99999,
          }}
          className="rounded-2xl p-2 text-slate-800 dark:text-[#F5F7FA] select-none animate-in fade-in zoom-in-95 duration-150 soft-ui-popover flex flex-col gap-1"
        >
          {/* Cabeçalho do Menu da Ficha */}
          <div className="flex items-center justify-between px-2 py-1 pb-1.5 border-b border-slate-200/60 dark:border-[#2D3339]">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="w-5 h-5 rounded-lg bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                <FileText className="w-3 h-3 stroke-[2.4]" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-slate-900 dark:text-[#F5F7FA] block leading-tight">
                  Ficha da Peça
                </span>
                <span className="text-[10px] text-slate-500 dark:text-[#B4BDC8] truncate block leading-tight">
                  Ref: <strong className="text-orange-600 dark:text-orange-400 font-bold">{item.ref}</strong>
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsFichaMenuOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:text-[#B4BDC8] dark:hover:text-[#F5F7FA] hover:bg-slate-100 dark:hover:bg-[#2A3036] transition-colors cursor-pointer"
              title="Fechar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Opções do Menu da Ficha */}
          <div className="pt-1 flex flex-col gap-0.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsFichaMenuOpen(false);
                if (onOpenFichaCompleta) {
                  onOpenFichaCompleta(item, 'view');
                } else if (onOpenFicha) {
                  onOpenFicha(item, 'view');
                }
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl hover:bg-orange-50/80 dark:hover:bg-[#2A3036] text-xs font-semibold text-slate-700 dark:text-[#B4BDC8] hover:text-orange-600 dark:hover:text-orange-400 transition-colors text-left cursor-pointer group apple-press"
            >
              <Eye className="w-3.5 h-3.5 text-orange-500 shrink-0 group-hover:scale-110 transition-transform" />
              <span>Visualizar ficha completa</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsFichaMenuOpen(false);
                if (onOpenFichaCompleta) {
                  onOpenFichaCompleta(item, 'download');
                } else if (onOpenFicha) {
                  onOpenFicha(item, 'download');
                }
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl hover:bg-orange-50/80 dark:hover:bg-[#2A3036] text-xs font-semibold text-slate-700 dark:text-[#B4BDC8] hover:text-orange-600 dark:hover:text-orange-400 transition-colors text-left cursor-pointer group apple-press"
            >
              <Download className="w-3.5 h-3.5 text-emerald-500 shrink-0 group-hover:scale-110 transition-transform" />
              <span>Baixar ficha em PDF</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsFichaMenuOpen(false);
                if (onOpenFichaCompleta) {
                  onOpenFichaCompleta(item, 'print');
                } else if (onOpenFicha) {
                  onOpenFicha(item, 'print');
                }
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl hover:bg-orange-50/80 dark:hover:bg-[#2A3036] text-xs font-semibold text-slate-700 dark:text-[#B4BDC8] hover:text-orange-600 dark:hover:text-orange-400 transition-colors text-left cursor-pointer group apple-press"
            >
              <Printer className="w-3.5 h-3.5 text-blue-500 shrink-0 group-hover:scale-110 transition-transform" />
              <span>Imprimir ficha</span>
            </button>
          </div>
        </div>,
        document.querySelector('.alpha-flux-portal') || document.body
      )}

    {/* Popover Flutuante de Movimentação Rápida (Renderizado no document.querySelector('.alpha-flux-portal') || document.body via Portal) */}
    {isMoveMenuOpen &&
      typeof document !== 'undefined' &&
      createPortal(
        <div
          ref={menuRef}
          id={`move-menu-${item.id}`}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: `${menuCoords.top}px`,
            left: `${menuCoords.left}px`,
            width: '248px',
            maxHeight: '380px',
            zIndex: 99999,
          }}
          className="rounded-2xl p-2.5 text-slate-800 dark:text-[#F5F7FA] select-none animate-in fade-in zoom-in-95 duration-150 soft-ui-popover flex flex-col"
        >
          {/* Cabeçalho do Popover: Mover para... e Identificação */}
          <div className="flex items-center justify-between pb-2 border-b border-slate-200/60 dark:border-[#2D3339]">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="w-5 h-5 rounded-lg bg-orange-500 flex items-center justify-center text-white shrink-0 shadow-2xs">
                <ArrowRightLeft className="w-3 h-3 stroke-[2.2]" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-slate-900 dark:text-[#F5F7FA] block leading-tight">
                  Mover para...
                </span>
                <span className="text-[10px] text-slate-500 dark:text-[#B4BDC8] truncate block leading-tight">
                  Ref: <strong className="text-orange-600 dark:text-orange-400 font-bold">{item.ref}</strong>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsMoveMenuOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:text-[#B4BDC8] dark:hover:text-[#F5F7FA] hover:bg-slate-100 dark:hover:bg-[#2A3036] transition-colors cursor-pointer"
              title="Fechar (ESC)"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Campo de Busca de Coluna/Setor */}
          <div className="relative my-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar coluna/setor..."
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-100/90 dark:bg-[#23282D] border border-slate-200/70 dark:border-[#2D3339] rounded-xl text-slate-800 dark:text-[#F5F7FA] placeholder-slate-400 dark:placeholder-[#7F8A96] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500/60 transition-all font-normal"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-[#F5F7FA]"
                title="Limpar busca"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Lista Dinâmica de Colunas / Setores */}
          <div className="flex-1 overflow-y-auto max-h-[220px] space-y-1 pr-0.5 custom-scrollbar">
            {filteredSectors.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 dark:text-[#7F8A96]">
                Nenhum setor encontrado
              </div>
            ) : (
              filteredSectors.map((sec) => {
                const isCurrent = sec.id === item.currentSector;
                const count = allItems ? allItems.filter((it) => it.currentSector === sec.id).length : 0;

                if (isCurrent) {
                  return (
                    <div
                      key={sec.id}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-orange-50/70 dark:bg-[#23282D] border border-orange-200/60 dark:border-orange-800/60 text-xs select-none cursor-default"
                      title="O card já está nesta coluna"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-orange-600 dark:text-orange-400 font-bold text-xs shrink-0 leading-none">
                          ✓
                        </span>
                        <span
                          className="w-2 h-2 rounded-full shrink-0 ring-1 ring-black/10"
                          style={{ backgroundColor: sec.color || '#f97316' }}
                        />
                        <span className="font-bold text-[11.5px] text-slate-900 dark:text-[#F5F7FA] truncate uppercase">
                          {sec.name} <span className="font-normal text-orange-600 dark:text-orange-400 lowercase">— atual</span>
                        </span>
                      </div>
                    </div>
                  );
                }

                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectSector(sec.id);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl hover:bg-orange-50/80 dark:hover:bg-[#2A3036] text-slate-700 dark:text-[#B4BDC8] hover:text-orange-600 dark:hover:text-orange-400 transition-all text-xs text-left cursor-pointer group border border-transparent hover:border-orange-200/50 dark:hover:border-[#3A424A] apple-press"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0 group-hover:scale-125 transition-transform"
                        style={{ backgroundColor: sec.color || '#f97316' }}
                      />
                      <span className="font-semibold text-[11.5px] truncate uppercase">
                        {sec.name}
                      </span>
                    </div>
                    <span className="text-[10px] font-medium text-slate-400 dark:text-[#7F8A96] group-hover:text-orange-600 dark:group-hover:text-orange-400 shrink-0 ml-1">
                      {count} {count === 1 ? 'peça' : 'peças'}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* Rodapé do Popover */}
          <div className="pt-2 mt-1 border-t border-slate-200/60 dark:border-[#2D3339] flex items-center justify-between text-[10px] text-slate-400 dark:text-[#7F8A96] px-0.5">
            <span>{availableSectors.length} colunas</span>
            <span className="truncate">Arrastar também disponível</span>
          </div>
        </div>,
        document.querySelector('.alpha-flux-portal') || document.body
      )}
  </>
  );
};
