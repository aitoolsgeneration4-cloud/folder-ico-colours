import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  FolderOpen,
  History,
  Info,
  Laptop,
  Moon,
  Palette,
  RotateCcw,
  Search,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { DEFAULT_YELLOW_HEX, makePlainDesign } from '../data/presets';
import { FolderDesign } from '../types/folder';
import { normalizeHex, shiftLightness } from '../utils/colorMath';
import { downloadWindowsCompanionZip } from '../utils/companionApp';
import { renderDesignToIcoBlob } from '../utils/iconExporter';
import {
  APPLY_BAT_FILENAME,
  CustomUploadedIcon,
  DESKTOP_INI_FILENAME,
  FSADirectoryHandleLike,
  ICON_FILENAME,
  RESTORE_BAT_FILENAME,
  RecentFolderChange,
  buildApplyBatContent,
  buildDesktopIniContent,
  buildRestoreBatContent,
  ensureReadWritePermission,
  imageElementToIcoBlob,
  isFileSystemAccessSupported,
  parseCustomIconFile,
  pickWindowsFolder,
  resetIconFilesInFolder,
  triggerFileDownload,
  writeIconFilesToFolder,
} from '../utils/windowsFolderApi';
import JSZip from 'jszip';
import { FolderCanvas } from './FolderCanvas';

interface ChangerColorItem {
  id: string;
  name: string;
  hex: string;
  endHex: string;
  group: 'core' | 'extended';
  tags: string[];
}

const CHANGER_COLORS: ChangerColorItem[] = [
  // Core requested 9 colours
  { id: 'c-red', name: 'Red', hex: '#E53935', endHex: '#B71C1C', group: 'core', tags: ['urgent', 'important', 'red'] },
  { id: 'c-blue', name: 'Blue', hex: '#1E88E5', endHex: '#1565C0', group: 'core', tags: ['work', 'projects', 'blue'] },
  { id: 'c-green', name: 'Green', hex: '#43A047', endHex: '#2E7D32', group: 'core', tags: ['done', 'approved', 'green'] },
  { id: 'c-yellow', name: 'Yellow', hex: '#F7CE5B', endHex: '#EAB308', group: 'core', tags: ['default', 'classic', 'yellow'] },
  { id: 'c-purple', name: 'Purple', hex: '#8E24AA', endHex: '#6A1B9A', group: 'core', tags: ['creative', 'music', 'purple', 'violet'] },
  { id: 'c-pink', name: 'Pink', hex: '#EC407A', endHex: '#C2185B', group: 'core', tags: ['personal', 'favorites', 'pink'] },
  { id: 'c-black', name: 'Black', hex: '#27272A', endHex: '#18181B', group: 'core', tags: ['private', 'dark', 'black'] },
  { id: 'c-orange', name: 'Orange', hex: '#FB8C00', endHex: '#E65100', group: 'core', tags: ['active', 'media', 'orange'] },
  { id: 'c-gold', name: 'Gold', hex: '#D4AF37', endHex: '#A67C00', group: 'core', tags: ['vip', 'star', 'finance', 'gold'] },

  // Extended curated palette
  { id: 'e-azure', name: 'Azure', hex: '#29B6F6', endHex: '#0288D1', group: 'extended', tags: ['sky', 'downloads', 'azure'] },
  { id: 'e-teal', name: 'Teal', hex: '#0D9488', endHex: '#0F766E', group: 'extended', tags: ['calm', 'research', 'teal'] },
  { id: 'e-emerald', name: 'Emerald', hex: '#10B981', endHex: '#047857', group: 'extended', tags: ['finance', 'emerald'] },
  { id: 'e-indigo', name: 'Indigo', hex: '#4F46E5', endHex: '#3730A3', group: 'extended', tags: ['code', 'dev', 'indigo'] },
  { id: 'e-rose', name: 'Rose', hex: '#F43F5E', endHex: '#BE123C', group: 'extended', tags: ['love', 'rose'] },
  { id: 'e-slate', name: 'Slate', hex: '#64748B', endHex: '#334155', group: 'extended', tags: ['archive', 'gray', 'slate'] },
  { id: 'e-brown', name: 'Brown', hex: '#8D6E63', endHex: '#5D4037', group: 'extended', tags: ['docs', 'books', 'brown'] },
  { id: 'e-white', name: 'Frost White', hex: '#F1F5F9', endHex: '#CBD5E1', group: 'extended', tags: ['clean', 'white', 'light'] },
];

type SelectionMode = 'color' | 'custom-hex' | 'upload' | 'studio';

interface WindowsChangerViewProps {
  studioDesign: FolderDesign;
  recentChanges: RecentFolderChange[];
  onRecordChange: (entry: RecentFolderChange) => void;
  onClearHistory: () => void;
  onOpenStudio: () => void;
  onNotify: (title: string, description?: string, tone?: 'success' | 'info' | 'warning') => void;
}

interface OperationFeedback {
  tone: 'info' | 'success' | 'warning' | 'error';
  title: string;
  detail: string;
  files?: string[];
}

export function WindowsChangerView({
  studioDesign,
  recentChanges,
  onRecordChange,
  onClearHistory,
  onOpenStudio,
  onNotify,
}: WindowsChangerViewProps) {
  const fsaSupported = useMemo(() => isFileSystemAccessSupported(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const handleMapRef = useRef<Map<string, FSADirectoryHandleLike>>(new Map());

  const [folderHandle, setFolderHandle] = useState<FSADirectoryHandleLike | null>(null);
  const [permissionState, setPermissionState] = useState<'none' | 'granted' | 'prompt' | 'denied'>('none');

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'core' | 'extended' | 'custom'>('all');
  const [explorerDark, setExplorerDark] = useState(false);

  const [mode, setMode] = useState<SelectionMode>('color');
  const [selectedColorId, setSelectedColorId] = useState<string>('c-blue');
  const [customHex, setCustomHex] = useState<string>('#2563EB');
  const [uploadedIcon, setUploadedIcon] = useState<CustomUploadedIcon | null>(null);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<OperationFeedback | null>(null);

  const activePreset = useMemo(
    () => CHANGER_COLORS.find((c) => c.id === selectedColorId) || CHANGER_COLORS[1],
    [selectedColorId]
  );

  const activeDesign: FolderDesign = useMemo(() => {
    if (mode === 'studio') {
      return studioDesign;
    }
    if (mode === 'custom-hex') {
      const hex = normalizeHex(customHex);
      return makePlainDesign(hex, shiftLightness(hex, -14));
    }
    return makePlainDesign(activePreset.hex, activePreset.endHex);
  }, [mode, studioDesign, customHex, activePreset]);

  const activeIconMeta = useMemo(() => {
    if (mode === 'upload' && uploadedIcon) {
      return { name: uploadedIcon.name, hex: '#475569', source: 'custom' as const };
    }
    if (mode === 'studio') {
      return { name: 'Studio Design', hex: studioDesign.color.hex, source: 'studio' as const };
    }
    if (mode === 'custom-hex') {
      const hex = normalizeHex(customHex);
      return { name: `Custom ${hex}`, hex, source: 'color' as const };
    }
    return { name: activePreset.name, hex: activePreset.hex, source: 'color' as const };
  }, [mode, uploadedIcon, studioDesign.color.hex, customHex, activePreset]);

  const plainYellowDesign = useMemo(
    () => makePlainDesign(DEFAULT_YELLOW_HEX, '#EAB308'),
    []
  );

  const filteredColors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CHANGER_COLORS.filter((c) => {
      const matchGroup =
        filter === 'all' ||
        (filter === 'core' && c.group === 'core') ||
        (filter === 'extended' && c.group === 'extended');
      const matchSearch =
        !q || c.name.toLowerCase().includes(q) || c.hex.toLowerCase().includes(q) || c.tags.some((t) => t.includes(q));
      return matchGroup && matchSearch;
    });
  }, [search, filter]);

  const buildCurrentIcoBlob = async (): Promise<Blob> => {
    if (mode === 'upload' && uploadedIcon) {
      if (uploadedIcon.kind === 'ico' && uploadedIcon.rawIcoBlob) {
        return uploadedIcon.rawIcoBlob;
      }
      if (uploadedIcon.imageElement) {
        return imageElementToIcoBlob(uploadedIcon.imageElement);
      }
    }
    return renderDesignToIcoBlob(activeDesign);
  };

  const handleSelectFolder = async () => {
    setFeedback(null);
    const result = await pickWindowsFolder();
    if (result.status === 'unsupported') {
      setFeedback({
        tone: 'info',
        title: 'Direct folder access is not supported in this browser',
        detail:
          'Use Google Chrome or Microsoft Edge on Windows to browse folders directly, or download the Windows Companion App (.zip) below to change real folder icons right away.',
      });
      return;
    }
    if (result.status === 'cancelled') return;
    if (result.status === 'error') {
      setFeedback({
        tone: 'error',
        title: 'Could not open folder',
        detail: result.message,
      });
      return;
    }

    handleMapRef.current.set(result.handle.name, result.handle);
    setFolderHandle(result.handle);
    setPermissionState(result.permission);
    setFeedback({
      tone: result.permission === 'granted' ? 'info' : 'warning',
      title: `Selected folder: ${result.handle.name}`,
      detail:
        result.permission === 'granted'
          ? 'Read/write permission granted. Choose a color or custom icon, then click Apply Icon.'
          : 'Browser permission will be requested when you click Apply Icon.',
    });
  };

  const handleRequestPermission = async () => {
    if (!folderHandle) return;
    const ok = await ensureReadWritePermission(folderHandle);
    setPermissionState(ok ? 'granted' : 'denied');
    setFeedback({
      tone: ok ? 'success' : 'warning',
      title: ok ? 'Read/write permission granted' : 'Permission denied',
      detail: ok
        ? `Ready to write ${ICON_FILENAME} and ${DESKTOP_INI_FILENAME} into "${folderHandle.name}".`
        : 'Allow editing access in your browser prompt to write files into this folder.',
    });
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = await parseCustomIconFile(file);
      setUploadedIcon(parsed);
      setMode('upload');
      setFilter('all');
      onNotify(`Loaded "${parsed.name}"`, parsed.kind === 'ico' ? 'Native ICO ready' : 'Will convert to multi-size ICO', 'success');
    } catch (err) {
      setFeedback({
        tone: 'error',
        title: 'Unsupported icon file',
        detail: err instanceof Error ? err.message : 'Please select a PNG, ICO, JPG, WebP, or SVG file.',
      });
    }
  };

  const handleApplyIcon = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const icoBlob = await buildCurrentIcoBlob();

      if (folderHandle) {
        const res = await writeIconFilesToFolder(folderHandle, icoBlob);
        if (!res.ok) {
          setPermissionState('denied');
          setFeedback({
            tone: 'error',
            title: 'Icon files could not be written',
            detail: res.message,
          });
          return;
        }

        setPermissionState('granted');
        const entry: RecentFolderChange = {
          id: `chg-${Date.now()}`,
          folderName: folderHandle.name,
          iconName: activeIconMeta.name,
          iconHex: activeIconMeta.hex,
          source: activeIconMeta.source,
          action: 'written',
          statusNote: `Files written — run ${APPLY_BAT_FILENAME} inside the folder to activate in Explorer`,
          timestamp: new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
        };
        onRecordChange(entry);

        setFeedback({
          tone: 'warning',
          title: 'Icon files written — one Windows step left to activate',
          detail: `Because web browsers cannot change NTFS system/read-only folder flags, Windows Explorer will NOT show the new icon until you open "${folderHandle.name}" and double-click "${APPLY_BAT_FILENAME}" (or apply it via the Windows Companion App).`,
          files: res.writtenFiles,
        });
        onNotify(
          'Files written to folder',
          `Open "${folderHandle.name}" and run ${APPLY_BAT_FILENAME} to activate the icon.`,
          'info'
        );
        return;
      }

      // No direct folder selected: export a ready-to-apply ZIP bundle (honest!)
      const slug = activeIconMeta.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'folder-icon';
      const zip = new JSZip();
      zip.file(ICON_FILENAME, icoBlob);
      zip.file(DESKTOP_INI_FILENAME, buildDesktopIniContent(ICON_FILENAME));
      zip.file(APPLY_BAT_FILENAME, buildApplyBatContent(ICON_FILENAME));
      zip.file(RESTORE_BAT_FILENAME, buildRestoreBatContent(ICON_FILENAME));
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const filename = `folderico-${slug}-bundle.zip`;
      triggerFileDownload(zipBlob, filename);

      onRecordChange({
        id: `chg-${Date.now()}`,
        folderName: 'Downloaded Bundle',
        iconName: activeIconMeta.name,
        iconHex: activeIconMeta.hex,
        source: activeIconMeta.source,
        action: 'exported',
        statusNote: `Exported ${filename} — extract into target folder & run ${APPLY_BAT_FILENAME}`,
        timestamp: new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      });

      setFeedback({
        tone: 'info',
        title: `Downloaded ${filename}`,
        detail: `No folder was selected directly. Extract all files into your Windows folder and double-click "${APPLY_BAT_FILENAME}" to apply the real folder icon.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        title: 'Failed to prepare icon',
        detail: err instanceof Error ? err.message : 'Unexpected error while encoding icon.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResetOriginalIcon = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      if (folderHandle) {
        const res = await resetIconFilesInFolder(folderHandle);
        if (!res.ok) {
          setFeedback({
            tone: 'error',
            title: 'Reset could not complete',
            detail: res.message,
          });
          return;
        }

        onRecordChange({
          id: `chg-${Date.now()}`,
          folderName: folderHandle.name,
          iconName: 'Original Yellow',
          iconHex: DEFAULT_YELLOW_HEX,
          source: 'color',
          action: 'reset',
          statusNote:
            res.removed.length > 0
              ? `Removed ${res.removed.join(', ')} — run ${RESTORE_BAT_FILENAME} to clear Windows +R flag`
              : `Prepared ${RESTORE_BAT_FILENAME} inside folder`,
          timestamp: new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
        });

        setFeedback({
          tone: 'warning',
          title: 'Reset files prepared — clear folder attribute to finish',
          detail:
            res.removed.length > 0
              ? `Removed ${res.removed.join(', ')} from "${folderHandle.name}". Double-click "${RESTORE_BAT_FILENAME}" in that folder to clear Windows Read-Only attribute and refresh Explorer.`
              : `No FolderIco files were found in "${folderHandle.name}". If it still shows a custom icon, run "${RESTORE_BAT_FILENAME}" inside the folder.`,
        });
        return;
      }

      const restoreBlob = new Blob([buildRestoreBatContent(ICON_FILENAME)], { type: 'text/plain' });
      triggerFileDownload(restoreBlob, RESTORE_BAT_FILENAME);
      setFeedback({
        tone: 'info',
        title: `Downloaded ${RESTORE_BAT_FILENAME}`,
        detail: 'Place it inside the folder you want to restore and double-click it to clear desktop.ini and revert to the default yellow icon.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadIcoOnly = async () => {
    try {
      const icoBlob = await buildCurrentIcoBlob();
      const slug = activeIconMeta.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'folder-icon';
      triggerFileDownload(icoBlob, `${slug}.ico`);
      onNotify('Downloaded .ICO', `${slug}.ico`, 'success');
    } catch {
      onNotify('Export failed', 'Could not build .ICO file.', 'warning');
    }
  };

  const handleDownloadCompanion = async () => {
    try {
      const filename = await downloadWindowsCompanionZip();
      onNotify(
        'Downloaded Windows Companion App',
        `Extract ${filename} and double-click Launch-FolderIco-Colours.bat`,
        'success'
      );
    } catch {
      onNotify('Download failed', 'Could not generate companion app package.', 'warning');
    }
  };

  const handleCopyCommand = async () => {
    const cmd = `attrib +h "${ICON_FILENAME}" && attrib +h +s "${DESKTOP_INI_FILENAME}" && attrib +r . && ie4uinit.exe -show`;
    try {
      await navigator.clipboard.writeText(cmd);
      onNotify('Copied finalize command', 'Run it inside your folder in Command Prompt.', 'success');
    } catch {
      onNotify('Copy failed', 'Select and copy the command manually.', 'warning');
    }
  };

  const handleReuseRecent = (entry: RecentFolderChange) => {
    const match = CHANGER_COLORS.find(
      (c) => c.hex.toUpperCase() === entry.iconHex.toUpperCase()
    );
    if (match) {
      setSelectedColorId(match.id);
      setMode('color');
    } else if (entry.source === 'color') {
      setCustomHex(entry.iconHex);
      setMode('custom-hex');
    }
    const existingHandle = handleMapRef.current.get(entry.folderName);
    if (existingHandle) {
      setFolderHandle(existingHandle);
    }
    onNotify(`Loaded ${entry.iconName}`, `Selected ${entry.iconHex} for preview.`, 'info');
  };

  const folderDisplayName = folderHandle ? folderHandle.name : 'My Folder';

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Clean Windows 11-style Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Windows Folder Icon Changer
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Pick a real folder on your laptop, choose a colour or custom PNG/ICO icon, and apply it using File System Access or the zero-install Windows Companion App.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCompanion}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
        >
          <Laptop className="w-4 h-4 shrink-0" />
          <span>Download Windows App (.zip)</span>
        </button>
      </div>

      {/* Main 2-column Windows 11 workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,390px)_minmax(0,1fr)] gap-6 items-start">
        {/* LEFT COLUMN: Select Folder + Preview + Apply / Reset */}
        <div className="space-y-5">
          {/* Step 1: Real Folder Selector */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                1. Target Windows Folder
              </h2>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {fsaSupported ? 'File System Access ready' : 'Bundle / Companion mode'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleSelectFolder}
              className="w-full h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700/80 text-slate-900 dark:text-slate-100 text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <FolderOpen className="w-4.5 h-4.5 text-[#2563EB] shrink-0" />
              <span>{folderHandle ? `Change Folder (${folderHandle.name})` : 'Select Folder'}</span>
            </button>

            {folderHandle && (
              <div className="flex items-center justify-between gap-2 text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                <span className="font-mono text-slate-700 dark:text-slate-200 truncate">
                  {folderHandle.name}
                </span>
                {permissionState === 'granted' ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Read/Write
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleRequestPermission}
                    className="text-[#2563EB] dark:text-blue-400 font-semibold hover:underline cursor-pointer shrink-0"
                  >
                    Grant Access
                  </button>
                )}
              </div>
            )}

            <p className="text-[12px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Your browser asks explicit permission before writing <span className="font-mono text-[11px]">{ICON_FILENAME}</span> and <span className="font-mono text-[11px]">{DESKTOP_INI_FILENAME}</span> into the folder you choose. Nothing is ever changed without your click.
            </p>
          </section>

          {/* Step 2: Live Windows 11 Before/After Preview */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                2. Windows Explorer Preview
              </h2>
              <button
                type="button"
                onClick={() => setExplorerDark((v) => !v)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title={explorerDark ? 'Preview on Light Explorer' : 'Preview on Dark Explorer'}
                aria-label={explorerDark ? 'Preview on Light Explorer' : 'Preview on Dark Explorer'}
              >
                {explorerDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>

            <div
              className={`rounded-xl border p-5 grid grid-cols-2 gap-4 transition-colors ${
                explorerDark
                  ? 'bg-[#191919] border-slate-700 text-slate-100'
                  : 'bg-[#F8FAFC] border-slate-200 text-slate-800'
              }`}
            >
              <div className="flex flex-col items-center text-center">
                <FolderCanvas design={plainYellowDesign} size={92} alt="Original folder preview" />
                <span className="mt-2 text-xs font-medium truncate max-w-full">{folderDisplayName}</span>
                <span className={`text-[10.5px] mt-0.5 ${explorerDark ? 'text-slate-400' : 'text-slate-400'}`}>
                  Original
                </span>
              </div>

              <div className="flex flex-col items-center text-center">
                {mode === 'upload' && uploadedIcon ? (
                  <div className="w-[92px] h-[92px] flex items-center justify-center">
                    <img
                      src={uploadedIcon.previewDataUrl}
                      alt={uploadedIcon.name}
                      className="max-w-[82px] max-h-[82px] object-contain drop-shadow-sm"
                    />
                  </div>
                ) : (
                  <FolderCanvas design={activeDesign} size={92} alt="Selected folder icon preview" />
                )}
                <span className="mt-2 text-xs font-semibold truncate max-w-full">{folderDisplayName}</span>
                <span className={`text-[10.5px] mt-0.5 ${explorerDark ? 'text-blue-300' : 'text-[#2563EB]'}`}>
                  {activeIconMeta.name}
                </span>
              </div>
            </div>

            {/* Apply & Reset actions */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleApplyIcon}
                disabled={busy}
                className="w-full h-11 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] text-white text-sm font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-65"
              >
                {busy
                  ? 'Writing icon files...'
                  : folderHandle
                    ? `Apply Icon to "${folderHandle.name}"`
                    : 'Apply Icon (Download Bundle)'}
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleResetOriginalIcon}
                  disabled={busy}
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>Reset Original</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadIcoOnly}
                  className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>Save .ICO</span>
                </button>
              </div>
            </div>

            {/* Honest Status Feedback Box */}
            {feedback && (
              <div
                role="status"
                className={`rounded-xl border p-3.5 text-xs leading-relaxed space-y-1.5 ${
                  feedback.tone === 'error'
                    ? 'bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-900 dark:text-red-200'
                    : feedback.tone === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-200'
                      : feedback.tone === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-200'
                        : 'bg-blue-50 border-blue-200 text-blue-900 dark:bg-blue-950/40 dark:border-blue-900 dark:text-blue-200'
                }`}
              >
                <div className="flex items-start gap-2 font-semibold">
                  {feedback.tone === 'error' || feedback.tone === 'warning' ? (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : feedback.tone === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{feedback.title}</span>
                </div>
                <p className="pl-6 opacity-90">{feedback.detail}</p>
                {feedback.files && feedback.files.length > 0 && (
                  <p className="pl-6 font-mono text-[11px] opacity-80">
                    Written: {feedback.files.join(' · ')}
                  </p>
                )}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: Icon Colour Library + Custom Upload + Companion Windows App */}
        <div className="space-y-5">
          {/* Icon Colour Library */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                3. Choose a Folder Icon Colour
              </h2>

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'core', label: 'Core 9' },
                    { id: 'extended', label: 'Extended' },
                    { id: 'custom', label: 'Custom' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      filter === item.id
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Search bar */}
            {filter !== 'custom' && (
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search icon colours (red, gold, work, urgent, private...)"
                  className="w-full h-10 pl-10 pr-4 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:border-[#2563EB]"
                />
              </div>
            )}

            {/* Color Swatch Library Grid */}
            {filter !== 'custom' && (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6 gap-2.5">
                {filteredColors.map((item) => {
                  const isSelected = mode === 'color' && selectedColorId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedColorId(item.id);
                        setMode('color');
                      }}
                      className={`group flex flex-col items-center p-2.5 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50/80 dark:bg-blue-950/50 border-[#2563EB] shadow-xs'
                          : 'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-700/70 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <FolderCanvas
                        design={makePlainDesign(item.hex, item.endHex)}
                        size={58}
                        className="transition-transform group-hover:-translate-y-0.5"
                      />
                      <span className="mt-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 truncate w-full text-center">
                        {item.name}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">{item.hex}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Custom Colour Picker + Upload Custom PNG/ICO + Use Studio Icon */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-200/80 dark:border-slate-800">
              {/* Custom Hex Colour */}
              <div
                className={`p-4 rounded-xl border space-y-3 transition-colors ${
                  mode === 'custom-hex'
                    ? 'border-[#2563EB] bg-blue-50/40 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <Palette className="w-4 h-4 text-[#2563EB]" />
                  <span>Custom Colour</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <input
                    type="color"
                    value={normalizeHex(customHex)}
                    onChange={(e) => {
                      setCustomHex(e.target.value.toUpperCase());
                      setMode('custom-hex');
                    }}
                    className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-600 bg-transparent p-0 cursor-pointer shrink-0"
                    aria-label="Pick custom folder color"
                  />
                  <input
                    type="text"
                    value={customHex}
                    onChange={(e) => {
                      setCustomHex(e.target.value);
                      if (/^#?[0-9a-fA-F]{6}$/.test(e.target.value.trim())) {
                        setMode('custom-hex');
                      }
                    }}
                    className="flex-1 min-w-0 h-10 px-3 text-sm font-mono uppercase rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:border-[#2563EB]"
                    placeholder="#2563EB"
                  />
                  <button
                    type="button"
                    onClick={() => setMode('custom-hex')}
                    className="px-3 h-10 rounded-lg text-xs font-semibold bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-800 dark:text-slate-100 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                  >
                    Use
                  </button>
                </div>
              </div>

              {/* Upload Custom PNG / ICO */}
              <div
                className={`p-4 rounded-xl border space-y-3 transition-colors ${
                  mode === 'upload'
                    ? 'border-[#2563EB] bg-blue-50/40 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <span className="inline-flex items-center gap-2">
                    <Upload className="w-4 h-4 text-[#2563EB]" />
                    <span>Custom PNG / ICO File</span>
                  </span>
                  {uploadedIcon && (
                    <span className="font-mono text-[10.5px] text-slate-400 uppercase">
                      {uploadedIcon.kind}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".ico,.png,.jpg,.jpeg,.webp,.svg,image/*"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer truncate"
                  >
                    {uploadedIcon ? uploadedIcon.name : 'Upload PNG, ICO, SVG...'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('studio')}
                    className={`h-10 px-3 rounded-lg text-xs font-semibold border cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                      mode === 'studio'
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                    }`}
                    title="Use the custom folder icon you designed in the Studio tab"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Studio</span>
                  </button>
                </div>
                {mode === 'studio' && (
                  <button
                    type="button"
                    onClick={onOpenStudio}
                    className="text-[11.5px] text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Customize this icon further in Studio →
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Honest Windows Browser Limitation + Native Companion Desktop App */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-xl">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Real One-Click Windows Explorer Changes
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Windows File Explorer requires hidden/system attributes on <span className="font-mono text-[11px]">desktop.ini</span> and the read-only attribute on the folder (<span className="font-mono text-[11px]">attrib +r</span>). Browsers cannot set those OS flags directly, so either double-click the written <span className="font-mono text-[11px]">{APPLY_BAT_FILENAME}</span> file or use the included zero-install Windows Companion App (PowerShell + .NET GUI) for instant one-click Explorer updates.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyCommand}
                  className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Command</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCompanion}
                  className="h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Windows App (.zip)</span>
                </button>
              </div>
            </div>
          </section>

          {/* Recently Changed Folders */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-slate-400" />
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Recently Changed Folders
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {recentChanges.length}
                </span>
              </div>
              {recentChanges.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            {recentChanges.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-400">
                No folder icon actions yet. Select a folder above, pick a colour, and click Apply Icon.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[280px] overflow-y-auto studio-scroll">
                {recentChanges.map((item) => (
                  <div
                    key={item.id}
                    className="px-5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FolderCanvas
                        design={makePlainDesign(item.iconHex, shiftLightness(item.iconHex, -14))}
                        size={36}
                        className="shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {item.folderName}
                          <span className="text-xs font-normal text-slate-400 ml-2">
                            {item.iconName}
                          </span>
                        </div>
                        <div className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
                          {item.statusNote}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        {item.timestamp}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleReuseRecent(item)}
                        className="px-2.5 py-1 text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-md cursor-pointer whitespace-nowrap"
                      >
                        Reuse
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
