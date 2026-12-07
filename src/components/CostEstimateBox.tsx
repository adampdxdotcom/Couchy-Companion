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
    <div className="p-4 bg-[#121419] border-t border-[#262932] space-y-3 shrink-0">
      {/* Transparent Cost Math */}
      <div className="p-3 rounded-lg bg-[#0D0E11] border border-[#262932] space-y-1.5">
        <div className="flex items-center justify-between text-xs text-[#9CA3B2]">
          <span className="truncate">
            {model.name} · {settings.imageSize} ({getSizeMultiplierLabel(settings.modelId, settings.imageSize)})
          </span>
          <span className="font-mono tabular-nums text-[#D5D9E2] shrink-0">
            {formatUsd(unitCost)}/img
          </span>
        </div>

        <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-[#1F222B]">
          <span className="text-xs font-mono tabular-nums text-[#A1A7B5]">
            {plannedCount} {plannedCount === 1 ? 'image' : 'images'} ×{' '}
            {formatUsd(unitCost)}
          </span>
          <span className="text-sm font-semibold font-mono tabular-nums text-[#F6D38B]">
            ~{formatUsd(estimatedTotalCost)} est.
          </span>
        </div>

        <p className="text-[11px] text-[#6E7585] leading-snug">
          Estimate based on configured model rates. Each image runs as an isolated API request.
        </p>
      </div>

      {/* Primary Action */}
      {isGenerating ? (
        <button
          type="button"
          onClick={onCancel}
          className="w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-[#2B1A1D] border border-[#7F2931] text-[#FCA5A5] hover:bg-[#3A2025] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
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
            className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold bg-[#E5A93B] text-[#0D0E11] hover:bg-[#F0B94D] disabled:opacity-40 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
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
              className="w-full py-1.5 px-3 rounded-md text-xs font-medium bg-[#181B22] border border-[#2B2F3A] text-[#D5D9E2] hover:border-[#464D5E] transition-colors cursor-pointer"
            >
              Add {plannedCount} More to Current Gallery
            </button>
          )}
        </div>
      )}
    </div>
  );
}
