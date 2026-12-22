import { Download, FolderCheck, Trash2 } from 'lucide-react';
import { SavedPreset, VirtualFolder } from '../types/folder';
import { FolderCanvas } from './FolderCanvas';

interface LibraryViewProps {
  presets: SavedPreset[];
  customColors: string[];
  folders: VirtualFolder[];
  onApplyPresetToStudio: (preset: SavedPreset) => void;
  onDeletePreset: (id: string) => void;
  onDownloadPresetIco: (preset: SavedPreset) => void;
  onRemoveCustomColor: (hex: string) => void;
  onUseCustomColor: (hex: string) => void;
  onExportAllZip: () => void;
  onExportSingleFolderZip: (folder: VirtualFolder) => void;
}

export function LibraryView({
  presets,
  customColors,
  folders,
  onApplyPresetToStudio,
  onDeletePreset,
  onDownloadPresetIco,
  onRemoveCustomColor,
  onUseCustomColor,
  onExportAllZip,
  onExportSingleFolderZip,
}: LibraryViewProps) {
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-7 space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            My Icon Library
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            All features unlocked locally in your browser · {presets.length} presets · {folders.length} folders ready for export
          </p>
        </div>
        <button
          type="button"
          onClick={onExportAllZip}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>Export All {folders.length} Folders (.zip)</span>
        </button>
      </div>

      {/* Saved Presets */}
      <section className="space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Saved Folder Presets
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {presets.map((preset) => (
            <div
              key={preset.id}
              className="flex items-center gap-4 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              <FolderCanvas design={preset.design} size={68} className="shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {preset.name}
                </div>
                <div className="text-xs font-mono text-slate-400 mt-0.5">
                  {preset.design.color.hex} · {preset.createdAt}
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onApplyPresetToStudio(preset)}
                    className="px-3 py-1.5 text-xs font-semibold text-[#2563EB] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    Load in Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownloadPresetIco(preset)}
                    className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                    title="Download .ico"
                    aria-label={`Download ${preset.name} icon`}
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  {preset.createdAt !== 'Built-in' && (
                    <button
                      type="button"
                      onClick={() => onDeletePreset(preset.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg cursor-pointer ml-auto"
                      title="Delete preset"
                      aria-label={`Delete ${preset.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Custom Saved Colors */}
      <section className="space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          My Saved Colors
        </h2>
        {customColors.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-500">
            No custom colors saved yet. Use the Color tab in Studio and click “Save to My Colors”.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {customColors.map((hex) => (
              <div
                key={hex}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              >
                <button
                  type="button"
                  onClick={() => onUseCustomColor(hex)}
                  className="flex items-center gap-2.5 min-w-0 cursor-pointer"
                >
                  <span
                    className="w-7 h-7 rounded-lg border border-black/10 shrink-0"
                    style={{ backgroundColor: hex }}
                  />
                  <span className="text-xs font-mono text-slate-700 dark:text-slate-200 truncate">
                    {hex}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveCustomColor(hex)}
                  className="text-slate-400 hover:text-red-500 cursor-pointer"
                  aria-label={`Remove ${hex}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Individual Folder Export Table */}
      <section className="space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Batch Export Queue
        </h2>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
          {folders.map((folder) => (
            <div
              key={folder.id}
              className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FolderCanvas design={folder.design} size={36} className="shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {folder.name}
                  </div>
                  <div className="text-xs font-mono text-slate-400 truncate">
                    {folder.path} · {folder.design.color.hex}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onExportSingleFolderZip(folder)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                <FolderCheck className="w-3.5 h-3.5" />
                <span>Download .zip</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
