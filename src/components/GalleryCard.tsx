import {
  AlertTriangle,
  Check,
  Expand,
  Loader2,
  RefreshCw,
  Shuffle,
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
}: GalleryCardProps) {
  const aspectClass = getAspectClass(item.aspectRatio);
  const seqLabel = String(item.slotNumber).padStart(3, '0');

  return (
    <article
      className={`rounded-lg overflow-hidden bg-[#15171C] border transition-colors flex flex-col ${
        item.status === 'done' && !item.included
          ? 'border-[#232630] opacity-55'
          : item.status === 'error'
            ? 'border-[#5B252B]'
            : 'border-[#262932] hover:border-[#3A404F]'
      }`}
    >
      {/* Visual Frame */}
      <div className={`relative w-full bg-[#0D0E11] overflow-hidden ${aspectClass}`}>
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
                <span className="opacity-0 group-hover:opacity-100 transition-opacity p-2 rounded-md bg-black/70 text-white">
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
                  ? 'bg-[#E5A93B] border-[#E5A93B] text-[#0D0E11]'
                  : 'bg-black/70 border-[#525866] text-transparent hover:border-[#E5E7EB]'
              }`}
            >
              <Check className="w-4 h-4 stroke-[3]" />
            </button>
          </>
        )}

        {(item.status === 'queued' || item.status === 'generating') && (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
            {item.status === 'generating' ? (
              <Loader2 className="w-6 h-6 text-[#E5A93B] animate-spin mb-2" />
            ) : (
              <div className="w-6 h-6 rounded-full border border-[#2F3441] mb-2" />
            )}
            <span className="text-xs font-medium text-[#D5D9E2]">
              {item.status === 'generating' ? 'Generating frame...' : 'Queued'}
            </span>
            <span className="text-[11px] text-[#7D8494] mt-1 line-clamp-2">
              {item.promptTitle}
            </span>
          </div>
        )}

        {item.status === 'error' && (
          <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center bg-[#181215]">
            <AlertTriangle className="w-5 h-5 text-[#F87171] mb-2 shrink-0" />
            <p className="text-xs font-medium text-[#FCA5A5] mb-1">
              Slot Failed
            </p>
            <p className="text-[11px] text-[#A89AA0] leading-snug line-clamp-4 mb-3">
              {item.errorMessage || 'Image could not be generated.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                disabled={!hasFaceRef}
                onClick={() => onRegenerate(item.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-[#252934] text-[#F3F4F6] hover:bg-[#323746] disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Retry (~{formatUsd(currentUnitCost)})</span>
              </button>
              <button
                type="button"
                disabled={!hasFaceRef}
                onClick={() => onSwapPrompt(item.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-[#1C1F26] border border-[#323746] text-[#D5D9E2] hover:border-[#E5A93B] disabled:opacity-40 cursor-pointer"
              >
                <Shuffle className="w-3 h-3" />
                <span>Swap Prompt</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer Metadata & Single-Card Regenerate */}
      <div className="px-3 py-2.5 flex items-center justify-between gap-2 border-t border-[#20232C]">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-[#E5E7EB] truncate">
            {item.promptTitle}
          </div>
          {/* Quiet unboxed metadata with typographic separator */}
          <div className="text-[11px] text-[#7D8494] flex items-center gap-1.5 truncate">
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
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono tabular-nums text-[#A1A7B5] hover:text-[#F6D38B] hover:bg-[#1E212A] disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>{formatUsd(currentUnitCost)}</span>
          </button>
        )}
      </div>
    </article>
  );
}
