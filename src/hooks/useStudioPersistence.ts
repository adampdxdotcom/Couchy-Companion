import { useCallback, useEffect, useState } from 'react';
import { normalizeModelId } from '../config/models';
import {
  STARTER_BUCKETS_BY_MODE,
  STARTER_PROMPTS_VERSION,
  getStarterBuckets,
} from '../data/starterPrompts';
import {
  loadConfigState,
  loadMediaState,
  saveConfigState,
  saveMediaState,
} from '../lib/storage';
import type {
  DatasetMode,
  ExportSettings,
  GalleryItem,
  GenerationSettings,
  PromptBucket,
  ReferenceImage,
  SamplingMode,
} from '../types/dataset';

export const DEFAULT_SETTINGS: GenerationSettings = {
  datasetMode: 'character',
  modelId: 'gemini-nano-banana-3',
  imageSize: '1K',
  aspectRatio: '1:1',
  subjectMode: 'match',
  customSubject: '',
  outfitKeepSameModel: false,
  styleMode: 'match',
  forceNeutralBackground: false,
  promptModifier: '',
};

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  includeCaptions: true,
  triggerWord: '',
  includeManifest: true,
};

/**
 * Upgrades built-in starter prompts on library version bumps (refreshing prompt
 * wording and appending any new starter items) while preserving user counts,
 * enabled/pinned toggles, and custom prompts.
 */
function mergeNewStarterPrompts(
  mode: DatasetMode,
  savedBuckets: PromptBucket[]
): PromptBucket[] {
  const starterById = new Map(
    getStarterBuckets(mode).map((bucket) => [bucket.id, bucket])
  );

  return savedBuckets.map((bucket) => {
    const starter = starterById.get(bucket.id);
    if (!starter) return bucket;

    const starterPromptById = new Map(starter.prompts.map((p) => [p.id, p]));
    const refreshedPrompts = bucket.prompts.map((savedPrompt) => {
      const latest = starterPromptById.get(savedPrompt.id);
      if (!latest) return savedPrompt; // Preserve custom user prompts untouched.
      return {
        ...savedPrompt,
        title: latest.title,
        text: latest.text,
      };
    });

    const existingIds = new Set(refreshedPrompts.map((p) => p.id));
    const missingPrompts = starter.prompts.filter(
      (p) => !existingIds.has(p.id)
    );

    return {
      ...bucket,
      prompts: [...refreshedPrompts, ...missingPrompts],
    };
  });
}

function hydrateBucketsForMode(
  mode: DatasetMode,
  saved: PromptBucket[] | undefined,
  needsMerge: boolean
): PromptBucket[] {
  if (!Array.isArray(saved) || saved.length === 0) {
    return getStarterBuckets(mode);
  }
  return needsMerge ? mergeNewStarterPrompts(mode, saved) : saved;
}

/**
 * Owns browser-session state hydration and automatic persistence
 * (localStorage for config/prompts per mode, IndexedDB for references and gallery frames).
 */
export function useStudioPersistence() {
  const [hydrated, setHydrated] = useState(false);
  const [faceRef, setFaceRef] = useState<ReferenceImage | null>(null);
  const [bodyRef, setBodyRef] = useState<ReferenceImage | null>(null);
  const [settings, setSettings] = useState<GenerationSettings>(DEFAULT_SETTINGS);
  const [bucketsByMode, setBucketsByMode] = useState<
    Record<DatasetMode, PromptBucket[]>
  >(STARTER_BUCKETS_BY_MODE);
  const [samplingMode, setSamplingMode] = useState<SamplingMode>('per-bucket');
  const [totalTargetCount, setTotalTargetCount] = useState<number>(20);
  const [exportSettings, setExportSettings] = useState<ExportSettings>(
    DEFAULT_EXPORT_SETTINGS
  );
  const [activeSetSlug, setActiveSetSlug] = useState<string | null>(null);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [failedPromptIds, setFailedPromptIds] = useState<string[]>([]);

  const activeMode = settings.datasetMode;
  const buckets = bucketsByMode[activeMode] ?? getStarterBuckets(activeMode);

  const setBuckets = useCallback(
    (
      updater:
        | PromptBucket[]
        | ((prev: PromptBucket[]) => PromptBucket[])
    ) => {
      setBucketsByMode((prevMap) => {
        const current = prevMap[activeMode] ?? getStarterBuckets(activeMode);
        const next =
          typeof updater === 'function' ? updater(current) : updater;
        return { ...prevMap, [activeMode]: next };
      });
    },
    [activeMode]
  );

  useEffect(() => {
    const savedConfig = loadConfigState();
    if (savedConfig) {
      if (savedConfig.settings) {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...savedConfig.settings,
          modelId: normalizeModelId(savedConfig.settings.modelId),
        });
      }
      const savedVersion = savedConfig.starterPromptsVersion ?? 1;
      const needsMerge = savedVersion < STARTER_PROMPTS_VERSION;

      const legacyCharBuckets = savedConfig.buckets;
      const savedMap = savedConfig.bucketsByMode;

      setBucketsByMode({
        character: hydrateBucketsForMode(
          'character',
          savedMap?.character ?? legacyCharBuckets,
          needsMerge
        ),
        outfit: hydrateBucketsForMode('outfit', savedMap?.outfit, needsMerge),
        object: hydrateBucketsForMode('object', savedMap?.object, needsMerge),
      });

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
      if (typeof savedConfig.activeSetSlug === 'string') {
        setActiveSetSlug(savedConfig.activeSetSlug);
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
        if (Array.isArray(savedMedia.failedPromptIds)) {
          setFailedPromptIds(savedMedia.failedPromptIds);
        }
      })
      .finally(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveConfigState({
      settings,
      bucketsByMode,
      samplingMode,
      totalTargetCount,
      exportSettings,
      activeSetSlug,
      starterPromptsVersion: STARTER_PROMPTS_VERSION,
    });
  }, [
    hydrated,
    settings,
    bucketsByMode,
    samplingMode,
    totalTargetCount,
    exportSettings,
    activeSetSlug,
  ]);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      void saveMediaState({ faceRef, bodyRef, gallery, failedPromptIds });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [hydrated, faceRef, bodyRef, gallery, failedPromptIds]);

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
    activeSetSlug,
    setActiveSetSlug,
    gallery,
    setGallery,
    failedPromptIds,
    setFailedPromptIds,
  };
}
