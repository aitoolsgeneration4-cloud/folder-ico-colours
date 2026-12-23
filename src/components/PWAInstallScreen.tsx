import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
  PlusSquare,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { PlatformKind } from '../hooks/usePWAInstall';

interface PWAInstallScreenProps {
  isInstallable: boolean;
  justInstalled: boolean;
  platform: PlatformKind;
  isOfflineReady: boolean;
  onInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  onOpenWebsite: () => void;
}

function getPlatformLabel(platform: PlatformKind): string {
  switch (platform) {
    case 'ios':
      return 'iPhone & iPad';
    case 'android':
      return 'Android';
    case 'windows':
      return 'Windows';
    case 'macos':
      return 'macOS';
    case 'linux':
      return 'Linux';
    default:
      return 'your device';
  }
}

export function PWAInstallScreen({
  isInstallable,
  justInstalled,
  platform,
  isOfflineReady,
  onInstall,
  onOpenWebsite,
}: PWAInstallScreenProps) {
  const [guideOpen, setGuideOpen] = useState(false);
  const [iconFailed, setIconFailed] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [dismissedNote, setDismissedNote] = useState(false);

  const isIOS = platform === 'ios';
  const iconSrc = `${import.meta.env.BASE_URL}pwa-512x512.png`;

  const handlePrimaryInstall = async () => {
    setDismissedNote(false);
    if (isIOS) {
      setGuideOpen(true);
      return;
    }
    if (isInstallable) {
      setInstalling(true);
      const outcome = await onInstall();
      setInstalling(false);
      if (outcome === 'dismissed') {
        setDismissedNote(true);
      } else if (outcome === 'unavailable') {
        setGuideOpen(true);
      }
      return;
    }
    // Show browser-specific instructions when native prompt is unavailable
    setGuideOpen(true);
  };

  return (
    <div className="min-h-screen w-full relative overflow-x-hidden flex flex-col bg-gradient-to-br from-[#1D4ED8] via-[#1E3A8A] to-[#0F172A] text-white">
      {/* Subtle atmospheric glow layers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 w-[420px] h-[420px] rounded-full bg-sky-400/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-24 w-[460px] h-[460px] rounded-full bg-pink-500/15 blur-3xl"
      />

      <main className="relative flex-1 flex items-center justify-center px-5 py-10 sm:py-14">
        <div className="w-full max-w-[460px] bg-slate-950/55 backdrop-blur-xl border border-white/15 rounded-3xl shadow-2xl px-6 py-8 sm:px-9 sm:py-10 text-center">
          {/* App Logo */}
          <div className="mx-auto w-24 h-24 sm:w-28 sm:h-28 rounded-[26px] shadow-[0_20px_50px_rgba(2,6,23,0.55)] overflow-hidden bg-[#1E3A8A] flex items-center justify-center">
            {!iconFailed ? (
              <img
                src={iconSrc}
                alt="FolderIco Colours app icon"
                width={112}
                height={112}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
                onError={() => setIconFailed(true)}
              />
            ) : (
              <svg width="72" height="62" viewBox="0 0 26 22" fill="none" aria-hidden="true">
                <path d="M1 3.5C1 2.12 2.12 1 3.5 1H9.2C9.92 1 10.6 1.31 11.08 1.85L12.55 3.5H22.5C23.88 3.5 25 4.62 25 6V18.5C25 19.88 23.88 21 22.5 21H3.5C2.12 21 1 19.88 1 18.5V3.5Z" fill="#38BDF8" />
                <path d="M1 6.5H13V13.75H1V6.5Z" fill="#FACC15" />
                <path d="M13 6.5H25V13.75H13V6.5Z" fill="#FB923C" />
                <path d="M1 13.75H13V18.5C13 19.88 11.88 21 10.5 21H3.5C2.12 21 1 19.88 1 18.5V13.75Z" fill="#2563EB" />
                <path d="M13 13.75H25V18.5C25 19.88 23.88 21 22.5 21H13V13.75Z" fill="#EC407A" />
                <path d="M1 6.5L13 13.75L1 20V6.5Z" fill="#22C55E" fillOpacity="0.9" />
                <path d="M25 6.5L13 13.75L25 20V6.5Z" fill="#EF4444" fillOpacity="0.88" />
              </svg>
            )}
          </div>

          {justInstalled ? (
            /* Installation Success View */
            <div className="mt-6 space-y-4">
              <div className="inline-flex items-center gap-2 text-emerald-300 text-sm font-semibold">
                <CheckCircle2 className="w-5 h-5" />
                <span>FolderIco Colours installed</span>
              </div>
              <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-white">
                Ready to launch
              </h1>
              <p className="text-sm text-slate-200/85 leading-relaxed">
                You can now open FolderIco Colours directly from your {getPlatformLabel(platform)} home screen or app launcher. It opens in its own window and works completely offline.
              </p>

              <button
                type="button"
                onClick={onOpenWebsite}
                className="w-full h-12 mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold shadow-lg transition-all cursor-pointer"
              >
                <span>Open App Now</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            /* Primary Install Screen */
            <>
              <h1 className="mt-6 font-display text-[28px] sm:text-[32px] font-bold tracking-tight text-white text-balance leading-tight">
                FolderIco Colours
              </h1>

              <p className="mt-2.5 text-sm sm:text-[15px] text-slate-200/90 leading-relaxed max-w-sm mx-auto">
                Customize Windows and macOS folder colors, covers, stickers, and priority icons. Export real `.ico` files — fast and offline-ready.
              </p>

              <div className="mt-7 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={handlePrimaryInstall}
                  disabled={installing}
                  className="w-full h-12.5 inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] active:scale-[0.99] text-white text-[15px] font-semibold shadow-[0_12px_28px_rgba(37,99,235,0.4)] transition-all cursor-pointer disabled:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {isIOS ? <PlusSquare className="w-5 h-5" /> : <Download className="w-5 h-5" />}
                  <span>
                    {installing
                      ? 'Opening installer...'
                      : isIOS
                        ? 'Install on iPhone / iPad'
                        : 'Install App'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenWebsite}
                  className="w-full h-11.5 inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/16 border border-white/15 text-slate-100 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span>Open Website</span>
                  <ExternalLink className="w-4 h-4 opacity-80" />
                </button>
              </div>

              {dismissedNote && (
                <p className="mt-3 text-xs text-amber-200/90">
                  Installation cancelled. You can tap Install App anytime or continue to the website.
                </p>
              )}

              {/* Quiet capability summary — unboxed, clean typography */}
              <div className="mt-7 pt-5 border-t border-white/12 grid grid-cols-3 gap-2 text-[11.5px] text-slate-200/80">
                <div className="flex flex-col items-center gap-1.5">
                  <Laptop className="w-4 h-4 text-sky-300" />
                  <span>Desktop App</span>
                </div>
                <div className="flex flex-col items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-sky-300" />
                  <span>Mobile Ready</span>
                </div>
                <div className="flex flex-col items-center gap-1.5">
                  <WifiOff className="w-4 h-4 text-sky-300" />
                  <span>{isOfflineReady ? 'Offline Ready' : 'Works Offline'}</span>
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      {/* Platform-specific Install Instructions Modal */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="w-full max-w-md bg-slate-900 border border-white/15 rounded-2xl shadow-2xl p-6 text-left text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  {isIOS ? 'Add to Home Screen' : `Install on ${getPlatformLabel(platform)}`}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Opens in its own app window and works offline
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-5 space-y-3.5 text-sm text-slate-200 leading-relaxed">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-sky-300 pt-0.5">1.</span>
                  <span>
                    Tap the <strong className="inline-flex items-center gap-1 text-white"><Share className="w-3.5 h-3.5" /> Share</strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-sky-300 pt-0.5">2.</span>
                  <span>
                    Scroll down the menu and tap <strong className="inline-flex items-center gap-1 text-white"><PlusSquare className="w-3.5 h-3.5" /> Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-sky-300 pt-0.5">3.</span>
                  <span>
                    Tap <strong className="text-white">Add</strong> in the top-right corner, then launch <strong className="text-white">FolderIco</strong> from your Home Screen.
                  </span>
                </li>
              </ol>
            ) : platform === 'android' ? (
              <ol className="mt-5 space-y-3.5 text-sm text-slate-200 leading-relaxed">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-sky-300 pt-0.5">1.</span>
                  <span>Tap your browser menu (<strong className="text-white">⋮</strong>) in Chrome, Edge, or Samsung Internet.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-sky-300 pt-0.5">2.</span>
                  <span>Select <strong className="text-white">Install app</strong> or <strong className="text-white">Add to Home screen</strong>.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-sky-300 pt-0.5">3.</span>
                  <span>Confirm to place the FolderIco Colours icon on your home screen.</span>
                </li>
              </ol>
            ) : (
              <ol className="mt-5 space-y-3.5 text-sm text-slate-200 leading-relaxed">
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-sky-300 pt-0.5">1.</span>
                  <span>
                    <strong className="text-white">Chrome / Edge:</strong> Click the install icon at the right side of the address bar, or open the menu → <strong className="text-white">Install FolderIco Colours</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-sky-300 pt-0.5">2.</span>
                  <span>
                    <strong className="text-white">macOS Safari:</strong> Click <strong className="text-white">File → Add to Dock</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono text-xs text-sky-300 pt-0.5">3.</span>
                  <span>
                    Once installed, FolderIco Colours launches in its own dedicated window without browser tabs or address bars.
                  </span>
                </li>
              </ol>
            )}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setGuideOpen(false);
                  onOpenWebsite();
                }}
                className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"
              >
                Open Website
              </button>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
