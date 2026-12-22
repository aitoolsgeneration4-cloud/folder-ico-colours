import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Download,
  Eye,
  FolderPlus,
  Heart,
  ImagePlus,
  Moon,
  Package,
  Redo2,
  RotateCcw,
  Search,
  Shuffle,
  Star,
  Sun,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  ALL_COLOR_PRESETS,
  CLASSIC_COLOR_PRESETS,
  COVER_PRESETS,
  DEFAULT_YELLOW_HEX,
  ICON_BADGES,
  STICKERS,
  makePlainDesign,
} from '../data/presets';
import {
  ColorPreset,
  CoverCollection,
  FolderDesign,
  FolderFinish,
  FolderStyle,
  IconCollection,
  StickerCollection,
  StudioTab,
  VirtualFolder,
} from '../types/folder';
import { hexToHsl, hslToHex, normalizeHex } from '../utils/colorMath';
import { CoverThumb } from './CoverThumb';
import { FolderCanvas } from './FolderCanvas';
import { IconPreviewMini } from './IconPreviewMini';

interface StudioViewProps {
  design: FolderDesign;
  onUpdateDesign: (updater: (prev: FolderDesign) => FolderDesign, recordHistory?: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  folders: VirtualFolder[];
  selectedFolderIds: string[];
  onSelectFolderIds: (ids: string[]) => void;
  onLoadFolderIntoStudio: (folder: VirtualFolder) => void;
  onAddFolder: (name: string, path: string) => void;
  onApplyToSelected: () => void;
  onRestoreSelectedDefault: () => void;
  onToggleFolderOption: (key: 'keepIconInFolder' | 'applyToSubfolders') => void;
  onFolderContextMenu: (e: React.MouseEvent, folder: VirtualFolder) => void;
  onSavePreset: (name: string) => void;
  customColors: string[];
  onAddCustomColor: (hex: string) => void;
  onRemoveCustomColor: (hex: string) => void;
  recentEmojis: string[];
  favoriteEmojis: string[];
  onToggleFavoriteEmoji: (emoji: string) => void;
  onRecordRecentEmoji: (emoji: string) => void;
  recentIconIds: string[];
  favoriteIconIds: string[];
  onToggleFavoriteIcon: (id: string) => void;
  onRecordRecentIcon: (id: string) => void;
  onExportIco: () => void;
  onExportPng: () => void;
  onExportBundleZip: () => void;
  onOpenGuide: () => void;
  activeTab: StudioTab;
  onChangeTab: (tab: StudioTab) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

const COLOR_COLLECTIONS: Array<'All' | ColorPreset['collection']> = [
  'All',
  'Classic',
  'Priority',
  'Pastel',
  'Nordic',
  'Vivid',
  'Dark',
];

const ICON_COLLECTIONS: Array<'All Collections' | IconCollection> = [
  'All Collections',
  'Everyday',
  'Priority',
  'Work & Office',
  'Media & Fun',
  'Symbols',
];

const COVER_COLLECTIONS: Array<'All Collections' | CoverCollection> = [
  'All Collections',
  'Abstract Waves',
  'Travel & Places',
  'Nature',
  'Minimal',
];

const STICKER_COLLECTIONS: Array<'All Collections' | StickerCollection> = [
  'All Collections',
  'Smileys & Emotion',
  'Priority & Badges',
  'Work & Finance',
  'Travel & Places',
  'Media & Tech',
  'Nature & Animals',
  'Hearts & Marks',
];

export function StudioView({
  design,
  onUpdateDesign,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  folders,
  selectedFolderIds,
  onSelectFolderIds,
  onLoadFolderIntoStudio,
  onAddFolder,
  onApplyToSelected,
  onRestoreSelectedDefault,
  onToggleFolderOption,
  onFolderContextMenu,
  onSavePreset,
  customColors,
  onAddCustomColor,
  onRemoveCustomColor,
  recentEmojis,
  favoriteEmojis,
  onToggleFavoriteEmoji,
  onRecordRecentEmoji,
  recentIconIds,
  favoriteIconIds,
  onToggleFavoriteIcon,
  onRecordRecentIcon,
  onExportIco,
  onExportPng,
  onExportBundleZip,
  onOpenGuide,
  activeTab,
  onChangeTab,
  darkMode,
  onToggleDarkMode,
}: StudioViewProps) {
  const [showBefore, setShowBefore] = useState(false);
  const [stageBg, setStageBg] = useState<'dots' | 'checker' | 'dark'>('dots');
  const [colorCollection, setColorCollection] = useState<'All' | ColorPreset['collection']>('All');
  const [hexDraft, setHexDraft] = useState(design.color.hex);
  useEffect(() => {
    setHexDraft(design.color.hex);
  }, [design.color.hex]);
  const [iconCollection, setIconCollection] = useState<'All Collections' | IconCollection>('All Collections');
  const [iconSearch, setIconSearch] = useState('');
  const [coverCollection, setCoverCollection] = useState<'All Collections' | CoverCollection>('All Collections');
  const [coverSearch, setCoverSearch] = useState('');
  const [stickerCollection, setStickerCollection] = useState<'All Collections' | StickerCollection>('All Collections');
  const [stickerSearch, setStickerSearch] = useState('');
  const [showAddFolderForm, setShowAddFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderPath, setNewFolderPath] = useState('');
  const [showPresetForm, setShowPresetForm] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [isDraggingCover, setIsDraggingCover] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const queuedFolders = useMemo(
    () => folders.filter((f) => f.inQueue || selectedFolderIds.includes(f.id)),
    [folders, selectedFolderIds]
  );

  const primarySelectedFolder = folders.find((f) => f.id === selectedFolderIds[0]) || null;

  const currentHsl = useMemo(() => hexToHsl(design.color.hex), [design.color.hex]);

  const filteredColors = useMemo(() => {
    if (colorCollection === 'All') return ALL_COLOR_PRESETS;
    return ALL_COLOR_PRESETS.filter((c) => c.collection === colorCollection);
  }, [colorCollection]);

  const filteredIcons = useMemo(() => {
    const q = iconSearch.trim().toLowerCase();
    return ICON_BADGES.filter((b) => {
      const matchCol = iconCollection === 'All Collections' || b.collection === iconCollection;
      const matchQ =
        !q || b.name.toLowerCase().includes(q) || b.keywords.some((k) => k.includes(q));
      return matchCol && matchQ;
    });
  }, [iconCollection, iconSearch]);

  const filteredCovers = useMemo(() => {
    const q = coverSearch.trim().toLowerCase();
    return COVER_PRESETS.filter((c) => {
      const matchCol = coverCollection === 'All Collections' || c.collection === coverCollection;
      const matchQ =
        !q || c.name.toLowerCase().includes(q) || c.keywords.some((k) => k.includes(q));
      return matchCol && matchQ;
    });
  }, [coverCollection, coverSearch]);

  const filteredStickers = useMemo(() => {
    const q = stickerSearch.trim().toLowerCase();
    return STICKERS.filter((s) => {
      const matchCol = stickerCollection === 'All Collections' || s.collection === stickerCollection;
      const matchQ =
        !q || s.name.toLowerCase().includes(q) || s.keywords.some((k) => k.includes(q));
      return matchCol && matchQ;
    });
  }, [stickerCollection, stickerSearch]);

  const plainCompareDesign = useMemo(
    () => ({
      ...makePlainDesign(DEFAULT_YELLOW_HEX, '#EAB308'),
      color: { ...makePlainDesign(DEFAULT_YELLOW_HEX, '#EAB308').color, style: design.color.style },
    }),
    [design.color.style]
  );

  const handleSelectColorPreset = (preset: ColorPreset) => {
    setHexDraft(preset.hex);
    onUpdateDesign((prev) => ({
      ...prev,
      color: {
        ...prev.color,
        hex: preset.hex,
        gradientEndHex: preset.gradientEndHex ?? preset.hex,
        tabHex: undefined,
      },
    }));
  };

  const handleRandomize = () => {
    const pick = ALL_COLOR_PRESETS[Math.floor(Math.random() * ALL_COLOR_PRESETS.length)];
    setHexDraft(pick.hex);
    onUpdateDesign((prev) => ({
      ...prev,
      color: {
        ...prev.color,
        hex: pick.hex,
        gradientEndHex: pick.gradientEndHex ?? pick.hex,
        tabHex: undefined,
      },
    }));
  };

  const handleCoverFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateDesign((prev) => ({
          ...prev,
          cover: {
            customDataUrl: reader.result as string,
            name: file.name.replace(/\.[^.]+$/, ''),
            zoom: 1,
            panX: 0,
            panY: 0,
            opacity: 1,
            keepColoredTab: true,
            showFrontRim: true,
          },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitNewFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newFolderName.trim();
    if (!cleanName) return;
    const path = newFolderPath.trim() || `C:\\FolderIco\\${cleanName}`;
    onAddFolder(cleanName, path);
    setNewFolderName('');
    setNewFolderPath('');
    setShowAddFolderForm(false);
  };

  const handleSubmitPreset = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = presetName.trim();
    if (!cleanName) return;
    onSavePreset(cleanName);
    setPresetName('');
    setShowPresetForm(false);
  };

  const handleSelectIcon = (badgeId: string) => {
    const def = ICON_BADGES.find((b) => b.id === badgeId);
    onRecordRecentIcon(badgeId);
    onUpdateDesign((prev) => ({
      ...prev,
      iconBadge: {
        id: badgeId,
        scale: prev.iconBadge?.scale ?? 0.78,
        offsetX: prev.iconBadge?.offsetX ?? 0,
        offsetY: prev.iconBadge?.offsetY ?? 6,
        color: prev.iconBadge?.color ?? '#FFFFFF',
        showBackdrop: prev.iconBadge?.showBackdrop ?? (badgeId === 'check' || badgeId === 'star-1' || badgeId === 'star-2' || badgeId === 'star-3'),
        backdropColor: def?.defaultColor ?? '#16A34A',
      },
    }));
  };

  const handleSelectSticker = (emoji: string) => {
    onRecordRecentEmoji(emoji);
    onUpdateDesign((prev) => ({
      ...prev,
      sticker: {
        emoji,
        scale: prev.sticker?.scale ?? 0.9,
        offsetX: prev.sticker?.offsetX ?? 0,
        offsetY: prev.sticker?.offsetY ?? 6,
        rotation: prev.sticker?.rotation ?? 0,
        shadow: prev.sticker?.shadow ?? true,
        showCircleBackdrop: prev.sticker?.showCircleBackdrop ?? false,
        circleColor: prev.sticker?.circleColor ?? '#FFFFFF',
      },
    }));
  };

  const desktopMenus: Array<{ id: string; label: string; items: Array<{ label: string; action: () => void }> }> = [
    {
      id: 'folder',
      label: 'Folder',
      items: [
        { label: 'Add Folder to Queue', action: () => setShowAddFolderForm(true) },
        { label: 'Apply Icon to Selected', action: onApplyToSelected },
        { label: 'Restore Default Yellow', action: onRestoreSelectedDefault },
      ],
    },
    {
      id: 'icon',
      label: 'Icon',
      items: [
        { label: 'Export Multi-Size .ICO', action: onExportIco },
        { label: 'Export High-Res PNG (512px)', action: onExportPng },
        { label: 'Download Windows Bundle (.zip)', action: onExportBundleZip },
      ],
    },
    {
      id: 'edit',
      label: 'Edit',
      items: [
        { label: 'Undo', action: onUndo },
        { label: 'Redo', action: onRedo },
        { label: 'Randomize Color', action: handleRandomize },
        { label: 'Save as Custom Preset', action: () => setShowPresetForm(true) },
      ],
    },
    {
      id: 'tools',
      label: 'Tools',
      items: [
        { label: 'Switch to Windows 11 Style', action: () => onUpdateDesign((p) => ({ ...p, color: { ...p.color, style: 'win11' } })) },
        { label: 'Switch to Windows 10 Style', action: () => onUpdateDesign((p) => ({ ...p, color: { ...p.color, style: 'win10' } })) },
        { label: 'Switch to macOS Style', action: () => onUpdateDesign((p) => ({ ...p, color: { ...p.color, style: 'macos' } })) },
        { label: darkMode ? 'Use Light Interface' : 'Use Dark Interface', action: onToggleDarkMode },
      ],
    },
    {
      id: 'help',
      label: 'Help',
      items: [
        { label: 'How to Apply Folder Icons', action: onOpenGuide },
      ],
    },
  ];

  const isColorCustomized = design.color.hex.toUpperCase() !== DEFAULT_YELLOW_HEX;

  return (
    <div
      className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5"
      onClick={() => openMenu && setOpenMenu(null)}
    >
      {/* Desktop-style main application window frame */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        {/* Authentic FolderIco desktop menu bar */}
        <div className="h-9 px-3 sm:px-4 bg-slate-50/90 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 text-xs select-none">
          <div className="flex items-center gap-0.5 sm:gap-1">
            {desktopMenus.map((menu) => (
              <div key={menu.id} className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenu(openMenu === menu.id ? null : menu.id);
                  }}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    openMenu === menu.id
                      ? 'bg-slate-200/80 dark:bg-slate-700 text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                  }`}
                >
                  {menu.label}
                </button>
                {openMenu === menu.id && (
                  <div
                    className="absolute left-0 top-full mt-1 w-56 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl py-1.5 z-40"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {menu.items.map((it) => (
                      <button
                        key={it.label}
                        type="button"
                        onClick={() => {
                          it.action();
                          setOpenMenu(null);
                        }}
                        className="w-full px-3.5 py-2 text-left text-[12.5px] text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-700 hover:text-[#2563EB] dark:hover:text-blue-300 cursor-pointer"
                      >
                        {it.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
            <span className="hidden sm:inline font-mono tabular-nums text-[11px]">
              {design.color.hex}
              {design.cover ? ` · ${design.cover.name}` : ''}
              {design.sticker ? ` · ${design.sticker.emoji}` : ''}
            </span>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer"
              title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Main 2-column FolderIco workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-[368px_minmax(0,1fr)] min-h-[680px]">
          {/* LEFT COLUMN: Live Preview + Target Folders Queue */}
          <aside className="flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-slate-50/45 dark:bg-slate-900/60">
            {/* Preview utility toolbar */}
            <div className="px-4 pt-3.5 pb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={!canUndo}
                  className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                  title="Undo"
                  aria-label="Undo"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onRedo}
                  disabled={!canRedo}
                  className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                  title="Redo"
                  aria-label="Redo"
                >
                  <Redo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRandomize}
                  className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                  title="Randomize folder color"
                  aria-label="Randomize folder color"
                >
                  <Shuffle className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onMouseDown={() => setShowBefore(true)}
                  onMouseUp={() => setShowBefore(false)}
                  onMouseLeave={() => setShowBefore(false)}
                  onClick={() => setShowBefore((v) => !v)}
                  className={`px-2.5 py-1.5 text-[11.5px] font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    showBefore
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                  title="Compare with default yellow folder"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{showBefore ? 'Before' : 'Compare'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPresetForm((v) => !v)}
                  className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                  title="Save current design as preset"
                  aria-label="Save current design as preset"
                >
                  <BookmarkPlus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {showPresetForm && (
              <form
                onSubmit={handleSubmitPreset}
                className="mx-4 mb-2.5 p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Preset name (e.g. Client Blue)"
                  className="flex-1 min-w-0 text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:border-[#2563EB]"
                  autoFocus
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Save
                </button>
              </form>
            )}

            {/* Large Live Folder Preview */}
            <div className="px-4 pb-3">
              <div
                className={`relative rounded-xl border border-slate-200/90 dark:border-slate-700/80 h-[236px] flex flex-col items-center justify-center transition-colors overflow-hidden ${
                  stageBg === 'checker'
                    ? 'preview-checker bg-white dark:bg-slate-800'
                    : stageBg === 'dark'
                      ? 'bg-[#0F172A]'
                      : 'preview-stage'
                }`}
              >
                <FolderCanvas
                  design={showBefore ? plainCompareDesign : design}
                  size={176}
                  alt={primarySelectedFolder ? `${primarySelectedFolder.name} icon preview` : 'Folder icon preview'}
                />

                {/* Quiet stage controls */}
                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px]">
                  <span
                    className={`font-medium truncate max-w-[160px] ${
                      stageBg === 'dark' ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {showBefore
                      ? 'Default folder'
                      : primarySelectedFolder
                        ? primarySelectedFolder.name
                        : 'Live preview'}
                  </span>
                  <div className="flex items-center gap-1">
                    {(['dots', 'checker', 'dark'] as const).map((bg) => (
                      <button
                        key={bg}
                        type="button"
                        onClick={() => setStageBg(bg)}
                        className={`px-2 py-0.5 rounded text-[10.5px] font-medium capitalize transition-colors cursor-pointer ${
                          stageBg === bg
                            ? bg === 'dark'
                              ? 'bg-white/20 text-white'
                              : 'bg-slate-900/10 text-slate-900 dark:bg-white/20 dark:text-white'
                            : stageBg === 'dark'
                              ? 'text-slate-400 hover:text-white'
                              : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                        }`}
                      >
                        {bg}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Actual ICO multi-resolution preview strip */}
              <div className="mt-2.5 px-2 flex items-end justify-between gap-2 text-[10px] font-mono tabular-nums text-slate-400">
                <div className="flex items-end gap-3.5">
                  {[16, 28, 40, 52].map((sz) => (
                    <div key={sz} className="flex flex-col items-center gap-1">
                      <FolderCanvas design={showBefore ? plainCompareDesign : design} size={sz} />
                      <span>{sz === 28 ? '32' : sz === 40 ? '48' : sz === 52 ? '64' : '16'}px</span>
                    </div>
                  ))}
                </div>
                <span className="text-[11px] font-sans text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  {design.color.style === 'win11' ? 'Win 11' : design.color.style === 'win10' ? 'Win 10' : 'macOS'}
                </span>
              </div>
            </div>

            <div className="mx-4 border-t border-slate-200 dark:border-slate-800" />

            {/* Folders Queue Panel */}
            <div className="flex-1 flex flex-col px-4 pt-3 pb-4 min-h-[210px]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Folders <span className="text-slate-400 font-normal tabular-nums">({queuedFolders.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddFolderForm((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#2563EB] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              {showAddFolderForm && (
                <form
                  onSubmit={handleSubmitNewFolder}
                  className="mb-2.5 p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2"
                >
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Folder name (e.g. Invoices 2026)"
                    className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:border-[#2563EB]"
                    autoFocus
                  />
                  <input
                    type="text"
                    value={newFolderPath}
                    onChange={(e) => setNewFolderPath(e.target.value)}
                    placeholder="Optional path (C:\FolderIco\...)"
                    className="w-full text-xs font-mono px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:border-[#2563EB]"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddFolderForm(false)}
                      className="px-2.5 py-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
                    >
                      Add Folder
                    </button>
                  </div>
                </form>
              )}

              <div className="flex-1 overflow-y-auto studio-scroll max-h-[168px] space-y-1 pr-1">
                {queuedFolders.map((folder) => {
                  const isSel = selectedFolderIds.includes(folder.id);
                  return (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey) {
                          onSelectFolderIds(
                            isSel && selectedFolderIds.length > 1
                              ? selectedFolderIds.filter((id) => id !== folder.id)
                              : isSel
                                ? selectedFolderIds
                                : [...selectedFolderIds, folder.id]
                          );
                        } else {
                          onLoadFolderIntoStudio(folder);
                        }
                      }}
                      onContextMenu={(e) => onFolderContextMenu(e, folder)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                        isSel
                          ? 'bg-blue-50/90 dark:bg-blue-950/50 text-slate-900 dark:text-white ring-1 ring-[#2563EB]/30'
                          : 'hover:bg-slate-200/50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <FolderCanvas design={folder.design} size={30} className="shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[12.5px] font-semibold leading-tight truncate">
                          {folder.name}
                        </div>
                        <div className="text-[10.5px] font-mono text-slate-400 truncate mt-0.5">
                          {folder.path}
                        </div>
                      </div>
                      {isSel && (
                        <Check className="w-3.5 h-3.5 text-[#2563EB] dark:text-blue-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Options */}
              <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
                <label className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  <span>Keep icon in the folder</span>
                  <input
                    type="checkbox"
                    checked={primarySelectedFolder?.keepIconInFolder ?? true}
                    onChange={() => onToggleFolderOption('keepIconInFolder')}
                    className="w-4 h-4 accent-[#2563EB] rounded cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  <span>Apply to all subfolders</span>
                  <input
                    type="checkbox"
                    checked={primarySelectedFolder?.applyToSubfolders ?? false}
                    onChange={() => onToggleFolderOption('applyToSubfolders')}
                    className="w-4 h-4 accent-[#2563EB] rounded cursor-pointer"
                  />
                </label>
              </div>

              {/* Action row mirroring FolderIco's blue Change Icon button */}
              <div className="mt-3.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onApplyToSelected}
                  className="flex-1 h-10 px-4 text-[13px] font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] rounded-lg transition-all cursor-pointer whitespace-nowrap shadow-xs"
                >
                  Change Icon
                </button>
                <button
                  type="button"
                  onClick={onExportBundleZip}
                  className="h-10 w-10 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer shrink-0"
                  title="Download Windows bundle (.zip with desktop.ini + .bat)"
                  aria-label="Download Windows bundle zip"
                >
                  <Package className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onRestoreSelectedDefault}
                  className="h-10 w-10 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer shrink-0"
                  title="Restore default yellow folder"
                  aria-label="Restore default yellow folder"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </aside>

          {/* RIGHT COLUMN: Customization Studio */}
          <section className="flex flex-col min-w-0">
            {/* Top segmented tab bar mirroring screenshot FolderIco Customize strip */}
            <div className="px-4 sm:px-6 pt-3.5 pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-medium text-slate-400 mr-1 hidden sm:inline">
                  Customize:
                </span>
                {(
                  [
                    {
                      id: 'color' as StudioTab,
                      label: 'Color',
                      active: isColorCustomized,
                      onClear: () =>
                        onUpdateDesign((p) => ({
                          ...p,
                          color: { ...p.color, hex: DEFAULT_YELLOW_HEX, gradientEndHex: '#EAB308', tabHex: undefined },
                        })),
                    },
                    {
                      id: 'icon' as StudioTab,
                      label: 'Icon',
                      active: Boolean(design.iconBadge),
                      onClear: () => onUpdateDesign((p) => ({ ...p, iconBadge: null })),
                    },
                    {
                      id: 'cover' as StudioTab,
                      label: 'Cover',
                      active: Boolean(design.cover),
                      onClear: () => onUpdateDesign((p) => ({ ...p, cover: null })),
                    },
                    {
                      id: 'sticker' as StudioTab,
                      label: 'Sticker',
                      active: Boolean(design.sticker),
                      onClear: () => onUpdateDesign((p) => ({ ...p, sticker: null })),
                    },
                  ]
                ).map((tab) => {
                  const selected = activeTab === tab.id;
                  return (
                    <div
                      key={tab.id}
                      className={`inline-flex items-center rounded-lg border transition-colors ${
                        selected
                          ? 'bg-blue-50 dark:bg-blue-950/60 border-[#2563EB]/40 text-[#1D4ED8] dark:text-blue-300'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/70'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onChangeTab(tab.id)}
                        className="px-3.5 py-1.5 text-[13px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {tab.label}
                      </button>
                      {tab.active && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            tab.onClear();
                          }}
                          className="pr-2 pl-0.5 py-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                          title={`Clear ${tab.label.toLowerCase()}`}
                          aria-label={`Clear ${tab.label.toLowerCase()}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onExportPng}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PNG 512px</span>
                </button>
              </div>
            </div>

            {/* Active tab content */}
            <div className="flex-1 p-4 sm:p-6 overflow-y-auto studio-scroll">
              {/* COLOR TAB */}
              {activeTab === 'color' && (
                <div className="space-y-6">
                  {/* Classic 12 FolderIco Colours strip */}
                  <div>
                    <div className="flex items-baseline justify-between mb-3">
                      <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Classic FolderIco Colours
                      </h2>
                      <span className="text-xs text-slate-400">
                        One-click standard system colors
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                      {CLASSIC_COLOR_PRESETS.map((preset) => {
                        const isCurrent = design.color.hex.toUpperCase() === preset.hex.toUpperCase();
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectColorPreset(preset)}
                            className={`group flex flex-col items-center p-2.5 rounded-xl border transition-all cursor-pointer ${
                              isCurrent
                                ? 'bg-blue-50/70 dark:bg-blue-950/40 border-[#2563EB] shadow-xs'
                                : 'bg-white dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/70 hover:border-slate-300 dark:hover:border-slate-600'
                            }`}
                          >
                            <FolderCanvas
                              design={{
                                ...makePlainDesign(preset.hex, preset.gradientEndHex),
                                color: {
                                  ...makePlainDesign(preset.hex, preset.gradientEndHex).color,
                                  style: design.color.style,
                                  finish: design.color.finish,
                                },
                              }}
                              size={54}
                              className="transition-transform group-hover:-translate-y-0.5"
                            />
                            <span className="mt-1.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                              {preset.name}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {preset.hex}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Custom color mixer + Style & Finish */}
                  <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] gap-6 pt-4 border-t border-slate-200/80 dark:border-slate-800">
                    {/* Mixer */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                          Custom Color Mixer
                        </h3>
                        <button
                          type="button"
                          onClick={() => onAddCustomColor(design.color.hex)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          <Heart className="w-3.5 h-3.5" />
                          <span>Save to My Colors</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <label className="relative flex items-center gap-2.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 cursor-pointer">
                          <input
                            type="color"
                            value={design.color.hex}
                            onChange={(e) => {
                              const next = e.target.value.toUpperCase();
                              setHexDraft(next);
                              onUpdateDesign((prev) => ({
                                ...prev,
                                color: { ...prev.color, hex: next, tabHex: undefined },
                              }), false);
                            }}
                            className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0"
                          />
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                            Pick color
                          </span>
                        </label>

                        <input
                          type="text"
                          value={hexDraft}
                          onChange={(e) => {
                            const val = e.target.value;
                            setHexDraft(val);
                            if (/^#?[0-9a-fA-F]{6}$/.test(val.trim())) {
                              const norm = normalizeHex(val);
                              onUpdateDesign((prev) => ({
                                ...prev,
                                color: { ...prev.color, hex: norm, tabHex: undefined },
                              }));
                            }
                          }}
                          className="w-28 h-[46px] px-3 text-sm font-mono uppercase rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:border-[#2563EB]"
                          aria-label="Hex color code"
                        />

                        <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 ml-auto cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={design.color.useGradient}
                            onChange={(e) =>
                              onUpdateDesign((prev) => ({
                                ...prev,
                                color: { ...prev.color, useGradient: e.target.checked },
                              }))
                            }
                            className="w-4 h-4 accent-[#2563EB] cursor-pointer"
                          />
                          <span>Two-tone gradient</span>
                        </label>
                      </div>

                      {/* HSL Sliders */}
                      <div className="space-y-3 pt-1">
                        <div>
                          <div className="flex justify-between text-xs mb-1.5">
                            <span className="text-slate-500 dark:text-slate-400">Hue</span>
                            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                              {currentHsl.h}°
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={360}
                            value={currentHsl.h}
                            onChange={(e) => {
                              const next = hslToHex({ ...currentHsl, h: Number(e.target.value) });
                              setHexDraft(next);
                              onUpdateDesign((prev) => ({
                                ...prev,
                                color: { ...prev.color, hex: next, tabHex: undefined },
                              }), false);
                            }}
                            className="w-full h-2.5 rounded-full appearance-none cursor-pointer"
                            style={{
                              background:
                                'linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
                            }}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <div className="flex justify-between text-xs mb-1.5">
                              <span className="text-slate-500 dark:text-slate-400">Saturation</span>
                              <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                                {currentHsl.s}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={currentHsl.s}
                              onChange={(e) => {
                                const next = hslToHex({ ...currentHsl, s: Number(e.target.value) });
                                setHexDraft(next);
                                onUpdateDesign((prev) => ({
                                  ...prev,
                                  color: { ...prev.color, hex: next, tabHex: undefined },
                                }), false);
                              }}
                              className="studio-slider w-full"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-xs mb-1.5">
                              <span className="text-slate-500 dark:text-slate-400">Lightness</span>
                              <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                                {currentHsl.l}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={8}
                              max={96}
                              value={currentHsl.l}
                              onChange={(e) => {
                                const next = hslToHex({ ...currentHsl, l: Number(e.target.value) });
                                setHexDraft(next);
                                onUpdateDesign((prev) => ({
                                  ...prev,
                                  color: { ...prev.color, hex: next, tabHex: undefined },
                                }), false);
                              }}
                              className="studio-slider w-full"
                            />
                          </div>
                        </div>

                        {design.color.useGradient && (
                          <div className="grid grid-cols-2 gap-4 pt-1">
                            <label className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs cursor-pointer">
                              <span className="text-slate-500 dark:text-slate-400">End color</span>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-slate-700 dark:text-slate-200">
                                  {design.color.gradientEndHex}
                                </span>
                                <input
                                  type="color"
                                  value={design.color.gradientEndHex}
                                  onChange={(e) =>
                                    onUpdateDesign((prev) => ({
                                      ...prev,
                                      color: { ...prev.color, gradientEndHex: e.target.value.toUpperCase() },
                                    }), false)
                                  }
                                  className="w-5 h-5 rounded border-0 bg-transparent p-0 cursor-pointer"
                                />
                              </div>
                            </label>
                            <div>
                              <div className="flex justify-between text-xs mb-1.5">
                                <span className="text-slate-500 dark:text-slate-400">Angle</span>
                                <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                                  {design.color.gradientAngle}°
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={360}
                                value={design.color.gradientAngle}
                                onChange={(e) =>
                                  onUpdateDesign((prev) => ({
                                    ...prev,
                                    color: { ...prev.color, gradientAngle: Number(e.target.value) },
                                  }), false)
                                }
                                className="studio-slider w-full"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Saved user colors */}
                      {customColors.length > 0 && (
                        <div className="pt-2">
                          <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                            My saved swatches
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {customColors.map((hex) => (
                              <div key={hex} className="group relative">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHexDraft(hex);
                                    onUpdateDesign((prev) => ({
                                      ...prev,
                                      color: { ...prev.color, hex, gradientEndHex: hex, tabHex: undefined },
                                    }));
                                  }}
                                  className="w-8 h-8 rounded-lg border border-black/15 shadow-xs cursor-pointer transition-transform hover:scale-105"
                                  style={{ backgroundColor: hex }}
                                  title={hex}
                                />
                                <button
                                  type="button"
                                  onClick={() => onRemoveCustomColor(hex)}
                                  className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-slate-800 text-white hidden group-hover:flex items-center justify-center cursor-pointer"
                                  aria-label={`Remove ${hex}`}
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Style & Finish */}
                    <div className="space-y-4">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2.5">
                          Folder Style
                        </h3>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              { id: 'win11' as FolderStyle, label: 'Windows 11' },
                              { id: 'win10' as FolderStyle, label: 'Windows 10' },
                              { id: 'macos' as FolderStyle, label: 'macOS' },
                            ]
                          ).map((st) => {
                            const active = design.color.style === st.id;
                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() =>
                                  onUpdateDesign((prev) => ({
                                    ...prev,
                                    color: { ...prev.color, style: st.id },
                                  }))
                                }
                                className={`flex flex-col items-center py-2.5 px-2 rounded-xl border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-blue-50/70 dark:bg-blue-950/50 border-[#2563EB] text-[#1D4ED8] dark:text-blue-300'
                                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                                }`}
                              >
                                <FolderCanvas
                                  design={{ ...design, color: { ...design.color, style: st.id } }}
                                  size={44}
                                />
                                <span className="mt-1.5 text-[11.5px] font-medium whitespace-nowrap">
                                  {st.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2.5">
                          Surface Finish
                        </h3>
                        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                          {(['gloss', 'matte', 'flat'] as FolderFinish[]).map((fin) => (
                            <button
                              key={fin}
                              type="button"
                              onClick={() =>
                                onUpdateDesign((prev) => ({
                                  ...prev,
                                  color: { ...prev.color, finish: fin },
                                }))
                              }
                              className={`py-2 text-xs font-semibold capitalize rounded-lg transition-colors cursor-pointer ${
                                design.color.finish === fin
                                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                              }`}
                            >
                              {fin}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Extended Palettes */}
                  <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Curated Colour Palettes
                      </h3>
                      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto">
                        {COLOR_COLLECTIONS.map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => setColorCollection(col)}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                              colorCollection === col
                                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                            }`}
                          >
                            {col}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {filteredColors.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleSelectColorPreset(preset)}
                          className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                            design.color.hex.toUpperCase() === preset.hex.toUpperCase()
                              ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/40'
                              : 'border-slate-200/80 dark:border-slate-700/70 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <span
                            className="w-5 h-5 rounded-md shrink-0 border border-black/10"
                            style={{
                              background: preset.gradientEndHex
                                ? `linear-gradient(135deg, ${preset.hex}, ${preset.gradientEndHex})`
                                : preset.hex,
                            }}
                          />
                          <div className="min-w-0">
                            <div className="text-[11.5px] font-medium text-slate-800 dark:text-slate-200 truncate">
                              {preset.name}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ICON TAB */}
              {activeTab === 'icon' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      value={iconCollection}
                      onChange={(e) => setIconCollection(e.target.value as 'All Collections' | IconCollection)}
                      className="h-9 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-[#2563EB]"
                      aria-label="Filter icon collections"
                    >
                      {ICON_COLLECTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={iconSearch}
                        onChange={(e) => setIconSearch(e.target.value)}
                        placeholder="Search icons (check, star, work, music...)"
                        className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:border-[#2563EB]"
                      />
                    </div>
                  </div>

                  {/* Recents / Favorites */}
                  {(recentIconIds.length > 0 || favoriteIconIds.length > 0) && !iconSearch && (
                    <div className="flex flex-wrap gap-6 pb-3 border-b border-slate-200/80 dark:border-slate-800">
                      {recentIconIds.length > 0 && (
                        <div>
                          <div className="text-[11px] font-medium text-slate-400 mb-1.5">Recents</div>
                          <div className="flex items-center gap-1.5">
                            {recentIconIds.slice(0, 6).map((id) => {
                              const def = ICON_BADGES.find((b) => b.id === id);
                              if (!def) return null;
                              return (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => handleSelectIcon(id)}
                                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  title={def.name}
                                >
                                  <IconPreviewMini
                                    baseColorHex={design.color.hex}
                                    badgeId={id}
                                    badgeColor="#FFFFFF"
                                    showBackdrop={id === 'check' || id.startsWith('star')}
                                    backdropColor={def.defaultColor}
                                    style={design.color.style}
                                    size={40}
                                  />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {favoriteIconIds.length > 0 && (
                        <div>
                          <div className="text-[11px] font-medium text-slate-400 mb-1.5">Favorites</div>
                          <div className="flex items-center gap-1.5">
                            {favoriteIconIds.map((id) => {
                              const def = ICON_BADGES.find((b) => b.id === id);
                              if (!def) return null;
                              return (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => handleSelectIcon(id)}
                                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  title={def.name}
                                >
                                  <IconPreviewMini
                                    baseColorHex={design.color.hex}
                                    badgeId={id}
                                    badgeColor="#FFFFFF"
                                    showBackdrop={id === 'check' || id.startsWith('star')}
                                    backdropColor={def.defaultColor}
                                    style={design.color.style}
                                    size={40}
                                  />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Icon Badge Grid */}
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8 gap-2.5">
                    {filteredIcons.map((badge) => {
                      const active = design.iconBadge?.id === badge.id;
                      const isFav = favoriteIconIds.includes(badge.id);
                      const useCircle = badge.id === 'check' || badge.id.startsWith('star');
                      return (
                        <div
                          key={badge.id}
                          className={`group relative rounded-xl border transition-all ${
                            active
                              ? 'bg-blue-50/80 dark:bg-blue-950/50 border-[#2563EB]'
                              : 'bg-white dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/70 hover:border-slate-300'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectIcon(badge.id)}
                            className="w-full p-2 flex flex-col items-center cursor-pointer"
                            title={badge.name}
                          >
                            <IconPreviewMini
                              baseColorHex={design.color.hex}
                              badgeId={badge.id}
                              badgeColor="#FFFFFF"
                              showBackdrop={useCircle}
                              backdropColor={badge.defaultColor}
                              style={design.color.style}
                              size={52}
                            />
                            <span className="mt-1 text-[10.5px] font-medium text-slate-600 dark:text-slate-300 truncate w-full text-center">
                              {badge.name.replace(' Rating', '')}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleFavoriteIcon(badge.id)}
                            className={`absolute top-1 right-1 p-1 rounded-md cursor-pointer transition-opacity ${
                              isFav
                                ? 'opacity-100 text-amber-500'
                                : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-amber-500'
                            }`}
                            aria-label={`Favorite ${badge.name}`}
                          >
                            <Star className={`w-3 h-3 ${isFav ? 'fill-amber-500' : ''}`} />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Badge Controls */}
                  {design.iconBadge && (
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-center">
                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-slate-500">Badge size</span>
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {Math.round(design.iconBadge.scale * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.45}
                          max={1.2}
                          step={0.05}
                          value={design.iconBadge.scale}
                          onChange={(e) =>
                            onUpdateDesign((p) => ({
                              ...p,
                              iconBadge: p.iconBadge ? { ...p.iconBadge, scale: Number(e.target.value) } : null,
                            }), false)
                          }
                          className="studio-slider w-full"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-slate-500">Horizontal</span>
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {design.iconBadge.offsetX}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-30}
                          max={30}
                          value={design.iconBadge.offsetX}
                          onChange={(e) =>
                            onUpdateDesign((p) => ({
                              ...p,
                              iconBadge: p.iconBadge ? { ...p.iconBadge, offsetX: Number(e.target.value) } : null,
                            }), false)
                          }
                          className="studio-slider w-full"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-slate-500">Vertical</span>
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {design.iconBadge.offsetY}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-24}
                          max={28}
                          value={design.iconBadge.offsetY}
                          onChange={(e) =>
                            onUpdateDesign((p) => ({
                              ...p,
                              iconBadge: p.iconBadge ? { ...p.iconBadge, offsetY: Number(e.target.value) } : null,
                            }), false)
                          }
                          className="studio-slider w-full"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={design.iconBadge.showBackdrop}
                            onChange={(e) =>
                              onUpdateDesign((p) => ({
                                ...p,
                                iconBadge: p.iconBadge ? { ...p.iconBadge, showBackdrop: e.target.checked } : null,
                              }))
                            }
                            className="w-4 h-4 accent-[#2563EB]"
                          />
                          <span>Circle badge</span>
                        </label>
                        {design.iconBadge.showBackdrop && (
                          <input
                            type="color"
                            value={design.iconBadge.backdropColor}
                            onChange={(e) =>
                              onUpdateDesign((p) => ({
                                ...p,
                                iconBadge: p.iconBadge ? { ...p.iconBadge, backdropColor: e.target.value } : null,
                              }), false)
                            }
                            className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                            aria-label="Badge circle color"
                          />
                        )}
                        <input
                          type="color"
                          value={design.iconBadge.color === 'default' ? '#FFFFFF' : design.iconBadge.color}
                          onChange={(e) =>
                            onUpdateDesign((p) => ({
                              ...p,
                              iconBadge: p.iconBadge ? { ...p.iconBadge, color: e.target.value } : null,
                            }), false)
                          }
                          className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
                          title="Icon symbol color"
                          aria-label="Icon symbol color"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* COVER TAB */}
              {activeTab === 'cover' && (
                <div className="space-y-5">
                  {/* Drag & drop custom image uploader */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingCover(true);
                    }}
                    onDragLeave={() => setIsDraggingCover(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingCover(false);
                      handleCoverFile(e.dataTransfer.files?.[0]);
                    }}
                    className={`rounded-xl border border-dashed p-4 flex flex-wrap items-center justify-between gap-4 transition-colors ${
                      isDraggingCover
                        ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/40'
                        : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[#2563EB]">
                        <ImagePlus className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          Upload your own folder cover photo
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Drop a PNG, JPG, or WebP here to wrap it cleanly inside the folder shape.
                        </div>
                      </div>
                    </div>
                    <div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleCoverFile(e.target.files?.[0])}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Choose Image</span>
                      </button>
                    </div>
                  </div>

                  {/* Filter bar */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      value={coverCollection}
                      onChange={(e) => setCoverCollection(e.target.value as 'All Collections' | CoverCollection)}
                      className="h-9 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-[#2563EB]"
                      aria-label="Filter cover collections"
                    >
                      {COVER_COLLECTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={coverSearch}
                        onChange={(e) => setCoverSearch(e.target.value)}
                        placeholder="Search built-in covers (Dubai, wave, winter...)"
                        className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:border-[#2563EB]"
                      />
                    </div>
                  </div>

                  {/* Cover gallery */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {filteredCovers.map((cov) => {
                      const active = design.cover?.presetId === cov.id && !design.cover?.customDataUrl;
                      return (
                        <button
                          key={cov.id}
                          type="button"
                          onClick={() =>
                            onUpdateDesign((prev) => ({
                              ...prev,
                              color: {
                                ...prev.color,
                                hex: cov.defaultTabHex,
                                tabHex: undefined,
                              },
                              cover: {
                                presetId: cov.id,
                                name: cov.name,
                                zoom: 1,
                                panX: 0,
                                panY: 0,
                                opacity: 1,
                                keepColoredTab: true,
                                showFrontRim: true,
                              },
                            }))
                          }
                          className={`group flex flex-col items-center p-3 rounded-xl border transition-all cursor-pointer ${
                            active
                              ? 'bg-blue-50/70 dark:bg-blue-950/50 border-[#2563EB]'
                              : 'bg-white dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/70 hover:border-slate-300'
                          }`}
                        >
                          <CoverThumb
                            presetId={cov.id}
                            tabHex={cov.defaultTabHex}
                            size={86}
                            className="transition-transform group-hover:-translate-y-0.5"
                          />
                          <span className="mt-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 truncate w-full text-center">
                            {cov.name}
                          </span>
                          <span className="text-[10.5px] text-slate-400">
                            {cov.collection}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Cover crop controls */}
                  {design.cover && (
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-4">
                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-slate-500">Zoom</span>
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {design.cover.zoom.toFixed(2)}×
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={2.4}
                          step={0.05}
                          value={design.cover.zoom}
                          onChange={(e) =>
                            onUpdateDesign((p) => ({
                              ...p,
                              cover: p.cover ? { ...p.cover, zoom: Number(e.target.value) } : null,
                            }), false)
                          }
                          className="studio-slider w-full"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-slate-500">Pan X</span>
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {design.cover.panX}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-40}
                          max={40}
                          value={design.cover.panX}
                          onChange={(e) =>
                            onUpdateDesign((p) => ({
                              ...p,
                              cover: p.cover ? { ...p.cover, panX: Number(e.target.value) } : null,
                            }), false)
                          }
                          className="studio-slider w-full"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-slate-500">Pan Y</span>
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {design.cover.panY}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-40}
                          max={40}
                          value={design.cover.panY}
                          onChange={(e) =>
                            onUpdateDesign((p) => ({
                              ...p,
                              cover: p.cover ? { ...p.cover, panY: Number(e.target.value) } : null,
                            }), false)
                          }
                          className="studio-slider w-full"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-slate-500">Opacity</span>
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {Math.round(design.cover.opacity * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.2}
                          max={1}
                          step={0.05}
                          value={design.cover.opacity}
                          onChange={(e) =>
                            onUpdateDesign((p) => ({
                              ...p,
                              cover: p.cover ? { ...p.cover, opacity: Number(e.target.value) } : null,
                            }), false)
                          }
                          className="studio-slider w-full"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* STICKER TAB */}
              {activeTab === 'sticker' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      value={stickerCollection}
                      onChange={(e) => setStickerCollection(e.target.value as 'All Collections' | StickerCollection)}
                      className="h-9 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:border-[#2563EB]"
                      aria-label="Filter sticker collections"
                    >
                      {STICKER_COLLECTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={stickerSearch}
                        onChange={(e) => setStickerSearch(e.target.value)}
                        placeholder="Search stickers (smile, money, fire, travel...)"
                        className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:border-[#2563EB]"
                      />
                    </div>
                  </div>

                  {/* Recents & Favorites */}
                  {(recentEmojis.length > 0 || favoriteEmojis.length > 0) && !stickerSearch && (
                    <div className="space-y-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
                      {recentEmojis.length > 0 && (
                        <div>
                          <div className="text-[11px] font-medium text-slate-400 mb-1.5">Recents</div>
                          <div className="flex flex-wrap gap-1.5">
                            {recentEmojis.slice(0, 10).map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() => handleSelectSticker(em)}
                                className="w-10 h-10 text-2xl rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                              >
                                {em}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {favoriteEmojis.length > 0 && (
                        <div>
                          <div className="text-[11px] font-medium text-slate-400 mb-1.5">Favorites</div>
                          <div className="flex flex-wrap gap-1.5">
                            {favoriteEmojis.map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() => handleSelectSticker(em)}
                                className="w-10 h-10 text-2xl rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                              >
                                {em}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Emoji Grid */}
                  <div className="grid grid-cols-5 sm:grid-cols-7 md:grid-cols-9 xl:grid-cols-10 gap-1.5">
                    {filteredStickers.map((st, idx) => {
                      const active = design.sticker?.emoji === st.emoji;
                      const isFav = favoriteEmojis.includes(st.emoji);
                      return (
                        <div key={`${st.emoji}-${idx}`} className="group relative">
                          <button
                            type="button"
                            onClick={() => handleSelectSticker(st.emoji)}
                            className={`w-full aspect-square rounded-xl flex items-center justify-center text-[28px] transition-all cursor-pointer ${
                              active
                                ? 'bg-blue-50 dark:bg-blue-950/60 ring-2 ring-[#2563EB] scale-105'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800 hover:scale-105'
                            }`}
                            title={st.name}
                          >
                            {st.emoji}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleFavoriteEmoji(st.emoji)}
                            className={`absolute top-0.5 right-0.5 p-0.5 rounded cursor-pointer transition-opacity ${
                              isFav
                                ? 'opacity-100 text-amber-500'
                                : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-amber-500'
                            }`}
                            aria-label={`Favorite ${st.name}`}
                          >
                            <Star className={`w-2.5 h-2.5 ${isFav ? 'fill-amber-500' : ''}`} />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Sticker placement controls */}
                  {design.sticker && (
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-5 gap-4 items-center">
                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-slate-500">Size</span>
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {Math.round(design.sticker.scale * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.45}
                          max={1.35}
                          step={0.05}
                          value={design.sticker.scale}
                          onChange={(e) =>
                            onUpdateDesign((p) => ({
                              ...p,
                              sticker: p.sticker ? { ...p.sticker, scale: Number(e.target.value) } : null,
                            }), false)
                          }
                          className="studio-slider w-full"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-slate-500">Horizontal</span>
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {design.sticker.offsetX}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-30}
                          max={30}
                          value={design.sticker.offsetX}
                          onChange={(e) =>
                            onUpdateDesign((p) => ({
                              ...p,
                              sticker: p.sticker ? { ...p.sticker, offsetX: Number(e.target.value) } : null,
                            }), false)
                          }
                          className="studio-slider w-full"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-slate-500">Vertical</span>
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {design.sticker.offsetY}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-24}
                          max={28}
                          value={design.sticker.offsetY}
                          onChange={(e) =>
                            onUpdateDesign((p) => ({
                              ...p,
                              sticker: p.sticker ? { ...p.sticker, offsetY: Number(e.target.value) } : null,
                            }), false)
                          }
                          className="studio-slider w-full"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-1.5">
                          <span className="text-slate-500">Rotate</span>
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {design.sticker.rotation}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-40}
                          max={40}
                          value={design.sticker.rotation}
                          onChange={(e) =>
                            onUpdateDesign((p) => ({
                              ...p,
                              sticker: p.sticker ? { ...p.sticker, rotation: Number(e.target.value) } : null,
                            }), false)
                          }
                          className="studio-slider w-full"
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={design.sticker.shadow}
                            onChange={(e) =>
                              onUpdateDesign((p) => ({
                                ...p,
                                sticker: p.sticker ? { ...p.sticker, shadow: e.target.checked } : null,
                              }))
                            }
                            className="w-4 h-4 accent-[#2563EB]"
                          />
                          <span>Drop shadow</span>
                        </label>
                        <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={design.sticker.showCircleBackdrop}
                            onChange={(e) =>
                              onUpdateDesign((p) => ({
                                ...p,
                                sticker: p.sticker ? { ...p.sticker, showCircleBackdrop: e.target.checked } : null,
                              }))
                            }
                            className="w-4 h-4 accent-[#2563EB]"
                          />
                          <span>White circle</span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
