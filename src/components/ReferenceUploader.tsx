import { useRef, useState } from 'react';
import {
  Box,
  ImagePlus,
  Layers,
  Loader2,
  RefreshCw,
  Scan,
  Shirt,
  Trash2,
  User,
  UserRound,
} from 'lucide-react';
import { DATASET_MODE_META } from '../config/datasetModes';
import { deleteUploadedReference, uploadReferenceImage } from '../lib/imageUtils';
import type { DatasetMode, ReferenceImage } from '../types/dataset';

interface ReferenceUploaderProps {
  datasetMode: DatasetMode;
  faceRef: ReferenceImage | null;
  bodyRef: ReferenceImage | null;
  onFaceChange: (img: ReferenceImage | null) => void;
  onBodyChange: (img: ReferenceImage | null) => void;
}

interface DropSlotProps {
  label: string;
  requirementText: string;
  hint: string;
  image: ReferenceImage | null;
  datasetMode: DatasetMode;
  slot: 'primary' | 'secondary';
  onSelect: (img: ReferenceImage | null) => void;
  onError: (msg: string) => void;
}

function SlotIcon({
  datasetMode,
  slot,
}: {
  datasetMode: DatasetMode;
  slot: 'primary' | 'secondary';
}) {
  if (datasetMode === 'outfit') {
    return slot === 'primary' ? (
      <Shirt className="w-4 h-4" />
    ) : (
      <Layers className="w-4 h-4" />
    );
  }
  if (datasetMode === 'object') {
    return slot === 'primary' ? (
      <Box className="w-4 h-4" />
    ) : (
      <Scan className="w-4 h-4" />
    );
  }
  return slot === 'primary' ? (
    <User className="w-4 h-4" />
  ) : (
    <UserRound className="w-4 h-4" />
  );
}

function UploadSlot({
  label,
  requirementText,
  hint,
  image,
  datasetMode,
  slot,
  onSelect,
  onError,
}: DropSlotProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const previousUploadId = image?.uploadId;
    try {
      setUploading(true);
      onError('');
      const saved = await uploadReferenceImage(file);
      onSelect(saved);
      if (previousUploadId && previousUploadId !== saved.uploadId) {
        void deleteUploadedReference(previousUploadId);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = () => {
    if (image?.uploadId) {
      void deleteUploadedReference(image.uploadId);
    }
    onSelect(null);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-zinc-200">{label}</span>
        <span className="text-[11px] text-zinc-500">{requirementText}</span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {image ? (
        <div className="relative group rounded-lg overflow-hidden border border-zinc-800 bg-zinc-950 aspect-square">
          <img
            src={image.dataUrl}
            alt={label}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          {uploading && (
            <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
              <Loader2 className="w-5 h-5 text-amber-400 animate-spin" />
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-2 flex items-end justify-between gap-1">
            <span className="text-[11px] font-mono tabular-nums text-zinc-200 truncate">
              {image.width}×{image.height}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                title="Replace reference"
                className="p-1.5 rounded-lg bg-zinc-950/90 border border-zinc-800 text-zinc-200 hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={handleRemove}
                title="Remove reference"
                className="p-1.5 rounded-lg bg-zinc-950/90 border border-zinc-800 text-rose-400 hover:border-rose-500/40 hover:bg-rose-500/10 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`aspect-square rounded-lg border border-dashed flex flex-col items-center justify-center p-3 text-center transition-colors cursor-pointer ${
            dragging
              ? 'border-amber-500 bg-amber-500/10'
              : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-600 hover:bg-zinc-950'
          }`}
        >
          <div className="w-8 h-8 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-2 text-zinc-400">
            {uploading ? (
              <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />
            ) : (
              <SlotIcon datasetMode={datasetMode} slot={slot} />
            )}
          </div>
          <span className="text-xs font-medium text-zinc-200 inline-flex items-center gap-1">
            {!uploading && <ImagePlus className="w-3.5 h-3.5 text-amber-400" />}
            {uploading ? 'Uploading...' : 'Drop or browse'}
          </span>
          <span className="text-[11px] text-zinc-500 mt-1 leading-tight">
            {hint}
          </span>
        </button>
      )}
    </div>
  );
}

/**
 * Step 1: Reference Upload (1 Required Primary + 1 Optional Secondary) adapted to active mode.
 */
export function ReferenceUploader({
  datasetMode,
  faceRef,
  bodyRef,
  onFaceChange,
  onBodyChange,
}: ReferenceUploaderProps) {
  const [errorMsg, setErrorMsg] = useState('');
  const meta = DATASET_MODE_META[datasetMode];

  return (
    <section className="space-y-3 pt-4 border-t border-zinc-800/80">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-display font-semibold text-zinc-100">
          {meta.uploadHeading}
        </h2>
        <span className="text-[11px] text-zinc-500">Anchored to every shot</span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <UploadSlot
          label={meta.primaryLabel}
          requirementText="Required"
          hint={meta.primaryHint}
          image={faceRef}
          datasetMode={datasetMode}
          slot="primary"
          onSelect={onFaceChange}
          onError={setErrorMsg}
        />
        <UploadSlot
          label={meta.secondaryLabel}
          requirementText="Optional"
          hint={meta.secondaryHint}
          image={bodyRef}
          datasetMode={datasetMode}
          slot="secondary"
          onSelect={onBodyChange}
          onError={setErrorMsg}
        />
      </div>

      {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}
    </section>
  );
}
