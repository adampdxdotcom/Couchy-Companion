import {
  AlertTriangle,
  Check,
  CheckSquare,
  FileText,
  FolderOutput,
  HardDrive,
  Loader2,
  Shuffle,
  Square,
  Trash2,
} from 'lucide-react';
import { formatUsd } from '../config/models';
import { sanitizeClientSlug } from '../hooks/useAutoSaveSet';
import type { ExportSettings, GalleryItem, PromptBucket } from '../types/dataset';

interface GalleryToolbarProps {
  gallery: GalleryItem[];
  buckets: PromptBucket[];
  activeBucketFilter: string;
  isGenerating: boolean;
  unitCost: number;
  hasFaceRef: boolean;
  canSaveLocal: boolean;
  isSavingLocal: boolean;
  isExportingFizgig: boolean;
  activeSetSlug: string | null;
  triggerConflictSlug: string | null;
  autoSaveStatus: 'idle' | 'saving' | 'saved' | 'error';
  autoSaveError: string | null;
  exportSettings: ExportSettings;
  onBucketFilterChange: (bucketId: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onSwapRetryFailed: () => void;
  onCancelRemaining: () => void;
  onClearGallery: () => void;
  onExportSettingsChange: (patch: Partial<ExportSettings>) => void;
  onSaveLocal: () => void;
  onExportFizgig: () => void;
}

/**
 * Gallery curation bar: live progress readout, bucket filter controls,
 * batch select/deselect, and inline caption + ZIP export configuration.
 */
export function GalleryToolbar({
  gallery,
  buckets,
  activeBucketFilter,
  isGenerating,
  unitCost,
  hasFaceRef,
  canSaveLocal,
  isSavingLocal,
  isExportingFizgig,
  activeSetSlug,
  triggerConflictSlug,
  autoSaveStatus,
  autoSaveError,
  exportSettings,
  onBucketFilterChange,
  onSelectAll,
  onDeselectAll,
  onSwapRetryFailed,
  onCancelRemaining,
  onClearGallery,
  onExportSettingsChange,
  onSaveLocal,
  onExportFizgig,
}: GalleryToolbarProps) {
  const totalCount = gallery.length;
  const completedCount = gallery.filter(
    (item) => item.status === 'done' || item.status === 'error'
  ).length;
  const successCount = gallery.filter((item) => item.status === 'done').length;
  const errorCount = gallery.filter((item) => item.status === 'error').length;
  const approvedCount = gallery.filter(
    (item) => item.status === 'done' && item.included
  ).length;

  const triggerSlug = sanitizeClientSlug(exportSettings.triggerWord);
  const canRenameDraft =
    Boolean(activeSetSlug?.startsWith('untitled-')) &&
    Boolean(triggerSlug) &&
    triggerSlug !== activeSetSlug;

  const progressPct =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="bg-zinc-900 border-b border-zinc-800/80 shrink-0">
      {/* Live Batch Progress Bar */}
      {isGenerating && totalCount > 0 && (
        <div className="px-5 py-2.5 bg-zinc-950 border-b border-zinc-800/80 flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-100">
                Generating dataset
              </span>
              <span className="font-mono tabular-nums text-amber-300">
                Completed {completedCount} of {totalCount} ({progressPct}%)
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelRemaining}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-rose-500/10 border border-rose-500/30 text-rose-200 hover:bg-rose-500/20 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Cancel Remaining
          </button>
        </div>
      )}

      {/* Export & Captions Bar */}
      <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800/80">
        <div className="flex flex-wrap items-center gap-4">
          {/* Trigger Word Input */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="trigger-word-input"
              className="text-xs font-medium text-zinc-400 whitespace-nowrap"
            >
              Trigger Word
            </label>
            <input
              id="trigger-word-input"
              type="text"
              value={exportSettings.triggerWord}
              onChange={(e) =>
                onExportSettingsChange({ triggerWord: e.target.value })
              }
              placeholder="e.g., ohwx woman"
              className={`w-40 px-2.5 py-1.5 text-xs font-mono rounded-lg bg-zinc-950 border text-zinc-100 placeholder:text-zinc-500 focus:outline-none transition-colors ${
                triggerConflictSlug
                  ? 'border-amber-500/70 focus:border-amber-400'
                  : 'border-zinc-800 focus:border-amber-500/60'
              }`}
            />
            {triggerConflictSlug && (
              <span
                role="alert"
                title={`A saved dataset already exists at data/sets/${triggerConflictSlug}/. Auto-save will use a separate draft folder, and Save Local will warn before overwriting.`}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-500/10 border border-amber-500/40 text-[11px] text-amber-200 whitespace-nowrap"
              >
                <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                <span>Folder exists</span>
              </span>
            )}
          </div>

          {/* Captions Toggle */}
          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={exportSettings.includeCaptions}
              onChange={(e) =>
                onExportSettingsChange({ includeCaptions: e.target.checked })
              }
              className="accent-amber-500 w-3.5 h-3.5 rounded cursor-pointer"
            />
            <FileText className="w-3.5 h-3.5 text-zinc-400" />
            <span>Include .txt Captions</span>
          </label>

          {/* Manifest Toggle */}
          <label className="inline-flex items-center gap-2 text-xs text-zinc-400 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={exportSettings.includeManifest}
              onChange={(e) =>
                onExportSettingsChange({ includeManifest: e.target.checked })
              }
              className="accent-amber-500 w-3.5 h-3.5 rounded cursor-pointer"
            />
            <span>Include manifest.json</span>
          </label>
        </div>

        {/* Approved Count + Local Storage / Fizgig Actions */}
        <div className="flex items-center gap-2">
          {autoSaveStatus === 'saving' ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400 whitespace-nowrap mr-1">
              <Loader2 className="w-3 h-3 animate-spin text-amber-400" />
              <span>Saving...</span>
            </span>
          ) : autoSaveStatus === 'saved' && activeSetSlug ? (
            <span
              title={`Auto-saved to data/sets/${activeSetSlug}/`}
              className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400/90 whitespace-nowrap mr-1 max-w-[160px] truncate"
            >
              <Check className="w-3 h-3 shrink-0" />
              <span className="truncate">{activeSetSlug}</span>
            </span>
          ) : autoSaveStatus === 'error' ? (
            <span
              title={autoSaveError || 'Auto-save failed'}
              className="text-[11px] text-rose-300 whitespace-nowrap mr-1"
            >
              Auto-save error
            </span>
          ) : null}

          <span className="text-[11px] font-mono tabular-nums text-zinc-400 whitespace-nowrap mr-1">
            {approvedCount} of {successCount} approved
          </span>
          <button
            type="button"
            disabled={!canSaveLocal || isSavingLocal || isGenerating}
            onClick={onSaveLocal}
            title={
              canRenameDraft
                ? `Move auto-saved draft to data/sets/${triggerSlug}/`
                : 'Save references, generated frames, and captions to data/sets/<trigger-word>/'
            }
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              canRenameDraft
                ? 'bg-amber-500/10 border-amber-500/40 text-amber-200 hover:bg-amber-500/15'
                : 'bg-zinc-950 border-zinc-800 text-zinc-200 hover:border-amber-500/50 hover:text-amber-200'
            }`}
          >
            {isSavingLocal ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <HardDrive className="w-3.5 h-3.5" />
            )}
            <span>
              {isSavingLocal
                ? 'Saving...'
                : canRenameDraft
                  ? `Rename to ${triggerSlug}`
                  : 'Save Local'}
            </span>
          </button>
          <button
            type="button"
            disabled={approvedCount === 0 || isExportingFizgig || isGenerating}
            onClick={onExportFizgig}
            title="Append approved images and .txt captions to Fizgig training_data/<trigger_word>/"
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-950 border border-zinc-800 text-zinc-200 hover:border-amber-500/50 hover:text-amber-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isExportingFizgig ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FolderOutput className="w-3.5 h-3.5" />
            )}
            <span>{isExportingFizgig ? 'Exporting...' : 'Export to Fizgig'}</span>
          </button>
        </div>
      </div>

      {/* Filter & Bulk Curation Controls */}
      {totalCount > 0 && (
        <div className="px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Filter Chips matching DESIGN.md */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => onBucketFilterChange('all')}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeBucketFilter === 'all'
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                  : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              All{' '}
              <span className="font-mono tabular-nums opacity-75">
                ({totalCount})
              </span>
            </button>
            {buckets.map((bucket) => {
              const count = gallery.filter((g) => g.bucketId === bucket.id).length;
              if (count === 0) return null;
              const active = activeBucketFilter === bucket.id;
              return (
                <button
                  key={bucket.id}
                  type="button"
                  onClick={() => onBucketFilterChange(bucket.id)}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                      : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {bucket.name}{' '}
                  <span className="font-mono tabular-nums opacity-75">
                    ({count})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bulk Recovery + Select All / Deselect All / Clear */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400 shrink-0">
            {errorCount > 0 && (
              <>
                <button
                  type="button"
                  onClick={onSwapRetryFailed}
                  disabled={isGenerating || !hasFaceRef}
                  title="Assign a fresh, unused prompt to every failed slot (never reusing used or failed prompts) and retry"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/15 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>
                    Swap &amp; Retry Failed ({errorCount})
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-amber-300/90">
                    ~{formatUsd(errorCount * unitCost)}
                  </span>
                </button>
                <span className="text-zinc-700" aria-hidden="true">
                  |
                </span>
              </>
            )}
            <button
              type="button"
              onClick={onSelectAll}
              disabled={successCount === 0}
              className="inline-flex items-center gap-1 hover:text-zinc-100 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Select All</span>
            </button>
            <button
              type="button"
              onClick={onDeselectAll}
              disabled={approvedCount === 0}
              className="inline-flex items-center gap-1 hover:text-zinc-100 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Deselect All</span>
            </button>
            <span className="text-zinc-700" aria-hidden="true">
              |
            </span>
            <button
              type="button"
              onClick={onClearGallery}
              className="inline-flex items-center gap-1 text-zinc-400 hover:text-rose-300 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
