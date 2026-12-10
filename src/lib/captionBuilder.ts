import type {
  GenerationSettings,
  PromptBucket,
  PromptItem,
  SampledPromptTask,
  SamplingMode,
} from '../types/dataset';

/**
 * Generates a clean LoRA training caption without internal identity-anchoring
 * meta-instructions (e.g. never mentions "reference photo" or "keep same face").
 */
export function buildTrainingCaption(
  promptText: string,
  settings: GenerationSettings,
  triggerWord: string
): string {
  const segments: string[] = [];
  const trimmedTrigger = triggerWord.trim();
  if (trimmedTrigger) {
    segments.push(trimmedTrigger);
  }

  if (settings.datasetMode === 'object') {
    if (settings.customSubject.trim()) {
      segments.push(settings.customSubject.trim());
    }
  } else if (settings.subjectMode === 'female') {
    segments.push('woman');
  } else if (settings.subjectMode === 'male') {
    segments.push('man');
  } else if (settings.subjectMode === 'custom' && settings.customSubject.trim()) {
    segments.push(settings.customSubject.trim());
  }

  const cleanedPrompt = promptText.trim().replace(/\.+$/, '');
  if (cleanedPrompt) {
    segments.push(cleanedPrompt);
  }

  const cleanedModifier = (settings.promptModifier || '').trim().replace(/\.+$/, '');
  if (cleanedModifier) {
    segments.push(cleanedModifier);
  }

  if (settings.forceNeutralBackground) {
    segments.push('neutral colored studio background');
  }

  if (settings.styleMode === 'photorealistic') {
    segments.push('photorealistic photography');
  } else if (settings.styleMode === 'cartoon') {
    segments.push('cartoon illustration style');
  }

  return segments.join(', ');
}

/**
 * Prepends trigger word to an existing caption if not already present at export time.
 */
export function formatExportCaption(captionText: string, triggerWord: string): string {
  const cleanCaption = captionText.trim();
  const cleanTrigger = triggerWord.trim();
  if (!cleanTrigger) return cleanCaption;
  if (cleanCaption.toLowerCase().startsWith(cleanTrigger.toLowerCase())) {
    return cleanCaption;
  }
  return cleanCaption ? `${cleanTrigger}, ${cleanCaption}` : cleanTrigger;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Computes total planned image count for live cost estimation.
 * When excludePromptIds is provided, counts only remaining unused prompts.
 */
export function getPlannedImageCount(
  buckets: PromptBucket[],
  samplingMode: SamplingMode,
  totalTargetCount: number,
  excludePromptIds?: Set<string>
): number {
  const isAvailable = (p: PromptItem) =>
    p.enabled && !(excludePromptIds && excludePromptIds.has(p.id));

  if (samplingMode === 'manual') {
    return buckets.reduce(
      (sum, bucket) =>
        sum + bucket.prompts.filter((p) => isAvailable(p) && p.pinned).length,
      0
    );
  }

  if (samplingMode === 'total') {
    const totalAvailable = buckets.reduce(
      (sum, bucket) => sum + bucket.prompts.filter(isAvailable).length,
      0
    );
    return Math.min(Math.max(0, totalTargetCount), totalAvailable);
  }

  return buckets.reduce((sum, bucket) => {
    const availableCount = bucket.prompts.filter(isAvailable).length;
    return sum + Math.min(Math.max(0, bucket.count), availableCount);
  }, 0);
}

/**
 * Builds an ordered list of unique prompts according to the active sampling mode.
 * Never returns duplicate prompts within a batch or any ID in excludePromptIds.
 */
export function buildSamplingPlan(
  buckets: PromptBucket[],
  samplingMode: SamplingMode,
  totalTargetCount: number,
  excludePromptIds?: Set<string>
): SampledPromptTask[] {
  const isAvailable = (p: PromptItem) =>
    p.enabled && !(excludePromptIds && excludePromptIds.has(p.id));

  if (samplingMode === 'manual') {
    const selected: SampledPromptTask[] = [];
    for (const bucket of buckets) {
      for (const prompt of bucket.prompts) {
        if (isAvailable(prompt) && prompt.pinned) {
          selected.push({
            bucketId: bucket.id,
            bucketName: bucket.name,
            prompt,
          });
        }
      }
    }
    return selected;
  }

  if (samplingMode === 'total') {
    // Distribute target count proportionally across buckets that have available prompts.
    const pools = buckets
      .map((bucket) => ({
        bucket,
        available: shuffleArray(bucket.prompts.filter(isAvailable)),
      }))
      .filter((entry) => entry.available.length > 0);

    const tasks: SampledPromptTask[] = [];
    let remaining = Math.max(0, totalTargetCount);

    while (remaining > 0) {
      let pickedInRound = false;
      for (const pool of pools) {
        if (remaining <= 0) break;
        const nextPrompt = pool.available.shift();
        if (nextPrompt) {
          tasks.push({
            bucketId: pool.bucket.id,
            bucketName: pool.bucket.name,
            prompt: nextPrompt,
          });
          remaining--;
          pickedInRound = true;
        }
      }
      if (!pickedInRound) break;
    }
    return tasks;
  }

  // Default: per-bucket counts, prioritizing pinned prompts first, then random fill without duplicates.
  const tasks: SampledPromptTask[] = [];
  for (const bucket of buckets) {
    const available = bucket.prompts.filter(isAvailable);
    const target = Math.min(Math.max(0, bucket.count), available.length);
    if (target === 0) continue;

    const pinned = available.filter((p) => p.pinned);
    const unpinned = shuffleArray(available.filter((p) => !p.pinned));
    const chosen = [...pinned, ...unpinned].slice(0, target);

    for (const prompt of chosen) {
      tasks.push({
        bucketId: bucket.id,
        bucketName: bucket.name,
        prompt,
      });
    }
  }

  return tasks;
}

/**
 * Picks an unused enabled prompt from the same bucket (or another enabled bucket).
 * Returns null when every enabled prompt has already been used or failed.
 */
export function findSwapPrompt(
  buckets: PromptBucket[],
  preferredBucketId: string,
  excludedPromptIds: Set<string>
): { bucketId: string; bucketName: string; prompt: PromptItem } | null {
  const preferredBucket = buckets.find((b) => b.id === preferredBucketId);
  if (preferredBucket) {
    const candidates = shuffleArray(
      preferredBucket.prompts.filter(
        (p) => p.enabled && !excludedPromptIds.has(p.id)
      )
    );
    if (candidates[0]) {
      return {
        bucketId: preferredBucket.id,
        bucketName: preferredBucket.name,
        prompt: candidates[0],
      };
    }
  }

  for (const bucket of buckets) {
    if (bucket.id === preferredBucketId) continue;
    const candidates = shuffleArray(
      bucket.prompts.filter((p) => p.enabled && !excludedPromptIds.has(p.id))
    );
    if (candidates[0]) {
      return {
        bucketId: bucket.id,
        bucketName: bucket.name,
        prompt: candidates[0],
      };
    }
  }

  return null;
}

export interface FailedSlotSwapAssignment {
  itemId: string;
  bucketId: string;
  bucketName: string;
  prompt: PromptItem;
}

/**
 * Programmatically assigns a distinct, unused prompt to each failed slot without
 * ever reusing prompts already in the gallery or previously failed prompts.
 */
export function planSwapsForFailedSlots(
  buckets: PromptBucket[],
  failedSlots: Array<{ id: string; bucketId: string }>,
  excludedPromptIds: Set<string>
): { assignments: FailedSlotSwapAssignment[]; exhaustedCount: number } {
  const taken = new Set(excludedPromptIds);
  const assignments: FailedSlotSwapAssignment[] = [];
  let exhaustedCount = 0;

  for (const slot of failedSlots) {
    const next = findSwapPrompt(buckets, slot.bucketId, taken);
    if (!next) {
      exhaustedCount += 1;
      continue;
    }
    taken.add(next.prompt.id);
    assignments.push({
      itemId: slot.id,
      bucketId: next.bucketId,
      bucketName: next.bucketName,
      prompt: next.prompt,
    });
  }

  return { assignments, exhaustedCount };
}
