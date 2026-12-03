/**
 * Type definitions for ALPHA CARTELAS
 */

export type Season = 'all' | 'summer' | 'winter';

export interface ColorProfileValues {
  hex: string;
  rgb: { r: number; g: number; b: number };
  pantone?: string;
}

export interface ColorSample {
  sampleId?: string;
  name: string;
  reference: string;
  hex?: string;
  status: string;
  notes: string;
  linha1?: string;
  linha2?: string;
  fio?: string;
  c?: string;
  profiles: {
    digital: ColorProfileValues;
    real: ColorProfileValues;
  };
  digitalHex?: string;
  realHex?: string;
  // Numeric index access for backwards-compatible tuple indexing:
  [index: number]: any;
}

export type PaletteColorItem =
  | ColorSample
  | [name: string, reference: string, hex: string, status: string, notes: string, realHex?: string];

export type PaletteItem = PaletteColorItem;

export interface Palette {
  id: string;
  title: string;
  season: 'summer' | 'winter';
  seasonLabel: string;
  printer: string;
  sequence: number;
  sourceRow?: string;
  sourceIndex?: number;
  custom?: boolean;
  items: PaletteColorItem[];
}

export interface PrinterProfile {
  id: string;
  name: string;
  hexes?: Record<string, string>;
  overrides?: Record<string, string>;
}

export interface FichaColor {
  name: string;
  reference: string;
  hex: string;
  paletteId?: string;
  itemIndex?: number;
  complement?: string;
  pantone?: string;
  paletteTitle?: string;
  query?: string;
  tela?: number;
}

export interface FichaState {
  id: string;
  libraryId?: string;
  referenceId?: string;
  type?: 'silk' | 'sublimation';
  pantonesEnabled?: boolean;
  process?: string;
  jobLine?: string;
  fabric?: string;
  designer?: string;
  patternMaker?: string;
  code: string;
  placement: string;
  price?: string;
  combination?: string;
  background?: string;
  observations?: string;
  grade?: string;
  machine?: string;
  point?: string;
  angle?: string;
  lines?: string;
  supplier?: string;
  production?: string;
  printerId?: string;
  imageData?: string | null;
  closeupImageData?: string | null;
  images?: string[];
  sublimationGallery?: string[];
  colors: FichaColor[];
  createdAt?: string;
  updatedAt?: string;
  displayOrder?: number;
}

export interface ChatAttachment {
  id: string;
  key?: string;
  name: string;
  size: number;
  type: string;
  url: string;
}

export interface ChatMessage {
  id: string;
  senderId?: string;
  sender: string;
  sector: string;
  avatar?: string;
  text: string;
  timestamp: string;
  attachments?: ChatAttachment[];
}

export interface ChatProfile {
  id?: string;
  token?: string;
  name: string;
  sector: string;
  avatar?: string;
  isGuest?: boolean;
}

export type ChatUserProfile = ChatProfile;

export interface ColorMatch {
  name: string;
  reference: string;
  hex: string;
  paletteTitle: string;
  paletteId?: string;
  similarity: number;
  distance: number;
}

export interface SiteStateData {
  palettes: Palette[];
  printerProfiles: PrinterProfile[];
  colorsWeb?: any[];
  chatHistory?: ChatMessage[];
  lastSaved?: string;
}

export interface CustomDecorItem {
  id: string;
  name: string;
  filename: string;
  src?: string;
  alt: string;
  xPercent: number; // 0 to 100
  yPercent: number; // 0 to 100
  widthPx: number;  // 40 to 500
  rotationDeg: number; // -180 to 180
  opacity: number; // 0.1 to 1.0
  isFlipped?: boolean;
  zIndex?: number;
  visible?: boolean;
}
