import { useEffect, useState } from 'react';
import { FolderOutput, HardDrive, X } from 'lucide-react';

interface SaveSetNameModalProps {
  open: boolean;
  mode: 'save' | 'fizgig';
  initialName: string;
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slugPreview || isBusy) return;
    onConfirm(name.trim());
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-[#15171C] border border-[#2B2F3A] rounded-xl p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#F3F4F6]">
              {isFizgig ? 'Trigger Word for Fizgig Export' : 'Name This Character Set'}
            </h3>
            <p className="text-xs text-[#8B92A2] mt-0.5">
              {isFizgig
                ? 'Sets the Trigger Word and destination folder under training_data/.'
                : 'Used as the Trigger Word and folder name under data/sets/.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded text-[#8B92A2] hover:text-[#F3F4F6] cursor-pointer"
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
            className="w-full px-3 py-2 text-xs font-mono rounded-md bg-[#0D0E11] border border-[#2B2F3A] text-[#F3F4F6] placeholder-[#5F6675] focus:outline-none focus:border-[#E5A93B]"
          />
          <div className="text-[11px] font-mono text-[#7D8494] truncate">
            {isFizgig
              ? `training_data/${slugPreview || '<trigger_word>'}/`
              : `data/sets/${slugPreview || '<trigger-word>'}/`}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md text-xs font-medium bg-[#1C1F26] border border-[#2D313D] text-[#D5D9E2] hover:border-[#495062] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!slugPreview || isBusy}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#E5A93B] text-[#0D0E11] hover:bg-[#F0B94D] disabled:opacity-40 cursor-pointer"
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
