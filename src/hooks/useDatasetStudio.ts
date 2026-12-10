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
  planSwapsForFailedSlots,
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
    failedPromptIds,
    setFailedPromptIds,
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
    failedPromptIds,
  });

  const [isGeneratingBatch, setIsGeneratingBatch] = useState(false);
  const cancelBatchRef = useRef(false);
  const isBulkRetryingRef = useRef(false);
  const activeControllersRef = useRef<Set<AbortController>>(new Set());

  const updateSettings = useCallback((patch: Partial<GenerationSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      next.imageSize = getEffectiveSize(next.modelId, next.imageSize);
      return next;
    });
  }, []);

  // Record prompt IDs that failed generation so future swaps/appends never reuse them.
  const recordFailedPromptIds = useCallback(
    (ids: string[]) => {
      const valid = ids.filter(Boolean);
      if (valid.length === 0) return;
      setFailedPromptIds((prev) => {
        const next = new Set(prev);
        let changed = false;
        for (const id of valid) {
          if (!next.has(id)) {
            next.add(id);
            changed = true;
          }
        }
        return changed ? Array.from(next) : prev;
      });
    },
    [setFailedPromptIds]
  );

  const getExcludedPromptIds = useCallback(
    (extraIds: string[] = []) => {
      const excluded = new Set<string>(failedPromptIds);
      for (const item of gallery) {
        if (item.promptId) excluded.add(item.promptId);
      }
      for (const id of extraIds) {
        if (id) excluded.add(id);
      }
      return excluded;
    },
    [failedPromptIds, gallery]
  );

  const hasEstablishedSet = gallery.length > 0 || Boolean(activeSetSlug);

  const plannedCount = useMemo(
    () =>
      getPlannedImageCount(
        buckets,
        samplingMode,
        totalTargetCount,
        hasEstablishedSet ? getExcludedPromptIds() : undefined
      ),
    [buckets, samplingMode, totalTargetCount, hasEstablishedSet, getExcludedPromptIds]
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
      activeBody: ReferenceImage | null,
      promptId?: string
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
        if (!isAbort && promptId) {
          recordFailedPromptIds([promptId]);
        }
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
    [recordFailedPromptIds, setGallery]
  );

  const generateDataset = useCallback(
    async (
      appendToExisting = false,
      extraExcludedIds: string[] = []
    ): Promise<{ startedCount: number; exhausted: boolean }> => {
      if (!faceRef || isGeneratingBatch) {
        return { startedCount: 0, exhausted: false };
      }

      const excluded =
        appendToExisting || extraExcludedIds.length > 0
          ? getExcludedPromptIds(extraExcludedIds)
          : undefined;
      const plan = buildSamplingPlan(
        buckets,
        samplingMode,
        totalTargetCount,
        excluded
      );
      if (plan.length === 0) {
        return {
          startedCount: 0,
          exhausted: appendToExisting || extraExcludedIds.length > 0,
        };
      }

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
        setFailedPromptIds([]);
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
        (slot) =>
          runCardSlot(
            slot.id,
            slot.promptText,
            snapshot,
            faceRef,
            bodyRef,
            slot.promptId
          )
      );

      if (cancelBatchRef.current) {
        setGallery((prev) => prev.filter((item) => item.status !== 'queued'));
      }
      setIsGeneratingBatch(false);
      return { startedCount: newItems.length, exhausted: false };
    },
    [
      faceRef,
      bodyRef,
      isGeneratingBatch,
      getExcludedPromptIds,
      buckets,
      samplingMode,
      totalTargetCount,
      settings,
      gallery.length,
      setFailedPromptIds,
      setActiveSetSlug,
      setGallery,
      runCardSlot,
    ]
  );

  const cancelRemaining = useCallback(() => {
    cancelBatchRef.current = true;
    activeControllersRef.current.forEach((ctrl) => ctrl.abort());
    activeControllersRef.current.clear();
    if (isBulkRetryingRef.current) {
      setGallery((prev) =>
        prev.map((item) =>
          item.status === 'queued'
            ? {
                ...item,
                status: 'error',
                errorMessage: 'Cancelled before completion.',
              }
            : item
        )
      );
    } else {
      setGallery((prev) => prev.filter((item) => item.status !== 'queued'));
    }
    setIsGeneratingBatch(false);
  }, [setGallery]);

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
      await runCardSlot(
        itemId,
        finalPrompt,
        snapshot,
        faceRef,
        bodyRef,
        existing.promptId
      );
    },
    [faceRef, bodyRef, gallery, settings, setGallery, runCardSlot]
  );

  const swapAndRetryCard = useCallback(
    async (itemId: string): Promise<boolean> => {
      if (!faceRef) return false;
      const existing = gallery.find((g) => g.id === itemId);
      if (!existing) return false;

      if (existing.status === 'error') {
        recordFailedPromptIds([existing.promptId]);
      }
      const excludedIds = getExcludedPromptIds([existing.promptId]);
      const swapped = findSwapPrompt(buckets, existing.bucketId, excludedIds);
      if (!swapped) return false;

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
      await runCardSlot(
        itemId,
        swapped.prompt.text,
        snapshot,
        faceRef,
        bodyRef,
        swapped.prompt.id
      );
      return true;
    },
    [
      faceRef,
      bodyRef,
      gallery,
      buckets,
      settings,
      recordFailedPromptIds,
      getExcludedPromptIds,
      setGallery,
      runCardSlot,
    ]
  );

  // Swap every failed slot to a fresh unused prompt (never reusing used or failed IDs) and run them.
  const swapAndRetryFailed = useCallback(async (): Promise<{
    retriedCount: number;
    exhaustedCount: number;
  }> => {
    if (!faceRef || isGeneratingBatch) {
      return { retriedCount: 0, exhaustedCount: 0 };
    }

    const failedItems = gallery.filter((g) => g.status === 'error');
    if (failedItems.length === 0) {
      return { retriedCount: 0, exhaustedCount: 0 };
    }

    const currentFailedIds = failedItems.map((item) => item.promptId);
    recordFailedPromptIds(currentFailedIds);

    const excludedIds = getExcludedPromptIds(currentFailedIds);
    const { assignments, exhaustedCount } = planSwapsForFailedSlots(
      buckets,
      failedItems.map((item) => ({ id: item.id, bucketId: item.bucketId })),
      excludedIds
    );

    if (assignments.length === 0) {
      return { retriedCount: 0, exhaustedCount };
    }

    cancelBatchRef.current = false;
    isBulkRetryingRef.current = true;
    setIsGeneratingBatch(true);

    const snapshot: GenerationSettings = {
      ...settings,
      imageSize: getEffectiveSize(settings.modelId, settings.imageSize),
    };
    const slotCost = getUnitCost(snapshot.modelId, snapshot.imageSize);
    const assignmentById = new Map(assignments.map((a) => [a.itemId, a]));

    setGallery((prev) =>
      prev.map((item) => {
        const next = assignmentById.get(item.id);
        if (!next) return item;
        return {
          ...item,
          bucketId: next.bucketId,
          bucketName: next.bucketName,
          promptId: next.prompt.id,
          promptTitle: next.prompt.title,
          promptText: next.prompt.text,
          captionText: buildTrainingCaption(next.prompt.text, snapshot, ''),
          status: 'queued',
          errorMessage: undefined,
          included: false,
          modelId: snapshot.modelId,
          imageSize: snapshot.imageSize,
          aspectRatio: snapshot.aspectRatio,
          estimatedCost: slotCost,
        };
      })
    );

    await runConcurrentQueue(
      assignments,
      MAX_CONCURRENCY,
      () => cancelBatchRef.current,
      (task) =>
        runCardSlot(
          task.itemId,
          task.prompt.text,
          snapshot,
          faceRef,
          bodyRef,
          task.prompt.id
        )
    );

    if (cancelBatchRef.current) {
      setGallery((prev) =>
        prev.map((item) =>
          item.status === 'queued'
            ? {
                ...item,
                status: 'error',
                errorMessage: 'Cancelled before completion.',
              }
            : item
        )
      );
    }

    isBulkRetryingRef.current = false;
    setIsGeneratingBatch(false);
    return { retriedCount: assignments.length, exhaustedCount };
  }, [
    faceRef,
    bodyRef,
    isGeneratingBatch,
    gallery,
    buckets,
    settings,
    recordFailedPromptIds,
    getExcludedPromptIds,
    setGallery,
    runCardSlot,
  ]);

  const dismissFailedCard = useCallback(
    (itemId: string) => {
      const target = gallery.find((g) => g.id === itemId);
      if (target?.promptId) {
        recordFailedPromptIds([target.promptId]);
      }
      setGallery((prev) => prev.filter((item) => item.id !== itemId));
    },
    [gallery, recordFailedPromptIds, setGallery]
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
    setSettings((prev) => ({ ...prev, promptModifier: '' }));
    setExportSettings((prev) => ({ ...prev, triggerWord: '' }));
    setGallery([]);
    setFailedPromptIds([]);
    await Promise.all([
      clearMediaState(),
      deleteUploadedReference(oldFaceId),
      deleteUploadedReference(oldBodyId),
    ]);
  }, [
    cancelRemaining,
    faceRef?.uploadId,
    bodyRef?.uploadId,
    setFaceRef,
    setBodyRef,
    setActiveSetSlug,
    setSettings,
    setExportSettings,
    setGallery,
    setFailedPromptIds,
  ]);

  const clearGalleryOnly = useCallback(() => {
    cancelRemaining();
    setActiveSetSlug(null);
    setGallery([]);
    setFailedPromptIds([]);
  }, [cancelRemaining, setActiveSetSlug, setGallery, setFailedPromptIds]);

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
          promptModifier: saved.settings.promptModifier ?? '',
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
      const nextFailedIds = Array.from(
        new Set([
          ...(saved.failedPromptIds ?? []),
          ...saved.gallery
            .filter((g) => g.status === 'error')
            .map((g) => g.promptId),
        ])
      );

      setExportSettings(nextExport);
      setGallery(saved.gallery);
      setFailedPromptIds(nextFailedIds);
      markExternalLoadSynced(
        saved.slug || null,
        saved.gallery,
        nextSettings,
        nextExport,
        nextFailedIds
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
      setFailedPromptIds,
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
    failedPromptIds,
    hasEstablishedSet,
    getExcludedPromptIds,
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
    swapAndRetryFailed,
    dismissFailedCard,
    toggleInclude,
    setAllIncluded,
    updateCardCaption,
    resetSession,
    clearGalleryOnly,
    applySavedSet,
  };
}
