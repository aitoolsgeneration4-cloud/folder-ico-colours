import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronRight,
  Download,
  FolderPlus,
  HardDrive,
  Info,
  Laptop,
  LayoutGrid,
  List,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sun,
  Trash2,
  Wand2,
} from 'lucide-react';
import { CHANGER_COLORS } from '../data/changerColors';
import { DEFAULT_YELLOW_HEX, makePlainDesign } from '../data/presets';
import { FolderDesign } from '../types/folder';
import { normalizeHex, shiftLightness } from '../utils/colorMath';
import { downloadWindowsCompanionZip } from '../utils/companionApp';
import {
  StoredMountRecord,
  deleteMountedRoot,
  loadMountedRoots,
  saveMountedRoot,
} from '../utils/handleStore';
import { renderDesignToIcoBlob } from '../utils/iconExporter';
import {
  APPLY_BAT_FILENAME,
  BATCH_APPLY_BAT_FILENAME,
  FSADirectoryHandleLike,
  FSAStartIn,
  ICON_FILENAME,
  RESTORE_BAT_FILENAME,
  RealFolderEntry,
  RecentFolderChange,
  ensureReadWritePermission,
  isFileSystemAccessSupported,
  listSubdirectories,
  pickWindowsFolder,
  queryHandlePermissionState,
  resetIconFilesInFolder,
  writeBatchApplyScriptToFolder,
  writeIconFilesToFolder,
} from '../utils/windowsFolderApi';
import { FolderCanvas } from './FolderCanvas';

interface BreadcrumbNode {
  name: string;
  handle: FSADirectoryHandleLike;
}

interface MountedRootUI extends StoredMountRecord {
  permission: 'granted' | 'prompt' | 'denied';
}

interface ThisPcViewProps {
  studioDesign: FolderDesign;
  onRecordChange: (entry: RecentFolderChange) => void;
  onOpenStudio: () => void;
  onNotify: (title: string, description?: string, tone?: 'success' | 'info' | 'warning') => void;
}

interface StatusBanner {
  tone: 'info' | 'success' | 'warning' | 'error';
  title: string;
  detail: string;
}

const FOLDER_COLORS_STORAGE_KEY = 'folderico_thispc_colors_v1';

function loadSavedFolderColors(): Record<string, { hex: string; endHex: string; name: string }> {
  try {
    const raw = localStorage.getItem(FOLDER_COLORS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, { hex: string; endHex: string; name: string }>;
  } catch {
    return {};
  }
}

function saveFolderColors(map: Record<string, { hex: string; endHex: string; name: string }>) {
  try {
    localStorage.setItem(FOLDER_COLORS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

const QUICK_LOCATIONS: Array<{ id: FSAStartIn; label: string }> = [
  { id: 'desktop', label: 'Desktop' },
  { id: 'documents', label: 'Documents' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'pictures', label: 'Pictures' },
  { id: 'music', label: 'Music' },
  { id: 'videos', label: 'Videos' },
];

export function ThisPcView({
  studioDesign,
  onRecordChange,
  onOpenStudio,
  onNotify,
}: ThisPcViewProps) {
  const fsaSupported = useMemo(() => isFileSystemAccessSupported(), []);
  const plainYellow = useMemo(() => makePlainDesign(DEFAULT_YELLOW_HEX, '#EAB308'), []);

  const [mounts, setMounts] = useState<MountedRootUI[]>([]);
  const [loadingMounts, setLoadingMounts] = useState(true);

  const [activeMountId, setActiveMountId] = useState<string | null>(null);
  const [pathStack, setPathStack] = useState<BreadcrumbNode[]>([]);
  const [entries, setEntries] = useState<RealFolderEntry[]>([]);
  const [fileCount, setFileCount] = useState<number>(0);
  const [loadingDir, setLoadingDir] = useState(false);

  const [selectedNames, setSelectedNames] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [explorerDark, setExplorerDark] = useState(false);

  const [colorMode, setColorMode] = useState<'preset' | 'custom' | 'studio'>('preset');
  const [selectedColorId, setSelectedColorId] = useState<string>('c-blue');
  const [customHex, setCustomHex] = useState<string>('#2563EB');

  const [appliedColors, setAppliedColors] = useState<
    Record<string, { hex: string; endHex: string; name: string }>
  >(() => loadSavedFolderColors());

  // Track which relative folders have been written inside each mount for batch activation
  const [writtenRelMap, setWrittenRelMap] = useState<Record<string, string[]>>({});

  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<StatusBanner | null>(null);

  const activeMount = useMemo(
    () => mounts.find((m) => m.id === activeMountId) || null,
    [mounts, activeMountId]
  );

  const currentDirHandle = pathStack.length > 0 ? pathStack[pathStack.length - 1].handle : null;

  const currentRelPrefix = useMemo(() => {
    if (pathStack.length <= 1) return '';
    return pathStack
      .slice(1)
      .map((n) => n.name)
      .join('/');
  }, [pathStack]);

  const activeColorPreset = useMemo(
    () => CHANGER_COLORS.find((c) => c.id === selectedColorId) || CHANGER_COLORS[1],
    [selectedColorId]
  );

  const activeDesign: FolderDesign = useMemo(() => {
    if (colorMode === 'studio') return studioDesign;
    if (colorMode === 'custom') {
      const hex = normalizeHex(customHex);
      return makePlainDesign(hex, shiftLightness(hex, -14));
    }
    return makePlainDesign(activeColorPreset.hex, activeColorPreset.endHex);
  }, [colorMode, studioDesign, customHex, activeColorPreset]);

  const activeColorMeta = useMemo(() => {
    if (colorMode === 'studio') {
      return {
        name: 'Studio Design',
        hex: studioDesign.color.hex,
        endHex: studioDesign.color.gradientEndHex,
        source: 'studio' as const,
      };
    }
    if (colorMode === 'custom') {
      const hex = normalizeHex(customHex);
      return {
        name: `Custom ${hex}`,
        hex,
        endHex: shiftLightness(hex, -14),
        source: 'color' as const,
      };
    }
    return {
      name: activeColorPreset.name,
      hex: activeColorPreset.hex,
      endHex: activeColorPreset.endHex,
      source: 'color' as const,
    };
  }, [colorMode, studioDesign.color.hex, studioDesign.color.gradientEndHex, customHex, activeColorPreset]);

  // Load previously mounted local disks/folders from IndexedDB on mount
  useEffect(() => {
    let active = true;
    (async () => {
      const saved = await loadMountedRoots();
      if (!active) return;
      const hydrated: MountedRootUI[] = [];
      for (const rec of saved) {
        const perm = await queryHandlePermissionState(rec.handle);
        hydrated.push({ ...rec, permission: perm });
      }
      setMounts(hydrated);
      setLoadingMounts(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const readDirectory = useCallback(async (handle: FSADirectoryHandleLike) => {
    setLoadingDir(true);
    setBanner(null);
    setSelectedNames([]);
    const res = await listSubdirectories(handle);
    setLoadingDir(false);
    if (!res.ok) {
      setEntries([]);
      setFileCount(0);
      setBanner({
        tone: 'error',
        title: 'Could not read folders in this location',
        detail: res.message,
      });
      return;
    }
    setEntries(res.folders);
    setFileCount(res.fileCount);
  }, []);

  const openMountRoot = useCallback(
    async (mount: MountedRootUI) => {
      const granted = await ensureReadWritePermission(mount.handle);
      if (!granted) {
        setMounts((prev) =>
          prev.map((m) => (m.id === mount.id ? { ...m, permission: 'denied' } : m))
        );
        setBanner({
          tone: 'warning',
          title: `Permission needed for "${mount.label}"`,
          detail: 'Click Allow when your browser asks for access so FolderIco Colours can list and update folders.',
        });
        return;
      }

      setMounts((prev) =>
        prev.map((m) => (m.id === mount.id ? { ...m, permission: 'granted' } : m))
      );
      setActiveMountId(mount.id);
      setPathStack([{ name: mount.label, handle: mount.handle }]);
      setSearch('');
      await readDirectory(mount.handle);
    },
    [readDirectory]
  );

  const handleAddMount = async (startIn?: FSAStartIn, labelHint?: string) => {
    setBanner(null);
    const result = await pickWindowsFolder({
      id: startIn ? `folderico-mount-${startIn}` : 'folderico-mount-disk',
      startIn,
      mode: 'readwrite',
    });

    if (result.status === 'unsupported') {
      setBanner({
        tone: 'info',
        title: 'Browser does not support direct disk access',
        detail:
          'Open FolderIco Colours in Google Chrome or Microsoft Edge on Windows to mount your drives and folders, or download the native Windows App (.zip) which automatically shows every drive in This PC.',
      });
      return;
    }
    if (result.status === 'cancelled') return;
    if (result.status === 'error') {
      setBanner({
        tone: 'error',
        title: 'Could not add local disk or folder',
        detail: result.message,
      });
      return;
    }

    const name = result.handle.name || labelHint || 'Local Folder';
    const isDriveLetter = /^[a-zA-Z]:\\?$/.test(name);
    const label = isDriveLetter
      ? `Local Disk (${name.replace(/\\/, '').toUpperCase()})`
      : labelHint && name.toLowerCase() !== labelHint.toLowerCase()
        ? name
        : name;

    const existing = mounts.find((m) => m.label === label && m.handle.name === result.handle.name);
    if (existing) {
      await openMountRoot({ ...existing, handle: result.handle, permission: result.permission });
      return;
    }

    const record: StoredMountRecord = {
      id: `mount-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      driveHint: isDriveLetter ? name : startIn,
      handle: result.handle,
      addedAt: new Date().toLocaleDateString(),
    };

    await saveMountedRoot(record);
    const uiRecord: MountedRootUI = { ...record, permission: result.permission };
    setMounts((prev) => [...prev, uiRecord]);
    onNotify(`Mounted "${label}"`, 'Browsing real subfolders inside This PC.', 'success');
    await openMountRoot(uiRecord);
  };

  const handleRemoveMount = async (mountId: string) => {
    await deleteMountedRoot(mountId);
    setMounts((prev) => prev.filter((m) => m.id !== mountId));
    if (activeMountId === mountId) {
      setActiveMountId(null);
      setPathStack([]);
      setEntries([]);
      setSelectedNames([]);
      setBanner(null);
    }
    onNotify('Removed from This PC', 'Your real files on disk were not affected.', 'info');
  };

  const handleNavigateInto = async (entry: RealFolderEntry) => {
    const nextStack = [...pathStack, { name: entry.name, handle: entry.handle }];
    setPathStack(nextStack);
    setSearch('');
    await readDirectory(entry.handle);
  };

  const handleGoToThisPc = () => {
    setActiveMountId(null);
    setPathStack([]);
    setEntries([]);
    setSelectedNames([]);
    setSearch('');
    setBanner(null);
  };

  const handleGoUp = async () => {
    if (pathStack.length <= 1) {
      handleGoToThisPc();
      return;
    }
    const nextStack = pathStack.slice(0, -1);
    setPathStack(nextStack);
    setSearch('');
    await readDirectory(nextStack[nextStack.length - 1].handle);
  };

  const handleJumpBreadcrumb = async (idx: number) => {
    if (idx >= pathStack.length - 1) return;
    const nextStack = pathStack.slice(0, idx + 1);
    setPathStack(nextStack);
    setSearch('');
    await readDirectory(nextStack[nextStack.length - 1].handle);
  };

  const handleRefresh = async () => {
    if (!currentDirHandle) return;
    await readDirectory(currentDirHandle);
    onNotify('Refreshed folders', undefined, 'info');
  };

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((e) => e.name.toLowerCase().includes(q));
  }, [entries, search]);

  const toggleSelectFolder = (name: string, multi: boolean) => {
    setSelectedNames((prev) => {
      if (multi) {
        return prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name];
      }
      if (prev.length === 1 && prev[0] === name) {
        return [];
      }
      return [name];
    });
  };

  const handleSelectAllVisible = () => {
    if (selectedNames.length === filteredEntries.length && filteredEntries.length > 0) {
      setSelectedNames([]);
    } else {
      setSelectedNames(filteredEntries.map((e) => e.name));
    }
  };

  const getFolderStorageKey = useCallback(
    (folderName: string) => {
      if (!activeMountId) return folderName;
      const rel = currentRelPrefix ? `${currentRelPrefix}/${folderName}` : folderName;
      return `${activeMountId}::${rel}`;
    },
    [activeMountId, currentRelPrefix]
  );

  const handleApplyToSelected = async () => {
    if (!activeMount || selectedNames.length === 0) return;
    setBusy(true);
    setBanner(null);

    try {
      const icoBlob = await renderDesignToIcoBlob(activeDesign);
      let okCount = 0;
      const failedNames: string[] = [];
      const newApplied = { ...appliedColors };
      const addedRels: string[] = [];

      for (const folderName of selectedNames) {
        const entry = entries.find((e) => e.name === folderName);
        if (!entry) continue;
        const res = await writeIconFilesToFolder(entry.handle, icoBlob);
        if (res.ok) {
          okCount += 1;
          const rel = currentRelPrefix ? `${currentRelPrefix}/${folderName}` : folderName;
          addedRels.push(rel);
          newApplied[getFolderStorageKey(folderName)] = {
            hex: activeColorMeta.hex,
            endHex: activeColorMeta.endHex,
            name: activeColorMeta.name,
          };
          onRecordChange({
            id: `chg-${Date.now()}-${okCount}`,
            folderName: `${activeMount.label} / ${rel}`,
            iconName: activeColorMeta.name,
            iconHex: activeColorMeta.hex,
            source: activeColorMeta.source,
            action: 'written',
            statusNote: `Files written via This PC — run ${APPLY_BAT_FILENAME} or ${BATCH_APPLY_BAT_FILENAME}`,
            timestamp: new Date().toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }),
          });
        } else {
          failedNames.push(folderName);
        }
      }

      if (okCount > 0) {
        setAppliedColors(newApplied);
        saveFolderColors(newApplied);
        setWrittenRelMap((prev) => {
          const existing = prev[activeMount.id] || [];
          const merged = Array.from(new Set([...existing, ...addedRels]));
          return { ...prev, [activeMount.id]: merged };
        });

        // Update folder badges in UI immediately
        setEntries((prev) =>
          prev.map((e) =>
            selectedNames.includes(e.name) && !failedNames.includes(e.name)
              ? { ...e, hasCustomIconFile: true, hasDesktopIni: true }
              : e
          )
        );
      }

      if (okCount > 0 && failedNames.length === 0) {
        setBanner({
          tone: 'warning',
          title: `Wrote ${activeColorMeta.name} icon files to ${okCount} folder${okCount > 1 ? 's' : ''} — run activation script to show in Explorer`,
          detail:
            okCount > 1
              ? `Click "Save Batch Script" below to create ${BATCH_APPLY_BAT_FILENAME} inside "${activeMount.label}" so you can activate all ${okCount} folders in one double-click (browsers cannot change NTFS folder attributes directly).`
              : `Open "${selectedNames[0]}" in Windows Explorer and double-click "${APPLY_BAT_FILENAME}" to activate the icon, or use the Windows Companion App.`,
        });
        onNotify(
          `Prepared ${okCount} folder${okCount > 1 ? 's' : ''}`,
          `Colour: ${activeColorMeta.name}`,
          'success'
        );
      } else if (okCount > 0 && failedNames.length > 0) {
        setBanner({
          tone: 'warning',
          title: `Updated ${okCount} folder(s), failed on ${failedNames.length}`,
          detail: `Skipped: ${failedNames.join(', ')}. Windows may restrict write access to protected system folders.`,
        });
      } else {
        setBanner({
          tone: 'error',
          title: 'Could not write icon files',
          detail: `Permission denied or protected folder: ${failedNames.join(', ')}`,
        });
      }
    } catch (err) {
      setBanner({
        tone: 'error',
        title: 'Failed to encode folder icon',
        detail: err instanceof Error ? err.message : 'Unexpected error.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResetSelected = async () => {
    if (!activeMount || selectedNames.length === 0) return;
    setBusy(true);
    setBanner(null);

    try {
      let okCount = 0;
      const newApplied = { ...appliedColors };

      for (const folderName of selectedNames) {
        const entry = entries.find((e) => e.name === folderName);
        if (!entry) continue;
        const res = await resetIconFilesInFolder(entry.handle);
        if (res.ok) {
          okCount += 1;
          delete newApplied[getFolderStorageKey(folderName)];
          const rel = currentRelPrefix ? `${currentRelPrefix}/${folderName}` : folderName;
          onRecordChange({
            id: `chg-${Date.now()}-${okCount}`,
            folderName: `${activeMount.label} / ${rel}`,
            iconName: 'Original Yellow',
            iconHex: DEFAULT_YELLOW_HEX,
            source: 'color',
            action: 'reset',
            statusNote: `Removed icon files — run ${RESTORE_BAT_FILENAME} to finish restoring`,
            timestamp: new Date().toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }),
          });
        }
      }

      setAppliedColors(newApplied);
      saveFolderColors(newApplied);
      setEntries((prev) =>
        prev.map((e) =>
          selectedNames.includes(e.name)
            ? { ...e, hasCustomIconFile: false, hasDesktopIni: false }
            : e
        )
      );

      setBanner({
        tone: okCount > 0 ? 'warning' : 'error',
        title:
          okCount > 0
            ? `Reset prepared for ${okCount} folder${okCount > 1 ? 's' : ''}`
            : 'Could not reset selected folders',
        detail:
          okCount > 0
            ? `Removed FolderIco files. Double-click "${RESTORE_BAT_FILENAME}" inside each folder to clear Windows' Read-Only attribute and restore default yellow.`
            : 'Permission was denied for the selected folders.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBatchScript = async () => {
    if (!activeMount) return;
    const savedPaths = writtenRelMap[activeMount.id] || [];
    const targetPaths =
      savedPaths.length > 0
        ? savedPaths
        : entries
            .filter((e) => e.hasCustomIconFile || e.hasDesktopIni)
            .map((e) => (currentRelPrefix ? `${currentRelPrefix}/${e.name}` : e.name));

    if (targetPaths.length === 0) {
      setBanner({
        tone: 'info',
        title: 'No customised folders to activate yet',
        detail: 'Select one or more folders, apply a colour first, then click Save Batch Script.',
      });
      return;
    }

    const res = await writeBatchApplyScriptToFolder(activeMount.handle, targetPaths);
    if (!res.ok) {
      setBanner({
        tone: 'error',
        title: 'Could not save batch script',
        detail: res.message,
      });
      return;
    }

    setBanner({
      tone: 'success',
      title: `Saved ${res.filename} inside "${activeMount.label}"`,
      detail: `Open "${activeMount.label}" in Windows File Explorer and double-click "${res.filename}" once to activate all ${targetPaths.length} folder icon${targetPaths.length > 1 ? 's' : ''} together.`,
    });
    onNotify(`Saved ${res.filename}`, `Covers ${targetPaths.length} folder(s)`, 'success');
  };

  const handleDownloadCompanion = async () => {
    try {
      const filename = await downloadWindowsCompanionZip();
      onNotify(
        'Downloaded Windows App (.zip)',
        `Extract ${filename} and run Launch-FolderIco-Colours.bat to browse all drives natively.`,
        'success'
      );
    } catch {
      onNotify('Download failed', 'Could not package Windows app.', 'warning');
    }
  };

  const totalPendingInMount = activeMount ? (writtenRelMap[activeMount.id] || []).length : 0;

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
            This PC — Local Disks & Folders
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Mount your laptop&apos;s real drives (<span className="font-mono text-xs">C:</span>, <span className="font-mono text-xs">D:</span>, <span className="font-mono text-xs">E:</span>) or user folders to browse every subfolder inside and apply custom colours in bulk.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleAddMount()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <FolderPlus className="w-4 h-4 shrink-0" />
            <span>Add Drive / Folder</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCompanion}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <Laptop className="w-4 h-4 shrink-0" />
            <span>Windows App (.zip)</span>
          </button>
        </div>
      </div>

      {/* Main Windows 11 File Explorer Window */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden flex flex-col min-h-[580px]">
        {/* Address & Toolbar Row */}
        <div className="px-3.5 py-2.5 bg-slate-50/90 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleGoUp}
              disabled={!activeMount}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
              title="Back / Up"
              aria-label="Go up one folder"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleGoUp}
              disabled={!activeMount}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
              title="Parent folder"
              aria-label="Go to parent folder"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={!currentDirHandle}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
              title="Refresh folders"
              aria-label="Refresh folders"
            >
              <RefreshCw className={`w-4 h-4 ${loadingDir ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Breadcrumb Address Bar */}
          <div className="flex-1 min-w-[200px] h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center gap-1 overflow-x-auto text-xs sm:text-sm">
            <button
              type="button"
              onClick={handleGoToThisPc}
              className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100 hover:text-[#2563EB] whitespace-nowrap cursor-pointer shrink-0"
            >
              <Laptop className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>This PC</span>
            </button>
            {pathStack.map((node, idx) => (
              <React.Fragment key={`${node.name}-${idx}`}>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <button
                  type="button"
                  onClick={() => handleJumpBreadcrumb(idx)}
                  className={`whitespace-nowrap cursor-pointer shrink-0 hover:text-[#2563EB] ${
                    idx === pathStack.length - 1
                      ? 'font-semibold text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {node.name}
                </button>
              </React.Fragment>
            ))}
          </div>

          {/* Search box */}
          {activeMount && (
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search folders..."
                className="w-full h-9 pl-8 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:border-[#2563EB]"
              />
            </div>
          )}

          {/* View + Theme Toggles */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800'
              }`}
              title="Icon grid view"
              aria-label="Icon grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800'
              }`}
              title="List view"
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setExplorerDark((v) => !v)}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              title="Toggle Explorer Light/Dark"
              aria-label="Toggle Explorer theme"
            >
              {explorerDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Body: Left Sidebar + Right Explorer Area */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)] min-h-0">
          {/* Left Navigation Pane */}
          <aside className="bg-slate-50/60 dark:bg-slate-950/30 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 p-3 space-y-4">
            <div>
              <button
                type="button"
                onClick={handleGoToThisPc}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  !activeMount
                    ? 'bg-[#2563EB]/10 text-[#2563EB] dark:text-blue-400'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                <Laptop className="w-4 h-4 shrink-0" />
                <span>This PC</span>
                <span className="ml-auto text-[10.5px] font-mono opacity-70">{mounts.length}</span>
              </button>

              {mounts.length > 0 && (
                <div className="mt-1.5 space-y-1 pl-2">
                  {mounts.map((mount) => {
                    const isActive = activeMountId === mount.id;
                    return (
                      <div
                        key={mount.id}
                        className={`group flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors ${
                          isActive
                            ? 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold shadow-2xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/60 border border-transparent'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => openMountRoot(mount)}
                          className="flex items-center gap-2 flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <HardDrive
                            className={`w-3.5 h-3.5 shrink-0 ${
                              mount.permission === 'granted'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-500'
                            }`}
                          />
                          <span className="truncate">{mount.label}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveMount(mount.id)}
                          className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-red-500 cursor-pointer transition-opacity"
                          title={`Unmount ${mount.label}`}
                          aria-label={`Unmount ${mount.label}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
              <div className="px-2 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                Quick Add Location
              </div>
              <div className="grid grid-cols-2 md:grid-cols-1 gap-1">
                {QUICK_LOCATIONS.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => handleAddMount(loc.id, loc.label)}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer text-left"
                  >
                    <FolderPlus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{loc.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 px-2 space-y-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                Browser privacy note
              </p>
              <p>
                Web apps can only see drives you explicitly add. For automatic full-PC drive scanning, download the <button type="button" onClick={handleDownloadCompanion} className="text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer">Windows App (.zip)</button>.
              </p>
            </div>
          </aside>

          {/* Right Explorer Content */}
          <div
            className={`flex flex-col min-w-0 transition-colors ${
              explorerDark ? 'bg-[#191919] text-slate-100' : 'bg-white text-slate-900'
            }`}
          >
            {/* Status Banner */}
            {banner && (
              <div
                role="status"
                className={`m-4 mb-0 rounded-xl border px-4 py-3 text-xs leading-relaxed flex items-start gap-2.5 ${
                  banner.tone === 'error'
                    ? 'bg-red-50 border-red-200 text-red-900 dark:bg-red-950/50 dark:border-red-900 dark:text-red-200'
                    : banner.tone === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/50 dark:border-amber-900 dark:text-amber-200'
                      : banner.tone === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-900 dark:text-emerald-200'
                        : 'bg-blue-50 border-blue-200 text-blue-900 dark:bg-blue-950/50 dark:border-blue-900 dark:text-blue-200'
                }`}
              >
                {banner.tone === 'error' || banner.tone === 'warning' ? (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                ) : banner.tone === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5 flex-1">
                  <div className="font-semibold">{banner.title}</div>
                  <p className="opacity-90">{banner.detail}</p>
                </div>
              </div>
            )}

            {/* VIEW 1: THIS PC OVERVIEW (Mounted Drives) */}
            {!activeMount && (
              <div className="p-5 sm:p-6 flex-1 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Mounted Local Disks & Folders
                  </h2>
                  {fsaSupported ? (
                    <span className="inline-flex items-center gap-1.5 text-[11.5px] text-emerald-600 dark:text-emerald-400 font-medium">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Chrome/Edge File System Access ready
                    </span>
                  ) : (
                    <span className="text-[11.5px] text-amber-600 dark:text-amber-400 font-medium">
                      Use Chrome/Edge or the Windows Companion App
                    </span>
                  )}
                </div>

                {loadingMounts ? (
                  <div className="py-16 text-center text-sm text-slate-400">
                    Loading saved drives...
                  </div>
                ) : mounts.length === 0 ? (
                  <div
                    className={`rounded-2xl border border-dashed p-8 sm:p-12 text-center space-y-5 ${
                      explorerDark
                        ? 'border-slate-700 bg-slate-900/40'
                        : 'border-slate-300 bg-slate-50/70'
                    }`}
                  >
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center">
                      <HardDrive className="w-7 h-7" />
                    </div>
                    <div className="max-w-lg mx-auto space-y-2">
                      <h3 className="font-display text-lg font-bold">
                        Connect your laptop&apos;s drives or folders
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                        Click <strong>Add Drive / Folder</strong> to choose any local disk (like <span className="font-mono">D:\</span> or <span className="font-mono">E:\</span>) or folder (<span className="font-mono">Desktop</span>, <span className="font-mono">Documents</span>). Every real subfolder inside will appear here so you can change their colours together.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleAddMount()}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold shadow-xs cursor-pointer"
                      >
                        <FolderPlus className="w-4 h-4" />
                        <span>Add Drive / Folder</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadCompanion}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download Native Windows App</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {mounts.map((mount) => (
                      <div
                        key={mount.id}
                        className={`group rounded-xl border p-4 flex items-center gap-4 transition-all cursor-pointer ${
                          explorerDark
                            ? 'bg-slate-800/70 border-slate-700 hover:border-blue-500'
                            : 'bg-slate-50/70 border-slate-200 hover:border-[#2563EB] hover:bg-blue-50/30'
                        }`}
                        onClick={() => openMountRoot(mount)}
                      >
                        <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                          <HardDrive
                            className={`w-6 h-6 ${
                              mount.permission === 'granted'
                                ? 'text-[#2563EB]'
                                : 'text-amber-500'
                            }`}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate">{mount.label}</div>
                          <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                mount.permission === 'granted'
                                  ? 'bg-emerald-500'
                                  : 'bg-amber-500'
                              }`}
                            />
                            <span>
                              {mount.permission === 'granted'
                                ? 'Ready to browse'
                                : 'Click to reconnect'}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveMount(mount.id);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          title={`Remove ${mount.label}`}
                          aria-label={`Remove ${mount.label}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() => handleAddMount()}
                      className={`rounded-xl border border-dashed p-4 flex items-center justify-center gap-2 text-sm font-semibold transition-colors cursor-pointer min-h-[82px] ${
                        explorerDark
                          ? 'border-slate-700 text-slate-300 hover:border-blue-500 hover:text-blue-400'
                          : 'border-slate-300 text-slate-600 hover:border-[#2563EB] hover:text-[#2563EB] hover:bg-blue-50/30'
                      }`}
                    >
                      <FolderPlus className="w-5 h-5" />
                      <span>Mount Another Disk / Folder</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* VIEW 2: REAL SUBFOLDER LISTING */}
            {activeMount && (
              <>
                {/* Sub-header info + select all + batch activate */}
                <div
                  className={`px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${
                    explorerDark
                      ? 'border-slate-800 text-slate-300'
                      : 'border-slate-100 text-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-medium">
                      {filteredEntries.length} folder{filteredEntries.length === 1 ? '' : 's'}
                      {fileCount > 0 ? ` · ${fileCount} file${fileCount === 1 ? '' : 's'} (hidden)` : ''}
                    </span>
                    {filteredEntries.length > 0 && (
                      <button
                        type="button"
                        onClick={handleSelectAllVisible}
                        className="text-[#2563EB] dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                      >
                        {selectedNames.length === filteredEntries.length
                          ? 'Clear Selection'
                          : 'Select All'}
                      </button>
                    )}
                    {selectedNames.length > 0 && (
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {selectedNames.length} selected
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveBatchScript}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer whitespace-nowrap"
                    title={`Save ${BATCH_APPLY_BAT_FILENAME} inside ${activeMount.label} to activate all coloured folders in one click`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      Save Batch Script{totalPendingInMount > 0 ? ` (${totalPendingInMount})` : ''}
                    </span>
                  </button>
                </div>

                {/* Folder Grid / List */}
                <div className="p-5 flex-1 overflow-y-auto studio-scroll">
                  {loadingDir ? (
                    <div className="py-16 text-center text-sm text-slate-400">
                      Reading folders from {activeMount.label}...
                    </div>
                  ) : filteredEntries.length === 0 ? (
                    <div className="py-16 text-center space-y-2">
                      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                        {search
                          ? `No folders match "${search}".`
                          : 'No subfolders inside this location.'}
                      </p>
                      <p className="text-xs text-slate-400">
                        Double-click another folder or go up to pick a different directory.
                      </p>
                    </div>
                  ) : viewMode === 'grid' ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                      {filteredEntries.map((entry) => {
                        const isSelected = selectedNames.includes(entry.name);
                        const savedCol = appliedColors[getFolderStorageKey(entry.name)];
                        const displayDesign = savedCol
                          ? makePlainDesign(savedCol.hex, savedCol.endHex)
                          : plainYellow;

                        return (
                          <div
                            key={entry.name}
                            onClick={(e) => toggleSelectFolder(entry.name, e.ctrlKey || e.metaKey || e.shiftKey)}
                            onDoubleClick={() => handleNavigateInto(entry)}
                            className={`group relative rounded-xl border p-3 flex flex-col items-center text-center transition-all cursor-pointer select-none ${
                              isSelected
                                ? 'bg-blue-50/90 dark:bg-blue-950/60 border-[#2563EB] ring-1 ring-[#2563EB]/30'
                                : explorerDark
                                  ? 'bg-slate-800/30 border-slate-800 hover:bg-slate-800/80 hover:border-slate-700'
                                  : 'bg-slate-50/40 border-transparent hover:bg-slate-100/80 hover:border-slate-200'
                            }`}
                          >
                            {/* Checkbox for easy multi-select */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelectFolder(entry.name, true);
                              }}
                              aria-label={`Select ${entry.name}`}
                              className={`absolute top-2 left-2 w-4.5 h-4.5 rounded border flex items-center justify-center transition-opacity cursor-pointer ${
                                isSelected
                                  ? 'bg-[#2563EB] border-[#2563EB] text-white opacity-100'
                                  : 'bg-white/90 dark:bg-slate-900 border-slate-300 dark:border-slate-600 opacity-0 group-hover:opacity-100'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3" />}
                            </button>

                            {/* Open subfolder button */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleNavigateInto(entry);
                              }}
                              className="absolute top-2 right-2 p-1 rounded-md text-slate-400 hover:text-[#2563EB] hover:bg-white/80 dark:hover:bg-slate-800 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                              title={`Open ${entry.name}`}
                              aria-label={`Open ${entry.name}`}
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>

                            <FolderCanvas
                              design={displayDesign}
                              size={68}
                              className="transition-transform group-hover:-translate-y-0.5"
                            />
                            <span className="mt-2 text-xs font-medium leading-snug line-clamp-2 w-full break-words">
                              {entry.name}
                            </span>
                            {(savedCol || entry.hasCustomIconFile) && (
                              <span
                                className="mt-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                title={`Contains ${ICON_FILENAME} / desktop.ini`}
                              >
                                {savedCol ? savedCol.name : 'Custom ICO'}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredEntries.map((entry) => {
                        const isSelected = selectedNames.includes(entry.name);
                        const savedCol = appliedColors[getFolderStorageKey(entry.name)];
                        const displayDesign = savedCol
                          ? makePlainDesign(savedCol.hex, savedCol.endHex)
                          : plainYellow;

                        return (
                          <div
                            key={entry.name}
                            onClick={(e) => toggleSelectFolder(entry.name, e.ctrlKey || e.metaKey || e.shiftKey)}
                            onDoubleClick={() => handleNavigateInto(entry)}
                            className={`px-3 py-2.5 flex items-center gap-3 rounded-lg cursor-pointer select-none transition-colors ${
                              isSelected
                                ? 'bg-blue-50/90 dark:bg-blue-950/60'
                                : explorerDark
                                  ? 'hover:bg-slate-800/60'
                                  : 'hover:bg-slate-50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelectFolder(entry.name, true);
                              }}
                              aria-label={`Select ${entry.name}`}
                              className={`w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                                isSelected
                                  ? 'bg-[#2563EB] border-[#2563EB] text-white'
                                  : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3" />}
                            </button>
                            <FolderCanvas design={displayDesign} size={32} className="shrink-0" />
                            <span className="text-sm font-medium flex-1 truncate">{entry.name}</span>
                            {(savedCol || entry.hasCustomIconFile) && (
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 shrink-0">
                                {savedCol ? savedCol.name : 'Custom ICO'}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleNavigateInto(entry);
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-md cursor-pointer shrink-0"
                            >
                              Open
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Sticky Colour Action Bar inside Explorer */}
                <div
                  className={`border-t px-4 py-3.5 space-y-3 ${
                    explorerDark
                      ? 'bg-slate-900/95 border-slate-800'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold mr-1.5 text-slate-600 dark:text-slate-300">
                        Colour:
                      </span>
                      {CHANGER_COLORS.filter((c) => c.group === 'core').map((item) => {
                        const isPicked = colorMode === 'preset' && selectedColorId === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setSelectedColorId(item.id);
                              setColorMode('preset');
                            }}
                            title={item.name}
                            aria-label={item.name}
                            className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer flex items-center justify-center ${
                              isPicked
                                ? 'scale-110 border-slate-900 dark:border-white shadow-xs'
                                : 'border-white dark:border-slate-700 hover:scale-105'
                            }`}
                            style={{ backgroundColor: item.hex }}
                          >
                            {isPicked && (
                              <Check
                                className={`w-3.5 h-3.5 ${
                                  item.name === 'Yellow' ? 'text-slate-900' : 'text-white'
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}

                      {/* Custom colour input */}
                      <label
                        className={`ml-1 inline-flex items-center gap-1.5 px-2 h-7 rounded-full border text-[11px] font-medium cursor-pointer ${
                          colorMode === 'custom'
                            ? 'border-[#2563EB] bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                        title="Pick any custom colour"
                      >
                        <Palette className="w-3 h-3" />
                        <input
                          type="color"
                          value={normalizeHex(customHex)}
                          onChange={(e) => {
                            setCustomHex(e.target.value.toUpperCase());
                            setColorMode('custom');
                          }}
                          className="sr-only"
                        />
                        <span>Custom</span>
                      </label>

                      <button
                        type="button"
                        onClick={() => setColorMode('studio')}
                        className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-full border text-[11px] font-medium cursor-pointer ${
                          colorMode === 'studio'
                            ? 'border-[#2563EB] bg-[#2563EB] text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                        }`}
                        title="Use your active Studio icon design"
                      >
                        <Wand2 className="w-3 h-3" />
                        <span>Studio</span>
                      </button>

                      {colorMode === 'studio' && (
                        <button
                          type="button"
                          onClick={onOpenStudio}
                          className="text-[11px] text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer ml-1"
                        >
                          Edit
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleResetSelected}
                        disabled={busy || selectedNames.length === 0}
                        className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleApplyToSelected}
                        disabled={busy || selectedNames.length === 0}
                        className="h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-45 whitespace-nowrap"
                      >
                        {busy
                          ? 'Applying...'
                          : selectedNames.length === 0
                            ? 'Select folder(s) above'
                            : `Apply ${activeColorMeta.name} (${selectedNames.length})`}
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
