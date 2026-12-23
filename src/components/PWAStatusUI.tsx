import { RefreshCw, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 text-white px-3.5 py-2 text-xs font-semibold shadow-lg border border-amber-500/50"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline mode — Using cached files</span>
    </div>
  );
}

interface UpdateBannerProps {
  needRefresh: boolean;
  onUpdate: () => void;
  onDismiss: () => void;
}

export function UpdateBanner({ needRefresh, onUpdate, onDismiss }: UpdateBannerProps) {
  if (!needRefresh) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-xl bg-slate-900 dark:bg-slate-800 text-white border border-slate-700 px-4 py-2.5 text-xs shadow-2xl whitespace-nowrap"
    >
      <span className="font-medium">A new version is available</span>
      <button
        type="button"
        onClick={onUpdate}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold cursor-pointer whitespace-nowrap"
      >
        <RefreshCw className="w-3 h-3" />
        <span>Update</span>
      </button>
      <button
        type="button"
        onClick={onDismiss}
        className="text-slate-400 hover:text-white cursor-pointer"
        aria-label="Dismiss update notification"
      >
        ×
      </button>
    </div>
  );
}
