import React, { useMemo, useState } from 'react';
import {
  Download,
  FolderPlus,
  Grid2x2,
  LayoutGrid,
  List,
  MoreHorizontal,
  Palette,
  RotateCcw,
  Search,
  SplitSquareHorizontal,
} from 'lucide-react';
import { DEFAULT_YELLOW_HEX, makePlainDesign } from '../data/presets';
import { VirtualFolder } from '../types/folder';
import { FolderCanvas } from './FolderCanvas';

interface ExplorerViewProps {
  folders: VirtualFolder[];
  onOpenFolderInStudio: (folder: VirtualFolder) => void;
  onFolderContextMenu: (e: React.MouseEvent, folder: VirtualFolder) => void;
  onAddFolder: (name: string, path: string, category: VirtualFolder['category']) => void;
  onSmartOrganize: (scheme: 'priority' | 'minimal' | 'reset') => void;
  onExportAllZip: () => void;
}

export function ExplorerView({
  folders,
  onOpenFolderInStudio,
  onFolderContextMenu,
  onAddFolder,
  onSmartOrganize,
  onExportAllZip,
}: ExplorerViewProps) {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<'All' | VirtualFolder['category']>('All');
  const [viewMode, setViewMode] = useState<'large' | 'medium' | 'list'>('large');
  const [compareMode, setCompareMode] = useState(false);
  const [splitPct, setSplitPct] = useState(46);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<VirtualFolder['category']>('Work');

  const filteredFolders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return folders.filter((f) => {
      const catOk = activeCategory === 'All' || f.category === activeCategory;
      const qOk = !q || f.name.toLowerCase().includes(q) || f.path.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [folders, activeCategory, search]);

  const categories: Array<{ id: 'All' | VirtualFolder['category']; label: string; count: number }> = [
    { id: 'All', label: 'All Folders', count: folders.length },
    { id: 'Work', label: 'Work', count: folders.filter((f) => f.category === 'Work').length },
    { id: 'Personal', label: 'Personal', count: folders.filter((f) => f.category === 'Personal').length },
    { id: 'Media', label: 'Media', count: folders.filter((f) => f.category === 'Media').length },
    { id: 'Priority', label: 'Priority', count: folders.filter((f) => f.category === 'Priority').length },
    { id: 'Custom', label: 'Custom', count: folders.filter((f) => f.category === 'Custom').length },
  ];

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddFolder(newName.trim(), `C:\\Users\\Documents\\${newName.trim()}`, newCat);
    setNewName('');
    setShowAdd(false);
  };

  const renderGridContent = (plainBefore: boolean) => {
    if (filteredFolders.length === 0) {
      return (
        <div className="py-20 text-center">
          <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            No matching folders
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Try clearing your search filter or add a new folder to this view.
          </p>
        </div>
      );
    }

    if (viewMode === 'list') {
      return (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,2fr)_100px_90px_44px] gap-4 px-4 py-2 text-[11px] font-semibold text-slate-400">
            <span>Name</span>
            <span className="hidden sm:block">Path</span>
            <span className="hidden md:block">Updated</span>
            <span className="text-right">Items</span>
            <span />
          </div>
          {filteredFolders.map((folder) => (
            <div
              key={`${folder.id}-${plainBefore ? 'b' : 'a'}`}
              onDoubleClick={() => onOpenFolderInStudio(folder)}
              onContextMenu={(e) => onFolderContextMenu(e, folder)}
              className="group grid grid-cols-[minmax(0,2fr)_minmax(0,2fr)_100px_90px_44px] gap-4 px-4 py-2.5 items-center hover:bg-blue-50/60 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FolderCanvas
                  design={plainBefore ? makePlainDesign(DEFAULT_YELLOW_HEX, '#EAB308') : folder.design}
                  size={30}
                  className="shrink-0"
                />
                <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {folder.name}
                </span>
              </div>
              <span className="hidden sm:block text-xs font-mono text-slate-400 truncate">
                {folder.path}
              </span>
              <span className="hidden md:block text-xs text-slate-500 tabular-nums">
                {folder.updatedAt}
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500 text-right">
                {folder.itemCount}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onFolderContextMenu(e, folder);
                }}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700 opacity-60 group-hover:opacity-100 cursor-pointer justify-self-end"
                aria-label={`Folder options for ${folder.name}`}
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      );
    }

    const iconSize = viewMode === 'large' ? 88 : 66;
    const gridCols =
      viewMode === 'large'
        ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5'
        : 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6';

    return (
      <div className={`grid ${gridCols} gap-3 sm:gap-4`}>
        {filteredFolders.map((folder) => (
          <div
            key={`${folder.id}-${plainBefore ? 'b' : 'a'}`}
            onClick={() => onOpenFolderInStudio(folder)}
            onContextMenu={(e) => onFolderContextMenu(e, folder)}
            className={`group relative flex flex-col items-center p-3.5 rounded-xl border border-transparent transition-all cursor-pointer select-none ${
              plainBefore
                ? 'hover:bg-white/10'
                : 'hover:bg-blue-50/70 dark:hover:bg-slate-800/80 hover:border-blue-200/70 dark:hover:border-slate-700'
            }`}
          >
            <FolderCanvas
              design={plainBefore ? makePlainDesign(DEFAULT_YELLOW_HEX, '#EAB308') : folder.design}
              size={iconSize}
              className="transition-transform group-hover:-translate-y-0.5"
            />
            <span
              className={`mt-2 text-[13px] font-medium text-center leading-tight truncate w-full ${
                plainBefore ? 'text-slate-200' : 'text-slate-800 dark:text-slate-100'
              }`}
            >
              {folder.name}
            </span>
            <span
              className={`text-[11px] tabular-nums mt-0.5 ${
                plainBefore ? 'text-slate-400' : 'text-slate-400'
              }`}
            >
              {folder.itemCount} items
            </span>

            {!plainBefore && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onFolderContextMenu(e, folder);
                }}
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-white/90 dark:bg-slate-700 border border-slate-200/80 dark:border-slate-600 text-slate-500 dark:text-slate-200 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-xs"
                title="Change Folder Icon"
                aria-label={`Change icon for ${folder.name}`}
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        {/* Explorer address & command bar */}
        <div className="px-4 sm:px-5 py-3 bg-slate-50/90 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              This PC
            </span>
            <span className="text-slate-300 dark:text-slate-600">/</span>
            <span className="text-xs font-mono text-slate-800 dark:text-slate-100 truncate">
              Documents / {activeCategory === 'All' ? 'FolderIco' : activeCategory}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCompareMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                compareMode
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <SplitSquareHorizontal className="w-3.5 h-3.5" />
              <span>Before / After</span>
            </button>

            <button
              type="button"
              onClick={() => onSmartOrganize('priority')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Auto Color-Code</span>
            </button>

            <button
              type="button"
              onClick={() => onSmartOrganize('reset')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>All Yellow</span>
            </button>

            <button
              type="button"
              onClick={onExportAllZip}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Pack (.zip)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[224px_minmax(0,1fr)] min-h-[600px]">
          {/* Explorer Navigation Sidebar */}
          <aside className="border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/50 p-3 flex flex-col gap-1">
            <div className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold text-slate-400">
              Quick Access
            </div>
            {categories.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span className="text-xs font-mono tabular-nums text-slate-400">{cat.count}</span>
                </button>
              );
            })}

            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 px-2.5 space-y-2">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Right-click any folder to change its icon color from the native FolderIco submenu.
              </div>
              <button
                type="button"
                onClick={() => setShowAdd((v) => !v)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#2563EB] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>New Folder</span>
              </button>
            </div>

            {showAdd && (
              <form
                onSubmit={handleAddSubmit}
                className="mt-2 p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2"
              >
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Folder name"
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none focus:border-[#2563EB]"
                  autoFocus
                />
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as VirtualFolder['category'])}
                  className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                >
                  <option value="Work">Work</option>
                  <option value="Personal">Personal</option>
                  <option value="Media">Media</option>
                  <option value="Priority">Priority</option>
                  <option value="Custom">Custom</option>
                </select>
                <button
                  type="submit"
                  className="w-full py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
                >
                  Create
                </button>
              </form>
            )}
          </aside>

          {/* Main Folder Grid */}
          <div className="flex flex-col min-w-0">
            <div className="px-4 sm:px-6 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search folders..."
                  className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 outline-none focus:border-[#2563EB]"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setViewMode('large')}
                  className={`p-1.5 rounded-md cursor-pointer ${
                    viewMode === 'large'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                  title="Large icons"
                  aria-label="Large icons"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('medium')}
                  className={`p-1.5 rounded-md cursor-pointer ${
                    viewMode === 'medium'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                  title="Medium icons"
                  aria-label="Medium icons"
                >
                  <Grid2x2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded-md cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500'
                  }`}
                  title="List view"
                  aria-label="List view"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>

            {compareMode ? (
              <div className="p-4 sm:p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>Drag the slider to compare default yellow folders against your color-coded system.</span>
                  <span className="font-mono tabular-nums">{splitPct}%</span>
                </div>
                <div className="relative rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900">
                  {/* After layer (right) */}
                  <div className="p-5 sm:p-6">
                    {renderGridContent(false)}
                  </div>
                  {/* Before layer (left, clipped) */}
                  <div
                    className="absolute inset-0 bg-[#1B2A44] p-5 sm:p-6 pointer-events-none"
                    style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                  >
                    {renderGridContent(true)}
                  </div>
                  {/* Divider handle */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg pointer-events-none"
                    style={{ left: `${splitPct}%` }}
                  >
                    <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-white text-slate-900 shadow-lg border border-slate-200 flex items-center justify-center text-xs font-bold">
                      ⇄
                    </div>
                  </div>
                  <div className="absolute bottom-3 left-4 text-xs font-semibold text-white/90 pointer-events-none">
                    Before
                  </div>
                  <div className="absolute bottom-3 right-4 text-xs font-semibold text-slate-700 dark:text-slate-200 pointer-events-none">
                    After
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    value={splitPct}
                    onChange={(e) => setSplitPct(Number(e.target.value))}
                    aria-label="Before and after comparison slider"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                  />
                </div>
              </div>
            ) : (
              <div className="p-4 sm:p-6 flex-1">{renderGridContent(false)}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
