import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { PWAInstallScreen } from './PWAInstallScreen';
import { OfflineIndicator, UpdateBanner } from './PWAStatusUI';

interface PWAGateProps {
  children: React.ReactNode;
}

const SESSION_OPEN_WEB_KEY = 'folderico_open_website_session';

export function PWAGate({ children }: PWAGateProps) {
  const { isInstallable, isInstalled, justInstalled, platform, install } = usePWAInstall();

  const [enteredWebsite, setEnteredWebsite] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_OPEN_WEB_KEY) === '1';
    } catch {
      return false;
    }
  });

  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      // Check for updated builds periodically while open
      setInterval(() => {
        registration.update().catch(() => {
          // ignore network errors while offline
        });
      }, 60 * 60 * 1000);
    },
    onRegisterError() {
      // Fail gracefully in unsupported environments without breaking the app
    },
  });

  // Automatically enter the app when launched from installed PWA icon
  useEffect(() => {
    if (isInstalled && !justInstalled) {
      setEnteredWebsite(true);
    }
  }, [isInstalled, justInstalled]);

  const handleOpenWebsite = () => {
    setEnteredWebsite(true);
    try {
      sessionStorage.setItem(SESSION_OPEN_WEB_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleReturnToInstallScreen = () => {
    setEnteredWebsite(false);
    try {
      sessionStorage.removeItem(SESSION_OPEN_WEB_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const showInstallScreen = !enteredWebsite && (!isInstalled || justInstalled);

  return (
    <>
      {showInstallScreen ? (
        <PWAInstallScreen
          isInstallable={isInstallable}
          justInstalled={justInstalled}
          platform={platform}
          isOfflineReady={offlineReady}
          onInstall={install}
          onOpenWebsite={handleOpenWebsite}
        />
      ) : (
        <>
          {children}

          {/* Subtle non-intrusive reopen install button only when in browser tab (hidden in installed standalone app) */}
          {!isInstalled && (
            <button
              type="button"
              onClick={handleReturnToInstallScreen}
              className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900/90 hover:bg-slate-900 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold shadow-lg transition-colors cursor-pointer whitespace-nowrap"
              title="Install FolderIco Colours as an app"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install App</span>
            </button>
          )}
        </>
      )}

      <OfflineIndicator />
      <UpdateBanner
        needRefresh={needRefresh}
        onUpdate={() => updateServiceWorker(true)}
        onDismiss={() => setNeedRefresh(false)}
      />
    </>
  );
}
