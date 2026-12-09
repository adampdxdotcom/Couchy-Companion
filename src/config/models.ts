import type {
  AspectRatio,
  NanoBananaModelId,
  OutputSize,
} from '../types/dataset';

export interface ModelConfig {
  id: NanoBananaModelId;
  name: string;
  shortName: string;
  description: string;
  supportedSizes: OutputSize[];
  supportsBatch: boolean;
  // Editable estimated all-in USD rate per generated image by output size.
  pricePerImage: Record<OutputSize, number>;
  // Optional 50% off Batch API USD rate per image (Nano Banana 3).
  batchPricePerImage?: Record<OutputSize, number>;
}

/**
 * Editable Nano Banana model & pricing configuration.
 * Nano Banana 3 rates use padded all-in estimates (base image + input/thinking tokens).
 */
export const NANO_BANANA_MODELS: ModelConfig[] = [
  {
    id: 'gemini-nano-banana-3',
    name: 'Nano Banana 3',
    shortName: 'NB 3 (Recommended)',
    description: 'Latest fidelity, 1K–4K output, and 50% off Batch mode.',
    supportedSizes: ['1K', '2K', '4K'],
    supportsBatch: true,
    pricePerImage: {
      '1K': 0.04,
      '2K': 0.06,
      '4K': 0.12,
    },
    batchPricePerImage: {
      '1K': 0.02,
      '2K': 0.03,
      '4K': 0.06,
    },
  },
  {
    id: 'gemini-nano-banana-2.1',
    name: 'Nano Banana 2.1',
    shortName: 'NB 2.1 (Classic)',
    description: 'Proven identity fidelity with 1K, 2K, and 4K output.',
    supportedSizes: ['1K', '2K', '4K'],
    supportsBatch: false,
    pricePerImage: {
      '1K': 0.04,
      '2K': 0.08,
      '4K': 0.14,
    },
  },
  {
    id: 'gemini-3-pro-image',
    name: 'Nano Banana Pro',
    shortName: 'Pro (Studio)',
    description: 'Maximum facial precision and lighting nuance up to 4K.',
    supportedSizes: ['1K', '2K', '4K'],
    supportsBatch: false,
    pricePerImage: {
      '1K': 0.06,
      '2K': 0.12,
      '4K': 0.22,
    },
  },
];

export const OUTPUT_SIZE_OPTIONS: Array<{
  value: OutputSize;
  label: string;
  hint: string;
}> = [
  { value: '1K', label: '1K', hint: '1x Standard' },
  { value: '2K', label: '2K', hint: 'High Detail' },
  { value: '4K', label: '4K', hint: 'Ultra Master' },
];

export const ASPECT_RATIO_OPTIONS: Array<{
  value: AspectRatio;
  label: string;
  hint: string;
}> = [
  { value: '1:1', label: '1:1', hint: 'Square' },
  { value: '3:4', label: '3:4', hint: 'Portrait' },
  { value: '4:3', label: '4:3', hint: 'Landscape' },
  { value: '9:16', label: '9:16', hint: 'Vertical' },
  { value: '16:9', label: '16:9', hint: 'Wide' },
];

// Gracefully migrate legacy/removed model IDs (e.g. Fast) to Nano Banana 3.
export function normalizeModelId(raw: unknown): NanoBananaModelId {
  if (
    raw === 'gemini-nano-banana-3' ||
    raw === 'gemini-nano-banana-2.1' ||
    raw === 'gemini-3-pro-image'
  ) {
    return raw;
  }
  return 'gemini-nano-banana-3';
}

export function getModelConfig(modelId: NanoBananaModelId): ModelConfig {
  return (
    NANO_BANANA_MODELS.find((m) => m.id === modelId) ?? NANO_BANANA_MODELS[0]
  );
}

export function getEffectiveSize(
  modelId: NanoBananaModelId,
  requestedSize: OutputSize
): OutputSize {
  const model = getModelConfig(modelId);
  return model.supportedSizes.includes(requestedSize) ? requestedSize : '1K';
}

export function getUnitCost(
  modelId: NanoBananaModelId,
  requestedSize: OutputSize
): number {
  const model = getModelConfig(modelId);
  const size = getEffectiveSize(modelId, requestedSize);
  return model.pricePerImage[size];
}

export function getBatchUnitCost(
  modelId: NanoBananaModelId,
  requestedSize: OutputSize
): number {
  const model = getModelConfig(modelId);
  const size = getEffectiveSize(modelId, requestedSize);
  if (model.batchPricePerImage) {
    return model.batchPricePerImage[size];
  }
  return model.pricePerImage[size] * 0.5;
}

export function getSizeMultiplierLabel(
  modelId: NanoBananaModelId,
  size: OutputSize
): string {
  const model = getModelConfig(modelId);
  const base = model.pricePerImage['1K'];
  const current = model.pricePerImage[size];
  if (size === '1K' || base <= 0) return '1x standard';
  const ratio = current / base;
  return `${ratio.toFixed(ratio % 1 === 0 ? 0 : 1)}x rate`;
}

export function formatUsd(amount: number): string {
  if (amount > 0 && amount < 0.01) {
    return `$${amount.toFixed(3)}`;
  }
  return `$${amount.toFixed(2)}`;
}
