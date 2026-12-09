import {
  AlertTriangle,
  Check,
  Expand,
  Eye,
  Loader2,
  RefreshCw,
  Shuffle,
  X,
} from 'lucide-react';
import { formatUsd } from '../config/models';
import type { AspectRatio, GalleryItem } from '../types/dataset';

interface GalleryCardProps {
  item: GalleryItem;
  currentUnitCost: number;
  hasFaceRef: boolean;
  onToggleInclude: (id: string) => void;
  onOpenLightbox: (id: string) => void;
  onRegenerate: (id: string) => void;
  onSwapPrompt: (id: string) => void;
  onDismissFailed: (id: string) => void;
}

function getAspectClass(ratio: AspectRatio): string {
  switch (ratio) {
    case '3:4':
      return 'aspect-[3/4]';
    case '4:3':
      return 'aspect-[4/3]';
    case '9:16':
      return 'aspect-[9/16]';
    case '16:9':
      return 'aspect-[16/9]';
    default:
      return 'aspect-square';
  }
}

/**
 * Contact-sheet gallery card with clean darkroom framing, include/exclude toggle,
 * click-to-zoom lightbox trigger, single-card regenerate with cost, and error recovery.
 */
export function GalleryCard({
  item,
  currentUnitCost,
  hasFaceRef,
  onToggleInclude,
  onOpenLightbox,
  onRegenerate,
  onSwapPrompt,
  onDismissFailed,
}: GalleryCardProps) {
  const aspectClass = getAspectClass(item.aspectRatio);
  const seqLabel = String(item.slotNumber).padStart(3, '0');

  return (
    <article
      className={`rounded-lg overflow-hidden border transition-colors flex flex-col ${
        item.status === 'done' && item.included
          ? 'bg-zinc-900 border-amber-500 ring-1 ring-amber-500/40'
          : item.status === 'done' && !item.included
            ? 'bg-zinc-900/70 border-zinc-800 opacity-55 hover:opacity-80'
            : item.status === 'error'
              ? 'bg-zinc-900 border-rose-500/40'
              : 'bg-zinc-900 border-zinc-800 hover:border-zinc-600'
      }`}
    >
      {/* Visual Frame */}
      <div className={`relative w-full bg-zinc-950 overflow-hidden ${aspectClass}`}>
        {item.status === 'done' && item.imageDataUrl && (
          <>
            <button
              type="button"
              onClick={() => onOpenLightbox(item.id)}
              className="w-full h-full block group relative cursor-zoom-in"
              aria-label={`Inspect ${item.promptTitle}`}
            >
              <img
                src={item.imageDataUrl}
                alt={item.promptTitle}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                <span className="opacity-0 group-hover:opacity-100 transition-opacity p-2 rounded-lg bg-zinc-950/80 border border-zinc-800 text-zinc-100">
                  <Expand className="w-4 h-4" />
                </span>
              </div>
            </button>

            {/* Include / Exclude Checkbox */}
            <button
              type="button"
              onClick={() => onToggleInclude(item.id)}
              aria-label={
                item.included
                  ? `Exclude ${item.promptTitle} from dataset`
                  : `Include ${item.promptTitle} in dataset`
              }
              className={`absolute top-2.5 left-2.5 w-6 h-6 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                item.included
                  ? 'bg-amber-500 border-amber-500 text-zinc-950'
                  : 'bg-zinc-950/75 border-zinc-600 text-transparent hover:border-zinc-300'
              }`}
            >
              <Check className="w-4 h-4 stroke-[3]" />
            </button>
          </>
        )}

        {(item.status === 'queued' || item.status === 'generating') && (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
            {item.status === 'generating' ? (
              <Loader2 className="w-6 h-6 text-amber-400 animate-spin mb-2" />
            ) : (
              <div className="w-6 h-6 rounded-full border border-zinc-700 mb-2" />
            )}
            <span className="text-xs font-medium text-zinc-200">
              {item.status === 'generating' ? 'Generating frame...' : 'Queued'}
            </span>
            <span className="text-[11px] text-zinc-500 mt-1 line-clamp-2">
              {item.promptTitle}
            </span>
          </div>
        )}

        {item.status === 'error' && (
          <div className="relative w-full h-full p-3.5 flex flex-col items-center justify-center text-center bg-rose-950/20">
            <button
              type="button"
              onClick={() => onDismissFailed(item.id)}
              title="Remove failed slot (prompt stays marked as failed)"
              aria-label={`Remove failed slot ${item.promptTitle}`}
              className="absolute top-2 right-2 p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900/80 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>

            <AlertTriangle className="w-4 h-4 text-rose-400 mb-1.5 shrink-0" />
            <p className="text-xs font-medium text-rose-200 mb-1">
              Slot Failed
            </p>
            <p className="text-[11px] text-zinc-400 leading-snug line-clamp-2 mb-2">
              {item.errorMessage || 'Image could not be generated.'}
            </p>

            {/* Clickable prompt preview opens Lightbox so user can inspect or edit the blocked prompt */}
            <button
              type="button"
              onClick={() => onOpenLightbox(item.id)}
              title="Inspect or edit this prompt"
              className="w-full max-w-[260px] mb-2.5 px-2.5 py-1.5 rounded-md bg-zinc-950/75 border border-zinc-800/90 hover:border-amber-500/40 text-left transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-medium text-zinc-500 group-hover:text-amber-300 mb-0.5">
                <span>Prompt</span>
                <span className="inline-flex items-center gap-0.5">
                  <Eye className="w-2.5 h-2.5" />
                  <span>Inspect</span>
                </span>
              </div>
              <p className="text-[10px] text-zinc-400 leading-snug line-clamp-2">
                {item.promptText}
              </p>
            </button>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                disabled={!hasFaceRef}
                onClick={() => onRegenerate(item.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-zinc-800 text-zinc-100 hover:bg-zinc-700 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Retry (~{formatUsd(currentUnitCost)})</span>
              </button>
              <button
                type="button"
                disabled={!hasFaceRef}
                onClick={() => onSwapPrompt(item.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-zinc-950 border border-zinc-800 text-zinc-200 hover:border-amber-500/50 disabled:opacity-50 cursor-pointer"
              >
                <Shuffle className="w-3 h-3" />
                <span>Swap Prompt</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer Metadata & Single-Card Regenerate */}
      <div className="px-2.5 py-2 flex items-center justify-between gap-2 border-t border-zinc-800/80">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-zinc-100 truncate">
            {item.promptTitle}
          </div>
          <div className="text-[10px] text-zinc-500 flex items-center gap-1.5 truncate mt-0.5">
            <span className="font-mono tabular-nums">{seqLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{item.bucketName}</span>
          </div>
        </div>

        {item.status === 'done' && (
          <button
            type="button"
            disabled={!hasFaceRef}
            onClick={() => onRegenerate(item.id)}
            title={`Regenerate this frame (~${formatUsd(currentUnitCost)} estimated)`}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-mono tabular-nums text-zinc-400 hover:text-amber-300 hover:bg-zinc-800 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>{formatUsd(currentUnitCost)}</span>
          </button>
        )}
      </div>
    </article>
  );
}
