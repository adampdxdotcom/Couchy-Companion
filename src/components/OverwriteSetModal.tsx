import { AlertTriangle, FolderPlus, HardDrive, Layers, X } from 'lucide-react';

interface OverwriteSetModalProps {
  open: boolean;
  mode?: 'save' | 'batch';
  existingSlug: string;
  suggestedSlug: string;
  isBusy: boolean;
  onCancel: () => void;
  onSaveAsNew: (newSlug: string) => void;
  onConfirmExisting: () => void;
}

/**
 * In-app confirmation modal shown when saving or queueing a batch would
 * collide with an existing folder under data/sets/<slug>/.
 */
export function OverwriteSetModal({
  open,
  mode = 'save',
  existingSlug,
  suggestedSlug,
  isBusy,
  onCancel,
  onSaveAsNew,
  onConfirmExisting,
}: OverwriteSetModalProps) {
  if (!open) return null;

  const isBatch = mode === 'batch';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-zinc-950/98 backdrop-blur-2xl border border-amber-500/40 rounded-2xl shadow-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-sm font-display font-semibold text-zinc-100">
                {isBatch ? 'Project folder already exists' : 'Folder already exists'}
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                A saved dataset already exists at{' '}
                <span className="font-mono text-amber-200">
                  data/sets/{existingSlug}/
                </span>
                .{' '}
                {isBatch
                  ? 'Should this batch add unused prompts to that existing set, or start a new separate folder?'
                  : 'Overwriting will replace its saved images and references.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            aria-label="Cancel"
            className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 disabled:opacity-50 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-zinc-800 text-zinc-200 hover:border-zinc-700 disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onSaveAsNew(suggestedSlug)}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50 cursor-pointer ${
              isBatch
                ? 'bg-zinc-900 border border-zinc-700 text-zinc-100 hover:border-zinc-500'
                : 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
            }`}
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>{isBatch ? `Start ${suggestedSlug}` : `Save as ${suggestedSlug}`}</span>
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={onConfirmExisting}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50 cursor-pointer ${
              isBatch
                ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                : 'bg-rose-500/15 border border-rose-500/40 text-rose-200 hover:bg-rose-500/25 font-medium'
            }`}
          >
            {isBatch ? (
              <Layers className="w-3.5 h-3.5" />
            ) : (
              <HardDrive className="w-3.5 h-3.5" />
            )}
            <span>{isBatch ? `Add to ${existingSlug}` : 'Overwrite'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
