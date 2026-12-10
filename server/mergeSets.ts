import { readAllBatchJobs, writeAllBatchJobs } from './batchStore.ts';
import {
  deleteSavedSetFolder,
  loadSavedSet,
  readSetImageFile,
  saveSetToDisk,
  type SaveSetInput,
} from './sets.ts';

export interface MergeSetsResult {
  targetSlug: string;
  sourceSlug: string;
  addedCount: number;
  skippedCount: number;
  totalCount: number;
  sourceDeleted: boolean;
  repointedBatchCount: number;
  loaded: NonNullable<Awaited<ReturnType<typeof loadSavedSet>>>;
}

/**
 * Repoints any unimported batch jobs targeting sourceSlug so they import into targetSlug instead.
 */
async function repointPendingBatches(
  sourceSlug: string,
  targetSlug: string
): Promise<number> {
  const jobs = await readAllBatchJobs();
  let updated = 0;
  const next = jobs.map((job) => {
    if (!job.importedAt && job.targetSetSlug === sourceSlug) {
      updated += 1;
      return {
        ...job,
        targetSetSlug: targetSlug,
        updatedAt: new Date().toISOString(),
      };
    }
    return job;
  });
  if (updated > 0) {
    await writeAllBatchJobs(next);
  }
  return updated;
}

/**
 * Absorbs images, captions, and failed prompt history from sourceSlug into targetSlug,
 * repoints any pending batch jobs, and removes the merged source folder after verifying save.
 */
export async function mergeSavedSets(
  targetSlug: string,
  sourceSlug: string
): Promise<MergeSetsResult> {
  if (!targetSlug || !sourceSlug) {
    throw new Error('Both a target set and a source set are required.');
  }
  if (targetSlug === sourceSlug) {
    throw new Error('Cannot merge a saved set into itself.');
  }

  const target = await loadSavedSet(targetSlug);
  if (!target) {
    throw new Error(`Target set "${targetSlug}" was not found.`);
  }
  const source = await loadSavedSet(sourceSlug);
  if (!source) {
    throw new Error(`Source set "${sourceSlug}" was not found.`);
  }

  const mergedGallery: SaveSetInput['gallery'] = target.gallery.map((item) => ({
    ...item,
  }));
  const existingById = new Map(target.gallery.map((item) => [item.id, item]));
  const usedIds = new Set(target.gallery.map((item) => item.id));

  let addedCount = 0;
  let skippedCount = 0;

  for (const item of source.gallery) {
    const mergedFallbackId = `merged-${sourceSlug}-${item.id}`;

    // Already merged previously under the fallback ID.
    if (usedIds.has(mergedFallbackId)) {
      skippedCount += 1;
      continue;
    }

    let nextId = item.id;
    const colliding = existingById.get(item.id);
    if (colliding) {
      // Compare bytes to tell true duplicates apart from legacy slot-ID collisions.
      const [targetFile, sourceFile] = await Promise.all([
        readSetImageFile(targetSlug, 'images', colliding.imageFile),
        readSetImageFile(sourceSlug, 'images', item.imageFile),
      ]);
      if (targetFile && sourceFile && targetFile.buffer.equals(sourceFile.buffer)) {
        skippedCount += 1;
        continue;
      }
      nextId = mergedFallbackId;
    }

    usedIds.add(nextId);
    mergedGallery.push({
      ...item,
      id: nextId,
      slotNumber: mergedGallery.length + 1,
    });
    addedCount += 1;
  }

  const mergedFailedIds = Array.from(
    new Set([
      ...(target.failedPromptIds ?? []),
      ...(source.failedPromptIds ?? []),
    ])
  );

  // Rewrite target set cleanly with sequential numbering and target trigger word.
  await saveSetToDisk({
    setName: target.slug,
    triggerWord: target.triggerWord,
    allowOverwrite: true,
    settings: target.settings,
    exportSettings: target.exportSettings,
    faceRef: target.faceRef || source.faceRef,
    bodyRef: target.bodyRef || source.bodyRef,
    gallery: mergedGallery,
    failedPromptIds: mergedFailedIds,
  });

  // Verify the combined set reloaded cleanly before removing the source folder.
  const loaded = await loadSavedSet(target.slug);
  if (!loaded || loaded.gallery.length < mergedGallery.length) {
    throw new Error('Merged set verification failed; source folder was left intact.');
  }

  const repointedBatchCount = await repointPendingBatches(source.slug, target.slug);
  const sourceDeleted = await deleteSavedSetFolder(source.slug);

  return {
    targetSlug: target.slug,
    sourceSlug: source.slug,
    addedCount,
    skippedCount,
    totalCount: loaded.gallery.length,
    sourceDeleted,
    repointedBatchCount,
    loaded,
  };
}
