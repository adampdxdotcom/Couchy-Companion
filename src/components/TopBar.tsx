import { Download, FolderOpen, Library, RotateCcw } from 'lucide-react';

interface TopBarProps {
  approvedCount: number;
  isExporting: boolean;
  onOpenSavedSets: () => void;
  onOpenLibrary: () => void;
  onResetSession: () => void;
  onExportZip: () => void;
}

/**
 * Clean 3-zone darkroom studio top bar:
 * [Brand Wordmark] — [Open / Prompt Library / New Session] — [Download ZIP Primary Action]
 */
export function TopBar({
  approvedCount,
  isExporting,
  onOpenSavedSets,
  onOpenLibrary,
  onResetSession,
  onExportZip,
}: TopBarProps) {
  return (
    <header className="h-14 px-5 bg-[#15171C] border-b border-[#262932] flex items-center justify-between gap-8 shrink-0">
      {/* Zone 1: Single-line brand wordmark */}
      <span className="font-display text-base font-semibold tracking-tight text-[#F3F4F6] whitespace-nowrap shrink-0">
        Couchy Companion
      </span>

      {/* Zone 2: Concise workspace navigation actions */}
      <nav className="flex items-center gap-6 text-sm text-[#A1A7B5]">
        <button
          type="button"
          onClick={onOpenSavedSets}
          className="inline-flex items-center gap-2 hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FolderOpen className="w-4 h-4 text-[#8B92A2]" />
          <span>Open</span>
        </button>
        <button
          type="button"
          onClick={onOpenLibrary}
          className="inline-flex items-center gap-2 hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Library className="w-4 h-4 text-[#8B92A2]" />
          <span>Prompt Library</span>
        </button>
        <button
          type="button"
          onClick={onResetSession}
          className="inline-flex items-center gap-2 hover:text-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-[#8B92A2]" />
          <span>New Session</span>
        </button>
      </nav>

      {/* Zone 3: Single primary export action */}
      <div className="shrink-0">
        <button
          type="button"
          onClick={onExportZip}
          disabled={approvedCount === 0 || isExporting}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-[#E5A93B] text-[#0D0E11] hover:bg-[#F0B94D] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
