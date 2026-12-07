import { useEffect, useState } from 'react';
import {
  STARTER_PROMPT_BUCKETS,
  STARTER_PROMPTS_VERSION,
} from '../data/starterPrompts';
import {
  loadConfigState,
  loadMediaState,
  saveConfigState,
  saveMediaState,
} from '../lib/storage';
import type {
  ExportSettings,
  GalleryItem,
  GenerationSettings,
  PromptBucket,
  ReferenceImage,
  SamplingMode,
} from '../types/dataset';

export const DEFAULT_SETTINGS: GenerationSettings = {
  modelId: 'gemini-nano-banana-2.1',
  imageSize: '1K',
  aspectRatio: '1:1',
  subjectMode: 'match',
  customSubject: '',
  styleMode: 'match',
  forceNeutralBackground: false,
};

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  includeCaptions: true,
  triggerWord: '',
  includeManifest: true,
};

/**
 * Appends unseen starter prompts to matching saved buckets during library upgrades
 * while preserving user edits, enabled/pinned states, counts, and custom prompts.
 */
function mergeNewStarterPrompts(savedBuckets: PromptBucket[]): PromptBucket[] {
  const starterById = new Map(
    STARTER_PROMPT_BUCKETS.map((bucket) => [bucket.id, bucket])
  );

  return savedBuckets.map((bucket) => {
    const starter = starterById.get(bucket.id);
    if (!starter) return bucket;

    const existingIds = new Set(bucket.prompts.map((p) => p.id));
    const missingPrompts = starter.prompts.filter(
      (p) => !existingIds.has(p.id)
    );
    if (missingPrompts.length === 0) return bucket;

    return {
      ...bucket,
      prompts: [...bucket.prompts, ...missingPrompts],
    };
  });
}

/**
 * Owns browser-session state hydration and automatic persistence
 * (localStorage for config/prompts, IndexedDB for references and gallery frames).
 */
export function useStudioPersistence() {
  const [hydrated, setHydrated] = useState(false);
  const [faceRef, setFaceRef] = useState<ReferenceImage | null>(null);
  const [bodyRef, setBodyRef] = useState<ReferenceImage | null>(null);
  const [settings, setSettings] = useState<GenerationSettings>(DEFAULT_SETTINGS);
  const [buckets, setBuckets] = useState<PromptBucket[]>(STARTER_PROMPT_BUCKETS);
  const [samplingMode, setSamplingMode] = useState<SamplingMode>('per-bucket');
  const [totalTargetCount, setTotalTargetCount] = useState<number>(20);
  const [exportSettings, setExportSettings] = useState<ExportSettings>(
    DEFAULT_EXPORT_SETTINGS
  );
  const [gallery, setGallery] = useState<GalleryItem[]>([]);

  useEffect(() => {
    const savedConfig = loadConfigState();
    if (savedConfig) {
      if (savedConfig.settings) {
        setSettings({ ...DEFAULT_SETTINGS, ...savedConfig.settings });
      }
      if (Array.isArray(savedConfig.buckets) && savedConfig.buckets.length > 0) {
        const savedVersion = savedConfig.starterPromptsVersion ?? 1;
        setBuckets(
          savedVersion < STARTER_PROMPTS_VERSION
            ? mergeNewStarterPrompts(savedConfig.buckets)
            : savedConfig.buckets
        );
      }
      if (savedConfig.samplingMode) setSamplingMode(savedConfig.samplingMode);
      if (typeof savedConfig.totalTargetCount === 'number') {
        setTotalTargetCount(savedConfig.totalTargetCount);
      }
      if (savedConfig.exportSettings) {
        setExportSettings({
          ...DEFAULT_EXPORT_SETTINGS,
          ...savedConfig.exportSettings,
        });
      }
    }

    loadMediaState()
      .then((savedMedia) => {
        if (!savedMedia) return;
        setFaceRef(savedMedia.faceRef ?? null);
        setBodyRef(savedMedia.bodyRef ?? null);
        if (Array.isArray(savedMedia.gallery)) {
          setGallery(
            savedMedia.gallery.map((item) =>
              item.status === 'generating' || item.status === 'queued'
                ? {
                    ...item,
                    status: 'error' as const,
                    errorMessage:
                      'Generation was interrupted. Click Retry to run this slot.',
                  }
                : item
            )
          );
        }
      })
      .finally(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveConfigState({
      settings,
      buckets,
      samplingMode,
      totalTargetCount,
      exportSettings,
      starterPromptsVersion: STARTER_PROMPTS_VERSION,
    });
  }, [hydrated, settings, buckets, samplingMode, totalTargetCount, exportSettings]);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      void saveMediaState({ faceRef, bodyRef, gallery });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [hydrated, faceRef, bodyRef, gallery]);

  return {
    hydrated,
    faceRef,
    setFaceRef,
    bodyRef,
    setBodyRef,
    settings,
    setSettings,
    buckets,
    setBuckets,
    samplingMode,
    setSamplingMode,
    totalTargetCount,
    setTotalTargetCount,
    exportSettings,
    setExportSettings,
    gallery,
    setGallery,
  };
}
