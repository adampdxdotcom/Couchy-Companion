import type {
  ExportSettings,
  GalleryItem,
  GenerationSettings,
  LoadedSavedSet,
  ReferenceImage,
  SavedSetSummary,
} from '../types/dataset';

export async function listLocalSets(): Promise<SavedSetSummary[]> {
  const res = await fetch('/api/sets');
  const data = (await res.json().catch(() => ({}))) as {
    sets?: SavedSetSummary[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Could not load saved sets.');
  }
  return data.sets ?? [];
}

export async function openLocalSet(slug: string): Promise<LoadedSavedSet> {
  const res = await fetch(`/api/sets/${encodeURIComponent(slug)}`);
  const data = (await res.json().catch(() => ({}))) as LoadedSavedSet & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Could not open saved set.');
  }
  return data;
}

export interface MergeLocalSetResult {
  targetSlug: string;
  sourceSlug: string;
  addedCount: number;
  skippedCount: number;
  totalCount: number;
  sourceDeleted: boolean;
  repointedBatchCount: number;
  loaded: LoadedSavedSet;
}

/** Merges images and captions from sourceSlug into targetSlug and removes sourceSlug. */
export async function mergeLocalSet(
  targetSlug: string,
  sourceSlug: string
): Promise<MergeLocalSetResult> {
  const res = await fetch(`/api/sets/${encodeURIComponent(targetSlug)}/merge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sourceSlug }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<MergeLocalSetResult> & {
    error?: string;
  };
  if (!res.ok || !data.loaded) {
    throw new Error(data.error || 'Could not merge saved sets.');
  }
  return {
    targetSlug: data.targetSlug ?? targetSlug,
    sourceSlug: data.sourceSlug ?? sourceSlug,
    addedCount: data.addedCount ?? 0,
    skippedCount: data.skippedCount ?? 0,
    totalCount: data.totalCount ?? data.loaded.gallery.length,
    sourceDeleted: Boolean(data.sourceDeleted),
    repointedBatchCount: data.repointedBatchCount ?? 0,
    loaded: data.loaded,
  };
}

function compactRefForSave(ref: ReferenceImage | null) {
  if (!ref) return null;
  if (ref.uploadId || ref.setRef) {
    return {
      uploadId: ref.uploadId,
      setRef: ref.setRef,
      mimeType: ref.mimeType,
      fileName: ref.fileName,
      width: ref.width,
      height: ref.height,
    };
  }
  return ref;
}

export interface SaveLocalSetResult {
  slug: string;
  savedCount: number;
  savedAt: string;
  relativePath: string;
  imageUrls: Record<string, string>;
  faceRef: { setRef: { slug: string; fileName: string }; dataUrl: string } | null;
  bodyRef: { setRef: { slug: string; fileName: string }; dataUrl: string } | null;
}

export class SetExistsClientError extends Error {
  readonly code = 'SET_EXISTS';
  readonly slug: string;
  readonly suggestedSlug: string;

  constructor(slug: string, suggestedSlug: string, message?: string) {
    super(message || `A saved set folder named "${slug}" already exists.`);
    this.name = 'SetExistsClientError';
    this.slug = slug;
    this.suggestedSlug = suggestedSlug;
  }
}

export async function saveLocalSet(params: {
  setName: string;
  triggerWord: string;
  previousDraftSlug?: string | null;
  allowOverwrite?: boolean;
  settings: GenerationSettings;
  exportSettings: ExportSettings;
  faceRef: ReferenceImage | null;
  bodyRef: ReferenceImage | null;
  gallery: GalleryItem[];
  failedPromptIds?: string[];
}): Promise<SaveLocalSetResult> {
  const completedGallery = params.gallery.filter(
    (item) => item.status === 'done' && Boolean(item.imageDataUrl)
  );

  const res = await fetch('/api/sets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      setName: params.setName,
      triggerWord: params.triggerWord,
      previousDraftSlug: params.previousDraftSlug || undefined,
      allowOverwrite: params.allowOverwrite,
      settings: params.settings,
      exportSettings: params.exportSettings,
      faceRef: compactRefForSave(params.faceRef),
      bodyRef: compactRefForSave(params.bodyRef),
      gallery: completedGallery,
      failedPromptIds: params.failedPromptIds,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<SaveLocalSetResult> & {
    error?: string;
    code?: string;
    suggestedSlug?: string;
  };

  if (res.status === 409 && data.code === 'SET_EXISTS' && data.slug) {
    throw new SetExistsClientError(
      data.slug,
      data.suggestedSlug || `${data.slug}-2`,
      data.error
    );
  }

  if (!res.ok || !data.slug) {
    throw new Error(
      data.error || `Failed to save set to disk (HTTP ${res.status}).`
    );
  }

  return {
    slug: data.slug,
    savedCount: data.savedCount ?? completedGallery.length,
    savedAt: data.savedAt ?? new Date().toISOString(),
    relativePath: data.relativePath ?? `data/sets/${data.slug}`,
    imageUrls: data.imageUrls ?? {},
    faceRef: data.faceRef ?? null,
    bodyRef: data.bodyRef ?? null,
  };
}

/**
 * Additively exports approved gallery items + captions to the Fizgig training folder.
 */
export async function exportToFizgig(params: {
  triggerWord: string;
  includeCaptions: boolean;
  gallery: GalleryItem[];
}): Promise<{
  slug: string;
  exportedCount: number;
  startIndex: number;
  endIndex: number;
}> {
  const approved = params.gallery
    .filter((item) => item.status === 'done' && item.included && Boolean(item.imageDataUrl))
    .map((item) => ({
      imageDataUrl: item.imageDataUrl,
      captionText: item.captionText,
    }));

  if (approved.length === 0) {
    throw new Error('Select at least one approved image before exporting.');
  }

  const res = await fetch('/api/export/fizgig', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      triggerWord: params.triggerWord,
      includeCaptions: params.includeCaptions,
      items: approved,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    slug?: string;
    exportedCount?: number;
    startIndex?: number;
    endIndex?: number;
    error?: string;
  };

  if (!res.ok || !data.slug) {
    throw new Error(data.error || 'Failed to export to Fizgig training directory.');
  }

  return {
    slug: data.slug,
    exportedCount: data.exportedCount ?? approved.length,
    startIndex: data.startIndex ?? 1,
    endIndex: data.endIndex ?? approved.length,
  };
}
