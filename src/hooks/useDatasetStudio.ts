import { useCallback, useMemo, useRef, useState } from 'react';
import {
  getBatchUnitCost,
  getEffectiveSize,
  getUnitCost,
  normalizeModelId,
} from '../config/models';
import {
  buildSamplingPlan,
  buildTrainingCaption,
  findSwapPrompt,
  getPlannedImageCount,
} from '../lib/captionBuilder';
import {
  requestSingleImage,
  runConcurrentQueue,
} from '../lib/generationClient';
import { deleteUploadedReference } from '../lib/imageUtils';
import { clearMediaState } from '../lib/storage';
import type {
  GalleryItem,
  GenerationSettings,
  LoadedSavedSet,
  ReferenceImage,
} from '../types/dataset';
import { useAutoSaveSet } from './useAutoSaveSet';
import { useStudioPersistence } from './useStudioPersistence';

const MAX_CONCURRENCY = 3;

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Coordinates dataset batch runs, single-slot retries/swaps, and gallery curation.
 */
export function useDatasetStudio() {
  const {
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
  } = useStudioPersistence();

  const {
    autoSaveStatus,
    autoSaveError,
    applySavedAssets,
    markExternalLoadSynced,
  } = useAutoSaveSet({
    hydrated,
    activeSetSlug,
    setActiveSetSlug,
    faceRef,
    setFaceRef,
    bodyRef,
    setBodyRef,
    settings,
    exportSettings,
    gallery,
    setGallery,
  });

  const [isGeneratingBatch, setIsGeneratingBatch] = useState(false);
  const cancelBatchRef = useRef(false);
  const activeControllersRef = useRef<Set<AbortController>>(new Set());

  const updateSettings = useCallback((patch: Partial<GenerationSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      next.imageSize = getEffectiveSize(next.modelId, next.imageSize);
      return next;
    });
  }, []);

  const plannedCount = useMemo(
    () => getPlannedImageCount(buckets, samplingMode, totalTargetCount),
    [buckets, samplingMode, totalTargetCount]
  );

  const unitCost = useMemo(
    () => getUnitCost(settings.modelId, settings.imageSize),
    [settings.modelId, settings.imageSize]
  );

  const batchUnitCost = useMemo(
    () => getBatchUnitCost(settings.modelId, settings.imageSize),
    [settings.modelId, settings.imageSize]
  );

  const estimatedTotalCost = plannedCount * unitCost;
  const estimatedBatchTotalCost = plannedCount * batchUnitCost;

  // Run one slot request and stream its completed image or error straight into gallery state.
  const runCardSlot = useCallback(
    async (
      itemId: string,
      promptText: string,
      activeSettings: GenerationSettings,
      activeFace: ReferenceImage,
      activeBody: ReferenceImage | null
    ) => {
      const controller = new AbortController();
      activeControllersRef.current.add(controller);

      const effectiveSize = getEffectiveSize(
        activeSettings.modelId,
        activeSettings.imageSize
      );
      const slotCost = getUnitCost(activeSettings.modelId, effectiveSize);

      setGallery((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? {
                ...item,
                status: 'generating',
                errorMessage: undefined,
                modelId: activeSettings.modelId,
                imageSize: effectiveSize,
                aspectRatio: activeSettings.aspectRatio,
                estimatedCost: slotCost,
              }
            : item
        )
      );

      try {
        const imageDataUrl = await requestSingleImage(
          promptText,
          activeSettings,
          activeFace,
          activeBody,
          controller.signal
        );
        setGallery((prev) =>
          prev.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  status: 'done',
                  imageDataUrl,
                  errorMessage: undefined,
                  included: true,
                }
              : item
          )
        );
      } catch (err) {
        const isAbort = err instanceof DOMException && err.name === 'AbortError';
        const message = isAbort
          ? 'Cancelled before completion.'
          : err instanceof Error
            ? err.message
            : 'Generation failed.';
        setGallery((prev) =>
          prev.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  status: 'error',
                  errorMessage: message,
                  included: false,
                }
              : item
          )
        );
      } finally {
        activeControllersRef.current.delete(controller);
      }
    },
    []
  );

  const generateDataset = useCallback(
    async (appendToExisting = false) => {
      if (!faceRef || isGeneratingBatch) return;

      const plan = buildSamplingPlan(buckets, samplingMode, totalTargetCount);
      if (plan.length === 0) return;

      cancelBatchRef.current = false;
      setIsGeneratingBatch(true);

      const snapshot: GenerationSettings = {
        ...settings,
        imageSize: getEffectiveSize(settings.modelId, settings.imageSize),
      };
      const slotCost = getUnitCost(snapshot.modelId, snapshot.imageSize);
      const baseIndex = appendToExisting ? gallery.length : 0;

      const newItems: GalleryItem[] = plan.map((task, idx) => ({
        id: makeId('slot'),
        slotNumber: baseIndex + idx + 1,
        bucketId: task.bucketId,
        bucketName: task.bucketName,
        promptId: task.prompt.id,
        promptTitle: task.prompt.title,
        promptText: task.prompt.text,
        captionText: buildTrainingCaption(task.prompt.text, snapshot, ''),
        status: 'queued',
        included: false,
        modelId: snapshot.modelId,
        imageSize: snapshot.imageSize,
        aspectRatio: snapshot.aspectRatio,
        estimatedCost: slotCost,
        createdAt: Date.now(),
      }));

      if (!appendToExisting) {
        // Start a fresh draft folder if previous session was an untitled draft.
        setActiveSetSlug((prev) =>
          prev && prev.startsWith('untitled-') ? null : prev
        );
      }

      setGallery((prev) => (appendToExisting ? [...prev, ...newItems] : newItems));

      await runConcurrentQueue(
        newItems,
        MAX_CONCURRENCY,
        () => cancelBatchRef.current,
        (slot) => runCardSlot(slot.id, slot.promptText, snapshot, faceRef, bodyRef)
      );

      if (cancelBatchRef.current) {
        setGallery((prev) => prev.filter((item) => item.status !== 'queued'));
      }
      setIsGeneratingBatch(false);
    },
    [
      faceRef,
      bodyRef,
      isGeneratingBatch,
      buckets,
      samplingMode,
      totalTargetCount,
      settings,
      gallery.length,
      runCardSlot,
    ]
  );

  const cancelRemaining = useCallback(() => {
    cancelBatchRef.current = true;
    activeControllersRef.current.forEach((ctrl) => ctrl.abort());
    activeControllersRef.current.clear();
    setGallery((prev) => prev.filter((item) => item.status !== 'queued'));
    setIsGeneratingBatch(false);
  }, []);

  const regenerateCard = useCallback(
    async (itemId: string, updatedPromptText?: string) => {
      if (!faceRef) return;
      const existing = gallery.find((g) => g.id === itemId);
      if (!existing) return;

      const finalPrompt = (updatedPromptText ?? existing.promptText).trim();
      if (!finalPrompt) return;

      const snapshot: GenerationSettings = {
        ...settings,
        imageSize: getEffectiveSize(settings.modelId, settings.imageSize),
      };
      const nextCaption = buildTrainingCaption(finalPrompt, snapshot, '');

      setGallery((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? { ...item, promptText: finalPrompt, captionText: nextCaption }
            : item
        )
      );
      await runCardSlot(itemId, finalPrompt, snapshot, faceRef, bodyRef);
    },
    [faceRef, bodyRef, gallery, settings, runCardSlot]
  );

  const swapAndRetryCard = useCallback(
    async (itemId: string) => {
      if (!faceRef) return;
      const existing = gallery.find((g) => g.id === itemId);
      if (!existing) return;

      const usedIds = new Set(gallery.map((g) => g.promptId));
      const swapped = findSwapPrompt(buckets, existing.bucketId, usedIds);
      if (!swapped) return;

      const snapshot: GenerationSettings = {
        ...settings,
        imageSize: getEffectiveSize(settings.modelId, settings.imageSize),
      };

      setGallery((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? {
                ...item,
                bucketId: swapped.bucketId,
                bucketName: swapped.bucketName,
                promptId: swapped.prompt.id,
                promptTitle: swapped.prompt.title,
                promptText: swapped.prompt.text,
                captionText: buildTrainingCaption(
                  swapped.prompt.text,
                  snapshot,
                  ''
                ),
              }
            : item
        )
      );
      await runCardSlot(itemId, swapped.prompt.text, snapshot, faceRef, bodyRef);
    },
    [faceRef, bodyRef, gallery, buckets, settings, runCardSlot]
  );

  const toggleInclude = useCallback((itemId: string) => {
    setGallery((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, included: !item.included } : item
      )
    );
  }, []);

  const setAllIncluded = useCallback((included: boolean, bucketFilterId?: string) => {
    setGallery((prev) =>
      prev.map((item) => {
        if (item.status !== 'done') return item;
        if (
          bucketFilterId &&
          bucketFilterId !== 'all' &&
          item.bucketId !== bucketFilterId
        ) {
          return item;
        }
        return { ...item, included };
      })
    );
  }, []);

  const updateCardCaption = useCallback((itemId: string, captionText: string) => {
    setGallery((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, captionText } : item))
    );
  }, []);

  const resetSession = useCallback(async () => {
    cancelRemaining();
    const oldFaceId = faceRef?.uploadId;
    const oldBodyId = bodyRef?.uploadId;
    setFaceRef(null);
    setBodyRef(null);
    setActiveSetSlug(null);
    setGallery([]);
    await Promise.all([
      clearMediaState(),
      deleteUploadedReference(oldFaceId),
      deleteUploadedReference(oldBodyId),
    ]);
  }, [cancelRemaining, faceRef?.uploadId, bodyRef?.uploadId, setActiveSetSlug]);

  const clearGalleryOnly = useCallback(() => {
    cancelRemaining();
    setActiveSetSlug(null);
    setGallery([]);
  }, [cancelRemaining, setActiveSetSlug, setGallery]);

  // Hydrate studio state from a saved disk set so the user can inspect or add more frames.
  const applySavedSet = useCallback(
    (saved: LoadedSavedSet) => {
      cancelRemaining();
      setFaceRef(saved.faceRef);
      setBodyRef(saved.bodyRef);
      setActiveSetSlug(saved.slug || null);

      let nextSettings = settings;
      if (saved.settings) {
        const nextModel = normalizeModelId(
          saved.settings.modelId ?? settings.modelId
        );
        nextSettings = {
          ...settings,
          ...saved.settings,
          modelId: nextModel,
          datasetMode: saved.settings.datasetMode ?? 'character',
        };
        nextSettings.imageSize = getEffectiveSize(
          nextSettings.modelId,
          nextSettings.imageSize
        );
        setSettings(nextSettings);
      }

      const nextExport = {
        ...exportSettings,
        ...saved.exportSettings,
        triggerWord:
          saved.triggerWord ||
          saved.exportSettings?.triggerWord ||
          exportSettings.triggerWord,
      };
      setExportSettings(nextExport);
      setGallery(saved.gallery);
      markExternalLoadSynced(
        saved.slug || null,
        saved.gallery,
        nextSettings,
        nextExport
      );
    },
    [
      cancelRemaining,
      settings,
      exportSettings,
      setFaceRef,
      setBodyRef,
      setActiveSetSlug,
      setSettings,
      setExportSettings,
      setGallery,
      markExternalLoadSynced,
    ]
  );

  return {
    hydrated,
    faceRef,
    setFaceRef,
    bodyRef,
    setBodyRef,
    settings,
    updateSettings,
    buckets,
    setBuckets,
    samplingMode,
    setSamplingMode,
    totalTargetCount,
    setTotalTargetCount,
    exportSettings,
    setExportSettings,
    activeSetSlug,
    autoSaveStatus,
    autoSaveError,
    applySavedAssets,
    gallery,
    isGeneratingBatch,
    plannedCount,
    unitCost,
    batchUnitCost,
    estimatedTotalCost,
    estimatedBatchTotalCost,
    generateDataset,
    cancelRemaining,
    regenerateCard,
    swapAndRetryCard,
    toggleInclude,
    setAllIncluded,
    updateCardCaption,
    resetSession,
    clearGalleryOnly,
    applySavedSet,
  };
}
