import { useCallback, useEffect, useMemo, useState } from 'react';
import { Camera, Layers, PackageCheck } from 'lucide-react';
import { BatchesModal } from './components/BatchesModal';
import { BucketControls } from './components/BucketControls';
import { CostEstimateBox } from './components/CostEstimateBox';
import { DatasetModeSwitcher } from './components/DatasetModeSwitcher';
import { GalleryCard } from './components/GalleryCard';
import { GalleryToolbar } from './components/GalleryToolbar';
import { LightboxModal } from './components/LightboxModal';
import { ModelSettingsPanel } from './components/ModelSettingsPanel';
import { OpenSetModal } from './components/OpenSetModal';
import { OverwriteSetModal } from './components/OverwriteSetModal';
import { PromptLibraryDrawer } from './components/PromptLibraryDrawer';
import { ReferenceUploader } from './components/ReferenceUploader';
import { SaveSetNameModal } from './components/SaveSetNameModal';
import { TopBar } from './components/TopBar';
import { DATASET_MODE_META } from './config/datasetModes';
import { formatUsd } from './config/models';
import { getStarterBuckets } from './data/starterPrompts';
import { makeUntitledSlug, sanitizeClientSlug } from './hooks/useAutoSaveSet';
import { useDatasetStudio } from './hooks/useDatasetStudio';
import {
  cancelBatchJob,
  deleteBatchJob,
  fetchBatches,
  importBatchJob,
  submitBatchJob,
} from './lib/batchesClient';
import {
  buildSamplingPlan,
  buildTrainingCaption,
  getPlannedImageCount,
} from './lib/captionBuilder';
import {
  SetExistsClientError,
  exportToFizgig,
  listLocalSets,
  mergeLocalSet,
  openLocalSet,
  saveLocalSet,
} from './lib/setsClient';
import { exportDatasetZip } from './lib/zipExporter';
import type { BatchJobSummary } from './types/batches';
import type { DatasetMode, ReferenceImage } from './types/dataset';

/** Collects prompt IDs from active or finished-but-unimported batches targeting a set. */
function getPendingBatchPromptIds(
  batches: BatchJobSummary[],
  targetSlug: string | null
): string[] {
  if (!targetSlug) return [];
  const ids: string[] = [];
  for (const job of batches) {
    const isPendingOrUnimported =
      job.state === 'JOB_STATE_UNSPECIFIED' ||
      job.state === 'JOB_STATE_QUEUED' ||
      job.state === 'JOB_STATE_PENDING' ||
      job.state === 'JOB_STATE_RUNNING' ||
      (job.state === 'JOB_STATE_SUCCEEDED' && !job.importedAt);
    if (
      isPendingOrUnimported &&
      job.targetSetSlug === targetSlug &&
      Array.isArray(job.promptIds)
    ) {
      ids.push(...job.promptIds);
    }
  }
  return ids;
}

export default function App() {
  const studio = useDatasetStudio();
  const modeMeta = DATASET_MODE_META[studio.settings.datasetMode];

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [activeLibraryBucketId, setActiveLibraryBucketId] = useState(
    'headshots-expressions'
  );
  const [activeBucketFilter, setActiveBucketFilter] = useState('all');
  const [lightboxItemId, setLightboxItemId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isSavingLocal, setIsSavingLocal] = useState(false);
  const [isExportingFizgig, setIsExportingFizgig] = useState(false);
  const [openModalOpen, setOpenModalOpen] = useState(false);
  const [isLoadingSet, setIsLoadingSet] = useState(false);
  const [mergingSetSlug, setMergingSetSlug] = useState<string | null>(null);
  const [nameModalMode, setNameModalMode] = useState<'save' | 'fizgig' | null>(
    null
  );
  const [overwriteConflict, setOverwriteConflict] = useState<{
    mode: 'save' | 'batch';
    requestedTrigger: string;
    existingSlug: string;
    suggestedSlug: string;
  } | null>(null);
  const [existingSetSlugs, setExistingSetSlugs] = useState<Set<string>>(
    () => new Set()
  );
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [batchesOpen, setBatchesOpen] = useState(false);
  const [batches, setBatches] = useState<BatchJobSummary[]>([]);
  const [isRefreshingBatches, setIsRefreshingBatches] = useState(false);
  const [isSubmittingBatch, setIsSubmittingBatch] = useState(false);
  const [busyBatchId, setBusyBatchId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(
      () => {
        setToast((prev) => (prev?.text === text ? null : prev));
      },
      type === 'err' ? 8000 : 4000
    );
  };

  const refreshBatches = useCallback(async (pollRemote: boolean) => {
    try {
      setIsRefreshingBatches(true);
      const list = await fetchBatches(pollRemote);
      setBatches(list);
    } catch {
      // Non-fatal background check; manual refresh surfaces errors via modal.
    } finally {
      setIsRefreshingBatches(false);
    }
  }, []);

  const handleRefreshBatches = useCallback(() => {
    void refreshBatches(true);
  }, [refreshBatches]);

  const refreshExistingSets = useCallback(async () => {
    try {
      const sets = await listLocalSets();
      setExistingSetSlugs(new Set(sets.map((s) => s.slug)));
    } catch {
      // Non-fatal; server-side 409 check still enforces overwrite protection.
    }
  }, []);

  useEffect(() => {
    void refreshBatches(false);
    void refreshExistingSets();
  }, [refreshBatches, refreshExistingSets]);

  // Keep existing folder list fresh whenever auto-save creates or updates a folder.
  useEffect(() => {
    if (studio.activeSetSlug) {
      void refreshExistingSets();
    }
  }, [studio.activeSetSlug, refreshExistingSets]);

  const triggerConflictSlug = useMemo(() => {
    const slug = sanitizeClientSlug(studio.exportSettings.triggerWord);
    if (!slug) return null;
    if (slug === studio.activeSetSlug) return null;
    return existingSetSlugs.has(slug) ? slug : null;
  }, [studio.exportSettings.triggerWord, studio.activeSetSlug, existingSetSlugs]);

  const hasActiveBatches = useMemo(
    () =>
      batches.some(
        (b) =>
          b.state === 'JOB_STATE_QUEUED' ||
          b.state === 'JOB_STATE_PENDING' ||
          b.state === 'JOB_STATE_RUNNING' ||
          b.state === 'JOB_STATE_CANCELLING'
      ),
    [batches]
  );

  // Gently poll Google Batch API every 60s only while jobs are still running.
  useEffect(() => {
    if (!hasActiveBatches) return;
    const id = window.setInterval(() => {
      void refreshBatches(true);
    }, 60000);
    return () => window.clearInterval(id);
  }, [hasActiveBatches, refreshBatches]);

  const batchBadgeCount = useMemo(
    () =>
      batches.filter(
        (b) =>
          b.state === 'JOB_STATE_QUEUED' ||
          b.state === 'JOB_STATE_PENDING' ||
          b.state === 'JOB_STATE_RUNNING' ||
          (b.state === 'JOB_STATE_SUCCEEDED' && !b.importedAt)
      ).length,
    [batches]
  );

  // Exclude prompts already queued or waiting to be imported for the active project.
  const activeSetPendingPromptIds = useMemo(
    () => getPendingBatchPromptIds(batches, studio.activeSetSlug),
    [batches, studio.activeSetSlug]
  );

  const effectivePlannedCount = useMemo(() => {
    if (activeSetPendingPromptIds.length === 0) return studio.plannedCount;
    return getPlannedImageCount(
      studio.buckets,
      studio.samplingMode,
      studio.totalTargetCount,
      studio.getExcludedPromptIds(activeSetPendingPromptIds)
    );
  }, [
    activeSetPendingPromptIds,
    studio.plannedCount,
    studio.buckets,
    studio.samplingMode,
    studio.totalTargetCount,
    studio.getExcludedPromptIds,
  ]);

  const effectiveTotalCost = effectivePlannedCount * studio.unitCost;
  const effectiveBatchTotalCost = effectivePlannedCount * studio.batchUnitCost;

  const approvedCount = useMemo(
    () =>
      studio.gallery.filter((item) => item.status === 'done' && item.included)
        .length,
    [studio.gallery]
  );

  const filteredGallery = useMemo(() => {
    if (activeBucketFilter === 'all') return studio.gallery;
    return studio.gallery.filter((item) => item.bucketId === activeBucketFilter);
  }, [studio.gallery, activeBucketFilter]);

  const lightboxIndex = useMemo(
    () => filteredGallery.findIndex((item) => item.id === lightboxItemId),
    [filteredGallery, lightboxItemId]
  );

  const activeLightboxItem =
    lightboxIndex >= 0 ? filteredGallery[lightboxIndex] : null;

  const handleBucketCountChange = (bucketId: string, nextCount: number) => {
    studio.setBuckets((prev) =>
      prev.map((bucket) =>
        bucket.id === bucketId ? { ...bucket, count: nextCount } : bucket
      )
    );
  };

  const handleModeChange = (nextMode: DatasetMode) => {
    if (nextMode === studio.settings.datasetMode) return;
    studio.updateSettings({ datasetMode: nextMode });
    setActiveBucketFilter('all');
    const firstBucket = getStarterBuckets(nextMode)[0];
    if (firstBucket) setActiveLibraryBucketId(firstBucket.id);
  };

  const handleOpenBucketEditor = (bucketId: string) => {
    setActiveLibraryBucketId(bucketId);
    setLibraryOpen(true);
  };

  const handleExportZip = async () => {
    try {
      setIsExporting(true);
      const count = await exportDatasetZip(
        studio.gallery,
        studio.exportSettings,
        studio.settings
      );
      showToast(
        'ok',
        `Downloaded ZIP with ${count} approved ${count === 1 ? 'image' : 'images'}.`
      );
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'Failed to create ZIP archive.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleConfirmReset = async () => {
    await studio.resetSession();
    setActiveBucketFilter('all');
    setLightboxItemId(null);
    setConfirmResetOpen(false);
    showToast('ok', 'Started a fresh session.');
  };

  const executeSaveLocal = async (
    folderName: string,
    options?: { triggerWord?: string; allowOverwrite?: boolean }
  ) => {
    try {
      setIsSavingLocal(true);
      const trimmedFolder = folderName.trim();
      const trimmedTrigger = (options?.triggerWord ?? trimmedFolder).trim();
      const nextExportSettings = {
        ...studio.exportSettings,
        triggerWord: trimmedTrigger,
      };
      if (
        trimmedTrigger &&
        trimmedTrigger !== studio.exportSettings.triggerWord
      ) {
        studio.setExportSettings(nextExportSettings);
      }

      const previousDraft = studio.activeSetSlug?.startsWith('untitled-')
        ? studio.activeSetSlug
        : undefined;
      const targetSlug = sanitizeClientSlug(trimmedFolder);
      const ownsTargetFolder =
        Boolean(studio.activeSetSlug) && targetSlug === studio.activeSetSlug;

      const saved = await saveLocalSet({
        setName: trimmedFolder,
        triggerWord: trimmedTrigger,
        previousDraftSlug: previousDraft,
        allowOverwrite: Boolean(options?.allowOverwrite) || ownsTargetFolder,
        settings: studio.settings,
        exportSettings: nextExportSettings,
        faceRef: studio.faceRef,
        bodyRef: studio.bodyRef,
        gallery: studio.gallery,
        failedPromptIds: studio.failedPromptIds,
      });

      studio.applySavedAssets(saved);
      setNameModalMode(null);
      setOverwriteConflict(null);
      void refreshExistingSets();
      showToast(
        'ok',
        previousDraft && previousDraft !== saved.slug
          ? `Moved draft to ${saved.relativePath}/ (${saved.savedCount} ${saved.savedCount === 1 ? 'image' : 'images'}).`
          : `Saved ${saved.savedCount} ${saved.savedCount === 1 ? 'image' : 'images'} to ${saved.relativePath}/`
      );
    } catch (err) {
      if (err instanceof SetExistsClientError) {
        setNameModalMode(null);
        setOverwriteConflict({
          mode: 'save',
          requestedTrigger: (options?.triggerWord ?? folderName).trim(),
          existingSlug: err.slug,
          suggestedSlug: err.suggestedSlug,
        });
        void refreshExistingSets();
        return;
      }
      showToast(
        'err',
        err instanceof Error ? err.message : 'Failed to save set to disk.'
      );
    } finally {
      setIsSavingLocal(false);
    }
  };

  const handleSaveLocalClick = () => {
    const existingTrigger = studio.exportSettings.triggerWord.trim();
    if (!existingTrigger) {
      setNameModalMode('save');
      return;
    }
    void executeSaveLocal(existingTrigger);
  };

  const executeExportFizgig = async (triggerWord: string) => {
    try {
      setIsExportingFizgig(true);
      const trimmed = triggerWord.trim();
      if (trimmed && trimmed !== studio.exportSettings.triggerWord) {
        studio.setExportSettings((prev) => ({ ...prev, triggerWord: trimmed }));
      }
      const res = await exportToFizgig({
        triggerWord: trimmed,
        includeCaptions: studio.exportSettings.includeCaptions,
        gallery: studio.gallery,
      });
      setNameModalMode(null);
      const startPad = String(res.startIndex).padStart(3, '0');
      const endPad = String(res.endIndex).padStart(3, '0');
      const range =
        res.startIndex === res.endIndex ? startPad : `${startPad}–${endPad}`;
      showToast(
        'ok',
        `Exported ${res.exportedCount} ${res.exportedCount === 1 ? 'image' : 'images'} (${range}) to training_data/${res.slug}/`
      );
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'Failed to export to Fizgig.'
      );
    } finally {
      setIsExportingFizgig(false);
    }
  };

  const handleExportFizgigClick = () => {
    const existingTrigger = studio.exportSettings.triggerWord.trim();
    if (!existingTrigger) {
      setNameModalMode('fizgig');
      return;
    }
    void executeExportFizgig(existingTrigger);
  };

  const handleOpenSavedSet = async (slug: string) => {
    try {
      setIsLoadingSet(true);
      const loaded = await openLocalSet(slug);
      studio.applySavedSet(loaded);
      const loadedMode = loaded.settings?.datasetMode ?? 'character';
      const firstBucket = getStarterBuckets(loadedMode)[0];
      if (firstBucket) setActiveLibraryBucketId(firstBucket.id);
      setActiveBucketFilter('all');
      setLightboxItemId(null);
      setOpenModalOpen(false);
      showToast(
        'ok',
        `Opened "${loaded.triggerWord || loaded.slug}" (${loaded.gallery.length} images).`
      );
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'Failed to open saved set.'
      );
    } finally {
      setIsLoadingSet(false);
    }
  };

  const handleMergeSavedSet = async (sourceSlug: string) => {
    const targetSlug = studio.activeSetSlug;
    if (!targetSlug) return;
    try {
      setMergingSetSlug(sourceSlug);
      const result = await mergeLocalSet(targetSlug, sourceSlug);
      studio.applySavedSet(result.loaded);
      void refreshExistingSets();
      if (result.repointedBatchCount > 0) {
        void refreshBatches(false);
      }
      setActiveBucketFilter('all');
      setLightboxItemId(null);
      setOpenModalOpen(false);
      showToast(
        'ok',
        result.addedCount === 0
          ? `All images from "${sourceSlug}" were already in "${result.targetSlug}"; removed "${sourceSlug}".`
          : `Merged +${result.addedCount} ${result.addedCount === 1 ? 'image' : 'images'} into "${result.targetSlug}" (${result.totalCount} total) and removed "${sourceSlug}".`
      );
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'Failed to merge saved set.'
      );
    } finally {
      setMergingSetSlug(null);
    }
  };

  const executeQueueBatch = async (options?: {
    resolvedSlug?: string;
    attachExisting?: boolean;
  }) => {
    if (!studio.faceRef || studio.settings.modelId !== 'gemini-nano-banana-3') {
      return;
    }

    try {
      setIsSubmittingBatch(true);

      let targetSlug = studio.activeSetSlug || '';
      let batchFaceRef: ReferenceImage = studio.faceRef;
      let batchBodyRef: ReferenceImage | null = studio.bodyRef;
      let excluded: Set<string> | undefined;

      if (options?.attachExisting && options.resolvedSlug) {
        // Attach to an existing saved folder without overwriting its images.
        const existing = await openLocalSet(options.resolvedSlug);
        studio.applySavedSet(existing);
        targetSlug = existing.slug;

        const existingExcluded = new Set<string>([
          ...(existing.failedPromptIds ?? []),
          ...existing.gallery.map((item) => item.promptId).filter(Boolean),
          ...getPendingBatchPromptIds(batches, existing.slug),
        ]);
        excluded = existingExcluded;
      } else if (targetSlug) {
        excluded = studio.getExcludedPromptIds(activeSetPendingPromptIds);
      } else {
        // Brand-new session: ensure at least one prompt is available before creating a project folder.
        const precheckPlan = buildSamplingPlan(
          studio.buckets,
          studio.samplingMode,
          studio.totalTargetCount
        );
        if (precheckPlan.length === 0) {
          showToast(
            'err',
            'No enabled prompts available to queue. Enable prompts in the Prompt Library first.'
          );
          return;
        }

        // Establish the project folder stub on disk so follow-up batches share one targetSetSlug.
        const triggerWord = studio.exportSettings.triggerWord.trim();
        const desiredName =
          options?.resolvedSlug || triggerWord || makeUntitledSlug();
        const saved = await saveLocalSet({
          setName: desiredName,
          triggerWord,
          allowOverwrite: false,
          settings: studio.settings,
          exportSettings: studio.exportSettings,
          faceRef: studio.faceRef,
          bodyRef: studio.bodyRef,
          gallery: studio.gallery,
          failedPromptIds: studio.failedPromptIds,
        });

        studio.applySavedAssets(saved);
        void refreshExistingSets();
        targetSlug = saved.slug;

        if (saved.faceRef) {
          batchFaceRef = {
            ...studio.faceRef,
            setRef: saved.faceRef.setRef,
            dataUrl: saved.faceRef.dataUrl,
            uploadId: undefined,
          };
        }
        if (studio.bodyRef && saved.bodyRef) {
          batchBodyRef = {
            ...studio.bodyRef,
            setRef: saved.bodyRef.setRef,
            dataUrl: saved.bodyRef.dataUrl,
            uploadId: undefined,
          };
        }

        const pendingForNew = getPendingBatchPromptIds(batches, targetSlug);
        if (
          studio.gallery.length > 0 ||
          studio.failedPromptIds.length > 0 ||
          pendingForNew.length > 0
        ) {
          excluded = studio.getExcludedPromptIds(pendingForNew);
        }
      }

      const plan = buildSamplingPlan(
        studio.buckets,
        studio.samplingMode,
        studio.totalTargetCount,
        excluded
      );
      if (plan.length === 0) {
        setOverwriteConflict(null);
        showToast(
          'err',
          'No unused prompts left — every enabled prompt has already been used, failed, or queued for this set.'
        );
        return;
      }

      const batchRunTag = Date.now().toString(36);
      const slots = plan.map((task, idx) => ({
        id: `batch-slot-${batchRunTag}-${idx + 1}-${task.prompt.id}`,
        slotNumber: idx + 1,
        bucketId: task.bucketId,
        bucketName: task.bucketName,
        promptId: task.prompt.id,
        promptTitle: task.prompt.title,
        promptText: task.prompt.text,
        captionText: buildTrainingCaption(task.prompt.text, studio.settings, ''),
      }));

      const created = await submitBatchJob({
        targetSetSlug: targetSlug || undefined,
        settings: studio.settings,
        exportSettings: studio.exportSettings,
        batchUnitCost: studio.batchUnitCost,
        slots,
        faceRef: batchFaceRef,
        bodyRef: batchBodyRef,
      });

      setOverwriteConflict(null);
      setBatches((prev) => [created, ...prev]);
      showToast(
        'ok',
        `Queued +${created.slotCount} imgs for "${targetSlug}" (~${formatUsd(created.estimatedCost)}, 50% off).`
      );
    } catch (err) {
      if (err instanceof SetExistsClientError) {
        setOverwriteConflict({
          mode: 'batch',
          requestedTrigger: studio.exportSettings.triggerWord.trim(),
          existingSlug: err.slug,
          suggestedSlug: err.suggestedSlug,
        });
        void refreshExistingSets();
        return;
      }
      showToast(
        'err',
        err instanceof Error ? err.message : 'Failed to queue batch job.'
      );
    } finally {
      setIsSubmittingBatch(false);
    }
  };

  const handleQueueBatch = () => {
    void executeQueueBatch();
  };

  const handleImportBatch = async (job: BatchJobSummary, saveAsSet: boolean) => {
    try {
      setBusyBatchId(job.id);
      const result = await importBatchJob(job.id, {
        saveAsSet,
        setName: job.triggerWord || job.id,
      });
      await refreshBatches(false);

      if (saveAsSet && result.savedSet) {
        void refreshExistingSets();
        showToast(
          'ok',
          job.targetSetSlug === result.savedSet.slug
            ? `Merged +${result.succeededCount} batch ${result.succeededCount === 1 ? 'image' : 'images'} into ${result.savedSet.relativePath}/ (${result.savedSet.savedCount} total).`
            : `Saved ${result.savedSet.savedCount} batch images to ${result.savedSet.relativePath}/`
        );
        return;
      }

      studio.applySavedSet(result.loaded);
      void refreshExistingSets();
      const loadedMode = result.loaded.settings?.datasetMode ?? 'character';
      const firstBucket = getStarterBuckets(loadedMode)[0];
      if (firstBucket) setActiveLibraryBucketId(firstBucket.id);
      setActiveBucketFilter('all');
      setLightboxItemId(null);
      setBatchesOpen(false);
      showToast(
        'ok',
        job.targetSetSlug
          ? `Merged +${result.succeededCount} batch ${result.succeededCount === 1 ? 'image' : 'images'} into "${result.loaded.slug}"${result.failedCount > 0 ? ` (${result.failedCount} failed)` : ''}.`
          : `Loaded ${result.succeededCount} batch ${result.succeededCount === 1 ? 'image' : 'images'} into gallery${result.failedCount > 0 ? ` (${result.failedCount} failed)` : ''}.`
      );
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'Failed to import batch results.'
      );
    } finally {
      setBusyBatchId(null);
    }
  };

  const handleCancelBatch = async (job: BatchJobSummary) => {
    try {
      setBusyBatchId(job.id);
      const updated = await cancelBatchJob(job.id);
      setBatches((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      showToast('ok', `Cancelled batch "${job.triggerWord || job.displayName}".`);
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'Failed to cancel batch job.'
      );
    } finally {
      setBusyBatchId(null);
    }
  };

  const handleDeleteBatch = async (job: BatchJobSummary) => {
    try {
      setBusyBatchId(job.id);
      await deleteBatchJob(job.id);
      setBatches((prev) => prev.filter((b) => b.id !== job.id));
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'Failed to remove batch record.'
      );
    } finally {
      setBusyBatchId(null);
    }
  };

  const handleGenerate = async (append: boolean) => {
    setActiveBucketFilter('all');
    const result = await studio.generateDataset(
      append,
      studio.hasEstablishedSet ? activeSetPendingPromptIds : []
    );
    if (append && result.exhausted) {
      showToast(
        'err',
        'No unused prompts left — every enabled prompt in your buckets has already been used, failed, or queued in this set.'
      );
    }
  };

  const handleSwapSinglePrompt = async (itemId: string) => {
    const swapped = await studio.swapAndRetryCard(itemId);
    if (!swapped) {
      showToast(
        'err',
        'No unused prompts left in your enabled buckets. Enable or add more prompts, or edit this prompt directly.'
      );
    }
  };

  const handleSwapRetryFailed = async () => {
    const { retriedCount, exhaustedCount } = await studio.swapAndRetryFailed();
    if (retriedCount === 0 && exhaustedCount > 0) {
      showToast(
        'err',
        'No unused prompts left to swap in. Enable or add more prompts in the Prompt Library.'
      );
    } else if (exhaustedCount > 0) {
      showToast(
        'ok',
        `Swapped and retried ${retriedCount} failed ${retriedCount === 1 ? 'slot' : 'slots'} (${exhaustedCount} skipped — no unused prompts left).`
      );
    }
  };

  const canSaveLocal =
    Boolean(studio.faceRef) ||
    studio.gallery.some((item) => item.status === 'done');

  return (
    <div className="min-h-screen lg:h-screen bg-zinc-950 text-zinc-100 flex flex-col lg:overflow-hidden">
      <TopBar
        approvedCount={approvedCount}
        batchBadgeCount={batchBadgeCount}
        isExporting={isExporting}
        onOpenSavedSets={() => setOpenModalOpen(true)}
        onOpenBatches={() => {
          setBatchesOpen(true);
          void refreshBatches(true);
        }}
        onOpenLibrary={() => setLibraryOpen(true)}
        onResetSession={() => {
          if (
            studio.gallery.length > 0 ||
            studio.faceRef ||
            studio.exportSettings.triggerWord.trim()
          ) {
            setConfirmResetOpen(true);
          } else {
            void studio.resetSession();
          }
        }}
        onExportZip={() => void handleExportZip()}
      />

      {/* Main Split Darkroom Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left Setup Rail */}
        <aside className="w-full lg:w-[360px] xl:w-[388px] bg-zinc-900 border-b lg:border-b-0 lg:border-r border-zinc-800/80 flex flex-col shrink-0 lg:min-h-0">
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <DatasetModeSwitcher
              mode={studio.settings.datasetMode}
              disabled={studio.isGeneratingBatch}
              onChange={handleModeChange}
            />

            <ReferenceUploader
              datasetMode={studio.settings.datasetMode}
              faceRef={studio.faceRef}
              bodyRef={studio.bodyRef}
              onFaceChange={studio.setFaceRef}
              onBodyChange={studio.setBodyRef}
            />

            <ModelSettingsPanel
              settings={studio.settings}
              onChange={studio.updateSettings}
            />

            <BucketControls
              buckets={studio.buckets}
              samplingMode={studio.samplingMode}
              totalTargetCount={studio.totalTargetCount}
              plannedCount={effectivePlannedCount}
              onSamplingModeChange={studio.setSamplingMode}
              onTotalTargetChange={studio.setTotalTargetCount}
              onBucketCountChange={handleBucketCountChange}
              onOpenBucketEditor={handleOpenBucketEditor}
            />
          </div>

          <CostEstimateBox
            settings={studio.settings}
            plannedCount={effectivePlannedCount}
            unitCost={studio.unitCost}
            estimatedTotalCost={effectiveTotalCost}
            estimatedBatchTotalCost={effectiveBatchTotalCost}
            hasFaceRef={Boolean(studio.faceRef)}
            isGenerating={studio.isGeneratingBatch}
            isSubmittingBatch={isSubmittingBatch}
            hasExistingGallery={studio.hasEstablishedSet}
            onGenerate={(append) => void handleGenerate(append)}
            onQueueBatch={handleQueueBatch}
            onCancel={studio.cancelRemaining}
          />
        </aside>

        {/* Right Live Preview Gallery & Export Bar */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 bg-zinc-950">
          <GalleryToolbar
            gallery={studio.gallery}
            buckets={studio.buckets}
            activeBucketFilter={activeBucketFilter}
            isGenerating={studio.isGeneratingBatch}
            unitCost={studio.unitCost}
            hasFaceRef={Boolean(studio.faceRef)}
            canSaveLocal={canSaveLocal}
            isSavingLocal={isSavingLocal}
            isExportingFizgig={isExportingFizgig}
            activeSetSlug={studio.activeSetSlug}
            triggerConflictSlug={triggerConflictSlug}
            autoSaveStatus={studio.autoSaveStatus}
            autoSaveError={studio.autoSaveError}
            exportSettings={studio.exportSettings}
            onBucketFilterChange={setActiveBucketFilter}
            onSelectAll={() => studio.setAllIncluded(true, activeBucketFilter)}
            onDeselectAll={() =>
              studio.setAllIncluded(false, activeBucketFilter)
            }
            onSwapRetryFailed={() => void handleSwapRetryFailed()}
            onCancelRemaining={studio.cancelRemaining}
            onClearGallery={studio.clearGalleryOnly}
            onExportSettingsChange={(patch) =>
              studio.setExportSettings((prev) => ({ ...prev, ...patch }))
            }
            onSaveLocal={handleSaveLocalClick}
            onExportFizgig={handleExportFizgigClick}
          />

          <div className="flex-1 overflow-y-auto p-5">
            {studio.gallery.length === 0 ? (
              <div className="h-full min-h-[420px] flex items-center justify-center">
                <div className="max-w-lg w-full text-center space-y-6">
                  <div className="space-y-2">
                    <h1 className="text-lg font-display font-semibold tracking-tight text-zinc-100 text-balance">
                      {modeMeta.emptyHeading}
                    </h1>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      {modeMeta.emptySubtitle}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
                    <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
                      <Camera className="w-4 h-4 text-amber-400" />
                      <div className="text-xs font-display font-semibold text-zinc-100">
                        1. Anchor Reference
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        {modeMeta.anchorCardDesc}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
                      <Layers className="w-4 h-4 text-amber-400" />
                      <div className="text-xs font-display font-semibold text-zinc-100">
                        2. Balanced Buckets
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        {studio.buckets.reduce(
                          (sum, b) => sum + b.prompts.length,
                          0
                        )}{' '}
                        starter prompts across {studio.buckets.length} tailored{' '}
                        {modeMeta.label.toLowerCase()} buckets.
                      </p>
                    </div>
                    <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
                      <PackageCheck className="w-4 h-4 text-amber-400" />
                      <div className="text-xs font-display font-semibold text-zinc-100">
                        3. LoRA-Ready ZIP
                      </div>
                      <p className="text-[11px] text-zinc-400 leading-relaxed">
                        Approve keepers, edit captions or trigger words, and
                        export numbered PNG + TXT pairs.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                {filteredGallery.map((item) => (
                  <GalleryCard
                    key={item.id}
                    item={item}
                    currentUnitCost={studio.unitCost}
                    hasFaceRef={Boolean(studio.faceRef)}
                    onToggleInclude={studio.toggleInclude}
                    onOpenLightbox={setLightboxItemId}
                    onRegenerate={(id) => void studio.regenerateCard(id)}
                    onSwapPrompt={(id) => void handleSwapSinglePrompt(id)}
                    onDismissFailed={studio.dismissFailedCard}
                  />
                ))}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Prompt Library Slide-Over */}
      <PromptLibraryDrawer
        open={libraryOpen}
        datasetMode={studio.settings.datasetMode}
        activeBucketId={activeLibraryBucketId}
        buckets={studio.buckets}
        samplingMode={studio.samplingMode}
        onClose={() => setLibraryOpen(false)}
        onSelectBucket={setActiveLibraryBucketId}
        onUpdateBuckets={studio.setBuckets}
      />

      {/* Fullscreen Lightbox Modal */}
      <LightboxModal
        item={activeLightboxItem}
        hasPrev={lightboxIndex > 0}
        hasNext={
          lightboxIndex >= 0 && lightboxIndex < filteredGallery.length - 1
        }
        triggerWord={studio.exportSettings.triggerWord}
        currentUnitCost={studio.unitCost}
        hasFaceRef={Boolean(studio.faceRef)}
        onClose={() => setLightboxItemId(null)}
        onPrev={() => {
          if (lightboxIndex > 0) {
            setLightboxItemId(filteredGallery[lightboxIndex - 1].id);
          }
        }}
        onNext={() => {
          if (lightboxIndex >= 0 && lightboxIndex < filteredGallery.length - 1) {
            setLightboxItemId(filteredGallery[lightboxIndex + 1].id);
          }
        }}
        onToggleInclude={studio.toggleInclude}
        onCaptionChange={studio.updateCardCaption}
        onRegenerateWithPrompt={(id, promptText) =>
          void studio.regenerateCard(id, promptText)
        }
      />

      {/* Open / Merge Saved Set Modal */}
      <OpenSetModal
        open={openModalOpen}
        isLoadingSet={isLoadingSet}
        activeSetSlug={studio.activeSetSlug}
        mergingSlug={mergingSetSlug}
        disableMerge={studio.isGeneratingBatch}
        onClose={() => setOpenModalOpen(false)}
        onSelectSet={(slug) => void handleOpenSavedSet(slug)}
        onMergeSet={(slug) => void handleMergeSavedSet(slug)}
      />

      {/* Nano Banana 3 Async Batch Jobs Modal */}
      <BatchesModal
        open={batchesOpen}
        batches={batches}
        isRefreshing={isRefreshingBatches}
        busyJobId={busyBatchId}
        onClose={() => setBatchesOpen(false)}
        onRefresh={handleRefreshBatches}
        onImportToGallery={(job) => void handleImportBatch(job, false)}
        onSaveAsSet={(job) => void handleImportBatch(job, true)}
        onCancelJob={(job) => void handleCancelBatch(job)}
        onDeleteJob={(job) => void handleDeleteBatch(job)}
      />

      {/* Name Set / Trigger Word Prompt Modal (when Trigger Word is blank) */}
      <SaveSetNameModal
        open={nameModalMode !== null}
        mode={nameModalMode ?? 'save'}
        initialName={studio.exportSettings.triggerWord}
        existingSetSlugs={existingSetSlugs}
        activeSetSlug={studio.activeSetSlug}
        isBusy={nameModalMode === 'fizgig' ? isExportingFizgig : isSavingLocal}
        onClose={() => setNameModalMode(null)}
        onConfirm={(value) => {
          if (nameModalMode === 'fizgig') {
            void executeExportFizgig(value);
          } else {
            void executeSaveLocal(value);
          }
        }}
      />

      {/* Conflict Confirmation Modal when target data/sets/<slug>/ already exists */}
      <OverwriteSetModal
        open={overwriteConflict !== null}
        mode={overwriteConflict?.mode ?? 'save'}
        existingSlug={overwriteConflict?.existingSlug ?? ''}
        suggestedSlug={overwriteConflict?.suggestedSlug ?? ''}
        isBusy={
          overwriteConflict?.mode === 'batch'
            ? isSubmittingBatch
            : isSavingLocal
        }
        onCancel={() => setOverwriteConflict(null)}
        onSaveAsNew={(newSlug) => {
          if (!overwriteConflict) return;
          if (overwriteConflict.mode === 'batch') {
            void executeQueueBatch({ resolvedSlug: newSlug });
          } else {
            void executeSaveLocal(newSlug, {
              triggerWord: overwriteConflict.requestedTrigger,
              allowOverwrite: false,
            });
          }
        }}
        onConfirmExisting={() => {
          if (!overwriteConflict) return;
          if (overwriteConflict.mode === 'batch') {
            void executeQueueBatch({
              resolvedSlug: overwriteConflict.existingSlug,
              attachExisting: true,
            });
          } else {
            void executeSaveLocal(overwriteConflict.existingSlug, {
              triggerWord: overwriteConflict.requestedTrigger,
              allowOverwrite: true,
            });
          }
        }}
      />

      {/* Custom In-App Session Reset Confirmation (avoids window.confirm) */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-zinc-950/98 backdrop-blur-2xl border border-zinc-800 rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-display font-semibold text-zinc-100">
                Start a new session?
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                This clears your uploaded reference photos, trigger word, and
                current gallery images. Your custom prompt library and model
                settings will stay saved.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 border border-zinc-800 text-zinc-200 hover:border-zinc-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmReset()}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-500/15 border border-rose-500/40 text-rose-200 hover:bg-rose-500/25 cursor-pointer"
              >
                Clear Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Minimal Status Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-md px-4 py-2.5 rounded-xl border text-xs font-medium shadow-2xl backdrop-blur-xl flex items-center gap-3 ${
            toast.type === 'ok'
              ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/90 border-rose-500/40 text-rose-200'
          }`}
        >
          <span className="leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss message"
            className="opacity-70 hover:opacity-100 shrink-0 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
