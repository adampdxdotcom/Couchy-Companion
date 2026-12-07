import type { DatasetMode, PromptBucket } from '../types/dataset';
import { BODY_POSE_PROMPTS } from './prompts/bodyPoses';
import { CANDID_MOVEMENT_PROMPTS } from './prompts/candidMovement';
import { HEADSHOT_PROMPTS } from './prompts/headshots';
import { LIGHTING_PROMPTS } from './prompts/lighting';
import { OBJECT_STARTER_BUCKETS } from './prompts/objectPrompts';
import { OUTFIT_STARTER_BUCKETS } from './prompts/outfitPrompts';

export const STARTER_PROMPTS_VERSION = 3;

/**
 * 100-prompt modular starter library for Character LoRA training (4 buckets × 25, default count 5 each).
 */
export const STARTER_PROMPT_BUCKETS: PromptBucket[] = [
  {
    id: 'headshots-expressions',
    name: 'Headshots & Expressions',
    description: 'Close-ups and varied facial expressions for core likeness.',
    count: 5,
    prompts: HEADSHOT_PROMPTS,
  },
  {
    id: 'body-poses',
    name: 'Body & Poses',
    description: 'Medium, three-quarter, and full-body stances for proportions.',
    count: 5,
    prompts: BODY_POSE_PROMPTS,
  },
  {
    id: 'candid-movement',
    name: 'Candid Movement',
    description: 'Natural motion and everyday unposed activity for realism.',
    count: 5,
    prompts: CANDID_MOVEMENT_PROMPTS,
  },
  {
    id: 'lighting',
    name: 'Lighting',
    description: 'Diverse natural, studio, and colored gel lighting setups.',
    count: 5,
    prompts: LIGHTING_PROMPTS,
  },
];

export const STARTER_BUCKETS_BY_MODE: Record<DatasetMode, PromptBucket[]> = {
  character: STARTER_PROMPT_BUCKETS,
  outfit: OUTFIT_STARTER_BUCKETS,
  object: OBJECT_STARTER_BUCKETS,
};

export function getStarterBuckets(mode: DatasetMode): PromptBucket[] {
  return STARTER_BUCKETS_BY_MODE[mode] ?? STARTER_PROMPT_BUCKETS;
}
