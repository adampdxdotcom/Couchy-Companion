import type { AspectRatio, NanoBananaModelId, OutputSize } from '../types/dataset';

export interface ModelConfig {
  id: NanoBananaModelId;
  name: string;
  shortName: string;
  description: string;
  supportedSizes: OutputSize[];
  // Easily editable estimated USD rate per generated image by output size.
  pricePerImage: Record<OutputSize, number>;
}

/**
 * Editable Nano Banana model & pricing configuration.
 * Update model IDs or per-image USD estimates here anytime.
 */
export const NANO_BANANA_MODELS: ModelConfig[] = [
  {
    id: 'gemini-3.1-flash-lite-image',
    name: 'Nano Banana Fast',
    shortName: 'Fast (Standard)',
    description: 'Rapid iteration & economical 1K dataset runs.',
    supportedSizes: ['1K'],
    pricePerImage: {
      '1K': 0.025,
      '2K': 0.025,
      '4K': 0.025,
    },
  },
  {
    id: 'gemini-nano-banana-2.1',
    name: 'Nano Banana 2.1',
    shortName: 'NB 2.1 (Balanced)',
    description: 'High identity fidelity with 1K, 2K, and 4K output.',
    supportedSizes: ['1K', '2K', '4K'],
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

export function getModelConfig(modelId: NanoBananaModelId): ModelConfig {
  return (
    NANO_BANANA_MODELS.find((m) => m.id === modelId) ?? NANO_BANANA_MODELS[1]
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
