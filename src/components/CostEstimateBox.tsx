import { Play, Square } from 'lucide-react';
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
  hasFaceRef: boolean;
  isGenerating: boolean;
  hasExistingGallery: boolean;
  onGenerate: (append: boolean) => void;
  onCancel: () => void;
}

/**
 * Step 4: Sticky Cost Transparency Box + Generate Dataset trigger.
 */
export function CostEstimateBox({
  settings,
  plannedCount,
  unitCost,
  estimatedTotalCost,
  hasFaceRef,
  isGenerating,
  hasExistingGallery,
  onGenerate,
  onCancel,
}: CostEstimateBoxProps) {
  const model = getModelConfig(settings.modelId);
  const modeMeta = DATASET_MODE_META[settings.datasetMode];
  const canGenerate = hasFaceRef && plannedCount > 0 && !isGenerating;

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
          Estimate based on configured model rates. Each image runs as an
          isolated API request.
        </p>
      </div>

      {/* Primary Action */}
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
            onClick={() => onGenerate(false)}
            className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>
              {!hasFaceRef
                ? modeMeta.missingRefCta
                : plannedCount === 0
                  ? 'Select at Least 1 Prompt'
                  : hasExistingGallery
                    ? `Generate New Batch (${plannedCount})`
                    : `Generate Dataset (${plannedCount})`}
            </span>
          </button>

          {hasExistingGallery && canGenerate && (
            <button
              type="button"
              onClick={() => onGenerate(true)}
              className="w-full py-1.5 px-3 rounded-lg text-xs font-medium bg-zinc-950 border border-zinc-800 text-zinc-200 hover:border-zinc-700 transition-colors cursor-pointer"
            >
              Add {plannedCount} More to Current Gallery
            </button>
          )}
        </div>
      )}
    </div>
  );
}
