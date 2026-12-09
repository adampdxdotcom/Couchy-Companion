import { useEffect, useState } from 'react';
import { AlertTriangle, FolderOutput, HardDrive, X } from 'lucide-react';

interface SaveSetNameModalProps {
  open: boolean;
  mode: 'save' | 'fizgig';
  initialName: string;
  existingSetSlugs: Set<string>;
  activeSetSlug: string | null;
  isBusy: boolean;
  onClose: () => void;
  onConfirm: (triggerWord: string) => void;
}

/**
 * Lightweight modal shown when clicking Save Local or Export to Fizgig
 * without a Trigger Word filled in yet.
 */
export function SaveSetNameModal({
  open,
  mode,
  initialName,
  existingSetSlugs,
  activeSetSlug,
  isBusy,
  onClose,
  onConfirm,
}: SaveSetNameModalProps) {
  const [name, setName] = useState(initialName);

  useEffect(() => {
    if (open) setName(initialName);
  }, [open, initialName]);

  if (!open) return null;

  const isFizgig = mode === 'fizgig';
  const slugPreview = isFizgig
    ? name
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '_')
        .replace(/[^a-z0-9_-]+/g, '_')
        .replace(/^[_-]+|[_-]+$/g, '')
        .slice(0, 64)
    : name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^[-_]+|[-_]+$/g, '')
        .slice(0, 64);

  const hasFolderConflict =
    !isFizgig &&
    Boolean(slugPreview) &&
    existingSetSlugs.has(slugPreview) &&
    slugPreview !== activeSetSlug;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slugPreview || isBusy) return;
    onConfirm(name.trim());
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-zinc-950/98 backdrop-blur-2xl border border-zinc-800 rounded-2xl shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-display font-semibold text-zinc-100">
              {isFizgig ? 'Trigger Word for Fizgig Export' : 'Name This Dataset'}
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              {isFizgig
                ? 'Sets the Trigger Word and destination folder under training_data/.'
                : 'Used as the Trigger Word and folder name under data/sets/.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <input
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., ohwx woman"
            className={`w-full px-3 py-2 text-xs font-mono rounded-lg bg-zinc-900 border text-zinc-100 placeholder:text-zinc-500 focus:outline-none ${
              hasFolderConflict
                ? 'border-amber-500/70 focus:border-amber-400'
                : 'border-zinc-800 focus:border-amber-500/60'
            }`}
          />
          <div className="text-[11px] font-mono text-zinc-500 truncate">
            {isFizgig
              ? `training_data/${slugPreview || '<trigger_word>'}/`
              : `data/sets/${slugPreview || '<trigger-word>'}/`}
          </div>
          {hasFolderConflict && (
            <div className="flex items-start gap-1.5 p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 leading-snug">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>
                A saved set named <span className="font-mono">{slugPreview}</span>{' '}
                already exists. Pick another name or confirm overwrite next.
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-zinc-800 text-zinc-200 hover:border-zinc-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!slugPreview || isBusy}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 disabled:opacity-50 cursor-pointer"
          >
            {isFizgig ? (
              <FolderOutput className="w-3.5 h-3.5" />
            ) : (
              <HardDrive className="w-3.5 h-3.5" />
            )}
            <span>
              {isBusy
                ? isFizgig
                  ? 'Exporting...'
                  : 'Saving...'
                : isFizgig
                  ? 'Export to Fizgig'
                  : 'Save Local'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
