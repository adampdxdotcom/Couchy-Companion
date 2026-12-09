import { Clock, Download, FolderOpen, Library, RotateCcw } from 'lucide-react';

interface TopBarProps {
  approvedCount: number;
  batchBadgeCount: number;
  isExporting: boolean;
  onOpenSavedSets: () => void;
  onOpenBatches: () => void;
  onOpenLibrary: () => void;
  onResetSession: () => void;
  onExportZip: () => void;
}

/**
 * Clean 3-zone darkroom studio top bar:
 * [Brand Wordmark] — [Open / Batches / Prompt Library / New Session] — [Download ZIP Primary Action]
 */
export function TopBar({
  approvedCount,
  batchBadgeCount,
  isExporting,
  onOpenSavedSets,
  onOpenBatches,
  onOpenLibrary,
  onResetSession,
  onExportZip,
}: TopBarProps) {
  return (
    <header className="relative z-30 flex items-center justify-between gap-3 sm:gap-6 px-3.5 sm:px-6 py-2 sm:py-2.5 bg-zinc-950 border-b border-zinc-800/80 shrink-0">
      {/* Zone 1: Brand wordmark */}
      <span className="inline-flex items-center gap-2 text-lg font-display font-bold tracking-tight text-zinc-100 whitespace-nowrap shrink-0">
        Couchy Companion
      </span>

      {/* Zone 2: Horizontal workspace nav links */}
      <nav className="flex items-center gap-6 text-sm font-medium">
        <button
          type="button"
          onClick={onOpenSavedSets}
          className="inline-flex items-center gap-1.5 py-1 border-b-2 border-transparent text-zinc-400 hover:text-zinc-200 hover:border-zinc-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FolderOpen className="w-4 h-4" />
          <span>Open</span>
        </button>
        <button
          type="button"
          onClick={onOpenBatches}
          className="inline-flex items-center gap-1.5 py-1 border-b-2 border-transparent text-zinc-400 hover:text-zinc-200 hover:border-zinc-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Clock className="w-4 h-4" />
          <span>Batches</span>
          {batchBadgeCount > 0 && (
            <span className="px-1.5 py-0.25 rounded-md text-[10px] font-mono font-semibold tabular-nums bg-amber-500/20 text-amber-300 border border-amber-500/40">
              {batchBadgeCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={onOpenLibrary}
          className="inline-flex items-center gap-1.5 py-1 border-b-2 border-transparent text-zinc-400 hover:text-zinc-200 hover:border-zinc-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Library className="w-4 h-4" />
          <span>Prompt Library</span>
        </button>
        <button
          type="button"
          onClick={onResetSession}
          className="inline-flex items-center gap-1.5 py-1 border-b-2 border-transparent text-zinc-400 hover:text-zinc-200 hover:border-zinc-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>New Session</span>
        </button>
      </nav>

      {/* Zone 3: Single primary export CTA */}
      <div className="shrink-0">
        <button
          type="button"
          onClick={onExportZip}
          disabled={approvedCount === 0 || isExporting}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="font-mono tabular-nums">
            {isExporting
              ? 'Bundling ZIP...'
              : approvedCount > 0
                ? `Download ZIP (${approvedCount})`
                : 'Download ZIP'}
          </span>
        </button>
      </div>
    </header>
  );
}
