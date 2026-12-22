import { ArrowRight, Download, Folder, Laptop } from 'lucide-react';

interface GuideViewProps {
  onGoToStudio: () => void;
  onGoToExplorer: () => void;
}

export function GuideView({ onGoToStudio, onGoToExplorer }: GuideViewProps) {
  return (
    <div className="max-w-[980px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
          How to apply custom folder colors on Windows and Mac
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400 max-w-2xl">
          FolderIco Colours exports standard multi-resolution `.ico` files and ready-to-run Windows `desktop.ini` bundles with zero registration walls.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Windows Guide */}
        <section className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Laptop className="w-5 h-5 text-[#2563EB]" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Windows 10 & Windows 11
            </h2>
          </div>

          <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                01. One-Click Bundle (.zip) — Fastest
              </div>
              <p className="mt-1">
                Download the bundle ZIP for any folder, extract its contents directly inside your target folder, and double-click <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">Apply-Folder-Icon.bat</span>. Press F5 in File Explorer to refresh.
              </p>
            </div>

            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                02. Manual .ICO Setup
              </div>
              <p className="mt-1">
                Export the `.ico` file (contains 16, 32, 48, 64, 128, and 256px sharp PNG frames). Right-click your folder → Properties → Customize → Change Icon → Browse and select the `.ico` file.
              </p>
            </div>

            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                03. Restore Default Yellow
              </div>
              <p className="mt-1">
                Run the included <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">Restore-Default.bat</span> or click Restore Default in folder Properties.
              </p>
            </div>
          </div>
        </section>

        {/* macOS Guide */}
        <section className="space-y-4">
          <div className="flex items-center gap-2.5">
            <Folder className="w-5 h-5 text-[#2563EB]" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              macOS (Finder)
            </h2>
          </div>

          <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                01. Export macOS Folder PNG
              </div>
              <p className="mt-1">
                Select the macOS folder silhouette inside Studio, customize your color, cover, or emoji sticker, and click <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">PNG 512px</span>.
              </p>
            </div>

            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                02. Copy in Preview
              </div>
              <p className="mt-1">
                Open the downloaded PNG in Preview, press <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">Cmd + A</span> then <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">Cmd + C</span> to copy the transparent folder graphic.
              </p>
            </div>

            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                03. Paste onto Any Folder
              </div>
              <p className="mt-1">
                Select your folder in Finder, press <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">Cmd + I</span> (Get Info), click the tiny folder icon at the top-left of the Info window, and press <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">Cmd + V</span>.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Included ICO spec strip */}
      <div className="border-t border-slate-200 dark:border-slate-800 pt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <Download className="w-4 h-4 text-slate-400" />
          <span className="font-mono tabular-nums">
            ICO frames included: 16×16 · 32×32 · 48×48 · 64×64 · 128×128 · 256×256 PNG
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onGoToExplorer}
            className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            Open Explorer Preview
          </button>
          <button
            type="button"
            onClick={onGoToStudio}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
          >
            <span>Back to Studio</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
