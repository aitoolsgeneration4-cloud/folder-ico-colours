import { useEffect, useState } from 'react';
import {
  ChevronRight,
  Download,
  FolderOpen,
  Paintbrush,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { CLASSIC_COLOR_PRESETS } from '../data/presets';
import { VirtualFolder } from '../types/folder';

interface ContextMenuProps {
  x: number;
  y: number;
  folder: VirtualFolder;
  onClose: () => void;
  onApplyColor: (folderId: string, hex: string, gradientEndHex?: string, name?: string) => void;
  onRestoreDefault: (folderId: string) => void;
  onOpenInStudio: (folderId: string) => void;
  onRename: (folderId: string) => void;
  onExportIco: (folderId: string) => void;
  onExportZip: (folderId: string) => void;
  onDelete: (folderId: string) => void;
}

export function ContextMenu({
  x,
  y,
  folder,
  onClose,
  onApplyColor,
  onRestoreDefault,
  onOpenInStudio,
  onRename,
  onExportIco,
  onExportZip,
  onDelete,
}: ContextMenuProps) {
  const [showSubmenu, setShowSubmenu] = useState(true);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleClick = () => onClose();
    window.addEventListener('keydown', handleKey);
    window.addEventListener('mousedown', handleClick);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('mousedown', handleClick);
    };
  }, [onClose]);

  const menuW = 224;
  const subW = 164;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  const clampedX = Math.min(x, vw - menuW - 16);
  const clampedY = Math.min(y, vh - 330);
  const openSubRight = clampedX + menuW + subW < vw - 12;

  return (
    <div
      style={{ left: Math.max(8, clampedX), top: Math.max(8, clampedY) }}
      className="fixed z-50 w-[224px] bg-white/98 dark:bg-slate-800/98 backdrop-blur border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl py-1.5 text-[13px] text-slate-800 dark:text-slate-100 select-none"
      onMouseDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="px-3 py-1.5 text-[11px] font-medium text-slate-400 truncate border-b border-slate-100 dark:border-slate-700/80 mb-1">
        {folder.name}
      </div>

      <button
        type="button"
        onClick={() => {
          onOpenInStudio(folder.id);
          onClose();
        }}
        className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-blue-50 dark:hover:bg-slate-700/80 hover:text-[#2563EB] dark:hover:text-blue-300 text-left cursor-pointer"
      >
        <FolderOpen className="w-4 h-4 text-slate-500" />
        <span>Open in Studio</span>
      </button>

      {/* Authentic FolderIco right-click submenu */}
      <div
        className="relative"
        onMouseEnter={() => setShowSubmenu(true)}
      >
        <button
          type="button"
          onClick={() => setShowSubmenu((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between gap-2 bg-blue-50/70 dark:bg-slate-700/50 text-[#1D4ED8] dark:text-blue-300 font-medium text-left cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Paintbrush className="w-4 h-4" />
            <span>Change Folder Icon</span>
          </span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        {showSubmenu && (
          <div
            style={{
              left: openSubRight ? '100%' : undefined,
              right: openSubRight ? undefined : '100%',
              top: -6,
              marginLeft: openSubRight ? 4 : 0,
              marginRight: openSubRight ? 0 : 4,
            }}
            className="absolute w-[168px] bg-white/98 dark:bg-slate-800/98 backdrop-blur border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl py-1.5"
          >
            {CLASSIC_COLOR_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onApplyColor(folder.id, preset.hex, preset.gradientEndHex, preset.name);
                  onClose();
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2.5 hover:bg-blue-50 dark:hover:bg-slate-700/80 text-left cursor-pointer"
              >
                <span
                  className="w-3.5 h-3 rounded-[3px] shrink-0 border border-black/15"
                  style={{ backgroundColor: preset.hex }}
                />
                <span className="truncate">{preset.name}</span>
              </button>
            ))}

            <div className="my-1 border-t border-slate-100 dark:border-slate-700" />

            <button
              type="button"
              onClick={() => {
                onRestoreDefault(folder.id);
                onClose();
              }}
              className="w-full px-3 py-1.5 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-slate-600 dark:text-slate-300 text-left cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Default</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenInStudio(folder.id);
                onClose();
              }}
              className="w-full px-3 py-1.5 flex items-center gap-2.5 hover:bg-blue-50 dark:hover:bg-slate-700/80 text-[#2563EB] dark:text-blue-300 font-medium text-left cursor-pointer"
            >
              <span>More Icons...</span>
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          onRename(folder.id);
          onClose();
        }}
        className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-left cursor-pointer"
      >
        <Pencil className="w-4 h-4 text-slate-500" />
        <span>Rename</span>
      </button>

      <div className="my-1 border-t border-slate-100 dark:border-slate-700" />

      <button
        type="button"
        onClick={() => {
          onExportIco(folder.id);
          onClose();
        }}
        className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-left cursor-pointer"
      >
        <Download className="w-4 h-4 text-slate-500" />
        <span>Export .ICO</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onExportZip(folder.id);
          onClose();
        }}
        className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-700/80 text-left cursor-pointer"
      >
        <Download className="w-4 h-4 text-slate-500" />
        <span>Download Bundle (.zip)</span>
      </button>

      <div className="my-1 border-t border-slate-100 dark:border-slate-700" />

      <button
        type="button"
        onClick={() => {
          onDelete(folder.id);
          onClose();
        }}
        className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-red-50 dark:hover:bg-red-950/50 text-red-600 dark:text-red-400 text-left cursor-pointer"
      >
        <Trash2 className="w-4 h-4" />
        <span>Remove Folder</span>
      </button>
    </div>
  );
}
