/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { ContextMenu } from './components/ContextMenu';
import { ExplorerView } from './components/ExplorerView';
import { GuideView } from './components/GuideView';
import { LibraryView } from './components/LibraryView';
import { StudioView } from './components/StudioView';
import { ToastStack } from './components/Toast';
import { MobileNavBar, TopBar } from './components/TopBar';
import { ThisPcView } from './components/ThisPcView';
import { WindowsChangerView } from './components/WindowsChangerView';
import {
  DEFAULT_YELLOW_HEX,
  INITIAL_FOLDERS,
  INITIAL_SAVED_PRESETS,
  makePlainDesign,
} from './data/presets';
import {
  AppView,
  FolderDesign,
  SavedPreset,
  StudioTab,
  ToastMessage,
  VirtualFolder,
} from './types/folder';
import {
  downloadBatchFoldersZip,
  downloadIco,
  downloadPng,
  downloadWindowsBundleZip,
} from './utils/iconExporter';
import { RecentFolderChange } from './utils/windowsFolderApi';

const STORAGE_KEY = 'folderico_colours_state_v1';

interface PersistedState {
  folders: VirtualFolder[];
  presets: SavedPreset[];
  customColors: string[];
  recentEmojis: string[];
  favoriteEmojis: string[];
  recentIconIds: string[];
  favoriteIconIds: string[];
  recentChanges: RecentFolderChange[];
  darkMode: boolean;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        folders: Array.isArray(parsed.folders) && parsed.folders.length > 0 ? parsed.folders : INITIAL_FOLDERS,
        presets: Array.isArray(parsed.presets) && parsed.presets.length > 0 ? parsed.presets : INITIAL_SAVED_PRESETS,
        customColors: Array.isArray(parsed.customColors) ? parsed.customColors : ['#1E88E5', '#EC407A', '#10B981'],
        recentEmojis: Array.isArray(parsed.recentEmojis) ? parsed.recentEmojis : ['🥰', '🤩', '😍', '😨'],
        favoriteEmojis: Array.isArray(parsed.favoriteEmojis) ? parsed.favoriteEmojis : ['😍', '🤩', '🔥'],
        recentIconIds: Array.isArray(parsed.recentIconIds) ? parsed.recentIconIds : ['check', 'download', 'gamepad'],
        favoriteIconIds: Array.isArray(parsed.favoriteIconIds) ? parsed.favoriteIconIds : ['check', 'star-3'],
        recentChanges: Array.isArray(parsed.recentChanges) ? parsed.recentChanges : [],
        darkMode: Boolean(parsed.darkMode),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    folders: INITIAL_FOLDERS,
    presets: INITIAL_SAVED_PRESETS,
    customColors: ['#1E88E5', '#EC407A', '#10B981'],
    recentEmojis: ['🥰', '🤩', '😍', '😨'],
    favoriteEmojis: ['😍', '🤩', '🔥'],
    recentIconIds: ['check', 'download', 'gamepad'],
    favoriteIconIds: ['check', 'star-3'],
    recentChanges: [],
    darkMode: false,
  };
}

function cloneDesign(d: FolderDesign): FolderDesign {
  return {
    color: { ...d.color },
    iconBadge: d.iconBadge ? { ...d.iconBadge } : null,
    cover: d.cover ? { ...d.cover } : null,
    sticker: d.sticker ? { ...d.sticker } : null,
  };
}

export default function App() {
  const [initial] = useState<PersistedState>(() => loadInitialState());
  const [activeView, setActiveView] = useState<AppView>('thispc');
  const [activeTab, setActiveTab] = useState<StudioTab>('color');

  const [folders, setFolders] = useState<VirtualFolder[]>(initial.folders);
  const [presets, setPresets] = useState<SavedPreset[]>(initial.presets);
  const [customColors, setCustomColors] = useState<string[]>(initial.customColors);
  const [recentEmojis, setRecentEmojis] = useState<string[]>(initial.recentEmojis);
  const [favoriteEmojis, setFavoriteEmojis] = useState<string[]>(initial.favoriteEmojis);
  const [recentIconIds, setRecentIconIds] = useState<string[]>(initial.recentIconIds);
  const [favoriteIconIds, setFavoriteIconIds] = useState<string[]>(initial.favoriteIconIds);
  const [recentChanges, setRecentChanges] = useState<RecentFolderChange[]>(initial.recentChanges);
  const [darkMode, setDarkMode] = useState<boolean>(initial.darkMode);

  const defaultSelected = initial.folders.find((f) => f.id === 'f-work') || initial.folders[0];
  const [selectedFolderIds, setSelectedFolderIds] = useState<string[]>(
    defaultSelected ? [defaultSelected.id] : []
  );

  // Studio current editable design + undo/redo stacks
  const [design, setDesign] = useState<FolderDesign>(() =>
    defaultSelected ? cloneDesign(defaultSelected.design) : makePlainDesign('#1E88E5', '#1565C0')
  );
  const [undoStack, setUndoStack] = useState<FolderDesign[]>([]);
  const [redoStack, setRedoStack] = useState<FolderDesign[]>([]);

  // Context menu state
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    folderId: string;
  } | null>(null);

  // Inline rename dialog state (never window.prompt)
  const [renameTarget, setRenameTarget] = useState<{ id: string; value: string } | null>(null);

  // Toast messages
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (title: string, description?: string, tone: ToastMessage['tone'] = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        folders,
        presets,
        customColors,
        recentEmojis,
        favoriteEmojis,
        recentIconIds,
        favoriteIconIds,
        recentChanges,
        darkMode,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, [
    folders,
    presets,
    customColors,
    recentEmojis,
    favoriteEmojis,
    recentIconIds,
    favoriteIconIds,
    recentChanges,
    darkMode,
  ]);

  // Toggle .dark on html root for Tailwind v4 @custom-variant dark
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  const handleUpdateDesign = useCallback(
    (updater: (prev: FolderDesign) => FolderDesign, recordHistory = true) => {
      setDesign((prev) => {
        const next = updater(prev);
        if (recordHistory) {
          setUndoStack((st) => [...st.slice(-29), cloneDesign(prev)]);
          setRedoStack([]);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, cloneDesign(design)]);
      setDesign(cloneDesign(last));
      return prev.slice(0, -1);
    });
  }, [design]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setUndoStack((u) => [...u, cloneDesign(design)]);
      setDesign(cloneDesign(last));
      return prev.slice(0, -1);
    });
  }, [design]);

  // Keyboard shortcuts for Undo/Redo
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo]);

  const handleLoadFolderIntoStudio = useCallback((folder: VirtualFolder) => {
    setSelectedFolderIds([folder.id]);
    setDesign(cloneDesign(folder.design));
    setUndoStack([]);
    setRedoStack([]);
    setActiveView('studio');
  }, []);

  const handleAddFolder = useCallback(
    (name: string, path: string, category: VirtualFolder['category'] = 'Custom') => {
      const id = `f-${Date.now()}`;
      const newFolder: VirtualFolder = {
        id,
        name,
        path,
        category,
        itemCount: 0,
        updatedAt: 'Just now',
        design: cloneDesign(design),
        inQueue: true,
        keepIconInFolder: true,
        applyToSubfolders: false,
      };
      setFolders((prev) => [newFolder, ...prev]);
      setSelectedFolderIds([id]);
      pushToast(`Added "${name}"`, path, 'info');
    },
    [design, pushToast]
  );

  const handleApplyToSelected = useCallback(() => {
    if (selectedFolderIds.length === 0) {
      pushToast('Select a folder first', 'Choose one or more folders in the queue.', 'warning');
      return;
    }
    setFolders((prev) =>
      prev.map((f) =>
        selectedFolderIds.includes(f.id)
          ? { ...f, design: cloneDesign(design), updatedAt: 'Just now' }
          : f
      )
    );
    pushToast(
      `Applied icon to ${selectedFolderIds.length} folder${selectedFolderIds.length > 1 ? 's' : ''}`,
      'Changes saved and synced to Explorer preview.',
      'success'
    );
  }, [design, selectedFolderIds, pushToast]);

  const handleRestoreSelectedDefault = useCallback(() => {
    const plain = makePlainDesign(DEFAULT_YELLOW_HEX, '#EAB308');
    setUndoStack((u) => [...u.slice(-29), cloneDesign(design)]);
    setRedoStack([]);
    setDesign(plain);
    setFolders((prev) =>
      prev.map((f) =>
        selectedFolderIds.includes(f.id) ? { ...f, design: cloneDesign(plain), updatedAt: 'Just now' } : f
      )
    );
    pushToast('Restored default yellow', 'Classic folder appearance applied.', 'info');
  }, [design, selectedFolderIds, pushToast]);

  const handleToggleFolderOption = useCallback(
    (key: 'keepIconInFolder' | 'applyToSubfolders') => {
      const targetId = selectedFolderIds[0];
      if (!targetId) return;
      setFolders((prev) =>
        prev.map((f) => (f.id === targetId ? { ...f, [key]: !f[key] } : f))
      );
    },
    [selectedFolderIds]
  );

  const handleApplyQuickColor = useCallback(
    (folderId: string, hex: string, gradientEndHex?: string, name?: string) => {
      setFolders((prev) =>
        prev.map((f) =>
          f.id === folderId
            ? {
                ...f,
                design: {
                  ...f.design,
                  cover: null,
                  color: {
                    ...f.design.color,
                    hex,
                    gradientEndHex: gradientEndHex ?? hex,
                    tabHex: undefined,
                  },
                },
                updatedAt: 'Just now',
              }
            : f
        )
      );
      if (selectedFolderIds.includes(folderId)) {
        setDesign((prev) => ({
          ...prev,
          cover: null,
          color: {
            ...prev.color,
            hex,
            gradientEndHex: gradientEndHex ?? hex,
            tabHex: undefined,
          },
        }));
      }
      pushToast(`Changed color to ${name || hex}`, 'Updated in Explorer preview.', 'success');
    },
    [selectedFolderIds, pushToast]
  );

  const handleRestoreFolderDefault = useCallback(
    (folderId: string) => {
      const plain = makePlainDesign(DEFAULT_YELLOW_HEX, '#EAB308');
      setFolders((prev) =>
        prev.map((f) =>
          f.id === folderId ? { ...f, design: cloneDesign(plain), updatedAt: 'Just now' } : f
        )
      );
      pushToast('Restored default icon', 'Reverted to standard yellow folder.', 'info');
    },
    [pushToast]
  );

  const handleDeleteFolder = useCallback(
    (folderId: string) => {
      setFolders((prev) => prev.filter((f) => f.id !== folderId));
      setSelectedFolderIds((prev) => prev.filter((id) => id !== folderId));
      pushToast('Folder removed', undefined, 'info');
    },
    [pushToast]
  );

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameTarget.value.trim()) return;
    const nextName = renameTarget.value.trim();
    setFolders((prev) =>
      prev.map((f) => (f.id === renameTarget.id ? { ...f, name: nextName, updatedAt: 'Just now' } : f))
    );
    setRenameTarget(null);
    pushToast(`Renamed to "${nextName}"`, undefined, 'info');
  };

  const handleSmartOrganize = useCallback(
    (scheme: 'priority' | 'minimal' | 'reset') => {
      if (scheme === 'reset') {
        const plain = makePlainDesign(DEFAULT_YELLOW_HEX, '#EAB308');
        setFolders((prev) => prev.map((f) => ({ ...f, design: cloneDesign(plain) })));
        pushToast('Reset all folders', 'Restored classic yellow folders.', 'info');
        return;
      }

      const categoryPalette: Record<VirtualFolder['category'], [string, string]> = {
        Priority: ['#E53935', '#B71C1C'],
        Work: ['#1E88E5', '#1565C0'],
        Personal: ['#EC407A', '#AD1457'],
        Media: ['#8E24AA', '#6A1B9A'],
        Archive: ['#78909C', '#455A64'],
        Custom: ['#43A047', '#2E7D32'],
      };

      setFolders((prev) =>
        prev.map((f) => {
          const [start, end] = categoryPalette[f.category];
          return {
            ...f,
            design: {
              ...f.design,
              cover: f.name === 'Personal' || f.name === 'Vacation' || f.name === 'Photos' ? f.design.cover : null,
              color: {
                ...f.design.color,
                hex: start,
                gradientEndHex: end,
                useGradient: true,
                tabHex: undefined,
              },
            },
          };
        })
      );
      pushToast('Smart Color-Coding applied', 'Organized by Priority, Work, Personal, and Media.', 'success');
    },
    [pushToast]
  );

  const handleSavePreset = useCallback(
    (name: string) => {
      const preset: SavedPreset = {
        id: `preset-${Date.now()}`,
        name,
        createdAt: 'Saved',
        design: cloneDesign(design),
      };
      setPresets((prev) => [preset, ...prev]);
      pushToast(`Saved preset "${name}"`, 'Available anytime in your Library.', 'success');
    },
    [design, pushToast]
  );

  const handleAddCustomColor = useCallback(
    (hex: string) => {
      const upper = hex.toUpperCase();
      setCustomColors((prev) => (prev.includes(upper) ? prev : [upper, ...prev.slice(0, 17)]));
      pushToast(`Saved ${upper}`, 'Added to My Colors palette.', 'success');
    },
    [pushToast]
  );

  const handleRemoveCustomColor = useCallback((hex: string) => {
    setCustomColors((prev) => prev.filter((c) => c !== hex));
  }, []);

  const handleRecordRecentEmoji = useCallback((emoji: string) => {
    setRecentEmojis((prev) => [emoji, ...prev.filter((e) => e !== emoji)].slice(0, 12));
  }, []);

  const handleToggleFavoriteEmoji = useCallback((emoji: string) => {
    setFavoriteEmojis((prev) =>
      prev.includes(emoji) ? prev.filter((e) => e !== emoji) : [emoji, ...prev]
    );
  }, []);

  const handleRecordRecentIcon = useCallback((id: string) => {
    setRecentIconIds((prev) => [id, ...prev.filter((i) => i !== id)].slice(0, 8));
  }, []);

  const handleToggleFavoriteIcon = useCallback((id: string) => {
    setFavoriteIconIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [id, ...prev]
    );
  }, []);

  const primaryFolder = folders.find((f) => f.id === selectedFolderIds[0]) || folders[0];

  const handleExportIco = useCallback(async () => {
    try {
      const name = primaryFolder?.name || 'folder-icon';
      const filename = await downloadIco(design, name);
      pushToast('Downloaded .ICO file', `${filename} (16–256px multi-size)`, 'success');
    } catch {
      pushToast('Export failed', 'Please try again.', 'warning');
    }
  }, [design, primaryFolder, pushToast]);

  const handleExportPng = useCallback(async () => {
    try {
      const name = primaryFolder?.name || 'folder-icon';
      const filename = await downloadPng(design, name, 512);
      pushToast('Downloaded PNG', `${filename} (512×512 transparent)`, 'success');
    } catch {
      pushToast('Export failed', 'Please try again.', 'warning');
    }
  }, [design, primaryFolder, pushToast]);

  const handleExportBundleZip = useCallback(async () => {
    try {
      const name = primaryFolder?.name || 'folder-icon';
      const filename = await downloadWindowsBundleZip(
        design,
        name,
        primaryFolder?.applyToSubfolders ?? false
      );
      pushToast('Downloaded Windows bundle', `${filename} (ICO + desktop.ini + .bat)`, 'success');
    } catch {
      pushToast('Export failed', 'Please try again.', 'warning');
    }
  }, [design, primaryFolder, pushToast]);

  const handleExportFolderIcoById = useCallback(
    async (folderId: string) => {
      const folder = folders.find((f) => f.id === folderId);
      if (!folder) return;
      const filename = await downloadIco(folder.design, folder.name);
      pushToast('Downloaded .ICO', filename, 'success');
    },
    [folders, pushToast]
  );

  const handleExportFolderZipById = useCallback(
    async (folderId: string) => {
      const folder = folders.find((f) => f.id === folderId);
      if (!folder) return;
      const filename = await downloadWindowsBundleZip(folder.design, folder.name, folder.applyToSubfolders);
      pushToast('Downloaded bundle (.zip)', filename, 'success');
    },
    [folders, pushToast]
  );

  const handleExportAllZip = useCallback(async () => {
    try {
      pushToast('Packaging icon pack...', `Rendering ${folders.length} multi-size folder icons.`, 'info');
      const filename = await downloadBatchFoldersZip(folders);
      pushToast('Batch pack ready', filename, 'success');
    } catch {
      pushToast('Batch export failed', 'Please try again.', 'warning');
    }
  }, [folders, pushToast]);

  const handleFolderContextMenu = useCallback((e: React.MouseEvent, folder: VirtualFolder) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, folderId: folder.id });
  }, []);

  const contextFolder = contextMenu ? folders.find((f) => f.id === contextMenu.folderId) : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F5F8] dark:bg-slate-950 text-[#111827] dark:text-slate-100 transition-colors">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onQuickExportIco={handleExportIco}
      />
      <MobileNavBar activeView={activeView} onSelectView={setActiveView} />

      <main className="flex-1">
        {activeView === 'thispc' && (
          <ThisPcView
            studioDesign={design}
            onRecordChange={(entry) =>
              setRecentChanges((prev) => [entry, ...prev].slice(0, 20))
            }
            onOpenStudio={() => setActiveView('studio')}
            onNotify={pushToast}
          />
        )}

        {activeView === 'changer' && (
          <WindowsChangerView
            studioDesign={design}
            recentChanges={recentChanges}
            onRecordChange={(entry) =>
              setRecentChanges((prev) => [entry, ...prev].slice(0, 20))
            }
            onClearHistory={() => {
              setRecentChanges([]);
              pushToast('History cleared', undefined, 'info');
            }}
            onOpenStudio={() => setActiveView('studio')}
            onNotify={pushToast}
          />
        )}

        {activeView === 'studio' && (
          <StudioView
            design={design}
            onUpdateDesign={handleUpdateDesign}
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            folders={folders}
            selectedFolderIds={selectedFolderIds}
            onSelectFolderIds={setSelectedFolderIds}
            onLoadFolderIntoStudio={handleLoadFolderIntoStudio}
            onAddFolder={(name, path) => handleAddFolder(name, path, 'Custom')}
            onApplyToSelected={handleApplyToSelected}
            onRestoreSelectedDefault={handleRestoreSelectedDefault}
            onToggleFolderOption={handleToggleFolderOption}
            onFolderContextMenu={handleFolderContextMenu}
            onSavePreset={handleSavePreset}
            customColors={customColors}
            onAddCustomColor={handleAddCustomColor}
            onRemoveCustomColor={handleRemoveCustomColor}
            recentEmojis={recentEmojis}
            favoriteEmojis={favoriteEmojis}
            onToggleFavoriteEmoji={handleToggleFavoriteEmoji}
            onRecordRecentEmoji={handleRecordRecentEmoji}
            recentIconIds={recentIconIds}
            favoriteIconIds={favoriteIconIds}
            onToggleFavoriteIcon={handleToggleFavoriteIcon}
            onRecordRecentIcon={handleRecordRecentIcon}
            onExportIco={handleExportIco}
            onExportPng={handleExportPng}
            onExportBundleZip={handleExportBundleZip}
            onOpenGuide={() => setActiveView('guide')}
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
          />
        )}

        {activeView === 'explorer' && (
          <ExplorerView
            folders={folders}
            onOpenFolderInStudio={handleLoadFolderIntoStudio}
            onFolderContextMenu={handleFolderContextMenu}
            onAddFolder={handleAddFolder}
            onSmartOrganize={handleSmartOrganize}
            onExportAllZip={handleExportAllZip}
          />
        )}

        {activeView === 'library' && (
          <LibraryView
            presets={presets}
            customColors={customColors}
            folders={folders}
            onApplyPresetToStudio={(preset) => {
              setDesign(cloneDesign(preset.design));
              setActiveView('studio');
              pushToast(`Loaded "${preset.name}"`, 'Ready to edit or export.', 'info');
            }}
            onDeletePreset={(id) => {
              setPresets((prev) => prev.filter((p) => p.id !== id));
              pushToast('Preset removed', undefined, 'info');
            }}
            onDownloadPresetIco={async (preset) => {
              const fn = await downloadIco(preset.design, preset.name);
              pushToast('Downloaded .ICO', fn, 'success');
            }}
            onRemoveCustomColor={handleRemoveCustomColor}
            onUseCustomColor={(hex) => {
              setDesign((prev) => ({
                ...prev,
                color: { ...prev.color, hex, gradientEndHex: hex, tabHex: undefined },
              }));
              setActiveTab('color');
              setActiveView('studio');
            }}
            onExportAllZip={handleExportAllZip}
            onExportSingleFolderZip={(folder) => handleExportFolderZipById(folder.id)}
          />
        )}

        {activeView === 'guide' && (
          <GuideView
            onGoToStudio={() => setActiveView('studio')}
            onGoToExplorer={() => setActiveView('explorer')}
          />
        )}
      </main>

      <footer className="py-5 px-6 border-t border-slate-200/80 dark:border-slate-800/80 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2 max-w-[1440px] w-full mx-auto">
        <span>FolderIco Colours</span>
        <span>All colors, icons, covers, stickers, and multi-size .ICO exports work 100% locally in your browser.</span>
      </footer>

      {/* Authentic Windows-style Right-Click Context Menu */}
      {contextMenu && contextFolder && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          folder={contextFolder}
          onClose={() => setContextMenu(null)}
          onApplyColor={handleApplyQuickColor}
          onRestoreDefault={handleRestoreFolderDefault}
          onOpenInStudio={(id) => {
            const target = folders.find((f) => f.id === id);
            if (target) handleLoadFolderIntoStudio(target);
          }}
          onRename={(id) => {
            const target = folders.find((f) => f.id === id);
            if (target) setRenameTarget({ id: target.id, value: target.name });
          }}
          onExportIco={handleExportFolderIcoById}
          onExportZip={handleExportFolderZipById}
          onDelete={handleDeleteFolder}
        />
      )}

      {/* Clean inline Rename modal */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setRenameTarget(null)}
        >
          <form
            onSubmit={handleRenameSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-5 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Rename folder
            </h2>
            <input
              type="text"
              value={renameTarget.value}
              onChange={(e) => setRenameTarget({ ...renameTarget, value: e.target.value })}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:border-[#2563EB]"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
