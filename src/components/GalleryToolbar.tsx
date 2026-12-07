import {
  CheckSquare,
  FileText,
  FolderOutput,
  HardDrive,
  Loader2,
  Square,
  Trash2,
} from 'lucide-react';
import type { ExportSettings, GalleryItem, PromptBucket } from '../types/dataset';

interface GalleryToolbarProps {
  gallery: GalleryItem[];
  buckets: PromptBucket[];
  activeBucketFilter: string;
  isGenerating: boolean;
  canSaveLocal: boolean;
  isSavingLocal: boolean;
  isExportingFizgig: boolean;
  exportSettings: ExportSettings;
  onBucketFilterChange: (bucketId: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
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
  canSaveLocal,
  isSavingLocal,
  isExportingFizgig,
  exportSettings,
  onBucketFilterChange,
  onSelectAll,
  onDeselectAll,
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
  const approvedCount = gallery.filter(
    (item) => item.status === 'done' && item.included
  ).length;

  const progressPct =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="bg-[#15171C] border-b border-[#262932] shrink-0">
      {/* Live Batch Progress Bar */}
      {isGenerating && totalCount > 0 && (
        <div className="px-6 py-2.5 bg-[#121419] border-b border-[#262932] flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#E5E7EB]">
                Generating character dataset
              </span>
              <span className="font-mono tabular-nums text-[#F6D38B]">
                Completed {completedCount} of {totalCount} ({progressPct}%)
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#242834] overflow-hidden">
              <div
                className="h-full bg-[#E5A93B] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelRemaining}
            className="px-3 py-1.5 rounded-md text-xs font-medium bg-[#2B1A1D] border border-[#7F2931] text-[#FCA5A5] hover:bg-[#3A2025] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cancel Remaining
          </button>
        </div>
      )}

      {/* Export & Captions Bar */}
      <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-4 border-b border-[#20232C]">
        <div className="flex flex-wrap items-center gap-4">
          {/* Trigger Word Input */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="trigger-word-input"
              className="text-xs font-medium text-[#9CA3B2] whitespace-nowrap"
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
              className="w-40 px-2.5 py-1.5 text-xs font-mono rounded-md bg-[#0D0E11] border border-[#2B2F3A] text-[#F3F4F6] placeholder-[#5F6675] focus:outline-none focus:border-[#E5A93B]"
            />
          </div>

          {/* Captions Toggle */}
          <label className="inline-flex items-center gap-2 text-xs text-[#D5D9E2] cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={exportSettings.includeCaptions}
              onChange={(e) =>
                onExportSettingsChange({ includeCaptions: e.target.checked })
              }
              className="accent-[#E5A93B] w-3.5 h-3.5 rounded cursor-pointer"
            />
            <FileText className="w-3.5 h-3.5 text-[#8B92A2]" />
            <span>Include .txt Captions</span>
          </label>

          {/* Manifest Toggle */}
          <label className="inline-flex items-center gap-2 text-xs text-[#9CA3B2] cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={exportSettings.includeManifest}
              onChange={(e) =>
                onExportSettingsChange({ includeManifest: e.target.checked })
              }
              className="accent-[#E5A93B] w-3.5 h-3.5 rounded cursor-pointer"
            />
            <span>Include manifest.json</span>
          </label>
        </div>

        {/* Approved Count + Local Storage / Fizgig Actions */}
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-mono tabular-nums text-[#8B92A2] whitespace-nowrap mr-0.5">
            {approvedCount} of {successCount} approved
          </span>
          <button
            type="button"
            disabled={!canSaveLocal || isSavingLocal || isGenerating}
            onClick={onSaveLocal}
            title="Save references, generated frames, and captions to data/sets/<trigger-word>/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#222631] border border-[#363B4A] text-[#F3F4F6] hover:border-[#E5A93B] hover:text-[#F6D38B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSavingLocal ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <HardDrive className="w-3.5 h-3.5" />
            )}
            <span>{isSavingLocal ? 'Saving...' : 'Save Local'}</span>
          </button>
          <button
            type="button"
            disabled={approvedCount === 0 || isExportingFizgig || isGenerating}
            onClick={onExportFizgig}
            title="Append approved images and .txt captions to Fizgig training_data/<trigger_word>/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#222631] border border-[#363B4A] text-[#F3F4F6] hover:border-[#E5A93B] hover:text-[#F6D38B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
        <div className="px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Interactive Bucket Filter Segmented Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => onBucketFilterChange('all')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeBucketFilter === 'all'
                  ? 'bg-[#252934] text-[#F3F4F6]'
                  : 'text-[#8B92A2] hover:text-[#E5E7EB]'
              }`}
            >
              All <span className="font-mono tabular-nums opacity-75">({totalCount})</span>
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
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#252934] text-[#F3F4F6]'
                      : 'text-[#8B92A2] hover:text-[#E5E7EB]'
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

          {/* Select All / Deselect All / Clear */}
          <div className="flex items-center gap-3 text-xs text-[#9CA3B2] shrink-0">
            <button
              type="button"
              onClick={onSelectAll}
              disabled={successCount === 0}
              className="inline-flex items-center gap-1 hover:text-[#F3F4F6] disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Select All</span>
            </button>
            <button
              type="button"
              onClick={onDeselectAll}
              disabled={approvedCount === 0}
              className="inline-flex items-center gap-1 hover:text-[#F3F4F6] disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Deselect All</span>
            </button>
            <span className="text-[#363A47]" aria-hidden="true">
              |
            </span>
            <button
              type="button"
              onClick={onClearGallery}
              className="inline-flex items-center gap-1 text-[#9CA3B2] hover:text-[#F87171] cursor-pointer whitespace-nowrap"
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
