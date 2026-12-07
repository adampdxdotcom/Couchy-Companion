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

export async function saveLocalSet(params: {
  setName: string;
  triggerWord: string;
  settings: GenerationSettings;
  exportSettings: ExportSettings;
  faceRef: ReferenceImage | null;
  bodyRef: ReferenceImage | null;
  gallery: GalleryItem[];
}): Promise<{ slug: string; savedCount: number; savedAt: string; relativePath: string }> {
  const completedGallery = params.gallery.filter(
    (item) => item.status === 'done' && Boolean(item.imageDataUrl)
  );

  const res = await fetch('/api/sets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      setName: params.setName,
      triggerWord: params.triggerWord,
      settings: params.settings,
      exportSettings: params.exportSettings,
      faceRef: params.faceRef,
      bodyRef: params.bodyRef,
      gallery: completedGallery,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    slug?: string;
    savedCount?: number;
    savedAt?: string;
    relativePath?: string;
    error?: string;
  };

  if (!res.ok || !data.slug) {
    throw new Error(data.error || 'Failed to save set to disk.');
  }

  return {
    slug: data.slug,
    savedCount: data.savedCount ?? completedGallery.length,
    savedAt: data.savedAt ?? new Date().toISOString(),
    relativePath: data.relativePath ?? `data/sets/${data.slug}`,
  };
}
