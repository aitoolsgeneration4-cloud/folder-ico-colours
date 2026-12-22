import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { ToastMessage } from '../types/folder';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((t) => {
        const Icon =
          t.tone === 'success' ? CheckCircle2 : t.tone === 'warning' ? AlertTriangle : Info;
        const iconColor =
          t.tone === 'success'
            ? 'text-emerald-600 dark:text-emerald-400'
            : t.tone === 'warning'
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-[#2563EB] dark:text-blue-400';

        return (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex items-start gap-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg px-4 py-3 text-sm"
          >
            <Icon className={`w-4.5 h-4.5 shrink-0 mt-0.5 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {t.title}
              </div>
              {t.description && (
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                  {t.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
