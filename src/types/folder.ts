export type FolderStyle = 'win11' | 'win10' | 'macos';
export type FolderFinish = 'gloss' | 'matte' | 'flat';
export type StudioTab = 'color' | 'icon' | 'cover' | 'sticker';
export type AppView = 'changer' | 'thispc' | 'studio' | 'explorer' | 'library' | 'guide';

export interface FolderColorConfig {
  hex: string;
  tabHex?: string; // optional override; otherwise auto-computed
  useGradient: boolean;
  gradientEndHex: string;
  gradientAngle: number; // degrees
  finish: FolderFinish;
  style: FolderStyle;
}

export interface FolderIconBadgeConfig {
  id: string;
  scale: number; // 0.4 to 1.25
  offsetX: number; // -35 to 35 (% of folder width)
  offsetY: number; // -30 to 30
  color: string; // override badge color or 'default'
  showBackdrop: boolean;
  backdropColor: string;
}

export interface FolderCoverConfig {
  presetId?: string;
  customDataUrl?: string;
  name: string;
  zoom: number; // 1.0 to 2.5
  panX: number; // -50 to 50
  panY: number; // -50 to 50
  opacity: number; // 0.2 to 1.0
  keepColoredTab: boolean;
  showFrontRim: boolean;
}

export interface FolderStickerConfig {
  emoji: string;
  scale: number; // 0.4 to 1.4
  offsetX: number; // -35 to 35
  offsetY: number; // -30 to 30
  rotation: number; // -45 to 45 deg
  shadow: boolean;
  showCircleBackdrop: boolean;
  circleColor: string;
}

export interface FolderDesign {
  color: FolderColorConfig;
  iconBadge: FolderIconBadgeConfig | null;
  cover: FolderCoverConfig | null;
  sticker: FolderStickerConfig | null;
}

export interface VirtualFolder {
  id: string;
  name: string;
  path: string;
  category: 'Personal' | 'Work' | 'Media' | 'Priority' | 'Archive' | 'Custom';
  itemCount: number;
  updatedAt: string;
  design: FolderDesign;
  inQueue: boolean;
  keepIconInFolder: boolean;
  applyToSubfolders: boolean;
}

export interface ColorPreset {
  id: string;
  name: string;
  hex: string;
  gradientEndHex?: string;
  collection: 'Classic' | 'Priority' | 'Pastel' | 'Nordic' | 'Vivid' | 'Dark';
  description?: string;
}

export type IconCollection = 'Everyday' | 'Priority' | 'Work & Office' | 'Media & Fun' | 'Symbols';

export interface IconBadgeDef {
  id: string;
  name: string;
  collection: IconCollection;
  defaultColor: string;
  keywords: string[];
}

export type CoverCollection = 'Travel & Places' | 'Abstract Waves' | 'Nature' | 'Minimal';

export interface CoverPresetDef {
  id: string;
  name: string;
  collection: CoverCollection;
  defaultTabHex: string;
  keywords: string[];
}

export type StickerCollection =
  | 'Smileys & Emotion'
  | 'Priority & Badges'
  | 'Work & Finance'
  | 'Travel & Places'
  | 'Media & Tech'
  | 'Nature & Animals'
  | 'Hearts & Marks';

export interface StickerDef {
  emoji: string;
  name: string;
  collection: StickerCollection;
  keywords: string[];
}

export interface SavedPreset {
  id: string;
  name: string;
  createdAt: string;
  design: FolderDesign;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'info' | 'warning';
}
