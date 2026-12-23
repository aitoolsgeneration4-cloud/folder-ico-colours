import { Download } from 'lucide-react';
import { AppView } from '../types/folder';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onQuickExportIco: () => void;
}

function BrandFolderMark() {
  return (
    <svg width="26" height="22" viewBox="0 0 26 22" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M1 3.5C1 2.12 2.12 1 3.5 1H9.2C9.92 1 10.6 1.31 11.08 1.85L12.55 3.5H22.5C23.88 3.5 25 4.62 25 6V18.5C25 19.88 23.88 21 22.5 21H3.5C2.12 21 1 19.88 1 18.5V3.5Z" fill="#29B6F6" />
      <path d="M1 6.5H13V13.75H1V6.5Z" fill="#FACC15" />
      <path d="M13 6.5H25V13.75H13V6.5Z" fill="#FB923C" />
      <path d="M1 13.75H13V18.5C13 19.88 11.88 21 10.5 21H3.5C2.12 21 1 19.88 1 18.5V13.75Z" fill="#2563EB" />
      <path d="M13 13.75H25V18.5C25 19.88 23.88 21 22.5 21H13V13.75Z" fill="#EC407A" />
      <path d="M1 6.5L13 13.75L1 20V6.5Z" fill="#22C55E" fillOpacity="0.88" />
      <path d="M25 6.5L13 13.75L25 20V6.5Z" fill="#EF4444" fillOpacity="0.86" />
      <path d="M1 5.5C1 4.4 1.9 3.5 3 3.5H23C24.1 3.5 25 4.4 25 5.5V7H1V5.5Z" fill="#38BDF8" />
    </svg>
  );
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'thispc', label: 'This PC' },
  { id: 'changer', label: 'Changer' },
  { id: 'studio', label: 'Studio' },
  { id: 'explorer', label: 'Explorer' },
  { id: 'library', label: 'Library' },
  { id: 'guide', label: 'Guide' },
];

export function TopBar({ activeView, onSelectView, onQuickExportIco }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-15 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-5 sm:px-7 flex items-center justify-between gap-8">
      {/* Zone 1: Brand wordmark */}
      <button
        type="button"
        onClick={() => onSelectView('thispc')}
        className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB] rounded-md cursor-pointer"
      >
        <BrandFolderMark />
        <span className="font-display text-[17px] font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
          FolderIco Colours
        </span>
      </button>

      {/* Zone 2: 4 clean single-line text nav links */}
      <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB] rounded-sm ${
                isActive
                  ? 'text-[#2563EB] dark:text-blue-400 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute left-0 right-0 -bottom-[11px] h-[2px] bg-[#2563EB] dark:bg-blue-400 rounded-full" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: 1 primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onQuickExportIco}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] rounded-lg transition-all whitespace-nowrap shrink-0 shadow-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Export .ICO</span>
        </button>
      </div>
    </header>
  );
}

export function MobileNavBar({
  activeView,
  onSelectView,
}: {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
}) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 py-1.5 flex items-center justify-between gap-1 overflow-x-auto"
    >
      {NAV_ITEMS.map((item) => {
        const isActive = activeView === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectView(item.id)}
            className={`flex-1 py-2 px-2 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              isActive
                ? 'bg-[#2563EB]/10 text-[#2563EB] dark:text-blue-400 font-semibold'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
