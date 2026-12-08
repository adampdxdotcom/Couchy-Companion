import { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { formatUsd } from '../config/models';
import { formatExportCaption } from '../lib/captionBuilder';
import type { GalleryItem } from '../types/dataset';

interface LightboxModalProps {
  item: GalleryItem | null;
  hasPrev: boolean;
  hasNext: boolean;
  triggerWord: string;
  currentUnitCost: number;
  hasFaceRef: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleInclude: (id: string) => void;
  onCaptionChange: (id: string, captionText: string) => void;
  onRegenerateWithPrompt: (id: string, promptText: string) => void;
}

/**
 * Fullscreen darkroom inspection modal: full image view, editable .txt caption,
 * and quick prompt tweak + single-image regenerate showing estimated cost.
 */
export function LightboxModal({
  item,
  hasPrev,
  hasNext,
  triggerWord,
  currentUnitCost,
  hasFaceRef,
  onClose,
  onPrev,
  onNext,
  onToggleInclude,
  onCaptionChange,
  onRegenerateWithPrompt,
}: LightboxModalProps) {
  const [draftPrompt, setDraftPrompt] = useState('');

  useEffect(() => {
    if (item) {
      setDraftPrompt(item.promptText);
    }
  }, [item?.id, item?.promptText]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target?.tagName === 'TEXTAREA' || target?.tagName === 'INPUT';
      if (e.key === 'Escape') {
        onClose();
      } else if (!inField && e.key === 'ArrowLeft' && hasPrev) {
        onPrev();
      } else if (!inField && e.key === 'ArrowRight' && hasNext) {
        onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, hasPrev, hasNext, onClose, onPrev, onNext]);

  if (!item) return null;

  const isBusy = item.status === 'generating' || item.status === 'queued';
  const exportPreview = formatExportCaption(item.captionText, triggerWord);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-6xl max-h-[92vh] bg-zinc-950/98 backdrop-blur-2xl border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col lg:flex-row">
        {/* Left: High-Res Darkroom Image Stage */}
        <div className="relative flex-1 bg-zinc-950 flex items-center justify-center min-h-[320px] p-4 overflow-hidden">
          {isBusy ? (
            <div className="flex flex-col items-center gap-3 text-zinc-200">
              <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
              <span className="text-sm font-medium">
                Regenerating frame from original reference...
              </span>
            </div>
          ) : item.imageDataUrl ? (
            <img
              src={item.imageDataUrl}
              alt={item.promptTitle}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[82vh] object-contain rounded-lg"
            />
          ) : (
            <div className="text-sm text-rose-400">
              {item.errorMessage || 'Image unavailable'}
            </div>
          )}

          {hasPrev && (
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-zinc-950/85 border border-zinc-800 text-zinc-200 hover:border-amber-500/60 hover:text-zinc-100 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {hasNext && (
            <button
              type="button"
              onClick={onNext}
              aria-label="Next image"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-zinc-950/85 border border-zinc-800 text-zinc-200 hover:border-amber-500/60 hover:text-zinc-100 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Right: Inspector Panel */}
        <aside className="w-full lg:w-[380px] bg-zinc-900 border-t lg:border-t-0 lg:border-l border-zinc-800/80 flex flex-col shrink-0 max-h-[92vh]">
          {/* Header */}
          <div className="px-5 py-4 border-b border-zinc-800/80 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-display font-semibold text-zinc-100 truncate">
                {item.promptTitle}
              </h3>
              <div className="text-xs text-zinc-400 mt-0.5 flex items-center gap-1.5">
                <span>{item.bucketName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{item.imageSize}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{item.aspectRatio}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close inspector"
              className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Include in Dataset Toggle */}
            {item.status === 'done' && (
              <button
                type="button"
                onClick={() => onToggleInclude(item.id)}
                className={`w-full px-3.5 py-2.5 rounded-lg border flex items-center justify-between text-xs font-medium transition-colors cursor-pointer ${
                  item.included
                    ? 'bg-amber-500/10 border-amber-500/50 text-amber-200'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <span>
                  {item.included
                    ? 'Included in Training Export'
                    : 'Excluded from Training Export'}
                </span>
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center ${
                    item.included
                      ? 'bg-amber-500 text-zinc-950'
                      : 'border border-zinc-600'
                  }`}
                >
                  {item.included && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
              </button>
            )}

            {/* Prompt Editor & Single-Image Regenerate */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Generation Prompt
                </label>
                <span className="text-[11px] text-zinc-500">
                  Tweak & regenerate slot
                </span>
              </div>
              <textarea
                rows={4}
                value={draftPrompt}
                onChange={(e) => setDraftPrompt(e.target.value)}
                className="w-full text-xs leading-relaxed text-zinc-100 bg-zinc-950 border border-zinc-800 rounded-lg p-3 focus:outline-none focus:border-amber-500/60 resize-none"
              />
              <button
                type="button"
                disabled={isBusy || !hasFaceRef || !draftPrompt.trim()}
                onClick={() => onRegenerateWithPrompt(item.id, draftPrompt)}
                className="w-full py-2 px-3 rounded-lg text-xs font-medium bg-zinc-950 border border-zinc-800 text-zinc-200 hover:border-amber-500/50 hover:text-amber-200 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                <span className="font-mono tabular-nums">
                  {isBusy
                    ? 'Regenerating...'
                    : `Regenerate Frame (~${formatUsd(currentUnitCost)} est.)`}
                </span>
              </button>
            </div>

            {/* Editable Training Caption (.txt) */}
            <div className="space-y-2 pt-4 border-t border-zinc-800/80">
              <div className="flex items-baseline justify-between">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Training Caption (.txt)
                </label>
                <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                  {String(item.slotNumber).padStart(3, '0')}.txt
                </span>
              </div>
              <textarea
                rows={4}
                value={item.captionText}
                onChange={(e) => onCaptionChange(item.id, e.target.value)}
                className="w-full text-xs leading-relaxed font-mono text-zinc-200 bg-zinc-950 border border-zinc-800 rounded-lg p-3 focus:outline-none focus:border-amber-500/60 resize-none"
              />
              {triggerWord.trim() && (
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                    Export preview with trigger word
                  </div>
                  <p className="text-[11px] font-mono text-zinc-300 leading-relaxed break-words">
                    {exportPreview}
                  </p>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
