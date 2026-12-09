import { Clock, Play, Plus, Square } from 'lucide-react';
import { DATASET_MODE_META } from '../config/datasetModes';
import {
  formatUsd,
  getModelConfig,
  getSizeMultiplierLabel,
} from '../config/models';
import type { GenerationSettings } from '../types/dataset';

interface CostEstimateBoxProps {
  settings: GenerationSettings;
  plannedCount: number;
  unitCost: number;
  estimatedTotalCost: number;
  estimatedBatchTotalCost: number;
  hasFaceRef: boolean;
  isGenerating: boolean;
  isSubmittingBatch: boolean;
  hasExistingGallery: boolean;
  onGenerate: (append: boolean) => void;
  onQueueBatch: () => void;
  onCancel: () => void;
}

/**
 * Step 4: Sticky Cost Transparency Box + Live Generate & NB3 50%-off Batch trigger.
 * Once a set/gallery is established, both actions add unused frames instead of replacing.
 */
export function CostEstimateBox({
  settings,
  plannedCount,
  unitCost,
  estimatedTotalCost,
  estimatedBatchTotalCost,
  hasFaceRef,
  isGenerating,
  isSubmittingBatch,
  hasExistingGallery,
  onGenerate,
  onQueueBatch,
  onCancel,
}: CostEstimateBoxProps) {
  const model = getModelConfig(settings.modelId);
  const modeMeta = DATASET_MODE_META[settings.datasetMode];
  const canGenerate =
    hasFaceRef && plannedCount > 0 && !isGenerating && !isSubmittingBatch;

  const primaryLabel = !hasFaceRef
    ? modeMeta.missingRefCta
    : plannedCount === 0
      ? hasExistingGallery
        ? 'All Enabled Prompts Used'
        : 'Select at Least 1 Prompt'
      : hasExistingGallery
        ? `Add ${plannedCount} More ${plannedCount === 1 ? 'Image' : 'Images'}`
        : `Generate Dataset (${plannedCount})`;

  const batchLabel = isSubmittingBatch
    ? 'Queueing Batch...'
    : hasExistingGallery
      ? `Queue ${plannedCount} More as Batch · ~${formatUsd(estimatedBatchTotalCost)} · 50% off`
      : `Queue Batch (${plannedCount}) · ~${formatUsd(estimatedBatchTotalCost)} · 50% off`;

  return (
    <div className="p-4 bg-zinc-900 border-t border-zinc-800/80 space-y-3 shrink-0">
      {/* Transparent Cost Math */}
      <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 space-y-1.5">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span className="truncate">
            {model.name} · {settings.imageSize} (
            {getSizeMultiplierLabel(settings.modelId, settings.imageSize)})
          </span>
          <span className="font-mono tabular-nums text-zinc-200 shrink-0">
            {formatUsd(unitCost)}/img
          </span>
        </div>

        <div className="flex items-baseline justify-between gap-2 pt-1.5 border-t border-zinc-800/80">
          <span className="text-xs font-mono tabular-nums text-zinc-400">
            {plannedCount} {plannedCount === 1 ? 'image' : 'images'} ×{' '}
            {formatUsd(unitCost)}
          </span>
          <span className="text-sm font-semibold font-mono tabular-nums text-amber-300">
            ~{formatUsd(estimatedTotalCost)} est.
          </span>
        </div>

        <p className="text-[11px] text-zinc-500 leading-snug">
          Padded all-in estimate.{' '}
          {hasExistingGallery
            ? 'Adds only unused prompts to this set.'
            : model.supportsBatch
              ? 'Use Batch below for 50% off async background runs.'
              : 'Each image runs as an isolated API request.'}
        </p>
      </div>

      {/* Primary Actions */}
      {isGenerating ? (
        <button
          type="button"
          onClick={onCancel}
          className="w-full py-2 px-4 rounded-lg text-xs font-medium bg-rose-500/10 border border-rose-500/30 text-rose-200 hover:bg-rose-500/20 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Square className="w-3.5 h-3.5 fill-current" />
          <span>Cancel Remaining</span>
        </button>
      ) : (
        <div className="space-y-2">
          <button
            type="button"
            disabled={!canGenerate}
            onClick={() => onGenerate(hasExistingGallery)}
            className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {hasExistingGallery ? (
              <Plus className="w-4 h-4 stroke-[2.5]" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            <span>{primaryLabel}</span>
          </button>

          {/* Async 50%-off Batch API trigger — visible only for Nano Banana 3 */}
          {model.supportsBatch && (
            <button
              type="button"
              disabled={!canGenerate}
              onClick={onQueueBatch}
              title={
                hasExistingGallery
                  ? 'Submit unused prompts to Gemini Batch API for 50% off and merge results into this set'
                  : 'Submit to Gemini Batch API for 50% off (async turnaround: minutes to 24h)'
              }
              className="w-full py-2 px-3 rounded-lg text-xs font-medium bg-amber-500/10 border border-amber-500/40 text-amber-200 hover:bg-amber-500/15 hover:border-amber-400/60 disabled:opacity-45 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono tabular-nums">{batchLabel}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
