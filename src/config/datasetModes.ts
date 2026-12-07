import type { DatasetMode } from '../types/dataset';

export interface DatasetModeMeta {
  id: DatasetMode;
  label: string;
  shortDesc: string;
  uploadHeading: string;
  primaryLabel: string;
  primaryHint: string;
  secondaryLabel: string;
  secondaryHint: string;
  missingRefCta: string;
  emptyHeading: string;
  emptySubtitle: string;
  anchorCardDesc: string;
}

/**
 * UI labels and hints for Character, Outfit, and Object LoRA dataset modes.
 */
export const DATASET_MODE_META: Record<DatasetMode, DatasetModeMeta> = {
  character: {
    id: 'character',
    label: 'Character',
    shortDesc: 'Consistent facial identity & physique across scenes',
    uploadHeading: '1. Reference Character',
    primaryLabel: 'Face Reference',
    primaryHint: 'Clear close-up headshot',
    secondaryLabel: 'Body Reference',
    secondaryHint: 'Full-body proportions',
    missingRefCta: 'Upload Face Reference First',
    emptyHeading: 'Character Training Dataset Light-Table',
    emptySubtitle:
      'Upload a face reference on the left, tune your Nano Banana model and prompt buckets, and inspect frames live as they arrive.',
    anchorCardDesc:
      'Every shot sends your original Face & optional Body reference directly to prevent drift.',
  },
  outfit: {
    id: 'outfit',
    label: 'Outfit',
    shortDesc: 'Consistent clothing across varied poses, angles & wearers',
    uploadHeading: '1. Reference Outfit',
    primaryLabel: 'Outfit Reference',
    primaryHint: 'Clear full garment view',
    secondaryLabel: 'Back / Detail Ref',
    secondaryHint: 'Rear view or fabric detail',
    missingRefCta: 'Upload Outfit Reference First',
    emptyHeading: 'Outfit Training Dataset Light-Table',
    emptySubtitle:
      'Upload a clear outfit reference on the left to capture angles, fabric drape, and lighting across varied wearers or a locked model.',
    anchorCardDesc:
      'Every shot anchors garment cut, print, and material directly to your original outfit reference.',
  },
  object: {
    id: 'object',
    label: 'Object',
    shortDesc: 'Consistent prop/product geometry, materials & scale',
    uploadHeading: '1. Reference Object',
    primaryLabel: 'Object Reference',
    primaryHint: 'Clear hero view of item',
    secondaryLabel: 'Angle / Detail Ref',
    secondaryHint: 'Side, back, or closeup',
    missingRefCta: 'Upload Object Reference First',
    emptyHeading: 'Object Training Dataset Light-Table',
    emptySubtitle:
      'Upload an object reference on the left to generate studio turnarounds, macro material close-ups, in-use scale shots, and lighting variations.',
    anchorCardDesc:
      'Every shot anchors exact geometry, markings, and material finish directly to your object reference.',
  },
};

export const DATASET_MODE_LIST: DatasetModeMeta[] = [
  DATASET_MODE_META.character,
  DATASET_MODE_META.outfit,
  DATASET_MODE_META.object,
];
