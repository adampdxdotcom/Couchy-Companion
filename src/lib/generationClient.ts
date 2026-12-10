import { getEffectiveSize } from '../config/models';
import type { GenerationSettings, ReferenceImage } from '../types/dataset';

/**
 * Executes a single isolated image generation call anchored to the original reference(s).
 */
export async function requestSingleImage(
  promptText: string,
  settings: GenerationSettings,
  faceRef: ReferenceImage,
  bodyRef: ReferenceImage | null,
  signal?: AbortSignal
): Promise<string> {
  const response = await fetch('/api/generate-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      datasetMode: settings.datasetMode,
      modelId: settings.modelId,
      imageSize: getEffectiveSize(settings.modelId, settings.imageSize),
      aspectRatio: settings.aspectRatio,
      promptText,
      subjectMode: settings.subjectMode,
      customSubject: settings.customSubject,
      outfitKeepSameModel: settings.outfitKeepSameModel,
      styleMode: settings.styleMode,
      forceNeutralBackground: settings.forceNeutralBackground,
      promptModifier: settings.promptModifier,
      faceRefId: faceRef.uploadId,
      bodyRefId: bodyRef?.uploadId ?? null,
      faceSetRef: faceRef.setRef ?? null,
      bodySetRef: bodyRef?.setRef ?? null,
      faceRef:
        faceRef.uploadId || faceRef.setRef
          ? undefined
          : faceRef.base64
            ? { base64: faceRef.base64, mimeType: faceRef.mimeType }
            : undefined,
      bodyRef:
        bodyRef && !bodyRef.uploadId && !bodyRef.setRef && bodyRef.base64
          ? { base64: bodyRef.base64, mimeType: bodyRef.mimeType }
          : null,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    imageDataUrl?: string;
    error?: string;
  };

  if (!response.ok || !payload.imageDataUrl) {
    throw new Error(payload.error || `Request failed (${response.status}).`);
  }

  return payload.imageDataUrl;
}

/**
 * Runs tasks with a bounded number of concurrent workers, honoring cancellation.
 */
export async function runConcurrentQueue<T>(
  items: T[],
  concurrency: number,
  isCancelled: () => boolean,
  taskFn: (item: T) => Promise<void>
): Promise<void> {
  let cursor = 0;

  const worker = async () => {
    while (cursor < items.length) {
      if (isCancelled()) break;
      const current = items[cursor];
      cursor += 1;
      await taskFn(current);
    }
  };

  const count = Math.min(Math.max(1, concurrency), items.length);
  await Promise.all(Array.from({ length: count }, () => worker()));
}
